import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, CloudUpload, Save, Search, Sparkles } from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import type {
  BranchOverrideRecord,
  CelebrationRecord,
  HourSectionItem,
  LiturgicalColor,
} from '../../types/liturgy';
import { LITURGICAL_COLOR_NAMES, pickLocalized } from '../../lib/i18n';

interface AdminVincentianFeastEditorProps {
  lang: string;
  onNotify: (message: string) => void;
}

const MANAGED_BRANCH_CODES = ['CM', 'DC', 'SSVP', 'JMV', 'VINCENTIAN_FAMILY'];

function formatDayMonth(day?: number, month?: number): string {
  const d = String(day ?? 1).padStart(2, '0');
  const m = String(month ?? 1).padStart(2, '0');
  return `${d}/${m}`;
}

function extractProperCollectVi(
  hoursBundle: Partial<Record<string, HourSectionItem[]>> | undefined
): string {
  if (!hoursBundle) return '';
  const morning = hoursBundle.MORNING_PRAYER ?? hoursBundle.EVENING_PRAYER_2 ?? [];
  const collectSec = morning.find((s) =>
    /lời\s*nguyện|collect|oratio/i.test((s.titleByLang.vi ?? s.titleByLang.en ?? '').toLowerCase())
  );
  if (!collectSec) return '';
  const blocks = collectSec.blocksByLang.vi ?? [];
  return blocks
    .map((b) => b.text ?? b.lines?.join('\n') ?? '')
    .filter(Boolean)
    .join('\n');
}

