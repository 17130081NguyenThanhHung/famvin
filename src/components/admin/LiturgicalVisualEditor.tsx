import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Clock,
  CloudUpload,
  Eye,
  EyeOff,
  FolderCog,
  Moon,
  PanelRightClose,
  PanelRightOpen,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Sun,
  Trash2,
  Type,
  Wand2,
} from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import {
  deleteEditorDraft,
  loadEditorDraft,
  saveEditorDraft,
} from '../../lib/offline-db';
import { HOUR_LABELS, pickLocalized } from '../../lib/i18n';
import {
  blocksToEditorText,
  buildPsalterHourKey,
  cleanRawPdfText,
  hourSectionsToEditorText,
  parseEditorTextToBlocks,
  smartFormatLiturgicalHour,
} from '../../services/liturgical-smart-formatter';
import type { HourSectionItem, LiturgicalHourType, LiturgicalSeasonCode } from '../../types/liturgy';
import type { PrayerCategory, VincentianPrayerItem } from '../../types/heritage';
import { StructuredLiturgyRenderer } from '../liturgy/StructuredLiturgyRenderer';
import {
  isScriptureReadingTitle,
  normalizeHourSectionItemReadings,
  realignHourSectionItemAntiphons,
  resolveClosingAntiphonForSection,
} from '../../lib/liturgy-block-format';
import { LiturgicalRichTextEditor } from './LiturgicalRichTextEditor';
import { AdminFilterStatusStrip, AdminKeywordSearchInput } from './AdminKeywordSearchInput';
import { TwoStepDeleteModal } from './TwoStepDeleteModal';
import { PrayerCategoriesManagerModal } from './PrayerCategoriesManagerModal';
import { makeHourDeletionId, removeDeletedIds } from '../../services/cms-persistence';
import {
  DEFAULT_PRAYER_CATEGORIES,
  UNCATEGORIZED_PRAYER_CATEGORY_ID,
  countPrayersInCategory,
  getDynamicPrayerCategoryLabel,
  makePrayerCategoryDeletionId,
  reorderPrayerCategoryInList,
  resolvePrayerCategoryId,
  sortPrayerCategories,
  upsertPrayerCategoryInList,
  type UpsertPrayerCategoryInput,
} from '../../services/prayer-categories';
import {
  filterAndSortAdminPrayers,
  scoreKeywordFields,
  tokenizeKeywordQuery,
  type AdminPrayerSortMode,
} from '../../services/admin-advanced-filter';

interface LiturgicalVisualEditorProps {
  mode: 'HOURS' | 'PRAYERS';
  lang: string;
  onNotify: (msg: string) => void;
}

const EDITOR_LANGUAGES: { code: string; label: string }[] = [
  { code: 'vi', label: 'Tiếng Việt' },
  { code: 'en', label: 'English' },
  { code: 'la', label: 'Latin' },
  { code: 'fr', label: 'Français' },
  { code: 'es', label: 'Español' },
  { code: 'it', label: 'Italiano' },
];

const WEEKDAYS_VI = [
  { value: 0, vi: 'Chúa Nhật', en: 'Sunday' },
  { value: 1, vi: 'Thứ Hai', en: 'Monday' },
  { value: 2, vi: 'Thứ Ba', en: 'Tuesday' },
  { value: 3, vi: 'Thứ Tư', en: 'Wednesday' },
  { value: 4, vi: 'Thứ Năm', en: 'Thursday' },
  { value: 5, vi: 'Thứ Sáu', en: 'Friday' },
  { value: 6, vi: 'Thứ Bảy', en: 'Saturday' },
];

const SEASONS: { code: LiturgicalSeasonCode; vi: string; en: string }[] = [
  { code: 'ORDINARY_1', vi: 'Mùa Thường Niên', en: 'Ordinary Time' },
  { code: 'ADVENT', vi: 'Mùa Vọng', en: 'Advent' },
  { code: 'CHRISTMAS', vi: 'Mùa Giáng Sinh', en: 'Christmas' },
  { code: 'LENT', vi: 'Mùa Chay', en: 'Lent' },
  { code: 'TRIDUUM', vi: 'Tam Nhật Thánh', en: 'Paschal Triduum' },
  { code: 'EASTER', vi: 'Mùa Phục Sinh', en: 'Easter Season' },
];

const HOUR_OPTIONS: LiturgicalHourType[] = [
  'OFFICE_OF_READINGS',
  'MORNING_PRAYER',
  'MIDDAY_TERCE',
  'MIDDAY_SEXT',
  'MIDDAY_NONE',
  'EVENING_PRAYER_1',
  'EVENING_PRAYER_2',
  'NIGHT_PRAYER',
];

interface WorkingHourDraft {
  targetType: 'PSALTER' | 'CELEBRATION';
  psalterWeek: 1 | 2 | 3 | 4;
  dayOfWeek: number;
  season: LiturgicalSeasonCode;
  celebrationSlug: string;
  hourType: LiturgicalHourType;
  bodyByLang: Record<string, string>;
}

interface WorkingPrayerDraft {
  prayerId: string | null; // null = creating new prayer
  slug: string;
  category: PrayerCategory | null;
  titleByLang: Record<string, string>;
  rubricByLang: Record<string, string>;
  bodyByLang: Record<string, string>;
}

const PREVIEW_THEMES = {
  parchment: {
    '--v-bg-primary': '#FBF9F5',
    '--v-bg-secondary': '#F2ECE1',
    '--v-bg-elevated': '#FFFFFF',
    '--v-text-primary': '#1f1d1a',
    '--v-text-muted': '#57534E',
    '--v-rubric': '#8b1e24',
    '--v-border': '#E5DDD0',
  } as React.CSSProperties,
  softDark: {
    '--v-bg-primary': '#18181B',
    '--v-bg-secondary': '#27272A',
    '--v-bg-elevated': '#1F1F23',
    '--v-text-primary': '#F4F4F5',
    '--v-text-muted': '#A1A1AA',
    '--v-rubric': '#FB7185',
    '--v-border': '#3F3F46',
  } as React.CSSProperties,
};

function slugifyTitle(input: string): string {
  return (
    input
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/gi, 'd')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 64) || `kinh-${Date.now()}`
  );
}

