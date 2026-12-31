import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  INITIAL_BRANCHES,
  INITIAL_CELEBRATIONS,
  INITIAL_CUSTOM_FONTS,
  INITIAL_HOURS_CONTENT,
  INITIAL_LANGUAGES,
  INITIAL_MASS_CONTENT,
  INITIAL_MODULE_VISIBILITY,
  INITIAL_OVERRIDES,
  INITIAL_RANKS,
  INITIAL_UI_TRANSLATIONS,
} from '../data/liturgy-seed';
import { INITIAL_SAINTS } from '../data/saints-seed';
import {
  INITIAL_BOOKS,
  INITIAL_PRAYERS,
  INITIAL_PROVINCES,
  INITIAL_SUPERIORS,
} from '../data/heritage-seed';
import type {
  BranchOverrideRecord,
  CelebrationRecord,
  CustomFontConfig,
  HoursContentBundle,
  LanguageItem,
  LiturgicalHourType,
  MassContentBundle,
  ModuleVisibilityConfig,
  RankRuleRecord,
  VincentianBranch,
} from '../types/liturgy';
import type {
  GlobalProvinceItem,
  LibraryBook,
  ReadingBookmarkRecord,
  SaintProfile,
  SuperiorGeneralProfile,
  VincentianPrayerItem,
} from '../types/heritage';
import {
  auth,
  deleteChurchSaintBioFromCloud,
  fetchChunkedCmsFromServer,
  fetchChurchSaintBiosFromCloud,
  fetchCloudManifestMetadata,
  fetchCmsBundleFromServer,
  fetchGlobalAnalyticsBundle,
  fetchRecentDailyAnalytics,
  FIRESTORE_UPGRADE_CONSOLE_URL,
  isSessionReadQuotaExhausted,
  publishChunkedCmsToFirestore,
  resolveAndAutoLinkAdminRole,
  resolveGoogleRedirectSignIn,
  saveChurchSaintBioToCloud,
  signInWithGoogle,
  signOutAccount,
  upsertDailyAnalyticsRecord,
} from '../lib/firebase';
import {
  clearGoogleAuthRedirectPending,
  formatGoogleAuthErrorMessage,
  hasPendingGoogleAuthRedirect,
} from '../services/google-auth-fallback';
import {
  FIRESTORE_PUBLISH_TIMEOUT_MS,
  formatPublishErrorMessage,
  hasValidLocalCmsSnapshot,
  isFirestoreQuotaError,
  preserveMediaUrlsFromFallback,
} from '../services/firestore-chunked-cms';
import {
  isBootstrappedSuperAdminUser,
  resolveAdminAccessState,
  type AdminAccessState,
  type AdminInviteRecord,
  type AdminRoleRecord,
} from '../services/admin-auth';
import {
  loadLocalAnalyticsMap,
  recordLocalAnalyticsEvent,
  type DailyAnalyticsRecord,
} from '../services/admin-analytics';
import {
  ensureAndTouchLocalVisitorSession,
  loadLocalVisitorProfile,
  saveLocalVisitorProfile,
  type GlobalAnalyticsBundle,
  type LocalVisitorProfile,
} from '../services/global-visitor-analytics';
import {
  clearSevenDayLiturgyCache,
  countCachedDays,
  deleteChurchSaintBioFromIndexedDb,
  deleteLocalBookmark,
  getAllLocalBookmarks,
  loadChurchSaintBiosFromIndexedDb,
  loadLocalCmsSnapshotRecord,
  saveChurchSaintBiosToIndexedDb,
  saveLocalCmsSnapshot,
  savePrePublishLocalBackup,
  saveSevenDayOfflinePack,
  upsertChurchSaintBioInIndexedDb,
  upsertLocalBookmark,
} from '../lib/offline-db';
import {
  buildSortedChurchSaintBioMap,
  hasChurchSaintBiosStoredCache,
  isPermissionDeniedError,
  isValidMonthDayKey,
  loadChurchSaintBiosFromLocalStorage,
  loadChurchSaintBiosLastSyncMs,
  saveChurchSaintBiosLastSyncMs,
  saveChurchSaintBiosToLocalStorage,
  shouldFetchChurchSaintBiosFromCloud,
  syncChurchSaintBiosPreservingCache,
  validateChurchSaintBioInput,
  type ChurchSaintBioInput,
  type ChurchSaintBioRecord,
  type ChurchSaintBioRefreshResult,
} from '../services/church-saint-bios';
import {
  detectCloudPublishConflict,
  extractCmsCoreBaselineCounts,
  FOREGROUND_SYNC_CHECK_COOLDOWN_MS,
  formatPublishBlockerMessage,
  loadCloudSyncCheckpoint,
  saveCloudSyncCheckpoint,
  validateCmsBeforePublish,
  type CloudSyncCheckpoint,
  type CmsCoreBaselineCounts,
  type PublishConflictCheckResult,
} from '../services/cms-publish-safety';
import {
  compareStaticVersionManifest,
  DEFAULT_STATIC_SYNC_TIMEOUT_MS,
  fetchStaticVersionManifest,
  loadStoredStaticVersionMeta,
  prefetchStaticJsonBundle,
  saveStoredStaticVersionMeta,
  type StoredStaticVersionMeta,
} from '../services/static-data-sync';
import { resolveLiturgicalDay } from '../engine/precedence-engine';
import { addDaysUTC, parseISODateUTC, toISODateUTC } from '../engine/easter-calendar';
import {
  buildInstantForLocalDateTime,
  detectDeviceTimezone,
  getLocalClockSnapshot,
} from '../engine/timezone-clock';
import { clearKpvBookMemoryCache } from '../lib/kpv-book-loader';
import { clearVincentianMissalMemoryCache } from '../lib/vincentian-missal-loader';
import { clearLectionaryCache } from '../lib/lectionary-loader';
import {
  applyPendingPwaAppUpdate,
  checkPwaServiceWorkerUpdate,
  clearRuntimeLiturgicalCaches,
  evaluateCloudSyncDecision,
  loadStoredSyncMeta,
  saveStoredSyncMeta,
  type UserDataSyncResult,
  type UserDataSyncStatus,
} from '../services/user-data-sync';
import { setRuntimeUiOverrides } from '../lib/i18n';
import { resolveGlobalContentText } from '../services/global-content-cms';
import {
  countMissingDefaultPrayers,
  deleteEntityFromCmsState,
  deleteHourFromCmsState,
  deletePrayerCategoryFromCmsState,
  hydrateCmsSnapshot,
  normalizeDeletedIds,
  restoreDefaultPrayersInCmsState,
  serializeCmsPayload,
  type DeletableCollectionKey,
  type PersistentCmsState,
} from '../services/cms-persistence';
import { DEFAULT_PRAYER_CATEGORIES } from '../services/prayer-categories';
import {
  readMediaShardManifest,
  rehydrateMediaShardsIntoPayload,
} from '../services/cms-media-sharding';
import {
  APP_BUILD_ID,
  clearStaleLocalStorageLiturgicalCaches,
  DATA_SCHEMA_VERSION,
  DEFAULT_VINCENTIAN_BRANCH_CODE,
  emitAutoUpdateNotice,
  loadStoredAppBuildId,
  loadStoredDataSchemaVersion,
  needsDataSchemaUpgrade,
  saveStoredAppBuildId,
  saveStoredDataSchemaVersion,
} from '../services/data-schema-version';
import {
  DEFAULT_BRANDING_SETTINGS,
  DEFAULT_HERO_IMAGE_URL,
  DEFAULT_HERO_QUOTE,
  DEFAULT_LOGO_URL,
  DEFAULT_SHOW_HERO_OVERLAY,
  formatHeroQuoteDisplay,
  loadStoredBrandingSettings,
  migrateLegacyLogoInStorage,
  normalizeBrandingHeroImageUrl,
  normalizeBrandingHeroQuote,
  normalizeBrandingLogoUrl,
  sanitizeBrandingSettings,
  saveStoredBrandingSettings,
  type BrandingSettings,
} from '../services/branding';

export {
  DEFAULT_BRANDING_SETTINGS,
  DEFAULT_HERO_IMAGE_URL,
  DEFAULT_HERO_QUOTE,
  DEFAULT_LOGO_URL,
  DEFAULT_SHOW_HERO_OVERLAY,
  formatHeroQuoteDisplay,
  normalizeBrandingHeroImageUrl,
  normalizeBrandingHeroQuote,
  normalizeBrandingLogoUrl,
  sanitizeBrandingSettings,
};
export type { BrandingSettings };

export type CmsDataState = PersistentCmsState;

const DEFAULT_CMS_STATE: CmsDataState = {
  version: 1,
  dataSchemaVersion: DATA_SCHEMA_VERSION,
  isInitialized: false,
  deletedIds: [],
  languages: INITIAL_LANGUAGES,
  uiTranslations: INITIAL_UI_TRANSLATIONS,
  customFonts: INITIAL_CUSTOM_FONTS,
  moduleVisibility: INITIAL_MODULE_VISIBILITY,
  branches: INITIAL_BRANCHES,
  ranks: INITIAL_RANKS,
  celebrations: INITIAL_CELEBRATIONS,
  overrides: INITIAL_OVERRIDES,
  hoursContent: INITIAL_HOURS_CONTENT,
  hourSlotOverrides: {},
  celebrationCommonRefs: {},
  massContent: INITIAL_MASS_CONTENT,
  saints: INITIAL_SAINTS,
  books: INITIAL_BOOKS,
  superiors: INITIAL_SUPERIORS,
  provinces: INITIAL_PROVINCES,
  prayers: INITIAL_PRAYERS,
  prayerCategories: DEFAULT_PRAYER_CATEGORIES,
  pageBanners: {},
  branding: { ...DEFAULT_BRANDING_SETTINGS },
};

export interface CloudMutationResult {
  cloudSynced: boolean;
  error?: string;
}

export interface ChurchSaintBioMutationResult {
  ok: boolean;
  cloudSynced: boolean;
  permissionDenied?: boolean;
  record?: ChurchSaintBioRecord;
  warning?: string;
  error?: string;
}

export interface PublishToastState {
  id: number;
  type: 'success' | 'error';
  message: string;
  actionUrl?: string;
  actionLabel?: string;
}

