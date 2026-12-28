import type { PersistentCmsState } from './cms-persistence';
import {
  compareDataSchemaVersion,
  DATA_SCHEMA_VERSION,
  needsDataSchemaUpgrade,
  VISIBLE_VINCENTIAN_BRANCH_CODES,
} from './data-schema-version';
import {
  buildPrePublishBackupKey,
  MAX_PRE_PUBLISH_BACKUPS,
  PRE_PUBLISH_BACKUP_LOCALSTORAGE_KEY,
  PRE_PUBLISH_BACKUP_PREFIX,
  type LocalCmsSnapshotRecord,
  type PrePublishBackupResult,
} from '../lib/offline-db';

export const CLOUD_SYNC_CHECKPOINT_STORAGE_KEY = 'vincentian_cloud_sync_checkpoint_v1';
export const FOREGROUND_SYNC_CHECK_COOLDOWN_MS = 60 * 1000;

export type PublishBlockerCode =
  | 'EMPTY_SAINTS'
  | 'EMPTY_BRANCHES'
  | 'MISSING_REQUIRED_BRANCH_CM'
  | 'MISSING_REQUIRED_BRANCH_DC'
  | 'EMPTY_PRAYERS'
  | 'EMPTY_PRAYER_CATEGORIES'
  | 'EMPTY_HERITAGE_PROVINCES'
  | 'EMPTY_HERITAGE_TIMELINE'
  | 'EMPTY_CELEBRATIONS';

export interface PublishBlockerIssue {
  code: PublishBlockerCode;
  vi: string;
  en: string;
}

export interface PublishSafetyValidationResult {
  ok: boolean;
  issues: PublishBlockerIssue[];
}

export interface CmsCoreBaselineCounts {
  saintsCount?: number;
  branchesCount?: number;
  prayersCount?: number;
  prayerCategoriesCount?: number;
  provincesCount?: number;
  superiorsCount?: number;
  celebrationsCount?: number;
}

export type PublishableCmsCandidate = Partial<PersistentCmsState> & {
  heritageProvinces?: unknown[];
  heritageTimeline?: unknown[];
};

/**
 * Extracts core collection counts from a CMS state for abnormal drop-to-zero detection.
 */
export function extractCmsCoreBaselineCounts(
  state: PublishableCmsCandidate | null | undefined
): CmsCoreBaselineCounts {
  if (!state || typeof state !== 'object') return {};
  const provinces = Array.isArray(state.heritageProvinces)
    ? state.heritageProvinces
    : Array.isArray(state.provinces)
      ? state.provinces
      : [];
  const timeline = Array.isArray(state.heritageTimeline)
    ? state.heritageTimeline
    : Array.isArray(state.superiors)
      ? state.superiors
      : [];
  return {
    saintsCount: Array.isArray(state.saints) ? state.saints.length : 0,
    branchesCount: Array.isArray(state.branches) ? state.branches.length : 0,
    prayersCount: Array.isArray(state.prayers) ? state.prayers.length : 0,
    prayerCategoriesCount: Array.isArray(state.prayerCategories)
      ? state.prayerCategories.length
      : 0,
    provincesCount: provinces.length,
    superiorsCount: timeline.length,
    celebrationsCount: Array.isArray(state.celebrations) ? state.celebrations.length : 0,
  };
}

/**
 * Pre-Publish Empty / Abnormal Data Blocker:
 * Prevents accidental Cloud wipes when essential datasets are unexpectedly empty or missing
 * required Vincentian branches (`CM` / `DC`).
 */
