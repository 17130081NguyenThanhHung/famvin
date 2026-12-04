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
  fetchAdminRoleDoc,
  fetchCmsBundleFromServer,
  fetchRecentDailyAnalytics,
  saveCmsBundle,
  signInWithGoogle,
  signOutAccount,
  testFirestoreConnection,
  upsertDailyAnalyticsRecord,
} from '../lib/firebase';
import {
  isBootstrappedSuperAdminUser,
  resolveAdminAccessState,
  type AdminAccessState,
  type AdminRoleRecord,
} from '../services/admin-auth';
import {
  loadLocalAnalyticsMap,
  recordLocalAnalyticsEvent,
  type DailyAnalyticsRecord,
} from '../services/admin-analytics';
import {
  countCachedDays,
  deleteLocalBookmark,
  getAllLocalBookmarks,
  loadLocalCmsSnapshot,
  saveLocalCmsSnapshot,
  saveSevenDayOfflinePack,
  upsertLocalBookmark,
} from '../lib/offline-db';
import { resolveLiturgicalDay } from '../engine/precedence-engine';
import { addDaysUTC, parseISODateUTC, toISODateUTC } from '../engine/easter-calendar';
import { buildInstantForLocalDateTime, detectDeviceTimezone } from '../engine/timezone-clock';
import { sanitizePrayersForWebReader } from '../lib/prayer-text-cleaner';
import { mergeUiTranslationsWithBrandMigration } from '../lib/brand-title';
import { clearKpvBookMemoryCache } from '../lib/kpv-book-loader';
import { clearVincentianMissalMemoryCache } from '../lib/vincentian-missal-loader';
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
import { mergeSuperiorsWithEnrichedDefaults } from '../services/superiors-profile';
import { mergeCanonicalRanks } from '../data/roman-vietnam-sanctorale';

export interface CmsDataState {
  version: number;
  languages: LanguageItem[];
  uiTranslations: Record<string, Record<string, string>>;
  customFonts: CustomFontConfig[];
  moduleVisibility: ModuleVisibilityConfig;
  branches: VincentianBranch[];
  ranks: Record<string, RankRuleRecord>;
  celebrations: CelebrationRecord[];
  overrides: BranchOverrideRecord[];
  hoursContent: HoursContentBundle;
  massContent: MassContentBundle;
  saints: SaintProfile[];
  books: LibraryBook[];
  superiors: SuperiorGeneralProfile[];
  provinces: GlobalProvinceItem[];
  prayers: VincentianPrayerItem[];
}

const DEFAULT_CMS_STATE: CmsDataState = {
  version: 1,
  languages: INITIAL_LANGUAGES,
  uiTranslations: INITIAL_UI_TRANSLATIONS,
  customFonts: INITIAL_CUSTOM_FONTS,
  moduleVisibility: INITIAL_MODULE_VISIBILITY,
  branches: INITIAL_BRANCHES,
  ranks: INITIAL_RANKS,
  celebrations: INITIAL_CELEBRATIONS,
  overrides: INITIAL_OVERRIDES,
  hoursContent: INITIAL_HOURS_CONTENT,
  massContent: INITIAL_MASS_CONTENT,
  saints: INITIAL_SAINTS,
  books: INITIAL_BOOKS,
  superiors: INITIAL_SUPERIORS,
  provinces: INITIAL_PROVINCES,
  prayers: INITIAL_PRAYERS,
};

interface AppDataContextValue {
  cms: CmsDataState;
  updateCms: (updater: (prev: CmsDataState) => CmsDataState) => void;
  resetCmsToDefaults: () => void;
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
  cloudSyncStatus: 'idle' | 'syncing' | 'saved' | 'error';
  cloudSyncMessage: string | null;
  loginAdminGoogle: () => Promise<void>;
  logoutAdmin: () => Promise<void>;
  publishCmsToCloud: () => Promise<void>;
  // Admin Daily Activity & Publication Analytics
  localAnalyticsMap: Record<string, DailyAnalyticsRecord>;
  cloudAnalyticsRecords: DailyAnalyticsRecord[];
  analyticsLoading: boolean;
  analyticsLastSyncedAt: string | null;
  refreshAnalytics: () => Promise<void>;
  // Translation lookup
  t: (key: string, lang: string) => string;
}

function mergeById<T extends { id: string }>(defaults: T[], incoming?: T[]): T[] {
  if (!Array.isArray(incoming) || incoming.length === 0) return defaults;
  const seen = new Set(incoming.map((item) => item.id));
  const additions = defaults.filter((item) => !seen.has(item.id));
  return additions.length > 0 ? [...incoming, ...additions] : incoming;
}