export function LiturgicalVisualEditor({
  mode,
  lang,
  onNotify,
}: LiturgicalVisualEditorProps) {
  const {
    cms,
    updateCms,
    deleteCmsEntity,
    deleteCmsHour,
    deleteCmsPrayerCategory,
    publishCmsToCloud,
    cloudSyncStatus,
  } = useAppData();
  const isVi = lang === 'vi';
  const bi = (vi: string, en: string) => (isVi ? vi : en);

  const dynamicPrayerCategories = useMemo(
    () => sortPrayerCategories(cms.prayerCategories ?? DEFAULT_PRAYER_CATEGORIES),
    [cms.prayerCategories]
  );

  const [editLang, setEditLang] = useState<string>('vi');
  const [previewSurface, setPreviewSurface] = useState<'parchment' | 'softDark'>('parchment');
  const [previewShowRubrics, setPreviewShowRubrics] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [smartPasteOpen, setSmartPasteOpen] = useState<boolean>(false);
  const [rawPasteBuffer, setRawPasteBuffer] = useState<string>('');
  const [deleteModalOpen, setDeleteModalOpen] = useState<boolean>(false);
  const [categoryManagerOpen, setCategoryManagerOpen] = useState<boolean>(false);
  const [mobilePane, setMobilePane] = useState<'EDIT' | 'PREVIEW'>('EDIT');
  const [tabletPreviewCollapsed, setTabletPreviewCollapsed] = useState<boolean>(false);

  // Auto-draft state (IndexedDB every 5s)
  const [lastDraftSavedAt, setLastDraftSavedAt] = useState<string | null>(null);
  const [restoredDraftBanner, setRestoredDraftBanner] = useState<string | null>(null);
  const [isDirty, setIsDirty] = useState<boolean>(false);

  // Working state for HOURS mode
  const [hourDraft, setHourDraft] = useState<WorkingHourDraft>(() => {
    const defaultSections = cms.hoursContent['DEFAULT_PSALTER']?.MORNING_PRAYER ?? [];
    return {
      targetType: 'CELEBRATION',
      psalterWeek: 1,
      dayOfWeek: 0,
      season: 'ORDINARY_1',
      celebrationSlug: 'DEFAULT_PSALTER',
      hourType: 'MORNING_PRAYER',
      bodyByLang: {
        vi: hourSectionsToEditorText(defaultSections, 'vi'),
        en: hourSectionsToEditorText(defaultSections, 'en'),
        la: hourSectionsToEditorText(defaultSections, 'la'),
      },
    };
  });

  // Working state for PRAYERS mode
  const [prayerDraft, setPrayerDraft] = useState<WorkingPrayerDraft>(() => {
    const first = cms.prayers[0];
    const firstDefaultCat = dynamicPrayerCategories[0]?.id ?? null;
    if (!first) {
      return {
        prayerId: null,
        slug: '',
        category: firstDefaultCat,
        titleByLang: { vi: '', en: '', la: '' },
        rubricByLang: { vi: '', en: '', la: '' },
        bodyByLang: { vi: '', en: '', la: '' },
      };
    }
    return {
      prayerId: first.id,
      slug: first.slug,
      category: resolvePrayerCategoryId(first, dynamicPrayerCategories),
      titleByLang: {
        vi: first.translations.vi?.title ?? '',
        en: first.translations.en?.title ?? '',
        la: first.translations.la?.title ?? '',
      },
      rubricByLang: {
        vi: first.translations.vi?.rubricInstruction ?? '',
        en: first.translations.en?.rubricInstruction ?? '',
        la: first.translations.la?.rubricInstruction ?? '',
      },
      bodyByLang: {
        vi: blocksToEditorText(first.translations.vi?.blocks ?? []),
        en: blocksToEditorText(first.translations.en?.blocks ?? []),
        la: blocksToEditorText(first.translations.la?.blocks ?? []),
      },
    };
  });

  const activeHourKey = useMemo(() => {
    if (hourDraft.targetType === 'PSALTER') {
      return buildPsalterHourKey({
        psalterWeek: hourDraft.psalterWeek,
        dayOfWeek: hourDraft.dayOfWeek,
        season: hourDraft.season,
      });
    }
    return hourDraft.celebrationSlug;
  }, [hourDraft.targetType, hourDraft.psalterWeek, hourDraft.dayOfWeek, hourDraft.season, hourDraft.celebrationSlug]);

  const draftKey =
    mode === 'HOURS'
      ? `draft_hour_${activeHourKey}_${hourDraft.hourType}`
      : `draft_prayer_${prayerDraft.prayerId ?? 'new'}`;

  // Restore draft from IndexedDB on mount / key switch
  useEffect(() => {
    let active = true;
    loadEditorDraft<WorkingHourDraft | WorkingPrayerDraft>(draftKey).then((saved) => {
      if (!active || !saved) {
        setRestoredDraftBanner(null);
        return;
      }
      if (mode === 'HOURS') {
        setHourDraft(saved.payload as WorkingHourDraft);
      } else {
        setPrayerDraft(saved.payload as WorkingPrayerDraft);
      }
      const timeStr = new Date(saved.updatedAt).toLocaleTimeString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
      setRestoredDraftBanner(timeStr);
    });
    return () => {
      active = false;
    };
  }, [draftKey, mode]);

  // Auto-save working draft to IndexedDB every 5 seconds while dirty
  const latestPayloadRef = useRef<WorkingHourDraft | WorkingPrayerDraft>(
    mode === 'HOURS' ? hourDraft : prayerDraft
  );
  latestPayloadRef.current = mode === 'HOURS' ? hourDraft : prayerDraft;

  useEffect(() => {
    if (!isDirty) return;
    const interval = window.setInterval(() => {
      void saveEditorDraft(draftKey, latestPayloadRef.current).then((savedIso) => {
        if (savedIso) {
          setLastDraftSavedAt(
            new Date(savedIso).toLocaleTimeString('vi-VN', {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            })
          );
        }
      });
    }, 5000);
    return () => window.clearInterval(interval);
  }, [draftKey, isDirty]);

  // Language tabs: Vietnamese, English, Latin + any extra CMS languages
  const languageTabs = useMemo(() => {
    const map = new Map<string, string>();
    for (const base of EDITOR_LANGUAGES) {
      map.set(base.code, base.label);
    }
    for (const l of cms.languages) {
      if (l.isActive && !map.has(l.code)) {
        map.set(l.code, l.nativeName);
      }
    }
    return Array.from(map.entries()).map(([code, label]) => ({ code, label }));
  }, [cms.languages]);

  const [prayerCategoryFilter, setPrayerCategoryFilter] = useState<PrayerCategory | 'ALL'>('ALL');
  const [prayerSortBy, setPrayerSortBy] = useState<AdminPrayerSortMode>('DEFAULT');

  // Quick search items (Hours entries or Prayers) using Vietnamese diacritic-insensitive multi-token matching
  const existingHourKeys = useMemo(() => {
    const keys = Object.keys(cms.hoursContent);
    const tokens = tokenizeKeywordQuery(searchQuery);
    return keys
      .map((slug) => {
        const cel = cms.celebrations.find((c) => c.slug === slug);
        const title =
          slug === 'DEFAULT_PSALTER'
            ? bi('Thánh Vịnh Mặc Định (DEFAULT_PSALTER)', 'Default Psalter (DEFAULT_PSALTER)')
            : pickLocalized(cel?.translations, lang)?.title ?? slug;
        const hours = Object.keys(cms.hoursContent[slug] ?? {}) as LiturgicalHourType[];
        return { slug, title, hours };
      })
      .filter((item) => {
        if (tokens.length === 0) return true;
        return (
          scoreKeywordFields(
            [
              { text: item.title, weight: 10 },
              { text: item.slug, weight: 6 },
            ],
            tokens
          ) > 0
        );
      });
  }, [cms.hoursContent, cms.celebrations, lang, searchQuery, isVi]);

  const uncategorizedPrayersCount = useMemo(
    () =>
      countPrayersInCategory(
        cms.prayers,
        UNCATEGORIZED_PRAYER_CATEGORY_ID,
        dynamicPrayerCategories
      ),
    [cms.prayers, dynamicPrayerCategories]
  );

  // If the active category filter was deleted or uncategorized count dropped to 0, reset cleanly to ALL
  useEffect(() => {
    if (prayerCategoryFilter === 'ALL') return;
    if (prayerCategoryFilter === UNCATEGORIZED_PRAYER_CATEGORY_ID) {
      if (uncategorizedPrayersCount === 0) setPrayerCategoryFilter('ALL');
      return;
    }
    if (!dynamicPrayerCategories.some((c) => c.id === prayerCategoryFilter)) {
      setPrayerCategoryFilter('ALL');
    }
  }, [prayerCategoryFilter, dynamicPrayerCategories, uncategorizedPrayersCount]);

  const filteredPrayers = useMemo(
    () =>
      filterAndSortAdminPrayers(cms.prayers, {
        query: searchQuery,
        category: prayerCategoryFilter,
        categories: dynamicPrayerCategories,
        sortBy: prayerSortBy,
      }),
    [cms.prayers, searchQuery, prayerCategoryFilter, dynamicPrayerCategories, prayerSortBy]
  );

  const hasActivePrayerFilters =
    searchQuery.trim().length > 0 || prayerCategoryFilter !== 'ALL';
  const handleResetPrayerFilters = () => {
    setSearchQuery('');
    setPrayerCategoryFilter('ALL');
  };

  const handleUpsertPrayerCategory = (input: UpsertPrayerCategoryInput) => {
    const { nextCategories, record, isNew } = upsertPrayerCategoryInList(
      dynamicPrayerCategories,
      input
    );
    updateCms((prev) => ({
      ...prev,
      deletedIds: removeDeletedIds(prev.deletedIds, [
        record.id,
        makePrayerCategoryDeletionId(record.id),
      ]),
      prayerCategories: nextCategories,
    }));
    const displayName = record.translations.vi?.name ?? record.translations.en?.name ?? record.slug;
    onNotify(
      isNew
        ? bi(
            `Đã thêm danh mục mới “${displayName}” (/kinh-nguyen/${record.slug}). Nhấn "Xuất bản Cloud" để đồng bộ.`,
            `Added category “${displayName}” (/kinh-nguyen/${record.slug}). Publish to Cloud to sync.`
          )
        : bi(
            `Đã cập nhật danh mục “${displayName}”. Toàn bộ bài kinh thuộc danh mục đã tự động cập nhật tên mới.`,
            `Updated category “${displayName}”. Linked prayers now reflect the updated name.`
          )
    );
  };

  const handleReorderPrayerCategory = (categoryId: string, direction: 'UP' | 'DOWN') => {
    const nextCategories = reorderPrayerCategoryInList(
      dynamicPrayerCategories,
      categoryId,
      direction
    );
    updateCms((prev) => ({
      ...prev,
      prayerCategories: nextCategories,
    }));
  };

  const handleDeletePrayerCategory = async (categoryId: string) => {
    const label = getDynamicPrayerCategoryLabel(
      categoryId,
      dynamicPrayerCategories,
      lang,
      'ADMIN'
    );
    const result = await deleteCmsPrayerCategory(categoryId);
    if (prayerCategoryFilter === categoryId) {
      setPrayerCategoryFilter(
        result.reassignedCount > 0 ? UNCATEGORIZED_PRAYER_CATEGORY_ID : 'ALL'
      );
    }
    if (prayerDraft.category === categoryId) {
      setPrayerDraft((prev) => ({ ...prev, category: null }));
    }
    onNotify(
      result.reassignedCount > 0
        ? bi(
            `Đã xóa danh mục “${label}”. ${result.reassignedCount} bài kinh được giữ nguyên nội dung và chuyển sang mục “Chưa phân loại”.`,
            `Deleted category “${label}”. ${result.reassignedCount} prayer(s) were preserved and moved to “Uncategorized”.`
          )
        : bi(
            `Đã xóa danh mục “${label}” khỏi Kho Kinh Nguyện.`,
            `Deleted category “${label}” from the Prayer Treasury.`
          )
    );
  };

  const loadHourFromCms = (slug: string, hourType: LiturgicalHourType, targetType: 'PSALTER' | 'CELEBRATION') => {
    const sections = cms.hoursContent[slug]?.[hourType] ?? [];
    const bodyByLang: Record<string, string> = {};
    for (const tab of languageTabs) {
      bodyByLang[tab.code] = hourSectionsToEditorText(sections, tab.code);
    }
    setHourDraft((prev) => ({
      ...prev,
      targetType,
      celebrationSlug: targetType === 'CELEBRATION' ? slug : prev.celebrationSlug,
      hourType,
      bodyByLang,
    }));
    setIsDirty(false);
    setRestoredDraftBanner(null);
  };

  const loadPrayerFromCms = (prayer: VincentianPrayerItem) => {
    const titleByLang: Record<string, string> = {};
    const rubricByLang: Record<string, string> = {};
    const bodyByLang: Record<string, string> = {};
    for (const tab of languageTabs) {
      titleByLang[tab.code] = prayer.translations[tab.code]?.title ?? '';
      rubricByLang[tab.code] = prayer.translations[tab.code]?.rubricInstruction ?? '';
      bodyByLang[tab.code] = blocksToEditorText(prayer.translations[tab.code]?.blocks ?? []);
    }
    setPrayerDraft({
      prayerId: prayer.id,
      slug: prayer.slug,
      category: resolvePrayerCategoryId(prayer, dynamicPrayerCategories),
      titleByLang,
      rubricByLang,
      bodyByLang,
    });
    setIsDirty(false);
    setRestoredDraftBanner(null);
  };

  const handleStartNewPrayer = () => {
    const initialCat =
      prayerCategoryFilter !== 'ALL' &&
      prayerCategoryFilter !== UNCATEGORIZED_PRAYER_CATEGORY_ID &&
      dynamicPrayerCategories.some((c) => c.id === prayerCategoryFilter)
        ? prayerCategoryFilter
        : dynamicPrayerCategories[0]?.id ?? null;
    setPrayerDraft({
      prayerId: null,
      slug: '',
      category: initialCat,
      titleByLang: { vi: '', en: '', la: '' },
      rubricByLang: { vi: '', en: '', la: '' },
      bodyByLang: { vi: '', en: '', la: '' },
    });
    setIsDirty(false);
    setRestoredDraftBanner(null);
  };

  const currentBodyText =
    mode === 'HOURS'
      ? hourDraft.bodyByLang[editLang] ?? ''
      : prayerDraft.bodyByLang[editLang] ?? '';

  const setCurrentBodyText = (nextVal: string) => {
    setIsDirty(true);
    if (mode === 'HOURS') {
      setHourDraft((prev) => ({
        ...prev,
        bodyByLang: { ...prev.bodyByLang, [editLang]: nextVal },
      }));
    } else {
      setPrayerDraft((prev) => ({
        ...prev,
        bodyByLang: { ...prev.bodyByLang, [editLang]: nextVal },
      }));
    }
  };

  const handleApplySmartPaste = () => {
    if (!rawPasteBuffer.trim()) return;
    if (mode === 'HOURS') {
      const formatted = smartFormatLiturgicalHour(rawPasteBuffer, editLang);
      const humanReadable = hourSectionsToEditorText(formatted.sections, editLang);
      setCurrentBodyText(humanReadable || formatted.cleanedText);
      onNotify(
        bi(
          `Đã tự động chuẩn hóa Giờ Kinh: nhận diện ${formatted.detectedSectionCount} phần kinh và ${formatted.detectedRubricCount} chỉ dẫn chữ đỏ.`,
          `Auto-formatted Hour: detected ${formatted.detectedSectionCount} sections and ${formatted.detectedRubricCount} rubrics.`
        )
      );
    } else {
      const cleaned = cleanRawPdfText(rawPasteBuffer);
      const parsedBlocks = parseEditorTextToBlocks(cleaned);
      const humanReadable = blocksToEditorText(parsedBlocks);
      setCurrentBodyText(humanReadable || cleaned);
      const rubricCount = parsedBlocks.filter(
        (b) => b.type === 'rubric' || b.type === 'response'
      ).length;
      onNotify(
        bi(
          `Đã chuẩn hóa bài kinh từ PDF: tách ${parsedBlocks.length} đoạn và đánh dấu ${rubricCount} chỉ dẫn chữ đỏ.`,
          `Formatted prayer from PDF: structured ${parsedBlocks.length} blocks and ${rubricCount} rubrics.`
        )
      );
    }
    setRawPasteBuffer('');
    setSmartPasteOpen(false);
  };

  // Live preview computed sections / blocks
  const liveHourSections: HourSectionItem[] = useMemo(() => {
    if (mode !== 'HOURS') return [];
    return smartFormatLiturgicalHour(currentBodyText, editLang).sections;
  }, [mode, currentBodyText, editLang]);

  const livePrayerBlocks = useMemo(() => {
    if (mode !== 'PRAYERS') return [];
    return parseEditorTextToBlocks(currentBodyText);
  }, [mode, currentBodyText]);

  const handleSaveToCms = async () => {
    if (mode === 'HOURS') {
      const langsWithContent = Object.entries(hourDraft.bodyByLang).filter(([, txt]) =>
        txt.trim().length > 0
      );
      if (langsWithContent.length === 0) {
        onNotify(
          bi(
            'Vui lòng nhập hoặc dán nội dung Giờ Kinh trước khi lưu.',
            'Please enter or paste Liturgy text before saving.'
          )
        );
        return;
      }

      // Build merged multi-language HourSectionItem[]
      const primaryLangCode = hourDraft.bodyByLang.vi?.trim()
        ? 'vi'
        : langsWithContent[0][0];
      const baseRes = smartFormatLiturgicalHour(
        hourDraft.bodyByLang[primaryLangCode] ?? '',
        primaryLangCode
      );
      const mergedSections: HourSectionItem[] = baseRes.sections.map((sec, idx) => {
        const titleByLang: Record<string, string> = { ...sec.titleByLang };
        const blocksByLang: Record<string, typeof sec.blocksByLang[string]> = {
          ...sec.blocksByLang,
        };
        for (const [lCode, textVal] of langsWithContent) {
          if (lCode === primaryLangCode) continue;
          const otherRes = smartFormatLiturgicalHour(textVal, lCode);
          const matched = otherRes.sections[idx];
          if (matched) {
            titleByLang[lCode] =
              matched.titleByLang[lCode] ?? titleByLang[primaryLangCode] ?? sec.id;
            blocksByLang[lCode] = matched.blocksByLang[lCode] ?? [];
          }
        }
        return {
          ...sec,
          titleByLang,
          blocksByLang,
        };
      });

      updateCms((prev) => ({
        ...prev,
        deletedIds: removeDeletedIds(prev.deletedIds, [
          makeHourDeletionId(activeHourKey, hourDraft.hourType),
        ]),
        hoursContent: {
          ...prev.hoursContent,
          [activeHourKey]: {
            ...(prev.hoursContent[activeHourKey] ?? {}),
            [hourDraft.hourType]: mergedSections,
          },
        },
      }));
      await deleteEditorDraft(draftKey);
      setIsDirty(false);
      setRestoredDraftBanner(null);
      onNotify(
        bi(
          `Đã lưu Giờ Kinh (${pickLocalized(HOUR_LABELS[hourDraft.hourType], lang) ?? hourDraft.hourType} · ${activeHourKey}) vào CMS. Nhấn "Xuất bản Cloud" để đồng bộ lên máy chủ.`,
          `Saved Hour (${hourDraft.hourType} · ${activeHourKey}) to CMS. Click "Publish to Cloud" to sync.`
        )
      );
    } else {
      const viTitle = prayerDraft.titleByLang.vi?.trim();
      const activeTitle = prayerDraft.titleByLang[editLang]?.trim();
      if (!viTitle && !activeTitle) {
        onNotify(
          bi(
            'Vui lòng nhập tiêu đề bài kinh trước khi lưu.',
            'Please enter a prayer title before saving.'
          )
        );
        return;
      }

      const translations: VincentianPrayerItem['translations'] = {};
      for (const tab of languageTabs) {
        const title = prayerDraft.titleByLang[tab.code]?.trim();
        const rubric = prayerDraft.rubricByLang[tab.code]?.trim();
        const body = prayerDraft.bodyByLang[tab.code]?.trim();
        if (title || body) {
          translations[tab.code] = {
            title: title || viTitle || activeTitle || 'Kinh nguyện mới',
            ...(rubric ? { rubricInstruction: rubric } : {}),
            blocks: parseEditorTextToBlocks(body ?? ''),
          };
        }
      }

      const nextId = prayerDraft.prayerId ?? `prayer-cms-${Date.now()}`;
      const nextSlug =
        prayerDraft.slug.trim() || slugifyTitle(viTitle || activeTitle || nextId);
      const normalizedCategoryId =
        prayerDraft.category &&
        dynamicPrayerCategories.some((c) => c.id === prayerDraft.category)
          ? prayerDraft.category
          : null;
      const record: VincentianPrayerItem = {
        id: nextId,
        slug: nextSlug,
        categoryId: normalizedCategoryId,
        category: normalizedCategoryId,
        translations,
      };

      updateCms((prev) => {
        const exists = prev.prayers.some((p) => p.id === nextId);
        return {
          ...prev,
          deletedIds: removeDeletedIds(prev.deletedIds, [nextId]),
          prayers: exists
            ? prev.prayers.map((p) => (p.id === nextId ? record : p))
            : [record, ...prev.prayers],
        };
      });

      setPrayerDraft((prev) => ({ ...prev, prayerId: nextId, slug: nextSlug }));
      await deleteEditorDraft(draftKey);
      setIsDirty(false);
      setRestoredDraftBanner(null);
      onNotify(
        bi(
          `Đã lưu bài kinh "${viTitle || activeTitle}" vào Kho Kinh Nguyện. Nhấn "Xuất bản Cloud" để đồng bộ.`,
          `Saved prayer "${viTitle || activeTitle}" to Prayer Treasury.`
        )
      );
    }
  };

  const handleConfirmedDelete = async () => {
    if (mode === 'HOURS') {
      const result = await deleteCmsHour(activeHourKey, hourDraft.hourType);
      await deleteEditorDraft(draftKey);
      setHourDraft((prev) => ({ ...prev, bodyByLang: { vi: '', en: '', la: '' } }));
      setIsDirty(false);
      onNotify(
        result.cloudSynced
          ? bi(
              `Đã xóa vĩnh viễn giờ kinh ${activeHourKey} (${hourDraft.hourType}) trên máy và Firestore Cloud.`,
              `Permanently deleted hour ${activeHourKey} (${hourDraft.hourType}) locally and on Firestore Cloud.`
            )
          : bi(
              `Đã xóa giờ kinh ${activeHourKey} (${hourDraft.hourType}) khỏi IndexedDB. Nhấn "Xuất bản Cloud" khi trực tuyến để đồng bộ.`,
              `Deleted hour ${activeHourKey} (${hourDraft.hourType}) in IndexedDB. Publish to Cloud when online.`
            )
      );
    } else if (prayerDraft.prayerId) {
      const removedId = prayerDraft.prayerId;
      const removedTitle =
        prayerDraft.titleByLang.vi || prayerDraft.titleByLang.en || removedId;
      const result = await deleteCmsEntity('prayers', removedId);
      await deleteEditorDraft(draftKey);
      handleStartNewPrayer();
      onNotify(
        result.cloudSynced
          ? bi(
              `Đã xóa vĩnh viễn bài kinh "${removedTitle}" khỏi Kho Kinh Nguyện & Firestore Cloud.`,
              `Permanently deleted prayer "${removedTitle}" locally and on Firestore Cloud.`
            )
          : bi(
              `Đã xóa bài kinh "${removedTitle}" khỏi IndexedDB (ghi nhận vào danh sách đã xóa). Nhấn "Xuất bản Cloud" khi trực tuyến.`,
              `Deleted prayer "${removedTitle}" in IndexedDB (recorded in deletedIds). Publish to Cloud when online.`
            )
      );
    }
  };

  const handleDiscardDraft = async () => {
    await deleteEditorDraft(draftKey);
    setRestoredDraftBanner(null);
    setIsDirty(false);
    if (mode === 'HOURS') {
      loadHourFromCms(activeHourKey, hourDraft.hourType, hourDraft.targetType);
    } else if (prayerDraft.prayerId) {
      const found = cms.prayers.find((p) => p.id === prayerDraft.prayerId);
      if (found) loadPrayerFromCms(found);
    }
    onNotify(bi('Đã hủy bản nháp cục bộ.', 'Discarded local auto-draft.'));
  };

  return (
    <div className="space-y-5">
      {/* Top Search & Classification Bar */}
      <section
        className="rounded-2xl border p-5 space-y-4"
        style={{
          backgroundColor: 'var(--v-bg-elevated)',
          borderColor: 'var(--v-border)',
        }}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold">
              {mode === 'HOURS'
                ? bi('Biên tập Giờ Kinh Phụng Vụ (Xem trước trực tiếp)', 'Liturgy of the Hours Studio (Live Preview)')
                : bi('Quản trị Kho Kinh Nguyện Gia Đình Vinh Sơn', 'Vincentian Prayers Treasury Manager')}
            </h2>
            <p className="text-xs mt-0.5" style={{ color: 'var(--v-text-muted)' }}>
              {mode === 'HOURS'
                ? bi(
                    'Chọn nhanh Tuần Thánh Vịnh / Ngày Lễ, dán văn bản từ PDF để tự động định dạng chữ đỏ phụng vụ, và xem trước trực tiếp bên phải.',
                    'Pick a Psalter Week or Feast, smart-paste raw PDF text to auto-format rubrics, and preview live on the right.'
                  )
                : bi(
                    'Thêm mới hoặc chỉnh sửa Kinh hằng ngày, Tuần Cửu Nhật Ảnh Phép Lạ, Kinh Cầu và Nghi thức Cộng đoàn với thanh định dạng 1 chạm.',
                    'Create or edit Daily Prayers, Miraculous Medal Novena, Litanies, and Community Rites with one-tap formatting.'
                  )}
            </p>
          </div>

          {/* Search & Quick Action */}
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2">
            <AdminKeywordSearchInput
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder={
                mode === 'HOURS'
                  ? bi('Tìm không dấu theo tên lễ, Tuần Thánh Vịnh...', 'Search feast or Psalter week...')
                  : bi('Tìm không dấu theo tên kinh hoặc câu chữ trong kinh...', 'Search prayer title or body text...')
              }
              ariaLabel={bi('Tìm nhanh bài kinh', 'Quick search entries')}
              className="w-full sm:w-80"
            />

            {mode === 'PRAYERS' && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="manage-prayer-categories-btn"
                  onClick={() => setCategoryManagerOpen(true)}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-semibold min-h-[40px] whitespace-nowrap"
                  style={{
                    borderColor: 'var(--v-border)',
                    backgroundColor: 'var(--v-bg-secondary)',
                    color: 'var(--v-text-primary)',
                  }}
                >
                  <FolderCog className="w-4 h-4" style={{ color: 'var(--v-accent)' }} aria-hidden="true" />
                  <span>{bi('Quản lý danh mục', 'Manage Categories')}</span>
                </button>
                <button
                  type="button"
                  onClick={handleStartNewPrayer}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-semibold min-h-[40px] whitespace-nowrap"
                  style={{
                    borderColor: 'var(--v-accent)',
                    backgroundColor: 'var(--v-accent-soft)',
                    color: 'var(--v-accent)',
                  }}
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>{bi('Thêm bài kinh mới', 'New Prayer')}</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Classification Selectors */}
        {mode === 'HOURS' ? (
          <div className="space-y-3 pt-2 border-t" style={{ borderColor: 'var(--v-border)' }}>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold" style={{ color: 'var(--v-text-muted)' }}>
                {bi('Phân loại lưu trữ:', 'Storage Target:')}
              </span>
              <div
                className="inline-flex rounded-lg border p-1"
                style={{
                  borderColor: 'var(--v-border)',
                  backgroundColor: 'var(--v-bg-secondary)',
                }}
              >
                <button
                  type="button"
                  onClick={() =>
                    setHourDraft((prev) => ({ ...prev, targetType: 'PSALTER' }))
                  }
                  className="px-3 py-1 rounded-md text-xs font-semibold transition-colors"
                  style={{
                    backgroundColor:
                      hourDraft.targetType === 'PSALTER' ? 'var(--v-bg-elevated)' : 'transparent',
                    color:
                      hourDraft.targetType === 'PSALTER'
                        ? 'var(--v-accent)'
                        : 'var(--v-text-muted)',
                  }}
                >
                  {bi('Theo Tuần Thánh Vịnh & Mùa', 'By Psalter Week & Season')}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setHourDraft((prev) => ({ ...prev, targetType: 'CELEBRATION' }))
                  }
                  className="px-3 py-1 rounded-md text-xs font-semibold transition-colors"
                  style={{
                    backgroundColor:
                      hourDraft.targetType === 'CELEBRATION'
                        ? 'var(--v-bg-elevated)'
                        : 'transparent',
                    color:
                      hourDraft.targetType === 'CELEBRATION'
                        ? 'var(--v-accent)'
                        : 'var(--v-text-muted)',
                  }}
                >
                  {bi('Theo Ngày Lễ / Bộ Kinh sẵn có', 'By Feast / Existing Key')}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {hourDraft.targetType === 'PSALTER' ? (
                <>
                  <div>
                    <label className="text-[11px] font-semibold block mb-1" style={{ color: 'var(--v-text-muted)' }}>
                      {bi('Tuần Thánh Vịnh (1–4)', 'Psalter Week (1–4)')}
                    </label>
                    <select
                      value={hourDraft.psalterWeek}
                      onChange={(e) => {
                        const wk = Number(e.target.value) as 1 | 2 | 3 | 4;
                        const nextKey = buildPsalterHourKey({
                          psalterWeek: wk,
                          dayOfWeek: hourDraft.dayOfWeek,
                          season: hourDraft.season,
                        });
                        setHourDraft((prev) => ({ ...prev, psalterWeek: wk }));
                        loadHourFromCms(nextKey, hourDraft.hourType, 'PSALTER');
                      }}
                      className="w-full rounded-lg border px-3 py-2 text-xs min-h-[40px]"
                      style={{
                        backgroundColor: 'var(--v-bg-secondary)',
                        borderColor: 'var(--v-border)',
                      }}
                    >
                      {[1, 2, 3, 4].map((w) => (
                        <option key={w} value={w}>
                          {bi(`Tuần Thánh Vịnh ${w}`, `Psalter Week ${w}`)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold block mb-1" style={{ color: 'var(--v-text-muted)' }}>
                      {bi('Thứ trong tuần', 'Day of Week')}
                    </label>
                    <select
                      value={hourDraft.dayOfWeek}
                      onChange={(e) => {
                        const dow = Number(e.target.value);
                        const nextKey = buildPsalterHourKey({
                          psalterWeek: hourDraft.psalterWeek,
                          dayOfWeek: dow,
                          season: hourDraft.season,
                        });
                        setHourDraft((prev) => ({ ...prev, dayOfWeek: dow }));
                        loadHourFromCms(nextKey, hourDraft.hourType, 'PSALTER');
                      }}
                      className="w-full rounded-lg border px-3 py-2 text-xs min-h-[40px]"
                      style={{
                        backgroundColor: 'var(--v-bg-secondary)',
                        borderColor: 'var(--v-border)',
                      }}
                    >
                      {WEEKDAYS_VI.map((d) => (
                        <option key={d.value} value={d.value}>
                          {isVi ? d.vi : d.en}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold block mb-1" style={{ color: 'var(--v-text-muted)' }}>
                      {bi('Mùa Phụng Vụ', 'Liturgical Season')}
                    </label>
                    <select
                      value={hourDraft.season}
                      onChange={(e) => {
                        const sea = e.target.value as LiturgicalSeasonCode;
                        const nextKey = buildPsalterHourKey({
                          psalterWeek: hourDraft.psalterWeek,
                          dayOfWeek: hourDraft.dayOfWeek,
                          season: sea,
                        });
                        setHourDraft((prev) => ({ ...prev, season: sea }));
                        loadHourFromCms(nextKey, hourDraft.hourType, 'PSALTER');
                      }}
                      className="w-full rounded-lg border px-3 py-2 text-xs min-h-[40px]"
                      style={{
                        backgroundColor: 'var(--v-bg-secondary)',
                        borderColor: 'var(--v-border)',
                      }}
                    >
                      {SEASONS.map((s) => (
                        <option key={s.code} value={s.code}>
                          {isVi ? s.vi : s.en}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              ) : (
                <div className="sm:col-span-2 lg:col-span-3">
                  <label className="text-[11px] font-semibold block mb-1" style={{ color: 'var(--v-text-muted)' }}>
                    {bi('Chọn Ngày Lễ / Bộ Kinh đã lưu', 'Select Feast / Existing Hour Bundle')}
                  </label>
                  <select
                    value={hourDraft.celebrationSlug}
                    onChange={(e) =>
                      loadHourFromCms(e.target.value, hourDraft.hourType, 'CELEBRATION')
                    }
                    className="w-full rounded-lg border px-3 py-2 text-xs min-h-[40px]"
                    style={{
                      backgroundColor: 'var(--v-bg-secondary)',
                      borderColor: 'var(--v-border)',
                    }}
                  >
                    {existingHourKeys.map((item) => (
                      <option key={item.slug} value={item.slug}>
                        {item.title} ({item.hours.length} {bi('giờ kinh', 'hours')})
                      </option>
                    ))}
                    {cms.celebrations
                      .filter((c) => !existingHourKeys.some((e) => e.slug === c.slug))
                      .map((c) => (
                        <option key={c.slug} value={c.slug}>
                          + {pickLocalized(c.translations, lang)?.title ?? c.slug}
                        </option>
                      ))}
                  </select>
                </div>
              )}

              <div>
                <label className="text-[11px] font-semibold block mb-1" style={{ color: 'var(--v-text-muted)' }}>
                  {bi('Giờ Kinh Phụng Vụ', 'Liturgical Hour')}
                </label>
                <select
                  value={hourDraft.hourType}
                  onChange={(e) => {
                    const nextH = e.target.value as LiturgicalHourType;
                    loadHourFromCms(activeHourKey, nextH, hourDraft.targetType);
                  }}
                  className="w-full rounded-lg border px-3 py-2 text-xs min-h-[40px]"
                  style={{
                    backgroundColor: 'var(--v-bg-secondary)',
                    borderColor: 'var(--v-border)',
                  }}
                >
                  {HOUR_OPTIONS.map((h) => (
                    <option key={h} value={h}>
                      {pickLocalized(HOUR_LABELS[h], lang) ?? h}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        ) : (
          /* Existing Prayers Advanced Filter & Scannable Grid Picker */
          <div className="space-y-3 pt-3 border-t" style={{ borderColor: 'var(--v-border)' }}>
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPrayerCategoryFilter('ALL')}
                  className="px-3 py-1.5 rounded-lg border text-xs font-semibold min-h-[36px] whitespace-nowrap transition-colors"
                  style={{
                    borderColor: prayerCategoryFilter === 'ALL' ? 'var(--v-accent)' : 'var(--v-border)',
                    backgroundColor: prayerCategoryFilter === 'ALL' ? 'var(--v-accent)' : 'var(--v-bg-secondary)',
                    color: prayerCategoryFilter === 'ALL' ? 'var(--v-accent-contrast)' : 'var(--v-text-primary)',
                  }}
                >
                  {bi('Tất cả nhóm', 'All Groups')} ({cms.prayers.length})
                </button>
                {dynamicPrayerCategories.map((cat) => {
                  const active = prayerCategoryFilter === cat.id;
                  const count = countPrayersInCategory(cms.prayers, cat.id, dynamicPrayerCategories);
                  const catLabel = getDynamicPrayerCategoryLabel(
                    cat.id,
                    dynamicPrayerCategories,
                    lang,
                    'ADMIN'
                  );
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setPrayerCategoryFilter(cat.id)}
                      className="px-3 py-1.5 rounded-lg border text-xs font-medium min-h-[36px] whitespace-nowrap transition-colors"
                      style={{
                        borderColor: active ? 'var(--v-accent)' : 'var(--v-border)',
                        backgroundColor: active ? 'var(--v-accent)' : 'var(--v-bg-secondary)',
                        color: active ? 'var(--v-accent-contrast)' : 'var(--v-text-primary)',
                      }}
                    >
                      {catLabel}{' '}
                      <span className="font-mono tabular-nums text-[11px]" style={{ opacity: active ? 0.9 : 0.7 }}>
                        ({count})
                      </span>
                    </button>
                  );
                })}
                {uncategorizedPrayersCount > 0 && (
                  <button
                    type="button"
                    data-testid="admin-uncategorized-filter-btn"
                    onClick={() => setPrayerCategoryFilter(UNCATEGORIZED_PRAYER_CATEGORY_ID)}
                    className="px-3 py-1.5 rounded-lg border text-xs font-semibold min-h-[36px] whitespace-nowrap transition-colors"
                    style={{
                      borderColor:
                        prayerCategoryFilter === UNCATEGORIZED_PRAYER_CATEGORY_ID
                          ? '#B45309'
                          : '#D9770666',
                      backgroundColor:
                        prayerCategoryFilter === UNCATEGORIZED_PRAYER_CATEGORY_ID
                          ? '#B45309'
                          : '#FEF3C7',
                      color:
                        prayerCategoryFilter === UNCATEGORIZED_PRAYER_CATEGORY_ID
                          ? '#FFFFFF'
                          : '#92400E',
                    }}
                  >
                    {bi('Chưa phân loại', 'Uncategorized')}{' '}
                    <span className="font-mono tabular-nums text-[11px]">
                      ({uncategorizedPrayersCount})
                    </span>
                  </button>
                )}
              </div>

              <select
                aria-label={bi('Sắp xếp danh sách kinh', 'Sort prayers')}
                value={prayerSortBy}
                onChange={(e) => setPrayerSortBy(e.target.value as AdminPrayerSortMode)}
                className="rounded-lg border px-2.5 py-1.5 text-xs font-medium min-h-[36px]"
                style={{
                  backgroundColor: 'var(--v-bg-secondary)',
                  borderColor: 'var(--v-border)',
                  color: 'var(--v-text-primary)',
                }}
              >
                <option value="DEFAULT">{bi('Thứ tự mặc định', 'Default Order')}</option>
                <option value="TITLE_ASC">{bi('Tên bài kinh (A → Z)', 'Title (A → Z)')}</option>
                <option value="CATEGORY">{bi('Theo nhóm kinh', 'By Category')}</option>
              </select>
            </div>

            <AdminFilterStatusStrip
              shownCount={filteredPrayers.length}
              totalCount={cms.prayers.length}
              unitLabel={bi('bài kinh', 'prayers')}
              activeSummaryParts={[
                ...(searchQuery.trim() ? [`“${searchQuery.trim()}”`] : []),
                ...(prayerCategoryFilter !== 'ALL'
                  ? [
                      getDynamicPrayerCategoryLabel(
                        prayerCategoryFilter,
                        dynamicPrayerCategories,
                        lang,
                        'ADMIN'
                      ),
                    ]
                  : []),
              ]}
              hasActiveFilters={hasActivePrayerFilters}
              onReset={handleResetPrayerFilters}
              resetLabel={bi('Xóa bộ lọc', 'Clear filters')}
            />

            {filteredPrayers.length === 0 ? (
              <div
                className="rounded-xl border p-5 text-center space-y-2"
                style={{ borderColor: 'var(--v-border)', backgroundColor: 'var(--v-bg-secondary)' }}
              >
                <p className="text-xs font-medium" style={{ color: 'var(--v-text-primary)' }}>
                  {bi('Không tìm thấy bài kinh nào phù hợp với từ khóa.', 'No prayers match your search.')}
                </p>
                {hasActivePrayerFilters && (
                  <button
                    type="button"
                    onClick={handleResetPrayerFilters}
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
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 max-h-48 overflow-y-auto pr-0.5">
                {filteredPrayers.map((p) => {
                  const active = prayerDraft.prayerId === p.id;
                  const title = pickLocalized(p.translations, lang)?.title ?? p.slug;
                  const resolvedCatId = resolvePrayerCategoryId(p, dynamicPrayerCategories);
                  const catLabel = getDynamicPrayerCategoryLabel(
                    resolvedCatId,
                    dynamicPrayerCategories,
                    lang,
                    'ADMIN'
                  );
                  const langs = Object.keys(p.translations)
                    .filter((lc) => (p.translations[lc]?.blocks?.length ?? 0) > 0)
                    .map((lc) => lc.toUpperCase())
                    .join(' · ');
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => loadPrayerFromCms(p)}
                      className="text-left px-3 py-2 rounded-lg border transition-colors min-h-[44px]"
                      style={{
                        borderColor: active ? 'var(--v-accent)' : 'var(--v-border)',
                        backgroundColor: active ? 'var(--v-accent-soft)' : 'var(--v-bg-secondary)',
                      }}
                    >
                      <div
                        className="text-xs font-semibold truncate"
                        style={{ color: active ? 'var(--v-accent)' : 'var(--v-text-primary)' }}
                      >
                        {title}
                      </div>
                      <div
                        className="text-[11px] truncate mt-0.5 flex items-center justify-between gap-2"
                        style={{ color: resolvedCatId ? 'var(--v-text-muted)' : '#92400E' }}
                      >
                        <span className={resolvedCatId ? 'truncate' : 'truncate font-medium'}>
                          {catLabel}
                        </span>
                        {langs && (
                          <span
                            className="font-mono text-[10px] shrink-0"
                            style={{ color: 'var(--v-text-muted)' }}
                          >
                            {langs}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Auto-draft restored notice */}
      {restoredDraftBanner && (
        <div
          role="status"
          className="rounded-xl border px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs"
          style={{
            backgroundColor: 'var(--v-bg-secondary)',
            borderColor: 'var(--v-accent)',
          }}
        >
          <span>
            {bi(
              `Đã khôi phục bản nháp tự động lưu trong IndexedDB lúc ${restoredDraftBanner}.`,
              `Restored auto-saved IndexedDB draft from ${restoredDraftBanner}.`
            )}
          </span>
          <button
            type="button"
            onClick={() => void handleDiscardDraft()}
            className="inline-flex items-center gap-1 font-semibold underline underline-offset-2"
            style={{ color: 'var(--v-rubric)' }}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{bi('Hủy bản nháp', 'Discard draft')}</span>
          </button>
        </div>
      )}

      {/* Mobile (< 768px): 2-Tab Switcher [Soạn thảo] | [Xem trước] */}
      <div
        data-testid="editor-mobile-pane-switcher"
        className="md:hidden grid grid-cols-2 gap-1.5 rounded-xl border p-1"
        style={{
          backgroundColor: 'var(--v-bg-secondary)',
          borderColor: 'var(--v-border)',
        }}
        role="tablist"
        aria-label={bi('Chế độ soạn thảo hoặc xem trước', 'Edit or preview mode')}
      >
        <button
          type="button"
          role="tab"
          aria-selected={mobilePane === 'EDIT'}
          onClick={() => setMobilePane('EDIT')}
          className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg text-xs font-semibold min-h-[44px] transition-colors"
          style={{
            backgroundColor: mobilePane === 'EDIT' ? 'var(--v-accent)' : 'transparent',
            color: mobilePane === 'EDIT' ? 'var(--v-accent-contrast)' : 'var(--v-text-primary)',
          }}
        >
          <Type className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{bi('Soạn thảo', 'Edit')}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mobilePane === 'PREVIEW'}
          onClick={() => setMobilePane('PREVIEW')}
          className="inline-flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-lg text-xs font-semibold min-h-[44px] transition-colors"
          style={{
            backgroundColor: mobilePane === 'PREVIEW' ? 'var(--v-accent)' : 'transparent',
            color: mobilePane === 'PREVIEW' ? 'var(--v-accent-contrast)' : 'var(--v-text-primary)',
          }}
        >
          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{bi('Xem trước', 'Preview')}</span>
        </button>
      </div>

      {/* SPLIT-SCREEN WORKSPACE: Desktop 50/50 (lg:col-span-6/6) | iPad 55/45 (md:col-span-7/5 + collapsible) | Mobile 2-Tab */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 lg:gap-6 items-start">
        {/* LEFT COLUMN: Intuitive Editor */}
        <section
          className={`${mobilePane === 'EDIT' ? 'block' : 'hidden md:block'} ${
            tabletPreviewCollapsed ? 'md:col-span-12 lg:col-span-6' : 'md:col-span-7 lg:col-span-6'
          } rounded-2xl border p-4 sm:p-5 space-y-4`}
          style={{
            backgroundColor: 'var(--v-bg-elevated)',
            borderColor: 'var(--v-border)',
          }}
        >
          {/* Inline Language Switcher + Smart Paste CTA + iPad Preview Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 pb-3 border-b" style={{ borderColor: 'var(--v-border)' }}>
            <div
              className="flex items-center gap-1.5 overflow-x-auto scrollbar-none max-w-full pb-0.5"
              role="tablist"
              aria-label={bi('Ngôn ngữ bản kinh', 'Entry language')}
            >
              {languageTabs.map((tab) => {
                const active = editLang === tab.code;
                const hasText =
                  mode === 'HOURS'
                    ? Boolean(hourDraft.bodyByLang[tab.code]?.trim())
                    : Boolean(
                        prayerDraft.titleByLang[tab.code]?.trim() ||
                          prayerDraft.bodyByLang[tab.code]?.trim()
                      );
                return (
                  <button
                    key={tab.code}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setEditLang(tab.code)}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors min-h-[40px] whitespace-nowrap shrink-0"
                    style={{
                      backgroundColor: active ? 'var(--v-accent)' : 'var(--v-bg-secondary)',
                      color: active ? 'var(--v-accent-contrast)' : 'var(--v-text-primary)',
                    }}
                  >
                    {tab.label}
                    {hasText ? ' ✓' : ''}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* iPad-only Collapse/Expand Live Preview Toggle */}
              <button
                type="button"
                onClick={() => setTabletPreviewCollapsed((prev) => !prev)}
                className="hidden md:inline-flex lg:hidden items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold min-h-[44px] whitespace-nowrap"
                style={{
                  borderColor: 'var(--v-border)',
                  backgroundColor: 'var(--v-bg-secondary)',
                  color: 'var(--v-text-primary)',
                }}
              >
                {tabletPreviewCollapsed ? (
                  <>
                    <PanelRightOpen className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{bi('Hiện xem trước', 'Show Preview')}</span>
                  </>
                ) : (
                  <>
                    <PanelRightClose className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{bi('Thu gọn xem trước', 'Hide Preview')}</span>
                  </>
                )}
              </button>

              {/* Prominent Smart Paste & Auto-Format CTA */}
              <button
                type="button"
                onClick={() => setSmartPasteOpen((o) => !o)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold min-h-[44px] whitespace-nowrap transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: smartPasteOpen ? 'var(--v-accent)' : 'var(--v-accent-soft)',
                  color: smartPasteOpen ? 'var(--v-accent-contrast)' : 'var(--v-accent)',
                  border: '1px solid var(--v-accent)',
                }}
              >
                <Wand2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{bi('Dán văn bản thô & Tự động định dạng', 'Smart Paste & Auto-Format')}</span>
              </button>
            </div>
          </div>

          {/* Expandable Smart Paste Panel */}
          {smartPasteOpen && (
            <div
              data-testid="smart-paste-panel"
              className="rounded-xl border p-4 space-y-3"
              style={{
                backgroundColor: 'var(--v-bg-secondary)',
                borderColor: 'var(--v-accent)',
              }}
            >
              <div className="space-y-1">
                <p className="text-xs font-semibold" style={{ color: 'var(--v-accent)' }}>
                  {bi(
                    'Dán văn bản copy trực tiếp từ PDF (Sách Kinh Phụng Vụ, Sách Lễ, Sổ Tay Kinh)',
                    'Paste raw text copied directly from PDF'
                  )}
                </p>
                <p className="text-[11px] leading-relaxed" style={{ color: 'var(--v-text-muted)' }}>
                  {bi(
                    'Hệ thống tự động xóa lỗi xuống dòng gãy câu, nhận diện chữ đỏ phụng vụ (Chủ sự:, Cộng đoàn:, X:, Đ:, Thinh lặng..., ngoặc đơn nghi thức) và tự tách các phần của Giờ Kinh.',
                    'Automatically repairs broken PDF line wraps, highlights liturgical rubrics (Chủ sự:, Cộng đoàn:, X:, Đ:, parenthetical cues), and splits canonical Hour sections.'
                  )}
                </p>
              </div>
              <textarea
                rows={6}
                value={rawPasteBuffer}
                onChange={(e) => setRawPasteBuffer(e.target.value)}
                placeholder={bi(
                  'Dán toàn bộ văn bản thô từ PDF vào đây...',
                  'Paste raw PDF text here...'
                )}
                className="w-full rounded-lg border px-3 py-2.5 text-sm leading-relaxed"
                style={{
                  backgroundColor: 'var(--v-bg-elevated)',
                  borderColor: 'var(--v-border)',
                }}
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSmartPasteOpen(false);
                    setRawPasteBuffer('');
                  }}
                  className="px-3 py-1.5 rounded-lg border text-xs font-medium min-h-[36px]"
                  style={{
                    borderColor: 'var(--v-border)',
                    backgroundColor: 'var(--v-bg-elevated)',
                  }}
                >
                  {bi('Đóng', 'Cancel')}
                </button>
                <button
                  type="button"
                  onClick={handleApplySmartPaste}
                  disabled={!rawPasteBuffer.trim()}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold min-h-[36px] disabled:opacity-50"
                  style={{
                    backgroundColor: 'var(--v-accent)',
                    color: 'var(--v-accent-contrast)',
                  }}
                >
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{bi('Tự động chuẩn hóa ngay', 'Auto-Format Now')}</span>
                </button>
              </div>
            </div>
          )}

          {/* Prayer-specific Metadata Fields (Category, Title, Rubric Instruction) */}
          {mode === 'PRAYERS' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-semibold block mb-1" style={{ color: 'var(--v-text-muted)' }}>
                    {bi('Danh mục Kho Kinh Nguyện', 'Prayer Category')}
                  </label>
                  <select
                    aria-label={bi('Danh mục Kho Kinh Nguyện', 'Prayer Category')}
                    value={prayerDraft.category ?? ''}
                    onChange={(e) => {
                      const nextVal = e.target.value.trim();
                      setIsDirty(true);
                      setPrayerDraft((prev) => ({
                        ...prev,
                        category: nextVal ? nextVal : null,
                      }));
                    }}
                    className="w-full rounded-lg border px-3 py-2 text-xs min-h-[40px]"
                    style={{
                      backgroundColor: 'var(--v-bg-secondary)',
                      borderColor: 'var(--v-border)',
                    }}
                  >
                    <option value="">
                      {bi('— Chưa phân loại —', '— Uncategorized —')}
                    </option>
                    {dynamicPrayerCategories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {getDynamicPrayerCategoryLabel(cat.id, dynamicPrayerCategories, lang, 'ADMIN')}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-semibold block mb-1" style={{ color: 'var(--v-text-muted)' }}>
                    {bi(`Tiêu đề bài kinh (${editLang.toUpperCase()})`, `Prayer Title (${editLang.toUpperCase()})`)}
                  </label>
                  <input
                    type="text"
                    value={prayerDraft.titleByLang[editLang] ?? ''}
                    onChange={(e) => {
                      setIsDirty(true);
                      setPrayerDraft((prev) => ({
                        ...prev,
                        titleByLang: { ...prev.titleByLang, [editLang]: e.target.value },
                      }));
                    }}
                    placeholder={bi('Vd: Kinh Tuần Cửu Nhật Đức Mẹ Ảnh Phép Lạ', 'e.g. Miraculous Medal Novena Prayer')}
                    className="w-full rounded-lg border px-3 py-2 text-sm min-h-[40px]"
                    style={{
                      backgroundColor: 'var(--v-bg-secondary)',
                      borderColor: 'var(--v-border)',
                    }}
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-semibold block mb-1" style={{ color: 'var(--v-rubric)' }}>
                  {bi(
                    `Chỉ dẫn nghi thức chữ đỏ tùy chọn (${editLang.toUpperCase()})`,
                    `Optional Red Rubric Instruction (${editLang.toUpperCase()})`
                  )}
                </label>
                <input
                  type="text"
                  value={prayerDraft.rubricByLang[editLang] ?? ''}
                  onChange={(e) => {
                    setIsDirty(true);
                    setPrayerDraft((prev) => ({
                      ...prev,
                      rubricByLang: { ...prev.rubricByLang, [editLang]: e.target.value },
                    }));
                  }}
                  placeholder={bi(
                    'Vd: Cộng đoàn đứng, làm dấu Thánh Giá và đọc chung...',
                    'e.g. All stand, make the Sign of the Cross, and pray together...'
                  )}
                  className="w-full rounded-lg border px-3 py-2 text-xs italic min-h-[38px]"
                  style={{
                    backgroundColor: 'var(--v-bg-secondary)',
                    borderColor: 'var(--v-border)',
                  }}
                />
              </div>
            </div>
          )}

          {/* Word-like WYSIWYG Liturgical Rich Text Editor */}
          <div className="space-y-2.5 flex flex-col" data-testid="editor-formatting-toolbar">
            <div className="md:hidden flex justify-end">
              <button
                type="button"
                onClick={() => setSmartPasteOpen((o) => !o)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold min-h-[40px]"
                style={{
                  borderColor: 'var(--v-accent)',
                  backgroundColor: 'var(--v-accent-soft)',
                  color: 'var(--v-accent)',
                }}
              >
                <Wand2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{bi('Dán PDF & Tự động định dạng', 'Smart Paste')}</span>
              </button>
            </div>

            <LiturgicalRichTextEditor
              value={currentBodyText}
              onChange={setCurrentBodyText}
              lang={lang}
              showLiturgicalHelpers
              minHeightClass="min-h-[340px]"
              ariaLabel={
                mode === 'HOURS'
                  ? bi('Trình soạn thảo nội dung Giờ Kinh', 'Liturgical hour rich text editor')
                  : bi('Trình soạn thảo nội dung Kinh Nguyện', 'Prayer rich text editor')
              }
              placeholder={
                mode === 'HOURS'
                  ? bi(
                      'Nhập nội dung Giờ Kinh hoặc bấm "Dán văn bản thô & Tự động định dạng" ở trên.\nVí dụ:\nMở đầu\n℣. Lạy Chúa Trời, xin tới giúp con.\n℟. Muôn lạy Chúa xin mau phù trợ.\n\nThánh thi\nÁnh dương rực rỡ ban mai...',
                      'Type liturgy text or click "Smart Paste & Auto-Format" above...'
                    )
                  : bi(
                      'Nhập nội dung bài kinh và sử dụng thanh công cụ định dạng trực quan phía trên (in đậm, nghiêng, gạch chân, đỏ phụng vụ, căn giữa, trích dẫn)...',
                      'Type prayer text and use the visual formatting toolbar above...'
                    )
              }
            />
          </div>

          {/* Footer Action Row: Auto-save status + Save + Cloud Publish + 2-Step Delete */}
          <div className="pt-3 border-t flex flex-wrap items-center justify-between gap-3" style={{ borderColor: 'var(--v-border)' }}>
            <div className="flex items-center gap-1.5 text-xs tabular-nums" style={{ color: 'var(--v-text-muted)' }}>
              <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                {lastDraftSavedAt
                  ? bi(`Tự động lưu nháp lúc ${lastDraftSavedAt}`, `Auto-draft saved at ${lastDraftSavedAt}`)
                  : isDirty
                    ? bi('Sẽ tự động lưu nháp sau 5 giây...', 'Auto-saving draft in 5s...')
                    : bi('Bản nháp tự động mỗi 5 giây (IndexedDB)', 'Auto-draft every 5s (IndexedDB)')}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(mode === 'HOURS' || Boolean(prayerDraft.prayerId)) && (
                <button
                  type="button"
                  onClick={() => setDeleteModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold min-h-[40px]"
                  style={{
                    borderColor: 'var(--v-border)',
                    color: 'var(--v-rubric)',
                    backgroundColor: 'var(--v-bg-secondary)',
                  }}
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{bi('Xóa', 'Delete')}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => void handleSaveToCms()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border text-xs font-semibold min-h-[40px]"
                style={{
                  borderColor: 'var(--v-accent)',
                  backgroundColor: 'var(--v-accent-soft)',
                  color: 'var(--v-accent)',
                }}
              >
                <Save className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{bi('Lưu vào CMS', 'Save to CMS')}</span>
              </button>

              <button
                type="button"
                onClick={() => void publishCmsToCloud()}
                disabled={cloudSyncStatus === 'syncing'}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold min-h-[40px] disabled:opacity-60"
                style={{
                  backgroundColor: 'var(--v-accent)',
                  color: 'var(--v-accent-contrast)',
                }}
              >
                <CloudUpload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {cloudSyncStatus === 'syncing'
                    ? bi('Đang xuất bản...', 'Publishing...')
                    : bi('Xuất bản Cloud', 'Publish Cloud')}
                </span>
              </button>
            </div>
          </div>
        </section>

        {/* RIGHT COLUMN: Split-Screen Live Reader Preview */}
        <section
          className={`${mobilePane === 'PREVIEW' ? 'block' : 'hidden'} ${
            tabletPreviewCollapsed ? 'md:hidden lg:block' : 'md:block'
          } md:col-span-5 lg:col-span-6 rounded-2xl border overflow-hidden`}
          style={{
            borderColor: 'var(--v-border)',
            backgroundColor: 'var(--v-bg-elevated)',
          }}
        >
          {/* Preview Controls Header */}
          <div
            className="px-5 py-3.5 border-b flex flex-wrap items-center justify-between gap-3"
            style={{
              borderColor: 'var(--v-border)',
              backgroundColor: 'var(--v-bg-secondary)',
            }}
          >
            <div className="flex items-center gap-2 text-xs font-semibold">
              <BookOpen className="w-4 h-4" style={{ color: 'var(--v-accent)' }} aria-hidden="true" />
              <span>
                {bi('Xem trước trực tiếp', 'Live Reader Preview')} · {editLang.toUpperCase()}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Surface Toggle: Giấy Sách Lễ vs Tối Dịu Mắt */}
              <div
                className="inline-flex rounded-lg border p-0.5"
                style={{
                  borderColor: 'var(--v-border)',
                  backgroundColor: 'var(--v-bg-elevated)',
                }}
              >
                <button
                  type="button"
                  onClick={() => setPreviewSurface('parchment')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors"
                  style={{
                    backgroundColor:
                      previewSurface === 'parchment' ? 'var(--v-accent-soft)' : 'transparent',
                    color:
                      previewSurface === 'parchment'
                        ? 'var(--v-accent)'
                        : 'var(--v-text-muted)',
                  }}
                >
                  <Sun className="w-3 h-3" aria-hidden="true" />
                  <span>{bi('Giấy Sách Lễ', 'Parchment')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewSurface('softDark')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors"
                  style={{
                    backgroundColor:
                      previewSurface === 'softDark' ? 'var(--v-accent-soft)' : 'transparent',
                    color:
                      previewSurface === 'softDark'
                        ? 'var(--v-accent)'
                        : 'var(--v-text-muted)',
                  }}
                >
                  <Moon className="w-3 h-3" aria-hidden="true" />
                  <span>{bi('Tối Dịu Mắt', 'Soft Dark')}</span>
                </button>
              </div>

              {/* Rubrics Toggle */}
              <button
                type="button"
                onClick={() => setPreviewShowRubrics((r) => !r)}
                aria-pressed={previewShowRubrics}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold min-h-[32px]"
                style={{
                  borderColor: previewShowRubrics ? 'var(--v-rubric)' : 'var(--v-border)',
                  color: previewShowRubrics ? 'var(--v-rubric)' : 'var(--v-text-muted)',
                  backgroundColor: 'var(--v-bg-elevated)',
                }}
              >
                {previewShowRubrics ? (
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{bi('Chữ đỏ phụng vụ', 'Rubrics')}</span>
              </button>
            </div>
          </div>

          {/* Live Rendered Reading Surface */}
          <div
            data-testid="live-preview-canvas"
            className="p-6 sm:p-8 min-h-[480px] max-h-[680px] overflow-y-auto transition-colors"
            style={{
              ...PREVIEW_THEMES[previewSurface],
              backgroundColor: 'var(--v-bg-primary)',
              color: 'var(--v-text-primary)',
            }}
          >
            {mode === 'HOURS' ? (
              <div className="space-y-6">
                <header className="pb-4 border-b" style={{ borderColor: 'var(--v-border)' }}>
                  <p
                    className="text-xs font-semibold uppercase tracking-widest"
                    style={{ color: 'var(--v-rubric)' }}
                  >
                    {pickLocalized(HOUR_LABELS[hourDraft.hourType], editLang) ?? hourDraft.hourType}
                  </p>
                  <h3 className="font-editorial text-2xl font-semibold mt-1">
                    {hourDraft.targetType === 'PSALTER'
                      ? `${bi(`Tuần Thánh Vịnh ${hourDraft.psalterWeek}`, `Psalter Week ${hourDraft.psalterWeek}`)} · ${
                          WEEKDAYS_VI.find((d) => d.value === hourDraft.dayOfWeek)?.[
                            isVi ? 'vi' : 'en'
                          ] ?? ''
                        }`
                      : activeHourKey}
                  </h3>
                </header>

                {liveHourSections.length === 0 ? (
                  <p className="text-sm italic py-10 text-center" style={{ color: 'var(--v-text-muted)' }}>
                    {bi(
                      'Bắt đầu gõ ở cột bên trái hoặc dán văn bản PDF để xem trước bài kinh ngay lập tức.',
                      'Start typing on the left or paste raw PDF text to see the live liturgical preview.'
                    )}
                  </p>
                ) : (
                  <div className="space-y-7">
                    {(() => {
                      const alignedLiveHourSections = normalizeHourSectionItemReadings(
                        realignHourSectionItemAntiphons(liveHourSections, editLang),
                        editLang
                      );
                      return alignedLiveHourSections.map((sec, secIdx) => {
                        const secTitle = sec.titleByLang[editLang] ?? sec.titleByLang.vi ?? sec.id;
                        const isReadingSection = isScriptureReadingTitle(secTitle);
                        const closingAntiphon = resolveClosingAntiphonForSection(
                          alignedLiveHourSections,
                          secIdx,
                          (s) => s.titleByLang[editLang] ?? s.titleByLang.vi ?? s.id,
                          (s) => s.blocksByLang[editLang] ?? [],
                          (s) => s.citation
                        );
                        return (
                          <div key={sec.id} className="space-y-2.5">
                            <div className="flex items-center justify-between gap-2 min-w-0">
                              <h4
                                className={`font-editorial text-lg font-semibold${isReadingSection ? ' shrink-0' : ''}`}
                                style={{ color: 'var(--v-rubric)' }}
                              >
                                {secTitle}
                              </h4>
                              {sec.citation && (
                                <span
                                  className={
                                    isReadingSection
                                      ? 'text-sm italic font-medium text-right truncate'
                                      : 'text-xs font-medium'
                                  }
                                  style={{
                                    color: isReadingSection
                                      ? 'var(--v-rubric)'
                                      : 'var(--v-text-muted)',
                                  }}
                                >
                                  {sec.citation}
                                </span>
                              )}
                            </div>
                            <StructuredLiturgyRenderer
                              primaryBlocks={sec.blocksByLang[editLang] ?? []}
                              sectionTitle={secTitle}
                              sectionCitation={sec.citation}
                              closingAntiphon={closingAntiphon}
                              sectionPsalmPrayer={
                                sec.psalmPrayerByLang?.[editLang as 'vi' | 'en' | 'fr' | 'es' | 'it'] ??
                                (editLang !== 'vi' ? sec.psalmPrayer : undefined)
                              }
                              overrideLang={editLang}
                              overrideShowRubrics={previewShowRubrics}
                            />
                          </div>
                        );
                      });
                    })()}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-5">
                <header className="pb-4 border-b space-y-1.5" style={{ borderColor: 'var(--v-border)' }}>
                  <p
                    className="text-xs font-semibold uppercase tracking-widest"
                    style={{ color: 'var(--v-accent)' }}
                  >
                    {getDynamicPrayerCategoryLabel(
                      prayerDraft.category,
                      dynamicPrayerCategories,
                      editLang,
                      'READER'
                    )}
                  </p>
                  <h3 className="font-editorial text-2xl font-semibold">
                    {prayerDraft.titleByLang[editLang]?.trim() ||
                      bi('(Chưa nhập tiêu đề bài kinh)', '(Untitled Prayer)')}
                  </h3>
                  {previewShowRubrics && prayerDraft.rubricByLang[editLang]?.trim() && (
                    <p className="text-sm italic" style={{ color: 'var(--v-rubric)' }}>
                      {prayerDraft.rubricByLang[editLang]}
                    </p>
                  )}
                </header>

                {livePrayerBlocks.length === 0 ? (
                  <p className="text-sm italic py-10 text-center" style={{ color: 'var(--v-text-muted)' }}>
                    {bi(
                      'Bản xem trước bài kinh sẽ hiển thị ngay khi bạn nhập nội dung ở cột bên trái.',
                      'Live preview will appear as you type on the left.'
                    )}
                  </p>
                ) : (
                  <StructuredLiturgyRenderer
                    primaryBlocks={livePrayerBlocks}
                    enablePsalmodyClosure={false}
                    overrideLang={editLang}
                    overrideShowRubrics={previewShowRubrics}
                  />
                )}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Dynamic Prayer Categories Manager Modal */}
      {mode === 'PRAYERS' && (
        <PrayerCategoriesManagerModal
          open={categoryManagerOpen}
          lang={lang}
          categories={dynamicPrayerCategories}
          prayers={cms.prayers}
          onClose={() => setCategoryManagerOpen(false)}
          onUpsertCategory={handleUpsertPrayerCategory}
          onReorderCategory={handleReorderPrayerCategory}
          onDeleteCategory={handleDeletePrayerCategory}
        />
      )}

      {/* 2-Step Confirmation Modal for Deletion */}
      <TwoStepDeleteModal
        open={deleteModalOpen}
        lang={lang}
        itemLabel={
          mode === 'HOURS'
            ? `${pickLocalized(HOUR_LABELS[hourDraft.hourType], lang) ?? hourDraft.hourType} (${activeHourKey})`
            : prayerDraft.titleByLang.vi || prayerDraft.titleByLang.en || prayerDraft.slug
        }
        description={
          mode === 'HOURS'
            ? bi(
                'Thao tác này sẽ xóa toàn bộ các phần kinh của Giờ Kinh đang chọn trong bộ CMS.',
                'This removes all sections of the currently selected Liturgical Hour from CMS.'
              )
            : bi(
                'Thao tác này sẽ xóa hoàn toàn bài kinh này khỏi Kho Kinh Nguyện.',
                'This permanently removes this prayer from the Prayer Treasury.'
              )
        }
        onCancel={() => setDeleteModalOpen(false)}
        onConfirmDelete={() => void handleConfirmedDelete()}
      />
    </div>
  );
}
