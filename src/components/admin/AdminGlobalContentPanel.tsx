import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  FileSpreadsheet,
  Filter,
  Globe,
  Image as ImageIcon,
  Plus,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import type { LanguageItem } from '../../types/liturgy';
import {
  GLOBAL_CONTENT_SECTIONS,
  buildGlobalContentCatalog,
  countModifiedEntriesInSection,
  exportGlobalContentCsv,
  filterGlobalContentEntries,
  getDefaultGlobalText,
  isGlobalContentKeyCustomized,
  resolveGlobalContentText,
  type GlobalContentEntry,
  type GlobalContentSectionId,
} from '../../services/global-content-cms';
import type {
  BannerImagePosition,
  PageBannerId,
  PageBannersBundle,
} from '../../services/page-banners';
import { AdminPageBannersEditor } from './AdminPageBannersEditor';

interface AdminGlobalContentPanelProps {
  languages: LanguageItem[];
  uiTranslations: Record<string, Record<string, string>>;
  pageBanners: PageBannersBundle;
  saintsCount: number;
  prayersCount: number;
  isCloudSyncing?: boolean;
  activeUiLang: string;
  onChangeTranslation: (langCode: string, key: string, value: string) => void;
  onRestoreKey: (key: string, langs: string[]) => void;
  onAddLanguage: (code: string, nativeName: string) => void;
  onSaveBanner: (
    bannerId: PageBannerId,
    input: {
      lang: string;
      subtitle: string;
      title: string;
      description: string;
      imageUrl: string;
      imagePosition: BannerImagePosition;
    }
  ) => void;
  onResetBanner: (bannerId: PageBannerId) => void;
  onPublishCloud?: () => Promise<void>;
  onNotify?: (msg: string) => void;
  onNavigateAdminTab?: (tab: 'LITURGY_EDITOR' | 'HERITAGE_CRUD' | 'PRAYER_EDITOR') => void;
}

const INITIAL_VISIBLE_LIMIT = 40;

