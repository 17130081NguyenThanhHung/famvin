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
  fetchChunkedCmsFromServer,
  fetchCmsBundleFromServer,
  fetchGlobalAnalyticsBundle,
  fetchRecentDailyAnalytics,
  FIRESTORE_UPGRADE_CONSOLE_URL,
  isSessionReadQuotaExhausted,
  publishChunkedCmsToFirestore,
  recordGlobalVisitorSessionToCloud,
  resolveAndAutoLinkAdminRole,
  sendPresenceHeartbeatToCloud,
  signInWithGoogle,
  signOutAccount,
  upsertDailyAnalyticsRecord,
} from '../lib/firebase';
import {
  FIRESTORE_PUBLISH_TIMEOUT_MS,
  formatPublishErrorMessage,
  isFirestoreQuotaError,
} from '../services/firestore-chunked-cms';
import { shouldStartCloudTelemetryAfterBoot } from '../services/firestore-transport';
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
  markVisitorSessionSyncedToCloud,
  PRESENCE_HEARTBEAT_INTERVAL_MS,
  saveLocalVisitorProfile,
  type GlobalAnalyticsBundle,
  type LocalVisitorProfile,
} from '../services/global-visitor-analytics';
import {
  clearLocalLiturgicalCaches,
  countCachedDays,
  deleteLocalBookmark,
  getAllLocalBookmarks,
  loadLocalCmsSnapshotRecord,
  saveLocalCmsSnapshot,
  saveSevenDayOfflinePack,
  upsertLocalBookmark,
} from '../lib/offline-db';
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
  shouldApplyCloudSnapshotOnBoot,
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
  adminAccess: AdminAccessState;
  unsavedChangesCount: number;
  isPublishing: boolean;
  lastPublishedAtIso: string | null;
  publishToast: PublishToastState | null;
  dismissPublishToast: () => void;
  cloudSyncStatus: 'idle' | 'syncing' | 'saved' | 'error';
  cloudSyncMessage: string | null;
  loginAdminGoogle: () => Promise<void>;
  logoutAdmin: () => Promise<void>;
  publishCmsToCloud: () => Promise<void>;
  // Admin Daily Activity & Global Community Analytics
  localAnalyticsMap: Record<string, DailyAnalyticsRecord>;
  cloudAnalyticsRecords: DailyAnalyticsRecord[];
  globalAnalyticsBundle: GlobalAnalyticsBundle;
  localVisitorProfile: LocalVisitorProfile | null;
  analyticsLoading: boolean;
  analyticsLastSyncedAt: string | null;
  refreshAnalytics: (options?: { force?: boolean }) => Promise<void>;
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
  const [adminRoleDoc, setAdminRoleDoc] = useState<AdminRoleRecord | null>(null);
  const [adminInviteDoc, setAdminInviteDoc] = useState<AdminInviteRecord | null>(null);
  const [roleChecked, setRoleChecked] = useState(false);
  const [unsavedChangesCount, setUnsavedChangesCount] = useState(0);
  const [isPublishing, setIsPublishing] = useState(false);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<'idle' | 'syncing' | 'saved' | 'error'>('idle');
  const [cloudSyncMessage, setCloudSyncMessage] = useState<string | null>(null);
  const [publishToast, setPublishToast] = useState<PublishToastState | null>(null);

  const initialSyncMeta = useMemo(() => loadStoredSyncMeta(), []);
  const [lastPublishedAtIso, setLastPublishedAtIso] = useState<string | null>(
    initialSyncMeta.lastCloudUpdatedAtIso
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

  const cmsRef = useRef<CmsDataState>(cms);
  cmsRef.current = cms;
  // Keep global i18n runtime overrides synchronously in step with live CMS state
  setRuntimeUiOverrides(cms.uiTranslations);
  const lastCloudUpdatedAtRef = useRef<string | null>(initialSyncMeta.lastCloudUpdatedAtIso);
  const lastBackgroundCheckMsRef = useRef<number>(0);
  const lastAnalyticsFetchMsRef = useRef<number>(0);
  const isPublishingRef = useRef<boolean>(false);

  const resolveCloudPayloadWithMediaShards = useCallback(
    async (rawPayload: Partial<CmsDataState>): Promise<Partial<CmsDataState>> => {
      const manifest = readMediaShardManifest(rawPayload as Record<string, unknown>);
      if (manifest.length === 0) {
        return rawPayload;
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
      return rehydrateMediaShardsIntoPayload(
        rawPayload as Record<string, unknown>,
        shardEntriesById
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

  // Boot: record daily reader activity, anonymous session write (0 reads), hydrate local IndexedDB & manifest-first Firestore CMS snapshots
  useEffect(() => {
    let active = true;
    migrateLegacyLogoInStorage();
    const { map: nextAnalyticsMap } = recordLocalAnalyticsEvent('USER_ACTIVITY');
    setLocalAnalyticsMap(nextAnalyticsMap);

    // Lightweight anonymous visitor tracking & visibility-gated live presence heartbeat (0 Firestore reads)
    const storedLang = (() => {
      try {
        return window.localStorage?.getItem('vincentian_language_v1') || undefined;
      } catch {
        return undefined;
      }
    })();
    const sessionInit = ensureAndTouchLocalVisitorSession(storedLang);
    let currentProfile = sessionInit.profile;
    setLocalVisitorProfile(currentProfile);

    let lastHeartbeatSentMs = 0;
    let cloudReachableForTelemetry = false;
    const sendHeartbeatIfVisible = () => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        return;
      }
      if (!cloudReachableForTelemetry) {
        return;
      }
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') {
        return;
      }
      const nowMs = Date.now();
      if (nowMs - lastHeartbeatSentMs < PRESENCE_HEARTBEAT_INTERVAL_MS - 10_000) {
        return;
      }
      lastHeartbeatSentMs = nowMs;
      currentProfile = saveLocalVisitorProfile({
        ...currentProfile,
        lastSeenMs: nowMs,
      });
      if (active) {
        setLocalVisitorProfile(currentProfile);
      }
      void sendPresenceHeartbeatToCloud(currentProfile, nowMs);
    };

    const flushInitialTelemetryIfOnline = () => {
      if (!active) return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      cloudReachableForTelemetry = true;
      if (sessionInit.shouldSyncSessionToCloud) {
        void recordGlobalVisitorSessionToCloud({
          profile: currentProfile,
          isFirstEverCloudVisit: sessionInit.isFirstEverCloudVisit,
          isNewDailyVisitor: sessionInit.isNewDailyVisitor,
        }).then((ok) => {
          if (ok && active) {
            currentProfile = markVisitorSessionSyncedToCloud(currentProfile);
            setLocalVisitorProfile(currentProfile);
          }
        });
      }
      sendHeartbeatIfVisible();
    };

    const heartbeatTimer = window.setInterval(
      sendHeartbeatIfVisible,
      PRESENCE_HEARTBEAT_INTERVAL_MS
    );
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        sendHeartbeatIfVisible();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    const unsub = onAuthStateChanged(auth, (u) => {
      if (!active) return;
      setUser(u);
      setAuthReady(true);
      if (!u) {
        setAdminRoleDoc(null);
        setRoleChecked(true);
      } else {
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
            await clearLocalLiturgicalCaches();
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
          setCms(hydratedLocal);
          saveStoredBrandingSettings(hydratedLocal.branding);
        }
        const savedBookmarks = await getAllLocalBookmarks();
        if (active) setBookmarks(savedBookmarks);

        const serverResult = await fetchChunkedCmsFromServer<Partial<CmsDataState>>({
          hasLocalSnapshot: Boolean(localSnap),
          knownVersion: hydratedLocal?.version ?? 0,
          knownUpdatedAtIso: lastCloudUpdatedAtRef.current,
          forceFullFetch: schemaUpgradeNeeded,
        });
        if (active && shouldStartCloudTelemetryAfterBoot(serverResult.status)) {
          flushInitialTelemetryIfOnline();
        }
        let activeBootState: CmsDataState = hydratedLocal ?? DEFAULT_CMS_STATE;
        let cloudApplied = false;

        if (active && serverResult.status === 'not_modified') {
          lastBackgroundCheckMsRef.current = Date.now();
        } else if (active && serverResult.status === 'ok') {
          const localVersion = hydratedLocal?.version ?? 0;
          const shouldApply =
            schemaUpgradeNeeded ||
            shouldApplyCloudSnapshotOnBoot({
              hasLocalSnapshot: Boolean(localSnap),
              localVersion,
              cloudVersion: serverResult.version,
              cloudUpdatedAtIso: serverResult.updatedAtIso,
              lastCloudUpdatedAtIso: lastCloudUpdatedAtRef.current,
            });
          if (shouldApply) {
            const rehydratedCloudPayload = await resolveCloudPayloadWithMediaShards(
              serverResult.payload
            );
            const mergedPayload: Partial<CmsDataState> = {
              ...rehydratedCloudPayload,
              version: serverResult.version,
              isInitialized: true,
            };
            const hydratedCloud = hydrateCmsSnapshot(DEFAULT_CMS_STATE, mergedPayload, {
              fromCloud: true,
              forceCatalogRefresh: schemaUpgradeNeeded,
            });
            activeBootState = hydratedCloud;
            cloudApplied = true;
            cmsRef.current = hydratedCloud;
            setCms(hydratedCloud);
            saveStoredBrandingSettings(hydratedCloud.branding);
            await saveLocalCmsSnapshot(
              'core_state',
              serializeCmsPayload(hydratedCloud),
              hydratedCloud.version,
              DATA_SCHEMA_VERSION
            );
            lastCloudUpdatedAtRef.current = serverResult.updatedAtIso;
            lastBackgroundCheckMsRef.current = Date.now();
            const nowIso = new Date().toISOString();
            setLastSyncedAtIso(nowIso);
            saveStoredSyncMeta({
              lastSyncedAtIso: nowIso,
              lastCloudUpdatedAtIso: serverResult.updatedAtIso,
              lastSyncedVersion: hydratedCloud.version,
            });
          }
        }

        if (active && schemaUpgradeNeeded && !cloudApplied) {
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

        if (active && isReturningUserUpgrade) {
          setDataSyncNonce((n) => n + 1);
          emitAutoUpdateNotice('schema_upgrade');
          await buildSevenDayOfflinePackForState(
            activeBootState,
            DEFAULT_VINCENTIAN_BRANCH_CODE,
            'vi'
          );
        }
      } catch (err) {
        console.warn('[AppDataContext] Boot hydration fallback to local defaults:', err);
      }
    })();

    return () => {
      active = false;
      window.clearInterval(heartbeatTimer);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      unsub();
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
      authReady && roleChecked,
      adminInviteDoc
    );
  }, [user, adminRoleDoc, adminInviteDoc, authReady, roleChecked]);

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
    async (nextState: CmsDataState, successMessage: string): Promise<CloudMutationResult> => {
      const serialized = serializeCmsPayload(nextState);
      await saveLocalCmsSnapshot('core_state', serialized, nextState.version, DATA_SCHEMA_VERSION);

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
        const { updatedAtIso, writtenDocs, deletedDocs } = await publishChunkedCmsToFirestore(
          serialized as Record<string, unknown>,
          nextState.version,
          { timeoutMs: FIRESTORE_PUBLISH_TIMEOUT_MS }
        );
        const publishedAtIso = updatedAtIso || new Date().toISOString();
        lastCloudUpdatedAtRef.current = publishedAtIso;
        setLastSyncedAtIso(publishedAtIso);
        setLastPublishedAtIso(publishedAtIso);
        saveStoredSyncMeta({
          lastSyncedAtIso: publishedAtIso,
          lastCloudUpdatedAtIso: publishedAtIso,
          lastSyncedVersion: nextState.version,
        });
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
              : '✓ Đã đồng bộ toàn bộ dữ liệu lên Firestore Cloud thành công!',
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
    [adminAccess.canEditCms, refreshAnalytics]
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

  const syncLatestData = useCallback(
    async (opts?: { branchCode?: string; languageCode?: string; silent?: boolean }) => {
      const branchCode = opts?.branchCode ?? DEFAULT_VINCENTIAN_BRANCH_CODE;
      const languageCode = opts?.languageCode ?? 'vi';
      const silent = Boolean(opts?.silent);
      const previousVersion = cmsRef.current.version;
      const hadSchemaUpgrade = needsDataSchemaUpgrade(loadStoredDataSchemaVersion());
      const isOnline = typeof navigator === 'undefined' || navigator.onLine !== false;

      if (silent && isSessionReadQuotaExhausted()) {
        const cachedResult: UserDataSyncResult = {
          status: 'up_to_date',
          previousVersion,
          currentVersion: previousVersion,
          cloudUpdatedAtIso: lastCloudUpdatedAtRef.current,
          syncedAtIso: new Date().toISOString(),
          cachedDays: cachedDaysCount,
          appUpdateReady: false,
        };
        return cachedResult;
      }

      if (!silent) {
        setUserSyncStatus('syncing');
      }

      if (!silent && isOnline) {
        await clearLocalLiturgicalCaches();
        await clearRuntimeLiturgicalCaches();
        clearKpvBookMemoryCache();
        clearVincentianMissalMemoryCache();
        clearLectionaryCache();
      }

      let serverResult: Awaited<ReturnType<typeof fetchChunkedCmsFromServer<Partial<CmsDataState>>>>;
      try {
        serverResult = await fetchChunkedCmsFromServer<Partial<CmsDataState>>({
          hasLocalSnapshot:
            cmsRef.current.isInitialized ||
            previousVersion > 1 ||
            Boolean(lastCloudUpdatedAtRef.current),
          knownVersion: previousVersion,
          knownUpdatedAtIso: lastCloudUpdatedAtRef.current,
          forceFullFetch: !silent || hadSchemaUpgrade,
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
        forceRefresh: !silent,
      });

      let nextCms = cmsRef.current;
      let appUpdateReady = false;
      let cachedDays = cachedDaysCount;

      if (decision.status === 'updated' || decision.status === 'up_to_date') {
        if (decision.shouldApply && serverResult.status === 'ok') {
          const rehydratedCloudPayload = await resolveCloudPayloadWithMediaShards(
            serverResult.payload
          );
          const mergedPayload: Partial<CmsDataState> = {
            ...rehydratedCloudPayload,
            version: decision.nextVersion,
            isInitialized: true,
          };
          nextCms = hydrateCmsSnapshot(DEFAULT_CMS_STATE, mergedPayload, {
            fromCloud: true,
            forceCatalogRefresh: !silent || hadSchemaUpgrade,
          });
          cmsRef.current = nextCms;
          setCms(nextCms);
          saveStoredBrandingSettings(nextCms.branding);
          await saveLocalCmsSnapshot(
            'core_state',
            serializeCmsPayload(nextCms),
            nextCms.version,
            DATA_SCHEMA_VERSION
          );
        } else if (serverResult.status === 'empty' && (!silent || hadSchemaUpgrade)) {
          // Even when Firestore Cloud has no custom bundle yet, re-hydrate cleanly from
          // the latest built-in liturgical defaults (all 48+ Vincentian proper feasts)
          nextCms = hydrateCmsSnapshot(DEFAULT_CMS_STATE, null, {
            forceCatalogRefresh: true,
          });
          cmsRef.current = nextCms;
          setCms(nextCms);
          saveStoredBrandingSettings(nextCms.branding);
          await saveLocalCmsSnapshot(
            'core_state',
            serializeCmsPayload(nextCms),
            nextCms.version,
            DATA_SCHEMA_VERSION
          );
        }

        saveStoredDataSchemaVersion(DATA_SCHEMA_VERSION);
        saveStoredAppBuildId(APP_BUILD_ID);

        if (!silent || decision.status === 'updated' || hadSchemaUpgrade) {
          setDataSyncNonce((n) => n + 1);
        }

        cachedDays = await buildSevenDayOfflinePackForState(nextCms, branchCode, languageCode);
        appUpdateReady = await checkPwaServiceWorkerUpdate();
        if (appUpdateReady) {
          setPwaUpdateReady(true);
        }

        const syncedAtIso = new Date().toISOString();
        lastCloudUpdatedAtRef.current = decision.cloudUpdatedAtIso;
        lastBackgroundCheckMsRef.current = Date.now();
        setLastSyncedAtIso(syncedAtIso);
        saveStoredSyncMeta({
          lastSyncedAtIso: syncedAtIso,
          lastCloudUpdatedAtIso: decision.cloudUpdatedAtIso,
          lastSyncedVersion: nextCms.version,
        });

        const effectiveStatus: UserDataSyncResult['status'] =
          hadSchemaUpgrade && decision.status === 'up_to_date' ? 'updated' : decision.status;

        const result: UserDataSyncResult = {
          status: effectiveStatus,
          previousVersion,
          currentVersion: nextCms.version,
          cloudUpdatedAtIso: decision.cloudUpdatedAtIso,
          syncedAtIso,
          cachedDays,
          appUpdateReady,
        };
        if (!silent || effectiveStatus === 'updated') {
          setLastUserSyncResult(result);
          setUserSyncStatus(effectiveStatus);
        }
        return result;
      }

      const fallbackResult: UserDataSyncResult = {
        status: decision.status,
        previousVersion,
        currentVersion: previousVersion,
        cloudUpdatedAtIso: lastCloudUpdatedAtRef.current,
        syncedAtIso: new Date().toISOString(),
        cachedDays,
        appUpdateReady: false,
        errorMessage: decision.errorMessage,
      };
      if (!silent) {
        setLastUserSyncResult(fallbackResult);
        setUserSyncStatus(decision.status);
      }
      return fallbackResult;
    },
    [buildSevenDayOfflinePackForState, cachedDaysCount, resolveCloudPayloadWithMediaShards]
  );

  // Silent throttled check when an installed PWA returns to foreground or regains network
  useEffect(() => {
    const MIN_BACKGROUND_SYNC_MS = 30 * 60 * 1000;
    const maybeSilentCheck = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      if (isSessionReadQuotaExhausted()) return;
      const now = Date.now();
      if (now - lastBackgroundCheckMsRef.current < MIN_BACKGROUND_SYNC_MS) return;
      lastBackgroundCheckMsRef.current = now;
      void syncLatestData({ silent: true });
    };
    window.addEventListener('online', maybeSilentCheck);
    document.addEventListener('visibilitychange', maybeSilentCheck);
    return () => {
      window.removeEventListener('online', maybeSilentCheck);
      document.removeEventListener('visibilitychange', maybeSilentCheck);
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

  const loginAdminGoogle = useCallback(async () => {
    setCloudSyncStatus('syncing');
    setCloudSyncMessage(null);
    try {
      await signInWithGoogle();
      setCloudSyncStatus('idle');
    } catch (err) {
      setCloudSyncStatus('error');
      setCloudSyncMessage(err instanceof Error ? err.message : 'Đăng nhập Google thất bại.');
    } finally {
      setCloudSyncStatus((prev) => (prev === 'syncing' ? 'idle' : prev));
    }
  }, []);

  const logoutAdmin = useCallback(async () => {
    await signOutAccount();
    setCloudSyncStatus('idle');
    setCloudSyncMessage(null);
    setPublishToast(null);
  }, []);

  const publishCmsToCloud = useCallback(async () => {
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
      '✓ Đã đồng bộ toàn bộ dữ liệu lên Firestore Cloud thành công!'
    );
  }, [adminAccess.canEditCms, persistStateToCloudImmediate]);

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
      adminAccess,
      unsavedChangesCount,
      isPublishing,
      lastPublishedAtIso,
      publishToast,
      dismissPublishToast,
      cloudSyncStatus,
      cloudSyncMessage,
      loginAdminGoogle,
      logoutAdmin,
      publishCmsToCloud,
      localAnalyticsMap,
      cloudAnalyticsRecords,
      globalAnalyticsBundle,
      localVisitorProfile,
      analyticsLoading,
      analyticsLastSyncedAt,
      refreshAnalytics,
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
      adminAccess,
      unsavedChangesCount,
      isPublishing,
      lastPublishedAtIso,
      publishToast,
      dismissPublishToast,
      cloudSyncStatus,
      cloudSyncMessage,
      loginAdminGoogle,
      logoutAdmin,
      publishCmsToCloud,
      localAnalyticsMap,
      cloudAnalyticsRecords,
      globalAnalyticsBundle,
      localVisitorProfile,
      analyticsLoading,
      analyticsLastSyncedAt,
      refreshAnalytics,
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
