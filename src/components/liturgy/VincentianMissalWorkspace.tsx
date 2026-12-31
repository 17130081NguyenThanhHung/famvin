import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  ExternalLink,
  ScrollText,
  Search,
  X,
} from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { useStudio } from '../../context/StudioContext';
import { getIntlLocale, getLiturgicalColorLabel, localizeCitation, uiLabel } from '../../lib/i18n';
import {
  loadVincentianMissal,
  VINCENTIAN_MISSAL_PDF_URL,
  type VincentianMissalArchive,
} from '../../lib/vincentian-missal-loader';
import { buildLiturgyPath } from '../../services/app-router';
import {
  extractLeadingReadingSummary,
  getLocalizedReadingLabel,
  ScriptureReadingParagraphs,
} from '../../services/scripture-verse-formatter';
import {
  buildUnifiedVincentianMissalEntries,
  findMissalEntryBySlug,
  findTodayVincentianMissalEntry,
  type UnifiedMissalPartItem,
  type UnifiedVincentianMissalEntry,
} from '../../services/vincentian-saint-sync';
import { CopyLinkButton } from '../common/CopyLinkButton';
import { SafeRichTextRenderer } from '../common/SafeRichTextRenderer';

interface VincentianMissalWorkspaceProps {
  lang: string;
  localDateISO: string;
  activeLinkedSaintIds?: readonly string[];
  selectedSaintSlug?: string | null;
  onSelectSaintSlug?: (slug: string | null) => void;
  onOpenSaintInHeritage?: (saintId: string) => void;
  showRubrics?: boolean;
}

const VESTMENT_SWATCH: Record<string, { bg: string; border: string }> = {
  WHITE: { bg: '#FFFDF7', border: '#B48222' },
  RED: { bg: '#B91C1C', border: '#991B1B' },
  VIOLET: { bg: '#6D28D9', border: '#5B21B6' },
  GREEN: { bg: '#15803D', border: '#166534' },
  ROSE: { bg: '#DB2777', border: '#9D174D' },
  BLACK: { bg: '#1F2937', border: '#4B5563' },
};

const RUBRIC_LINE_PATTERN =
  /^(Chủ tế|Cộng đoàn|Mọi người|Linh mục|Phó tế|Hoặc|Ghi chú|Đọc kinh|Không đọc|Tất cả|Cúi đầu|Đứng|Quỳ|Ngồi|Làm dấu|Chú thích|Chủ sự|Người đọc)/i;

