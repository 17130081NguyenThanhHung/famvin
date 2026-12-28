import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ImagePlus, Plus, Save, Trash2, Upload, UserCheck } from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { formatRomanNumeral, getSuperiorInitials } from '../../services/superiors-profile';
import {
  filterAndSortAdminSuperiors,
  type AdminSuperiorQualityFilter,
  type AdminSuperiorSortMode,
} from '../../services/admin-advanced-filter';
import type { SuperiorGeneralProfile } from '../../types/heritage';
import { AdminFilterStatusStrip, AdminKeywordSearchInput } from './AdminKeywordSearchInput';
import {
  APP_ADMIN_LOCALES,
  AdminLocaleTabBar,
  LocaleCoverageBadges,
  type AppAdminLocale,
  type LocaleFilledMap,
} from './AdminLocaleTabBar';
import { TwoStepDeleteModal } from './TwoStepDeleteModal';
import { optimizePortraitImageFile } from '../../services/portrait-image-optimizer';

interface SuperiorLocaleDraft {
  fullName: string;
  birthPlace: string;
  education: string;
  summaryBio: string;
}

function getSuperiorLocaleFilledMap(
  superior: SuperiorGeneralProfile,
  drafts?: Partial<Record<AppAdminLocale, SuperiorLocaleDraft>>
): LocaleFilledMap {
  const map: LocaleFilledMap = {};
  for (const lc of APP_ADMIN_LOCALES) {
    const draft = drafts?.[lc];
    if (draft) {
      map[lc] = Boolean(
        draft.fullName.trim() ||
          draft.birthPlace.trim() ||
          draft.education.trim() ||
          draft.summaryBio.trim()
      );
      continue;
    }
    const tr = superior.translations[lc];
    map[lc] = Boolean(
      tr &&
        (tr.fullName?.trim() ||
          tr.birthPlace?.trim() ||
          tr.education?.trim() ||
          tr.summaryBio?.trim())
    );
  }
  return map;
}

interface AdminSuperiorsEditorProps {
  lang: string;
  onNotify: (msg: string) => void;
}