function mergeByIdPreservingOrder<T extends { id: string }>(defaults: T[], incoming?: T[]): T[] {
  if (!Array.isArray(incoming) || incoming.length === 0) return defaults;
  const incomingById = new Map(incoming.map((item) => [item.id, item]));
  const defaultIds = new Set(defaults.map((item) => item.id));
  const mergedDefaults = defaults.map((item) => incomingById.get(item.id) ?? item);
  const customExtras = incoming.filter((item) => !defaultIds.has(item.id));
  return customExtras.length > 0 ? [...mergedDefaults, ...customExtras] : mergedDefaults;
}

function mergeBranchesByCode<T extends { code: string; sortOrder: number }>(
  defaults: T[],
  incoming?: T[]
): T[] {
  if (!Array.isArray(incoming) || incoming.length === 0) return defaults;
  const seen = new Set(incoming.map((item) => item.code));
  const additions = defaults.filter((item) => !seen.has(item.code));
  if (additions.length === 0) return incoming;
  return [...incoming, ...additions].sort((a, b) => a.sortOrder - b.sortOrder);
}

function mergeCmsSnapshot(prev: CmsDataState, snap: Partial<CmsDataState>): CmsDataState {
  return {
    ...prev,
    ...snap,
    ranks: mergeCanonicalRanks(snap.ranks ?? prev.ranks),
    branches: mergeBranchesByCode(DEFAULT_CMS_STATE.branches, snap.branches),
    overrides: mergeById(DEFAULT_CMS_STATE.overrides, snap.overrides),
    uiTranslations: mergeUiTranslationsWithBrandMigration(
      DEFAULT_CMS_STATE.uiTranslations,
      snap.uiTranslations
    ),
    celebrations: mergeById(DEFAULT_CMS_STATE.celebrations, snap.celebrations),
    saints: mergeById(DEFAULT_CMS_STATE.saints, snap.saints),
    superiors: mergeSuperiorsWithEnrichedDefaults(DEFAULT_CMS_STATE.superiors, snap.superiors),
    prayers: sanitizePrayersForWebReader(
      mergeByIdPreservingOrder(DEFAULT_CMS_STATE.prayers, snap.prayers)
    ),
  };
}

const AppDataContext = createContext<AppDataContextValue | null>(null);

