import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  HeartHandshake,
  Landmark,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { AutoUpdateToast } from './components/common/AutoUpdateToast';
import { CopyLinkToast } from './components/common/CopyLinkToast';
import { CreditsCopyrightModal } from './components/common/CreditsCopyrightModal';
import { HeaderLanguageSwitcher } from './components/common/HeaderLanguageSwitcher';
import { OfflineBanner } from './components/common/PWAInstallControl';
import { NotificationToastBanner } from './components/common/NotificationToastBanner';
import { initPwaAutoUpdater } from './services/pwa-auto-update';
import {
  AppDataProvider,
  normalizeBrandingLogoUrl,
  useAppData,
} from './context/AppDataContext';
import { StudioProvider, useStudio } from './context/StudioContext';
import { ThemeStudioDrawer } from './components/studio/ThemeStudioDrawer';
import { BranchSelectorModal } from './components/studio/BranchSelectorModal';
import { DailyNotificationModal } from './components/studio/DailyNotificationModal';
import { TimezoneSelectorModal } from './components/studio/TimezoneSelectorModal';
import { KpvBookBrowserModal } from './components/liturgy/KpvBookBrowserModal';
import { LiturgyWorkspace, type SimulatedContext } from './components/liturgy/LiturgyWorkspace';
import { HeritageWorkspace } from './components/heritage/HeritageWorkspace';
import { HeritagePrayersView } from './components/heritage/HeritagePrayersView';
import { SaintProfileModal } from './components/heritage/SaintProfileModal';
import { AdminCmsWorkspace } from './components/admin/AdminCmsWorkspace';
import { AdminLoginModal } from './components/admin/AdminLoginModal';
import {
  findPrayerBySlug,
  findSaintBySlug,
  getPrayerRouteSlug,
  getSaintRouteSlug,
} from './lib/slug';
import { uiLabel } from './lib/i18n';
import type { AdminTabId } from './services/admin-auth';
import {
  evaluateAdminRouteGuard,
  isNativeCapacitorRuntime,
  registerSecretLogoTap,
  resolveAdminPathIntent,
  shouldShowWebAdminShortcut,
} from './services/admin-route-guard';
import {
  DEFAULT_ROUTE_LANG,
  buildAdminPath,
  buildHeritagePath,
  buildHomePath,
  buildLiturgyPath,
  buildPrayersPath,
  detectBrowserNavigationType,
  extractLangFromPathname,
  parseAppPathname,
  resolveInitialBootRoute,
  resolveLiturgyPopState,
  stripLangQueryParam,
  syncBrowserUrl,
  translateAppPathname,
  type HeritageSubTab,
  type InitialBootRouteResolution,
  type LiturgySubModule,
  type MainRoute,
  type ParsedAppRoute,
} from './services/app-router';
import {
  buildInstantForLocalDateTime,
  getLocalClockSnapshot,
  isValidLocalDateISO,
} from './engine/timezone-clock';
import { resolveLiturgicalDaySafe } from './engine/precedence-engine';
import type { NotificationTargetKind } from './services/daily-notification-scheduler';
import {
  parseShareDeepLink,
  type ShareDeepLinkTarget,
} from './services/liturgical-share';
import { dailyPushNotificationService } from './services/push-notification-service';
import type { PrayerCategory, SaintProfile } from './types/heritage';
import type { LiturgicalHourType } from './types/liturgy';