export function AdminSuperiorsEditor({ lang, onNotify }: AdminSuperiorsEditorProps) {
  const { cms, updateCms, deleteCmsEntity } = useAppData();
  const isVi = lang === 'vi';
  const bi = (viText: string, enText: string) => (isVi ? viText : enText);

  const sorted = useMemo(
    () => [...cms.superiors].sort((a, b) => a.orderNumber - b.orderNumber),
    [cms.superiors]
  );

  const [query, setQuery] = useState('');
  const [qualityFilter, setQualityFilter] = useState<AdminSuperiorQualityFilter>('ALL');
  const [sortBy, setSortBy] = useState<AdminSuperiorSortMode>('ORDER_ASC');

  const superiorStats = useMemo(() => {
    let withPortrait = 0;
    for (const s of sorted) {
      if (s.portraitUrl && s.portraitUrl.trim().length > 0) withPortrait += 1;
    }
    return {
      total: sorted.length,
      withPortrait,
      missingPortrait: sorted.length - withPortrait,
    };
  }, [sorted]);

  const filteredSuperiors = useMemo(
    () =>
      filterAndSortAdminSuperiors(sorted, {
        query,
        qualityFilter,
        sortBy,
      }),
    [sorted, query, qualityFilter, sortBy]
  );

  const hasActiveFilters = query.trim().length > 0 || qualityFilter !== 'ALL';
  const handleResetFilters = () => {
    setQuery('');
    setQualityFilter('ALL');
  };

  const [selectedId, setSelectedId] = useState<string>(
    sorted[sorted.length - 1]?.id ?? sorted[0]?.id ?? ''
  );
  const [deleteModalOpen, setDeleteModalOpen] = useState<boolean>(false);
  const [editLang, setEditLang] = useState<AppAdminLocale>('vi');
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const selected = useMemo(
    () =>
      filteredSuperiors.find((s) => s.id === selectedId) ??
      sorted.find((s) => s.id === selectedId) ??
      filteredSuperiors[0] ??
      sorted[0] ??
      null,
    [filteredSuperiors, sorted, selectedId]
  );

  // Local controlled form state synced when selected.id changes; per-locale drafts survive tab switches
  const [fullName, setFullName] = useState('');
  const [portraitUrl, setPortraitUrl] = useState('');
  const [termStartYear, setTermStartYear] = useState('');
  const [termEndYear, setTermEndYear] = useState('');
  const [isCurrent, setIsCurrent] = useState(false);
  const [nationalityCode, setNationalityCode] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [deathDate, setDeathDate] = useState('');
  const [birthPlace, setBirthPlace] = useState('');
  const [perpetualVowsDate, setPerpetualVowsDate] = useState('');
  const [ordinationDate, setOrdinationDate] = useState('');
  const [education, setEducation] = useState('');
  const [summaryBio, setSummaryBio] = useState('');
  const [localeDrafts, setLocaleDrafts] = useState<
    Partial<Record<AppAdminLocale, SuperiorLocaleDraft>>
  >({});

  const readSuperiorLocaleFields = (
    sup: SuperiorGeneralProfile,
    lc: AppAdminLocale,
    draftsMap: Partial<Record<AppAdminLocale, SuperiorLocaleDraft>>
  ): SuperiorLocaleDraft => {
    const draft = draftsMap[lc];
    if (draft) return draft;
    const loc = sup.translations[lc];
    return {
      fullName: loc?.fullName ?? '',
      birthPlace: loc?.birthPlace ?? '',
      education: loc?.education ?? '',
      summaryBio: loc?.summaryBio ?? '',
    };
  };

  useEffect(() => {
    if (!selected) return;
    setLocaleDrafts({});
    const loc = selected.translations[editLang];
    setFullName(loc?.fullName ?? '');
    setPortraitUrl(selected.portraitUrl ?? '');
    setTermStartYear(String(selected.termStartYear ?? ''));
    setTermEndYear(selected.termEndYear ? String(selected.termEndYear) : '');
    setIsCurrent(Boolean(selected.isCurrent || selected.termEndYear === null));
    setNationalityCode(selected.nationalityCode ?? '');
    setBirthDate(selected.birthDate ?? (selected.birthYear ? String(selected.birthYear) : ''));
    setDeathDate(selected.deathDate ?? (selected.deathYear ? String(selected.deathYear) : ''));
    setBirthPlace(loc?.birthPlace ?? '');
    setPerpetualVowsDate(selected.perpetualVowsDate ?? '');
    setOrdinationDate(selected.ordinationDate ?? '');
    setEducation(loc?.education ?? '');
    setSummaryBio(loc?.summaryBio ?? '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected?.id]);

  const handleSwitchEditLang = (nextLang: AppAdminLocale) => {
    if (nextLang === editLang || !selected) return;
    const currentSnapshot: SuperiorLocaleDraft = {
      fullName,
      birthPlace,
      education,
      summaryBio,
    };
    const nextDrafts: Partial<Record<AppAdminLocale, SuperiorLocaleDraft>> = {
      ...localeDrafts,
      [editLang]: currentSnapshot,
    };
    setLocaleDrafts(nextDrafts);
    const loaded = readSuperiorLocaleFields(selected, nextLang, nextDrafts);
    setFullName(loaded.fullName);
    setBirthPlace(loaded.birthPlace);
    setEducation(loaded.education);
    setSummaryBio(loaded.summaryBio);
    setEditLang(nextLang);
  };

  const activeFilledMap = useMemo<LocaleFilledMap>(() => {
    if (!selected) return {};
    return getSuperiorLocaleFilledMap(selected, {
      ...localeDrafts,
      [editLang]: { fullName, birthPlace, education, summaryBio },
    });
  }, [selected, localeDrafts, editLang, fullName, birthPlace, education, summaryBio]);

  const handleUploadPortrait = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const optimized = await optimizePortraitImageFile(file, {
        maxWidth: 480,
        maxHeight: 600,
        maxBytes: 150 * 1024,
      });
      setPortraitUrl(optimized.dataUrl);
      const kb = Math.max(1, Math.round(optimized.bytes / 1024));
      onNotify(
        bi(
          `Đã nén ảnh chân dung (${kb} KB, < 150 KB) — nhấn “Lưu hồ sơ” để áp dụng.`,
          `Portrait compressed (${kb} KB, < 150 KB) — click “Save Profile” to apply.`
        )
      );
    } catch {
      onNotify(bi('Không thể đọc tệp ảnh. Vui lòng chọn ảnh JPG/PNG/WebP hợp lệ.', 'Unable to read image file. Please select a valid JPG/PNG/WebP.'));
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;

    const parsedStart = Number(termStartYear) || selected.termStartYear;
    const parsedEnd = termEndYear.trim() ? Number(termEndYear) || null : null;
    const birthYearMatch = birthDate.match(/(\d{4})/);
    const deathYearMatch = deathDate.match(/(\d{4})/);

    const allDraftsToCommit: Partial<Record<AppAdminLocale, SuperiorLocaleDraft>> = {
      ...localeDrafts,
      [editLang]: { fullName, birthPlace, education, summaryBio },
    };

    updateCms((prev) => ({
      ...prev,
      superiors: prev.superiors.map((sup) => {
        if (sup.id !== selected.id) {
          // If marking this Superior as incumbent, clear isCurrent on others
          return isCurrent ? { ...sup, isCurrent: false } : sup;
        }
        const nextTranslations = { ...sup.translations };
        for (const lc of APP_ADMIN_LOCALES) {
          const draft = allDraftsToCommit[lc];
          if (!draft) continue;
          const hasAnyContent = Boolean(
            draft.fullName.trim() ||
              draft.birthPlace.trim() ||
              draft.education.trim() ||
              draft.summaryBio.trim()
          );
          const existingLang = sup.translations[lc];
          if (!hasAnyContent && !existingLang) {
            continue;
          }
          const base = existingLang ?? {
            fullName: '',
            summaryBio: '',
            pastoralLetters: [],
          };
          nextTranslations[lc] = {
            ...base,
            fullName: draft.fullName.trim() || (lc === 'vi' ? base.fullName : ''),
            birthPlace: draft.birthPlace.trim() || undefined,
            education: draft.education.trim() || undefined,
            summaryBio: draft.summaryBio.trim(),
          };
        }
        return {
          ...sup,
          portraitUrl: portraitUrl.trim() || undefined,
          termStartYear: parsedStart,
          termEndYear: isCurrent ? null : parsedEnd,
          isCurrent,
          nationalityCode: nationalityCode.trim() || sup.nationalityCode,
          birthDate: birthDate.trim() || undefined,
          birthYear: birthYearMatch ? Number(birthYearMatch[1]) : sup.birthYear,
          deathDate: deathDate.trim() || undefined,
          deathYear: deathDate.trim()
            ? deathYearMatch
              ? Number(deathYearMatch[1])
              : sup.deathYear
            : undefined,
          perpetualVowsDate: perpetualVowsDate.trim() || undefined,
          ordinationDate: ordinationDate.trim() || undefined,
          translations: nextTranslations,
        };
      }),
    }));

    setLocaleDrafts({});

    const displaySavedName =
      fullName.trim() ||
      selected.translations[editLang]?.fullName ||
      selected.translations.vi?.fullName ||
      selected.id;

    onNotify(
      bi(
        `Đã lưu hồ sơ Bề Trên Tổng Quyền #${selected.orderNumber} (${displaySavedName}).`,
        `Saved Superior General #${selected.orderNumber} (${displaySavedName}).`
      )
    );
  };

  const handleAddNewSuperior = () => {
    const nextOrder = (sorted[sorted.length - 1]?.orderNumber ?? 0) + 1;
    const newId = `sg-${String(nextOrder).padStart(2, '0')}`;
    const newEntry: SuperiorGeneralProfile = {
      id: newId,
      orderNumber: nextOrder,
      termStartYear: new Date().getFullYear(),
      termEndYear: null,
      isCurrent: false,
      nationalityCode: 'INT',
      generalAssemblies: [],
      translations: {
        vi: {
          fullName: `Cha Bề Trên Tổng Quyền thứ ${nextOrder}`,
          birthPlace: '',
          education: '',
          summaryBio: '',
          pastoralLetters: [],
        },
        en: {
          fullName: `Superior General #${nextOrder}`,
          birthPlace: '',
          education: '',
          summaryBio: '',
          pastoralLetters: [],
        },
      },
    };

    updateCms((prev) => ({
      ...prev,
      superiors: [...prev.superiors, newEntry],
    }));
    setSelectedId(newId);
    onNotify(
      bi(
        `Đã tạo hồ sơ mới cho Bề Trên Tổng Quyền đời thứ ${nextOrder}.`,
        `Created profile for Superior General #${nextOrder}.`
      )
    );
  };

  const handleConfirmDeleteSuperior = async () => {
    if (!selected) return;
    const removedId = selected.id;
    const removedName = selected.translations.vi?.fullName || selected.translations.en?.fullName || removedId;
    const remaining = sorted.filter((s) => s.id !== removedId);
    const result = await deleteCmsEntity('superiors', removedId);
    setSelectedId(remaining[0]?.id ?? '');
    onNotify(
      result.cloudSynced
        ? bi(
            `Đã xóa vĩnh viễn hồ sơ "${removedName}" khỏi IndexedDB & Firestore Cloud.`,
            `Permanently deleted "${removedName}" locally and on Firestore Cloud.`
          )
        : bi(
            `Đã xóa hồ sơ "${removedName}" khỏi IndexedDB. Nhấn "Xuất bản Cloud" khi trực tuyến.`,
            `Deleted "${removedName}" in IndexedDB. Publish to Cloud when online.`
          )
    );
  };

  if (!selected) return null;

  return (
    <section
      className="rounded-2xl border p-5 sm:p-6 space-y-5"
      style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b" style={{ borderColor: 'var(--v-border)' }}>
        <div>
          <h3 className="text-lg sm:text-xl font-semibold">
            {bi(
              `Quản trị Tiểu sử & Ảnh Chân dung Các Đời Bề Trên Tổng Quyền (${sorted.length})`,
              `Manage Superiors General Biographies & Portraits (${sorted.length})`
            )}
          </h3>
          <p className="text-xs mt-0.5" style={{ color: 'var(--v-text-muted)' }}>
            {bi(
              'Cập nhật ảnh chân dung, năm sinh/mất, nơi sinh, ngày khấn trọn, ngày chịu chức, học vấn và tiểu sử. Nhấn “Xuất bản Cloud” để đồng bộ.',
              'Edit portraits, birth/death dates, birthplace, perpetual vows, ordination, education, and biography. Click “Publish Cloud” to sync.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleAddNewSuperior}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-semibold min-h-[40px]"
            style={{
              backgroundColor: 'var(--v-bg-secondary)',
              borderColor: 'var(--v-border)',
              color: 'var(--v-accent)',
            }}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{bi('Thêm vị kế nhiệm mới', 'Add New Superior General')}</span>
          </button>
          <button
            type="button"
            onClick={() => setDeleteModalOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-semibold min-h-[40px]"
            style={{
              backgroundColor: 'var(--v-bg-secondary)',
              borderColor: 'var(--v-border)',
              color: 'var(--v-rubric)',
            }}
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{bi('Xóa hồ sơ này', 'Delete Profile')}</span>
          </button>
        </div>
      </div>

      {/* Advanced Keyword Search & Filter Bar */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { key: 'ALL' as const, label: bi('Tất cả', 'All'), count: superiorStats.total },
                {
                  key: 'COMPLETE' as const,
                  label: bi('Có ảnh', 'With Photo'),
                  count: superiorStats.withPortrait,
                },
                {
                  key: 'MISSING_PORTRAIT' as const,
                  label: bi('Chưa ảnh', 'No Photo'),
                  count: superiorStats.missingPortrait,
                },
              ]
            ).map((tab) => {
              const active = qualityFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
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

          <AdminLocaleTabBar
            activeLang={editLang}
            onChange={handleSwitchEditLang}
            filledMap={activeFilledMap}
            requiredLocales={['vi']}
            testId="admin-superiors-locale-tabs"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
          <AdminKeywordSearchInput
            testId="admin-superiors-keyword-search"
            value={query}
            onChange={setQuery}
            placeholder={bi(
              'Tìm theo tên, số đời (#25, XXV), năm nhiệm kỳ, nơi sinh, học vấn...',
              'Search name, ordinal (#25, XXV), term years, birthplace, education...'
            )}
            ariaLabel={bi('Tìm kiếm Bề Trên Tổng Quyền theo từ khóa', 'Search Superiors General by keyword')}
            className="sm:col-span-9"
          />

          <select
            aria-label={bi('Sắp xếp danh sách Bề Trên Tổng Quyền', 'Sort Superiors General')}
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as AdminSuperiorSortMode)}
            className="sm:col-span-3 rounded-lg border px-2.5 py-2 text-xs font-medium min-h-[40px]"
            style={{
              backgroundColor: 'var(--v-bg-secondary)',
              borderColor: 'var(--v-border)',
              color: 'var(--v-text-primary)',
            }}
          >
            <option value="ORDER_ASC">{bi('Đời I → Đời mới nhất', 'Ordinal I → Latest')}</option>
            <option value="ORDER_DESC">{bi('Mới nhất trước', 'Latest First')}</option>
            <option value="NAME_ASC">{bi('Tên (A → Z)', 'Name (A → Z)')}</option>
          </select>
        </div>

        <AdminFilterStatusStrip
          shownCount={filteredSuperiors.length}
          totalCount={superiorStats.total}
          unitLabel={bi('đời Bề Trên', 'Superiors')}
          activeSummaryParts={query.trim() ? [`“${query.trim()}”`] : []}
          hasActiveFilters={hasActiveFilters}
          onReset={handleResetFilters}
          resetLabel={bi('Xóa bộ lọc', 'Clear filters')}
        />
      </div>

      {/* Split Panel: Directory List (Left) + Form Editor (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <aside
          className="lg:col-span-4 rounded-xl border overflow-hidden max-h-[600px] flex flex-col"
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
            <span>{bi('Danh sách các đời', 'Succession List')}</span>
            <span className="font-mono tabular-nums">
              {filteredSuperiors.length}/{superiorStats.total}
            </span>
          </div>

          <div className="divide-y overflow-y-auto" style={{ borderColor: 'var(--v-border)' }}>
            {filteredSuperiors.length === 0 ? (
              <div className="p-6 text-center space-y-2.5">
                <p className="text-xs font-medium" style={{ color: 'var(--v-text-primary)' }}>
                  {bi('Không tìm thấy hồ sơ Bề Trên Tổng Quyền phù hợp.', 'No matching Superiors General found.')}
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
              filteredSuperiors.map((s) => {
                const isSelected = selected.id === s.id;
                const displayName = s.translations.vi?.fullName ?? s.translations.en?.fullName ?? s.id;
                const hasPhoto = Boolean(s.portraitUrl && s.portraitUrl.trim().length > 0);
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSelectedId(s.id)}
                    className="w-full text-left px-3.5 py-2.5 flex items-center gap-3 transition-colors"
                    style={{
                      backgroundColor: isSelected ? 'var(--v-accent-soft)' : 'transparent',
                    }}
                  >
                    <div
                      className="w-9 h-11 rounded-lg overflow-hidden border shrink-0 flex items-center justify-center text-[11px] font-serif font-semibold"
                      style={{
                        backgroundColor: 'var(--v-bg-elevated)',
                        borderColor: 'var(--v-border)',
                        color: 'var(--v-text-muted)',
                      }}
                    >
                      {hasPhoto ? (
                        <img
                          src={s.portraitUrl}
                          alt={displayName}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover object-top"
                        />
                      ) : (
                        getSuperiorInitials(displayName)
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span
                          className="font-mono tabular-nums font-semibold"
                          style={{ color: isSelected ? 'var(--v-accent)' : 'var(--v-text-muted)' }}
                        >
                          #{String(s.orderNumber).padStart(2, '0')} · {formatRomanNumeral(s.orderNumber)}
                        </span>
                        <span
                          className="font-mono tabular-nums text-[10px] shrink-0"
                          style={{ color: s.isCurrent ? 'var(--v-accent)' : 'var(--v-text-muted)' }}
                        >
                          {s.termStartYear}–{s.termEndYear ?? bi('Nay', 'Now')}
                        </span>
                      </div>
                      <div
                        className="text-sm font-semibold font-editorial truncate mt-0.5"
                        style={{
                          color: isSelected ? 'var(--v-accent)' : 'var(--v-text-primary)',
                        }}
                      >
                        {displayName}
                      </div>
                      {s.translations.vi?.birthPlace && (
                        <div
                          className="text-[11px] truncate mt-0.5"
                          style={{ color: 'var(--v-text-muted)' }}
                        >
                          {s.translations.vi.birthPlace}
                        </div>
                      )}
                      <div className="mt-1">
                        <LocaleCoverageBadges filledMap={getSuperiorLocaleFilledMap(s)} />
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        <form onSubmit={handleSave} className="lg:col-span-8 grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Portrait Slot Editor */}
        <div className="lg:col-span-4 space-y-3">
          <div className="flex items-start gap-4">
            <div
              className="w-28 aspect-[4/5] rounded-xl overflow-hidden border shrink-0 flex items-center justify-center"
              style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
            >
              {portraitUrl.trim() ? (
                <img
                  src={portraitUrl}
                  alt={fullName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-top"
                />
              ) : (
                <div className="text-center px-2">
                  <ImagePlus className="w-5 h-5 mx-auto mb-1" style={{ color: 'var(--v-text-muted)' }} />
                  <span className="text-xs font-serif font-semibold" style={{ color: 'var(--v-text-muted)' }}>
                    {getSuperiorInitials(fullName)}
                  </span>
                </div>
              )}
            </div>

            <div className="flex-1 space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--v-text-muted)' }}>
                {bi('Ảnh chân dung', 'Portrait Photo')}
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleUploadPortrait}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold min-h-[38px]"
                style={{
                  backgroundColor: 'var(--v-bg-secondary)',
                  borderColor: 'var(--v-border)',
                  color: 'var(--v-text-primary)',
                }}
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{uploading ? bi('Đang xử lý...', 'Processing...') : bi('Tải ảnh lên', 'Upload Photo')}</span>
              </button>

              {portraitUrl.trim() && (
                <button
                  type="button"
                  onClick={() => setPortraitUrl('')}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs min-h-[34px]"
                  style={{
                    backgroundColor: 'transparent',
                    borderColor: 'var(--v-border)',
                    color: 'var(--v-text-muted)',
                  }}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{bi('Xóa ảnh', 'Remove')}</span>
                </button>
              )}
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--v-text-muted)' }}>
              {bi('Hoặc dán đường dẫn URL ảnh', 'Or paste Portrait URL')}
            </label>
            <input
              type="text"
              value={portraitUrl}
              onChange={(e) => setPortraitUrl(e.target.value)}
              placeholder="/assets/superiors/superior-25.jpg"
              className="w-full rounded-lg border px-3 py-2 text-xs"
              style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
            />
          </div>

          <label className="flex items-center gap-2 text-xs font-medium pt-1 cursor-pointer">
            <input
              type="checkbox"
              checked={isCurrent}
              onChange={(e) => setIsCurrent(e.target.checked)}
              className="w-4 h-4 rounded"
            />
            <UserCheck className="w-3.5 h-3.5" style={{ color: 'var(--v-accent)' }} />
            <span>{bi('Đánh dấu là Đương kim Bề Trên Tổng Quyền', 'Mark as Incumbent Superior General')}</span>
          </label>
        </div>

        {/* Biographical Fields */}
        <div className="lg:col-span-8 space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--v-text-muted)' }}>
                {bi('Họ và tên', 'Full Name')} ({editLang.toUpperCase()})
              </label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-lg border px-3 py-2 text-sm"
                style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--v-text-muted)' }}>
                {bi('Năm bắt đầu nhiệm kỳ', 'Term Start Year')}
              </label>
              <input
                type="number"
                value={termStartYear}
                onChange={(e) => setTermStartYear(e.target.value)}
                className="w-full rounded-lg border px-3 py-2 text-sm tabular-nums"
                style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--v-text-muted)' }}>
                {bi('Năm kết thúc (để trống nếu đương nhiệm)', 'Term End Year (blank if current)')}
              </label>
              <input
                type="number"
                disabled={isCurrent}
                value={isCurrent ? '' : termEndYear}
                onChange={(e) => setTermEndYear(e.target.value)}
                placeholder={bi('Hiện nay', 'Present')}
                className="w-full rounded-lg border px-3 py-2 text-sm tabular-nums disabled:opacity-50"
                style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--v-text-muted)' }}>
                {bi('Ngày / Năm sinh', 'Date / Year of Birth')}
              </label>
              <input
                type="text"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                placeholder="09/05/1959"
                className="w-full rounded-lg border px-3 py-2 text-sm tabular-nums"
                style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--v-text-muted)' }}>
                {bi('Ngày / Năm mất (trống nếu còn sống)', 'Date / Year of Death (blank if living)')}
              </label>
              <input
                type="text"
                value={deathDate}
                onChange={(e) => setDeathDate(e.target.value)}
                placeholder="27/09/1660"
                className="w-full rounded-lg border px-3 py-2 text-sm tabular-nums"
                style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--v-text-muted)' }}>
                {bi('Ngày khấn trọn / Nhập Tu Hội', 'Perpetual Vows Date')}
              </label>
              <input
                type="text"
                value={perpetualVowsDate}
                onChange={(e) => setPerpetualVowsDate(e.target.value)}
                placeholder="08/04/1982"
                className="w-full rounded-lg border px-3 py-2 text-sm tabular-nums"
                style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--v-text-muted)' }}>
                {bi('Ngày chịu chức Linh mục', 'Priestly Ordination Date')}
              </label>
              <input
                type="text"
                value={ordinationDate}
                onChange={(e) => setOrdinationDate(e.target.value)}
                placeholder="29/06/1983"
                className="w-full rounded-lg border px-3 py-2 text-sm tabular-nums"
                style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--v-text-muted)' }}>
                {bi('Nơi sinh', 'Birthplace')} ({editLang.toUpperCase()})
              </label>
              <input
                type="text"
                value={birthPlace}
                onChange={(e) => setBirthPlace(e.target.value)}
                placeholder="Buenos Aires, Argentina"
                className="w-full rounded-lg border px-3 py-2 text-sm"
                style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--v-text-muted)' }}>
                {bi('Mã quốc tịch', 'Nationality Code')}
              </label>
              <input
                type="text"
                value={nationalityCode}
                onChange={(e) => setNationalityCode(e.target.value)}
                placeholder="SI / AR"
                className="w-full rounded-lg border px-3 py-2 text-sm"
                style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--v-text-muted)' }}>
                {bi('Trình độ học vấn', 'Education & Academic Background')} ({editLang.toUpperCase()})
              </label>
              <input
                type="text"
                value={education}
                onChange={(e) => setEducation(e.target.value)}
                placeholder={bi('Chủng viện, học vị Thần học / Giáo luật...', 'Seminary, Theology / Canon Law degrees...')}
                className="w-full rounded-lg border px-3 py-2 text-sm"
                style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold uppercase tracking-wider mb-1" style={{ color: 'var(--v-text-muted)' }}>
                {bi('Tiểu sử & Dấu ấn Sứ vụ', 'Biography & Legacy')} ({editLang.toUpperCase()})
              </label>
              <textarea
                rows={4}
                value={summaryBio}
                onChange={(e) => setSummaryBio(e.target.value)}
                className="w-full rounded-lg border px-3 py-2 text-sm leading-relaxed"
                style={{ backgroundColor: 'var(--v-bg-secondary)', borderColor: 'var(--v-border)' }}
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold min-h-[42px]"
              style={{
                backgroundColor: 'var(--v-accent)',
                color: 'var(--v-accent-contrast)',
              }}
            >
              <Save className="w-4 h-4" />
              <span>{bi('Lưu hồ sơ Bề Trên Tổng Quyền', 'Save Superior General Profile')}</span>
            </button>
          </div>
        </div>
      </form>
      </div>

      <TwoStepDeleteModal
        open={deleteModalOpen}
        itemLabel={selected.translations.vi?.fullName || selected.translations.en?.fullName || selected.id}
        description={bi(
          'Xóa vĩnh viễn hồ sơ Bề Trên Tổng Quyền này khỏi IndexedDB và Firestore Cloud.',
          'Permanently delete this Superior General profile from IndexedDB and Firestore Cloud.'
        )}
        lang={lang}
        onCancel={() => setDeleteModalOpen(false)}
        onConfirmDelete={() => void handleConfirmDeleteSuperior()}
      />
    </section>
  );
}
