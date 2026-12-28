import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Calendar, MapPin, Search, X } from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { useStudio } from '../../context/StudioContext';
import {
  getBranchDisplayName,
  getCanonizationRankLabel,
  getIntlLocale,
  pickLocalized,
  uiLabel,
} from '../../lib/i18n';
import {
  findMissalFeastBySaint,
  loadVincentianMissal,
  type VincentianMissalFeast,
} from '../../lib/vincentian-missal-loader';
import {
  cleanSaintBioHtml,
  cleanSaintBioPlainText,
  isRichHtmlContent,
} from '../../lib/rich-text-sanitizer';
import { findSaintBySlug, getSaintRouteSlug } from '../../lib/slug';
import { buildHeritagePath } from '../../services/app-router';
import {
  filterAndSortHeritageSaints,
  formatSaintFeastDate,
  groupSaintsByFeastMonth,
  hasValidFeastDate,
  type SaintSortMode,
} from '../../services/admin-advanced-filter';
import { splitBiographyParagraphs, stripOuterQuotes } from '../../services/saints-enrichment';
import { resolvePageBanner } from '../../services/page-banners';
import type { CanonizationRank, SaintProfile } from '../../types/heritage';
import { CompactEditorialBanner } from '../common/CompactEditorialBanner';
import { CopyLinkButton } from '../common/CopyLinkButton';
import { SafeRichTextRenderer } from '../common/SafeRichTextRenderer';
import { cleanVietnameseOcrText } from '../../services/cms-persistence';
import { SaintPortraitFrame } from './SaintPortraitFrame';

interface HeritageSaintsViewProps {
  onSelectSaint: (saint: SaintProfile) => void;
  onJumpToFeastDate?: (month: number, day: number) => void;
  onOpenSaintInMissal?: (saint?: SaintProfile | null) => void;
  selectedSaintSlug?: string | null;
  focusNonce?: number;
  onSelectSaintSlug?: (saint: SaintProfile) => void;
}

const RANK_ORDER: CanonizationRank[] = ['SAINT', 'BLESSED', 'VENERABLE', 'SERVANT_OF_GOD'];

