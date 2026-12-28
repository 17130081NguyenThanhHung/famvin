import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  CloudUpload,
  Image as ImageIcon,
  Plus,
  RotateCcw,
  Save,
  ScrollText,
  Sparkles,
  Trash2,
  Upload,
  UserRound,
} from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import {
  CANONIZATION_RANK_NAMES,
  getBranchDisplayName,
  pickLocalized,
} from '../../lib/i18n';
import {
  estimateDataUrlBytes,
  optimizePortraitImageFile,
  validatePortraitUrl,
} from '../../services/portrait-image-optimizer';
import {
  isGenericOrMissingSaintBio,
  isSaintMissingPortrait,
} from '../../services/saints-enrichment';
import {
  extractKeywordExcerpt,
  filterAndSortAdminSaints,
  formatSaintFeastDate,
  groupSaintsByFeastMonth,
  type AdminSaintExtendedQualityFilter,
  type AdminSaintSortMode,
} from '../../services/admin-advanced-filter';
import { COMMON_OF_SAINTS_LABEL_MAP } from '../../services/liturgical-slot-inheritance';
import {
  buildMissalDraftFromCommon,
  extractSaintLiturgyHoursFromCms,
  findLinkedCelebrationForSaint,
  inferCommonOfSaintsForSaint,
  inferLiturgicalColorForSaint,
  inferLiturgicalRankForSaint,
  upsertUnifiedVincentianSaintInCms,
} from '../../services/vincentian-saint-sync';
import {
  cleanSaintBioHtml,
  cleanSaintBioPlainText,
  isRichHtmlContent,
  sanitizeRichTextHtml,
} from '../../lib/rich-text-sanitizer';
import type {
  CanonizationRank,
  SaintLiturgyHoursProper,
  SaintMissalProper,
  SaintProfile,
} from '../../types/heritage';
import type { CommonOfSaintsCode, LiturgicalColor } from '../../types/liturgy';
import { SaintPortraitFrame } from '../heritage/SaintPortraitFrame';
import { AdminFilterStatusStrip, AdminKeywordSearchInput } from './AdminKeywordSearchInput';
import {
  APP_ADMIN_LOCALES,
  AdminLocaleTabBar,
  LocaleCoverageBadges,
  type AppAdminLocale,
  type LocaleFilledMap,
} from './AdminLocaleTabBar';
import { LiturgicalRichTextEditor } from './LiturgicalRichTextEditor';
import { TwoStepDeleteModal } from './TwoStepDeleteModal';

interface SaintLocaleDraft {
  fullName: string;
  religiousTitle: string;
  countryName: string;
  famousQuote: string;
  shortBio: string;
  fullBiography: string;
  hrInvitatoryAntiphon: string;
  hrHymn: string;
  hrMorningAntiphon: string;
  hrEveningAntiphon: string;
  hrReading2: string;
  hrResponsory2: string;
  hrIntercessions: string;
  hrCollect: string;
  msEntrance: string;
  msCollect: string;
  msReading1Intro: string;
  msReading1: string;
  msPsalmResponse: string;
  msPsalm: string;
  msReading2Intro: string;
  msReading2: string;
  msAcclamation: string;
  msGospelIntro: string;
  msGospel: string;
  msOfferings: string;
  msPrefaceTitle: string;
  msPreface: string;
  msCommunion: string;
  msAfterCommunion: string;
}

function hasSaintDraftContent(d: SaintLocaleDraft): boolean {
  return Object.values(d).some((v) => v.trim().length > 0);
}

function getSaintLocaleFilledMap(
  saint: SaintProfile,
  drafts?: Partial<Record<AppAdminLocale, SaintLocaleDraft>>
): LocaleFilledMap {
  const map: LocaleFilledMap = {};
  for (const lc of APP_ADMIN_LOCALES) {
    const draft = drafts?.[lc];
    if (draft) {
      map[lc] = hasSaintDraftContent(draft);
      continue;
    }
    const tr = saint.translations[lc];
    const hasProfile = Boolean(
      tr &&
        (tr.fullName?.trim() ||
          tr.religiousTitle?.trim() ||
          tr.shortBio?.trim() ||
          tr.fullBiography?.trim() ||
          tr.famousQuote?.trim())
    );
    const hrs = saint.liturgyHours;
    const hasHours = Boolean(
      hrs &&
        (hrs.invitatoryAntiphonByLang?.[lc]?.trim() ||
          hrs.hymnByLang?.[lc]?.trim() ||
          hrs.morningAntiphonByLang?.[lc]?.trim() ||
          hrs.eveningAntiphonByLang?.[lc]?.trim() ||
          hrs.reading2ByLang?.[lc]?.trim() ||
          hrs.collectByLang?.[lc]?.trim())
    );
    const ms = saint.missal;
    const hasMissal = Boolean(
      ms &&
        (ms.entranceAntiphonByLang?.[lc]?.trim() ||
          ms.collectByLang?.[lc]?.trim() ||
          ms.firstReadingByLang?.[lc]?.trim() ||
          ms.gospelByLang?.[lc]?.trim())
    );
    map[lc] = hasProfile || hasHours || hasMissal;
  }
  return map;
}

interface AdminSaintsEditorProps {
  lang: string;
  onNotify: (msg: string) => void;
}

type SaintEditorTab = 'PROFILE' | 'HOURS' | 'MISSAL';

const RANK_OPTIONS: CanonizationRank[] = ['SAINT', 'BLESSED', 'VENERABLE', 'SERVANT_OF_GOD'];
const BRANCH_OPTIONS = ['CM', 'DC', 'SSVP', 'JMV', 'VINCENTIAN_FAMILY', 'OTHER_VINCENTIAN'];
const LITURGICAL_RANK_OPTIONS: { code: string; vi: string; en: string }[] = [
  { code: 'SOLEMNITY', vi: 'Lễ Trọng', en: 'Solemnity' },
  { code: 'FEAST', vi: 'Lễ Kính', en: 'Feast' },
  { code: 'OBL_MEMORIAL', vi: 'Lễ Nhớ Bắt Buộc', en: 'Obligatory Memorial' },
  { code: 'OPT_MEMORIAL', vi: 'Lễ Nhớ Tự Do', en: 'Optional Memorial' },
];
const LITURGICAL_COLOR_OPTIONS: { code: LiturgicalColor; vi: string; en: string }[] = [
  { code: 'WHITE', vi: 'Trắng', en: 'White' },
  { code: 'RED', vi: 'Đỏ (Tử Đạo)', en: 'Red (Martyr)' },
  { code: 'VIOLET', vi: 'Tím', en: 'Violet' },
  { code: 'GREEN', vi: 'Xanh', en: 'Green' },
];
const COMMON_OF_SAINTS_OPTIONS = Object.entries(COMMON_OF_SAINTS_LABEL_MAP) as [
  CommonOfSaintsCode,
  string,
][];

function cleanOptionalText(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return '';
  return isRichHtmlContent(trimmed) ? sanitizeRichTextHtml(trimmed) : trimmed;
}

function mergeLangField(
  existing: Record<string, string> | undefined,
  langCode: AppAdminLocale,
  nextValue: string
): Record<string, string> | undefined {
  const next = { ...(existing ?? {}) };
  const cleaned = cleanOptionalText(nextValue);
  if (cleaned) {
    next[langCode] = cleaned;
  } else {
    delete next[langCode];
  }
  return Object.keys(next).length > 0 ? next : undefined;
}

