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

export const CHUNKED_SCHEMA_VERSION = 3;

export interface ChunkedRecordPayload {
  docId: string;
  orderIndex: number;
  hash: string;
  record: Record<string, unknown>;
}

export interface ChunkedConfigShard {
  configKey: string;
  hash: string;
  payload: Record<string, unknown>;
}

export interface ChunkedManifestHashes {
  configBodyHash: string;
  categoriesHash: string;
  saints: Record<string, string>;
  prayers: Record<string, string>;
  mediaShards: Record<string, string>;
  extraShards: Record<string, string>;
}

export interface SplitCmsFirestorePayload {
  liturgyConfigPayload: Record<string, unknown>;
  extraConfigShards: ChunkedConfigShard[];
  mediaShards: ChunkedConfigShard[];
  prayerCategories: unknown[];
  saintsRecords: ChunkedRecordPayload[];
  prayerItemsRecords: ChunkedRecordPayload[];
  manifestHashes: ChunkedManifestHashes;
}

export interface IncrementalPublishPlan {
  isNoOp: boolean;
  writeMainConfig: boolean;
  writePrayerCategories: boolean;
  mediaShardsToWrite: ChunkedConfigShard[];
  extraShardsToWrite: ChunkedConfigShard[];
  saintsToWrite: ChunkedRecordPayload[];
  prayersToWrite: ChunkedRecordPayload[];
  saintIdsToDelete: string[];
  prayerIdsToDelete: string[];
  mediaShardIdsToDelete: string[];
  extraShardIdsToDelete: string[];
  totalWriteOps: number;
  totalDeleteOps: number;
  skippedUnchangedDocs: number;
}

interface MediaShardPointer {
  __vMediaShard: string;
  __vMediaKey: string;
}

const VALID_DOC_ID_RE = /^[a-zA-Z0-9_-]{1,120}$/;

function fnv1aHex(input: string, seed = 0x811c9dc5): string {
  let hash = seed >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

/**
 * Computes a deterministic 64-bit hex fingerprint for any cleaned JSON-serializable payload
 * so unchanged Firestore documents are skipped during incremental publishes (saving 95%+ write units).
 */
export function computeContentHash(value: unknown): string {
  const json = JSON.stringify(value) ?? '';
  const h1 = fnv1aHex(json, 0x811c9dc5);
  const h2 = fnv1aHex(`${json.length}:${json}`, 0x9e3779b9);
  return `${h1}${h2}`;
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

export function isMediaShardPointer(value: unknown): value is MediaShardPointer {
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
  const mediaShards: ChunkedConfigShard[] = shards.map((s) => {
    const payload = cleanForFirestore({
      __mediaShard: true,
      entries: s.entries,
    });
    return {
      configKey: s.configKey,
      payload,
      hash: computeContentHash(payload),
    };
  });

  return { stripped, mediaShards };
}

function isValidMediaUrlString(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.trim().length > 0 &&
    !value.startsWith('cms-media://')
  );
}

function isUnresolvedOrEmptyMediaUrl(value: unknown): boolean {
  if (value === undefined || value === null) return true;
  if (isMediaShardPointer(value)) return true;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed.length === 0 || trimmed.startsWith('cms-media://');
  }
  return false;
}

/**
 * Resolves `{ __vMediaShard, __vMediaKey }` pointers using loaded media shards.
 * NEVER converts an unresolved pointer into an empty string `''`:
 * - Prefers the resolved shard value when present and non-empty.
 * - Falls back to a valid media URL string from `fallbackRoot` (e.g. IndexedDB `localSnap`) if available.
 * - Otherwise preserves the pointer intact rather than wiping the field to `''`.
 */
