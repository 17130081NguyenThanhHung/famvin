import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  CloudUpload,
  ExternalLink,
  Save,
  Search,
  Sparkles,
} from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import type {
  BranchOverrideRecord,
  CelebrationRecord,
  HourSectionItem,
  LiturgicalColor,
} from '../../types/liturgy';
import { LITURGICAL_COLOR_NAMES, pickLocalized } from '../../lib/i18n';
import {
  loadVincentianMissal,
  type VincentianMissalArchive,
} from '../../lib/vincentian-missal-loader';
import {
  auditVincentianFeastConnections,
  type VincentianFeastConnectionAudit,
} from '../../services/vincentian-calendar-audit';
import {
  APP_ADMIN_LOCALES,
  APP_ADMIN_LOCALE_META,
  AdminLocaleTabBar,
  LocaleCoverageBadges,
  type AppAdminLocale,
  type LocaleFilledMap,
} from './AdminLocaleTabBar';

interface AdminVincentianFeastEditorProps {
  lang: string;
  onNotify: (message: string) => void;
  onPreviewFeastInLiturgy?: (month: number, day: number) => void;
}

interface FeastLocaleDraft {
  title: string;
  subtitle: string;
  saintShortBio: string;
  saintQuote: string;
  properCollect: string;
}

const MANAGED_BRANCH_CODES = ['CM', 'DC', 'SSVP', 'JMV', 'VINCENTIAN_FAMILY'];

const COLLECT_TITLE_BY_LANG: Record<AppAdminLocale, string> = {
  vi: 'Lời nguyện',
  en: 'Collect',
  fr: 'Oraison',
  es: 'Oración colecta',
  it: 'Orazione',
};

function formatDayMonth(day?: number, month?: number): string {
  const d = String(day ?? 1).padStart(2, '0');
  const m = String(month ?? 1).padStart(2, '0');
  return `${d}/${m}`;
}

function extractProperCollectByLang(
  hoursBundle: Partial<Record<string, HourSectionItem[]>> | undefined,
  locale: AppAdminLocale
): string {
  if (!hoursBundle) return '';
  const morning = hoursBundle.MORNING_PRAYER ?? hoursBundle.EVENING_PRAYER_2 ?? [];
  const collectSec = morning.find((s) =>
    /lời\s*nguyện|collect|oratio|oraison|oración|orazione/i.test(
      (s.titleByLang.vi ?? s.titleByLang.en ?? '').toLowerCase()
    )
  );
  if (!collectSec) return '';
  const blocks = collectSec.blocksByLang[locale] ?? [];
  return blocks
    .map((b) => b.text ?? b.lines?.join('\n') ?? '')
    .filter(Boolean)
    .join('\n');
}

function getFeastLocaleFilledMap(
  cel: CelebrationRecord,
  saint: { translations: Record<string, { shortBio?: string; famousQuote?: string }> } | undefined,
  hoursBundle: Partial<Record<string, HourSectionItem[]>> | undefined,
  drafts?: Partial<Record<AppAdminLocale, FeastLocaleDraft>>
): LocaleFilledMap {
  const map: LocaleFilledMap = {};
  for (const lc of APP_ADMIN_LOCALES) {
    const draft = drafts?.[lc];
    if (draft) {
      map[lc] = Boolean(
        draft.title.trim() ||
          draft.subtitle.trim() ||
          draft.saintShortBio.trim() ||
          draft.saintQuote.trim() ||
          draft.properCollect.trim()
      );
      continue;
    }
    const tr = cel.translations[lc];
    const sTr = saint?.translations[lc];
    const collectText = extractProperCollectByLang(hoursBundle, lc);
    map[lc] = Boolean(
      tr?.title?.trim() ||
        tr?.subtitle?.trim() ||
        sTr?.shortBio?.trim() ||
        sTr?.famousQuote?.trim() ||
        collectText.trim()
    );
  }
  return map;
}

