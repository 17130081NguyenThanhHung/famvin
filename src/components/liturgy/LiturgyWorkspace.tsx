import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_HERO_IMAGE_URL,
  formatHeroQuoteDisplay,
  resolveHeroQuote,
  sanitizeBrandingSettings,
  type HeroQuoteLocale,
} from '../../services/branding';
import {
  AlertCircle,
  ArrowRight,
  ArrowUp,
  Bell,
  BellRing,
  Bookmark,
  BookMarked,
  BookOpen,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Globe2,
  Loader2,
  Maximize2,
  Minimize2,
  RefreshCw,
  ScrollText,
  SlidersHorizontal,
  Sparkles,
  UserRound,
  WifiOff,
  X,
} from 'lucide-react';
import { formatUserSyncMessage } from '../../services/user-data-sync';
import type { ShareDeepLinkTarget } from '../../services/liturgical-share';
import {
  buildPassageBookmarkId,
  extractPassageText,
  loadLiturgicalBookmarks,
  removeLiturgicalBookmark,
  saveLiturgicalBookmarks,
  toggleLiturgicalBookmark,
  updateBookmarkNote,
  type LiturgicalBookmark,
  type LiturgicalBookmarkDraft,
} from '../../services/liturgical-bookmarks';
import { buildPsalterHourKey } from '../../services/liturgical-smart-formatter';
import {
  isPsalmOrCanticleTitle,
  isScriptureReadingTitle,
  normalizeHourSectionItemReadings,
  realignHourSectionItemAntiphons,
  resolveClosingAntiphonForSection,
} from '../../lib/liturgy-block-format';
import {
  applyResolvedSlotsToHourSections,
  COMMON_OF_SAINTS_LABEL_MAP,
  DAY_OF_WEEK_LABELS_VI,
  getSeasonLayerLabelVi,
  inferDefaultCommonOfSaints,
  makeCommonLayerKey,
  makeFeastLayerKey,
  makePsalterLayerKey,
  makeSeasonLayerKey,
  makeVincentianLayerKey,
  normalizeSeasonLayerCode,
  PSALTER_WEEK_ROMAN,
  resolveHourSlotsWithInheritance,
  shouldEnableTeDeumByRubric,
  type InheritanceLayerInput,
} from '../../services/liturgical-slot-inheritance';
import {
  computeReadingCanvasScrollTop,
  DESKTOP_BREAKPOINT_PX,
  DESKTOP_HEADER_HEIGHT_PX,
  MOBILE_HEADER_HEIGHT_PX,
  shouldScrollToCanvasOnHourChange,
} from '../../services/mobile-reader-navigation';
import {
  computeFloatingToolbarVisibility,
  DEFAULT_FLOATING_TOOLBAR_HIDE_AFTER_Y,
  DEFAULT_FLOATING_TOOLBAR_MIN_DELTA_Y,
} from '../../services/floating-toolbar-behavior';
import {
  buildLiturgyPath,
  type LiturgySubModule,
} from '../../services/app-router';
import { CopyLinkButton } from '../common/CopyLinkButton';
import { ShareContentButton } from '../common/ShareContentButton';
import { PassageBookmarkButton } from './PassageBookmarkButton';
import { LiturgyBookmarksPanel } from './LiturgyBookmarksPanel';
import { SaintShortBioCard } from './SaintShortBioCard';
import { formatMassReadingSectionLabel } from '../../services/mass-reading-labels';
import {
  isSaintCelebrationForBioCard,
  resolveRomanSaintBiography,
} from '../../data/roman-saints-biographies';
import { resolveDailySaintBiographyTier } from '../../services/church-saint-bios';

import { useAppData } from '../../context/AppDataContext';
import { useStudio } from '../../context/StudioContext';
import { resolveLiturgicalDaySafe } from '../../engine/precedence-engine';
import {
  buildInstantForLocalDateTime,
  getLocalClockSnapshot,
  isValidLocalDateISO,
  LITURGICAL_HOUR_TIME_HINTS,
} from '../../engine/timezone-clock';
import type {
  HourSectionItem,
  HourSlotsOverrideMap,
  InDayLiturgicalOption,
  LiturgicalHourType,
  LiturgicalSlotId,
  MassReadingItem,
} from '../../types/liturgy';
import { StructuredLiturgyRenderer } from './StructuredLiturgyRenderer';
import { InvitatoryPsalmSelector } from './InvitatoryPsalmSelector';
import { ComplineHymnSelector } from './ComplineHymnSelector';
import { ComplineMarianSelector } from './ComplineMarianSelector';
import {
  ClosingRiteSectionBlock,
  OurFatherSectionBlock,
} from './MorningEveningFixedRites';
import { InDayOptionTabs } from './InDayOptionTabs';
import { KpvBookBrowserModal } from './KpvBookBrowserModal';
import { VincentianMissalWorkspace } from './VincentianMissalWorkspace';
import {
  applyFirstHourOfDayToHourItems,
  getInvitatoryToggleLabels,
  loadFirstHourOfDay,
  saveFirstHourOfDay,
  type FirstHourOfDay,
  type InvitatoryPsalmId,
} from '../../data/invitatory-psalms';
import {
  applyComplineHymnSelectionToHourItems,
  applyComplineMarianAndResponsoryToHourItems,
  applyMiddaySupplementsToHourItems,
  getDefaultComplineMarianId,
  type ComplineHymnId,
  type ComplineMarianId,
} from '../../data/hour-supplements';
import {
  applyMorningEveningFixedRitesToHourItems,
  loadPresiderRole,
  savePresiderRole,
  type PresiderRoleOption,
} from '../../data/morning-evening-fixed-rites';
import { applyMiddayPsalmodyRulesToHourItems } from '../../data/midday-psalmody-rules';
import { computeSeasonalContext } from '../../engine/easter-calendar';
import { enforceStrictHourSlotUniqueness } from '../../data/hour-slot-integrity';
import { applySeasonalRubricsToHourItems } from '../../lib/seasonal-canticle-rubrics';
import {
  getHourLabel,
  getIntlLocale,
  getLiturgicalColorLabel,
  localizeCitation,
  pickLocalized,
  uiLabel,
} from '../../lib/i18n';
import {
  MAX_PRAYER_FONT_SIZE_PX,
  MIN_PRAYER_FONT_SIZE_PX,
} from '../../services/typography-preferences';
import {
  ensureUniqueHourSectionIds,
  getEnglishKpvUnavailableNotice,
  parseLocalDateParts,
  resolveEnglishKpvHourSections,
  resolveVerbatimPdfHourSections,
  selectLohHourSectionsForLanguage,
  shouldLoadEnglishKpvForLang,
  type VerbatimHourResolution,
} from '../../lib/kpv-book-loader';
import {
  findMissalFeastForCelebration,
  getMissalFeastPrayers,
  loadVincentianMissal,
  missalFeastToMassReadings,
  type VincentianMissalArchive,
} from '../../lib/vincentian-missal-loader';
import {
  areBilingualBlocksIdentical,
  getBilingualUnavailableNotice,
  getStandardBilingualBlocks,
  localizeLiturgySectionTitle,
} from '../../lib/liturgy-localization';
import {
  resolveLectionaryReadingsForDay,
  type LectionaryResolutionResult,
} from '../../lib/lectionary-loader';
import {
  assembleVincentianMemorialHourSections,
  isVincentianProperCelebration,
} from '../../services/vincentian-calendar-audit';

export interface SimulatedContext {
  enabled: boolean;
  dateISO: string;
  timeHHMM: string;
  ianaTimezone: string;
}

interface LiturgyWorkspaceProps {
  simulation: SimulatedContext;
  onResetSimulation: () => void;
  onOpenSaintProfile: (saintId: string) => void;
  onOpenSaintInHeritage?: (saintId: string) => void;
  onOpenSimulator?: () => void;
  onJumpToDateISO?: (dateISO: string) => void;
  deepLinkRequest?: { target: ShareDeepLinkTarget; nonce: number } | null;
  routeLiturgyState?: {
    subModule: LiturgySubModule;
    hour: LiturgicalHourType | null;
    missalSaintSlug?: string | null;
    nonce: number;
  } | null;
  onLiturgyUrlSync?: (next: {
    dateISO: string;
    subModule: LiturgySubModule;
    hour?: LiturgicalHourType | null;
    missalSaintSlug?: string | null;
    mode?: 'push' | 'replace';
  }) => void;
  distractionFree?: boolean;
  onToggleDistractionFree?: () => void;
}

const HOUR_TABS: {
  id: LiturgicalHourType;
  timeHint: string;
}[] = [
  { id: 'OFFICE_OF_READINGS', timeHint: LITURGICAL_HOUR_TIME_HINTS.OFFICE_OF_READINGS },
  { id: 'MORNING_PRAYER', timeHint: LITURGICAL_HOUR_TIME_HINTS.MORNING_PRAYER },
  { id: 'MIDDAY_TERCE', timeHint: LITURGICAL_HOUR_TIME_HINTS.MIDDAY_TERCE },
  { id: 'MIDDAY_SEXT', timeHint: LITURGICAL_HOUR_TIME_HINTS.MIDDAY_SEXT },
  { id: 'MIDDAY_NONE', timeHint: LITURGICAL_HOUR_TIME_HINTS.MIDDAY_NONE },
  { id: 'EVENING_PRAYER_1', timeHint: LITURGICAL_HOUR_TIME_HINTS.EVENING_PRAYER_1 },
  { id: 'EVENING_PRAYER_2', timeHint: LITURGICAL_HOUR_TIME_HINTS.EVENING_PRAYER_2 },
  { id: 'NIGHT_PRAYER', timeHint: LITURGICAL_HOUR_TIME_HINTS.NIGHT_PRAYER },
];

const LENT_ACCLAMATION_BY_LANG: Record<string, string> = {
  vi: 'Lạy Chúa Ki-tô, là Vua vinh hiển muôn đời, con xin ngợi khen Chúa!',
  en: 'Praise to you, Lord Jesus Christ, King of endless glory!',
  fr: 'Louange à toi, Seigneur Jésus-Christ, Roi d’éternelle gloire !',
  es: '¡Honor y gloria a ti, Señor Jesús, Rey de eterna gloria!',
  it: 'Lode e onore a te, Signore Gesù, Re di eterna gloria!',
};

const HERO_VESTMENT_SWATCH: Record<string, { bg: string; border: string }> = {
  WHITE: { bg: '#FFFDF7', border: '#B48222' },
  RED: { bg: '#B91C1C', border: '#991B1B' },
  VIOLET: { bg: '#6D28D9', border: '#5B21B6' },
  GREEN: { bg: '#15803D', border: '#166534' },
  ROSE: { bg: '#DB2777', border: '#9D174D' },
  BLACK: { bg: '#1F2937', border: '#4B5563' },
};

