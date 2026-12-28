import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Clock,
  CloudDownload,
  CloudUpload,
  Database,
  Download,
  HeartHandshake,
  Image as ImageIcon,
  Languages,
  Loader2,
  LogOut,
  Plus,
  RotateCcw,
  Save,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  TrendingUp,
  Type,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  DEFAULT_LOGO_URL,
  normalizeBrandingLogoUrl,
  useAppData,
} from '../../context/AppDataContext';
import {
  DEFAULT_HERO_IMAGE_URL,
  DEFAULT_HERO_QUOTE,
  DEFAULT_SHOW_HERO_OVERLAY,
  compressHeroImageFile,
  formatHeroQuoteDisplay,
  getDataUrlByteLength,
  isCustomBrandingLogo,
  isCustomHeroBanner,
  normalizeBrandingHeroImageUrl,
  normalizeBrandingHeroQuote,
  normalizeHeroQuoteByLang,
  normalizeShowHeroOverlay,
  resetHeroBannerSettings,
  resetLogoBrandingSettings,
  resolveHeroQuote,
  sanitizeBrandingSettings,
  validateHeroImageUrl,
  type HeroQuoteByLang,
} from '../../services/branding';
import { formatPublishedTimeHHmm } from '../../services/firestore-chunked-cms';
import { useStudio } from '../../context/StudioContext';
import { resolveLiturgicalDay } from '../../engine/precedence-engine';
import {
  addDaysUTC,
  calculateEasterSundayUTC,
  toISODateUTC,
} from '../../engine/easter-calendar';
import {
  buildInstantForLocalDateTime,
  detectDeviceTimezone,
  getLocalClockSnapshot,
} from '../../engine/timezone-clock';
import { mergeCanonicalCelebrations } from '../../data/roman-vietnam-sanctorale';
import {
  canonicalizeCitation,
  transformToLiturgySectionTranslations,
} from '../../engine/liturgy-transformer';
import type { ParsedLiturgyPayload } from '../../engine/liturgy-html-parser';
import type {
  LiturgicalColor,
  LiturgicalHourType,
  ModuleVisibilityConfig,
} from '../../types/liturgy';
import type { ConferenceCode } from '../../types/heritage';
import type { SimulatedContext } from '../liturgy/LiturgyWorkspace';
import {
  CONFERENCE_REGIONS,
  HOUR_LABELS,
  LITURGICAL_COLOR_NAMES,
  pickLocalized,
  uiLabel,
} from '../../lib/i18n';
import { AdminSaintsEditor } from './AdminSaintsEditor';
import { AdminChurchSaintBiosEditor } from './AdminChurchSaintBiosEditor';
import { AdminSuperiorsEditor } from './AdminSuperiorsEditor';
import {
  ADMIN_ROLE_LABELS,
  canAccessAdminTab,
  getVisibleAdminTabs,
  type AdminTabId,
} from '../../services/admin-auth';
import { AdminAnalyticsPanel } from './AdminAnalyticsPanel';
import { AdminGlobalContentPanel } from './AdminGlobalContentPanel';
import { AdminTeamPanel } from './AdminTeamPanel';
import { AdminVincentianFeastEditor } from './AdminVincentianFeastEditor';
import { LiturgicalVisualEditor } from './LiturgicalVisualEditor';
import { SlotBasedLiturgyEditor } from './SlotBasedLiturgyEditor';
import { TwoStepDeleteModal } from './TwoStepDeleteModal';
import { CloudPublishConflictModal } from './CloudPublishConflictModal';
import type { DeletableCollectionKey } from '../../services/cms-persistence';
import { AdminKeywordSearchInput } from './AdminKeywordSearchInput';
import {
  APP_ADMIN_LOCALES,
  APP_ADMIN_LOCALE_META,
  AdminLocaleTabBar,
  LocaleCoverageBadges,
  type AppAdminLocale,
  type LocaleFilledMap,
} from './AdminLocaleTabBar';
import {
  filterAdminBooks,
  filterAdminProvinces,
} from '../../services/admin-advanced-filter';
import {
  restoreGlobalContentKeyToDefault,
  setGlobalContentValue,
} from '../../services/global-content-cms';
import {
  resetPageBannerInBundle,
  updatePageBannerInBundle,
  type BannerImagePosition,
  type PageBannerId,
} from '../../services/page-banners';

type AdminTab = AdminTabId;

interface AdminCmsWorkspaceProps {
  simulation: SimulatedContext;
  onApplySimulation: (sim: SimulatedContext) => void;
  onResetSimulation: () => void;
  onLogoutAdmin?: () => Promise<void> | void;
  activeTabFromUrl?: AdminTabId | null;
  onAdminTabChange?: (tab: AdminTabId) => void;
}

const PRESET_TIMEZONES = [
  'Asia/Ho_Chi_Minh',
  'Europe/Paris',
  'Europe/Rome',
  'America/New_York',
  'America/Bogota',
  'Asia/Manila',
  'Africa/Addis_Ababa',
  'UTC',
];

function buildQuickPresetDates(
  year: number
): { label: Record<string, string>; date: string; time: string }[] {
  const lentWed = addDaysUTC(calculateEasterSundayUTC(year), -32);
  const lentWedISO = toISODateUTC(lentWed);
  const lentWedDD = String(lentWed.getUTCDate()).padStart(2, '0');
  const lentWedMM = String(lentWed.getUTCMonth() + 1).padStart(2, '0');

  return [
    {
      label: {
        vi: 'Lễ Thánh Vinh Sơn Phaolô (27/09)',
        en: 'St. Vincent de Paul (Sep 27)',
        fr: 'Saint Vincent de Paul (27/09)',
        es: 'San Vicente de Paúl (27/09)',
        it: 'San Vincenzo de’ Paoli (27/09)',
      },
      date: `${year}-09-27`,
      time: '07:00',
    },
    {
      label: {
        vi: 'Áp Lễ Đức Mẹ Ảnh Phép Lạ (26/11 · 17:00)',
        en: 'Vigil of Miraculous Medal (Nov 26 · 17:00)',
        fr: 'Veille Médaille Miraculeuse (26/11 · 17:00)',
        es: 'Víspera Medalla Milagrosa (26/11 · 17:00)',
        it: 'Vigilia Medaglia Miracolosa (26/11 · 17:00)',
      },
      date: `${year}-11-26`,
      time: '17:00',
    },
    {
      label: {
        vi: 'Lễ Đức Mẹ Ảnh Phép Lạ (27/11)',
        en: 'Our Lady of the Miraculous Medal (Nov 27)',
        fr: 'N.-D. de la Médaille Miraculeuse (27/11)',
        es: 'Ntra. Sra. de la Medalla Milagrosa (27/11)',
        it: 'Madonna della Medaglia Miracolosa (27/11)',
      },
      date: `${year}-11-27`,
      time: '08:00',
    },
    {
      label: {
        vi: 'Lễ Thánh nữ Louise (09/05)',
        en: 'St. Louise de Marillac (May 9)',
        fr: 'Sainte Louise de Marillac (09/05)',
        es: 'Santa Luisa de Marillac (09/05)',
        it: 'Santa Luisa di Marillac (09/05)',
      },
      date: `${year}-05-09`,
      time: '07:30',
    },
    {
      label: {
        vi: 'Lễ Chân phước Ozanam (09/09)',
        en: 'Bl. Frédéric Ozanam (Sep 9)',
        fr: 'Bx Frédéric Ozanam (09/09)',
        es: 'Beato Federico Ozanam (09/09)',
        it: 'Beato Federico Ozanam (09/09)',
      },
      date: `${year}-09-09`,
      time: '09:30',
    },
    {
      label: {
        vi: `Thứ Tư Mùa Chay (${lentWedDD}/${lentWedMM})`,
        en: `Wednesday in Lent (${lentWedDD}/${lentWedMM})`,
        fr: `Mercredi de Carême (${lentWedDD}/${lentWedMM})`,
        es: `Miércoles de Cuaresma (${lentWedDD}/${lentWedMM})`,
        it: `Mercoledì di Quaresima (${lentWedDD}/${lentWedMM})`,
      },
      date: lentWedISO,
      time: '12:15',
    },
  ];
}