function formatMonthGroupHeading(month: number | null, lang: string): string {
  if (month === null) {
    return uiLabel(lang, 'saintsUndatedFeasts');
  }
  if (lang === 'vi') {
    return `Tháng ${month}`;
  }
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

export function HeritageSaintsView({
  onSelectSaint,
  onJumpToFeastDate,
  onOpenSaintInMissal,
  selectedSaintSlug,
  focusNonce,
  onSelectSaintSlug,
}: HeritageSaintsViewProps) {
  const { cms } = useAppData();
  const { prefs } = useStudio();
  const lang = prefs.primaryLanguage;

  const [query, setQuery] = useState('');
  const [rankFilter, setRankFilter] = useState<string>('ALL');
  const [branchFilter, setBranchFilter] = useState<string>('ALL');
  const [countryFilter, setCountryFilter] = useState<string>('ALL');
  const [monthFilter, setMonthFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<SaintSortMode>('FEAST_DATE');
  // Pre-resolve deep-linked saint slug if provided, otherwise default to first saint in Jan -> Dec order
  const [selectedSaintId, setSelectedSaintId] = useState<string>(() => {
    if (selectedSaintSlug) {
      const matched = findSaintBySlug(cms.saints, selectedSaintSlug);
      if (matched) return matched.id;
    }
    return '';
  });
  const [activeMissalFeast, setActiveMissalFeast] = useState<VincentianMissalFeast | null>(null);
  const splitDetailRef = useRef<HTMLElement | null>(null);
  const lastScrolledSlugKeyRef = useRef<string>('');

  // Sync deep-linked / popstate saint slug into active selection and scroll smoothly to the profile
  useEffect(() => {
    if (!selectedSaintSlug) return;
    const matched = findSaintBySlug(cms.saints, selectedSaintSlug);
    if (!matched) return;

    setSelectedSaintId(matched.id);
    setQuery('');
    setRankFilter('ALL');
    setBranchFilter('ALL');
    setCountryFilter('ALL');
    setMonthFilter('ALL');

    const scrollKey = `${matched.id}|${focusNonce ?? 0}`;
    if (lastScrolledSlugKeyRef.current !== scrollKey && typeof window !== 'undefined') {
      lastScrolledSlugKeyRef.current = scrollKey;
      window.requestAnimationFrame(() => {
        const row = document.querySelector<HTMLElement>(`[data-saint-id="${matched.id}"]`);
        row?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        if (window.innerWidth >= 768 && splitDetailRef.current) {
          splitDetailRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    }
  }, [selectedSaintSlug, focusNonce, cms.saints]);

  const visibleSaints = useMemo(
    () =>
      cms.saints.filter((saint) => {
        const viName = (saint.translations?.vi?.fullName ?? '').trim().toLowerCase();
        const enName = (saint.translations?.en?.fullName ?? '').trim().toLowerCase();
        return (
          viName !== 'hồ sơ thánh / chân phước mới' &&
          enName !== 'new saint / blessed profile'
        );
      }),
    [cms.saints]
  );

  const distinctCountries = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of visibleSaints) {
      const cName = pickLocalized(s.translations, lang)?.countryName ?? s.countryCode;
      map.set(s.countryCode, cName);
    }
    return Array.from(map.entries()).sort((a, b) =>
      a[1].localeCompare(b[1], getIntlLocale(lang))
    );
  }, [visibleSaints, lang]);

  const distinctBranches = useMemo(() => {
    return Array.from(new Set(visibleSaints.map((s) => s.branchCode))).sort();
  }, [visibleSaints]);

  const filtered = useMemo(
    () =>
      filterAndSortHeritageSaints(visibleSaints, {
        query,
        rank: rankFilter,
        branch: branchFilter,
        country: countryFilter,
        month: monthFilter === 'ALL' ? 'ALL' : Number(monthFilter),
        sortBy,
        lang,
      }),
    [visibleSaints, query, rankFilter, branchFilter, countryFilter, monthFilter, sortBy, lang]
  );

  const showMonthGroups = sortBy === 'FEAST_DATE' && query.trim().length === 0;
  const monthGroups = useMemo(
    () => (showMonthGroups ? groupSaintsByFeastMonth(filtered) : []),
    [filtered, showMonthGroups]
  );

  const activeSaint =
    filtered.find((s) => s.id === selectedSaintId) ?? filtered[0] ?? null;

  useEffect(() => {
    if (!activeSaint) {
      setActiveMissalFeast(null);
      return;
    }
    let active = true;
    loadVincentianMissal().then((archive) => {
      if (!active) return;
      setActiveMissalFeast(findMissalFeastBySaint(archive, activeSaint));
    });
    return () => {
      active = false;
    };
  }, [activeSaint]);

  const activeSaintLoc = activeSaint ? pickLocalized(activeSaint.translations, lang) : null;
  const activeRankLabel = activeSaint
    ? getCanonizationRankLabel(activeSaint.canonizationRank, lang)
    : '';
  const activeCleanedBiography = cleanSaintBioHtml(
    cleanVietnameseOcrText(activeSaintLoc?.fullBiography ?? '')
  );
  const activeBioParagraphs = useMemo(
    () => splitBiographyParagraphs(activeCleanedBiography),
    [activeCleanedBiography]
  );
  const activeCleanQuote = stripOuterQuotes(
    activeSaintLoc?.famousQuote
      ? cleanVietnameseOcrText(activeSaintLoc.famousQuote)
      : activeSaintLoc?.famousQuote
  );
  const activeHasValidFeast = activeSaint ? hasValidFeastDate(activeSaint) : false;
  const effectiveFeastMonth = activeHasValidFeast
    ? activeSaint!.feastMonth
    : activeMissalFeast?.month ?? 0;
  const effectiveFeastDay = activeHasValidFeast
    ? activeSaint!.feastDay
    : activeMissalFeast?.day ?? 0;
  const canJumpToFeast =
    Boolean(onJumpToFeastDate) && effectiveFeastMonth >= 1 && effectiveFeastDay >= 1;

  const hasActiveFilters =
    query.trim().length > 0 ||
    rankFilter !== 'ALL' ||
    branchFilter !== 'ALL' ||
    countryFilter !== 'ALL' ||
    monthFilter !== 'ALL';

  const renderMobileCard = (saint: SaintProfile) => {
    const loc = pickLocalized(saint.translations, lang);
    if (!loc) return null;

    return (
      <button
        key={saint.id}
        type="button"
        onClick={() => onSelectSaint(saint)}
        className="text-left rounded-xl border p-4 flex flex-col justify-between gap-2.5 transition-all hover:opacity-95"
        style={{
          backgroundColor: 'var(--v-bg-elevated)',
          borderColor: 'var(--v-border)',
        }}
      >
        <div className="flex items-start gap-3.5">
          <SaintPortraitFrame
            portraitUrl={saint.portraitUrl}
            fullName={loc.fullName}
            size="sm"
          />
          <div className="space-y-1 min-w-0 flex-1">
            <div
              className="text-[11px] font-semibold uppercase tracking-wider"
              style={{ color: 'var(--v-accent)' }}
            >
              {getCanonizationRankLabel(saint.canonizationRank, lang)} ·{' '}
              {getBranchDisplayName(saint.branchCode, lang, { shortCode: true })}
            </div>
            <h3 className="text-lg font-semibold leading-snug font-editorial">
              {loc.fullName}
            </h3>
            <p className="text-xs font-medium" style={{ color: 'var(--v-text-muted)' }}>
              {loc.religiousTitle}
            </p>
            <p className="text-xs leading-relaxed line-clamp-2 pt-0.5" style={{ color: 'var(--v-text-muted)' }}>
              {cleanSaintBioPlainText(cleanVietnameseOcrText(loc.shortBio))}
            </p>
          </div>
        </div>

        <div
          className="pt-2.5 border-t flex items-center justify-between text-[11px] tabular-nums"
          style={{ borderColor: 'var(--v-border)', color: 'var(--v-text-muted)' }}
        >
          <span className="inline-flex items-center gap-1 font-medium">
            <Calendar className="w-3 h-3" />
            {formatSaintFeastDate(saint, lang)}
          </span>
          <span className="inline-flex items-center gap-1">
            <MapPin className="w-3 h-3" />
            {loc.countryName}
          </span>
        </div>
      </button>
    );
  };

  const renderDesktopDirectoryRow = (saint: SaintProfile) => {
    const loc = pickLocalized(saint.translations, lang);
    if (!loc) return null;
    const active = activeSaint?.id === saint.id;

    return (
      <button
        key={saint.id}
        type="button"
        data-saint-id={saint.id}
        data-saint-slug={getSaintRouteSlug(saint, lang)}
        onClick={() => {
          setSelectedSaintId(saint.id);
          lastScrolledSlugKeyRef.current = `${saint.id}|${focusNonce ?? 0}`;
          onSelectSaintSlug?.(saint);
          if (typeof window !== 'undefined' && splitDetailRef.current) {
            const rect = splitDetailRef.current.getBoundingClientRect();
            if (rect.top < 72 || rect.top > window.innerHeight * 0.45) {
              splitDetailRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
          }
        }}
        className="w-full text-left px-3.5 py-3 transition-colors min-h-[72px] flex items-center gap-3 border-b last:border-b-0"
        style={{
          backgroundColor: active ? 'var(--v-accent-soft)' : 'transparent',
          borderColor: 'var(--v-border)',
        }}
      >
        <SaintPortraitFrame
          portraitUrl={saint.portraitUrl}
          fullName={loc.fullName}
          size="xs"
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wider">
            <span
              className="truncate"
              style={{ color: active ? 'var(--v-accent)' : 'var(--v-text-muted)' }}
            >
              {getCanonizationRankLabel(saint.canonizationRank, lang)} ·{' '}
              {getBranchDisplayName(saint.branchCode, lang, { shortCode: true })}
            </span>
            <span
              className="font-mono tabular-nums shrink-0"
              style={{ color: active ? 'var(--v-accent)' : 'var(--v-text-muted)' }}
            >
              {formatSaintFeastDate(saint, lang)}
            </span>
          </div>
          <div className="text-base font-semibold font-editorial mt-0.5 leading-snug truncate">
            {loc.fullName}
          </div>
          <div className="text-xs truncate mt-0.5" style={{ color: 'var(--v-text-muted)' }}>
            {loc.countryName}
          </div>
        </div>
      </button>
    );
  };

  const heritageBanner = useMemo(
    () =>
      resolvePageBanner('heritage', lang, cms.pageBanners, cms.uiTranslations, {
        totalSaints: cms.saints.length,
        totalPrayers: cms.prayers.length,
      }),
    [lang, cms.pageBanners, cms.uiTranslations, cms.saints.length, cms.prayers.length]
  );

  return (
    <div className="space-y-5">
      {/* Compact Editorial Showcase Banner (CMS-customizable) */}
      <CompactEditorialBanner
        testId="heritage-editorial-banner"
        headingLevel="h2"
        eyebrow={heritageBanner.subtitle}
        title={heritageBanner.title}
        description={heritageBanner.description}
        imageUrl={heritageBanner.imageUrl}
        imageAlt={heritageBanner.imageAlt}
        imagePosition={heritageBanner.imagePosition}
        actionSlot={
          onOpenSaintInMissal ? (
            <button
              type="button"
              onClick={() => onOpenSaintInMissal(activeSaint)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border text-xs sm:text-sm font-semibold transition-opacity hover:opacity-85 min-h-[40px]"
              style={{
                borderColor: 'var(--v-accent)',
                backgroundColor: 'var(--v-accent-soft)',
                color: 'var(--v-accent)',
              }}
            >
              <BookOpen className="w-4 h-4" aria-hidden="true" />
              <span>{uiLabel(lang, 'openVincentianMissal')}</span>
            </button>
          ) : undefined
        }
      />

      {/* Filters & Calendar Sort Toolbar */}
      <div
        className="rounded-2xl border p-4 space-y-3"
        style={{
          backgroundColor: 'var(--v-bg-elevated)',
          borderColor: 'var(--v-border)',
        }}
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5">
          <div className="relative sm:col-span-2 lg:col-span-4">
            <Search
              className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--v-text-muted)' }}
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={uiLabel(lang, 'saintsSearchPlaceholder')}
              aria-label={uiLabel(lang, 'saintsSearchPlaceholder')}
              className="w-full pl-9 pr-8 py-2 rounded-lg border text-sm min-h-[42px]"
              style={{
                backgroundColor: 'var(--v-bg-secondary)',
                borderColor: query.trim() ? 'var(--v-accent)' : 'var(--v-border)',
                color: 'var(--v-text-primary)',
              }}
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label={uiLabel(lang, 'saintsClearSearch')}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded hover:opacity-80"
                style={{ color: 'var(--v-text-muted)' }}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <select
            aria-label={uiLabel(lang, 'saintsAllMonths')}
            data-testid="heritage-saints-month-filter"
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            className="lg:col-span-2 rounded-lg border px-2.5 py-2 text-xs sm:text-sm min-h-[42px]"
            style={{
              backgroundColor: 'var(--v-bg-secondary)',
              borderColor: monthFilter !== 'ALL' ? 'var(--v-accent)' : 'var(--v-border)',
              color: 'var(--v-text-primary)',
            }}
          >
            <option value="ALL">{uiLabel(lang, 'saintsAllMonths')}</option>
            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
              <option key={m} value={String(m)}>
                {uiLabel(lang, 'saintsMonthPrefix')} {m}
              </option>
            ))}
          </select>

          <select
            aria-label={uiLabel(lang, 'saintsAllRanks')}
            value={rankFilter}
            onChange={(e) => setRankFilter(e.target.value)}
            className="lg:col-span-2 rounded-lg border px-2.5 py-2 text-xs sm:text-sm min-h-[42px]"
            style={{
              backgroundColor: 'var(--v-bg-secondary)',
              borderColor: rankFilter !== 'ALL' ? 'var(--v-accent)' : 'var(--v-border)',
              color: 'var(--v-text-primary)',
            }}
          >
            <option value="ALL">{uiLabel(lang, 'saintsAllRanks')}</option>
            {RANK_ORDER.map((r) => (
              <option key={r} value={r}>
                {getCanonizationRankLabel(r, lang)}
              </option>
            ))}
          </select>

          <select
            aria-label={uiLabel(lang, 'saintsAllBranches')}
            value={branchFilter}
            onChange={(e) => setBranchFilter(e.target.value)}
            className="lg:col-span-2 rounded-lg border px-2.5 py-2 text-xs sm:text-sm min-h-[42px]"
            style={{
              backgroundColor: 'var(--v-bg-secondary)',
              borderColor: branchFilter !== 'ALL' ? 'var(--v-accent)' : 'var(--v-border)',
              color: 'var(--v-text-primary)',
            }}
          >
            <option value="ALL">
              {uiLabel(lang, 'saintsAllBranches')} ({distinctBranches.length})
            </option>
            {distinctBranches.map((b) => (
              <option key={b} value={b}>
                {getBranchDisplayName(b, lang)}
              </option>
            ))}
          </select>

          <select
            aria-label={uiLabel(lang, 'saintsAllCountries')}
            value={countryFilter}
            onChange={(e) => setCountryFilter(e.target.value)}
            className="lg:col-span-2 rounded-lg border px-2.5 py-2 text-xs sm:text-sm min-h-[42px]"
            style={{
              backgroundColor: 'var(--v-bg-secondary)',
              borderColor: countryFilter !== 'ALL' ? 'var(--v-accent)' : 'var(--v-border)',
              color: 'var(--v-text-primary)',
            }}
          >
            <option value="ALL">{uiLabel(lang, 'saintsAllCountries')}</option>
            {distinctCountries.map(([code, name]) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>
        </div>

        {/* Status Count + Compact Sort Selector */}
        <div
          className="pt-2.5 border-t flex flex-wrap items-center justify-between gap-2 text-xs"
          style={{ borderColor: 'var(--v-border)', color: 'var(--v-text-muted)' }}
        >
          <div className="flex items-center gap-3 flex-wrap">
            <span className="tabular-nums">
              {uiLabel(lang, 'saintsShowing', { shown: filtered.length, total: cms.saints.length })}
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  setRankFilter('ALL');
                  setBranchFilter('ALL');
                  setCountryFilter('ALL');
                  setMonthFilter('ALL');
                }}
                className="underline font-medium hover:opacity-80"
                style={{ color: 'var(--v-accent)' }}
              >
                {uiLabel(lang, 'clearFilters')}
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <label
              htmlFor="heritage-saints-sort"
              className="text-[11px] font-semibold uppercase tracking-wider whitespace-nowrap"
              style={{ color: 'var(--v-text-muted)' }}
            >
              {uiLabel(lang, 'saintsSortLabel')}
            </label>
            <select
              id="heritage-saints-sort"
              data-testid="heritage-saints-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SaintSortMode)}
              className="rounded-lg border px-2.5 py-1.5 text-xs font-medium min-h-[36px]"
              style={{
                backgroundColor: 'var(--v-bg-secondary)',
                borderColor: 'var(--v-border)',
                color: 'var(--v-text-primary)',
              }}
            >
              <option value="FEAST_DATE">
                {uiLabel(lang, 'saintsSortByCalendar')}
              </option>
              <option value="RANK">
                {uiLabel(lang, 'saintsSortByRank')}
              </option>
              <option value="NAME_ASC">
                {uiLabel(lang, 'saintsSortByName')}
              </option>
            </select>
          </div>
        </div>
      </div>

      {/* Mobile (< 768px): Clean 1-Column Directory Cards with Month Sections */}
      <div className="space-y-4 md:hidden">
        {showMonthGroups ? (
          monthGroups.map((group) => (
            <section key={group.month ?? 'undated'} className="space-y-2.5">
              <div
                className="flex items-center justify-between pb-1.5 border-b text-[11px] font-semibold uppercase tracking-widest"
                style={{ borderColor: 'var(--v-border)' }}
              >
                <span style={{ color: 'var(--v-accent)' }}>
                  {formatMonthGroupHeading(group.month, lang)}
                </span>
                <span className="tabular-nums" style={{ color: 'var(--v-text-muted)' }}>
                  {group.saints.length}{' '}
                  {uiLabel(
                    lang,
                    group.saints.length === 1 ? 'saintsCountUnit' : 'saintsCountUnitPlural'
                  )}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-3">
                {group.saints.map(renderMobileCard)}
              </div>
            </section>
          ))
        ) : (
          <div className="grid grid-cols-1 gap-3">
            {filtered.map(renderMobileCard)}
          </div>
        )}
      </div>

      {/* iPad & Desktop (>= 768px): 35% / 65% Split View (Scrollable Saints List + Full Profile Reader) */}
      <div
        data-testid="saints-split-view"
        className="hidden md:grid md:grid-cols-12 gap-5 lg:gap-6 items-start"
      >
        {/* Left Column (~35%): Saints Directory List */}
        <aside
          data-testid="heritage-saints-directory"
          className="md:col-span-4 rounded-2xl border overflow-hidden sticky top-20 max-h-[75vh] overflow-y-auto"
          style={{
            backgroundColor: 'var(--v-bg-elevated)',
            borderColor: 'var(--v-border)',
          }}
        >
          {showMonthGroups ? (
            monthGroups.map((group, idx) => (
              <div key={group.month ?? 'undated'}>
                <div
                  data-testid={`heritage-month-header-${group.month ?? 'undated'}`}
                  className={`sticky top-0 z-10 px-3.5 py-1.5 border-b flex items-center justify-between text-[11px] font-semibold uppercase tracking-widest ${
                    idx > 0 ? 'border-t' : ''
                  }`}
                  style={{
                    backgroundColor: 'var(--v-bg-secondary)',
                    borderColor: 'var(--v-border)',
                  }}
                >
                  <span style={{ color: 'var(--v-accent)' }}>
                    {formatMonthGroupHeading(group.month, lang)}
                  </span>
                  <span className="font-mono tabular-nums" style={{ color: 'var(--v-text-muted)' }}>
                    {group.saints.length}
                  </span>
                </div>
                {group.saints.map(renderDesktopDirectoryRow)}
              </div>
            ))
          ) : (
            filtered.map(renderDesktopDirectoryRow)
          )}
        </aside>

        {/* Right Column (~65%): Inline Saint Profile Detail */}
        {activeSaint && activeSaintLoc ? (
          <article
            ref={splitDetailRef}
            data-testid="saints-split-detail"
            data-active-saint-slug={getSaintRouteSlug(activeSaint, lang)}
            className="md:col-span-8 rounded-2xl border p-6 lg:p-8 space-y-6 scroll-mt-24"
            style={{
              backgroundColor: 'var(--v-bg-elevated)',
              borderColor: 'var(--v-border)',
            }}
          >
            <div className="flex flex-col sm:flex-row gap-5 items-start">
              <SaintPortraitFrame
                portraitUrl={activeSaint.portraitUrl}
                fullName={activeSaintLoc.fullName}
                subtitle={activeSaintLoc.religiousTitle}
                lifeSpan={
                  activeSaint.birthYear || activeSaint.deathYear
                    ? `${activeSaint.birthYear ?? '?'} – ${activeSaint.deathYear ?? '?'}`
                    : null
                }
                size="lg"
                zoomable
              />

              <div className="space-y-2 flex-1 min-w-0">
                <div className="flex items-start justify-between gap-3">
                  <div
                    className="text-xs font-semibold uppercase tracking-wider pt-1"
                    style={{ color: 'var(--v-accent)' }}
                  >
                    {activeRankLabel} · {uiLabel(lang, 'branchPrefix')}{' '}
                    {getBranchDisplayName(activeSaint.branchCode, lang)}
                  </div>
                  <CopyLinkButton
                    compact
                    testId="heritage-saint-copy-link-btn"
                    path={buildHeritagePath({
                      subTab: 'SAINTS',
                      saintSlug: getSaintRouteSlug(activeSaint, lang),
                      lang,
                    })}
                    contextTitle={activeSaintLoc.fullName}
                  />
                </div>
                <h3 className="text-2xl lg:text-3xl font-semibold leading-tight font-editorial">
                  {activeSaintLoc.fullName}
                </h3>
                <p className="text-sm font-medium" style={{ color: 'var(--v-text-muted)' }}>
                  {activeSaintLoc.religiousTitle}
                </p>

                <div
                  className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs pt-1"
                  style={{ color: 'var(--v-text-muted)' }}
                >
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <Calendar className="w-3.5 h-3.5" style={{ color: 'var(--v-accent)' }} />
                    {uiLabel(lang, 'saintFeastLabel')}{' '}
                    {effectiveFeastMonth >= 1 && effectiveFeastDay >= 1
                      ? `${String(effectiveFeastDay).padStart(2, '0')}/${String(effectiveFeastMonth).padStart(2, '0')}`
                      : formatSaintFeastDate(activeSaint, lang)}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5" style={{ color: 'var(--v-accent)' }} />
                    {activeSaintLoc.countryName}
                  </span>
                  {activeSaint.birthYear && activeSaint.deathYear && (
                    <span className="tabular-nums">
                      {activeSaint.birthYear} – {activeSaint.deathYear}
                    </span>
                  )}
                  {activeSaint.canonizationOrBeatificationYear && (
                    <span className="tabular-nums">
                      {uiLabel(lang, 'saintCanonizedLabel')} {activeSaint.canonizationOrBeatificationYear}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {activeCleanQuote && (
              <blockquote
                className="rounded-xl border-l-4 border p-4 lg:p-5 font-editorial text-lg italic leading-relaxed"
                style={{
                  backgroundColor: 'var(--v-bg-secondary)',
                  borderTopColor: 'var(--v-border)',
                  borderRightColor: 'var(--v-border)',
                  borderBottomColor: 'var(--v-border)',
                  borderLeftColor: 'var(--v-accent)',
                  color: 'var(--v-text-primary)',
                }}
              >
                “{activeCleanQuote}”
              </blockquote>
            )}

            <div className="space-y-3.5">
              <h4
                className="text-xs font-semibold uppercase tracking-wider"
                style={{ color: 'var(--v-rubric)' }}
              >
                {uiLabel(lang, 'saintBioHeading')}
              </h4>

              {activeCleanedBiography && isRichHtmlContent(activeCleanedBiography) ? (
                <SafeRichTextRenderer
                  html={activeCleanedBiography}
                  className="space-y-3.5 font-reader leading-relaxed"
                />
              ) : (
                <div className="space-y-3.5 font-reader leading-relaxed">
                  {activeBioParagraphs.map((para, idx) => {
                    const isPrayer = /^(Lời nguyện|Prayer):/i.test(para);
                    if (isPrayer) {
                      return (
                        <div
                          key={idx}
                          className="rounded-xl border p-4 italic text-sm sm:text-base leading-relaxed"
                          style={{
                            backgroundColor: 'color-mix(in srgb, var(--v-accent-soft) 55%, var(--v-bg-secondary))',
                            borderColor: 'color-mix(in srgb, var(--v-accent) 30%, var(--v-border))',
                          }}
                        >
                          <span className="font-semibold not-italic" style={{ color: 'var(--v-rubric)' }}>
                            {para.slice(0, para.indexOf(':') + 1)}
                          </span>
                          {para.slice(para.indexOf(':') + 1)}
                        </div>
                      );
                    }
                    return <p key={idx}>{para}</p>;
                  })}
                </div>
              )}
            </div>

            {canJumpToFeast && onJumpToFeastDate && (
              <div className="pt-4 border-t flex flex-wrap items-center justify-between gap-3" style={{ borderColor: 'var(--v-border)' }}>
                <button
                  type="button"
                  onClick={() => onJumpToFeastDate(effectiveFeastMonth, effectiveFeastDay)}
                  className="px-4 py-2.5 rounded-lg text-sm font-semibold transition-opacity hover:opacity-90 min-h-[44px]"
                  style={{
                    backgroundColor: 'var(--v-accent)',
                    color: 'var(--v-accent-contrast)',
                  }}
                >
                  {uiLabel(lang, 'saintJumpToFeast')} ({String(effectiveFeastDay).padStart(2, '0')}/
                  {String(effectiveFeastMonth).padStart(2, '0')})
                </button>
              </div>
            )}
          </article>
        ) : (
          <div
            className="md:col-span-8 rounded-2xl border p-8 text-center text-sm"
            style={{
              backgroundColor: 'var(--v-bg-elevated)',
              borderColor: 'var(--v-border)',
              color: 'var(--v-text-muted)',
            }}
          >
            {uiLabel(lang, 'saintsShowing', { shown: 0, total: cms.saints.length })}
          </div>
        )}
      </div>
    </div>
  );
}
