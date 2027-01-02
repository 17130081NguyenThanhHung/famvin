import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Search, X } from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { useStudio } from '../../context/StudioContext';
import { pickLocalized, uiLabel } from '../../lib/i18n';
import { findPrayerBySlug, getPrayerRouteSlug } from '../../lib/slug';
import { buildPrayersPath } from '../../services/app-router';
import {
  DEFAULT_PRAYER_CATEGORIES,
  UNCATEGORIZED_PRAYER_CATEGORY_ID,
  countPrayersInCategory,
  findPrayerCategoryBySlug,
  getDynamicPrayerCategoryLabel,
  isUncategorizedCategorySlug,
  resolvePrayerCategoryId,
  sortPrayerCategories,
} from '../../services/prayer-categories';
import type { PrayerCategory } from '../../types/heritage';
import { resolvePageBanner } from '../../services/page-banners';
import { CompactEditorialBanner } from '../common/CompactEditorialBanner';
import { CopyLinkButton } from '../common/CopyLinkButton';
import { StructuredLiturgyRenderer } from '../liturgy/StructuredLiturgyRenderer';

interface HeritagePrayersViewProps {
  initialCategory?: PrayerCategory | 'ALL' | null;
  initialPrayerRef?: string | null;
  routeSyncNonce?: number;
  onRouteChange?: (next: {
    category: PrayerCategory | 'ALL';
    prayerSlug: string | null;
  }) => void;
}

