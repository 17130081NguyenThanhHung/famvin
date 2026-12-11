import {
  cleanForFirestore,
  estimateFirestoreDocumentBytes,
  PublishTimeoutError,
} from '../lib/firestore-sanitize';

export const FIRESTORE_PUBLISH_TIMEOUT_MS = 15_000;
export const FIRESTORE_SAFE_DOC_BYTES = 750_000;
export const MEDIA_SHARD_MAX_BYTES = 450_000;
export const MEDIA_INLINE_THRESHOLD_BYTES = 16_384;
export const FIRESTORE_BATCH_MAX_OPS = 400;

export const CHUNKED_SCHEMA_VERSION = 2;

export interface ChunkedRecordPayload {
  docId: string;
  orderIndex: number;
  record: Record<string, unknown>;
}

export interface ChunkedConfigShard {
  configKey: string;
  payload: Record<string, unknown>;
}

export interface SplitCmsFirestorePayload {
  liturgyConfigPayload: Record<string, unknown>;
  extraConfigShards: ChunkedConfigShard[];
  mediaShards: ChunkedConfigShard[];
  prayerCategories: unknown[];
  saintsRecords: ChunkedRecordPayload[];
  prayerItemsRecords: ChunkedRecordPayload[];
}

interface MediaShardPointer {
  __vMediaShard: string;
  __vMediaKey: string;
}

const VALID_DOC_ID_RE = /^[a-zA-Z0-9_-]{1,120}$/;

function fnv1aHex(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/**
 * Guarantees a deterministic, Firestore-rules-compliant document ID (`^[a-zA-Z0-9_-]{1,120}$`).
 * Preserves already-valid IDs verbatim so existing slugs stay human-readable.
 */
export function toSafeFirestoreDocId(
  rawId: unknown,
  prefix: string,
  fallbackIndex: number
): string {
  const trimmed = typeof rawId === 'string' ? rawId.trim() : '';
  if (trimmed && VALID_DOC_ID_RE.test(trimmed)) {
    return trimmed;
  }
  const normalized = trimmed
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  const hash = fnv1aHex(trimmed || `${prefix}-${fallbackIndex}`);
  const base = normalized || `${prefix}-${fallbackIndex}`;
  return `${base}-${hash}`.slice(0, 120);
}

function isMediaShardPointer(value: unknown): value is MediaShardPointer {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.__vMediaShard === 'string' &&
    typeof candidate.__vMediaKey === 'string' &&
    Object.keys(candidate).length === 2
  );
}

/**
 * Extracts large inline `data:image/...` strings into separate `liturgy_config/media_shard_N`
 * documents so `liturgy_config/main` stays compact and well below Firestore's 1 MiB ceiling.
 */
function extractLargeMediaStrings(
  root: Record<string, unknown>
): {
  stripped: Record<string, unknown>;
  mediaShards: ChunkedConfigShard[];
} {
  const shards: Array<{ configKey: string; entries: Record<string, string>; bytes: number }> = [];
  let keyCounter = 0;

  const storeInShard = (dataUrl: string): MediaShardPointer => {
    const entryBytes = dataUrl.length + 64;
    const mediaKey = `m${keyCounter}`;
    keyCounter += 1;

    let target = shards[shards.length - 1];
    if (!target || (target.bytes > 0 && target.bytes + entryBytes > MEDIA_SHARD_MAX_BYTES)) {
      target = {
        configKey: `media_shard_${shards.length}`,
        entries: {},
        bytes: 0,
      };
      shards.push(target);
    }
    target.entries[mediaKey] = dataUrl;
    target.bytes += entryBytes;
    return {
      __vMediaShard: target.configKey,
      __vMediaKey: mediaKey,
    };
  };

  const visit = (node: unknown): unknown => {
    if (typeof node === 'string') {
      if (node.startsWith('data:image/') && node.length > MEDIA_INLINE_THRESHOLD_BYTES) {
        return storeInShard(node);
      }
      return node;
    }
    if (Array.isArray(node)) {
      return node.map((item) => visit(item));
    }
    if (node && typeof node === 'object') {
      const proto = Object.getPrototypeOf(node);
      if (proto !== Object.prototype && proto !== null) return node;
      const out: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(node as Record<string, unknown>)) {
        out[k] = visit(v);
      }
      return out;
    }
    return node;
  };

  const stripped = visit(root) as Record<string, unknown>;
  const mediaShards: ChunkedConfigShard[] = shards.map((s) => ({
    configKey: s.configKey,
    payload: {
      __mediaShard: true,
      entries: s.entries,
    },
  }));

  return { stripped, mediaShards };
}

