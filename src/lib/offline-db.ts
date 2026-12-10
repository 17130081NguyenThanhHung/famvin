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
  dataSchemaVersion?: string;
  payload: unknown;
  savedAt: string;
}

export interface EditorDraftRecord {
  draftKey: string;
  payload: unknown;
  updatedAt: string;
}

class VincentianOfflineDB extends Dexie {
  liturgyCache!: Table<CachedLiturgicalDayRecord, string>;
  readingBookmarks!: Table<ReadingBookmarkRecord, string>;
  cmsSnapshots!: Table<LocalCmsSnapshotRecord, string>;
  editorDrafts!: Table<EditorDraftRecord, string>;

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
    this.version(3).stores({
      liturgyCache: 'cacheKey, [branchCode+languageCode], branchCode, languageCode, dateISO',
      readingBookmarks: 'id, bookId, chapterId, updatedAt',
      cmsSnapshots: 'bundleKey, savedAt',
      editorDrafts: 'draftKey, updatedAt',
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

export async function clearSevenDayLiturgyCache(): Promise<void> {
  try {
    await offlineDb.liturgyCache.clear();
  } catch {
    // ignore
  }
}

export async function clearLocalCmsSnapshots(): Promise<void> {
  try {
    await offlineDb.cmsSnapshots.clear();
  } catch {
    // ignore
  }
}

/**
 * Clears cached liturgical days and CMS snapshots from IndexedDB while
 * preserving personal user bookmarks and any in-progress Admin drafts.
 */
export async function clearLocalLiturgicalCaches(): Promise<void> {
  await Promise.all([clearSevenDayLiturgyCache(), clearLocalCmsSnapshots()]);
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
  version: number,
  dataSchemaVersion?: string
): Promise<void> {
  try {
    await offlineDb.cmsSnapshots.put({
      bundleKey,
      version,
      dataSchemaVersion,
      payload,
      savedAt: new Date().toISOString(),
    });
  } catch {
    // ignore
  }
}

export async function loadLocalCmsSnapshotRecord<T>(
  bundleKey: string
): Promise<{
  payload: T;
  version: number;
  dataSchemaVersion?: string;
  savedAt: string;
} | null> {
  try {
    const rec = await offlineDb.cmsSnapshots.get(bundleKey);
    if (!rec) return null;
    return {
      payload: rec.payload as T,
      version: rec.version,
      dataSchemaVersion: rec.dataSchemaVersion,
      savedAt: rec.savedAt,
    };
  } catch {
    return null;
  }
}

export async function loadLocalCmsSnapshot<T>(bundleKey: string): Promise<T | null> {
  const rec = await loadLocalCmsSnapshotRecord<T>(bundleKey);
  return rec?.payload ?? null;
}

export async function saveEditorDraft(draftKey: string, payload: unknown): Promise<string | null> {
  try {
    const updatedAt = new Date().toISOString();
    await offlineDb.editorDrafts.put({ draftKey, payload, updatedAt });
    return updatedAt;
  } catch {
    return null;
  }
}

export async function loadEditorDraft<T>(
  draftKey: string
): Promise<{ payload: T; updatedAt: string } | null> {
  try {
    const rec = await offlineDb.editorDrafts.get(draftKey);
    if (!rec) return null;
    return { payload: rec.payload as T, updatedAt: rec.updatedAt };
  } catch {
    return null;
  }
}

export async function deleteEditorDraft(draftKey: string): Promise<void> {
  try {
    await offlineDb.editorDrafts.delete(draftKey);
  } catch {
    // ignore
  }
}