export function AdminVincentianFeastEditor({
  lang,
  onNotify,
  onPreviewFeastInLiturgy,
}: AdminVincentianFeastEditorProps) {
  const { cms, updateCms, publishCmsToCloud, cloudSyncStatus } = useAppData();
  const bi = (viText: string, enText: string) => (lang === 'vi' ? viText : enText);

  const [missalArchive, setMissalArchive] = useState<VincentianMissalArchive | null>(null);
  useEffect(() => {
    let active = true;
    void loadVincentianMissal().then((archive) => {
      if (active) setMissalArchive(archive);
    });
    return () => {
      active = false;
    };
  }, []);

  const feastAudits: VincentianFeastConnectionAudit[] = useMemo(
    () =>
      auditVincentianFeastConnections({
        celebrations: cms.celebrations,
        saints: cms.saints,
        hoursContent: cms.hoursContent,
        hourSlotOverrides: cms.hourSlotOverrides,
        missalArchive,
      }),
    [cms.celebrations, cms.saints, cms.hoursContent, cms.hourSlotOverrides, missalArchive]
  );

  const connectedCount = useMemo(
    () => feastAudits.filter((item) => item.isConnectedToHours).length,
    [feastAudits]
  );
  const missalConnectedCount = useMemo(
    () => feastAudits.filter((item) => item.hasMissalProper).length,
    [feastAudits]
  );

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMonth, setSelectedMonth] = useState<number>(0); // 0 = All months
  const [selectedId, setSelectedId] = useState<string>(
    () => feastAudits[0]?.celebration.id ?? ''
  );

  const filteredAudits = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return feastAudits.filter((item) => {
      if (selectedMonth > 0 && item.month !== selectedMonth) return false;
      if (!q) return true;
      const c = item.celebration;
      const viTitle = (c.translations.vi?.title ?? '').toLowerCase();
      const enTitle = (c.translations.en?.title ?? '').toLowerCase();
      return (
        viTitle.includes(q) ||
        enTitle.includes(q) ||
        item.ddmm.includes(q) ||
        `${item.day}/${item.month}`.includes(q) ||
        c.slug.toLowerCase().includes(q)
      );
    });
  }, [feastAudits, searchQuery, selectedMonth]);

  const selectedAudit = useMemo(
    () =>
      feastAudits.find((a) => a.celebration.id === selectedId) ??
      filteredAudits[0] ??
      feastAudits[0],
    [feastAudits, filteredAudits, selectedId]
  );
  const selectedCelebration: CelebrationRecord | undefined = selectedAudit?.celebration;

  const primarySaint = useMemo(() => {
    if (!selectedCelebration?.linkedSaintIds?.length) return undefined;
    return cms.saints.find((s) => s.id === selectedCelebration.linkedSaintIds[0]);
  }, [cms.saints, selectedCelebration]);

  const [editLang, setEditLang] = useState<AppAdminLocale>('vi');
  const [editDay, setEditDay] = useState<number>(1);
  const [editMonth, setEditMonth] = useState<number>(1);
  const [editTitle, setEditTitle] = useState<string>('');
  const [editSubtitle, setEditSubtitle] = useState<string>('');
  const [editBaseRank, setEditBaseRank] = useState<string>('MEMORIAL_OPTIONAL');
  const [editColor, setEditColor] = useState<LiturgicalColor>('WHITE');
  const [editSaintShortBio, setEditSaintShortBio] = useState<string>('');
  const [editSaintQuote, setEditSaintQuote] = useState<string>('');
  const [editProperCollect, setEditProperCollect] = useState<string>('');
  const [branchRanks, setBranchRanks] = useState<Record<string, string>>({});
  const [localeDrafts, setLocaleDrafts] = useState<
    Partial<Record<AppAdminLocale, FeastLocaleDraft>>
  >({});

  const readFeastLocaleFields = (
    cel: CelebrationRecord,
    lc: AppAdminLocale,
    draftsMap: Partial<Record<AppAdminLocale, FeastLocaleDraft>>
  ): FeastLocaleDraft => {
    const draft = draftsMap[lc];
    if (draft) return draft;
    return {
      title: cel.translations[lc]?.title ?? '',
      subtitle: cel.translations[lc]?.subtitle ?? '',
      saintShortBio: primarySaint?.translations[lc]?.shortBio ?? '',
      saintQuote: primarySaint?.translations[lc]?.famousQuote ?? '',
      properCollect: extractProperCollectByLang(cms.hoursContent[cel.slug], lc),
    };
  };

  useEffect(() => {
    if (!selectedCelebration) return;
    setLocaleDrafts({});
    setEditDay(selectedCelebration.fixedDay ?? 1);
    setEditMonth(selectedCelebration.fixedMonth ?? 1);
    setEditBaseRank(selectedCelebration.baseRankCode);
    setEditColor(selectedCelebration.liturgicalColor);

    const initial = readFeastLocaleFields(selectedCelebration, editLang, {});
    setEditTitle(initial.title);
    setEditSubtitle(initial.subtitle);
    setEditSaintShortBio(initial.saintShortBio);
    setEditSaintQuote(initial.saintQuote);
    setEditProperCollect(initial.properCollect);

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCelebration?.id, primarySaint?.id]);

  const handleSwitchEditLang = (nextLang: AppAdminLocale) => {
    if (nextLang === editLang || !selectedCelebration) return;
    const currentDraft: FeastLocaleDraft = {
      title: editTitle,
      subtitle: editSubtitle,
      saintShortBio: editSaintShortBio,
      saintQuote: editSaintQuote,
      properCollect: editProperCollect,
    };
    const nextDrafts: Partial<Record<AppAdminLocale, FeastLocaleDraft>> = {
      ...localeDrafts,
      [editLang]: currentDraft,
    };
    setLocaleDrafts(nextDrafts);
    const loaded = readFeastLocaleFields(selectedCelebration, nextLang, nextDrafts);
    setEditTitle(loaded.title);
    setEditSubtitle(loaded.subtitle);
    setEditSaintShortBio(loaded.saintShortBio);
    setEditSaintQuote(loaded.saintQuote);
    setEditProperCollect(loaded.properCollect);
    setEditLang(nextLang);
  };

  const activeFilledMap = useMemo<LocaleFilledMap>(() => {
    if (!selectedCelebration) return {};
    return getFeastLocaleFilledMap(
      selectedCelebration,
      primarySaint,
      cms.hoursContent[selectedCelebration.slug],
      {
        ...localeDrafts,
        [editLang]: {
          title: editTitle,
          subtitle: editSubtitle,
          saintShortBio: editSaintShortBio,
          saintQuote: editSaintQuote,
          properCollect: editProperCollect,
        },
      }
    );
  }, [
    selectedCelebration,
    primarySaint,
    cms.hoursContent,
    localeDrafts,
    editLang,
    editTitle,
    editSubtitle,
    editSaintShortBio,
    editSaintQuote,
    editProperCollect,
  ]);

  if (!selectedCelebration) {
    return null;
  }

  const applyChangesToCms = () => {
    const safeDay = Math.max(1, Math.min(31, Math.floor(Number(editDay) || 1)));
    const safeMonth = Math.max(1, Math.min(12, Math.floor(Number(editMonth) || 1)));
    const celId = selectedCelebration.id;
    const celSlug = selectedCelebration.slug;

    const allDraftsToCommit: Partial<Record<AppAdminLocale, FeastLocaleDraft>> = {
      ...localeDrafts,
      [editLang]: {
        title: editTitle,
        subtitle: editSubtitle,
        saintShortBio: editSaintShortBio,
        saintQuote: editSaintQuote,
        properCollect: editProperCollect,
      },
    };

    updateCms((prev) => {
      // 1. Update celebration date, 5-lang title/subtitle, rank, color
      const nextCelebrations = prev.celebrations.map((c) => {
        if (c.id !== celId) return c;
        const nextTranslations = { ...c.translations };
        for (const lc of APP_ADMIN_LOCALES) {
          const draft = allDraftsToCommit[lc];
          if (!draft) continue;
          const existing = c.translations[lc];
          const trimmedTitle = draft.title.trim();
          const trimmedSubtitle = draft.subtitle.trim();
          if (!trimmedTitle && !trimmedSubtitle && !existing) continue;
          nextTranslations[lc] = {
            ...(existing ?? { title: trimmedTitle }),
            title: trimmedTitle || existing?.title || (lc === 'vi' ? c.slug : ''),
            subtitle: trimmedSubtitle || undefined,
          };
        }
        return {
          ...c,
          fixedDay: safeDay,
          fixedMonth: safeMonth,
          baseRankCode: editBaseRank,
          liturgicalColor: editColor,
          translations: nextTranslations,
        };
      });

      // 2. Sync primary linked Saint feast date + 5-lang biography & quote
      const nextSaints = primarySaint
        ? prev.saints.map((s) => {
            if (s.id !== primarySaint.id) return s;
            const nextSaintTranslations = { ...s.translations };
            for (const lc of APP_ADMIN_LOCALES) {
              const draft = allDraftsToCommit[lc];
              if (!draft) continue;
              const existing = s.translations[lc];
              const trimmedBio = draft.saintShortBio.trim();
              const trimmedQuote = draft.saintQuote.trim();
              if (!trimmedBio && !trimmedQuote && !existing) continue;
              const fallbackName =
                existing?.fullName ||
                draft.title.trim() ||
                s.translations.vi?.fullName ||
                s.id;
              nextSaintTranslations[lc] = {
                ...(existing ?? {
                  fullName: fallbackName,
                  religiousTitle: '',
                  countryName: '',
                  shortBio: '',
                  fullBiography: '',
                }),
                shortBio: trimmedBio || existing?.shortBio || '',
                famousQuote: trimmedQuote || existing?.famousQuote || '',
              };
            }
            return {
              ...s,
              feastDay: safeDay,
              feastMonth: safeMonth,
              translations: nextSaintTranslations,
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

      // 4. Update Proper Collect ("Lời nguyện riêng") across edited locales in hoursContent[celSlug]
      const nextHoursContent = { ...prev.hoursContent };
      const collectEntries = APP_ADMIN_LOCALES.filter((lc) =>
        Boolean(allDraftsToCommit[lc]?.properCollect.trim())
      );
      if (collectEntries.length > 0) {
        const existingBundle = { ...(nextHoursContent[celSlug] ?? {}) };
        const upsertCollect = (sections: HourSectionItem[] | undefined): HourSectionItem[] => {
          const idx = (sections ?? []).findIndex((s) =>
            /lời\s*nguyện|collect|oratio|oraison|oración|orazione/i.test(
              (s.titleByLang.vi ?? s.titleByLang.en ?? '').toLowerCase()
            )
          );
          const existingSec = idx >= 0 && sections ? sections[idx] : undefined;
          const nextTitleByLang = {
            ...COLLECT_TITLE_BY_LANG,
            ...(existingSec?.titleByLang ?? {}),
          };
          const nextBlocksByLang = { ...(existingSec?.blocksByLang ?? {}) };
          for (const lc of APP_ADMIN_LOCALES) {
            const draft = allDraftsToCommit[lc];
            if (!draft) continue;
            const trimmed = draft.properCollect.trim();
            if (trimmed) {
              nextBlocksByLang[lc] = [{ type: 'paragraph', text: trimmed }];
            }
          }
          const collectSection: HourSectionItem = {
            ...(existingSec ?? {}),
            id: existingSec?.id ?? `${celSlug}-proper-collect`,
            titleByLang: nextTitleByLang,
            blocksByLang: nextBlocksByLang,
          };
          if (!sections || sections.length === 0) return [collectSection];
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

    setLocaleDrafts({});

    const displaySavedTitle =
      allDraftsToCommit.vi?.title.trim() ||
      editTitle.trim() ||
      selectedCelebration.translations.vi?.title ||
      selectedCelebration.slug;

    onNotify(
      bi(
        `Đã lưu thay đổi cho lễ "${displaySavedTitle}" (${formatDayMonth(safeDay, safeMonth)}) vào IndexedDB.`,
        `Saved updates for "${displaySavedTitle}" (${formatDayMonth(safeDay, safeMonth)}) to IndexedDB.`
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
                `Kiểm tra & Biên tập Lịch Riêng Gia Đình Vinh Sơn (${feastAudits.length} ngày lễ)`,
                `Vincentian Family Proper Calendar Inspector & Editor (${feastAudits.length} feasts)`
              )}
            </h3>
          </div>
          <p className="text-xs sm:text-sm mt-1" style={{ color: 'var(--v-text-muted)' }}>
            {bi(
              'Tra cứu nhanh theo thứ tự Tháng 1 → Tháng 12, kiểm tra trạng thái kết nối Giờ Kinh & Sách Lễ, chỉnh sửa bậc lễ và mở xem thử trực tiếp trong trang Phụng Vụ.',
              'Inspect feasts chronologically (Jan–Dec), verify Hours & Missal connection status, edit branch ranks, and preview directly in Liturgy.'
            )}
          </p>
        </div>

        {/* Summary Connection Counters */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-semibold"
            style={{
              backgroundColor: 'color-mix(in srgb, #15803d 12%, var(--v-bg-secondary))',
              borderColor: 'color-mix(in srgb, #15803d 30%, var(--v-border))',
              color: '#15803d',
            }}
          >
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>
              {bi(
                `Đã kết nối Giờ Kinh: ${connectedCount}/${feastAudits.length}`,
                `Connected to Hours: ${connectedCount}/${feastAudits.length}`
              )}
            </span>
          </span>
          {missalConnectedCount > 0 && (
            <span
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-medium"
              style={{
                backgroundColor: 'var(--v-bg-secondary)',
                borderColor: 'var(--v-border)',
                color: 'var(--v-text-muted)',
              }}
            >
              {bi(
                `Sách Lễ GĐVS: ${missalConnectedCount} lễ`,
                `Vincentian Missal: ${missalConnectedCount}`
              )}
            </span>
          )}
        </div>
      </div>

      {/* Month Quick Filter Strip */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        <button
          type="button"
          onClick={() => setSelectedMonth(0)}
          className="px-2.5 py-1 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 transition-colors"
          style={{
            backgroundColor: selectedMonth === 0 ? 'var(--v-accent)' : 'var(--v-bg-secondary)',
            borderColor: selectedMonth === 0 ? 'var(--v-accent)' : 'var(--v-border)',
            color: selectedMonth === 0 ? 'var(--v-accent-contrast)' : 'var(--v-text-muted)',
          }}
        >
          {bi(`Tất cả (${feastAudits.length})`, `All (${feastAudits.length})`)}
        </button>
        {Array.from({ length: 12 }, (_, idx) => idx + 1).map((m) => {
          const count = feastAudits.filter((a) => a.month === m).length;
          const active = selectedMonth === m;
          return (
            <button
              key={m}
              type="button"
              onClick={() => setSelectedMonth(m)}
              className="px-2.5 py-1 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 transition-colors"
              style={{
                backgroundColor: active ? 'var(--v-accent)' : 'var(--v-bg-secondary)',
                borderColor: active ? 'var(--v-accent)' : 'var(--v-border)',
                color: active ? 'var(--v-accent-contrast)' : 'var(--v-text-muted)',
              }}
            >
              {bi(`Th.${m}`, `M${m}`)} ({count})
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Searchable chronological catalog of all Vincentian feasts with connection status & 1-click Preview */}
        <div className="lg:col-span-6 space-y-2.5">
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
                'Tìm theo tên thánh hoặc ngày (vd: 10/12, 18/12, Durando, 27/09)...',
                'Search by saint name or date (e.g. 10/12, Durando, 27/09)...'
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
            data-testid="vincentian-feast-inspector-list"
            className="max-h-[520px] overflow-y-auto rounded-xl border divide-y"
            style={{ borderColor: 'var(--v-border)' }}
          >
            {filteredAudits.map((audit) => {
              const cel = audit.celebration;
              const active = cel.id === selectedCelebration.id;
              const title = pickLocalized(cel.translations, lang)?.title ?? cel.slug;
              return (
                <div
                  key={cel.id}
                  className="px-3 py-2.5 flex items-center justify-between gap-2 transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--v-accent-soft)' : 'transparent',
                    borderColor: 'var(--v-border)',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setSelectedId(cel.id)}
                    className="flex-1 min-w-0 text-left flex items-start gap-2.5"
                    style={{
                      color: active ? 'var(--v-accent)' : 'var(--v-text-primary)',
                    }}
                  >
                    <span
                      className="text-xs font-mono font-bold px-2 py-0.5 rounded shrink-0 mt-0.5"
                      style={{
                        backgroundColor: active ? 'var(--v-accent)' : 'var(--v-bg-secondary)',
                        color: active ? 'var(--v-accent-contrast)' : 'var(--v-text-muted)',
                      }}
                    >
                      {audit.ddmm}
                    </span>
                    <span className="min-w-0 flex-1 space-y-1">
                      <span className="block text-xs sm:text-sm font-medium truncate">
                        {title}
                      </span>
                      <span className="flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span
                          className="inline-flex items-center gap-1 font-semibold"
                          style={{
                            color: audit.isConnectedToHours ? '#15803d' : 'var(--v-rubric)',
                          }}
                        >
                          <CheckCircle2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span>{bi(audit.statusLabelVi, audit.statusLabelEn)}</span>
                        </span>
                        {audit.hasProperCollect && (
                          <span style={{ color: 'var(--v-text-muted)' }}>
                            · {bi('Có Lời nguyện riêng', 'Proper Collect')}
                          </span>
                        )}
                        {audit.adventMode === 'PRIVILEGED_COMMEMORATION' && (
                          <span style={{ color: 'var(--v-accent)' }}>
                            · {bi('Kỷ niệm (17–24/12)', 'Commemoration (Dec 17–24)')}
                          </span>
                        )}
                      </span>
                      <span className="block pt-0.5">
                        <LocaleCoverageBadges
                          filledMap={getFeastLocaleFilledMap(
                            cel,
                            cel.linkedSaintIds?.length
                              ? cms.saints.find((s) => s.id === cel.linkedSaintIds[0])
                              : undefined,
                            cms.hoursContent[cel.slug]
                          )}
                        />
                      </span>
                    </span>
                  </button>

                  {onPreviewFeastInLiturgy && audit.isConnectedToHours && (
                    <button
                      type="button"
                      data-testid={`preview-feast-${cel.slug}`}
                      aria-label={bi(
                        `Mở xem thử ${title} trong Phụng Vụ`,
                        `Preview ${title} in Liturgy`
                      )}
                      onClick={() => onPreviewFeastInLiturgy(audit.month, audit.day)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold shrink-0 transition-opacity hover:opacity-85 min-h-[34px]"
                      style={{
                        borderColor: 'var(--v-accent)',
                        color: 'var(--v-accent)',
                        backgroundColor: 'var(--v-bg-elevated)',
                      }}
                    >
                      <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span className="hidden sm:inline">
                        {bi('Mở xem thử trong Phụng Vụ', 'Preview in Liturgy')}
                      </span>
                      <span className="sm:hidden">{bi('Xem thử', 'Preview')}</span>
                    </button>
                  )}
                </div>
              );
            })}
            {filteredAudits.length === 0 && (
              <p className="p-4 text-xs text-center" style={{ color: 'var(--v-text-muted)' }}>
                {bi('Không tìm thấy ngày lễ phù hợp.', 'No matching feasts found.')}
              </p>
            )}
          </div>
        </div>

        {/* Right: Detailed editor for the selected Vincentian celebration */}
        <div
          className="lg:col-span-6 rounded-xl border p-4 sm:p-5 space-y-4"
          style={{
            borderColor: 'var(--v-border)',
            backgroundColor: 'var(--v-bg-secondary)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b" style={{ borderColor: 'var(--v-border)' }}>
            <div className="flex items-center gap-2 min-w-0">
              <Calendar className="w-4 h-4 shrink-0" style={{ color: 'var(--v-accent)' }} aria-hidden="true" />
              <span className="font-semibold text-sm truncate">
                {formatDayMonth(editDay, editMonth)} · {selectedCelebration.slug}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {onPreviewFeastInLiturgy && (
                <button
                  type="button"
                  data-testid="preview-selected-feast-btn"
                  onClick={() => onPreviewFeastInLiturgy(editMonth, editDay)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-opacity hover:opacity-90"
                  style={{
                    backgroundColor: 'var(--v-accent)',
                    color: 'var(--v-accent-contrast)',
                  }}
                >
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {bi(
                      `Mở xem thử trong Phụng Vụ (${formatDayMonth(editDay, editMonth)})`,
                      `Preview in Liturgy (${formatDayMonth(editDay, editMonth)})`
                    )}
                  </span>
                </button>
              )}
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

          {/* 5-Language Locale Tab Bar */}
          <div className="space-y-1.5">
            <AdminLocaleTabBar
              activeLang={editLang}
              onChange={handleSwitchEditLang}
              filledMap={activeFilledMap}
              requiredLocales={['vi']}
              testId="admin-feast-locale-tabs"
            />
          </div>

          {/* Title & Subtitle */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 text-xs font-medium">
              <span style={{ color: 'var(--v-text-muted)' }}>
                {bi('Tên ngày lễ', 'Feast Title')} ({APP_ADMIN_LOCALE_META[editLang].label})
              </span>
              <input
                type="text"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                placeholder={
                  editLang !== 'vi'
                    ? selectedCelebration.translations.vi?.title || ''
                    : undefined
                }
                className="w-full rounded-lg border px-3 py-2 text-sm"
                style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
              />
            </label>
            <label className="space-y-1 text-xs font-medium">
              <span style={{ color: 'var(--v-text-muted)' }}>
                {bi('Phụ đề / Ghi chú ngắn', 'Subtitle / Note')} ({editLang.toUpperCase()})
              </span>
              <input
                type="text"
                value={editSubtitle}
                onChange={(e) => setEditSubtitle(e.target.value)}
                placeholder={
                  editLang !== 'vi'
                    ? selectedCelebration.translations.vi?.subtitle || ''
                    : undefined
                }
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
                  `Tiểu sử tóm tắt liên thông Di Sản (${primarySaint.translations[editLang]?.fullName ?? primarySaint.translations.vi?.fullName ?? primarySaint.id} · ${editLang.toUpperCase()}):`,
                  `Linked Heritage Biography (${primarySaint.translations[editLang]?.fullName ?? primarySaint.translations.en?.fullName ?? primarySaint.id} · ${editLang.toUpperCase()}):`
                )}
              </p>
              <textarea
                rows={3}
                value={editSaintShortBio}
                onChange={(e) => setEditSaintShortBio(e.target.value)}
                placeholder={
                  editLang !== 'vi'
                    ? primarySaint.translations.vi?.shortBio || ''
                    : undefined
                }
                className="w-full rounded-lg border px-3 py-2 text-sm leading-relaxed"
                style={{ backgroundColor: 'var(--v-bg-elevated)', borderColor: 'var(--v-border)' }}
              />
              <input
                type="text"
                value={editSaintQuote}
                onChange={(e) => setEditSaintQuote(e.target.value)}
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
                `Lời Nguyện Riêng (${editLang.toUpperCase()} — tự động ghép vào cuối Kinh Sáng & Kinh Chiều trên nền 4 Tuần Thánh Vịnh):`,
                `Proper Collect (${editLang.toUpperCase()} — automatically overlaid onto Morning & Evening Prayer over the 4-Week Psalter):`
              )}
            </label>
            <textarea
              rows={3}
              value={editProperCollect}
              onChange={(e) => setEditProperCollect(e.target.value)}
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