export function validateCmsBeforePublish(
  candidate: PublishableCmsCandidate | null | undefined,
  baseline?: CmsCoreBaselineCounts | null
): PublishSafetyValidationResult {
  const issues: PublishBlockerIssue[] = [];

  if (!candidate || typeof candidate !== 'object') {
    return {
      ok: false,
      issues: [
        {
          code: 'EMPTY_SAINTS',
          vi: 'Gói dữ liệu CMS không hợp lệ hoặc trống rỗng — đã chặn xuất bản để bảo vệ Firestore Cloud.',
          en: 'Invalid or empty CMS payload — publish blocked to protect Firestore Cloud.',
        },
      ],
    };
  }

  // 1. Vincentian Saints & Blesseds (`VincentianSaintRecord`)
  if (!Array.isArray(candidate.saints) || candidate.saints.length === 0) {
    issues.push({
      code: 'EMPTY_SAINTS',
      vi: 'Danh sách Các Thánh & Chân phước Vinh Sơn (saints) đang rỗng (0 hồ sơ).',
      en: 'Vincentian Saints & Blesseds (saints) is abnormally empty (0 records).',
    });
  }

  // 2. Vincentian Branches & mandatory CM / DC rules
  const branches = Array.isArray(candidate.branches) ? candidate.branches : [];
  if (branches.length === 0) {
    issues.push({
      code: 'EMPTY_BRANCHES',
      vi: 'Danh sách Nhánh Hội dòng (branches) đang rỗng (0 nhánh).',
      en: 'Vincentian Branches list (branches) is abnormally empty (0 branches).',
    });
  } else {
    const branchCodes = new Set(
      branches
        .map((b) => (b && typeof b.code === 'string' ? b.code.trim().toUpperCase() : ''))
        .filter(Boolean)
    );
    for (const requiredCode of VISIBLE_VINCENTIAN_BRANCH_CODES) {
      if (!branchCodes.has(requiredCode)) {
        if (requiredCode === 'CM') {
          issues.push({
            code: 'MISSING_REQUIRED_BRANCH_CM',
            vi: 'Thiếu nhánh bắt buộc CM (Tu Hội Truyền Giáo) trong danh sách branches.',
            en: 'Missing required branch CM (Congregation of the Mission) in branches.',
          });
        } else if (requiredCode === 'DC') {
          issues.push({
            code: 'MISSING_REQUIRED_BRANCH_DC',
            vi: 'Thiếu nhánh bắt buộc DC (Nữ Tử Bác Ái) trong danh sách branches.',
            en: 'Missing required branch DC (Daughters of Charity) in branches.',
          });
        }
      }
    }
  }

  // 3. Core Prayers & Prayer Categories
  const prayers = Array.isArray(candidate.prayers) ? candidate.prayers : [];
  if ((baseline?.prayersCount ?? 1) > 0 && prayers.length === 0) {
    issues.push({
      code: 'EMPTY_PRAYERS',
      vi: 'Kho Kinh Nguyện Gia Đình Vinh Sơn (prayers) đột ngột về 0 mục.',
      en: 'Vincentian Prayer Treasury (prayers) unexpectedly dropped to 0 items.',
    });
  }

  const prayerCategories = Array.isArray(candidate.prayerCategories)
    ? candidate.prayerCategories
    : [];
  if ((baseline?.prayerCategoriesCount ?? 1) > 0 && prayerCategories.length === 0) {
    issues.push({
      code: 'EMPTY_PRAYER_CATEGORIES',
      vi: 'Danh mục Kinh Nguyện (prayerCategories) đột ngột về 0 mục.',
      en: 'Prayer Categories (prayerCategories) unexpectedly dropped to 0 items.',
    });
  }

  // 4. Heritage Provinces (`provinces` / `heritageProvinces`)
  const provinces = Array.isArray(candidate.heritageProvinces)
    ? candidate.heritageProvinces
    : Array.isArray(candidate.provinces)
      ? candidate.provinces
      : [];
  if ((baseline?.provincesCount ?? 1) > 0 && provinces.length === 0) {
    issues.push({
      code: 'EMPTY_HERITAGE_PROVINCES',
      vi: 'Dữ liệu Bản đồ Tỉnh dòng Di sản (provinces / heritageProvinces) đột ngột về 0 mục.',
      en: 'Heritage Global Provinces (provinces / heritageProvinces) unexpectedly dropped to 0 items.',
    });
  }

  // 5. Heritage Timeline / Superiors General (`superiors` / `heritageTimeline`)
  const timeline = Array.isArray(candidate.heritageTimeline)
    ? candidate.heritageTimeline
    : Array.isArray(candidate.superiors)
      ? candidate.superiors
      : [];
  if ((baseline?.superiorsCount ?? 1) > 0 && timeline.length === 0) {
    issues.push({
      code: 'EMPTY_HERITAGE_TIMELINE',
      vi: 'Dữ liệu Dòng thời gian Bề Trên Tổng Quyền Di sản (superiors / heritageTimeline) đột ngột về 0 mục.',
      en: 'Heritage Timeline / Superiors General (superiors / heritageTimeline) unexpectedly dropped to 0 items.',
    });
  }

  // 6. Core Liturgical Celebrations
  const celebrations = Array.isArray(candidate.celebrations) ? candidate.celebrations : [];
  if ((baseline?.celebrationsCount ?? 1) > 0 && celebrations.length === 0) {
    issues.push({
      code: 'EMPTY_CELEBRATIONS',
      vi: 'Lịch Lễ Phụng Vụ (celebrations) đột ngột về 0 mục.',
      en: 'Liturgical Celebrations (celebrations) unexpectedly dropped to 0 items.',
    });
  }

  return {
    ok: issues.length === 0,
    issues,
  };
}

