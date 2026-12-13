import React, { useEffect, useMemo, useState } from 'react';
import {
  BookMarked,
  Loader2,
  Search,
  X,
} from 'lucide-react';
import {
  deduplicatePdfSectionIds,
  extractPrimarySeasonalHourSections,
  loadCommons,
  loadCompline,
  loadKpvIndex,
  loadPsalterWeek,
  loadSanctoraleMonth,
  loadSeason,
  loadSolemnities,
  polishKpvPdfSections,
  resolveCommonSlugFromRef,
  type KpvBookIndex,
  type KpvCollectionData,
  type KpvComplineData,
  type KpvPsalterWeekData,
  type KpvSanctoraleEntry,
  type KpvSeasonData,
  type PdfHourSection,
} from '../../lib/kpv-book-loader';
import type { LiturgicalHourType, LiturgicalSeasonCode } from '../../types/liturgy';
import { HOUR_LABELS, pickLocalized, uiLabel } from '../../lib/i18n';
import { StructuredLiturgyRenderer } from './StructuredLiturgyRenderer';
import {
  isScriptureReadingTitle,
  resolveClosingAntiphonForSection,
} from '../../lib/liturgy-block-format';
import { InvitatoryPsalmSelector } from './InvitatoryPsalmSelector';
import { ComplineHymnSelector } from './ComplineHymnSelector';
import { ComplineMarianSelector } from './ComplineMarianSelector';
import {
  applyInvitatoryPsalmSelectionToPdfSections,
  type InvitatoryPsalmId,
} from '../../data/invitatory-psalms';
import {
  applyComplineHymnSelectionToPdfSections,
  applyComplineMarianAndResponsoryToPdfSections,
  applyMiddaySupplementsToPdfSections,
  type ComplineHymnId,
  type ComplineMarianId,
} from '../../data/hour-supplements';

type BookTab =
  | 'PSALTER'
  | 'COMPLINE'
  | 'SANCTORALE'
  | 'COMMONS'
  | 'SOLEMNITIES'
  | 'SEASONS';

interface KpvBookBrowserModalProps {
  open: boolean;
  onClose: () => void;
  lang: string;
  initialPsalterWeek?: 1 | 2 | 3 | 4;
  initialDayOfWeek?: number;
  initialHour?: LiturgicalHourType;
  initialMonth?: number;
  initialSeason?: LiturgicalSeasonCode;
}

const WEEK_ROMAN: Record<1 | 2 | 3 | 4, string> = {
  1: 'I',
  2: 'II',
  3: 'III',
  4: 'IV',
};

const DAY_ORDER = ['0', '1', '2', '3', '4', '5', '6'];
const COMPLINE_DAY_ORDER = ['6', '0', '1', '2', '3', '4', '5'];

function mapLiturgicalSeasonToKpvTab(season?: LiturgicalSeasonCode): 'ADVENT' | 'LENT' | 'EASTER' {
  if (season === 'LENT' || season === 'TRIDUUM') return 'LENT';
  if (season === 'EASTER') return 'EASTER';
  return 'ADVENT';
}

