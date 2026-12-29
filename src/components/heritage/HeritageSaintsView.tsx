import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, ChevronRight, Search, X } from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { useStudio } from '../../context/StudioContext';
import {
  getBranchDisplayName,
  pickLocalized,
  uiLabel,
} from '../../lib/i18n';
import { findSaintBySlug, getSaintRouteSlug } from '../../lib/slug';
import {
  filterAndGroupSaintsDirectory,
  formatSaintShortMonthLabel,
  getEffectiveLiturgicalRankLabel,
  type EffectiveLiturgicalRank,
  type SaintDirectoryBranchFilter,
  type SaintDirectoryEntry,
  type SaintDirectoryRankFilter,
} from '../../services/saints-directory-filter';
import { resolvePageBanner } from '../../services/page-banners';
import type { SaintProfile } from '../../types/heritage';
import { CompactEditorialBanner } from '../common/CompactEditorialBanner';

interface HeritageSaintsViewProps {
  onSelectSaint: (saint: SaintProfile) => void;
  onJumpToFeastDate?: (month: number, day: number) => void;
  onOpenSaintInMissal?: (saint?: SaintProfile | null) => void;
  selectedSaintSlug?: string | null;
  focusNonce?: number;
  onSelectSaintSlug?: (saint: SaintProfile) => void;
}

const BRANCH_FILTER_OPTIONS: readonly SaintDirectoryBranchFilter[] = ['ALL', 'CM', 'DC'];
const RANK_FILTER_OPTIONS: readonly SaintDirectoryRankFilter[] = [
  'ALL',
  'SOLEMNITY',
  'FEAST',
  'MEMORIAL',
];

function SaintRowAvatar({
  portraitUrl,
  fullName,
}: {
  portraitUrl?: string;
  fullName: string;
}) {
  const [failed, setFailed] = useState(false);
  const trimmed = portraitUrl?.trim() ?? '';

  useEffect(() => {
    setFailed(false);
  }, [trimmed]);

  if (!trimmed || failed) return null;

  return (
    <img
      src={trimmed}
      alt={fullName}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setFailed(true)}
      className="w-10 h-10 rounded-full object-cover object-top border shrink-0"
      style={{
        borderColor: 'color-mix(in srgb, var(--v-accent) 35%, var(--v-border))',
      }}
    />
  );
}

function getRankPillStyle(rank: EffectiveLiturgicalRank): React.CSSProperties {
  if (rank === 'SOLEMNITY') {
    return {
      backgroundColor: 'color-mix(in srgb, var(--v-rubric) 14%, transparent)',
      borderColor: 'color-mix(in srgb, var(--v-rubric) 38%, transparent)',
      color: 'var(--v-rubric)',
    };
  }
  if (rank === 'FEAST') {
    return {
      backgroundColor: 'var(--v-accent-soft)',
      borderColor: 'color-mix(in srgb, var(--v-accent) 38%, transparent)',
      color: 'var(--v-accent)',
    };
  }
  return {
    backgroundColor: 'var(--v-bg-secondary)',
    borderColor: 'var(--v-border)',
    color: 'var(--v-text-muted)',
  };
}