interface AppDataContextValue {
  cms: CmsDataState;
  updateCms: (updater: (prev: CmsDataState) => CmsDataState) => void;
  deleteCmsEntity: (
    collection: DeletableCollectionKey,
    entityId: string
  ) => Promise<CloudMutationResult>;
  deleteCmsHour: (
    slug: string,
    hourType: LiturgicalHourType
  ) => Promise<CloudMutationResult>;
  deleteCmsPrayerCategory: (
    categoryId: string
  ) => Promise<CloudMutationResult & { reassignedCount: number }>;
  restoreDefaultPrayers: () => Promise<CloudMutationResult & { restoredCount: number }>;
  missingDefaultPrayersCount: number;
  resetCmsToDefaults: () => Promise<CloudMutationResult>;
  exportBackupJson: () => string;
  importBackupJson: (jsonText: string) => { ok: boolean; error?: string };
  // Offline 7-day rolling cache & User On-Demand Cloud/PWA Data Sync
  cachedDaysCount: number;
  refreshSevenDayCache: (branchCode: string, languageCode: string) => Promise<number>;
  userSyncStatus: UserDataSyncStatus;
  lastUserSyncResult: UserDataSyncResult | null;
  lastSyncedAtIso: string | null;
  pwaUpdateReady: boolean;
  dataSyncNonce: number;
  syncLatestData: (opts?: {
    branchCode?: string;
    languageCode?: string;
    silent?: boolean;
    forceRefresh?: boolean;
  }) => Promise<UserDataSyncResult>;
  dismissUserSyncFeedback: () => void;
  applyPwaUpdate: () => Promise<void>;
  // Library Bookmarks
  bookmarks: ReadingBookmarkRecord[];
  saveBookmark: (bookmark: ReadingBookmarkRecord) => Promise<void>;
  removeBookmark: (id: string) => Promise<void>;
  // Firebase Auth, Admin RBAC & Cloud Sync
  user: User | null;
  authReady: boolean;
  authRedirectPending: boolean;
  authErrorMessage: string | null;
  clearAuthError: () => void;
  adminAccess: AdminAccessState;
  unsavedChangesCount: number;
  isPublishing: boolean;
  isPullingFromCloud: boolean;
  lastPublishedAtIso: string | null;
  lastSyncedCloudUpdatedAt: string | null;
  lastSyncedCloudVersion: number | null;
  lastSyncedDataVersion: string | null;
  lastPrePublishBackupAtIso: string | null;
  pendingPublishConflict: PublishConflictCheckResult | null;
  publishToast: PublishToastState | null;
  dismissPublishToast: () => void;
  cloudSyncStatus: 'idle' | 'syncing' | 'saved' | 'error';
  cloudSyncMessage: string | null;
  loginAdminGoogle: () => Promise<void>;
  logoutAdmin: () => Promise<void>;
  publishCmsToCloud: (options?: { forceOverwrite?: boolean }) => Promise<void>;
  pullCmsFromCloud: (opts?: {
    branchCode?: string;
    languageCode?: string;
  }) => Promise<UserDataSyncResult>;
  resolvePublishConflictWithPull: () => Promise<void>;
  resolvePublishConflictWithOverwrite: () => Promise<void>;
  dismissPublishConflict: () => void;
  // Admin Daily Activity & Global Community Analytics
  localAnalyticsMap: Record<string, DailyAnalyticsRecord>;
  cloudAnalyticsRecords: DailyAnalyticsRecord[];
  globalAnalyticsBundle: GlobalAnalyticsBundle;
  localVisitorProfile: LocalVisitorProfile | null;
  analyticsLoading: boolean;
  analyticsLastSyncedAt: string | null;
  refreshAnalytics: (options?: { force?: boolean }) => Promise<void>;
  // General Roman Calendar Saint Biographies (`church_saint_bios` — 100% separate from `saints_records`)
  churchSaintBios: Record<string, ChurchSaintBioRecord>;
  saveChurchSaintBio: (record: ChurchSaintBioInput) => Promise<ChurchSaintBioMutationResult>;
  deleteChurchSaintBio: (dateKey: string) => Promise<ChurchSaintBioMutationResult>;
  refreshChurchSaintBios: (options?: {
    silent?: boolean;
    force?: boolean;
  }) => Promise<ChurchSaintBioRefreshResult>;
  // Translation lookup
  t: (key: string, lang: string) => string;
}

const AppDataContext = createContext<AppDataContextValue | null>(null);

