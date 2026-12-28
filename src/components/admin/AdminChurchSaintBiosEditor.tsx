import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import {
  CHURCH_SAINT_BIO_FULL_BIO_MAX_LEN,
  CHURCH_SAINT_BIO_RANKS,
  CHURCH_SAINT_BIO_SOURCE_URL_MAX_LEN,
  CHURCH_SAINT_BIO_SUMMARY_MAX_LEN,
  CHURCH_SAINT_BIO_TITLE_MAX_LEN,
  filterChurchSaintBios,
  mapLiturgicalRankToChurchSaintBioRank,
  sortChurchSaintBioRecords,
  validateChurchSaintBioInput,
  type ChurchSaintBioRank,
  type ChurchSaintBioRecord,
} from '../../services/church-saint-bios';
import { detectDeviceTimezone, getLocalClockSnapshot } from '../../engine/timezone-clock';
import { ROMAN_VIETNAM_CELEBRATIONS } from '../../data/roman-vietnam-sanctorale';
import { resolveLiturgicalDaySafe } from '../../engine/precedence-engine';

interface AdminChurchSaintBiosEditorProps {
  lang: string;
  onNotify: (msg: string) => void;
}

interface BioFormState {
  mode: 'create' | 'edit';
  dateKey: string;
  title: string;
  rank: ChurchSaintBioRank;
  summary: string;
  fullBio: string;
  sourceUrl: string;
}

const MONTH_OPTIONS = [
  '01',
  '02',
  '03',
  '04',
  '05',
  '06',
  '07',
  '08',
  '09',
  '10',
  '11',
  '12',
] as const;

function createEmptyFormState(defaultDateKey = ''): BioFormState {
  return {
    mode: 'create',
    dateKey: defaultDateKey,
    title: '',
    rank: 'Lễ Nhớ',
    summary: '',
    fullBio: '',
    sourceUrl: '',
  };
}

function getRankBadgeStyle(rank: ChurchSaintBioRank): React.CSSProperties {
  switch (rank) {
    case 'Lễ Trọng':
      return {
        backgroundColor: 'color-mix(in srgb, var(--v-accent) 18%, var(--v-bg-secondary))',
        color: 'var(--v-accent)',
        borderColor: 'color-mix(in srgb, var(--v-accent) 40%, var(--v-border))',
      };
    case 'Lễ Kính':
      return {
        backgroundColor: 'color-mix(in srgb, var(--v-rubric) 14%, var(--v-bg-secondary))',
        color: 'var(--v-rubric)',
        borderColor: 'color-mix(in srgb, var(--v-rubric) 35%, var(--v-border))',
      };
    case 'Lễ Nhớ':
      return {
        backgroundColor: 'var(--v-bg-secondary)',
        color: 'var(--v-text-primary)',
        borderColor: 'var(--v-border)',
      };
    default:
      return {
        backgroundColor: 'var(--v-bg-secondary)',
        color: 'var(--v-text-muted)',
        borderColor: 'var(--v-border)',
      };
  }
}

