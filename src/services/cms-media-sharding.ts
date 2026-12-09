/**
 * CMS Portrait Media Sharding Service.
 *
 * Offloads inline base64 `data:` portrait URLs (saints & superiors) out of the monolithic
 * `cms_bundles/core_state` document into size-bounded `cms_bundles/media_portraits_N`
 * shard documents (<= 350 KiB each).
 *
 * Benefits:
 * - Keeps `cms_bundles/core_state` safely well below Firestore's 1 MiB document size limit
 * - Dramatically reduces Firestore write units on everyday text/liturgy/biography edits
 * - Skips re-uploading unchanged portrait shards via content hashing
 * - 100% backward-compatible with legacy inline `data:` URLs in existing snapshots
 */

export const CMS_MEDIA_POINTER_PREFIX = 'cms-media://';
export const DEFAULT_MAX_SHARD_BYTES = 350_000;

export interface MediaShardManifestEntry {
  id: string;
  hash: string;
}

export interface ExtractedMediaShard {
  id: string;
  hash: string;
  entries: Record<string, string>;
}

export interface ShardedPayloadResult {
  slimPayload: Record<string, unknown>;
  shards: ExtractedMediaShard[];
  manifest: MediaShardManifestEntry[];
}

function utf8Bytes(str: string): number {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(str).length;
  }
  return str.length * 2;
}

/**
 * Lightweight deterministic 64-bit-ish hex hash (FNV-1a pair) for change detection on shards.
 */
export function computeMediaShardHash(entries: Record<string, string>): string {
  const keys = Object.keys(entries).sort();
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (const key of keys) {
    const val = entries[key] ?? '';
    for (let i = 0; i < key.length; i++) {
      const c = key.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 0x01000193);
      h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b);
    }
    for (let i = 0; i < val.length; i++) {
      const c = val.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 0x01000193);
      h2 = Math.imul(h2 ^ (c + (i & 255)), 0x85ebca6b);
    }
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

type MediaShardCollection = 'saint' | 'superior' | 'banner';

function makeMediaPointer(collection: MediaShardCollection, id: string): string {
  return `${CMS_MEDIA_POINTER_PREFIX}${collection}/${id}`;
}

function parseMediaPointer(url: unknown): { collection: MediaShardCollection; id: string } | null {
  if (typeof url !== 'string' || !url.startsWith(CMS_MEDIA_POINTER_PREFIX)) return null;
  const rest = url.slice(CMS_MEDIA_POINTER_PREFIX.length);
  const slashIdx = rest.indexOf('/');
  if (slashIdx <= 0) return null;
  const collection = rest.slice(0, slashIdx);
  const id = rest.slice(slashIdx + 1);
  if ((collection !== 'saint' && collection !== 'superior' && collection !== 'banner') || !id) {
    return null;
  }
  return { collection, id };
}

/**
 * Extracts all inline `data:` image URLs from `payload.saints`, `payload.superiors`,
 * and `payload.pageBanners`, replacing them with compact `cms-media://...` pointers and
 * packing the binary data into size-bounded shard documents.
 */
export function extractMediaShardsFromPayload(
  payload: Record<string, unknown>,
  maxShardBytes: number = DEFAULT_MAX_SHARD_BYTES
): ShardedPayloadResult {
  const extractedEntries: Array<{ key: string; dataUrl: string; bytes: number }> = [];

  const cloneCollection = (
    items: unknown,
    collection: 'saint' | 'superior'
  ): unknown => {
    if (!Array.isArray(items)) return items;
    return items.map((item) => {
      if (!item || typeof item !== 'object') return item;
      const rec = item as Record<string, unknown>;
      const id = typeof rec.id === 'string' ? rec.id : '';
      const portraitUrl = rec.portraitUrl;
      if (id && typeof portraitUrl === 'string' && portraitUrl.startsWith('data:')) {
        const key = `${collection}:${id}`;
        extractedEntries.push({
          key,
          dataUrl: portraitUrl,
          bytes: utf8Bytes(key) + utf8Bytes(portraitUrl) + 32,
        });
        return {
          ...rec,
          portraitUrl: makeMediaPointer(collection, id),
        };
      }
      return rec;
    });
  };

  const clonePageBanners = (rawBanners: unknown): unknown => {
    if (!rawBanners || typeof rawBanners !== 'object' || Array.isArray(rawBanners)) {
      return rawBanners;
    }
    const out: Record<string, unknown> = {};
    for (const [bannerId, entry] of Object.entries(rawBanners as Record<string, unknown>)) {
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
        out[bannerId] = entry;
        continue;
      }
      const rec = entry as Record<string, unknown>;
      const imageUrl = rec.imageUrl;
      if (bannerId && typeof imageUrl === 'string' && imageUrl.startsWith('data:')) {
        const key = `banner:${bannerId}`;
        extractedEntries.push({
          key,
          dataUrl: imageUrl,
          bytes: utf8Bytes(key) + utf8Bytes(imageUrl) + 32,
        });
        out[bannerId] = {
          ...rec,
          imageUrl: makeMediaPointer('banner', bannerId),
        };
      } else {
        out[bannerId] = rec;
      }
    }
    return out;
  };

  const nextSaints = cloneCollection(payload.saints, 'saint');
  const nextSuperiors = cloneCollection(payload.superiors, 'superior');
  const nextPageBanners = clonePageBanners(payload.pageBanners);

  // Sort deterministically so unchanged media stay in identical shards with identical hashes
  extractedEntries.sort((a, b) => a.key.localeCompare(b.key));

  const shards: ExtractedMediaShard[] = [];
  let currentEntries: Record<string, string> = {};
  let currentBytes = 0;

  const flushShard = () => {
    if (Object.keys(currentEntries).length === 0) return;
    const id = `media_portraits_${shards.length}`;
    const hash = computeMediaShardHash(currentEntries);
    shards.push({
      id,
      hash,
      entries: currentEntries,
    });
    currentEntries = {};
    currentBytes = 0;
  };

  for (const item of extractedEntries) {
    if (currentBytes > 0 && currentBytes + item.bytes > maxShardBytes) {
      flushShard();
    }
    currentEntries[item.key] = item.dataUrl;
    currentBytes += item.bytes;
  }
  flushShard();

  const manifest: MediaShardManifestEntry[] = shards.map((s) => ({
    id: s.id,
    hash: s.hash,
  }));

  const slimPayload: Record<string, unknown> = {
    ...payload,
    ...(nextSaints !== undefined ? { saints: nextSaints } : {}),
    ...(nextSuperiors !== undefined ? { superiors: nextSuperiors } : {}),
    ...(nextPageBanners !== undefined ? { pageBanners: nextPageBanners } : {}),
  };

  if (manifest.length > 0) {
    slimPayload.mediaShardManifest = manifest;
  } else {
    delete slimPayload.mediaShardManifest;
  }

  return {
    slimPayload,
    shards,
    manifest,
  };
}

