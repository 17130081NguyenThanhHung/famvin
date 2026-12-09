import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  CloudUpload,
  Image as ImageIcon,
  Plus,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { CANONIZATION_RANK_NAMES, pickLocalized } from '../../lib/i18n';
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
import { isRichHtmlContent, sanitizeRichTextHtml } from '../../lib/rich-text-sanitizer';
import type { CanonizationRank, SaintProfile } from '../../types/heritage';
import { SaintPortraitFrame } from '../heritage/SaintPortraitFrame';
import { AdminFilterStatusStrip, AdminKeywordSearchInput } from './AdminKeywordSearchInput';
import { LiturgicalRichTextEditor } from './LiturgicalRichTextEditor';
import { TwoStepDeleteModal } from './TwoStepDeleteModal';

interface AdminSaintsEditorProps {
  lang: string;
  onNotify: (msg: string) => void;
}

const RANK_OPTIONS: CanonizationRank[] = ['SAINT', 'BLESSED', 'VENERABLE', 'SERVANT_OF_GOD'];
const BRANCH_OPTIONS = ['CM', 'DC', 'SSVP', 'JMV', 'VINCENTIAN_FAMILY', 'OTHER_VINCENTIAN'];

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
  const [editLang, setEditLang] = useState<'vi' | 'en'>('vi');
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

  // Controlled form fields for currently selected SaintProfile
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

  useEffect(() => {
    if (!selected) return;
    const loc = selected.translations[editLang] ??
      selected.translations.vi ?? {
        fullName: '',
        religiousTitle: '',
        countryName: '',
        famousQuote: '',
        shortBio: '',
        fullBiography: '',
      };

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
    setFullName(loc.fullName ?? '');
    setReligiousTitle(loc.religiousTitle ?? '');
    setCountryName(loc.countryName ?? '');
    setFamousQuote(loc.famousQuote ?? '');
    setShortBio(loc.shortBio ?? '');
    setFullBiography(loc.fullBiography ?? '');
    setUrlError('');

    if (selected.portraitUrl?.startsWith('data:image/')) {
      const kb = Math.max(1, Math.round(estimateDataUrlBytes(selected.portraitUrl) / 1024));
      setUploadMeta(bi(`Ảnh đã nhúng (${kb} KB)`, `Embedded image (${kb} KB)`));
    } else {
      setUploadMeta('');
    }
  }, [selected, editLang]);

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

  const applySaveToState = (): boolean => {
    if (!selected) return false;
    const validation = validatePortraitUrl(portraitUrl);
    if (!validation.valid) {
      setUrlError(validation.reason ?? bi('Đường dẫn ảnh không hợp lệ.', 'Invalid portrait URL.'));
      return false;
    }
    setUrlError('');

    const safeDay = Math.min(31, Math.max(1, Number(feastDay) || selected.feastDay));
    const safeMonth = Math.min(12, Math.max(1, Number(feastMonth) || selected.feastMonth));
    const parsedBirth = birthYear.trim() ? Number(birthYear) || undefined : undefined;
    const parsedDeath = deathYear.trim() ? Number(deathYear) || undefined : undefined;
    const parsedCanon = canonizationYear.trim() ? Number(canonizationYear) || undefined : undefined;
    const cleanName = fullName.trim() || selected.translations[editLang]?.fullName || selected.id;

    updateCms((prev) => ({
      ...prev,
      saints: prev.saints.map((item) => {
        if (item.id !== selected.id) return item;
        const existingLang = item.translations[editLang] ?? {
          fullName: cleanName,
          religiousTitle: '',
          countryName: '',
          famousQuote: '',
          shortBio: '',
          fullBiography: '',
        };
        return {
          ...item,
          canonizationRank,
          branchCode: branchCode.trim() || item.branchCode,
          countryCode: countryCode.trim().toUpperCase() || item.countryCode,
          feastDay: safeDay,
          feastMonth: safeMonth,
          birthYear: parsedBirth,
          deathYear: parsedDeath,
          canonizationOrBeatificationYear: parsedCanon,
          portraitUrl: portraitUrl.trim() || undefined,
          translations: {
            ...item.translations,
            [editLang]: {
              ...existingLang,
              fullName: cleanName,
              religiousTitle: religiousTitle.trim(),
              countryName: countryName.trim(),
              famousQuote: famousQuote.trim(),
              shortBio: shortBio.trim(),
              fullBiography: isRichHtmlContent(fullBiography)
                ? sanitizeRichTextHtml(fullBiography)
                : fullBiography.trim(),
            },
          },
        };
      }),
    }));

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

    updateCms((prev) => ({
      ...prev,
      saints: [newProfile, ...prev.saints],
    }));
    setQualityFilter('ALL');
    setBranchFilter('ALL');
    setRankFilter('ALL');
    setMonthFilter('ALL');
    setQuery('');
    setSelectedId(newId);
    onNotify(
      bi(
        'Đã tạo hồ sơ Thánh / Chân phước mới. Hãy điền thông tin, tải ảnh chân dung và nhấn Lưu.',
        'Created a new Saint / Blessed profile. Fill in details, upload a portrait, and click Save.'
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
                            {dateFormatted} · {saint.branchCode}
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
            {/* Top Bar: Language Toggle + Delete */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-lg border overflow-hidden" style={{ borderColor: 'var(--v-border)' }}>
                {(['vi', 'en'] as const).map((lc) => (
                  <button
                    key={lc}
                    type="button"
                    onClick={() => setEditLang(lc)}
                    className="px-3.5 py-2 text-xs font-semibold min-h-[38px]"
                    style={{
                      backgroundColor: editLang === lc ? 'var(--v-accent)' : 'var(--v-bg-secondary)',
                      color: editLang === lc ? 'var(--v-accent-contrast)' : 'var(--v-text-primary)',
                    }}
                  >
                    {lc === 'vi' ? 'Tiếng Việt' : 'English'}
                  </button>
                ))}
              </div>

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
                <span>{bi('Xóa vĩnh viễn hồ sơ', 'Delete Profile')}</span>
              </button>
            </div>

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
                      {b}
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
            </div>

            {/* Save & Cloud Sync Footer */}
            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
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
                <span>{bi('Lưu vào IndexedDB', 'Save to IndexedDB')}</span>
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
                    : bi('Lưu & Đồng bộ Firestore Cloud', 'Save & Sync Firestore Cloud')}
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
            'Xóa vĩnh viễn hồ sơ Thánh / Chân phước này khỏi Sổ Bộ (IndexedDB & Firestore Cloud).',
            'Permanently delete this Saint / Blessed profile from the catalog (IndexedDB & Firestore Cloud).'
          )}
          lang={lang}
          onCancel={() => setDeleteModalOpen(false)}
          onConfirmDelete={() => void handleConfirmDeleteSaint()}
        />
      )}
    </section>
  );
}
