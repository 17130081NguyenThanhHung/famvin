import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ChevronRight, Search, X } from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { useStudio } from '../../context/StudioContext';
import { pickLocalized, PRAYER_CATEGORY_NAMES, uiLabel } from '../../lib/i18n';
import type { PrayerCategory } from '../../types/heritage';
import {
  computePrayerSelectionTransition,
  resolveInitialPrayerMobileView,
  type PrayerMobileViewMode,
} from '../../services/mobile-reader-navigation';
import { ShareContentButton } from '../common/ShareContentButton';
import { StructuredLiturgyRenderer } from '../liturgy/StructuredLiturgyRenderer';

const CATEGORY_KEYS: PrayerCategory[] = [
  'DAILY_PRAYER',
  'MIRACULOUS_MEDAL_NOVENA',
  'LITANY',
  'COMMUNITY_RITE',
];

interface HeritagePrayersViewProps {
  initialPrayerRef?: string | null;
}

export function HeritagePrayersView({ initialPrayerRef }: HeritagePrayersViewProps = {}) {
  const { cms } = useAppData();
  const { prefs } = useStudio();
  const lang = prefs.primaryLanguage;

  const [categoryFilter, setCategoryFilter] = useState<PrayerCategory | 'ALL'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileView, setMobileView] = useState<PrayerMobileViewMode>(() =>
    resolveInitialPrayerMobileView(initialPrayerRef)
  );
  const [selectedId, setSelectedId] = useState<string>(() => {
    if (initialPrayerRef) {
      const matched = cms.prayers.find(
        (p) => p.slug === initialPrayerRef || p.id === initialPrayerRef
      );
      if (matched) return matched.id;
    }
    return cms.prayers[0]?.id ?? '';
  });

  // Preserve the user's vertical scroll position in the Mobile prayer list when returning from Reader
  const savedListScrollYRef = useRef<number>(0);

  useEffect(() => {
    if (!initialPrayerRef) return;
    const matched = cms.prayers.find(
      (p) => p.slug === initialPrayerRef || p.id === initialPrayerRef
    );
    if (matched) {
      setCategoryFilter('ALL');
      setSearchQuery('');
      setSelectedId(matched.id);
      setMobileView('READER');
    }
  }, [initialPrayerRef, cms.prayers]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return cms.prayers.filter((p) => {
      if (categoryFilter !== 'ALL' && p.category !== categoryFilter) {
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
  }, [cms.prayers, categoryFilter, searchQuery, lang]);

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

  const handleSelectPrayer = (prayerId: string, source: 'LIST' | 'QUICK_SWITCH') => {
    const width = typeof window !== 'undefined' ? window.innerWidth : 1024;
    if (source === 'LIST' && typeof window !== 'undefined' && width < 768) {
      savedListScrollYRef.current = window.scrollY;
    }

    const transition = computePrayerSelectionTransition({
      nextPrayerId: prayerId,
      viewportWidth: width,
      currentMobileView: mobileView,
    });

    setSelectedId(transition.selectedId);
    setMobileView(transition.mobileView);

    if (transition.shouldScrollToTop && typeof window !== 'undefined') {
      window.requestAnimationFrame(() => {
        window.scrollTo({
          top: 0,
          behavior: source === 'QUICK_SWITCH' ? 'smooth' : 'auto',
        });
      });
    }
  };

  const handleBackToMobileList = () => {
    setMobileView('LIST');
    if (typeof window !== 'undefined') {
      const targetY = savedListScrollYRef.current;
      window.requestAnimationFrame(() => {
        window.scrollTo({ top: targetY, behavior: 'auto' });
      });
    }
  };

  const isMobileReaderActive = mobileView === 'READER' && Boolean(activePrayer && primaryLoc);

  return (
    <div
      className={isMobileReaderActive ? 'space-y-4 md:space-y-6 pb-8' : 'space-y-5 md:space-y-6 pb-8'}
      data-mobile-prayers-view={isMobileReaderActive ? 'READER' : 'LIST'}
    >
      {/* Mobile-only Sticky Back & Quick-Switch Bar when reading a prayer (< 768px) */}
      {isMobileReaderActive && activePrayer && (
        <div
          data-testid="mobile-prayer-sticky-bar"
          className="md:hidden sticky top-[56px] z-20 -mt-4 -mx-3.5 px-3.5 py-2 border-b backdrop-blur-md flex items-center justify-between gap-2"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--v-bg-primary) 94%, transparent)',
            borderColor: 'var(--v-border)',
          }}
        >
          <button
            type="button"
            data-testid="mobile-prayers-back-btn"
            onClick={handleBackToMobileList}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold min-h-[44px] whitespace-nowrap shrink-0 transition-opacity hover:opacity-85"
            style={{
              backgroundColor: 'var(--v-bg-elevated)',
              borderColor: 'var(--v-accent)',
              color: 'var(--v-accent)',
            }}
          >
            <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{uiLabel(lang, 'prayersBackToList')}</span>
          </button>

          <div className="min-w-0 flex-1">
            <label htmlFor="mobile-prayer-quick-select" className="sr-only">
              {uiLabel(lang, 'prayersQuickSwitchLabel')}
            </label>
            <select
              id="mobile-prayer-quick-select"
              data-testid="mobile-prayer-quick-select"
              value={activePrayer.id}
              onChange={(e) => handleSelectPrayer(e.target.value, 'QUICK_SWITCH')}
              className="w-full rounded-lg border px-2.5 py-2 text-xs font-medium min-h-[44px] truncate"
              style={{
                backgroundColor: 'var(--v-bg-elevated)',
                borderColor: 'var(--v-border)',
                color: 'var(--v-text-primary)',
              }}
            >
              {filtered.map((prayer) => {
                const loc = pickLocalized(prayer.translations, lang);
                if (!loc) return null;
                return (
                  <option key={prayer.id} value={prayer.id}>
                    {loc.title}
                  </option>
                );
              })}
            </select>
          </div>
        </div>
      )}

      {/* Sanctuary Banner (hidden on Mobile while inside Reader so prayer text starts immediately at top; always visible on iPad/Desktop) */}
      <section
        className={`${
          isMobileReaderActive ? 'hidden md:grid' : 'grid'
        } rounded-2xl border overflow-hidden grid-cols-1 md:grid-cols-12`}
        style={{
          backgroundColor: 'var(--v-bg-elevated)',
          borderColor: 'var(--v-border)',
        }}
      >
        <div className="md:col-span-7 p-4 sm:p-6 md:p-8 flex flex-col justify-center gap-2.5 sm:gap-3">
          <p
            className="text-xs font-semibold uppercase tracking-widest"
            style={{ color: 'var(--v-accent)' }}
          >
            {uiLabel(lang, 'prayersEyebrow')}
          </p>
          <h1 className="text-2xl sm:text-3xl font-semibold">
            {uiLabel(lang, 'prayersHeading')}
          </h1>
          <p className="text-sm leading-relaxed" style={{ color: 'var(--v-text-muted)' }}>
            {uiLabel(lang, 'prayersSubtitle')}
          </p>
        </div>
        <div className="order-first md:order-last md:col-span-5 h-32 sm:h-44 md:h-auto md:min-h-[190px] bg-stone-900">
          <img
            src="/src/assets/images/miraculous_medal_chapel_1795740438672.jpg"
            alt={uiLabel(lang, 'prayersHeading')}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      </section>

      {/* Search + Category Filter (hidden on Mobile while reading; always visible on iPad/Desktop) */}
      <div
        className={`${
          isMobileReaderActive ? 'hidden md:flex' : 'flex'
        } flex-col md:flex-row md:items-center gap-3`}
      >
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

        <div className="flex items-center gap-2 overflow-x-auto scrollbar-none pb-1">
          <button
            type="button"
            onClick={() => setCategoryFilter('ALL')}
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

          {CATEGORY_KEYS.map((cat) => {
            const active = categoryFilter === cat;
            const count = cms.prayers.filter((p) => p.category === cat).length;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className="px-3.5 py-2 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 min-h-[44px]"
                style={{
                  borderColor: active ? 'var(--v-accent)' : 'var(--v-border)',
                  backgroundColor: active ? 'var(--v-accent-soft)' : 'var(--v-bg-elevated)',
                  color: active ? 'var(--v-accent)' : 'var(--v-text-primary)',
                }}
              >
                {pickLocalized(PRAYER_CATEGORY_NAMES[cat], lang) ?? cat} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Master-Detail on Mobile (< 768px) + Split View on iPad/Desktop (>= 768px) */}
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
              setCategoryFilter('ALL');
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
          {/* Left Column (Desktop/iPad Split View) / Master List Screen (Mobile LIST mode) */}
          <aside
            data-testid="prayers-list-pane"
            className={`${
              isMobileReaderActive ? 'hidden md:block' : 'block'
            } md:col-span-4 rounded-2xl border divide-y overflow-hidden md:sticky md:top-20 md:max-h-[75vh] md:overflow-y-auto`}
            style={{
              backgroundColor: 'var(--v-bg-elevated)',
              borderColor: 'var(--v-border)',
            }}
          >
            {filtered.map((prayer) => {
              const loc = pickLocalized(prayer.translations, lang);
              if (!loc) return null;
              const active = activePrayer?.id === prayer.id;

              return (
                <button
                  key={prayer.id}
                  type="button"
                  data-testid={`prayer-list-item-${prayer.slug}`}
                  onClick={() => handleSelectPrayer(prayer.id, 'LIST')}
                  className="w-full text-left px-4 sm:px-5 py-3.5 transition-colors min-h-[56px] flex items-center justify-between gap-3"
                  style={{
                    backgroundColor: active ? 'var(--v-accent-soft)' : 'transparent',
                  }}
                >
                  <div className="min-w-0">
                    <div
                      className="text-[11px] font-semibold uppercase tracking-wider"
                      style={{ color: active ? 'var(--v-accent)' : 'var(--v-text-muted)' }}
                    >
                      {pickLocalized(PRAYER_CATEGORY_NAMES[prayer.category], lang) ?? prayer.category}
                    </div>
                    <div className="text-base font-semibold font-editorial mt-0.5 leading-snug">
                      {loc.title}
                    </div>
                  </div>
                  <ChevronRight
                    className="w-4 h-4 shrink-0 md:hidden opacity-60"
                    style={{ color: active ? 'var(--v-accent)' : 'var(--v-text-muted)' }}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </aside>

          {/* Right Column (Desktop/iPad Split View) / Fullscreen Reader Screen (Mobile READER mode) */}
          {activePrayer && primaryLoc && (
            <article
              id="prayer-reader-card"
              data-testid="prayer-reader-pane"
              className={`${
                isMobileReaderActive ? 'block' : 'hidden md:block'
              } md:col-span-8 rounded-2xl border p-4 sm:p-8 lg:p-10 space-y-6 scroll-mt-28`}
              style={{
                backgroundColor: 'var(--v-bg-elevated)',
                borderColor: 'var(--v-border)',
              }}
            >
              <header className="pb-4 border-b space-y-1.5" style={{ borderColor: 'var(--v-border)' }}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p
                      className="text-xs font-semibold uppercase tracking-widest"
                      style={{ color: 'var(--v-rubric)' }}
                    >
                      {pickLocalized(PRAYER_CATEGORY_NAMES[activePrayer.category], lang) ??
                        activePrayer.category}
                    </p>
                    <h2 className="text-2xl sm:text-3xl font-semibold mt-1 leading-snug">
                      {primaryLoc.title}
                    </h2>
                  </div>
                  <ShareContentButton
                    target={{
                      kind: 'PRAYER',
                      prayerSlug: activePrayer.slug,
                      lang,
                    }}
                    title={primaryLoc.title}
                    subtitle={uiLabel(lang, 'prayersEyebrow')}
                    excerpt={primaryLoc.blocks.find((b) => b.text)?.text}
                  />
                </div>
                {prefs.showRubrics && primaryLoc.rubricInstruction && (
                  <p className="text-sm italic pt-1" style={{ color: 'var(--v-rubric)' }}>
                    {primaryLoc.rubricInstruction}
                  </p>
                )}
              </header>

              <StructuredLiturgyRenderer
                primaryBlocks={primaryLoc.blocks}
                secondaryBlocks={secondaryLoc?.blocks}
                primaryLangLabel={primaryLangLabel}
                secondaryLangLabel={secondaryLangLabel}
              />
            </article>
          )}
        </div>
      )}
    </div>
  );
}
