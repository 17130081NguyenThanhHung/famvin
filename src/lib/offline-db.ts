import Dexie, { type Table } from 'dexie';
import type { ResolvedLiturgicalDay } from '../types/liturgy';
import type { ReadingBookmarkRecord } from '../types/heritage';

export interface CachedLiturgicalDayRecord {
  cacheKey: string; // `${branchCode}__${languageCode}__${dateISO}`
  branchCode: string;
  languageCode: string;
  dateISO: string;
  resolved: ResolvedLiturgicalDay;
  cachedAt: string;
}

export interface LocalCmsSnapshotRecord {
  bundleKey: string;
  version: number;
  payload: unknown;
  savedAt: string;
}

class VincentianOfflineDB extends Dexie {
  liturgyCache!: Table<CachedLiturgicalDayRecord, string>;
  readingBookmarks!: Table<ReadingBookmarkRecord, string>;
  cmsSnapshots!: Table<LocalCmsSnapshotRecord, string>;

  constructor() {
    super('vincentian_liturgy_offline_v1');
    this.version(1).stores({
      liturgyCache: 'cacheKey, branchCode, languageCode, dateISO',
      readingBookmarks: 'id, bookId, chapterId, updatedAt',
      cmsSnapshots: 'bundleKey, savedAt',
    });
    this.version(2).stores({
      liturgyCache: 'cacheKey, [branchCode+languageCode], branchCode, languageCode, dateISO',
      readingBookmarks: 'id, bookId, chapterId, updatedAt',
      cmsSnapshots: 'bundleKey, savedAt',
    });
  }
}

export const offlineDb = new VincentianOfflineDB();

export async function saveSevenDayOfflinePack(
  records: CachedLiturgicalDayRecord[]
): Promise<number> {
  try {
    await offlineDb.liturgyCache.bulkPut(records);
    return records.length;
  } catch {
    return 0;
  }
}

export async function countCachedDays(branchCode: string, languageCode: string): Promise<number> {
  try {
    return await offlineDb.liturgyCache
      .where({ branchCode, languageCode })
      .count();
  } catch {
    return 0;
  }
}

export async function upsertLocalBookmark(record: ReadingBookmarkRecord): Promise<void> {
  try {
    await offlineDb.readingBookmarks.put(record);
  } catch {
    // ignore IndexedDB quota errors in restricted sandboxes
  }
}

export async function getAllLocalBookmarks(): Promise<ReadingBookmarkRecord[]> {
  try {
    return await offlineDb.readingBookmarks.orderBy('updatedAt').reverse().toArray();
  } catch {
    return [];
  }
}

export async function deleteLocalBookmark(id: string): Promise<void> {
  try {
    await offlineDb.readingBookmarks.delete(id);
  } catch {
    // ignore
  }
}

export async function saveLocalCmsSnapshot(
  bundleKey: string,
  payload: unknown,
  version: number
): Promise<void> {
  try {
    await offlineDb.cmsSnapshots.put({
      bundleKey,
      version,
      payload,
      savedAt: new Date().toISOString(),
    });
  } catch {
    // ignore
  }
}

export async function loadLocalCmsSnapshot<T>(bundleKey: string): Promise<T | null> {
  try {
    const rec = await offlineDb.cmsSnapshots.get(bundleKey);
    return (rec?.payload as T) ?? null;
  } catch {
    return null;
  }
}
