import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, Calendar, MapPin, Search, X } from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { useStudio } from '../../context/StudioContext';
import { getCanonizationRankLabel, pickLocalized, uiLabel } from '../../lib/i18n';
import {
  findMissalFeastBySaint,
  loadVincentianMissal,
  type VincentianMissalFeast,
} from '../../lib/vincentian-missal-loader';
import { isRichHtmlContent } from '../../lib/rich-text-sanitizer';
import {
  filterAndSortHeritageSaints,
  formatSaintFeastDate,
  groupSaintsByFeastMonth,
  hasValidFeastDate,
  type SaintSortMode,
} from '../../services/admin-advanced-filter';
import { splitBiographyParagraphs, stripOuterQuotes } from '../../services/saints-enrichment';
import type { CanonizationRank, SaintProfile } from '../../types/heritage';
import { SafeRichTextRenderer } from '../common/SafeRichTextRenderer';
import { VincentianMissalModal } from '../liturgy/VincentianMissalModal';
import { SaintPortraitFrame } from './SaintPortraitFrame';

interface HeritageSaintsViewProps {
  onSelectSaint: (saint: SaintProfile) => void;
  onJumpToFeastDate?: (month: number, day: number) => void;
}

const RANK_ORDER: CanonizationRank[] = ['SAINT', 'BLESSED', 'VENERABLE', 'SERVANT_OF_GOD'];

function formatMonthGroupHeading(month: number | null, lang: string): string {
  if (month === null) {
    return lang === 'vi' ? 'Chưa rõ ngày lễ' : 'Undated Feasts';
  }
  if (lang === 'vi') {
    return `Tháng ${month}`;
  }
  const enMonths = [
    'January',
    'February',
    'March',
    'April',
    'May',
    'June',
    'July',
    'August',
    'September',
    'October',
    'November',
    'December',
  ];
  return enMonths[month - 1] ?? `Month ${month}`;
}