export function AdminChurchSaintBiosEditor({
  lang,
  onNotify,
}: AdminChurchSaintBiosEditorProps) {
  const {
    cms,
    churchSaintBios,
    saveChurchSaintBio,
    deleteChurchSaintBio,
    refreshChurchSaintBios,
  } = useAppData();

  const isVi = lang === 'vi';
  const bi = (vi: string, en: string) => (isVi ? vi : en);

  const [searchQuery, setSearchQuery] = useState('');
  const [monthFilter, setMonthFilter] = useState<string>('ALL');
  const [formState, setFormState] = useState<BioFormState | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [cloudWarning, setCloudWarning] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<ChurchSaintBioRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const allRecords = useMemo(
    () => sortChurchSaintBioRecords(Object.values(churchSaintBios)),
    [churchSaintBios]
  );

  const filteredRecords = useMemo(
    () =>
      filterChurchSaintBios(allRecords, {
        query: searchQuery,
        month: monthFilter,
      }),
    [allRecords, searchQuery, monthFilter]
  );

  const handleOpenCreate = () => {
    setFormError(null);
    setFormState(createEmptyFormState(''));
  };

  const handleFillToday = () => {
    setFormError(null);
    const tz = detectDeviceTimezone();
    const now = new Date();
    const snap = getLocalClockSnapshot(now, tz);
    const todayKey = snap.localDateISO.slice(5, 10);
    const monthNum = Number(todayKey.slice(0, 2));
    const dayNum = Number(todayKey.slice(3, 5));

    // If an entry already exists for today's MM-DD, open it for editing
    const existing = churchSaintBios[todayKey];
    if (existing) {
      setFormState({
        mode: 'edit',
        dateKey: existing.dateKey,
        title: existing.title,
        rank: existing.rank,
        summary: existing.summary,
        fullBio: existing.fullBio,
        sourceUrl: existing.sourceUrl ?? '',
      });
      onNotify(
        bi(
          `Đã mở mục Tiểu sử Lịch Chung ngày hôm nay (${todayKey}) để chỉnh sửa.`,
          `Opened today's General Calendar biography (${todayKey}) for editing.`
        )
      );
      return;
    }

    // Look up General Roman Calendar feast for today's MM-DD
    const romanFixed = ROMAN_VIETNAM_CELEBRATIONS.find(
      (cel) => cel.fixedMonth === monthNum && cel.fixedDay === dayNum
    );

    let prefillTitle = romanFixed?.translations?.vi?.title ?? romanFixed?.translations?.en?.title ?? '';
    let prefillRank: ChurchSaintBioRank = romanFixed
      ? mapLiturgicalRankToChurchSaintBioRank(romanFixed.baseRankCode)
      : 'Lễ Nhớ';

    if (!prefillTitle) {
      const resolved = resolveLiturgicalDaySafe({
        instant: now,
        ianaTimezone: tz,
        branchCode: 'UNIVERSAL',
        celebrations: cms.celebrations,
        branchOverrides: [],
        ranks: cms.ranks,
        languageCode: 'vi',
      });
      const generalOpt = resolved.day.availableOptions.find(
        (opt) => opt.optionType === 'GENERAL_MEMORIAL' || opt.optionType === 'VIETNAM_TRADITIONAL'
      );
      if (generalOpt) {
        prefillTitle = generalOpt.title;
        prefillRank = mapLiturgicalRankToChurchSaintBioRank(
          generalOpt.rankCode,
          generalOpt.rankLabel
        );
      } else if (
        resolved.day.primaryCelebration &&
        resolved.day.primaryCelebration.slug !== 'seasonal-default'
      ) {
        prefillTitle = resolved.day.primaryCelebration.title;
        prefillRank = mapLiturgicalRankToChurchSaintBioRank(
          resolved.day.primaryCelebration.rankCode,
          resolved.day.primaryCelebration.rankLabel
        );
      }
    }

    setFormState({
      mode: 'create',
      dateKey: todayKey,
      title: prefillTitle,
      rank: prefillRank,
      summary: '',
      fullBio: '',
      sourceUrl: '',
    });
    onNotify(
      bi(
        `Đã điền sẵn ngày hôm nay (${todayKey})${prefillTitle ? `: ${prefillTitle}` : ''}.`,
        `Prefilled today (${todayKey})${prefillTitle ? `: ${prefillTitle}` : ''}.`
      )
    );
  };

  const handleOpenEdit = (record: ChurchSaintBioRecord) => {
    setFormError(null);
    setFormState({
      mode: 'edit',
      dateKey: record.dateKey,
      title: record.title,
      rank: record.rank,
      summary: record.summary,
      fullBio: record.fullBio,
      sourceUrl: record.sourceUrl ?? '',
    });
  };

  const handleRefreshFromCloud = async () => {
    setRefreshing(true);
    try {
      const res = await refreshChurchSaintBios();
      if (res.ok) {
        setCloudWarning(null);
        onNotify(
          bi(
            `Đã đồng bộ ${Object.keys(res.data).length} mục Tiểu sử Lịch Chung từ Firestore Cloud.`,
            `Synced ${Object.keys(res.data).length} General Calendar bios from Firestore Cloud.`
          )
        );
      } else if (res.permissionDenied) {
        setCloudWarning(
          bi(
            'Firestore Cloud trả về lỗi permission-denied khi đọc collection church_saint_bios. Bộ nhớ đệm cục bộ vẫn được giữ nguyên — vui lòng deploy firestore.rules lên Firebase.',
            'Firestore Cloud returned permission-denied when reading church_saint_bios. Local cache is preserved — please deploy firestore.rules to Firebase.'
          )
        );
      } else {
        setCloudWarning(
          bi(
            `Không thể tải từ Firestore Cloud (đã giữ nguyên bộ nhớ đệm cục bộ): ${res.errorMessage ?? ''}`,
            `Could not fetch from Firestore Cloud (local cache preserved): ${res.errorMessage ?? ''}`
          )
        );
      }
    } finally {
      setRefreshing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState) return;
    setFormError(null);

    const check = validateChurchSaintBioInput({
      dateKey: formState.dateKey,
      title: formState.title,
      rank: formState.rank,
      summary: formState.summary,
      fullBio: formState.fullBio,
      sourceUrl: formState.sourceUrl,
    });
    if (!check.ok) {
      setFormError(check.error);
      return;
    }

    setSaving(true);
    try {
      const result = await saveChurchSaintBio({
        dateKey: formState.dateKey,
        title: formState.title,
        rank: formState.rank,
        summary: formState.summary,
        fullBio: formState.fullBio,
        sourceUrl: formState.sourceUrl,
      });

      if (!result.ok) {
        setFormError(result.error ?? bi('Không thể lưu dữ liệu.', 'Unable to save entry.'));
        return;
      }

      if (result.cloudSynced) {
        setCloudWarning(null);
        onNotify(
          bi(
            `✓ Đã lưu Tiểu sử Lịch Chung (${check.record.dateKey}) và đồng bộ lên Firestore Cloud.`,
            `✓ Saved General Calendar biography (${check.record.dateKey}) and synced to Firestore Cloud.`
          )
        );
      } else {
        setCloudWarning(
          result.warning ??
            bi(
              'Đã lưu cục bộ, nhưng chưa thể đồng bộ lên Firestore Cloud.',
              'Saved locally, but could not sync to Firestore Cloud.'
            )
        );
        onNotify(
          bi(
            `Đã lưu cục bộ mục ${check.record.dateKey} (chưa đồng bộ Cloud — xem cảnh báo).`,
            `Saved ${check.record.dateKey} locally (not synced to Cloud — see warning).`
          )
        );
      }
      setFormState(null);
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      const targetKey = pendingDelete.dateKey;
      const result = await deleteChurchSaintBio(targetKey);
      if (!result.ok) {
        setCloudWarning(result.error ?? bi('Xóa thất bại.', 'Delete failed.'));
      } else if (result.cloudSynced) {
        setCloudWarning(null);
        onNotify(
          bi(
            `✓ Đã xóa Tiểu sử Lịch Chung ngày ${targetKey} khỏi máy và Firestore Cloud.`,
            `✓ Deleted General Calendar biography (${targetKey}) locally and from Firestore Cloud.`
          )
        );
      } else {
        setCloudWarning(result.warning ?? null);
        onNotify(
          bi(
            `Đã xóa mục ${targetKey} khỏi bộ nhớ cục bộ (xem cảnh báo đồng bộ Cloud).`,
            `Deleted ${targetKey} locally (see Cloud sync warning).`
          )
        );
      }
      if (formState?.dateKey === targetKey) {
        setFormState(null);
      }
      setPendingDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6" data-testid="admin-church-saint-bios-editor">
      {/* Header & Action Bar */}
      <section
        className="rounded-2xl border p-5 sm:p-6 space-y-4"
        style={{
          backgroundColor: 'var(--v-bg-elevated)',
          borderColor: 'var(--v-border)',
        }}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--v-accent)' }}>
              <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{bi('Collection: church_saint_bios', 'Collection: church_saint_bios')}</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-semibold">
              {bi(
                `Tiểu sử các Thánh — Lịch Chung (${allRecords.length})`,
                `General Calendar Saint Biographies (${allRecords.length})`
              )}
            </h2>
            <p className="text-xs sm:text-sm" style={{ color: 'var(--v-text-muted)' }}>
              {bi(
                'Quản lý tiểu sử các Thánh theo Lịch Chung Rô-ma (khóa MM-DD, tách biệt hoàn toàn với Hồ sơ các Thánh Gia Đình Vinh Sơn). Hiển thị ở Tầng 2 khi ngày đó không phải lễ riêng Gia Đình Vinh Sơn.',
                'Manage General Roman Calendar saint biographies (keyed by MM-DD, strictly separate from Vincentian Family Saint records). Displayed at Tier 2 when today is not a Vincentian proper feast.'
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="church-bio-fill-today-btn"
              onClick={handleFillToday}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border text-xs sm:text-sm font-semibold min-h-[42px] transition-opacity hover:opacity-85"
              style={{
                borderColor: 'color-mix(in srgb, var(--v-accent) 45%, var(--v-border))',
                backgroundColor: 'var(--v-accent-soft)',
                color: 'var(--v-accent)',
              }}
            >
              <CalendarDays className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{bi('Điền ngày hôm nay', 'Fill Today')}</span>
            </button>

            <button
              type="button"
              data-testid="church-bio-add-btn"
              onClick={handleOpenCreate}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg text-xs sm:text-sm font-semibold min-h-[42px] transition-opacity hover:opacity-90"
              style={{
                backgroundColor: 'var(--v-accent)',
                color: 'var(--v-accent-contrast)',
              }}
            >
              <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{bi('Thêm mới', 'Add New')}</span>
            </button>

            <button
              type="button"
              data-testid="church-bio-refresh-btn"
              onClick={() => void handleRefreshFromCloud()}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg border text-xs sm:text-sm font-semibold min-h-[42px] disabled:opacity-60 transition-opacity hover:opacity-85"
              style={{
                borderColor: 'var(--v-border)',
                backgroundColor: 'var(--v-bg-secondary)',
                color: 'var(--v-text-primary)',
              }}
              title={bi('Tải lại từ Firestore Cloud', 'Reload from Firestore Cloud')}
            >
              <RefreshCw
                className={`w-4 h-4 shrink-0 ${refreshing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{bi('Tải Cloud', 'Sync Cloud')}</span>
            </button>
          </div>
        </div>

        {cloudWarning && (
          <div
            role="alert"
            data-testid="church-bio-cloud-warning"
            className="rounded-xl border px-4 py-3 flex items-start justify-between gap-3 text-xs sm:text-sm"
            style={{
              borderColor: 'var(--v-rubric)',
              backgroundColor: 'color-mix(in srgb, var(--v-rubric) 10%, var(--v-bg-secondary))',
              color: 'var(--v-text-primary)',
            }}
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle
                className="w-4 h-4 shrink-0 mt-0.5"
                style={{ color: 'var(--v-rubric)' }}
                aria-hidden="true"
              />
              <span className="leading-relaxed">{cloudWarning}</span>
            </div>
            <button
              type="button"
              onClick={() => setCloudWarning(null)}
              className="p-1 rounded hover:opacity-75 shrink-0"
              aria-label={bi('Đóng cảnh báo', 'Dismiss warning')}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Search & Month Filter */}
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_220px] gap-3">
          <div className="relative">
            <Search
              className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--v-text-muted)' }}
              aria-hidden="true"
            />
            <input
              type="search"
              data-testid="church-bio-search-input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={bi(
                'Tìm theo tên lễ, tiểu sử ngắn hoặc MM-DD (vd: 12-28)...',
                'Search by title, summary, or MM-DD (e.g. 12-28)...'
              )}
              className="w-full rounded-lg border pl-9 pr-3 py-2.5 text-sm"
              style={{
                backgroundColor: 'var(--v-bg-secondary)',
                borderColor: 'var(--v-border)',
                color: 'var(--v-text-primary)',
              }}
            />
          </div>

          <select
            data-testid="church-bio-month-filter"
            aria-label={bi('Lọc theo tháng', 'Filter by month')}
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            className="rounded-lg border px-3 py-2.5 text-sm font-medium"
            style={{
              backgroundColor: 'var(--v-bg-secondary)',
              borderColor: 'var(--v-border)',
              color: 'var(--v-text-primary)',
            }}
          >
            <option value="ALL">{bi('Tất cả các tháng', 'All months')}</option>
            {MONTH_OPTIONS.map((mm) => {
              const monthNum = Number(mm);
              return (
                <option key={mm} value={mm}>
                  {bi(`Tháng ${monthNum}`, `Month ${monthNum}`)}
                </option>
              );
            })}
          </select>
        </div>
      </section>

      {/* Add / Edit Form */}
      {formState && (
        <form
          onSubmit={handleSubmit}
          data-testid="church-bio-form"
          className="rounded-2xl border p-5 sm:p-6 space-y-4"
          style={{
            backgroundColor: 'var(--v-bg-elevated)',
            borderColor: 'color-mix(in srgb, var(--v-accent) 45%, var(--v-border))',
          }}
        >
          <div className="flex items-center justify-between gap-3 border-b pb-3" style={{ borderColor: 'var(--v-border)' }}>
            <h3 className="text-lg font-semibold">
              {formState.mode === 'edit'
                ? bi(
                    `Chỉnh sửa Tiểu sử Lịch Chung (${formState.dateKey})`,
                    `Edit General Calendar Biography (${formState.dateKey})`
                  )
                : bi('Thêm Tiểu sử Lịch Chung mới', 'Add General Calendar Biography')}
            </h3>
            <button
              type="button"
              onClick={() => {
                setFormState(null);
                setFormError(null);
              }}
              className="p-1.5 rounded-lg border hover:opacity-80"
              style={{ borderColor: 'var(--v-border)' }}
              aria-label={bi('Đóng biểu mẫu', 'Close form')}
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {formError && (
            <div
              role="alert"
              data-testid="church-bio-form-error"
              className="rounded-lg border px-3.5 py-2.5 text-xs sm:text-sm"
              style={{
                borderColor: 'var(--v-rubric)',
                backgroundColor: 'color-mix(in srgb, var(--v-rubric) 10%, var(--v-bg-secondary))',
                color: 'var(--v-rubric)',
              }}
            >
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="space-y-1.5 block">
              <span className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--v-text-muted)' }}>
                {bi('Ngày phụng vụ (MM-DD) *', 'Date Key (MM-DD) *')}
              </span>
              <input
                type="text"
                required
                disabled={formState.mode === 'edit'}
                maxLength={5}
                value={formState.dateKey}
                onChange={(e) =>
                  setFormState((prev) => (prev ? { ...prev, dateKey: e.target.value } : prev))
                }
                placeholder="12-28"
                className="w-full rounded-lg border px-3 py-2 text-sm font-mono disabled:opacity-65"
                style={{
                  backgroundColor: 'var(--v-bg-secondary)',
                  borderColor: 'var(--v-border)',
                  color: 'var(--v-text-primary)',
                }}
              />
              <span className="text-[11px] block" style={{ color: 'var(--v-text-muted)' }}>
                {bi('Định dạng MM-DD (vd: 02-29, 12-28)', 'Format MM-DD (e.g. 02-29, 12-28)')}
              </span>
            </label>

            <label className="space-y-1.5 block sm:col-span-2">
              <span className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--v-text-muted)' }}>
                {bi('Bậc lễ *', 'Liturgical Rank *')}
              </span>
              <select
                value={formState.rank}
                onChange={(e) =>
                  setFormState((prev) =>
                    prev ? { ...prev, rank: e.target.value as ChurchSaintBioRank } : prev
                  )
                }
                className="w-full rounded-lg border px-3 py-2 text-sm"
                style={{
                  backgroundColor: 'var(--v-bg-secondary)',
                  borderColor: 'var(--v-border)',
                  color: 'var(--v-text-primary)',
                }}
              >
                {CHURCH_SAINT_BIO_RANKS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="space-y-1.5 block">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--v-text-muted)' }}>
                {bi('Tên lễ / vị Thánh *', 'Feast / Saint Title *')}
              </span>
              <span className="text-[11px] tabular-nums" style={{ color: 'var(--v-text-muted)' }}>
                {formState.title.trim().length}/{CHURCH_SAINT_BIO_TITLE_MAX_LEN}
              </span>
            </div>
            <input
              type="text"
              required
              maxLength={CHURCH_SAINT_BIO_TITLE_MAX_LEN}
              value={formState.title}
              onChange={(e) =>
                setFormState((prev) => (prev ? { ...prev, title: e.target.value } : prev))
              }
              placeholder={bi(
                'Ví dụ: Các Thánh Anh Hài, Tử đạo',
                'e.g. The Holy Innocents, Martyrs'
              )}
              className="w-full rounded-lg border px-3 py-2 text-sm"
              style={{
                backgroundColor: 'var(--v-bg-secondary)',
                borderColor: 'var(--v-border)',
                color: 'var(--v-text-primary)',
              }}
            />
          </label>

          <label className="space-y-1.5 block">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--v-text-muted)' }}>
                {bi('Tiểu sử ngắn (hiển thị mặc định) *', 'Short Summary (default view) *')}
              </span>
              <span className="text-[11px] tabular-nums" style={{ color: 'var(--v-text-muted)' }}>
                {formState.summary.trim().length}/{CHURCH_SAINT_BIO_SUMMARY_MAX_LEN}
              </span>
            </div>
            <textarea
              required
              rows={3}
              maxLength={CHURCH_SAINT_BIO_SUMMARY_MAX_LEN}
              value={formState.summary}
              onChange={(e) =>
                setFormState((prev) => (prev ? { ...prev, summary: e.target.value } : prev))
              }
              placeholder={bi(
                'Tóm tắt ngắn gọn về cuộc đời và chứng tá đức tin của vị Thánh...',
                'Concise summary of the saint’s life and witness of faith...'
              )}
              className="w-full rounded-lg border px-3 py-2 text-sm leading-relaxed"
              style={{
                backgroundColor: 'var(--v-bg-secondary)',
                borderColor: 'var(--v-border)',
                color: 'var(--v-text-primary)',
              }}
            />
          </label>

          <label className="space-y-1.5 block">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--v-text-muted)' }}>
                {bi('Tiểu sử đầy đủ (khi bấm "Xem đầy đủ")', 'Full Biography (shown on "Read more")')}
              </span>
              <span className="text-[11px] tabular-nums" style={{ color: 'var(--v-text-muted)' }}>
                {formState.fullBio.length}/{CHURCH_SAINT_BIO_FULL_BIO_MAX_LEN}
              </span>
            </div>
            <textarea
              rows={7}
              maxLength={CHURCH_SAINT_BIO_FULL_BIO_MAX_LEN}
              value={formState.fullBio}
              onChange={(e) =>
                setFormState((prev) => (prev ? { ...prev, fullBio: e.target.value } : prev))
              }
              placeholder={bi(
                'Nhập các đoạn tiểu sử chi tiết (dùng dòng trống để tách đoạn)...',
                'Enter full biography paragraphs (separate paragraphs with blank lines)...'
              )}
              className="w-full rounded-lg border px-3 py-2 text-sm leading-relaxed"
              style={{
                backgroundColor: 'var(--v-bg-secondary)',
                borderColor: 'var(--v-border)',
                color: 'var(--v-text-primary)',
              }}
            />
          </label>

          <label className="space-y-1.5 block">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide" style={{ color: 'var(--v-text-muted)' }}>
                {bi('Đường dẫn nguồn tham khảo (tùy chọn)', 'Source URL (optional)')}
              </span>
              <span className="text-[11px] tabular-nums" style={{ color: 'var(--v-text-muted)' }}>
                {formState.sourceUrl.trim().length}/{CHURCH_SAINT_BIO_SOURCE_URL_MAX_LEN}
              </span>
            </div>
            <input
              type="url"
              maxLength={CHURCH_SAINT_BIO_SOURCE_URL_MAX_LEN}
              value={formState.sourceUrl}
              onChange={(e) =>
                setFormState((prev) => (prev ? { ...prev, sourceUrl: e.target.value } : prev))
              }
              placeholder="https://hdgmvietnam.com/..."
              className="w-full rounded-lg border px-3 py-2 text-sm"
              style={{
                backgroundColor: 'var(--v-bg-secondary)',
                borderColor: 'var(--v-border)',
                color: 'var(--v-text-primary)',
              }}
            />
          </label>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t" style={{ borderColor: 'var(--v-border)' }}>
            <button
              type="button"
              onClick={() => {
                setFormState(null);
                setFormError(null);
              }}
              className="px-4 py-2 rounded-lg border text-sm font-medium min-h-[42px]"
              style={{
                borderColor: 'var(--v-border)',
                backgroundColor: 'var(--v-bg-secondary)',
                color: 'var(--v-text-primary)',
              }}
            >
              {bi('Hủy', 'Cancel')}
            </button>
            <button
              type="submit"
              data-testid="church-bio-save-btn"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-lg text-sm font-semibold min-h-[42px] disabled:opacity-60 transition-opacity hover:opacity-90"
              style={{
                backgroundColor: 'var(--v-accent)',
                color: 'var(--v-accent-contrast)',
              }}
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{saving ? bi('Đang lưu...', 'Saving...') : bi('Lưu', 'Save')}</span>
            </button>
          </div>
        </form>
      )}

      {/* Records List (sorted 01-01 -> 12-31) */}
      <section
        className="rounded-2xl border p-5 sm:p-6 space-y-3"
        style={{
          backgroundColor: 'var(--v-bg-elevated)',
          borderColor: 'var(--v-border)',
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs" style={{ color: 'var(--v-text-muted)' }}>
          <span>
            {bi(
              `Hiển thị ${filteredRecords.length} / ${allRecords.length} mục (sắp xếp 01-01 → 12-31)`,
              `Showing ${filteredRecords.length} / ${allRecords.length} entries (sorted 01-01 → 12-31)`
            )}
          </span>
          <span className="inline-flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" style={{ color: 'var(--v-accent)' }} aria-hidden="true" />
            {bi('Đồng bộ 2 lớp: localStorage + IndexedDB + Firestore', '2-layer cache: localStorage + IndexedDB + Firestore')}
          </span>
        </div>

        {filteredRecords.length === 0 ? (
          <div
            className="rounded-xl border border-dashed p-8 text-center space-y-2"
            style={{
              borderColor: 'var(--v-border)',
              backgroundColor: 'var(--v-bg-secondary)',
            }}
          >
            <p className="text-sm font-medium">
              {allRecords.length === 0
                ? bi(
                    'Chưa có mục Tiểu sử Lịch Chung nào.',
                    'No General Calendar Saint biographies yet.'
                  )
                : bi(
                    'Không tìm thấy mục nào khớp bộ lọc hiện tại.',
                    'No entries match the current search/month filter.'
                  )}
            </p>
            <p className="text-xs" style={{ color: 'var(--v-text-muted)' }}>
              {bi(
                'Bấm "Điền ngày hôm nay" hoặc "Thêm mới" để tạo mục đầu tiên.',
                'Click "Fill Today" or "Add New" to create an entry.'
              )}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredRecords.map((item) => (
              <article
                key={item.dateKey}
                data-testid={`church-bio-row-${item.dateKey}`}
                className="rounded-xl border p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                style={{
                  borderColor: 'var(--v-border)',
                  backgroundColor: 'var(--v-bg-secondary)',
                }}
              >
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className="text-xs font-mono font-bold px-2 py-0.5 rounded border tabular-nums"
                      style={{
                        borderColor: 'color-mix(in srgb, var(--v-accent) 40%, var(--v-border))',
                        backgroundColor: 'var(--v-accent-soft)',
                        color: 'var(--v-accent)',
                      }}
                    >
                      {item.dateKey}
                    </span>
                    <span
                      className="text-[11px] font-semibold px-2 py-0.5 rounded border"
                      style={getRankBadgeStyle(item.rank)}
                    >
                      {item.rank}
                    </span>
                    <h4 className="font-editorial text-base font-semibold leading-snug">
                      {item.title}
                    </h4>
                  </div>

                  <p
                    className="text-xs sm:text-sm leading-relaxed line-clamp-3"
                    style={{ color: 'var(--v-text-primary)' }}
                  >
                    {item.summary}
                  </p>

                  {item.sourceUrl && (
                    <a
                      href={item.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium underline underline-offset-2 break-all hover:opacity-80"
                      style={{ color: 'var(--v-accent)' }}
                    >
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{item.sourceUrl}</span>
                    </a>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    data-testid={`church-bio-edit-${item.dateKey}`}
                    onClick={() => handleOpenEdit(item)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold min-h-[36px] hover:opacity-85"
                    style={{
                      borderColor: 'var(--v-border)',
                      backgroundColor: 'var(--v-bg-elevated)',
                      color: 'var(--v-text-primary)',
                    }}
                  >
                    <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{bi('Sửa', 'Edit')}</span>
                  </button>
                  <button
                    type="button"
                    data-testid={`church-bio-delete-${item.dateKey}`}
                    onClick={() => setPendingDelete(item)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold min-h-[36px] hover:opacity-85"
                    style={{
                      borderColor: 'color-mix(in srgb, var(--v-rubric) 40%, var(--v-border))',
                      backgroundColor: 'var(--v-bg-elevated)',
                      color: 'var(--v-rubric)',
                    }}
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{bi('Xóa', 'Delete')}</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Delete Confirmation Modal */}
      {pendingDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-church-bio-title"
        >
          <div
            className="w-full max-w-md rounded-2xl border p-5 sm:p-6 space-y-4 shadow-xl"
            style={{
              backgroundColor: 'var(--v-bg-elevated)',
              borderColor: 'var(--v-border)',
            }}
          >
            <h3 id="delete-church-bio-title" className="text-lg font-semibold">
              {bi('Xác nhận xóa Tiểu sử Lịch Chung', 'Confirm Delete General Calendar Bio')}
            </h3>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--v-text-muted)' }}>
              {bi(
                `Bạn có chắc muốn xóa vĩnh viễn tiểu sử ngày ${pendingDelete.dateKey} (${pendingDelete.title})? Hành động này sẽ xóa cả bản lưu trên Firestore Cloud và bộ nhớ cục bộ.`,
                `Are you sure you want to permanently delete the biography for ${pendingDelete.dateKey} (${pendingDelete.title})? This removes it from Firestore Cloud and local cache.`
              )}
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setPendingDelete(null)}
                className="px-4 py-2 rounded-lg border text-sm font-medium min-h-[40px]"
                style={{
                  borderColor: 'var(--v-border)',
                  backgroundColor: 'var(--v-bg-secondary)',
                }}
              >
                {bi('Hủy', 'Cancel')}
              </button>
              <button
                type="button"
                data-testid="church-bio-confirm-delete-btn"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold min-h-[40px] disabled:opacity-60"
                style={{
                  backgroundColor: 'var(--v-rubric)',
                  color: '#ffffff',
                }}
              >
                {deleting ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                )}
                <span>{deleting ? bi('Đang xóa...', 'Deleting...') : bi('Xác nhận xóa', 'Confirm Delete')}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