export function AdminGlobalContentPanel({
  languages,
  uiTranslations,
  pageBanners,
  saintsCount,
  prayersCount,
  isCloudSyncing = false,
  activeUiLang,
  onChangeTranslation,
  onRestoreKey,
  onAddLanguage,
  onSaveBanner,
  onResetBanner,
  onPublishCloud,
  onNotify,
  onNavigateAdminTab,
}: AdminGlobalContentPanelProps) {
  const bi = (vi: string, en: string) => (activeUiLang === 'vi' ? vi : en);

  const catalog = useMemo(() => buildGlobalContentCatalog(), []);

  const [panelMode, setPanelMode] = useState<'BANNERS' | 'GLOBAL_TEXT'>('BANNERS');
  const [activeSection, setActiveSection] = useState<GlobalContentSectionId | 'ALL'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [onlyModified, setOnlyModified] = useState(false);
  const [targetLang, setTargetLang] = useState<string>(() => {
    const nonVi = languages.find((l) => l.code !== 'vi');
    return nonVi?.code ?? 'en';
  });
  const [showAddLangForm, setShowAddLangForm] = useState(false);
  const [newLangCode, setNewLangCode] = useState('');
  const [newLangNative, setNewLangNative] = useState('');
  const [showAllRows, setShowAllRows] = useState(false);
  const [recentlyRestoredKey, setRecentlyRestoredKey] = useState<string | null>(null);
  const [emptyDraftFields, setEmptyDraftFields] = useState<Record<string, boolean>>({});

  const handleFieldChange = (langCode: string, key: string, rawVal: string) => {
    const fieldId = `${langCode}:${key}`;
    if (rawVal.length === 0) {
      setEmptyDraftFields((prev) => ({ ...prev, [fieldId]: true }));
    } else if (emptyDraftFields[fieldId]) {
      setEmptyDraftFields((prev) => {
        const next = { ...prev };
        delete next[fieldId];
        return next;
      });
    }
    onChangeTranslation(langCode, key, rawVal);
  };

  const handleFieldBlur = (langCode: string, key: string) => {
    const fieldId = `${langCode}:${key}`;
    if (emptyDraftFields[fieldId]) {
      setEmptyDraftFields((prev) => {
        const next = { ...prev };
        delete next[fieldId];
        return next;
      });
    }
  };

  const activeLangCodes = useMemo(
    () => Array.from(new Set(['vi', targetLang, ...languages.map((l) => l.code)])),
    [languages, targetLang]
  );

  const sectionCounts = useMemo(() => {
    const totals: Record<string, number> = { ALL: catalog.length };
    const modified: Record<string, number> = {
      ALL: countModifiedEntriesInSection(catalog, 'ALL', activeLangCodes, uiTranslations),
    };
    for (const sec of GLOBAL_CONTENT_SECTIONS) {
      totals[sec.id] = catalog.filter((e) => e.section === sec.id).length;
      modified[sec.id] = countModifiedEntriesInSection(
        catalog,
        sec.id,
        activeLangCodes,
        uiTranslations
      );
    }
    return { totals, modified };
  }, [catalog, activeLangCodes, uiTranslations]);

  const filteredEntries = useMemo(
    () =>
      filterGlobalContentEntries(catalog, {
        section: activeSection,
        query: searchQuery,
        targetLang,
        overrides: uiTranslations,
        onlyModified,
      }),
    [catalog, activeSection, searchQuery, targetLang, uiTranslations, onlyModified]
  );

  const visibleEntries = useMemo(() => {
    if (showAllRows || searchQuery.trim().length > 0 || filteredEntries.length <= INITIAL_VISIBLE_LIMIT) {
      return filteredEntries;
    }
    return filteredEntries.slice(0, INITIAL_VISIBLE_LIMIT);
  }, [filteredEntries, showAllRows, searchQuery]);

  const activeSectionMeta = useMemo(
    () => GLOBAL_CONTENT_SECTIONS.find((s) => s.id === activeSection) ?? null,
    [activeSection]
  );

  const targetLangRecord = languages.find((l) => l.code === targetLang);
  const targetLangDisplay = targetLangRecord
    ? `${targetLangRecord.nativeName} (${targetLangRecord.code})`
    : targetLang.toUpperCase();

  const handleExportCsv = () => {
    const csv = exportGlobalContentCsv(catalog, languages, uiTranslations);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'phung-vu-vinh-son-global-content.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSubmitAddLanguage = (e: React.FormEvent) => {
    e.preventDefault();
    const code = newLangCode.trim().toLowerCase();
    const native = newLangNative.trim();
    if (!code || !native) return;
    onAddLanguage(code, native);
    setTargetLang(code);
    setNewLangCode('');
    setNewLangNative('');
    setShowAddLangForm(false);
  };

  const handleRestoreSingleKey = (entry: GlobalContentEntry) => {
    const langsToReset = targetLang === 'vi' ? ['vi'] : ['vi', targetLang];
    onRestoreKey(entry.key, langsToReset);
    setRecentlyRestoredKey(entry.key);
    window.setTimeout(() => {
      setRecentlyRestoredKey((prev) => (prev === entry.key ? null : prev));
    }, 1800);
  };

  const getSectionLabel = (sectionId: GlobalContentSectionId) => {
    const meta = GLOBAL_CONTENT_SECTIONS.find((s) => s.id === sectionId);
    if (!meta) return sectionId;
    return bi(meta.labelVi, meta.labelEn);
  };

  return (
    <section
      data-testid="admin-global-content-panel"
      className="rounded-2xl border p-4 sm:p-6 space-y-5"
      style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
    >
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-xl font-semibold">
            {bi(
              'Quản trị Nội dung Toàn trang & Đa ngôn ngữ',
              'Global Content & Multilingual CMS'
            )}
          </h2>
          <p className="text-xs leading-relaxed max-w-2xl" style={{ color: 'var(--v-text-muted)' }}>
            {bi(
              'Chỉnh sửa trực tiếp mọi tiêu đề, nhãn nút, mô tả, tên 7 giờ kinh, nhóm kinh nguyện và thông báo trên toàn bộ ứng dụng. Các mục chưa sửa sẽ tự động hiển thị văn bản gốc an toàn.',
              'Edit every heading, label, description, liturgical hour name, prayer category, and system notice site-wide. Unmodified entries automatically fall back to built-in default copy.'
            )}
          </p>
        </div>

        {panelMode === 'GLOBAL_TEXT' && (
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label={bi('Chọn ngôn ngữ đối chiếu', 'Select target language')}
              data-testid="global-content-target-lang"
              value={targetLang}
              onChange={(e) => setTargetLang(e.target.value)}
              className="rounded-lg border px-3 py-2 text-xs sm:text-sm min-h-[44px]"
              style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
            >
              {languages.map((l) => (
                <option key={l.code} value={l.code}>
                  {bi('Ngôn ngữ đích:', 'Target:')} {l.nativeName} ({l.code})
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setShowAddLangForm((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold min-h-[44px]"
              style={{
                borderColor: showAddLangForm ? 'var(--v-accent)' : 'var(--v-border)',
                backgroundColor: showAddLangForm ? 'var(--v-accent-soft)' : 'var(--v-bg-secondary)',
                color: showAddLangForm ? 'var(--v-accent)' : 'var(--v-text-primary)',
              }}
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{bi('Thêm ngôn ngữ', 'Add Language')}</span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold min-h-[44px]"
              style={{ borderColor: 'var(--v-border)', backgroundColor: 'var(--v-bg-secondary)' }}
            >
              <FileSpreadsheet className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{bi('Xuất CSV', 'Export CSV')}</span>
            </button>
          </div>
        )}
      </div>

      {/* Mode Switcher: Page Banners vs. Global Multilingual Text */}
      <div
        className="flex flex-wrap items-center gap-2 pb-3 border-b"
        style={{ borderColor: 'var(--v-border)' }}
      >
        <button
          type="button"
          data-testid="admin-global-mode-banners"
          onClick={() => setPanelMode('BANNERS')}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border text-xs sm:text-sm font-semibold transition-colors min-h-[42px]"
          style={{
            backgroundColor: panelMode === 'BANNERS' ? 'var(--v-accent)' : 'var(--v-bg-secondary)',
            borderColor: panelMode === 'BANNERS' ? 'var(--v-accent)' : 'var(--v-border)',
            color: panelMode === 'BANNERS' ? '#ffffff' : 'var(--v-text-primary)',
          }}
        >
          <ImageIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{bi('Tùy chỉnh Banner Trang (Di Sản & Kinh Nguyện)', 'Page Banners (Heritage & Prayers)')}</span>
        </button>

        <button
          type="button"
          data-testid="admin-global-mode-text"
          onClick={() => setPanelMode('GLOBAL_TEXT')}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border text-xs sm:text-sm font-semibold transition-colors min-h-[42px]"
          style={{
            backgroundColor:
              panelMode === 'GLOBAL_TEXT' ? 'var(--v-accent)' : 'var(--v-bg-secondary)',
            borderColor: panelMode === 'GLOBAL_TEXT' ? 'var(--v-accent)' : 'var(--v-border)',
            color: panelMode === 'GLOBAL_TEXT' ? '#ffffff' : 'var(--v-text-primary)',
          }}
        >
          <Globe className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{bi('Văn bản Toàn trang & Đa ngôn ngữ', 'Site-Wide Text & Translations')}</span>
        </button>
      </div>

      {panelMode === 'BANNERS' ? (
        <AdminPageBannersEditor
          pageBanners={pageBanners}
          uiTranslations={uiTranslations}
          languages={languages}
          activeUiLang={activeUiLang}
          saintsCount={saintsCount}
          prayersCount={prayersCount}
          isCloudSyncing={isCloudSyncing}
          onSaveBanner={onSaveBanner}
          onResetBanner={onResetBanner}
          onPublishCloud={onPublishCloud}
          onNotify={onNotify}
        />
      ) : (
        <div className="space-y-5">
      {/* Collapsible Add Language Form */}
      {showAddLangForm && (
        <form
          onSubmit={handleSubmitAddLanguage}
          className="rounded-xl border p-3.5 flex flex-col sm:flex-row sm:flex-wrap gap-2 sm:items-center"
          style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
        >
          <Globe className="hidden sm:block w-4 h-4 shrink-0" style={{ color: 'var(--v-accent)' }} aria-hidden="true" />
          <input
            type="text"
            value={newLangCode}
            onChange={(e) => setNewLangCode(e.target.value)}
            placeholder={bi('Mã mới (vd: pt, pl, ko)', 'New code (e.g. pt, pl, ko)')}
            className="rounded-lg border px-3 py-2 text-xs w-full sm:w-44 min-h-[44px]"
            style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
          />
          <input
            type="text"
            value={newLangNative}
            onChange={(e) => setNewLangNative(e.target.value)}
            placeholder={bi('Tên bản ngữ (vd: Português)', 'Native name (e.g. Português)')}
            className="rounded-lg border px-3 py-2 text-xs w-full sm:w-52 min-h-[44px]"
            style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-lg text-xs font-semibold min-h-[44px]"
            style={{ backgroundColor: 'var(--v-accent)', color: 'var(--v-accent-contrast)' }}
          >
            {bi('Lưu ngôn ngữ mới', 'Save Language')}
          </button>
        </form>
      )}

      {/* 5-Section Content Tree Navigation */}
      <div
        className="flex items-center gap-2 overflow-x-auto scrollbar-none pb-1"
        role="tablist"
        aria-label={bi('Nhóm nội dung toàn trang', 'Global content sections')}
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeSection === 'ALL'}
          onClick={() => {
            setActiveSection('ALL');
            setShowAllRows(false);
          }}
          className="px-3.5 py-2 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 min-h-[44px] transition-colors"
          style={{
            borderColor: activeSection === 'ALL' ? 'var(--v-accent)' : 'var(--v-border)',
            backgroundColor: activeSection === 'ALL' ? 'var(--v-accent)' : 'var(--v-bg-secondary)',
            color: activeSection === 'ALL' ? 'var(--v-accent-contrast)' : 'var(--v-text-primary)',
          }}
        >
          {bi('Tất cả', 'All')} ({sectionCounts.totals.ALL})
          {sectionCounts.modified.ALL > 0 && (
            <span className="ml-1.5 opacity-90 tabular-nums">
              · {sectionCounts.modified.ALL} {bi('đã sửa', 'edited')}
            </span>
          )}
        </button>

        {GLOBAL_CONTENT_SECTIONS.map((sec) => {
          const isSelected = activeSection === sec.id;
          const modCount = sectionCounts.modified[sec.id] ?? 0;
          return (
            <button
              key={sec.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              data-testid={`global-section-${sec.id}`}
              onClick={() => {
                setActiveSection(sec.id);
                setShowAllRows(false);
              }}
              className="px-3.5 py-2 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 min-h-[44px] transition-colors"
              style={{
                borderColor: isSelected ? 'var(--v-accent)' : 'var(--v-border)',
                backgroundColor: isSelected ? 'var(--v-accent)' : 'var(--v-bg-secondary)',
                color: isSelected ? 'var(--v-accent-contrast)' : 'var(--v-text-primary)',
              }}
            >
              <span>{bi(sec.labelVi, sec.labelEn)}</span>
              <span className="ml-1.5 opacity-80 tabular-nums">
                ({sectionCounts.totals[sec.id] ?? 0})
              </span>
              {modCount > 0 && (
                <span className="ml-1 opacity-95 tabular-nums">· {modCount}*</span>
              )}
            </button>
          );
        })}
      </div>

      {/* Section Context & Quick Jump to Entity CRUD (Saints, Prayers, Liturgy Hours) */}
      {activeSectionMeta && (
        <div
          className="rounded-xl border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
        >
          <p className="text-xs leading-relaxed" style={{ color: 'var(--v-text-muted)' }}>
            <strong style={{ color: 'var(--v-text-primary)' }}>
              {bi(activeSectionMeta.labelVi, activeSectionMeta.labelEn)}:
            </strong>{' '}
            {bi(activeSectionMeta.descriptionVi, activeSectionMeta.descriptionEn)}
          </p>
          {activeSectionMeta.relatedAdminTab && onNavigateAdminTab && (
            <button
              type="button"
              onClick={() => onNavigateAdminTab(activeSectionMeta.relatedAdminTab!)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 min-h-[40px]"
              style={{
                borderColor: 'var(--v-accent)',
                backgroundColor: 'var(--v-bg-elevated)',
                color: 'var(--v-accent)',
              }}
            >
              <span>
                {bi(
                  activeSectionMeta.relatedCtaVi ?? 'Mở trình biên tập chi tiết',
                  activeSectionMeta.relatedCtaEn ?? 'Open detailed editor'
                )}
              </span>
              <ArrowUpRight className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {/* Search Bar & Modified Filter */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
        <div className="relative flex-1">
          <Search
            className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: 'var(--v-text-muted)' }}
            aria-hidden="true"
          />
          <input
            type="search"
            data-testid="global-content-search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={bi(
              'Tìm nhanh văn bản cần sửa (vd: Sổ tay Kinh, Phụng Vụ, Cỡ chữ, Kinh Sáng)...',
              'Search any text or key across the site (e.g. Morning Prayer, Font Size)...'
            )}
            aria-label={bi('Tìm nhanh văn bản toàn trang', 'Search global content')}
            className="w-full pl-10 pr-10 py-2 rounded-lg border text-sm min-h-[44px]"
            style={{
              backgroundColor: 'var(--v-bg-secondary)',
              borderColor: 'var(--v-border)',
              color: 'var(--v-text-primary)',
            }}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label={bi('Xóa từ khóa tìm kiếm', 'Clear search')}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 p-2 rounded-lg hover:opacity-75 min-h-[36px] min-w-[36px] flex items-center justify-center"
              style={{ color: 'var(--v-text-muted)' }}
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <button
          type="button"
          data-testid="global-content-only-modified-btn"
          aria-pressed={onlyModified}
          onClick={() => setOnlyModified((v) => !v)}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 min-h-[44px]"
          style={{
            borderColor: onlyModified ? 'var(--v-accent)' : 'var(--v-border)',
            backgroundColor: onlyModified ? 'var(--v-accent-soft)' : 'var(--v-bg-secondary)',
            color: onlyModified ? 'var(--v-accent)' : 'var(--v-text-primary)',
          }}
        >
          <Filter className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>
            {bi('Chỉ hiện mục đã sửa', 'Edited only')} ({sectionCounts.modified.ALL})
          </span>
        </button>
      </div>

      {/* Results Summary */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs" style={{ color: 'var(--v-text-muted)' }}>
        <span className="tabular-nums">
          {bi(
            `Đang hiển thị ${visibleEntries.length} / ${filteredEntries.length} mục văn bản`,
            `Showing ${visibleEntries.length} of ${filteredEntries.length} text entries`
          )}
        </span>
        {searchQuery && (
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setOnlyModified(false);
              setActiveSection('ALL');
            }}
            className="underline font-medium"
            style={{ color: 'var(--v-accent)' }}
          >
            {bi('Xóa bộ lọc', 'Clear filters')}
          </button>
        )}
      </div>

      {/* Editable Content List */}
      {filteredEntries.length === 0 ? (
        <div
          className="rounded-xl border p-8 text-center space-y-2"
          style={{ borderColor: 'var(--v-border)', backgroundColor: 'var(--v-bg-secondary)' }}
        >
          <p className="text-sm font-medium">
            {bi(
              'Không tìm thấy mục văn bản nào khớp với bộ lọc hiện tại.',
              'No content entries match your current filter.'
            )}
          </p>
          <p className="text-xs" style={{ color: 'var(--v-text-muted)' }}>
            {bi(
              'Thử xóa bộ lọc hoặc nhập từ khóa ngắn hơn (hỗ trợ gõ không dấu).',
              'Try clearing filters or using a shorter keyword.'
            )}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {visibleEntries.map((entry) => {
            const viCustomized = isGlobalContentKeyCustomized(entry.key, 'vi', uiTranslations);
            const targetCustomized =
              targetLang !== 'vi' &&
              isGlobalContentKeyCustomized(entry.key, targetLang, uiTranslations);
            const isAnyCustomized = viCustomized || targetCustomized;

            const viValue = emptyDraftFields[`vi:${entry.key}`]
              ? ''
              : resolveGlobalContentText(entry.key, 'vi', uiTranslations);
            const targetValue = emptyDraftFields[`${targetLang}:${entry.key}`]
              ? ''
              : resolveGlobalContentText(entry.key, targetLang, uiTranslations);
            const viDefault = getDefaultGlobalText(entry.key, 'vi');
            const targetDefault = getDefaultGlobalText(entry.key, targetLang);
            const wasJustRestored = recentlyRestoredKey === entry.key;

            return (
              <div
                key={entry.key}
                data-testid={`global-content-row-${entry.key}`}
                className="rounded-xl border p-3.5 sm:p-4 space-y-3 transition-colors"
                style={{
                  borderColor: isAnyCustomized ? 'var(--v-accent)' : 'var(--v-border)',
                  backgroundColor: isAnyCustomized
                    ? 'color-mix(in srgb, var(--v-accent-soft) 35%, var(--v-bg-primary))'
                    : 'var(--v-bg-primary)',
                }}
              >
                {/* Row Meta Header + Restore Default Action */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0">
                    <span
                      className="text-[11px] font-semibold uppercase tracking-wider"
                      style={{ color: 'var(--v-accent)' }}
                    >
                      {getSectionLabel(entry.section)}
                    </span>
                    <span aria-hidden="true" style={{ color: 'var(--v-text-muted)' }}>
                      ·
                    </span>
                    <code
                      className="text-[11px] font-mono break-all"
                      style={{ color: 'var(--v-text-muted)' }}
                    >
                      {entry.key}
                    </code>
                    {isAnyCustomized && (
                      <span
                        className="text-[11px] font-semibold"
                        style={{ color: 'var(--v-rubric)' }}
                      >
                        • {bi('Đã tùy chỉnh', 'Customized')}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    data-testid={`restore-key-${entry.key}`}
                    disabled={!isAnyCustomized}
                    onClick={() => handleRestoreSingleKey(entry)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium min-h-[36px] transition-opacity disabled:opacity-40 hover:opacity-85 shrink-0"
                    style={{
                      borderColor: 'var(--v-border)',
                      backgroundColor: 'var(--v-bg-elevated)',
                      color: 'var(--v-text-primary)',
                    }}
                  >
                    {wasJustRestored ? (
                      <>
                        <Check className="w-3.5 h-3.5" style={{ color: 'var(--v-accent)' }} aria-hidden="true" />
                        <span>{bi('Đã khôi phục', 'Restored')}</span>
                      </>
                    ) : (
                      <>
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{bi('Khôi phục văn bản gốc', 'Restore default')}</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Editable Inputs: Side-by-side on iPad/Desktop, Stacked on Mobile */}
                <div
                  className={`grid grid-cols-1 ${targetLang !== 'vi' ? 'md:grid-cols-2' : ''} gap-3`}
                >
                  <div className="space-y-1">
                    <label
                      htmlFor={`gc-vi-${entry.key}`}
                      className="block text-[11px] font-semibold"
                      style={{ color: 'var(--v-text-muted)' }}
                    >
                      {bi('Tiếng Việt (Hiển thị VN)', 'Vietnamese (vi)')}
                    </label>
                    {entry.multiline ? (
                      <textarea
                        id={`gc-vi-${entry.key}`}
                        rows={2}
                        value={viValue}
                        placeholder={viDefault}
                        onChange={(e) => handleFieldChange('vi', entry.key, e.target.value)}
                        onBlur={() => handleFieldBlur('vi', entry.key)}
                        className="w-full rounded-lg border px-3 py-2 text-xs sm:text-sm leading-relaxed"
                        style={{
                          backgroundColor: 'var(--v-bg-elevated)',
                          borderColor: viCustomized ? 'var(--v-accent)' : 'var(--v-border)',
                          color: 'var(--v-text-primary)',
                        }}
                      />
                    ) : (
                      <input
                        id={`gc-vi-${entry.key}`}
                        type="text"
                        value={viValue}
                        placeholder={viDefault}
                        onChange={(e) => handleFieldChange('vi', entry.key, e.target.value)}
                        onBlur={() => handleFieldBlur('vi', entry.key)}
                        className="w-full rounded-lg border px-3 py-2 text-xs sm:text-sm min-h-[44px]"
                        style={{
                          backgroundColor: 'var(--v-bg-elevated)',
                          borderColor: viCustomized ? 'var(--v-accent)' : 'var(--v-border)',
                          color: 'var(--v-text-primary)',
                        }}
                      />
                    )}
                  </div>

                  {targetLang !== 'vi' && (
                    <div className="space-y-1">
                      <label
                        htmlFor={`gc-target-${targetLang}-${entry.key}`}
                        className="block text-[11px] font-semibold"
                        style={{ color: 'var(--v-text-muted)' }}
                      >
                        {targetLangDisplay}
                      </label>
                      {entry.multiline ? (
                        <textarea
                          id={`gc-target-${targetLang}-${entry.key}`}
                          rows={2}
                          value={targetValue}
                          placeholder={targetDefault}
                          onChange={(e) =>
                            handleFieldChange(targetLang, entry.key, e.target.value)
                          }
                          onBlur={() => handleFieldBlur(targetLang, entry.key)}
                          className="w-full rounded-lg border px-3 py-2 text-xs sm:text-sm leading-relaxed"
                          style={{
                            backgroundColor: 'var(--v-bg-elevated)',
                            borderColor: targetCustomized ? 'var(--v-accent)' : 'var(--v-border)',
                            color: 'var(--v-text-primary)',
                          }}
                        />
                      ) : (
                        <input
                          id={`gc-target-${targetLang}-${entry.key}`}
                          type="text"
                          value={targetValue}
                          placeholder={targetDefault}
                          onChange={(e) =>
                            handleFieldChange(targetLang, entry.key, e.target.value)
                          }
                          onBlur={() => handleFieldBlur(targetLang, entry.key)}
                          className="w-full rounded-lg border px-3 py-2 text-xs sm:text-sm min-h-[44px]"
                          style={{
                            backgroundColor: 'var(--v-bg-elevated)',
                            borderColor: targetCustomized ? 'var(--v-accent)' : 'var(--v-border)',
                            color: 'var(--v-text-primary)',
                          }}
                        />
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {!showAllRows &&
            searchQuery.trim().length === 0 &&
            filteredEntries.length > INITIAL_VISIBLE_LIMIT && (
              <div className="pt-2 flex justify-center">
                <button
                  type="button"
                  onClick={() => setShowAllRows(true)}
                  className="px-5 py-2.5 rounded-lg border text-xs font-semibold min-h-[44px]"
                  style={{
                    borderColor: 'var(--v-accent)',
                    backgroundColor: 'var(--v-accent-soft)',
                    color: 'var(--v-accent)',
                  }}
                >
                  {bi(
                    `Hiển thị tất cả ${filteredEntries.length} mục`,
                    `Show all ${filteredEntries.length} entries`
                  )}
                </button>
              </div>
            )}
        </div>
      )}
        </div>
      )}
    </section>
  );
}