export function hydrateMediaPointers(
  root: unknown,
  mediaLookup: Map<string, Record<string, string>>,
  fallbackRoot?: unknown
): unknown {
  if (isMediaShardPointer(root)) {
    const shard = mediaLookup.get(root.__vMediaShard);
    if (shard && typeof shard[root.__vMediaKey] === 'string' && shard[root.__vMediaKey].length > 0) {
      return shard[root.__vMediaKey];
    }
    if (isValidMediaUrlString(fallbackRoot)) {
      return fallbackRoot;
    }
    return root;
  }
  if (Array.isArray(root)) {
    const fallbackById = new Map<string, unknown>();
    if (Array.isArray(fallbackRoot)) {
      for (const fbItem of fallbackRoot) {
        if (fbItem && typeof fbItem === 'object' && !Array.isArray(fbItem)) {
          const id = (fbItem as Record<string, unknown>).id;
          if (typeof id === 'string' && id) {
            fallbackById.set(id, fbItem);
          }
        }
      }
    }
    return root.map((item, idx) => {
      let matchedFallback: unknown;
      if (item && typeof item === 'object' && !Array.isArray(item)) {
        const id = (item as Record<string, unknown>).id;
        if (typeof id === 'string' && id && fallbackById.has(id)) {
          matchedFallback = fallbackById.get(id);
        }
      }
      if (matchedFallback === undefined && Array.isArray(fallbackRoot)) {
        matchedFallback = fallbackRoot[idx];
      }
      return hydrateMediaPointers(item, mediaLookup, matchedFallback);
    });
  }
  if (root && typeof root === 'object') {
    const proto = Object.getPrototypeOf(root);
    if (proto !== Object.prototype && proto !== null) return root;
    const fallbackObj =
      fallbackRoot && typeof fallbackRoot === 'object' && !Array.isArray(fallbackRoot)
        ? (fallbackRoot as Record<string, unknown>)
        : undefined;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(root as Record<string, unknown>)) {
      out[k] = hydrateMediaPointers(v, mediaLookup, fallbackObj?.[k]);
    }
    return out;
  }
  return root;
}

/**
 * Preserves valid portrait/banner/branding media URLs from a local IndexedDB snapshot
 * whenever an incoming payload has missing, empty, or unresolved pointer media fields.
 */
export function preserveMediaUrlsFromFallback<T extends Record<string, unknown>>(
  incoming: T,
  fallback: Record<string, unknown> | null | undefined
): T {
  if (!incoming || typeof incoming !== 'object' || !fallback || typeof fallback !== 'object') {
    return incoming;
  }

  const restoreArrayPortraits = (
    incomingItems: unknown,
    fallbackItems: unknown
  ): unknown => {
    if (!Array.isArray(incomingItems) || !Array.isArray(fallbackItems)) {
      return incomingItems;
    }
    const fallbackPortraitById = new Map<string, string>();
    for (const fb of fallbackItems) {
      if (!fb || typeof fb !== 'object' || Array.isArray(fb)) continue;
      const rec = fb as Record<string, unknown>;
      if (typeof rec.id === 'string' && rec.id && isValidMediaUrlString(rec.portraitUrl)) {
        fallbackPortraitById.set(rec.id, rec.portraitUrl);
      }
    }
    if (fallbackPortraitById.size === 0) return incomingItems;

    let changed = false;
    const next = incomingItems.map((item) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) return item;
      const rec = item as Record<string, unknown>;
      if (
        typeof rec.id === 'string' &&
        rec.id &&
        isUnresolvedOrEmptyMediaUrl(rec.portraitUrl)
      ) {
        const preserved = fallbackPortraitById.get(rec.id);
        if (preserved) {
          changed = true;
          return { ...rec, portraitUrl: preserved };
        }
      }
      return rec;
    });
    return changed ? next : incomingItems;
  };

  const out: Record<string, unknown> = { ...incoming };

  if ('saints' in out && 'saints' in fallback) {
    out.saints = restoreArrayPortraits(out.saints, fallback.saints);
  }
  if ('superiors' in out && 'superiors' in fallback) {
    out.superiors = restoreArrayPortraits(out.superiors, fallback.superiors);
  }

  if (
    out.pageBanners &&
    typeof out.pageBanners === 'object' &&
    !Array.isArray(out.pageBanners) &&
    fallback.pageBanners &&
    typeof fallback.pageBanners === 'object' &&
    !Array.isArray(fallback.pageBanners)
  ) {
    const fbBanners = fallback.pageBanners as Record<string, unknown>;
    const nextBanners: Record<string, unknown> = {
      ...(out.pageBanners as Record<string, unknown>),
    };
    let bannerChanged = false;
    for (const [bannerId, entry] of Object.entries(nextBanners)) {
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
      const rec = entry as Record<string, unknown>;
      const fbEntry = fbBanners[bannerId];
      if (
        fbEntry &&
        typeof fbEntry === 'object' &&
        !Array.isArray(fbEntry) &&
        isUnresolvedOrEmptyMediaUrl(rec.imageUrl) &&
        isValidMediaUrlString((fbEntry as Record<string, unknown>).imageUrl)
      ) {
        nextBanners[bannerId] = {
          ...rec,
          imageUrl: (fbEntry as Record<string, unknown>).imageUrl,
        };
        bannerChanged = true;
      }
    }
    if (bannerChanged) {
      out.pageBanners = nextBanners;
    }
  }

  if (
    out.branding &&
    typeof out.branding === 'object' &&
    !Array.isArray(out.branding) &&
    fallback.branding &&
    typeof fallback.branding === 'object' &&
    !Array.isArray(fallback.branding)
  ) {
    const rec = { ...(out.branding as Record<string, unknown>) };
    const fb = fallback.branding as Record<string, unknown>;
    let brandingChanged = false;
    for (const field of ['logoUrl', 'heroImageUrl'] as const) {
      if (isUnresolvedOrEmptyMediaUrl(rec[field]) && isValidMediaUrlString(fb[field])) {
        rec[field] = fb[field];
        brandingChanged = true;
      }
    }
    if (brandingChanged) {
      out.branding = rec;
    }
  }

  return out as T;
}