function hydrateMediaPointers(
  root: unknown,
  mediaLookup: Map<string, Record<string, string>>
): unknown {
  if (isMediaShardPointer(root)) {
    const shard = mediaLookup.get(root.__vMediaShard);
    if (shard && typeof shard[root.__vMediaKey] === 'string') {
      return shard[root.__vMediaKey];
    }
    return '';
  }
  if (Array.isArray(root)) {
    return root.map((item) => hydrateMediaPointers(item, mediaLookup));
  }
  if (root && typeof root === 'object') {
    const proto = Object.getPrototypeOf(root);
    if (proto !== Object.prototype && proto !== null) return root;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(root as Record<string, unknown>)) {
      out[k] = hydrateMediaPointers(v, mediaLookup);
    }
    return out;
  }
  return root;
}

const SHARDABLE_CONFIG_KEYS = [
  'books',
  'hoursContent',
  'hourSlotOverrides',
  'massContent',
  'uiTranslations',
  'celebrations',
  'superiors',
  'overrides',
] as const;

/**
 * Splits a full serialized CMS state into chunked Firestore documents across:
 * - `liturgy_config/main` (+ automatic media/extension shards if needed)
 * - `prayers_categories/main`
 * - `saints_records/{saintId}` (1 document per Saint/Blessed)
 * - `prayers_items/{prayerId}` (1 document per Prayer)
 *
 * Every single output document is deeply cleaned via `cleanForFirestore` so zero
 * `undefined` fields exist anywhere.
 */
export function splitCmsStateIntoFirestoreChunks(
  rawState: Record<string, unknown>
): SplitCmsFirestorePayload {
  const cleaned = cleanForFirestore(rawState);

  const rawSaints = Array.isArray(cleaned.saints) ? cleaned.saints : [];
  const rawPrayers = Array.isArray(cleaned.prayers) ? cleaned.prayers : [];
  const rawCategories = Array.isArray(cleaned.prayerCategories) ? cleaned.prayerCategories : [];

  const usedSaintIds = new Set<string>();
  const saintsRecords: ChunkedRecordPayload[] = rawSaints
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
    .map((entry, index) => {
      let docId = toSafeFirestoreDocId(entry.id, 'saint', index);
      if (usedSaintIds.has(docId)) {
        docId = toSafeFirestoreDocId(`${docId}-${index}`, 'saint', index);
      }
      usedSaintIds.add(docId);
      return {
        docId,
        orderIndex: index,
        record: cleanForFirestore(entry),
      };
    });

  const usedPrayerIds = new Set<string>();
  const prayerItemsRecords: ChunkedRecordPayload[] = rawPrayers
    .filter((entry): entry is Record<string, unknown> => Boolean(entry && typeof entry === 'object'))
    .map((entry, index) => {
      let docId = toSafeFirestoreDocId(entry.id, 'prayer', index);
      if (usedPrayerIds.has(docId)) {
        docId = toSafeFirestoreDocId(`${docId}-${index}`, 'prayer', index);
      }
      usedPrayerIds.add(docId);
      return {
        docId,
        orderIndex: index,
        record: cleanForFirestore(entry),
      };
    });

  const prayerCategories = cleanForFirestore(rawCategories);

  // Build base config payload (excluding saints, prayers, prayerCategories which live in dedicated collections)
  const baseConfig: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(cleaned)) {
    if (key === 'saints' || key === 'prayers' || key === 'prayerCategories') continue;
    baseConfig[key] = value;
  }

  // Extract large inline data:image/* strings into dedicated media shards
  const { stripped: mediaStrippedConfig, mediaShards } = extractLargeMediaStrings(baseConfig);

  // If liturgy_config/main still exceeds FIRESTORE_SAFE_DOC_BYTES, peel off heavy top-level maps
  // into `liturgy_config/ext_<fieldKey>` shards so no single document ever nears 1 MiB.
  const extraConfigShards: ChunkedConfigShard[] = [];
  const workingMain: Record<string, unknown> = { ...mediaStrippedConfig };

  if (estimateFirestoreDocumentBytes(workingMain) > FIRESTORE_SAFE_DOC_BYTES) {
    // Sort candidate fields by serialized byte weight descending
    const weighted = SHARDABLE_CONFIG_KEYS.filter((k) => k in workingMain)
      .map((k) => ({ key: k, bytes: estimateFirestoreDocumentBytes(workingMain[k]) }))
      .sort((a, b) => b.bytes - a.bytes);

    for (const candidate of weighted) {
      if (estimateFirestoreDocumentBytes(workingMain) <= FIRESTORE_SAFE_DOC_BYTES) break;
      if (candidate.bytes < 24_000) continue;
      const shardKey = `ext_${candidate.key}`;
      extraConfigShards.push({
        configKey: shardKey,
        payload: {
          __extraFieldKey: candidate.key,
          value: workingMain[candidate.key],
        },
      });
      delete workingMain[candidate.key];
    }
  }

  const liturgyConfigPayload: Record<string, unknown> = cleanForFirestore({
    ...workingMain,
    __chunkedSchema: CHUNKED_SCHEMA_VERSION,
    __mediaShardIds: mediaShards.map((s) => s.configKey),
    __extraConfigShardIds: extraConfigShards.map((s) => s.configKey),
    __saintDocIds: saintsRecords.map((s) => s.docId),
    __prayerDocIds: prayerItemsRecords.map((p) => p.docId),
  });

  return {
    liturgyConfigPayload,
    extraConfigShards: extraConfigShards.map((s) => ({
      configKey: s.configKey,
      payload: cleanForFirestore(s.payload),
    })),
    mediaShards: mediaShards.map((s) => ({
      configKey: s.configKey,
      payload: cleanForFirestore(s.payload),
    })),
    prayerCategories,
    saintsRecords,
    prayerItemsRecords,
  };
}