export function AdminCmsWorkspace({
  simulation,
  onApplySimulation,
  onResetSimulation,
  onLogoutAdmin,
  activeTabFromUrl,
  onAdminTabChange,
}: AdminCmsWorkspaceProps) {
  const {
    cms,
    updateCms,
    deleteCmsEntity,
    restoreDefaultPrayers,
    missingDefaultPrayersCount,
    resetCmsToDefaults,
    exportBackupJson,
    importBackupJson,
    user,
    adminAccess,
    unsavedChangesCount,
    isPublishing,
    isPullingFromCloud,
    lastPublishedAtIso,
    lastPrePublishBackupAtIso,
    pendingPublishConflict,
    publishToast,
    dismissPublishToast,
    cloudSyncStatus,
    cloudSyncMessage,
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
  } = useAppData();
  const handleAdminLogout = onLogoutAdmin ?? logoutAdmin;
  const { prefs, updatePrefs } = useStudio();
  const lang = prefs.primaryLanguage;
  const isVi = lang === 'vi';
  const bi = (vi: string, en: string) => (isVi ? vi : en);

  const publishedTimeHHmm = useMemo(
    () => formatPublishedTimeHHmm(lastPublishedAtIso),
    [lastPublishedAtIso]
  );
  const prePublishBackupTimeHHmm = useMemo(
    () => formatPublishedTimeHHmm(lastPrePublishBackupAtIso),
    [lastPrePublishBackupAtIso]
  );

  // Auto-dismiss green success toast after 6 seconds; keep red error toasts until user dismisses
  useEffect(() => {
    if (!publishToast || publishToast.type !== 'success') return;
    const timer = window.setTimeout(() => {
      dismissPublishToast();
    }, 6000);
    return () => window.clearTimeout(timer);
  }, [publishToast, dismissPublishToast]);

  const visibleTabIds = useMemo(() => getVisibleAdminTabs(adminAccess), [adminAccess]);
  const [activeTab, setActiveTab] = useState<AdminTab>(() =>
    activeTabFromUrl && canAccessAdminTab(adminAccess, activeTabFromUrl)
      ? activeTabFromUrl
      : 'ANALYTICS'
  );
  const [feedback, setFeedback] = useState<string | null>(null);
  const [pendingDeleteTarget, setPendingDeleteTarget] = useState<{
    collection: DeletableCollectionKey;
    id: string;
    label: string;
    description: string;
  } | null>(null);
  const [restoreConfirmMode, setRestoreConfirmMode] = useState<'PRAYERS' | 'FULL_CMS' | null>(null);
  const [restoreBusy, setRestoreBusy] = useState(false);

  // Sync activeTab whenever URL /admin/:tab changes (e.g. direct deep link, F5 reload, or Back/Forward)
  useEffect(() => {
    if (activeTabFromUrl && canAccessAdminTab(adminAccess, activeTabFromUrl)) {
      setActiveTab(activeTabFromUrl);
    }
  }, [activeTabFromUrl, adminAccess]);

  // Clamp activeTab immediately whenever adminAccess changes
  useEffect(() => {
    if (visibleTabIds.length > 0 && !canAccessAdminTab(adminAccess, activeTab)) {
      setActiveTab(visibleTabIds[0]);
    }
  }, [adminAccess, activeTab, visibleTabIds]);

  const handleSelectAdminTab = (tab: AdminTab) => {
    if (!canAccessAdminTab(adminAccess, tab)) return;
    setActiveTab(tab);
    onAdminTabChange?.(tab);
  };

  // 1. Simulator state — keep synced with live local clock when simulation is disabled
  const [simDate, setSimDate] = useState(() =>
    simulation.enabled
      ? simulation.dateISO
      : getLocalClockSnapshot(new Date(), detectDeviceTimezone()).localDateISO
  );
  const [simTime, setSimTime] = useState(() =>
    simulation.enabled
      ? simulation.timeHHMM
      : getLocalClockSnapshot(new Date(), detectDeviceTimezone()).localTimeDisplay
  );
  const [simTz, setSimTz] = useState(() =>
    simulation.enabled ? simulation.ianaTimezone : detectDeviceTimezone()
  );
  const [simBranch, setSimBranch] = useState(prefs.branchCode);

  useEffect(() => {
    if (simulation.enabled) {
      setSimDate(simulation.dateISO);
      setSimTime(simulation.timeHHMM);
      setSimTz(simulation.ianaTimezone);
    } else {
      const tz = detectDeviceTimezone();
      const snap = getLocalClockSnapshot(new Date(), tz);
      setSimDate(snap.localDateISO);
      setSimTime(snap.localTimeDisplay);
      setSimTz(tz);
    }
  }, [simulation.enabled, simulation.dateISO, simulation.timeHHMM, simulation.ianaTimezone]);

  useEffect(() => {
    setSimBranch(prefs.branchCode);
  }, [prefs.branchCode]);

  const quickPresetDates = useMemo(() => {
    const parsedYear = Number(simDate.slice(0, 4));
    const fallbackYear = getLocalClockSnapshot(new Date(), detectDeviceTimezone()).year;
    const year = Number.isFinite(parsedYear) && parsedYear >= 2000 && parsedYear <= 2100
      ? parsedYear
      : fallbackYear;
    return buildQuickPresetDates(year);
  }, [simDate]);

  // 2. Branch & Override form state
  const [newBranchCode, setNewBranchCode] = useState('');
  const [newBranchName, setNewBranchName] = useState('');
  const [ovBranch, setOvBranch] = useState('CM');
  const [ovCelId, setOvCelId] = useState(cms.celebrations[0]?.id ?? '');
  const [ovRank, setOvRank] = useState('SOLEMNITY_PROPER');
  const [ovColor, setOvColor] = useState<LiturgicalColor>('WHITE');

  // 3. Advanced JSON Script Importer state (optional collapsible tool under LITURGY_EDITOR)
  const availableSlugs = useMemo(() => Object.keys(cms.hoursContent), [cms.hoursContent]);
  const [editSlug, setEditSlug] = useState(availableSlugs[0] ?? 'DEFAULT_PSALTER');
  const [editHour, setEditHour] = useState<LiturgicalHourType>('MORNING_PRAYER');
  const [editLang, setEditLang] = useState('vi');
  const [parsedLiturgyJson, setParsedLiturgyJson] = useState('');

  // 4. Heritage CRUD state (Library Books & Global Provinces — 5-language drafts)
  type BookLocaleDraft = {
    title: string;
    author: string;
    chapterTitle: string;
    chapterBody: string;
  };
  type ProvinceLocaleDraft = {
    name: string;
    ministryFields: string;
  };

  const [bookEditLang, setBookEditLang] = useState<AppAdminLocale>('vi');
  const [bookDrafts, setBookDrafts] = useState<Partial<Record<AppAdminLocale, BookLocaleDraft>>>({
    vi: {
      title: '',
      author: 'Thánh Vinh Sơn Phaolô',
      chapterTitle: '',
      chapterBody: '',
    },
  });

  const activeBookDraft: BookLocaleDraft = bookDrafts[bookEditLang] ?? {
    title: '',
    author: '',
    chapterTitle: '',
    chapterBody: '',
  };
  const updateActiveBookDraft = (patch: Partial<BookLocaleDraft>) => {
    setBookDrafts((prev) => ({
      ...prev,
      [bookEditLang]: {
        title: prev[bookEditLang]?.title ?? '',
        author: prev[bookEditLang]?.author ?? '',
        chapterTitle: prev[bookEditLang]?.chapterTitle ?? '',
        chapterBody: prev[bookEditLang]?.chapterBody ?? '',
        ...patch,
      },
    }));
  };
  const bookDraftFilledMap = useMemo<LocaleFilledMap>(() => {
    const map: LocaleFilledMap = {};
    for (const lc of APP_ADMIN_LOCALES) {
      const d = bookDrafts[lc];
      map[lc] = Boolean(
        d && (d.title.trim() || d.chapterTitle.trim() || d.chapterBody.trim())
      );
    }
    return map;
  }, [bookDrafts]);

  const [provEditLang, setProvEditLang] = useState<AppAdminLocale>('vi');
  const [provDrafts, setProvDrafts] = useState<
    Partial<Record<AppAdminLocale, ProvinceLocaleDraft>>
  >({});
  const [newProvConf, setNewProvConf] = useState<ConferenceCode>('ASPAC');
  const [newProvCity, setNewProvCity] = useState('');

  const activeProvDraft: ProvinceLocaleDraft = provDrafts[provEditLang] ?? {
    name: '',
    ministryFields: '',
  };
  const updateActiveProvDraft = (patch: Partial<ProvinceLocaleDraft>) => {
    setProvDrafts((prev) => ({
      ...prev,
      [provEditLang]: {
        name: prev[provEditLang]?.name ?? '',
        ministryFields: prev[provEditLang]?.ministryFields ?? '',
        ...patch,
      },
    }));
  };
  const provDraftFilledMap = useMemo<LocaleFilledMap>(() => {
    const map: LocaleFilledMap = {};
    for (const lc of APP_ADMIN_LOCALES) {
      const d = provDrafts[lc];
      map[lc] = Boolean(d && (d.name.trim() || d.ministryFields.trim()));
    }
    return map;
  }, [provDrafts]);

  const [bookListQuery, setBookListQuery] = useState('');
  const [provinceListQuery, setProvinceListQuery] = useState('');
  const [provinceConfFilter, setProvinceConfFilter] = useState<'ALL' | ConferenceCode>('ALL');

  const filteredBooksList = useMemo(
    () => filterAdminBooks(cms.books, bookListQuery),
    [cms.books, bookListQuery]
  );

  const filteredProvincesList = useMemo(
    () =>
      filterAdminProvinces(cms.provinces, {
        query: provinceListQuery,
        conference: provinceConfFilter,
      }),
    [cms.provinces, provinceListQuery, provinceConfFilter]
  );

  // 5. Global Content & Multilingual state is managed inside AdminGlobalContentPanel

  // 6. Custom Font, Branding & Backup state
  const [fontName, setFontName] = useState('');
  const [fontFamily, setFontFamily] = useState('');
  const [fontUrl, setFontUrl] = useState('');
  const [backupInput, setBackupInput] = useState('');
  const [brandingLogoInput, setBrandingLogoInput] = useState(() =>
    normalizeBrandingLogoUrl(cms.branding?.logoUrl)
  );
  const [heroImageInput, setHeroImageInput] = useState(() =>
    normalizeBrandingHeroImageUrl(cms.branding?.heroImageUrl)
  );
  const [heroQuoteInput, setHeroQuoteInput] = useState(() =>
    normalizeBrandingHeroQuote(cms.branding?.heroQuote)
  );
  const [heroQuoteLang, setHeroQuoteLang] = useState<AppAdminLocale>('vi');
  const [heroQuoteByLangInput, setHeroQuoteByLangInput] = useState<HeroQuoteByLang>(
    () => normalizeHeroQuoteByLang(cms.branding?.heroQuoteByLang) ?? {}
  );
  const [heroOverlayInput, setHeroOverlayInput] = useState(() =>
    normalizeShowHeroOverlay(cms.branding?.showHeroOverlay)
  );
  const [heroUploadBusy, setHeroUploadBusy] = useState(false);
  const [heroUploadMeta, setHeroUploadMeta] = useState<string | null>(null);
  const [heroUrlError, setHeroUrlError] = useState<string | null>(null);
  const [heroPreviewFailed, setHeroPreviewFailed] = useState(false);
  const [heroSaving, setHeroSaving] = useState(false);
  const heroFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setBrandingLogoInput(normalizeBrandingLogoUrl(cms.branding?.logoUrl));
  }, [cms.branding?.logoUrl]);

  useEffect(() => {
    setHeroImageInput(normalizeBrandingHeroImageUrl(cms.branding?.heroImageUrl));
    setHeroQuoteInput(normalizeBrandingHeroQuote(cms.branding?.heroQuote));
    setHeroQuoteByLangInput(normalizeHeroQuoteByLang(cms.branding?.heroQuoteByLang) ?? {});
    setHeroOverlayInput(normalizeShowHeroOverlay(cms.branding?.showHeroOverlay));
    setHeroUrlError(null);
  }, [
    cms.branding?.heroImageUrl,
    cms.branding?.heroQuote,
    cms.branding?.heroQuoteByLang,
    cms.branding?.showHeroOverlay,
  ]);

  useEffect(() => {
    setHeroPreviewFailed(false);
  }, [heroImageInput]);

  const showToast = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => setFeedback(null), 3200);
  };

  // Simulator live calculation
  const simulatedInstant = useMemo(
    () => buildInstantForLocalDateTime(simDate, simTime, simTz),
    [simDate, simTime, simTz]
  );

  const simulatedResult = useMemo(
    () =>
      resolveLiturgicalDay({
        instant: simulatedInstant,
        ianaTimezone: simTz,
        branchCode: simBranch,
        celebrations: cms.celebrations,
        branchOverrides: cms.overrides,
        ranks: cms.ranks,
        languageCode: prefs.primaryLanguage,
      }),
    [simulatedInstant, simTz, simBranch, cms.celebrations, cms.overrides, cms.ranks, prefs.primaryLanguage]
  );

  const branchComparison = useMemo(() => {
    return cms.branches
      .filter((b) => b.isActive)
      .map((branch) => {
        const res = resolveLiturgicalDay({
          instant: simulatedInstant,
          ianaTimezone: simTz,
          branchCode: branch.code,
          celebrations: cms.celebrations,
          branchOverrides: cms.overrides,
          ranks: cms.ranks,
          languageCode: prefs.primaryLanguage,
        });
        return {
          branch,
          result: res,
        };
      });
  }, [cms.branches, simulatedInstant, simTz, cms.celebrations, cms.overrides, cms.ranks, prefs.primaryLanguage]);



  const handleImportParsedLiturgyJson = () => {
    try {
      const parsed = JSON.parse(parsedLiturgyJson) as Partial<ParsedLiturgyPayload>;

      const sections = parsed?.liturgy_hour_sections;
      if (!Array.isArray(sections) || sections.length === 0) {
        showToast(
          bi(
            'JSON cần có mảng liturgy_hour_sections từ script xử lý dữ liệu.',
            'JSON must include a liturgy_hour_sections array from the parser script.'
          )
        );
        return;
      }

      const entry = parsed.liturgy_hours_entries?.[0];
      const targetSlug = entry?.celebration_slug || editSlug;
      const targetHour = entry?.hour_type || editHour;
      const targetLangCode = (entry?.language_code || editLang).trim().toLowerCase();

      const normalizedPayload: ParsedLiturgyPayload = {
        liturgy_hours_entries: entry
          ? [entry]
          : [
              {
                id: `${targetSlug}-${targetHour}-${targetLangCode}`,
                celebration_slug: targetSlug,
                hour_type: targetHour,
                language_code: targetLangCode,
                liturgical_date: getLocalClockSnapshot(new Date(), detectDeviceTimezone()).localDateISO,
                title: targetSlug,
                source_url: 'cms-import',
                psalter_week: 1,
                parsed_at: new Date().toISOString(),
              },
            ],
        liturgy_hour_sections: sections.map((sec, idx) => ({
          id: sec.id || `imported-sec-${Date.now()}-${idx}`,
          entry_id: sec.entry_id || entry?.id || `${targetSlug}-${targetHour}`,
          section_order: typeof sec.section_order === 'number' ? sec.section_order : idx + 1,
          section_type: sec.section_type || 'GENERAL',
          title: String(sec.title || `Section ${idx + 1}`),
          citation: sec.citation ?? null,
          content_blocks: Array.isArray(sec.content_blocks) ? sec.content_blocks : [],
        })),
        app_hour_sections: [],
      };

      updateCms((prev) => {
        const existingSections = prev.hoursContent[targetSlug]?.[targetHour] ?? [];
        const sharedMetadataByOrder = Object.fromEntries(
          existingSections.map((sec, idx) => [
            idx + 1,
            {
              section_id: sec.id,
              section_order: idx + 1,
              section_type: normalizedPayload.liturgy_hour_sections[idx]?.section_type ?? 'GENERAL',
              canonical_citation: canonicalizeCitation(sec.citation),
            },
          ])
        );

        const normalizedRows = transformToLiturgySectionTranslations(normalizedPayload, {
          languageCode: targetLangCode,
          sharedMetadataByOrder,
        });

        const mergedSections = normalizedRows.map((row, idx) => {
          const existing = existingSections[idx];
          const citation = row.canonical_citation ?? existing?.citation;
          return {
            id: existing?.id ?? row.section_id,
            titleByLang: {
              ...(existing?.titleByLang ?? {}),
              [targetLangCode]: row.title,
            },
            ...(citation ? { citation } : {}),
            blocksByLang: {
              ...(existing?.blocksByLang ?? {}),
              [targetLangCode]: row.structured_content.blocks,
            },
          };
        });

        return {
          ...prev,
          hoursContent: {
            ...prev.hoursContent,
            [targetSlug]: {
              ...(prev.hoursContent[targetSlug] ?? {}),
              [targetHour]: mergedSections,
            },
          },
        };
      });

      setEditSlug(targetSlug);
      setEditHour(targetHour);
      setEditLang(targetLangCode);
      setParsedLiturgyJson('');
      showToast(
        bi(
          `Đã chuẩn hóa và nạp ${sections.length} phần kinh vào ${targetSlug} (${targetHour} · ${targetLangCode}).`,
          `Normalized and imported ${sections.length} sections into ${targetSlug} (${targetHour} · ${targetLangCode}).`
        )
      );
    } catch {
      showToast(
        bi(
          'Không thể đọc JSON — vui lòng kiểm tra lại định dạng đầu ra từ script.',
          'Unable to parse JSON — please check the parser script output format.'
        )
      );
    }
  };

  const handleAddBranch = (e: React.FormEvent) => {
    e.preventDefault();
    const code = newBranchCode.trim().toUpperCase();
    if (!code || !newBranchName.trim()) return;
    updateCms((prev) => ({
      ...prev,
      branches: [
        ...prev.branches,
        {
          code,
          accentHex: '#15803D',
          sortOrder: prev.branches.length + 1,
          isActive: true,
          translations: {
            vi: { name: newBranchName.trim(), shortName: code, description: 'Nhánh Hội dòng tùy chỉnh tạo từ CMS' },
            en: { name: newBranchName.trim(), shortName: code, description: 'Custom Vincentian Branch' },
          },
        },
      ],
    }));
    setNewBranchCode('');
    setNewBranchName('');
    showToast(`Đã thêm nhánh hội dòng ${code}.`);
  };

  const handleAddOverride = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ovBranch || !ovCelId) return;
    updateCms((prev) => ({
      ...prev,
      overrides: [
        ...prev.overrides.filter(
          (o) => !(o.branchCode === ovBranch && o.celebrationId === ovCelId)
        ),
        {
          id: `ov-${ovBranch}-${ovCelId}-${Date.now()}`,
          branchCode: ovBranch,
          celebrationId: ovCelId,
          overrideRankCode: ovRank,
          overrideColor: ovColor,
          isObligatory: true,
          isSuppressed: false,
          customPrecedenceBoost: ovRank === 'SOLEMNITY_PROPER' ? 1 : 0,
        },
      ],
    }));
    showToast('Đã lưu quy tắc nâng bậc lễ riêng cho nhánh.');
  };

  const handleAddBook = (e: React.FormEvent) => {
    e.preventDefault();
    const viDraft = bookDrafts.vi;
    const primaryTitle =
      viDraft?.title.trim() || activeBookDraft.title.trim();
    const primaryChapterTitle =
      viDraft?.chapterTitle.trim() || activeBookDraft.chapterTitle.trim();
    if (!primaryTitle || !primaryChapterTitle) return;

    const bookId = `book-cms-${Date.now()}`;
    const bookTranslations: Record<
      string,
      { title: string; subtitle: string; authorDisplay: string; description: string }
    > = {
      vi: {
        title: primaryTitle,
        subtitle: 'Ấn phẩm biên tập CMS',
        authorDisplay: viDraft?.author.trim() || activeBookDraft.author.trim() || 'Gia Đình Vinh Sơn',
        description: 'Tài liệu được nhập trực tiếp từ trình quản trị Thư viện.',
      },
    };
    const chapterTranslations: Record<string, { title: string; contentMarkdown: string }> = {
      vi: {
        title: primaryChapterTitle,
        contentMarkdown:
          viDraft?.chapterBody.trim() ||
          activeBookDraft.chapterBody.trim() ||
          'Nội dung đang được biên tập.',
      },
    };

    for (const lc of APP_ADMIN_LOCALES) {
      if (lc === 'vi') continue;
      const d = bookDrafts[lc];
      if (!d) continue;
      if (d.title.trim() || d.author.trim()) {
        bookTranslations[lc] = {
          title: d.title.trim() || primaryTitle,
          subtitle: 'CMS Edition',
          authorDisplay: d.author.trim() || bookTranslations.vi.authorDisplay,
          description: 'Document added via Library CMS.',
        };
      }
      if (d.chapterTitle.trim() || d.chapterBody.trim()) {
        chapterTranslations[lc] = {
          title: d.chapterTitle.trim() || primaryChapterTitle,
          contentMarkdown: d.chapterBody.trim() || 'Content in preparation.',
        };
      }
    }

    updateCms((prev) => ({
      ...prev,
      books: [
        {
          id: bookId,
          slug: bookId,
          category: 'SPIRITUALITY',
          publicationYear: new Date().getFullYear(),
          translations: bookTranslations,
          chapters: [
            {
              id: `${bookId}-ch-1`,
              chapterNumber: 1,
              chapterCode: 'Chương I',
              translations: chapterTranslations,
            },
          ],
        },
        ...prev.books,
      ],
    }));
    setBookDrafts({
      vi: {
        title: '',
        author: 'Thánh Vinh Sơn Phaolô',
        chapterTitle: '',
        chapterBody: '',
      },
    });
    setBookEditLang('vi');
    showToast('Đã xuất bản đầu sách mới vào Thư viện.');
  };

  const handleAddProvince = (e: React.FormEvent) => {
    e.preventDefault();
    const viDraft = provDrafts.vi;
    const primaryName = viDraft?.name.trim() || activeProvDraft.name.trim();
    if (!primaryName) return;

    const provinceTranslations: Record<string, { name: string; ministryFields: string }> = {
      vi: {
        name: primaryName,
        ministryFields:
          viDraft?.ministryFields.trim() ||
          'Truyền giáo bình dân, đào tạo hàng giáo sĩ và bác ái xã hội.',
      },
    };

    for (const lc of APP_ADMIN_LOCALES) {
      if (lc === 'vi') continue;
      const d = provDrafts[lc];
      if (!d || (!d.name.trim() && !d.ministryFields.trim())) continue;
      provinceTranslations[lc] = {
        name: d.name.trim() || primaryName,
        ministryFields:
          d.ministryFields.trim() || 'Popular missions, formation, and charitable service.',
      };
    }

    updateCms((prev) => ({
      ...prev,
      provinces: [
        ...prev.provinces,
        {
          id: `prov-cms-${Date.now()}`,
          conferenceCode: newProvConf,
          branchCode: 'CM',
          provinceType: 'MISSION',
          countries: [newProvCity.trim() || 'International'],
          headquartersCity: newProvCity.trim() || 'Thành phố Hồ Chí Minh',
          address: 'Cập nhật từ Admin CMS',
          lat: 10.776,
          lng: 106.7,
          websiteUrl: 'https://cmglobal.org',
          translations: provinceTranslations,
        },
      ],
    }));
    setProvDrafts({});
    setProvEditLang('vi');
    setNewProvCity('');
    showToast('Đã thêm đơn vị hiện diện mới vào Bản đồ Toàn cầu.');
  };

  const handleChangeGlobalContent = (langCode: string, key: string, value: string) => {
    updateCms((prev) => ({
      ...prev,
      uiTranslations: setGlobalContentValue(prev.uiTranslations, langCode, key, value),
    }));
  };

  const handleRestoreGlobalContentKey = (key: string, langs: string[]) => {
    updateCms((prev) => ({
      ...prev,
      uiTranslations: restoreGlobalContentKeyToDefault(prev.uiTranslations, key, langs),
    }));
    showToast(
      bi(
        `Đã khôi phục văn bản gốc cho khóa "${key}".`,
        `Restored built-in default copy for "${key}".`
      )
    );
  };

  const handleAddGlobalLanguage = (rawCode: string, rawNative: string) => {
    const code = rawCode.trim().toLowerCase();
    const native = rawNative.trim();
    if (!code || !native) return;
    updateCms((prev) => {
      if (prev.languages.some((l) => l.code === code)) return prev;
      return {
        ...prev,
        languages: [
          ...prev.languages,
          { code, name: native, nativeName: native, isActive: true },
        ],
        uiTranslations: {
          ...prev.uiTranslations,
          [code]: { ...(prev.uiTranslations.en ?? prev.uiTranslations.vi) },
        },
      };
    });
    showToast(
      bi(`Đã kích hoạt ngôn ngữ mới (${code}).`, `Enabled new language (${code}).`)
    );
  };

  const handleSavePageBanner = (
    bannerId: PageBannerId,
    input: {
      lang: string;
      subtitle: string;
      title: string;
      description: string;
      imageUrl: string;
      imagePosition: BannerImagePosition;
    }
  ) => {
    updateCms((prev) => ({
      ...prev,
      pageBanners: updatePageBannerInBundle(prev.pageBanners, bannerId, input, prev.uiTranslations),
    }));
  };

  const handleResetPageBanner = (bannerId: PageBannerId) => {
    updateCms((prev) => ({
      ...prev,
      pageBanners: resetPageBannerInBundle(prev.pageBanners, bannerId),
    }));
  };

  const handleSaveBrandingLogo = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizeBrandingLogoUrl(brandingLogoInput);
    updateCms((prev) => ({
      ...prev,
      branding: {
        ...sanitizeBrandingSettings(prev.branding),
        logoUrl: normalized,
      },
    }));
    setBrandingLogoInput(normalized);
    showToast(
      bi(
        'Đã cập nhật logo thương hiệu. Nhấn "Xuất bản Cloud" để đồng bộ.',
        'Updated brand logo. Click "Publish to Cloud" to sync.'
      )
    );
  };

  const handleResetBrandingLogo = () => {
    updateCms((prev) => ({
      ...prev,
      branding: resetLogoBrandingSettings(prev.branding),
    }));
    setBrandingLogoInput(DEFAULT_LOGO_URL);
    showToast(
      bi(
        'Đã khôi phục logo mặc định Thánh Giá Vinh Sơn (/logo-sv.png).',
        'Restored default Vincentian Cross logo (/logo-sv.png).'
      )
    );
  };

  const handleHeroImageUrlChange = (value: string) => {
    setHeroImageInput(value);
    setHeroUploadMeta(null);
    const check = validateHeroImageUrl(value);
    setHeroUrlError(check.valid ? null : check.reason ?? null);
  };

  const handleHeroImageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setHeroUploadBusy(true);
    setHeroUrlError(null);
    try {
      const compressed = await compressHeroImageFile(file);
      const formatLabel = compressed.mimeType === 'image/webp' ? 'WebP' : 'JPEG';
      setHeroImageInput(compressed.dataUrl);
      setHeroPreviewFailed(false);
      setHeroUploadMeta(
        bi(
          `Đã nén ảnh bìa: ${compressed.sizeKB} KB · ${compressed.width}×${compressed.height}px (${formatLabel})`,
          `Compressed hero image: ${compressed.sizeKB} KB · ${compressed.width}×${compressed.height}px (${formatLabel})`
        )
      );
    } catch (err) {
      setHeroUrlError(
        err instanceof Error
          ? err.message
          : bi('Không thể nén tệp ảnh đã chọn.', 'Unable to compress the selected image.')
      );
    } finally {
      setHeroUploadBusy(false);
    }
  };

  const handleSaveBrandingHero = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateHeroImageUrl(heroImageInput);
    if (!check.valid) {
      setHeroUrlError(
        check.reason ?? bi('Đường dẫn ảnh bìa không hợp lệ.', 'Invalid hero banner image URL.')
      );
      return;
    }

    const normalizedQuote = normalizeBrandingHeroQuote(heroQuoteInput);
    const normalizedQuoteByLang = normalizeHeroQuoteByLang(heroQuoteByLangInput);
    const normalizedOverlay = normalizeShowHeroOverlay(heroOverlayInput);

    updateCms((prev) => {
      const nextBranding = {
        ...sanitizeBrandingSettings(prev.branding),
        heroImageUrl: check.normalized,
        heroQuote: normalizedQuote,
        showHeroOverlay: normalizedOverlay,
      };
      if (normalizedQuoteByLang) {
        nextBranding.heroQuoteByLang = normalizedQuoteByLang;
      } else {
        delete nextBranding.heroQuoteByLang;
      }
      return {
        ...prev,
        branding: nextBranding,
      };
    });
    setHeroImageInput(check.normalized);
    setHeroQuoteInput(normalizedQuote);
    setHeroQuoteByLangInput(normalizedQuoteByLang ?? {});
    setHeroOverlayInput(normalizedOverlay);
    setHeroUrlError(null);

    if (user) {
      setHeroSaving(true);
      try {
        await publishCmsToCloud();
        showToast(
          bi(
            'Đã lưu Ảnh bìa trang chủ và đồng bộ lên Firestore Cloud thành công.',
            'Saved Homepage Hero Banner and synced to Firestore Cloud.'
          )
        );
      } finally {
        setHeroSaving(false);
      }
    } else {
      showToast(
        bi(
          'Đã lưu Ảnh bìa trang chủ vào bộ nhớ cục bộ. Nhấn "Xuất bản Cloud" để đồng bộ.',
          'Saved Homepage Hero Banner locally. Click "Publish to Cloud" to sync.'
        )
      );
    }
  };

  const handleResetBrandingHero = async () => {
    updateCms((prev) => ({
      ...prev,
      branding: resetHeroBannerSettings(prev.branding),
    }));
    setHeroImageInput(DEFAULT_HERO_IMAGE_URL);
    setHeroQuoteInput(DEFAULT_HERO_QUOTE);
    setHeroQuoteByLangInput({});
    setHeroOverlayInput(DEFAULT_SHOW_HERO_OVERLAY);
    setHeroUploadMeta(null);
    setHeroUrlError(null);
    setHeroPreviewFailed(false);

    if (user) {
      setHeroSaving(true);
      try {
        await publishCmsToCloud();
        showToast(
          bi(
            'Đã khôi phục Ảnh bìa trang chủ về mặc định (giữ nguyên logo) và đồng bộ Cloud.',
            'Reset Homepage Hero Banner to defaults (logo preserved) and synced to Cloud.'
          )
        );
      } finally {
        setHeroSaving(false);
      }
    } else {
      showToast(
        bi(
          'Đã khôi phục Ảnh bìa trang chủ về mặc định (giữ nguyên logo thương hiệu).',
          'Reset Homepage Hero Banner to defaults (brand logo preserved).'
        )
      );
    }
  };

  const handleDownloadJsonBackup = () => {
    const json = exportBackupJson();
    const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vincentian-cms-backup-v${cms.version}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleAddCustomFont = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fontName.trim() || !fontFamily.trim()) return;
    const slug = fontName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-');
    const trimmedUrl = fontUrl.trim();
    updateCms((prev) => ({
      ...prev,
      customFonts: [
        ...prev.customFonts,
        {
          slug,
          displayName: fontName.trim(),
          fontFamily: fontFamily.trim(),
          category: 'SERIF',
          ...(trimmedUrl ? { fontUrl: trimmedUrl } : {}),
        },
      ],
    }));
    setFontName('');
    setFontFamily('');
    setFontUrl('');
    showToast('Đã thêm phông chữ mới vào Bộ tùy chỉnh Giao diện.');
  };

  // Hard defense-in-depth client guard: never render CMS workspace for guests or non-admins
  if (!adminAccess.canEditCms || !user) {
    return null;
  }

  const ALL_TABS: { id: AdminTab; label: string; icon: React.ReactNode }[] = [
    { id: 'ANALYTICS', label: uiLabel(lang, 'adminTabAnalytics'), icon: <TrendingUp className="w-4 h-4" /> },
    { id: 'LITURGY_EDITOR', label: uiLabel(lang, 'adminTabLiturgy'), icon: <Save className="w-4 h-4" /> },
    { id: 'PRAYER_EDITOR', label: bi('Quản trị Kinh Nguyện', 'Prayers Treasury'), icon: <HeartHandshake className="w-4 h-4" /> },
    { id: 'BRANCHES_RULES', label: uiLabel(lang, 'adminTabBranches'), icon: <Sparkles className="w-4 h-4" /> },
    { id: 'HERITAGE_CRUD', label: uiLabel(lang, 'adminTabHeritage'), icon: <Database className="w-4 h-4" /> },
    { id: 'CHURCH_SAINT_BIOS', label: bi('Tiểu sử Lịch Chung', 'General Calendar Bios'), icon: <BookOpen className="w-4 h-4" /> },
    { id: 'TRANSLATOR', label: uiLabel(lang, 'adminTabTranslator'), icon: <Languages className="w-4 h-4" /> },
    { id: 'SIMULATOR', label: uiLabel(lang, 'adminTabSimulator'), icon: <SlidersHorizontal className="w-4 h-4" /> },
    { id: 'SYSTEM_CLOUD', label: uiLabel(lang, 'adminTabSystem'), icon: <CloudUpload className="w-4 h-4" /> },
    { id: 'ADMIN_TEAM', label: uiLabel(lang, 'adminTabTeam'), icon: <Users className="w-4 h-4" /> },
  ];

  const TABS = ALL_TABS.filter((tab) => visibleTabIds.includes(tab.id));
  const safeActiveTab: AdminTab = visibleTabIds.includes(activeTab)
    ? activeTab
    : visibleTabIds[0] ?? 'ANALYTICS';

  return (
    <div className="space-y-6 pb-10">
      {/* Header & Verified Admin Cloud Sync + Logout Action Bar */}
      <section
        className="rounded-2xl border p-4 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
        style={{
          backgroundColor: 'var(--v-bg-elevated)',
          borderColor: 'var(--v-border)',
        }}
      >
        <div className="space-y-1 min-w-0">
          <p className="text-xs font-semibold uppercase tracking-widest" style={{ color: 'var(--v-accent)' }}>
            {uiLabel(lang, 'adminEyebrow', { v: cms.version })}
          </p>
          <h1 className="text-xl sm:text-2xl lg:text-3xl font-semibold leading-tight">
            {uiLabel(lang, 'adminHeading')}
          </h1>
          <p className="text-xs sm:text-sm" style={{ color: 'var(--v-text-muted)' }}>
            {uiLabel(lang, 'adminSubtitle')}
          </p>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-3 shrink-0">
          <div className="flex items-center justify-between sm:block sm:text-right sm:pr-1">
            <div
              className="inline-flex items-center gap-1.5 text-xs font-semibold"
              style={{ color: 'var(--v-accent)' }}
            >
              <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>
                {adminAccess.role
                  ? ADMIN_ROLE_LABELS[adminAccess.role][lang] ?? ADMIN_ROLE_LABELS[adminAccess.role].en
                  : uiLabel(lang, 'adminVerifiedBadge')}
              </span>
            </div>
            <div className="text-xs truncate max-w-[200px] sm:max-w-none" style={{ color: 'var(--v-text-muted)' }}>
              {user.email}
            </div>
          </div>

          <div className="flex flex-col items-stretch sm:items-end gap-1.5">
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap sm:items-center gap-2">
              <button
                type="button"
                data-testid="admin-pull-cloud-btn"
                onClick={() =>
                  void pullCmsFromCloud({
                    branchCode: prefs.branchCode,
                    languageCode: prefs.primaryLanguage,
                  })
                }
                disabled={isPullingFromCloud || isPublishing || cloudSyncStatus === 'syncing'}
                className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg border text-xs sm:text-sm font-semibold min-h-[44px] disabled:opacity-60 whitespace-nowrap transition-opacity hover:opacity-85"
                style={{
                  borderColor: 'var(--v-accent)',
                  backgroundColor: 'var(--v-bg-secondary)',
                  color: 'var(--v-accent)',
                }}
              >
                {isPullingFromCloud ? (
                  <Loader2 className="w-4 h-4 shrink-0 animate-spin" aria-hidden="true" />
                ) : (
                  <CloudDownload className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
                <span>
                  {isPullingFromCloud
                    ? bi('Đang tải dữ liệu...', 'Pulling from Cloud...')
                    : bi('Tải dữ liệu', 'Pull from Cloud')}
                </span>
              </button>
              <button
                type="button"
                data-testid="admin-publish-cloud-btn"
                onClick={() => void publishCmsToCloud()}
                disabled={isPublishing || isPullingFromCloud || cloudSyncStatus === 'syncing'}
                className="inline-flex items-center justify-center gap-2 px-3.5 sm:px-4 py-2.5 rounded-lg text-xs sm:text-sm font-semibold min-h-[44px] disabled:opacity-60 whitespace-nowrap transition-opacity"
                style={{
                  backgroundColor: 'var(--v-accent)',
                  color: 'var(--v-accent-contrast)',
                }}
              >
                {isPublishing || cloudSyncStatus === 'syncing' ? (
                  <Loader2 className="w-4 h-4 shrink-0 animate-spin" aria-hidden="true" />
                ) : (
                  <CloudUpload className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
                <span>
                  {isPublishing || cloudSyncStatus === 'syncing'
                    ? uiLabel(lang, 'adminPublishing')
                    : uiLabel(lang, 'adminPublishCloud')}
                </span>
              </button>
              <button
                type="button"
                data-testid="admin-quick-backup-btn"
                onClick={handleDownloadJsonBackup}
                title={bi('Tải xuống bản sao lưu JSON toàn bộ dữ liệu CMS hiện tại', 'Download a JSON backup of the current CMS state')}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-lg border text-xs sm:text-sm font-semibold min-h-[44px] transition-opacity hover:opacity-85 whitespace-nowrap"
                style={{
                  borderColor: 'var(--v-border)',
                  backgroundColor: 'var(--v-bg-secondary)',
                  color: 'var(--v-text-primary)',
                }}
              >
                <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{bi('Sao lưu JSON', 'JSON Backup')}</span>
              </button>
              <button
                type="button"
                data-testid="admin-logout-btn"
                onClick={() => void handleAdminLogout()}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg border text-xs sm:text-sm font-semibold min-h-[44px] transition-opacity hover:opacity-85 whitespace-nowrap"
                style={{
                  borderColor: 'var(--v-rubric)',
                  backgroundColor: 'var(--v-bg-secondary)',
                  color: 'var(--v-rubric)',
                }}
              >
                <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{uiLabel(lang, 'adminLogout')}</span>
              </button>
            </div>
            {(publishedTimeHHmm || prePublishBackupTimeHHmm) && (
              <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-1">
                {publishedTimeHHmm && (
                  <div
                    data-testid="admin-last-published-time"
                    className="inline-flex items-center gap-1.5 text-[11px] font-medium"
                    style={{ color: 'var(--v-text-muted)' }}
                  >
                    <Clock className="w-3.5 h-3.5 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                    <span>
                      {bi(`Đã xuất bản lúc ${publishedTimeHHmm}`, `Published at ${publishedTimeHHmm}`)}
                    </span>
                  </div>
                )}
                {prePublishBackupTimeHHmm && (
                  <div
                    data-testid="admin-last-backup-time"
                    className="inline-flex items-center gap-1 text-[11px] font-medium"
                    style={{ color: 'var(--v-text-muted)' }}
                  >
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--v-accent)' }} aria-hidden="true" />
                    <span>
                      {bi(
                        `Sao lưu cục bộ tự động lúc ${prePublishBackupTimeHHmm}`,
                        `Auto local backup at ${prePublishBackupTimeHHmm}`
                      )}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Unsaved draft reminder for verified Admins */}
      {unsavedChangesCount > 0 && (
        <div
          role="status"
          className="rounded-xl border px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-sm"
          style={{
            backgroundColor: 'var(--v-bg-secondary)',
            borderColor: 'var(--v-accent)',
          }}
        >
          <span className="font-medium">
            {uiLabel(lang, 'adminUnsavedDrafts', { n: unsavedChangesCount })}
          </span>
          <button
            type="button"
            onClick={() => void publishCmsToCloud()}
            disabled={isPublishing || cloudSyncStatus === 'syncing'}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold min-h-[44px] disabled:opacity-60"
            style={{
              backgroundColor: 'var(--v-accent)',
              color: 'var(--v-accent-contrast)',
            }}
          >
            {isPublishing || cloudSyncStatus === 'syncing' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <CloudUpload className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>
              {isPublishing || cloudSyncStatus === 'syncing'
                ? uiLabel(lang, 'adminPublishing')
                : uiLabel(lang, 'adminPublishCloud')}
            </span>
          </button>
        </div>
      )}

      {(feedback || cloudSyncMessage) && (
        <div
          role={!feedback && cloudSyncStatus === 'error' ? 'alert' : 'status'}
          className="rounded-xl border px-4 py-3 flex items-center gap-2.5 text-sm font-medium"
          style={{
            backgroundColor:
              !feedback && cloudSyncStatus === 'error'
                ? 'var(--v-bg-elevated)'
                : 'var(--v-accent-soft)',
            borderColor:
              !feedback && cloudSyncStatus === 'error'
                ? 'var(--v-rubric)'
                : 'var(--v-accent)',
            color: 'var(--v-text-primary)',
          }}
        >
          {!feedback && cloudSyncStatus === 'error' ? (
            <AlertCircle className="w-4 h-4 shrink-0" style={{ color: 'var(--v-rubric)' }} aria-hidden="true" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: 'var(--v-accent)' }} aria-hidden="true" />
          )}
          <span className="break-words">{feedback ?? cloudSyncMessage}</span>
        </div>
      )}

      {/* Floating Cloud Publish Toast (Green Success / Red Error) */}
      {publishToast && (
        <div
          key={publishToast.id}
          role={publishToast.type === 'error' ? 'alert' : 'status'}
          aria-live={publishToast.type === 'error' ? 'assertive' : 'polite'}
          data-testid={`admin-publish-toast-${publishToast.type}`}
          className={`fixed bottom-5 right-5 z-50 max-w-md w-[calc(100vw-2.5rem)] rounded-xl border shadow-2xl px-4 py-3.5 flex items-start gap-3 text-sm font-medium transition-all ${
            publishToast.type === 'error'
              ? 'bg-red-700 text-white border-red-500'
              : 'bg-emerald-700 text-white border-emerald-500'
          }`}
        >
          {publishToast.type === 'error' ? (
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-red-100" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-emerald-100" aria-hidden="true" />
          )}
          <div className="flex-1 min-w-0 space-y-1.5">
            <p className="leading-snug break-words">{publishToast.message}</p>
            {publishToast.type === 'success' && publishedTimeHHmm && (
              <p className="text-xs text-emerald-100/90">
                {bi(`Đã xuất bản lúc ${publishedTimeHHmm}`, `Published at ${publishedTimeHHmm}`)}
              </p>
            )}
            {publishToast.actionUrl && publishToast.actionLabel && (
              <a
                href={publishToast.actionUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 mt-1 px-2.5 py-1 rounded-md bg-white/15 hover:bg-white/25 text-xs font-semibold text-white underline underline-offset-2 transition-colors"
              >
                {publishToast.actionLabel}
              </a>
            )}
          </div>
          <button
            type="button"
            onClick={dismissPublishToast}
            aria-label={bi('Đóng thông báo', 'Dismiss notification')}
            className="p-1 rounded-lg hover:bg-white/15 transition-colors shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Sub-navigation Tabs (Responsive across Mobile Dropdown / iPad Sticky Horizontal Scroll / Desktop Full Row) */}
      {/* Mobile (< 768px): Sticky Large Module Dropdown */}
      <div
        className="md:hidden sticky top-14 z-20 -mx-3.5 px-3.5 py-2.5 border-y backdrop-blur-md"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--v-bg-primary) 94%, transparent)',
          borderColor: 'var(--v-border)',
        }}
      >
        <label
          htmlFor="admin-mobile-tab-select"
          className="block text-[11px] font-semibold uppercase tracking-wider mb-1"
          style={{ color: 'var(--v-text-muted)' }}
        >
          {bi('Phân hệ Quản trị', 'Admin Module')}
        </label>
        <select
          id="admin-mobile-tab-select"
          data-testid="admin-mobile-tab-select"
          value={safeActiveTab}
          onChange={(e) => handleSelectAdminTab(e.target.value as AdminTab)}
          className="w-full rounded-xl border px-3.5 py-2.5 text-sm font-semibold min-h-[44px]"
          style={{
            backgroundColor: 'var(--v-bg-elevated)',
            borderColor: 'var(--v-accent)',
            color: 'var(--v-text-primary)',
          }}
        >
          {TABS.map((tab) => (
            <option key={tab.id} value={tab.id}>
              {tab.label}
            </option>
          ))}
        </select>
      </div>

      {/* iPad (768px–1023px): Sticky Smooth Horizontal Scroll Tabs */}
      <div
        className="hidden md:flex lg:hidden sticky top-14 z-20 -mx-6 px-6 py-2.5 border-y backdrop-blur-md items-center gap-2 overflow-x-auto scrollbar-none"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--v-bg-primary) 94%, transparent)',
          borderColor: 'var(--v-border)',
        }}
        role="tablist"
        aria-label={bi('Phân hệ Quản trị', 'Admin Modules')}
      >
        {TABS.map((tab) => {
          const active = safeActiveTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => handleSelectAdminTab(tab.id)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 min-h-[44px]"
              style={{
                backgroundColor: active ? 'var(--v-accent)' : 'var(--v-bg-secondary)',
                color: active ? 'var(--v-accent-contrast)' : 'var(--v-text-primary)',
              }}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Desktop (>= 1024px): Full Horizontal Row */}
      <div
        className="hidden lg:flex flex-wrap items-center gap-2 pb-3 border-b"
        style={{ borderColor: 'var(--v-border)' }}
        role="tablist"
        aria-label={bi('Phân hệ Quản trị', 'Admin Modules')}
      >
        {TABS.map((tab) => {
          const active = safeActiveTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => handleSelectAdminTab(tab.id)}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg text-sm font-semibold whitespace-nowrap shrink-0 min-h-[44px]"
              style={{
                backgroundColor: active ? 'var(--v-accent)' : 'var(--v-bg-secondary)',
                color: active ? 'var(--v-accent-contrast)' : 'var(--v-text-primary)',
              }}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 0: DAILY USER ACTIVITY & PUBLICATION ANALYTICS (RECHARTS) */}
      {safeActiveTab === 'ANALYTICS' && (
        <AdminAnalyticsPanel
          lang={lang}
          cmsVersion={cms.version}
          unsavedChangesCount={unsavedChangesCount}
          cloudSyncStatus={cloudSyncStatus}
          localAnalyticsMap={localAnalyticsMap}
          cloudAnalyticsRecords={cloudAnalyticsRecords}
          globalAnalyticsBundle={globalAnalyticsBundle}
          localVisitorProfile={localVisitorProfile}
          analyticsLoading={analyticsLoading}
          analyticsLastSyncedAt={analyticsLastSyncedAt}
          onRefreshAnalytics={refreshAnalytics}
          onPublishCloud={publishCmsToCloud}
          onNavigateTab={(tab) => handleSelectAdminTab(tab)}
        />
      )}

      {/* TAB 1: TIME & TIMEZONE SIMULATOR */}
      {safeActiveTab === 'SIMULATOR' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div
              className="lg:col-span-5 rounded-2xl border p-6 space-y-4"
              style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
            >
              <h2 className="text-xl font-semibold">{uiLabel(lang, 'adminSimTitle')}</h2>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--v-text-muted)' }}>
                {uiLabel(lang, 'adminSimDesc')}
              </p>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="sim-date" className="text-xs font-semibold block mb-1">
                    {uiLabel(lang, 'adminSimDate')}
                  </label>
                  <input
                    id="sim-date"
                    type="date"
                    value={simDate}
                    onChange={(e) => setSimDate(e.target.value)}
                    className="w-full rounded-lg border px-3 py-2 text-sm min-h-[42px]"
                    style={{
                      backgroundColor: 'var(--v-bg-secondary)',
                      borderColor: 'var(--v-border)',
                      color: 'var(--v-text-primary)',
                    }}
                  />
                </div>
                <div>
                  <label htmlFor="sim-time" className="text-xs font-semibold block mb-1">
                    {uiLabel(lang, 'adminSimTime')}
                  </label>
                  <input
                    id="sim-time"
                    type="time"
                    value={simTime}
                    onChange={(e) => setSimTime(e.target.value)}
                    className="w-full rounded-lg border px-3 py-2 text-sm min-h-[42px]"
                    style={{
                      backgroundColor: 'var(--v-bg-secondary)',
                      borderColor: 'var(--v-border)',
                      color: 'var(--v-text-primary)',
                    }}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="sim-tz" className="text-xs font-semibold block mb-1">
                  {uiLabel(lang, 'adminSimTz')}
                </label>
                <select
                  id="sim-tz"
                  value={simTz}
                  onChange={(e) => setSimTz(e.target.value)}
                  className="w-full rounded-lg border px-3 py-2 text-sm min-h-[42px]"
                  style={{
                    backgroundColor: 'var(--v-bg-secondary)',
                    borderColor: 'var(--v-border)',
                    color: 'var(--v-text-primary)',
                  }}
                >
                  {PRESET_TIMEZONES.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="sim-branch" className="text-xs font-semibold block mb-1">
                  {uiLabel(lang, 'adminSimBranch')}
                </label>
                <select
                  id="sim-branch"
                  value={simBranch}
                  onChange={(e) => setSimBranch(e.target.value)}
                  className="w-full rounded-lg border px-3 py-2 text-sm min-h-[42px]"
                  style={{
                    backgroundColor: 'var(--v-bg-secondary)',
                    borderColor: 'var(--v-border)',
                    color: 'var(--v-text-primary)',
                  }}
                >
                  {cms.branches.map((b) => (
                    <option key={b.code} value={b.code}>
                      {pickLocalized(b.translations, lang)?.name ?? b.code}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5 pt-2">
                <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--v-text-muted)' }}>
                  {uiLabel(lang, 'adminSimQuickPresets')}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {quickPresetDates.map((qd) => {
                    const labelText = pickLocalized(qd.label, lang) ?? qd.date;
                    return (
                      <button
                        key={qd.date + qd.time}
                        type="button"
                        onClick={() => {
                          setSimDate(qd.date);
                          setSimTime(qd.time);
                        }}
                        className="px-2.5 py-1.5 rounded-lg border text-xs hover:opacity-85"
                        style={{
                          borderColor: 'var(--v-border)',
                          backgroundColor: 'var(--v-bg-secondary)',
                        }}
                      >
                        {labelText}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    updatePrefs({ branchCode: simBranch });
                    onApplySimulation({
                      enabled: true,
                      dateISO: simDate,
                      timeHHMM: simTime,
                      ianaTimezone: simTz,
                    });
                  }}
                  className="flex-1 py-2.5 px-4 rounded-lg text-sm font-semibold min-h-[44px]"
                  style={{
                    backgroundColor: 'var(--v-accent)',
                    color: 'var(--v-accent-contrast)',
                  }}
                >
                  {uiLabel(lang, 'adminSimApply')}
                </button>
                {simulation.enabled && (
                  <button
                    type="button"
                    onClick={onResetSimulation}
                    className="py-2.5 px-4 rounded-lg border text-sm font-medium min-h-[44px]"
                    style={{
                      borderColor: 'var(--v-border)',
                      backgroundColor: 'var(--v-bg-secondary)',
                    }}
                  >
                    {uiLabel(lang, 'adminSimDisable')}
                  </button>
                )}
              </div>
            </div>

            {/* Live Engine Output + Cross-Branch Matrix */}
            <div
              className="lg:col-span-7 rounded-2xl border p-6 space-y-5"
              style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
            >
              <div className="space-y-2 pb-4 border-b" style={{ borderColor: 'var(--v-border)' }}>
                <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--v-accent)' }}>
                  {uiLabel(lang, 'adminSimOutputTitle')} ({simulatedResult.localDateISO} · {simulatedResult.localTimeDisplay} · {simulatedResult.ianaTimezone})
                </div>
                <h3 className="text-2xl font-semibold">{simulatedResult.primaryCelebration.title}</h3>
                <p className="text-sm" style={{ color: 'var(--v-text-muted)' }}>
                  {uiLabel(lang, 'adminColRank')}: <strong>{simulatedResult.primaryCelebration.rankLabel}</strong> ·{' '}
                  {bi('Màu áo', 'Vestment')}:{' '}
                  <strong>
                    {pickLocalized(LITURGICAL_COLOR_NAMES[simulatedResult.primaryCelebration.color], lang) ??
                      simulatedResult.primaryCelebration.color}
                  </strong>{' '}
                  · {bi('Giờ kinh mở mặc định', 'Active Hour')}:{' '}
                  <strong>
                    {pickLocalized(HOUR_LABELS[simulatedResult.activeHour], lang) ?? simulatedResult.activeHour}
                  </strong>
                </p>
                <p className="text-xs" style={{ color: 'var(--v-text-muted)' }}>
                  {pickLocalized(HOUR_LABELS.EVENING_PRAYER_1, lang)}:{' '}
                  <strong>
                    {simulatedResult.isFirstVespersActive ? uiLabel(lang, 'yes') : uiLabel(lang, 'no')}
                  </strong>{' '}
                  · {bi('Tuần Thánh Vịnh', 'Psalter Week')} <strong>{simulatedResult.psalterWeek}</strong> ·{' '}
                  {bi('Năm Chúa Nhật', 'Sunday Year')} <strong>{simulatedResult.sundayCycle}</strong> ·{' '}
                  {bi('Năm Ngày Thường', 'Weekday Cycle')}{' '}
                  <strong>
                    {simulatedResult.weekdayCycle === 'ODD' ? bi('Lẻ (I)', 'Odd (I)') : bi('Chẵn (II)', 'Even (II)')}
                  </strong>{' '}
                  · Alleluia:{' '}
                  <strong>
                    {simulatedResult.alleluiaEnabled ? bi('Bật', 'Enabled') : bi('Tắt (Mùa Chay)', 'Omitted (Lent)')}
                  </strong>
                </p>
                {simulatedResult.availableOptions.length > 0 && (
                  <div className="pt-2">
                    <p className="text-xs font-semibold" style={{ color: 'var(--v-rubric)' }}>
                      {bi(
                        `Thanh Phương án trong ngày sẽ hiển thị ${simulatedResult.availableOptions.length} lựa chọn:`,
                        `In-day Option Tabs will display ${simulatedResult.availableOptions.length} choices:`
                      )}
                    </p>
                    <ul className="text-xs mt-1 space-y-0.5 list-disc pl-5" style={{ color: 'var(--v-text-muted)' }}>
                      {simulatedResult.availableOptions.map((o) => (
                        <li key={o.optionId}>{o.label}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider mb-3" style={{ color: 'var(--v-text-muted)' }}>
                  {uiLabel(lang, 'adminSimCompareTitle')} {simDate}
                </h4>

                {/* Mobile (< 768px): Stacked Card View */}
                <div className="md:hidden space-y-2.5">
                  {branchComparison.map(({ branch, result }) => (
                    <div
                      key={branch.code}
                      className="rounded-xl border p-3.5 space-y-1 text-xs"
                      style={{
                        borderColor: 'var(--v-border)',
                        backgroundColor: 'var(--v-bg-secondary)',
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold">{branch.code}</span>
                        <span className="font-semibold" style={{ color: 'var(--v-accent)' }}>
                          {result.primaryCelebration.rankLabel}
                        </span>
                      </div>
                      <div className="font-medium text-sm">{result.primaryCelebration.title}</div>
                      <div style={{ color: 'var(--v-text-muted)' }}>
                        {uiLabel(lang, 'adminColSecondReading')}:{' '}
                        <strong>
                          {result.hasSecondReading ? uiLabel(lang, 'yes') : uiLabel(lang, 'no')}
                        </strong>
                      </div>
                    </div>
                  ))}
                </div>

                {/* iPad & Desktop (>= 768px): Horizontal Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse min-w-[520px]">
                    <thead>
                      <tr className="border-b" style={{ borderColor: 'var(--v-border)', color: 'var(--v-text-muted)' }}>
                        <th className="py-2 pr-3 font-semibold">{uiLabel(lang, 'adminColBranch')}</th>
                        <th className="py-2 pr-3 font-semibold">{uiLabel(lang, 'adminColFeast')}</th>
                        <th className="py-2 pr-3 font-semibold">{uiLabel(lang, 'adminColRank')}</th>
                        <th className="py-2 font-semibold">{uiLabel(lang, 'adminColSecondReading')}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y" style={{ borderColor: 'var(--v-border)' }}>
                      {branchComparison.map(({ branch, result }) => (
                        <tr key={branch.code}>
                          <td className="py-2.5 pr-3 font-semibold">{branch.code}</td>
                          <td className="py-2.5 pr-3">{result.primaryCelebration.title}</td>
                          <td className="py-2.5 pr-3" style={{ color: 'var(--v-accent)' }}>
                            {result.primaryCelebration.rankLabel}
                          </td>
                          <td className="py-2.5">
                            {result.hasSecondReading ? uiLabel(lang, 'yes') : uiLabel(lang, 'no')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: BRANCHES & PRECEDENCE OVERRIDE RULES */}
      {adminAccess.canEditCms && safeActiveTab === 'BRANCHES_RULES' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section
            className="rounded-2xl border p-6 space-y-4"
            style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
          >
            <h2 className="text-xl font-semibold">
              {bi(`Quản lý Nhánh Hội dòng (${cms.branches.length})`, `Manage Congregation Branches (${cms.branches.length})`)}
            </h2>
            <div className="divide-y" style={{ borderColor: 'var(--v-border)' }}>
              {cms.branches.map((br) => {
                const loc = pickLocalized(br.translations, lang);
                return (
                  <div key={br.code} className="py-3 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold">
                        {loc?.name ?? br.code}{' '}
                        <span className="text-xs opacity-70">({br.code})</span>
                      </div>
                      <div className="text-xs" style={{ color: 'var(--v-text-muted)' }}>
                        {loc?.description}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        updateCms((prev) => ({
                          ...prev,
                          branches: prev.branches.map((b) =>
                            b.code === br.code ? { ...b, isActive: !b.isActive } : b
                          ),
                        }))
                      }
                      className="px-3 py-1.5 rounded-lg border text-xs font-semibold shrink-0"
                      style={{
                        borderColor: br.isActive ? 'var(--v-accent)' : 'var(--v-border)',
                        color: br.isActive ? 'var(--v-accent)' : 'var(--v-text-muted)',
                      }}
                    >
                      {br.isActive ? bi('Đang bật', 'Active') : bi('Đang ẩn', 'Hidden')}
                    </button>
                  </div>
                );
              })}
            </div>

            <form onSubmit={handleAddBranch} className="pt-3 border-t space-y-2.5" style={{ borderColor: 'var(--v-border)' }}>
              <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--v-text-muted)' }}>
                {bi('Thêm Nhánh Hội dòng mới', 'Add New Branch')}
              </p>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  value={newBranchCode}
                  onChange={(e) => setNewBranchCode(e.target.value)}
                  placeholder={bi('Mã (vd: AIC)', 'Code (e.g. AIC)')}
                  className="rounded-lg border px-3 py-2 text-sm"
                  style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
                />
                <input
                  type="text"
                  value={newBranchName}
                  onChange={(e) => setNewBranchName(e.target.value)}
                  placeholder={bi('Tên Hội dòng...', 'Congregation name...')}
                  className="col-span-2 rounded-lg border px-3 py-2 text-sm"
                  style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold min-h-[40px]"
                style={{ backgroundColor: 'var(--v-accent)', color: 'var(--v-accent-contrast)' }}
              >
                <Plus className="w-4 h-4" />
                <span>{bi('Thêm Nhánh', 'Add Branch')}</span>
              </button>
            </form>
          </section>

          <section
            className="rounded-2xl border p-6 space-y-4"
            style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
          >
            <h2 className="text-xl font-semibold">
              {bi(`Quy tắc Nâng Bậc lễ theo Nhánh (${cms.overrides.length})`, `Branch Rank Override Rules (${cms.overrides.length})`)}
            </h2>
            <div className="max-h-72 overflow-y-auto divide-y" style={{ borderColor: 'var(--v-border)' }}>
              {cms.overrides.map((ov) => {
                const allCels = mergeCanonicalCelebrations(cms.celebrations);
                const cel = allCels.find((c) => c.id === ov.celebrationId);
                return (
                  <div key={ov.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="font-semibold" style={{ color: 'var(--v-accent)' }}>
                        [{ov.branchCode}]
                      </span>{' '}
                      <span>{pickLocalized(cel?.translations, lang)?.title ?? ov.celebrationId}</span>
                      <div style={{ color: 'var(--v-text-muted)' }}>
                        {bi('Nâng lên:', 'Promoted to:')}{' '}
                        <strong>
                          {pickLocalized(cms.ranks[ov.overrideRankCode]?.labels, lang) ?? ov.overrideRankCode}
                        </strong>
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label={bi('Xóa quy tắc nâng bậc', 'Delete override rule')}
                      onClick={() => {
                        void deleteCmsEntity('overrides', ov.id).then((res) => {
                          showToast(
                            res.cloudSynced
                              ? bi(
                                  'Đã xóa vĩnh viễn quy tắc nâng bậc và đồng bộ lên Firestore Cloud.',
                                  'Permanently deleted override rule and synced to Firestore Cloud.'
                                )
                              : bi(
                                  'Đã xóa quy tắc nâng bậc trong IndexedDB. Nhấn "Xuất bản Cloud" khi trực tuyến.',
                                  'Deleted override rule in IndexedDB. Publish to Cloud when online.'
                                )
                          );
                        });
                      }}
                      className="p-2 rounded-lg hover:opacity-75"
                      style={{ color: 'var(--v-rubric)' }}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>

            <form onSubmit={handleAddOverride} className="pt-3 border-t space-y-2.5" style={{ borderColor: 'var(--v-border)' }}>
              <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--v-text-muted)' }}>
                {bi('Thiết lập quy tắc nâng bậc mới', 'Create New Rank Override')}
              </p>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={ovBranch}
                  onChange={(e) => setOvBranch(e.target.value)}
                  className="rounded-lg border px-2.5 py-2 text-xs"
                  style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
                >
                  {cms.branches.map((b) => (
                    <option key={b.code} value={b.code}>
                      {b.code}
                    </option>
                  ))}
                </select>
                <select
                  value={ovCelId}
                  onChange={(e) => setOvCelId(e.target.value)}
                  className="rounded-lg border px-2.5 py-2 text-xs"
                  style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
                >
                  {mergeCanonicalCelebrations(cms.celebrations).map((c) => (
                    <option key={c.id} value={c.id}>
                      {pickLocalized(c.translations, lang)?.title ?? c.slug}
                    </option>
                  ))}
                </select>
                <select
                  value={ovRank}
                  onChange={(e) => setOvRank(e.target.value)}
                  className="rounded-lg border px-2.5 py-2 text-xs"
                  style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
                >
                  {Object.values(cms.ranks).map((r) => (
                    <option key={r.code} value={r.code}>
                      {pickLocalized(r.labels, lang) ?? r.code}
                    </option>
                  ))}
                </select>
                <select
                  value={ovColor}
                  onChange={(e) => setOvColor(e.target.value as LiturgicalColor)}
                  className="rounded-lg border px-2.5 py-2 text-xs"
                  style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
                >
                  {(['WHITE', 'RED', 'GREEN', 'VIOLET', 'ROSE'] as LiturgicalColor[]).map((col) => (
                    <option key={col} value={col}>
                      {pickLocalized(LITURGICAL_COLOR_NAMES[col], lang) ?? col}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold min-h-[40px]"
                style={{ backgroundColor: 'var(--v-accent)', color: 'var(--v-accent-contrast)' }}
              >
                <Plus className="w-4 h-4" />
                <span>{bi('Lưu quy tắc nâng bậc', 'Save Rank Override')}</span>
              </button>
            </form>
          </section>

          <div className="lg:col-span-2">
            <AdminVincentianFeastEditor
              lang={lang}
              onNotify={showToast}
              onPreviewFeastInLiturgy={(month, day) => {
                const tz = detectDeviceTimezone();
                const year = getLocalClockSnapshot(new Date(), tz).year;
                const maxDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
                const safeDay = Math.min(Math.max(1, day), maxDay);
                const dateISO = `${year}-${String(month).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`;
                onApplySimulation({
                  enabled: true,
                  dateISO,
                  timeHHMM: '07:30',
                  ianaTimezone: tz,
                });
              }}
            />
          </div>
        </div>
      )}

      {/* TAB 3: SLOT-BASED 4-LAYER LITURGY OF THE HOURS STUDIO */}
      {adminAccess.canEditCms && safeActiveTab === 'LITURGY_EDITOR' && (
        <div className="space-y-5">
          <SlotBasedLiturgyEditor lang={lang} onNotify={showToast} />

          {/* Optional Collapsible Full-Hour Legacy Editor for pasting full non-Vietnamese hours */}
          <details
            className="rounded-xl border p-4"
            style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
          >
            <summary
              className="text-xs font-semibold uppercase tracking-wider cursor-pointer select-none"
              style={{ color: 'var(--v-text-muted)' }}
            >
              {bi(
                'Trình dán toàn văn Giờ Kinh (phiên bản cũ — dùng khi cần dán nguyên bài đa ngữ)',
                'Legacy Full-Hour Paste Editor (Optional)'
              )}
            </summary>
            <div className="pt-4">
              <LiturgicalVisualEditor mode="HOURS" lang={lang} onNotify={showToast} />
            </div>
          </details>

          {/* Optional Collapsible Script JSON Importer for advanced batch imports */}
          <details
            className="rounded-xl border p-4"
            style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
          >
            <summary
              className="text-xs font-semibold uppercase tracking-wider cursor-pointer select-none"
              style={{ color: 'var(--v-text-muted)' }}
            >
              {bi(
                'Công cụ nâng cao: Nạp JSON từ Script xử lý dữ liệu (tùy chọn)',
                'Advanced Tool: Import Parsed JSON from Batch Script (Optional)'
              )}
            </summary>
            <div className="pt-4 space-y-3">
              <div className="flex flex-wrap gap-2">
                <select
                  aria-label={bi('Chọn bộ kinh', 'Select celebration bundle')}
                  value={editSlug}
                  onChange={(e) => setEditSlug(e.target.value)}
                  className="rounded-lg border px-3 py-2 text-xs min-h-[40px]"
                  style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
                >
                  {availableSlugs.map((slug) => (
                    <option key={slug} value={slug}>
                      {slug}
                    </option>
                  ))}
                </select>
                <select
                  aria-label={bi('Chọn giờ kinh', 'Select liturgical hour')}
                  value={editHour}
                  onChange={(e) => setEditHour(e.target.value as LiturgicalHourType)}
                  className="rounded-lg border px-3 py-2 text-xs min-h-[40px]"
                  style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
                >
                  {(
                    [
                      'OFFICE_OF_READINGS',
                      'MORNING_PRAYER',
                      'MIDDAY_TERCE',
                      'MIDDAY_SEXT',
                      'MIDDAY_NONE',
                      'EVENING_PRAYER_2',
                      'NIGHT_PRAYER',
                    ] as LiturgicalHourType[]
                  ).map((h) => (
                    <option key={h} value={h}>
                      {pickLocalized(HOUR_LABELS[h], lang) ?? h}
                    </option>
                  ))}
                </select>
                <select
                  aria-label={bi('Chọn ngôn ngữ biên tập', 'Select editor language')}
                  value={editLang}
                  onChange={(e) => setEditLang(e.target.value)}
                  className="rounded-lg border px-3 py-2 text-xs min-h-[40px]"
                  style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
                >
                  {cms.languages.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.nativeName}
                    </option>
                  ))}
                </select>
              </div>
              <textarea
                rows={3}
                value={parsedLiturgyJson}
                onChange={(e) => setParsedLiturgyJson(e.target.value)}
                placeholder={bi(
                  'Dán JSON đầu ra từ lệnh "npm run parse:liturgy -- --file <ten-tep.html>" để nạp toàn bộ các phần kinh...',
                  'Paste JSON output from "npm run parse:liturgy -- --file <file.html>" to import sections...'
                )}
                className="w-full rounded-lg border px-3 py-2 text-xs font-mono"
                style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
              />
              <button
                type="button"
                onClick={handleImportParsedLiturgyJson}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border text-xs font-semibold min-h-[40px]"
                style={{ borderColor: 'var(--v-accent)', color: 'var(--v-accent)' }}
              >
                <Upload className="w-4 h-4" />
                <span>{bi('Nạp JSON vào Giờ Kinh', 'Import JSON into Hour')}</span>
              </button>
            </div>
          </details>
        </div>
      )}

      {/* TAB 3B: SPLIT-SCREEN VINCENTIAN PRAYERS TREASURY MANAGER */}
      {adminAccess.canEditCms && safeActiveTab === 'PRAYER_EDITOR' && (
        <LiturgicalVisualEditor mode="PRAYERS" lang={lang} onNotify={showToast} />
      )}

      {/* TAB 4B: GENERAL CALENDAR SAINT BIOGRAPHIES (`church_saint_bios`) */}
      {adminAccess.canEditCms && safeActiveTab === 'CHURCH_SAINT_BIOS' && (
        <AdminChurchSaintBiosEditor lang={lang} onNotify={showToast} />
      )}

      {/* TAB 4: HERITAGE CRUD */}
      {adminAccess.canEditCms && safeActiveTab === 'HERITAGE_CRUD' && (
        <div className="space-y-6">
          <AdminSaintsEditor lang={lang} onNotify={showToast} />
          <AdminSuperiorsEditor lang={lang} onNotify={showToast} />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Add Library Book */}
          <form
            onSubmit={handleAddBook}
            className="rounded-2xl border p-5 space-y-3"
            style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
          >
            <h3 className="text-lg font-semibold">
              {bi(`Xuất bản Sách Thư viện (${cms.books.length})`, `Publish Library Book (${cms.books.length})`)}
            </h3>
            <AdminLocaleTabBar
              compact
              activeLang={bookEditLang}
              onChange={setBookEditLang}
              filledMap={bookDraftFilledMap}
              requiredLocales={['vi']}
              testId="admin-books-locale-tabs"
            />
            <input
              type="text"
              value={activeBookDraft.title}
              onChange={(e) => updateActiveBookDraft({ title: e.target.value })}
              placeholder={`${bi('Tên đầu sách / Bút tích', 'Book / Manuscript title')} (${APP_ADMIN_LOCALE_META[bookEditLang].label})...`}
              className="w-full rounded-lg border px-3 py-2 text-sm"
              style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
            />
            <input
              type="text"
              value={activeBookDraft.author}
              onChange={(e) => updateActiveBookDraft({ author: e.target.value })}
              placeholder={`${bi('Tác giả', 'Author')} (${bookEditLang.toUpperCase()})...`}
              className="w-full rounded-lg border px-3 py-2 text-sm"
              style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
            />
            <input
              type="text"
              value={activeBookDraft.chapterTitle}
              onChange={(e) => updateActiveBookDraft({ chapterTitle: e.target.value })}
              placeholder={`${bi('Tiêu đề Chương I', 'Chapter I title')} (${bookEditLang.toUpperCase()})...`}
              className="w-full rounded-lg border px-3 py-2 text-sm"
              style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
            />
            <textarea
              rows={3}
              value={activeBookDraft.chapterBody}
              onChange={(e) => updateActiveBookDraft({ chapterBody: e.target.value })}
              placeholder={`${bi('Nội dung chương', 'Chapter text')} (${bookEditLang.toUpperCase()})...`}
              className="w-full rounded-lg border px-3 py-2 text-sm"
              style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-lg text-sm font-semibold min-h-[42px]"
              style={{ backgroundColor: 'var(--v-accent)', color: 'var(--v-accent-contrast)' }}
            >
              {bi('Thêm sách vào Thư viện', 'Add to Library')}
            </button>
            {cms.books.length > 0 && (
              <div className="pt-3 border-t space-y-2" style={{ borderColor: 'var(--v-border)' }}>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--v-text-muted)' }}>
                    {bi('Sách hiện có', 'Existing books')}
                  </p>
                  <span className="text-[11px] font-mono tabular-nums" style={{ color: 'var(--v-text-muted)' }}>
                    {filteredBooksList.length}/{cms.books.length}
                  </span>
                </div>
                <AdminKeywordSearchInput
                  compact
                  value={bookListQuery}
                  onChange={setBookListQuery}
                  placeholder={bi('Lọc nhanh tên sách, tác giả, chương...', 'Filter books by title, author, chapter...')}
                  ariaLabel={bi('Lọc danh sách sách Thư viện', 'Filter library books')}
                />
                <div className="max-h-48 overflow-y-auto divide-y rounded-lg border" style={{ borderColor: 'var(--v-border)', backgroundColor: 'var(--v-bg-secondary)' }}>
                  {filteredBooksList.length === 0 ? (
                    <div className="p-3 text-center text-xs" style={{ color: 'var(--v-text-muted)' }}>
                      {bi('Không có sách phù hợp từ khóa.', 'No matching books.')}
                    </div>
                  ) : (
                    filteredBooksList.map((bk) => {
                      const loc = pickLocalized(bk.translations, lang);
                      const title = loc?.title ?? bk.id;
                      const bookCoverage: LocaleFilledMap = {};
                      for (const lc of APP_ADMIN_LOCALES) {
                        bookCoverage[lc] = Boolean(bk.translations[lc]?.title?.trim());
                      }
                      return (
                        <div key={bk.id} className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                          <div className="min-w-0 space-y-0.5">
                            <div className="font-medium truncate">{title}</div>
                            {loc?.authorDisplay && (
                              <div className="text-[11px] truncate" style={{ color: 'var(--v-text-muted)' }}>
                                {loc.authorDisplay}
                                {bk.publicationYear ? ` · ${bk.publicationYear}` : ''}
                              </div>
                            )}
                            <LocaleCoverageBadges filledMap={bookCoverage} />
                          </div>
                          <button
                            type="button"
                            aria-label={`${bi('Xóa', 'Delete')} ${title}`}
                            onClick={() =>
                              setPendingDeleteTarget({
                                collection: 'books',
                                id: bk.id,
                                label: title,
                                description: bi(
                                  'Xóa vĩnh viễn đầu sách này khỏi Thư Viện Di Sản (IndexedDB & Firestore Cloud).',
                                  'Permanently delete this book from the Heritage Library (IndexedDB & Firestore Cloud).'
                                ),
                              })
                            }
                            className="p-1.5 rounded-md hover:opacity-75 shrink-0"
                            style={{ color: 'var(--v-rubric)' }}
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </form>

          {/* Add Global Province */}
          <form
            onSubmit={handleAddProvince}
            className="rounded-2xl border p-5 space-y-3"
            style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
          >
            <h3 className="text-lg font-semibold">
              {bi(`Thêm Tỉnh Dòng / Sứ vụ (${cms.provinces.length})`, `Add Province / Mission (${cms.provinces.length})`)}
            </h3>
            <AdminLocaleTabBar
              compact
              activeLang={provEditLang}
              onChange={setProvEditLang}
              filledMap={provDraftFilledMap}
              requiredLocales={['vi']}
              testId="admin-provinces-locale-tabs"
            />
            <input
              type="text"
              value={activeProvDraft.name}
              onChange={(e) => updateActiveProvDraft({ name: e.target.value })}
              placeholder={`${bi('Tên Tỉnh dòng / Miền truyền giáo', 'Province or mission name')} (${APP_ADMIN_LOCALE_META[provEditLang].label})...`}
              className="w-full rounded-lg border px-3 py-2 text-sm"
              style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
            />
            <input
              type="text"
              value={activeProvDraft.ministryFields}
              onChange={(e) => updateActiveProvDraft({ ministryFields: e.target.value })}
              placeholder={`${bi('Lĩnh vực sứ vụ', 'Ministry fields')} (${provEditLang.toUpperCase()})...`}
              className="w-full rounded-lg border px-3 py-2 text-sm"
              style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
            />
            <select
              value={newProvConf}
              onChange={(e) => setNewProvConf(e.target.value as ConferenceCode)}
              className="w-full rounded-lg border px-3 py-2 text-sm"
              style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
            >
              {(['ASPAC', 'CEVIM', 'COVIAM', 'CLAPVI', 'NCV'] as ConferenceCode[]).map((c) => (
                <option key={c} value={c}>
                  {c} ({pickLocalized(CONFERENCE_REGIONS[c], lang) ?? c})
                </option>
              ))}
            </select>
            <input
              type="text"
              value={newProvCity}
              onChange={(e) => setNewProvCity(e.target.value)}
              placeholder={bi('Trụ sở / Thành phố...', 'Headquarters city...')}
              className="w-full rounded-lg border px-3 py-2 text-sm"
              style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-lg text-sm font-semibold min-h-[42px]"
              style={{ backgroundColor: 'var(--v-accent)', color: 'var(--v-accent-contrast)' }}
            >
              {bi('Thêm lên Bản đồ Toàn cầu', 'Add to Global Map')}
            </button>
            {cms.provinces.length > 0 && (
              <div className="pt-3 border-t space-y-2" style={{ borderColor: 'var(--v-border)' }}>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--v-text-muted)' }}>
                    {bi('Tỉnh dòng hiện có', 'Existing provinces')}
                  </p>
                  <span className="text-[11px] font-mono tabular-nums" style={{ color: 'var(--v-text-muted)' }}>
                    {filteredProvincesList.length}/{cms.provinces.length}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <AdminKeywordSearchInput
                    compact
                    value={provinceListQuery}
                    onChange={setProvinceListQuery}
                    placeholder={bi('Lọc tên Tỉnh dòng, thành phố, quốc gia...', 'Filter province, city, country...')}
                    ariaLabel={bi('Lọc danh sách Tỉnh dòng', 'Filter provinces')}
                    className="sm:col-span-8"
                  />
                  <select
                    aria-label={bi('Lọc theo vùng Hội nghị', 'Filter by conference')}
                    value={provinceConfFilter}
                    onChange={(e) => setProvinceConfFilter(e.target.value as 'ALL' | ConferenceCode)}
                    className="sm:col-span-4 rounded-lg border px-2 py-1.5 text-xs min-h-[38px]"
                    style={{
                      backgroundColor: 'var(--v-bg-secondary)',
                      borderColor: provinceConfFilter !== 'ALL' ? 'var(--v-accent)' : 'var(--v-border)',
                      color: 'var(--v-text-primary)',
                    }}
                  >
                    <option value="ALL">{bi('Mọi vùng', 'All Regions')}</option>
                    {(['ASPAC', 'CEVIM', 'COVIAM', 'CLAPVI', 'NCV'] as ConferenceCode[]).map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="max-h-48 overflow-y-auto divide-y rounded-lg border" style={{ borderColor: 'var(--v-border)', backgroundColor: 'var(--v-bg-secondary)' }}>
                  {filteredProvincesList.length === 0 ? (
                    <div className="p-3 text-center text-xs" style={{ color: 'var(--v-text-muted)' }}>
                      {bi('Không có Tỉnh dòng phù hợp từ khóa.', 'No matching provinces.')}
                    </div>
                  ) : (
                    filteredProvincesList.map((pv) => {
                      const name = pickLocalized(pv.translations, lang)?.name ?? pv.id;
                      const provCoverage: LocaleFilledMap = {};
                      for (const lc of APP_ADMIN_LOCALES) {
                        provCoverage[lc] = Boolean(pv.translations[lc]?.name?.trim());
                      }
                      return (
                        <div key={pv.id} className="px-3 py-2 flex items-center justify-between gap-2 text-xs">
                          <div className="min-w-0 space-y-0.5">
                            <div className="font-medium truncate">{name}</div>
                            <div className="text-[11px] truncate" style={{ color: 'var(--v-text-muted)' }}>
                              {pv.conferenceCode} · {pv.headquartersCity}
                            </div>
                            <LocaleCoverageBadges filledMap={provCoverage} />
                          </div>
                          <button
                            type="button"
                            aria-label={`${bi('Xóa', 'Delete')} ${name}`}
                            onClick={() =>
                              setPendingDeleteTarget({
                                collection: 'provinces',
                                id: pv.id,
                                label: name,
                                description: bi(
                                  'Xóa vĩnh viễn đơn vị này khỏi Bản Đồ Tỉnh Dòng (IndexedDB & Firestore Cloud).',
                                  'Permanently delete this province from the Global Map (IndexedDB & Firestore Cloud).'
                                ),
                              })
                            }
                            className="p-1.5 rounded-md hover:opacity-75 shrink-0"
                            style={{ color: 'var(--v-rubric)' }}
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </form>
          </div>
        </div>
      )}

      {/* TAB 5: GLOBAL CONTENT CMS, PAGE BANNERS & MULTILINGUAL TRANSLATOR */}
      {adminAccess.canEditCms && safeActiveTab === 'TRANSLATOR' && (
        <AdminGlobalContentPanel
          languages={cms.languages}
          uiTranslations={cms.uiTranslations}
          pageBanners={cms.pageBanners ?? {}}
          saintsCount={cms.saints.length}
          prayersCount={cms.prayers.length}
          isCloudSyncing={cloudSyncStatus === 'syncing'}
          activeUiLang={lang}
          onChangeTranslation={handleChangeGlobalContent}
          onRestoreKey={handleRestoreGlobalContentKey}
          onAddLanguage={handleAddGlobalLanguage}
          onSaveBanner={handleSavePageBanner}
          onResetBanner={handleResetPageBanner}
          onPublishCloud={publishCmsToCloud}
          onNotify={showToast}
          onNavigateAdminTab={(tab) => setActiveTab(tab)}
        />
      )}

      {/* TAB 6: BRANDING, CUSTOM FONTS, MODULE VISIBILITY & JSON BACKUP */}
      {adminAccess.canEditCms && safeActiveTab === 'SYSTEM_CLOUD' && (
        <div className="space-y-6">
          <section
            data-testid="admin-branding-settings"
            className="rounded-2xl border p-6 space-y-4"
            style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold">
                  {bi('Logo & Nhận diện Thương hiệu (Branding)', 'Brand Logo & Identity')}
                </h2>
                <p className="text-xs mt-1" style={{ color: 'var(--v-text-muted)' }}>
                  {bi(
                    `Mặc định sử dụng logo Thánh Giá Vinh Sơn (${DEFAULT_LOGO_URL}). Bạn có thể nhập URL logo tùy chỉnh hoặc khôi phục mặc định bất cứ lúc nào.`,
                    `Defaults to the Vincentian Cross logo (${DEFAULT_LOGO_URL}). You can set a custom logo URL or restore default anytime.`
                  )}
                </p>
              </div>
              <div
                className="inline-flex items-center gap-3 rounded-xl border px-4 py-2.5 shrink-0"
                style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
              >
                <img
                  src={normalizeBrandingLogoUrl(brandingLogoInput)}
                  alt={bi('Xem trước logo', 'Logo preview')}
                  className="h-9 w-auto object-contain shrink-0"
                />
                <span className="font-editorial text-base font-semibold">
                  {bi('Phụng Vụ Vinh Sơn', 'Vincentian Liturgy')}
                </span>
              </div>
            </div>

            <form onSubmit={handleSaveBrandingLogo} className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                data-testid="branding-logo-url-input"
                value={brandingLogoInput}
                onChange={(e) => setBrandingLogoInput(e.target.value)}
                placeholder={DEFAULT_LOGO_URL}
                aria-label={bi('Đường dẫn URL Logo', 'Logo URL')}
                className="flex-1 rounded-lg border px-3 py-2 text-sm font-mono min-h-[44px]"
                style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
              />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="submit"
                  data-testid="save-branding-logo-btn"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold min-h-[44px]"
                  style={{ backgroundColor: 'var(--v-accent)', color: 'var(--v-accent-contrast)' }}
                >
                  <Save className="w-4 h-4" />
                  <span>{bi('Lưu Logo', 'Save Logo')}</span>
                </button>
                <button
                  type="button"
                  data-testid="reset-branding-logo-btn"
                  onClick={handleResetBrandingLogo}
                  disabled={
                    !isCustomBrandingLogo(cms.branding) &&
                    normalizeBrandingLogoUrl(brandingLogoInput) === DEFAULT_LOGO_URL
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border text-xs font-semibold min-h-[44px] disabled:opacity-50"
                  style={{ borderColor: 'var(--v-border)', backgroundColor: 'var(--v-bg-secondary)' }}
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>{bi('Khôi phục mặc định', 'Reset to default')}</span>
                </button>
              </div>
            </form>
          </section>

          {(() => {
            const heroUrlValidation = validateHeroImageUrl(heroImageInput);
            const livePreviewSrc =
              heroPreviewFailed || !heroUrlValidation.valid
                ? DEFAULT_HERO_IMAGE_URL
                : heroUrlValidation.normalized;
            const heroQuoteFilledMap: LocaleFilledMap = {};
            for (const lc of APP_ADMIN_LOCALES) {
              heroQuoteFilledMap[lc] = Boolean(
                heroQuoteByLangInput[lc]?.trim() ||
                  (lc === 'vi' && heroQuoteInput.trim())
              );
            }
            const activeLocalizedQuoteValue =
              heroQuoteByLangInput[heroQuoteLang] ??
              (heroQuoteLang === 'vi' ? heroQuoteInput : '');
            const resolvedPreviewQuoteRaw =
              heroQuoteByLangInput[heroQuoteLang]?.trim() ||
              (heroQuoteLang === 'vi'
                ? heroQuoteInput.trim()
                : resolveHeroQuote(
                    {
                      heroQuote: heroQuoteInput,
                      heroQuoteByLang: heroQuoteByLangInput,
                    },
                    heroQuoteLang
                  ));
            const livePreviewQuote = formatHeroQuoteDisplay(resolvedPreviewQuoteRaw);
            const embeddedHeroSizeKB = heroImageInput.trim().startsWith('data:image/')
              ? Math.max(1, Math.round(getDataUrlByteLength(heroImageInput.trim()) / 1024))
              : null;
            const hasAnyLocalizedHeroQuotes = Boolean(
              normalizeHeroQuoteByLang(heroQuoteByLangInput)
            );
            const isHeroAtDefault =
              !isCustomHeroBanner(cms.branding) &&
              normalizeBrandingHeroImageUrl(heroImageInput) === DEFAULT_HERO_IMAGE_URL &&
              normalizeBrandingHeroQuote(heroQuoteInput) === DEFAULT_HERO_QUOTE &&
              !hasAnyLocalizedHeroQuotes &&
              heroOverlayInput === DEFAULT_SHOW_HERO_OVERLAY;

            return (
              <section
                data-testid="admin-branding-hero-settings"
                className="rounded-2xl border p-6 space-y-5"
                style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
              >
                <div>
                  <h2 className="text-xl font-semibold inline-flex items-center gap-2">
                    <ImageIcon className="w-5 h-5" style={{ color: 'var(--v-accent)' }} />
                    <span>{bi('Ảnh bìa trang chủ (Hero Banner)', 'Homepage Hero Banner')}</span>
                  </h2>
                  <p className="text-xs mt-1" style={{ color: 'var(--v-text-muted)' }}>
                    {bi(
                      'Tùy chỉnh ảnh nền, câu trích dẫn và lớp phủ tối cho khung Hero Banner trên trang chủ Phụng Vụ. Ảnh tải từ máy được tự động thu gọn (≤ 1200px) và nén ≤ 300 KB để đồng bộ nhanh với Firestore.',
                      'Customize the background image, quote, and dark overlay for the homepage Liturgy Hero Banner. Uploaded photos are automatically resized (≤ 1200px) and compressed to ≤ 300 KB for fast Firestore sync.'
                    )}
                  </p>
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
                  <form onSubmit={handleSaveBrandingHero} className="xl:col-span-7 space-y-4">
                    <div className="space-y-1.5">
                      <label
                        htmlFor="branding-hero-url-input"
                        className="block text-xs font-semibold uppercase tracking-wide"
                        style={{ color: 'var(--v-text-muted)' }}
                      >
                        {bi('Đường dẫn URL ảnh bìa hoặc tải từ máy', 'Hero Image URL or Device Upload')}
                      </label>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          id="branding-hero-url-input"
                          type="text"
                          data-testid="branding-hero-url-input"
                          value={heroImageInput}
                          onChange={(e) => handleHeroImageUrlChange(e.target.value)}
                          placeholder={bi(
                            'Dán URL ảnh trực tiếp (https://...) hoặc /images/...',
                            'Paste direct image URL (https://...) or /images/...'
                          )}
                          aria-label={bi('URL ảnh bìa trang chủ', 'Homepage Hero Banner URL')}
                          className="flex-1 rounded-lg border px-3 py-2 text-sm font-mono min-h-[44px]"
                          style={{
                            backgroundColor: 'var(--v-bg-secondary)',
                            borderColor: heroUrlError ? '#dc2626' : 'var(--v-border)',
                          }}
                        />
                        <input
                          ref={heroFileInputRef}
                          type="file"
                          accept="image/*"
                          data-testid="branding-hero-file-input"
                          onChange={handleHeroImageFileChange}
                          className="sr-only"
                        />
                        <button
                          type="button"
                          data-testid="branding-hero-upload-btn"
                          disabled={heroUploadBusy}
                          onClick={() => heroFileInputRef.current?.click()}
                          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg border text-xs font-semibold min-h-[44px] shrink-0 disabled:opacity-60"
                          style={{
                            borderColor: 'var(--v-border)',
                            backgroundColor: 'var(--v-bg-secondary)',
                          }}
                        >
                          {heroUploadBusy ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Upload className="w-4 h-4" />
                          )}
                          <span>
                            {heroUploadBusy
                              ? bi('Đang nén...', 'Compressing...')
                              : bi('Tải ảnh từ máy', 'Upload from device')}
                          </span>
                        </button>
                      </div>
                      <p className="text-[11px]" style={{ color: 'var(--v-text-muted)' }}>
                        {bi(
                          'Gợi ý: Dán trực tiếp URL ảnh (https://...) hoặc chọn ảnh từ thiết bị — hệ thống tự nén dưới 300 KB.',
                          'Tip: Paste a direct image URL (https://...) or upload from your device — automatically compressed under 300 KB.'
                        )}
                      </p>
                      {(heroUploadMeta || embeddedHeroSizeKB !== null) && !heroUrlError && (
                        <p
                          data-testid="branding-hero-size-meta"
                          className="text-xs font-medium inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {heroUploadMeta ??
                              bi(
                                `Ảnh nhúng hiện tại: ${embeddedHeroSizeKB} KB (đạt chuẩn ≤ 300 KB)`,
                                `Embedded image size: ${embeddedHeroSizeKB} KB (within ≤ 300 KB limit)`
                              )}
                          </span>
                        </p>
                      )}
                      {heroUrlError && (
                        <p
                          role="alert"
                          data-testid="branding-hero-url-error"
                          className="text-xs font-medium inline-flex items-center gap-1.5 text-red-600 dark:text-red-400"
                        >
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span>{heroUrlError}</span>
                        </p>
                      )}
                    </div>

                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label
                          htmlFor="branding-hero-quote-input"
                          className="block text-xs font-semibold uppercase tracking-wide"
                          style={{ color: 'var(--v-text-muted)' }}
                        >
                          {bi('Câu trích dẫn trên ảnh bìa', 'Hero Banner Quote')} (
                          {APP_ADMIN_LOCALE_META[heroQuoteLang].label})
                        </label>
                      </div>
                      <AdminLocaleTabBar
                        compact
                        activeLang={heroQuoteLang}
                        onChange={setHeroQuoteLang}
                        filledMap={heroQuoteFilledMap}
                        requiredLocales={[]}
                        testId="branding-hero-quote-locale-tabs"
                      />
                      <input
                        id="branding-hero-quote-input"
                        type="text"
                        data-testid="branding-hero-quote-input"
                        value={activeLocalizedQuoteValue}
                        onChange={(e) => {
                          const nextVal = e.target.value;
                          if (heroQuoteLang === 'vi') {
                            setHeroQuoteInput(nextVal);
                          }
                          setHeroQuoteByLangInput((prev) => {
                            const updated: HeroQuoteByLang = { ...prev };
                            if (nextVal.trim()) {
                              updated[heroQuoteLang] = nextVal;
                            } else {
                              delete updated[heroQuoteLang];
                            }
                            return updated;
                          });
                        }}
                        maxLength={280}
                        placeholder={heroQuoteInput.trim() || DEFAULT_HERO_QUOTE}
                        aria-label={bi('Câu trích dẫn ảnh bìa', 'Hero banner quote')}
                        className="w-full rounded-lg border px-3 py-2 text-sm min-h-[44px]"
                        style={{
                          backgroundColor: 'var(--v-bg-secondary)',
                          borderColor: 'var(--v-border)',
                        }}
                      />
                      <p className="text-[11px]" style={{ color: 'var(--v-text-muted)' }}>
                        {bi(
                          `Hiển thị ở góc dưới bên trái ảnh bìa (tự động bọc ngoặc kép “...”). Nếu ngôn ngữ chưa nhập riêng sẽ tự dùng câu gốc hoặc mặc định “${DEFAULT_HERO_QUOTE}”.`,
                          `Displayed at the bottom-left of the hero banner (wrapped in “...”). Unfilled locales fall back to the default quote (“${DEFAULT_HERO_QUOTE}”).`
                        )}
                      </p>
                    </div>

                    <div
                      className="flex items-center justify-between gap-3 rounded-xl border px-3.5 py-3"
                      style={{
                        backgroundColor: 'var(--v-bg-secondary)',
                        borderColor: 'var(--v-border)',
                      }}
                    >
                      <div className="space-y-0.5">
                        <p className="text-sm font-medium">
                          {bi('Lớp phủ gradient tối phía dưới', 'Bottom dark gradient overlay')}
                        </p>
                        <p className="text-[11px]" style={{ color: 'var(--v-text-muted)' }}>
                          {bi(
                            'Giúp dòng chu kỳ năm phụng vụ và câu trích dẫn luôn nổi bật, dễ đọc trên ảnh sáng.',
                            'Improves legibility of the liturgical cycle and quote text over bright images.'
                          )}
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={heroOverlayInput}
                        aria-label={bi('Bật hoặc tắt lớp phủ gradient tối', 'Toggle bottom dark gradient overlay')}
                        data-testid="branding-hero-overlay-toggle"
                        onClick={() => setHeroOverlayInput((prev) => !prev)}
                        className="relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors focus:outline-none"
                        style={{
                          backgroundColor: heroOverlayInput ? 'var(--v-accent)' : 'var(--v-border)',
                        }}
                      >
                        <span
                          className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                            heroOverlayInput ? 'translate-x-5' : 'translate-x-0.5'
                          }`}
                        />
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 pt-1">
                      <button
                        type="submit"
                        data-testid="save-branding-hero-btn"
                        disabled={heroSaving || heroUploadBusy || Boolean(heroUrlError)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold min-h-[44px] disabled:opacity-50"
                        style={{
                          backgroundColor: 'var(--v-accent)',
                          color: 'var(--v-accent-contrast)',
                        }}
                      >
                        {heroSaving ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Save className="w-4 h-4" />
                        )}
                        <span>{bi('Lưu thay đổi', 'Save changes')}</span>
                      </button>
                      <button
                        type="button"
                        data-testid="reset-branding-hero-btn"
                        disabled={heroSaving || isHeroAtDefault}
                        onClick={handleResetBrandingHero}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border text-xs font-semibold min-h-[44px] disabled:opacity-50"
                        style={{
                          borderColor: 'var(--v-border)',
                          backgroundColor: 'var(--v-bg-secondary)',
                        }}
                      >
                        <RotateCcw className="w-4 h-4" />
                        <span>{bi('Khôi phục mặc định', 'Reset to default')}</span>
                      </button>
                    </div>
                  </form>

                  <div className="xl:col-span-5 flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="text-xs font-semibold uppercase tracking-wide"
                        style={{ color: 'var(--v-text-muted)' }}
                      >
                        {bi('Xem trước trực tiếp (Trang chủ)', 'Live Preview (Homepage)')}
                      </span>
                      {heroPreviewFailed && (
                        <span className="text-[11px] font-medium text-amber-600 dark:text-amber-400">
                          {bi('URL lỗi — dùng ảnh mặc định', 'URL error — fallback active')}
                        </span>
                      )}
                    </div>
                    <div
                      data-testid="branding-hero-live-preview"
                      className="relative flex-1 min-h-[190px] sm:min-h-[220px] rounded-xl overflow-hidden border bg-stone-900"
                      style={{ borderColor: 'var(--v-border)' }}
                    >
                      <img
                        src={livePreviewSrc}
                        alt={bi('Xem trước ảnh bìa trang chủ', 'Homepage Hero Banner preview')}
                        referrerPolicy="no-referrer"
                        onError={() => {
                          if (livePreviewSrc !== DEFAULT_HERO_IMAGE_URL) {
                            setHeroPreviewFailed(true);
                          }
                        }}
                        className="w-full h-full object-cover absolute inset-0"
                      />
                      <div
                        data-testid="branding-hero-preview-overlay"
                        className={`absolute inset-0 ${
                          heroOverlayInput
                            ? 'bg-gradient-to-t from-black/70 via-black/20 to-transparent'
                            : ''
                        } flex items-end p-4 sm:p-5 transition-colors`}
                      >
                        <div className="text-white space-y-0.5 drop-shadow-[0_1px_2px_rgba(0,0,0,0.45)]">
                          <p className="text-[11px] sm:text-xs uppercase tracking-widest opacity-85">
                            {bi('NĂM PHỤNG VỤ C · NĂM LẺ', 'SUNDAY CYCLE C · ODD YEAR')}
                          </p>
                          {livePreviewQuote && (
                            <p
                              data-testid="branding-hero-preview-quote"
                              className="font-editorial text-base sm:text-lg italic opacity-95"
                            >
                              {livePreviewQuote}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            );
          })()}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section
            className="rounded-2xl border p-6 space-y-5"
            style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
          >
            <div className="space-y-3">
              <h2 className="text-xl font-semibold inline-flex items-center gap-2">
                <Type className="w-5 h-5" style={{ color: 'var(--v-accent)' }} />
                <span>{bi('Quản lý Phông chữ & Hiển thị Phân hệ', 'Custom Fonts & Module Visibility')}</span>
              </h2>

              <form onSubmit={handleAddCustomFont} className="space-y-2.5">
                <input
                  type="text"
                  value={fontName}
                  onChange={(e) => setFontName(e.target.value)}
                  placeholder={bi('Tên hiển thị (vd: Crimson Pro)', 'Display name (e.g. Crimson Pro)')}
                  className="w-full rounded-lg border px-3 py-2 text-sm"
                  style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
                />
                <input
                  type="text"
                  value={fontFamily}
                  onChange={(e) => setFontFamily(e.target.value)}
                  placeholder='CSS font-family (e.g. "Crimson Pro", Georgia, serif)'
                  className="w-full rounded-lg border px-3 py-2 text-sm"
                  style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
                />
                <input
                  type="url"
                  value={fontUrl}
                  onChange={(e) => setFontUrl(e.target.value)}
                  placeholder={bi('URL tệp .woff2 tùy chọn...', 'Optional .woff2 font URL...')}
                  className="w-full rounded-lg border px-3 py-2 text-sm"
                  style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg text-xs font-semibold min-h-[40px]"
                  style={{ backgroundColor: 'var(--v-accent)', color: 'var(--v-accent-contrast)' }}
                >
                  {bi('Thêm Phông chữ', 'Add Font')}
                </button>
              </form>
            </div>

            <div className="pt-4 border-t space-y-2.5" style={{ borderColor: 'var(--v-border)' }}>
              <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--v-text-muted)' }}>
                {bi('Bật / Tắt Phân hệ trên Thanh điều hướng', 'Toggle Navigation Modules')}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {(Object.keys(cms.moduleVisibility) as (keyof ModuleVisibilityConfig)[]).map(
                  (modKey) => (
                    <label
                      key={modKey}
                      className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs cursor-pointer"
                      style={{
                        borderColor: 'var(--v-border)',
                        backgroundColor: 'var(--v-bg-secondary)',
                      }}
                    >
                      <span>{modKey}</span>
                      <input
                        type="checkbox"
                        checked={cms.moduleVisibility[modKey]}
                        onChange={(e) =>
                          updateCms((prev) => ({
                            ...prev,
                            moduleVisibility: {
                              ...prev.moduleVisibility,
                              [modKey]: e.target.checked,
                            },
                          }))
                        }
                      />
                    </label>
                  )
                )}
              </div>
            </div>
          </section>

          <section
            className="rounded-2xl border p-6 space-y-4"
            style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
          >
            <h2 className="text-xl font-semibold">
              {bi('Sao lưu & Phục hồi Toàn bộ Dữ liệu (JSON)', 'Full CMS Backup & Restore (JSON)')}
            </h2>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--v-text-muted)' }}>
              {bi(
                'Tải xuống bản sao lưu JSON đầy đủ bao gồm Lịch phụng vụ, Quy tắc nâng bậc lễ, Thánh & Chân phước, Thư viện Sách, Bề Trên Tổng Quyền, Bản đồ Tỉnh dòng và Đa ngôn ngữ.',
                'Download a complete JSON snapshot covering the Liturgical Calendar, Rank Overrides, Saints, Library, Superiors General, Global Provinces, and Translations.'
              )}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleDownloadJsonBackup}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold min-h-[44px]"
                style={{ backgroundColor: 'var(--v-accent)', color: 'var(--v-accent-contrast)' }}
              >
                <Download className="w-4 h-4" />
                <span>{bi('Tải xuống bản sao lưu JSON', 'Download JSON Backup')}</span>
              </button>
              <button
                type="button"
                data-testid="restore-default-prayers-btn"
                onClick={() => setRestoreConfirmMode('PRAYERS')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border text-sm font-semibold min-h-[44px]"
                style={{
                  borderColor: 'var(--v-accent)',
                  backgroundColor: 'var(--v-accent-soft)',
                  color: 'var(--v-accent)',
                }}
              >
                <RotateCcw className="w-4 h-4" />
                <span>
                  {bi('Khôi phục các kinh mặc định ban đầu', 'Restore Original Default Prayers')}
                  {missingDefaultPrayersCount > 0 ? ` (${missingDefaultPrayersCount})` : ''}
                </span>
              </button>
              <button
                type="button"
                data-testid="reset-full-cms-defaults-btn"
                onClick={() => setRestoreConfirmMode('FULL_CMS')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border text-sm font-medium min-h-[44px]"
                style={{ borderColor: 'var(--v-border)', backgroundColor: 'var(--v-bg-secondary)' }}
              >
                <RotateCcw className="w-4 h-4" />
                <span>{bi('Khôi phục toàn bộ dữ liệu mặc định', 'Reset All Defaults')}</span>
              </button>
            </div>

            <p className="text-xs leading-relaxed" style={{ color: 'var(--v-text-muted)' }}>
              {bi(
                `Cơ chế chống hồi sinh khi F5 đang hoạt động: ${cms.deletedIds.length} mục đã xóa vĩnh viễn được ghi nhận đồng bộ giữa IndexedDB và Firestore Cloud.`,
                `Permanent deletion guard active: ${cms.deletedIds.length} deleted item ID(s) tracked across IndexedDB and Firestore Cloud.`
              )}
            </p>

            <div className="pt-3 border-t space-y-2" style={{ borderColor: 'var(--v-border)' }}>
              <label htmlFor="json-restore-input" className="text-xs font-semibold block">
                {bi('Dán nội dung tệp JSON sao lưu để phục hồi', 'Paste JSON Backup to Restore')}
              </label>
              <textarea
                id="json-restore-input"
                rows={4}
                value={backupInput}
                onChange={(e) => setBackupInput(e.target.value)}
                placeholder='{"version": 1, "branches": [...]}'
                className="w-full rounded-lg border px-3 py-2 text-xs font-mono"
                style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
              />
              <button
                type="button"
                onClick={() => {
                  const res = importBackupJson(backupInput);
                  if (res.ok) {
                    setBackupInput('');
                    showToast(bi('Đã khôi phục dữ liệu từ bản sao lưu JSON thành công.', 'Successfully restored CMS from JSON backup.'));
                  } else {
                    showToast(res.error ?? bi('Lỗi phục hồi JSON.', 'JSON restore failed.'));
                  }
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border text-xs font-semibold min-h-[40px]"
                style={{ borderColor: 'var(--v-accent)', color: 'var(--v-accent)' }}
              >
                <Upload className="w-4 h-4" />
                <span>{bi('Phục hồi từ JSON', 'Restore from JSON')}</span>
              </button>
            </div>
          </section>
        </div>
        </div>
      )}

      {/* TAB 7: SUPER ADMIN RBAC TEAM MANAGEMENT */}
      {adminAccess.canManageAdmins && safeActiveTab === 'ADMIN_TEAM' && (
        <AdminTeamPanel
          lang={lang}
          currentUserUid={user?.uid ?? null}
          onNotify={showToast}
        />
      )}

      {/* Two-Step Permanent Delete Modal for Heritage items */}
      <TwoStepDeleteModal
        open={Boolean(pendingDeleteTarget)}
        itemLabel={pendingDeleteTarget?.label ?? ''}
        description={pendingDeleteTarget?.description ?? ''}
        lang={lang}
        onCancel={() => setPendingDeleteTarget(null)}
        onConfirmDelete={() => {
          if (!pendingDeleteTarget) return;
          const target = pendingDeleteTarget;
          void deleteCmsEntity(target.collection, target.id).then((res) => {
            showToast(
              res.cloudSynced
                ? bi(
                    `Đã xóa vĩnh viễn "${target.label}" khỏi IndexedDB & Firestore Cloud.`,
                    `Permanently deleted "${target.label}" locally and on Firestore Cloud.`
                  )
                : bi(
                    `Đã xóa "${target.label}" khỏi IndexedDB. Nhấn "Xuất bản Cloud" khi trực tuyến.`,
                    `Deleted "${target.label}" in IndexedDB. Publish to Cloud when online.`
                  )
            );
          });
        }}
      />

      {/* Safe Confirmation Dialog for Restoring Default Prayers or Full CMS Reset */}
      {restoreConfirmMode && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="restore-defaults-dialog-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !restoreBusy) {
              setRestoreConfirmMode(null);
            }
          }}
        >
          <div
            className="w-full max-w-md rounded-2xl border p-6 space-y-4 shadow-xl"
            style={{
              backgroundColor: 'var(--v-bg-elevated)',
              borderColor: 'var(--v-border)',
              color: 'var(--v-text-primary)',
            }}
          >
            <div className="space-y-1.5">
              <p
                className="text-[11px] font-semibold uppercase tracking-wider"
                style={{ color: 'var(--v-accent)' }}
              >
                {bi('Dự phòng an toàn · Xác nhận khôi phục', 'Safety Recovery · Confirmation')}
              </p>
              <h3 id="restore-defaults-dialog-title" className="text-lg font-semibold leading-tight">
                {restoreConfirmMode === 'PRAYERS'
                  ? bi('Khôi phục các kinh mặc định ban đầu?', 'Restore Original Default Prayers?')
                  : bi('Khôi phục toàn bộ dữ liệu mặc định?', 'Reset Entire CMS Dataset to Defaults?')}
              </h3>
            </div>

            <div
              className="rounded-xl border px-3.5 py-3 text-xs leading-relaxed space-y-1.5"
              style={{
                backgroundColor: 'var(--v-bg-secondary)',
                borderColor: 'var(--v-border)',
                color: 'var(--v-text-muted)',
              }}
            >
              {restoreConfirmMode === 'PRAYERS' ? (
                <>
                  <p>
                    {bi(
                      `Thao tác này sẽ khôi phục lại ${missingDefaultPrayersCount > 0 ? missingDefaultPrayersCount : 'tất cả'} bài kinh gốc đã bị xóa trước đó và gỡ khỏi danh sách deletedIds.`,
                      `This restores ${missingDefaultPrayersCount > 0 ? missingDefaultPrayersCount : 'all'} deleted built-in prayers and clears them from deletedIds.`
                    )}
                  </p>
                  <p>
                    {bi(
                      'Các bài kinh mới do Quản trị viên tự thêm và nội dung đã chỉnh sửa của những bài kinh hiện còn vẫn được giữ nguyên.',
                      'Custom prayers added by Admins and edits on existing prayers are preserved.'
                    )}
                  </p>
                </>
              ) : (
                <p>
                  {bi(
                    'Thao tác này sẽ đưa toàn bộ Lịch Phụng Vụ, Giờ Kinh, Kinh Nguyện, Di Sản và Bản dịch về dữ liệu gốc ban đầu, đồng thời xóa sạch danh sách deletedIds và ghi đè lên Firestore Cloud.',
                    'This resets the entire Liturgical Calendar, Hours, Prayers, Heritage, and Translations to initial defaults, clears deletedIds, and overwrites Firestore Cloud.'
                  )}
                </p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={restoreBusy}
                onClick={() => setRestoreConfirmMode(null)}
                className="px-4 py-2 rounded-lg border text-xs font-semibold min-h-[40px]"
                style={{
                  borderColor: 'var(--v-border)',
                  backgroundColor: 'var(--v-bg-secondary)',
                }}
              >
                {bi('Hủy bỏ', 'Cancel')}
              </button>
              <button
                type="button"
                disabled={restoreBusy}
                data-testid="confirm-restore-defaults-btn"
                onClick={() => {
                  const mode = restoreConfirmMode;
                  setRestoreBusy(true);
                  const run =
                    mode === 'PRAYERS'
                      ? restoreDefaultPrayers().then((res) => {
                          showToast(
                            res.cloudSynced
                              ? bi(
                                  `Đã khôi phục ${res.restoredCount} bài kinh mặc định ban đầu và đồng bộ Cloud.`,
                                  `Restored ${res.restoredCount} built-in prayers and synced to Cloud.`
                                )
                              : bi(
                                  `Đã khôi phục ${res.restoredCount} bài kinh mặc định trên IndexedDB.`,
                                  `Restored ${res.restoredCount} built-in prayers in IndexedDB.`
                                )
                          );
                        })
                      : resetCmsToDefaults().then((res) => {
                          showToast(
                            res.cloudSynced
                              ? bi(
                                  'Đã khôi phục toàn bộ dữ liệu gốc mặc định và đồng bộ Cloud.',
                                  'Restored full CMS defaults and synced to Cloud.'
                                )
                              : bi(
                                  'Đã khôi phục toàn bộ dữ liệu gốc mặc định trên IndexedDB.',
                                  'Restored full CMS defaults in IndexedDB.'
                                )
                          );
                        });
                  void run.finally(() => {
                    setRestoreBusy(false);
                    setRestoreConfirmMode(null);
                  });
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold min-h-[40px] disabled:opacity-50"
                style={{
                  backgroundColor:
                    restoreConfirmMode === 'FULL_CMS' ? 'var(--v-rubric)' : 'var(--v-accent)',
                  color:
                    restoreConfirmMode === 'FULL_CMS' ? '#FFFFFF' : 'var(--v-accent-contrast)',
                }}
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {restoreBusy
                    ? bi('Đang khôi phục...', 'Restoring...')
                    : bi('Xác nhận khôi phục', 'Confirm Restore')}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      <CloudPublishConflictModal
        conflict={pendingPublishConflict}
        lang={lang}
        isPulling={isPullingFromCloud}
        isPublishing={isPublishing}
        onPullFromCloud={() => void resolvePublishConflictWithPull()}
        onOverwriteCloud={() => void resolvePublishConflictWithOverwrite()}
        onDownloadBackup={handleDownloadJsonBackup}
        onClose={dismissPublishConflict}
      />
    </div>
  );
}