/**
 * Heavy CMS sections that are always isolated into their own `liturgy_config/ext_<key>`
 * shards whenever their serialized size exceeds 8 KB. This keeps `liturgy_config/main`
 * ultra-lean (~5-15 KB) so small edits never bill write units for untouched books,
 * liturgy hours, superiors, or translations!
 */
const ISOLATED_CONFIG_SHARD_KEYS = [
  'books',
  'hoursContent',
  'hourSlotOverrides',
  'massContent',
  'uiTranslations',
  'celebrations',
  'superiors',
  'overrides',
] as const;

const ISOLATED_SHARD_MIN_BYTES = 8_192;

/**
 * Splits a full serialized CMS state into chunked Firestore documents across:
 * - `liturgy_config/main` (ultra-compact manifest + lightweight settings)
 * - `liturgy_config/ext_<section>` (isolated heavy sections, written ONLY when changed)
 * - `liturgy_config/media_shard_N` (large base64 images, written ONLY when changed)
 * - `prayers_categories/main` (dynamic prayer categories, written ONLY when changed)
 * - `saints_records/{saintId}` (1 document per Saint/Blessed, written ONLY when changed)
 * - `prayers_items/{prayerId}` (1 document per Prayer, written ONLY when changed)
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
      const record = cleanForFirestore(entry);
      return {
        docId,
        orderIndex: index,
        hash: computeContentHash({ orderIndex: index, record }),
        record,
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
      const record = cleanForFirestore(entry);
      return {
        docId,
        orderIndex: index,
        hash: computeContentHash({ orderIndex: index, record }),
        record,
      };
    });

  const prayerCategories = cleanForFirestore(rawCategories);
  const categoriesHash = computeContentHash(prayerCategories);

  // Build base config payload (excluding saints, prayers, prayerCategories)
  const baseConfig: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(cleaned)) {
    if (key === 'saints' || key === 'prayers' || key === 'prayerCategories') continue;
    baseConfig[key] = value;
  }

  // Extract large inline data:image/* strings into dedicated media shards
  const { stripped: mediaStrippedConfig, mediaShards } = extractLargeMediaStrings(baseConfig);

  // Isolate heavy top-level maps into dedicated `liturgy_config/ext_<fieldKey>` shards
  // so editing 1 prayer/saint never re-writes untouched books/hours/superiors (saving ~98% write units)
  const extraConfigShards: ChunkedConfigShard[] = [];
  const workingMain: Record<string, unknown> = { ...mediaStrippedConfig };

  for (const fieldKey of ISOLATED_CONFIG_SHARD_KEYS) {
    if (!(fieldKey in workingMain)) continue;
    const fieldBytes = estimateFirestoreDocumentBytes(workingMain[fieldKey]);
    if (fieldBytes >= ISOLATED_SHARD_MIN_BYTES) {
      const shardKey = `ext_${fieldKey}`;
      const payload = cleanForFirestore({
        __extraFieldKey: fieldKey,
        value: workingMain[fieldKey],
      });
      extraConfigShards.push({
        configKey: shardKey,
        payload,
        hash: computeContentHash(payload),
      });
      delete workingMain[fieldKey];
    }
  }

  // Hash workingMain WITHOUT `version` so clicking publish twice without edits is detected as a no-op
  const configBodyForHash: Record<string, unknown> = { ...workingMain };
  delete configBodyForHash.version;
  const configBodyHash = computeContentHash(configBodyForHash);

  const saintsHashMap: Record<string, string> = {};
  for (const s of saintsRecords) saintsHashMap[s.docId] = s.hash;

  const prayersHashMap: Record<string, string> = {};
  for (const p of prayerItemsRecords) prayersHashMap[p.docId] = p.hash;

  const mediaHashMap: Record<string, string> = {};
  for (const m of mediaShards) mediaHashMap[m.configKey] = m.hash;

  const extraHashMap: Record<string, string> = {};
  for (const e of extraConfigShards) extraHashMap[e.configKey] = e.hash;

  const manifestHashes: ChunkedManifestHashes = {
    configBodyHash,
    categoriesHash,
    saints: saintsHashMap,
    prayers: prayersHashMap,
    mediaShards: mediaHashMap,
    extraShards: extraHashMap,
  };

  const liturgyConfigPayload: Record<string, unknown> = cleanForFirestore({
    ...workingMain,
    __chunkedSchema: CHUNKED_SCHEMA_VERSION,
    __mediaShardIds: mediaShards.map((s) => s.configKey),
    __extraConfigShardIds: extraConfigShards.map((s) => s.configKey),
    __saintDocIds: saintsRecords.map((s) => s.docId),
    __prayerDocIds: prayerItemsRecords.map((p) => p.docId),
    __docHashes: manifestHashes,
  });

  return {
    liturgyConfigPayload,
    extraConfigShards,
    mediaShards,
    prayerCategories,
    saintsRecords,
    prayerItemsRecords,
    manifestHashes,
  };
}

/**
 * Extracts previously published content hashes and active doc IDs from a `liturgy_config/main` payload.
 */