export interface ReassembleCmsFirestoreInput {
  liturgyConfigPayload: Record<string, unknown>;
  extraConfigShards?: Record<string, Record<string, unknown>>;
  mediaShards?: Record<string, Record<string, unknown>>;
  prayerCategories?: unknown[] | null;
  saintsRecords?: Array<{ orderIndex: number; record: Record<string, unknown> }>;
  prayerItemsRecords?: Array<{ orderIndex: number; record: Record<string, unknown> }>;
}

/**
 * Reconstructs the complete `CmsDataState` partial object from chunked Firestore documents.
 */
export function reassembleCmsStateFromFirestoreChunks(
  input: ReassembleCmsFirestoreInput
): Record<string, unknown> {
  const merged: Record<string, unknown> = { ...input.liturgyConfigPayload };

  // Re-attach sharded config fields
  if (input.extraConfigShards) {
    for (const shardPayload of Object.values(input.extraConfigShards)) {
      const fieldKey = shardPayload?.__extraFieldKey;
      if (typeof fieldKey === 'string' && 'value' in shardPayload) {
        merged[fieldKey] = shardPayload.value;
      }
    }
  }

  // Re-hydrate any extracted media pointers
  const mediaLookup = new Map<string, Record<string, string>>();
  if (input.mediaShards) {
    for (const [shardId, shardPayload] of Object.entries(input.mediaShards)) {
      if (shardPayload?.entries && typeof shardPayload.entries === 'object') {
        mediaLookup.set(shardId, shardPayload.entries as Record<string, string>);
      }
    }
  }

  const hydrated =
    mediaLookup.size > 0
      ? (hydrateMediaPointers(merged, mediaLookup) as Record<string, unknown>)
      : merged;

  // Strip internal chunking metadata keys
  delete hydrated.__chunkedSchema;
  delete hydrated.__mediaShardIds;
  delete hydrated.__extraConfigShardIds;
  delete hydrated.__saintDocIds;
  delete hydrated.__prayerDocIds;

  if (Array.isArray(input.prayerCategories)) {
    hydrated.prayerCategories = input.prayerCategories;
  }

  if (Array.isArray(input.saintsRecords)) {
    hydrated.saints = [...input.saintsRecords]
      .sort((a, b) => a.orderIndex - b.orderIndex)
      .map((item) => item.record);
  }

  if (Array.isArray(input.prayerItemsRecords)) {
    hydrated.prayers = [...input.prayerItemsRecords]
      .sort((a, b) => a.orderIndex - b.orderIndex)
      .map((item) => item.record);
  }

  return hydrated;
}

