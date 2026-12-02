import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  HeartHandshake,
  Landmark,
  SlidersHorizontal,
  ShieldCheck,
} from 'lucide-react';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { OfflineBanner } from './components/common/PWAInstallControl';
import { NotificationToastBanner } from './components/common/NotificationToastBanner';
import { AppDataProvider, useAppData } from './context/AppDataContext';
import { StudioProvider, useStudio } from './context/StudioContext';
import { ThemeStudioDrawer } from './components/studio/ThemeStudioDrawer';
import { BranchSelectorModal } from './components/studio/BranchSelectorModal';
import { DailyNotificationModal } from './components/studio/DailyNotificationModal';
import { LiturgyWorkspace, type SimulatedContext } from './components/liturgy/LiturgyWorkspace';
import { HeritageWorkspace } from './components/heritage/HeritageWorkspace';
import { HeritagePrayersView } from './components/heritage/HeritagePrayersView';
import { SaintProfileModal } from './components/heritage/SaintProfileModal';
import { AdminCmsWorkspace } from './components/admin/AdminCmsWorkspace';
import { detectDeviceTimezone, getLocalClockSnapshot } from './engine/timezone-clock';
import { resolveLiturgicalDay } from './engine/precedence-engine';
import type { NotificationTargetKind } from './services/daily-notification-scheduler';
import {
  parseShareDeepLink,
  type ShareDeepLinkTarget,
} from './services/liturgical-share';
import { dailyPushNotificationService } from './services/push-notification-service';
import type { SaintProfile } from './types/heritage';

type MainRoute = 'LITURGY' | 'HERITAGE' | 'PRAYERS' | 'ADMIN';