export function readPreviousManifestState(
  prevMainPayload: Record<string, unknown> | null | undefined
): {
  prevHashes: ChunkedManifestHashes | null;
  prevSaintDocIds: string[];
  prevPrayerDocIds: string[];
  prevMediaShardIds: string[];
  prevExtraShardIds: string[];
} {
  if (!prevMainPayload || typeof prevMainPayload !== 'object') {
    return {
      prevHashes: null,
      prevSaintDocIds: [],
      prevPrayerDocIds: [],
      prevMediaShardIds: [],
      prevExtraShardIds: [],
    };
  }

  const readStringList = (val: unknown): string[] =>
    Array.isArray(val) ? val.filter((id): id is string => typeof id === 'string' && id.length > 0) : [];

  const readHashRecord = (val: unknown): Record<string, string> => {
    if (!val || typeof val !== 'object' || Array.isArray(val)) return {};
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (typeof v === 'string' && v.length > 0) out[k] = v;
    }
    return out;
  };

  const rawHashes = prevMainPayload.__docHashes as Record<string, unknown> | undefined;
  const prevHashes: ChunkedManifestHashes | null =
    rawHashes && typeof rawHashes === 'object'
      ? {
          configBodyHash: typeof rawHashes.configBodyHash === 'string' ? rawHashes.configBodyHash : '',
          categoriesHash: typeof rawHashes.categoriesHash === 'string' ? rawHashes.categoriesHash : '',
          saints: readHashRecord(rawHashes.saints),
          prayers: readHashRecord(rawHashes.prayers),
          mediaShards: readHashRecord(rawHashes.mediaShards),
          extraShards: readHashRecord(rawHashes.extraShards),
        }
      : null;

  return {
    prevHashes,
    prevSaintDocIds: readStringList(prevMainPayload.__saintDocIds),
    prevPrayerDocIds: readStringList(prevMainPayload.__prayerDocIds),
    prevMediaShardIds: readStringList(prevMainPayload.__mediaShardIds),
    prevExtraShardIds: readStringList(prevMainPayload.__extraConfigShardIds),
  };
}