export function HeritageSaintsView({
  onSelectSaint,
  onOpenSaintInMissal,
  selectedSaintSlug,
  focusNonce,
}: HeritageSaintsViewProps) {
  const { cms } = useAppData();
  const { prefs } = useStudio();
  const lang = prefs.primaryLanguage;

  const [query, setQuery] = useState('');
  const [branchFilter, setBranchFilter] = useState<SaintDirectoryBranchFilter>('ALL');
  const [rankFilter, setRankFilter] = useState<SaintDirectoryRankFilter>('ALL');
  const lastScrolledSlugKeyRef = useRef<string>('');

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

  // Sync deep-linked / popstate saint slug cleanly into view
  useEffect(() => {
    if (!selectedSaintSlug) return;
    const matched = findSaintBySlug(visibleSaints, selectedSaintSlug);
    if (!matched) return;

    const scrollKey = `${matched.id}|${focusNonce ?? 0}`;
    if (lastScrolledSlugKeyRef.current !== scrollKey && typeof window !== 'undefined') {
      lastScrolledSlugKeyRef.current = scrollKey;
      window.requestAnimationFrame(() => {
        const row = document.querySelector<HTMLElement>(`[data-saint-id="${matched.id}"]`);
        row?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
    }
  }, [selectedSaintSlug, focusNonce, visibleSaints]);

  const directoryResult = useMemo(
    () =>
      filterAndGroupSaintsDirectory(visibleSaints, {
        query,
        branch: branchFilter,
        rank: rankFilter,
        activeBranchCode: prefs.branchCode,
        lang,
        celebrations: cms.celebrations,
        overrides: cms.overrides,
      }),
    [
      visibleSaints,
      query,
      branchFilter,
      rankFilter,
      prefs.branchCode,
      lang,
      cms.celebrations,
      cms.overrides,
    ]
  );

  const hasActiveFilters =
    query.trim().length > 0 || branchFilter !== 'ALL' || rankFilter !== 'ALL';

  const clearAllFilters = () => {
    setQuery('');
    setBranchFilter('ALL');
    setRankFilter('ALL');
  };

  const heritageBanner = useMemo(
    () =>
      resolvePageBanner('heritage', lang, cms.pageBanners, cms.uiTranslations, {
        totalSaints: visibleSaints.length,
        totalPrayers: cms.prayers.length,
      }),
    [lang, cms.pageBanners, cms.uiTranslations, visibleSaints.length, cms.prayers.length]
  );

  const firstSaint = directoryResult.entries[0]?.saint ?? visibleSaints[0] ?? null;

  const renderBranchOptionLabel = (option: SaintDirectoryBranchFilter) => {
    if (option === 'ALL') return uiLabel(lang, 'all');
    return option;
  };

  const renderRankOptionLabel = (option: SaintDirectoryRankFilter) => {
    if (option === 'ALL') return uiLabel(lang, 'all');
    return getEffectiveLiturgicalRankLabel(option, lang);
  };

  const renderDirectoryRow = (entry: SaintDirectoryEntry) => {
    const { saint, feastDay, feastMonth, effectiveRank } = entry;
    const loc = pickLocalized(saint.translations, lang);
    if (!loc) return null;

    const isSolemnity = effectiveRank === 'SOLEMNITY';
    const dayText = feastDay !== null ? String(feastDay).padStart(2, '0') : '--';
    const monthShort = formatSaintShortMonthLabel(feastMonth, lang);
    const rankLabel = getEffectiveLiturgicalRankLabel(effectiveRank, lang);
    const branchLabel = getBranchDisplayName(saint.branchCode, lang, { shortCode: true });
    const saintSlug = getSaintRouteSlug(saint, lang);
    const isHighlighted = Boolean(selectedSaintSlug && selectedSaintSlug === saintSlug);

    return (
      <button
        key={saint.id}
        type="button"
        data-testid="saint-directory-row"
        data-saint-id={saint.id}
        data-saint-slug={saintSlug}
        data-effective-rank={effectiveRank}
        onClick={() => onSelectSaint(saint)}
        className="group w-full text-left rounded-2xl border px-3.5 py-3 flex items-center gap-3 transition-colors min-h-[72px] cursor-pointer hover:opacity-95 focus-visible:outline-none focus-visible:ring-2"
        style={{
          backgroundColor: isHighlighted ? 'var(--v-accent-soft)' : 'var(--v-bg-elevated)',
          borderColor: isHighlighted ? 'var(--v-accent)' : 'var(--v-border)',
          color: 'var(--v-text-primary)',
        }}
      >
        {/* Left: Feast Date Tile + Optional Portrait Avatar Thumbnail */}
        <div className="flex items-center gap-2.5 shrink-0">
          <div
            className="w-12 h-12 rounded-xl border flex flex-col items-center justify-center shrink-0 tabular-nums"
            style={{
              backgroundColor: isSolemnity
                ? 'color-mix(in srgb, var(--v-rubric) 11%, var(--v-bg-secondary))'
                : 'var(--v-bg-secondary)',
              borderColor: isSolemnity
                ? 'color-mix(in srgb, var(--v-rubric) 35%, var(--v-border))'
                : 'var(--v-border)',
            }}
          >
            <span
              className="text-base font-bold leading-none"
              style={{ color: isSolemnity ? 'var(--v-rubric)' : 'var(--v-text-primary)' }}
            >
              {dayText}
            </span>
            <span
              className="text-[10px] font-semibold leading-tight mt-0.5 uppercase tracking-wide"
              style={{ color: isSolemnity ? 'var(--v-rubric)' : 'var(--v-text-muted)' }}
            >
              {monthShort}
            </span>
          </div>

          <SaintRowAvatar portraitUrl={saint.portraitUrl} fullName={loc.fullName} />
        </div>

        {/* Middle: Saint Name + Rank & Community Pills */}
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="font-editorial text-[15px] sm:text-base font-semibold leading-snug line-clamp-1">
            {loc.fullName}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className="inline-flex items-center px-2 py-0.5 rounded-full border text-[11px] font-semibold leading-tight whitespace-nowrap"
              style={getRankPillStyle(effectiveRank)}
            >
              {rankLabel}
            </span>
            {branchLabel && (
              <span
                className="inline-flex items-center px-2 py-0.5 rounded-full border text-[11px] font-medium leading-tight whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--v-bg-secondary)',
                  borderColor: 'var(--v-border)',
                  color: 'var(--v-text-muted)',
                }}
              >
                {branchLabel}
              </span>
            )}
          </div>
        </div>

        {/* Right: Disclosure Chevron */}
        <ChevronRight
          className="w-4 h-4 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5"
          style={{ color: 'var(--v-text-muted)' }}
          aria-hidden="true"
        />
      </button>
    );
  };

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
              onClick={() => onOpenSaintInMissal(firstSaint)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border text-xs sm:text-sm font-semibold transition-opacity hover:opacity-85 min-h-[40px] cursor-pointer"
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

      {/* Search + 2-Tier Pill Filters Toolbar */}
      <div
        className="rounded-2xl border p-4 space-y-3.5"
        style={{
          backgroundColor: 'var(--v-bg-elevated)',
          borderColor: 'var(--v-border)',
        }}
      >
        {/* Diacritic-Insensitive & Date Search Input */}
        <div className="relative">
          <Search
            className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: 'var(--v-text-muted)' }}
            aria-hidden="true"
          />
          <input
            type="text"
            data-testid="saints-search-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={uiLabel(lang, 'saintsDirectorySearchPlaceholder')}
            aria-label={uiLabel(lang, 'saintsDirectorySearchPlaceholder')}
            className="w-full pl-10 pr-10 py-2.5 rounded-xl border text-sm min-h-[44px] outline-none transition-colors"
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
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg hover:opacity-80 cursor-pointer"
              style={{ color: 'var(--v-text-muted)' }}
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Tier 1: Community / Branch Pill Filter Row */}
        <div className="flex flex-wrap items-center gap-2">
          <span
            className="text-xs font-semibold shrink-0 min-w-[78px]"
            style={{ color: 'var(--v-text-muted)' }}
          >
            {uiLabel(lang, 'saintsBranchFilterLabel')}:
          </span>
          <div
            data-testid="saints-branch-filters"
            role="group"
            aria-label={uiLabel(lang, 'saintsBranchFilterLabel')}
            className="flex flex-wrap items-center gap-1.5"
          >
            {BRANCH_FILTER_OPTIONS.map((option) => {
              const active = branchFilter === option;
              return (
                <button
                  key={option}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setBranchFilter(option)}
                  className="px-3.5 py-1.5 rounded-full border text-xs font-semibold whitespace-nowrap transition-colors min-h-[36px] cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--v-accent)' : 'var(--v-bg-secondary)',
                    borderColor: active ? 'var(--v-accent)' : 'var(--v-border)',
                    color: active ? 'var(--v-accent-contrast)' : 'var(--v-text-primary)',
                  }}
                >
                  {renderBranchOptionLabel(option)}
                </button>
              );
            })}
          </div>
        </div>

        {/* Tier 2: Effective Liturgical Rank Pill Filter Row */}
        <div className="flex flex-wrap items-center gap-2">
          <span
            className="text-xs font-semibold shrink-0 min-w-[78px]"
            style={{ color: 'var(--v-text-muted)' }}
          >
            {uiLabel(lang, 'saintsRankFilterLabel')}:
          </span>
          <div
            data-testid="saints-rank-filters"
            role="group"
            aria-label={uiLabel(lang, 'saintsRankFilterLabel')}
            className="flex flex-wrap items-center gap-1.5"
          >
            {RANK_FILTER_OPTIONS.map((option) => {
              const active = rankFilter === option;
              return (
                <button
                  key={option}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setRankFilter(option)}
                  className="px-3.5 py-1.5 rounded-full border text-xs font-semibold whitespace-nowrap transition-colors min-h-[36px] cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--v-accent)' : 'var(--v-bg-secondary)',
                    borderColor: active ? 'var(--v-accent)' : 'var(--v-border)',
                    color: active ? 'var(--v-accent-contrast)' : 'var(--v-text-primary)',
                  }}
                >
                  {renderRankOptionLabel(option)}
                </button>
              );
            })}
          </div>
        </div>

        {/* Footer Meta: Count + Clear + Founder Elevation Hint */}
        <div
          className="pt-2.5 border-t flex flex-wrap items-center justify-between gap-2 text-xs"
          style={{ borderColor: 'var(--v-border)', color: 'var(--v-text-muted)' }}
        >
          <div className="flex items-center gap-3 flex-wrap">
            <span className="tabular-nums font-medium">
              {uiLabel(lang, 'saintsShowing', {
                shown: directoryResult.filteredCount,
                total: directoryResult.totalCount,
              })}
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="underline font-semibold hover:opacity-80 cursor-pointer"
                style={{ color: 'var(--v-accent)' }}
              >
                {uiLabel(lang, 'clearFilters')}
              </button>
            )}
          </div>
          <span className="text-[11px] leading-snug" style={{ color: 'var(--v-text-muted)' }}>
            {uiLabel(lang, 'saintsFounderRuleHint')}
          </span>
        </div>
      </div>

      {/* Grouped Directory List (1-col Mobile, 2-col Tablet/Desktop — unified single DOM tree) */}
      {directoryResult.groups.length > 0 ? (
        <div data-testid="heritage-saints-directory" className="space-y-6">
          {directoryResult.groups.map((group) => (
            <section
              key={group.month ?? 'undated'}
              aria-label={group.heading}
              className="space-y-2.5"
            >
              <div
                data-testid={`heritage-month-header-${group.month ?? 'undated'}`}
                className="flex items-center justify-between pb-1.5 border-b"
                style={{ borderColor: 'var(--v-border)' }}
              >
                <h3
                  className="text-xs sm:text-sm font-semibold tracking-wide"
                  style={{ color: 'var(--v-accent)' }}
                >
                  {group.heading}
                </h3>
                <span
                  className="text-xs font-medium tabular-nums"
                  style={{ color: 'var(--v-text-muted)' }}
                >
                  {group.entries.length}{' '}
                  {uiLabel(
                    lang,
                    group.entries.length === 1 ? 'saintsCountUnit' : 'saintsCountUnitPlural'
                  )}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 sm:gap-3">
                {group.entries.map(renderDirectoryRow)}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div
          className="rounded-2xl border p-8 text-center space-y-3"
          style={{
            backgroundColor: 'var(--v-bg-elevated)',
            borderColor: 'var(--v-border)',
          }}
        >
          <p className="text-sm" style={{ color: 'var(--v-text-muted)' }}>
            {uiLabel(lang, 'saintsEmptyResult')}
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={clearAllFilters}
              className="px-4 py-2 rounded-full border text-xs font-semibold cursor-pointer min-h-[38px]"
              style={{
                borderColor: 'var(--v-accent)',
                backgroundColor: 'var(--v-accent-soft)',
                color: 'var(--v-accent)',
              }}
            >
              {uiLabel(lang, 'clearFilters')}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