export function AdminSaintsEditor({ lang, onNotify }: AdminSaintsEditorProps) {
  const { cms, updateCms, deleteCmsEntity, publishCmsToCloud, cloudSyncStatus } = useAppData();
  const isCloudSyncing = cloudSyncStatus === 'syncing';
  const isVi = lang === 'vi';
  const bi = (viText: string, enText: string) => (isVi ? viText : enText);

  const [query, setQuery] = useState('');
  const [qualityFilter, setQualityFilter] = useState<AdminSaintExtendedQualityFilter>('ALL');
  const [branchFilter, setBranchFilter] = useState('ALL');
  const [rankFilter, setRankFilter] = useState('ALL');
  const [monthFilter, setMonthFilter] = useState<number | 'ALL'>('ALL');
  const [sortBy, setSortBy] = useState<AdminSaintSortMode>('FEAST_DATE');
  // Leave empty initially so editor selects the first saint in calendar-year order (Jan -> Dec)
  const [selectedId, setSelectedId] = useState<string>('');
  const [editLang, setEditLang] = useState<AppAdminLocale>('vi');
  const [activeEditorTab, setActiveEditorTab] = useState<SaintEditorTab>('PROFILE');
  const [uploading, setUploading] = useState(false);
  const [uploadMeta, setUploadMeta] = useState<string>('');
  const [urlError, setUrlError] = useState<string>('');
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stats = useMemo(() => {
    let missingPortrait = 0;
    let missingBio = 0;
    let complete = 0;
    for (const s of cms.saints) {
      const noPortrait = isSaintMissingPortrait(s);
      const noBio = isGenericOrMissingSaintBio(s, 'vi');
      if (noPortrait) missingPortrait += 1;
      if (noBio) missingBio += 1;
      if (!noPortrait && !noBio) complete += 1;
    }
    return {
      total: cms.saints.length,
      withPortrait: cms.saints.length - missingPortrait,
      missingPortrait,
      missingBio,
      complete,
    };
  }, [cms.saints]);

  const filteredSaints = useMemo(
    () =>
      filterAndSortAdminSaints(cms.saints, {
        query,
        qualityFilter,
        branch: branchFilter,
        rank: rankFilter,
        feastMonth: monthFilter,
        sortBy,
        lang: 'vi',
      }),
    [cms.saints, query, qualityFilter, branchFilter, rankFilter, monthFilter, sortBy]
  );

  const showMonthGroups = sortBy === 'FEAST_DATE' && query.trim().length === 0;
  const monthGroups = useMemo(
    () => (showMonthGroups ? groupSaintsByFeastMonth(filteredSaints) : []),
    [filteredSaints, showMonthGroups]
  );

  const hasActiveFilters =
    query.trim().length > 0 ||
    qualityFilter !== 'ALL' ||
    branchFilter !== 'ALL' ||
    rankFilter !== 'ALL' ||
    monthFilter !== 'ALL';

  const handleResetFilters = () => {
    setQuery('');
    setQualityFilter('ALL');
    setBranchFilter('ALL');
    setRankFilter('ALL');
    setMonthFilter('ALL');
  };

  const selected = useMemo(
    () =>
      filteredSaints.find((s) => s.id === selectedId) ??
      cms.saints.find((s) => s.id === selectedId) ??
      filteredSaints[0] ??
      cms.saints[0] ??
      null,
    [filteredSaints, cms.saints, selectedId]
  );

  // Controlled form fields for Tab 1 (Heritage Profile + Synced Liturgical Metadata)
  const [canonizationRank, setCanonizationRank] = useState<CanonizationRank>('SAINT');
  const [branchCode, setBranchCode] = useState('CM');
  const [countryCode, setCountryCode] = useState('FR');
  const [feastDay, setFeastDay] = useState('27');
  const [feastMonth, setFeastMonth] = useState('9');
  const [birthYear, setBirthYear] = useState('');
  const [deathYear, setDeathYear] = useState('');
  const [canonizationYear, setCanonizationYear] = useState('');
  const [portraitUrl, setPortraitUrl] = useState('');
  const [fullName, setFullName] = useState('');
  const [religiousTitle, setReligiousTitle] = useState('');
  const [countryName, setCountryName] = useState('');
  const [famousQuote, setFamousQuote] = useState('');
  const [shortBio, setShortBio] = useState('');
  const [fullBiography, setFullBiography] = useState('');
  const [liturgicalRankCode, setLiturgicalRankCode] = useState<string>('OBL_MEMORIAL');
  const [liturgicalColor, setLiturgicalColor] = useState<LiturgicalColor>('WHITE');
  const [commonOfSaints, setCommonOfSaints] = useState<CommonOfSaintsCode>('THANH_MUC_TU');

  // Controlled form fields for Tab 2 (Proper Liturgy of the Hours)
  const [hrInvitatoryAntiphon, setHrInvitatoryAntiphon] = useState('');
  const [hrHymn, setHrHymn] = useState('');
  const [hrMorningAntiphon, setHrMorningAntiphon] = useState('');
  const [hrEveningAntiphon, setHrEveningAntiphon] = useState('');
  const [hrReading2Citation, setHrReading2Citation] = useState('');
  const [hrReading2, setHrReading2] = useState('');
  const [hrResponsory2, setHrResponsory2] = useState('');
  const [hrIntercessions, setHrIntercessions] = useState('');
  const [hrCollect, setHrCollect] = useState('');

  // Controlled form fields for Tab 3 (Proper Vincentian Missal)
  const [msEntranceCitation, setMsEntranceCitation] = useState('');
  const [msEntrance, setMsEntrance] = useState('');
  const [msCollect, setMsCollect] = useState('');
  const [msReading1Citation, setMsReading1Citation] = useState('');
  const [msReading1Intro, setMsReading1Intro] = useState('');
  const [msReading1, setMsReading1] = useState('');
  const [msPsalmCitation, setMsPsalmCitation] = useState('');
  const [msPsalmResponse, setMsPsalmResponse] = useState('');
  const [msPsalm, setMsPsalm] = useState('');
  const [msReading2Citation, setMsReading2Citation] = useState('');
  const [msReading2Intro, setMsReading2Intro] = useState('');
  const [msReading2, setMsReading2] = useState('');
  const [msAcclamationCitation, setMsAcclamationCitation] = useState('');
  const [msAcclamation, setMsAcclamation] = useState('');
  const [msGospelCitation, setMsGospelCitation] = useState('');
  const [msGospelIntro, setMsGospelIntro] = useState('');
  const [msGospel, setMsGospel] = useState('');
  const [msOfferings, setMsOfferings] = useState('');
  const [msPrefaceTitle, setMsPrefaceTitle] = useState('');
  const [msPreface, setMsPreface] = useState('');
  const [msCommunionCitation, setMsCommunionCitation] = useState('');
  const [msCommunion, setMsCommunion] = useState('');
  const [msAfterCommunion, setMsAfterCommunion] = useState('');
  const [localeDrafts, setLocaleDrafts] = useState<
    Partial<Record<AppAdminLocale, SaintLocaleDraft>>
  >({});

  const captureCurrentLocaleDraft = (): SaintLocaleDraft => ({
    fullName,
    religiousTitle,
    countryName,
    famousQuote,
    shortBio,
    fullBiography,
    hrInvitatoryAntiphon,
    hrHymn,
    hrMorningAntiphon,
    hrEveningAntiphon,
    hrReading2,
    hrResponsory2,
    hrIntercessions,
    hrCollect,
    msEntrance,
    msCollect,
    msReading1Intro,
    msReading1,
    msPsalmResponse,
    msPsalm,
    msReading2Intro,
    msReading2,
    msAcclamation,
    msGospelIntro,
    msGospel,
    msOfferings,
    msPrefaceTitle,
    msPreface,
    msCommunion,
    msAfterCommunion,
  });

  const hydrateLocaleFields = (draft: SaintLocaleDraft) => {
    setFullName(draft.fullName);
    setReligiousTitle(draft.religiousTitle);
    setCountryName(draft.countryName);
    setFamousQuote(draft.famousQuote);
    setShortBio(draft.shortBio);
    setFullBiography(draft.fullBiography);
    setHrInvitatoryAntiphon(draft.hrInvitatoryAntiphon);
    setHrHymn(draft.hrHymn);
    setHrMorningAntiphon(draft.hrMorningAntiphon);
    setHrEveningAntiphon(draft.hrEveningAntiphon);
    setHrReading2(draft.hrReading2);
    setHrResponsory2(draft.hrResponsory2);
    setHrIntercessions(draft.hrIntercessions);
    setHrCollect(draft.hrCollect);
    setMsEntrance(draft.msEntrance);
    setMsCollect(draft.msCollect);
    setMsReading1Intro(draft.msReading1Intro);
    setMsReading1(draft.msReading1);
    setMsPsalmResponse(draft.msPsalmResponse);
    setMsPsalm(draft.msPsalm);
    setMsReading2Intro(draft.msReading2Intro);
    setMsReading2(draft.msReading2);
    setMsAcclamation(draft.msAcclamation);
    setMsGospelIntro(draft.msGospelIntro);
    setMsGospel(draft.msGospel);
    setMsOfferings(draft.msOfferings);
    setMsPrefaceTitle(draft.msPrefaceTitle);
    setMsPreface(draft.msPreface);
    setMsCommunion(draft.msCommunion);
    setMsAfterCommunion(draft.msAfterCommunion);
  };

  const readSaintLocaleDraft = (
    saint: SaintProfile,
    lc: AppAdminLocale,
    draftsMap: Partial<Record<AppAdminLocale, SaintLocaleDraft>>
  ): SaintLocaleDraft => {
    const existingDraft = draftsMap[lc];
    if (existingDraft) return existingDraft;
    const loc = saint.translations[lc];
    const extractedHours = extractSaintLiturgyHoursFromCms(
      saint,
      cms.celebrations,
      cms.hourSlotOverrides
    );
    const ms = saint.missal ?? {};
    const pick = (m?: Record<string, string>) => m?.[lc] ?? '';
    return {
      fullName: loc?.fullName ?? '',
      religiousTitle: loc?.religiousTitle ?? '',
      countryName: loc?.countryName ?? '',
      famousQuote: loc?.famousQuote ?? '',
      shortBio: loc?.shortBio ?? '',
      fullBiography: loc?.fullBiography ?? '',
      hrInvitatoryAntiphon: pick(extractedHours.invitatoryAntiphonByLang),
      hrHymn: pick(extractedHours.hymnByLang),
      hrMorningAntiphon: pick(extractedHours.morningAntiphonByLang),
      hrEveningAntiphon: pick(extractedHours.eveningAntiphonByLang),
      hrReading2: pick(extractedHours.reading2ByLang),
      hrResponsory2: pick(extractedHours.responsory2ByLang),
      hrIntercessions: pick(extractedHours.intercessionsByLang),
      hrCollect: pick(extractedHours.collectByLang),
      msEntrance: pick(ms.entranceAntiphonByLang),
      msCollect: pick(ms.collectByLang),
      msReading1Intro: pick(ms.firstReadingIntroByLang),
      msReading1: pick(ms.firstReadingByLang),
      msPsalmResponse: pick(ms.responsorialPsalmResponseByLang),
      msPsalm: pick(ms.responsorialPsalmByLang),
      msReading2Intro: pick(ms.secondReadingIntroByLang),
      msReading2: pick(ms.secondReadingByLang),
      msAcclamation: pick(ms.gospelAcclamationByLang),
      msGospelIntro: pick(ms.gospelIntroByLang),
      msGospel: pick(ms.gospelByLang),
      msOfferings: pick(ms.prayerOverOfferingsByLang),
      msPrefaceTitle: pick(ms.prefaceTitleByLang),
      msPreface: pick(ms.prefaceByLang),
      msCommunion: pick(ms.communionAntiphonByLang),
      msAfterCommunion: pick(ms.prayerAfterCommunionByLang),
    };
  };

  useEffect(() => {
    if (!selected) return;
    setLocaleDrafts({});

    const linkedCel = findLinkedCelebrationForSaint(selected, cms.celebrations);
    const extractedHours = extractSaintLiturgyHoursFromCms(
      selected,
      cms.celebrations,
      cms.hourSlotOverrides
    );
    const ms = selected.missal ?? {};

    setCanonizationRank(selected.canonizationRank);
    setBranchCode(selected.branchCode);
    setCountryCode(selected.countryCode);
    setFeastDay(String(selected.feastDay));
    setFeastMonth(String(selected.feastMonth));
    setBirthYear(selected.birthYear ? String(selected.birthYear) : '');
    setDeathYear(selected.deathYear ? String(selected.deathYear) : '');
    setCanonizationYear(
      selected.canonizationOrBeatificationYear ? String(selected.canonizationOrBeatificationYear) : ''
    );
    setPortraitUrl(selected.portraitUrl ?? '');
    setLiturgicalRankCode(inferLiturgicalRankForSaint(selected, linkedCel));
    setLiturgicalColor(inferLiturgicalColorForSaint(selected, linkedCel));
    setCommonOfSaints(inferCommonOfSaintsForSaint(selected));

    // Shared non-localized citations
    setHrReading2Citation(extractedHours.reading2Citation ?? '');
    setMsEntranceCitation(ms.entranceAntiphonCitation ?? '');
    setMsReading1Citation(ms.firstReadingCitation ?? '');
    setMsPsalmCitation(ms.responsorialPsalmCitation ?? '');
    setMsReading2Citation(ms.secondReadingCitation ?? '');
    setMsAcclamationCitation(ms.gospelAcclamationCitation ?? '');
    setMsGospelCitation(ms.gospelCitation ?? '');
    setMsCommunionCitation(ms.communionAntiphonCitation ?? '');

    hydrateLocaleFields(readSaintLocaleDraft(selected, editLang, {}));
    setUrlError('');

    if (selected.portraitUrl?.startsWith('data:image/')) {
      const kb = Math.max(1, Math.round(estimateDataUrlBytes(selected.portraitUrl) / 1024));
      setUploadMeta(bi(`Ảnh đã nhúng (${kb} KB)`, `Embedded image (${kb} KB)`));
    } else {
      setUploadMeta('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected?.id]);

  const handleSwitchEditLang = (nextLang: AppAdminLocale) => {
    if (nextLang === editLang || !selected) return;
    const snapshot = captureCurrentLocaleDraft();
    const nextDrafts: Partial<Record<AppAdminLocale, SaintLocaleDraft>> = {
      ...localeDrafts,
      [editLang]: snapshot,
    };
    setLocaleDrafts(nextDrafts);
    hydrateLocaleFields(readSaintLocaleDraft(selected, nextLang, nextDrafts));
    setEditLang(nextLang);
  };

  const activeFilledMap = useMemo<LocaleFilledMap>(() => {
    if (!selected) return {};
    return getSaintLocaleFilledMap(selected, {
      ...localeDrafts,
      [editLang]: captureCurrentLocaleDraft(),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    selected,
    localeDrafts,
    editLang,
    fullName,
    religiousTitle,
    countryName,
    famousQuote,
    shortBio,
    fullBiography,
    hrInvitatoryAntiphon,
    hrHymn,
    hrMorningAntiphon,
    hrEveningAntiphon,
    hrReading2,
    hrResponsory2,
    hrIntercessions,
    hrCollect,
    msEntrance,
    msCollect,
    msReading1Intro,
    msReading1,
    msPsalmResponse,
    msPsalm,
    msReading2Intro,
    msReading2,
    msAcclamation,
    msGospelIntro,
    msGospel,
    msOfferings,
    msPrefaceTitle,
    msPreface,
    msCommunion,
    msAfterCommunion,
  ]);

  const handleUploadPortraitFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUrlError('');
    try {
      const optimized = await optimizePortraitImageFile(file);
      const kb = Math.max(1, Math.round(optimized.bytes / 1024));
      const extLabel = optimized.mimeType.includes('webp') ? 'WebP' : 'JPEG';
      setPortraitUrl(optimized.dataUrl);
      setUploadMeta(`${optimized.width}×${optimized.height}px · ${kb} KB (${extLabel})`);
      onNotify(
        bi(
          `Đã tối ưu ảnh chân dung (${kb} KB ${extLabel}, ${optimized.width}×${optimized.height}px). Nhấn “Lưu hồ sơ” để áp dụng.`,
          `Portrait optimized (${kb} KB ${extLabel}, ${optimized.width}×${optimized.height}px). Click “Save Profile” to apply.`
        )
      );
    } catch {
      setUrlError(
        bi(
          'Không thể đọc tệp ảnh. Vui lòng chọn ảnh JPG, PNG hoặc WebP hợp lệ.',
          'Unable to process image file. Please select a valid JPG, PNG, or WebP.'
        )
      );
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleFillMissalFromCommon = () => {
    const draft = buildMissalDraftFromCommon(
      commonOfSaints,
      fullName.trim() || selected?.translations?.vi?.fullName || 'vị Thánh',
      editLang
    );
    setMsEntranceCitation(draft.entranceAntiphonCitation ?? '');
    setMsEntrance(draft.entranceAntiphonByLang?.[editLang] ?? '');
    setMsCollect(draft.collectByLang?.[editLang] ?? '');
    setMsReading1Citation(draft.firstReadingCitation ?? '');
    setMsReading1Intro(draft.firstReadingIntroByLang?.[editLang] ?? '');
    setMsReading1(draft.firstReadingByLang?.[editLang] ?? '');
    setMsPsalmCitation(draft.responsorialPsalmCitation ?? '');
    setMsPsalmResponse(draft.responsorialPsalmResponseByLang?.[editLang] ?? '');
    setMsPsalm(draft.responsorialPsalmByLang?.[editLang] ?? '');
    setMsAcclamationCitation(draft.gospelAcclamationCitation ?? '');
    setMsAcclamation(draft.gospelAcclamationByLang?.[editLang] ?? '');
    setMsGospelCitation(draft.gospelCitation ?? '');
    setMsGospelIntro(draft.gospelIntroByLang?.[editLang] ?? '');
    setMsGospel(draft.gospelByLang?.[editLang] ?? '');
    setMsOfferings(draft.prayerOverOfferingsByLang?.[editLang] ?? '');
    setMsCommunionCitation(draft.communionAntiphonCitation ?? '');
    setMsCommunion(draft.communionAntiphonByLang?.[editLang] ?? '');
    setMsAfterCommunion(draft.prayerAfterCommunionByLang?.[editLang] ?? '');
    onNotify(
      bi(
        `Đã nạp mẫu Sách Lễ từ "${COMMON_OF_SAINTS_LABEL_MAP[commonOfSaints]}". Bạn có thể chỉnh sửa và nhấn Lưu.`,
        `Loaded Missal template from "${COMMON_OF_SAINTS_LABEL_MAP[commonOfSaints]}". Edit and click Save.`
      )
    );
  };

  const handleClearCustomMissal = () => {
    setMsEntranceCitation('');
    setMsEntrance('');
    setMsCollect('');
    setMsReading1Citation('');
    setMsReading1Intro('');
    setMsReading1('');
    setMsPsalmCitation('');
    setMsPsalmResponse('');
    setMsPsalm('');
    setMsReading2Citation('');
    setMsReading2Intro('');
    setMsReading2('');
    setMsAcclamationCitation('');
    setMsAcclamation('');
    setMsGospelCitation('');
    setMsGospelIntro('');
    setMsGospel('');
    setMsOfferings('');
    setMsPrefaceTitle('');
    setMsPreface('');
    setMsCommunionCitation('');
    setMsCommunion('');
    setMsAfterCommunion('');
    onNotify(
      bi(
        'Đã xóa bản văn riêng trên biểu mẫu (khi lưu sẽ quay về Sách Lễ gốc hoặc tự động kế thừa Phần Chung).',
        'Cleared custom Missal fields (saving will revert to official Missal or Common fallback).'
      )
    );
  };

  const applySaveToState = (): boolean => {
    if (!selected) return false;
    const validation = validatePortraitUrl(portraitUrl);
    if (!validation.valid) {
      setUrlError(validation.reason ?? bi('Đường dẫn ảnh không hợp lệ.', 'Invalid portrait URL.'));
      setActiveEditorTab('PROFILE');
      return false;
    }
    setUrlError('');

    const safeDay = Math.min(31, Math.max(1, Number(feastDay) || selected.feastDay));
    const safeMonth = Math.min(12, Math.max(1, Number(feastMonth) || selected.feastMonth));
    const parsedBirth = birthYear.trim() ? Number(birthYear) || undefined : undefined;
    const parsedDeath = deathYear.trim() ? Number(deathYear) || undefined : undefined;
    const parsedCanon = canonizationYear.trim() ? Number(canonizationYear) || undefined : undefined;

    const allDraftsToCommit: Partial<Record<AppAdminLocale, SaintLocaleDraft>> = {
      ...localeDrafts,
      [editLang]: captureCurrentLocaleDraft(),
    };

    updateCms((prev) => {
      const current = prev.saints.find((s) => s.id === selected.id) ?? selected;
      const nextTranslations = { ...current.translations };
      let nextLiturgyHours: SaintLiturgyHoursProper = {
        ...(current.liturgyHours ?? {}),
        reading2Citation: hrReading2Citation.trim() || undefined,
      };
      let nextMissal: SaintMissalProper = {
        ...(current.missal ?? {}),
        commonFallback: commonOfSaints,
        entranceAntiphonCitation: msEntranceCitation.trim() || undefined,
        firstReadingCitation: msReading1Citation.trim() || undefined,
        responsorialPsalmCitation: msPsalmCitation.trim() || undefined,
        secondReadingCitation: msReading2Citation.trim() || undefined,
        gospelAcclamationCitation: msAcclamationCitation.trim() || undefined,
        gospelCitation: msGospelCitation.trim() || undefined,
        communionAntiphonCitation: msCommunionCitation.trim() || undefined,
      };

      for (const lc of APP_ADMIN_LOCALES) {
        const draft = allDraftsToCommit[lc];
        if (!draft) continue;

        const existingLang = current.translations[lc];
        const hasProfileDraft = Boolean(
          draft.fullName.trim() ||
            draft.religiousTitle.trim() ||
            draft.countryName.trim() ||
            draft.famousQuote.trim() ||
            draft.shortBio.trim() ||
            draft.fullBiography.trim()
        );
        if (hasProfileDraft || existingLang) {
          const fallbackName =
            draft.fullName.trim() || existingLang?.fullName || (lc === 'vi' ? current.id : '');
          nextTranslations[lc] = {
            ...(existingLang ?? {
              fullName: fallbackName,
              religiousTitle: '',
              countryName: '',
              famousQuote: '',
              shortBio: '',
              fullBiography: '',
            }),
            fullName: fallbackName,
            religiousTitle: draft.religiousTitle.trim(),
            countryName: draft.countryName.trim(),
            famousQuote: draft.famousQuote.trim(),
            shortBio: cleanSaintBioPlainText(draft.shortBio),
            fullBiography: cleanSaintBioHtml(draft.fullBiography),
          };
        }

        nextLiturgyHours = {
          ...nextLiturgyHours,
          invitatoryAntiphonByLang: mergeLangField(
            nextLiturgyHours.invitatoryAntiphonByLang,
            lc,
            draft.hrInvitatoryAntiphon
          ),
          hymnByLang: mergeLangField(nextLiturgyHours.hymnByLang, lc, draft.hrHymn),
          morningAntiphonByLang: mergeLangField(
            nextLiturgyHours.morningAntiphonByLang,
            lc,
            draft.hrMorningAntiphon
          ),
          eveningAntiphonByLang: mergeLangField(
            nextLiturgyHours.eveningAntiphonByLang,
            lc,
            draft.hrEveningAntiphon
          ),
          reading2ByLang: mergeLangField(nextLiturgyHours.reading2ByLang, lc, draft.hrReading2),
          responsory2ByLang: mergeLangField(
            nextLiturgyHours.responsory2ByLang,
            lc,
            draft.hrResponsory2
          ),
          intercessionsByLang: mergeLangField(
            nextLiturgyHours.intercessionsByLang,
            lc,
            draft.hrIntercessions
          ),
          collectByLang: mergeLangField(nextLiturgyHours.collectByLang, lc, draft.hrCollect),
        };

        nextMissal = {
          ...nextMissal,
          entranceAntiphonByLang: mergeLangField(
            nextMissal.entranceAntiphonByLang,
            lc,
            draft.msEntrance
          ),
          collectByLang: mergeLangField(nextMissal.collectByLang, lc, draft.msCollect),
          firstReadingIntroByLang: mergeLangField(
            nextMissal.firstReadingIntroByLang,
            lc,
            draft.msReading1Intro
          ),
          firstReadingByLang: mergeLangField(nextMissal.firstReadingByLang, lc, draft.msReading1),
          responsorialPsalmResponseByLang: mergeLangField(
            nextMissal.responsorialPsalmResponseByLang,
            lc,
            draft.msPsalmResponse
          ),
          responsorialPsalmByLang: mergeLangField(
            nextMissal.responsorialPsalmByLang,
            lc,
            draft.msPsalm
          ),
          secondReadingIntroByLang: mergeLangField(
            nextMissal.secondReadingIntroByLang,
            lc,
            draft.msReading2Intro
          ),
          secondReadingByLang: mergeLangField(nextMissal.secondReadingByLang, lc, draft.msReading2),
          gospelAcclamationByLang: mergeLangField(
            nextMissal.gospelAcclamationByLang,
            lc,
            draft.msAcclamation
          ),
          gospelIntroByLang: mergeLangField(nextMissal.gospelIntroByLang, lc, draft.msGospelIntro),
          gospelByLang: mergeLangField(nextMissal.gospelByLang, lc, draft.msGospel),
          prayerOverOfferingsByLang: mergeLangField(
            nextMissal.prayerOverOfferingsByLang,
            lc,
            draft.msOfferings
          ),
          prefaceTitleByLang: mergeLangField(nextMissal.prefaceTitleByLang, lc, draft.msPrefaceTitle),
          prefaceByLang: mergeLangField(nextMissal.prefaceByLang, lc, draft.msPreface),
          communionAntiphonByLang: mergeLangField(
            nextMissal.communionAntiphonByLang,
            lc,
            draft.msCommunion
          ),
          prayerAfterCommunionByLang: mergeLangField(
            nextMissal.prayerAfterCommunionByLang,
            lc,
            draft.msAfterCommunion
          ),
        };
      }

      const nextRecord: SaintProfile = {
        ...current,
        canonizationRank,
        branchCode: branchCode.trim() || current.branchCode,
        countryCode: countryCode.trim().toUpperCase() || current.countryCode,
        feastDay: safeDay,
        feastMonth: safeMonth,
        birthYear: parsedBirth,
        deathYear: parsedDeath,
        canonizationOrBeatificationYear: parsedCanon,
        portraitUrl: portraitUrl.trim() || undefined,
        liturgicalRankCode,
        liturgicalColor,
        commonOfSaints,
        liturgyHours: nextLiturgyHours,
        missal: nextMissal,
        translations: nextTranslations,
      };

      return upsertUnifiedVincentianSaintInCms(prev, nextRecord);
    });

    setLocaleDrafts({});

    return true;
  };

  const handleSaveLocal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    if (!applySaveToState()) return;
    onNotify(
      bi(
        `Đã lưu hồ sơ "${fullName.trim() || selected.id}" vào IndexedDB.`,
        `Saved "${fullName.trim() || selected.id}" to IndexedDB.`
      )
    );
  };

  const handleSaveAndSyncCloud = async () => {
    if (!selected) return;
    if (!applySaveToState()) return;
    // Allow React state microtask to commit before publishing the latest CMS snapshot to Cloud
    await new Promise((resolve) => setTimeout(resolve, 60));
    await publishCmsToCloud();
    onNotify(
      bi(
        `Đã lưu hồ sơ "${fullName.trim() || selected.id}" và kích hoạt đồng bộ Firestore Cloud.`,
        `Saved "${fullName.trim() || selected.id}" and triggered Firestore Cloud sync.`
      )
    );
  };

  const handleAddNewSaint = () => {
    const newId = `saint-custom-${Date.now()}`;
    const newProfile: SaintProfile = {
      id: newId,
      slug: newId,
      canonizationRank: 'BLESSED',
      branchCode: 'CM',
      countryCode: 'VN',
      feastMonth: 9,
      feastDay: 27,
      liturgicalRankCode: 'OPT_MEMORIAL',
      liturgicalColor: 'WHITE',
      commonOfSaints: 'THANH_MUC_TU',
      translations: {
        vi: {
          fullName: 'Hồ sơ Thánh / Chân phước mới',
          religiousTitle: 'Chứng nhân Linh đạo Gia Đình Vinh Sơn',
          countryName: 'Việt Nam',
          famousQuote: '“Đức ái phải sáng tạo đến vô cùng.”',
          shortBio: '',
          fullBiography: '',
        },
        en: {
          fullName: 'New Vincentian Saint / Blessed',
          religiousTitle: 'Witness of Vincentian Spirituality',
          countryName: 'Vietnam',
          famousQuote: '“Love is inventive to infinity.”',
          shortBio: '',
          fullBiography: '',
        },
      },
    };

    updateCms((prev) => upsertUnifiedVincentianSaintInCms(prev, newProfile));
    setQualityFilter('ALL');
    setBranchFilter('ALL');
    setRankFilter('ALL');
    setMonthFilter('ALL');
    setQuery('');
    setSelectedId(newId);
    setActiveEditorTab('PROFILE');
    onNotify(
      bi(
        'Đã tạo hồ sơ mới và tự động đồng bộ 3 chiều (Di Sản ↔ Giờ Kinh Phụng Vụ ↔ Sách Lễ Vinh Sơn).',
        'Created new profile and synced across Heritage, Liturgy of the Hours & Vincentian Missal.'
      )
    );
  };

  const handleConfirmDeleteSaint = async () => {
    if (!selected) return;
    const removedId = selected.id;
    const removedName = selected.translations.vi?.fullName || selected.translations.en?.fullName || removedId;
    const nextFallback = cms.saints.find((s) => s.id !== removedId)?.id ?? '';
    const result = await deleteCmsEntity('saints', removedId);
    setDeleteModalOpen(false);
    setSelectedId(nextFallback);
    onNotify(
      result.cloudSynced
        ? bi(
            `Đã xóa vĩnh viễn "${removedName}" khỏi IndexedDB & Firestore Cloud.`,
            `Permanently deleted "${removedName}" locally and on Firestore Cloud.`
          )
        : bi(
            `Đã xóa "${removedName}" khỏi IndexedDB. Nhấn “Xuất bản Cloud” khi trực tuyến.`,
            `Deleted "${removedName}" locally. Click “Publish Cloud” when online.`
          )
    );
  };

  return (
    <section
      data-testid="admin-saints-editor"
      className="rounded-2xl border p-5 sm:p-6 space-y-5"
      style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
    >
      {/* Header */}
      <div
        className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b"
        style={{ borderColor: 'var(--v-border)' }}
      >
        <div>
          <h3 className="text-lg sm:text-xl font-semibold">
            {bi(
              `Quản trị Tiểu sử & Ảnh Chân dung Các Thánh & Chân Phước (${stats.total})`,
              `Manage Saints & Blesseds Biographies & Portraits (${stats.total})`
            )}
          </h3>
          <p className="text-xs mt-1" style={{ color: 'var(--v-text-muted)' }}>
            {bi(
              `Đã có ảnh chân dung: ${stats.withPortrait}/${stats.total} · Tiểu sử đầy đủ: ${stats.total - stats.missingBio}/${stats.total}. Ảnh tải lên tự động tối ưu rộng tối đa 600px (< 150KB).`,
              `With portrait: ${stats.withPortrait}/${stats.total} · Complete biographies: ${stats.total - stats.missingBio}/${stats.total}. Uploaded images auto-compress to <= 600px (< 150KB).`
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={handleAddNewSaint}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold min-h-[40px] shrink-0"
          style={{
            backgroundColor: 'var(--v-accent)',
            color: 'var(--v-accent-contrast)',
          }}
        >
          <Plus className="w-4 h-4" />
          <span>{bi('Thêm Thánh / Chân phước mới', 'Add New Saint / Blessed')}</span>
        </button>
      </div>

      {/* Advanced Keyword Search & Multi-Facet Filter Toolbar */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                {
                  key: 'ALL' as const,
                  label: bi('Tất cả', 'All'),
                  count: stats.total,
                },
                {
                  key: 'COMPLETE' as const,
                  label: bi('Hoàn chỉnh', 'Complete'),
                  count: stats.complete,
                },
                {
                  key: 'MISSING_PORTRAIT' as const,
                  label: bi('Chưa có ảnh', 'No Portrait'),
                  count: stats.missingPortrait,
                },
                {
                  key: 'MISSING_BIO' as const,
                  label: bi('Thiếu tiểu sử', 'Needs Bio'),
                  count: stats.missingBio,
                },
              ]
            ).map((tab) => {
              const active = qualityFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  data-testid={`admin-saints-filter-${tab.key.toLowerCase()}`}
                  onClick={() => setQualityFilter(tab.key)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold min-h-[38px] whitespace-nowrap transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--v-accent)' : 'var(--v-bg-secondary)',
                    borderColor: active ? 'var(--v-accent)' : 'var(--v-border)',
                    color: active ? 'var(--v-accent-contrast)' : 'var(--v-text-primary)',
                  }}
                >
                  <span>{tab.label}</span>
                  <span
                    className="font-mono tabular-nums text-[11px]"
                    style={{ opacity: active ? 0.9 : 0.7 }}
                  >
                    ({tab.count})
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <label
              htmlFor="admin-saints-sort"
              className="text-[11px] font-semibold uppercase tracking-wider whitespace-nowrap"
              style={{ color: 'var(--v-text-muted)' }}
            >
              {bi('Sắp xếp', 'Sort')}
            </label>
            <select
              id="admin-saints-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as AdminSaintSortMode)}
              className="rounded-lg border px-2.5 py-1.5 text-xs font-medium min-h-[38px]"
              style={{
                backgroundColor: 'var(--v-bg-secondary)',
                borderColor: 'var(--v-border)',
                color: 'var(--v-text-primary)',
              }}
            >
              <option value="FEAST_DATE">{bi('Lịch trong năm (Tháng 1 → 12)', 'Calendar Year (Jan → Dec)')}</option>
              <option value="RANK">{bi('Bậc tôn phong (Hiển Thánh → Chân phước)', 'Rank (Saints → Blesseds)')}</option>
              <option value="NAME_ASC">{bi('Theo tên (A → Z)', 'By Name (A → Z)')}</option>
              <option value="NEEDS_ATTENTION">{bi('Cần bổ sung trước', 'Needs Attention First')}</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <AdminKeywordSearchInput
            testId="admin-saints-keyword-search"
            value={query}
            onChange={setQuery}
            placeholder={bi(
              'Tìm không dấu: tên Thánh, ngày lễ (27/09), nhánh (CM), quốc gia, hoặc từ trong tiểu sử...',
              'Search name, feast date (27/09), branch, country, or biography keywords...'
            )}
            ariaLabel={bi('Tìm kiếm hồ sơ Thánh và Chân phước theo từ khóa', 'Search saints by keyword')}
            className="sm:col-span-6"
          />

          <select
            aria-label={bi('Lọc theo nhánh', 'Filter by branch')}
            value={branchFilter}
            onChange={(e) => setBranchFilter(e.target.value)}
            className="sm:col-span-2 rounded-lg border px-2.5 py-2 text-xs min-h-[40px]"
            style={{
              backgroundColor: 'var(--v-bg-secondary)',
              borderColor: branchFilter !== 'ALL' ? 'var(--v-accent)' : 'var(--v-border)',
              color: 'var(--v-text-primary)',
            }}
          >
            <option value="ALL">{bi('Mọi nhánh', 'All Branches')}</option>
            {BRANCH_OPTIONS.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>

          <select
            aria-label={bi('Lọc theo danh hiệu', 'Filter by rank')}
            value={rankFilter}
            onChange={(e) => setRankFilter(e.target.value)}
            className="sm:col-span-2 rounded-lg border px-2.5 py-2 text-xs min-h-[40px]"
            style={{
              backgroundColor: 'var(--v-bg-secondary)',
              borderColor: rankFilter !== 'ALL' ? 'var(--v-accent)' : 'var(--v-border)',
              color: 'var(--v-text-primary)',
            }}
          >
            <option value="ALL">{bi('Mọi danh hiệu', 'All Ranks')}</option>
            {RANK_OPTIONS.map((r) => (
              <option key={r} value={r}>
                {pickLocalized(CANONIZATION_RANK_NAMES[r], lang) ?? r}
              </option>
            ))}
          </select>

          <select
            aria-label={bi('Lọc theo tháng lễ', 'Filter by feast month')}
            value={monthFilter === 'ALL' ? 'ALL' : String(monthFilter)}
            onChange={(e) =>
              setMonthFilter(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value))
            }
            className="sm:col-span-2 rounded-lg border px-2.5 py-2 text-xs min-h-[40px]"
            style={{
              backgroundColor: 'var(--v-bg-secondary)',
              borderColor: monthFilter !== 'ALL' ? 'var(--v-accent)' : 'var(--v-border)',
              color: 'var(--v-text-primary)',
            }}
          >
            <option value="ALL">{bi('Mọi tháng lễ', 'All Months')}</option>
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((m) => (
              <option key={m} value={m}>
                {bi(`Tháng ${m}`, `Month ${m}`)}
              </option>
            ))}
          </select>
        </div>

        <AdminFilterStatusStrip
          shownCount={filteredSaints.length}
          totalCount={stats.total}
          unitLabel={bi('hồ sơ', 'profiles')}
          activeSummaryParts={[
            ...(query.trim() ? [`“${query.trim()}”`] : []),
            ...(branchFilter !== 'ALL' ? [branchFilter] : []),
            ...(rankFilter !== 'ALL'
              ? [pickLocalized(CANONIZATION_RANK_NAMES[rankFilter as CanonizationRank], lang) ?? rankFilter]
              : []),
            ...(monthFilter !== 'ALL' ? [bi(`Tháng ${monthFilter}`, `Month ${monthFilter}`)] : []),
          ]}
          hasActiveFilters={hasActiveFilters}
          onReset={handleResetFilters}
          resetLabel={bi('Xóa bộ lọc', 'Clear filters')}
        />
      </div>

      {/* Split Panel: Directory List (Left) + Profile & Portrait Editor (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Directory */}
        <aside
          className="lg:col-span-4 rounded-xl border overflow-hidden max-h-[700px] flex flex-col"
          style={{
            backgroundColor: 'var(--v-bg-secondary)',
            borderColor: 'var(--v-border)',
          }}
        >
          <div
            className="px-3.5 py-2.5 border-b flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wider shrink-0"
            style={{
              backgroundColor: 'var(--v-bg-elevated)',
              borderColor: 'var(--v-border)',
              color: 'var(--v-text-muted)',
            }}
          >
            <span>{bi('Danh sách hồ sơ', 'Directory')}</span>
            <span className="font-mono tabular-nums">
              {filteredSaints.length}/{stats.total}
            </span>
          </div>

          <div className="overflow-y-auto" data-testid="admin-saints-directory-list">
            {filteredSaints.length === 0 ? (
              <div className="p-6 text-center space-y-2.5">
                <p className="text-xs font-medium" style={{ color: 'var(--v-text-primary)' }}>
                  {bi('Không có hồ sơ nào phù hợp từ khóa hoặc bộ lọc.', 'No profiles match your search or filters.')}
                </p>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="inline-flex items-center justify-center px-3 py-1.5 rounded-lg border text-xs font-semibold min-h-[34px]"
                    style={{
                      borderColor: 'var(--v-accent)',
                      color: 'var(--v-accent)',
                      backgroundColor: 'var(--v-bg-elevated)',
                    }}
                  >
                    {bi('Xóa bộ lọc', 'Clear filters')}
                  </button>
                )}
              </div>
            ) : (
              (() => {
                const renderRow = (saint: SaintProfile) => {
                  const loc = pickLocalized(saint.translations, 'vi');
                  const isSelected = selected?.id === saint.id;
                  const hasPortrait = !isSaintMissingPortrait(saint);
                  const needsBio = isGenericOrMissingSaintBio(saint, 'vi');
                  const dateFormatted = formatSaintFeastDate(saint, lang);
                  const matchedBioSnippet =
                    query.trim().length > 0
                      ? extractKeywordExcerpt(
                          `${loc?.shortBio ?? ''} ${loc?.fullBiography ?? ''}`,
                          query,
                          86
                        )
                      : null;

                  return (
                    <button
                      key={saint.id}
                      type="button"
                      data-admin-saint-id={saint.id}
                      onClick={() => setSelectedId(saint.id)}
                      className="w-full text-left px-3.5 py-2.5 flex items-start gap-3 transition-colors border-b last:border-b-0"
                      style={{
                        backgroundColor: isSelected ? 'var(--v-accent-soft)' : 'transparent',
                        borderColor: 'var(--v-border)',
                      }}
                    >
                      <SaintPortraitFrame
                        portraitUrl={saint.portraitUrl}
                        fullName={loc?.fullName ?? saint.id}
                        size="xs"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span
                            className="font-mono tabular-nums font-semibold truncate"
                            style={{ color: isSelected ? 'var(--v-accent)' : 'var(--v-text-muted)' }}
                          >
                            {dateFormatted} ·{' '}
                            {getBranchDisplayName(saint.branchCode, lang, { shortCode: true })}
                          </span>
                          <span
                            className="shrink-0 text-[10px] font-medium"
                            style={{
                              color: hasPortrait ? 'var(--v-accent)' : 'var(--v-text-muted)',
                            }}
                          >
                            {hasPortrait ? bi('Có ảnh', 'Photo') : bi('Chưa ảnh', 'No photo')}
                          </span>
                        </div>
                        <div
                          className="text-sm font-semibold font-editorial truncate mt-0.5"
                          style={{
                            color: isSelected ? 'var(--v-accent)' : 'var(--v-text-primary)',
                          }}
                        >
                          {loc?.fullName ?? saint.id}
                        </div>
                        {loc?.religiousTitle && !matchedBioSnippet && (
                          <div
                            className="text-[11px] truncate mt-0.5"
                            style={{ color: 'var(--v-text-muted)' }}
                          >
                            {loc.religiousTitle}
                            {loc.countryName ? ` · ${loc.countryName}` : ''}
                          </div>
                        )}
                        {matchedBioSnippet && (
                          <div
                            className="text-[11px] line-clamp-1 mt-0.5 italic"
                            style={{ color: 'var(--v-text-muted)' }}
                          >
                            {matchedBioSnippet}
                          </div>
                        )}
                        {needsBio && (
                          <div
                            className="text-[10px] font-semibold mt-0.5"
                            style={{ color: 'var(--v-rubric)' }}
                          >
                            {bi('Cần bổ sung tiểu sử', 'Needs biography')}
                          </div>
                        )}
                        <div className="mt-1">
                          <LocaleCoverageBadges filledMap={getSaintLocaleFilledMap(saint)} />
                        </div>
                      </div>
                    </button>
                  );
                };

                if (showMonthGroups) {
                  return monthGroups.map((group, idx) => (
                    <div key={group.month ?? 'undated'}>
                      <div
                        data-testid={`admin-month-header-${group.month ?? 'undated'}`}
                        className={`sticky top-0 z-10 px-3.5 py-1.5 border-b flex items-center justify-between text-[11px] font-semibold uppercase tracking-widest ${
                          idx > 0 ? 'border-t' : ''
                        }`}
                        style={{
                          backgroundColor: 'var(--v-bg-elevated)',
                          borderColor: 'var(--v-border)',
                        }}
                      >
                        <span style={{ color: 'var(--v-accent)' }}>
                          {group.month === null
                            ? bi('Chưa rõ ngày lễ', 'Undated Feasts')
                            : bi(`Tháng ${group.month}`, `Month ${group.month}`)}
                        </span>
                        <span className="font-mono tabular-nums" style={{ color: 'var(--v-text-muted)' }}>
                          {group.saints.length}
                        </span>
                      </div>
                      {group.saints.map(renderRow)}
                    </div>
                  ));
                }

                return filteredSaints.map(renderRow);
              })()
            )}
          </div>
        </aside>

        {/* Right Full Editor */}
        {selected ? (
          <form onSubmit={handleSaveLocal} className="lg:col-span-8 space-y-5">
            {/* Top Bar: 5-Language Locale Tab Bar + Delete */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <AdminLocaleTabBar
                activeLang={editLang}
                onChange={handleSwitchEditLang}
                filledMap={activeFilledMap}
                requiredLocales={['vi']}
                testId="admin-saints-locale-tabs"
              />

              <button
                type="button"
                onClick={() => setDeleteModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold min-h-[38px]"
                style={{
                  backgroundColor: 'var(--v-bg-secondary)',
                  borderColor: 'var(--v-border)',
                  color: 'var(--v-rubric)',
                }}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{bi('Xóa vĩnh viễn (3 chiều)', 'Delete (3-Way Sync)')}</span>
              </button>
            </div>

            {/* 3 Seamless Unified Editor Tabs: Di Sản | Giờ Kinh Phụng Vụ | Sách Lễ Vinh Sơn */}
            <div
              role="tablist"
              aria-label={bi('Phân mục biên tập Thánh Vinh Sơn', 'Unified Saint Editor Tabs')}
              className="flex items-center gap-1.5 border-b overflow-x-auto scrollbar-none"
              style={{ borderColor: 'var(--v-border)' }}
            >
              {(
                [
                  {
                    id: 'PROFILE' as const,
                    label: bi('1. Thông tin & Tiểu sử (Di Sản)', '1. Profile & Bio (Heritage)'),
                    icon: <UserRound className="w-3.5 h-3.5 shrink-0" />,
                  },
                  {
                    id: 'HOURS' as const,
                    label: bi('2. Phần riêng Giờ Kinh Phụng Vụ', '2. Liturgy of the Hours'),
                    icon: <ScrollText className="w-3.5 h-3.5 shrink-0" />,
                  },
                  {
                    id: 'MISSAL' as const,
                    label: bi('3. Phần riêng Sách Lễ Vinh Sơn', '3. Vincentian Missal'),
                    icon: <BookOpen className="w-3.5 h-3.5 shrink-0" />,
                  },
                ]
              ).map((tab) => {
                const active = activeEditorTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    data-testid={`admin-saint-tab-${tab.id.toLowerCase()}`}
                    aria-selected={active}
                    onClick={() => setActiveEditorTab(tab.id)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold whitespace-nowrap shrink-0 border-b-2 transition-colors min-h-[42px]"
                    style={{
                      borderColor: active ? 'var(--v-rubric)' : 'transparent',
                      color: active ? 'var(--v-rubric)' : 'var(--v-text-muted)',
                    }}
                  >
                    {tab.icon}
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {activeEditorTab === 'PROFILE' && (
            <>
            {/* Portrait Management Card */}
            <div
              className="rounded-xl border p-4 flex flex-col sm:flex-row gap-4 items-start"
              style={{
                backgroundColor: 'var(--v-bg-secondary)',
                borderColor: 'var(--v-border)',
              }}
            >
              <SaintPortraitFrame
                portraitUrl={portraitUrl}
                fullName={fullName || selected.id}
                subtitle={religiousTitle}
                lifeSpan={birthYear || deathYear ? `${birthYear || '?'} – ${deathYear || '?'}` : null}
                size="lg"
                zoomable
              />

              <div className="flex-1 space-y-3 w-full min-w-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--v-accent)' }}>
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>{bi('Ảnh chân dung Thánh / Chân phước', 'Saint / Blessed Portrait')}</span>
                  </div>
                  {uploadMeta && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium" style={{ color: 'var(--v-text-muted)' }}>
                      <CheckCircle2 className="w-3.5 h-3.5" style={{ color: 'var(--v-accent)' }} />
                      {uploadMeta}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleUploadPortraitFile}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold min-h-[40px]"
                    style={{
                      backgroundColor: 'var(--v-accent)',
                      color: 'var(--v-accent-contrast)',
                    }}
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>
                      {uploading
                        ? bi('Đang tối ưu ảnh...', 'Optimizing...')
                        : bi('Tải ảnh từ máy (< 150KB)', 'Upload Image (< 150KB)')}
                    </span>
                  </button>

                  {portraitUrl.trim() && (
                    <button
                      type="button"
                      onClick={() => {
                        setPortraitUrl('');
                        setUploadMeta('');
                        setUrlError('');
                      }}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium min-h-[40px]"
                      style={{
                        backgroundColor: 'var(--v-bg-elevated)',
                        borderColor: 'var(--v-border)',
                        color: 'var(--v-text-muted)',
                      }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{bi('Gỡ ảnh', 'Remove Photo')}</span>
                    </button>
                  )}
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--v-text-muted)' }}>
                    {bi('Hoặc dán đường dẫn ảnh trực tiếp (URL)', 'Or paste direct Image URL')}
                  </label>
                  <input
                    type="text"
                    value={portraitUrl}
                    onChange={(e) => {
                      setPortraitUrl(e.target.value);
                      setUploadMeta('');
                      setUrlError('');
                    }}
                    placeholder="https://example.com/portrait.jpg"
                    className="w-full rounded-lg border px-3 py-2 text-xs"
                    style={{
                      backgroundColor: 'var(--v-bg-elevated)',
                      borderColor: urlError ? 'var(--v-rubric)' : 'var(--v-border)',
                      color: 'var(--v-text-primary)',
                    }}
                  />
                  {urlError && (
                    <p className="text-xs mt-1 font-medium" style={{ color: 'var(--v-rubric)' }}>
                      {urlError}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Structured Biographical Fields */}
            <div className="grid grid-cols-1 sm:grid-cols-6 gap-3">
              <div className="sm:col-span-4">
                <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--v-text-muted)' }}>
                  {bi('Họ và tên', 'Full Name')} ({editLang.toUpperCase()})
                </label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-lg border px-3 py-2 text-sm font-medium"
                  style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--v-text-muted)' }}>
                  {bi('Danh hiệu', 'Canonization Rank')}
                </label>
                <select
                  value={canonizationRank}
                  onChange={(e) => setCanonizationRank(e.target.value as CanonizationRank)}
                  className="w-full rounded-lg border px-3 py-2 text-sm"
                  style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
                >
                  {RANK_OPTIONS.map((r) => (
                    <option key={r} value={r}>
                      {pickLocalized(CANONIZATION_RANK_NAMES[r], lang) ?? r}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-4">
                <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--v-text-muted)' }}>
                  {bi('Tước hiệu / Vai trò', 'Religious Title / Role')} ({editLang.toUpperCase()})
                </label>
                <input
                  type="text"
                  value={religiousTitle}
                  onChange={(e) => setReligiousTitle(e.target.value)}
                  className="w-full rounded-lg border px-3 py-2 text-sm"
                  style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--v-text-muted)' }}>
                  {bi('Nhánh hội dòng', 'Branch')}
                </label>
                <select
                  value={branchCode}
                  onChange={(e) => setBranchCode(e.target.value)}
                  className="w-full rounded-lg border px-3 py-2 text-sm"
                  style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
                >
                  {BRANCH_OPTIONS.map((b) => (
                    <option key={b} value={b}>
                      {getBranchDisplayName(b, lang)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--v-text-muted)' }}>
                  {bi('Quốc gia', 'Country')} ({editLang.toUpperCase()})
                </label>
                <input
                  type="text"
                  value={countryName}
                  onChange={(e) => setCountryName(e.target.value)}
                  className="w-full rounded-lg border px-3 py-2 text-sm"
                  style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
                />
              </div>

              <div className="sm:col-span-1">
                <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--v-text-muted)' }}>
                  {bi('Mã QG', 'ISO')}
                </label>
                <input
                  type="text"
                  maxLength={3}
                  value={countryCode}
                  onChange={(e) => setCountryCode(e.target.value)}
                  className="w-full rounded-lg border px-3 py-2 text-sm uppercase"
                  style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
                />
              </div>

              <div className="sm:col-span-1">
                <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--v-text-muted)' }}>
                  {bi('Ngày lễ', 'Day')}
                </label>
                <input
                  type="number"
                  min={1}
                  max={31}
                  value={feastDay}
                  onChange={(e) => setFeastDay(e.target.value)}
                  className="w-full rounded-lg border px-3 py-2 text-sm tabular-nums"
                  style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--v-text-muted)' }}>
                  {bi('Tháng lễ', 'Month')}
                </label>
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={feastMonth}
                  onChange={(e) => setFeastMonth(e.target.value)}
                  className="w-full rounded-lg border px-3 py-2 text-sm tabular-nums"
                  style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--v-text-muted)' }}>
                  {bi('Năm sinh', 'Birth Year')}
                </label>
                <input
                  type="number"
                  value={birthYear}
                  onChange={(e) => setBirthYear(e.target.value)}
                  placeholder="1581"
                  className="w-full rounded-lg border px-3 py-2 text-sm tabular-nums"
                  style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--v-text-muted)' }}>
                  {bi('Năm mất', 'Death Year')}
                </label>
                <input
                  type="number"
                  value={deathYear}
                  onChange={(e) => setDeathYear(e.target.value)}
                  placeholder="1660"
                  className="w-full rounded-lg border px-3 py-2 text-sm tabular-nums"
                  style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--v-text-muted)' }}>
                  {bi('Năm tuyên phong', 'Canonization Year')}
                </label>
                <input
                  type="number"
                  value={canonizationYear}
                  onChange={(e) => setCanonizationYear(e.target.value)}
                  placeholder="1737"
                  className="w-full rounded-lg border px-3 py-2 text-sm tabular-nums"
                  style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
                />
              </div>

              <div className="sm:col-span-6">
                <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--v-text-muted)' }}>
                  {bi('Câu trích dẫn / Châm ngôn nổi bật', 'Famous Quote')} ({editLang.toUpperCase()})
                </label>
                <input
                  type="text"
                  value={famousQuote}
                  onChange={(e) => setFamousQuote(e.target.value)}
                  className="w-full rounded-lg border px-3 py-2 text-sm italic"
                  style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
                />
              </div>

              <div className="sm:col-span-6">
                <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--v-text-muted)' }}>
                  {bi('Tiểu sử ngắn (hiển thị trên thẻ Phụng Vụ & danh sách)', 'Short Summary Bio')} ({editLang.toUpperCase()})
                </label>
                <textarea
                  rows={2}
                  value={shortBio}
                  onChange={(e) => setShortBio(e.target.value)}
                  className="w-full rounded-lg border px-3 py-2 text-sm leading-relaxed"
                  style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
                />
              </div>

              <div className="sm:col-span-6">
                <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1.5" style={{ color: 'var(--v-text-muted)' }}>
                  {bi(
                    'Tiểu sử chi tiết (hỗ trợ định dạng đậm, nghiêng, màu chữ phụng vụ, căn lề, danh sách & trích dẫn)',
                    'Full Biography (supports rich text formatting, liturgical colors, alignment, lists & quotes)'
                  )}{' '}
                  ({editLang.toUpperCase()})
                </label>
                <LiturgicalRichTextEditor
                  value={fullBiography}
                  onChange={setFullBiography}
                  lang={lang}
                  ariaLabel={bi('Soạn thảo tiểu sử chi tiết', 'Full biography rich text editor')}
                  minHeightClass="min-h-[240px]"
                  placeholder={bi(
                    'Nhập tiểu sử chi tiết của vị Thánh / Chân phước. Có thể dùng thanh công cụ phía trên để căn đều, in đậm, tô màu phụng vụ hoặc tạo trích dẫn nổi bật...',
                    'Write the full biography. Use the toolbar above for alignment, emphasis, liturgical colors, lists, or quotes...'
                  )}
                />
              </div>

              {/* Synced Liturgical Classification (shared across Di Sản, Giờ Kinh & Sách Lễ) */}
              <div
                className="sm:col-span-6 rounded-xl border p-4 space-y-3"
                style={{
                  backgroundColor: 'var(--v-bg-secondary)',
                  borderColor: 'var(--v-border)',
                }}
              >
                <p className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--v-rubric)' }}>
                  {bi(
                    'Thiết lập Phụng Vụ đồng bộ 3 chiều (Di Sản ↔ Giờ Kinh Phụng Vụ ↔ Sách Lễ Vinh Sơn)',
                    '3-Way Synced Liturgical Classification (Heritage ↔ Hours ↔ Missal)'
                  )}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--v-text-muted)' }}>
                      {bi('Bậc lễ', 'Liturgical Rank')}
                    </label>
                    <select
                      value={liturgicalRankCode}
                      onChange={(e) => setLiturgicalRankCode(e.target.value)}
                      className="w-full rounded-lg border px-3 py-2 text-sm"
                      style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
                    >
                      {LITURGICAL_RANK_OPTIONS.map((opt) => (
                        <option key={opt.code} value={opt.code}>
                          {isVi ? opt.vi : opt.en}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--v-text-muted)' }}>
                      {bi('Màu áo lễ', 'Vestment Color')}
                    </label>
                    <select
                      value={liturgicalColor}
                      onChange={(e) => setLiturgicalColor(e.target.value as LiturgicalColor)}
                      className="w-full rounded-lg border px-3 py-2 text-sm"
                      style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
                    >
                      {LITURGICAL_COLOR_OPTIONS.map((opt) => (
                        <option key={opt.code} value={opt.code}>
                          {isVi ? opt.vi : opt.en}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--v-text-muted)' }}>
                      {bi('Phần Chung kế thừa', 'Common of Saints Fallback')}
                    </label>
                    <select
                      value={commonOfSaints}
                      onChange={(e) => setCommonOfSaints(e.target.value as CommonOfSaintsCode)}
                      className="w-full rounded-lg border px-3 py-2 text-sm"
                      style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
                    >
                      {COMMON_OF_SAINTS_OPTIONS.map(([code, label]) => (
                        <option key={code} value={code}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            </div>
            </>
            )}

            {/* TAB 2: Phần riêng Giờ Kinh Phụng Vụ */}
            {activeEditorTab === 'HOURS' && (
              <div data-testid="admin-saint-hours-panel" className="space-y-4">
                <div
                  className="rounded-xl border px-4 py-3 text-xs leading-relaxed"
                  style={{
                    backgroundColor: 'var(--v-bg-secondary)',
                    borderColor: 'var(--v-border)',
                    color: 'var(--v-text-muted)',
                  }}
                >
                  {bi(
                    `Các mục điền tại đây sẽ tự động đồng bộ vào ngày lễ ${String(feastDay).padStart(2, '0')}/${String(feastMonth).padStart(2, '0')} của Giờ Kinh Phụng Vụ. Các mục để trống sẽ tự động kế thừa từ ${COMMON_OF_SAINTS_LABEL_MAP[commonOfSaints]}.`,
                    `Fields entered here sync automatically to ${String(feastDay).padStart(2, '0')}/${String(feastMonth).padStart(2, '0')} in Liturgy of the Hours. Blank fields automatically inherit from ${COMMON_OF_SAINTS_LABEL_MAP[commonOfSaints]}.`
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--v-rubric)' }}>
                      {bi('Điệp ca Giáo đầu (Kinh Sáng / Kinh Sách)', 'Invitatory Antiphon')} ({editLang.toUpperCase()})
                    </label>
                    <input
                      type="text"
                      value={hrInvitatoryAntiphon}
                      onChange={(e) => setHrInvitatoryAntiphon(e.target.value)}
                      placeholder={bi('Vd: Hãy đến, ta cùng nhau thờ lạy Chúa...', 'e.g. Come, let us worship the Lord...')}
                      className="w-full rounded-lg border px-3 py-2 text-sm"
                      style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--v-rubric)' }}>
                      {bi('Điệp ca Benedictus (Kinh Sáng)', 'Benedictus Antiphon (Morning)')} ({editLang.toUpperCase()})
                    </label>
                    <textarea
                      rows={3}
                      value={hrMorningAntiphon}
                      onChange={(e) => setHrMorningAntiphon(e.target.value)}
                      className="w-full rounded-lg border px-3 py-2 text-sm leading-relaxed"
                      style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--v-rubric)' }}>
                      {bi('Điệp ca Magnificat (Kinh Chiều)', 'Magnificat Antiphon (Evening)')} ({editLang.toUpperCase()})
                    </label>
                    <textarea
                      rows={3}
                      value={hrEveningAntiphon}
                      onChange={(e) => setHrEveningAntiphon(e.target.value)}
                      className="w-full rounded-lg border px-3 py-2 text-sm leading-relaxed"
                      style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1.5" style={{ color: 'var(--v-rubric)' }}>
                      {bi('Thánh thi riêng (Kinh Sáng / Kinh Chiều)', 'Proper Hymn')} ({editLang.toUpperCase()})
                    </label>
                    <LiturgicalRichTextEditor
                      value={hrHymn}
                      onChange={setHrHymn}
                      lang={lang}
                      compact
                      showLiturgicalHelpers
                      minHeightClass="min-h-[130px]"
                      ariaLabel={bi('Soạn thảo Thánh thi riêng', 'Proper hymn editor')}
                    />
                  </div>

                  <div className="sm:col-span-2 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--v-rubric)' }}>
                        {bi('Bài đọc II — Kinh Sách', 'Office of Readings — Second Reading')} ({editLang.toUpperCase()})
                      </label>
                      <input
                        type="text"
                        value={hrReading2Citation}
                        onChange={(e) => setHrReading2Citation(e.target.value)}
                        placeholder={bi('Trích dẫn nguồn (vd: Trích thư Thánh Vinh Sơn...)', 'Source citation...')}
                        className="rounded-lg border px-2.5 py-1 text-xs min-w-[240px]"
                        style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
                      />
                    </div>
                    <LiturgicalRichTextEditor
                      value={hrReading2}
                      onChange={setHrReading2}
                      lang={lang}
                      compact
                      showLiturgicalHelpers
                      minHeightClass="min-h-[160px]"
                      ariaLabel={bi('Soạn thảo Bài đọc II Kinh Sách', 'Office of Readings second reading editor')}
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--v-rubric)' }}>
                      {bi('Xướng đáp II — Kinh Sách', 'Second Responsory')} ({editLang.toUpperCase()})
                    </label>
                    <textarea
                      rows={3}
                      value={hrResponsory2}
                      onChange={(e) => setHrResponsory2(e.target.value)}
                      className="w-full rounded-lg border px-3 py-2 text-sm leading-relaxed"
                      style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1.5" style={{ color: 'var(--v-rubric)' }}>
                      {bi('Lời cầu riêng (Kinh Sáng / Kinh Chiều)', 'Proper Intercessions')} ({editLang.toUpperCase()})
                    </label>
                    <LiturgicalRichTextEditor
                      value={hrIntercessions}
                      onChange={setHrIntercessions}
                      lang={lang}
                      compact
                      showLiturgicalHelpers
                      minHeightClass="min-h-[130px]"
                      ariaLabel={bi('Soạn thảo Lời cầu riêng', 'Proper intercessions editor')}
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1.5" style={{ color: 'var(--v-rubric)' }}>
                      {bi('Lời nguyện riêng Giờ Kinh', 'Proper Collect (Hours)')} ({editLang.toUpperCase()})
                    </label>
                    <LiturgicalRichTextEditor
                      value={hrCollect}
                      onChange={setHrCollect}
                      lang={lang}
                      compact
                      showLiturgicalHelpers
                      minHeightClass="min-h-[120px]"
                      ariaLabel={bi('Soạn thảo Lời nguyện riêng Giờ Kinh', 'Proper collect editor')}
                    />
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: Phần riêng Sách Lễ Vinh Sơn */}
            {activeEditorTab === 'MISSAL' && (
              <div data-testid="admin-saint-missal-panel" className="space-y-5">
                {/* Action Bar: Common of Saints 1-click fill + Reset */}
                <div
                  className="rounded-xl border p-4 flex flex-wrap items-center justify-between gap-3"
                  style={{
                    backgroundColor: 'var(--v-bg-secondary)',
                    borderColor: 'var(--v-border)',
                  }}
                >
                  <div className="space-y-0.5 max-w-xl">
                    <p className="text-xs font-semibold" style={{ color: 'var(--v-rubric)' }}>
                      {bi(
                        'Phần riêng Sách Lễ Vinh Sơn (Hỗ trợ định dạng chữ đỏ phụng vụ #991B1B)',
                        'Vincentian Missal Proper Texts (Supports liturgical crimson #991B1B)'
                      )}
                    </p>
                    <p className="text-xs" style={{ color: 'var(--v-text-muted)' }}>
                      {bi(
                        `Nếu để trống, hệ thống tự động ưu tiên Sách Lễ Vinh Sơn gốc hoặc kế thừa từ ${COMMON_OF_SAINTS_LABEL_MAP[commonOfSaints]}.`,
                        `If left blank, the Missal automatically uses the official printed Missal or inherits from ${COMMON_OF_SAINTS_LABEL_MAP[commonOfSaints]}.`
                      )}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      data-testid="admin-fill-missal-common-btn"
                      onClick={handleFillMissalFromCommon}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold min-h-[38px]"
                      style={{
                        backgroundColor: 'var(--v-accent)',
                        color: 'var(--v-accent-contrast)',
                      }}
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{bi('Nạp mẫu từ Phần Chung', 'Load Common Template')}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleClearCustomMissal}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium min-h-[38px]"
                      style={{
                        backgroundColor: 'var(--v-bg-elevated)',
                        borderColor: 'var(--v-border)',
                        color: 'var(--v-text-muted)',
                      }}
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>{bi('Về mặc định', 'Revert Default')}</span>
                    </button>
                  </div>
                </div>

                {/* 1. Ca nhập lễ */}
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--v-rubric)' }}>
                      {bi('Ca nhập lễ', 'Entrance Antiphon')} ({editLang.toUpperCase()})
                    </label>
                    <input
                      type="text"
                      value={msEntranceCitation}
                      onChange={(e) => setMsEntranceCitation(e.target.value)}
                      placeholder={bi('Trích dẫn (vd: Lc 4, 18)', 'Citation (e.g. Lk 4:18)')}
                      className="rounded-lg border px-2.5 py-1 text-xs min-w-[200px]"
                      style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
                    />
                  </div>
                  <LiturgicalRichTextEditor
                    value={msEntrance}
                    onChange={setMsEntrance}
                    lang={lang}
                    compact
                    showLiturgicalHelpers
                    minHeightClass="min-h-[90px]"
                    ariaLabel={bi('Ca nhập lễ', 'Entrance Antiphon')}
                  />
                </div>

                {/* 2. Lời nguyện nhập lễ */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--v-rubric)' }}>
                    {bi('Lời nguyện nhập lễ', 'Collect')} ({editLang.toUpperCase()})
                  </label>
                  <LiturgicalRichTextEditor
                    value={msCollect}
                    onChange={setMsCollect}
                    lang={lang}
                    compact
                    showLiturgicalHelpers
                    minHeightClass="min-h-[110px]"
                    ariaLabel={bi('Lời nguyện nhập lễ', 'Collect')}
                  />
                </div>

                {/* 3. Bài đọc I */}
                <div className="space-y-2 pt-3 border-t" style={{ borderColor: 'var(--v-border)' }}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--v-rubric)' }}>
                      {bi('Bài đọc I', 'First Reading')} ({editLang.toUpperCase()})
                    </label>
                    <input
                      type="text"
                      value={msReading1Citation}
                      onChange={(e) => setMsReading1Citation(e.target.value)}
                      placeholder={bi('Trích dẫn (vd: 1 Cr 1, 26-31)', 'Citation')}
                      className="rounded-lg border px-2.5 py-1 text-xs min-w-[200px]"
                      style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
                    />
                  </div>
                  <input
                    type="text"
                    value={msReading1Intro}
                    onChange={(e) => setMsReading1Intro(e.target.value)}
                    placeholder={bi('Lời dẫn bài đọc (vd: Bài trích thư thứ nhất của thánh Phaolô...)', 'Reading introduction...')}
                    className="w-full rounded-lg border px-3 py-1.5 text-xs italic"
                    style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
                  />
                  <LiturgicalRichTextEditor
                    value={msReading1}
                    onChange={setMsReading1}
                    lang={lang}
                    compact
                    showLiturgicalHelpers
                    minHeightClass="min-h-[150px]"
                    ariaLabel={bi('Bài đọc I', 'First Reading')}
                  />
                </div>

                {/* 4. Đáp ca */}
                <div className="space-y-2 pt-3 border-t" style={{ borderColor: 'var(--v-border)' }}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--v-rubric)' }}>
                      {bi('Đáp ca', 'Responsorial Psalm')} ({editLang.toUpperCase()})
                    </label>
                    <input
                      type="text"
                      value={msPsalmCitation}
                      onChange={(e) => setMsPsalmCitation(e.target.value)}
                      placeholder={bi('Trích dẫn (vd: Tv 111, 1-9)', 'Psalm citation')}
                      className="rounded-lg border px-2.5 py-1 text-xs min-w-[200px]"
                      style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
                    />
                  </div>
                  <input
                    type="text"
                    value={msPsalmResponse}
                    onChange={(e) => setMsPsalmResponse(e.target.value)}
                    placeholder={bi('Câu đáp (Đ.): Phúc thay người kính sợ Chúa Trời.', 'Psalm Response (R.)...')}
                    className="w-full rounded-lg border px-3 py-1.5 text-xs font-medium"
                    style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
                  />
                  <LiturgicalRichTextEditor
                    value={msPsalm}
                    onChange={setMsPsalm}
                    lang={lang}
                    compact
                    showLiturgicalHelpers
                    minHeightClass="min-h-[140px]"
                    ariaLabel={bi('Các khổ Đáp ca', 'Responsorial Psalm stanzas')}
                  />
                </div>

                {/* 5. Bài đọc II (tùy chọn) */}
                <div className="space-y-2 pt-3 border-t" style={{ borderColor: 'var(--v-border)' }}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--v-rubric)' }}>
                      {bi('Bài đọc II (Tùy chọn — Lễ Trọng / Lễ Kính)', 'Second Reading (Optional)')} ({editLang.toUpperCase()})
                    </label>
                    <input
                      type="text"
                      value={msReading2Citation}
                      onChange={(e) => setMsReading2Citation(e.target.value)}
                      placeholder={bi('Trích dẫn Bài đọc II', 'Citation')}
                      className="rounded-lg border px-2.5 py-1 text-xs min-w-[200px]"
                      style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
                    />
                  </div>
                  <input
                    type="text"
                    value={msReading2Intro}
                    onChange={(e) => setMsReading2Intro(e.target.value)}
                    placeholder={bi('Lời dẫn Bài đọc II (để trống nếu ngày lễ chỉ có 1 bài đọc)', 'Second reading intro (optional)')}
                    className="w-full rounded-lg border px-3 py-1.5 text-xs italic"
                    style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
                  />
                  <LiturgicalRichTextEditor
                    value={msReading2}
                    onChange={setMsReading2}
                    lang={lang}
                    compact
                    showLiturgicalHelpers
                    minHeightClass="min-h-[110px]"
                    ariaLabel={bi('Bài đọc II', 'Second Reading')}
                  />
                </div>

                {/* 6. Tung hô Tin Mừng */}
                <div className="space-y-2 pt-3 border-t" style={{ borderColor: 'var(--v-border)' }}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--v-rubric)' }}>
                      {bi('Tung hô Tin Mừng', 'Gospel Acclamation')} ({editLang.toUpperCase()})
                    </label>
                    <input
                      type="text"
                      value={msAcclamationCitation}
                      onChange={(e) => setMsAcclamationCitation(e.target.value)}
                      placeholder={bi('Trích dẫn (vd: Lc 4, 18)', 'Citation')}
                      className="rounded-lg border px-2.5 py-1 text-xs min-w-[200px]"
                      style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
                    />
                  </div>
                  <LiturgicalRichTextEditor
                    value={msAcclamation}
                    onChange={setMsAcclamation}
                    lang={lang}
                    compact
                    showLiturgicalHelpers
                    minHeightClass="min-h-[85px]"
                    ariaLabel={bi('Tung hô Tin Mừng', 'Gospel Acclamation')}
                  />
                </div>

                {/* 7. Bài Tin Mừng */}
                <div className="space-y-2 pt-3 border-t" style={{ borderColor: 'var(--v-border)' }}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--v-rubric)' }}>
                      {bi('Bài Tin Mừng', 'Gospel')} ({editLang.toUpperCase()})
                    </label>
                    <input
                      type="text"
                      value={msGospelCitation}
                      onChange={(e) => setMsGospelCitation(e.target.value)}
                      placeholder={bi('Trích dẫn (vd: Mt 9, 35-38)', 'Citation')}
                      className="rounded-lg border px-2.5 py-1 text-xs min-w-[200px]"
                      style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
                    />
                  </div>
                  <input
                    type="text"
                    value={msGospelIntro}
                    onChange={(e) => setMsGospelIntro(e.target.value)}
                    placeholder={bi('Tin Mừng Chúa Giêsu Kitô theo thánh...', 'A reading from the holy Gospel according to...')}
                    className="w-full rounded-lg border px-3 py-1.5 text-xs italic"
                    style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
                  />
                  <LiturgicalRichTextEditor
                    value={msGospel}
                    onChange={setMsGospel}
                    lang={lang}
                    compact
                    showLiturgicalHelpers
                    minHeightClass="min-h-[160px]"
                    ariaLabel={bi('Bài Tin Mừng', 'Gospel')}
                  />
                </div>

                {/* 8. Lời nguyện tiến lễ */}
                <div className="space-y-1.5 pt-3 border-t" style={{ borderColor: 'var(--v-border)' }}>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--v-rubric)' }}>
                    {bi('Lời nguyện tiến lễ', 'Prayer over the Offerings')} ({editLang.toUpperCase()})
                  </label>
                  <LiturgicalRichTextEditor
                    value={msOfferings}
                    onChange={setMsOfferings}
                    lang={lang}
                    compact
                    showLiturgicalHelpers
                    minHeightClass="min-h-[100px]"
                    ariaLabel={bi('Lời nguyện tiến lễ', 'Prayer over the Offerings')}
                  />
                </div>

                {/* 9. Kinh Tiền Tụng (tùy chọn) */}
                <div className="space-y-2 pt-3 border-t" style={{ borderColor: 'var(--v-border)' }}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--v-rubric)' }}>
                      {bi('Kinh Tiền Tụng riêng (Tùy chọn)', 'Proper Preface (Optional)')} ({editLang.toUpperCase()})
                    </label>
                    <input
                      type="text"
                      value={msPrefaceTitle}
                      onChange={(e) => setMsPrefaceTitle(e.target.value)}
                      placeholder={bi('Tiêu đề Kinh Tiền Tụng...', 'Preface title...')}
                      className="rounded-lg border px-2.5 py-1 text-xs min-w-[220px]"
                      style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
                    />
                  </div>
                  <LiturgicalRichTextEditor
                    value={msPreface}
                    onChange={setMsPreface}
                    lang={lang}
                    compact
                    showLiturgicalHelpers
                    minHeightClass="min-h-[110px]"
                    ariaLabel={bi('Kinh Tiền Tụng', 'Proper Preface')}
                  />
                </div>

                {/* 10. Ca hiệp lễ */}
                <div className="space-y-1.5 pt-3 border-t" style={{ borderColor: 'var(--v-border)' }}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--v-rubric)' }}>
                      {bi('Ca hiệp lễ', 'Communion Antiphon')} ({editLang.toUpperCase()})
                    </label>
                    <input
                      type="text"
                      value={msCommunionCitation}
                      onChange={(e) => setMsCommunionCitation(e.target.value)}
                      placeholder={bi('Trích dẫn (vd: Tv 106, 8-9)', 'Citation')}
                      className="rounded-lg border px-2.5 py-1 text-xs min-w-[200px]"
                      style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
                    />
                  </div>
                  <LiturgicalRichTextEditor
                    value={msCommunion}
                    onChange={setMsCommunion}
                    lang={lang}
                    compact
                    showLiturgicalHelpers
                    minHeightClass="min-h-[90px]"
                    ariaLabel={bi('Ca hiệp lễ', 'Communion Antiphon')}
                  />
                </div>

                {/* 11. Lời nguyện hiệp lễ */}
                <div className="space-y-1.5 pt-3 border-t" style={{ borderColor: 'var(--v-border)' }}>
                  <label className="block text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--v-rubric)' }}>
                    {bi('Lời nguyện hiệp lễ', 'Prayer after Communion')} ({editLang.toUpperCase()})
                  </label>
                  <LiturgicalRichTextEditor
                    value={msAfterCommunion}
                    onChange={setMsAfterCommunion}
                    lang={lang}
                    compact
                    showLiturgicalHelpers
                    minHeightClass="min-h-[100px]"
                    ariaLabel={bi('Lời nguyện hiệp lễ', 'Prayer after Communion')}
                  />
                </div>
              </div>
            )}

            {/* Save & Cloud Sync Footer */}
            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t" style={{ borderColor: 'var(--v-border)' }}>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border text-sm font-semibold min-h-[42px]"
                style={{
                  backgroundColor: 'var(--v-bg-secondary)',
                  borderColor: 'var(--v-border)',
                  color: 'var(--v-text-primary)',
                }}
              >
                <Save className="w-4 h-4" />
                <span>{bi('Lưu & Đồng bộ 3 chiều', 'Save & 3-Way Sync')}</span>
              </button>

              <button
                type="button"
                disabled={isCloudSyncing}
                onClick={() => void handleSaveAndSyncCloud()}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold min-h-[42px] disabled:opacity-60"
                style={{
                  backgroundColor: 'var(--v-accent)',
                  color: 'var(--v-accent-contrast)',
                }}
              >
                <CloudUpload className="w-4 h-4" />
                <span>
                  {isCloudSyncing
                    ? bi('Đang đồng bộ Cloud...', 'Syncing Cloud...')
                    : bi('Lưu & Xuất bản Firestore Cloud', 'Save & Publish to Cloud')}
                </span>
              </button>
            </div>
          </form>
        ) : null}
      </div>

      {selected && (
        <TwoStepDeleteModal
          open={deleteModalOpen}
          itemLabel={selected.translations.vi?.fullName || selected.translations.en?.fullName || selected.id}
          description={bi(
            'Xóa vĩnh viễn hồ sơ Thánh / Chân phước này trên cả 3 phân hệ: Di Sản, Lịch Giờ Kinh Phụng Vụ và Sách Lễ Vinh Sơn (IndexedDB & Firestore Cloud).',
            'Permanently delete this Saint / Blessed across all 3 modules: Heritage, Liturgy of the Hours, and Vincentian Missal (IndexedDB & Firestore Cloud).'
          )}
          lang={lang}
          onCancel={() => setDeleteModalOpen(false)}
          onConfirmDelete={() => void handleConfirmDeleteSaint()}
        />
      )}
    </section>
  );
}
