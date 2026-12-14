import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  FileText,
  Info,
  Search,
  Sparkles,
  Users,
} from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { useStudio } from '../../context/StudioContext';
import { SUPERIORS_HISTORICAL_OVERVIEW } from '../../data/superiors-seed';
import { localizeSuperiorName, pickLocalized, uiLabel } from '../../lib/i18n';
import {
  filterSuperiors,
  formatRomanNumeral,
  formatSuperiorTerm,
  getAdjacentSuperiors,
  getSuperiorInitials,
  isIncumbentSuperior,
  resolveInitialSuperiorId,
  sortSuperiors,
  type SuperiorSortOrder,
} from '../../services/superiors-profile';
import type { SuperiorGeneralProfile } from '../../types/heritage';

function SuperiorPortrait({
  portraitUrl,
  fullName,
  size = 'detail',
}: {
  portraitUrl?: string;
  fullName: string;
  size?: 'thumb' | 'detail';
}) {
  const [imgFailed, setImgFailed] = useState(false);

  // Reset error flag whenever portraitUrl changes
  React.useEffect(() => {
    setImgFailed(false);
  }, [portraitUrl]);

  const initials = getSuperiorInitials(fullName);
  const showImage = Boolean(portraitUrl?.trim()) && !imgFailed;

  if (size === 'thumb') {
    return (
      <div
        className="w-10 h-12 rounded-md overflow-hidden border shrink-0 flex items-center justify-center"
        style={{
          backgroundColor: 'var(--v-bg-secondary)',
          borderColor: 'var(--v-border)',
        }}
      >
        {showImage ? (
          <img
            src={portraitUrl}
            alt={fullName}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover object-top"
          />
        ) : (
          <span
            className="text-xs font-serif font-semibold tracking-wider"
            style={{ color: 'var(--v-text-muted)' }}
          >
            {initials}
          </span>
        )}
      </div>
    );
  }

  return (
    <figure className="shrink-0">
      <div
        className="w-28 sm:w-36 aspect-[4/5] rounded-xl overflow-hidden border shadow-sm flex items-center justify-center"
        style={{
          backgroundColor: 'var(--v-bg-secondary)',
          borderColor: 'var(--v-border)',
        }}
      >
        {showImage ? (
          <img
            src={portraitUrl}
            alt={fullName}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover object-top"
          />
        ) : (
          <div className="flex flex-col items-center justify-center px-3 text-center">
            <span
              className="text-2xl font-serif font-semibold tracking-widest"
              style={{ color: 'var(--v-accent)' }}
            >
              {initials}
            </span>
            <span
              className="text-[10px] uppercase tracking-wider mt-1"
              style={{ color: 'var(--v-text-muted)' }}
            >
              C.M.
            </span>
          </div>
        )}
      </div>
    </figure>
  );
}