export function HeritagePrayersView({
  initialCategory,
  initialPrayerRef,
  routeSyncNonce = 0,
  onRouteChange,
}: HeritagePrayersViewProps = {}) {
  const { cms } = useAppData();
  const { prefs } = useStudio();
  const lang = prefs.primaryLanguage;

  const dynamicCategories = useMemo(
    () => sortPrayerCategories(cms.prayerCategories ?? DEFAULT_PRAYER_CATEGORIES),
    [cms.prayerCategories]
  );

  const uncategorizedCount = useMemo(
    () =>
      countPrayersInCategory(
        cms.prayers,
        UNCATEGORIZED_PRAYER_CATEGORY_ID,
        dynamicCategories
      ),
    [cms.prayers, dynamicCategories]
  );

  const [categoryFilter, setCategoryFilter] = useState<PrayerCategory | 'ALL'>(() => {
    if (initialCategory && initialCategory !== 'ALL') return initialCategory;
    if (initialPrayerRef) {
      const matched = findPrayerBySlug(cms.prayers, initialPrayerRef);
      if (matched) {
        return (
          resolvePrayerCategoryId(matched, dynamicCategories) ??
          UNCATEGORIZED_PRAYER_CATEGORY_ID
        );
      }
      if (isUncategorizedCategorySlug(initialPrayerRef)) {
        return UNCATEGORIZED_PRAYER_CATEGORY_ID;
      }
      const matchedCat = findPrayerCategoryBySlug(dynamicCategories, initialPrayerRef);
      if (matchedCat) return matchedCat.id;
    }
    return 'ALL';
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileExpandedId, setMobileExpandedId] = useState<string | null>(() => {
    if (initialPrayerRef) {
      const matched = findPrayerBySlug(cms.prayers, initialPrayerRef);
      if (matched) return matched.id;
    }
    return null;
  });
  const [selectedId, setSelectedId] = useState<string>(() => {
    if (initialPrayerRef) {
      const matched = findPrayerBySlug(cms.prayers, initialPrayerRef);
      if (matched) return matched.id;
    }
    if (initialCategory && initialCategory !== 'ALL') {
      const firstInCat = cms.prayers.find((p) => {
        const eff = resolvePrayerCategoryId(p, dynamicCategories);
        return initialCategory === UNCATEGORIZED_PRAYER_CATEGORY_ID
          ? eff === null
          : eff === initialCategory;
      });
      if (firstInCat) return firstInCat.id;
    }
    return cms.prayers[0]?.id ?? '';
  });

  const itemRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    if (initialPrayerRef) {
      const matched = findPrayerBySlug(cms.prayers, initialPrayerRef);
      if (matched) {
        const effCat =
          resolvePrayerCategoryId(matched, dynamicCategories) ??
          UNCATEGORIZED_PRAYER_CATEGORY_ID;
        setCategoryFilter(initialCategory && initialCategory !== 'ALL' ? initialCategory : effCat);
        setSearchQuery('');
        setSelectedId(matched.id);
        setMobileExpandedId(matched.id);
        if (typeof window !== 'undefined' && window.innerWidth < 768) {
          window.requestAnimationFrame(() => {
            const el = itemRefs.current[matched.id];
            if (el) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          });
        }
        return;
      }
      if (isUncategorizedCategorySlug(initialPrayerRef)) {
        setCategoryFilter(UNCATEGORIZED_PRAYER_CATEGORY_ID);
        setSearchQuery('');
        setMobileExpandedId(null);
        return;
      }
      const matchedDynamicCat = findPrayerCategoryBySlug(dynamicCategories, initialPrayerRef);
      if (matchedDynamicCat) {
        setCategoryFilter(matchedDynamicCat.id);
        setSearchQuery('');
        setMobileExpandedId(null);
        const firstInCat = cms.prayers.find(
          (p) => resolvePrayerCategoryId(p, dynamicCategories) === matchedDynamicCat.id
        );
        if (firstInCat) setSelectedId(firstInCat.id);
        return;
      }
    }
    if (routeSyncNonce > 0) {
      const nextCat = initialCategory ?? 'ALL';
      setCategoryFilter(nextCat);
      setSearchQuery('');
      setMobileExpandedId(null);
      const firstMatch =
        nextCat === 'ALL'
          ? cms.prayers[0]
          : cms.prayers.find((p) => {
              const eff = resolvePrayerCategoryId(p, dynamicCategories);
              return nextCat === UNCATEGORIZED_PRAYER_CATEGORY_ID
                ? eff === null
                : eff === nextCat;
            }) ?? cms.prayers[0];
      if (firstMatch) {
        setSelectedId(firstMatch.id);
      }
    }
  }, [initialCategory, initialPrayerRef, routeSyncNonce, cms.prayers, dynamicCategories]);

  // If the selected category no longer exists after Cloud/Admin sync, reset cleanly to ALL
  useEffect(() => {
    if (categoryFilter === 'ALL') return;
    if (categoryFilter === UNCATEGORIZED_PRAYER_CATEGORY_ID) {
      if (uncategorizedCount === 0) setCategoryFilter('ALL');
      return;
    }
    if (!dynamicCategories.some((c) => c.id === categoryFilter)) {
      setCategoryFilter('ALL');
    }
  }, [categoryFilter, dynamicCategories, uncategorizedCount]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return cms.prayers.filter((p) => {
      const effCat = resolvePrayerCategoryId(p, dynamicCategories);
      if (categoryFilter === UNCATEGORIZED_PRAYER_CATEGORY_ID) {
        if (effCat !== null) return false;
      } else if (categoryFilter !== 'ALL' && effCat !== categoryFilter) {
        return false;
      }
      if (!q) return true;
      const loc = pickLocalized(p.translations, lang);
      const viLoc = p.translations.vi;
      const enLoc = p.translations.en;
      const haystack = [
        loc?.title,
        loc?.rubricInstruction,
        viLoc?.title,
        enLoc?.title,
        ...(loc?.blocks ?? []).map((b) =>
          [b.label, b.text, b.leader, b.people].filter(Boolean).join(' ')
        ),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [cms.prayers, categoryFilter, dynamicCategories, searchQuery, lang]);

  const activePrayer =
    filtered.find((p) => p.id === selectedId) ?? filtered[0] ?? null;

  const primaryLoc = activePrayer ? pickLocalized(activePrayer.translations, lang) ?? null : null;
  const secondaryLoc = activePrayer
    ? pickLocalized(activePrayer.translations, prefs.secondaryLanguage) ?? null
    : null;

  const primaryLangLabel =
    cms.languages.find((l) => l.code === lang)?.nativeName ?? lang;
  const secondaryLangLabel =
    cms.languages.find((l) => l.code === prefs.secondaryLanguage)?.nativeName ??
    prefs.secondaryLanguage;

  const handleSelectCategory = (nextCat: PrayerCategory | 'ALL') => {
    setCategoryFilter(nextCat);
    setMobileExpandedId(null);
    onRouteChange?.({ category: nextCat, prayerSlug: null });
  };

  const handleSelectPrayer = (prayerId: string) => {
    const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
    const chosen = cms.prayers.find((p) => p.id === prayerId);

    if (isMobile) {
      if (mobileExpandedId === prayerId) {
        setMobileExpandedId(null);
        onRouteChange?.({ category: categoryFilter, prayerSlug: null });
        return;
      }

      setMobileExpandedId(prayerId);
      setSelectedId(prayerId);
      if (chosen) {
        const chosenCategory =
          resolvePrayerCategoryId(chosen, dynamicCategories) ??
          UNCATEGORIZED_PRAYER_CATEGORY_ID;
        onRouteChange?.({
          category: chosenCategory,
          prayerSlug: getPrayerRouteSlug(chosen, lang),
        });
      }
      window.requestAnimationFrame(() => {
        const el = itemRefs.current[prayerId];
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
      return;
    }

    setSelectedId(prayerId);
    setMobileExpandedId(null);
    if (chosen) {
      const chosenCategory =
        resolvePrayerCategoryId(chosen, dynamicCategories) ??
        UNCATEGORIZED_PRAYER_CATEGORY_ID;
      onRouteChange?.({
        category: chosenCategory,
        prayerSlug: getPrayerRouteSlug(chosen, lang),
      });
    }
  };

  const prayersBanner = useMemo(
    () =>
      resolvePageBanner('prayers', lang, cms.pageBanners, cms.uiTranslations, {
        totalSaints: cms.saints.length,
        totalPrayers: cms.prayers.length,
      }),
    [lang, cms.pageBanners, cms.uiTranslations, cms.saints.length, cms.prayers.length]
  );

  return (
    <div className="space-y-5 md:space-y-6 pb-8">
      {/* Sanctuary Compact Editorial Banner (always visible on both Mobile and Desktop) */}
      <CompactEditorialBanner
        testId="prayers-editorial-banner"
        headingLevel="h1"
        hiddenOnMobile={false}
        eyebrow={prayersBanner.subtitle}
        title={prayersBanner.title}
        description={prayersBanner.description}
        imageUrl={prayersBanner.imageUrl}
        imageAlt={prayersBanner.imageAlt}
        imagePosition={prayersBanner.imagePosition}
      />

      {/* Search + Category Filter (always visible on both Mobile and Desktop) */}
      <div className="flex flex-col md:flex-row md:items-start gap-3">
        <div className="relative w-full md:w-80 shrink-0">
          <Search
            className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: 'var(--v-text-muted)' }}
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={uiLabel(lang, 'prayersSearchPlaceholder')}
            aria-label={uiLabel(lang, 'prayersSearchPlaceholder')}
            className="w-full pl-10 pr-9 py-2 rounded-lg border text-sm min-h-[44px]"
            style={{
              backgroundColor: 'var(--v-bg-elevated)',
              borderColor: 'var(--v-border)',
              color: 'var(--v-text-primary)',
            }}
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label={uiLabel(lang, 'clearFilters')}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 p-2 rounded hover:opacity-75 min-h-[36px] min-w-[36px] flex items-center justify-center"
              style={{ color: 'var(--v-text-muted)' }}
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 overflow-x-auto md:overflow-visible md:flex-wrap scrollbar-none pb-1 md:pb-0 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => handleSelectCategory('ALL')}
            className="px-3.5 py-2 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 min-h-[44px]"
            style={{
              borderColor: categoryFilter === 'ALL' ? 'var(--v-accent)' : 'var(--v-border)',
              backgroundColor:
                categoryFilter === 'ALL' ? 'var(--v-accent)' : 'var(--v-bg-elevated)',
              color:
                categoryFilter === 'ALL' ? 'var(--v-accent-contrast)' : 'var(--v-text-primary)',
            }}
          >
            {uiLabel(lang, 'all')} ({cms.prayers.length})
          </button>

          {dynamicCategories.map((cat) => {
            const active = categoryFilter === cat.id;
            const count = countPrayersInCategory(cms.prayers, cat.id, dynamicCategories);
            if (count === 0 && !active) return null;
            const catLabel = getDynamicPrayerCategoryLabel(
              cat.id,
              dynamicCategories,
              lang,
              'READER'
            );
            return (
              <button
                key={cat.id}
                type="button"
                data-prayer-category={cat.id}
                onClick={() => handleSelectCategory(cat.id)}
                className="px-3.5 py-2 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 min-h-[44px]"
                style={{
                  borderColor: active ? 'var(--v-accent)' : 'var(--v-border)',
                  backgroundColor: active ? 'var(--v-accent-soft)' : 'var(--v-bg-elevated)',
                  color: active ? 'var(--v-accent)' : 'var(--v-text-primary)',
                }}
              >
                {count > 0
                  ? `${catLabel} (${count})`
                  : `${catLabel} · ${uiLabel(lang, 'updatingPlaceholder')}`}
              </button>
            );
          })}

          {uncategorizedCount > 0 && (
            <button
              type="button"
              data-prayer-category={UNCATEGORIZED_PRAYER_CATEGORY_ID}
              data-testid="reader-other-prayers-tab"
              onClick={() => handleSelectCategory(UNCATEGORIZED_PRAYER_CATEGORY_ID)}
              className="px-3.5 py-2 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 min-h-[44px]"
              style={{
                borderColor:
                  categoryFilter === UNCATEGORIZED_PRAYER_CATEGORY_ID
                    ? 'var(--v-accent)'
                    : 'var(--v-border)',
                backgroundColor:
                  categoryFilter === UNCATEGORIZED_PRAYER_CATEGORY_ID
                    ? 'var(--v-accent-soft)'
                    : 'var(--v-bg-elevated)',
                color:
                  categoryFilter === UNCATEGORIZED_PRAYER_CATEGORY_ID
                    ? 'var(--v-accent)'
                    : 'var(--v-text-primary)',
              }}
            >
              {getDynamicPrayerCategoryLabel(
                UNCATEGORIZED_PRAYER_CATEGORY_ID,
                dynamicCategories,
                lang,
                'READER'
              )}{' '}
              ({uncategorizedCount})
            </button>
          )}
        </div>
      </div>

      {/* Inline Accordion on Mobile (< 768px) + 2-Column Split View on iPad/Desktop (>= 768px) */}
      {filtered.length === 0 ? (
        <div
          className="rounded-2xl border p-8 text-center space-y-3"
          style={{
            backgroundColor: 'var(--v-bg-elevated)',
            borderColor: 'var(--v-border)',
          }}
        >
          <p className="text-sm" style={{ color: 'var(--v-text-muted)' }}>
            {uiLabel(lang, 'prayersNoResults')}
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              handleSelectCategory('ALL');
            }}
            className="px-4 py-2 rounded-lg border text-xs font-semibold min-h-[44px]"
            style={{
              borderColor: 'var(--v-accent)',
              color: 'var(--v-accent)',
              backgroundColor: 'var(--v-accent-soft)',
            }}
          >
            {uiLabel(lang, 'clearFilters')}
          </button>
        </div>
      ) : (
        <div
          data-testid="prayers-split-view"
          className="grid grid-cols-1 md:grid-cols-12 gap-5 lg:gap-6 items-start"
        >
          {/* Left Column (Desktop/iPad Split View) / Inline Accordion List (Mobile < md) */}
          <aside
            data-testid="prayers-list-pane"
            className="md:col-span-4 space-y-2.5 md:space-y-0 md:rounded-2xl md:border md:divide-y md:overflow-hidden md:sticky md:top-20 md:max-h-[75vh] md:overflow-y-auto md:bg-[var(--v-bg-elevated)] md:border-[var(--v-border)] md:divide-[var(--v-border)]"
          >
            {filtered.map((prayer) => {
              const loc = pickLocalized(prayer.translations, lang);
              if (!loc) return null;
              const secLoc = pickLocalized(prayer.translations, prefs.secondaryLanguage);
              const isDesktopActive = activePrayer?.id === prayer.id;
              const isMobileExpanded = mobileExpandedId === prayer.id;
              const prayerCategoryId =
                resolvePrayerCategoryId(prayer, dynamicCategories) ??
                UNCATEGORIZED_PRAYER_CATEGORY_ID;
              const prayerCategoryLabel = getDynamicPrayerCategoryLabel(
                resolvePrayerCategoryId(prayer, dynamicCategories),
                dynamicCategories,
                lang,
                'READER'
              );

              return (
                <div
                  key={prayer.id}
                  ref={(el) => {
                    itemRefs.current[prayer.id] = el;
                  }}
                  data-testid={`prayer-accordion-item-${prayer.slug}`}
                  className="scroll-mt-20 rounded-2xl border md:rounded-none md:border-0 overflow-hidden transition-colors"
                  style={{
                    backgroundColor: 'var(--v-bg-elevated)',
                    borderColor: isMobileExpanded ? 'var(--v-accent)' : 'var(--v-border)',
                  }}
                >
                  <button
                    type="button"
                    data-testid={`prayer-list-item-${prayer.slug}`}
                    aria-expanded={isMobileExpanded}
                    data-active-desktop={isDesktopActive}
                    onClick={() => handleSelectPrayer(prayer.id)}
                    className={`w-full text-left px-4 sm:px-5 py-3.5 transition-colors min-h-[56px] flex items-center justify-between gap-3 cursor-pointer ${
                      isDesktopActive
                        ? 'md:bg-[var(--v-accent-soft)] md:border-l-[3px] md:border-l-[var(--v-accent)]'
                        : 'md:hover:bg-[color-mix(in_srgb,var(--v-text-primary)_4%,transparent)]'
                    }`}
                    style={{
                      backgroundColor: isMobileExpanded ? 'var(--v-accent-soft)' : undefined,
                    }}
                  >
                    <div className="min-w-0">
                      <div
                        className={`text-[11px] font-semibold uppercase tracking-wider ${
                          isMobileExpanded
                            ? 'text-[var(--v-accent)]'
                            : isDesktopActive
                              ? 'text-[var(--v-text-muted)] md:text-[var(--v-accent)]'
                              : 'text-[var(--v-text-muted)]'
                        }`}
                      >
                        {prayerCategoryLabel}
                      </div>
                      <div
                        className={`text-base font-semibold font-editorial mt-0.5 leading-snug ${
                          isDesktopActive
                            ? 'text-[var(--v-text-primary)] md:text-[var(--v-accent)]'
                            : 'text-[var(--v-text-primary)]'
                        }`}
                      >
                        {loc.title}
                      </div>
                    </div>
                    <ChevronDown
                      className={`w-4 h-4 shrink-0 md:hidden transition-transform duration-200 ${
                        isMobileExpanded ? 'rotate-180' : 'opacity-65'
                      }`}
                      style={{
                        color: isMobileExpanded ? 'var(--v-accent)' : 'var(--v-text-muted)',
                      }}
                      aria-hidden="true"
                    />
                  </button>

                  {isMobileExpanded && (
                    <div
                      data-testid={`prayer-accordion-content-${prayer.slug}`}
                      className="md:hidden px-4 pb-5 pt-3.5 border-t space-y-4"
                      style={{ borderColor: 'var(--v-border)' }}
                    >
                      <div className="flex items-start justify-between gap-3">
                        {prefs.showRubrics && loc.rubricInstruction && (
                          <p
                            className="font-reader-rubric italic text-sm"
                            style={{ color: 'var(--v-rubric)' }}
                          >
                            {loc.rubricInstruction}
                          </p>
                        )}
                        <div className="ml-auto shrink-0">
                          <CopyLinkButton
                            compact
                            testId={`prayer-copy-link-mobile-${prayer.slug}`}
                            path={buildPrayersPath({
                              category: prayerCategoryId,
                              prayerSlug: getPrayerRouteSlug(prayer, lang),
                              lang,
                              prayerCategories: dynamicCategories,
                            })}
                            contextTitle={loc.title}
                          />
                        </div>
                      </div>

                      <StructuredLiturgyRenderer
                        primaryBlocks={loc.blocks}
                        secondaryBlocks={secLoc?.blocks}
                        primaryLangLabel={primaryLangLabel}
                        secondaryLangLabel={secondaryLangLabel}
                        enablePsalmodyClosure={false}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </aside>

          {/* Right Column (Desktop/iPad Split View — md+ 100% preserved) */}
          {activePrayer && primaryLoc && (
            <article
              id="prayer-reader-card"
              data-testid="prayer-reader-pane"
              className="hidden md:block md:col-span-8 rounded-2xl border p-4 sm:p-8 lg:p-10 space-y-6 scroll-mt-28"
              style={{
                backgroundColor: 'var(--v-bg-elevated)',
                borderColor: 'var(--v-border)',
              }}
            >
              <header className="pb-4 border-b space-y-1.5" style={{ borderColor: 'var(--v-border)' }}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p
                      className="font-reader-tag font-semibold uppercase tracking-widest"
                      style={{ color: 'var(--v-rubric)' }}
                    >
                      {getDynamicPrayerCategoryLabel(
                        resolvePrayerCategoryId(activePrayer, dynamicCategories),
                        dynamicCategories,
                        lang,
                        'READER'
                      )}
                    </p>
                    <h2 className="font-reader-title font-semibold mt-1">
                      {primaryLoc.title}
                    </h2>
                  </div>
                  <CopyLinkButton
                    compact
                    testId="prayer-copy-link-btn"
                    path={buildPrayersPath({
                      category:
                        resolvePrayerCategoryId(activePrayer, dynamicCategories) ??
                        UNCATEGORIZED_PRAYER_CATEGORY_ID,
                      prayerSlug: getPrayerRouteSlug(activePrayer, lang),
                      lang,
                      prayerCategories: dynamicCategories,
                    })}
                    contextTitle={primaryLoc.title}
                  />
                </div>
                {prefs.showRubrics && primaryLoc.rubricInstruction && (
                  <p className="font-reader-rubric italic pt-1" style={{ color: 'var(--v-rubric)' }}>
                    {primaryLoc.rubricInstruction}
                  </p>
                )}
              </header>

              <StructuredLiturgyRenderer
                primaryBlocks={primaryLoc.blocks}
                secondaryBlocks={secondaryLoc?.blocks}
                primaryLangLabel={primaryLangLabel}
                secondaryLangLabel={secondaryLangLabel}
                enablePsalmodyClosure={false}
              />
            </article>
          )}
        </div>
      )}
    </div>
  );
}
