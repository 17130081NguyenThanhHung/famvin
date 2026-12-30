import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarCheck2,
  ChevronDown,
  ChevronUp,
  CloudUpload,
  Copy,
  Eye,
  Filter,
  Layers,
  Loader2,
  PenLine,
  Plus,
  RotateCcw,
} from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { computeSeasonalContext } from '../../engine/easter-calendar';
import { detectDeviceTimezone, getLocalClockSnapshot } from '../../engine/timezone-clock';
import type {
  CommonOfSaintsCode,
  HourSectionItem,
  HourSlotsOverrideMap,
  LiturgicalHourType,
  LiturgicalSlotId,
  SlotContentOverride,
} from '../../types/liturgy';
import { getHourLabel } from '../../lib/i18n';
import {
  isScriptureReadingTitle,
  normalizeHourSectionItemReadings,
  realignHourSectionItemAntiphons,
  resolveClosingAntiphonForSection,
} from '../../lib/liturgy-block-format';
import { isRichHtmlContent, richHtmlToPlainText } from '../../lib/rich-text-sanitizer';
import { SafeRichTextRenderer } from '../common/SafeRichTextRenderer';
import { LiturgicalRichTextEditor } from './LiturgicalRichTextEditor';
import {
  applyResolvedSlotsToHourSections,
  clearSlotOverrideSparse,
  cloneHourSlotsBetweenLayers,
  COMMON_OF_SAINTS_LABEL_MAP,
  COMMON_OF_SAINTS_OPTIONS,
  DAY_OF_WEEK_LABELS_VI,
  extractSlotsFromHourSections,
  getApplicableSlotsForHour,
  getSeasonLayerLabelVi,
  getSlotDisplayLabel,
  inferDefaultCommonOfSaints,
  LITURGICAL_SLOT_DEFINITIONS,
  makeCommonLayerKey,
  makeFeastLayerKey,
  makePsalterLayerKey,
  makeSeasonLayerKey,
  makeVincentianLayerKey,
  PSALTER_WEEK_ROMAN,
  resolveHourSlotsWithInheritance,
  SEASON_LAYER_OPTIONS,
  setSlotOverrideSparse,
  type InheritanceLayerInput,
  type ResolvedSlotEntry,
  type SeasonalLayerCode,
} from '../../services/liturgical-slot-inheritance';
import {
  loadKpvCommonHourSections,
  loadKpvPsalterHourSections,
  loadKpvSeasonHourSections,
} from '../../lib/kpv-slot-fallback-loader';
import { StructuredLiturgyRenderer } from '../liturgy/StructuredLiturgyRenderer';
import { SlotCloneModal } from './SlotCloneModal';
import { CelebrationHoursStatusTable } from './CelebrationHoursStatusTable';
import {
  getWeekFilterOptionsForSeason,
  resolveCelebrationDateISOForYear,
  resolvePsalterWeekFromFilter,
  type AdminSeasonFilterValue,
  type AdminWeekFilterValue,
} from '../../services/admin-liturgy-filter';
import { normalizeSeasonLayerCode } from '../../services/liturgical-slot-inheritance';
import {
  buildCelebrationHourStatusRows,
  bulkAssignCommonOfSaints,
  bulkClearSlotsForCelebrations,
  bulkCloneSlotsToCelebrations,
  bulkSetTeDeumForCelebrations,
  type CelebrationLayerScope,
} from '../../services/admin-liturgy-bulk';
import {
  filterAdminHourSlots,
  filterAndSortAdminCelebrations,
  getCelebrationRankLabelVi,
  type AdminCelebrationOverrideFilter,
  type AdminCelebrationRankFilter,
  type AdminCelebrationSortMode,
  type AdminSlotStatusFilter,
} from '../../services/admin-advanced-filter';
import { AdminFilterStatusStrip, AdminKeywordSearchInput } from './AdminKeywordSearchInput';

type EditorLayerTab = 'PSALTER' | 'SEASON' | 'GENERAL_FEAST' | 'VINCENTIAN_FEAST' | 'COMMON';

const ALL_HOURS: LiturgicalHourType[] = [
  'OFFICE_OF_READINGS',
  'MORNING_PRAYER',
  'MIDDAY_TERCE',
  'MIDDAY_SEXT',
  'MIDDAY_NONE',
  'EVENING_PRAYER_1',
  'EVENING_PRAYER_2',
  'NIGHT_PRAYER',
];

const INVITATORY_PSALM_CHOICES: readonly { id: '94' | '99' | '66' | '23'; label: string }[] = [
  { id: '94', label: 'Tv 94 (95)' },
  { id: '99', label: 'Tv 99 (100)' },
  { id: '66', label: 'Tv 66 (67)' },
  { id: '23', label: 'Tv 23 (24)' },
];

interface SlotBasedLiturgyEditorProps {
  lang: string;
  onNotify: (msg: string) => void;
}