/**
 * Computes the minimal differential set of Firestore writes & deletes required to sync
 * `nextChunks` against the previously published manifest. Unchanged documents are skipped
 * completely, reducing Firestore Enterprise write-unit consumption by 95-99%.
 */
export function planIncrementalChunkedPublish(
  nextChunks: SplitCmsFirestorePayload,
  prevMainPayload: Record<string, unknown> | null | undefined
): IncrementalPublishPlan {
  const {
    prevHashes,
    prevSaintDocIds,
    prevPrayerDocIds,
    prevMediaShardIds,
    prevExtraShardIds,
  } = readPreviousManifestState(prevMainPayload);

  let skippedUnchangedDocs = 0;

  const mediaShardsToWrite: ChunkedConfigShard[] = [];
  for (const shard of nextChunks.mediaShards) {
    if (prevHashes && prevHashes.mediaShards[shard.configKey] === shard.hash) {
      skippedUnchangedDocs += 1;
    } else {
      mediaShardsToWrite.push(shard);
    }
  }

  const extraShardsToWrite: ChunkedConfigShard[] = [];
  for (const shard of nextChunks.extraConfigShards) {
    if (prevHashes && prevHashes.extraShards[shard.configKey] === shard.hash) {
      skippedUnchangedDocs += 1;
    } else {
      extraShardsToWrite.push(shard);
    }
  }

  const writePrayerCategories =
    !prevHashes || prevHashes.categoriesHash !== nextChunks.manifestHashes.categoriesHash;
  if (!writePrayerCategories) {
    skippedUnchangedDocs += 1;
  }

  const saintsToWrite: ChunkedRecordPayload[] = [];
  const activeSaintIds = new Set<string>();
  for (const saint of nextChunks.saintsRecords) {
    activeSaintIds.add(saint.docId);
    if (prevHashes && prevHashes.saints[saint.docId] === saint.hash) {
      skippedUnchangedDocs += 1;
    } else {
      saintsToWrite.push(saint);
    }
  }

  const prayersToWrite: ChunkedRecordPayload[] = [];
  const activePrayerIds = new Set<string>();
  for (const prayer of nextChunks.prayerItemsRecords) {
    activePrayerIds.add(prayer.docId);
    if (prevHashes && prevHashes.prayers[prayer.docId] === prayer.hash) {
      skippedUnchangedDocs += 1;
    } else {
      prayersToWrite.push(prayer);
    }
  }

  const activeMediaIds = new Set(nextChunks.mediaShards.map((s) => s.configKey));
  const activeExtraIds = new Set(nextChunks.extraConfigShards.map((s) => s.configKey));

  const saintIdsToDelete = prevSaintDocIds.filter((id) => !activeSaintIds.has(id));
  const prayerIdsToDelete = prevPrayerDocIds.filter((id) => !activePrayerIds.has(id));
  const mediaShardIdsToDelete = prevMediaShardIds.filter((id) => !activeMediaIds.has(id));
  const extraShardIdsToDelete = prevExtraShardIds.filter((id) => !activeExtraIds.has(id));

  const totalDeleteOps =
    saintIdsToDelete.length +
    prayerIdsToDelete.length +
    mediaShardIdsToDelete.length +
    extraShardIdsToDelete.length;

  const childWritesCount =
    mediaShardsToWrite.length +
    extraShardsToWrite.length +
    (writePrayerCategories ? 1 : 0) +
    saintsToWrite.length +
    prayersToWrite.length;

  const mainBodyChanged =
    !prevHashes || prevHashes.configBodyHash !== nextChunks.manifestHashes.configBodyHash;

  const isNoOp = Boolean(prevHashes) && !mainBodyChanged && childWritesCount === 0 && totalDeleteOps === 0;
  const writeMainConfig = !isNoOp;
  if (!writeMainConfig) {
    skippedUnchangedDocs += 1;
  }

  return {
    isNoOp,
    writeMainConfig,
    writePrayerCategories,
    mediaShardsToWrite,
    extraShardsToWrite,
    saintsToWrite,
    prayersToWrite,
    saintIdsToDelete,
    prayerIdsToDelete,
    mediaShardIdsToDelete,
    extraShardIdsToDelete,
    totalWriteOps: childWritesCount + (writeMainConfig ? 1 : 0),
    totalDeleteOps,
    skippedUnchangedDocs,
  };
}