/**
 * Extracts the raw readable message from a Firebase error or structured JSON FirestoreErrorInfo.
 */
export function extractRawErrorMessage(error: unknown): string {
  if (!error) return 'Lỗi không xác định.';
  const raw = error instanceof Error ? error.message : String(error);
  const trimmed = raw.trim();
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed) as { error?: unknown; path?: unknown };
      if (typeof parsed.error === 'string' && parsed.error.trim()) {
        const pathSuffix = typeof parsed.path === 'string' && parsed.path ? ` [${parsed.path}]` : '';
        return `${parsed.error.trim()}${pathSuffix}`;
      }
    } catch {
      // fall through to raw message
    }
  }
  return trimmed || 'Lỗi không xác định.';
}

/**
 * Formats any Firestore publish failure into a clear, user-friendly Vietnamese message
 * that ALWAYS includes the underlying technical cause (`error.message`) for rapid diagnosis.
 */
export function formatPublishErrorMessage(error: unknown): string {
  const rawMessage = extractRawErrorMessage(error);
  const code =
    error && typeof error === 'object' && typeof (error as { code?: unknown }).code === 'string'
      ? (error as { code: string }).code
      : '';

  if (error instanceof PublishTimeoutError || code === 'deadline-exceeded' || /15 giây|timeout/i.test(rawMessage)) {
    return `Xuất bản quá thời gian chờ (15 giây). Vui lòng kiểm tra kết nối mạng và thử lại. (${rawMessage})`;
  }

  if (
    code === 'permission-denied' ||
    /permission|PERMISSION_DENIED|insufficient permissions/i.test(rawMessage)
  ) {
    return `Không có quyền ghi lên Firestore Cloud (phiên đăng nhập hết hạn hoặc tài khoản chưa được cấp quyền Admin). Chi tiết: ${rawMessage}`;
  }

  if (code === 'unauthenticated' || /unauthenticated|đăng nhập/i.test(rawMessage)) {
    return `Phiên đăng nhập Quản trị viên đã hết hạn. Vui lòng đăng nhập lại bằng Google. (${rawMessage})`;
  }

  if (
    code === 'resource-exhausted' ||
    /maximum allowed size|1048576|1,048,576|exceeds.*size|too large/i.test(rawMessage)
  ) {
    return `Một tài liệu vượt quá giới hạn dung lượng 1 MB của Firestore. Hãy nén lại ảnh tải lên (< 150 KB). Chi tiết: ${rawMessage}`;
  }

  if (
    code === 'unavailable' ||
    /offline|could not reach|network|failed to fetch|unavailable/i.test(rawMessage)
  ) {
    return `Mất kết nối tới Firestore Cloud (đang ngoại tuyến). Dữ liệu đã lưu cục bộ an toàn — hãy thử lại khi có mạng. (${rawMessage})`;
  }

  if (code === 'invalid-argument' || /undefined|invalid data|unsupported field value/i.test(rawMessage)) {
    return `Dữ liệu chứa trường không hợp lệ với Firestore. Chi tiết: ${rawMessage}`;
  }

  return `Xuất bản lên Firestore Cloud thất bại: ${rawMessage}`;
}

/**
 * Formats an ISO timestamp into `HH:mm` in Vietnam timezone (`Asia/Ho_Chi_Minh`) by default.
 */
export function formatPublishedTimeHHmm(
  isoString: string | null | undefined,
  timeZone = 'Asia/Ho_Chi_Minh'
): string | null {
  if (!isoString) return null;
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return null;
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(date);
    const hh = parts.find((p) => p.type === 'hour')?.value;
    const mm = parts.find((p) => p.type === 'minute')?.value;
    if (hh && mm) {
      return `${hh === '24' ? '00' : hh}:${mm}`;
    }
  } catch {
    // Fallback to local clock if timezone unsupported
  }
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}