export function formatPublishBlockerMessage(
  result: PublishSafetyValidationResult,
  lang: string = 'vi'
): string {
  if (result.ok || result.issues.length === 0) return '';
  const isVi = lang === 'vi';
  const details = result.issues.map((i) => (isVi ? i.vi : i.en)).join(' ');
  return isVi
    ? `Đã chặn xuất bản lên Firestore để chống ghi đè dữ liệu bất thường: ${details} Vui lòng nhấn "Tải dữ liệu" từ Cloud hoặc khôi phục bản sao lưu trước khi xuất bản.`
    : `Blocked publish to Firestore to prevent abnormal data overwrite: ${details} Please "Pull from Cloud" or restore a backup before publishing.`;
}

// ---------------------------------------------------------------------------
// Cloud Sync Checkpoint & Pre-Publish Conflict Detection
// ---------------------------------------------------------------------------

export interface CloudSyncCheckpoint {
  lastSyncedCloudUpdatedAt: string | null;
  lastSyncedCloudVersion: number | null;
  lastSyncedDataVersion: string | null;
}

export interface CloudManifestSnapshot {
  version: number;
  updatedAtIso: string | null;
  dataSchemaVersion?: string | null;
  updatedBy?: string | null;
}

export type PublishConflictReason =
  | 'cloud_updated_at_newer'
  | 'cloud_version_newer'
  | 'cloud_schema_newer';

export interface PublishConflictCheckResult {
  hasConflict: boolean;
  reasons: PublishConflictReason[];
  cloudVersion: number;
  cloudUpdatedAtIso: string | null;
  cloudDataVersion: string | null;
  cloudUpdatedBy: string | null;
  localSyncedVersion: number | null;
  localSyncedUpdatedAtIso: string | null;
  localSyncedDataVersion: string | null;
  localCurrentVersion: number;
}