export function LiturgyWorkspace({
  simulation,
  onResetSimulation,
  onOpenSaintProfile,
  onOpenSaintInHeritage,
  onOpenSimulator,
  onJumpToDateISO,
  deepLinkRequest,
  routeLiturgyState,
  onLiturgyUrlSync,
  distractionFree = false,
  onToggleDistractionFree,
}: LiturgyWorkspaceProps) {
  const {
    cms,
    t,
    cachedDaysCount,
    refreshSevenDayCache,
    userSyncStatus,
    lastUserSyncResult,
    pwaUpdateReady,
    dataSyncNonce,
    syncLatestData,
    dismissUserSyncFeedback,
    applyPwaUpdate,
    churchSaintBios,
  } = useAppData();
  const {
    prefs,
    updatePrefs,
    setDayLiturgicalColor,
    setBranchModalOpen,
    setNotificationModalOpen,
    setTimezoneModalOpen,
    notificationSchedule,
    effectiveTimezone: studioEffectiveTimezone,
    isAutoTimezone,
  } = useStudio();

  const [nowInstant, setNowInstant] = useState<Date>(() => new Date());
  const [heroImageFailed, setHeroImageFailed] = useState(false);

  const heroBranding = useMemo(
    () => sanitizeBrandingSettings(cms.branding),
    [cms.branding]
  );

  useEffect(() => {
    setHeroImageFailed(false);
  }, [heroBranding.heroImageUrl]);

  const activeHeroImageUrl = heroImageFailed
    ? DEFAULT_HERO_IMAGE_URL
    : heroBranding.heroImageUrl;
  const heroLocale = (prefs.primaryLanguage || 'vi') as HeroQuoteLocale;
  const hasExplicitBlankHeroQuote =
    heroBranding.heroQuote === '' && !heroBranding.heroQuoteByLang?.[heroLocale];
  const formattedHeroQuote = formatHeroQuoteDisplay(
    hasExplicitBlankHeroQuote ? '' : resolveHeroQuote(heroBranding, prefs.primaryLanguage)
  );
  const [activeSubModule, setActiveSubModule] = useState<LiturgySubModule>(
    () => routeLiturgyState?.subModule ?? 'HOURS'
  );
  const [manualHourOverride, setManualHourOverride] = useState<LiturgicalHourType | null>(
    () => routeLiturgyState?.hour ?? null
  );
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [massReadingMode, setMassReadingMode] = useState<'PROPER' | 'SEASONAL'>('PROPER');
  const [kpvBookOpen, setKpvBookOpen] = useState(false);
  const [selectedMissalSaintSlug, setSelectedMissalSaintSlug] = useState<string | null>(
    () => routeLiturgyState?.missalSaintSlug ?? null
  );
  const [missalArchive, setMissalArchive] = useState<VincentianMissalArchive | null>(null);
  const [verbatimPdfState, setVerbatimPdfState] = useState<{
    key: string;
    data: VerbatimHourResolution | null;
    loading: boolean;
    error: string | null;
  }>({ key: '', data: null, loading: false, error: null });
  const [englishPdfState, setEnglishPdfState] = useState<{
    key: string;
    data: VerbatimHourResolution | null;
    loading: boolean;
    error: string | null;
  }>({ key: '', data: null, loading: false, error: null });
  const [verbatimRetryNonce, setVerbatimRetryNonce] = useState(0);
  const [invitatoryPsalm, setInvitatoryPsalm] = useState<InvitatoryPsalmId>('94');
  const [invitatoryManualChoice, setInvitatoryManualChoice] = useState<InvitatoryPsalmId | null>(null);
  const [complineHymnOverride, setComplineHymnOverride] = useState<ComplineHymnId | null>(null);
  const [complineMarianOverride, setComplineMarianOverride] = useState<ComplineMarianId | null>(null);
  const [selectedCollectVariants, setSelectedCollectVariants] = useState<Record<string, number>>({});
  const [presiderRole, setPresiderRole] = useState<PresiderRoleOption>(() => loadPresiderRole());
  const [firstHourOfDay, setFirstHourOfDay] = useState<FirstHourOfDay>(() => loadFirstHourOfDay());
  const [pendingScrollReadingId, setPendingScrollReadingId] = useState<string | null>(null);

  const handleSelectPresiderRole = (role: PresiderRoleOption) => {
    setPresiderRole(role);
    savePresiderRole(role);
  };

  const handleSelectFirstHourOfDay = (next: FirstHourOfDay) => {
    setFirstHourOfDay(next);
    saveFirstHourOfDay(next);
  };

  const handleToggleSkipInvitatory = (hour: FirstHourOfDay) => {
    const next: FirstHourOfDay =
      firstHourOfDay === hour
        ? hour === 'OFFICE_OF_READINGS'
          ? 'MORNING_PRAYER'
          : 'OFFICE_OF_READINGS'
        : hour;
    handleSelectFirstHourOfDay(next);
  };
  const [pendingScrollSectionId, setPendingScrollSectionId] = useState<string | null>(null);
  const [lectionaryResult, setLectionaryResult] = useState<LectionaryResolutionResult | null>(null);
  const [floatingBarVisible, setFloatingBarVisible] = useState(true);
  const [isFabExpanded, setIsFabExpanded] = useState(false);
  const [bookmarks, setBookmarks] = useState<LiturgicalBookmark[]>(() =>
    loadLiturgicalBookmarks()
  );
  const prevDayBranchRef = useRef<string | null>(null);
  const skipNextDayHourResetRef = useRef(false);
  const readingCanvasRef = useRef<HTMLElement | null>(null);
  const stickyHourBarRef = useRef<HTMLDivElement | null>(null);
  const hourButtonRefs = useRef<Partial<Record<LiturgicalHourType, HTMLButtonElement | null>>>({});
  const floatingBarVisibleRef = useRef(true);
  const prevFloatingScrollYRef = useRef(0);

  // Auto-hide Mobile/Tablet Floating Action Bar on downward scroll and reveal on upward scroll / top / bottom
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let rafId: number | null = null;
    prevFloatingScrollYRef.current = window.scrollY;

    const evaluateVisibility = () => {
      rafId = null;
      const currentScrollY = window.scrollY;
      const prevScrollY = prevFloatingScrollYRef.current;
      const nextVisible = computeFloatingToolbarVisibility({
        scrollY: currentScrollY,
        prevScrollY,
        viewportHeight: window.innerHeight,
        scrollHeight: document.documentElement.scrollHeight,
        wasVisible: floatingBarVisibleRef.current,
      });

      if (
        nextVisible !== floatingBarVisibleRef.current ||
        currentScrollY <= DEFAULT_FLOATING_TOOLBAR_HIDE_AFTER_Y ||
        Math.abs(currentScrollY - prevScrollY) > DEFAULT_FLOATING_TOOLBAR_MIN_DELTA_Y
      ) {
        prevFloatingScrollYRef.current = currentScrollY;
      }

      if (nextVisible !== floatingBarVisibleRef.current) {
        floatingBarVisibleRef.current = nextVisible;
        setFloatingBarVisible(nextVisible);
      }
    };

    const onScroll = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(evaluateVisibility);
    };

    evaluateVisibility();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, []);

  const bookmarkedIdSet = useMemo(
    () => new Set(bookmarks.map((item) => item.id)),
    [bookmarks]
  );

  const handleTogglePassageBookmark = (draft: LiturgicalBookmarkDraft) => {
    setBookmarks((prev) => {
      const { bookmarks: next } = toggleLiturgicalBookmark(prev, draft);
      saveLiturgicalBookmarks(next);
      return next;
    });
  };

  const handleRemoveBookmark = (id: string) => {
    setBookmarks((prev) => {
      const next = removeLiturgicalBookmark(prev, id);
      saveLiturgicalBookmarks(next);
      return next;
    });
  };

  const handleUpdateBookmarkNote = (id: string, note: string) => {
    setBookmarks((prev) => {
      const next = updateBookmarkNote(prev, id, note);
      saveLiturgicalBookmarks(next);
      return next;
    });
  };

  const handleClearAllBookmarks = () => {
    setBookmarks([]);
    saveLiturgicalBookmarks([]);
  };

  useEffect(() => {
    let active = true;
    loadVincentianMissal()
      .then((data) => {
        if (active) setMissalArchive(data);
      })
      .catch(() => {
        if (active) setMissalArchive(null);
      });
    return () => {
      active = false;
    };
  }, [dataSyncNonce]);

  const lastLiveSlotRef = useRef<{ dateISO: string; hour: LiturgicalHourType } | null>(null);
  const simulationEnabledRef = useRef(simulation.enabled);
  simulationEnabledRef.current = simulation.enabled;
  const pinnedRouteHourRef = useRef<LiturgicalHourType | null>(routeLiturgyState?.hour ?? null);
  pinnedRouteHourRef.current = routeLiturgyState?.hour ?? null;
  const studioTimezoneRef = useRef(studioEffectiveTimezone);
  studioTimezoneRef.current = studioEffectiveTimezone;
  const prevStudioTimezoneRef = useRef(studioEffectiveTimezone);

  // Instant sync of clock, liturgical date (including across midnight), and active hour when timezone changes
  useEffect(() => {
    if (prevStudioTimezoneRef.current === studioEffectiveTimezone) return;
    prevStudioTimezoneRef.current = studioEffectiveTimezone;
    const freshNow = new Date();
    setNowInstant(freshNow);
    const snap = getLocalClockSnapshot(freshNow, studioEffectiveTimezone);
    lastLiveSlotRef.current = { dateISO: snap.localDateISO, hour: snap.detectedHour };
    if (!simulationEnabledRef.current) {
      setManualHourOverride(null);
    }
  }, [studioEffectiveTimezone]);

  // Real-time local clock & liturgical hour boundary detection on focus / tab return / 20s tick
  useEffect(() => {
    const syncClock = (isTabReturn = false) => {
      const freshNow = new Date();
      const activeTz = studioTimezoneRef.current;
      setNowInstant(freshNow);

      const snap = getLocalClockSnapshot(freshNow, activeTz);
      const prev = lastLiveSlotRef.current;
      const slotCrossed =
        prev !== null && (prev.dateISO !== snap.localDateISO || prev.hour !== snap.detectedHour);
      lastLiveSlotRef.current = { dateISO: snap.localDateISO, hour: snap.detectedHour };

      if (!simulationEnabledRef.current) {
        // When returning to the browser tab or crossing a real-time liturgical hour boundary,
        // automatically resync to the current real-time hour unless an explicit URL hour is pinned
        // during the same slot.
        if (slotCrossed || (isTabReturn && !pinnedRouteHourRef.current)) {
          setManualHourOverride(null);
        }
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        syncClock(true);
      }
    };
    const onWindowFocus = () => {
      syncClock(true);
    };
    const onIntervalTick = () => {
      syncClock(false);
    };

    syncClock(false);
    const interval = window.setInterval(onIntervalTick, 20000);
    window.addEventListener('focus', onWindowFocus);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', onWindowFocus);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  const effectiveTimezone = simulation.enabled ? simulation.ianaTimezone : studioEffectiveTimezone;
  const simulationDateInvalid =
    simulation.enabled && !isValidLocalDateISO(simulation.dateISO);

  const effectiveInstant = useMemo(() => {
    if (simulation.enabled) {
      if (!isValidLocalDateISO(simulation.dateISO)) {
        return nowInstant;
      }
      try {
        return buildInstantForLocalDateTime(
          simulation.dateISO,
          simulation.timeHHMM,
          simulation.ianaTimezone
        );
      } catch {
        return nowInstant;
      }
    }
    return nowInstant;
  }, [simulation, nowInstant]);

  const dayResolution = useMemo(() => {
    return resolveLiturgicalDaySafe({
      instant: effectiveInstant,
      ianaTimezone: effectiveTimezone,
      branchCode: prefs.branchCode,
      celebrations: cms.celebrations,
      branchOverrides: cms.overrides,
      ranks: cms.ranks,
      languageCode: prefs.primaryLanguage,
    });
  }, [
    effectiveInstant,
    effectiveTimezone,
    prefs.branchCode,
    prefs.primaryLanguage,
    cms.celebrations,
    cms.overrides,
    cms.ranks,
  ]);

  const resolvedDay = dayResolution.day;
  const hasDayResolutionFallback = dayResolution.usedFallback || simulationDateInvalid;
  const dayResolutionFallbackMessage =
    dayResolution.error ??
    (simulationDateInvalid
      ? uiLabel(prefs.primaryLanguage, 'calendarSimulatedDateInvalid', {
          date: simulation.dateISO,
        })
      : null);

  // Reset selected option when day, branch, First Vespers state, or default option changes (without wiping deep-linked or bookmarked hour)
  const defaultOptionId =
    resolvedDay.availableOptions.find(
      (o) => o.celebrationId === resolvedDay.primaryCelebration.id
    )?.optionId ??
    resolvedDay.availableOptions[0]?.optionId ??
    null;
  useEffect(() => {
    setSelectedOptionId(defaultOptionId);
    const dayBranchKey = `${resolvedDay.localDateISO}|${prefs.branchCode}`;
    if (prevDayBranchRef.current !== null && prevDayBranchRef.current !== dayBranchKey) {
      if (skipNextDayHourResetRef.current) {
        skipNextDayHourResetRef.current = false;
      } else {
        setManualHourOverride(null);
      }
    }
    prevDayBranchRef.current = dayBranchKey;
  }, [
    resolvedDay.localDateISO,
    prefs.branchCode,
    resolvedDay.availableOptions.length,
    defaultOptionId,
    resolvedDay.isFirstVespersActive,
  ]);

  // Sync nested pathname changes (e.g. browser Back/Forward, Logo home reset, or direct /phung-vu/:date/:hour)
  useEffect(() => {
    if (!routeLiturgyState) return;
    setActiveSubModule(routeLiturgyState.subModule);
    setManualHourOverride(routeLiturgyState.hour);
    if (routeLiturgyState.subModule === 'MISSAL') {
      setSelectedMissalSaintSlug(routeLiturgyState.missalSaintSlug ?? null);
    }
    if (!routeLiturgyState.hour) {
      setNowInstant(new Date());
    }
  }, [routeLiturgyState]);

  // Honor shared deep-link & notification requests
  useEffect(() => {
    if (!deepLinkRequest) return;
    const { target } = deepLinkRequest;
    if (target.kind === 'MASS') {
      setActiveSubModule('MASS');
      if (target.mode) {
        setMassReadingMode(target.mode);
      }
      setPendingScrollReadingId(target.readingId ?? null);
    } else if (target.kind === 'HOUR') {
      setActiveSubModule('HOURS');
      setManualHourOverride(target.hour);
      skipNextDayHourResetRef.current = true;
      if (target.invitatoryPsalm) {
        setInvitatoryPsalm(target.invitatoryPsalm);
      }
      if (target.complineHymn) {
        setComplineHymnOverride(target.complineHymn);
      }
      setPendingScrollSectionId(target.sectionId ?? null);
    }
  }, [deepLinkRequest]);

  const handleOpenBookmark = (bookmark: LiturgicalBookmark) => {
    const targetDateISO = bookmark.dateISO || resolvedDay.localDateISO;
    if (bookmark.dateISO && bookmark.dateISO !== resolvedDay.localDateISO && onJumpToDateISO) {
      skipNextDayHourResetRef.current = true;
      onJumpToDateISO(bookmark.dateISO);
    }
    if (bookmark.kind === 'MASS') {
      setActiveSubModule('MASS');
      if (bookmark.massMode) {
        setMassReadingMode(bookmark.massMode);
      }
      setPendingScrollReadingId(bookmark.readingId ?? null);
      onLiturgyUrlSync?.({
        dateISO: targetDateISO,
        subModule: 'MASS',
        hour: null,
        mode: 'push',
      });
    } else {
      const targetHour = bookmark.hour ?? currentHour;
      setActiveSubModule('HOURS');
      if (bookmark.hour) {
        setManualHourOverride(bookmark.hour);
      }
      if (bookmark.invitatoryPsalm) {
        setInvitatoryPsalm(bookmark.invitatoryPsalm);
      }
      if (bookmark.complineHymn) {
        setComplineHymnOverride(bookmark.complineHymn);
      }
      setPendingScrollSectionId(bookmark.sectionId ?? null);
      onLiturgyUrlSync?.({
        dateISO: targetDateISO,
        subModule: 'HOURS',
        hour: targetHour,
        mode: 'push',
      });
    }
  };

  const activeOption: InDayLiturgicalOption | null = useMemo(() => {
    if (!selectedOptionId) return null;
    return resolvedDay.availableOptions.find((o) => o.optionId === selectedOptionId) ?? null;
  }, [resolvedDay.availableOptions, selectedOptionId]);

  const isCommemorationActive = Boolean(activeOption?.isCommemoration);

  const showFirstVespersTab =
    resolvedDay.isFirstVespersActive || Boolean(resolvedDay.hasFirstVespersEve);

  const visibleHourTabs = useMemo(() => {
    return HOUR_TABS.filter((tab) => {
      if (tab.id === 'EVENING_PRAYER_1') return showFirstVespersTab;
      if (tab.id === 'EVENING_PRAYER_2') return !showFirstVespersTab;
      return true;
    });
  }, [showFirstVespersTab]);

  const rawSelectedHour: LiturgicalHourType = manualHourOverride ?? resolvedDay.activeHour;
  const currentHour: LiturgicalHourType =
    rawSelectedHour === 'EVENING_PRAYER_2' && showFirstVespersTab
      ? 'EVENING_PRAYER_1'
      : rawSelectedHour === 'EVENING_PRAYER_1' && !showFirstVespersTab
        ? 'EVENING_PRAYER_2'
        : rawSelectedHour;

  const isViewingFirstVespers =
    activeSubModule === 'HOURS' &&
    currentHour === 'EVENING_PRAYER_1' &&
    Boolean(resolvedDay.firstVespersContext);

  const isViewingVigilNightPrayer =
    activeSubModule === 'HOURS' &&
    currentHour === 'NIGHT_PRAYER' &&
    Boolean(resolvedDay.firstVespersContext) &&
    (resolvedDay.firstVespersContext!.celebration.rankCode.includes('SOLEMNITY') ||
      resolvedDay.firstVespersContext!.celebration.rankCode === 'FEAST_LORD');

  const isViewingTodayOwnHourOnEve =
    activeSubModule === 'HOURS' &&
    currentHour !== 'EVENING_PRAYER_1' &&
    currentHour !== 'NIGHT_PRAYER' &&
    resolvedDay.isFirstVespersActive &&
    Boolean(resolvedDay.todayOwnContext);

  const effectivePsalterWeek: 1 | 2 | 3 | 4 = isViewingFirstVespers
    ? resolvedDay.firstVespersContext!.psalterWeek
    : isViewingTodayOwnHourOnEve
      ? resolvedDay.todayOwnContext!.psalterWeek
      : resolvedDay.psalterWeek;

  const effectiveSeason =
    isViewingFirstVespers || isViewingVigilNightPrayer
      ? resolvedDay.firstVespersContext!.season
      : isViewingTodayOwnHourOnEve
        ? resolvedDay.todayOwnContext!.season
        : resolvedDay.season;

  const effectiveSeasonWeek =
    isViewingFirstVespers || isViewingVigilNightPrayer
      ? resolvedDay.firstVespersContext!.seasonWeek
      : isViewingTodayOwnHourOnEve
        ? resolvedDay.todayOwnContext!.seasonWeek
        : resolvedDay.seasonWeek;

  const effectiveDateISOForHour = isViewingFirstVespers
    ? resolvedDay.firstVespersContext!.localDateISO
    : resolvedDay.localDateISO;

  const displayedCelebration = useMemo(() => {
    if ((isViewingFirstVespers || isViewingVigilNightPrayer) && resolvedDay.firstVespersContext) {
      const fv = resolvedDay.firstVespersContext;
      return {
        slug: fv.celebration.slug,
        title: fv.celebration.title,
        subtitle: fv.celebration.subtitle,
        rankCode: fv.celebration.rankCode,
        rankLabel: fv.celebration.rankLabel,
        color: fv.celebration.color,
        linkedSaintIds: fv.celebration.linkedSaintIds,
        sourceMonth: fv.sourceMonth,
        sourceDay: fv.sourceDay,
      };
    }
    if (isViewingTodayOwnHourOnEve && !activeOption && resolvedDay.todayOwnContext) {
      const own = resolvedDay.todayOwnContext;
      return {
        slug: own.celebration.slug,
        title: own.celebration.title,
        subtitle: own.celebration.subtitle,
        rankCode: own.celebration.rankCode,
        rankLabel: own.celebration.rankLabel,
        color: own.celebration.color,
        linkedSaintIds: own.celebration.linkedSaintIds,
        sourceMonth: own.sourceMonth,
        sourceDay: own.sourceDay,
      };
    }
    if (activeOption?.isCommemoration) {
      return {
        slug: resolvedDay.primaryCelebration.slug,
        title: resolvedDay.primaryCelebration.title,
        subtitle: uiLabel(prefs.primaryLanguage, 'commemorationSubtitle', {
          title: activeOption.title,
        }),
        rankCode: resolvedDay.primaryCelebration.rankCode,
        rankLabel: resolvedDay.primaryCelebration.rankLabel,
        color: resolvedDay.primaryCelebration.color,
        linkedSaintIds: activeOption.linkedSaintIds,
        sourceMonth: activeOption.sourceMonth,
        sourceDay: activeOption.sourceDay,
      };
    }
    if (activeOption) {
      return {
        slug: activeOption.celebrationSlug,
        title: activeOption.title,
        subtitle: activeOption.subtitle,
        rankCode: activeOption.rankCode,
        rankLabel: activeOption.rankLabel,
        color: activeOption.liturgicalColor,
        linkedSaintIds: activeOption.linkedSaintIds,
        sourceMonth: activeOption.sourceMonth,
        sourceDay: activeOption.sourceDay,
      };
    }
    return {
      slug: resolvedDay.primaryCelebration.slug,
      title: resolvedDay.primaryCelebration.title,
      subtitle: resolvedDay.primaryCelebration.subtitle,
      rankCode: resolvedDay.primaryCelebration.rankCode,
      rankLabel: resolvedDay.primaryCelebration.rankLabel,
      color: resolvedDay.primaryCelebration.color,
      linkedSaintIds: resolvedDay.primaryCelebration.linkedSaintIds,
      sourceMonth: resolvedDay.sourceMonth,
      sourceDay: resolvedDay.sourceDay,
    };
  }, [
    isViewingFirstVespers,
    isViewingTodayOwnHourOnEve,
    resolvedDay.firstVespersContext,
    resolvedDay.todayOwnContext,
    activeOption,
    prefs.primaryLanguage,
    resolvedDay.primaryCelebration,
    resolvedDay.sourceMonth,
    resolvedDay.sourceDay,
  ]);

  // Sync dynamic liturgical accent color with active celebration
  useEffect(() => {
    setDayLiturgicalColor(displayedCelebration.color);
  }, [displayedCelebration.color, setDayLiturgicalColor]);

  // Background refresh 7-day offline pack when branch or primary language changes
  useEffect(() => {
    void refreshSevenDayCache(prefs.branchCode, prefs.primaryLanguage);
  }, [prefs.branchCode, prefs.primaryLanguage, refreshSevenDayCache]);

  const currentBranch = useMemo(() => {
    const branchesList = Array.isArray(cms.branches) ? cms.branches : [];
    return branchesList.find((b) => b.code === prefs.branchCode) ?? branchesList[0];
  }, [cms.branches, prefs.branchCode]);

  const lang = prefs.primaryLanguage;

  const branchName =
    pickLocalized(currentBranch?.translations, lang)?.shortName ?? prefs.branchCode;

  // Keep the active Hour tab centered horizontally in the sticky scroll strip
  useEffect(() => {
    if (activeSubModule !== 'HOURS') return;
    const activeBtn = hourButtonRefs.current[currentHour];
    if (activeBtn && typeof activeBtn.scrollIntoView === 'function') {
      activeBtn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [currentHour, activeSubModule]);

  const scrollToReadingCanvasStart = (behavior: ScrollBehavior = 'smooth', forceScroll = false) => {
    if (typeof window === 'undefined' || !readingCanvasRef.current) return;
    const width = window.innerWidth;
    const headerHeightPx = distractionFree
      ? 0
      : width >= DESKTOP_BREAKPOINT_PX
        ? DESKTOP_HEADER_HEIGHT_PX
        : MOBILE_HEADER_HEIGHT_PX;
    const stickyBarHeightPx =
      !distractionFree && activeSubModule === 'HOURS'
        ? stickyHourBarRef.current?.getBoundingClientRect().height ?? 62
        : 0;
    const rect = readingCanvasRef.current.getBoundingClientRect();
    const targetTop = computeReadingCanvasScrollTop({
      elementTopInViewport: rect.top,
      currentScrollY: window.scrollY,
      headerHeightPx,
      stickyBarHeightPx,
      breathingGapPx: 10,
    });
    if (
      forceScroll ||
      shouldScrollToCanvasOnHourChange({
        currentScrollY: window.scrollY,
        targetScrollTop: targetTop,
        viewportWidth: width,
      })
    ) {
      window.scrollTo({ top: targetTop, behavior });
    }
  };

  const handleExplicitDateChange = (nextISO: string) => {
    if (!onJumpToDateISO || !isValidLocalDateISO(nextISO)) return;
    onJumpToDateISO(nextISO);
    let targetHour: LiturgicalHourType | null = null;
    if (activeSubModule === 'HOURS') {
      const tz = studioEffectiveTimezone;
      const todaySnap = getLocalClockSnapshot(new Date(), tz);
      if (nextISO === todaySnap.localDateISO) {
        const { day: liveToday } = resolveLiturgicalDaySafe({
          instant: new Date(),
          ianaTimezone: tz,
          branchCode: prefs.branchCode,
          celebrations: cms.celebrations,
          branchOverrides: cms.overrides,
          ranks: cms.ranks,
          languageCode: prefs.primaryLanguage,
        });
        targetHour = liveToday.activeHour;
      } else {
        targetHour = 'MORNING_PRAYER';
      }
    }
    onLiturgyUrlSync?.({
      dateISO: nextISO,
      subModule: activeSubModule,
      hour: targetHour,
      missalSaintSlug: activeSubModule === 'MISSAL' ? selectedMissalSaintSlug : null,
      mode: 'push',
    });
  };

  const handleSelectHour = (hourId: LiturgicalHourType) => {
    setManualHourOverride(hourId);
    onLiturgyUrlSync?.({
      dateISO: resolvedDay.localDateISO,
      subModule: 'HOURS',
      hour: hourId,
      mode: 'push',
    });
    if (typeof window !== 'undefined') {
      window.requestAnimationFrame(() => {
        scrollToReadingCanvasStart('smooth', false);
      });
    }
  };

  const handleSelectSubModule = (nextSubModule: LiturgySubModule) => {
    if (nextSubModule === activeSubModule) return;
    setActiveSubModule(nextSubModule);
    onLiturgyUrlSync?.({
      dateISO: resolvedDay.localDateISO,
      subModule: nextSubModule,
      hour: nextSubModule === 'HOURS' ? currentHour : null,
      missalSaintSlug: nextSubModule === 'MISSAL' ? selectedMissalSaintSlug : null,
      mode: 'push',
    });
  };

  const handleJumpToTodayLive = () => {
    const freshNow = new Date();
    setNowInstant(freshNow);
    const snap = getLocalClockSnapshot(freshNow, studioEffectiveTimezone);
    lastLiveSlotRef.current = { dateISO: snap.localDateISO, hour: snap.detectedHour };
    setActiveSubModule('HOURS');
    setManualHourOverride(null);
    onResetSimulation();
  };

  const handleSelectMissalSaintSlug = (slug: string | null) => {
    setSelectedMissalSaintSlug(slug);
    onLiturgyUrlSync?.({
      dateISO: resolvedDay.localDateISO,
      subModule: 'MISSAL',
      hour: null,
      missalSaintSlug: slug,
    });
  };

  const verbatimRequestKey = useMemo(
    () =>
      [
        resolvedDay.localDateISO,
        currentHour,
        displayedCelebration.slug ?? '',
        displayedCelebration.rankCode ?? '',
        displayedCelebration.sourceMonth ?? '',
        displayedCelebration.sourceDay ?? '',
        activeOption?.optionType ?? '',
        String(Boolean(activeOption?.isCommemoration)),
        activeOption?.isCommemoration ? activeOption.celebrationSlug : '',
        String(resolvedDay.isFirstVespersActive),
        prefs.branchCode,
        String(dataSyncNonce),
        String(verbatimRetryNonce),
      ].join('|'),
    [
      resolvedDay.localDateISO,
      resolvedDay.isFirstVespersActive,
      currentHour,
      displayedCelebration.slug,
      displayedCelebration.rankCode,
      displayedCelebration.sourceMonth,
      displayedCelebration.sourceDay,
      activeOption?.optionType,
      activeOption?.isCommemoration,
      activeOption?.celebrationSlug,
      prefs.branchCode,
      dataSyncNonce,
      verbatimRetryNonce,
    ]
  );

  // Monotonic sequence counters prevent stale async VI/EN responses from overwriting newer language/branch switches
  const viRequestSeqRef = useRef(0);
  const enRequestSeqRef = useRef(0);

  // Load verbatim Vietnamese Liturgy of the Hours from the KPV JSON book with request-key isolation
  useEffect(() => {
    let active = true;
    const reqSeq = ++viRequestSeqRef.current;
    const isSeasonalOption = isViewingFirstVespers
      ? displayedCelebration.slug === 'seasonal-default'
      : Boolean(activeOption?.isCommemoration) ||
        activeOption?.optionType === 'SEASONAL_WEEKDAY' ||
        displayedCelebration.slug === 'seasonal-default';

    setVerbatimPdfState((prev) =>
      prev.key === verbatimRequestKey
        ? { ...prev, loading: true, error: null }
        : { key: verbatimRequestKey, data: null, loading: true, error: null }
    );

    resolveVerbatimPdfHourSections({
      resolvedDay,
      activeHour: currentHour,
      displayedSlug: displayedCelebration.slug,
      displayedTitle: displayedCelebration.title,
      displayedRankCode: displayedCelebration.rankCode,
      isSeasonalOption,
      isCommemorationOption: !isViewingFirstVespers && Boolean(activeOption?.isCommemoration),
      commemorationSlug:
        !isViewingFirstVespers && activeOption?.isCommemoration
          ? activeOption.celebrationSlug
          : undefined,
      commemorationTitle:
        !isViewingFirstVespers && activeOption?.isCommemoration ? activeOption.title : undefined,
      sourceMonth: displayedCelebration.sourceMonth,
      sourceDay: displayedCelebration.sourceDay,
    })
      .then((result) => {
        if (active && viRequestSeqRef.current === reqSeq) {
          setVerbatimPdfState({
            key: verbatimRequestKey,
            data: result,
            loading: false,
            error: null,
          });
        }
      })
      .catch((err) => {
        if (active && viRequestSeqRef.current === reqSeq) {
          setVerbatimPdfState({
            key: verbatimRequestKey,
            data: null,
            loading: false,
            error: err instanceof Error ? err.message : String(err),
          });
        }
      });

    return () => {
      active = false;
    };
  }, [
    verbatimRequestKey,
    resolvedDay,
    currentHour,
    displayedCelebration.slug,
    displayedCelebration.title,
    displayedCelebration.rankCode,
    displayedCelebration.sourceMonth,
    displayedCelebration.sourceDay,
    activeOption?.optionType,
    activeOption?.isCommemoration,
    activeOption?.celebrationSlug,
    activeOption?.title,
    isViewingFirstVespers,
  ]);

  const needsEnglishKpv = shouldLoadEnglishKpvForLang(
    lang,
    prefs.bilingualEnabled,
    prefs.secondaryLanguage
  );

  // Parallel English Liturgy of the Hours loader from `/data/kpv-book-en/` (separate cache; never alters VI)
  useEffect(() => {
    const reqSeq = ++enRequestSeqRef.current;
    if (!needsEnglishKpv) {
      return;
    }
    let active = true;
    const isSeasonalOption = isViewingFirstVespers
      ? displayedCelebration.slug === 'seasonal-default'
      : Boolean(activeOption?.isCommemoration) ||
        activeOption?.optionType === 'SEASONAL_WEEKDAY' ||
        displayedCelebration.slug === 'seasonal-default';

    setEnglishPdfState((prev) =>
      prev.key === verbatimRequestKey
        ? { ...prev, loading: true, error: null }
        : { key: verbatimRequestKey, data: null, loading: true, error: null }
    );

    resolveEnglishKpvHourSections({
      resolvedDay,
      activeHour: currentHour,
      branchCode: prefs.branchCode,
      languageCode: lang,
      displayedSlug: displayedCelebration.slug,
      displayedTitle: displayedCelebration.title,
      displayedRankCode: displayedCelebration.rankCode,
      isSeasonalOption,
      isCommemorationOption: !isViewingFirstVespers && Boolean(activeOption?.isCommemoration),
      commemorationSlug:
        !isViewingFirstVespers && activeOption?.isCommemoration
          ? activeOption.celebrationSlug
          : undefined,
      commemorationTitle:
        !isViewingFirstVespers && activeOption?.isCommemoration ? activeOption.title : undefined,
      sourceMonth: displayedCelebration.sourceMonth,
      sourceDay: displayedCelebration.sourceDay,
    })
      .then((result) => {
        if (active && enRequestSeqRef.current === reqSeq) {
          setEnglishPdfState({
            key: verbatimRequestKey,
            data: result,
            loading: false,
            error: null,
          });
        }
      })
      .catch((err) => {
        if (active && enRequestSeqRef.current === reqSeq) {
          setEnglishPdfState({
            key: verbatimRequestKey,
            data: null,
            loading: false,
            error: err instanceof Error ? err.message : String(err),
          });
        }
      });

    return () => {
      active = false;
    };
  }, [
    needsEnglishKpv,
    lang,
    verbatimRequestKey,
    resolvedDay,
    currentHour,
    displayedCelebration.slug,
    displayedCelebration.title,
    displayedCelebration.rankCode,
    displayedCelebration.sourceMonth,
    displayedCelebration.sourceDay,
    activeOption?.optionType,
    activeOption?.isCommemoration,
    activeOption?.celebrationSlug,
    activeOption?.title,
    isViewingFirstVespers,
  ]);

  useEffect(() => {
    setSelectedCollectVariants({});
  }, [verbatimRequestKey]);

  // Only consume verbatimPdfHour when it strictly matches the active day/hour/option request key
  const verbatimPdfHour =
    verbatimPdfState.key === verbatimRequestKey ? verbatimPdfState.data : null;
  const isVerbatimHourLoading =
    verbatimPdfState.key !== verbatimRequestKey || verbatimPdfState.loading;
  const verbatimHourError =
    verbatimPdfState.key === verbatimRequestKey ? verbatimPdfState.error : null;

  const englishPdfHour =
    needsEnglishKpv && englishPdfState.key === verbatimRequestKey ? englishPdfState.data : null;
  const isEnglishHourLoading =
    needsEnglishKpv && (englishPdfState.key !== verbatimRequestKey || englishPdfState.loading);
  const hasEnglishKpvHour = Boolean(englishPdfHour && englishPdfHour.sections.length > 0);

  // Check if an Admin explicitly authored a Psalter Week/Weekday/Season hour override in CMS
  const customPsalterHourSections = useMemo(() => {
    const dow = parseLocalDateParts(effectiveDateISOForHour).dayOfWeek;
    const psalterKey = buildPsalterHourKey({
      psalterWeek: effectivePsalterWeek,
      dayOfWeek: dow,
      season: effectiveSeason,
    });
    const psalterBundle = cms.hoursContent?.[psalterKey];
    const lookupHour: LiturgicalHourType =
      currentHour === 'EVENING_PRAYER_1' && !psalterBundle?.[currentHour]
        ? 'EVENING_PRAYER_2'
        : currentHour;
    const candidate = psalterBundle?.[lookupHour];
    return Array.isArray(candidate) ? candidate : null;
  }, [cms.hoursContent, effectiveDateISOForHour, effectivePsalterWeek, effectiveSeason, currentHour]);

  // Check if CMS has genuine localized sections authored for this specific day/celebration in `lang`.
  // Branch isolation: When user selects DIOCESAN / General Roman Calendar, never apply CM & DC
  // congregation-only proper overrides (e.g. 09-27 St. Vincent de Paul).
  const cmsProperOverrideSections: HourSectionItem[] | undefined = useMemo(() => {
    const properBundle = cms.hoursContent?.[displayedCelebration.slug];
    if (!properBundle) return undefined;
    if (prefs.branchCode === 'DIOCESAN') {
      const isCongregationProper =
        displayedCelebration.slug === 'st-vincent-de-paul' ||
        Object.values(properBundle).some(
          (secs) =>
            Array.isArray(secs) &&
            secs.some((s) => /Kinh\s+Riêng\s+Tu\s+Hội/i.test(s?.citation ?? ''))
        );
      if (isCongregationProper) {
        return undefined;
      }
    }
    const lookupHour: LiturgicalHourType =
      currentHour === 'EVENING_PRAYER_1' && !properBundle[currentHour]
        ? 'EVENING_PRAYER_2'
        : currentHour;
    const candidate = properBundle[lookupHour];
    return Array.isArray(candidate) ? candidate : undefined;
  }, [cms.hoursContent, displayedCelebration.slug, currentHour, prefs.branchCode]);

  // Only treat CMS proper overrides as a full standalone hour replacement when >= 4 localized
  // sections exist; partial 1-section proper snippets (like `svp-mp-1`) must NEVER collapse a
  // complete English KPV hour from `/data/kpv-book-en/`.
  const hasFullLocalizedCmsProperOverride = useMemo(() => {
    if (!cmsProperOverrideSections || cmsProperOverrideSections.length < 4) return false;
    const localizedCount = cmsProperOverrideSections.filter(
      (sec) => Array.isArray(sec.blocksByLang?.[lang]) && sec.blocksByLang[lang].length > 0
    ).length;
    return localizedCount >= 4;
  }, [cmsProperOverrideSections, lang]);

  // Resolve sections for the selected liturgical hour (Verbatim KPV for Vietnamese,
  // parallel English Liturgy of the Hours from `/data/kpv-book-en/`, and truthful fallback
  // when non-VI languages do not have genuine localized texts for this day — NEVER swap in fake Psalm 63!)
  const cmsHourSections: HourSectionItem[] = useMemo(() => {
    if (customPsalterHourSections && customPsalterHourSections.length > 0) {
      return customPsalterHourSections;
    }
    if (cmsProperOverrideSections && cmsProperOverrideSections.length > 0) {
      return cmsProperOverrideSections;
    }
    return [];
  }, [customPsalterHourSections, cmsProperOverrideSections]);

  const showHourLoadingSkeleton =
    ((lang === 'vi' && isVerbatimHourLoading && !verbatimPdfHour) ||
      (lang !== 'vi' && isEnglishHourLoading && !hasEnglishKpvHour) ||
      (lang !== 'vi' && !hasEnglishKpvHour && isVerbatimHourLoading && !verbatimPdfHour)) &&
    !customPsalterHourSections?.length &&
    !hasFullLocalizedCmsProperOverride;

  const lohSelection = useMemo(
    () =>
      selectLohHourSectionsForLanguage({
        lang,
        bilingualEnabled: prefs.bilingualEnabled,
        secondaryLanguage: prefs.secondaryLanguage,
        customPsalterHourSections,
        cmsProperOverrideSections,
        hasFullLocalizedCmsProperOverride,
        verbatimViSections: verbatimPdfHour?.sections ?? null,
        englishSections: englishPdfHour?.sections ?? null,
        isEnglishHourLoading,
        showHourLoadingSkeleton,
        cmsFallbackSections: cmsHourSections,
      }),
    [
      lang,
      prefs.bilingualEnabled,
      prefs.secondaryLanguage,
      customPsalterHourSections,
      cmsProperOverrideSections,
      hasFullLocalizedCmsProperOverride,
      verbatimPdfHour,
      englishPdfHour,
      isEnglishHourLoading,
      showHourLoadingSkeleton,
      cmsHourSections,
    ]
  );

  const hourSections: HourSectionItem[] = lohSelection.sections;
  const isShowingEnglishFallbackForOtherLang = lohSelection.isEnglishFallbackForOtherLang;
  const isShowingVietnameseFallbackForNonVi = lohSelection.isVietnameseFallbackForNonVi;

  // 4-Layer Slot-Based Liturgical Inheritance Resolver (Layer 4 Vincentian -> Layer 3 General Church -> Common Buffer -> Layer 2 Season -> Layer 1 Psalter Base)
  const slotInheritanceResult = useMemo(() => {
    const overridesBundle = cms.hourSlotOverrides ?? {};
    const hasAnyCmsOverrides = Object.keys(overridesBundle).length > 0;
    const isOfficeOfReadings = currentHour === 'OFFICE_OF_READINGS';

    if (!hasAnyCmsOverrides && !isOfficeOfReadings) {
      return {
        sections: hourSections,
        preferredInvitatoryPsalmId: undefined as InvitatoryPsalmId | undefined,
      };
    }

    const dow = parseLocalDateParts(effectiveDateISOForHour).dayOfWeek;
    const seasonLayerCode = normalizeSeasonLayerCode(effectiveSeason);
    const psalterKey = makePsalterLayerKey(effectivePsalterWeek, dow);
    const seasonKey = makeSeasonLayerKey(seasonLayerCode);

    const pickHourSlots = (layerKey: string): HourSlotsOverrideMap | undefined => {
      const layer = overridesBundle[layerKey];
      if (!layer) return undefined;
      return (
        layer[currentHour] ??
        (currentHour === 'EVENING_PRAYER_1' ? layer.EVENING_PRAYER_2 : undefined)
      );
    };

    const isFeastDay = displayedCelebration.slug !== 'seasonal-default';
    const celebrationRecord = isFeastDay
      ? cms.celebrations.find((c) => c.slug === displayedCelebration.slug)
      : undefined;
    const isVincentianSelected =
      isFeastDay &&
      prefs.branchCode !== 'DIOCESAN' &&
      (activeOption?.optionType === 'PROPER_CONGREGATION' ||
        celebrationRecord?.calendarScope === 'VINCENTIAN_FAMILY' ||
        celebrationRecord?.calendarScope === 'BRANCH_SPECIFIC');

    const layersTopToBottom: InheritanceLayerInput[] = [];

    if (isVincentianSelected) {
      const vKey = makeVincentianLayerKey(displayedCelebration.slug);
      layersTopToBottom.push({
        kind: 'VINCENTIAN_FEAST',
        layerKey: vKey,
        labelVi: displayedCelebration.title,
        cmsSlots: pickHourSlots(vKey),
      });
    }

    if (isFeastDay) {
      const fKey = makeFeastLayerKey(displayedCelebration.slug);
      layersTopToBottom.push({
        kind: 'GENERAL_FEAST',
        layerKey: fKey,
        labelVi: displayedCelebration.title,
        cmsSlots: pickHourSlots(fKey),
      });

      const commonCode =
        cms.celebrationCommonRefs?.[displayedCelebration.slug] ??
        inferDefaultCommonOfSaints(celebrationRecord, cms.saints);
      if (commonCode) {
        const cKey = makeCommonLayerKey(commonCode);
        layersTopToBottom.push({
          kind: 'COMMON_OF_SAINTS',
          layerKey: cKey,
          labelVi: COMMON_OF_SAINTS_LABEL_MAP[commonCode],
          cmsSlots: pickHourSlots(cKey),
        });
      }
    }

    layersTopToBottom.push({
      kind: 'SEASONAL',
      layerKey: seasonKey,
      labelVi: `Phần Riêng ${getSeasonLayerLabelVi(seasonLayerCode)}`,
      cmsSlots: pickHourSlots(seasonKey),
    });

    layersTopToBottom.push({
      kind: 'PSALTER_BASE',
      layerKey: psalterKey,
      labelVi: `Ca vịnh ${PSALTER_WEEK_ROMAN[effectivePsalterWeek]} · ${DAY_OF_WEEK_LABELS_VI[dow]}`,
      cmsSlots: pickHourSlots(psalterKey),
    });

    const cmsActiveSlotIds = new Set<LiturgicalSlotId>();
    for (const layer of layersTopToBottom) {
      if (!layer.cmsSlots) continue;
      for (const slotKey of Object.keys(layer.cmsSlots) as LiturgicalSlotId[]) {
        cmsActiveSlotIds.add(slotKey);
      }
    }

    if (cmsActiveSlotIds.size === 0 && !isOfficeOfReadings) {
      return {
        sections: hourSections,
        preferredInvitatoryPsalmId: undefined as InvitatoryPsalmId | undefined,
      };
    }

    const christmasSubPeriod =
      effectiveSeason === 'CHRISTMAS'
        ? computeSeasonalContext(effectiveDateISOForHour).christmasSubPeriod
        : undefined;
    const defaultTeDeumEnabled = shouldEnableTeDeumByRubric({
      dateISO: effectiveDateISOForHour,
      rankCode: displayedCelebration.rankCode,
      season: effectiveSeason,
      dayOfWeek: dow,
      christmasSubPeriod,
    });

    const resolvedSlots = resolveHourSlotsWithInheritance({
      hourType: currentHour,
      lang,
      layersTopToBottom,
      defaultTeDeumEnabled,
    });

    return applyResolvedSlotsToHourSections({
      baseSections: hourSections,
      resolvedSlots,
      cmsActiveSlotIds,
      hourType: currentHour,
      lang,
    });
  }, [
    cms.hourSlotOverrides,
    cms.celebrationCommonRefs,
    cms.celebrations,
    cms.saints,
    hourSections,
    effectiveDateISOForHour,
    effectivePsalterWeek,
    effectiveSeason,
    displayedCelebration.slug,
    displayedCelebration.title,
    displayedCelebration.rankCode,
    activeOption?.optionType,
    currentHour,
    lang,
    prefs.branchCode,
  ]);

  const effectiveInvitatoryPsalm: InvitatoryPsalmId =
    invitatoryManualChoice ?? slotInheritanceResult.preferredInvitatoryPsalmId ?? invitatoryPsalm;

  const effectiveComplineHymn: ComplineHymnId =
    complineHymnOverride ?? (resolvedDay.season === 'EASTER' ? 'easter' : '1');
  const effectiveComplineMarian: ComplineMarianId =
    complineMarianOverride ?? getDefaultComplineMarianId(resolvedDay.season);

  const {
    sections: displayedHourSections,
    invitatoryPsalmSectionId,
    complineHymnSectionId,
    complineMarianSectionId,
    ourFatherSectionId,
    closingRiteSectionId,
  } = useMemo(() => {
    const hasVietnameseHour =
      lang === 'vi' || (prefs.bilingualEnabled && prefs.secondaryLanguage === 'vi');
    const isNightWithVi = hasVietnameseHour && currentHour === 'NIGHT_PRAYER';

    try {
      const withMidday = applyMiddaySupplementsToHourItems(
        slotInheritanceResult.sections,
        currentHour,
        effectiveSeason,
        effectiveDateISOForHour
      );
      const withInvitatory = applyFirstHourOfDayToHourItems({
        sections: withMidday,
        activeHour: currentHour,
        firstHourOfDay,
        selectedPsalmId: effectiveInvitatoryPsalm,
        season: effectiveSeason,
        invitatoryAntiphonVi: verbatimPdfHour?.invitatoryAntiphon,
        invitatoryAntiphonEn: englishPdfHour?.invitatoryAntiphon,
        hasVietnameseHour,
      });
      const withCompline = applyComplineHymnSelectionToHourItems(
        withInvitatory.sections,
        effectiveComplineHymn,
        isNightWithVi
      );
      const withMarianAndResponsory = applyComplineMarianAndResponsoryToHourItems(
        withCompline.sections,
        effectiveComplineMarian,
        isNightWithVi,
        resolvedDay.season === 'EASTER'
      );
      const realigned = realignHourSectionItemAntiphons(
        withMarianAndResponsory.sections,
        lang
      );

      // Enrich Vincentian Memorials (e.g., 10/12 Bl. Marc Antonio Durando in Early Advent)
      // AND Late Advent / Lent Commemorations (e.g., 18/12 Bl. Giulia Nemesia Valle)
      // with Office of Readings Reading II (Biography) and Proper Collect from CMS / Vincentian Missal / Heritage.
      let finalSections = realigned;
      const targetSlug =
        isCommemorationActive && activeOption
          ? activeOption.celebrationSlug
          : displayedCelebration.slug;
      const targetTitle =
        isCommemorationActive && activeOption ? activeOption.title : displayedCelebration.title;
      const targetLinkedSaintIds =
        isCommemorationActive && activeOption
          ? activeOption.linkedSaintIds
          : displayedCelebration.linkedSaintIds;
      const targetCelebrationRecord = cms.celebrations.find((c) => c.slug === targetSlug);
      const isTargetVincentianProper =
        prefs.branchCode !== 'DIOCESAN' &&
        (activeOption?.optionType === 'PROPER_CONGREGATION' ||
          isVincentianProperCelebration(targetCelebrationRecord));

      if (
        currentHour !== 'NIGHT_PRAYER' &&
        targetSlug &&
        targetSlug !== 'seasonal-default' &&
        (isCommemorationActive || isTargetVincentianProper) &&
        !(lohSelection.sourceLang === 'en' && !prefs.bilingualEnabled)
      ) {
        const missalFeastForHour = isTargetVincentianProper
          ? findMissalFeastForCelebration(
              missalArchive,
              resolvedDay.localDateISO,
              targetLinkedSaintIds
            )
          : null;
        const saintsForHour = (Array.isArray(targetLinkedSaintIds) ? targetLinkedSaintIds : [])
          .map((id) => (Array.isArray(cms.saints) ? cms.saints : []).find((s) => s.id === id))
          .filter((s): s is (typeof cms.saints)[number] => Boolean(s));

        const assembled = assembleVincentianMemorialHourSections({
          sections: realigned,
          activeHour: currentHour,
          celebrationSlug: targetSlug,
          celebrationTitle: targetTitle,
          linkedSaintIds: targetLinkedSaintIds,
          lang,
          isCommemoration: isCommemorationActive,
          isVincentianProper: isTargetVincentianProper,
          hourSlotOverrides: cms.hourSlotOverrides,
          hoursContent: cms.hoursContent,
          missalFeast: missalFeastForHour,
          linkedSaints: saintsForHour,
        });
        finalSections = assembled.sections;
      }

      const normalizedReadings = normalizeHourSectionItemReadings(finalSections, lang);
      const dayOfWeek = new Date(`${effectiveDateISOForHour}T12:00:00Z`).getUTCDay();
      const christmasSubPeriodForHour =
        effectiveSeason === 'CHRISTMAS'
          ? computeSeasonalContext(effectiveDateISOForHour).christmasSubPeriod
          : undefined;
      const withMiddayPsalmody = applyMiddayPsalmodyRulesToHourItems(normalizedReadings, {
        activeHour: currentHour,
        season: effectiveSeason,
        seasonWeek: effectiveSeasonWeek,
        dayOfWeek,
        celebrationSlug: displayedCelebration.slug,
        rankCode: displayedCelebration.rankCode,
        christmasSubPeriod: christmasSubPeriodForHour,
        lang,
      });
      const withStrictSingleSlots = enforceStrictHourSlotUniqueness(
        withMiddayPsalmody,
        currentHour
      );
      const withFixedRites = applyMorningEveningFixedRitesToHourItems(
        withStrictSingleSlots,
        currentHour
      );
      const withSeasonalRubrics = applySeasonalRubricsToHourItems(
        withFixedRites.sections,
        currentHour,
        effectiveSeason
      );

      return {
        sections: ensureUniqueHourSectionIds(withSeasonalRubrics),
        invitatoryPsalmSectionId: withInvitatory.invitatoryPsalmSectionId,
        complineHymnSectionId: withCompline.complineHymnSectionId,
        complineMarianSectionId: withMarianAndResponsory.complineMarianSectionId,
        ourFatherSectionId: withFixedRites.ourFatherSectionId,
        closingRiteSectionId: withFixedRites.closingRiteSectionId,
      };
    } catch {
      return {
        sections: ensureUniqueHourSectionIds(
          Array.isArray(slotInheritanceResult.sections) ? slotInheritanceResult.sections : []
        ),
        invitatoryPsalmSectionId: null,
        complineHymnSectionId: null,
        complineMarianSectionId: null,
        ourFatherSectionId: null,
        closingRiteSectionId: null,
      };
    }
  }, [
    slotInheritanceResult.sections,
    effectiveInvitatoryPsalm,
    effectiveComplineHymn,
    effectiveComplineMarian,
    effectiveSeason,
    effectiveSeasonWeek,
    effectiveDateISOForHour,
    isCommemorationActive,
    activeOption,
    displayedCelebration.slug,
    displayedCelebration.title,
    displayedCelebration.rankCode,
    displayedCelebration.linkedSaintIds,
    cms.celebrations,
    cms.saints,
    cms.hourSlotOverrides,
    cms.hoursContent,
    missalArchive,
    lang,
    hasEnglishKpvHour,
    prefs.bilingualEnabled,
    prefs.secondaryLanguage,
    currentHour,
    firstHourOfDay,
    verbatimPdfHour?.invitatoryAntiphon,
    englishPdfHour?.invitatoryAntiphon,
  ]);

  const activeDateParts = useMemo(
    () => parseLocalDateParts(resolvedDay.localDateISO),
    [resolvedDay.localDateISO]
  );

  const linkedSaints = useMemo(() => {
    const ids = Array.isArray(displayedCelebration.linkedSaintIds)
      ? displayedCelebration.linkedSaintIds
      : [];
    const saintsList = Array.isArray(cms.saints) ? cms.saints : [];
    return ids
      .map((id) => saintsList.find((s) => s.id === id))
      .filter((s): s is NonNullable<typeof s> => Boolean(s));
  }, [displayedCelebration.linkedSaintIds, cms.saints]);

  const activeCelebrationRecord = useMemo(
    () =>
      displayedCelebration.slug !== 'seasonal-default'
        ? cms.celebrations.find((c) => c.slug === displayedCelebration.slug)
        : undefined,
    [cms.celebrations, displayedCelebration.slug]
  );

  // Strict Vincentian Family Proper flag (true ONLY for genuine Vincentian Saints/Blesseds
  // or Congregation Proper feasts — never for General Roman Calendar feasts, Sundays,
  // seasonal weekdays, or Vietnam local feasts even when sharing a calendar date).
  const isCurrentCelebrationVincentian = useMemo(() => {
    if (displayedCelebration.slug === 'seasonal-default') return false;
    if (activeOption) {
      if (activeOption.optionType === 'PROPER_CONGREGATION') return true;
      if (
        activeOption.optionType === 'SEASONAL_WEEKDAY' ||
        activeOption.optionType === 'GENERAL_MEMORIAL' ||
        activeOption.optionType === 'VIETNAM_TRADITIONAL'
      ) {
        return false;
      }
    }
    if (linkedSaints.length > 0) return true;
    return isVincentianProperCelebration(activeCelebrationRecord);
  }, [
    displayedCelebration.slug,
    activeOption,
    linkedSaints.length,
    activeCelebrationRecord,
  ]);

  // Match current celebration against the 32 verbatim feasts in Sách Lễ Gia Đình Vinh Sơn (PDF).
  // Strictly gated to Vincentian Family celebrations so General Roman feasts sharing a calendar
  // date (e.g., Sunday Epiphany on 04/01) never pull a Vincentian saint's Mass propers.
  const activeMissalFeast = useMemo(() => {
    const isCommemoratingVincentian =
      isCommemorationActive && Boolean(activeOption?.linkedSaintIds?.length);
    if (!isCurrentCelebrationVincentian && !isCommemoratingVincentian) return null;
    const saintIds = isCommemoratingVincentian && activeOption
      ? activeOption.linkedSaintIds
      : displayedCelebration.linkedSaintIds;
    return findMissalFeastForCelebration(missalArchive, resolvedDay.localDateISO, saintIds);
  }, [
    missalArchive,
    resolvedDay.localDateISO,
    activeOption,
    isCommemorationActive,
    isCurrentCelebrationVincentian,
    displayedCelebration.linkedSaintIds,
  ]);

  // Resolve Mass readings: ONLY show genuine celebration-specific, exact-date, or Vincentian Missal readings.
  // NEVER fall back to generic sample readings (SEASONAL_DEFAULT / PROPER_SAINT_DEFAULT: Is 58, 6-11 / Mt 25, 31-40).
  const safeMassContent = cms.massContent && typeof cms.massContent === 'object' ? cms.massContent : {};
  const explicitCelebrationMass =
    displayedCelebration.slug !== 'seasonal-default' &&
    Array.isArray(safeMassContent[displayedCelebration.slug]) &&
    safeMassContent[displayedCelebration.slug].length > 0
      ? safeMassContent[displayedCelebration.slug]
      : null;
  const explicitDateMass =
    Array.isArray(safeMassContent[resolvedDay.localDateISO]) &&
    safeMassContent[resolvedDay.localDateISO].length > 0
      ? safeMassContent[resolvedDay.localDateISO]
      : null;
  const hasProperMassReadings =
    Boolean(explicitCelebrationMass) ||
    Boolean(activeMissalFeast && isCurrentCelebrationVincentian);

  const useVerbatimMissalMass =
    lang === 'vi' &&
    massReadingMode === 'PROPER' &&
    Boolean(activeMissalFeast) &&
    isCurrentCelebrationVincentian &&
    !activeOption?.isCommemoration;

  const rankCodeForMass =
    typeof displayedCelebration.rankCode === 'string' ? displayedCelebration.rankCode : '';
  const dayOfWeekForMass = new Date(`${resolvedDay.localDateISO}T12:00:00Z`).getUTCDay();
  const effectiveHasSecondReading =
    rankCodeForMass.includes('SOLEMNITY') ||
    rankCodeForMass.includes('SUNDAY') ||
    rankCodeForMass === 'TRIDUUM' ||
    (rankCodeForMass === 'FEAST_LORD' && dayOfWeekForMass === 0);

  // Lectionary-ready lookup: automatically loads full 6-part Mass readings from `/data/lectionary/`
  // packs keyed by Sunday/Solemnity Cycle (A/B/C) & Weekday Cycle (I/II) whenever installed.
  useEffect(() => {
    if (activeSubModule !== 'MASS') return;
    let active = true;
    resolveLectionaryReadingsForDay({
      dateISO: resolvedDay.localDateISO,
      celebrationSlug: displayedCelebration.slug,
      season: resolvedDay.season,
      seasonWeek: resolvedDay.seasonWeek,
      dayOfWeek: dayOfWeekForMass,
      sundayCycle: resolvedDay.sundayCycle,
      weekdayCycle: resolvedDay.weekdayCycle,
      includeSecondReading: effectiveHasSecondReading,
      isFeastOrMemorial:
        displayedCelebration.slug !== 'seasonal-default' &&
        !rankCodeForMass.includes('WEEKDAY'),
      lang,
    })
      .then((res) => {
        if (active) setLectionaryResult(res);
      })
      .catch(() => {
        if (active) setLectionaryResult(null);
      });
    return () => {
      active = false;
    };
  }, [
    activeSubModule,
    resolvedDay.localDateISO,
    resolvedDay.season,
    resolvedDay.seasonWeek,
    resolvedDay.sundayCycle,
    resolvedDay.weekdayCycle,
    displayedCelebration.slug,
    dayOfWeekForMass,
    effectiveHasSecondReading,
    rankCodeForMass,
    lang,
    dataSyncNonce,
  ]);

  const massReadings: MassReadingItem[] = useMemo(() => {
    const useProper = massReadingMode === 'PROPER' && hasProperMassReadings;
    const rawCandidate = useProper
      ? explicitCelebrationMass ?? []
      : explicitDateMass ?? [];
    const cmsRaw = Array.isArray(rawCandidate)
      ? rawCandidate.filter((item): item is MassReadingItem => Boolean(item && typeof item === 'object'))
      : [];

    if (useVerbatimMissalMass && activeMissalFeast) {
      try {
        const pdfReadings = missalFeastToMassReadings(activeMissalFeast);
        if (!prefs.bilingualEnabled) {
          return pdfReadings;
        }
        return pdfReadings.map((pdfItem) => {
          const pairedCms = cmsRaw.find((c) => c.partType === pdfItem.partType);
          return pairedCms
            ? {
                ...pdfItem,
                labelByLang: { ...pairedCms.labelByLang, ...pdfItem.labelByLang },
                citationByLang: { ...pairedCms.citationByLang, ...pdfItem.citationByLang },
                rubricIntroByLang: {
                  ...(pairedCms.rubricIntroByLang ?? {}),
                  ...(pdfItem.rubricIntroByLang ?? {}),
                },
                psalmResponseByLang: {
                  ...(pairedCms.psalmResponseByLang ?? {}),
                  ...(pdfItem.psalmResponseByLang ?? {}),
                },
                acclamationVerseByLang: {
                  ...(pairedCms.acclamationVerseByLang ?? {}),
                  ...(pdfItem.acclamationVerseByLang ?? {}),
                },
                blocksByLang: { ...pairedCms.blocksByLang, ...pdfItem.blocksByLang },
              }
            : pdfItem;
        });
      } catch {
        // Fall through to CMS / Lectionary Mass readings if PDF reading conversion throws unexpectedly
      }
    }

    const filteredCms = cmsRaw.filter((item) => {
      if (item.partType === 'SECOND_READING') {
        return effectiveHasSecondReading;
      }
      return true;
    });
    if (filteredCms.length > 0) {
      return filteredCms;
    }

    if (lectionaryResult && lectionaryResult.readings.length > 0) {
      return lectionaryResult.readings;
    }

    return [];
  }, [
    explicitCelebrationMass,
    explicitDateMass,
    effectiveHasSecondReading,
    hasProperMassReadings,
    massReadingMode,
    useVerbatimMissalMass,
    activeMissalFeast,
    lectionaryResult,
    prefs.bilingualEnabled,
  ]);

  const activeMissalPrayers = useMemo(() => {
    if (!useVerbatimMissalMass || !activeMissalFeast) return [];
    return getMissalFeastPrayers(activeMissalFeast);
  }, [useVerbatimMissalMass, activeMissalFeast]);

  // Scroll smoothly to a deep-linked or bookmarked Mass reading once rendered
  useEffect(() => {
    if (activeSubModule !== 'MASS' || !pendingScrollReadingId) return;
    const targetEl = document.getElementById(`reading-${pendingScrollReadingId}`);
    if (!targetEl) return;
    targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setPendingScrollReadingId(null);
  }, [activeSubModule, pendingScrollReadingId, massReadings]);

  // Scroll smoothly to a deep-linked or bookmarked Hour passage once rendered
  useEffect(() => {
    if (activeSubModule !== 'HOURS' || !pendingScrollSectionId) return;
    const targetEl = document.getElementById(`hour-section-${pendingScrollSectionId}`);
    if (!targetEl) return;
    targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setPendingScrollSectionId(null);
  }, [activeSubModule, pendingScrollSectionId, displayedHourSections]);

  const isVincentianMassCelebration = useMemo(() => {
    if (massReadingMode === 'SEASONAL') return false;
    if (activeOption?.isCommemoration) return false;
    return isCurrentCelebrationVincentian;
  }, [massReadingMode, activeOption?.isCommemoration, isCurrentCelebrationVincentian]);

  const safeLanguages = Array.isArray(cms.languages) ? cms.languages : [];
  const primaryLangLabel =
    safeLanguages.find((l) => l.code === prefs.primaryLanguage)?.nativeName ?? prefs.primaryLanguage;
  const secondaryLangLabel =
    safeLanguages.find((l) => l.code === prefs.secondaryLanguage)?.nativeName ??
    prefs.secondaryLanguage;

  const formattedDate = useMemo(() => {
    try {
      const [y, m, d] = resolvedDay.localDateISO.split('-').map(Number);
      const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
      return new Intl.DateTimeFormat(getIntlLocale(lang), {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      }).format(dt);
    } catch {
      return resolvedDay.localDateISO;
    }
  }, [resolvedDay.localDateISO, lang]);

  const syncingData = userSyncStatus === 'syncing';

  const handleManualDataSync = async () => {
    await syncLatestData({
      branchCode: prefs.branchCode,
      languageCode: prefs.primaryLanguage,
      silent: false,
      forceRefresh: true,
    });
  };

  const readerContainerWidth =
    prefs.bilingualEnabled && prefs.bilingualLayout === 'SPLIT'
      ? 'max-w-6xl'
      : prefs.readingLayout === 'FOCUS'
        ? 'max-w-2xl'
        : 'max-w-3xl';

  return (
    <div className={distractionFree ? 'space-y-4 pb-10' : 'space-y-6 pb-10'}>
      {/* Serene Minimal Floating Bar when Distraction-Free Mode is active */}
      {distractionFree && onToggleDistractionFree && (
        <div
          data-testid="distraction-free-bar"
          className={`sticky top-3 z-20 mx-auto ${readerContainerWidth} rounded-xl border px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 backdrop-blur-md shadow-xs`}
          style={{
            backgroundColor: 'color-mix(in srgb, var(--v-bg-elevated) 92%, transparent)',
            borderColor: 'var(--v-border)',
          }}
        >
          <span className="text-xs font-medium" style={{ color: 'var(--v-text-muted)' }}>
            {uiLabel(lang, 'distractionFreeHint')}
          </span>
          <button
            type="button"
            onClick={onToggleDistractionFree}
            aria-pressed={true}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-opacity hover:opacity-85 min-h-[36px] shrink-0"
            style={{
              borderColor: 'var(--v-accent)',
              backgroundColor: 'var(--v-accent-soft)',
              color: 'var(--v-accent)',
            }}
          >
            <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{uiLabel(lang, 'distractionFreeExit')}</span>
          </button>
        </div>
      )}

      {/* Simulation Banner when Time/Timezone Simulator is active */}
      {!distractionFree && simulation.enabled && (
        <div
          className="rounded-xl border px-4 py-3 flex flex-wrap items-center justify-between gap-3"
          style={{
            backgroundColor: 'var(--v-accent-soft)',
            borderColor: 'var(--v-accent)',
          }}
        >
          <div className="flex items-center gap-2 text-sm font-medium">
            <SlidersHorizontal className="w-4 h-4 shrink-0" style={{ color: 'var(--v-accent)' }} />
            <span>
              {uiLabel(lang, 'simulationActive')} <strong>{simulation.dateISO}</strong> ·{' '}
              <strong className="tabular-nums">{simulation.timeHHMM}</strong> ({simulation.ianaTimezone})
            </span>
          </div>
          <button
            type="button"
            onClick={onResetSimulation}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold border transition-opacity hover:opacity-85 min-h-[36px]"
            style={{
              backgroundColor: 'var(--v-bg-elevated)',
              borderColor: 'var(--v-border)',
              color: 'var(--v-text-primary)',
            }}
          >
            {uiLabel(lang, 'backToRealTime')}
          </button>
        </div>
      )}

      {/* Non-blocking Recovery Banner when liturgical day resolution fell back to safe defaults */}
      {!distractionFree && hasDayResolutionFallback && (
        <div
          role="alert"
          data-testid="liturgy-resolution-fallback-banner"
          className="rounded-xl border px-4 py-3 flex flex-wrap items-center justify-between gap-3"
          style={{
            backgroundColor: 'var(--v-bg-elevated)',
            borderColor: 'var(--v-rubric)',
          }}
        >
          <div className="flex items-start gap-2.5 text-sm min-w-0">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--v-rubric)' }} />
            <div className="space-y-0.5">
              <p className="font-semibold" style={{ color: 'var(--v-text-primary)' }}>
                {uiLabel(lang, 'calendarFallbackTitle')}
              </p>
              {dayResolutionFallbackMessage && (
                <p className="text-xs leading-relaxed" style={{ color: 'var(--v-text-muted)' }}>
                  {dayResolutionFallbackMessage}
                </p>
              )}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {simulation.enabled && (
              <button
                type="button"
                onClick={onResetSimulation}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold border transition-opacity hover:opacity-85 min-h-[36px]"
                style={{
                  backgroundColor: 'var(--v-accent-soft)',
                  borderColor: 'var(--v-accent)',
                  color: 'var(--v-accent)',
                }}
              >
                {uiLabel(lang, 'backToRealTime')}
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleManualDataSync()}
              disabled={syncingData}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-opacity hover:opacity-85 min-h-[36px] disabled:opacity-60"
              style={{
                backgroundColor: 'var(--v-bg-secondary)',
                borderColor: 'var(--v-border)',
                color: 'var(--v-text-primary)',
              }}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncingData ? 'animate-spin' : ''}`} />
              <span>{uiLabel(lang, 'retrySync')}</span>
            </button>
          </div>
        </div>
      )}

      {/* Editorial Sanctuary Hero Banner (hidden in Distraction-Free Mode) */}
      {!distractionFree && (
      <section
        className="relative overflow-hidden rounded-2xl border"
        style={{
          borderColor: 'var(--v-border)',
          backgroundColor: 'var(--v-bg-elevated)',
        }}
      >
        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-7 p-4 sm:p-6 lg:p-8 flex flex-col justify-between gap-4 sm:gap-6">
            <div className="space-y-2.5 sm:space-y-3">
              {/* Unboxed clean liturgical metadata line (Zero-Pill discipline) */}
              <div
                data-testid="liturgical-hero-meta"
                className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium uppercase tracking-wider"
                style={{ color: 'var(--v-text-muted)' }}
              >
                <span style={{ color: 'var(--v-accent)' }}>{displayedCelebration.rankLabel}</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="inline-block w-2.5 h-2.5 rounded-full border shrink-0"
                    style={{
                      backgroundColor:
                        (HERO_VESTMENT_SWATCH[displayedCelebration.color] ?? HERO_VESTMENT_SWATCH.GREEN).bg,
                      borderColor:
                        (HERO_VESTMENT_SWATCH[displayedCelebration.color] ?? HERO_VESTMENT_SWATCH.GREEN).border,
                    }}
                  />
                  <span>
                    {getLiturgicalColorLabel(displayedCelebration.color, lang)}
                    {displayedCelebration.color === 'ROSE' && (
                      <span
                        data-testid="rose-optional-violet-note"
                        className="normal-case font-normal opacity-85 ml-1"
                      >
                        (
                        {resolvedDay.vestmentColorOptionalNote ??
                          (lang === 'vi'
                            ? 'tùy chọn màu Tím'
                            : lang === 'fr'
                              ? 'violet facultatif'
                              : lang === 'es'
                                ? 'morado opcional'
                                : lang === 'it'
                                  ? 'viola facoltativo'
                                  : 'Violet optional')}
                        )
                      </span>
                    )}
                  </span>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {t('psalterWeek', lang)} {effectivePsalterWeek}
                </span>
                <span aria-hidden="true">·</span>
                <span data-testid="liturgical-cycle-label">
                  {uiLabel(lang, 'liturgicalCycleShort', {
                    sunday: resolvedDay.sundayCycle,
                    weekday: resolvedDay.weekdayCycle === 'ODD' ? 'I' : 'II',
                  })}
                </span>
                {resolvedDay.vietnameseLunarDate?.isTraditionalDay &&
                  (lang === 'vi' || activeOption?.optionType === 'VIETNAM_TRADITIONAL') && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span
                        data-testid="vietnamese-lunar-date-label"
                        style={{ color: 'var(--v-rubric)' }}
                      >
                        {resolvedDay.vietnameseLunarDate.labelVi}
                      </span>
                    </>
                  )}
              </div>

              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-semibold tracking-tight leading-tight">
                {displayedCelebration.title}
              </h1>

              {displayedCelebration.subtitle && (
                <p className="text-sm sm:text-base leading-relaxed" style={{ color: 'var(--v-text-muted)' }}>
                  {displayedCelebration.subtitle}
                </p>
              )}

              {(resolvedDay.seasonalContextTitle || resolvedDay.calendarSourceLabel) &&
                displayedCelebration.slug !== 'seasonal-default' && (
                  <p
                    className="text-xs sm:text-sm flex flex-wrap items-center gap-x-2 gap-y-0.5"
                    style={{ color: 'var(--v-text-muted)' }}
                  >
                    {resolvedDay.seasonalContextTitle && (
                      <span>{resolvedDay.seasonalContextTitle}</span>
                    )}
                    {resolvedDay.seasonalContextTitle && resolvedDay.calendarSourceLabel && (
                      <span aria-hidden="true">·</span>
                    )}
                    {resolvedDay.calendarSourceLabel && (
                      <span className="italic">{resolvedDay.calendarSourceLabel}</span>
                    )}
                  </p>
                )}

              {resolvedDay.seasonTransitionNote &&
                (!activeOption || activeOption.celebrationId === resolvedDay.primaryCelebration.id) && (
                  <p
                    data-testid="season-transition-note"
                    className="text-xs italic"
                    style={{ color: 'var(--v-rubric)' }}
                  >
                    {resolvedDay.seasonTransitionNote}
                  </p>
                )}

              {resolvedDay.transferredFromISO &&
                (!activeOption || activeOption.celebrationId === resolvedDay.primaryCelebration.id) && (
                  <p
                    data-testid="transferred-solemnity-notice"
                    className="text-xs italic"
                    style={{ color: 'var(--v-rubric)' }}
                  >
                    {uiLabel(lang, 'transferredSolemnityNotice', {
                      from:
                        lang === 'vi'
                          ? `${resolvedDay.transferredFromISO.slice(8, 10)}/${resolvedDay.transferredFromISO.slice(5, 7)}`
                          : resolvedDay.transferredFromISO,
                      to:
                        lang === 'vi'
                          ? `${resolvedDay.localDateISO.slice(8, 10)}/${resolvedDay.localDateISO.slice(5, 7)}`
                          : resolvedDay.localDateISO,
                    })}
                  </p>
                )}

              {resolvedDay.transferredOutCelebrations &&
                resolvedDay.transferredOutCelebrations.length > 0 &&
                (!activeOption || activeOption.celebrationId === resolvedDay.primaryCelebration.id) && (
                  <div
                    data-testid="transferred-out-notice"
                    className="rounded-xl border px-3.5 py-2 text-xs space-y-1"
                    style={{
                      borderColor: 'var(--v-border)',
                      backgroundColor: 'var(--v-bg-secondary)',
                      color: 'var(--v-text-primary)',
                    }}
                  >
                    {resolvedDay.transferredOutCelebrations.map((item) => (
                      <p key={item.id}>
                        <span className="font-semibold" style={{ color: 'var(--v-rubric)' }}>
                          {item.title}:
                        </span>{' '}
                        <span style={{ color: 'var(--v-text-muted)' }}>{item.reason}</span>
                      </p>
                    ))}
                  </div>
                )}

              {resolvedDay.coincidingCommemorations &&
                resolvedDay.coincidingCommemorations.length > 0 &&
                resolvedDay.availableOptions.length <= 1 &&
                !activeOption && (
                  <div
                    data-testid="coinciding-commemorations-notice"
                    className="rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm space-y-1.5"
                    style={{
                      borderColor: 'var(--v-border)',
                      backgroundColor: 'var(--v-bg-secondary)',
                      color: 'var(--v-text-primary)',
                    }}
                  >
                    <p className="font-semibold" style={{ color: 'var(--v-rubric)' }}>
                      {uiLabel(lang, 'coincidingNoteHeading')}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      {resolvedDay.coincidingCommemorations.map((comm) => (
                        <div key={comm.optionId} className="flex flex-wrap items-center gap-2">
                          <span>
                            {comm.title}{' '}
                            <span style={{ color: 'var(--v-text-muted)' }}>
                              ({uiLabel(lang, 'yieldsPerGnlyc')})
                            </span>
                          </span>
                          {comm.linkedSaintIds.map((sId) => {
                            const saint = cms.saints.find((s) => s.id === sId);
                            if (!saint) return null;
                            return (
                              <button
                                key={sId}
                                type="button"
                                onClick={() =>
                                  onOpenSaintInHeritage
                                    ? onOpenSaintInHeritage(saint.id)
                                    : onOpenSaintProfile(saint.id)
                                }
                                className="inline-flex items-center gap-1 underline underline-offset-2 font-semibold hover:opacity-80"
                                style={{ color: 'var(--v-accent)' }}
                              >
                                <span>
                                  {uiLabel(lang, 'viewHeritageProfile')}
                                </span>
                                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                              </button>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

              {/* Quick biography trigger button for Vincentian Saints/Blesseds */}
              {linkedSaints.length > 0 && (
                <div className="pt-1 flex flex-wrap gap-2">
                  {linkedSaints.map((saint) => (
                    <button
                      key={saint.id}
                      type="button"
                      onClick={() => onOpenSaintProfile(saint.id)}
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border text-sm font-medium transition-colors hover:opacity-85 min-h-[40px]"
                      style={{
                        borderColor: 'var(--v-accent)',
                        backgroundColor: 'var(--v-accent-soft)',
                        color: 'var(--v-accent)',
                      }}
                    >
                      <UserRound className="w-4 h-4" aria-hidden="true" />
                      <span>
                        {t('viewSaintBio', lang)}:{' '}
                        {pickLocalized(saint.translations, lang)?.fullName ?? saint.id}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {(isViewingFirstVespers || (resolvedDay.isFirstVespersActive && !isViewingTodayOwnHourOnEve)) && (
                <p
                  className="text-sm italic pt-1"
                  style={{ color: 'var(--v-rubric)' }}
                >
                  {t('firstVespersNote', prefs.primaryLanguage)}
                </p>
              )}
            </div>

            {/* Operational Utility Ribbon inside Hero */}
            <div
              className="pt-4 border-t flex flex-wrap items-center justify-between gap-3"
              style={{ borderColor: 'var(--v-border)' }}
            >
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs sm:text-sm">
                <div className="inline-flex items-center gap-1">
                  {onJumpToDateISO && (
                    <button
                      type="button"
                      onClick={() => {
                        const [y, m, d] = resolvedDay.localDateISO.split('-').map(Number);
                        const prev = new Date(Date.UTC(y, m - 1, d - 1));
                        const nextISO = prev.toISOString().slice(0, 10);
                        handleExplicitDateChange(nextISO);
                      }}
                      aria-label={uiLabel(lang, 'prevDay')}
                      className="p-1.5 rounded-md hover:opacity-80 transition-opacity"
                      style={{ color: 'var(--v-text-muted)' }}
                    >
                      <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                  <label
                    className="relative inline-flex items-center gap-1.5 font-medium capitalize cursor-pointer rounded-md px-1.5 py-1 hover:opacity-85 transition-opacity"
                    title={uiLabel(lang, 'chooseLiturgicalDate')}
                  >
                    <Calendar className="w-4 h-4 shrink-0" style={{ color: 'var(--v-accent)' }} aria-hidden="true" />
                    <span>{formattedDate}</span>
                    {onJumpToDateISO && (
                      <input
                        type="date"
                        data-testid="liturgy-date-picker"
                        aria-label={uiLabel(lang, 'chooseLiturgicalDate')}
                        value={resolvedDay.localDateISO}
                        onChange={(e) => {
                          if (e.target.value) {
                            handleExplicitDateChange(e.target.value);
                          }
                        }}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                      />
                    )}
                  </label>
                  {onJumpToDateISO && (
                    <button
                      type="button"
                      onClick={() => {
                        const [y, m, d] = resolvedDay.localDateISO.split('-').map(Number);
                        const next = new Date(Date.UTC(y, m - 1, d + 1));
                        const nextISO = next.toISOString().slice(0, 10);
                        handleExplicitDateChange(nextISO);
                      }}
                      aria-label={uiLabel(lang, 'nextDay')}
                      className="p-1.5 rounded-md hover:opacity-80 transition-opacity"
                      style={{ color: 'var(--v-text-muted)' }}
                    >
                      <ChevronRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid="liturgy-today-btn"
                    onClick={handleJumpToTodayLive}
                    title={uiLabel(lang, 'todayTooltip')}
                    className="ml-1 px-2.5 py-1 rounded-md border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors hover:opacity-85 min-h-[32px]"
                    style={{
                      borderColor:
                        simulation.enabled || manualHourOverride !== null
                          ? 'var(--v-accent)'
                          : 'var(--v-border)',
                      backgroundColor:
                        simulation.enabled || manualHourOverride !== null
                          ? 'var(--v-accent-soft)'
                          : 'var(--v-bg-secondary)',
                      color:
                        simulation.enabled || manualHourOverride !== null
                          ? 'var(--v-accent)'
                          : 'var(--v-text-primary)',
                    }}
                  >
                    {uiLabel(lang, 'todayLabel')}
                  </button>
                </div>
                <button
                  type="button"
                  data-testid="timezone-selector-btn"
                  aria-haspopup="dialog"
                  aria-label={uiLabel(lang, 'tzSelectAria')}
                  title={uiLabel(lang, 'tzButtonTooltip')}
                  onClick={() => setTimezoneModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs sm:text-sm tabular-nums transition-colors hover:opacity-85 min-h-[34px] cursor-pointer"
                  style={{
                    borderColor:
                      !simulation.enabled && !isAutoTimezone
                        ? 'var(--v-accent)'
                        : 'var(--v-border)',
                    backgroundColor:
                      !simulation.enabled && !isAutoTimezone
                        ? 'var(--v-accent-soft)'
                        : 'var(--v-bg-secondary)',
                    color:
                      !simulation.enabled && !isAutoTimezone
                        ? 'var(--v-accent)'
                        : 'var(--v-text-primary)',
                  }}
                >
                  <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="font-semibold">{resolvedDay.localTimeDisplay}</span>
                  <span style={{ color: 'var(--v-text-muted)' }}>·</span>
                  <Globe2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate max-w-[140px] sm:max-w-[200px]">
                    {resolvedDay.ianaTimezone}
                  </span>
                  {!simulation.enabled && (
                    <span
                      className="px-1.5 py-0.5 rounded text-[10px] font-semibold leading-none whitespace-nowrap"
                      style={{
                        backgroundColor: isAutoTimezone
                          ? 'var(--v-bg-elevated)'
                          : 'var(--v-accent)',
                        color: isAutoTimezone
                          ? 'var(--v-text-muted)'
                          : 'var(--v-accent-contrast)',
                      }}
                    >
                      {isAutoTimezone
                        ? uiLabel(lang, 'tzBadgeAuto')
                        : uiLabel(lang, 'tzBadgeManual')}
                    </span>
                  )}
                  <ChevronDown
                    className="w-3.5 h-3.5 shrink-0 opacity-75"
                    aria-hidden="true"
                  />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setBranchModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold transition-colors hover:opacity-85 min-h-[44px]"
                  style={{
                    borderColor: 'var(--v-accent)',
                    color: 'var(--v-accent)',
                    backgroundColor: 'var(--v-bg-elevated)',
                  }}
                >
                  <span>
                    {uiLabel(lang, 'branchPrefix')} {branchName}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setNotificationModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold transition-colors hover:opacity-85 min-h-[44px] tabular-nums"
                  style={{
                    borderColor: notificationSchedule.enabled
                      ? 'var(--v-accent)'
                      : 'var(--v-border)',
                    backgroundColor: notificationSchedule.enabled
                      ? 'var(--v-accent-soft)'
                      : 'var(--v-bg-secondary)',
                    color: notificationSchedule.enabled
                      ? 'var(--v-accent)'
                      : 'var(--v-text-primary)',
                  }}
                >
                  {notificationSchedule.enabled ? (
                    <BellRing className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  ) : (
                    <Bell className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  )}
                  <span>
                    {uiLabel(lang, 'notifButtonLabel')}
                    {notificationSchedule.enabled && (
                      <>
                        {' · '}
                        {notificationSchedule.mode === 'MASS_READINGS'
                          ? notificationSchedule.massReadingsTime
                          : notificationSchedule.mode === 'BOTH'
                            ? `${notificationSchedule.morningPrayerTime} / ${notificationSchedule.massReadingsTime}`
                            : notificationSchedule.morningPrayerTime}
                      </>
                    )}
                  </span>
                </button>

                {onOpenSimulator && (
                  <button
                    type="button"
                    onClick={onOpenSimulator}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium transition-colors hover:opacity-85 min-h-[44px]"
                    style={{
                      borderColor: 'var(--v-border)',
                      backgroundColor: 'var(--v-bg-secondary)',
                      color: 'var(--v-text-primary)',
                    }}
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{uiLabel(lang, 'simulateDateTime')}</span>
                  </button>
                )}

                <button
                  type="button"
                  data-testid="hero-sync-data-btn"
                  onClick={handleManualDataSync}
                  disabled={syncingData}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold transition-colors hover:opacity-85 disabled:opacity-60 min-h-[44px]"
                  style={{
                    borderColor:
                      userSyncStatus === 'updated' || pwaUpdateReady
                        ? 'var(--v-accent)'
                        : 'var(--v-border)',
                    backgroundColor:
                      userSyncStatus === 'updated' || pwaUpdateReady
                        ? 'var(--v-accent-soft)'
                        : 'var(--v-bg-elevated)',
                    color:
                      userSyncStatus === 'updated' || pwaUpdateReady
                        ? 'var(--v-accent)'
                        : 'var(--v-text-primary)',
                  }}
                  title={`${uiLabel(lang, 'syncDataActionBtn')} · ${uiLabel(lang, 'offlineDays', { n: cachedDaysCount })}`}
                >
                  {syncingData ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" style={{ color: 'var(--v-accent)' }} aria-hidden="true" />
                  ) : userSyncStatus === 'updated' || userSyncStatus === 'up_to_date' ? (
                    <CheckCircle2 className="w-3.5 h-3.5" style={{ color: 'var(--v-accent)' }} aria-hidden="true" />
                  ) : (
                    <RefreshCw className="w-3.5 h-3.5" style={{ color: 'var(--v-accent)' }} aria-hidden="true" />
                  )}
                  <span>
                    {syncingData ? uiLabel(lang, 'syncDataSyncing') : uiLabel(lang, 'syncDataBtn')}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setKpvBookOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold transition-colors hover:opacity-85 min-h-[44px]"
                  style={{
                    borderColor: 'var(--v-border)',
                    backgroundColor: 'var(--v-bg-secondary)',
                    color: 'var(--v-text-primary)',
                  }}
                >
                  <BookMarked className="w-3.5 h-3.5" style={{ color: 'var(--v-accent)' }} aria-hidden="true" />
                  <span>{uiLabel(lang, 'openKpvBook')}</span>
                </button>
              </div>

              {lastUserSyncResult && (
                <div
                  role="status"
                  data-testid="user-sync-feedback"
                  className="w-full rounded-xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 text-xs"
                  style={{
                    borderColor:
                      lastUserSyncResult.status === 'offline' || lastUserSyncResult.status === 'error'
                        ? 'var(--v-rubric)'
                        : 'var(--v-accent)',
                    backgroundColor:
                      lastUserSyncResult.status === 'offline' || lastUserSyncResult.status === 'error'
                        ? 'var(--v-bg-secondary)'
                        : 'var(--v-accent-soft)',
                    color: 'var(--v-text-primary)',
                  }}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {lastUserSyncResult.status === 'offline' || lastUserSyncResult.status === 'error' ? (
                      <WifiOff
                        className="w-3.5 h-3.5 shrink-0"
                        style={{ color: 'var(--v-rubric)' }}
                        aria-hidden="true"
                      />
                    ) : (
                      <CheckCircle2
                        className="w-3.5 h-3.5 shrink-0"
                        style={{ color: 'var(--v-accent)' }}
                        aria-hidden="true"
                      />
                    )}
                    <span className="leading-relaxed">
                      {formatUserSyncMessage(lastUserSyncResult, lang)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {(pwaUpdateReady || lastUserSyncResult.appUpdateReady) && (
                      <button
                        type="button"
                        onClick={() => void applyPwaUpdate()}
                        className="px-2.5 py-1 rounded-md text-xs font-semibold transition-opacity hover:opacity-90"
                        style={{
                          backgroundColor: 'var(--v-accent)',
                          color: 'var(--v-accent-contrast)',
                        }}
                      >
                        {uiLabel(lang, 'syncDataApplyAppUpdate')}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={dismissUserSyncFeedback}
                      aria-label={uiLabel(lang, 'syncDataDismiss')}
                      className="p-1 rounded-md hover:opacity-75"
                      style={{ color: 'var(--v-text-muted)' }}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          <div
            data-testid="homepage-hero-banner"
            className="order-first lg:order-last lg:col-span-5 relative h-36 sm:h-48 lg:h-auto lg:min-h-full bg-stone-900"
          >
            <img
              src={activeHeroImageUrl}
              alt={uiLabel(lang, 'heroImageAlt')}
              referrerPolicy="no-referrer"
              onError={() => {
                if (activeHeroImageUrl !== DEFAULT_HERO_IMAGE_URL) {
                  setHeroImageFailed(true);
                }
              }}
              className="w-full h-full object-cover"
            />
            <div
              data-testid="homepage-hero-overlay"
              className={`absolute inset-0 ${
                heroBranding.showHeroOverlay
                  ? 'bg-gradient-to-t from-black/70 via-black/20 to-transparent'
                  : ''
              } flex items-end p-4 sm:p-5`}
            >
              <div className="text-white space-y-0.5 drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]">
                <p className="text-[11px] sm:text-xs uppercase tracking-widest opacity-85">
                  {t('sundayCycle', prefs.primaryLanguage)} {resolvedDay.sundayCycle} ·{' '}
                  {t('weekdayCycle', prefs.primaryLanguage)}{' '}
                  {resolvedDay.weekdayCycle === 'ODD'
                    ? t('cycleOdd', prefs.primaryLanguage)
                    : t('cycleEven', prefs.primaryLanguage)}
                </p>
                {formattedHeroQuote && (
                  <p
                    data-testid="homepage-hero-quote"
                    className="font-editorial text-base sm:text-lg italic opacity-95"
                  >
                    {formattedHeroQuote}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>
      )}

      {/* In-day Option Tabs (1-tap switch synced across all 7 Hours, Daily Mass Readings & Vincentian Missal) */}
      {!distractionFree && (
        <InDayOptionTabs
          title={t('optionTabsTitle', prefs.primaryLanguage)}
          options={resolvedDay.availableOptions}
          selectedOptionId={selectedOptionId}
          onSelect={(opt) => {
            setSelectedOptionId(opt.optionId);
            setMassReadingMode(opt.optionType === 'SEASONAL_WEEKDAY' ? 'SEASONAL' : 'PROPER');
            let nextMissalSlug = selectedMissalSaintSlug;
            if (opt.optionType === 'PROPER_CONGREGATION' && opt.linkedSaintIds.length > 0) {
              const linkedSaint = cms.saints.find((s) => opt.linkedSaintIds.includes(s.id));
              if (linkedSaint) {
                nextMissalSlug = linkedSaint.slug || linkedSaint.id;
                setSelectedMissalSaintSlug(nextMissalSlug);
              }
            }
            if (activeSubModule === 'MISSAL') {
              onLiturgyUrlSync?.({
                dateISO: resolvedDay.localDateISO,
                subModule: 'MISSAL',
                hour: null,
                missalSaintSlug: nextMissalSlug,
                mode: 'replace',
              });
            }
          }}
        />
      )}

      {/* Core Liturgical Switch: Liturgy of the Hours | Vincentian Missal | Daily Mass Readings | Bookmarks */}
      {!distractionFree && (
      <div
        className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b pb-3"
        style={{ borderColor: 'var(--v-border)' }}
      >
        <div
          className="flex items-center gap-2 overflow-x-auto scrollbar-none pb-0.5"
          role="tablist"
          aria-label={uiLabel(lang, 'liturgySectionsAria')}
        >
          {cms.moduleVisibility.liturgyHours && (
            <button
              type="button"
              role="tab"
              data-testid="liturgy-tab-hours"
              aria-selected={activeSubModule === 'HOURS'}
              onClick={() => handleSelectSubModule('HOURS')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold whitespace-nowrap shrink-0 transition-colors min-h-[44px]"
              style={{
                backgroundColor:
                  activeSubModule === 'HOURS' ? 'var(--v-accent)' : 'var(--v-bg-secondary)',
                color:
                  activeSubModule === 'HOURS'
                    ? 'var(--v-accent-contrast)'
                    : 'var(--v-text-primary)',
              }}
            >
              <ScrollText className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t('tabHours', prefs.primaryLanguage)}</span>
            </button>
          )}

          <button
            type="button"
            role="tab"
            data-testid="liturgy-tab-missal"
            aria-selected={activeSubModule === 'MISSAL'}
            onClick={() => handleSelectSubModule('MISSAL')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold whitespace-nowrap shrink-0 transition-colors min-h-[44px]"
            style={{
              backgroundColor:
                activeSubModule === 'MISSAL' ? 'var(--v-accent)' : 'var(--v-bg-secondary)',
              color:
                activeSubModule === 'MISSAL'
                  ? 'var(--v-accent-contrast)'
                  : 'var(--v-text-primary)',
            }}
          >
            <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{uiLabel(lang, 'openVincentianMissal')}</span>
          </button>

          {cms.moduleVisibility.massReadings && (
            <button
              type="button"
              role="tab"
              data-testid="liturgy-tab-mass"
              aria-selected={activeSubModule === 'MASS'}
              onClick={() => handleSelectSubModule('MASS')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold whitespace-nowrap shrink-0 transition-colors min-h-[44px]"
              style={{
                backgroundColor:
                  activeSubModule === 'MASS' ? 'var(--v-accent)' : 'var(--v-bg-secondary)',
                color:
                  activeSubModule === 'MASS'
                    ? 'var(--v-accent-contrast)'
                    : 'var(--v-text-primary)',
              }}
            >
              <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{t('tabMass', prefs.primaryLanguage)}</span>
            </button>
          )}

          <button
            type="button"
            role="tab"
            aria-selected={activeSubModule === 'BOOKMARKS'}
            onClick={() => handleSelectSubModule('BOOKMARKS')}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold whitespace-nowrap shrink-0 transition-colors min-h-[44px]"
            style={{
              backgroundColor:
                activeSubModule === 'BOOKMARKS' ? 'var(--v-accent)' : 'var(--v-bg-secondary)',
              color:
                activeSubModule === 'BOOKMARKS'
                  ? 'var(--v-accent-contrast)'
                  : 'var(--v-text-primary)',
            }}
          >
            <Bookmark
              className="w-4 h-4 shrink-0"
              fill={activeSubModule === 'BOOKMARKS' && bookmarks.length > 0 ? 'currentColor' : 'none'}
              aria-hidden="true"
            />
            <span>
              {uiLabel(lang, 'tabBookmarks')}
              {bookmarks.length > 0 ? ` (${bookmarks.length})` : ''}
            </span>
          </button>
        </div>

        {/* Mass Reading Mode Switch */}
        {activeSubModule === 'MASS' && hasProperMassReadings && (
          <div className="flex items-center gap-2">
            <div
              className="inline-flex rounded-lg border p-1"
              style={{
                borderColor: 'var(--v-border)',
                backgroundColor: 'var(--v-bg-secondary)',
              }}
            >
              <button
                type="button"
                onClick={() => {
                  setMassReadingMode('PROPER');
                  window.requestAnimationFrame(() => scrollToReadingCanvasStart('smooth', false));
                }}
                className="px-3 py-1.5 rounded-md text-xs font-semibold transition-colors min-h-[40px]"
                style={{
                  backgroundColor:
                    massReadingMode === 'PROPER' ? 'var(--v-bg-elevated)' : 'transparent',
                  color:
                    massReadingMode === 'PROPER'
                      ? 'var(--v-accent)'
                      : 'var(--v-text-muted)',
                }}
              >
                {t('readingModeProper', prefs.primaryLanguage)}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMassReadingMode('SEASONAL');
                  window.requestAnimationFrame(() => scrollToReadingCanvasStart('smooth', false));
                }}
                className="px-3 py-1.5 rounded-md text-xs font-semibold transition-colors min-h-[40px]"
                style={{
                  backgroundColor:
                    massReadingMode === 'SEASONAL' ? 'var(--v-bg-elevated)' : 'transparent',
                  color:
                    massReadingMode === 'SEASONAL'
                      ? 'var(--v-accent)'
                      : 'var(--v-text-muted)',
                }}
              >
                {t('readingModeSeasonal', prefs.primaryLanguage)}
              </button>
            </div>
          </div>
        )}
      </div>
      )}

      {/* Sticky Liturgical Hour Selector Bar — sits directly above the Reading Canvas and sticks cleanly below the top Header on scroll */}
      {!distractionFree && activeSubModule === 'HOURS' && (
        <div
          ref={stickyHourBarRef}
          data-testid="liturgy-hour-sticky-bar"
          className={`sticky top-[56px] lg:top-[64px] z-20 -mx-3.5 sm:-mx-6 px-3.5 sm:px-6 lg:mx-auto ${readerContainerWidth} lg:px-3 py-2 border-y lg:border lg:rounded-xl backdrop-blur-md transition-colors`}
          style={{
            backgroundColor: 'color-mix(in srgb, var(--v-bg-primary) 92%, transparent)',
            borderColor: 'var(--v-border)',
          }}
        >
          <div className="relative min-w-0 max-w-full">
            <div
              className="flex items-center gap-1.5 overflow-x-auto scrollbar-none snap-x pr-6 lg:pr-0 lg:justify-between"
              role="tablist"
              aria-label={t('tabHours', prefs.primaryLanguage)}
            >
              {visibleHourTabs.map((tab) => {
                const isSelected = currentHour === tab.id;
                const isAutoCurrent = resolvedDay.activeHour === tab.id;
                return (
                  <button
                    key={tab.id}
                    ref={(el) => {
                      hourButtonRefs.current[tab.id] = el;
                    }}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    data-testid={`hour-tab-${tab.id}`}
                    data-auto-current={isAutoCurrent ? 'true' : 'false'}
                    onClick={() => handleSelectHour(tab.id)}
                    className="snap-start px-3 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors min-h-[44px] flex flex-col items-center justify-center leading-tight gap-0.5"
                    style={{
                      borderColor: isSelected
                        ? 'var(--v-accent)'
                        : isAutoCurrent
                          ? 'color-mix(in srgb, var(--v-accent) 45%, var(--v-border))'
                          : 'var(--v-border)',
                      backgroundColor: isSelected ? 'var(--v-accent)' : 'var(--v-bg-elevated)',
                      color: isSelected ? 'var(--v-accent-contrast)' : 'var(--v-text-primary)',
                    }}
                  >
                    <span>{getHourLabel(tab.id, lang)}</span>
                    <span
                      className="text-[10px] font-medium tabular-nums"
                      style={{
                        opacity: isSelected ? 0.9 : 0.72,
                        color: isSelected
                          ? 'var(--v-accent-contrast)'
                          : isAutoCurrent
                            ? 'var(--v-accent)'
                            : 'var(--v-text-muted)',
                      }}
                    >
                      ({tab.timeHint})
                    </span>
                  </button>
                );
              })}
            </div>
            {/* Subtle right-edge scroll cue on Mobile/iPad */}
            <div
              className="lg:hidden pointer-events-none absolute inset-y-0 right-0 w-8"
              style={{
                background: 'linear-gradient(to left, var(--v-bg-primary), transparent)',
              }}
              aria-hidden="true"
            />
          </div>
        </div>
      )}

      {/* Main Sacred Reading Canvas (or Full-Width Vincentian Missal Workspace) */}
      {activeSubModule === 'MISSAL' ? (
        <section
          ref={readingCanvasRef}
          data-testid="liturgy-reading-canvas"
          className="w-full scroll-mt-[128px] lg:scroll-mt-[140px]"
        >
          <VincentianMissalWorkspace
            lang={lang}
            localDateISO={resolvedDay.localDateISO}
            activeLinkedSaintIds={displayedCelebration.linkedSaintIds}
            selectedSaintSlug={selectedMissalSaintSlug}
            onSelectSaintSlug={handleSelectMissalSaintSlug}
            onOpenSaintInHeritage={onOpenSaintInHeritage}
            showRubrics={prefs.showRubrics}
          />
        </section>
      ) : (
      <article
        ref={readingCanvasRef}
        data-testid="liturgy-reading-canvas"
        className={`mx-auto ${readerContainerWidth} rounded-2xl border p-4 sm:p-8 lg:p-10 space-y-8 transition-all scroll-mt-[128px] lg:scroll-mt-[140px]`}
        style={{
          backgroundColor: 'var(--v-bg-elevated)',
          borderColor: 'var(--v-border)',
        }}
      >
        {activeSubModule === 'BOOKMARKS' ? (
          <LiturgyBookmarksPanel
            bookmarks={bookmarks}
            onOpenBookmark={handleOpenBookmark}
            onRemoveBookmark={handleRemoveBookmark}
            onUpdateNote={handleUpdateBookmarkNote}
            onClearAll={handleClearAllBookmarks}
            onNavigateTab={(tab) => setActiveSubModule(tab)}
          />
        ) : activeSubModule === 'HOURS' ? (
          <>
            <header
              className="pb-5 border-b space-y-2.5"
              style={{ borderColor: 'var(--v-border)' }}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p
                    className="font-reader-tag font-semibold uppercase tracking-widest"
                    style={{ color: 'var(--v-rubric)' }}
                  >
                    {getHourLabel(currentHour, lang)}
                  </p>
                  <h2 className="font-reader-title font-semibold mt-1">
                    {displayedCelebration.title}
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-2 sm:gap-3 min-w-0 max-w-full">
                  <p className="font-reader-note" style={{ color: 'var(--v-text-muted)' }}>
                    {t('psalterWeek', lang)} {effectivePsalterWeek} ·{' '}
                    {prefs.readingLayout === 'CHOIR'
                      ? uiLabel(lang, 'layoutChoir')
                      : prefs.readingLayout === 'FOCUS'
                        ? uiLabel(lang, 'layoutFocus')
                        : uiLabel(lang, 'layoutStudy')}
                  </p>
                  <CopyLinkButton
                    compact
                    testId="liturgy-hour-copy-link-btn"
                    path={buildLiturgyPath({
                      dateISO: resolvedDay.localDateISO,
                      subModule: 'HOURS',
                      hour: currentHour,
                      lang,
                    })}
                    contextTitle={`${getHourLabel(currentHour, lang)} — ${displayedCelebration.title}`}
                  />
                  {onToggleDistractionFree && !distractionFree && (
                    <button
                      type="button"
                      onClick={onToggleDistractionFree}
                      aria-pressed={false}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold transition-opacity hover:opacity-85 min-h-[44px]"
                      style={{
                        borderColor: 'var(--v-border)',
                        backgroundColor: 'var(--v-bg-secondary)',
                        color: 'var(--v-text-primary)',
                      }}
                    >
                      <Maximize2 className="w-3.5 h-3.5" style={{ color: 'var(--v-accent)' }} aria-hidden="true" />
                      <span>{uiLabel(lang, 'distractionFreeEnter')}</span>
                    </button>
                  )}
                </div>
              </div>
              {(verbatimPdfHour || englishPdfHour) && (
                <p className="font-reader-note" style={{ color: 'var(--v-text-muted)' }}>
                  {uiLabel(lang, 'kpvSourcePrefix')}{' '}
                  <button
                    type="button"
                    onClick={() => setKpvBookOpen(true)}
                    className="underline underline-offset-2 hover:opacity-80 font-medium"
                    style={{ color: 'var(--v-accent)' }}
                  >
                    {lohSelection.sourceLang === 'en' && !prefs.bilingualEnabled && englishPdfHour
                      ? englishPdfHour.sourceLabel
                      : prefs.bilingualEnabled &&
                          englishPdfHour &&
                          verbatimPdfHour &&
                          (lang !== 'vi' || prefs.secondaryLanguage !== 'vi')
                        ? `${verbatimPdfHour.sourceLabel} · ${englishPdfHour.sourceLabel}`
                        : (verbatimPdfHour?.sourceLabel ?? englishPdfHour?.sourceLabel ?? '')}
                  </button>
                </p>
              )}
              {(currentHour === 'OFFICE_OF_READINGS' || currentHour === 'MORNING_PRAYER') && (
                <div
                  data-testid="first-hour-of-day-toggle"
                  role="group"
                  aria-label={uiLabel(lang, 'firstHourOfDayLabel')}
                  className="flex flex-wrap items-center gap-2 pt-1"
                >
                  <span
                    className="text-xs font-semibold uppercase tracking-wider"
                    style={{ color: 'var(--v-text-muted)' }}
                  >
                    {uiLabel(lang, 'firstHourOfDayLabel')}:
                  </span>
                  <div
                    className="inline-flex items-center rounded-lg border p-0.5 gap-1"
                    style={{
                      borderColor: 'var(--v-border)',
                      backgroundColor: 'var(--v-bg-secondary)',
                    }}
                  >
                    <button
                      type="button"
                      data-testid="first-hour-btn-oor"
                      aria-pressed={firstHourOfDay === 'OFFICE_OF_READINGS'}
                      onClick={() => handleSelectFirstHourOfDay('OFFICE_OF_READINGS')}
                      className="px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer"
                      style={
                        firstHourOfDay === 'OFFICE_OF_READINGS'
                          ? {
                              backgroundColor: 'var(--v-accent)',
                              color: 'var(--v-accent-contrast)',
                            }
                          : { color: 'var(--v-text-muted)' }
                      }
                    >
                      {getHourLabel('OFFICE_OF_READINGS', lang)}
                    </button>
                    <button
                      type="button"
                      data-testid="first-hour-btn-mp"
                      aria-pressed={firstHourOfDay === 'MORNING_PRAYER'}
                      onClick={() => handleSelectFirstHourOfDay('MORNING_PRAYER')}
                      className="px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer"
                      style={
                        firstHourOfDay === 'MORNING_PRAYER'
                          ? {
                              backgroundColor: 'var(--v-accent)',
                              color: 'var(--v-accent-contrast)',
                            }
                          : { color: 'var(--v-text-muted)' }
                      }
                    >
                      {getHourLabel('MORNING_PRAYER', lang)}
                    </button>
                  </div>
                </div>
              )}
              {(isShowingEnglishFallbackForOtherLang || isShowingVietnameseFallbackForNonVi) && (
                <div
                  data-testid="non-vi-liturgy-language-notice"
                  className="rounded-lg border px-3.5 py-2.5 text-xs leading-relaxed"
                  style={{
                    borderColor: 'var(--v-border)',
                    backgroundColor: 'var(--v-bg-secondary)',
                    color: 'var(--v-text-muted)',
                  }}
                >
                  {isShowingEnglishFallbackForOtherLang
                    ? uiLabel(lang, 'lohEnglishFallbackNotice')
                    : lang === 'en'
                      ? getEnglishKpvUnavailableNotice(currentHour, effectiveSeason)
                      : uiLabel(lang, 'lohVietnameseFallbackNotice')}
                </div>
              )}
              {showHourLoadingSkeleton && (
                <div
                  className="inline-flex items-center gap-2 text-xs font-medium"
                  style={{ color: 'var(--v-text-muted)' }}
                  role="status"
                  aria-live="polite"
                >
                  <Loader2 className="w-3.5 h-3.5 animate-spin" style={{ color: 'var(--v-accent)' }} aria-hidden="true" />
                  <span>{uiLabel(lang, 'kpvLoading')}</span>
                </div>
              )}
              {verbatimHourError && !isVerbatimHourLoading && !hasEnglishKpvHour && (
                <div
                  className="inline-flex flex-wrap items-center gap-2 text-xs font-medium"
                  style={{ color: 'var(--v-rubric)' }}
                  role="alert"
                >
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{uiLabel(lang, 'kpvLoadError')}</span>
                  <button
                    type="button"
                    onClick={() => setVerbatimRetryNonce((n) => n + 1)}
                    className="underline underline-offset-2 font-semibold hover:opacity-80"
                    style={{ color: 'var(--v-accent)' }}
                  >
                    {uiLabel(lang, 'retryLoad')}
                  </button>
                </div>
              )}
            </header>

            {/* Collapsible Saint Short Biography Card directly above Giáo đầu (3-tier priority: Vincentian > church_saint_bios > Roman fallback) */}
            {(() => {
              const isSeasonalSelection =
                !activeOption?.isCommemoration &&
                (activeOption?.optionType === 'SEASONAL_WEEKDAY' ||
                  displayedCelebration.slug === 'seasonal-default');
              const isEligibleForRomanFallback = isSaintCelebrationForBioCard({
                slug: displayedCelebration.slug,
                rankCode: displayedCelebration.rankCode,
                isSeasonalOption: isSeasonalSelection,
                isCommemoration: Boolean(activeOption?.isCommemoration),
                commemorationSlug: activeOption?.isCommemoration
                  ? activeOption.celebrationSlug
                  : undefined,
              });

              const bioTargetSlug = activeOption?.isCommemoration
                ? activeOption.celebrationSlug
                : displayedCelebration.slug;
              const bioTargetTitle = activeOption?.isCommemoration
                ? activeOption.title
                : displayedCelebration.title;
              const bioTargetSubtitle = activeOption?.isCommemoration
                ? activeOption.subtitle
                : displayedCelebration.subtitle;
              const bioRankLabel = activeOption?.isCommemoration
                ? activeOption.rankLabel
                : displayedCelebration.rankLabel;

              const bioResolution = resolveDailySaintBiographyTier({
                linkedSaints,
                churchSaintBios,
                sourceMonth: displayedCelebration.sourceMonth,
                sourceDay: displayedCelebration.sourceDay,
                localDateISO: resolvedDay.localDateISO,
                isEligibleForRomanFallback,
                resolveRomanFallback: () =>
                  resolveRomanSaintBiography({
                    slug: bioTargetSlug,
                    title: bioTargetTitle,
                    subtitle: bioTargetSubtitle,
                    rankLabel: bioRankLabel,
                    sourceMonth: displayedCelebration.sourceMonth,
                    sourceDay: displayedCelebration.sourceDay,
                  }),
              });

              if (bioResolution.tier === 'NONE') return null;

              return (
                <SaintShortBioCard
                  key={`${resolvedDay.localDateISO}-${bioTargetSlug}-${bioResolution.tier}-${lang}`}
                  lang={lang}
                  vincentianSaints={bioResolution.vincentianSaints}
                  churchSaintBio={bioResolution.churchSaintBio}
                  romanSaintBio={bioResolution.romanSaintBio}
                  rankLabel={bioRankLabel}
                  isCommemoration={Boolean(activeOption?.isCommemoration)}
                  onOpenSaintInHeritage={onOpenSaintInHeritage}
                  onOpenSaintProfile={onOpenSaintProfile}
                />
              );
            })()}

            {showHourLoadingSkeleton ? (
              <div
                data-testid="liturgy-hour-loading-skeleton"
                className="space-y-8 animate-pulse py-2"
                aria-busy="true"
                aria-label={uiLabel(lang, 'kpvLoading')}
              >
                {[1, 2, 3].map((item) => (
                  <div key={item} className="space-y-3">
                    <div
                      className="h-5 w-44 rounded"
                      style={{ backgroundColor: 'var(--v-bg-secondary)' }}
                    />
                    <div
                      className="h-12 w-full rounded-lg border-l-[3px]"
                      style={{
                        backgroundColor: 'var(--v-bg-secondary)',
                        borderLeftColor: 'var(--v-border)',
                      }}
                    />
                    <div className="space-y-2 pt-1">
                      <div
                        className="h-4 w-full rounded"
                        style={{ backgroundColor: 'var(--v-bg-secondary)' }}
                      />
                      <div
                        className="h-4 w-11/12 rounded"
                        style={{ backgroundColor: 'var(--v-bg-secondary)' }}
                      />
                      <div
                        className="h-4 w-4/5 rounded"
                        style={{ backgroundColor: 'var(--v-bg-secondary)' }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
            <div className="space-y-9">
              {displayedHourSections.map((section, sectionIdx) => {
                const sectionTitle =
                  section.titleByLang?.[lang] ??
                  (lang !== 'vi' && section.titleByLang?.vi
                    ? localizeLiturgySectionTitle(section.titleByLang.vi, lang)
                    : pickLocalized(section.titleByLang, lang) ?? section.id);
                const altVariants =
                  Array.isArray(section.alternativeVariants) &&
                  section.alternativeVariants.length > 1
                    ? section.alternativeVariants
                    : null;
                const activeVariantIdx = altVariants
                  ? Math.min(
                      Math.max(0, selectedCollectVariants[section.id] ?? 0),
                      altVariants.length - 1
                    )
                  : 0;
                const activeBlocksSource = altVariants
                  ? altVariants[activeVariantIdx]?.blocksByLang ?? section.blocksByLang
                  : section.blocksByLang;
                const pBlocks =
                  pickLocalized(activeBlocksSource, lang) ?? [];
                const isBilingualActive =
                  prefs.bilingualEnabled && prefs.secondaryLanguage !== prefs.primaryLanguage;
                const rawSecondaryCandidate = isBilingualActive
                  ? activeBlocksSource?.[prefs.secondaryLanguage] ??
                    getStandardBilingualBlocks(
                      section.titleByLang?.vi ?? sectionTitle,
                      prefs.secondaryLanguage,
                      pBlocks
                    ) ??
                    []
                  : [];
                const sBlocks =
                  rawSecondaryCandidate.length > 0 &&
                  !areBilingualBlocksIdentical(pBlocks, rawSecondaryCandidate)
                    ? rawSecondaryCandidate
                    : [];
                const secondaryUnavailableNotice =
                  isBilingualActive && sBlocks.length === 0
                    ? getBilingualUnavailableNotice(
                        prefs.secondaryLanguage,
                        prefs.primaryLanguage
                      )
                    : undefined;
                const effectiveSundayCycle =
                  currentHour === 'EVENING_PRAYER_1' && resolvedDay.firstVespersContext
                    ? resolvedDay.firstVespersContext.sundayCycle
                    : resolvedDay.sundayCycle;
                const primaryClosingAntiphon = resolveClosingAntiphonForSection(
                  displayedHourSections,
                  sectionIdx,
                  (sec) => pickLocalized(sec.titleByLang, lang) ?? sec.id,
                  (sec) => pickLocalized(sec.blocksByLang, lang) ?? [],
                  (sec) => sec.citation,
                  effectiveSundayCycle
                );
                const secondaryClosingAntiphon =
                  sBlocks.length > 0
                    ? resolveClosingAntiphonForSection(
                        displayedHourSections,
                        sectionIdx,
                        (sec) =>
                          sec.titleByLang?.[prefs.secondaryLanguage] ??
                          localizeLiturgySectionTitle(
                            sec.titleByLang?.vi ?? sec.id,
                            prefs.secondaryLanguage
                          ),
                        (sec) => sec.blocksByLang?.[prefs.secondaryLanguage] ?? [],
                        (sec) => sec.citation,
                        effectiveSundayCycle
                      )
                    : null;
                const isInvitatoryPsalmSection =
                  Boolean(invitatoryPsalmSectionId) &&
                  section.id === invitatoryPsalmSectionId;
                const isComplineHymnSection =
                  Boolean(complineHymnSectionId) &&
                  section.id === complineHymnSectionId;
                const isComplineMarianSection =
                  Boolean(complineMarianSectionId) &&
                  section.id === complineMarianSectionId;
                const isOurFatherSection =
                  Boolean(ourFatherSectionId) && section.id === ourFatherSectionId;
                const isClosingRiteSection =
                  Boolean(closingRiteSectionId) && section.id === closingRiteSectionId;

                if (isOurFatherSection) {
                  return (
                    <section
                      key={section.id}
                      id={`hour-section-${section.id}`}
                      className="scroll-mt-24"
                    >
                      <OurFatherSectionBlock
                        lang={lang}
                        secondaryLang={isBilingualActive ? prefs.secondaryLanguage : undefined}
                      />
                    </section>
                  );
                }

                if (isClosingRiteSection) {
                  return (
                    <section
                      key={section.id}
                      id={`hour-section-${section.id}`}
                      className="scroll-mt-24"
                    >
                      <ClosingRiteSectionBlock
                        lang={lang}
                        secondaryLang={isBilingualActive ? prefs.secondaryLanguage : undefined}
                        presiderRole={presiderRole}
                        onSelectRole={handleSelectPresiderRole}
                      />
                    </section>
                  );
                }

                const bookmarkId = buildPassageBookmarkId({
                  kind: 'HOUR',
                  dateISO: resolvedDay.localDateISO,
                  hour: currentHour,
                  sectionId: section.id,
                  invitatoryPsalm: isInvitatoryPsalmSection ? invitatoryPsalm : undefined,
                  complineHymn: isComplineHymnSection ? effectiveComplineHymn : undefined,
                });
                const isBookmarked = bookmarkedIdSet.has(bookmarkId);
                const hourContextLabel = getHourLabel(currentHour, lang);

                const prevSection = sectionIdx > 0 ? displayedHourSections[sectionIdx - 1] : null;
                const currentCanonicalTitle = section.titleByLang?.vi ?? sectionTitle;
                const prevCanonicalTitle = prevSection
                  ? (prevSection.titleByLang?.vi ??
                      pickLocalized(prevSection.titleByLang, lang) ??
                      prevSection.id)
                  : '';
                const showPsalmodyDivider =
                  sectionIdx > 0 &&
                  (isPsalmOrCanticleTitle(currentCanonicalTitle) ||
                    isPsalmOrCanticleTitle(prevCanonicalTitle));

                return (
                  <section
                    key={section.id}
                    id={`hour-section-${section.id}`}
                    data-psalmody-divider={showPsalmodyDivider ? 'true' : undefined}
                    className={
                      showPsalmodyDivider
                        ? 'space-y-3 scroll-mt-24 pt-7 mt-2 border-t border-[var(--v-border)]/70'
                        : 'space-y-3 scroll-mt-24'
                    }
                  >
                    {isInvitatoryPsalmSection && (
                      <InvitatoryPsalmSelector
                        selectedId={effectiveInvitatoryPsalm}
                        onSelect={(id) => {
                          setInvitatoryPsalm(id);
                          setInvitatoryManualChoice(id);
                        }}
                        lang={lang}
                      />
                    )}
                    {isComplineHymnSection && (
                      <ComplineHymnSelector
                        selectedId={effectiveComplineHymn}
                        onSelect={setComplineHymnOverride}
                        lang={lang}
                      />
                    )}
                    {isComplineMarianSection && (
                      <ComplineMarianSelector
                        selectedId={effectiveComplineMarian}
                        onSelect={setComplineMarianOverride}
                        lang={lang}
                      />
                    )}
                    {(() => {
                      const isReadingSection = isScriptureReadingTitle(
                        section.titleByLang?.vi ?? sectionTitle
                      );
                      const isMagnificatSection =
                        /thánh\s*ca\s*tin\s*mừng.*linh\s*hồn\s*tôi\s*ngợi\s*khen|magnificat/i.test(
                          sectionTitle
                        );
                      return (
                        <div
                          className={
                            isReadingSection
                              ? 'flex items-center justify-between gap-2 min-w-0'
                              : isMagnificatSection
                                ? 'flex items-start justify-between gap-2 min-w-0'
                                : 'flex flex-wrap items-center justify-between gap-2'
                          }
                          data-testid={
                            isReadingSection
                              ? 'reading-section-header'
                              : isMagnificatSection
                                ? 'magnificat-section-header'
                                : undefined
                          }
                        >
                          {isMagnificatSection ? (
                            <div className="min-w-0 flex-1">
                              <h3
                                className="font-reader-subheading flex items-start gap-1.5 leading-snug"
                                style={{ color: 'var(--v-rubric)' }}
                                data-testid="magnificat-section-heading"
                              >
                                <span aria-hidden="true" className="shrink-0">
                                  —
                                </span>
                                <BookOpen
                                  className="w-4 h-4 shrink-0 mt-1"
                                  aria-hidden="true"
                                />
                                <span>{sectionTitle}</span>
                              </h3>
                              <p
                                className="font-reader-note italic font-medium mt-0.5 pl-6"
                                style={{ color: 'var(--v-rubric)' }}
                                data-testid="magnificat-section-citation"
                              >
                                {localizeCitation(section.citation || 'Lc 1,46-55', lang)}
                              </p>
                            </div>
                          ) : (
                            <h3
                              className={`font-reader-subheading${isReadingSection ? ' shrink-0' : ''}`}
                              style={{ color: 'var(--v-rubric)' }}
                            >
                              {sectionTitle}
                            </h3>
                          )}
                          <div
                            className={`flex flex-wrap items-center justify-end gap-2${isReadingSection ? ' min-w-0' : ' shrink-0'}`}
                          >
                            {(currentHour === 'OFFICE_OF_READINGS' ||
                              currentHour === 'MORNING_PRAYER') &&
                              firstHourOfDay === currentHour &&
                              (isInvitatoryPsalmSection ||
                                (!invitatoryPsalmSectionId && sectionIdx === 0)) && (
                                <button
                                  type="button"
                                  data-testid="invitatory-skip-btn"
                                  onClick={() => handleToggleSkipInvitatory(currentHour)}
                                  className="px-2.5 py-1 rounded-md border text-[11px] font-medium transition-opacity hover:opacity-80"
                                  style={{
                                    borderColor: 'var(--v-border)',
                                    backgroundColor: 'var(--v-bg-secondary)',
                                    color: 'var(--v-text-muted)',
                                  }}
                                >
                                  {getInvitatoryToggleLabels(lang).skipLabel}
                                </button>
                              )}
                            {(currentHour === 'OFFICE_OF_READINGS' ||
                              currentHour === 'MORNING_PRAYER') &&
                              firstHourOfDay !== currentHour &&
                              sectionIdx === 0 && (
                                <button
                                  type="button"
                                  data-testid="invitatory-restore-btn"
                                  onClick={() => handleToggleSkipInvitatory(currentHour)}
                                  className="px-2.5 py-1 rounded-md border text-[11px] font-medium transition-opacity hover:opacity-80"
                                  style={{
                                    borderColor: 'var(--v-border)',
                                    backgroundColor: 'var(--v-bg-secondary)',
                                    color: 'var(--v-accent)',
                                  }}
                                >
                                  {getInvitatoryToggleLabels(lang).restoreLabel}
                                </button>
                              )}
                            {section.citation && !isMagnificatSection && (
                              <span
                                data-testid={isReadingSection ? 'reading-citation' : undefined}
                                className={
                                  isReadingSection
                                    ? 'font-reader-note italic font-medium text-right truncate'
                                    : 'font-reader-note font-medium'
                                }
                                style={{
                                  color: isReadingSection
                                    ? 'var(--v-rubric)'
                                    : 'var(--v-text-muted)',
                                }}
                                title={localizeCitation(section.citation, lang)}
                              >
                                {localizeCitation(section.citation, lang)}
                              </span>
                            )}
                            <PassageBookmarkButton
                              isBookmarked={isBookmarked}
                              passageTitle={sectionTitle}
                              onToggle={() => {
                                const { excerpt, fullText } = extractPassageText(pBlocks);
                                handleTogglePassageBookmark({
                                  id: bookmarkId,
                                  kind: 'HOUR',
                                  dateISO: resolvedDay.localDateISO,
                                  formattedDate,
                                  celebrationTitle: displayedCelebration.title,
                                  contextLabel: hourContextLabel,
                                  title: sectionTitle,
                                  citation: section.citation,
                                  excerpt,
                                  fullText,
                                  branchCode: prefs.branchCode,
                                  lang,
                                  hour: currentHour,
                                  sectionId: section.id,
                                  invitatoryPsalm: isInvitatoryPsalmSection
                                    ? invitatoryPsalm
                                    : undefined,
                                  complineHymn: isComplineHymnSection
                                    ? effectiveComplineHymn
                                    : undefined,
                                });
                              }}
                            />
                          </div>
                        </div>
                      );
                    })()}
                    {altVariants && (() => {
                      const isHymnVariantSwitcher = /^thánh\s*thi\b|^hymn\b/i.test(sectionTitle);
                      return (
                      <div
                        data-testid={
                          isHymnVariantSwitcher
                            ? 'hymn-variant-switcher'
                            : 'collect-variant-switcher'
                        }
                        role="group"
                        aria-label={
                          isHymnVariantSwitcher
                            ? uiLabel(lang, 'selectHymnAria')
                            : uiLabel(lang, 'selectCollectAria')
                        }
                        className="flex flex-wrap items-center gap-2 pt-1 pb-1"
                      >
                        {altVariants.map((variant, vIdx) => {
                          const isSelectedVariant = vIdx === activeVariantIdx;
                          return (
                            <button
                              key={`${section.id}-var-${vIdx}`}
                              type="button"
                              aria-pressed={isSelectedVariant}
                              onClick={() =>
                                setSelectedCollectVariants((prev) => ({
                                  ...prev,
                                  [section.id]: vIdx,
                                }))
                              }
                              className="px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors min-h-[34px] cursor-pointer"
                              style={{
                                borderColor: isSelectedVariant
                                  ? 'var(--v-accent)'
                                  : 'var(--v-border)',
                                backgroundColor: isSelectedVariant
                                  ? 'var(--v-accent-soft)'
                                  : 'var(--v-bg-secondary)',
                                color: isSelectedVariant
                                  ? 'var(--v-accent)'
                                  : 'var(--v-text-muted)',
                              }}
                            >
                              {variant.label}
                            </button>
                          );
                        })}
                      </div>
                      );
                    })()}
                    {(() => {
                      const flatSectionMeta =
                        section.psalmTitle || section.psalmSubtitle || section.psalmEpigraph
                          ? {
                              psalmTitle: section.psalmTitle,
                              psalmSubtitle: section.psalmSubtitle,
                              psalmEpigraph: section.psalmEpigraph,
                            }
                          : undefined;
                      const primaryPsalmMeta =
                        section.psalmMetaByLang?.[lang] ??
                        (lang !== 'vi' ? section.psalmMetaByLang?.en : undefined) ??
                        flatSectionMeta;
                      const secondaryPsalmMeta = isBilingualActive
                        ? section.psalmMetaByLang?.[prefs.secondaryLanguage] ??
                          (prefs.secondaryLanguage !== 'vi'
                            ? section.psalmMetaByLang?.en
                            : undefined) ??
                          flatSectionMeta
                        : undefined;
                      return (
                        <StructuredLiturgyRenderer
                          primaryBlocks={pBlocks}
                          secondaryBlocks={sBlocks}
                          primaryLangLabel={primaryLangLabel}
                          secondaryLangLabel={secondaryLangLabel}
                          sectionTitle={sectionTitle}
                          sectionCitation={section.citation}
                          closingAntiphon={primaryClosingAntiphon}
                          secondaryClosingAntiphon={secondaryClosingAntiphon}
                          psalmodyClosing={section.psalmodyClosing}
                          psalmMeta={primaryPsalmMeta}
                          secondaryPsalmMeta={secondaryPsalmMeta}
                          sundayCycle={effectiveSundayCycle}
                          secondaryUnavailableNotice={secondaryUnavailableNotice}
                        />
                      );
                    })()}
                  </section>
                );
              })}
            </div>
            )}
          </>
        ) : (
          <>
            <header
              className="pb-5 border-b space-y-2.5"
              style={{ borderColor: 'var(--v-border)' }}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p
                    className="font-reader-tag font-semibold uppercase tracking-widest"
                    style={{ color: 'var(--v-rubric)' }}
                  >
                    {t('tabMass', prefs.primaryLanguage)} · {t('sundayCycle', prefs.primaryLanguage)}{' '}
                    {resolvedDay.sundayCycle} ·{' '}
                    {resolvedDay.weekdayCycle === 'ODD'
                      ? t('cycleOdd', prefs.primaryLanguage)
                      : t('cycleEven', prefs.primaryLanguage)}
                  </p>
                  <h2 className="font-reader-title font-semibold mt-1">
                    {displayedCelebration.title}
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-2 sm:gap-3 min-w-0 max-w-full">
                  {!resolvedDay.alleluiaEnabled && (
                    <p className="font-reader-rubric italic" style={{ color: 'var(--v-rubric)' }}>
                      {uiLabel(lang, 'lentAlleluiaNote')}
                    </p>
                  )}
                  <CopyLinkButton
                    compact
                    testId="liturgy-mass-copy-link-btn"
                    path={buildLiturgyPath({
                      dateISO: resolvedDay.localDateISO,
                      subModule: 'MASS',
                      lang,
                    })}
                    contextTitle={`${t('tabMass', lang)} — ${displayedCelebration.title}`}
                  />
                  {onToggleDistractionFree && !distractionFree && (
                    <button
                      type="button"
                      onClick={onToggleDistractionFree}
                      aria-pressed={false}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold transition-opacity hover:opacity-85 min-h-[44px]"
                      style={{
                        borderColor: 'var(--v-border)',
                        backgroundColor: 'var(--v-bg-secondary)',
                        color: 'var(--v-text-primary)',
                      }}
                    >
                      <Maximize2 className="w-3.5 h-3.5" style={{ color: 'var(--v-accent)' }} aria-hidden="true" />
                      <span>{uiLabel(lang, 'distractionFreeEnter')}</span>
                    </button>
                  )}
                </div>
              </div>
              {useVerbatimMissalMass && activeMissalFeast ? (
                <p className="font-reader-note" style={{ color: 'var(--v-text-muted)' }}>
                  {uiLabel(lang, 'missalSourcePrefix')}{' '}
                  <button
                    type="button"
                    onClick={() => handleSelectSubModule('MISSAL')}
                    className="underline underline-offset-2 hover:opacity-80 font-medium"
                    style={{ color: 'var(--v-accent)' }}
                  >
                    {uiLabel(lang, 'missalSourceBookName')}
                  </button>
                </p>
              ) : lectionaryResult && massReadings.length > 0 ? (
                <p className="font-reader-note" style={{ color: 'var(--v-text-muted)' }}>
                  {uiLabel(lang, 'missalSourcePrefix')} {lectionaryResult.sourceLabel}
                </p>
              ) : null}
            </header>

            <div className="space-y-10">
              {massReadings.length === 0 && activeMissalPrayers.length === 0 && (
                <div
                  data-testid="mass-readings-unavailable-notice"
                  className="rounded-xl border p-6 sm:p-8 text-center space-y-3"
                  style={{
                    borderColor: 'var(--v-border)',
                    backgroundColor: 'var(--v-bg-secondary)',
                  }}
                >
                  <BookOpen
                    className="w-7 h-7 mx-auto opacity-80"
                    style={{ color: 'var(--v-accent)' }}
                    aria-hidden="true"
                  />
                  <h3 className="text-base sm:text-lg font-semibold">
                    {uiLabel(lang, 'massUnavailableTitle')}
                  </h3>
                  <p
                    className="text-sm max-w-xl mx-auto leading-relaxed"
                    style={{ color: 'var(--v-text-muted)' }}
                  >
                    {uiLabel(lang, 'massUnavailableBody')}
                  </p>
                  <div className="pt-1 flex flex-wrap items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleSelectSubModule('HOURS')}
                      className="px-4 py-2 rounded-lg border text-xs font-semibold transition-opacity hover:opacity-85 min-h-[40px]"
                      style={{
                        borderColor: 'var(--v-accent)',
                        backgroundColor: 'var(--v-accent-soft)',
                        color: 'var(--v-accent)',
                      }}
                    >
                      {uiLabel(lang, 'backToLiturgyHours')}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectSubModule('MISSAL')}
                      className="px-4 py-2 rounded-lg border text-xs font-semibold transition-opacity hover:opacity-85 min-h-[40px]"
                      style={{
                        borderColor: 'var(--v-border)',
                        backgroundColor: 'var(--v-bg-elevated)',
                        color: 'var(--v-text-primary)',
                      }}
                    >
                      {uiLabel(lang, 'missalSourceBookName')}
                    </button>
                  </div>
                </div>
              )}
              {massReadings.map((reading) => {
                const rawLabel =
                  pickLocalized(reading.labelByLang, lang) ?? reading.partType;
                const label = formatMassReadingSectionLabel({
                  rawLabel,
                  partType: reading.partType,
                  isVincentian: isVincentianMassCelebration,
                  lang,
                });
                const citation =
                  pickLocalized(reading.citationByLang, lang) ?? '';
                const rubricIntro = pickLocalized(reading.rubricIntroByLang, lang);
                const psalmResponse = pickLocalized(reading.psalmResponseByLang, lang);

                // Automatically replace Alleluia in Lent for Gospel Acclamation
                const acclamationRaw = pickLocalized(reading.acclamationVerseByLang, lang);
                const effectiveAcclamation =
                  reading.partType === 'GOSPEL_ACCLAMATION' && !resolvedDay.alleluiaEnabled
                    ? pickLocalized(LENT_ACCLAMATION_BY_LANG, lang)
                    : acclamationRaw;

                const pBlocks = pickLocalized(reading.blocksByLang, lang) ?? [];
                const isMassBilingualActive =
                  prefs.bilingualEnabled && prefs.secondaryLanguage !== prefs.primaryLanguage;
                const rawMassSecondary = isMassBilingualActive
                  ? reading.blocksByLang?.[prefs.secondaryLanguage] ?? []
                  : [];
                const sBlocks =
                  rawMassSecondary.length > 0 &&
                  !areBilingualBlocksIdentical(pBlocks, rawMassSecondary)
                    ? rawMassSecondary
                    : [];
                const massSecondaryUnavailableNotice =
                  isMassBilingualActive && sBlocks.length === 0
                    ? getBilingualUnavailableNotice(
                        prefs.secondaryLanguage,
                        prefs.primaryLanguage
                      )
                    : undefined;
                const readingBookmarkId = buildPassageBookmarkId({
                  kind: 'MASS',
                  dateISO: resolvedDay.localDateISO,
                  massMode: massReadingMode,
                  readingId: reading.id,
                });
                const isReadingBookmarked = bookmarkedIdSet.has(readingBookmarkId);

                return (
                  <section
                    key={reading.id}
                    id={`reading-${reading.id}`}
                    className="space-y-3 pb-8 border-b last:border-b-0 last:pb-0 scroll-mt-24"
                    style={{ borderColor: 'var(--v-border)' }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3
                        className="font-reader-subheading"
                        style={{ color: 'var(--v-rubric)' }}
                      >
                        {label}
                      </h3>
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {citation && (
                          <span
                            className="font-reader-note font-semibold tracking-wide"
                            style={{ color: 'var(--v-text-muted)' }}
                          >
                            {localizeCitation(citation, lang)}
                          </span>
                        )}
                        <PassageBookmarkButton
                          isBookmarked={isReadingBookmarked}
                          passageTitle={label}
                          onToggle={() => {
                            const extraLead = [
                              psalmResponse
                                ? `${uiLabel(lang, 'psalmResponseLabel')} ${psalmResponse}`
                                : '',
                              effectiveAcclamation ?? '',
                            ]
                              .filter(Boolean)
                              .join('\n');
                            const { excerpt, fullText } = extractPassageText(
                              pBlocks,
                              extraLead
                            );
                            handleTogglePassageBookmark({
                              id: readingBookmarkId,
                              kind: 'MASS',
                              dateISO: resolvedDay.localDateISO,
                              formattedDate,
                              celebrationTitle: displayedCelebration.title,
                              contextLabel: t('tabMass', lang),
                              title: label,
                              citation: citation || undefined,
                              excerpt,
                              fullText,
                              branchCode: prefs.branchCode,
                              lang,
                              massMode: massReadingMode,
                              readingId: reading.id,
                            });
                          }}
                        />
                        <ShareContentButton
                          compact
                          target={{
                            kind: 'MASS',
                            dateISO: resolvedDay.localDateISO,
                            mode: massReadingMode,
                            branchCode: prefs.branchCode,
                            lang,
                            readingId: reading.id,
                          }}
                          title={
                            citation
                              ? `${label} (${localizeCitation(citation, lang)}) — ${displayedCelebration.title}`
                              : `${label} — ${displayedCelebration.title}`
                          }
                          subtitle={`${t('brandTitle', lang)} · ${formattedDate}`}
                          excerpt={pBlocks.find((b) => b.text)?.text}
                          ariaLabel={`${uiLabel(lang, 'shareButton')}: ${label}`}
                        />
                      </div>
                    </div>

                    {prefs.showRubrics && rubricIntro && (
                      <p className="font-reader-rubric italic" style={{ color: 'var(--v-rubric)' }}>
                        {rubricIntro}
                      </p>
                    )}

                    {psalmResponse && (
                      <div
                        className="px-4 py-3 rounded-lg border font-reader font-medium"
                        style={{
                          backgroundColor: 'var(--v-bg-secondary)',
                          borderColor: 'var(--v-border)',
                        }}
                      >
                        <span
                          className="font-reader-tag font-semibold uppercase tracking-wider mr-2"
                          style={{ color: 'var(--v-rubric)' }}
                        >
                          {uiLabel(lang, 'psalmResponseLabel')}
                        </span>
                        {psalmResponse}
                      </div>
                    )}

                    {effectiveAcclamation && (
                      <div
                        className="px-4 py-3 rounded-lg border font-reader font-medium"
                        style={{
                          backgroundColor: 'var(--v-accent-soft)',
                          borderColor: 'var(--v-border)',
                          color: 'var(--v-text-primary)',
                        }}
                      >
                        {effectiveAcclamation}
                      </div>
                    )}

                    <StructuredLiturgyRenderer
                      primaryBlocks={pBlocks}
                      secondaryBlocks={sBlocks}
                      primaryLangLabel={primaryLangLabel}
                      secondaryLangLabel={secondaryLangLabel}
                      enablePsalmodyClosure={false}
                      secondaryUnavailableNotice={massSecondaryUnavailableNotice}
                    />
                  </section>
                );
              })}

              {/* Verbatim Mass Prayers, Preface & Solemn Blessing from Sách Lễ Gia Đình Vinh Sơn */}
              {activeMissalPrayers.length > 0 && (
                <section
                  className="pt-8 border-t space-y-6"
                  style={{ borderColor: 'var(--v-border)' }}
                >
                  <h3
                    className="font-reader-tag font-semibold uppercase tracking-widest"
                    style={{ color: 'var(--v-accent)' }}
                  >
                    {uiLabel(lang, 'missalMassPrayersHeading')}
                  </h3>
                  <div className="space-y-6">
                    {activeMissalPrayers.map((part, idx) => {
                      const isRubricOnly =
                        part.partType === 'GLORIA_RUBRIC' || part.partType === 'CREDO_RUBRIC';
                      if (isRubricOnly) {
                        return (
                          <p
                            key={`mp-${idx}`}
                            className="font-reader-rubric italic font-medium"
                            style={{ color: 'var(--v-rubric)' }}
                          >
                            {part.label}
                          </p>
                        );
                      }
                      return (
                        <div
                          key={`mp-${idx}`}
                          className="space-y-2.5 pb-6 border-b last:border-b-0 last:pb-0"
                          style={{ borderColor: 'var(--v-border)' }}
                        >
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <h4
                              className="font-reader-subheading"
                              style={{ color: 'var(--v-rubric)' }}
                            >
                              {part.label}
                            </h4>
                            {part.citation && (
                              <span
                                className="font-reader-note font-semibold tracking-wide"
                                style={{ color: 'var(--v-text-muted)' }}
                              >
                                {part.citation}
                              </span>
                            )}
                          </div>
                          {part.subtitle && (
                            <p className="font-reader-rubric italic" style={{ color: 'var(--v-rubric)' }}>
                              {part.subtitle}
                            </p>
                          )}
                          {part.lines && part.lines.length > 0 && (
                            <div
                              className="font-reader leading-[var(--v-reader-lh)] space-y-1 pl-4 border-l-2"
                              style={{ borderColor: 'var(--v-accent)' }}
                            >
                              {part.lines.map((ln, lIdx) => (
                                <p key={lIdx}>{ln}</p>
                              ))}
                            </div>
                          )}
                          {part.paragraphs && part.paragraphs.length > 0 && (
                            <div className="space-y-2.5 font-reader leading-[var(--v-reader-lh)]">
                              {part.paragraphs.map((p, pIdx) => (
                                <p key={pIdx}>{p}</p>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}
            </div>
          </>
        )}
      </article>
      )}

      {/* Compact Floating Action Bar on Mobile (< 640px collapsible Aa) & Tablet (sm..lg centered) */}
      {activeSubModule !== 'BOOKMARKS' && (
        <div
          data-testid="mobile-floating-reading-bar"
          role="toolbar"
          aria-label={uiLabel(lang, 'fabQuickControls')}
          className={`lg:hidden fixed right-3.5 max-w-[calc(100vw-1.75rem)] sm:right-auto sm:left-1/2 sm:-translate-x-1/2 sm:max-w-none z-30 ${
            distractionFree
              ? 'bottom-4'
              : 'bottom-[calc(4.25rem+env(safe-area-inset-bottom))]'
          } ${
            floatingBarVisible
              ? 'translate-y-0 opacity-100 pointer-events-auto transition-all duration-200'
              : 'translate-y-6 opacity-0 pointer-events-none transition-all duration-200'
          }`}
        >
          {!isFabExpanded && (
            <button
              type="button"
              data-testid="fab-aa-toggle"
              aria-expanded={isFabExpanded}
              aria-label={uiLabel(lang, 'fabToggleControls')}
              onClick={() => setIsFabExpanded(true)}
              className="sm:hidden w-11 h-11 rounded-full border shadow-lg backdrop-blur-md inline-flex items-center justify-center text-sm font-bold tracking-tight transition-colors hover:opacity-90"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--v-bg-elevated) 95%, transparent)',
                borderColor: 'var(--v-border)',
                color: 'var(--v-text-primary)',
              }}
            >
              Aa
            </button>
          )}

          <div
            className={`${
              isFabExpanded ? 'flex' : 'hidden sm:flex'
            } items-center gap-1 px-2 py-1.5 rounded-2xl border shadow-lg backdrop-blur-md`}
            style={{
              backgroundColor: 'color-mix(in srgb, var(--v-bg-elevated) 95%, transparent)',
              borderColor: 'var(--v-border)',
            }}
          >
            <button
              type="button"
              data-testid="fab-font-dec"
              disabled={prefs.fontSizePx <= MIN_PRAYER_FONT_SIZE_PX}
              onClick={() =>
                updatePrefs({ fontSizePx: Math.max(MIN_PRAYER_FONT_SIZE_PX, prefs.fontSizePx - 1) })
              }
              aria-label={uiLabel(lang, 'fabDecreaseFont')}
              className="min-h-[44px] min-w-[44px] px-2.5 rounded-xl text-xs font-bold tabular-nums transition-colors disabled:opacity-40 hover:opacity-80 shrink-0"
              style={{
                backgroundColor: 'var(--v-bg-secondary)',
                color: 'var(--v-text-primary)',
              }}
            >
              A−
            </button>

            <button
              type="button"
              data-testid="fab-font-inc"
              disabled={prefs.fontSizePx >= MAX_PRAYER_FONT_SIZE_PX}
              onClick={() =>
                updatePrefs({ fontSizePx: Math.min(MAX_PRAYER_FONT_SIZE_PX, prefs.fontSizePx + 1) })
              }
              aria-label={uiLabel(lang, 'fabIncreaseFont')}
              className="min-h-[44px] min-w-[44px] px-2.5 rounded-xl text-sm font-bold tabular-nums transition-colors disabled:opacity-40 hover:opacity-80 shrink-0"
              style={{
                backgroundColor: 'var(--v-bg-secondary)',
                color: 'var(--v-text-primary)',
              }}
            >
              A+
            </button>

            {onToggleDistractionFree && (
              <button
                type="button"
                data-testid="fab-focus-toggle"
                onClick={onToggleDistractionFree}
                aria-pressed={distractionFree}
                aria-label={
                  distractionFree
                    ? uiLabel(lang, 'distractionFreeExit')
                    : uiLabel(lang, 'distractionFreeEnter')
                }
                className="min-h-[44px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                style={{
                  backgroundColor: distractionFree
                    ? 'var(--v-accent)'
                    : 'var(--v-accent-soft)',
                  color: distractionFree
                    ? 'var(--v-accent-contrast)'
                    : 'var(--v-accent)',
                }}
              >
                {distractionFree ? (
                  <Minimize2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                ) : (
                  <Maximize2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
                <span>
                  {distractionFree
                    ? uiLabel(lang, 'fabExitShort')
                    : uiLabel(lang, 'fabFocusShort')}
                </span>
              </button>
            )}

            <button
              type="button"
              data-testid="fab-scroll-top"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              aria-label={uiLabel(lang, 'fabScrollTop')}
              className="min-h-[44px] min-w-[44px] rounded-xl inline-flex items-center justify-center transition-colors hover:opacity-80 shrink-0"
              style={{
                backgroundColor: 'var(--v-bg-secondary)',
                color: 'var(--v-text-primary)',
              }}
            >
              <ArrowUp className="w-4 h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              data-testid="fab-collapse-btn"
              onClick={() => setIsFabExpanded(false)}
              aria-label={uiLabel(lang, 'fabCollapseControls')}
              className="sm:hidden min-h-[44px] min-w-[44px] rounded-xl inline-flex items-center justify-center transition-colors hover:opacity-80 shrink-0"
              style={{
                backgroundColor: 'var(--v-bg-secondary)',
                color: 'var(--v-text-muted)',
              }}
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      <KpvBookBrowserModal
        open={kpvBookOpen}
        onClose={() => setKpvBookOpen(false)}
        lang={lang}
        initialPsalterWeek={resolvedDay.psalterWeek}
        initialDayOfWeek={activeDateParts.dayOfWeek}
        initialHour={currentHour}
        initialMonth={Number(resolvedDay.localDateISO.slice(5, 7)) || 9}
        initialSeason={resolvedDay.season}
      />
    </div>
  );
}