export interface ReassembleCmsFirestoreInput {
  liturgyConfigPayload: Record<string, unknown>;
  extraConfigShards?: Record<string, Record<string, unknown>>;
  mediaShards?: Record<string, Record<string, unknown>>;
  prayerCategories?: unknown[] | null;
  saintsRecords?: Array<{ orderIndex: number; record: Record<string, unknown> }>;
  prayerItemsRecords?: Array<{ orderIndex: number; record: Record<string, unknown> }>;
  fallbackSnapshot?: Record<string, unknown> | null;
}

/**
 * Reconstructs the complete `CmsDataState` partial object from chunked Firestore documents.
 */
export function reassembleCmsStateFromFirestoreChunks(
  input: ReassembleCmsFirestoreInput
): Record<string, unknown> {
  const merged: Record<string, unknown> = { ...input.liturgyConfigPayload };

  if (input.extraConfigShards) {
    for (const shardPayload of Object.values(input.extraConfigShards)) {
      const fieldKey = shardPayload?.__extraFieldKey;
      if (typeof fieldKey === 'string' && 'value' in shardPayload) {
        merged[fieldKey] = shardPayload.value;
      }
    }
  }

  const mediaLookup = new Map<string, Record<string, string>>();
  if (input.mediaShards) {
    for (const [shardId, shardPayload] of Object.entries(input.mediaShards)) {
      if (shardPayload?.entries && typeof shardPayload.entries === 'object') {
        mediaLookup.set(shardId, shardPayload.entries as Record<string, string>);
      }
    }
  }

  const hydrated =
    mediaLookup.size > 0 || input.fallbackSnapshot
      ? (hydrateMediaPointers(merged, mediaLookup, input.fallbackSnapshot) as Record<
          string,
          unknown
        >)
      : merged;

  delete hydrated.__chunkedSchema;
  delete hydrated.__mediaShardIds;
  delete hydrated.__extraConfigShardIds;
  delete hydrated.__saintDocIds;
  delete hydrated.__prayerDocIds;
  delete hydrated.__docHashes;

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

  return input.fallbackSnapshot
    ? preserveMediaUrlsFromFallback(hydrated, input.fallbackSnapshot)
    : hydrated;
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
 * Returns true if the error is a Firestore daily free-tier quota exhaustion error.
 */
export function isFirestoreQuotaError(error: unknown): boolean {
  if (!error) return false;
  const code =
    typeof error === 'object' && typeof (error as { code?: unknown }).code === 'string'
      ? (error as { code: string }).code
      : '';
  const status =
    typeof error === 'object' && typeof (error as { status?: unknown }).status === 'number'
      ? (error as { status: number }).status
      : null;
  const rawMessage = extractRawErrorMessage(error);
  const isSizeLimitErr = /maximum allowed size|1048576|1,048,576|too large/i.test(rawMessage);
  if (isSizeLimitErr) return false;
  if (status === 429) {
    return true;
  }
  if (
    /quota\s*(limit\s*)?exceeded|free daily (write|read) units|quota metric|\b429\b|too many requests|resource[-_]?exhausted/i.test(
      rawMessage
    )
  ) {
    return true;
  }
  if (code === 'resource-exhausted') {
    return true;
  }
  return false;
}

/**
 * Builds the direct Firebase Console upgrade URL for a Firestore Enterprise free-tier database.
 */
export function buildFirestoreUpgradeUrl(projectId: string, databaseId: string): string {
  return `https://console.firebase.google.com/project/${encodeURIComponent(projectId)}/firestore/databases/${encodeURIComponent(databaseId)}/data?openUpgradeDialog=true`;
}

/**
 * Checks whether a locally cached IndexedDB snapshot is structurally valid enough
 * to participate in manifest-first skipping (avoids skipping when cache is missing/corrupt).
 */
export function hasValidLocalCmsSnapshot(snap: unknown): boolean {
  if (!snap || typeof snap !== 'object' || Array.isArray(snap)) return false;
  const obj = snap as Record<string, unknown>;
  const hasSaints = Array.isArray(obj.saints) && obj.saints.length > 0;
  const hasPrayers = Array.isArray(obj.prayers) && obj.prayers.length > 0;
  const hasBranches = Array.isArray(obj.branches) && obj.branches.length > 0;
  return hasSaints || (Boolean(obj.isInitialized) && (hasPrayers || hasBranches));
}

/**
 * Pure manifest-first read optimization: determines whether `liturgy_config/main`
 * already matches the caller's local IndexedDB snapshot so we can skip scanning
 * `saints_records`, `prayers_items`, `prayers_categories`, and media/config shards.
 * Reduces unchanged page loads from ~110-200+ Firestore read units down to 1 read unit.
 *
 * Critically: `schemaUpgradeNeeded` NEVER forces a full Firestore re-fetch when
 * Cloud `version` and `updatedAt` already match `localSnap`; local code upgrades
 * run strictly in-memory via `hydrateCmsSnapshot` on `localSnap`.
 */
export function shouldSkipFullChunkedCmsFetch(input: {
  hasLocalSnapshot: boolean;
  localVersion: number;
  cloudVersion: number;
  localUpdatedAtIso: string | null;
  cloudUpdatedAtIso: string | null;
  forceFullFetch?: boolean;
  schemaUpgradeNeeded?: boolean;
  pullIfVersionDiffers?: boolean;
}): boolean {
  if (input.forceFullFetch) return false;
  if (!input.hasLocalSnapshot) return false;

  const safeCloudVersion = Math.max(1, Math.floor(Number(input.cloudVersion) || 1));
  const safeLocalVersion = Math.max(0, Math.floor(Number(input.localVersion) || 0));

  if (safeCloudVersion > safeLocalVersion) {
    return false;
  }

  if (input.pullIfVersionDiffers && safeCloudVersion !== safeLocalVersion) {
    return false;
  }

  if (input.cloudUpdatedAtIso && input.cloudUpdatedAtIso !== input.localUpdatedAtIso) {
    return false;
  }

  return true;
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

  if (isFirestoreQuotaError(error)) {
    if (/free daily read units/i.test(rawMessage)) {
      return `Firestore đã chạm giới hạn đọc miễn phí hằng ngày (Free Tier: 50.000 read units/ngày — tự động đặt lại vào 00:00 giờ Thái Bình Dương / ~14:00–15:00 giờ VN). Ứng dụng tiếp tục hoạt động bình thường với dữ liệu cục bộ (IndexedDB). Chi tiết: ${rawMessage}`;
    }
    return `Firestore đã chạm giới hạn ghi miễn phí hằng ngày (Free Tier: 40.000 write units/ngày — tự động đặt lại vào 00:00 giờ Thái Bình Dương / ~14:00–15:00 giờ VN). Dữ liệu của bạn đã lưu an toàn trên máy (IndexedDB). Chi tiết: ${rawMessage}`;
  }

  if (
    error instanceof PublishTimeoutError ||
    code === 'deadline-exceeded' ||
    /15 giây|timeout/i.test(rawMessage)
  ) {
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

  if (/maximum allowed size|1048576|1,048,576|exceeds.*size|too large/i.test(rawMessage)) {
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