/**
 * Extracts valid shard manifest entries from a downloaded `core_state` payload.
 */
export function readMediaShardManifest(
  payload: Record<string, unknown> | null | undefined
): MediaShardManifestEntry[] {
  if (!payload || !Array.isArray(payload.mediaShardManifest)) return [];
  const valid: MediaShardManifestEntry[] = [];
  for (const entry of payload.mediaShardManifest) {
    if (
      entry &&
      typeof entry === 'object' &&
      typeof (entry as Record<string, unknown>).id === 'string' &&
      /^[a-zA-Z0-9_-]{2,64}$/.test((entry as Record<string, unknown>).id as string)
    ) {
      valid.push({
        id: (entry as Record<string, unknown>).id as string,
        hash:
          typeof (entry as Record<string, unknown>).hash === 'string'
            ? ((entry as Record<string, unknown>).hash as string)
            : '',
      });
    }
  }
  return valid;
}

/**
 * Re-attaches sharded `data:` URLs from fetched shard documents back onto `saints`,
 * `superiors`, and `pageBanners`, removing the internal `mediaShardManifest` field.
 */
export function rehydrateMediaShardsIntoPayload<T extends Record<string, unknown>>(
  payload: T,
  shardEntriesById: Record<string, Record<string, string>>
): T {
  const mergedLookup: Record<string, string> = {};
  for (const entries of Object.values(shardEntriesById)) {
    if (!entries || typeof entries !== 'object') continue;
    for (const [k, v] of Object.entries(entries)) {
      if (typeof v === 'string' && v.startsWith('data:')) {
        mergedLookup[k] = v;
      }
    }
  }

  const restoreCollection = (items: unknown): unknown => {
    if (!Array.isArray(items)) return items;
    return items.map((item) => {
      if (!item || typeof item !== 'object') return item;
      const rec = item as Record<string, unknown>;
      const ptr = parseMediaPointer(rec.portraitUrl);
      if (!ptr) return rec;
      const key = `${ptr.collection}:${ptr.id}`;
      const restored = mergedLookup[key];
      if (restored) {
        return {
          ...rec,
          portraitUrl: restored,
        };
      }
      // If a shard could not be loaded (e.g. offline), clear the unresolved pointer cleanly
      const copy = { ...rec };
      delete copy.portraitUrl;
      return copy;
    });
  };

  const restorePageBanners = (rawBanners: unknown): unknown => {
    if (!rawBanners || typeof rawBanners !== 'object' || Array.isArray(rawBanners)) {
      return rawBanners;
    }
    const out: Record<string, unknown> = {};
    for (const [bannerId, entry] of Object.entries(rawBanners as Record<string, unknown>)) {
      if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
        out[bannerId] = entry;
        continue;
      }
      const rec = entry as Record<string, unknown>;
      const ptr = parseMediaPointer(rec.imageUrl);
      if (!ptr) {
        out[bannerId] = rec;
        continue;
      }
      const key = `${ptr.collection}:${ptr.id}`;
      const restored = mergedLookup[key];
      if (restored) {
        out[bannerId] = {
          ...rec,
          imageUrl: restored,
        };
      } else {
        const copy = { ...rec };
        delete copy.imageUrl;
        out[bannerId] = copy;
      }
    }
    return out;
  };

  const out: Record<string, unknown> = { ...payload };
  delete out.mediaShardManifest;
  if ('saints' in out) {
    out.saints = restoreCollection(out.saints);
  }
  if ('superiors' in out) {
    out.superiors = restoreCollection(out.superiors);
  }
  if ('pageBanners' in out) {
    out.pageBanners = restorePageBanners(out.pageBanners);
  }
  return out as T;
}