export function AppDataProvider({ children }: { children: React.ReactNode }) {
  const [cms, setCms] = useState<CmsDataState>(DEFAULT_CMS_STATE);
  const [bookmarks, setBookmarks] = useState<ReadingBookmarkRecord[]>([]);
  const [cachedDaysCount, setCachedDaysCount] = useState<number>(7);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [adminRoleDoc, setAdminRoleDoc] = useState<AdminRoleRecord | null>(null);
  const [roleChecked, setRoleChecked] = useState(false);
  const [unsavedChangesCount, setUnsavedChangesCount] = useState(0);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<'idle' | 'syncing' | 'saved' | 'error'>('idle');
  const [cloudSyncMessage, setCloudSyncMessage] = useState<string | null>(null);

  const initialSyncMeta = useMemo(() => loadStoredSyncMeta(), []);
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
  const [analyticsLoading, setAnalyticsLoading] = useState(false);
  const [analyticsLastSyncedAt, setAnalyticsLastSyncedAt] = useState<string | null>(null);

  const cmsRef = useRef<CmsDataState>(cms);
  cmsRef.current = cms;
  // Keep global i18n runtime overrides synchronously in step with live CMS state
  setRuntimeUiOverrides(cms.uiTranslations);
  const lastCloudUpdatedAtRef = useRef<string | null>(initialSyncMeta.lastCloudUpdatedAtIso);
  const lastBackgroundCheckMsRef = useRef<number>(0);

  // Boot: record daily reader activity, verify Firestore connection, hydrate local IndexedDB & Firestore CMS snapshots
  useEffect(() => {
    let active = true;
    const { map: nextAnalyticsMap } = recordLocalAnalyticsEvent('USER_ACTIVITY');
    setLocalAnalyticsMap(nextAnalyticsMap);
    void testFirestoreConnection();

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
      const localSnap = await loadLocalCmsSnapshot<Partial<CmsDataState>>('core_state');
      if (active && localSnap) {
        setCms((prev) => mergeCmsSnapshot(prev, localSnap));
      }
      const savedBookmarks = await getAllLocalBookmarks();
      if (active) setBookmarks(savedBookmarks);

      const serverResult = await fetchCmsBundleFromServer<Partial<CmsDataState>>('core_state');
      if (active && serverResult.status === 'ok') {
        const localVersion = localSnap?.version ?? 0;
        const decision = evaluateCloudSyncDecision({
          serverResult,
          localVersion,
          lastCloudUpdatedAtIso: lastCloudUpdatedAtRef.current,
          forceRefresh: serverResult.version >= localVersion,
        });
        if (decision.shouldApply) {
          const mergedPayload: Partial<CmsDataState> = {
            ...serverResult.payload,
            version: decision.nextVersion,
          };
          setCms((prev) => mergeCmsSnapshot(prev, mergedPayload));
          await saveLocalCmsSnapshot('core_state', mergedPayload, decision.nextVersion);
          lastCloudUpdatedAtRef.current = decision.cloudUpdatedAtIso;
          const nowIso = new Date().toISOString();
          setLastSyncedAtIso(nowIso);
          saveStoredSyncMeta({
            lastSyncedAtIso: nowIso,
            lastCloudUpdatedAtIso: decision.cloudUpdatedAtIso,
            lastSyncedVersion: decision.nextVersion,
          });
        }
      }
    })();

    return () => {
      active = false;
      unsub();
    };
  }, []);

  // Resolve Firestore /admins/{uid} role whenever the authenticated user changes
  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setAdminRoleDoc(null);
      setRoleChecked(true);
      return;
    }
    // Bootstrapped Super Admin is authenticated directly by verified Google email
    // and does not require a Firestore /admins/{uid} lookup (works cleanly even offline).
    if (
      isBootstrappedSuperAdminUser({
        uid: user.uid,
        email: user.email,
        emailVerified: user.emailVerified,
      })
    ) {
      setAdminRoleDoc(null);
      setRoleChecked(true);
      return;
    }
    let active = true;
    setRoleChecked(false);
    fetchAdminRoleDoc(user.uid)
      .then((docRecord) => {
        if (!active) return;
        setAdminRoleDoc(docRecord);
        setRoleChecked(true);
      })
      .catch(() => {
        if (!active) return;
        setAdminRoleDoc(null);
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
    return resolveAdminAccessState(authUserSnapshot, adminRoleDoc, authReady && roleChecked);
  }, [user, adminRoleDoc, authReady, roleChecked]);

  const refreshAnalytics = useCallback(async () => {
    if (!adminAccess.canEditCms || !user) return;
    setAnalyticsLoading(true);
    try {
      const records = await fetchRecentDailyAnalytics(30);
      setCloudAnalyticsRecords(records);
      setAnalyticsLastSyncedAt(new Date().toISOString());
    } finally {
      setAnalyticsLoading(false);
    }
  }, [adminAccess.canEditCms, user]);

  // Fetch cloud daily analytics automatically once an authorized Admin signs in
  useEffect(() => {
    if (!adminAccess.canEditCms || !user) {
      setCloudAnalyticsRecords([]);
      setAnalyticsLastSyncedAt(null);
      return;
    }
    void refreshAnalytics();
  }, [adminAccess.canEditCms, user, refreshAnalytics]);

  const updateCms = useCallback(
    (updater: (prev: CmsDataState) => CmsDataState) => {
      if (!adminAccess.canEditCms) {
        setCloudSyncStatus('error');
        setCloudSyncMessage(
          'Chỉ Quản trị viên đã xác thực mới có quyền thêm hoặc chỉnh sửa dữ liệu hệ thống.'
        );
        return;
      }
      setCms((prev) => {
        const nextRaw = updater(prev);
        const next: CmsDataState = { ...nextRaw, version: prev.version + 1 };
        void saveLocalCmsSnapshot('core_state', next, next.version);
        return next;
      });
      setUnsavedChangesCount((c) => c + 1);
      const { map: nextAnalyticsMap } = recordLocalAnalyticsEvent('DATA_ENTRY');
      setLocalAnalyticsMap(nextAnalyticsMap);
    },
    [adminAccess.canEditCms]
  );

  const resetCmsToDefaults = useCallback(() => {
    if (!adminAccess.canEditCms) {
      setCloudSyncStatus('error');
      setCloudSyncMessage(
        'Chỉ Quản trị viên đã xác thực mới có quyền khôi phục dữ liệu mặc định.'
      );
      return;
    }
    setCms(DEFAULT_CMS_STATE);
    void saveLocalCmsSnapshot('core_state', DEFAULT_CMS_STATE, 1);
    setUnsavedChangesCount((c) => c + 1);
  }, [adminAccess.canEditCms]);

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
        updateCms((prev) => ({ ...prev, ...parsed }));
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

  const buildSevenDayOfflinePackForState = useCallback(
    async (targetCms: CmsDataState, branchCode: string, languageCode: string) => {
      const tz = detectDeviceTimezone();
      const todayISO = toISODateUTC(new Date());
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

  const refreshSevenDayCache = useCallback(
    async (branchCode: string, languageCode: string) => {
      return buildSevenDayOfflinePackForState(cmsRef.current, branchCode, languageCode);
    },
    [buildSevenDayOfflinePackForState]
  );

  const syncLatestData = useCallback(
    async (opts?: { branchCode?: string; languageCode?: string; silent?: boolean }) => {
      const branchCode = opts?.branchCode ?? 'CM';
      const languageCode = opts?.languageCode ?? 'vi';
      const silent = Boolean(opts?.silent);
      const previousVersion = cmsRef.current.version;

      if (!silent) {
        setUserSyncStatus('syncing');
      }

      const serverResult = await fetchCmsBundleFromServer<Partial<CmsDataState>>('core_state');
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
          const mergedPayload: Partial<CmsDataState> = {
            ...serverResult.payload,
            version: decision.nextVersion,
          };
          nextCms = mergeCmsSnapshot(DEFAULT_CMS_STATE, mergedPayload);
          cmsRef.current = nextCms;
          setCms(nextCms);
          await saveLocalCmsSnapshot('core_state', mergedPayload, decision.nextVersion);
        }

        if (!silent) {
          await clearRuntimeLiturgicalCaches();
          clearKpvBookMemoryCache();
          clearVincentianMissalMemoryCache();
          setDataSyncNonce((n) => n + 1);
        } else if (decision.status === 'updated') {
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
          lastSyncedVersion: decision.nextVersion,
        });

        const result: UserDataSyncResult = {
          status: decision.status,
          previousVersion,
          currentVersion: decision.nextVersion,
          cloudUpdatedAtIso: decision.cloudUpdatedAtIso,
          syncedAtIso,
          cachedDays,
          appUpdateReady,
        };
        if (!silent || decision.status === 'updated') {
          setLastUserSyncResult(result);
          setUserSyncStatus(decision.status);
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
    [buildSevenDayOfflinePackForState, cachedDaysCount]
  );

  // Silent throttled check when an installed PWA returns to foreground or regains network
  useEffect(() => {
    const MIN_BACKGROUND_SYNC_MS = 3 * 60 * 1000;
    const maybeSilentCheck = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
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
    }
  }, []);

  const logoutAdmin = useCallback(async () => {
    await signOutAccount();
    setCloudSyncStatus('idle');
    setCloudSyncMessage(null);
  }, []);

  const publishCmsToCloud = useCallback(async () => {
    if (!adminAccess.canEditCms) {
      setCloudSyncStatus('error');
      setCloudSyncMessage(
        'Tài khoản hiện tại không có quyền Quản trị viên để xuất bản lên Cloud.'
      );
      return;
    }
    setCloudSyncStatus('syncing');
    setCloudSyncMessage(null);
    try {
      await saveCmsBundle(
        'core_state',
        {
          version: cms.version,
          languages: cms.languages,
          uiTranslations: cms.uiTranslations,
          customFonts: cms.customFonts,
          moduleVisibility: cms.moduleVisibility,
          branches: cms.branches,
          ranks: cms.ranks,
          celebrations: cms.celebrations,
          overrides: cms.overrides,
          hoursContent: cms.hoursContent,
          massContent: cms.massContent,
          saints: cms.saints,
          books: cms.books,
          superiors: cms.superiors,
          provinces: cms.provinces,
          prayers: cms.prayers,
        },
        cms.version
      );
      const { map: nextAnalyticsMap, todayRecord } = recordLocalAnalyticsEvent('PUBLICATION');
      setLocalAnalyticsMap(nextAnalyticsMap);
      void upsertDailyAnalyticsRecord(todayRecord).then((ok) => {
        if (ok) {
          void refreshAnalytics();
        }
      });
      setUnsavedChangesCount(0);
      setCloudSyncStatus('saved');
      setCloudSyncMessage('Đã xuất bản toàn bộ dữ liệu phụng vụ & di sản lên Firestore Cloud.');
    } catch (err) {
      setCloudSyncStatus('error');
      setCloudSyncMessage(
        err instanceof Error ? err.message : 'Không thể đồng bộ lên Cloud (kiểm tra quyền Admin).'
      );
    }
  }, [adminAccess.canEditCms, cms, refreshAnalytics]);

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
      cloudSyncStatus,
      cloudSyncMessage,
      loginAdminGoogle,
      logoutAdmin,
      publishCmsToCloud,
      localAnalyticsMap,
      cloudAnalyticsRecords,
      analyticsLoading,
      analyticsLastSyncedAt,
      refreshAnalytics,
      t,
    }),
    [
      cms,
      updateCms,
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
      cloudSyncStatus,
      cloudSyncMessage,
      loginAdminGoogle,
      logoutAdmin,
      publishCmsToCloud,
      localAnalyticsMap,
      cloudAnalyticsRecords,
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