export function HeritageSaintsView({
  onSelectSaint,
  onJumpToFeastDate,
}: HeritageSaintsViewProps) {
  const { cms } = useAppData();
  const { prefs } = useStudio();
  const lang = prefs.primaryLanguage;
  const isVi = lang === 'vi';
  const bi = (viText: string, enText: string) => (isVi ? viText : enText);

  const [query, setQuery] = useState('');
  const [rankFilter, setRankFilter] = useState<string>('ALL');
  const [branchFilter, setBranchFilter] = useState<string>('ALL');
  const [countryFilter, setCountryFilter] = useState<string>('ALL');
  const [monthFilter, setMonthFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<SaintSortMode>('FEAST_DATE');
  const [missalOpen, setMissalOpen] = useState(false);
  // Leave empty initially so activeSaint defaults to the first saint in calendar-year order (Jan -> Dec)
  const [selectedSaintId, setSelectedSaintId] = useState<string>('');
  const [activeMissalFeast, setActiveMissalFeast] = useState<VincentianMissalFeast | null>(null);

  const distinctCountries = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of cms.saints) {
      const cName = pickLocalized(s.translations, lang)?.countryName ?? s.countryCode;
      map.set(s.countryCode, cName);
    }
    return Array.from(map.entries()).sort((a, b) => a[1].localeCompare(b[1], isVi ? 'vi' : 'en'));
  }, [cms.saints, lang, isVi]);

  const distinctBranches = useMemo(() => {
    return Array.from(new Set(cms.saints.map((s) => s.branchCode))).sort();
  }, [cms.saints]);

  const filtered = useMemo(
    () =>
      filterAndSortHeritageSaints(cms.saints, {
        query,
        rank: rankFilter,
        branch: branchFilter,
        country: countryFilter,
        month: monthFilter === 'ALL' ? 'ALL' : Number(monthFilter),
        sortBy,
        lang,
      }),
    [cms.saints, query, rankFilter, branchFilter, countryFilter, monthFilter, sortBy, lang]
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
  const activeBioParagraphs = useMemo(
    () => splitBiographyParagraphs(activeSaintLoc?.fullBiography),
    [activeSaintLoc?.fullBiography]
  );
  const activeCleanQuote = stripOuterQuotes(activeSaintLoc?.famousQuote);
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
              {getCanonizationRankLabel(saint.canonizationRank, lang)} · {saint.branchCode}
            </div>
            <h3 className="text-lg font-semibold leading-snug font-editorial">
              {loc.fullName}
            </h3>
            <p className="text-xs font-medium" style={{ color: 'var(--v-text-muted)' }}>
              {loc.religiousTitle}
            </p>
            <p className="text-xs leading-relaxed line-clamp-2 pt-0.5" style={{ color: 'var(--v-text-muted)' }}>
              {loc.shortBio}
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
        onClick={() => setSelectedSaintId(saint.id)}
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
              {getCanonizationRankLabel(saint.canonizationRank, lang)} · {saint.branchCode}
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

  return (
    <div className="space-y-6">
      {/* Header Showcase */}
      <div
        className="rounded-2xl border overflow-hidden grid grid-cols-1 md:grid-cols-12"
        style={{
          backgroundColor: 'var(--v-bg-elevated)',
          borderColor: 'var(--v-border)',
        }}
      >
        <div className="md:col-span-8 p-4 sm:p-6 md:p-8 flex flex-col justify-center gap-2.5">
          <p
            className="text-xs font-semibold uppercase tracking-widest"
            style={{ color: 'var(--v-accent)' }}
          >
            {uiLabel(lang, 'saintsEyebrow')}
          </p>
          <h2 className="text-2xl sm:text-3xl font-semibold">
            {uiLabel(lang, 'saintsHeading', { n: cms.saints.length })}
          </h2>
          <p className="text-sm leading-relaxed" style={{ color: 'var(--v-text-muted)' }}>
            {uiLabel(lang, 'saintsSubtitle')}
          </p>
          <div className="pt-1">
            <button
              type="button"
              onClick={() => setMissalOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border text-xs sm:text-sm font-semibold transition-opacity hover:opacity-85 min-h-[44px]"
              style={{
                borderColor: 'var(--v-accent)',
                backgroundColor: 'var(--v-accent-soft)',
                color: 'var(--v-accent)',
              }}
            >
              <BookOpen className="w-4 h-4" aria-hidden="true" />
              <span>{uiLabel(lang, 'openVincentianMissal')}</span>
            </button>
          </div>
        </div>
        <div className="order-first md:order-last md:col-span-4 h-40 sm:h-48 md:h-auto md:min-h-[220px] bg-stone-900">
          <img
            src="/src/assets/images/st_vincent_heritage_1795740438995.jpg"
            alt="Saint Vincent de Paul"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-[center_20%]"
          />
        </div>
      </div>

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
                aria-label={bi('Xóa từ khóa tìm kiếm', 'Clear search')}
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
                {uiLabel(lang, 'branchPrefix')} {b}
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
              {bi('Sắp xếp', 'Sort')}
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
                {bi('Lịch trong năm (Tháng 1 → 12)', 'Calendar Year (Jan → Dec)')}
              </option>
              <option value="RANK">
                {bi('Bậc tôn phong (Hiển Thánh → Chân phước)', 'Rank (Saints → Blesseds)')}
              </option>
              <option value="NAME_ASC">
                {bi('Theo tên (A → Z)', 'By Name (A → Z)')}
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
                  {group.saints.length} {bi('vị', group.saints.length === 1 ? 'saint' : 'saints')}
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
            data-testid="saints-split-detail"
            className="md:col-span-8 rounded-2xl border p-6 lg:p-8 space-y-6"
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
                <div
                  className="text-xs font-semibold uppercase tracking-wider"
                  style={{ color: 'var(--v-accent)' }}
                >
                  {activeRankLabel} · {uiLabel(lang, 'branchPrefix')} {activeSaint.branchCode}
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

              {activeSaintLoc?.fullBiography && isRichHtmlContent(activeSaintLoc.fullBiography) ? (
                <SafeRichTextRenderer
                  html={activeSaintLoc.fullBiography}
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

      <VincentianMissalModal
        open={missalOpen}
        onClose={() => setMissalOpen(false)}
        lang={lang}
      />
    </div>
  );
}