function VincentianShell() {
  const { cms, t } = useAppData();
  const { prefs, updatePrefs, setStudioDrawerOpen } = useStudio();

  const initialDeepLinkRef = useRef<ShareDeepLinkTarget | null | undefined>(undefined);
  if (initialDeepLinkRef.current === undefined) {
    initialDeepLinkRef.current =
      typeof window !== 'undefined' ? parseShareDeepLink(window.location.search) : null;
  }
  const initialDeepLink = initialDeepLinkRef.current;

  const [activeRoute, setActiveRoute] = useState<MainRoute>(() =>
    initialDeepLink?.kind === 'PRAYER' ? 'PRAYERS' : 'LITURGY'
  );
  const [initialPrayerRef] = useState<string | null>(() =>
    initialDeepLink?.kind === 'PRAYER' ? initialDeepLink.prayerSlug : null
  );
  const [selectedSaint, setSelectedSaint] = useState<SaintProfile | null>(null);
  const [deepLinkRequest, setDeepLinkRequest] = useState<{
    target: ShareDeepLinkTarget;
    nonce: number;
  } | null>(() =>
    initialDeepLink && initialDeepLink.kind !== 'PRAYER'
      ? { target: initialDeepLink, nonce: 1 }
      : null
  );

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
  const latestStateRef = useRef({ cms, prefs });
  latestStateRef.current = { cms, prefs };

  useEffect(() => {
    const stopService = dailyPushNotificationService.start({
      getLanguage: () => latestStateRef.current.prefs.primaryLanguage,
      getTodayCelebration: () => {
        const { cms: curCms, prefs: curPrefs } = latestStateRef.current;
        const resolved = resolveLiturgicalDay({
          instant: new Date(),
          ianaTimezone: detectDeviceTimezone(),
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
    const initialSnap = getLocalClockSnapshot(new Date(), detectDeviceTimezone());
    if (
      initialDeepLink &&
      (initialDeepLink.kind === 'HOUR' || initialDeepLink.kind === 'MASS') &&
      initialDeepLink.dateISO &&
      initialDeepLink.dateISO !== initialSnap.localDateISO
    ) {
      return {
        enabled: true,
        dateISO: initialDeepLink.dateISO,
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
    {
      id: 'ADMIN',
      label: t('navAdmin', prefs.primaryLanguage),
      icon: <ShieldCheck className="w-4 h-4" />,
    },
  ];

  const handleOpenSaintById = (saintId: string) => {
    const found = cms.saints.find((s) => s.id === saintId);
    if (found) setSelectedSaint(found);
  };

  const handleJumpToFeastDate = (month: number, day: number) => {
    const year = new Date().getFullYear();
    const mm = String(month).padStart(2, '0');
    const dd = String(day).padStart(2, '0');
    setSimulation({
      enabled: true,
      dateISO: `${year}-${mm}-${dd}`,
      timeHHMM: '07:30',
      ianaTimezone: detectDeviceTimezone(),
    });
    setActiveRoute('LITURGY');
  };

  const handleJumpToDateISO = useCallback((dateISO: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateISO)) return;
    const tz = detectDeviceTimezone();
    const todayISO = getLocalClockSnapshot(new Date(), tz).localDateISO;
    if (dateISO === todayISO) {
      setSimulation((prev) => ({ ...prev, enabled: false, dateISO: todayISO }));
    } else {
      setSimulation({
        enabled: true,
        dateISO,
        timeHHMM: '07:30',
        ianaTimezone: tz,
      });
    }
  }, []);

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{
        backgroundColor: 'var(--v-bg-primary)',
        color: 'var(--v-text-primary)',
      }}
    >
      {/* Strict 3-Zone Top Navigation Bar */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-md"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--v-bg-primary) 92%, transparent)',
          borderColor: 'var(--v-border)',
        }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Official CM Seal + Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveRoute('LITURGY')}
            className="inline-flex items-center gap-2.5 sm:gap-3 whitespace-nowrap shrink-0 text-left group"
            style={{ color: 'var(--v-text-primary)' }}
          >
            <span
              className="w-10 h-11 sm:w-11 sm:h-12 overflow-hidden flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              <img
                src="/assets/aistudio/Logo_CM_081c2e08.png"
                alt="Logo Tu Hội Truyền Giáo — Gia Đình Vinh Sơn"
                className="w-full h-full object-contain scale-[1.48] drop-shadow-xs transition-transform group-hover:scale-[1.54]"
              />
            </span>
            <span className="font-editorial text-xl sm:text-2xl font-semibold tracking-tight">
              {t('brandTitle', prefs.primaryLanguage)}
            </span>
          </button>

          {/* Zone 2: Clean Single-Line Nav Links (Desktop) */}
          <nav
            aria-label="Điều hướng chính"
            className="hidden md:flex items-center gap-8"
          >
            {navItems.map((item) => {
              const active = activeRoute === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveRoute(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className="text-sm font-medium whitespace-nowrap shrink-0 py-2 border-b-2 transition-colors"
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

          {/* Zone 3: Single Primary Action Button */}
          <button
            type="button"
            onClick={() => setStudioDrawerOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold whitespace-nowrap shrink-0 transition-opacity hover:opacity-90 min-h-[40px]"
            style={{
              backgroundColor: 'var(--v-accent)',
              color: 'var(--v-accent-contrast)',
            }}
          >
            <SlidersHorizontal className="w-4 h-4" aria-hidden="true" />
            <span>{t('btnStudio', prefs.primaryLanguage)}</span>
          </button>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 pt-6 pb-24 md:pb-12">
        {activeRoute === 'LITURGY' && (
          <LiturgyWorkspace
            simulation={simulation}
            onResetSimulation={() => setSimulation((prev) => ({ ...prev, enabled: false }))}
            onOpenSaintProfile={handleOpenSaintById}
            onOpenSimulator={() => setActiveRoute('ADMIN')}
            onJumpToDateISO={handleJumpToDateISO}
            deepLinkRequest={deepLinkRequest}
          />
        )}

        {activeRoute === 'HERITAGE' && (
          <HeritageWorkspace onSelectSaint={(saint) => setSelectedSaint(saint)} />
        )}

        {activeRoute === 'PRAYERS' && (
          <HeritagePrayersView initialPrayerRef={initialPrayerRef} />
        )}

        {activeRoute === 'ADMIN' && (
          <AdminCmsWorkspace
            simulation={simulation}
            onApplySimulation={(nextSim) => {
              setSimulation(nextSim);
              setActiveRoute('LITURGY');
            }}
            onResetSimulation={() => setSimulation((prev) => ({ ...prev, enabled: false }))}
          />
        )}
      </main>

      {/* Subtle Brand Footer with Official CM Seal */}
      <footer
        className="border-t py-6 pb-20 md:pb-6"
        style={{
          borderColor: 'var(--v-border)',
          backgroundColor: 'var(--v-bg-elevated)',
        }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="w-9 h-10 overflow-hidden flex items-center justify-center shrink-0">
              <img
                src="/assets/aistudio/Logo_CM_081c2e08.png"
                alt="Logo Gia Đình Vinh Sơn"
                className="w-full h-full object-contain scale-[1.48]"
              />
            </span>
            <div>
              <p className="font-editorial text-base font-semibold leading-tight">
                {t('brandTitle', prefs.primaryLanguage)}
              </p>
              <p className="text-xs italic" style={{ color: 'var(--v-text-muted)' }}>
                Evangelizare Pauperibus Misit Me
              </p>
            </div>
          </div>
          <p className="text-xs text-center sm:text-right" style={{ color: 'var(--v-text-muted)' }}>
            Congregatio Missionis · Familia Vincentiana
          </p>
        </div>
      </footer>

      {/* Compact Mobile Bottom Tab Bar (56px height, ≤15% sticky chrome budget) */}
      <nav
        aria-label="Điều hướng di động"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t h-14 grid"
        style={{
          gridTemplateColumns: `repeat(${navItems.length}, minmax(0, 1fr))`,
          backgroundColor: 'var(--v-bg-elevated)',
          borderColor: 'var(--v-border)',
        }}
      >
        {navItems.map((item) => {
          const active = activeRoute === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveRoute(item.id)}
              aria-current={active ? 'page' : undefined}
              className="flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium"
              style={{
                color: active ? 'var(--v-accent)' : 'var(--v-text-muted)',
              }}
            >
              {item.icon}
              <span className="truncate max-w-full px-1">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Global Drawers & Modals */}
      <ThemeStudioDrawer />
      <BranchSelectorModal />
      <DailyNotificationModal />
      <SaintProfileModal
        saint={selectedSaint}
        onClose={() => setSelectedSaint(null)}
        onJumpToFeastDate={handleJumpToFeastDate}
      />
      <NotificationToastBanner onOpenTarget={openNotificationTarget} />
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