export function AppDataProvider({ children }: { children: React.ReactNode }) {
  const [cms, setCms] = useState<CmsDataState>(() => ({
    ...DEFAULT_CMS_STATE,
    branding: loadStoredBrandingSettings(),
  }));
  const [bookmarks, setBookmarks] = useState<ReadingBookmarkRecord[]>([]);
  const [cachedDaysCount, setCachedDaysCount] = useState<number>(7);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [bootRedirectPending] = useState<boolean>(() => hasPendingGoogleAuthRedirect());
  const [redirectCheckDone, setRedirectCheckDone] = useState<boolean>(false);
  const [loginRedirectInFlight, setLoginRedirectInFlight] = useState<boolean>(false);
  const [authErrorMessage, setAuthErrorMessage] = useState<string | null>(null);
  const [adminRoleDoc, setAdminRoleDoc] = useState<AdminRoleRecord | null>(null);
  const [adminInviteDoc, setAdminInviteDoc] = useState<AdminInviteRecord | null>(null);
  const [roleChecked, setRoleChecked] = useState(false);
  const [unsavedChangesCount, setUnsavedChangesCount] = useState(0);
  const [isPublishing, setIsPublishing] = useState(false);
  const [isPullingFromCloud, setIsPullingFromCloud] = useState(false);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<'idle' | 'syncing' | 'saved' | 'error'>('idle');
  const [cloudSyncMessage, setCloudSyncMessage] = useState<string | null>(null);
  const [publishToast, setPublishToast] = useState<PublishToastState | null>(null);
  const [lastPrePublishBackupAtIso, setLastPrePublishBackupAtIso] = useState<string | null>(null);
  const [pendingPublishConflict, setPendingPublishConflict] =
    useState<PublishConflictCheckResult | null>(null);

  const initialSyncMeta = useMemo(() => loadStoredSyncMeta(), []);
  const initialCheckpoint = useMemo<CloudSyncCheckpoint>(() => {
    const stored = loadCloudSyncCheckpoint();
    return {
      lastSyncedCloudUpdatedAt:
        stored.lastSyncedCloudUpdatedAt ?? initialSyncMeta.lastCloudUpdatedAtIso,
      lastSyncedCloudVersion:
        stored.lastSyncedCloudVersion ?? initialSyncMeta.lastSyncedVersion,
      lastSyncedDataVersion: stored.lastSyncedDataVersion ?? null,
    };
  }, [initialSyncMeta]);

  const [lastPublishedAtIso, setLastPublishedAtIso] = useState<string | null>(
    initialCheckpoint.lastSyncedCloudUpdatedAt
  );
  const [lastSyncedCloudUpdatedAt, setLastSyncedCloudUpdatedAt] = useState<string | null>(
    initialCheckpoint.lastSyncedCloudUpdatedAt
  );
  const [lastSyncedCloudVersion, setLastSyncedCloudVersion] = useState<number | null>(
    initialCheckpoint.lastSyncedCloudVersion
  );
  const [lastSyncedDataVersion, setLastSyncedDataVersion] = useState<string | null>(
    initialCheckpoint.lastSyncedDataVersion
  );
  const [userSyncStatus, setUserSyncStatus] = useState<UserDataSyncStatus>('idle');
  const [lastUserSyncResult, setLastUserSyncResult] = useState<UserDataSyncResult | null>(null);
  const [lastSyncedAtIso, setLastSyncedAtIso] = useState<string | null>(
    initialSyncMeta.lastSyncedAtIso
  );
  const [pwaUpdateReady, setPwaUpdateReady] = useState(false);
  const [dataSyncNonce, setDataSyncNonce] = useState(0);
  const [localAnalyticsMap, setLocalAnalyticsMap] = useState<Record<string, DailyAnalyticsRecord>>(
    () => loadLocalAnalyticsMap()
  );
  const [cloudAnalyticsRecords, setCloudAnalyticsRecords] = useState<DailyAnalyticsRecord[]>([]);
  const [globalAnalyticsBundle, setGlobalAnalyticsBundle] = useState<GlobalAnalyticsBundle>({
    summary: null,
    presence: null,
    visitors: null,
  });
  const [localVisitorProfile, setLocalVisitorProfile] = useState<LocalVisitorProfile | null>(
    () => loadLocalVisitorProfile()
  );
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [analyticsLastSyncedAt, setAnalyticsLastSyncedAt] = useState<string | null>(null);
  const [churchSaintBios, setChurchSaintBios] = useState<Record<string, ChurchSaintBioRecord>>(
    () => loadChurchSaintBiosFromLocalStorage()
  );

  const churchSaintBiosRef = useRef<Record<string, ChurchSaintBioRecord>>(churchSaintBios);
  churchSaintBiosRef.current = churchSaintBios;

  const cmsRef = useRef<CmsDataState>(cms);
  cmsRef.current = cms;
  // Keep global i18n runtime overrides synchronously in step with live CMS state
  setRuntimeUiOverrides(cms.uiTranslations);
  const lastCloudUpdatedAtRef = useRef<string | null>(initialCheckpoint.lastSyncedCloudUpdatedAt);
  const cloudSyncCheckpointRef = useRef<CloudSyncCheckpoint>(initialCheckpoint);
  const coreBaselineCountsRef = useRef<CmsCoreBaselineCounts>(
    extractCmsCoreBaselineCounts(DEFAULT_CMS_STATE)
  );
  const unsavedChangesCountRef = useRef<number>(0);
  unsavedChangesCountRef.current = unsavedChangesCount;
  const pendingPublishPayloadRef = useRef<{
    state: CmsDataState;
    successMessage: string;
    cloudVersion: number;
  } | null>(null);
  const lastBackgroundCheckMsRef = useRef<number>(0);
  const lastAnalyticsFetchMsRef = useRef<number>(0);
  const isPublishingRef = useRef<boolean>(false);
  const redirectCheckedRef = useRef<boolean>(false);
  const isMountedRef = useRef<boolean>(true);
  const currentUserUidRef = useRef<string | null>(null);

  const authRedirectPending =
    loginRedirectInFlight || (bootRedirectPending && (!redirectCheckDone || !authReady));

  const commitCloudSyncCheckpoint = useCallback(
    (next: {
      syncedAtIso: string;
      cloudUpdatedAtIso: string | null;
      cloudVersion: number | null;
      dataVersion: string | null;
    }) => {
      const checkpoint: CloudSyncCheckpoint = {
        lastSyncedCloudUpdatedAt: next.cloudUpdatedAtIso,
        lastSyncedCloudVersion: next.cloudVersion,
        lastSyncedDataVersion: next.dataVersion,
      };
      lastCloudUpdatedAtRef.current = next.cloudUpdatedAtIso;
      cloudSyncCheckpointRef.current = checkpoint;
      setLastSyncedAtIso(next.syncedAtIso);
      setLastSyncedCloudUpdatedAt(next.cloudUpdatedAtIso);
      setLastSyncedCloudVersion(next.cloudVersion);
      setLastSyncedDataVersion(next.dataVersion);
      saveCloudSyncCheckpoint(checkpoint);
      saveStoredSyncMeta({
        lastSyncedAtIso: next.syncedAtIso,
        lastCloudUpdatedAtIso: next.cloudUpdatedAtIso,
        lastSyncedVersion: next.cloudVersion,
      });
    },
    []
  );

  const resolveCloudPayloadWithMediaShards = useCallback(
    async (
      rawPayload: Partial<CmsDataState>,
      fallbackSnapshot?: Record<string, unknown> | null
    ): Promise<Partial<CmsDataState>> => {
      const manifest = readMediaShardManifest(rawPayload as Record<string, unknown>);
      if (manifest.length === 0) {
        return preserveMediaUrlsFromFallback(
          rawPayload as Record<string, unknown>,
          fallbackSnapshot
        ) as Partial<CmsDataState>;
      }
      const shardEntriesById: Record<string, Record<string, string>> = {};
      await Promise.all(
        manifest.map(async (entry) => {
          const res = await fetchCmsBundleFromServer<{ entries?: Record<string, string> }>(
            entry.id
          );
          if (res.status === 'ok' && res.payload?.entries && typeof res.payload.entries === 'object') {
            shardEntriesById[entry.id] = res.payload.entries;
          }
        })
      );
      const rehydrated = rehydrateMediaShardsIntoPayload(
        rawPayload as Record<string, unknown>,
        shardEntriesById,
        fallbackSnapshot
      );
      return preserveMediaUrlsFromFallback(
        rehydrated,
        fallbackSnapshot
      ) as Partial<CmsDataState>;
    },
    []
  );

  const buildSevenDayOfflinePackForState = useCallback(
    async (targetCms: CmsDataState, branchCode: string, languageCode: string) => {
      const tz = detectDeviceTimezone();
      const todayISO = getLocalClockSnapshot(new Date(), tz).localDateISO;
      const start = parseISODateUTC(todayISO);
      const batch = [];
      for (let offset = 0; offset < 7; offset++) {
        const dISO = toISODateUTC(addDaysUTC(start, offset));
        const instant = buildInstantForLocalDateTime(dISO, '07:00', tz);
        const resolved = resolveLiturgicalDay({
          instant,
          ianaTimezone: tz,
          branchCode,
          celebrations: targetCms.celebrations,
          branchOverrides: targetCms.overrides,
          ranks: targetCms.ranks,
          languageCode,
        });
        batch.push({
          cacheKey: `${branchCode}__${languageCode}__${dISO}`,
          branchCode,
          languageCode,
          dateISO: dISO,
          resolved,
          cachedAt: new Date().toISOString(),
        });
      }
      await saveSevenDayOfflinePack(batch);
      const count = await countCachedDays(branchCode, languageCode);
      const resolvedCount = count || 7;
      setCachedDaysCount(resolvedCount);
      return resolvedCount;
    },
    []
  );

  // Boot: 100% Static JSON Public Data Sync — ZERO Firestore reads/writes for public users.
  // Hydrates React state immediately from IndexedDB + built-in defaults, then checks
  // `/data/version.json` in the background without blocking initial reading.
  useEffect(() => {
    let active = true;
    migrateLegacyLogoInStorage();
    const { map: nextAnalyticsMap } = recordLocalAnalyticsEvent('USER_ACTIVITY');
    setLocalAnalyticsMap(nextAnalyticsMap);

    // Purely local visitor profile persistence in localStorage (ZERO Firestore telemetry calls)
    const storedLang = (() => {
      try {
        return window.localStorage?.getItem('vincentian_language_v1') || undefined;
      } catch {
        return undefined;
      }
    })();
    const sessionInit = ensureAndTouchLocalVisitorSession(storedLang);
    const localProfile = saveLocalVisitorProfile({
      ...sessionInit.profile,
      lastSeenMs: Date.now(),
    });
    setLocalVisitorProfile(localProfile);

    const unsub = onAuthStateChanged(auth, (u) => {
      if (!active) return;
      const prevUid = currentUserUidRef.current;
      currentUserUidRef.current = u?.uid ?? null;
      setUser(u);
      setAuthReady(true);
      if (!u) {
        setAdminRoleDoc(null);
        setAdminInviteDoc(null);
        setRoleChecked(true);
      } else if (prevUid !== u.uid) {
        setRoleChecked(false);
      }
    });

    (async () => {
      try {
        const storedSchemaFromStorage = loadStoredDataSchemaVersion();
        const savedBuildId = loadStoredAppBuildId();
        const localRecord = await loadLocalCmsSnapshotRecord<Partial<CmsDataState>>('core_state');
        const localSnap = localRecord?.payload ?? null;
        const localRecordSchema =
          localRecord?.dataSchemaVersion ?? localSnap?.dataSchemaVersion ?? null;
        const hasOlderStorageSchema =
          storedSchemaFromStorage !== null &&
          needsDataSchemaUpgrade(storedSchemaFromStorage);
        const hasOlderIndexedDbSchema =
          Boolean(localRecord) && needsDataSchemaUpgrade(localRecordSchema);
        const hasNewBuild = Boolean(savedBuildId) && savedBuildId !== APP_BUILD_ID;
        const isFirstInstall = !localRecord && !storedSchemaFromStorage;
        const schemaUpgradeNeeded =
          isFirstInstall || hasOlderStorageSchema || hasOlderIndexedDbSchema || hasNewBuild;
        const isReturningUserUpgrade =
          hasOlderStorageSchema || hasOlderIndexedDbSchema || hasNewBuild;
        const isOnline = typeof navigator === 'undefined' || navigator.onLine !== false;

        if (schemaUpgradeNeeded) {
          clearStaleLocalStorageLiturgicalCaches();
          clearKpvBookMemoryCache();
          clearVincentianMissalMemoryCache();
          clearLectionaryCache();
          if (isOnline) {
            await clearSevenDayLiturgyCache();
            await clearRuntimeLiturgicalCaches();
          }
        }

        let hydratedLocal: CmsDataState | null = null;
        if (active && (localSnap || schemaUpgradeNeeded)) {
          const bootLocalSnap: Partial<CmsDataState> | null = localSnap
            ? localSnap
            : { branding: loadStoredBrandingSettings() };
          hydratedLocal = hydrateCmsSnapshot(DEFAULT_CMS_STATE, bootLocalSnap, {
            forceCatalogRefresh: schemaUpgradeNeeded,
          });
          cmsRef.current = hydratedLocal;
          coreBaselineCountsRef.current = extractCmsCoreBaselineCounts(hydratedLocal);
          setCms(hydratedLocal);
          saveStoredBrandingSettings(hydratedLocal.branding);
        }

        const savedBookmarks = await getAllLocalBookmarks();
        if (active) setBookmarks(savedBookmarks);

        // Hydrate General Calendar Saint Biographies from local IndexedDB if localStorage was empty
        const idbBios = await loadChurchSaintBiosFromIndexedDb();
        if (active && Object.keys(idbBios).length > 0 && Object.keys(churchSaintBiosRef.current).length === 0) {
          churchSaintBiosRef.current = idbBios;
          setChurchSaintBios(idbBios);
          saveChurchSaintBiosToLocalStorage(idbBios);
        }

        const activeBootState: CmsDataState = hydratedLocal ?? DEFAULT_CMS_STATE;

        if (active && schemaUpgradeNeeded) {
          await saveLocalCmsSnapshot(
            'core_state',
            serializeCmsPayload(activeBootState),
            activeBootState.version,
            DATA_SCHEMA_VERSION
          );
        }
        if (active && (schemaUpgradeNeeded || !storedSchemaFromStorage)) {
          saveStoredDataSchemaVersion(DATA_SCHEMA_VERSION);
        }
        if (active && (schemaUpgradeNeeded || !savedBuildId)) {
          saveStoredAppBuildId(APP_BUILD_ID);
        }

        // Preserve user's saved CM/DC branch & language when rebuilding 7-day offline pack
        const userPrefSnapshot = (() => {
          try {
            const raw = window.localStorage?.getItem('vincentian_studio_prefs_v2');
            if (!raw) return { branchCode: DEFAULT_VINCENTIAN_BRANCH_CODE, lang: 'vi' };
            const parsed = JSON.parse(raw) as { branchCode?: string; primaryLanguage?: string };
            return {
              branchCode:
                parsed.branchCode === 'CM' || parsed.branchCode === 'DC'
                  ? parsed.branchCode
                  : DEFAULT_VINCENTIAN_BRANCH_CODE,
              lang: typeof parsed.primaryLanguage === 'string' && parsed.primaryLanguage ? parsed.primaryLanguage : 'vi',
            };
          } catch {
            return { branchCode: DEFAULT_VINCENTIAN_BRANCH_CODE, lang: 'vi' };
          }
        })();

        if (active && isReturningUserUpgrade) {
          setDataSyncNonce((n) => n + 1);
          emitAutoUpdateNotice('schema_upgrade');
          await buildSevenDayOfflinePackForState(
            activeBootState,
            userPrefSnapshot.branchCode,
            userPrefSnapshot.lang
          );
        }

        // Non-blocking background static version check against `/data/version.json` (ZERO Firestore calls)
        if (!active) return;
        const manifestResult = await fetchStaticVersionManifest({
          timeoutMs: DEFAULT_STATIC_SYNC_TIMEOUT_MS,
        });
        if (!active || manifestResult.status !== 'ok') {
          // Offline or transient network error: silently preserve existing IndexedDB/localStorage data
          return;
        }

        lastBackgroundCheckMsRef.current = Date.now();
        const storedFromLocal = loadStoredStaticVersionMeta();
        const idbStaticRecord = await loadLocalCmsSnapshotRecord<StoredStaticVersionMeta>(
          'static_version_meta'
        );
        const storedStaticMeta: StoredStaticVersionMeta = storedFromLocal.version
          ? storedFromLocal
          : idbStaticRecord?.payload ?? storedFromLocal;

        const { hasUpdate, isInitial } = compareStaticVersionManifest(
          storedStaticMeta,
          manifestResult.manifest
        );

        if (hasUpdate && active) {
          await clearRuntimeLiturgicalCaches();
          clearKpvBookMemoryCache();
          clearVincentianMissalMemoryCache();
          clearLectionaryCache();

          const bundle = await prefetchStaticJsonBundle(
            manifestResult.manifest,
            userPrefSnapshot.lang,
            { timeoutMs: DEFAULT_STATIC_SYNC_TIMEOUT_MS }
          );
          if (!active) return;

          const nowIso = new Date().toISOString();
          const nextMeta: StoredStaticVersionMeta = {
            version: manifestResult.manifest.version,
            updatedAt: manifestResult.manifest.updatedAt,
            syncedAtIso: nowIso,
          };

          saveStoredStaticVersionMeta(nextMeta);
          await saveLocalCmsSnapshot(
            'static_version_meta',
            nextMeta,
            activeBootState.version,
            manifestResult.manifest.version
          );
          await saveLocalCmsSnapshot(
            'static_json_bundle',
            bundle.payloads,
            activeBootState.version,
            manifestResult.manifest.version
          );

          setLastSyncedAtIso(nowIso);
          saveStoredSyncMeta({
            lastSyncedAtIso: nowIso,
            lastCloudUpdatedAtIso: manifestResult.manifest.updatedAt,
            lastSyncedVersion: activeBootState.version,
          });
          setDataSyncNonce((n) => n + 1);

          await buildSevenDayOfflinePackForState(
            activeBootState,
            userPrefSnapshot.branchCode,
            userPrefSnapshot.lang
          );
          const swReady = await checkPwaServiceWorkerUpdate();
          if (active && swReady) {
            setPwaUpdateReady(true);
          }

          if (active && !isInitial && !isReturningUserUpgrade) {
            emitAutoUpdateNotice('static_sync');
          }
        }
      } catch (err) {
        console.warn('[AppDataContext] Boot hydration fallback to local defaults:', err);
      }
    })();

    return () => {
      active = false;
      unsub();
    };
  }, [buildSevenDayOfflinePackForState]);

  // Consume Google redirect sign-in result strictly once per page load (React StrictMode safe)
  useEffect(() => {
    isMountedRef.current = true;
    if (!redirectCheckedRef.current) {
      redirectCheckedRef.current = true;
      void resolveGoogleRedirectSignIn()
        .then((credential) => {
          if (!isMountedRef.current) return;
          if (credential?.user) {
            const redirectUser = credential.user;
            const prevUid = currentUserUidRef.current;
            currentUserUidRef.current = redirectUser.uid;
            setAuthErrorMessage(null);
            setUser(redirectUser);
            setAuthReady(true);
            if (prevUid !== redirectUser.uid) {
              const isSuper = isBootstrappedSuperAdminUser({
                uid: redirectUser.uid,
                email: redirectUser.email,
                emailVerified: redirectUser.emailVerified,
              });
              setRoleChecked(isSuper);
            }
          }
        })
        .catch((err) => {
          if (!isMountedRef.current) return;
          setAuthErrorMessage(formatGoogleAuthErrorMessage(err));
        })
        .finally(() => {
          if (!isMountedRef.current) return;
          setRedirectCheckDone(true);
        });
    }
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  // Resolve Firestore /admins/{uid} and /admin_invites/{email} (auto-linking UID on first Google sign-in)
  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setAdminRoleDoc(null);
      setAdminInviteDoc(null);
      setRoleChecked(true);
      return;
    }
    // Bootstrapped Super Admin is authenticated directly by verified Google email
    // and does not require a Firestore lookup (works cleanly even offline).
    if (
      isBootstrappedSuperAdminUser({
        uid: user.uid,
        email: user.email,
        emailVerified: user.emailVerified,
      })
    ) {
      setAdminRoleDoc(null);
      setAdminInviteDoc(null);
      setRoleChecked(true);
      return;
    }
    let active = true;
    setRoleChecked(false);
    resolveAndAutoLinkAdminRole({
      uid: user.uid,
      email: user.email,
      emailVerified: user.emailVerified,
      displayName: user.displayName,
    })
      .then(({ roleDoc, inviteDoc }) => {
        if (!active) return;
        setAdminRoleDoc(roleDoc);
        setAdminInviteDoc(inviteDoc);
        setRoleChecked(true);
      })
      .catch(() => {
        if (!active) return;
        setAdminRoleDoc(null);
        setAdminInviteDoc(null);
        setRoleChecked(true);
      });
    return () => {
      active = false;
    };
  }, [authReady, user]);

  const adminAccess = useMemo<AdminAccessState>(() => {
    const authUserSnapshot = user
      ? {
          uid: user.uid,
          email: user.email,
          emailVerified: user.emailVerified,
        }
      : null;
    return resolveAdminAccessState(
      authUserSnapshot,
      adminRoleDoc,
      authReady && roleChecked && !authRedirectPending,
      adminInviteDoc
    );
  }, [user, adminRoleDoc, adminInviteDoc, authReady, roleChecked, authRedirectPending]);

  const adminAccessRef = useRef<AdminAccessState>(adminAccess);
  adminAccessRef.current = adminAccess;

  const refreshAnalytics = useCallback(
    async (options?: { force?: boolean }) => {
      if (!adminAccess.canEditCms || !user) return;
      const force = Boolean(options?.force);
      const ANALYTICS_REFRESH_COOLDOWN_MS = 2 * 60 * 1000;
      const now = Date.now();
      if (!force && lastAnalyticsFetchMsRef.current > 0 && now - lastAnalyticsFetchMsRef.current < ANALYTICS_REFRESH_COOLDOWN_MS) {
        return;
      }
      setAnalyticsLoading(true);
      try {
        const [bundle, records] = await Promise.all([
          fetchGlobalAnalyticsBundle({ force }),
          fetchRecentDailyAnalytics(90, { force }),
        ]);
        lastAnalyticsFetchMsRef.current = Date.now();
        if (
          bundle.summary ||
          bundle.presence ||
          bundle.visitors ||
          records.length > 0 ||
          !isSessionReadQuotaExhausted()
        ) {
          setGlobalAnalyticsBundle(bundle);
          setCloudAnalyticsRecords(records);
          setAnalyticsLastSyncedAt(new Date().toISOString());
        }
      } catch (err) {
        console.warn('[AppDataContext] Cloud analytics refresh skipped:', err);
      } finally {
        setAnalyticsLoading(false);
      }
    },
    [adminAccess.canEditCms, user]
  );

  // Clear cloud analytics state on sign-out; actual Firestore analytics reads are
  // triggered lazily only when an authorized Admin opens the Analytics panel.
  useEffect(() => {
    if (!adminAccess.canEditCms || !user) {
      setCloudAnalyticsRecords([]);
      setGlobalAnalyticsBundle({ summary: null, presence: null, visitors: null });
      setAnalyticsLastSyncedAt(null);
      lastAnalyticsFetchMsRef.current = 0;
    }
  }, [adminAccess.canEditCms, user]);

  const dismissPublishToast = useCallback(() => {
    setPublishToast(null);
  }, []);

  const persistStateToCloudImmediate = useCallback(
    async (
      nextState: CmsDataState,
      successMessage: string,
      options?: { forceOverwrite?: boolean; minCloudVersion?: number }
    ): Promise<CloudMutationResult> => {
      const uiLang =
        typeof document !== 'undefined' && document.documentElement.lang
          ? document.documentElement.lang
          : 'vi';

      // Guard 1: Empty / Abnormal Data Blocker (blocks publish BEFORE touching Firestore)
      const safetyValidation = validateCmsBeforePublish(
        nextState,
        coreBaselineCountsRef.current
      );
      if (!safetyValidation.ok) {
        const blockerMsg = formatPublishBlockerMessage(safetyValidation, uiLang);
        setCloudSyncStatus('error');
        setCloudSyncMessage(blockerMsg);
        setPublishToast({ id: Date.now(), type: 'error', message: blockerMsg });
        return { cloudSynced: false, error: blockerMsg };
      }

      const effectiveVersion =
        typeof options?.minCloudVersion === 'number' && options.minCloudVersion > nextState.version
          ? options.minCloudVersion
          : nextState.version;
      const publishState: CmsDataState =
        effectiveVersion !== nextState.version
          ? { ...nextState, version: effectiveVersion }
          : nextState;

      const serialized = serializeCmsPayload(publishState);
      await saveLocalCmsSnapshot('core_state', serialized, publishState.version, DATA_SCHEMA_VERSION);

      if (!adminAccess.canEditCms || !auth.currentUser) {
        const authErr =
          'Phiên đăng nhập Quản trị viên chưa sẵn sàng hoặc đã hết hạn. Vui lòng đăng nhập lại bằng Google.';
        setUnsavedChangesCount((c) => Math.max(1, c));
        setCloudSyncStatus('error');
        setCloudSyncMessage(authErr);
        setPublishToast({ id: Date.now(), type: 'error', message: authErr });
        return { cloudSynced: false, error: authErr };
      }

      if (isPublishingRef.current) {
        return {
          cloudSynced: false,
          error: 'Đang có tiến trình xuất bản lên Cloud — vui lòng chờ hoàn tất.',
        };
      }

      isPublishingRef.current = true;
      setIsPublishing(true);
      setCloudSyncStatus('syncing');
      setCloudSyncMessage(null);

      try {
        // Guard 2: Lightweight Cloud Conflict Detection (1 read of liturgy_config/main)
        if (!options?.forceOverwrite) {
          const cloudMeta = await fetchCloudManifestMetadata({
            timeoutMs: 8_000,
            bypassQuotaGuard: true,
          });
          if (cloudMeta.status === 'ok') {
            const conflictResult = detectCloudPublishConflict({
              cloud: cloudMeta,
              checkpoint: cloudSyncCheckpointRef.current,
              localCurrentVersion: publishState.version,
            });
            if (conflictResult.hasConflict) {
              pendingPublishPayloadRef.current = {
                state: publishState,
                successMessage,
                cloudVersion: conflictResult.cloudVersion,
              };
              setPendingPublishConflict(conflictResult);
              setCloudSyncStatus('idle');
              return { cloudSynced: false, error: 'CLOUD_CONFLICT_DETECTED' };
            }
          }
        }

        // Guard 3: Automatic Pre-Publish Local Backup (IndexedDB pre_publish_backup_* + localStorage fallback)
        const backupResult = await savePrePublishLocalBackup(
          serialized,
          publishState.version,
          DATA_SCHEMA_VERSION
        );
        if (backupResult.ok) {
          setLastPrePublishBackupAtIso(backupResult.savedAt);
        }

        if (publishState !== nextState) {
          cmsRef.current = publishState;
          setCms(publishState);
        }

        const { updatedAtIso, writtenDocs, deletedDocs } = await publishChunkedCmsToFirestore(
          serialized as Record<string, unknown>,
          publishState.version,
          { timeoutMs: FIRESTORE_PUBLISH_TIMEOUT_MS }
        );
        const publishedAtIso = updatedAtIso || new Date().toISOString();
        coreBaselineCountsRef.current = extractCmsCoreBaselineCounts(publishState);
        setLastPublishedAtIso(publishedAtIso);
        commitCloudSyncCheckpoint({
          syncedAtIso: publishedAtIso,
          cloudUpdatedAtIso: publishedAtIso,
          cloudVersion: publishState.version,
          dataVersion: DATA_SCHEMA_VERSION,
        });
        pendingPublishPayloadRef.current = null;
        setPendingPublishConflict(null);

        if (writtenDocs > 0 || deletedDocs > 0) {
          const { map: nextAnalyticsMap, todayRecord } = recordLocalAnalyticsEvent('PUBLICATION');
          setLocalAnalyticsMap(nextAnalyticsMap);
          void upsertDailyAnalyticsRecord(todayRecord).then((ok) => {
            if (ok) {
              void refreshAnalytics();
            }
          });
        }
        setUnsavedChangesCount(0);
        setCloudSyncStatus('saved');
        setCloudSyncMessage(successMessage);
        setPublishToast({
          id: Date.now(),
          type: 'success',
          message:
            writtenDocs === 0 && deletedDocs === 0
              ? '✓ Dữ liệu trên Firestore Cloud đã ở phiên bản mới nhất!'
              : '✓ Đã sao lưu cục bộ & đồng bộ dữ liệu lên Firestore Cloud thành công!',
        });
        return { cloudSynced: true };
      } catch (err) {
        const errMsg = formatPublishErrorMessage(err);
        const quotaHit = isFirestoreQuotaError(err);
        setUnsavedChangesCount((c) => Math.max(1, c));
        setCloudSyncStatus('error');
        setCloudSyncMessage(errMsg);
        setPublishToast({
          id: Date.now(),
          type: 'error',
          message: errMsg,
          ...(quotaHit
            ? {
                actionUrl: FIRESTORE_UPGRADE_CONSOLE_URL,
                actionLabel: 'Mở trang nâng cấp Firestore',
              }
            : {}),
        });
        return { cloudSynced: false, error: errMsg };
      } finally {
        isPublishingRef.current = false;
        setIsPublishing(false);
        setCloudSyncStatus((prev) => (prev === 'syncing' ? 'idle' : prev));
      }
    },
    [adminAccess.canEditCms, commitCloudSyncCheckpoint, refreshAnalytics]
  );

  const updateCms = useCallback(
    (updater: (prev: CmsDataState) => CmsDataState) => {
      if (!adminAccess.canEditCms) {
        setCloudSyncStatus('error');
        setCloudSyncMessage(
          'Chỉ Quản trị viên đã xác thực mới có quyền thêm hoặc chỉnh sửa dữ liệu hệ thống.'
        );
        return;
      }
      const prev = cmsRef.current;
      const nextRaw = updater(prev);
      const next: CmsDataState = {
        ...nextRaw,
        branding: sanitizeBrandingSettings(nextRaw.branding ?? prev.branding),
        isInitialized: true,
        deletedIds: normalizeDeletedIds(nextRaw.deletedIds),
        version: prev.version + 1,
      };
      cmsRef.current = next;
      setCms(next);
      saveStoredBrandingSettings(next.branding);
      void saveLocalCmsSnapshot(
        'core_state',
        serializeCmsPayload(next),
        next.version,
        DATA_SCHEMA_VERSION
      );
      setUnsavedChangesCount((c) => c + 1);
      const { map: nextAnalyticsMap } = recordLocalAnalyticsEvent('DATA_ENTRY');
      setLocalAnalyticsMap(nextAnalyticsMap);
    },
    [adminAccess.canEditCms]
  );

  const deleteCmsEntity = useCallback(
    async (
      collection: DeletableCollectionKey,
      entityId: string
    ): Promise<CloudMutationResult> => {
      if (!adminAccess.canEditCms) {
        const error = 'Chỉ Quản trị viên đã xác thực mới có quyền xóa dữ liệu hệ thống.';
        setCloudSyncStatus('error');
        setCloudSyncMessage(error);
        return { cloudSynced: false, error };
      }
      const prev = cmsRef.current;
      const mutated = deleteEntityFromCmsState(prev, collection, entityId);
      const next: CmsDataState = {
        ...mutated,
        version: prev.version + 1,
      };
      cmsRef.current = next;
      setCms(next);
      const { map: nextAnalyticsMap } = recordLocalAnalyticsEvent('DATA_ENTRY');
      setLocalAnalyticsMap(nextAnalyticsMap);
      return persistStateToCloudImmediate(
        next,
        'Đã xóa vĩnh viễn dữ liệu và đồng bộ lên Firestore Cloud.'
      );
    },
    [adminAccess.canEditCms, persistStateToCloudImmediate]
  );

  const deleteCmsHour = useCallback(
    async (slug: string, hourType: LiturgicalHourType): Promise<CloudMutationResult> => {
      if (!adminAccess.canEditCms) {
        const error = 'Chỉ Quản trị viên đã xác thực mới có quyền xóa giờ kinh.';
        setCloudSyncStatus('error');
        setCloudSyncMessage(error);
        return { cloudSynced: false, error };
      }
      const prev = cmsRef.current;
      const mutated = deleteHourFromCmsState(prev, slug, hourType);
      const next: CmsDataState = {
        ...mutated,
        version: prev.version + 1,
      };
      cmsRef.current = next;
      setCms(next);
      const { map: nextAnalyticsMap } = recordLocalAnalyticsEvent('DATA_ENTRY');
      setLocalAnalyticsMap(nextAnalyticsMap);
      return persistStateToCloudImmediate(
        next,
        'Đã xóa vĩnh viễn giờ kinh và đồng bộ lên Firestore Cloud.'
      );
    },
    [adminAccess.canEditCms, persistStateToCloudImmediate]
  );

  const deleteCmsPrayerCategory = useCallback(
    async (categoryId: string): Promise<CloudMutationResult & { reassignedCount: number }> => {
      if (!adminAccess.canEditCms) {
        const error = 'Chỉ Quản trị viên đã xác thực mới có quyền xóa danh mục kinh nguyện.';
        setCloudSyncStatus('error');
        setCloudSyncMessage(error);
        return { cloudSynced: false, error, reassignedCount: 0 };
      }
      const prev = cmsRef.current;
      const { nextState, reassignedCount } = deletePrayerCategoryFromCmsState(prev, categoryId);
      const next: CmsDataState = {
        ...nextState,
        version: prev.version + 1,
      };
      cmsRef.current = next;
      setCms(next);
      const { map: nextAnalyticsMap } = recordLocalAnalyticsEvent('DATA_ENTRY');
      setLocalAnalyticsMap(nextAnalyticsMap);
      const cloudResult = await persistStateToCloudImmediate(
        next,
        reassignedCount > 0
          ? `Đã xóa danh mục và chuyển ${reassignedCount} bài kinh sang mục "Chưa phân loại" (đã đồng bộ Cloud).`
          : 'Đã xóa danh mục kinh nguyện và đồng bộ lên Firestore Cloud.'
      );
      return { ...cloudResult, reassignedCount };
    },
    [adminAccess.canEditCms, persistStateToCloudImmediate]
  );

  const restoreDefaultPrayers = useCallback(async (): Promise<
    CloudMutationResult & { restoredCount: number }
  > => {
    if (!adminAccess.canEditCms) {
      const error = 'Chỉ Quản trị viên đã xác thực mới có quyền khôi phục các kinh mặc định.';
      setCloudSyncStatus('error');
      setCloudSyncMessage(error);
      return { cloudSynced: false, error, restoredCount: 0 };
    }
    const prev = cmsRef.current;
    const { nextState, restoredCount } = restoreDefaultPrayersInCmsState(
      prev,
      DEFAULT_CMS_STATE.prayers
    );
    const next: CmsDataState = {
      ...nextState,
      version: prev.version + 1,
    };
    cmsRef.current = next;
    setCms(next);
    const { map: nextAnalyticsMap } = recordLocalAnalyticsEvent('DATA_ENTRY');
    setLocalAnalyticsMap(nextAnalyticsMap);
    const cloudResult = await persistStateToCloudImmediate(
      next,
      `Đã khôi phục ${restoredCount} bài kinh mặc định ban đầu và đồng bộ lên Firestore Cloud.`
    );
    return { ...cloudResult, restoredCount };
  }, [adminAccess.canEditCms, persistStateToCloudImmediate]);

  const missingDefaultPrayersCount = useMemo(
    () => countMissingDefaultPrayers(cms.prayers, DEFAULT_CMS_STATE.prayers),
    [cms.prayers]
  );

  const resetCmsToDefaults = useCallback(async (): Promise<CloudMutationResult> => {
    if (!adminAccess.canEditCms) {
      const error = 'Chỉ Quản trị viên đã xác thực mới có quyền khôi phục dữ liệu mặc định.';
      setCloudSyncStatus('error');
      setCloudSyncMessage(error);
      return { cloudSynced: false, error };
    }
    const next: CmsDataState = {
      ...DEFAULT_CMS_STATE,
      branding: { ...DEFAULT_BRANDING_SETTINGS },
      isInitialized: true,
      deletedIds: [],
      version: Math.max(1, cmsRef.current.version + 1),
    };
    cmsRef.current = next;
    setCms(next);
    saveStoredBrandingSettings(next.branding);
    return persistStateToCloudImmediate(
      next,
      'Đã khôi phục toàn bộ dữ liệu gốc mặc định và đồng bộ lên Firestore Cloud.'
    );
  }, [adminAccess.canEditCms, persistStateToCloudImmediate]);

  const exportBackupJson = useCallback(() => {
    return JSON.stringify(cms, null, 2);
  }, [cms]);

  const importBackupJson = useCallback(
    (jsonText: string): { ok: boolean; error?: string } => {
      if (!adminAccess.canEditCms) {
        return {
          ok: false,
          error: 'Chỉ Quản trị viên đã xác thực mới có quyền phục hồi dữ liệu CMS.',
        };
      }
      try {
        const parsed = JSON.parse(jsonText) as Partial<CmsDataState>;
        if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.branches)) {
          return { ok: false, error: 'Tệp JSON không đúng cấu trúc sao lưu Gia Đình Vinh Sơn.' };
        }
        updateCms(() =>
          hydrateCmsSnapshot(DEFAULT_CMS_STATE, { ...parsed, isInitialized: true })
        );
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof Error ? err.message : 'Lỗi phân tích tệp JSON.',
        };
      }
    },
    [adminAccess.canEditCms, updateCms]
  );

  const refreshSevenDayCache = useCallback(
    async (branchCode: string, languageCode: string) => {
      return buildSevenDayOfflinePackForState(cmsRef.current, branchCode, languageCode);
    },
    [buildSevenDayOfflinePackForState]
  );

  /**
   * Public 100% Static JSON Sync (`Cập nhật dữ liệu mới`):
   * - ZERO Firestore reads or writes.
   * - Fetches `/data/version.json?t=<now>` with `cache: 'no-store'` and an 8s timeout.
   * - Only invalidates derived caches AFTER the manifest fetch succeeds, preserving 100%
   *   of IndexedDB & localStorage data whenever offline or when a network error occurs.
   */
  const syncLatestData = useCallback(
    async (opts?: {
      branchCode?: string;
      languageCode?: string;
      silent?: boolean;
      forceRefresh?: boolean;
    }): Promise<UserDataSyncResult> => {
      const branchCode = opts?.branchCode ?? DEFAULT_VINCENTIAN_BRANCH_CODE;
      const languageCode = opts?.languageCode ?? 'vi';
      const silent = Boolean(opts?.silent);
      const forceRefresh = opts?.forceRefresh !== undefined ? Boolean(opts.forceRefresh) : !silent;
      const previousVersion = cmsRef.current.version;
      const hadSchemaUpgrade = needsDataSchemaUpgrade(loadStoredDataSchemaVersion());
      const isOnline = typeof navigator === 'undefined' || navigator.onLine !== false;

      if (!silent) {
        setUserSyncStatus('syncing');
      }

      // 1. Fetch static `/data/version.json` with cache-busting & 8s timeout (ZERO Firestore calls)
      const manifestResult = await fetchStaticVersionManifest({
        timeoutMs: DEFAULT_STATIC_SYNC_TIMEOUT_MS,
      });

      if (manifestResult.status === 'offline' || manifestResult.status === 'error') {
        // Preserve 100% of existing IndexedDB, localStorage, and React state
        const fallbackResult: UserDataSyncResult = {
          status: manifestResult.status,
          previousVersion,
          currentVersion: previousVersion,
          cloudUpdatedAtIso: lastCloudUpdatedAtRef.current,
          syncedAtIso: new Date().toISOString(),
          cachedDays: cachedDaysCount,
          appUpdateReady: false,
          ...(manifestResult.status === 'error'
            ? { errorMessage: manifestResult.errorMessage }
            : {}),
        };
        if (!silent) {
          setLastUserSyncResult(fallbackResult);
          setUserSyncStatus(manifestResult.status);
        }
        return fallbackResult;
      }

      const { manifest } = manifestResult;
      const storedFromLocal = loadStoredStaticVersionMeta();
      const idbStaticRecord = await loadLocalCmsSnapshotRecord<StoredStaticVersionMeta>(
        'static_version_meta'
      );
      const effectiveStoredMeta: StoredStaticVersionMeta = storedFromLocal.version
        ? storedFromLocal
        : idbStaticRecord?.payload ?? storedFromLocal;

      const { hasUpdate } = compareStaticVersionManifest(effectiveStoredMeta, manifest);

      let nextCms = cmsRef.current;
      let cachedDays = cachedDaysCount;
      const syncedAtIso = new Date().toISOString();
      lastBackgroundCheckMsRef.current = Date.now();

      if (hasUpdate || hadSchemaUpgrade) {
        // 2. Clear derived/Workbox/7-day caches AFTER manifest fetch succeeds
        if (isOnline) {
          await clearSevenDayLiturgyCache();
          await clearRuntimeLiturgicalCaches();
          clearKpvBookMemoryCache();
          clearVincentianMissalMemoryCache();
          clearLectionaryCache();
        }

        if (hadSchemaUpgrade) {
          nextCms = hydrateCmsSnapshot(DEFAULT_CMS_STATE, cmsRef.current, {
            forceCatalogRefresh: true,
          });
          cmsRef.current = nextCms;
          coreBaselineCountsRef.current = extractCmsCoreBaselineCounts(nextCms);
          setCms(nextCms);
          saveStoredBrandingSettings(nextCms.branding);
          await saveLocalCmsSnapshot(
            'core_state',
            serializeCmsPayload(nextCms),
            nextCms.version,
            DATA_SCHEMA_VERSION
          );
        }

        const bundle = await prefetchStaticJsonBundle(manifest, languageCode, {
          timeoutMs: DEFAULT_STATIC_SYNC_TIMEOUT_MS,
        });

        const nextMeta: StoredStaticVersionMeta = {
          version: manifest.version,
          updatedAt: manifest.updatedAt,
          syncedAtIso,
        };
        saveStoredStaticVersionMeta(nextMeta);
        await saveLocalCmsSnapshot(
          'static_version_meta',
          nextMeta,
          nextCms.version,
          manifest.version
        );
        await saveLocalCmsSnapshot(
          'static_json_bundle',
          bundle.payloads,
          nextCms.version,
          manifest.version
        );
        saveStoredDataSchemaVersion(DATA_SCHEMA_VERSION);
        saveStoredAppBuildId(APP_BUILD_ID);

        setDataSyncNonce((n) => n + 1);
        cachedDays = await buildSevenDayOfflinePackForState(nextCms, branchCode, languageCode);
        const appUpdateReady = await checkPwaServiceWorkerUpdate();
        if (appUpdateReady) {
          setPwaUpdateReady(true);
        }

        setLastSyncedAtIso(syncedAtIso);
        saveStoredSyncMeta({
          lastSyncedAtIso: syncedAtIso,
          lastCloudUpdatedAtIso: manifest.updatedAt,
          lastSyncedVersion: nextCms.version,
        });

        const updatedResult: UserDataSyncResult = {
          status: 'updated',
          previousVersion,
          currentVersion: nextCms.version,
          cloudUpdatedAtIso: manifest.updatedAt,
          syncedAtIso,
          cachedDays,
          appUpdateReady,
          staticVersion: manifest.version,
        };
        if (!silent || updatedResult.status === 'updated') {
          setLastUserSyncResult(updatedResult);
          setUserSyncStatus('updated');
        }
        return updatedResult;
      }

      // Already up to date with static manifest: refresh derived caches cleanly if manual forceRefresh
      if (forceRefresh && isOnline) {
        await clearRuntimeLiturgicalCaches();
        clearKpvBookMemoryCache();
        clearVincentianMissalMemoryCache();
        clearLectionaryCache();
        setDataSyncNonce((n) => n + 1);
      }

      cachedDays = await buildSevenDayOfflinePackForState(nextCms, branchCode, languageCode);
      const appUpdateReady = await checkPwaServiceWorkerUpdate();
      if (appUpdateReady) {
        setPwaUpdateReady(true);
      }

      setLastSyncedAtIso(syncedAtIso);
      saveStoredSyncMeta({
        lastSyncedAtIso: syncedAtIso,
        lastCloudUpdatedAtIso: manifest.updatedAt,
        lastSyncedVersion: nextCms.version,
      });

      const upToDateResult: UserDataSyncResult = {
        status: 'up_to_date',
        previousVersion,
        currentVersion: nextCms.version,
        cloudUpdatedAtIso: manifest.updatedAt,
        syncedAtIso,
        cachedDays,
        appUpdateReady,
        staticVersion: manifest.version,
      };
      if (!silent) {
        setLastUserSyncResult(upToDateResult);
        setUserSyncStatus('up_to_date');
      }
      return upToDateResult;
    },
    [buildSevenDayOfflinePackForState, cachedDaysCount]
  );

  // Lightweight static version check on foreground / tab focus / network reconnect (ZERO Firestore reads)
  useEffect(() => {
    const maybeForegroundStaticCheck = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      if (isPublishingRef.current || unsavedChangesCountRef.current > 0) return;

      const now = Date.now();
      if (now - lastBackgroundCheckMsRef.current < FOREGROUND_SYNC_CHECK_COOLDOWN_MS) return;
      lastBackgroundCheckMsRef.current = now;

      void (async () => {
        const manifestResult = await fetchStaticVersionManifest({
          timeoutMs: DEFAULT_STATIC_SYNC_TIMEOUT_MS,
        });
        if (manifestResult.status !== 'ok') return;

        const hadSchemaUpgrade = needsDataSchemaUpgrade(loadStoredDataSchemaVersion());
        const storedStaticMeta = loadStoredStaticVersionMeta();
        const { hasUpdate } = compareStaticVersionManifest(
          storedStaticMeta,
          manifestResult.manifest
        );
        if (!hasUpdate && !hadSchemaUpgrade) return;

        let userBranch: string = DEFAULT_VINCENTIAN_BRANCH_CODE;
        let userLang = 'vi';
        try {
          const rawPrefs = window.localStorage?.getItem('vincentian_studio_prefs_v2');
          if (rawPrefs) {
            const parsed = JSON.parse(rawPrefs) as { branchCode?: string; primaryLanguage?: string };
            if (parsed.branchCode === 'CM' || parsed.branchCode === 'DC') {
              userBranch = parsed.branchCode;
            }
            if (typeof parsed.primaryLanguage === 'string' && parsed.primaryLanguage) {
              userLang = parsed.primaryLanguage;
            }
          }
        } catch {
          // ignore
        }

        const result = await syncLatestData({
          branchCode: userBranch,
          languageCode: userLang,
          silent: true,
          forceRefresh: false,
        });
        if (result.status === 'updated') {
          emitAutoUpdateNotice(hadSchemaUpgrade ? 'schema_upgrade' : 'static_sync');
        }
      })();
    };

    window.addEventListener('online', maybeForegroundStaticCheck);
    window.addEventListener('focus', maybeForegroundStaticCheck);
    document.addEventListener('visibilitychange', maybeForegroundStaticCheck);
    return () => {
      window.removeEventListener('online', maybeForegroundStaticCheck);
      window.removeEventListener('focus', maybeForegroundStaticCheck);
      document.removeEventListener('visibilitychange', maybeForegroundStaticCheck);
    };
  }, [syncLatestData]);

  const dismissUserSyncFeedback = useCallback(() => {
    setLastUserSyncResult(null);
    setUserSyncStatus('idle');
  }, []);

  const applyPwaUpdate = useCallback(async () => {
    await applyPendingPwaAppUpdate();
  }, []);

  const saveBookmark = useCallback(async (record: ReadingBookmarkRecord) => {
    await upsertLocalBookmark(record);
    setBookmarks((prev) => {
      const filtered = prev.filter((b) => b.id !== record.id);
      return [record, ...filtered];
    });
  }, []);

  const removeBookmark = useCallback(async (id: string) => {
    await deleteLocalBookmark(id);
    setBookmarks((prev) => prev.filter((b) => b.id !== id));
  }, []);

  const clearAuthError = useCallback(() => {
    setAuthErrorMessage(null);
  }, []);

  const loginAdminGoogle = useCallback(async () => {
    setAuthErrorMessage(null);
    setCloudSyncStatus('syncing');
    setCloudSyncMessage(null);
    try {
      const outcome = await signInWithGoogle();
      if (outcome.method === 'redirect') {
        setLoginRedirectInFlight(true);
        return;
      }
      setCloudSyncStatus('idle');
    } catch (err) {
      const message = formatGoogleAuthErrorMessage(err);
      setLoginRedirectInFlight(false);
      setAuthErrorMessage(message);
      setCloudSyncStatus('error');
      setCloudSyncMessage(message);
    } finally {
      setCloudSyncStatus((prev) => (prev === 'syncing' ? 'idle' : prev));
    }
  }, []);

  const logoutAdmin = useCallback(async () => {
    clearGoogleAuthRedirectPending();
    setLoginRedirectInFlight(false);
    setAuthErrorMessage(null);
    await signOutAccount();
    setCloudSyncStatus('idle');
    setCloudSyncMessage(null);
    setPublishToast(null);
  }, []);

  const publishCmsToCloud = useCallback(
    async (options?: { forceOverwrite?: boolean }) => {
      if (!adminAccess.canEditCms) {
        const msg = 'Tài khoản hiện tại không có quyền Quản trị viên để xuất bản lên Cloud.';
        setCloudSyncStatus('error');
        setCloudSyncMessage(msg);
        setPublishToast({ id: Date.now(), type: 'error', message: msg });
        return;
      }
      const latestState: CmsDataState = {
        ...cmsRef.current,
        branding: sanitizeBrandingSettings(cmsRef.current.branding),
        isInitialized: true,
        deletedIds: normalizeDeletedIds(cmsRef.current.deletedIds),
      };
      cmsRef.current = latestState;
      setCms(latestState);
      saveStoredBrandingSettings(latestState.branding);
      await persistStateToCloudImmediate(
        latestState,
        '✓ Đã sao lưu cục bộ & đồng bộ toàn bộ dữ liệu lên Firestore Cloud thành công!',
        { forceOverwrite: options?.forceOverwrite }
      );
    },
    [adminAccess.canEditCms, persistStateToCloudImmediate]
  );

  /**
   * Admin `/admin` ONLY — "Tải dữ liệu" (`Pull from Cloud`): strictly READ-ONLY against Firestore.
   * Decoupled from public `syncLatestData`; only executes when an authorized Admin is signed in.
   */
  const pullCmsFromCloud = useCallback(
    async (opts?: { branchCode?: string; languageCode?: string }): Promise<UserDataSyncResult> => {
      const branchCode = opts?.branchCode ?? DEFAULT_VINCENTIAN_BRANCH_CODE;
      const languageCode = opts?.languageCode ?? 'vi';
      const previousVersion = cmsRef.current.version;
      const hadSchemaUpgrade = needsDataSchemaUpgrade(loadStoredDataSchemaVersion());
      const isOnline = typeof navigator === 'undefined' || navigator.onLine !== false;

      if (!adminAccessRef.current?.canEditCms || !auth.currentUser) {
        const authErr =
          'Chỉ Quản trị viên đã đăng nhập mới có quyền tải dữ liệu trực tiếp từ Firestore Cloud.';
        setCloudSyncStatus('error');
        setCloudSyncMessage(authErr);
        setPublishToast({ id: Date.now(), type: 'error', message: authErr });
        return {
          status: 'error',
          previousVersion,
          currentVersion: previousVersion,
          cloudUpdatedAtIso: lastCloudUpdatedAtRef.current,
          syncedAtIso: new Date().toISOString(),
          cachedDays: cachedDaysCount,
          appUpdateReady: false,
          errorMessage: authErr,
        };
      }

      setIsPullingFromCloud(true);
      try {
        const fallbackSnapForPull = serializeCmsPayload(cmsRef.current) as Record<string, unknown>;
        const hasValidLocal =
          hasValidLocalCmsSnapshot(cmsRef.current) &&
          (cmsRef.current.isInitialized ||
            previousVersion > 1 ||
            Boolean(lastCloudUpdatedAtRef.current));

        let serverResult: Awaited<ReturnType<typeof fetchChunkedCmsFromServer<Partial<CmsDataState>>>>;
        try {
          serverResult = await fetchChunkedCmsFromServer<Partial<CmsDataState>>({
            hasLocalSnapshot: hasValidLocal,
            knownVersion: previousVersion,
            knownUpdatedAtIso: lastCloudUpdatedAtRef.current,
            forceFullFetch: false,
            pullIfVersionDiffers: true,
            fallbackSnapshot: fallbackSnapForPull,
          });
        } catch (err) {
          serverResult = {
            status: 'error',
            errorMessage: err instanceof Error ? err.message : String(err),
          };
        }

        const decision = evaluateCloudSyncDecision({
          serverResult,
          localVersion: previousVersion,
          lastCloudUpdatedAtIso: lastCloudUpdatedAtRef.current,
          forceRefresh: true,
        });

        let nextCms = cmsRef.current;
        let cachedDays = cachedDaysCount;

        if (decision.status === 'updated' || decision.status === 'up_to_date') {
          if (isOnline) {
            await clearSevenDayLiturgyCache();
            await clearRuntimeLiturgicalCaches();
            clearKpvBookMemoryCache();
            clearVincentianMissalMemoryCache();
            clearLectionaryCache();
          }

          let syncedDataVersion: string | null =
            cloudSyncCheckpointRef.current.lastSyncedDataVersion ?? DATA_SCHEMA_VERSION;
          let syncedCloudVersion: number | null =
            serverResult.status === 'ok' || serverResult.status === 'not_modified'
              ? serverResult.version
              : cloudSyncCheckpointRef.current.lastSyncedCloudVersion;

          if (decision.shouldApply && serverResult.status === 'ok') {
            const rehydratedCloudPayload = await resolveCloudPayloadWithMediaShards(
              serverResult.payload,
              fallbackSnapForPull
            );
            if (
              typeof rehydratedCloudPayload.dataSchemaVersion === 'string' &&
              rehydratedCloudPayload.dataSchemaVersion.trim()
            ) {
              syncedDataVersion = rehydratedCloudPayload.dataSchemaVersion.trim();
            }
            const mergedPayload: Partial<CmsDataState> = {
              ...rehydratedCloudPayload,
              version: decision.nextVersion,
              isInitialized: true,
            };
            nextCms = hydrateCmsSnapshot(DEFAULT_CMS_STATE, mergedPayload, {
              fromCloud: true,
              forceCatalogRefresh: true,
            });
            cmsRef.current = nextCms;
            coreBaselineCountsRef.current = extractCmsCoreBaselineCounts(nextCms);
            setCms(nextCms);
            saveStoredBrandingSettings(nextCms.branding);
            await saveLocalCmsSnapshot(
              'core_state',
              serializeCmsPayload(nextCms),
              nextCms.version,
              DATA_SCHEMA_VERSION
            );
            syncedCloudVersion = serverResult.version;
          } else if (serverResult.status === 'not_modified' && hadSchemaUpgrade) {
            nextCms = hydrateCmsSnapshot(DEFAULT_CMS_STATE, cmsRef.current, {
              forceCatalogRefresh: true,
            });
            cmsRef.current = nextCms;
            coreBaselineCountsRef.current = extractCmsCoreBaselineCounts(nextCms);
            setCms(nextCms);
            saveStoredBrandingSettings(nextCms.branding);
            await saveLocalCmsSnapshot(
              'core_state',
              serializeCmsPayload(nextCms),
              nextCms.version,
              DATA_SCHEMA_VERSION
            );
          } else if (serverResult.status === 'empty') {
            nextCms = hydrateCmsSnapshot(DEFAULT_CMS_STATE, null, {
              forceCatalogRefresh: true,
            });
            cmsRef.current = nextCms;
            coreBaselineCountsRef.current = extractCmsCoreBaselineCounts(nextCms);
            setCms(nextCms);
            saveStoredBrandingSettings(nextCms.branding);
            await saveLocalCmsSnapshot(
              'core_state',
              serializeCmsPayload(nextCms),
              nextCms.version,
              DATA_SCHEMA_VERSION
            );
          }

          const shouldSyncBios = shouldFetchChurchSaintBiosFromCloud({
            lastSyncedMs: loadChurchSaintBiosLastSyncMs(),
            hasStoredCache:
              hasChurchSaintBiosStoredCache() ||
              Object.keys(churchSaintBiosRef.current).length > 0,
            manifestChanged: decision.status === 'updated',
            force: true,
            quotaExhausted: isSessionReadQuotaExhausted(),
          });
          if (shouldSyncBios) {
            const biosSyncResult = await syncChurchSaintBiosPreservingCache({
              currentCache: churchSaintBiosRef.current,
              fetchFromCloud: () => fetchChurchSaintBiosFromCloud({ force: true }),
              persistCache: async (nextMap) => {
                saveChurchSaintBiosToLocalStorage(nextMap);
                saveChurchSaintBiosLastSyncMs(Date.now());
                await saveChurchSaintBiosToIndexedDb(nextMap);
              },
            });
            if (biosSyncResult.ok) {
              churchSaintBiosRef.current = biosSyncResult.data;
              setChurchSaintBios(biosSyncResult.data);
            }
          }

          saveStoredDataSchemaVersion(DATA_SCHEMA_VERSION);
          saveStoredAppBuildId(APP_BUILD_ID);
          setDataSyncNonce((n) => n + 1);

          cachedDays = await buildSevenDayOfflinePackForState(nextCms, branchCode, languageCode);
          const appUpdateReady = await checkPwaServiceWorkerUpdate();
          if (appUpdateReady) {
            setPwaUpdateReady(true);
          }

          const syncedAtIso = new Date().toISOString();
          if (decision.cloudUpdatedAtIso) {
            setLastPublishedAtIso(decision.cloudUpdatedAtIso);
          }
          commitCloudSyncCheckpoint({
            syncedAtIso,
            cloudUpdatedAtIso: decision.cloudUpdatedAtIso,
            cloudVersion: syncedCloudVersion ?? nextCms.version,
            dataVersion: syncedDataVersion,
          });

          const effectiveStatus: UserDataSyncResult['status'] =
            hadSchemaUpgrade && decision.status === 'up_to_date' ? 'updated' : decision.status;

          const res: UserDataSyncResult = {
            status: effectiveStatus,
            previousVersion,
            currentVersion: nextCms.version,
            cloudUpdatedAtIso: decision.cloudUpdatedAtIso,
            syncedAtIso,
            cachedDays,
            appUpdateReady,
          };

          pendingPublishPayloadRef.current = null;
          setPendingPublishConflict(null);
          setUnsavedChangesCount(0);
          setCloudSyncStatus('saved');
          const msg =
            res.status === 'updated'
              ? `✓ Đã tải dữ liệu mới nhất từ Firestore Cloud (v${res.currentVersion}) về máy.`
              : `✓ Đã đồng bộ bản mới nhất từ Firestore Cloud (v${res.currentVersion}).`;
          setCloudSyncMessage(msg);
          setPublishToast({ id: Date.now(), type: 'success', message: msg });
          return res;
        }

        const fallbackRes: UserDataSyncResult = {
          status: decision.status,
          previousVersion,
          currentVersion: previousVersion,
          cloudUpdatedAtIso: lastCloudUpdatedAtRef.current,
          syncedAtIso: new Date().toISOString(),
          cachedDays,
          appUpdateReady: false,
          errorMessage: decision.errorMessage,
        };

        if (fallbackRes.status === 'offline') {
          const msg =
            'Thiết bị đang ngoại tuyến — giữ nguyên toàn bộ dữ liệu hiện có trong bộ nhớ cục bộ (IndexedDB / localStorage).';
          setCloudSyncStatus('error');
          setCloudSyncMessage(msg);
          setPublishToast({ id: Date.now(), type: 'error', message: msg });
        } else {
          const msg = fallbackRes.errorMessage
            ? `Không thể tải dữ liệu từ Cloud (đã giữ nguyên cache cục bộ): ${fallbackRes.errorMessage}`
            : 'Không thể tải dữ liệu từ Cloud — đã giữ nguyên toàn bộ dữ liệu cục bộ.';
          setCloudSyncStatus('error');
          setCloudSyncMessage(msg);
          setPublishToast({ id: Date.now(), type: 'error', message: msg });
        }
        return fallbackRes;
      } finally {
        setIsPullingFromCloud(false);
      }
    },
    [
      buildSevenDayOfflinePackForState,
      cachedDaysCount,
      commitCloudSyncCheckpoint,
      resolveCloudPayloadWithMediaShards,
    ]
  );

  const dismissPublishConflict = useCallback(() => {
    pendingPublishPayloadRef.current = null;
    setPendingPublishConflict(null);
  }, []);

  const resolvePublishConflictWithPull = useCallback(async () => {
    pendingPublishPayloadRef.current = null;
    setPendingPublishConflict(null);
    await pullCmsFromCloud();
  }, [pullCmsFromCloud]);

  const resolvePublishConflictWithOverwrite = useCallback(async () => {
    const pending = pendingPublishPayloadRef.current;
    pendingPublishPayloadRef.current = null;
    setPendingPublishConflict(null);
    const targetState = pending?.state ?? cmsRef.current;
    const message =
      pending?.successMessage ??
      '✓ Đã lưu bản sao lưu cục bộ và ghi đè Firestore Cloud thành công!';
    const minCloudVersion = pending ? pending.cloudVersion + 1 : undefined;
    await persistStateToCloudImmediate(targetState, message, {
      forceOverwrite: true,
      minCloudVersion,
    });
  }, [persistStateToCloudImmediate]);

  const refreshChurchSaintBios = useCallback(
    async (options?: { silent?: boolean; force?: boolean }): Promise<ChurchSaintBioRefreshResult> => {
      if (!adminAccessRef.current?.canEditCms || !auth.currentUser) {
        return {
          ok: false,
          data: churchSaintBiosRef.current,
          preservedCache: true,
          permissionDenied: true,
        };
      }
      const silent = Boolean(options?.silent);
      const force = options?.force !== undefined ? Boolean(options.force) : !silent;
      if (silent && isSessionReadQuotaExhausted()) {
        return {
          ok: false,
          data: churchSaintBiosRef.current,
          preservedCache: true,
          permissionDenied: false,
          skippedByTtl: true,
        };
      }
      if (
        silent &&
        !force &&
        !shouldFetchChurchSaintBiosFromCloud({
          lastSyncedMs: loadChurchSaintBiosLastSyncMs(),
          hasStoredCache:
            hasChurchSaintBiosStoredCache() ||
            Object.keys(churchSaintBiosRef.current).length > 0,
          quotaExhausted: isSessionReadQuotaExhausted(),
        })
      ) {
        return {
          ok: true,
          data: churchSaintBiosRef.current,
          preservedCache: true,
          permissionDenied: false,
          skippedByTtl: true,
        };
      }
      const result = await syncChurchSaintBiosPreservingCache({
        currentCache: churchSaintBiosRef.current,
        fetchFromCloud: () => fetchChurchSaintBiosFromCloud({ force }),
        persistCache: async (nextMap) => {
          saveChurchSaintBiosToLocalStorage(nextMap);
          saveChurchSaintBiosLastSyncMs(Date.now());
          await saveChurchSaintBiosToIndexedDb(nextMap);
        },
      });
      if (result.ok) {
        churchSaintBiosRef.current = result.data;
        setChurchSaintBios(result.data);
      }
      return result;
    },
    []
  );

  const saveChurchSaintBio = useCallback(
    async (input: ChurchSaintBioInput): Promise<ChurchSaintBioMutationResult> => {
      if (!adminAccess.canEditCms) {
        return {
          ok: false,
          cloudSynced: false,
          error: 'Chỉ Quản trị viên đã xác thực mới có quyền thêm hoặc sửa Tiểu sử Lịch Chung.',
        };
      }
      const validated = validateChurchSaintBioInput(input);
      if (!validated.ok) {
        return {
          ok: false,
          cloudSynced: false,
          error: validated.error,
        };
      }

      const uid = auth.currentUser?.uid ?? user?.uid ?? '';
      const localRecord: ChurchSaintBioRecord = {
        ...validated.record,
        updatedBy: uid || validated.record.updatedBy,
        updatedAt: new Date().toISOString(),
      };

      // Always save to local React state + localStorage + IndexedDB immediately
      const nextMap = buildSortedChurchSaintBioMap([
        ...Object.values(churchSaintBiosRef.current).filter(
          (item) => item.dateKey !== localRecord.dateKey
        ),
        localRecord,
      ]);
      churchSaintBiosRef.current = nextMap;
      setChurchSaintBios(nextMap);
      saveChurchSaintBiosToLocalStorage(nextMap);
      await upsertChurchSaintBioInIndexedDb(localRecord);

      if (!uid) {
        return {
          ok: true,
          cloudSynced: false,
          record: localRecord,
          warning:
            'Đã lưu vào bộ nhớ cục bộ. Vui lòng đăng nhập tài khoản Quản trị viên Google để đồng bộ lên Firestore Cloud.',
        };
      }

      try {
        const cloudRecord = await saveChurchSaintBioToCloud(validated.record, uid);
        const syncedMap = buildSortedChurchSaintBioMap([
          ...Object.values(churchSaintBiosRef.current).filter(
            (item) => item.dateKey !== cloudRecord.dateKey
          ),
          cloudRecord,
        ]);
        churchSaintBiosRef.current = syncedMap;
        setChurchSaintBios(syncedMap);
        saveChurchSaintBiosToLocalStorage(syncedMap);
        saveChurchSaintBiosLastSyncMs(Date.now());
        await upsertChurchSaintBioInIndexedDb(cloudRecord);
        return {
          ok: true,
          cloudSynced: true,
          record: cloudRecord,
        };
      } catch (err) {
        if (isPermissionDeniedError(err)) {
          return {
            ok: true,
            cloudSynced: false,
            permissionDenied: true,
            record: localRecord,
            warning:
              'Đã lưu tạm vào bộ nhớ cục bộ (localStorage & IndexedDB), nhưng Firestore Cloud trả về lỗi permission-denied. Vui lòng deploy firestore.rules mới lên Firebase để đồng bộ Cloud.',
          };
        }
        return {
          ok: true,
          cloudSynced: false,
          record: localRecord,
          warning: `Đã lưu cục bộ, nhưng chưa thể đồng bộ lên Firestore Cloud: ${
            err instanceof Error ? err.message : String(err)
          }`,
        };
      }
    },
    [adminAccess.canEditCms, user]
  );

  const deleteChurchSaintBio = useCallback(
    async (dateKey: string): Promise<ChurchSaintBioMutationResult> => {
      if (!adminAccess.canEditCms) {
        return {
          ok: false,
          cloudSynced: false,
          error: 'Chỉ Quản trị viên đã xác thực mới có quyền xóa Tiểu sử Lịch Chung.',
        };
      }
      const safeKey = typeof dateKey === 'string' ? dateKey.trim() : '';
      if (!isValidMonthDayKey(safeKey)) {
        return {
          ok: false,
          cloudSynced: false,
          error: 'Mã ngày MM-DD không hợp lệ.',
        };
      }

      const nextMap = buildSortedChurchSaintBioMap(
        Object.values(churchSaintBiosRef.current).filter((item) => item.dateKey !== safeKey)
      );
      churchSaintBiosRef.current = nextMap;
      setChurchSaintBios(nextMap);
      saveChurchSaintBiosToLocalStorage(nextMap);
      await deleteChurchSaintBioFromIndexedDb(safeKey);

      try {
        await deleteChurchSaintBioFromCloud(safeKey);
        saveChurchSaintBiosLastSyncMs(Date.now());
        return {
          ok: true,
          cloudSynced: true,
        };
      } catch (err) {
        if (isPermissionDeniedError(err)) {
          return {
            ok: true,
            cloudSynced: false,
            permissionDenied: true,
            warning:
              'Đã xóa trong bộ nhớ cục bộ, nhưng Firestore Cloud trả về lỗi permission-denied. Vui lòng deploy firestore.rules lên Firebase để đồng bộ Cloud.',
          };
        }
        return {
          ok: true,
          cloudSynced: false,
          warning: `Đã xóa trong bộ nhớ cục bộ, nhưng chưa thể đồng bộ xóa lên Cloud: ${
            err instanceof Error ? err.message : String(err)
          }`,
        };
      }
    },
    [adminAccess.canEditCms]
  );

  const t = useCallback(
    (key: string, lang: string) => {
      return resolveGlobalContentText(key, lang, cms.uiTranslations);
    },
    [cms.uiTranslations]
  );

  const value = useMemo(
    () => ({
      cms,
      updateCms,
      deleteCmsEntity,
      deleteCmsHour,
      deleteCmsPrayerCategory,
      restoreDefaultPrayers,
      missingDefaultPrayersCount,
      resetCmsToDefaults,
      exportBackupJson,
      importBackupJson,
      cachedDaysCount,
      refreshSevenDayCache,
      userSyncStatus,
      lastUserSyncResult,
      lastSyncedAtIso,
      pwaUpdateReady,
      dataSyncNonce,
      syncLatestData,
      dismissUserSyncFeedback,
      applyPwaUpdate,
      bookmarks,
      saveBookmark,
      removeBookmark,
      user,
      authReady,
      authRedirectPending,
      authErrorMessage,
      clearAuthError,
      adminAccess,
      unsavedChangesCount,
      isPublishing,
      isPullingFromCloud,
      lastPublishedAtIso,
      lastSyncedCloudUpdatedAt,
      lastSyncedCloudVersion,
      lastSyncedDataVersion,
      lastPrePublishBackupAtIso,
      pendingPublishConflict,
      publishToast,
      dismissPublishToast,
      cloudSyncStatus,
      cloudSyncMessage,
      loginAdminGoogle,
      logoutAdmin,
      publishCmsToCloud,
      pullCmsFromCloud,
      resolvePublishConflictWithPull,
      resolvePublishConflictWithOverwrite,
      dismissPublishConflict,
      localAnalyticsMap,
      cloudAnalyticsRecords,
      globalAnalyticsBundle,
      localVisitorProfile,
      analyticsLoading,
      analyticsLastSyncedAt,
      refreshAnalytics,
      churchSaintBios,
      saveChurchSaintBio,
      deleteChurchSaintBio,
      refreshChurchSaintBios,
      t,
    }),
    [
      cms,
      updateCms,
      deleteCmsEntity,
      deleteCmsHour,
      deleteCmsPrayerCategory,
      restoreDefaultPrayers,
      missingDefaultPrayersCount,
      resetCmsToDefaults,
      exportBackupJson,
      importBackupJson,
      cachedDaysCount,
      refreshSevenDayCache,
      userSyncStatus,
      lastUserSyncResult,
      lastSyncedAtIso,
      pwaUpdateReady,
      dataSyncNonce,
      syncLatestData,
      dismissUserSyncFeedback,
      applyPwaUpdate,
      bookmarks,
      saveBookmark,
      removeBookmark,
      user,
      authReady,
      authRedirectPending,
      authErrorMessage,
      clearAuthError,
      adminAccess,
      unsavedChangesCount,
      isPublishing,
      isPullingFromCloud,
      lastPublishedAtIso,
      lastSyncedCloudUpdatedAt,
      lastSyncedCloudVersion,
      lastSyncedDataVersion,
      lastPrePublishBackupAtIso,
      pendingPublishConflict,
      publishToast,
      dismissPublishToast,
      cloudSyncStatus,
      cloudSyncMessage,
      loginAdminGoogle,
      logoutAdmin,
      publishCmsToCloud,
      pullCmsFromCloud,
      resolvePublishConflictWithPull,
      resolvePublishConflictWithOverwrite,
      dismissPublishConflict,
      localAnalyticsMap,
      cloudAnalyticsRecords,
      globalAnalyticsBundle,
      localVisitorProfile,
      analyticsLoading,
      analyticsLastSyncedAt,
      refreshAnalytics,
      churchSaintBios,
      saveChurchSaintBio,
      deleteChurchSaintBio,
      refreshChurchSaintBios,
      t,
    ]
  );

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
}

export function useAppData() {
  const ctx = useContext(AppDataContext);
  if (!ctx) throw new Error('useAppData must be used inside AppDataProvider');
  return ctx;
}

export function useOptionalAppData(): AppDataContextValue | null {
  return useContext(AppDataContext);
}