export function SlotBasedLiturgyEditor({ lang, onNotify }: SlotBasedLiturgyEditorProps) {
  const { cms, updateCms, unsavedChangesCount, cloudSyncStatus, publishCmsToCloud } = useAppData();

  const todayLiturgical = useMemo(() => {
    const snap = getLocalClockSnapshot(new Date(), detectDeviceTimezone());
    const seasonal = computeSeasonalContext(snap.localDateISO);
    return {
      localDateISO: snap.localDateISO,
      year: snap.year,
      dayOfWeek: seasonal.dayOfWeek,
      seasonLayer: normalizeSeasonLayerCode(seasonal.season),
      seasonWeek: Math.max(1, seasonal.seasonWeek),
      psalterWeek: seasonal.psalterWeek,
      displayDateVi: `${String(snap.day).padStart(2, '0')}/${String(snap.month).padStart(2, '0')}/${snap.year}`,
    };
  }, []);

  // Top context state
  const [layerTab, setLayerTab] = useState<EditorLayerTab>('VINCENTIAN_FEAST');
  const [selectedHour, setSelectedHour] = useState<LiturgicalHourType>('MORNING_PRAYER');
  const [editLang, setEditLang] = useState<string>(lang || 'vi');

  // Layer 1 (Psalter Base) & Fallback Preview Context — synced to today's actual liturgical calendar
  const [psalterWeek, setPsalterWeek] = useState<1 | 2 | 3 | 4>(todayLiturgical.psalterWeek);
  const [dayOfWeek, setDayOfWeek] = useState<number>(todayLiturgical.dayOfWeek);

  // Layer 2 (Seasonal) — synced to today's actual liturgical season
  const [selectedSeason, setSelectedSeason] = useState<SeasonalLayerCode>(
    todayLiturgical.seasonLayer
  );
  const [previewSeason, setPreviewSeason] = useState<SeasonalLayerCode>(
    todayLiturgical.seasonLayer
  );

  // Layer 5 (Common of Saints)
  const [selectedCommon, setSelectedCommon] = useState<CommonOfSaintsCode>('THANH_MUC_TU');

  // Layer 3 & 4 (General & Vincentian celebrations) advanced keyword + facet filters
  const [feastSearch, setFeastSearch] = useState('');
  const [rankFilter, setRankFilter] = useState<AdminCelebrationRankFilter>('ALL');
  const [overrideFilter, setOverrideFilter] = useState<AdminCelebrationOverrideFilter>('ALL');
  const [monthFilter, setMonthFilter] = useState<number | 'ALL'>('ALL');
  const [celebrationSortBy, setCelebrationSortBy] = useState<AdminCelebrationSortMode>('DATE_ASC');

  // Quick Scope Filter Bar: Liturgical Season + Week + In-Hour Slot filters
  const [seasonFilter, setSeasonFilter] = useState<AdminSeasonFilterValue>('ALL');
  const [weekFilter, setWeekFilter] = useState<AdminWeekFilterValue>('ALL');
  const [slotSearch, setSlotSearch] = useState('');
  const [slotStatusFilter, setSlotStatusFilter] = useState<AdminSlotStatusFilter>('ALL');

  const weekFilterOptions = useMemo(
    () => getWeekFilterOptionsForSeason(seasonFilter),
    [seasonFilter]
  );

  const hasActiveScopeFilter =
    seasonFilter !== 'ALL' ||
    weekFilter !== 'ALL' ||
    feastSearch.trim().length > 0 ||
    rankFilter !== 'ALL' ||
    overrideFilter !== 'ALL' ||
    monthFilter !== 'ALL' ||
    slotSearch.trim().length > 0 ||
    slotStatusFilter !== 'ALL';

  const handleChangeSeasonFilter = (nextSeason: AdminSeasonFilterValue) => {
    setSeasonFilter(nextSeason);
    setWeekFilter('ALL');
    if (nextSeason !== 'ALL') {
      setSelectedSeason(nextSeason);
      setPreviewSeason(nextSeason);
    }
  };

  const handleChangeWeekFilter = (nextWeek: AdminWeekFilterValue) => {
    setWeekFilter(nextWeek);
    const mappedPsalter = resolvePsalterWeekFromFilter(seasonFilter, nextWeek);
    if (mappedPsalter) {
      setPsalterWeek(mappedPsalter);
    }
  };

  const handleResetScopeFilters = () => {
    setSeasonFilter('ALL');
    setWeekFilter('ALL');
    setFeastSearch('');
    setRankFilter('ALL');
    setOverrideFilter('ALL');
    setMonthFilter('ALL');
    setSlotSearch('');
    setSlotStatusFilter('ALL');
  };

  const handleSyncFilterToToday = () => {
    const snap = getLocalClockSnapshot(new Date(), detectDeviceTimezone());
    const seasonal = computeSeasonalContext(snap.localDateISO);
    const seasonCode = normalizeSeasonLayerCode(seasonal.season);
    const weekStr = String(Math.max(1, seasonal.seasonWeek));
    setSeasonFilter(seasonCode);
    setWeekFilter(weekStr);
    setSelectedSeason(seasonCode);
    setPreviewSeason(seasonCode);
    setPsalterWeek(seasonal.psalterWeek);
    setDayOfWeek(seasonal.dayOfWeek);
    setFeastSearch('');
    setRankFilter('ALL');
    setOverrideFilter('ALL');
    setMonthFilter('ALL');
  };

  const sortCelebrationsByYearDate = useMemo(() => {
    return (a: (typeof cms.celebrations)[number], b: (typeof cms.celebrations)[number]) => {
      const isoA = resolveCelebrationDateISOForYear(a, todayLiturgical.year) ?? '9999-99-99';
      const isoB = resolveCelebrationDateISOForYear(b, todayLiturgical.year) ?? '9999-99-99';
      if (isoA !== isoB) return isoA.localeCompare(isoB);
      return (a.translations?.vi?.title ?? a.slug).localeCompare(
        b.translations?.vi?.title ?? b.slug,
        'vi'
      );
    };
  }, [todayLiturgical.year]);

  const vincentianCelebrations = useMemo(
    () =>
      cms.celebrations
        .filter(
          (c) =>
            c.calendarScope === 'VINCENTIAN_FAMILY' || c.calendarScope === 'BRANCH_SPECIFIC'
        )
        .sort(sortCelebrationsByYearDate),
    [cms.celebrations, sortCelebrationsByYearDate]
  );

  const generalCelebrations = useMemo(
    () =>
      cms.celebrations
        .filter((c) => c.calendarScope === 'GENERAL_ROMAN' || c.calendarScope === 'LOCAL')
        .sort(sortCelebrationsByYearDate),
    [cms.celebrations, sortCelebrationsByYearDate]
  );

  const [selectedVincentianSlug, setSelectedVincentianSlug] = useState<string>(
    () =>
      vincentianCelebrations.find((c) => c.slug.includes('vincent'))?.slug ??
      vincentianCelebrations[0]?.slug ??
      ''
  );
  const [selectedGeneralSlug, setSelectedGeneralSlug] = useState<string>(
    () => generalCelebrations[0]?.slug ?? ''
  );

  // Mobile/Tablet split toggle, Bulk Selection & Clone Modal
  const [mobilePane, setMobilePane] = useState<'SLOTS' | 'PREVIEW'>('SLOTS');
  const [cloneModalOpen, setCloneModalOpen] = useState(false);
  const [selectedBulkSlugs, setSelectedBulkSlugs] = useState<string[]>([]);
  const [bulkCloneTargetSlugs, setBulkCloneTargetSlugs] = useState<string[] | null>(null);
  const slotRowRefs = useRef<Partial<Record<LiturgicalSlotId, HTMLDivElement | null>>>({});

  // Clear bulk selection when switching layer tabs
  useEffect(() => {
    setSelectedBulkSlugs([]);
    setBulkCloneTargetSlugs(null);
  }, [layerTab]);

  // Draft slots explicitly promoted to edit mode even before user types first character
  const [editingSlotIds, setEditingSlotIds] = useState<Set<LiturgicalSlotId>>(new Set());
  const [expandedInheritedSlots, setExpandedInheritedSlots] = useState<Set<LiturgicalSlotId>>(
    new Set()
  );

  // Built-in KPV book JSON fallbacks loaded asynchronously for real inherited previews
  const [kpvFallbackState, setKpvFallbackState] = useState<{
    loading: boolean;
    psalterSections: HourSectionItem[];
    seasonSections: HourSectionItem[];
    commonSections: HourSectionItem[];
  }>({
    loading: false,
    psalterSections: [],
    seasonSections: [],
    commonSections: [],
  });

  const activeCelebration = useMemo(() => {
    if (layerTab === 'VINCENTIAN_FEAST') {
      return (
        vincentianCelebrations.find((c) => c.slug === selectedVincentianSlug) ??
        vincentianCelebrations[0] ??
        null
      );
    }
    if (layerTab === 'GENERAL_FEAST') {
      return (
        generalCelebrations.find((c) => c.slug === selectedGeneralSlug) ??
        generalCelebrations[0] ??
        null
      );
    }
    return null;
  }, [
    layerTab,
    vincentianCelebrations,
    selectedVincentianSlug,
    generalCelebrations,
    selectedGeneralSlug,
  ]);

  const effectiveCelebrationCommon: CommonOfSaintsCode | undefined = useMemo(() => {
    if (layerTab === 'COMMON') return selectedCommon;
    if (!activeCelebration) return undefined;
    const explicit = cms.celebrationCommonRefs?.[activeCelebration.slug];
    if (explicit) return explicit;
    return inferDefaultCommonOfSaints(activeCelebration, cms.saints);
  }, [layerTab, selectedCommon, activeCelebration, cms.celebrationCommonRefs, cms.saints]);

  const effectiveSeasonForChain: SeasonalLayerCode =
    layerTab === 'SEASON' ? selectedSeason : previewSeason;

  // Target layer key for the currently selected context
  const activeTarget = useMemo(() => {
    if (layerTab === 'PSALTER') {
      return {
        layerKey: makePsalterLayerKey(psalterWeek, dayOfWeek),
        labelVi: `Ca vịnh ${PSALTER_WEEK_ROMAN[psalterWeek]} · ${DAY_OF_WEEK_LABELS_VI[dayOfWeek]}`,
      };
    }
    if (layerTab === 'SEASON') {
      return {
        layerKey: makeSeasonLayerKey(selectedSeason),
        labelVi: `Phần Riêng ${getSeasonLayerLabelVi(selectedSeason)}`,
      };
    }
    if (layerTab === 'COMMON') {
      return {
        layerKey: makeCommonLayerKey(selectedCommon),
        labelVi: COMMON_OF_SAINTS_LABEL_MAP[selectedCommon],
      };
    }
    if (layerTab === 'GENERAL_FEAST') {
      const slug = activeCelebration?.slug ?? 'general-default';
      return {
        layerKey: makeFeastLayerKey(slug),
        labelVi: activeCelebration?.translations?.vi?.title ?? slug,
      };
    }
    const slug = activeCelebration?.slug ?? 'vincentian-default';
    return {
      layerKey: makeVincentianLayerKey(slug),
      labelVi: activeCelebration?.translations?.vi?.title ?? slug,
    };
  }, [layerTab, psalterWeek, dayOfWeek, selectedSeason, selectedCommon, activeCelebration]);

  // Reset transient editingSlotIds when switching target context or hour
  useEffect(() => {
    setEditingSlotIds(new Set());
    setExpandedInheritedSlots(new Set());
  }, [activeTarget.layerKey, selectedHour, editLang]);

  // Load real verbatim KPV book fallbacks asynchronously whenever Psalter/Season/Common/Hour changes
  useEffect(() => {
    let active = true;
    setKpvFallbackState((prev) => ({ ...prev, loading: true }));

    Promise.all([
      loadKpvPsalterHourSections(psalterWeek, dayOfWeek, selectedHour),
      effectiveSeasonForChain !== 'ORDINARY'
        ? loadKpvSeasonHourSections(effectiveSeasonForChain, selectedHour)
        : Promise.resolve([]),
      effectiveCelebrationCommon
        ? loadKpvCommonHourSections(effectiveCelebrationCommon, selectedHour)
        : Promise.resolve([]),
    ])
      .then(([psalterSections, seasonSections, commonSections]) => {
        if (!active) return;
        setKpvFallbackState({
          loading: false,
          psalterSections,
          seasonSections,
          commonSections,
        });
      })
      .catch(() => {
        if (!active) return;
        setKpvFallbackState({
          loading: false,
          psalterSections: [],
          seasonSections: [],
          commonSections: [],
        });
      });

    return () => {
      active = false;
    };
  }, [psalterWeek, dayOfWeek, selectedHour, effectiveSeasonForChain, effectiveCelebrationCommon]);

  const overridesBundle = cms.hourSlotOverrides ?? {};

  // Layer override counts for the 5 top tabs
  const layerTabCounts = useMemo(() => {
    const counts: Record<EditorLayerTab, number> = {
      PSALTER: 0,
      SEASON: 0,
      GENERAL_FEAST: 0,
      VINCENTIAN_FEAST: 0,
      COMMON: 0,
    };
    for (const [key, hoursMap] of Object.entries(overridesBundle)) {
      let slotCount = 0;
      for (const hMap of Object.values(hoursMap ?? {})) {
        slotCount += Object.keys(hMap ?? {}).length;
      }
      if (slotCount === 0) continue;
      if (key.startsWith('psalter:')) counts.PSALTER += slotCount;
      else if (key.startsWith('season:')) counts.SEASON += slotCount;
      else if (key.startsWith('feast:')) counts.GENERAL_FEAST += slotCount;
      else if (key.startsWith('vincentian:')) counts.VINCENTIAN_FEAST += slotCount;
      else if (key.startsWith('common:')) counts.COMMON += slotCount;
    }
    return counts;
  }, [overridesBundle]);

  // Build the ordered inheritance chain (top = currently edited layer -> bottom = Psalter Base)
  const layersTopToBottom: InheritanceLayerInput[] = useMemo(() => {
    const psalterKey = makePsalterLayerKey(psalterWeek, dayOfWeek);
    const seasonKey = makeSeasonLayerKey(effectiveSeasonForChain);

    const psalterBuiltIn = extractSlotsFromHourSections(
      kpvFallbackState.psalterSections,
      selectedHour,
      'vi'
    );
    const seasonBuiltIn = extractSlotsFromHourSections(
      kpvFallbackState.seasonSections,
      selectedHour,
      'vi'
    );
    const commonBuiltIn = extractSlotsFromHourSections(
      kpvFallbackState.commonSections,
      selectedHour,
      'vi'
    );

    const psalterLayer: InheritanceLayerInput = {
      kind: 'PSALTER_BASE',
      layerKey: psalterKey,
      labelVi: `Ca vịnh ${PSALTER_WEEK_ROMAN[psalterWeek]} · ${DAY_OF_WEEK_LABELS_VI[dayOfWeek]}`,
      cmsSlots: overridesBundle[psalterKey]?.[selectedHour],
      builtInSlots: psalterBuiltIn,
    };

    if (layerTab === 'PSALTER') {
      return [psalterLayer];
    }

    const seasonLayer: InheritanceLayerInput = {
      kind: 'SEASONAL',
      layerKey: seasonKey,
      labelVi: `Phần Riêng ${getSeasonLayerLabelVi(effectiveSeasonForChain)}`,
      cmsSlots: overridesBundle[seasonKey]?.[selectedHour],
      builtInSlots: seasonBuiltIn,
    };

    if (layerTab === 'SEASON') {
      return [seasonLayer, psalterLayer];
    }

    if (layerTab === 'COMMON') {
      const commonKey = makeCommonLayerKey(selectedCommon);
      return [
        {
          kind: 'COMMON_OF_SAINTS',
          layerKey: commonKey,
          labelVi: COMMON_OF_SAINTS_LABEL_MAP[selectedCommon],
          cmsSlots: overridesBundle[commonKey]?.[selectedHour],
          builtInSlots: commonBuiltIn,
        },
        ...(effectiveSeasonForChain !== 'ORDINARY' ? [seasonLayer] : []),
        psalterLayer,
      ];
    }

    const commonLayer: InheritanceLayerInput | null = effectiveCelebrationCommon
      ? {
          kind: 'COMMON_OF_SAINTS',
          layerKey: makeCommonLayerKey(effectiveCelebrationCommon),
          labelVi: COMMON_OF_SAINTS_LABEL_MAP[effectiveCelebrationCommon],
          cmsSlots: overridesBundle[makeCommonLayerKey(effectiveCelebrationCommon)]?.[selectedHour],
          builtInSlots: commonBuiltIn,
        }
      : null;

    if (layerTab === 'GENERAL_FEAST') {
      const fKey = activeTarget.layerKey;
      return [
        {
          kind: 'GENERAL_FEAST',
          layerKey: fKey,
          labelVi: activeTarget.labelVi,
          cmsSlots: overridesBundle[fKey]?.[selectedHour],
        },
        ...(commonLayer ? [commonLayer] : []),
        ...(effectiveSeasonForChain !== 'ORDINARY' ? [seasonLayer] : []),
        psalterLayer,
      ];
    }

    // Layer 4: Vincentian Feast (checks Layer 4 -> Layer 3 General Feast if any -> Common Buffer -> Season -> Psalter Base)
    const vKey = activeTarget.layerKey;
    const fKey = activeCelebration ? makeFeastLayerKey(activeCelebration.slug) : '';
    const generalMirrorSlots = fKey ? overridesBundle[fKey]?.[selectedHour] : undefined;

    return [
      {
        kind: 'VINCENTIAN_FEAST',
        layerKey: vKey,
        labelVi: activeTarget.labelVi,
        cmsSlots: overridesBundle[vKey]?.[selectedHour],
      },
      ...(generalMirrorSlots
        ? [
            {
              kind: 'GENERAL_FEAST' as const,
              layerKey: fKey,
              labelVi: `${activeTarget.labelVi} (Lễ Giáo Hội)`,
              cmsSlots: generalMirrorSlots,
            },
          ]
        : []),
      ...(commonLayer ? [commonLayer] : []),
      ...(effectiveSeasonForChain !== 'ORDINARY' ? [seasonLayer] : []),
      psalterLayer,
    ];
  }, [
    layerTab,
    psalterWeek,
    dayOfWeek,
    effectiveSeasonForChain,
    selectedCommon,
    effectiveCelebrationCommon,
    activeTarget,
    activeCelebration,
    overridesBundle,
    selectedHour,
    kpvFallbackState,
  ]);

  const defaultTeDeumEnabled = useMemo(() => {
    if (activeCelebration) {
      return (
        activeCelebration.baseRankCode.includes('SOLEMNITY') ||
        activeCelebration.baseRankCode.includes('FEAST')
      );
    }
    return dayOfWeek === 0 && effectiveSeasonForChain !== 'LENT';
  }, [activeCelebration, dayOfWeek, effectiveSeasonForChain]);

  const resolvedSlots = useMemo(
    () =>
      resolveHourSlotsWithInheritance({
        hourType: selectedHour,
        lang: editLang,
        layersTopToBottom,
        defaultTeDeumEnabled,
      }),
    [selectedHour, editLang, layersTopToBottom, defaultTeDeumEnabled]
  );

  const applicableSlots = useMemo(() => getApplicableSlotsForHour(selectedHour), [selectedHour]);

  const overriddenCountInHour = useMemo(
    () =>
      applicableSlots.filter((def) => resolvedSlots[def.id]?.isOverriddenAtCurrentLayer).length,
    [applicableSlots, resolvedSlots]
  );

  // Assemble Live Preview sections from base KPV + all resolved slots
  const livePreviewSections: HourSectionItem[] = useMemo(() => {
    const baseSections =
      layerTab === 'COMMON' && kpvFallbackState.commonSections.length > 0
        ? kpvFallbackState.commonSections
        : layerTab === 'SEASON' && kpvFallbackState.seasonSections.length > 0
          ? kpvFallbackState.seasonSections
          : kpvFallbackState.psalterSections;

    const activeSlotIds = new Set<LiturgicalSlotId>();
    for (const def of applicableSlots) {
      const entry = resolvedSlots[def.id];
      if (!entry?.effectiveValue) continue;
      // Include slot if customized in CMS OR supplied by a higher layer (Common/Season) than Psalter Base
      if (
        entry.isOverriddenAtCurrentLayer ||
        (entry.sourceLayerKind && entry.sourceLayerKind !== 'PSALTER_BASE')
      ) {
        activeSlotIds.add(def.id);
      }
    }

    return applyResolvedSlotsToHourSections({
      baseSections,
      resolvedSlots,
      cmsActiveSlotIds: activeSlotIds,
      hourType: selectedHour,
      lang: editLang,
    }).sections;
  }, [
    layerTab,
    kpvFallbackState,
    applicableSlots,
    resolvedSlots,
    selectedHour,
    editLang,
  ]);

  // Sparse state updaters
  const commitSlotUpdate = (
    slotId: LiturgicalSlotId,
    updater: (prev: SlotContentOverride | undefined) => SlotContentOverride | null
  ) => {
    updateCms((prev) => {
      const current = prev.hourSlotOverrides?.[activeTarget.layerKey]?.[selectedHour]?.[slotId];
      const nextVal = updater(current);
      const nextOverrides = setSlotOverrideSparse(
        prev.hourSlotOverrides,
        activeTarget.layerKey,
        selectedHour,
        slotId,
        nextVal
      );
      return {
        ...prev,
        hourSlotOverrides: nextOverrides,
      };
    });
  };

  const handleClearSlot = (slotId: LiturgicalSlotId) => {
    setEditingSlotIds((prev) => {
      const next = new Set(prev);
      next.delete(slotId);
      return next;
    });
    updateCms((prev) => ({
      ...prev,
      hourSlotOverrides: clearSlotOverrideSparse(
        prev.hourSlotOverrides,
        activeTarget.layerKey,
        selectedHour,
        slotId
      ),
    }));
    onNotify(
      `Đã xóa phần riêng "${getSlotDisplayLabel(slotId, selectedHour, 'vi')}" — tự động kế thừa lại từ lớp mặc định.`
    );
  };

  const handlePromoteSlotToOverride = (
    slotId: LiturgicalSlotId,
    entry: ResolvedSlotEntry,
    prefillFromInherited = false
  ) => {
    setEditingSlotIds((prev) => new Set(prev).add(slotId));
    if (prefillFromInherited && entry.inheritedFallbackValue) {
      const fallbackText =
        entry.inheritedFallbackValue.textByLang?.[editLang] ??
        entry.inheritedFallbackValue.textByLang?.vi ??
        '';
      commitSlotUpdate(slotId, () => ({
        ...(fallbackText ? { textByLang: { [editLang]: fallbackText } } : {}),
        ...(entry.inheritedFallbackValue?.citation
          ? { citation: entry.inheritedFallbackValue.citation }
          : {}),
        ...(entry.inheritedFallbackValue?.invitatoryPsalmId
          ? { invitatoryPsalmId: entry.inheritedFallbackValue.invitatoryPsalmId }
          : {}),
        ...(typeof entry.inheritedFallbackValue?.teDeumEnabled === 'boolean'
          ? { teDeumEnabled: entry.inheritedFallbackValue.teDeumEnabled }
          : {}),
      }));
    }
  };

  const handleSetCommonRef = (slug: string, value: string) => {
    updateCms((prev) => {
      const nextRefs = { ...(prev.celebrationCommonRefs ?? {}) };
      if (!value || value === 'AUTO') {
        delete nextRefs[slug];
      } else {
        nextRefs[slug] = value as CommonOfSaintsCode;
      }
      return {
        ...prev,
        celebrationCommonRefs: nextRefs,
      };
    });
    onNotify('Đã cập nhật bộ Chung Các Thánh đệm cho lễ này.');
  };

  const activeCelebrationScope: CelebrationLayerScope | null =
    layerTab === 'VINCENTIAN_FEAST' || layerTab === 'GENERAL_FEAST' ? layerTab : null;

  const handleConfirmClone = (sourceLayerKey: string, slotIds: LiturgicalSlotId[]) => {
    if (bulkCloneTargetSlugs && bulkCloneTargetSlugs.length > 0 && activeCelebrationScope) {
      let updatedCels = 0;
      let copiedSlots = 0;
      updateCms((prev) => {
        const result = bulkCloneSlotsToCelebrations({
          bundle: prev.hourSlotOverrides,
          sourceLayerKey,
          targetSlugs: bulkCloneTargetSlugs,
          scope: activeCelebrationScope,
          hourType: selectedHour,
          slotIds,
        });
        updatedCels = result.updatedCelebrationsCount;
        copiedSlots = result.totalCopiedSlots;
        return {
          ...prev,
          hourSlotOverrides: result.nextBundle,
        };
      });
      setBulkCloneTargetSlugs(null);
      onNotify(
        `Đã sao chép hàng loạt ${copiedSlots} mục vào ${updatedCels} ngày lễ được chọn.`
      );
      return;
    }

    let copied = 0;
    updateCms((prev) => {
      const result = cloneHourSlotsBetweenLayers({
        bundle: prev.hourSlotOverrides,
        sourceLayerKey,
        targetLayerKey: activeTarget.layerKey,
        hourType: selectedHour,
        slotIds,
      });
      copied = result.copiedCount;
      return {
        ...prev,
        hourSlotOverrides: result.nextBundle,
      };
    });
    onNotify(`Đã sao chép ${copied} phần riêng vào ${activeTarget.labelVi}.`);
  };

  const handleBulkAssignCommon = (
    slugs: string[],
    commonCode: CommonOfSaintsCode | 'AUTO'
  ) => {
    let affected = 0;
    updateCms((prev) => {
      const res = bulkAssignCommonOfSaints({
        existingRefs: prev.celebrationCommonRefs,
        slugs,
        commonCode,
      });
      affected = res.affectedCount;
      return {
        ...prev,
        celebrationCommonRefs: res.nextRefs,
      };
    });
    const label =
      commonCode === 'AUTO'
        ? 'Tự động nhận diện'
        : COMMON_OF_SAINTS_LABEL_MAP[commonCode];
    onNotify(`Đã gán "${label}" cho ${affected} ngày lễ được chọn.`);
  };

  const handleBulkClearHourOverrides = (slugs: string[]) => {
    if (!activeCelebrationScope) return;
    let clearedSlots = 0;
    let affectedCels = 0;
    updateCms((prev) => {
      const res = bulkClearSlotsForCelebrations({
        bundle: prev.hourSlotOverrides,
        targetSlugs: slugs,
        scope: activeCelebrationScope,
        hourType: selectedHour,
      });
      clearedSlots = res.clearedSlotsCount;
      affectedCels = res.affectedCelebrationsCount;
      return {
        ...prev,
        hourSlotOverrides: res.nextBundle,
      };
    });
    if (clearedSlots === 0) {
      onNotify('Các ngày lễ được chọn hiện đều đang dùng mặc định kế thừa.');
    } else {
      onNotify(
        `Đã xóa ${clearedSlots} mục riêng ở ${affectedCels} ngày lễ — tự động kế thừa lại từ lớp mặc định.`
      );
    }
  };

  const handleBulkSetTeDeum = (
    slugs: string[],
    mode: 'ENABLE' | 'DISABLE' | 'INHERIT'
  ) => {
    if (!activeCelebrationScope) return;
    let affected = 0;
    updateCms((prev) => {
      const res = bulkSetTeDeumForCelebrations({
        bundle: prev.hourSlotOverrides,
        targetSlugs: slugs,
        scope: activeCelebrationScope,
        mode,
      });
      affected = res.affectedCount;
      return {
        ...prev,
        hourSlotOverrides: res.nextBundle,
      };
    });
    const actionLabel =
      mode === 'ENABLE'
        ? 'Bật Te Deum'
        : mode === 'DISABLE'
          ? 'Tắt Te Deum'
          : 'Kế thừa quy tắc Te Deum';
    onNotify(`Đã áp dụng "${actionLabel}" cho ${affected} ngày lễ được chọn.`);
  };

  const handleSelectCelebrationFromTable = (
    slug: string,
    focusSlotId?: LiturgicalSlotId
  ) => {
    if (layerTab === 'VINCENTIAN_FEAST') {
      setSelectedVincentianSlug(slug);
    } else if (layerTab === 'GENERAL_FEAST') {
      setSelectedGeneralSlug(slug);
    }
    setMobilePane('SLOTS');
    if (focusSlotId) {
      if (slotStatusFilter !== 'ALL') {
        setSlotStatusFilter('ALL');
      }
      if (slotSearch.trim()) {
        setSlotSearch('');
      }
      setTimeout(() => {
        slotRowRefs.current[focusSlotId]?.scrollIntoView({
          behavior: 'smooth',
          block: 'center',
        });
      }, 60);
    }
  };

  const totalScopeCelebrations =
    layerTab === 'VINCENTIAN_FEAST' ? vincentianCelebrations.length : generalCelebrations.length;

  const filteredFeasts = useMemo(() => {
    const scope = layerTab === 'VINCENTIAN_FEAST' ? 'VINCENTIAN_FEAST' : 'GENERAL_FEAST';
    const list = layerTab === 'VINCENTIAN_FEAST' ? vincentianCelebrations : generalCelebrations;
    return filterAndSortAdminCelebrations({
      celebrations: list,
      scope,
      query: feastSearch,
      seasonFilter,
      weekFilter,
      rankFilter,
      overrideFilter,
      monthFilter,
      sortBy: celebrationSortBy,
      referenceYear: todayLiturgical.year,
      overridesBundle,
    });
  }, [
    layerTab,
    vincentianCelebrations,
    generalCelebrations,
    feastSearch,
    seasonFilter,
    weekFilter,
    rankFilter,
    overrideFilter,
    monthFilter,
    celebrationSortBy,
    todayLiturgical.year,
    overridesBundle,
  ]);

  // Keep selected feast aligned with filtered list when Season/Week/Keyword filter narrows the scope
  useEffect(() => {
    if (layerTab !== 'VINCENTIAN_FEAST' && layerTab !== 'GENERAL_FEAST') return;
    if (filteredFeasts.length === 0) return;
    const currentSlug =
      layerTab === 'VINCENTIAN_FEAST' ? selectedVincentianSlug : selectedGeneralSlug;
    if (!filteredFeasts.some((c) => c.slug === currentSlug)) {
      if (layerTab === 'VINCENTIAN_FEAST') {
        setSelectedVincentianSlug(filteredFeasts[0].slug);
      } else {
        setSelectedGeneralSlug(filteredFeasts[0].slug);
      }
    }
  }, [layerTab, filteredFeasts, selectedVincentianSlug, selectedGeneralSlug]);

  const visibleSlots = useMemo(
    () =>
      filterAdminHourSlots({
        applicableSlots,
        resolvedSlots,
        editingSlotIds,
        hourType: selectedHour,
        lang: editLang,
        query: slotSearch,
        statusFilter: slotStatusFilter,
      }),
    [applicableSlots, resolvedSlots, editingSlotIds, selectedHour, editLang, slotSearch, slotStatusFilter]
  );

  const celebrationStatusRows = useMemo(() => {
    if (!activeCelebrationScope) return [];
    return buildCelebrationHourStatusRows({
      celebrations: filteredFeasts,
      scope: activeCelebrationScope,
      hourType: selectedHour,
      lang: editLang,
      hourSlotOverrides: overridesBundle,
      celebrationCommonRefs: cms.celebrationCommonRefs,
      saints: cms.saints,
    });
  }, [
    activeCelebrationScope,
    filteredFeasts,
    selectedHour,
    editLang,
    overridesBundle,
    cms.celebrationCommonRefs,
    cms.saints,
  ]);

  const currentHourLabel = getHourLabel(selectedHour, 'vi');

  // Check if an hour has custom overrides on the active target
  const hourCustomCount = (h: LiturgicalHourType): number => {
    const m: HourSlotsOverrideMap | undefined = overridesBundle[activeTarget.layerKey]?.[h];
    return m ? Object.keys(m).length : 0;
  };

  const layerTabsMeta: readonly {
    id: EditorLayerTab;
    stepNum: string;
    label: string;
    shortDesc: string;
  }[] = [
    {
      id: 'PSALTER',
      stepNum: '1',
      label: 'Nền 4 Tuần Thánh Vịnh',
      shortDesc: 'Tuần I–IV · CN–T7',
    },
    {
      id: 'SEASON',
      stepNum: '2',
      label: 'Phần Riêng Theo Mùa',
      shortDesc: 'Vọng, Giáng Sinh, Chay, Phục Sinh',
    },
    {
      id: 'GENERAL_FEAST',
      stepNum: '3',
      label: 'Lễ Chung Giáo Hội',
      shortDesc: 'Lịch Rôma & Việt Nam',
    },
    {
      id: 'VINCENTIAN_FEAST',
      stepNum: '4',
      label: 'Lễ Gia Đình Vinh Sơn',
      shortDesc: 'Lớp ưu tiên cao nhất',
    },
    {
      id: 'COMMON',
      stepNum: '5',
      label: 'Bộ Chung Các Thánh',
      shortDesc: 'Lớp đệm cho các lễ Thánh',
    },
  ];

  return (
    <div className="space-y-4">
      {/* TOP ARCHITECTURAL CONTEXT SELECTOR */}
      <section
        className="rounded-xl border overflow-hidden"
        style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
      >
        {/* Header Bar: Title + Primary Actions */}
        <div
          className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b"
          style={{ borderColor: 'var(--v-border)' }}
        >
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 shrink-0" style={{ color: 'var(--v-accent)' }} />
              <h2
                className="text-base font-semibold tracking-tight"
                style={{ color: 'var(--v-text-primary)' }}
              >
                Trình Biên Tập Giờ Kinh Kế Thừa 4 Lớp (Slot-Based)
              </h2>
            </div>
            <p className="text-xs mt-1" style={{ color: 'var(--v-text-muted)' }}>
              Chỉ cần nhập những mục thực sự thay đổi. Mọi mục để trống tự động kế thừa từ lớp bên
              dưới và Sách KPV gốc.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCloneModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-semibold min-h-[40px] whitespace-nowrap transition-colors"
              style={{
                borderColor: 'var(--v-border)',
                color: 'var(--v-text-primary)',
                backgroundColor: 'var(--v-bg-secondary)',
              }}
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Lấy mẫu từ một lễ khác</span>
            </button>

            <button
              type="button"
              onClick={() => void publishCmsToCloud()}
              disabled={cloudSyncStatus === 'syncing'}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white min-h-[40px] whitespace-nowrap transition-opacity disabled:opacity-60"
              style={{ backgroundColor: 'var(--v-accent)' }}
            >
              {cloudSyncStatus === 'syncing' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CloudUpload className="w-3.5 h-3.5" />
              )}
              <span>
                Xuất bản Cloud
                {unsavedChangesCount > 0 ? ` (${unsavedChangesCount})` : ''}
              </span>
            </button>
          </div>
        </div>

        {/* 5 Layer Tabs */}
        <div
          className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 border-b"
          role="tablist"
          aria-label="Chọn lớp kế thừa giờ kinh"
          style={{ borderColor: 'var(--v-border)', backgroundColor: 'var(--v-bg-secondary)' }}
        >
          {layerTabsMeta.map((tab) => {
            const active = layerTab === tab.id;
            const count = layerTabCounts[tab.id];
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setLayerTab(tab.id)}
                className="text-left px-3.5 py-3 transition-colors border-b-2 min-h-[56px]"
                style={{
                  borderBottomColor: active ? 'var(--v-accent)' : 'transparent',
                  backgroundColor: active ? 'var(--v-bg-elevated)' : 'transparent',
                }}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <span
                    className="text-xs font-semibold truncate"
                    style={{
                      color: active ? 'var(--v-accent)' : 'var(--v-text-primary)',
                    }}
                  >
                    {tab.stepNum}. {tab.label}
                  </span>
                  {count > 0 && (
                    <span
                      className="text-[11px] font-mono tabular-nums font-semibold shrink-0"
                      style={{ color: 'var(--v-accent)' }}
                    >
                      {count}
                    </span>
                  )}
                </div>
                <div
                  className="text-[11px] truncate mt-0.5"
                  style={{ color: 'var(--v-text-muted)' }}
                >
                  {tab.shortDesc}
                </div>
              </button>
            );
          })}
        </div>

        {/* Dynamic Context Controls for Selected Layer */}
        <div className="p-4 sm:px-5 space-y-4">
          {/* Layer 1: 4-Week Psalter */}
          {layerTab === 'PSALTER' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <div
                  className="text-[11px] font-semibold uppercase tracking-wider mb-1.5"
                  style={{ color: 'var(--v-text-muted)' }}
                >
                  Tuần Thánh Vịnh
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {([1, 2, 3, 4] as const).map((w) => {
                    const active = psalterWeek === w;
                    return (
                      <button
                        key={w}
                        type="button"
                        onClick={() => setPsalterWeek(w)}
                        className="px-3 py-2 rounded-lg border text-xs font-semibold min-h-[40px] whitespace-nowrap transition-colors"
                        style={{
                          borderColor: active ? 'var(--v-accent)' : 'var(--v-border)',
                          backgroundColor: active
                            ? 'color-mix(in srgb, var(--v-accent) 12%, transparent)'
                            : 'var(--v-bg-secondary)',
                          color: active ? 'var(--v-accent)' : 'var(--v-text-primary)',
                        }}
                      >
                        {PSALTER_WEEK_ROMAN[w]}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div
                  className="text-[11px] font-semibold uppercase tracking-wider mb-1.5"
                  style={{ color: 'var(--v-text-muted)' }}
                >
                  Ngày trong tuần
                </div>
                <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
                  {[0, 1, 2, 3, 4, 5, 6].map((d) => {
                    const active = dayOfWeek === d;
                    const shortLabel = d === 0 ? 'CN' : `T${d + 1}`;
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setDayOfWeek(d)}
                        title={DAY_OF_WEEK_LABELS_VI[d]}
                        className="px-2 py-2 rounded-lg border text-xs font-semibold min-h-[40px] whitespace-nowrap transition-colors"
                        style={{
                          borderColor: active ? 'var(--v-accent)' : 'var(--v-border)',
                          backgroundColor: active
                            ? 'color-mix(in srgb, var(--v-accent) 12%, transparent)'
                            : 'var(--v-bg-secondary)',
                          color: active ? 'var(--v-accent)' : 'var(--v-text-primary)',
                        }}
                      >
                        {shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Layer 2: Seasonal */}
          {layerTab === 'SEASON' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2">
                <div
                  className="text-[11px] font-semibold uppercase tracking-wider mb-1.5"
                  style={{ color: 'var(--v-text-muted)' }}
                >
                  Chọn Mùa Phụng Vụ
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {SEASON_LAYER_OPTIONS.map((s) => {
                    const active = selectedSeason === s.code;
                    return (
                      <button
                        key={s.code}
                        type="button"
                        onClick={() => setSelectedSeason(s.code)}
                        className="px-3 py-2 rounded-lg border text-xs font-semibold min-h-[40px] whitespace-nowrap transition-colors"
                        style={{
                          borderColor: active ? 'var(--v-accent)' : 'var(--v-border)',
                          backgroundColor: active
                            ? 'color-mix(in srgb, var(--v-accent) 12%, transparent)'
                            : 'var(--v-bg-secondary)',
                          color: active ? 'var(--v-accent)' : 'var(--v-text-primary)',
                        }}
                      >
                        {s.labelVi}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="slot-season-preview-day"
                  className="block text-[11px] font-semibold uppercase tracking-wider mb-1.5"
                  style={{ color: 'var(--v-text-muted)' }}
                >
                  Nền Ca vịnh xem kế thừa
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  <select
                    id="slot-season-preview-day"
                    value={psalterWeek}
                    onChange={(e) => setPsalterWeek(Number(e.target.value) as 1 | 2 | 3 | 4)}
                    className="rounded-lg border px-2.5 py-2 text-xs min-h-[40px]"
                    style={{
                      backgroundColor: 'var(--v-bg-secondary)',
                      borderColor: 'var(--v-border)',
                      color: 'var(--v-text-primary)',
                    }}
                  >
                    {([1, 2, 3, 4] as const).map((w) => (
                      <option key={w} value={w}>
                        {PSALTER_WEEK_ROMAN[w]}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Chọn thứ xem kế thừa"
                    value={dayOfWeek}
                    onChange={(e) => setDayOfWeek(Number(e.target.value))}
                    className="rounded-lg border px-2.5 py-2 text-xs min-h-[40px]"
                    style={{
                      backgroundColor: 'var(--v-bg-secondary)',
                      borderColor: 'var(--v-border)',
                      color: 'var(--v-text-primary)',
                    }}
                  >
                    {[0, 1, 2, 3, 4, 5, 6].map((d) => (
                      <option key={d} value={d}>
                        {DAY_OF_WEEK_LABELS_VI[d]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* Layer 3 & 4: General Church / Vincentian Celebration */}
          {(layerTab === 'GENERAL_FEAST' || layerTab === 'VINCENTIAN_FEAST') && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
              {/* Searchable Celebration Selector */}
              <div className="lg:col-span-6 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="slot-feast-select"
                    className="block text-[11px] font-semibold uppercase tracking-wider"
                    style={{ color: 'var(--v-text-muted)' }}
                  >
                    {layerTab === 'VINCENTIAN_FEAST'
                      ? 'Chọn Lễ Gia Đình Vinh Sơn'
                      : 'Chọn Lễ Chung Giáo Hội'}
                  </label>
                  <span
                    className="text-[11px] font-mono tabular-nums"
                    style={{ color: 'var(--v-text-muted)' }}
                  >
                    {filteredFeasts.length}/{totalScopeCelebrations} lễ
                  </span>
                </div>
                <div className="flex flex-col sm:flex-row gap-1.5">
                  <AdminKeywordSearchInput
                    compact
                    testId="admin-liturgy-feast-keyword-search"
                    value={feastSearch}
                    onChange={setFeastSearch}
                    placeholder="Tìm tên lễ, ngày (8/12), bậc lễ, nội dung..."
                    ariaLabel="Tìm kiếm ngày lễ theo từ khóa"
                    className="sm:w-60 shrink-0"
                  />
                  <select
                    id="slot-feast-select"
                    value={filteredFeasts.length > 0 ? activeCelebration?.slug ?? '' : ''}
                    disabled={filteredFeasts.length === 0}
                    onChange={(e) => {
                      if (layerTab === 'VINCENTIAN_FEAST') {
                        setSelectedVincentianSlug(e.target.value);
                      } else {
                        setSelectedGeneralSlug(e.target.value);
                      }
                    }}
                    className="flex-1 min-w-0 rounded-lg border px-3 py-2 text-xs font-medium min-h-[38px] disabled:opacity-60"
                    style={{
                      backgroundColor: 'var(--v-bg-secondary)',
                      borderColor: 'var(--v-border)',
                      color: 'var(--v-text-primary)',
                    }}
                  >
                    {filteredFeasts.length === 0 ? (
                      <option value="">Không có lễ phù hợp với bộ lọc đang chọn</option>
                    ) : (
                      filteredFeasts.map((c) => {
                        const resolvedISO = resolveCelebrationDateISOForYear(c, todayLiturgical.year);
                        const d = resolvedISO
                          ? `${String(Number(resolvedISO.slice(8, 10))).padStart(2, '0')}/${String(
                              Number(resolvedISO.slice(5, 7))
                            ).padStart(2, '0')} · `
                          : '';
                        const key =
                          layerTab === 'VINCENTIAN_FEAST'
                            ? makeVincentianLayerKey(c.slug)
                            : makeFeastLayerKey(c.slug);
                        const customHoursCount = Object.keys(overridesBundle[key] ?? {}).length;
                        const suffix =
                          customHoursCount > 0 ? ` [${customHoursCount} giờ riêng]` : '';
                        return (
                          <option key={c.slug} value={c.slug}>
                            {d}
                            {c.translations?.vi?.title ?? c.slug}
                            {suffix}
                          </option>
                        );
                      })
                    )}
                  </select>
                </div>
                {filteredFeasts.length === 0 && hasActiveScopeFilter && (
                  <div className="flex items-center gap-2 text-[11px]" style={{ color: 'var(--v-text-muted)' }}>
                    <span>Không có lễ phù hợp từ khóa / bộ lọc.</span>
                    <button
                      type="button"
                      onClick={handleResetScopeFilters}
                      className="font-semibold underline underline-offset-2"
                      style={{ color: 'var(--v-accent)' }}
                    >
                      Đặt lại bộ lọc
                    </button>
                  </div>
                )}
              </div>

              {/* Common of Saints Buffer Selector */}
              <div className="lg:col-span-3 space-y-1.5">
                <label
                  htmlFor="slot-common-ref-select"
                  className="block text-[11px] font-semibold uppercase tracking-wider"
                  style={{ color: 'var(--v-text-muted)' }}
                >
                  Lớp đệm Chung Các Thánh
                </label>
                <select
                  id="slot-common-ref-select"
                  value={
                    activeCelebration
                      ? cms.celebrationCommonRefs?.[activeCelebration.slug] ?? 'AUTO'
                      : 'AUTO'
                  }
                  onChange={(e) => {
                    if (activeCelebration) {
                      handleSetCommonRef(activeCelebration.slug, e.target.value);
                    }
                  }}
                  className="w-full rounded-lg border px-2.5 py-2 text-xs min-h-[40px]"
                  style={{
                    backgroundColor: 'var(--v-bg-secondary)',
                    borderColor: 'var(--v-border)',
                    color: 'var(--v-text-primary)',
                  }}
                >
                  <option value="AUTO">
                    Tự động ({effectiveCelebrationCommon
                      ? COMMON_OF_SAINTS_LABEL_MAP[effectiveCelebrationCommon]
                      : 'Không dùng lớp đệm'})
                  </option>
                  {COMMON_OF_SAINTS_OPTIONS.map((opt) => (
                    <option key={opt.code} value={opt.code}>
                      {opt.labelVi}
                    </option>
                  ))}
                </select>
              </div>

              {/* Fallback Preview Day Simulator */}
              <div className="lg:col-span-3 space-y-1.5">
                <div
                  className="text-[11px] font-semibold uppercase tracking-wider"
                  style={{ color: 'var(--v-text-muted)' }}
                >
                  Ngày giả lập xem kế thừa
                </div>
                <div className="grid grid-cols-3 gap-1">
                  <select
                    aria-label="Tuần Thánh Vịnh giả lập"
                    value={psalterWeek}
                    onChange={(e) => setPsalterWeek(Number(e.target.value) as 1 | 2 | 3 | 4)}
                    className="rounded-lg border px-1.5 py-2 text-xs min-h-[40px]"
                    style={{
                      backgroundColor: 'var(--v-bg-secondary)',
                      borderColor: 'var(--v-border)',
                      color: 'var(--v-text-primary)',
                    }}
                  >
                    {([1, 2, 3, 4] as const).map((w) => (
                      <option key={w} value={w}>
                        {PSALTER_WEEK_ROMAN[w]}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Thứ giả lập"
                    value={dayOfWeek}
                    onChange={(e) => setDayOfWeek(Number(e.target.value))}
                    className="rounded-lg border px-1.5 py-2 text-xs min-h-[40px]"
                    style={{
                      backgroundColor: 'var(--v-bg-secondary)',
                      borderColor: 'var(--v-border)',
                      color: 'var(--v-text-primary)',
                    }}
                  >
                    {[0, 1, 2, 3, 4, 5, 6].map((d) => (
                      <option key={d} value={d}>
                        {d === 0 ? 'CN' : `T${d + 1}`}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Mùa phụng vụ giả lập"
                    value={previewSeason}
                    onChange={(e) => setPreviewSeason(e.target.value as SeasonalLayerCode)}
                    className="rounded-lg border px-1.5 py-2 text-xs min-h-[40px]"
                    style={{
                      backgroundColor: 'var(--v-bg-secondary)',
                      borderColor: 'var(--v-border)',
                      color: 'var(--v-text-primary)',
                    }}
                  >
                    {SEASON_LAYER_OPTIONS.map((s) => (
                      <option key={s.code} value={s.code}>
                        {s.labelVi.replace('Mùa ', '')}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* Layer 5: Common of Saints */}
          {layerTab === 'COMMON' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
              <div className="lg:col-span-8 space-y-1.5">
                <label
                  htmlFor="slot-common-select"
                  className="block text-[11px] font-semibold uppercase tracking-wider"
                  style={{ color: 'var(--v-text-muted)' }}
                >
                  Chọn Bộ Chung Các Thánh (9 nhóm chuẩn KPV)
                </label>
                <select
                  id="slot-common-select"
                  value={selectedCommon}
                  onChange={(e) => setSelectedCommon(e.target.value as CommonOfSaintsCode)}
                  className="w-full rounded-lg border px-3 py-2 text-xs font-medium min-h-[40px]"
                  style={{
                    backgroundColor: 'var(--v-bg-secondary)',
                    borderColor: 'var(--v-border)',
                    color: 'var(--v-text-primary)',
                  }}
                >
                  {COMMON_OF_SAINTS_OPTIONS.map((opt) => (
                    <option key={opt.code} value={opt.code}>
                      {opt.labelVi} — {opt.shortHintVi}
                    </option>
                  ))}
                </select>
              </div>
              <div className="lg:col-span-4 space-y-1.5">
                <div
                  className="text-[11px] font-semibold uppercase tracking-wider"
                  style={{ color: 'var(--v-text-muted)' }}
                >
                  Nền Ca vịnh xem kế thừa
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <select
                    aria-label="Tuần Thánh Vịnh nền"
                    value={psalterWeek}
                    onChange={(e) => setPsalterWeek(Number(e.target.value) as 1 | 2 | 3 | 4)}
                    className="rounded-lg border px-2.5 py-2 text-xs min-h-[40px]"
                    style={{
                      backgroundColor: 'var(--v-bg-secondary)',
                      borderColor: 'var(--v-border)',
                      color: 'var(--v-text-primary)',
                    }}
                  >
                    {([1, 2, 3, 4] as const).map((w) => (
                      <option key={w} value={w}>
                        {PSALTER_WEEK_ROMAN[w]}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Thứ nền"
                    value={dayOfWeek}
                    onChange={(e) => setDayOfWeek(Number(e.target.value))}
                    className="rounded-lg border px-2.5 py-2 text-xs min-h-[40px]"
                    style={{
                      backgroundColor: 'var(--v-bg-secondary)',
                      borderColor: 'var(--v-border)',
                      color: 'var(--v-text-primary)',
                    }}
                  >
                    {[0, 1, 2, 3, 4, 5, 6].map((d) => (
                      <option key={d} value={d}>
                        {DAY_OF_WEEK_LABELS_VI[d]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* ADVANCED SCOPE, RANK, STATUS & MONTH FILTER BAR */}
          <div
            className="pt-3 border-t space-y-2.5"
            aria-label="Bộ lọc nâng cao Giờ Kinh và Ngày lễ"
            style={{ borderColor: 'var(--v-border)' }}
          >
            <div className="flex flex-wrap items-end justify-between gap-2.5">
              <div className="flex flex-wrap items-end gap-2 flex-1 min-w-0">
                <div
                  className="inline-flex items-center gap-1.5 text-xs font-semibold pb-2 shrink-0"
                  style={{ color: 'var(--v-text-primary)' }}
                >
                  <Filter className="w-3.5 h-3.5" style={{ color: 'var(--v-accent)' }} />
                  <span>Bộ lọc:</span>
                </div>

                {/* Season Filter */}
                <div className="min-w-[146px] flex-1 sm:flex-none">
                  <label
                    htmlFor="admin-liturgy-season-filter"
                    className="block text-[11px] font-medium mb-1"
                    style={{ color: 'var(--v-text-muted)' }}
                  >
                    Mùa phụng vụ
                  </label>
                  <select
                    id="admin-liturgy-season-filter"
                    value={seasonFilter}
                    onChange={(e) =>
                      handleChangeSeasonFilter(e.target.value as AdminSeasonFilterValue)
                    }
                    className="w-full rounded-lg border px-2.5 py-1.5 text-xs font-medium min-h-[38px]"
                    style={{
                      backgroundColor: 'var(--v-bg-secondary)',
                      borderColor:
                        seasonFilter !== 'ALL' ? 'var(--v-accent)' : 'var(--v-border)',
                      color: 'var(--v-text-primary)',
                    }}
                  >
                    <option value="ALL">Tất cả Mùa</option>
                    {SEASON_LAYER_OPTIONS.map((s) => (
                      <option key={s.code} value={s.code}>
                        {s.labelVi}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Week Filter */}
                <div className="min-w-[168px] flex-1 sm:flex-none">
                  <label
                    htmlFor="admin-liturgy-week-filter"
                    className="block text-[11px] font-medium mb-1"
                    style={{ color: 'var(--v-text-muted)' }}
                  >
                    Tuần lễ
                  </label>
                  <select
                    id="admin-liturgy-week-filter"
                    value={weekFilter}
                    onChange={(e) => handleChangeWeekFilter(e.target.value)}
                    className="w-full rounded-lg border px-2.5 py-1.5 text-xs font-medium min-h-[38px]"
                    style={{
                      backgroundColor: 'var(--v-bg-secondary)',
                      borderColor:
                        weekFilter !== 'ALL' ? 'var(--v-accent)' : 'var(--v-border)',
                      color: 'var(--v-text-primary)',
                    }}
                  >
                    {weekFilterOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.labelVi}
                      </option>
                    ))}
                  </select>
                </div>

                {(layerTab === 'GENERAL_FEAST' || layerTab === 'VINCENTIAN_FEAST') && (
                  <>
                    {/* Month Filter */}
                    <div className="min-w-[116px] flex-1 sm:flex-none">
                      <label
                        htmlFor="admin-liturgy-month-filter"
                        className="block text-[11px] font-medium mb-1"
                        style={{ color: 'var(--v-text-muted)' }}
                      >
                        Tháng lễ
                      </label>
                      <select
                        id="admin-liturgy-month-filter"
                        value={monthFilter === 'ALL' ? 'ALL' : String(monthFilter)}
                        onChange={(e) =>
                          setMonthFilter(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value))
                        }
                        className="w-full rounded-lg border px-2.5 py-1.5 text-xs font-medium min-h-[38px]"
                        style={{
                          backgroundColor: 'var(--v-bg-secondary)',
                          borderColor:
                            monthFilter !== 'ALL' ? 'var(--v-accent)' : 'var(--v-border)',
                          color: 'var(--v-text-primary)',
                        }}
                      >
                        <option value="ALL">Mọi tháng</option>
                        {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((m) => (
                          <option key={m} value={m}>
                            Tháng {m}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Rank Filter */}
                    <div className="min-w-[132px] flex-1 sm:flex-none">
                      <label
                        htmlFor="admin-liturgy-rank-filter"
                        className="block text-[11px] font-medium mb-1"
                        style={{ color: 'var(--v-text-muted)' }}
                      >
                        Bậc lễ
                      </label>
                      <select
                        id="admin-liturgy-rank-filter"
                        value={rankFilter}
                        onChange={(e) =>
                          setRankFilter(e.target.value as AdminCelebrationRankFilter)
                        }
                        className="w-full rounded-lg border px-2.5 py-1.5 text-xs font-medium min-h-[38px]"
                        style={{
                          backgroundColor: 'var(--v-bg-secondary)',
                          borderColor:
                            rankFilter !== 'ALL' ? 'var(--v-accent)' : 'var(--v-border)',
                          color: 'var(--v-text-primary)',
                        }}
                      >
                        <option value="ALL">Mọi bậc lễ</option>
                        <option value="SOLEMNITY">Lễ Trọng</option>
                        <option value="FEAST">Lễ Kính</option>
                        <option value="MEMORIAL">Lễ Nhớ</option>
                        <option value="OPTIONAL_MEMORIAL">Lễ Nhớ Tự Do</option>
                      </select>
                    </div>

                    {/* Override Status Filter */}
                    <div className="min-w-[144px] flex-1 sm:flex-none">
                      <label
                        htmlFor="admin-liturgy-override-filter"
                        className="block text-[11px] font-medium mb-1"
                        style={{ color: 'var(--v-text-muted)' }}
                      >
                        Dữ liệu phần riêng
                      </label>
                      <select
                        id="admin-liturgy-override-filter"
                        value={overrideFilter}
                        onChange={(e) =>
                          setOverrideFilter(e.target.value as AdminCelebrationOverrideFilter)
                        }
                        className="w-full rounded-lg border px-2.5 py-1.5 text-xs font-medium min-h-[38px]"
                        style={{
                          backgroundColor: 'var(--v-bg-secondary)',
                          borderColor:
                            overrideFilter !== 'ALL' ? 'var(--v-accent)' : 'var(--v-border)',
                          color: 'var(--v-text-primary)',
                        }}
                      >
                        <option value="ALL">Tất cả lễ</option>
                        <option value="HAS_OVERRIDES">Đã có phần riêng</option>
                        <option value="INHERITED_ONLY">Chỉ đang kế thừa</option>
                      </select>
                    </div>

                    {/* Sort Celebrations */}
                    <div className="min-w-[146px] flex-1 sm:flex-none">
                      <label
                        htmlFor="admin-liturgy-sort"
                        className="block text-[11px] font-medium mb-1"
                        style={{ color: 'var(--v-text-muted)' }}
                      >
                        Sắp xếp
                      </label>
                      <select
                        id="admin-liturgy-sort"
                        value={celebrationSortBy}
                        onChange={(e) =>
                          setCelebrationSortBy(e.target.value as AdminCelebrationSortMode)
                        }
                        className="w-full rounded-lg border px-2.5 py-1.5 text-xs font-medium min-h-[38px]"
                        style={{
                          backgroundColor: 'var(--v-bg-secondary)',
                          borderColor: 'var(--v-border)',
                          color: 'var(--v-text-primary)',
                        }}
                      >
                        <option value="DATE_ASC">Theo lịch ngày</option>
                        <option value="OVERRIDES_FIRST">Có phần riêng trước</option>
                        <option value="NAME_ASC">Tên lễ (A → Z)</option>
                      </select>
                    </div>
                  </>
                )}
              </div>

              {/* Today Sync Button */}
              <div className="flex items-center gap-2 shrink-0 pb-0.5">
                <button
                  type="button"
                  onClick={handleSyncFilterToToday}
                  title={`Đồng bộ theo lịch hôm nay (${todayLiturgical.displayDateVi})`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap min-h-[38px] transition-colors hover:opacity-85"
                  style={{
                    borderColor: 'var(--v-accent)',
                    backgroundColor: 'color-mix(in srgb, var(--v-accent) 10%, var(--v-bg-secondary))',
                    color: 'var(--v-accent)',
                  }}
                >
                  <CalendarCheck2 className="w-3.5 h-3.5" />
                  <span>Hôm nay ({todayLiturgical.displayDateVi})</span>
                </button>
              </div>
            </div>

            {(layerTab === 'GENERAL_FEAST' || layerTab === 'VINCENTIAN_FEAST') ? (
              <AdminFilterStatusStrip
                shownCount={filteredFeasts.length}
                totalCount={totalScopeCelebrations}
                unitLabel="ngày lễ"
                activeSummaryParts={[
                  ...(feastSearch.trim() ? [`“${feastSearch.trim()}”`] : []),
                  ...(seasonFilter !== 'ALL' ? [getSeasonLayerLabelVi(seasonFilter)] : []),
                  ...(weekFilter !== 'ALL'
                    ? [weekFilterOptions.find((o) => o.value === weekFilter)?.labelVi ?? '']
                    : []),
                  ...(monthFilter !== 'ALL' ? [`Tháng ${monthFilter}`] : []),
                  ...(rankFilter !== 'ALL' ? [getCelebrationRankLabelVi(rankFilter)] : []),
                  ...(overrideFilter === 'HAS_OVERRIDES'
                    ? ['Đã có phần riêng']
                    : overrideFilter === 'INHERITED_ONLY'
                      ? ['Chỉ kế thừa']
                      : []),
                ].filter(Boolean)}
                hasActiveFilters={hasActiveScopeFilter}
                onReset={handleResetScopeFilters}
                resetLabel="Đặt lại bộ lọc"
              />
            ) : (
              hasActiveScopeFilter && (
                <div className="flex items-center justify-end pt-0.5">
                  <button
                    type="button"
                    onClick={handleResetScopeFilters}
                    className="inline-flex items-center gap-1 text-xs font-semibold underline underline-offset-2 whitespace-nowrap min-h-[30px]"
                    style={{ color: 'var(--v-accent)' }}
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Đặt lại bộ lọc</span>
                  </button>
                </div>
              )
            )}
          </div>

          {/* Hour Bar + Language Picker */}
          <div
            className="pt-3 border-t flex flex-wrap items-center justify-between gap-3"
            style={{ borderColor: 'var(--v-border)' }}
          >
            <div className="flex flex-wrap items-center gap-1.5">
              {ALL_HOURS.map((h) => {
                const active = selectedHour === h;
                const count = hourCustomCount(h);
                return (
                  <button
                    key={h}
                    type="button"
                    onClick={() => setSelectedHour(h)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium min-h-[38px] whitespace-nowrap transition-colors"
                    style={{
                      borderColor: active ? 'var(--v-accent)' : 'var(--v-border)',
                      backgroundColor: active
                        ? 'var(--v-accent)'
                        : 'var(--v-bg-secondary)',
                      color: active ? '#ffffff' : 'var(--v-text-primary)',
                    }}
                  >
                    <span>{getHourLabel(h, 'vi')}</span>
                    {count > 0 && (
                      <span
                        className="text-[10px] font-mono tabular-nums font-bold"
                        style={{ opacity: active ? 0.95 : 0.75 }}
                      >
                        ({count})
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <label
                htmlFor="slot-lang-select"
                className="text-xs font-medium"
                style={{ color: 'var(--v-text-muted)' }}
              >
                Ngôn ngữ:
              </label>
              <select
                id="slot-lang-select"
                value={editLang}
                onChange={(e) => setEditLang(e.target.value)}
                className="rounded-lg border px-2.5 py-1.5 text-xs font-medium min-h-[38px]"
                style={{
                  backgroundColor: 'var(--v-bg-secondary)',
                  borderColor: 'var(--v-border)',
                  color: 'var(--v-text-primary)',
                }}
              >
                {cms.languages.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.nativeName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Inheritance Waterfall Provenance Line (Plain unboxed text, zero pills) */}
          <div
            className="pt-2.5 border-t flex flex-wrap items-center justify-between gap-2 text-xs"
            style={{ borderColor: 'var(--v-border)', color: 'var(--v-text-muted)' }}
          >
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              <span className="font-semibold" style={{ color: 'var(--v-text-primary)' }}>
                Thứ tự kế thừa:
              </span>
              {layersTopToBottom.map((layer, idx) => (
                <React.Fragment key={`${layer.layerKey}-${idx}`}>
                  {idx > 0 && <span aria-hidden="true">→</span>}
                  <span
                    className={idx === 0 ? 'font-semibold' : ''}
                    style={{
                      color: idx === 0 ? 'var(--v-accent)' : 'var(--v-text-muted)',
                    }}
                  >
                    {layer.labelVi}
                  </span>
                </React.Fragment>
              ))}
            </div>

            <div className="font-mono tabular-nums shrink-0">
              Đang ghi đè{' '}
              <strong style={{ color: 'var(--v-text-primary)' }}>
                {overriddenCountInHour}/{applicableSlots.length}
              </strong>{' '}
              mục
            </div>
          </div>
        </div>
      </section>

      {/* PER-SLOT STATUS MATRIX & BULK ACTIONS TABLE (Layers 3 & 4: Church & Vincentian Celebrations) */}
      {activeCelebrationScope && (
        <CelebrationHoursStatusTable
          rows={celebrationStatusRows}
          totalCount={totalScopeCelebrations}
          hasActiveFilters={hasActiveScopeFilter}
          onResetFilters={handleResetScopeFilters}
          hourType={selectedHour}
          hourLabel={currentHourLabel}
          activeCelebrationSlug={activeCelebration?.slug ?? ''}
          selectedSlugs={selectedBulkSlugs}
          onChangeSelectedSlugs={setSelectedBulkSlugs}
          onSelectCelebrationToEdit={handleSelectCelebrationFromTable}
          onBulkAssignCommon={handleBulkAssignCommon}
          onOpenBulkCloneModal={(slugs) => {
            setBulkCloneTargetSlugs(slugs);
            setCloneModalOpen(true);
          }}
          onBulkClearHourOverrides={handleBulkClearHourOverrides}
          onBulkSetTeDeum={handleBulkSetTeDeum}
        />
      )}

      {/* MOBILE / TABLET PANE SWITCHER */}
      <div
        className="flex xl:hidden rounded-lg border p-1"
        style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
      >
        <button
          type="button"
          onClick={() => setMobilePane('SLOTS')}
          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-md text-xs font-semibold min-h-[40px]"
          style={{
            backgroundColor: mobilePane === 'SLOTS' ? 'var(--v-accent)' : 'transparent',
            color: mobilePane === 'SLOTS' ? '#ffffff' : 'var(--v-text-primary)',
          }}
        >
          <PenLine className="w-3.5 h-3.5" />
          <span>Biên tập từng phần ({overriddenCountInHour}/{applicableSlots.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setMobilePane('PREVIEW')}
          className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-md text-xs font-semibold min-h-[40px]"
          style={{
            backgroundColor: mobilePane === 'PREVIEW' ? 'var(--v-accent)' : 'transparent',
            color: mobilePane === 'PREVIEW' ? '#ffffff' : 'var(--v-text-primary)',
          }}
        >
          <Eye className="w-3.5 h-3.5" />
          <span>Xem trước giờ kinh lắp ghép</span>
        </button>
      </div>

      {/* MAIN SPLIT WORKSPACE: SLOTS EDITOR (LEFT) + LIVE ASSEMBLED PREVIEW (RIGHT) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* LEFT PANE: INDEPENDENT SLOTS */}
        <section
          className={`xl:col-span-7 rounded-xl border overflow-hidden ${
            mobilePane === 'PREVIEW' ? 'hidden xl:block' : 'block'
          }`}
          style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
        >
          <div
            className="px-5 py-3.5 border-b space-y-3"
            style={{ borderColor: 'var(--v-border)', backgroundColor: 'var(--v-bg-secondary)' }}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3
                  className="text-sm font-semibold truncate"
                  style={{ color: 'var(--v-text-primary)' }}
                >
                  {activeTarget.labelVi} · {currentHourLabel}
                </h3>
                <p className="text-[11px] mt-0.5" style={{ color: 'var(--v-text-muted)' }}>
                  Mỗi mục dưới đây là một khối độc lập. Mục để trống sẽ tự động hiển thị phần kế
                  thừa.
                </p>
              </div>
              {kpvFallbackState.loading && (
                <span
                  className="inline-flex items-center gap-1.5 text-xs shrink-0"
                  style={{ color: 'var(--v-text-muted)' }}
                >
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Đang nạp KPV...
                </span>
              )}
            </div>

            {/* In-Hour Slot Quick Keyword & Status Filter */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-2">
              <AdminKeywordSearchInput
                compact
                testId="admin-liturgy-slot-keyword-search"
                value={slotSearch}
                onChange={setSlotSearch}
                placeholder="Lọc nhanh mục giờ kinh (Thánh vịnh, Lời nguyện, trích dẫn, nội dung)..."
                ariaLabel="Lọc các mục trong giờ kinh theo từ khóa"
                className="flex-1 min-w-0"
              />
              <div className="inline-flex items-center gap-1 shrink-0">
                {(
                  [
                    {
                      id: 'ALL' as const,
                      label: `Tất cả (${applicableSlots.length})`,
                    },
                    {
                      id: 'OVERRIDDEN' as const,
                      label: `Phần riêng (${overriddenCountInHour})`,
                    },
                    {
                      id: 'INHERITED' as const,
                      label: `Kế thừa (${Math.max(0, applicableSlots.length - overriddenCountInHour)})`,
                    },
                  ]
                ).map((opt) => {
                  const active = slotStatusFilter === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSlotStatusFilter(opt.id)}
                      className="px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold whitespace-nowrap min-h-[36px] tabular-nums transition-colors"
                      style={{
                        borderColor: active ? 'var(--v-accent)' : 'var(--v-border)',
                        backgroundColor: active ? 'var(--v-accent)' : 'var(--v-bg-elevated)',
                        color: active ? '#ffffff' : 'var(--v-text-primary)',
                      }}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="divide-y" style={{ borderColor: 'var(--v-border)' }}>
            {visibleSlots.length === 0 && (
              <div className="p-8 text-center space-y-2.5">
                <p className="text-sm font-medium" style={{ color: 'var(--v-text-primary)' }}>
                  {slotSearch.trim()
                    ? `Không tìm thấy mục nào khớp với từ khóa “${slotSearch.trim()}”.`
                    : slotStatusFilter === 'OVERRIDDEN'
                      ? 'Giờ kinh này chưa có mục nào được ghi đè phần riêng.'
                      : 'Tất cả các mục trong giờ kinh này đều đã có phần riêng.'}
                </p>
                <p className="text-xs" style={{ color: 'var(--v-text-muted)' }}>
                  Giờ kinh có tổng cộng {applicableSlots.length} mục ({overriddenCountInHour} phần
                  riêng).
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSlotSearch('');
                    setSlotStatusFilter('ALL');
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-semibold min-h-[38px]"
                  style={{
                    borderColor: 'var(--v-accent)',
                    color: 'var(--v-accent)',
                    backgroundColor: 'var(--v-bg-secondary)',
                  }}
                >
                  Hiển thị tất cả {applicableSlots.length} mục
                </button>
              </div>
            )}
            {visibleSlots.map((def) => {
              const slotId = def.id;
              const entry = resolvedSlots[slotId];
              const isOverridden = Boolean(entry?.isOverriddenAtCurrentLayer);
              const isOpenForEdit = isOverridden || editingSlotIds.has(slotId);
              const currentOverride =
                overridesBundle[activeTarget.layerKey]?.[selectedHour]?.[slotId];
              const slotTitle = getSlotDisplayLabel(slotId, selectedHour, 'vi');

              const inheritedText =
                entry?.inheritedFallbackValue?.textByLang?.[editLang] ??
                entry?.inheritedFallbackValue?.textByLang?.vi ??
                '';
              const inheritedIsRich = isRichHtmlContent(inheritedText);
              const inheritedPlainText = inheritedIsRich
                ? richHtmlToPlainText(inheritedText)
                : inheritedText;
              const inheritedLines = inheritedPlainText ? inheritedPlainText.split('\n') : [];
              const isInheritedLong = inheritedLines.length > 4 || inheritedPlainText.length > 320;
              const isExpanded = expandedInheritedSlots.has(slotId);
              const inheritedPreviewText =
                isExpanded || !isInheritedLong
                  ? inheritedPlainText
                  : `${inheritedLines.slice(0, 4).join('\n').slice(0, 320)}…`;

              return (
                <div
                  key={slotId}
                  ref={(el) => {
                    slotRowRefs.current[slotId] = el;
                  }}
                  className="p-4 sm:px-5 transition-colors"
                  style={{
                    backgroundColor: isOpenForEdit
                      ? 'color-mix(in srgb, var(--v-accent) 4%, var(--v-bg-elevated))'
                      : 'transparent',
                  }}
                >
                  {/* Slot Row Header */}
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        <h4
                          className="text-sm font-semibold"
                          style={{ color: 'var(--v-text-primary)' }}
                        >
                          {slotTitle}
                        </h4>
                        <span
                          className="text-xs font-medium"
                          style={{
                            color: isOverridden ? 'var(--v-accent)' : 'var(--v-text-muted)',
                          }}
                        >
                          {isOverridden
                            ? '· Đang dùng Phần Riêng'
                            : `· Đang kế thừa tự động từ: ${entry?.sourceLabelVi ?? 'Sách KPV gốc'}`}
                        </span>
                      </div>
                      <p className="text-[11px] mt-0.5" style={{ color: 'var(--v-text-muted)' }}>
                        {LITURGICAL_SLOT_DEFINITIONS[slotId].descriptionVi}
                      </p>
                    </div>

                    {/* Slot Action Button */}
                    <div className="shrink-0">
                      {isOpenForEdit ? (
                        <button
                          type="button"
                          onClick={() => handleClearSlot(slotId)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium min-h-[38px] whitespace-nowrap transition-colors"
                          style={{
                            borderColor: 'var(--v-border)',
                            color: 'var(--v-text-primary)',
                            backgroundColor: 'var(--v-bg-elevated)',
                          }}
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Xóa phần riêng để dùng lại mặc định</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handlePromoteSlotToOverride(slotId, entry, false)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold min-h-[38px] whitespace-nowrap transition-colors"
                          style={{
                            borderColor: 'var(--v-accent)',
                            color: 'var(--v-accent)',
                            backgroundColor: 'var(--v-bg-elevated)',
                          }}
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Nhập phần riêng ghi đè</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* STATE A: INHERITED READ-ONLY PREVIEW */}
                  {!isOpenForEdit && (
                    <div
                      className="mt-3 rounded-lg px-3.5 py-2.5 text-xs leading-relaxed"
                      style={{
                        backgroundColor: 'var(--v-bg-secondary)',
                        color: 'var(--v-text-secondary)',
                      }}
                    >
                      {def.isTeDeumToggle ? (
                        <div className="flex items-center justify-between gap-2">
                          <span>
                            Trạng thái hiện tại:{' '}
                            <strong style={{ color: 'var(--v-text-primary)' }}>
                              {entry?.effectiveValue?.teDeumEnabled
                                ? 'Bật Thánh thi Te Deum'
                                : 'Tắt Thánh thi Te Deum'}
                            </strong>
                          </span>
                        </div>
                      ) : inheritedPreviewText ? (
                        <div className="space-y-1.5">
                          {def.isInvitatory && entry?.effectiveValue?.invitatoryPsalmId && (
                            <div
                              className="text-[11px] font-medium"
                              style={{ color: 'var(--v-text-muted)' }}
                            >
                              Thánh vịnh giáo đầu: Tv {entry.effectiveValue.invitatoryPsalmId}
                            </div>
                          )}
                          {entry?.effectiveValue?.citation && (
                            <div
                              className="text-[11px] font-medium"
                              style={{ color: 'var(--v-text-muted)' }}
                            >
                              Trích dẫn: {entry.effectiveValue.citation}
                            </div>
                          )}
                          {inheritedIsRich && (isExpanded || !isInheritedLong) ? (
                            <SafeRichTextRenderer
                              html={inheritedText}
                              className="space-y-1.5 font-sans text-xs leading-relaxed"
                            />
                          ) : (
                            <pre className="whitespace-pre-wrap font-sans text-xs leading-relaxed m-0">
                              {inheritedPreviewText}
                            </pre>
                          )}
                          {isInheritedLong && (
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedInheritedSlots((prev) => {
                                  const next = new Set(prev);
                                  if (next.has(slotId)) next.delete(slotId);
                                  else next.add(slotId);
                                  return next;
                                })
                              }
                              className="inline-flex items-center gap-1 text-[11px] font-semibold mt-1"
                              style={{ color: 'var(--v-accent)' }}
                            >
                              {isExpanded ? (
                                <>
                                  <ChevronUp className="w-3 h-3" />
                                  Thu gọn bản kế thừa
                                </>
                              ) : (
                                <>
                                  <ChevronDown className="w-3 h-3" />
                                  Xem đầy đủ bản kế thừa ({inheritedLines.length} dòng)
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      ) : (
                        <span className="italic" style={{ color: 'var(--v-text-muted)' }}>
                          Chưa có văn bản nền cho mục này ở ngôn ngữ đang chọn — bấm &ldquo;+ Nhập
                          phần riêng ghi đè&rdquo; nếu cần bổ sung.
                        </span>
                      )}
                    </div>
                  )}

                  {/* STATE B: OVERRIDE EDITOR */}
                  {isOpenForEdit && (
                    <div className="mt-3 space-y-2.5">
                      {/* Special Control: Te Deum 3-State Toggle */}
                      {def.isTeDeumToggle ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              commitSlotUpdate('slot_te_deum', () => ({ teDeumEnabled: true }))
                            }
                            className="px-3.5 py-2 rounded-lg border text-xs font-semibold min-h-[40px]"
                            style={{
                              borderColor:
                                currentOverride?.teDeumEnabled === true
                                  ? 'var(--v-accent)'
                                  : 'var(--v-border)',
                              backgroundColor:
                                currentOverride?.teDeumEnabled === true
                                  ? 'var(--v-accent)'
                                  : 'var(--v-bg-secondary)',
                              color:
                                currentOverride?.teDeumEnabled === true
                                  ? '#ffffff'
                                  : 'var(--v-text-primary)',
                            }}
                          >
                            Bật Thánh thi Te Deum
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              commitSlotUpdate('slot_te_deum', () => ({ teDeumEnabled: false }))
                            }
                            className="px-3.5 py-2 rounded-lg border text-xs font-semibold min-h-[40px]"
                            style={{
                              borderColor:
                                currentOverride?.teDeumEnabled === false
                                  ? 'var(--v-accent)'
                                  : 'var(--v-border)',
                              backgroundColor:
                                currentOverride?.teDeumEnabled === false
                                  ? 'var(--v-accent)'
                                  : 'var(--v-bg-secondary)',
                              color:
                                currentOverride?.teDeumEnabled === false
                                  ? '#ffffff'
                                  : 'var(--v-text-primary)',
                            }}
                          >
                            Tắt Thánh thi Te Deum
                          </button>
                        </div>
                      ) : (
                        <>
                          {/* Special Control: Invitatory Psalm Choice */}
                          {def.isInvitatory && (
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className="text-xs font-medium"
                                style={{ color: 'var(--v-text-muted)' }}
                              >
                                Thánh vịnh giáo đầu mặc định:
                              </span>
                              <div className="flex flex-wrap gap-1.5">
                                {INVITATORY_PSALM_CHOICES.map((p) => {
                                  const selected =
                                    (currentOverride?.invitatoryPsalmId ?? '94') === p.id;
                                  return (
                                    <button
                                      key={p.id}
                                      type="button"
                                      onClick={() =>
                                        commitSlotUpdate('slot_invitatory', (prev) => ({
                                          ...prev,
                                          invitatoryPsalmId: p.id,
                                        }))
                                      }
                                      className="px-2.5 py-1.5 rounded-md border text-xs font-semibold min-h-[34px]"
                                      style={{
                                        borderColor: selected
                                          ? 'var(--v-accent)'
                                          : 'var(--v-border)',
                                        backgroundColor: selected
                                          ? 'color-mix(in srgb, var(--v-accent) 14%, transparent)'
                                          : 'var(--v-bg-secondary)',
                                        color: selected
                                          ? 'var(--v-accent)'
                                          : 'var(--v-text-primary)',
                                      }}
                                    >
                                      {p.label}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}

                          {/* Optional Citation Input for Readings */}
                          {def.supportsCitation && (
                            <div className="flex items-center gap-2">
                              <label
                                htmlFor={`citation-${slotId}`}
                                className="text-xs font-medium shrink-0"
                                style={{ color: 'var(--v-text-muted)' }}
                              >
                                Trích dẫn:
                              </label>
                              <input
                                id={`citation-${slotId}`}
                                type="text"
                                value={currentOverride?.citation ?? ''}
                                onChange={(e) => {
                                  const nextCitation = e.target.value;
                                  commitSlotUpdate(slotId, (prev) => ({
                                    ...prev,
                                    citation: nextCitation,
                                  }));
                                }}
                                placeholder="VD: 1 Cr 1,26-31 hoặc Thư thánh Vinh Sơn..."
                                className="flex-1 rounded-lg border px-3 py-1.5 text-xs min-h-[36px]"
                                style={{
                                  backgroundColor: 'var(--v-bg-secondary)',
                                  borderColor: 'var(--v-border)',
                                  color: 'var(--v-text-primary)',
                                }}
                              />
                            </div>
                          )}

                          {/* Copy from Inherited shortcut */}
                          {inheritedText &&
                            !(currentOverride?.textByLang?.[editLang] ?? '').trim() && (
                              <div className="flex justify-end">
                                <button
                                  type="button"
                                  onClick={() =>
                                    handlePromoteSlotToOverride(slotId, entry, true)
                                  }
                                  className="text-[11px] font-semibold underline underline-offset-2"
                                  style={{ color: 'var(--v-accent)' }}
                                >
                                  Chép nội dung kế thừa để sửa nhanh
                                </button>
                              </div>
                            )}

                          {/* Slot WYSIWYG Rich Text Editor */}
                          <LiturgicalRichTextEditor
                            value={currentOverride?.textByLang?.[editLang] ?? ''}
                            onChange={(nextHtml) => {
                              commitSlotUpdate(slotId, (prev) => ({
                                ...prev,
                                textByLang: {
                                  ...(prev?.textByLang ?? {}),
                                  [editLang]: nextHtml,
                                },
                              }));
                            }}
                            ariaLabel={`Nội dung phần riêng cho ${slotTitle}`}
                            placeholder={def.placeholderVi}
                            compact
                            showLiturgicalHelpers
                            lang={lang}
                            minHeightClass={
                              slotId === 'slot_psalmody' ||
                              slotId === 'slot_reading_2' ||
                              slotId === 'slot_intercessions'
                                ? 'min-h-[190px]'
                                : slotId === 'slot_hymn' || slotId === 'slot_reading_1'
                                  ? 'min-h-[140px]'
                                  : 'min-h-[100px]'
                            }
                          />
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* RIGHT PANE: LIVE ASSEMBLED PREVIEW */}
        <aside
          className={`xl:col-span-5 xl:sticky xl:top-20 rounded-xl border overflow-hidden ${
            mobilePane === 'SLOTS' ? 'hidden xl:block' : 'block'
          }`}
          style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
        >
          <div
            className="px-5 py-3.5 border-b flex items-center justify-between gap-2"
            style={{ borderColor: 'var(--v-border)', backgroundColor: 'var(--v-bg-secondary)' }}
          >
            <div className="min-w-0">
              <h3
                className="text-sm font-semibold truncate"
                style={{ color: 'var(--v-text-primary)' }}
              >
                Bản Lắp Ghép Hoàn Chỉnh ({currentHourLabel})
              </h3>
              <p className="text-[11px] mt-0.5 truncate" style={{ color: 'var(--v-text-muted)' }}>
                {overriddenCountInHour} phần riêng ·{' '}
                {Math.max(0, applicableSlots.length - overriddenCountInHour)} phần kế thừa tự động
              </p>
            </div>
            <Eye className="w-4 h-4 shrink-0" style={{ color: 'var(--v-text-muted)' }} />
          </div>

          <div className="p-5 max-h-[75vh] overflow-y-auto space-y-5">
            {livePreviewSections.length === 0 ? (
              <p className="text-sm text-center py-8" style={{ color: 'var(--v-text-muted)' }}>
                Chưa có nội dung hiển thị cho ngôn ngữ này. Hãy nhập phần riêng hoặc chọn ngôn ngữ
                Tiếng Việt để xem bản lắp ghép từ Sách KPV.
              </p>
            ) : (
              (() => {
                const alignedPreviewSections = normalizeHourSectionItemReadings(
                  realignHourSectionItemAntiphons(livePreviewSections, editLang),
                  editLang
                );
                return alignedPreviewSections.map((sec, secIdx) => {
                  const title = sec.titleByLang[editLang] ?? sec.titleByLang.vi ?? sec.id;
                  const blocks = sec.blocksByLang[editLang] ?? sec.blocksByLang.vi ?? [];
                  const isReadingSection = isScriptureReadingTitle(title);
                  const closingAntiphon = resolveClosingAntiphonForSection(
                    alignedPreviewSections,
                    secIdx,
                    (s) => s.titleByLang[editLang] ?? s.titleByLang.vi ?? s.id,
                    (s) => s.blocksByLang[editLang] ?? s.blocksByLang.vi ?? [],
                    (s) => s.citation
                  );
                  return (
                    <div
                      key={sec.id}
                      className="space-y-2 pb-4 border-b last:border-b-0 last:pb-0"
                      style={{ borderColor: 'var(--v-border)' }}
                    >
                      <div className="flex items-center justify-between gap-2 min-w-0">
                        <h4
                          className={`text-sm font-semibold${isReadingSection ? ' shrink-0' : ''}`}
                          style={{ color: isReadingSection ? 'var(--v-rubric)' : 'var(--v-accent)' }}
                        >
                          {title}
                        </h4>
                        {sec.citation && (
                          <span
                            className={
                              isReadingSection
                                ? 'text-xs italic font-medium text-right truncate'
                                : 'text-[11px] shrink-0'
                            }
                            style={{
                              color: isReadingSection ? 'var(--v-rubric)' : 'var(--v-text-muted)',
                            }}
                          >
                            {sec.citation}
                          </span>
                        )}
                      </div>
                      <StructuredLiturgyRenderer
                        primaryBlocks={blocks}
                        sectionTitle={title}
                        sectionCitation={sec.citation}
                        closingAntiphon={closingAntiphon}
                        sectionPsalmPrayer={
                          sec.psalmPrayerByLang?.[editLang as 'vi' | 'en' | 'fr' | 'es' | 'it'] ??
                          (editLang !== 'vi' ? sec.psalmPrayer : undefined)
                        }
                        overrideLang={editLang}
                        overrideShowRubrics={true}
                      />
                    </div>
                  );
                });
              })()
            )}
          </div>
        </aside>
      </div>

      {/* CLONE / REUSE MODAL (supports both single celebration and bulk multi-select targets) */}
      <SlotCloneModal
        open={cloneModalOpen}
        onClose={() => {
          setCloneModalOpen(false);
          setBulkCloneTargetSlugs(null);
        }}
        targetLayerKey={
          bulkCloneTargetSlugs && bulkCloneTargetSlugs.length > 0
            ? '__bulk__'
            : activeTarget.layerKey
        }
        targetLabel={
          bulkCloneTargetSlugs && bulkCloneTargetSlugs.length > 0
            ? `${bulkCloneTargetSlugs.length} ngày lễ đã chọn`
            : activeTarget.labelVi
        }
        hourType={selectedHour}
        hourLabel={currentHourLabel}
        lang={editLang}
        bundle={overridesBundle}
        celebrations={cms.celebrations}
        onConfirmClone={handleConfirmClone}
      />
    </div>
  );
}