export function loadCloudSyncCheckpoint(
  storage?: Pick<Storage, 'getItem'> | null
): CloudSyncCheckpoint {
  const empty: CloudSyncCheckpoint = {
    lastSyncedCloudUpdatedAt: null,
    lastSyncedCloudVersion: null,
    lastSyncedDataVersion: null,
  };
  const target =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;
  if (!target) return empty;

  try {
    const raw = target.getItem(CLOUD_SYNC_CHECKPOINT_STORAGE_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<CloudSyncCheckpoint>;
    return {
      lastSyncedCloudUpdatedAt:
        typeof parsed.lastSyncedCloudUpdatedAt === 'string' && parsed.lastSyncedCloudUpdatedAt
          ? parsed.lastSyncedCloudUpdatedAt
          : null,
      lastSyncedCloudVersion:
        typeof parsed.lastSyncedCloudVersion === 'number' &&
        Number.isFinite(parsed.lastSyncedCloudVersion)
          ? Math.max(1, Math.floor(parsed.lastSyncedCloudVersion))
          : null,
      lastSyncedDataVersion:
        typeof parsed.lastSyncedDataVersion === 'string' && parsed.lastSyncedDataVersion
          ? parsed.lastSyncedDataVersion
          : null,
    };
  } catch {
    return empty;
  }
}

export function saveCloudSyncCheckpoint(
  checkpoint: CloudSyncCheckpoint,
  storage?: Pick<Storage, 'setItem'> | null
): void {
  const target =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;
  if (!target) return;
  try {
    target.setItem(CLOUD_SYNC_CHECKPOINT_STORAGE_KEY, JSON.stringify(checkpoint));
  } catch {
    // Ignore quota/private mode errors
  }
}

function parseIsoMs(iso: string | null | undefined): number | null {
  if (!iso || typeof iso !== 'string') return null;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : null;
}

/**
 * Compares lightweight Firestore `liturgy_config/main` metadata against this browser's
 * last synced checkpoint (`lastSyncedCloudUpdatedAt`, `lastSyncedCloudVersion`, `lastSyncedDataVersion`).
 * Returns `hasConflict: true` whenever Cloud is strictly newer than what this browser last synced.
 */
export function detectCloudPublishConflict(input: {
  cloud: CloudManifestSnapshot | null;
  checkpoint: CloudSyncCheckpoint;
  localCurrentVersion: number;
}): PublishConflictCheckResult {
  const { cloud, checkpoint, localCurrentVersion } = input;
  const safeLocalCurrent = Math.max(1, Math.floor(Number(localCurrentVersion) || 1));

  if (!cloud) {
    return {
      hasConflict: false,
      reasons: [],
      cloudVersion: 0,
      cloudUpdatedAtIso: null,
      cloudDataVersion: null,
      cloudUpdatedBy: null,
      localSyncedVersion: checkpoint.lastSyncedCloudVersion,
      localSyncedUpdatedAtIso: checkpoint.lastSyncedCloudUpdatedAt,
      localSyncedDataVersion: checkpoint.lastSyncedDataVersion,
      localCurrentVersion: safeLocalCurrent,
    };
  }

  const cloudVersion = Math.max(1, Math.floor(Number(cloud.version) || 1));
  const cloudUpdatedAtIso = cloud.updatedAtIso ?? null;
  const cloudDataVersion = cloud.dataSchemaVersion ?? null;
  const reasons: PublishConflictReason[] = [];

  const cloudMs = parseIsoMs(cloudUpdatedAtIso);
  const localSyncedMs = parseIsoMs(checkpoint.lastSyncedCloudUpdatedAt);

  // 1. Cloud updatedAt is newer than lastSyncedCloudUpdatedAt
  if (cloudMs !== null && localSyncedMs !== null) {
    if (cloudMs > localSyncedMs) {
      reasons.push('cloud_updated_at_newer');
    }
  } else if (
    cloudMs !== null &&
    localSyncedMs === null &&
    checkpoint.lastSyncedCloudVersion === null
  ) {
    // Browser has never synced with an already-populated Cloud dataset
    reasons.push('cloud_updated_at_newer');
  }

  // 2. Cloud numeric version is newer than lastSyncedCloudVersion
  if (
    checkpoint.lastSyncedCloudVersion !== null &&
    cloudVersion > checkpoint.lastSyncedCloudVersion
  ) {
    reasons.push('cloud_version_newer');
  } else if (
    checkpoint.lastSyncedCloudVersion === null &&
    checkpoint.lastSyncedCloudUpdatedAt === null &&
    cloudVersion > 1 &&
    !reasons.includes('cloud_updated_at_newer')
  ) {
    reasons.push('cloud_version_newer');
  }

  // 3. Cloud dataSchemaVersion (`dataVersion`) is newer than lastSyncedDataVersion
  if (
    cloudDataVersion &&
    checkpoint.lastSyncedDataVersion &&
    compareDataSchemaVersion(checkpoint.lastSyncedDataVersion, cloudDataVersion) < 0
  ) {
    reasons.push('cloud_schema_newer');
  }

  return {
    hasConflict: reasons.length > 0,
    reasons,
    cloudVersion,
    cloudUpdatedAtIso,
    cloudDataVersion,
    cloudUpdatedBy: cloud.updatedBy ?? null,
    localSyncedVersion: checkpoint.lastSyncedCloudVersion,
    localSyncedUpdatedAtIso: checkpoint.lastSyncedCloudUpdatedAt,
    localSyncedDataVersion: checkpoint.lastSyncedDataVersion,
    localCurrentVersion: safeLocalCurrent,
  };
}

// ---------------------------------------------------------------------------
// Cross-Device Versioned Auto-Sync Evaluator
// ---------------------------------------------------------------------------

export interface CrossDeviceAutoSyncCheckInput {
  storedSchemaVersion: string | null;
  targetSchemaVersion?: string;
  cloud: CloudManifestSnapshot | null;
  checkpoint: CloudSyncCheckpoint;
  localVersion: number;
  unsavedAdminChangesCount?: number;
}

export interface CrossDeviceAutoSyncDecision {
  shouldSync: boolean;
  reason: 'schema_upgrade' | 'cloud_version_newer' | 'cloud_updated_at_newer' | 'none';
}

/**
 * Decides whether a returning device (on boot or foreground/tab focus) should automatically
 * pull the latest Cloud bundle into React state + IndexedDB while preserving 100% of user preferences.
 * Never silently clobbers unsaved Admin edits (`unsavedAdminChangesCount > 0`).
 */
export function evaluateCrossDeviceAutoSync(
  input: CrossDeviceAutoSyncCheckInput
): CrossDeviceAutoSyncDecision {
  const unsaved = Math.max(0, Math.floor(Number(input.unsavedAdminChangesCount) || 0));
  if (unsaved > 0) {
    return { shouldSync: false, reason: 'none' };
  }

  const targetSchema = input.targetSchemaVersion ?? DATA_SCHEMA_VERSION;
  if (needsDataSchemaUpgrade(input.storedSchemaVersion, targetSchema)) {
    return { shouldSync: true, reason: 'schema_upgrade' };
  }

  if (!input.cloud) {
    return { shouldSync: false, reason: 'none' };
  }

  const cloudVersion = Math.max(1, Math.floor(Number(input.cloud.version) || 1));
  const knownVersion = Math.max(
    Math.max(0, Math.floor(Number(input.localVersion) || 0)),
    input.checkpoint.lastSyncedCloudVersion ?? 0
  );

  if (cloudVersion > knownVersion) {
    return { shouldSync: true, reason: 'cloud_version_newer' };
  }

  if (
    input.cloud.dataSchemaVersion &&
    input.checkpoint.lastSyncedDataVersion &&
    compareDataSchemaVersion(input.checkpoint.lastSyncedDataVersion, input.cloud.dataSchemaVersion) <
      0
  ) {
    return { shouldSync: true, reason: 'schema_upgrade' };
  }

  const cloudMs = parseIsoMs(input.cloud.updatedAtIso);
  const syncedMs = parseIsoMs(input.checkpoint.lastSyncedCloudUpdatedAt);
  if (cloudMs !== null && (syncedMs === null || cloudMs > syncedMs)) {
    return { shouldSync: true, reason: 'cloud_updated_at_newer' };
  }

  return { shouldSync: false, reason: 'none' };
}

// ---------------------------------------------------------------------------
// Testable Dependency-Injected Local Pre-Publish Backup Store Helper
// ---------------------------------------------------------------------------

export interface PrePublishBackupStoreAdapter {
  put: (record: LocalCmsSnapshotRecord) => Promise<void>;
  listAll: () => Promise<LocalCmsSnapshotRecord[]>;
  bulkDelete: (keys: string[]) => Promise<void>;
}

/**
 * Pure, testable implementation of timestamped pre-publish local backup rotation
 * (`pre_publish_backup_*` in IndexedDB + safe localStorage fallback).
 */
export async function runPrePublishBackupWithAdapter(input: {
  payload: unknown;
  version: number;
  dataSchemaVersion?: string;
  adapter: PrePublishBackupStoreAdapter;
  storage?: Pick<Storage, 'setItem'> | null;
  now?: Date;
  maxBackups?: number;
}): Promise<PrePublishBackupResult> {
  const now = input.now ?? new Date();
  const savedAt = now.toISOString();
  const bundleKey = buildPrePublishBackupKey(now);
  const maxBackups = Math.max(1, input.maxBackups ?? MAX_PRE_PUBLISH_BACKUPS);

  let savedToIdb = false;
  try {
    await input.adapter.put({
      bundleKey,
      version: input.version,
      dataSchemaVersion: input.dataSchemaVersion,
      payload: input.payload,
      savedAt,
    });
    savedToIdb = true;

    const all = await input.adapter.listAll();
    const backups = all
      .filter((r) => typeof r.bundleKey === 'string' && r.bundleKey.startsWith(PRE_PUBLISH_BACKUP_PREFIX))
      .sort((a, b) => b.savedAt.localeCompare(a.savedAt) || b.bundleKey.localeCompare(a.bundleKey));
    if (backups.length > maxBackups) {
      await input.adapter.bulkDelete(backups.slice(maxBackups).map((r) => r.bundleKey));
    }
  } catch {
    savedToIdb = false;
  }

  let savedToStorage = false;
  if (input.storage) {
    try {
      input.storage.setItem(
        PRE_PUBLISH_BACKUP_LOCALSTORAGE_KEY,
        JSON.stringify({
          bundleKey,
          version: input.version,
          dataSchemaVersion: input.dataSchemaVersion,
          savedAt,
          payload: input.payload,
        })
      );
      savedToStorage = true;
    } catch {
      savedToStorage = false;
    }
  }

  return {
    ok: savedToIdb || savedToStorage,
    bundleKey,
    savedAt,
    version: input.version,
    storedIn:
      savedToIdb && savedToStorage
        ? 'both'
        : savedToIdb
          ? 'indexeddb'
          : savedToStorage
            ? 'localstorage'
            : 'none',
  };
}

export function formatCloudConflictTimestamp(
  isoString: string | null | undefined,
  lang: string = 'vi'
): string {
  if (!isoString) {
    return lang === 'vi' ? 'Chưa đồng bộ trước đó' : 'Not previously synced';
  }
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  const locale = lang === 'vi' ? 'vi-VN' : 'en-US';
  try {
    return new Intl.DateTimeFormat(locale, {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).format(date);
  } catch {
    return date.toISOString();
  }
}