export function HeritageSuperiorsView() {
  const { cms } = useAppData();
  const { prefs } = useStudio();
  const lang = prefs.primaryLanguage;

  const [sortOrder, setSortOrder] = useState<SuperiorSortOrder>('newest_first');

  const chronologicalAsc = useMemo(
    () => sortSuperiors(cms.superiors, 'oldest_first'),
    [cms.superiors]
  );

  const sorted = useMemo(
    () => sortSuperiors(cms.superiors, sortOrder),
    [cms.superiors, sortOrder]
  );

  const incumbent = useMemo(
    () =>
      chronologicalAsc.find((s) => isIncumbentSuperior(s)) ??
      chronologicalAsc[chronologicalAsc.length - 1] ??
      null,
    [chronologicalAsc]
  );

  const [selectedId, setSelectedId] = useState<string>(() =>
    resolveInitialSuperiorId(sortSuperiors(cms.superiors, 'newest_first'), true)
  );
  const [query, setQuery] = useState('');
  const [historyOpen, setHistoryOpen] = useState(false);
  const detailRef = useRef<HTMLElement | null>(null);
  const listContainerRef = useRef<HTMLDivElement | null>(null);
  const rowRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const filtered = useMemo(() => filterSuperiors(sorted, query, lang), [sorted, query, lang]);

  const selected: SuperiorGeneralProfile | null =
    sorted.find((s) => s.id === selectedId) ?? filtered[0] ?? sorted[0] ?? null;

  const selectedLoc = selected ? pickLocalized(selected.translations, lang) ?? null : null;

  const { prev: prevSuperior, next: nextSuperior } = useMemo(
    () =>
      selected
        ? getAdjacentSuperiors(chronologicalAsc, selected.id)
        : { prev: null, next: null },
    [chronologicalAsc, selected]
  );

  const overview = SUPERIORS_HISTORICAL_OVERVIEW[lang] ?? SUPERIORS_HISTORICAL_OVERVIEW.vi;
  const presentLabel = uiLabel(lang, 'supPresent');

  const handleChangeSortOrder = (nextOrder: SuperiorSortOrder) => {
    setSortOrder(nextOrder);
    window.requestAnimationFrame(() => {
      listContainerRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    });
  };

  const handleSelectSuperior = (id: string, shouldScrollOnMobile = true) => {
    setSelectedId(id);
    window.requestAnimationFrame(() => {
      if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
        rowRefs.current[id]?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      } else if (shouldScrollOnMobile) {
        detailRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    });
  };

  const renderBioRows = (sup: SuperiorGeneralProfile) => {
    const loc = pickLocalized(sup.translations, lang);
    if (!loc) return null;

    const birthDisplay = sup.birthDate || (sup.birthYear ? String(sup.birthYear) : '—');
    const isIncumbent = Boolean(sup.isCurrent || sup.termEndYear === null);
    const deathDisplay =
      sup.deathDate ||
      (sup.deathYear ? String(sup.deathYear) : isIncumbent ? uiLabel(lang, 'supIncumbentShort') : uiLabel(lang, 'supLivingNote'));

    const rows: { label: string; value: string; fullWidth?: boolean }[] = [
      { label: uiLabel(lang, 'supBirthDateLabel'), value: birthDisplay },
      { label: uiLabel(lang, 'supDeathDateLabel'), value: deathDisplay },
      { label: uiLabel(lang, 'supBirthPlaceLabel'), value: loc.birthPlace?.trim() || '—' },
      {
        label: uiLabel(lang, 'supNationality').replace(/:$/, ''),
        value: `${sup.nationalityCode} · ${formatSuperiorTerm(sup, presentLabel)}`,
      },
      { label: uiLabel(lang, 'supPerpetualVowsLabel'), value: sup.perpetualVowsDate?.trim() || '—' },
      { label: uiLabel(lang, 'supOrdinationDateLabel'), value: sup.ordinationDate?.trim() || '—' },
      {
        label: uiLabel(lang, 'supEducationLabel'),
        value: loc.education?.trim() || '—',
        fullWidth: true,
      },
    ];

    return (
      <dl
        className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 border-t border-b"
        style={{ borderColor: 'var(--v-border)' }}
      >
        {rows.map((row) => (
          <div
            key={row.label}
            className={`py-3 border-b last:border-b-0 ${row.fullWidth ? 'sm:col-span-2' : ''}`}
            style={{ borderColor: 'var(--v-border)' }}
          >
            <dt
              className="text-[11px] font-semibold uppercase tracking-wider"
              style={{ color: 'var(--v-text-muted)' }}
            >
              {row.label}
            </dt>
            <dd
              className="text-sm mt-1 leading-relaxed tabular-nums"
              style={{ color: 'var(--v-text-primary)' }}
            >
              {row.value}
            </dd>
          </div>
        ))}
      </dl>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p
            className="text-xs font-semibold uppercase tracking-widest"
            style={{ color: 'var(--v-accent)' }}
          >
            {uiLabel(lang, 'supEyebrow')}
          </p>
          <h2 className="text-2xl sm:text-3xl font-semibold mt-1">
            {uiLabel(lang, 'supHeading', { n: sorted.length })}
          </h2>
        </div>

        {incumbent && (
          <button
            type="button"
            onClick={() => handleSelectSuperior(incumbent.id, true)}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-semibold min-h-[42px] whitespace-nowrap transition-colors self-start sm:self-auto"
            style={{
              backgroundColor:
                selected?.id === incumbent.id ? 'var(--v-accent)' : 'var(--v-bg-elevated)',
              borderColor:
                selected?.id === incumbent.id ? 'var(--v-accent)' : 'var(--v-border)',
              color:
                selected?.id === incumbent.id
                  ? 'var(--v-accent-contrast)'
                  : 'var(--v-accent)',
            }}
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{uiLabel(lang, 'supJumpIncumbent')}</span>
          </button>
        )}
      </div>

      {/* Collapsible Historical Overview (Role, 6-year term, Salvatoris Nostri 1632) */}
      <div
        className="rounded-xl border"
        style={{
          backgroundColor: 'var(--v-bg-elevated)',
          borderColor: 'var(--v-border)',
        }}
      >
        <button
          type="button"
          onClick={() => setHistoryOpen((prev) => !prev)}
          aria-expanded={historyOpen}
          className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left min-h-[44px]"
        >
          <span className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold">
            <Info className="w-4 h-4 shrink-0" style={{ color: 'var(--v-accent)' }} />
            <span>{uiLabel(lang, 'supHistoryToggle')}</span>
          </span>
          {historyOpen ? (
            <ChevronUp className="w-4 h-4 shrink-0" style={{ color: 'var(--v-text-muted)' }} />
          ) : (
            <ChevronDown className="w-4 h-4 shrink-0" style={{ color: 'var(--v-text-muted)' }} />
          )}
        </button>

        {historyOpen && (
          <div
            className="px-4 sm:px-5 pb-4 pt-3 border-t space-y-2.5 text-sm leading-relaxed"
            style={{ borderColor: 'var(--v-border)', color: 'var(--v-text-secondary)' }}
          >
            <p>{overview.roleSummary}</p>
            <p>{overview.governanceRule}</p>
            <p>{overview.foundingMilestones}</p>
            <p className="text-xs italic pt-1" style={{ color: 'var(--v-text-muted)' }}>
              {overview.sourceAttribution}
            </p>
          </div>
        )}
      </div>

      {/* Unified Search & 1-Tap Sort Toggle Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative w-full md:max-w-sm">
          <Search
            className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
            style={{ color: 'var(--v-text-muted)' }}
            aria-hidden="true"
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={uiLabel(lang, 'supSearchPlaceholder')}
            aria-label={uiLabel(lang, 'supSearchPlaceholder')}
            className="w-full pl-9 pr-3 py-2 rounded-xl border text-sm min-h-[44px]"
            style={{
              backgroundColor: 'var(--v-bg-elevated)',
              borderColor: 'var(--v-border)',
              color: 'var(--v-text-primary)',
            }}
          />
        </div>

        <div
          role="group"
          aria-label={uiLabel(lang, 'supSortLabel')}
          className="flex flex-col sm:inline-flex sm:flex-row items-stretch sm:items-center gap-1 p-1 rounded-xl border self-stretch md:self-auto"
          style={{
            backgroundColor: 'var(--v-bg-secondary)',
            borderColor: 'var(--v-border)',
          }}
        >
          <button
            type="button"
            data-testid="superiors-sort-newest"
            aria-pressed={sortOrder === 'newest_first'}
            onClick={() => handleChangeSortOrder('newest_first')}
            className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-lg text-xs font-semibold min-h-[40px] sm:min-h-[38px] transition-all whitespace-nowrap"
            style={{
              backgroundColor:
                sortOrder === 'newest_first' ? 'var(--v-accent)' : 'transparent',
              color:
                sortOrder === 'newest_first'
                  ? 'var(--v-accent-contrast)'
                  : 'var(--v-text-muted)',
            }}
          >
            <ArrowDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{uiLabel(lang, 'supSortNewest')}</span>
          </button>
          <button
            type="button"
            data-testid="superiors-sort-oldest"
            aria-pressed={sortOrder === 'oldest_first'}
            onClick={() => handleChangeSortOrder('oldest_first')}
            className="inline-flex items-center justify-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-lg text-xs font-semibold min-h-[40px] sm:min-h-[38px] transition-all whitespace-nowrap"
            style={{
              backgroundColor:
                sortOrder === 'oldest_first' ? 'var(--v-accent)' : 'transparent',
              color:
                sortOrder === 'oldest_first'
                  ? 'var(--v-accent-contrast)'
                  : 'var(--v-text-muted)',
            }}
          >
            <ArrowUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{uiLabel(lang, 'supSortOldest')}</span>
          </button>
        </div>
      </div>

      {/* Mobile / Tablet Quick Switcher so users don't have to scroll past 25 items */}
      <div className="lg:hidden">
        <label
          htmlFor="mobile-superior-switcher"
          className="block text-xs font-semibold uppercase tracking-wider mb-1.5"
          style={{ color: 'var(--v-text-muted)' }}
        >
          {uiLabel(lang, 'supQuickSelectLabel')}
        </label>
        <select
          id="mobile-superior-switcher"
          value={selected?.id ?? ''}
          onChange={(e) => handleSelectSuperior(e.target.value, false)}
          className="w-full rounded-xl border px-3.5 py-2.5 text-sm font-medium min-h-[44px]"
          style={{
            backgroundColor: 'var(--v-bg-elevated)',
            borderColor: 'var(--v-border)',
            color: 'var(--v-text-primary)',
          }}
        >
          {sorted.map((sup) => {
            const loc = pickLocalized(sup.translations, lang);
            const displayName = loc ? localizeSuperiorName(loc.fullName, lang) : sup.id;
            return (
              <option key={sup.id} value={sup.id}>
                #{String(sup.orderNumber).padStart(2, '0')} ({formatRomanNumeral(sup.orderNumber)}) ·{' '}
                {displayName} ({formatSuperiorTerm(sup, presentLabel)})
              </option>
            );
          })}
        </select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Detailed Profile Panel — placed first on mobile via order so selected portrait & bio appear immediately */}
        {selected && selectedLoc && (
          <article
            ref={detailRef}
            className="order-1 lg:order-2 lg:col-span-7 rounded-2xl border p-5 sm:p-8 space-y-6 scroll-mt-20"
            style={{
              backgroundColor: 'var(--v-bg-elevated)',
              borderColor: 'var(--v-border)',
            }}
          >
            {/* Museum Accession Header: Archival Portrait + Identity */}
            <header className="flex flex-col sm:flex-row gap-5 sm:gap-6 items-start">
              <SuperiorPortrait
                portraitUrl={selected.portraitUrl}
                fullName={localizeSuperiorName(selectedLoc.fullName, lang)}
                size="detail"
              />

              <div className="flex-1 min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <span
                    className="text-xs font-semibold uppercase tracking-widest tabular-nums"
                    style={{ color: 'var(--v-accent)' }}
                  >
                    {uiLabel(lang, 'supOrderTitle', { n: selected.orderNumber })}{' '}
                    {formatSuperiorTerm(selected, presentLabel)}
                  </span>
                </div>

                <h3 className="text-2xl sm:text-3xl font-semibold leading-tight">
                  {localizeSuperiorName(selectedLoc.fullName, lang)}
                </h3>

                <div
                  className="text-xs sm:text-sm tabular-nums flex flex-wrap items-center gap-x-2 gap-y-1"
                  style={{ color: 'var(--v-text-muted)' }}
                >
                  <span>
                    {uiLabel(lang, 'supNationality')}{' '}
                    <strong style={{ color: 'var(--v-text-primary)' }}>
                      {selected.nationalityCode}
                    </strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{formatRomanNumeral(selected.orderNumber)}</span>
                  {isIncumbentSuperior(selected) && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span
                        className="inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-semibold tracking-wide bg-amber-50 text-amber-900 border-amber-300/90 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-600/60"
                      >
                        {uiLabel(lang, 'supIncumbentBadge')}
                      </span>
                    </>
                  )}
                </div>
              </div>
            </header>

            {/* Structured Basic Biographical Metadata (<dl>) */}
            {renderBioRows(selected)}

            {/* Narrative Biography */}
            <div className="space-y-2">
              <h4
                className="text-xs font-semibold uppercase tracking-wider"
                style={{ color: 'var(--v-rubric)' }}
              >
                {uiLabel(lang, 'supBioHeading')}
              </h4>
              <p className="font-reader leading-relaxed">{selectedLoc.summaryBio}</p>
            </div>

            {/* General Assemblies Chronicle */}
            <div className="space-y-3">
              <h4
                className="text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-1.5"
                style={{ color: 'var(--v-text-muted)' }}
              >
                <Users className="w-3.5 h-3.5" />
                <span>{uiLabel(lang, 'supAssembliesHeading')}</span>
              </h4>

              {selected.generalAssemblies.length === 0 ? (
                <p className="text-sm italic" style={{ color: 'var(--v-text-muted)' }}>
                  {uiLabel(lang, 'supNoAssembliesNote')}
                </p>
              ) : (
                <div className="space-y-3">
                  {selected.generalAssemblies.map((ga, idx) => {
                    const roman = formatRomanNumeral(ga.number);
                    const theme =
                      ga.themeByLang?.[lang] ?? ga.themeByLang?.vi ?? ga.themeByLang?.en;
                    const summary =
                      ga.summaryByLang?.[lang] ?? ga.summaryByLang?.vi ?? ga.summaryByLang?.en;
                    const sessionNote =
                      ga.sessionNoteByLang?.[lang] ??
                      ga.sessionNoteByLang?.vi ??
                      ga.sessionNoteByLang?.en;

                    return (
                      <div
                        key={`${ga.number}-${ga.year}-${idx}`}
                        className="rounded-xl border p-4 space-y-1.5"
                        style={{
                          backgroundColor: 'var(--v-bg-secondary)',
                          borderColor: 'var(--v-border)',
                        }}
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <div className="text-sm font-semibold">
                            {uiLabel(lang, 'supAssemblyItem', { n: roman })}{' '}
                            {sessionNote ? `(${sessionNote})` : `(${ga.year})`}
                          </div>
                          <span
                            className="text-xs tabular-nums"
                            style={{ color: 'var(--v-text-muted)' }}
                          >
                            {ga.location} · {ga.year}
                          </span>
                        </div>

                        {theme && (
                          <p
                            className="text-xs sm:text-sm italic font-medium"
                            style={{ color: 'var(--v-accent)' }}
                          >
                            {uiLabel(lang, 'supAssemblyThemeLabel')} “{theme}”
                          </p>
                        )}

                        {summary && (
                          <p
                            className="text-sm leading-relaxed"
                            style={{ color: 'var(--v-text-secondary)' }}
                          >
                            {summary}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Pastoral Letters */}
            {selectedLoc.pastoralLetters.length > 0 && (
              <div className="space-y-2.5">
                <h4
                  className="text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-1.5"
                  style={{ color: 'var(--v-text-muted)' }}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>{uiLabel(lang, 'supLettersHeading')}</span>
                </h4>
                <div className="space-y-3">
                  {selectedLoc.pastoralLetters.map((letter, idx) => (
                    <div
                      key={idx}
                      className="rounded-xl border p-4 space-y-1.5"
                      style={{
                        backgroundColor: 'var(--v-bg-secondary)',
                        borderColor: 'var(--v-border)',
                      }}
                    >
                      <div className="text-sm font-semibold">
                        {letter.title}{' '}
                        <span className="tabular-nums opacity-75">({letter.year})</span>
                      </div>
                      <p
                        className="text-sm leading-relaxed italic"
                        style={{ color: 'var(--v-text-muted)' }}
                      >
                        “{letter.excerpt}”
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Predecessor / Successor Navigation */}
            <nav
              aria-label="Chronological navigation"
              className="pt-4 border-t flex items-center justify-between gap-3"
              style={{ borderColor: 'var(--v-border)' }}
            >
              {prevSuperior ? (
                <button
                  type="button"
                  onClick={() => handleSelectSuperior(prevSuperior.id, false)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs sm:text-sm font-medium min-h-[42px] max-w-[48%] truncate transition-colors"
                  style={{
                    backgroundColor: 'var(--v-bg-secondary)',
                    borderColor: 'var(--v-border)',
                    color: 'var(--v-text-primary)',
                  }}
                >
                  <ChevronLeft className="w-4 h-4 shrink-0" />
                  <span className="truncate">
                    #{prevSuperior.orderNumber} {uiLabel(lang, 'supPrevButton')}
                  </span>
                </button>
              ) : (
                <span />
              )}

              {nextSuperior ? (
                <button
                  type="button"
                  onClick={() => handleSelectSuperior(nextSuperior.id, false)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs sm:text-sm font-medium min-h-[42px] max-w-[48%] truncate transition-colors"
                  style={{
                    backgroundColor: 'var(--v-bg-secondary)',
                    borderColor: 'var(--v-border)',
                    color: 'var(--v-text-primary)',
                  }}
                >
                  <span className="truncate">
                    #{nextSuperior.orderNumber} {uiLabel(lang, 'supNextButton')}
                  </span>
                  <ChevronRight className="w-4 h-4 shrink-0" />
                </button>
              ) : (
                <span />
              )}
            </nav>
          </article>
        )}

        {/* Chronological Timeline Selector */}
        <div
          ref={listContainerRef}
          data-testid="superiors-list"
          className="order-2 lg:order-1 lg:col-span-5 rounded-2xl border max-h-[680px] overflow-y-auto"
          style={{
            backgroundColor: 'var(--v-bg-elevated)',
            borderColor: 'var(--v-border)',
          }}
        >
          {filtered.map((sup) => {
            const loc = pickLocalized(sup.translations, lang);
            if (!loc) return null;
            const active = selected?.id === sup.id;
            const isIncumbent = isIncumbentSuperior(sup);
            const displayName = localizeSuperiorName(loc.fullName, lang);

            return (
              <button
                key={sup.id}
                ref={(el) => {
                  rowRefs.current[sup.id] = el;
                }}
                type="button"
                data-superior-order={sup.orderNumber}
                onClick={() => handleSelectSuperior(sup.id, true)}
                className="w-full text-left px-3.5 py-3 flex items-center gap-3 transition-colors min-h-[64px] border-b last:border-b-0"
                style={{
                  backgroundColor: active ? 'var(--v-accent-soft)' : 'transparent',
                  borderColor: 'var(--v-border)',
                }}
              >
                <SuperiorPortrait
                  portraitUrl={sup.portraitUrl}
                  fullName={displayName}
                  size="thumb"
                />

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="text-[11px] font-semibold uppercase tracking-wider tabular-nums"
                      style={{ color: active ? 'var(--v-accent)' : 'var(--v-text-muted)' }}
                    >
                      #{String(sup.orderNumber).padStart(2, '0')} ·{' '}
                      {formatRomanNumeral(sup.orderNumber)}
                    </span>
                    {isIncumbent && (
                      <span
                        data-testid="incumbent-badge"
                        className="inline-flex items-center px-2 py-0.5 rounded-md border text-[11px] font-semibold tracking-wide shrink-0 bg-amber-50 text-amber-900 border-amber-300/90 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-600/60"
                      >
                        {uiLabel(lang, 'supIncumbentShort')}
                      </span>
                    )}
                  </div>

                  <div
                    className="text-sm font-semibold truncate mt-0.5"
                    style={{ color: active ? 'var(--v-accent)' : 'var(--v-text-primary)' }}
                  >
                    {displayName}
                  </div>

                  <div
                    className="text-xs tabular-nums truncate"
                    style={{ color: 'var(--v-text-muted)' }}
                  >
                    {formatSuperiorTerm(sup, presentLabel)} · {sup.nationalityCode}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
