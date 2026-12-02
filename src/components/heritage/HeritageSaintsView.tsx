import React, { useMemo, useState } from 'react';
import { BookOpen, Calendar, MapPin, Search } from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { useStudio } from '../../context/StudioContext';
import { CANONIZATION_RANK_NAMES, pickLocalized, uiLabel } from '../../lib/i18n';
import type { CanonizationRank, SaintProfile } from '../../types/heritage';
import { VincentianMissalModal } from '../liturgy/VincentianMissalModal';

interface HeritageSaintsViewProps {
  onSelectSaint: (saint: SaintProfile) => void;
}

const RANK_ORDER: CanonizationRank[] = ['SAINT', 'BLESSED', 'VENERABLE', 'SERVANT_OF_GOD'];

export function HeritageSaintsView({ onSelectSaint }: HeritageSaintsViewProps) {
  const { cms } = useAppData();
  const { prefs } = useStudio();
  const lang = prefs.primaryLanguage;

  const [query, setQuery] = useState('');
  const [rankFilter, setRankFilter] = useState<string>('ALL');
  const [branchFilter, setBranchFilter] = useState<string>('ALL');
  const [countryFilter, setCountryFilter] = useState<string>('ALL');
  const [monthFilter, setMonthFilter] = useState<string>('ALL');
  const [missalOpen, setMissalOpen] = useState(false);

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
        <div className="md:col-span-8 p-6 sm:p-8 flex flex-col justify-center gap-2.5">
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
          </div>
        </div>
        <div className="md:col-span-4 h-56 md:h-64 bg-stone-900">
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
            className="w-full pl-9 pr-3 py-2 rounded-lg border text-sm min-h-[42px]"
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
          className="rounded-lg border px-3 py-2 text-sm min-h-[42px]"
          style={{
            backgroundColor: 'var(--v-bg-secondary)',
            borderColor: 'var(--v-border)',
            color: 'var(--v-text-primary)',
          }}
        >
          <option value="ALL">{uiLabel(lang, 'saintsAllRanks')}</option>
          {RANK_ORDER.map((r) => (
            <option key={r} value={r}>
              {pickLocalized(CANONIZATION_RANK_NAMES[r], lang) ?? r}
            </option>
          ))}
        </select>

        <select
          aria-label={uiLabel(lang, 'saintsAllBranches')}
          value={branchFilter}
          onChange={(e) => setBranchFilter(e.target.value)}
          className="rounded-lg border px-3 py-2 text-sm min-h-[42px]"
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
            className="rounded-lg border px-2 py-2 text-xs min-h-[42px]"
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
            className="rounded-lg border px-2 py-2 text-xs min-h-[42px]"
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
            className="underline font-medium"
            style={{ color: 'var(--v-accent)' }}
          >
            {uiLabel(lang, 'clearFilters')}
          </button>
        )}
      </div>

      {/* Saints Directory Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((saint) => {
          const loc = pickLocalized(saint.translations, lang);
          if (!loc) return null;

          return (
            <button
              key={saint.id}
              type="button"
              onClick={() => onSelectSaint(saint)}
              className="text-left rounded-xl border p-5 flex flex-col justify-between gap-3 transition-all hover:opacity-95"
              style={{
                backgroundColor: 'var(--v-bg-elevated)',
                borderColor: 'var(--v-border)',
              }}
            >
              <div className="space-y-1.5">
                <div
                  className="text-[11px] font-semibold uppercase tracking-wider"
                  style={{ color: 'var(--v-accent)' }}
                >
                  {pickLocalized(CANONIZATION_RANK_NAMES[saint.canonizationRank], lang) ??
                    saint.canonizationRank}{' '}
                  · {saint.branchCode}
                </div>
                <h3 className="text-lg font-semibold leading-snug font-editorial">
                  {loc.fullName}
                </h3>
                <p className="text-xs font-medium" style={{ color: 'var(--v-text-muted)' }}>
                  {loc.religiousTitle}
                </p>
                <p className="text-xs leading-relaxed line-clamp-2 pt-1" style={{ color: 'var(--v-text-muted)' }}>
                  {loc.shortBio}
                </p>
              </div>

              <div
                className="pt-3 border-t flex items-center justify-between text-[11px] tabular-nums"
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

      <VincentianMissalModal
        open={missalOpen}
        onClose={() => setMissalOpen(false)}
        lang={lang}
      />
    </div>
  );
}