function foldSearchText(input: string): string {
  return (input ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[-–—]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function formatMonthHeading(month: number, lang: string): string {
  if (lang === 'vi') return `Tháng ${month}`;
  try {
    const formatted = new Intl.DateTimeFormat(getIntlLocale(lang), {
      month: 'long',
      timeZone: 'UTC',
    }).format(new Date(Date.UTC(2026, month - 1, 15)));
    return formatted.charAt(0).toUpperCase() + formatted.slice(1);
  } catch {
    return `${uiLabel(lang, 'saintsMonthPrefix')} ${month}`;
  }
}

function formatAltarDate(day: number, month: number, lang: string): string {
  const dd = String(day).padStart(2, '0');
  const mm = String(month).padStart(2, '0');
  if (lang === 'vi') {
    return `Ngày ${day} tháng ${month}`;
  }
  if (lang === 'fr' || lang === 'es' || lang === 'it') {
    const preposition = lang === 'es' ? ' de ' : ' ';
    return `${day}${preposition}${formatMonthHeading(month, lang).toLowerCase()} (${dd}/${mm})`;
  }
  return `${formatMonthHeading(month, lang)} ${day} (${dd}/${mm})`;
}

function MissalPartSection({
  part,
  showRubrics,
  lang,
}: {
  part: UnifiedMissalPartItem;
  showRubrics: boolean;
  lang: string;
}) {
  if (part.partType === 'GLORIA_RUBRIC' || part.partType === 'CREDO_RUBRIC') {
    if (!showRubrics) return null;
    return (
      <div
        className="pt-4 border-t"
        style={{ borderColor: 'var(--v-border)' }}
      >
        <p className="text-sm italic font-medium" style={{ color: 'var(--v-rubric)' }}>
          {part.label}
        </p>
        {part.paragraphs && part.paragraphs.length > 0 && (
          <div className="mt-1 space-y-1 text-sm italic" style={{ color: 'var(--v-rubric)' }}>
            {part.paragraphs.map((p, idx) => (
              <p key={idx}>{p}</p>
            ))}
          </div>
        )}
      </div>
    );
  }

  const isScriptureReadingPart =
    part.partType === 'FIRST_READING' ||
    part.partType === 'SECOND_READING' ||
    part.partType === 'GOSPEL';

  const displayLabel = isScriptureReadingPart
    ? getLocalizedReadingLabel(part.label, lang, { partType: part.partType })
    : part.label;

  const { summary: readingSummary, bodyParagraphs } =
    isScriptureReadingPart && !part.richHtml && part.paragraphs && part.paragraphs.length > 0
      ? extractLeadingReadingSummary(part.paragraphs)
      : { summary: null, bodyParagraphs: part.paragraphs ?? [] };

  return (
    <section
      className="pt-6 border-t space-y-3"
      style={{ borderColor: 'var(--v-border)' }}
    >
      {/* Line 1: Left crimson liturgical heading (+ BookOpen for readings), Right-aligned subtle crimson italic citation */}
      <div
        className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1"
        data-testid={isScriptureReadingPart ? 'missal-reading-header' : undefined}
      >
        {isScriptureReadingPart ? (
          <h3
            className="font-reader-subheading inline-flex items-center gap-1.5"
            style={{ color: 'var(--v-rubric)' }}
          >
            <BookOpen
              className="w-4 h-4 shrink-0 text-[var(--v-rubric)]"
              aria-hidden="true"
            />
            <span>{displayLabel}</span>
          </h3>
        ) : (
          <h3
            className="font-editorial text-lg sm:text-xl font-semibold tracking-tight"
            style={{ color: 'var(--v-rubric)' }}
          >
            {displayLabel}
          </h3>
        )}
        {part.citation && (
          <span
            data-testid={`missal-citation-${part.partType.toLowerCase()}`}
            className="text-xs sm:text-sm italic font-medium text-right ml-auto text-[var(--v-rubric-soft)]"
          >
            {localizeCitation(part.citation, lang)}
          </span>
        )}
      </div>

      {/* Line 2: Content heading (sentence-case rubric for readings, muted italic subtitle otherwise) */}
      {part.subtitle &&
        (isScriptureReadingPart ? (
          <h4
            data-liturgy-block="reading-heading"
            className="font-editorial font-semibold text-[1.08em] sm:text-[1.15em] leading-snug text-[var(--v-rubric)]"
          >
            {part.subtitle}
          </h4>
        ) : (
          <p className="text-sm font-medium italic" style={{ color: 'var(--v-text-muted)' }}>
            {part.subtitle}
          </p>
        ))}

      {/* Line 3 (optional): Thematic summary in muted gray italic ABOVE the source line */}
      {readingSummary && (
        <p
          data-liturgy-block="reading-summary"
          className="italic text-[var(--v-text-muted)] text-sm sm:text-[15px] leading-relaxed"
        >
          {readingSummary}
        </p>
      )}

      {/* Line 4: Source / attribution line (bold non-italic for readings, italic rubric otherwise) */}
      {part.intro &&
        (isScriptureReadingPart ? (
          <p
            data-liturgy-block="reading-source"
            className="font-reader font-semibold not-italic leading-[var(--v-reader-lh)]"
            style={{ color: 'var(--v-text-primary)' }}
          >
            {part.intro}
          </p>
        ) : showRubrics ? (
          <p className="text-sm italic leading-relaxed" style={{ color: 'var(--v-rubric)' }}>
            {part.intro}
          </p>
        ) : null)}

      {part.psalmResponse && (
        <p className="font-reader leading-relaxed">
          <span className="font-semibold mr-1.5" style={{ color: 'var(--v-rubric)' }}>
            Đ.
          </span>
          <span className="italic font-medium">{part.psalmResponse}</span>
        </p>
      )}

      {part.richHtml ? (
        part.partType === 'RESPONSORIAL_PSALM' ? (
          <div
            className="pl-3 sm:pl-4 border-l-2 border-[var(--v-rubric-border)]"
            style={{ borderLeftColor: 'var(--v-rubric-border)' }}
          >
            <SafeRichTextRenderer
              html={part.richHtml}
              hideRubrics={!showRubrics}
              className="space-y-3.5 font-reader leading-relaxed"
            />
          </div>
        ) : (
          <SafeRichTextRenderer
            html={part.richHtml}
            hideRubrics={!showRubrics}
            className="space-y-3 font-reader leading-relaxed"
          />
        )
      ) : (
        <>
          {part.stanzas && part.stanzas.length > 0 && (
            <div className="space-y-4 font-reader leading-relaxed">
              {part.stanzas.map((stanza, sIdx) => (
                <div
                  key={sIdx}
                  className="space-y-0.5 pl-3 sm:pl-4 border-l-2 border-[var(--v-rubric-border)]"
                  style={{ borderLeftColor: 'var(--v-rubric-border)' }}
                >
                  {stanza.map((line, lIdx) => (
                    <p key={lIdx}>{line}</p>
                  ))}
                </div>
              ))}
            </div>
          )}

          {part.lines && part.lines.length > 0 && (
            <div
              className="space-y-1 font-reader leading-relaxed pl-3 sm:pl-4 border-l-2 border-[var(--v-rubric-border)]"
              style={{ borderLeftColor: 'var(--v-rubric-border)' }}
            >
              {part.lines.map((line, idx) => (
                <p key={idx}>{line}</p>
              ))}
            </div>
          )}

          {bodyParagraphs.length > 0 && (
            <ScriptureReadingParagraphs
              paragraphs={bodyParagraphs}
              className="space-y-3"
              paragraphClassName="font-reader m-0 leading-[var(--v-reader-lh)]"
              enableVerseNumbers={isScriptureReadingPart}
              highlightClosingAcclamation
            />
          )}
        </>
      )}
    </section>
  );
}

export function VincentianMissalWorkspace({
  lang,
  localDateISO,
  activeLinkedSaintIds,
  selectedSaintSlug,
  onSelectSaintSlug,
  onOpenSaintInHeritage,
  showRubrics = true,
}: VincentianMissalWorkspaceProps) {
  const { cms } = useAppData();
  const { prefs } = useStudio();

  const [archive, setArchive] = useState<VincentianMissalArchive | null>(null);
  const [loadingArchive, setLoadingArchive] = useState(true);
  const [activeMode, setActiveMode] = useState<'FEASTS' | 'ORDINARY'>('FEASTS');
  const [query, setQuery] = useState('');
  const [monthFilter, setMonthFilter] = useState<number | 'ALL'>('ALL');
  const [activeOrdinaryId, setActiveOrdinaryId] = useState<string>('');
  const [selectedSaintId, setSelectedSaintId] = useState<string>('');
  const altarArticleRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    let active = true;
    setLoadingArchive(true);
    loadVincentianMissal().then((data) => {
      if (!active) return;
      setArchive(data);
      setLoadingArchive(false);
      if (data && data.ordinaryRites.length > 0) {
        setActiveOrdinaryId((prev) => prev || data.ordinaryRites[0].id);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Build chronological Jan -> Dec entries strictly from Vincentian Family Saints & Blesseds (`cms.saints`)
  const allEntries = useMemo(
    () =>
      buildUnifiedVincentianMissalEntries({
        saints: cms.saints,
        celebrations: cms.celebrations,
        overrides: cms.overrides,
        branchCode: prefs.branchCode,
        ranks: cms.ranks,
        archive,
        lang,
      }),
    [cms.saints, cms.celebrations, cms.overrides, prefs.branchCode, cms.ranks, archive, lang]
  );

  // Detect if today matches any Vincentian Family Saint feast
  const todayEntry = useMemo(
    () => findTodayVincentianMissalEntry(allEntries, localDateISO, activeLinkedSaintIds),
    [allEntries, localDateISO, activeLinkedSaintIds]
  );

  // Resolve initial/URL-driven selection cleanly
  useEffect(() => {
    if (allEntries.length === 0) return;

    if (selectedSaintSlug) {
      const fromSlug = findMissalEntryBySlug(allEntries, selectedSaintSlug);
      if (fromSlug && fromSlug.saintId !== selectedSaintId) {
        setSelectedSaintId(fromSlug.saintId);
        return;
      }
    }

    // If nothing selected yet (or previously selected saint was deleted), auto-pick Today -> St. Vincent -> first
    if (!selectedSaintId || !allEntries.some((e) => e.saintId === selectedSaintId)) {
      const fallback =
        todayEntry ??
        allEntries.find((e) => e.saintId === 'saint-vincent-de-paul') ??
        allEntries[0];
      if (fallback) {
        setSelectedSaintId(fallback.saintId);
      }
    }
  }, [allEntries, selectedSaintSlug, todayEntry, selectedSaintId]);

  const filteredEntries = useMemo(() => {
    const q = foldSearchText(query);
    return allEntries.filter((entry) => {
      if (monthFilter !== 'ALL' && entry.feastMonth !== monthFilter) {
        return false;
      }
      if (!q) return true;
      const haystack = foldSearchText(
        [
          entry.displayTitle,
          entry.vietnameseTitle,
          entry.internationalTitle ?? '',
          entry.roleSubtitle,
          entry.rankLabel,
          entry.branchCode,
          entry.ddmm,
          `${entry.feastDay}/${entry.feastMonth}`,
          `ngay ${entry.feastDay} thang ${entry.feastMonth}`,
          entry.commonLabel,
        ].join(' ')
      );
      return haystack.includes(q);
    });
  }, [allEntries, query, monthFilter]);

  const groupedByMonth = useMemo(() => {
    const map = new Map<number, UnifiedVincentianMissalEntry[]>();
    for (const entry of filteredEntries) {
      const list = map.get(entry.feastMonth) ?? [];
      list.push(entry);
      map.set(entry.feastMonth, list);
    }
    return Array.from(map.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([month, entries]) => ({ month, entries }));
  }, [filteredEntries]);

  const activeEntry = useMemo(
    () =>
      allEntries.find((e) => e.saintId === selectedSaintId) ??
      todayEntry ??
      allEntries[0] ??
      null,
    [allEntries, selectedSaintId, todayEntry]
  );

  const activeOrdinary = useMemo(() => {
    const rites = archive?.ordinaryRites ?? [];
    return rites.find((r) => r.id === activeOrdinaryId) ?? rites[0] ?? null;
  }, [archive, activeOrdinaryId]);

  const handleSelectEntry = (entry: UnifiedVincentianMissalEntry) => {
    setSelectedSaintId(entry.saintId);
    setActiveMode('FEASTS');
    onSelectSaintSlug?.(entry.routeSlug);
    if (typeof window !== 'undefined' && window.innerWidth < 1024 && altarArticleRef.current) {
      window.requestAnimationFrame(() => {
        altarArticleRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  };

  const swatch =
    VESTMENT_SWATCH[activeEntry?.liturgicalColor ?? 'WHITE'] ?? VESTMENT_SWATCH.WHITE;

  return (
    <div data-testid="vincentian-missal-workspace" className="space-y-5">
      {/* Compact Editorial Top Bar: Sub-tabs (Feasts vs Order of Mass) + PDF reference link */}
      <div
        className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b"
        style={{ borderColor: 'var(--v-border)' }}
      >
        <div className="flex items-center gap-5 overflow-x-auto scrollbar-none" role="tablist" aria-label={uiLabel(lang, 'missalSectionsAria')}>
          <button
            type="button"
            role="tab"
            data-testid="missal-subtab-feasts"
            aria-selected={activeMode === 'FEASTS'}
            onClick={() => setActiveMode('FEASTS')}
            className="inline-flex items-center gap-2 py-2 text-sm font-semibold whitespace-nowrap shrink-0 border-b-2 transition-colors min-h-[42px]"
            style={{
              borderColor: activeMode === 'FEASTS' ? 'var(--v-rubric)' : 'transparent',
              color: activeMode === 'FEASTS' ? 'var(--v-rubric)' : 'var(--v-text-muted)',
            }}
          >
            <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="sm:hidden">
              {uiLabel(lang, 'missalSubtabFeastsShort', { count: allEntries.length })}
            </span>
            <span className="hidden sm:inline">
              {uiLabel(lang, 'missalSubtabFeastsFull', { count: allEntries.length })}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            data-testid="missal-subtab-ordinary"
            aria-selected={activeMode === 'ORDINARY'}
            onClick={() => setActiveMode('ORDINARY')}
            className="inline-flex items-center gap-2 py-2 text-sm font-semibold whitespace-nowrap shrink-0 border-b-2 transition-colors min-h-[42px]"
            style={{
              borderColor: activeMode === 'ORDINARY' ? 'var(--v-rubric)' : 'transparent',
              color: activeMode === 'ORDINARY' ? 'var(--v-rubric)' : 'var(--v-text-muted)',
            }}
          >
            <ScrollText className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{uiLabel(lang, 'missalSubtabOrdinary')}</span>
          </button>
        </div>

        <div className="flex items-center gap-3">
          {todayEntry && activeMode === 'FEASTS' && activeEntry?.saintId !== todayEntry.saintId && (
            <button
              type="button"
              onClick={() => handleSelectEntry(todayEntry)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold underline underline-offset-4 hover:opacity-80 min-h-[36px]"
              style={{ color: 'var(--v-rubric)' }}
            >
              <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {uiLabel(lang, 'missalOpenTodayFeast', { date: todayEntry.ddmm })}
              </span>
            </button>
          )}

          <a
            href={VINCENTIAN_MISSAL_PDF_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-medium hover:underline underline-offset-4 min-h-[36px]"
            style={{ color: 'var(--v-text-muted)' }}
          >
            <span>{uiLabel(lang, 'missalOriginalPdf')}</span>
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        </div>
      </div>

      {/* Mode 1: Vincentian Family Saints & Blesseds Missal */}
      {activeMode === 'FEASTS' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Directory (Jan -> Dec Chronological Vincentian Saints) */}
          <aside
            className="lg:col-span-4 rounded-2xl border overflow-hidden flex flex-col lg:sticky lg:top-[84px] lg:max-h-[calc(100vh-110px)]"
            style={{
              backgroundColor: 'var(--v-bg-elevated)',
              borderColor: 'var(--v-border)',
            }}
          >
            {/* Search & Compact Month Filter */}
            <div
              className="p-3.5 border-b space-y-2.5 shrink-0"
              style={{
                borderColor: 'var(--v-border)',
                backgroundColor: 'var(--v-bg-secondary)',
              }}
            >
              <div className="relative">
                <Search
                  className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  style={{ color: 'var(--v-text-muted)' }}
                  aria-hidden="true"
                />
                <input
                  type="search"
                  data-testid="missal-search-input"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={uiLabel(lang, 'missalSearchPlaceholder')}
                  aria-label={uiLabel(lang, 'missalSearchAria')}
                  className="w-full rounded-lg border pl-9 pr-8 py-2 text-sm min-h-[40px]"
                  style={{
                    backgroundColor: 'var(--v-bg-elevated)',
                    borderColor: 'var(--v-border)',
                    color: 'var(--v-text-primary)',
                  }}
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    aria-label={uiLabel(lang, 'saintsClearSearch')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded hover:opacity-75"
                    style={{ color: 'var(--v-text-muted)' }}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div
                data-testid="missal-month-filter-bar"
                className="flex flex-nowrap items-center gap-1.5 overflow-x-auto scrollbar-none whitespace-nowrap snap-x pb-0.5"
              >
                <button
                  type="button"
                  onClick={() => setMonthFilter('ALL')}
                  className="snap-start shrink-0 px-2 py-1 text-[11px] font-semibold whitespace-nowrap border-b-2 transition-colors"
                  style={{
                    borderColor: monthFilter === 'ALL' ? 'var(--v-rubric)' : 'transparent',
                    color: monthFilter === 'ALL' ? 'var(--v-rubric)' : 'var(--v-text-muted)',
                  }}
                >
                  {uiLabel(lang, 'missalAllYear')}
                </button>
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((m) => {
                  const active = monthFilter === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMonthFilter(m)}
                      className="snap-start shrink-0 px-2 py-1 text-[11px] font-mono tabular-nums font-semibold whitespace-nowrap border-b-2 transition-colors"
                      style={{
                        borderColor: active ? 'var(--v-rubric)' : 'transparent',
                        color: active ? 'var(--v-rubric)' : 'var(--v-text-muted)',
                      }}
                    >
                      {lang === 'vi' ? `T${m}` : `M${m}`}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Chronological List Grouped by Month */}
            <div
              data-testid="missal-feasts-list"
              className="overflow-y-auto max-h-[340px] lg:max-h-none flex-1"
            >
              {groupedByMonth.length === 0 ? (
                <div className="p-6 text-center space-y-2">
                  <p className="text-sm" style={{ color: 'var(--v-text-muted)' }}>
                    {uiLabel(lang, 'missalNoMatch')}
                  </p>
                  {(query || monthFilter !== 'ALL') && (
                    <button
                      type="button"
                      onClick={() => {
                        setQuery('');
                        setMonthFilter('ALL');
                      }}
                      className="text-xs font-semibold underline underline-offset-4"
                      style={{ color: 'var(--v-accent)' }}
                    >
                      {uiLabel(lang, 'missalShowAllFeasts')}
                    </button>
                  )}
                </div>
              ) : (
                groupedByMonth.map((group, gIdx) => (
                  <div key={group.month}>
                    <div
                      className={`sticky top-0 z-10 px-4 py-1.5 border-b flex items-center justify-between text-[11px] font-semibold uppercase tracking-widest ${
                        gIdx > 0 ? 'border-t' : ''
                      }`}
                      style={{
                        backgroundColor: 'var(--v-bg-secondary)',
                        borderColor: 'var(--v-border)',
                      }}
                    >
                      <span style={{ color: 'var(--v-rubric)' }}>
                        {formatMonthHeading(group.month, lang)}
                      </span>
                      <span className="font-mono tabular-nums" style={{ color: 'var(--v-text-muted)' }}>
                        {group.entries.length}
                      </span>
                    </div>
                    {group.entries.map((entry) => {
                      const isSelected = activeEntry?.saintId === entry.saintId;
                      const isToday = todayEntry?.saintId === entry.saintId;
                      const itemSwatch =
                        VESTMENT_SWATCH[entry.liturgicalColor] ?? VESTMENT_SWATCH.WHITE;
                      return (
                        <button
                          key={entry.saintId}
                          type="button"
                          data-testid={`missal-entry-${entry.saintId}`}
                          aria-current={isSelected ? 'true' : undefined}
                          onClick={() => handleSelectEntry(entry)}
                          className="w-full text-left px-4 py-3 border-b last:border-b-0 transition-colors"
                          style={{
                            backgroundColor: isSelected
                              ? 'color-mix(in srgb, var(--v-accent-soft) 75%, var(--v-bg-elevated))'
                              : 'transparent',
                            borderColor: 'var(--v-border)',
                          }}
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span
                              className="font-mono tabular-nums font-semibold inline-flex items-center gap-1.5"
                              style={{ color: isSelected ? 'var(--v-rubric)' : 'var(--v-text-muted)' }}
                            >
                              <span
                                aria-hidden="true"
                                className="inline-block w-2 h-2 rounded-full border shrink-0"
                                style={{
                                  backgroundColor: itemSwatch.bg,
                                  borderColor: itemSwatch.border,
                                }}
                              />
                              <span>{entry.ddmm}</span>
                              {isToday && (
                                <span
                                  className="uppercase tracking-wider font-sans font-bold"
                                  style={{ color: 'var(--v-rubric)' }}
                                >
                                  · {uiLabel(lang, 'todayLabel')}
                                </span>
                              )}
                            </span>
                            <span
                              className="truncate max-w-[55%] text-right"
                              style={{ color: 'var(--v-text-muted)' }}
                            >
                              {entry.rankLabel}
                            </span>
                          </div>
                          <div
                            className="font-editorial text-sm sm:text-[15px] font-semibold leading-snug mt-1"
                            style={{
                              color: isSelected ? 'var(--v-accent)' : 'var(--v-text-primary)',
                            }}
                          >
                            {entry.displayTitle}
                          </div>
                          {entry.roleSubtitle && (
                            <div
                              className="text-xs truncate mt-0.5"
                              style={{ color: 'var(--v-text-muted)' }}
                            >
                              {entry.roleSubtitle}
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                ))
              )}
            </div>
          </aside>

          {/* Right Altar Reading Canvas (Strict Altar Focus — No Long Biography) */}
          <article
            ref={altarArticleRef}
            data-testid="missal-altar-canvas"
            className="lg:col-span-8 rounded-2xl border p-5 sm:p-8 lg:p-10 space-y-6 scroll-mt-24"
            style={{
              backgroundColor: 'var(--v-bg-elevated)',
              borderColor: 'var(--v-border)',
            }}
          >
            {activeEntry ? (
              <>
                <header className="space-y-3">
                  {/* Unboxed liturgical metadata line (Zero-pill discipline) */}
                  <div
                    className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-semibold uppercase tracking-wider"
                    style={{ color: 'var(--v-text-muted)' }}
                  >
                    <span style={{ color: 'var(--v-rubric)' }}>
                      {formatAltarDate(activeEntry.feastDay, activeEntry.feastMonth, lang)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span style={{ color: 'var(--v-accent)' }}>{activeEntry.rankLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        aria-hidden="true"
                        className="inline-block w-2.5 h-2.5 rounded-full border shrink-0"
                        style={{
                          backgroundColor: swatch.bg,
                          borderColor: swatch.border,
                        }}
                      />
                      <span>{getLiturgicalColorLabel(activeEntry.liturgicalColor, lang)}</span>
                    </span>
                  </div>

                  <div className="space-y-1">
                    <h2 className="font-editorial text-2xl sm:text-3xl font-semibold tracking-tight leading-tight">
                      {activeEntry.displayTitle}
                    </h2>
                    {activeEntry.roleSubtitle && (
                      <p className="text-sm sm:text-base" style={{ color: 'var(--v-text-muted)' }}>
                        {activeEntry.roleSubtitle}
                      </p>
                    )}
                  </div>

                  {/* Quiet source note & cross-link to Di Sản */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="text-xs italic" style={{ color: 'var(--v-text-muted)' }}>
                      {activeEntry.dataSource === 'COMMON_FALLBACK'
                        ? uiLabel(lang, 'missalSourceCommon', { common: activeEntry.commonLabel })
                        : activeEntry.dataSource === 'PROPER_CMS'
                          ? uiLabel(lang, 'missalSourceCms')
                          : uiLabel(lang, 'missalSourceOfficial')}
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <CopyLinkButton
                        compact
                        testId="missal-copy-link-btn"
                        path={buildLiturgyPath({
                          subModule: 'MISSAL',
                          missalSaintSlug: activeEntry.routeSlug,
                          lang,
                        })}
                        contextTitle={`${activeEntry.displayTitle} (${activeEntry.ddmm})`}
                      />
                      {onOpenSaintInHeritage && (
                        <button
                          type="button"
                          data-testid="missal-open-heritage-link"
                          onClick={() => onOpenSaintInHeritage(activeEntry.saintId)}
                          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold underline underline-offset-4 hover:opacity-80 min-h-[36px]"
                          style={{ color: 'var(--v-accent)' }}
                        >
                          <span>{uiLabel(lang, 'missalViewBioInHeritage')}</span>
                          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                </header>

                {loadingArchive && activeEntry.dataSource === 'COMMON_FALLBACK' && (
                  <p className="text-xs italic" style={{ color: 'var(--v-text-muted)' }}>
                    {uiLabel(lang, 'missalLoadingTexts')}
                  </p>
                )}

                {/* Complete Altar-Ready Mass Propers */}
                <div className="space-y-6">
                  {activeEntry.massParts.map((part) => (
                    <MissalPartSection
                      key={part.id}
                      part={part}
                      showRubrics={showRubrics}
                      lang={lang}
                    />
                  ))}
                </div>

                {/* Optional Appendix (e.g. Martyrs Group List) */}
                {activeEntry.appendix && (
                  <section
                    className="pt-6 border-t space-y-4"
                    style={{ borderColor: 'var(--v-border)' }}
                  >
                    <h3
                      className="font-editorial text-lg font-semibold"
                      style={{ color: 'var(--v-rubric)' }}
                    >
                      {activeEntry.appendix.title}
                    </h3>
                    {activeEntry.appendix.intro && (
                      <p className="text-sm leading-relaxed" style={{ color: 'var(--v-text-muted)' }}>
                        {activeEntry.appendix.intro}
                      </p>
                    )}
                    <div className="space-y-4">
                      {activeEntry.appendix.groups.map((grp, gIdx) => (
                        <div key={gIdx} className="space-y-1.5">
                          <h4 className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--v-accent)' }}>
                            {grp.heading}
                          </h4>
                          <ul className="space-y-1 text-sm leading-relaxed list-disc pl-5">
                            {grp.entries.map((entryLine, eIdx) => (
                              <li key={eIdx}>{entryLine}</li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  </section>
                )}
              </>
            ) : (
              <div className="py-12 text-center text-sm" style={{ color: 'var(--v-text-muted)' }}>
                {uiLabel(lang, 'missalEmptySaints')}
              </div>
            )}
          </article>
        </div>
      ) : (
        /* Mode 2: Nghi Thức Thánh Lễ (Order of Mass) */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <aside
            className="lg:col-span-4 rounded-2xl border overflow-hidden lg:sticky lg:top-[84px]"
            style={{
              backgroundColor: 'var(--v-bg-elevated)',
              borderColor: 'var(--v-border)',
            }}
          >
            <div
              className="px-4 py-3 border-b text-xs font-semibold uppercase tracking-wider"
              style={{
                backgroundColor: 'var(--v-bg-secondary)',
                borderColor: 'var(--v-border)',
                color: 'var(--v-rubric)',
              }}
            >
              {uiLabel(lang, 'missalOrdinaryToc')}
            </div>
            <div className="divide-y" style={{ borderColor: 'var(--v-border)' }}>
              {(archive?.ordinaryRites ?? []).map((rite, idx) => {
                const active = activeOrdinary?.id === rite.id;
                return (
                  <button
                    key={rite.id}
                    type="button"
                    data-testid={`missal-ordinary-${rite.id}`}
                    onClick={() => setActiveOrdinaryId(rite.id)}
                    className="w-full text-left px-4 py-3.5 transition-colors flex items-baseline justify-between gap-2"
                    style={{
                      backgroundColor: active
                        ? 'color-mix(in srgb, var(--v-accent-soft) 75%, var(--v-bg-elevated))'
                        : 'transparent',
                    }}
                  >
                    <span
                      className="font-editorial text-sm sm:text-[15px] font-semibold"
                      style={{ color: active ? 'var(--v-rubric)' : 'var(--v-text-primary)' }}
                    >
                      {idx + 1}. {rite.title}
                    </span>
                    <span
                      className="text-[11px] font-mono tabular-nums shrink-0"
                      style={{ color: 'var(--v-text-muted)' }}
                    >
                      {uiLabel(lang, 'missalPageAbbrev')} {rite.pages}
                    </span>
                  </button>
                );
              })}
            </div>
          </aside>

          <article
            data-testid="missal-ordinary-canvas"
            className="lg:col-span-8 rounded-2xl border p-5 sm:p-8 lg:p-10 space-y-5"
            style={{
              backgroundColor: 'var(--v-bg-elevated)',
              borderColor: 'var(--v-border)',
            }}
          >
            {activeOrdinary ? (
              <>
                <header
                  className="pb-4 border-b flex flex-wrap items-baseline justify-between gap-2"
                  style={{ borderColor: 'var(--v-border)' }}
                >
                  <h2
                    className="font-editorial text-2xl sm:text-3xl font-semibold"
                    style={{ color: 'var(--v-rubric)' }}
                  >
                    {activeOrdinary.title}
                  </h2>
                  <span className="text-xs italic" style={{ color: 'var(--v-text-muted)' }}>
                    {uiLabel(lang, 'missalOrdinaryHeaderMeta', { pages: activeOrdinary.pages })}
                  </span>
                </header>

                <div className="space-y-3 font-reader leading-relaxed">
                  {activeOrdinary.paragraphs.map((para, idx) => {
                    const trimmed = para.trim();
                    if (!trimmed) return null;
                    const isHeading =
                      trimmed.length <= 72 &&
                      trimmed === trimmed.toUpperCase() &&
                      /[A-ZÀ-Ỹ]/.test(trimmed);
                    if (isHeading) {
                      return (
                        <h3
                          key={idx}
                          className="pt-4 font-editorial text-base sm:text-lg font-semibold tracking-wide"
                          style={{ color: 'var(--v-rubric)' }}
                        >
                          {trimmed}
                        </h3>
                      );
                    }
                    const isRubric =
                      RUBRIC_LINE_PATTERN.test(trimmed) ||
                      (trimmed.startsWith('(') && trimmed.endsWith(')'));
                    if (isRubric && !showRubrics) return null;
                    return (
                      <p
                        key={idx}
                        className={isRubric ? 'italic text-sm sm:text-base' : undefined}
                        style={isRubric ? { color: 'var(--v-rubric)' } : undefined}
                      >
                        {trimmed}
                      </p>
                    );
                  })}
                </div>
              </>
            ) : (
              <p className="text-sm italic" style={{ color: 'var(--v-text-muted)' }}>
                {loadingArchive
                  ? uiLabel(lang, 'missalLoadingOrdinary')
                  : uiLabel(lang, 'missalOrdinaryUnavailable')}
              </p>
            )}
          </article>
        </div>
      )}
    </div>
  );
}
