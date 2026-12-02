import React, { useEffect, useMemo, useState } from 'react';
import { ExternalLink, FileText, Search, X } from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { useStudio } from '../../context/StudioContext';
import { VINCENTIAN_BOOKLET_PDF_PATH } from '../../data/vincentian-daily-prayers';
import { pickLocalized, PRAYER_CATEGORY_NAMES, uiLabel } from '../../lib/i18n';
import type { PrayerCategory } from '../../types/heritage';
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
  const [selectedId, setSelectedId] = useState<string>(() => {
    if (initialPrayerRef) {
      const matched = cms.prayers.find(
        (p) => p.slug === initialPrayerRef || p.id === initialPrayerRef
      );
      if (matched) return matched.id;
    }
    return cms.prayers[0]?.id ?? '';
  });

  useEffect(() => {
    if (!initialPrayerRef) return;
    const matched = cms.prayers.find(
      (p) => p.slug === initialPrayerRef || p.id === initialPrayerRef
    );
    if (matched) {
      setCategoryFilter('ALL');
      setSearchQuery('');
      setSelectedId(matched.id);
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

  return (
    <div className="space-y-6 pb-8">
      {/* Sanctuary Banner */}
      <section
        className="rounded-2xl border overflow-hidden grid grid-cols-1 md:grid-cols-12"
        style={{
          backgroundColor: 'var(--v-bg-elevated)',
          borderColor: 'var(--v-border)',
        }}
      >
        <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-center gap-3">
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
          <div className="pt-1">
            <a
              href={VINCENTIAN_BOOKLET_PDF_PATH}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border text-xs font-semibold transition-opacity hover:opacity-90 min-h-[40px]"
              style={{
                borderColor: 'var(--v-accent)',
                backgroundColor: 'var(--v-accent-soft)',
                color: 'var(--v-accent)',
              }}
            >
              <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{uiLabel(lang, 'prayersOpenBookletPdf')}</span>
              <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </a>
          </div>
        </div>
        <div className="md:col-span-5 min-h-[190px] bg-stone-900">
          <img
            src="/src/assets/images/miraculous_medal_chapel_1795740438672.jpg"
            alt={uiLabel(lang, 'prayersHeading')}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      </section>

      {/* Search + Category Filter */}
      <div className="flex flex-col md:flex-row md:items-center gap-3">
        <div className="relative md:w-80 shrink-0">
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
            className="w-full pl-10 pr-9 py-2 rounded-lg border text-sm min-h-[40px]"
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
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded hover:opacity-75"
              style={{ color: 'var(--v-text-muted)' }}
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => setCategoryFilter('ALL')}
            className="px-3.5 py-2 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 min-h-[40px]"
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
                className="px-3.5 py-2 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 min-h-[40px]"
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

      {/* Split Layout: Prayer Index + Sacred Prayer Reader */}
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
            className="px-4 py-2 rounded-lg border text-xs font-semibold min-h-[40px]"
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
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <aside
            className="lg:col-span-4 rounded-2xl border divide-y overflow-hidden lg:max-h-[75vh] lg:overflow-y-auto"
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
                  onClick={() => setSelectedId(prayer.id)}
                  className="w-full text-left px-5 py-3.5 transition-colors min-h-[56px]"
                  style={{
                    backgroundColor: active ? 'var(--v-accent-soft)' : 'transparent',
                  }}
                >
                  <div
                    className="text-[11px] font-semibold uppercase tracking-wider"
                    style={{ color: active ? 'var(--v-accent)' : 'var(--v-text-muted)' }}
                  >
                    {pickLocalized(PRAYER_CATEGORY_NAMES[prayer.category], lang) ?? prayer.category}
                  </div>
                  <div className="text-base font-semibold font-editorial mt-0.5">
                    {loc.title}
                  </div>
                </button>
              );
            })}
          </aside>

          {activePrayer && primaryLoc && (
            <article
              className="lg:col-span-8 rounded-2xl border p-6 sm:p-10 space-y-6"
              style={{
                backgroundColor: 'var(--v-bg-elevated)',
                borderColor: 'var(--v-border)',
              }}
            >
              <header className="pb-4 border-b space-y-1.5" style={{ borderColor: 'var(--v-border)' }}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p
                      className="text-xs font-semibold uppercase tracking-widest"
                      style={{ color: 'var(--v-rubric)' }}
                    >
                      {pickLocalized(PRAYER_CATEGORY_NAMES[activePrayer.category], lang) ??
                        activePrayer.category}
                    </p>
                    <h2 className="text-2xl sm:text-3xl font-semibold mt-1">{primaryLoc.title}</h2>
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