export function KpvBookBrowserModal({
  open,
  onClose,
  lang,
  initialPsalterWeek = 1,
  initialDayOfWeek = 0,
  initialHour = 'MORNING_PRAYER',
  initialMonth = 9,
  initialSeason,
}: KpvBookBrowserModalProps) {
  const [index, setIndex] = useState<KpvBookIndex | null>(null);
  const [activeTab, setActiveTab] = useState<BookTab>('PSALTER');
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);

  // Psalter state
  const [psalterWeek, setPsalterWeek] = useState<1 | 2 | 3 | 4>(initialPsalterWeek);
  const [psalterData, setPsalterData] = useState<KpvPsalterWeekData | null>(null);
  const [psalterDayKey, setPsalterDayKey] = useState<string>(String(initialDayOfWeek));
  const [selectedHour, setSelectedHour] = useState<LiturgicalHourType>(
    initialHour === 'NIGHT_PRAYER' ? 'MORNING_PRAYER' : initialHour
  );

  // Compline state
  const [complineData, setComplineData] = useState<KpvComplineData | null>(null);
  const [complineDayKey, setComplineDayKey] = useState<string>(String(initialDayOfWeek));

  // Sanctorale state
  const [sancMonth, setSancMonth] = useState<number>(initialMonth);
  const [sancSearch, setSancSearch] = useState('');
  const [selectedSancRef, setSelectedSancRef] = useState<{
    month: number;
    mmdd: string;
    id: string;
  }>({ month: 9, mmdd: '09-27', id: 'sanc-09-27-13' });
  const [selectedSancEntry, setSelectedSancEntry] = useState<KpvSanctoraleEntry | null>(null);
  const [sancHour, setSancHour] = useState<LiturgicalHourType | 'PROPER'>('PROPER');

  // Commons & Solemnities state
  const [commonsData, setCommonsData] = useState<KpvCollectionData | null>(null);
  const [selectedCommonSlug, setSelectedCommonSlug] = useState<string>('THANH_MUC_TU');
  const [commonHour, setCommonHour] = useState<LiturgicalHourType>('MORNING_PRAYER');

  const [solemnitiesData, setSolemnitiesData] = useState<KpvCollectionData | null>(null);
  const [selectedSolemnitySlug, setSelectedSolemnitySlug] = useState<string>('CHUA_BA_NGOI');
  const [solemnityHour, setSolemnityHour] = useState<LiturgicalHourType>('MORNING_PRAYER');

  // Seasons state
  const [seasonKey, setSeasonKey] = useState<'ADVENT' | 'LENT' | 'EASTER'>(() =>
    mapLiturgicalSeasonToKpvTab(initialSeason)
  );
  const [seasonData, setSeasonData] = useState<KpvSeasonData | null>(null);
  const [selectedSeasonEntryId, setSelectedSeasonEntryId] = useState<string>('');
  const [seasonHour, setSeasonHour] = useState<LiturgicalHourType>('MORNING_PRAYER');
  const [invitatoryPsalm, setInvitatoryPsalm] = useState<InvitatoryPsalmId>('94');
  const [complineHymn, setComplineHymn] = useState<ComplineHymnId>('1');
  const [complineMarian, setComplineMarian] = useState<ComplineMarianId>('salve');

  // Re-sync Psalter week, weekday, hour, Sanctorale month, and season whenever the modal opens
  useEffect(() => {
    if (!open) return;
    setPsalterWeek(initialPsalterWeek);
    setPsalterDayKey(String(initialDayOfWeek));
    setComplineDayKey(String(initialDayOfWeek));
    setSelectedHour(initialHour === 'NIGHT_PRAYER' ? 'MORNING_PRAYER' : initialHour);
    if (initialMonth >= 1 && initialMonth <= 12) {
      setSancMonth(initialMonth);
    }
    if (initialSeason) {
      setSeasonKey(mapLiturgicalSeasonToKpvTab(initialSeason));
    }
  }, [open, initialPsalterWeek, initialDayOfWeek, initialHour, initialMonth, initialSeason]);

  // Keyboard Escape handler
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  // Load index on first open
  useEffect(() => {
    if (!open || index) return;
    let active = true;
    setLoading(true);
    setLoadError(null);
    loadKpvIndex()
      .then((idx) => {
        if (active) setIndex(idx);
      })
      .catch((err) => {
        if (active) {
          setLoadError(err instanceof Error ? err.message : 'Không thể tải mục lục sách kinh.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, index, retryNonce]);

  // Load active tab data on demand
  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true);
    setLoadError(null);

    const onErr = (err: unknown) => {
      if (active) {
        setLoadError(err instanceof Error ? err.message : 'Không thể nạp dữ liệu sách kinh.');
      }
    };

    if (activeTab === 'PSALTER') {
      loadPsalterWeek(psalterWeek)
        .then((d) => {
          if (active) setPsalterData(d);
        })
        .catch(onErr)
        .finally(() => {
          if (active) setLoading(false);
        });
    } else if (activeTab === 'COMPLINE') {
      loadCompline()
        .then((d) => {
          if (active) setComplineData(d);
        })
        .catch(onErr)
        .finally(() => {
          if (active) setLoading(false);
        });
    } else if (activeTab === 'COMMONS') {
      loadCommons()
        .then((d) => {
          if (active) setCommonsData(d);
        })
        .catch(onErr)
        .finally(() => {
          if (active) setLoading(false);
        });
    } else if (activeTab === 'SOLEMNITIES') {
      loadSolemnities()
        .then((d) => {
          if (active) setSolemnitiesData(d);
        })
        .catch(onErr)
        .finally(() => {
          if (active) setLoading(false);
        });
    } else if (activeTab === 'SEASONS') {
      loadSeason(seasonKey)
        .then((d) => {
          if (!active) return;
          setSeasonData(d);
          if (Array.isArray(d.entries) && d.entries.length > 0) {
            setSelectedSeasonEntryId(d.entries[0].id);
            const firstHour = Object.keys(d.entries[0].hours ?? {})[0] as
              | LiturgicalHourType
              | undefined;
            if (firstHour) setSeasonHour(firstHour);
          }
        })
        .catch(onErr)
        .finally(() => {
          if (active) setLoading(false);
        });
    } else if (activeTab === 'SANCTORALE') {
      loadSanctoraleMonth(selectedSancRef.month)
        .then((d) => {
          if (!active) return;
          const list = d.entriesByDate?.[selectedSancRef.mmdd] ?? [];
          const found =
            list.find((item) => item.id === selectedSancRef.id) ?? list[0] ?? null;
          setSelectedSancEntry(found);
          if (found) {
            const availHours = Object.keys(found.hours ?? {}) as LiturgicalHourType[];
            if (Array.isArray(found.properSections) && found.properSections.length > 0) {
              setSancHour('PROPER');
            } else if (availHours.length > 0) {
              setSancHour(availHours[0]);
            }
          }
        })
        .catch(onErr)
        .finally(() => {
          if (active) setLoading(false);
        });
    }

    return () => {
      active = false;
    };
  }, [open, activeTab, psalterWeek, seasonKey, selectedSancRef, retryNonce]);

  // Flat list of Sanctorale entries for instant full-year search or month browsing
  const sanctoraleList = useMemo(() => {
    if (!index) return [];
    const q = sancSearch.trim().toLowerCase();
    const results: Array<{
      month: number;
      mmdd: string;
      id: string;
      title: string;
      rankNote: string;
    }> = [];

    const monthKeys = q
      ? Object.keys(index.sanctoraleMonths).sort()
      : [String(sancMonth).padStart(2, '0')];

    for (const mk of monthKeys) {
      const mObj = index.sanctoraleMonths[mk];
      if (!mObj) continue;
      for (const mmdd of Object.keys(mObj.dates).sort()) {
        for (const item of mObj.dates[mmdd]) {
          if (
            !q ||
            item.title.toLowerCase().includes(q) ||
            mmdd.includes(q) ||
            `${Number(mmdd.slice(3))}/${Number(mmdd.slice(0, 2))}`.includes(q)
          ) {
            results.push({
              month: Number(mk),
              mmdd,
              id: item.id,
              title: item.title,
              rankNote: item.rankNote,
            });
          }
        }
      }
    }
    return results;
  }, [index, sancMonth, sancSearch]);

  // Resolve currently displayed sections & heading
  const activeReading = useMemo<{
    eyebrow: string;
    title: string;
    subtitle?: string;
    availableHours?: LiturgicalHourType[];
    currentHour?: LiturgicalHourType | 'PROPER';
    onSelectHour?: (h: LiturgicalHourType | 'PROPER') => void;
    sections: PdfHourSection[];
    commonJumpSlug?: string | null;
  }>(() => {
    if (activeTab === 'PSALTER' && psalterData) {
      const day = psalterData.days[psalterDayKey] ?? psalterData.days['0'];
      const availHours = Object.keys(day?.hours ?? {}) as LiturgicalHourType[];
      const effectiveHour = day?.hours[selectedHour]
        ? selectedHour
        : availHours[0] ?? 'MORNING_PRAYER';
      return {
        eyebrow: `${psalterData.title} · ${day?.dayName ?? ''}`,
        title: `${pickLocalized(HOUR_LABELS[effectiveHour], 'vi') ?? effectiveHour} — ${day?.dayName ?? ''}`,
        availableHours: availHours,
        currentHour: effectiveHour,
        onSelectHour: (h) => {
          if (h !== 'PROPER') setSelectedHour(h);
        },
        sections: day?.hours[effectiveHour] ?? [],
      };
    }

    if (activeTab === 'COMPLINE' && complineData) {
      const day = complineData.days[complineDayKey] ?? complineData.days['0'];
      return {
        eyebrow: complineData.title,
        title: `Kinh Tối — ${day?.dayName ?? ''}`,
        sections: day?.sections ?? [],
      };
    }

    if (activeTab === 'SANCTORALE' && selectedSancEntry) {
      const availHours = Object.keys(selectedSancEntry.hours) as LiturgicalHourType[];
      let sections: PdfHourSection[] = [];
      if (sancHour === 'PROPER') {
        sections = [
          ...selectedSancEntry.properSections,
          ...availHours.flatMap((h) => {
            const hourLabel = pickLocalized(HOUR_LABELS[h], 'vi') ?? h;
            return (selectedSancEntry.hours[h] ?? []).map((s) => ({
              ...s,
              title: s.title === 'Giờ Kinh' ? hourLabel : `${hourLabel} — ${s.title}`,
            }));
          }),
        ];
      } else {
        sections = selectedSancEntry.hours[sancHour] ?? [];
      }
      return {
        eyebrow: `Ngày ${selectedSancEntry.day} tháng ${selectedSancEntry.month}`,
        title: selectedSancEntry.title,
        subtitle: selectedSancEntry.rankNote || undefined,
        availableHours: availHours.length > 0 ? availHours : undefined,
        currentHour: sancHour,
        onSelectHour: (h) => setSancHour(h),
        sections,
        commonJumpSlug: resolveCommonSlugFromRef(
          selectedSancEntry.commonRef || selectedSancEntry.rankNote
        ),
      };
    }

    if (activeTab === 'COMMONS' && commonsData) {
      const item = commonsData.items[selectedCommonSlug] ?? Object.values(commonsData.items)[0];
      const availHours = Object.keys(item?.hours ?? {}) as LiturgicalHourType[];
      const effectiveHour = item?.hours[commonHour] ? commonHour : availHours[0] ?? 'MORNING_PRAYER';
      return {
        eyebrow: commonsData.title,
        title: item?.title ?? '',
        availableHours: availHours,
        currentHour: effectiveHour,
        onSelectHour: (h) => {
          if (h !== 'PROPER') setCommonHour(h);
        },
        sections: item?.hours[effectiveHour] ?? [],
      };
    }

    if (activeTab === 'SOLEMNITIES' && solemnitiesData) {
      const item =
        solemnitiesData.items[selectedSolemnitySlug] ??
        Object.values(solemnitiesData.items)[0];
      const availHours = Object.keys(item?.hours ?? {}) as LiturgicalHourType[];
      const effectiveHour = item?.hours[solemnityHour]
        ? solemnityHour
        : availHours[0] ?? 'MORNING_PRAYER';
      return {
        eyebrow: solemnitiesData.title,
        title: item?.title ?? '',
        availableHours: availHours,
        currentHour: effectiveHour,
        onSelectHour: (h) => {
          if (h !== 'PROPER') setSolemnityHour(h);
        },
        sections: item?.hours[effectiveHour] ?? [],
      };
    }

    if (activeTab === 'SEASONS' && seasonData) {
      const entry =
        seasonData.entries.find((e) => e.id === selectedSeasonEntryId) ??
        seasonData.entries[0];
      const availHours = Object.keys(entry?.hours ?? {}) as LiturgicalHourType[];
      const effectiveHour = entry?.hours[seasonHour]
        ? seasonHour
        : availHours[0] ?? 'MORNING_PRAYER';
      return {
        eyebrow: seasonData.title,
        title: entry?.title ?? '',
        availableHours: availHours,
        currentHour: effectiveHour,
        onSelectHour: (h) => {
          if (h !== 'PROPER') setSeasonHour(h);
        },
        sections: extractPrimarySeasonalHourSections(
          entry?.hours[effectiveHour] ?? entry?.properSections ?? []
        ),
      };
    }

    return { eyebrow: '', title: '', sections: [] };
  }, [
    activeTab,
    psalterData,
    psalterDayKey,
    selectedHour,
    complineData,
    complineDayKey,
    selectedSancEntry,
    sancHour,
    commonsData,
    selectedCommonSlug,
    commonHour,
    solemnitiesData,
    selectedSolemnitySlug,
    solemnityHour,
    seasonData,
    selectedSeasonEntryId,
    seasonHour,
  ]);

  const {
    sections: displayedBookSections,
    invitatoryPsalmSectionId,
    complineHymnSectionId,
    complineMarianSectionId,
  } = useMemo(() => {
    const isMorningOrReadings =
      activeReading.currentHour === 'MORNING_PRAYER' ||
      activeReading.currentHour === 'OFFICE_OF_READINGS';
    const isCompline =
      activeTab === 'COMPLINE' || activeReading.currentHour === 'NIGHT_PRAYER';

    const effectiveSeasonForBook: LiturgicalSeasonCode | undefined =
      activeTab === 'SEASONS' ? seasonKey : initialSeason;

    const withMidday = applyMiddaySupplementsToPdfSections(
      activeReading.sections,
      activeReading.currentHour,
      effectiveSeasonForBook
    );
    const withInvitatory = applyInvitatoryPsalmSelectionToPdfSections(
      withMidday,
      invitatoryPsalm,
      isMorningOrReadings
    );
    const withCompline = applyComplineHymnSelectionToPdfSections(
      withInvitatory.sections,
      complineHymn,
      isCompline
    );
    const withMarianAndResponsory = applyComplineMarianAndResponsoryToPdfSections(
      withCompline.sections,
      complineMarian,
      isCompline,
      complineHymn === 'easter'
    );
    const effectiveHourForPolish: LiturgicalHourType =
      activeTab === 'COMPLINE'
        ? 'NIGHT_PRAYER'
        : activeReading.currentHour && activeReading.currentHour !== 'PROPER'
          ? activeReading.currentHour
          : 'MORNING_PRAYER';
    const polished = polishKpvPdfSections(
      withMarianAndResponsory.sections,
      effectiveHourForPolish,
      effectiveSeasonForBook
    );
    return {
      sections: deduplicatePdfSectionIds(polished),
      invitatoryPsalmSectionId: withInvitatory.invitatoryPsalmSectionId,
      complineHymnSectionId: withCompline.complineHymnSectionId,
      complineMarianSectionId: withMarianAndResponsory.complineMarianSectionId,
    };
  }, [
    activeReading.sections,
    activeReading.currentHour,
    activeTab,
    seasonKey,
    initialSeason,
    invitatoryPsalm,
    complineHymn,
    complineMarian,
  ]);

  if (!open) return null;

  const tabs: { id: BookTab; label: string }[] = [
    { id: 'PSALTER', label: uiLabel(lang, 'kpvTabPsalter') },
    { id: 'COMPLINE', label: uiLabel(lang, 'kpvTabCompline') },
    { id: 'SANCTORALE', label: uiLabel(lang, 'kpvTabSanctorale') },
    { id: 'COMMONS', label: uiLabel(lang, 'kpvTabCommons') },
    { id: 'SOLEMNITIES', label: uiLabel(lang, 'kpvTabSolemnities') },
    { id: 'SEASONS', label: uiLabel(lang, 'kpvTabSeasons') },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-5 bg-black/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label={uiLabel(lang, 'kpvBookTitle')}
    >
      <div
        className="w-full max-w-6xl h-[92vh] rounded-2xl border shadow-2xl flex flex-col overflow-hidden"
        style={{
          backgroundColor: 'var(--v-bg-elevated)',
          borderColor: 'var(--v-border)',
          color: 'var(--v-text-primary)',
        }}
      >
        {/* Modal Header */}
        <div
          className="px-5 py-4 border-b flex flex-wrap items-center justify-between gap-3 shrink-0"
          style={{ borderColor: 'var(--v-border)' }}
        >
          <div className="flex items-start gap-3 min-w-0">
            <BookMarked
              className="w-5 h-5 mt-0.5 shrink-0"
              style={{ color: 'var(--v-accent)' }}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl font-semibold tracking-tight truncate">
                {uiLabel(lang, 'kpvBookTitle')}
              </h2>
              <p className="text-xs truncate" style={{ color: 'var(--v-text-muted)' }}>
                {uiLabel(lang, 'kpvBookSubtitle')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg border transition-opacity hover:opacity-80 min-h-[38px] min-w-[38px] flex items-center justify-center"
              style={{
                borderColor: 'var(--v-border)',
                backgroundColor: 'var(--v-bg-secondary)',
                color: 'var(--v-text-primary)',
              }}
              aria-label={uiLabel(lang, 'close')}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Category Tabs */}
        <div
          className="px-4 py-2.5 border-b flex items-center gap-1.5 overflow-x-auto shrink-0"
          style={{
            borderColor: 'var(--v-border)',
            backgroundColor: 'var(--v-bg-secondary)',
          }}
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className="px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors min-h-[38px]"
                style={{
                  backgroundColor: active ? 'var(--v-accent)' : 'transparent',
                  color: active ? 'var(--v-accent-contrast)' : 'var(--v-text-primary)',
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Body: Sidebar Navigator + Verbatim Sacred Reader */}
        <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12">
          {/* Left Navigator */}
          <aside
            className="md:col-span-4 lg:col-span-3 border-b md:border-b-0 md:border-r p-3.5 overflow-y-auto max-h-[34vh] md:max-h-none space-y-3"
            style={{
              borderColor: 'var(--v-border)',
              backgroundColor: 'var(--v-bg-secondary)',
            }}
          >
            {activeTab === 'PSALTER' && (
              <div className="space-y-3">
                <div className="grid grid-cols-4 gap-1.5">
                  {([1, 2, 3, 4] as const).map((wk) => (
                    <button
                      key={wk}
                      type="button"
                      onClick={() => setPsalterWeek(wk)}
                      className="py-2 rounded-lg border text-xs font-semibold min-h-[36px]"
                      style={{
                        borderColor: psalterWeek === wk ? 'var(--v-accent)' : 'var(--v-border)',
                        backgroundColor:
                          psalterWeek === wk ? 'var(--v-accent-soft)' : 'var(--v-bg-elevated)',
                        color: psalterWeek === wk ? 'var(--v-accent)' : 'var(--v-text-primary)',
                      }}
                    >
                      Tuần {WEEK_ROMAN[wk]}
                    </button>
                  ))}
                </div>
                <div className="space-y-1">
                  {DAY_ORDER.map((dk) => {
                    const dayObj = psalterData?.days[dk];
                    const label =
                      dayObj?.dayName ??
                      index?.psalterWeeks[String(psalterWeek)]?.days[dk]?.dayName ??
                      dk;
                    const active = psalterDayKey === dk;
                    return (
                      <button
                        key={dk}
                        type="button"
                        onClick={() => setPsalterDayKey(dk)}
                        className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium transition-colors"
                        style={{
                          backgroundColor: active ? 'var(--v-bg-elevated)' : 'transparent',
                          color: active ? 'var(--v-accent)' : 'var(--v-text-primary)',
                          border: active ? '1px solid var(--v-accent)' : '1px solid transparent',
                        }}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {activeTab === 'COMPLINE' && (
              <div className="space-y-1">
                {COMPLINE_DAY_ORDER.map((dk) => {
                  const dayObj = complineData?.days[dk];
                  const active = complineDayKey === dk;
                  return (
                    <button
                      key={dk}
                      type="button"
                      onClick={() => setComplineDayKey(dk)}
                      className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium transition-colors"
                      style={{
                        backgroundColor: active ? 'var(--v-bg-elevated)' : 'transparent',
                        color: active ? 'var(--v-accent)' : 'var(--v-text-primary)',
                        border: active ? '1px solid var(--v-accent)' : '1px solid transparent',
                      }}
                    >
                      Kinh Tối {dayObj?.dayName ?? dk}
                    </button>
                  );
                })}
              </div>
            )}

            {activeTab === 'SANCTORALE' && (
              <div className="space-y-3">
                <div className="relative">
                  <Search
                    className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
                    style={{ color: 'var(--v-text-muted)' }}
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={sancSearch}
                    onChange={(e) => setSancSearch(e.target.value)}
                    placeholder={uiLabel(lang, 'kpvSearchPlaceholder')}
                    className="w-full pl-9 pr-3 py-2 rounded-lg border text-xs"
                    style={{
                      backgroundColor: 'var(--v-bg-elevated)',
                      borderColor: 'var(--v-border)',
                      color: 'var(--v-text-primary)',
                    }}
                  />
                </div>

                {!sancSearch.trim() && (
                  <div className="grid grid-cols-4 gap-1">
                    {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setSancMonth(m)}
                        className="py-1.5 rounded-md border text-xs font-medium"
                        style={{
                          borderColor: sancMonth === m ? 'var(--v-accent)' : 'var(--v-border)',
                          backgroundColor:
                            sancMonth === m ? 'var(--v-accent-soft)' : 'var(--v-bg-elevated)',
                          color: sancMonth === m ? 'var(--v-accent)' : 'var(--v-text-primary)',
                        }}
                      >
                        Thg {m}
                      </button>
                    ))}
                  </div>
                )}

                <div className="space-y-1">
                  {sanctoraleList.length === 0 ? (
                    <p className="text-xs px-2 py-3" style={{ color: 'var(--v-text-muted)' }}>
                      {uiLabel(lang, 'kpvNoResults')}
                    </p>
                  ) : (
                    sanctoraleList.map((item) => {
                      const active = selectedSancRef.id === item.id;
                      const [mm, dd] = item.mmdd.split('-');
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() =>
                            setSelectedSancRef({
                              month: item.month,
                              mmdd: item.mmdd,
                              id: item.id,
                            })
                          }
                          className="w-full text-left px-3 py-2 rounded-lg text-xs transition-colors"
                          style={{
                            backgroundColor: active ? 'var(--v-bg-elevated)' : 'transparent',
                            border: active
                              ? '1px solid var(--v-accent)'
                              : '1px solid transparent',
                          }}
                        >
                          <div className="flex items-baseline gap-2">
                            <span
                              className="font-semibold tabular-nums shrink-0"
                              style={{ color: 'var(--v-rubric)' }}
                            >
                              {Number(dd)}/{Number(mm)}
                            </span>
                            <span
                              className="font-medium leading-snug"
                              style={{
                                color: active ? 'var(--v-accent)' : 'var(--v-text-primary)',
                              }}
                            >
                              {item.title}
                            </span>
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {activeTab === 'COMMONS' && (
              <div className="space-y-1">
                {(index?.commons ?? []).map((item) => {
                  const active = selectedCommonSlug === item.slug;
                  return (
                    <button
                      key={item.slug}
                      type="button"
                      onClick={() => setSelectedCommonSlug(item.slug)}
                      className="w-full text-left px-3 py-2.5 rounded-lg text-xs font-medium"
                      style={{
                        backgroundColor: active ? 'var(--v-bg-elevated)' : 'transparent',
                        color: active ? 'var(--v-accent)' : 'var(--v-text-primary)',
                        border: active ? '1px solid var(--v-accent)' : '1px solid transparent',
                      }}
                    >
                      {item.title}
                    </button>
                  );
                })}
              </div>
            )}

            {activeTab === 'SOLEMNITIES' && (
              <div className="space-y-1">
                {(index?.solemnities ?? []).map((item) => {
                  const active = selectedSolemnitySlug === item.slug;
                  return (
                    <button
                      key={item.slug}
                      type="button"
                      onClick={() => setSelectedSolemnitySlug(item.slug)}
                      className="w-full text-left px-3 py-2.5 rounded-lg text-xs font-medium"
                      style={{
                        backgroundColor: active ? 'var(--v-bg-elevated)' : 'transparent',
                        color: active ? 'var(--v-accent)' : 'var(--v-text-primary)',
                        border: active ? '1px solid var(--v-accent)' : '1px solid transparent',
                      }}
                    >
                      {item.title}
                    </button>
                  );
                })}
              </div>
            )}

            {activeTab === 'SEASONS' && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 gap-1.5">
                  {(
                    [
                      ['ADVENT', 'Mùa Vọng & Giáng Sinh'],
                      ['LENT', 'Mùa Chay & Tuần Thánh'],
                      ['EASTER', 'Mùa Phục Sinh'],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setSeasonKey(key)}
                      className="px-3 py-2 rounded-lg border text-xs font-semibold text-left"
                      style={{
                        borderColor: seasonKey === key ? 'var(--v-accent)' : 'var(--v-border)',
                        backgroundColor:
                          seasonKey === key ? 'var(--v-accent-soft)' : 'var(--v-bg-elevated)',
                        color: seasonKey === key ? 'var(--v-accent)' : 'var(--v-text-primary)',
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="space-y-1">
                  {(seasonData?.entries ?? []).map((entry) => {
                    const active = selectedSeasonEntryId === entry.id;
                    return (
                      <button
                        key={entry.id}
                        type="button"
                        onClick={() => setSelectedSeasonEntryId(entry.id)}
                        className="w-full text-left px-3 py-2 rounded-lg text-xs font-medium"
                        style={{
                          backgroundColor: active ? 'var(--v-bg-elevated)' : 'transparent',
                          color: active ? 'var(--v-accent)' : 'var(--v-text-primary)',
                          border: active ? '1px solid var(--v-accent)' : '1px solid transparent',
                        }}
                      >
                        {entry.title}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </aside>

          {/* Right Verbatim Reading Pane */}
          <div className="md:col-span-8 lg:col-span-9 p-5 sm:p-8 overflow-y-auto space-y-6">
            {loading ? (
              <div className="flex items-center justify-center gap-2 py-16 text-sm">
                <Loader2
                  className="w-5 h-5 animate-spin"
                  style={{ color: 'var(--v-accent)' }}
                />
                <span style={{ color: 'var(--v-text-muted)' }}>
                  {uiLabel(lang, 'kpvLoading')}
                </span>
              </div>
            ) : loadError ? (
              <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
                <p className="text-sm font-medium" style={{ color: 'var(--v-rubric)' }}>
                  Không thể nạp văn bản từ sách kinh. Vui lòng kiểm tra kết nối và thử lại.
                </p>
                <button
                  type="button"
                  onClick={() => setRetryNonce((n) => n + 1)}
                  className="px-4 py-2 rounded-lg text-xs font-semibold"
                  style={{
                    backgroundColor: 'var(--v-accent)',
                    color: 'var(--v-accent-contrast)',
                  }}
                >
                  Thử tải lại
                </button>
              </div>
            ) : (
              <>
                <header
                  className="pb-4 border-b space-y-3"
                  style={{ borderColor: 'var(--v-border)' }}
                >
                  {activeReading.eyebrow && (
                    <p
                      className="text-xs font-semibold uppercase tracking-widest"
                      style={{ color: 'var(--v-rubric)' }}
                    >
                      {activeReading.eyebrow}
                    </p>
                  )}
                  <h3 className="text-2xl font-semibold tracking-tight">
                    {activeReading.title}
                  </h3>
                  {activeReading.subtitle && (
                    <p className="text-sm italic" style={{ color: 'var(--v-text-muted)' }}>
                      {activeReading.subtitle}
                    </p>
                  )}

                  {activeReading.commonJumpSlug && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedCommonSlug(activeReading.commonJumpSlug!);
                        setActiveTab('COMMONS');
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium"
                      style={{
                        borderColor: 'var(--v-accent)',
                        backgroundColor: 'var(--v-accent-soft)',
                        color: 'var(--v-accent)',
                      }}
                    >
                      <span>Mở Phần Chung tương ứng trong sách kinh</span>
                    </button>
                  )}

                  {activeReading.availableHours && activeReading.availableHours.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      {activeTab === 'SANCTORALE' && (
                        <button
                          type="button"
                          onClick={() => activeReading.onSelectHour?.('PROPER')}
                          className="px-3 py-1.5 rounded-lg border text-xs font-medium"
                          style={{
                            borderColor:
                              activeReading.currentHour === 'PROPER'
                                ? 'var(--v-accent)'
                                : 'var(--v-border)',
                            backgroundColor:
                              activeReading.currentHour === 'PROPER'
                                ? 'var(--v-accent-soft)'
                                : 'var(--v-bg-secondary)',
                            color:
                              activeReading.currentHour === 'PROPER'
                                ? 'var(--v-accent)'
                                : 'var(--v-text-primary)',
                          }}
                        >
                          Toàn bộ phần riêng
                        </button>
                      )}
                      {activeReading.availableHours.map((h) => {
                        const active = activeReading.currentHour === h;
                        return (
                          <button
                            key={h}
                            type="button"
                            onClick={() => activeReading.onSelectHour?.(h)}
                            className="px-3 py-1.5 rounded-lg border text-xs font-medium"
                            style={{
                              borderColor: active ? 'var(--v-accent)' : 'var(--v-border)',
                              backgroundColor: active
                                ? 'var(--v-accent-soft)'
                                : 'var(--v-bg-secondary)',
                              color: active ? 'var(--v-accent)' : 'var(--v-text-primary)',
                            }}
                          >
                            {pickLocalized(HOUR_LABELS[h], 'vi') ?? h}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </header>

                <div className="space-y-8">
                  {displayedBookSections.map((section, sectionIdx) => {
                    const closingAntiphon = resolveClosingAntiphonForSection(
                      displayedBookSections,
                      sectionIdx,
                      (sec) => sec.title,
                      (sec) => sec.blocks,
                      (sec) => sec.citation
                    );
                    const isInvitatoryPsalmSection =
                      Boolean(invitatoryPsalmSectionId) &&
                      section.id === invitatoryPsalmSectionId;
                    const isComplineHymnSection =
                      Boolean(complineHymnSectionId) &&
                      section.id === complineHymnSectionId;
                    const isComplineMarianSection =
                      Boolean(complineMarianSectionId) &&
                      section.id === complineMarianSectionId;
                    return (
                      <section key={section.id} className="space-y-3">
                        {isInvitatoryPsalmSection && (
                          <InvitatoryPsalmSelector
                            selectedId={invitatoryPsalm}
                            onSelect={setInvitatoryPsalm}
                            lang={lang}
                          />
                        )}
                        {isComplineHymnSection && (
                          <ComplineHymnSelector
                            selectedId={complineHymn}
                            onSelect={setComplineHymn}
                            lang={lang}
                          />
                        )}
                        {isComplineMarianSection && (
                          <ComplineMarianSelector
                            selectedId={complineMarian}
                            onSelect={setComplineMarian}
                            lang={lang}
                          />
                        )}
                        {(() => {
                          const isReadingSection = isScriptureReadingTitle(section.title);
                          return (
                            <div
                              className={
                                isReadingSection
                                  ? 'flex items-center justify-between gap-2 min-w-0'
                                  : 'flex flex-wrap items-baseline justify-between gap-2'
                              }
                            >
                              <h4
                                className={`text-lg font-semibold font-editorial${isReadingSection ? ' shrink-0' : ''}`}
                                style={{ color: 'var(--v-rubric)' }}
                              >
                                {section.title}
                              </h4>
                              {section.citation && (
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
                                  {section.citation}
                                </span>
                              )}
                            </div>
                          );
                        })()}
                        <StructuredLiturgyRenderer
                          primaryBlocks={section.blocks}
                          secondaryBlocks={[]}
                          primaryLangLabel="Tiếng Việt"
                          secondaryLangLabel=""
                          sectionTitle={section.title}
                          sectionCitation={section.citation}
                          closingAntiphon={closingAntiphon}
                        />
                      </section>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
