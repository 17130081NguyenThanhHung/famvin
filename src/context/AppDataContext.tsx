import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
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
  fetchCmsBundle,
  saveCmsBundle,
  signInWithGoogle,
  signOutAccount,
  testFirestoreConnection,
} from '../lib/firebase';
import {
  isBootstrappedSuperAdminUser,
  resolveAdminAccessState,
  type AdminAccessState,
  type AdminRoleRecord,
} from '../services/admin-auth';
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
  // Offline 7-day rolling cache
  cachedDaysCount: number;
  refreshSevenDayCache: (branchCode: string, languageCode: string) => Promise<number>;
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
  // Translation lookup
  t: (key: string, lang: string) => string;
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

  // Boot: verify Firestore connection, hydrate local IndexedDB & Firestore CMS snapshots
  useEffect(() => {
    let active = true;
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

    const mergeById = <T extends { id: string }>(defaults: T[], incoming?: T[]): T[] => {
      if (!Array.isArray(incoming) || incoming.length === 0) return defaults;
      const seen = new Set(incoming.map((item) => item.id));
      const additions = defaults.filter((item) => !seen.has(item.id));
      return additions.length > 0 ? [...incoming, ...additions] : incoming;
    };

    const mergeByIdPreservingOrder = <T extends { id: string }>(defaults: T[], incoming?: T[]): T[] => {
      if (!Array.isArray(incoming) || incoming.length === 0) return defaults;
      const incomingById = new Map(incoming.map((item) => [item.id, item]));
      const defaultIds = new Set(defaults.map((item) => item.id));
      const mergedDefaults = defaults.map((item) => incomingById.get(item.id) ?? item);
      const customExtras = incoming.filter((item) => !defaultIds.has(item.id));
      return customExtras.length > 0 ? [...mergedDefaults, ...customExtras] : mergedDefaults;
    };

    const mergeSnapshot = (prev: CmsDataState, snap: Partial<CmsDataState>): CmsDataState => ({
      ...prev,
      ...snap,
      uiTranslations: mergeUiTranslationsWithBrandMigration(
        DEFAULT_CMS_STATE.uiTranslations,
        snap.uiTranslations
      ),
      celebrations: mergeById(DEFAULT_CMS_STATE.celebrations, snap.celebrations),
      saints: mergeById(DEFAULT_CMS_STATE.saints, snap.saints),
      prayers: sanitizePrayersForWebReader(
        mergeByIdPreservingOrder(DEFAULT_CMS_STATE.prayers, snap.prayers)
      ),
    });

    (async () => {
      const localSnap = await loadLocalCmsSnapshot<Partial<CmsDataState>>('core_state');
      if (active && localSnap) {
        setCms((prev) => mergeSnapshot(prev, localSnap));
      }
      const savedBookmarks = await getAllLocalBookmarks();
      if (active) setBookmarks(savedBookmarks);

      const cloudSnap = await fetchCmsBundle<Partial<CmsDataState>>('core_state');
      if (active && cloudSnap && (cloudSnap.version ?? 0) >= (localSnap?.version ?? 0)) {
        setCms((prev) => mergeSnapshot(prev, cloudSnap));
        await saveLocalCmsSnapshot('core_state', cloudSnap, cloudSnap.version ?? 1);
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

  const refreshSevenDayCache = useCallback(
    async (branchCode: string, languageCode: string) => {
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
          celebrations: cms.celebrations,
          branchOverrides: cms.overrides,
          ranks: cms.ranks,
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
      setCachedDaysCount(count || 7);
      return count || 7;
    },
    [cms.celebrations, cms.overrides, cms.ranks]
  );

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
      setUnsavedChangesCount(0);
      setCloudSyncStatus('saved');
      setCloudSyncMessage('Đã xuất bản toàn bộ dữ liệu phụng vụ & di sản lên Firestore Cloud.');
    } catch (err) {
      setCloudSyncStatus('error');
      setCloudSyncMessage(
        err instanceof Error ? err.message : 'Không thể đồng bộ lên Cloud (kiểm tra quyền Admin).'
      );
    }
  }, [adminAccess.canEditCms, cms]);

  const t = useCallback(
    (key: string, lang: string) => {
      if (cms.uiTranslations[lang]?.[key]) return cms.uiTranslations[lang][key];
      if (lang === 'vi') {
        return cms.uiTranslations['vi']?.[key] ?? cms.uiTranslations['en']?.[key] ?? key;
      }
      return cms.uiTranslations['en']?.[key] ?? cms.uiTranslations['vi']?.[key] ?? key;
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