function VincentianShell() {
  const {
    cms,
    t,
    adminAccess,
    authRedirectPending,
    authErrorMessage,
    clearAuthError,
    loginAdminGoogle,
    logoutAdmin,
    cloudSyncStatus,
    cloudSyncMessage,
  } = useAppData();
  const {
    prefs,
    updatePrefs,
    isStudioDrawerOpen,
    setStudioDrawerOpen,
    isKpvBookModalOpen,
    setKpvBookModalOpen,
    kpvBookContext,
    effectiveTimezone,
  } = useStudio();

  const activeLangCodes = React.useMemo(
    () => cms.languages.map((l) => l.code),
    [cms.languages]
  );

  const initialRouteRef = useRef<{
    boot: InitialBootRouteResolution;
    parsed: ParsedAppRoute;
    deepLink: ShareDeepLinkTarget | null;
  } | null>(null);
  if (initialRouteRef.current === null) {
    const pathname = typeof window !== 'undefined' ? window.location.pathname : '/';
    const search = typeof window !== 'undefined' ? window.location.search : '';
    const boot = resolveInitialBootRoute({
      pathname,
      search,
      navigationType: detectBrowserNavigationType(),
      saints: cms.saints,
      prayers: cms.prayers,
      prayerCategories: cms.prayerCategories,
      extraLangs: activeLangCodes,
    });
    initialRouteRef.current = {
      boot,
      parsed: boot.parsed,
      deepLink:
        boot.redirectedFromReload || boot.isUnknownRoute
          ? null
          : parseShareDeepLink(search, pathname),
    };
  }
  const initialBoot = initialRouteRef.current.boot;
  const initialParsed = initialRouteRef.current.parsed;
  const initialDeepLink = initialRouteRef.current.deepLink;

  // Apply canonical URL replacement on boot (e.g. Reload on listing page -> clean home,
  // 404 recovery -> home, redundant /vi prefix removal, or legacy ?lang= upgrade)
  const appliedBootUrlReplaceRef = useRef(false);
  useEffect(() => {
    if (appliedBootUrlReplaceRef.current) return;
    appliedBootUrlReplaceRef.current = true;
    if (initialBoot.shouldReplaceUrl) {
      syncBrowserUrl(initialBoot.shouldReplaceUrl, 'replace');
    }
  }, [initialBoot.shouldReplaceUrl]);

  // Automatically check and activate newer PWA Service Worker builds smoothly
  useEffect(() => {
    return initPwaAutoUpdater();
  }, []);

  const [activeRoute, setActiveRoute] = useState<MainRoute>(() => {
    if (initialParsed.main === 'HERITAGE') return 'HERITAGE';
    if (initialParsed.main === 'PRAYERS' || initialDeepLink?.kind === 'PRAYER') return 'PRAYERS';
    return 'LITURGY';
  });
  const [distractionFree, setDistractionFree] = useState(false);
  const [creditsModalOpen, setCreditsModalOpen] = useState(false);
  const [adminLoginModalOpen, setAdminLoginModalOpen] = useState(false);
  const [accessDeniedMessage, setAccessDeniedMessage] = useState<string | null>(null);
  const [pathnameTick, setPathnameTick] = useState(0);
  const hadAuthRedirectOnBootRef = useRef<boolean>(authRedirectPending);
  const logoClicksRef = useRef<number[]>([]);
  const logoHoldTimerRef = useRef<number | null>(null);
  const logoHoldTriggeredRef = useRef<boolean>(false);

  const [heritageSubTab, setHeritageSubTab] = useState<HeritageSubTab>(() =>
    initialParsed.main === 'HERITAGE' ? initialParsed.subTab : 'SAINTS'
  );
  const [heritageSaintSlug, setHeritageSaintSlug] = useState<string | null>(() =>
    initialParsed.main === 'HERITAGE' ? initialParsed.saintSlug : null
  );
  const [heritageFocusNonce, setHeritageFocusNonce] = useState<number>(0);

  const [prayerRouteCategory, setPrayerRouteCategory] = useState<PrayerCategory | 'ALL'>(() =>
    initialParsed.main === 'PRAYERS' && initialParsed.category ? initialParsed.category : 'ALL'
  );
  const [prayerRouteSlug, setPrayerRouteSlug] = useState<string | null>(() => {
    if (initialParsed.main === 'PRAYERS' && initialParsed.prayerSlug) {
      return initialParsed.prayerSlug;
    }
    return initialDeepLink?.kind === 'PRAYER' ? initialDeepLink.prayerSlug : null;
  });
  const [prayerRouteNonce, setPrayerRouteNonce] = useState<number>(0);

  const [adminRouteTab, setAdminRouteTab] = useState<AdminTabId | null>(() =>
    initialParsed.main === 'ADMIN' ? initialParsed.adminTab : null
  );

  const [routeLiturgyState, setRouteLiturgyState] = useState<{
    subModule: LiturgySubModule;
    hour: LiturgicalHourType | null;
    missalSaintSlug?: string | null;
    nonce: number;
  } | null>(() =>
    initialParsed.main === 'LITURGY' &&
    (initialParsed.subModule !== 'HOURS' ||
      initialParsed.hour !== null ||
      Boolean(initialParsed.missalSaintSlug))
      ? {
          subModule: initialParsed.subModule,
          hour: initialParsed.hour,
          missalSaintSlug: initialParsed.missalSaintSlug ?? null,
          nonce: 1,
        }
      : null
  );

  const [selectedSaint, setSelectedSaint] = useState<SaintProfile | null>(null);
  const [deepLinkRequest, setDeepLinkRequest] = useState<{
    target: ShareDeepLinkTarget;
    nonce: number;
  } | null>(() =>
    initialDeepLink && (initialDeepLink.kind === 'HOUR' || initialDeepLink.kind === 'MASS')
      ? { target: initialDeepLink, nonce: 1 }
      : null
  );

  const navigateRoute = useCallback(
    (nextRoute: MainRoute, options?: { adminTab?: AdminTabId | null; skipUrlSync?: boolean }) => {
      if (nextRoute === 'ADMIN' && !adminAccess.canEditCms) {
        setActiveRoute('LITURGY');
        setAccessDeniedMessage(
          uiLabel(prefs.primaryLanguage, 'adminAccessDeniedGeneral')
        );
        return;
      }
      setActiveRoute(nextRoute);
      if (nextRoute === 'ADMIN' && options?.adminTab) {
        setAdminRouteTab(options.adminTab);
      }
      if (nextRoute === 'HERITAGE') {
        setHeritageSubTab('SAINTS');
        setHeritageSaintSlug(null);
        setSelectedSaint(null);
        setHeritageFocusNonce((n) => n + 1);
      }
      if (nextRoute === 'PRAYERS') {
        setPrayerRouteCategory('ALL');
        setPrayerRouteSlug(null);
        setPrayerRouteNonce((n) => n + 1);
      }
      if (nextRoute === 'LITURGY') {
        const tz = effectiveTimezone;
        const snap = getLocalClockSnapshot(new Date(), tz);
        setSimulation({
          enabled: false,
          dateISO: snap.localDateISO,
          timeHHMM: snap.localTimeDisplay,
          ianaTimezone: tz,
        });
        setDeepLinkRequest(null);
        setRouteLiturgyState((prev) => ({
          subModule: 'HOURS',
          hour: null,
          missalSaintSlug: null,
          nonce: (prev?.nonce ?? 0) + 1,
        }));
      }
      if (typeof window !== 'undefined') {
        if (!options?.skipUrlSync) {
          const lang = prefs.primaryLanguage;
          if (nextRoute === 'ADMIN') {
            const targetTab = options?.adminTab ?? adminRouteTab;
            syncBrowserUrl(buildAdminPath(targetTab, lang), 'push');
          } else if (nextRoute === 'HERITAGE') {
            syncBrowserUrl(buildHeritagePath({ subTab: 'SAINTS', lang }), 'push');
          } else if (nextRoute === 'PRAYERS') {
            syncBrowserUrl(buildPrayersPath({ lang }), 'push');
          } else {
            syncBrowserUrl(buildHomePath(lang), 'push');
          }
        }
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    },
    [adminAccess.canEditCms, adminRouteTab, effectiveTimezone, prefs.primaryLanguage]
  );

  // Sync browser tab title & document language with the active UI language
  const localizedBrandTitle = t('brandTitle', prefs.primaryLanguage);
  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.title = localizedBrandTitle;
    document.documentElement.lang = prefs.primaryLanguage || 'vi';
  }, [localizedBrandTitle, prefs.primaryLanguage]);

  // Keep browser URL fully translated IN PLACE when the user switches UI language
  // (e.g. /di-san/thanh-vinh-son-phaolo <-> /en/heritage/st-vincent-de-paul <-> /fr/heritage/saint-vincent-de-paul)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const extracted = extractLangFromPathname(window.location.pathname, activeLangCodes);
    const currentUrlLang = extracted.lang ?? DEFAULT_ROUTE_LANG;
    const targetLang = prefs.primaryLanguage || DEFAULT_ROUTE_LANG;
    if (currentUrlLang === targetLang) return;
    const nextPath = translateAppPathname({
      pathname: window.location.pathname,
      targetLang,
      saints: cms.saints,
      prayers: cms.prayers,
      prayerCategories: cms.prayerCategories,
      extraLangs: activeLangCodes,
    });
    const cleanedSearch = stripLangQueryParam(window.location.search);
    syncBrowserUrl(`${nextPath}${cleanedSearch}`, 'push');

    if (activeRoute === 'HERITAGE' && heritageSaintSlug) {
      const matchedSaint = findSaintBySlug(cms.saints, heritageSaintSlug);
      if (matchedSaint) {
        const nextSlug = getSaintRouteSlug(matchedSaint, targetLang);
        if (nextSlug !== heritageSaintSlug) {
          setHeritageSaintSlug(nextSlug);
        }
      }
    }
    if (activeRoute === 'PRAYERS' && prayerRouteSlug) {
      const matchedPrayer = findPrayerBySlug(cms.prayers, prayerRouteSlug);
      if (matchedPrayer) {
        const nextSlug = getPrayerRouteSlug(matchedPrayer, targetLang);
        if (nextSlug !== prayerRouteSlug) {
          setPrayerRouteSlug(nextSlug);
        }
      }
    }
    if (
      activeRoute === 'LITURGY' &&
      routeLiturgyState?.subModule === 'MISSAL' &&
      routeLiturgyState.missalSaintSlug
    ) {
      const matchedSaint = findSaintBySlug(cms.saints, routeLiturgyState.missalSaintSlug);
      if (matchedSaint) {
        const nextSlug = getSaintRouteSlug(matchedSaint, targetLang);
        if (nextSlug !== routeLiturgyState.missalSaintSlug) {
          setRouteLiturgyState((prev) =>
            prev
              ? {
                  ...prev,
                  missalSaintSlug: nextSlug,
                  nonce: prev.nonce + 1,
                }
              : prev
          );
        }
      }
    }
  }, [
    prefs.primaryLanguage,
    activeLangCodes,
    cms.saints,
    cms.prayers,
    cms.prayerCategories,
    activeRoute,
    heritageSaintSlug,
    prayerRouteSlug,
    routeLiturgyState?.subModule,
    routeLiturgyState?.missalSaintSlug,
  ]);

  // Open SaintProfileModal automatically when landing directly on /di-san/:saintSlug
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (activeRoute !== 'HERITAGE' || !heritageSaintSlug) return;
    const matched = findSaintBySlug(cms.saints, heritageSaintSlug);
    if (matched) {
      setSelectedSaint(matched);
    }
  }, [activeRoute, heritageSaintSlug, cms.saints]);

  // Listen for browser back/forward navigation across all 4 nested route trees & languages
  useEffect(() => {
    const onPopState = () => {
      setPathnameTick((n) => n + 1);
      const pathname = window.location.pathname;
      const search = window.location.search;
      const extracted = extractLangFromPathname(pathname, activeLangCodes);
      const targetUrlLang = extracted.lang ?? DEFAULT_ROUTE_LANG;
      if (targetUrlLang !== latestStateRef.current.prefs.primaryLanguage) {
        updatePrefs({ primaryLanguage: targetUrlLang });
      }

      const adminIntent = resolveAdminPathIntent(pathname);
      const parsed = parseAppPathname(pathname, activeLangCodes, cms.prayerCategories);

      if (adminIntent === 'ADMIN') {
        if (parsed.main === 'ADMIN') {
          setAdminRouteTab(parsed.adminTab);
        }
        return;
      }
      if (adminIntent === 'LOGIN') {
        return;
      }

      if (parsed.main === 'HERITAGE') {
        setActiveRoute('HERITAGE');
        setHeritageSubTab(parsed.subTab);
        setHeritageSaintSlug(parsed.saintSlug);
        setHeritageFocusNonce((n) => n + 1);
        if (parsed.saintSlug) {
          const matched = findSaintBySlug(cms.saints, parsed.saintSlug);
          setSelectedSaint(matched ?? null);
        } else {
          setSelectedSaint(null);
        }
        return;
      }

      if (parsed.main === 'PRAYERS') {
        setActiveRoute('PRAYERS');
        setPrayerRouteCategory(parsed.category ?? 'ALL');
        setPrayerRouteSlug(parsed.prayerSlug);
        setPrayerRouteNonce((n) => n + 1);
        setSelectedSaint(null);
        return;
      }

      // LITURGY route (never rewrite URL on popstate — preserve clean `/` or deep link)
      setActiveRoute('LITURGY');
      setSelectedSaint(null);
      const tz = latestStateRef.current.effectiveTimezone;
      const snap = getLocalClockSnapshot(new Date(), tz);
      if (parsed.main === 'LITURGY') {
        const popResolution = resolveLiturgyPopState({
          parsed,
          todayDateISO: snap.localDateISO,
        });
        if (popResolution.useSimulation) {
          setSimulation({
            enabled: true,
            dateISO: popResolution.dateISO,
            timeHHMM: '07:30',
            ianaTimezone: tz,
          });
        } else {
          setSimulation({
            enabled: false,
            dateISO: snap.localDateISO,
            timeHHMM: snap.localTimeDisplay,
            ianaTimezone: tz,
          });
        }
        setRouteLiturgyState((prev) => ({
          subModule: popResolution.subModule,
          hour: popResolution.hour,
          missalSaintSlug: popResolution.missalSaintSlug,
          nonce: (prev?.nonce ?? 0) + 1,
        }));
      }
      const deepLink = parseShareDeepLink(search, pathname);
      if (deepLink && (deepLink.kind === 'HOUR' || deepLink.kind === 'MASS')) {
        setDeepLinkRequest((prev) => ({ target: deepLink, nonce: (prev?.nonce ?? 0) + 1 }));
      } else {
        setDeepLinkRequest(null);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [cms.saints, cms.prayerCategories, activeLangCodes, updatePrefs]);

  // Strict route guard for /admin/* and /login (blocks guests & non-admins immediately; preserves /admin/:tab on F5)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const pathname = window.location.pathname;
    const decision = evaluateAdminRouteGuard(pathname, adminAccess);

    if (decision.action === 'WAIT_AUTH') {
      return;
    }
    if (decision.action === 'ALLOW_ADMIN') {
      setAdminLoginModalOpen(false);
      setAccessDeniedMessage(null);
      setActiveRoute('ADMIN');
      const parsed = parseAppPathname(pathname, activeLangCodes);
      if (parsed.main === 'ADMIN' && parsed.adminTab) {
        setAdminRouteTab(parsed.adminTab);
      } else if (resolveAdminPathIntent(pathname) !== 'ADMIN') {
        syncBrowserUrl(buildAdminPath(adminRouteTab, prefs.primaryLanguage), 'replace');
      }
      return;
    }
    if (decision.action === 'OPEN_LOGIN_MODAL') {
      setActiveRoute('LITURGY');
      setAdminLoginModalOpen(true);
      return;
    }
    if (decision.action === 'REDIRECT_DENIED') {
      syncBrowserUrl(buildHomePath(prefs.primaryLanguage), 'replace');
      setActiveRoute('LITURGY');
      setAdminLoginModalOpen(false);
      setAccessDeniedMessage(
        decision.reason === 'UNAUTHORIZED'
          ? uiLabel(prefs.primaryLanguage, 'adminAccessDeniedUnauthorized')
          : uiLabel(prefs.primaryLanguage, 'adminAccessDeniedSignInRequired')
      );
      return;
    }

    // If an admin logs out while on the ADMIN route, immediately redirect to LITURGY
    if (activeRoute === 'ADMIN' && !adminAccess.canEditCms && adminAccess.status !== 'loading') {
      setActiveRoute('LITURGY');
      if (resolveAdminPathIntent(pathname) !== 'PUBLIC') {
        syncBrowserUrl(buildHomePath(prefs.primaryLanguage), 'replace');
      }
    }
  }, [adminAccess, pathnameTick, activeRoute, adminRouteTab, prefs.primaryLanguage, activeLangCodes]);

  // Surface redirect-return progress or redirect auth errors cleanly in AdminLoginModal
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (adminAccess.canEditCms) return;
    const intent = resolveAdminPathIntent(window.location.pathname);
    if (authRedirectPending) {
      setAdminLoginModalOpen(true);
      return;
    }
    if (authErrorMessage && (hadAuthRedirectOnBootRef.current || intent !== 'PUBLIC')) {
      setAdminLoginModalOpen(true);
    }
  }, [authRedirectPending, authErrorMessage, adminAccess.canEditCms]);

  // Auto-open Admin workspace once Google sign-in succeeds inside the discreet login modal
  useEffect(() => {
    if (adminLoginModalOpen && adminAccess.canEditCms) {
      setAdminLoginModalOpen(false);
      setAccessDeniedMessage(null);
      setActiveRoute('ADMIN');
      if (typeof window !== 'undefined' && resolveAdminPathIntent(window.location.pathname) !== 'ADMIN') {
        syncBrowserUrl(buildAdminPath(adminRouteTab, prefs.primaryLanguage), 'replace');
      }
    }
  }, [adminLoginModalOpen, adminAccess.canEditCms, adminRouteTab, prefs.primaryLanguage]);

  // Discreet Admin entry: 5 quick clicks or 800ms press-and-hold on the brand logo
  const triggerDiscreetAdminEntry = useCallback(() => {
    if (adminAccess.canEditCms) {
      navigateRoute('ADMIN');
    } else {
      setAccessDeniedMessage(null);
      setAdminLoginModalOpen(true);
    }
  }, [adminAccess.canEditCms, navigateRoute]);

  const handleLogoPointerDown = () => {
    logoHoldTriggeredRef.current = false;
    if (logoHoldTimerRef.current !== null) {
      window.clearTimeout(logoHoldTimerRef.current);
    }
    logoHoldTimerRef.current = window.setTimeout(() => {
      logoHoldTriggeredRef.current = true;
      logoClicksRef.current = [];
      triggerDiscreetAdminEntry();
    }, 800);
  };

  const clearLogoHoldTimer = () => {
    if (logoHoldTimerRef.current !== null) {
      window.clearTimeout(logoHoldTimerRef.current);
      logoHoldTimerRef.current = null;
    }
  };

  // Logo / Brand click: jump straight to Today's Liturgy Home in active language,
  // reset to real-time liturgical hour, and scroll smoothly to top.
  const handleLogoResetToHome = useCallback(() => {
    const tz = effectiveTimezone;
    const snap = getLocalClockSnapshot(new Date(), tz);
    setSimulation({
      enabled: false,
      dateISO: snap.localDateISO,
      timeHHMM: snap.localTimeDisplay,
      ianaTimezone: tz,
    });
    setActiveRoute('LITURGY');
    setSelectedSaint(null);
    setDistractionFree(false);
    setAccessDeniedMessage(null);
    setDeepLinkRequest(null);
    setRouteLiturgyState((prev) => ({
      subModule: 'HOURS',
      hour: null,
      missalSaintSlug: null,
      nonce: (prev?.nonce ?? 0) + 1,
    }));
    syncBrowserUrl(buildHomePath(prefs.primaryLanguage), 'push');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [effectiveTimezone, prefs.primaryLanguage]);

  const handleLogoClick = () => {
    if (logoHoldTriggeredRef.current) {
      logoHoldTriggeredRef.current = false;
      return;
    }
    const res = registerSecretLogoTap(logoClicksRef.current, Date.now());
    logoClicksRef.current = res.nextTimestamps;
    if (res.triggered) {
      triggerDiscreetAdminEntry();
      return;
    }
    handleLogoResetToHome();
  };

  const handleCloseAdminLoginModal = useCallback(() => {
    setAdminLoginModalOpen(false);
    clearAuthError();
    if (typeof window !== 'undefined' && resolveAdminPathIntent(window.location.pathname) !== 'PUBLIC') {
      syncBrowserUrl(buildHomePath(prefs.primaryLanguage), 'replace');
    }
  }, [clearAuthError, prefs.primaryLanguage]);

  const handleLogoutAdminAndExit = useCallback(async () => {
    await logoutAdmin();
    setActiveRoute('LITURGY');
    if (typeof window !== 'undefined' && resolveAdminPathIntent(window.location.pathname) !== 'PUBLIC') {
      syncBrowserUrl(buildHomePath(prefs.primaryLanguage), 'replace');
    }
  }, [logoutAdmin, prefs.primaryLanguage]);

  // Exit Distraction-Free Mode automatically when leaving Liturgy or pressing Escape
  useEffect(() => {
    if (activeRoute !== 'LITURGY' && distractionFree) {
      setDistractionFree(false);
    }
  }, [activeRoute, distractionFree]);

  useEffect(() => {
    if (!distractionFree) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDistractionFree(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [distractionFree]);

  // Apply deep-linked language or branch once on mount if valid
  const appliedDeepLinkPrefsRef = useRef(false);
  useEffect(() => {
    if (appliedDeepLinkPrefsRef.current || !initialDeepLink) return;
    appliedDeepLinkPrefsRef.current = true;
    const patch: Partial<typeof prefs> = {};
    if (
      initialDeepLink.lang &&
      cms.languages.some((l) => l.code === initialDeepLink.lang && l.isActive)
    ) {
      patch.primaryLanguage = initialDeepLink.lang;
    }
    if (
      (initialDeepLink.kind === 'HOUR' || initialDeepLink.kind === 'MASS') &&
      initialDeepLink.branchCode &&
      (initialDeepLink.branchCode === 'CM' || initialDeepLink.branchCode === 'DC') &&
      cms.branches.some((b) => b.code === initialDeepLink.branchCode)
    ) {
      patch.branchCode = initialDeepLink.branchCode;
    }
    if (Object.keys(patch).length > 0) {
      updatePrefs(patch);
    }
  }, [initialDeepLink, cms.languages, cms.branches, updatePrefs]);

  const openNotificationTarget = useCallback((target: NotificationTargetKind) => {
    setActiveRoute('LITURGY');
    const shareTarget: ShareDeepLinkTarget =
      target === 'MASS_READINGS'
        ? { kind: 'MASS', dateISO: '' }
        : { kind: 'HOUR', dateISO: '', hour: 'MORNING_PRAYER' };
    setDeepLinkRequest((prev) => ({ target: shareTarget, nonce: (prev?.nonce ?? 0) + 1 }));
  }, []);

  // Keep fresh refs for the background DailyPushNotificationService context provider
  const latestStateRef = useRef({ cms, prefs, effectiveTimezone });
  latestStateRef.current = { cms, prefs, effectiveTimezone };

  useEffect(() => {
    const stopService = dailyPushNotificationService.start({
      getLanguage: () => latestStateRef.current.prefs.primaryLanguage,
      getTodayCelebration: () => {
        const {
          cms: curCms,
          prefs: curPrefs,
          effectiveTimezone: curTimezone,
        } = latestStateRef.current;
        const { day: resolved } = resolveLiturgicalDaySafe({
          instant: new Date(),
          ianaTimezone: curTimezone,
          branchCode: curPrefs.branchCode,
          celebrations: curCms.celebrations,
          branchOverrides: curCms.overrides,
          ranks: curCms.ranks,
          languageCode: curPrefs.primaryLanguage,
        });
        return {
          title: resolved.primaryCelebration.title,
          rankLabel: resolved.primaryCelebration.rankLabel,
        };
      },
    });

    const handleTargetEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<{ target?: NotificationTargetKind }>).detail;
      if (detail?.target) {
        openNotificationTarget(detail.target);
      }
    };

    window.addEventListener('vincentian-open-liturgy-target', handleTargetEvent);
    return () => {
      stopService();
      window.removeEventListener('vincentian-open-liturgy-target', handleTargetEvent);
    };
  }, [openNotificationTarget]);

  const [simulation, setSimulation] = useState<SimulatedContext>(() => {
    const initialSnap = getLocalClockSnapshot(new Date(), effectiveTimezone);
    const urlDateISO =
      initialParsed.main === 'LITURGY' && initialParsed.dateISO
        ? initialParsed.dateISO
        : initialDeepLink &&
            (initialDeepLink.kind === 'HOUR' || initialDeepLink.kind === 'MASS') &&
            initialDeepLink.dateISO
          ? initialDeepLink.dateISO
          : null;

    if (
      urlDateISO &&
      isValidLocalDateISO(urlDateISO) &&
      urlDateISO !== initialSnap.localDateISO
    ) {
      return {
        enabled: true,
        dateISO: urlDateISO,
        timeHHMM: '07:30',
        ianaTimezone: initialSnap.ianaTimezone,
      };
    }
    return {
      enabled: false,
      dateISO: initialSnap.localDateISO,
      timeHHMM: initialSnap.localTimeDisplay,
      ianaTimezone: initialSnap.ianaTimezone,
    };
  });

  // Hide "Quản Trị" completely from public navigation across Header, Footer, and Bottom Nav
  const navItems: { id: MainRoute; label: string; icon: React.ReactNode }[] = [
    {
      id: 'LITURGY',
      label: t('navLiturgy', prefs.primaryLanguage),
      icon: <BookOpen className="w-4 h-4" />,
    },
    {
      id: 'HERITAGE',
      label: t('navHeritage', prefs.primaryLanguage),
      icon: <Landmark className="w-4 h-4" />,
    },
    ...(cms.moduleVisibility.vincentianPrayers
      ? [
          {
            id: 'PRAYERS' as const,
            label: t('navPrayers', prefs.primaryLanguage),
            icon: <HeartHandshake className="w-4 h-4" />,
          },
        ]
      : []),
  ];

  const handleOpenSaintById = (saintId: string) => {
    const found = cms.saints.find((s) => s.id === saintId);
    if (found) setSelectedSaint(found);
  };

  const handleOpenSaintInHeritage = (saintId: string) => {
    const found = cms.saints.find((s) => s.id === saintId);
    const saintSlug = found ? getSaintRouteSlug(found, prefs.primaryLanguage) : null;
    setActiveRoute('HERITAGE');
    setHeritageSubTab('SAINTS');
    setHeritageSaintSlug(saintSlug);
    setHeritageFocusNonce((n) => n + 1);
    syncBrowserUrl(
      buildHeritagePath({ subTab: 'SAINTS', saintSlug, lang: prefs.primaryLanguage }),
      'push'
    );
    if (found) {
      setSelectedSaint(found);
    } else {
      setSelectedSaint(null);
    }
  };

  const handleSelectSaintFromHeritageMobile = (saint: SaintProfile) => {
    const saintSlug = getSaintRouteSlug(saint, prefs.primaryLanguage);
    setHeritageSaintSlug(saintSlug);
    setSelectedSaint(saint);
    syncBrowserUrl(
      buildHeritagePath({ subTab: 'SAINTS', saintSlug, lang: prefs.primaryLanguage }),
      'push'
    );
  };

  const handleSelectSaintSlugDesktop = (saint: SaintProfile) => {
    const saintSlug = getSaintRouteSlug(saint, prefs.primaryLanguage);
    setHeritageSaintSlug(saintSlug);
    syncBrowserUrl(
      buildHeritagePath({ subTab: 'SAINTS', saintSlug, lang: prefs.primaryLanguage }),
      'push'
    );
  };

  const handleHeritageSubTabChange = (nextSubTab: HeritageSubTab) => {
    setHeritageSubTab(nextSubTab);
    if (nextSubTab !== 'SAINTS') {
      setHeritageSaintSlug(null);
      setSelectedSaint(null);
    }
    syncBrowserUrl(
      buildHeritagePath({ subTab: nextSubTab, lang: prefs.primaryLanguage }),
      'push'
    );
  };

  const handleCloseSaintModal = () => {
    setSelectedSaint(null);
    if (activeRoute === 'HERITAGE' && heritageSaintSlug) {
      setHeritageSaintSlug(null);
      syncBrowserUrl(
        buildHeritagePath({ subTab: 'SAINTS', lang: prefs.primaryLanguage }),
        'push'
      );
    }
  };

  const handlePrayerRouteChange = useCallback(
    (next: { category: PrayerCategory | 'ALL'; prayerSlug: string | null }) => {
      setPrayerRouteCategory(next.category);
      setPrayerRouteSlug(next.prayerSlug);
      syncBrowserUrl(
        buildPrayersPath({
          category: next.category,
          prayerSlug: next.prayerSlug,
          lang: prefs.primaryLanguage,
          prayerCategories: cms.prayerCategories,
        }),
        'push'
      );
    },
    [prefs.primaryLanguage, cms.prayerCategories]
  );

  const handleLiturgyUrlSync = useCallback(
    (next: {
      dateISO: string;
      subModule: LiturgySubModule;
      hour?: LiturgicalHourType | null;
      missalSaintSlug?: string | null;
      mode?: 'push' | 'replace';
    }) => {

      if (typeof window !== 'undefined' && resolveAdminPathIntent(window.location.pathname) !== 'PUBLIC') return;
            if (next.subModule === 'MISSAL') {
        setRouteLiturgyState((prev) => ({
          subModule: 'MISSAL',
          hour: null,
          missalSaintSlug: next.missalSaintSlug ?? null,
          nonce: prev?.nonce ?? 1,
        }));
      }
      syncBrowserUrl(
        buildLiturgyPath({
          dateISO: next.dateISO,
          subModule: next.subModule,
          hour: next.hour ?? null,
          missalSaintSlug: next.missalSaintSlug ?? null,
          lang: prefs.primaryLanguage,
        }),
        next.mode ?? 'push'
      );
    },
    [prefs.primaryLanguage]
  );

  const handleOpenSaintInMissal = useCallback(
    (saint?: SaintProfile | null) => {
      const slug = saint ? getSaintRouteSlug(saint, prefs.primaryLanguage) : null;
      setActiveRoute('LITURGY');
      setSelectedSaint(null);
      setRouteLiturgyState((prev) => ({
        subModule: 'MISSAL',
        hour: null,
        missalSaintSlug: slug,
        nonce: (prev?.nonce ?? 0) + 1,
      }));
      syncBrowserUrl(
        buildLiturgyPath({
          subModule: 'MISSAL',
          missalSaintSlug: slug,
          lang: prefs.primaryLanguage,
        }),
        'push'
      );
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [prefs.primaryLanguage]
  );

  const handleAdminTabChange = useCallback(
    (nextTab: AdminTabId) => {
      setAdminRouteTab(nextTab);
      syncBrowserUrl(buildAdminPath(nextTab, prefs.primaryLanguage), 'push');
    },
    [prefs.primaryLanguage]
  );

  const handleResetSimulation = useCallback(() => {
    const tz = effectiveTimezone;
    const snap = getLocalClockSnapshot(new Date(), tz);
    setSimulation({
      enabled: false,
      dateISO: snap.localDateISO,
      timeHHMM: snap.localTimeDisplay,
      ianaTimezone: tz,
    });
    if (activeRoute === 'LITURGY') {
      setDeepLinkRequest(null);
      setRouteLiturgyState((prev) => ({
        subModule: 'HOURS',
        hour: null,
        missalSaintSlug: null,
        nonce: (prev?.nonce ?? 0) + 1,
      }));
      syncBrowserUrl(buildHomePath(prefs.primaryLanguage), 'push');
    }
  }, [activeRoute, effectiveTimezone, prefs.primaryLanguage]);

  const handleJumpToFeastDate = (month: number, day: number) => {
    const tz = effectiveTimezone;
    const year = getLocalClockSnapshot(new Date(), tz).year;
    const maxDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const safeDay = Math.min(Math.max(1, day), maxDay);
    const mm = String(month).padStart(2, '0');
    const dd = String(safeDay).padStart(2, '0');
    const targetDateISO = `${year}-${mm}-${dd}`;
    setSimulation({
      enabled: true,
      dateISO: targetDateISO,
      timeHHMM: '07:30',
      ianaTimezone: tz,
    });
    setSelectedSaint(null);
    setActiveRoute('LITURGY');
    setRouteLiturgyState((prev) => ({
      subModule: 'HOURS',
      hour: 'MORNING_PRAYER',
      missalSaintSlug: null,
      nonce: (prev?.nonce ?? 0) + 1,
    }));
    syncBrowserUrl(
      buildLiturgyPath({
        dateISO: targetDateISO,
        subModule: 'HOURS',
        hour: 'MORNING_PRAYER',
        lang: prefs.primaryLanguage,
      }),
      'push'
    );
  };

  const handleJumpToDateISO = useCallback(
    (dateISO: string) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) return;
      const tz = effectiveTimezone;
      const snap = getLocalClockSnapshot(new Date(), tz);
      if (dateISO === snap.localDateISO) {
        setSimulation({
          enabled: false,
          dateISO: snap.localDateISO,
          timeHHMM: snap.localTimeDisplay,
          ianaTimezone: tz,
        });
      } else {
        setSimulation({
          enabled: true,
          dateISO,
          timeHHMM: '07:30',
          ianaTimezone: tz,
        });
      }
    },
    [effectiveTimezone]
  );

  const isDistractionFreeActive = distractionFree && activeRoute === 'LITURGY';
  const activeLogoUrl = normalizeBrandingLogoUrl(cms.branding?.logoUrl);
  const showWebAdminShortcut = shouldShowWebAdminShortcut({
    canEditCms: adminAccess.canEditCms,
    isNativeApp: isNativeCapacitorRuntime(),
  });

  return (
    <div
      className="min-h-screen flex flex-col"
      data-distraction-free={isDistractionFreeActive ? 'true' : 'false'}
      style={{
        backgroundColor: 'var(--v-bg-primary)',
        color: 'var(--v-text-primary)',
      }}
    >
      {/* Strict 3-Zone Top Navigation Bar (hidden in Distraction-Free Mode) */}
      {!isDistractionFreeActive && (
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-md"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--v-bg-primary) 92%, transparent)',
          borderColor: 'var(--v-border)',
        }}
      >
        <div className="max-w-7xl mx-auto px-2.5 sm:px-6 h-14 lg:h-16 flex items-center justify-between gap-2 sm:gap-6 lg:gap-8">
          {/* Zone 1: Vincentian Cross Logo + Single-line Brand Wordmark (resets to Today's Liturgy Home; supports discreet 5-click / hold Admin entry) */}
          <button
            type="button"
            data-testid="brand-logo-trigger"
            title={uiLabel(prefs.primaryLanguage, 'logoHomeTitle')}
            onClick={handleLogoClick}
            onPointerDown={handleLogoPointerDown}
            onPointerUp={clearLogoHoldTimer}
            onPointerLeave={clearLogoHoldTimer}
            onPointerCancel={clearLogoHoldTimer}
            className="inline-flex items-center gap-2 sm:gap-2.5 min-w-0 text-left group select-none min-h-[44px] cursor-pointer"
            style={{ color: 'var(--v-text-primary)' }}
          >
            <img
              src={activeLogoUrl}
              alt={localizedBrandTitle}
              className="h-8 sm:h-9 w-auto object-contain shrink-0 transition-transform group-hover:scale-105"
            />
            <span className="font-editorial text-[16px] sm:text-xl lg:text-2xl font-semibold tracking-tight truncate">
              {localizedBrandTitle}
            </span>
          </button>

          {/* Zone 2: Clean Single-Line Nav Links (Desktop >= 1024px) */}
          <nav
            aria-label={uiLabel(prefs.primaryLanguage, 'primaryNavAria')}
            data-testid="desktop-top-nav"
            className="hidden lg:flex items-center gap-8"
          >
            {navItems.map((item) => {
              const active = activeRoute === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigateRoute(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className="text-sm font-medium whitespace-nowrap shrink-0 py-2 border-b-2 transition-colors min-h-[44px]"
                  style={{
                    borderColor: active ? 'var(--v-accent)' : 'transparent',
                    color: active ? 'var(--v-accent)' : 'var(--v-text-muted)',
                  }}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Header Utilities (In-Place Language Switcher + Studio Customization) */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <HeaderLanguageSwitcher
              languages={cms.languages}
              activeLang={prefs.primaryLanguage}
              onSelectLang={(nextLang) => updatePrefs({ primaryLanguage: nextLang })}
            />
            <button
              type="button"
              data-testid="open-studio-btn"
              aria-label={t('btnStudio', prefs.primaryLanguage)}
              onClick={() => setStudioDrawerOpen(true)}
              className="hidden md:inline-flex items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-opacity hover:opacity-90 min-h-[44px] min-w-[44px]"
              style={{
                backgroundColor: 'var(--v-accent)',
                color: 'var(--v-accent-contrast)',
              }}
            >
              <SlidersHorizontal className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t('btnStudio', prefs.primaryLanguage)}</span>
            </button>
            {showWebAdminShortcut && (
              <button
                type="button"
                data-testid="header-admin-shortcut-btn"
                aria-label={uiLabel(prefs.primaryLanguage, 'headerAdminShortcut')}
                aria-current={activeRoute === 'ADMIN' ? 'page' : undefined}
                onClick={() => navigateRoute('ADMIN')}
                className="inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-2 rounded-lg border text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-opacity hover:opacity-90 min-h-[44px] cursor-pointer"
                style={{
                  borderColor: activeRoute === 'ADMIN' ? 'var(--v-accent)' : 'var(--v-border)',
                  backgroundColor: activeRoute === 'ADMIN' ? 'var(--v-accent-soft)' : 'var(--v-bg-secondary)',
                  color: activeRoute === 'ADMIN' ? 'var(--v-accent)' : 'var(--v-text-primary)',
                }}
              >
                <ShieldCheck className="w-4 h-4 shrink-0" style={{ color: 'var(--v-accent)' }} aria-hidden="true" />
                <span className="hidden sm:inline">{uiLabel(prefs.primaryLanguage, 'headerAdminShortcut')}</span>
              </button>
            )}
          </div>
        </div>
      </header>
      )}

      {/* Main Content Container */}
      <main
        className={`flex-1 max-w-7xl w-full mx-auto px-3.5 sm:px-6 pt-4 sm:pt-6 ${
          isDistractionFreeActive
            ? 'pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-12'
            : 'pb-8 md:pb-12'
        }`}
      >
        {accessDeniedMessage && (
          <div
            role="alert"
            data-testid="admin-access-denied-banner"
            className="mb-5 rounded-xl border px-4 py-3 flex items-center justify-between gap-3 text-sm"
            style={{
              backgroundColor: 'var(--v-bg-elevated)',
              borderColor: 'var(--v-rubric)',
              color: 'var(--v-text-primary)',
            }}
          >
            <div className="flex items-center gap-2.5">
              <ShieldAlert
                className="w-4 h-4 shrink-0"
                style={{ color: 'var(--v-rubric)' }}
                aria-hidden="true"
              />
              <span className="font-medium">{accessDeniedMessage}</span>
            </div>

            <div className="flex items-center gap-2 shrink-0"><button type="button" onClick={() => { setAccessDeniedMessage(null); setAdminLoginModalOpen(true); }} className="px-3 py-1 rounded-lg text-xs font-semibold border hover:opacity-90" style={{ borderColor: 'var(--v-rubric)', color: 'var(--v-rubric)' }}>{uiLabel(prefs.primaryLanguage, 'adminSignInBtn')}</button>
                        <button
              type="button"
              onClick={() => setAccessDeniedMessage(null)}
              aria-label={uiLabel(prefs.primaryLanguage, 'dismissNoticeAria')}
              className="p-1.5 rounded-lg hover:opacity-75 shrink-0"
              style={{ color: 'var(--v-text-muted)' }}
            >
              <X className="w-4 h-4" />
            </button>

            </div>
                      </div>
        )}

        {activeRoute === 'LITURGY' && (
          <ErrorBoundary
            scope="section"
            title={uiLabel(prefs.primaryLanguage, 'errorBoundaryTitle')}
            resetLabel={uiLabel(prefs.primaryLanguage, 'errorBoundaryReset')}
            resetKey={`${activeRoute}|${simulation.enabled}|${simulation.dateISO}|${prefs.branchCode}|${prefs.primaryLanguage}`}
            onReset={handleResetSimulation}
          >
            <LiturgyWorkspace
              simulation={simulation}
              onResetSimulation={handleResetSimulation}
              onOpenSaintProfile={handleOpenSaintById}
              onOpenSaintInHeritage={handleOpenSaintInHeritage}
              onOpenSimulator={
                adminAccess.canEditCms
                  ? () => navigateRoute('ADMIN', { adminTab: 'SIMULATOR' })
                  : undefined
              }
              onJumpToDateISO={handleJumpToDateISO}
              deepLinkRequest={deepLinkRequest}
              routeLiturgyState={routeLiturgyState}
              onLiturgyUrlSync={handleLiturgyUrlSync}
              distractionFree={isDistractionFreeActive}
              onToggleDistractionFree={() => setDistractionFree((prev) => !prev)}
            />
          </ErrorBoundary>
        )}

        {activeRoute === 'HERITAGE' && (
          <HeritageWorkspace
            onSelectSaint={handleSelectSaintFromHeritageMobile}
            onJumpToFeastDate={handleJumpToFeastDate}
            onOpenSaintInMissal={handleOpenSaintInMissal}
            forcedSubTab={heritageSubTab}
            forcedSubTabNonce={heritageFocusNonce}
            selectedSaintSlug={heritageSaintSlug}
            onSelectSaintSlug={handleSelectSaintSlugDesktop}
            onSubTabChange={handleHeritageSubTabChange}
          />
        )}

        {activeRoute === 'PRAYERS' && (
          <HeritagePrayersView
            initialCategory={prayerRouteCategory}
            initialPrayerRef={prayerRouteSlug}
            routeSyncNonce={prayerRouteNonce}
            onRouteChange={handlePrayerRouteChange}
          />
        )}

        {activeRoute === 'ADMIN' && adminAccess.canEditCms && (
          <AdminCmsWorkspace
            simulation={simulation}
            activeTabFromUrl={adminRouteTab}
            onAdminTabChange={handleAdminTabChange}
            onApplySimulation={(nextSim) => {
              setSimulation(nextSim);
              setActiveRoute('LITURGY');
              setRouteLiturgyState((prev) => ({
                subModule: 'HOURS',
                hour: null,
                missalSaintSlug: null,
                nonce: (prev?.nonce ?? 0) + 1,
              }));
              if (nextSim.enabled && isValidLocalDateISO(nextSim.dateISO)) {
                let simHour: LiturgicalHourType = 'MORNING_PRAYER';
                try {
                  const simInstant = buildInstantForLocalDateTime(
                    nextSim.dateISO,
                    nextSim.timeHHMM,
                    nextSim.ianaTimezone
                  );
                  simHour = getLocalClockSnapshot(simInstant, nextSim.ianaTimezone).detectedHour;
                } catch {
                  simHour = 'MORNING_PRAYER';
                }
                syncBrowserUrl(
                  buildLiturgyPath({
                    dateISO: nextSim.dateISO,
                    subModule: 'HOURS',
                    hour: simHour,
                    lang: prefs.primaryLanguage,
                  }),
                  'push'
                );
              } else {
                syncBrowserUrl(buildHomePath(prefs.primaryLanguage), 'push');
              }
            }}
            onResetSimulation={handleResetSimulation}
            onLogoutAdmin={handleLogoutAdminAndExit}
          />
        )}
      </main>

      {/* Subtle Brand Footer & Mobile/iPad Bottom Tab Bar (hidden in Distraction-Free Mode) */}
      {!isDistractionFreeActive && (
        <>
          <footer
            className="border-t pt-6 pb-[calc(9.75rem+env(safe-area-inset-bottom))] lg:pb-8"
            style={{
              borderColor: 'var(--v-border)',
              backgroundColor: 'var(--v-bg-elevated)',
            }}
          >
            <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src={activeLogoUrl}
                  alt={localizedBrandTitle}
                  className="h-8 sm:h-9 w-auto object-contain shrink-0"
                />
                <div>
                  <p className="font-editorial text-base font-semibold leading-tight">
                    {localizedBrandTitle}
                  </p>
                  <p className="text-xs italic" style={{ color: 'var(--v-text-muted)' }}>
                    {t('brandMotto', prefs.primaryLanguage)}
                  </p>
                </div>
              </div>
              <div className="flex flex-col sm:items-end items-center gap-1 text-center sm:text-right">
                <p className="text-xs" style={{ color: 'var(--v-text-muted)' }}>
                  {t('footerSubtitle', prefs.primaryLanguage)}
                </p>
                <button
                  type="button"
                  data-testid="footer-credits-copyright-btn"
                  aria-haspopup="dialog"
                  onClick={() => setCreditsModalOpen(true)}
                  className="text-xs text-[var(--v-text-muted)] hover:text-[var(--v-text-primary)] underline-offset-4 hover:underline transition-colors cursor-pointer"
                >
                  {t('footerCreditsLink', prefs.primaryLanguage)}
                </button>
              </div>
            </div>
          </footer>

          {/* Mobile & Tablet Floating Pill Bottom Navigation (< 1024px, synced with lg:flex Desktop Header) */}
          <nav
            aria-label={uiLabel(prefs.primaryLanguage, 'mobileNavAria')}
            data-testid="mobile-floating-bottom-nav"
            className="lg:hidden fixed inset-x-3 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 sm:w-full sm:max-w-md bottom-[calc(0.75rem+env(safe-area-inset-bottom))] z-40 rounded-full border backdrop-blur-md shadow-lg px-1.5 py-1.5"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--v-bg-elevated) 92%, transparent)',
              borderColor: 'var(--v-border)',
              color: 'var(--v-text-primary)',
            }}
          >
            <div
              className="grid items-center gap-1"
              style={{
                gridTemplateColumns: `repeat(${
                  cms.moduleVisibility.vincentianPrayers ? 4 : 3
                }, minmax(0, 1fr))`,
              }}
            >
              {[
                {
                  id: 'LITURGY' as const,
                  label: t('navLiturgy', prefs.primaryLanguage),
                  icon: <BookOpen className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />,
                },
                {
                  id: 'HERITAGE' as const,
                  label: t('navHeritage', prefs.primaryLanguage),
                  icon: <Landmark className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />,
                },
                ...(cms.moduleVisibility.vincentianPrayers
                  ? [
                      {
                        id: 'PRAYERS' as const,
                        label: t('navPrayers', prefs.primaryLanguage),
                        icon: (
                          <HeartHandshake
                            className="w-[18px] h-[18px] shrink-0"
                            aria-hidden="true"
                          />
                        ),
                      },
                    ]
                  : []),
              ].map((item) => {
                const active = !isStudioDrawerOpen && activeRoute === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigateRoute(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className="flex flex-col items-center justify-center gap-0.5 rounded-full min-h-[46px] px-1.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer"
                    style={{
                      backgroundColor: active ? 'var(--v-accent-soft)' : 'transparent',
                      color: active ? 'var(--v-rubric)' : 'var(--v-text-primary)',
                    }}
                  >
                    {item.icon}
                    <span className="truncate max-w-full leading-tight">{item.label}</span>
                  </button>
                );
              })}

              <button
                type="button"
                data-testid="mobile-nav-settings"
                aria-haspopup="dialog"
                aria-expanded={isStudioDrawerOpen}
                onClick={() => setStudioDrawerOpen(true)}
                className="flex flex-col items-center justify-center gap-0.5 rounded-full min-h-[46px] px-1.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer"
                style={{
                  backgroundColor: isStudioDrawerOpen ? 'var(--v-accent-soft)' : 'transparent',
                  color: isStudioDrawerOpen ? 'var(--v-rubric)' : 'var(--v-text-primary)',
                }}
              >
                <SlidersHorizontal className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                <span className="truncate max-w-full leading-tight">
                  {uiLabel(prefs.primaryLanguage, 'navSettings')}
                </span>
              </button>
            </div>
          </nav>
        </>
      )}

      {/* Global Drawers & Modals */}
      <ThemeStudioDrawer
        onOpenCredits={() => setCreditsModalOpen(true)}
        onOpenSimulator={
          adminAccess.canEditCms
            ? () => navigateRoute('ADMIN', { adminTab: 'SIMULATOR' })
            : undefined
        }
      />
      <BranchSelectorModal />
      <DailyNotificationModal />
      <TimezoneSelectorModal />
      <KpvBookBrowserModal
        open={isKpvBookModalOpen}
        onClose={() => setKpvBookModalOpen(false)}
        lang={prefs.primaryLanguage}
        initialPsalterWeek={kpvBookContext.psalterWeek}
        initialDayOfWeek={kpvBookContext.dayOfWeek}
        initialHour={kpvBookContext.hour}
        initialMonth={kpvBookContext.month}
        initialSeason={kpvBookContext.season}
      />
      <SaintProfileModal
        saint={selectedSaint}
        onClose={handleCloseSaintModal}
        onJumpToFeastDate={handleJumpToFeastDate}
      />
      <AdminLoginModal
        open={adminLoginModalOpen}
        onClose={handleCloseAdminLoginModal}
        access={adminAccess}
        lang={prefs.primaryLanguage}
        onLoginGoogle={loginAdminGoogle}
        onLogout={logoutAdmin}
        busy={cloudSyncStatus === 'syncing' || authRedirectPending}
        redirectPending={authRedirectPending}
        errorMessage={authErrorMessage ?? (cloudSyncStatus === 'error' ? cloudSyncMessage : null)}
      />
      <CreditsCopyrightModal
        open={creditsModalOpen}
        onClose={() => setCreditsModalOpen(false)}
        lang={prefs.primaryLanguage}
      />
      <NotificationToastBanner onOpenTarget={openNotificationTarget} />
      <AutoUpdateToast />
      <CopyLinkToast />
      <OfflineBanner />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppDataProvider>
        <StudioProvider>
          <VincentianShell />
        </StudioProvider>
      </AppDataProvider>
    </ErrorBoundary>
  );
}