export function AdminVincentianFeastEditor({
  lang,
  onNotify,
}: AdminVincentianFeastEditorProps) {
  const { cms, updateCms, publishCmsToCloud, cloudSyncStatus } = useAppData();
  const bi = (viText: string, enText: string) => (lang === 'vi' ? viText : enText);

  const vincentianCelebrations = useMemo(() => {
    return cms.celebrations
      .filter(
        (c) =>
          c.celebrationType === 'FIXED_DATE' &&
          (c.calendarScope === 'VINCENTIAN_FAMILY' ||
            c.calendarScope === 'BRANCH_SPECIFIC' ||
            c.id === 'cel-vincent' ||
            c.id === 'cel-conversion-paul')
      )
      .sort((a, b) => {
        const am = a.fixedMonth ?? 13;
        const bm = b.fixedMonth ?? 13;
        if (am !== bm) return am - bm;
        return (a.fixedDay ?? 32) - (b.fixedDay ?? 32);
      });
  }, [cms.celebrations]);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>(
    () => vincentianCelebrations[0]?.id ?? ''
  );

  const filteredCelebrations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return vincentianCelebrations;
    return vincentianCelebrations.filter((c) => {
      const viTitle = (c.translations.vi?.title ?? '').toLowerCase();
      const enTitle = (c.translations.en?.title ?? '').toLowerCase();
      const dateStr = formatDayMonth(c.fixedDay, c.fixedMonth);
      return viTitle.includes(q) || enTitle.includes(q) || dateStr.includes(q) || c.slug.includes(q);
    });
  }, [vincentianCelebrations, searchQuery]);

  const selectedCelebration: CelebrationRecord | undefined = useMemo(
    () =>
      vincentianCelebrations.find((c) => c.id === selectedId) ??
      filteredCelebrations[0] ??
      vincentianCelebrations[0],
    [vincentianCelebrations, filteredCelebrations, selectedId]
  );

  const primarySaint = useMemo(() => {
    if (!selectedCelebration?.linkedSaintIds?.length) return undefined;
    return cms.saints.find((s) => s.id === selectedCelebration.linkedSaintIds[0]);
  }, [cms.saints, selectedCelebration]);

  const [editDay, setEditDay] = useState<number>(1);
  const [editMonth, setEditMonth] = useState<number>(1);
  const [editTitleVi, setEditTitleVi] = useState<string>('');
  const [editSubtitleVi, setEditSubtitleVi] = useState<string>('');
  const [editBaseRank, setEditBaseRank] = useState<string>('MEMORIAL_OPTIONAL');
  const [editColor, setEditColor] = useState<LiturgicalColor>('WHITE');
  const [editSaintShortBioVi, setEditSaintShortBioVi] = useState<string>('');
  const [editSaintQuoteVi, setEditSaintQuoteVi] = useState<string>('');
  const [editProperCollectVi, setEditProperCollectVi] = useState<string>('');
  const [branchRanks, setBranchRanks] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!selectedCelebration) return;
    setEditDay(selectedCelebration.fixedDay ?? 1);
    setEditMonth(selectedCelebration.fixedMonth ?? 1);
    setEditTitleVi(selectedCelebration.translations.vi?.title ?? '');
    setEditSubtitleVi(selectedCelebration.translations.vi?.subtitle ?? '');
    setEditBaseRank(selectedCelebration.baseRankCode);
    setEditColor(selectedCelebration.liturgicalColor);

    setEditSaintShortBioVi(primarySaint?.translations.vi?.shortBio ?? '');
    setEditSaintQuoteVi(primarySaint?.translations.vi?.famousQuote ?? '');
    setEditProperCollectVi(
      extractProperCollectVi(cms.hoursContent[selectedCelebration.slug])
    );

    const nextRanks: Record<string, string> = {};
    for (const code of MANAGED_BRANCH_CODES) {
      const ov = cms.overrides.find(
        (o) =>
          o.branchCode === code &&
          o.celebrationId === selectedCelebration.id &&
          !o.isSuppressed
      );
      nextRanks[code] = ov?.overrideRankCode ?? '';
    }
    setBranchRanks(nextRanks);
  }, [selectedCelebration, primarySaint, cms.hoursContent, cms.overrides]);

  if (!selectedCelebration) {
    return null;
  }

  const applyChangesToCms = () => {
    const safeDay = Math.max(1, Math.min(31, Math.floor(Number(editDay) || 1)));
    const safeMonth = Math.max(1, Math.min(12, Math.floor(Number(editMonth) || 1)));
    const trimmedCollect = editProperCollectVi.trim();
    const celId = selectedCelebration.id;
    const celSlug = selectedCelebration.slug;

    updateCms((prev) => {
      // 1. Update celebration date, title, rank, color
      const nextCelebrations = prev.celebrations.map((c) => {
        if (c.id !== celId) return c;
        return {
          ...c,
          fixedDay: safeDay,
          fixedMonth: safeMonth,
          baseRankCode: editBaseRank,
          liturgicalColor: editColor,
          translations: {
            ...c.translations,
            vi: {
              ...(c.translations.vi ?? { title: editTitleVi.trim() }),
              title: editTitleVi.trim() || c.translations.vi?.title || c.slug,
              subtitle: editSubtitleVi.trim() || undefined,
            },
          },
        };
      });

      // 2. Sync primary linked Saint feast date + biography
      const nextSaints = primarySaint
        ? prev.saints.map((s) => {
            if (s.id !== primarySaint.id) return s;
            return {
              ...s,
              feastDay: safeDay,
              feastMonth: safeMonth,
              translations: {
                ...s.translations,
                vi: {
                  ...(s.translations.vi ?? {
                    fullName: editTitleVi.trim(),
                    religiousTitle: '',
                    countryName: '',
                    shortBio: '',
                    fullBiography: '',
                  }),
                  shortBio: editSaintShortBioVi.trim() || s.translations.vi?.shortBio || '',
                  famousQuote: editSaintQuoteVi.trim() || s.translations.vi?.famousQuote || '',
                },
              },
            };
          })
        : prev.saints;

      // 3. Upsert / remove per-branch rank overrides
      let nextOverrides: BranchOverrideRecord[] = [...prev.overrides];
      for (const branchCode of MANAGED_BRANCH_CODES) {
        const chosenRank = branchRanks[branchCode] ?? '';
        const existingIdx = nextOverrides.findIndex(
          (o) => o.branchCode === branchCode && o.celebrationId === celId
        );
        if (!chosenRank) {
          if (existingIdx >= 0) {
            nextOverrides.splice(existingIdx, 1);
          }
        } else if (existingIdx >= 0) {
          nextOverrides[existingIdx] = {
            ...nextOverrides[existingIdx],
            overrideRankCode: chosenRank,
            isObligatory: true,
            isSuppressed: false,
          };
        } else {
          nextOverrides.push({
            id: `ov-${branchCode.toLowerCase()}-${celId}`,
            branchCode,
            celebrationId: celId,
            overrideRankCode: chosenRank,
            isObligatory: true,
            isSuppressed: false,
            customPrecedenceBoost: 0,
          });
        }
      }

      // 4. Update or clear Proper Collect ("Lời nguyện riêng") in hoursContent[celSlug]
      const nextHoursContent = { ...prev.hoursContent };
      if (trimmedCollect) {
        const collectSection: HourSectionItem = {
          id: `${celSlug}-proper-collect`,
          titleByLang: { vi: 'Lời nguyện', en: 'Collect' },
          blocksByLang: {
            vi: [{ type: 'paragraph', text: trimmedCollect }],
          },
        };
        const existingBundle = { ...(nextHoursContent[celSlug] ?? {}) };
        const upsertCollect = (sections: HourSectionItem[] | undefined): HourSectionItem[] => {
          if (!sections || sections.length === 0) return [collectSection];
          const idx = sections.findIndex((s) =>
            /lời\s*nguyện|collect|oratio/i.test((s.titleByLang.vi ?? s.titleByLang.en ?? '').toLowerCase())
          );
          if (idx >= 0) {
            return sections.map((s, i) => (i === idx ? collectSection : s));
          }
          return [...sections, collectSection];
        };
        existingBundle.MORNING_PRAYER = upsertCollect(existingBundle.MORNING_PRAYER);
        existingBundle.EVENING_PRAYER_2 = upsertCollect(existingBundle.EVENING_PRAYER_2);
        nextHoursContent[celSlug] = existingBundle;
      }

      return {
        ...prev,
        celebrations: nextCelebrations,
        saints: nextSaints,
        overrides: nextOverrides,
        hoursContent: nextHoursContent,
      };
    });

    onNotify(
      bi(
        `Đã lưu thay đổi cho lễ "${editTitleVi.trim()}" (${formatDayMonth(safeDay, safeMonth)}) vào IndexedDB.`,
        `Saved updates for "${editTitleVi.trim()}" (${formatDayMonth(safeDay, safeMonth)}) to IndexedDB.`
      )
    );
  };

  const handleSaveAndPublish = async () => {
    applyChangesToCms();
    setTimeout(() => {
      void publishCmsToCloud();
    }, 60);
  };

  return (
    <section
      data-testid="admin-vincentian-feast-editor"
      className="rounded-2xl border p-5 sm:p-6 space-y-5"
      style={{
        backgroundColor: 'var(--v-bg-elevated)',
        borderColor: 'var(--v-border)',
      }}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-2">
            <Sparkles className="w-4 h-4" style={{ color: 'var(--v-accent)' }} aria-hidden="true" />
            <h3 className="font-editorial text-lg font-semibold">
              {bi(
                `Biên tập Lịch Riêng Các Thánh & Chân Phước Gia Đình Vinh Sơn (${vincentianCelebrations.length} mốc lễ)`,
                `Vincentian Family Saints & Feasts Editor (${vincentianCelebrations.length} milestones)`
              )}
            </h3>
          </div>
          <p className="text-xs sm:text-sm mt-1" style={{ color: 'var(--v-text-muted)' }}>
            {bi(
              'Chỉnh sửa ngày mừng lễ (kể cả ngày tùy chọn như Chân phước Contardo Ferrini 20/10 · 17/10 · 26/10), nâng bậc theo từng nhánh dòng, tiểu sử tóm tắt và Lời nguyện riêng.',
              'Edit feast dates (including optional dates such as Bl. Contardo Ferrini Oct 20 / Oct 17 / Oct 26), branch rank overrides, saint summary biography, and proper Collect.'
            )}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Searchable chronological catalog of all Vincentian feasts */}
        <div className="lg:col-span-5 space-y-2.5">
          <div className="relative">
            <Search
              className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
              style={{ color: 'var(--v-text-muted)' }}
              aria-hidden="true"
            />
            <input
              type="search"
              data-testid="vincentian-feast-search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={bi(
                'Tìm theo tên thánh hoặc ngày (vd: 20/10, 09/05, Contardo)...',
                'Search by saint name or date (e.g. 20/10, Contardo)...'
              )}
              className="w-full rounded-xl border pl-9 pr-3 py-2 text-sm min-h-[42px]"
              style={{
                backgroundColor: 'var(--v-bg-secondary)',
                borderColor: 'var(--v-border)',
                color: 'var(--v-text-primary)',
              }}
            />
          </div>

          <div
            className="max-h-[460px] overflow-y-auto rounded-xl border divide-y"
            style={{ borderColor: 'var(--v-border)' }}
          >
            {filteredCelebrations.map((cel) => {
              const active = cel.id === selectedCelebration.id;
              const title = pickLocalized(cel.translations, lang)?.title ?? cel.slug;
              return (
                <button
                  key={cel.id}
                  type="button"
                  onClick={() => setSelectedId(cel.id)}
                  className="w-full text-left px-3.5 py-2.5 flex items-center gap-3 transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--v-accent-soft)' : 'transparent',
                    color: active ? 'var(--v-accent)' : 'var(--v-text-primary)',
                    borderColor: 'var(--v-border)',
                  }}
                >
                  <span
                    className="text-xs font-mono font-bold px-2 py-0.5 rounded shrink-0"
                    style={{
                      backgroundColor: active ? 'var(--v-accent)' : 'var(--v-bg-secondary)',
                      color: active ? 'var(--v-accent-contrast)' : 'var(--v-text-muted)',
                    }}
                  >
                    {formatDayMonth(cel.fixedDay, cel.fixedMonth)}
                  </span>
                  <span className="text-xs sm:text-sm font-medium truncate">{title}</span>
                </button>
              );
            })}
            {filteredCelebrations.length === 0 && (
              <p className="p-4 text-xs text-center" style={{ color: 'var(--v-text-muted)' }}>
                {bi('Không tìm thấy ngày lễ phù hợp.', 'No matching feasts found.')}
              </p>
            )}
          </div>
        </div>

        {/* Right: Detailed editor for the selected Vincentian celebration */}
        <div
          className="lg:col-span-7 rounded-xl border p-4 sm:p-5 space-y-4"
          style={{
            borderColor: 'var(--v-border)',
            backgroundColor: 'var(--v-bg-secondary)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b" style={{ borderColor: 'var(--v-border)' }}>
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4" style={{ color: 'var(--v-accent)' }} aria-hidden="true" />
              <span className="font-semibold text-sm">
                {formatDayMonth(editDay, editMonth)} · {selectedCelebration.slug}
              </span>
            </div>
            {selectedCelebration.optionalDates && selectedCelebration.optionalDates.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px]" style={{ color: 'var(--v-text-muted)' }}>
                  {bi('Chọn nhanh ngày tùy chọn:', 'Optional dates:')}
                </span>
                {selectedCelebration.optionalDates.map((opt) => {
                  const isSelected = editMonth === opt.month && editDay === opt.day;
                  return (
                    <button
                      key={`${opt.month}-${opt.day}`}
                      type="button"
                      onClick={() => {
                        setEditMonth(opt.month);
                        setEditDay(opt.day);
                      }}
                      title={opt.note}
                      className="px-2.5 py-1 rounded-md border text-xs font-semibold transition-colors"
                      style={{
                        borderColor: isSelected ? 'var(--v-accent)' : 'var(--v-border)',
                        backgroundColor: isSelected ? 'var(--v-accent)' : 'var(--v-bg-elevated)',
                        color: isSelected ? 'var(--v-accent-contrast)' : 'var(--v-text-primary)',
                      }}
                    >
                      {formatDayMonth(opt.day, opt.month)}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Date, Base Rank & Vestment Color */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <label className="space-y-1 text-xs font-medium">
              <span style={{ color: 'var(--v-text-muted)' }}>{bi('Ngày (1–31)', 'Day (1–31)')}</span>
              <input
                type="number"
                min={1}
                max={31}
                value={editDay}
                onChange={(e) => setEditDay(Number(e.target.value))}
                className="w-full rounded-lg border px-2.5 py-2 text-sm"
                style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
              />
            </label>
            <label className="space-y-1 text-xs font-medium">
              <span style={{ color: 'var(--v-text-muted)' }}>{bi('Tháng (1–12)', 'Month (1–12)')}</span>
              <input
                type="number"
                min={1}
                max={12}
                value={editMonth}
                onChange={(e) => setEditMonth(Number(e.target.value))}
                className="w-full rounded-lg border px-2.5 py-2 text-sm"
                style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
              />
            </label>
            <label className="space-y-1 text-xs font-medium">
              <span style={{ color: 'var(--v-text-muted)' }}>{bi('Bậc lễ gốc', 'Base Rank')}</span>
              <select
                value={editBaseRank}
                onChange={(e) => setEditBaseRank(e.target.value)}
                className="w-full rounded-lg border px-2 py-2 text-xs"
                style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
              >
                {Object.values(cms.ranks).map((r) => (
                  <option key={r.code} value={r.code}>
                    {pickLocalized(r.labels, lang) ?? r.code}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-xs font-medium">
              <span style={{ color: 'var(--v-text-muted)' }}>{bi('Màu áo lễ', 'Color')}</span>
              <select
                value={editColor}
                onChange={(e) => setEditColor(e.target.value as LiturgicalColor)}
                className="w-full rounded-lg border px-2 py-2 text-xs"
                style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
              >
                {(['WHITE', 'RED', 'GREEN', 'VIOLET', 'ROSE'] as LiturgicalColor[]).map((col) => (
                  <option key={col} value={col}>
                    {pickLocalized(LITURGICAL_COLOR_NAMES[col], lang) ?? col}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Title & Subtitle */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 text-xs font-medium">
              <span style={{ color: 'var(--v-text-muted)' }}>{bi('Tên ngày lễ (Tiếng Việt)', 'Feast Title (VI)')}</span>
              <input
                type="text"
                value={editTitleVi}
                onChange={(e) => setEditTitleVi(e.target.value)}
                className="w-full rounded-lg border px-3 py-2 text-sm"
                style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
              />
            </label>
            <label className="space-y-1 text-xs font-medium">
              <span style={{ color: 'var(--v-text-muted)' }}>{bi('Phụ đề / Ghi chú ngắn', 'Subtitle / Note')}</span>
              <input
                type="text"
                value={editSubtitleVi}
                onChange={(e) => setEditSubtitleVi(e.target.value)}
                className="w-full rounded-lg border px-3 py-2 text-sm"
                style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
              />
            </label>
          </div>

          {/* Per-Branch Rank Matrix */}
          <div className="space-y-2">
            <p className="text-xs font-semibold" style={{ color: 'var(--v-text-muted)' }}>
              {bi('Bậc lễ riêng theo từng Nhánh Dòng (để trống = dùng bậc lễ gốc):', 'Branch-Specific Rank Override (blank = use base rank):')}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {MANAGED_BRANCH_CODES.map((code) => (
                <label key={code} className="space-y-1 text-[11px] font-semibold">
                  <span style={{ color: 'var(--v-text-primary)' }}>{code}</span>
                  <select
                    value={branchRanks[code] ?? ''}
                    onChange={(e) =>
                      setBranchRanks((prev) => ({ ...prev, [code]: e.target.value }))
                    }
                    className="w-full rounded-lg border px-2 py-1.5 text-xs font-normal"
                    style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
                  >
                    <option value="">{bi('Mặc định', 'Default')}</option>
                    <option value="SOLEMNITY_PROPER">{bi('Lễ Trọng (Dòng)', 'Proper Solemnity')}</option>
                    <option value="FEAST">{bi('Lễ Kính', 'Feast')}</option>
                    <option value="MEMORIAL_OBLIGATORY">{bi('Lễ Nhớ buộc', 'Oblig. Memorial')}</option>
                    <option value="MEMORIAL_OPTIONAL">{bi('Lễ Nhớ tự do', 'Opt. Memorial')}</option>
                  </select>
                </label>
              ))}
            </div>
          </div>

          {/* Linked Saint Bio */}
          {primarySaint && (
            <div className="space-y-2 pt-2 border-t" style={{ borderColor: 'var(--v-border)' }}>
              <p className="text-xs font-semibold" style={{ color: 'var(--v-text-muted)' }}>
                {bi(
                  `Tiểu sử tóm tắt liên thông Di Sản (${primarySaint.translations.vi?.fullName ?? primarySaint.id}):`,
                  `Linked Heritage Biography (${primarySaint.translations.en?.fullName ?? primarySaint.id}):`
                )}
              </p>
              <textarea
                rows={3}
                value={editSaintShortBioVi}
                onChange={(e) => setEditSaintShortBioVi(e.target.value)}
                className="w-full rounded-lg border px-3 py-2 text-sm leading-relaxed"
                style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
              />
              <input
                type="text"
                value={editSaintQuoteVi}
                onChange={(e) => setEditSaintQuoteVi(e.target.value)}
                placeholder={bi('Câu nói nổi tiếng của vị Thánh / Chân phước...', 'Famous quote...')}
                className="w-full rounded-lg border px-3 py-2 text-xs italic"
                style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
              />
            </div>
          )}

          {/* Proper Collect Prayer */}
          <div className="space-y-1.5 pt-2 border-t" style={{ borderColor: 'var(--v-border)' }}>
            <label className="block text-xs font-semibold" style={{ color: 'var(--v-text-muted)' }}>
              {bi(
                'Lời Nguyện Riêng (Proper Collect — tự động ghép vào cuối Kinh Sáng & Kinh Chiều trên nền 4 Tuần Thánh Vịnh):',
                'Proper Collect (automatically overlaid onto Morning & Evening Prayer over the 4-Week Psalter):'
              )}
            </label>
            <textarea
              rows={3}
              value={editProperCollectVi}
              onChange={(e) => setEditProperCollectVi(e.target.value)}
              placeholder={bi(
                'Nhập Lời nguyện riêng của ngày lễ (để trống nếu dùng Phần Chung / Thánh Vịnh chuẩn)...',
                'Enter proper Collect text (leave empty to use standard Common/Psalter)...'
              )}
              className="w-full rounded-lg border px-3 py-2 text-sm leading-relaxed"
              style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            <button
              type="button"
              data-testid="save-vincentian-feast-btn"
              onClick={applyChangesToCms}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold min-h-[42px]"
              style={{
                backgroundColor: 'var(--v-accent)',
                color: 'var(--v-accent-contrast)',
              }}
            >
              <Save className="w-4 h-4" aria-hidden="true" />
              <span>{bi('Lưu vào IndexedDB', 'Save to IndexedDB')}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleSaveAndPublish()}
              disabled={cloudSyncStatus === 'syncing'}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border text-xs sm:text-sm font-semibold min-h-[42px] disabled:opacity-60"
              style={{
                borderColor: 'var(--v-accent)',
                color: 'var(--v-accent)',
                backgroundColor: 'var(--v-bg-elevated)',
              }}
            >
              <CloudUpload className="w-4 h-4" aria-hidden="true" />
              <span>{bi('Lưu & Đồng bộ Firestore Cloud', 'Save & Sync to Cloud')}</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
