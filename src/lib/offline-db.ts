import Dexie, { type Table } from 'dexie';
import type { ResolvedLiturgicalDay } from '../types/liturgy';
import type { ReadingBookmarkRecord } from '../types/heritage';
import {
  buildSortedChurchSaintBioMap,
  sanitizeChurchSaintBioDoc,
  type ChurchSaintBioRecord,
} from '../services/church-saint-bios';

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
  churchSaintBios!: Table<ChurchSaintBioRecord, string>;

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
    this.version(4).stores({
      liturgyCache: 'cacheKey, [branchCode+languageCode], branchCode, languageCode, dateISO',
      readingBookmarks: 'id, bookId, chapterId, updatedAt',
      cmsSnapshots: 'bundleKey, savedAt',
      editorDrafts: 'draftKey, updatedAt',
      churchSaintBios: 'dateKey, rank',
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

export const PRE_PUBLISH_BACKUP_PREFIX = 'pre_publish_backup_';
export const MAX_PRE_PUBLISH_BACKUPS = 5;
export const PRE_PUBLISH_BACKUP_LOCALSTORAGE_KEY = 'vincentian_pre_publish_backup_latest_v1';
const MAX_LOCALSTORAGE_BACKUP_CHARS = 1_500_000;

export interface PrePublishBackupResult {
  ok: boolean;
  bundleKey: string;
  savedAt: string;
  version: number;
  storedIn: 'both' | 'indexeddb' | 'localstorage' | 'none';
}

export async function clearLocalCmsSnapshots(): Promise<void> {
  try {
    // Preserve automatic pre_publish_backup_* safety snapshots when clearing live CMS cache
    const allKeys = await offlineDb.cmsSnapshots.toCollection().primaryKeys();
    const removableKeys = allKeys.filter(
      (key) => typeof key === 'string' && !key.startsWith(PRE_PUBLISH_BACKUP_PREFIX)
    );
    if (removableKeys.length > 0) {
      await offlineDb.cmsSnapshots.bulkDelete(removableKeys);
    }
  } catch {
    // ignore
  }
}

/**
 * Clears cached liturgical days and live CMS snapshots from IndexedDB while
 * preserving personal user bookmarks, automatic pre-publish backups, and Admin drafts.
 */
export async function clearLocalLiturgicalCaches(): Promise<void> {
  await Promise.all([clearSevenDayLiturgyCache(), clearLocalCmsSnapshots()]);
}

export function buildPrePublishBackupKey(now: Date = new Date()): string {
  const isoSafe = now.toISOString().replace(/[:.]/g, '-');
  return `${PRE_PUBLISH_BACKUP_PREFIX}${isoSafe}`;
}

/**
 * Automatically saves a timestamped local backup into IndexedDB (`offlineDb.cmsSnapshots`
 * with `pre_publish_backup_...` prefix, keeping the most recent `MAX_PRE_PUBLISH_BACKUPS`
 * entries) with a safe `localStorage` fallback so Admin never loses state before publishing.
 */
export async function savePrePublishLocalBackup(
  payload: unknown,
  version: number,
  dataSchemaVersion?: string,
  options?: {
    now?: Date;
    maxBackups?: number;
    storage?: Pick<Storage, 'setItem'> | null;
  }
): Promise<PrePublishBackupResult> {
  const now = options?.now ?? new Date();
  const savedAt = now.toISOString();
  const bundleKey = buildPrePublishBackupKey(now);
  const maxBackups = Math.max(1, options?.maxBackups ?? MAX_PRE_PUBLISH_BACKUPS);

  let savedToIdb = false;
  try {
    await offlineDb.cmsSnapshots.put({
      bundleKey,
      version,
      dataSchemaVersion,
      payload,
      savedAt,
    });
    savedToIdb = true;

    // Rotate pre_publish_backup_* ring buffer in IndexedDB
    const allSnapshots = await offlineDb.cmsSnapshots.toArray();
    const backups = allSnapshots
      .filter((rec) => typeof rec.bundleKey === 'string' && rec.bundleKey.startsWith(PRE_PUBLISH_BACKUP_PREFIX))
      .sort((a, b) => b.savedAt.localeCompare(a.savedAt) || b.bundleKey.localeCompare(a.bundleKey));
    if (backups.length > maxBackups) {
      const toPrune = backups.slice(maxBackups).map((rec) => rec.bundleKey);
      await offlineDb.cmsSnapshots.bulkDelete(toPrune);
    }
  } catch {
    savedToIdb = false;
  }

  let savedToLocalStorage = false;
  const targetStorage =
    options?.storage !== undefined
      ? options.storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;
  if (targetStorage) {
    try {
      const fullSerialized = JSON.stringify({
        bundleKey,
        version,
        dataSchemaVersion,
        savedAt,
        payload,
      });
      if (fullSerialized.length <= MAX_LOCALSTORAGE_BACKUP_CHARS) {
        targetStorage.setItem(PRE_PUBLISH_BACKUP_LOCALSTORAGE_KEY, fullSerialized);
        savedToLocalStorage = true;
      } else {
        targetStorage.setItem(
          PRE_PUBLISH_BACKUP_LOCALSTORAGE_KEY,
          JSON.stringify({
            bundleKey,
            version,
            dataSchemaVersion,
            savedAt,
            storedInIndexedDb: savedToIdb,
            truncatedForQuota: true,
          })
        );
        savedToLocalStorage = true;
      }
    } catch {
      try {
        targetStorage.setItem(
          PRE_PUBLISH_BACKUP_LOCALSTORAGE_KEY,
          JSON.stringify({
            bundleKey,
            version,
            dataSchemaVersion,
            savedAt,
            storedInIndexedDb: savedToIdb,
            quotaFallback: true,
          })
        );
      } catch {
        // Ignore private mode / quota errors
      }
    }
  }

  const storedIn: PrePublishBackupResult['storedIn'] =
    savedToIdb && savedToLocalStorage
      ? 'both'
      : savedToIdb
        ? 'indexeddb'
        : savedToLocalStorage
          ? 'localstorage'
          : 'none';

  return {
    ok: savedToIdb || savedToLocalStorage,
    bundleKey,
    savedAt,
    version,
    storedIn,
  };
}

export async function listPrePublishLocalBackups(): Promise<LocalCmsSnapshotRecord[]> {
  try {
    const allSnapshots = await offlineDb.cmsSnapshots.toArray();
    return allSnapshots
      .filter((rec) => typeof rec.bundleKey === 'string' && rec.bundleKey.startsWith(PRE_PUBLISH_BACKUP_PREFIX))
      .sort((a, b) => b.savedAt.localeCompare(a.savedAt) || b.bundleKey.localeCompare(a.bundleKey));
  } catch {
    return [];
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

export async function loadChurchSaintBiosFromIndexedDb(): Promise<
  Record<string, ChurchSaintBioRecord>
> {
  try {
    const rows = await offlineDb.churchSaintBios.toArray();
    const valid: ChurchSaintBioRecord[] = [];
    for (const row of rows) {
      const sanitized = sanitizeChurchSaintBioDoc(row, row?.dateKey);
      if (sanitized) valid.push(sanitized);
    }
    return buildSortedChurchSaintBioMap(valid);
  } catch {
    return {};
  }
}

export async function saveChurchSaintBiosToIndexedDb(
  map: Record<string, ChurchSaintBioRecord>
): Promise<void> {
  try {
    const records = Object.values(buildSortedChurchSaintBioMap(Object.values(map)));
    await offlineDb.transaction('rw', offlineDb.churchSaintBios, async () => {
      await offlineDb.churchSaintBios.clear();
      if (records.length > 0) {
        await offlineDb.churchSaintBios.bulkPut(records);
      }
    });
  } catch {
    // Ignore IndexedDB quota / restricted sandbox errors
  }
}

export async function upsertChurchSaintBioInIndexedDb(
  record: ChurchSaintBioRecord
): Promise<void> {
  try {
    await offlineDb.churchSaintBios.put(record);
  } catch {
    // ignore
  }
}

export async function deleteChurchSaintBioFromIndexedDb(dateKey: string): Promise<void> {
  try {
    await offlineDb.churchSaintBios.delete(dateKey);
  } catch {
    // ignore
  }
}
