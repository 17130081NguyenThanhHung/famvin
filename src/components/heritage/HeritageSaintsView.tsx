import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, Calendar, MapPin, Search } from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { useStudio } from '../../context/StudioContext';
import { getCanonizationRankLabel, pickLocalized, uiLabel } from '../../lib/i18n';
import {
  findMissalFeastBySaint,
  loadVincentianMissal,
  type VincentianMissalFeast,
} from '../../lib/vincentian-missal-loader';
import { splitBiographyParagraphs, stripOuterQuotes } from '../../services/saints-enrichment';
import type { CanonizationRank, SaintProfile } from '../../types/heritage';
import { VincentianMissalModal } from '../liturgy/VincentianMissalModal';
import { SaintPortraitFrame } from './SaintPortraitFrame';

interface HeritageSaintsViewProps {
  onSelectSaint: (saint: SaintProfile) => void;
  onJumpToFeastDate?: (month: number, day: number) => void;
}

const RANK_ORDER: CanonizationRank[] = ['SAINT', 'BLESSED', 'VENERABLE', 'SERVANT_OF_GOD'];

export function HeritageSaintsView({
  onSelectSaint,
  onJumpToFeastDate,
}: HeritageSaintsViewProps) {
  const { cms } = useAppData();
  const { prefs } = useStudio();
  const lang = prefs.primaryLanguage;

  const [query, setQuery] = useState('');
  const [rankFilter, setRankFilter] = useState<string>('ALL');
  const [branchFilter, setBranchFilter] = useState<string>('ALL');
  const [countryFilter, setCountryFilter] = useState<string>('ALL');
  const [monthFilter, setMonthFilter] = useState<string>('ALL');
  const [missalOpen, setMissalOpen] = useState(false);
  const [selectedSaintId, setSelectedSaintId] = useState<string>(() => cms.saints[0]?.id ?? '');
  const [activeMissalFeast, setActiveMissalFeast] = useState<VincentianMissalFeast | null>(null);

  const distinctCountries = useMemo(() => {
    const map = new Map<string, string>();
    for (const s of cms.saints) {
      const cName = pickLocalized(s.translations, lang)?.countryName ?? s.countryCode;
      map.set(s.countryCode, cName);
    }
    return Array.from(map.entries()).sort((a, b) => a[1].localeCompare(b[1]));
  }, [cms.saints, lang]);

  const distinctBranches = useMemo(() => {
    return Array.from(new Set(cms.saints.map((s) => s.branchCode))).sort();
  }, [cms.saints]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return cms.saints.filter((s) => {
      if (rankFilter !== 'ALL' && s.canonizationRank !== rankFilter) return false;
      if (branchFilter !== 'ALL' && s.branchCode !== branchFilter) return false;
      if (countryFilter !== 'ALL' && s.countryCode !== countryFilter) return false;
      if (monthFilter !== 'ALL' && s.feastMonth !== Number(monthFilter)) return false;
      if (!q) return true;
      const loc = pickLocalized(s.translations, lang);
      if (!loc) return false;
      return (
        loc.fullName.toLowerCase().includes(q) ||
        loc.religiousTitle.toLowerCase().includes(q) ||
        loc.countryName.toLowerCase().includes(q) ||
        loc.shortBio.toLowerCase().includes(q)
      );
    });
  }, [cms.saints, query, rankFilter, branchFilter, countryFilter, monthFilter, lang]);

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
  const effectiveFeastMonth = activeSaint?.feastMonth ?? activeMissalFeast?.month ?? 1;
  const effectiveFeastDay = activeSaint?.feastDay ?? activeMissalFeast?.day ?? 1;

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

      {/* Filters Toolbar */}
      <div
        className="rounded-2xl border p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3"
        style={{
          backgroundColor: 'var(--v-bg-elevated)',
          borderColor: 'var(--v-border)',
        }}
      >
        <div className="relative lg:col-span-2">
          <Search
            className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
            style={{ color: 'var(--v-text-muted)' }}
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={uiLabel(lang, 'saintsSearchPlaceholder')}
            aria-label={uiLabel(lang, 'saintsSearchPlaceholder')}
            className="w-full pl-9 pr-3 py-2 rounded-lg border text-sm min-h-[44px]"
            style={{
              backgroundColor: 'var(--v-bg-secondary)',
              borderColor: 'var(--v-border)',
              color: 'var(--v-text-primary)',
            }}
          />
        </div>

        <select
          aria-label={uiLabel(lang, 'saintsAllRanks')}
          value={rankFilter}
          onChange={(e) => setRankFilter(e.target.value)}
          className="rounded-lg border px-3 py-2 text-sm min-h-[44px]"
          style={{
            backgroundColor: 'var(--v-bg-secondary)',
            borderColor: 'var(--v-border)',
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
          className="rounded-lg border px-3 py-2 text-sm min-h-[44px]"
          style={{
            backgroundColor: 'var(--v-bg-secondary)',
            borderColor: 'var(--v-border)',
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

        <div className="grid grid-cols-2 gap-2">
          <select
            aria-label={uiLabel(lang, 'saintsAllCountries')}
            value={countryFilter}
            onChange={(e) => setCountryFilter(e.target.value)}
            className="rounded-lg border px-2 py-2 text-xs min-h-[44px]"
            style={{
              backgroundColor: 'var(--v-bg-secondary)',
              borderColor: 'var(--v-border)',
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

          <select
            aria-label={uiLabel(lang, 'saintsAllMonths')}
            value={monthFilter}
            onChange={(e) => setMonthFilter(e.target.value)}
            className="rounded-lg border px-2 py-2 text-xs min-h-[44px]"
            style={{
              backgroundColor: 'var(--v-bg-secondary)',
              borderColor: 'var(--v-border)',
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
        </div>
      </div>

      <div className="flex items-center justify-between text-xs" style={{ color: 'var(--v-text-muted)' }}>
        <span>
          {uiLabel(lang, 'saintsShowing', { shown: filtered.length, total: cms.saints.length })}
        </span>
        {(query || rankFilter !== 'ALL' || branchFilter !== 'ALL' || countryFilter !== 'ALL' || monthFilter !== 'ALL') && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setRankFilter('ALL');
              setBranchFilter('ALL');
              setCountryFilter('ALL');
              setMonthFilter('ALL');
            }}
            className="underline font-medium min-h-[44px] inline-flex items-center px-2"
            style={{ color: 'var(--v-accent)' }}
          >
            {uiLabel(lang, 'clearFilters')}
          </button>
        )}
      </div>

      {/* Mobile (< 768px): Clean 1-Column Directory Cards opening Profile Modal */}
      <div className="grid grid-cols-1 gap-3 md:hidden">
        {filtered.map((saint) => {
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
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3 h-3" />
                  {String(saint.feastDay).padStart(2, '0')}/{String(saint.feastMonth).padStart(2, '0')}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3 h-3" />
                  {loc.countryName}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* iPad & Desktop (>= 768px): 35% / 65% Split View (Scrollable Saints List + Full Profile Reader) */}
      <div
        data-testid="saints-split-view"
        className="hidden md:grid md:grid-cols-12 gap-5 lg:gap-6 items-start"
      >
        {/* Left Column (~35%): Saints Directory List */}
        <aside
          className="md:col-span-4 rounded-2xl border divide-y overflow-hidden sticky top-20 max-h-[75vh] overflow-y-auto"
          style={{
            backgroundColor: 'var(--v-bg-elevated)',
            borderColor: 'var(--v-border)',
          }}
        >
          {filtered.map((saint) => {
            const loc = pickLocalized(saint.translations, lang);
            if (!loc) return null;
            const active = activeSaint?.id === saint.id;

            return (
              <button
                key={saint.id}
                type="button"
                onClick={() => setSelectedSaintId(saint.id)}
                className="w-full text-left px-3.5 py-3 transition-colors min-h-[72px] flex items-center gap-3"
                style={{
                  backgroundColor: active ? 'var(--v-accent-soft)' : 'transparent',
                }}
              >
                <SaintPortraitFrame
                  portraitUrl={saint.portraitUrl}
                  fullName={loc.fullName}
                  size="xs"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wider">
                    <span className="truncate" style={{ color: active ? 'var(--v-accent)' : 'var(--v-text-muted)' }}>
                      {getCanonizationRankLabel(saint.canonizationRank, lang)} · {saint.branchCode}
                    </span>
                    <span className="tabular-nums shrink-0" style={{ color: 'var(--v-text-muted)' }}>
                      {String(saint.feastDay).padStart(2, '0')}/{String(saint.feastMonth).padStart(2, '0')}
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
          })}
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
                    {uiLabel(lang, 'saintFeastLabel')} {String(effectiveFeastDay).padStart(2, '0')}/
                    {String(effectiveFeastMonth).padStart(2, '0')}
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

              {lang === 'vi' && activeMissalFeast && activeMissalFeast.biographyParagraphs.length > 0 && (
                <details
                  className="mt-4 rounded-xl border p-4"
                  style={{
                    borderColor: 'var(--v-border)',
                    backgroundColor: 'var(--v-bg-secondary)',
                  }}
                >
                  <summary
                    className="text-xs font-semibold uppercase tracking-wider cursor-pointer"
                    style={{ color: 'var(--v-accent)' }}
                  >
                    {activeMissalFeast.biographyHeading} — {activeMissalFeast.vietnameseTitle} (Sách Lễ Riêng Vinh Sơn)
                  </summary>
                  <div className="mt-3 space-y-3 font-reader text-sm leading-relaxed">
                    {activeMissalFeast.biographyParagraphs.map((para, idx) => (
                      <p key={idx}>{para}</p>
                    ))}
                  </div>
                </details>
              )}
            </div>

            {onJumpToFeastDate && (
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
