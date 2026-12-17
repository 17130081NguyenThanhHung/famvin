import React, { useMemo, useState } from 'react';
import { ExternalLink, Globe2, MapPin, Search } from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { useStudio } from '../../context/StudioContext';
import {
  CONFERENCE_REGIONS,
  getBranchDisplayName,
  localizeLocationText,
  pickLocalized,
  PROVINCE_TYPE_NAMES,
  uiLabel,
} from '../../lib/i18n';
import type { ConferenceCode, GlobalProvinceItem } from '../../types/heritage';

const CONFERENCE_CODES: ConferenceCode[] = ['ASPAC', 'CEVIM', 'COVIAM', 'CLAPVI', 'NCV'];

// Equirectangular projection into a 1000 x 460 SVG world canvas
function projectLatLng(lat: number, lng: number): { x: number; y: number } {
  const x = ((lng + 180) / 360) * 1000;
  const y = ((90 - lat) / 180) * 460;
  return { x, y };
}

export function HeritageProvincesView() {
  const { cms } = useAppData();
  const { prefs } = useStudio();
  const lang = prefs.primaryLanguage;

  const [conferenceFilter, setConferenceFilter] = useState<ConferenceCode | 'ALL'>('ALL');
  const [query, setQuery] = useState('');
  const [selectedProvinceId, setSelectedProvinceId] = useState<string>(
    cms.provinces[0]?.id ?? ''
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return cms.provinces.filter((p) => {
      if (conferenceFilter !== 'ALL' && p.conferenceCode !== conferenceFilter) return false;
      if (!q) return true;
      const loc = pickLocalized(p.translations, lang);
      return (
        (loc?.name.toLowerCase().includes(q) ?? false) ||
        (loc?.ministryFields.toLowerCase().includes(q) ?? false) ||
        p.headquartersCity.toLowerCase().includes(q) ||
        p.countries.some((c) => c.toLowerCase().includes(q))
      );
    });
  }, [cms.provinces, conferenceFilter, query, lang]);

  const selectedProvince: GlobalProvinceItem | null = useMemo(() => {
    return (
      filtered.find((p) => p.id === selectedProvinceId) ??
      filtered[0] ??
      cms.provinces[0] ??
      null
    );
  }, [filtered, selectedProvinceId, cms.provinces]);

  const selectedLoc = selectedProvince
    ? pickLocalized(selectedProvince.translations, lang) ?? null
    : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p
            className="text-xs font-semibold uppercase tracking-widest"
            style={{ color: 'var(--v-accent)' }}
          >
            {uiLabel(lang, 'provEyebrow')}
          </p>
          <h2 className="text-2xl sm:text-3xl font-semibold mt-1">
            {uiLabel(lang, 'provHeading')}
          </h2>
        </div>

        <div className="relative w-full sm:w-72">
          <Search
            className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
            style={{ color: 'var(--v-text-muted)' }}
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={uiLabel(lang, 'provSearchPlaceholder')}
            aria-label={uiLabel(lang, 'provSearchPlaceholder')}
            className="w-full pl-9 pr-3 py-2 rounded-lg border text-sm min-h-[42px]"
            style={{
              backgroundColor: 'var(--v-bg-elevated)',
              borderColor: 'var(--v-border)',
              color: 'var(--v-text-primary)',
            }}
          />
        </div>
      </div>

      {/* Continental Conference Filter Tabs */}
      <div
        data-testid="provinces-conference-filters"
        className="flex flex-wrap items-center gap-2 pb-1"
      >
        <button
          type="button"
          onClick={() => setConferenceFilter('ALL')}
          className="px-3.5 py-2 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 min-h-[40px]"
          style={{
            borderColor: conferenceFilter === 'ALL' ? 'var(--v-accent)' : 'var(--v-border)',
            backgroundColor:
              conferenceFilter === 'ALL' ? 'var(--v-accent)' : 'var(--v-bg-elevated)',
            color:
              conferenceFilter === 'ALL' ? 'var(--v-accent-contrast)' : 'var(--v-text-primary)',
          }}
        >
          {uiLabel(lang, 'provGlobalAll', { n: cms.provinces.length })}
        </button>

        {CONFERENCE_CODES.map((code) => {
          const active = conferenceFilter === code;
          const count = cms.provinces.filter((p) => p.conferenceCode === code).length;
          return (
            <button
              key={code}
              type="button"
              onClick={() => setConferenceFilter(code)}
              className="px-3.5 py-2 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 min-h-[40px]"
              style={{
                borderColor: active ? 'var(--v-accent)' : 'var(--v-border)',
                backgroundColor: active ? 'var(--v-accent-soft)' : 'var(--v-bg-elevated)',
                color: active ? 'var(--v-accent)' : 'var(--v-text-primary)',
              }}
            >
              <strong>{code}</strong> · {pickLocalized(CONFERENCE_REGIONS[code], lang) ?? code} ({count})
            </button>
          );
        })}
      </div>

      {/* Interactive SVG World Presence Map + Selected Detail Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div
          className="lg:col-span-8 rounded-2xl border p-4 sm:p-5 overflow-hidden"
          style={{
            backgroundColor: 'var(--v-bg-elevated)',
            borderColor: 'var(--v-border)',
          }}
        >
          <div className="flex items-center justify-between gap-2 mb-3">
            <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--v-text-muted)' }}>
              {uiLabel(lang, 'provMapCaption')}
            </span>
            <span className="text-xs tabular-nums" style={{ color: 'var(--v-text-muted)' }}>
              {uiLabel(lang, 'provUnits', { n: filtered.length })}
            </span>
          </div>

          <div
            className="w-full rounded-xl border overflow-hidden"
            style={{
              backgroundColor: 'var(--v-bg-secondary)',
              borderColor: 'var(--v-border)',
            }}
          >
            <svg
              viewBox="0 0 1000 460"
              role="img"
              aria-label={uiLabel(lang, 'provHeading')}
              className="w-full h-auto block"
            >
              {/* Subtle graticule lines */}
              {[92, 184, 230, 276, 368].map((y) => (
                <line
                  key={`lat-${y}`}
                  x1="0"
                  y1={y}
                  x2="1000"
                  y2={y}
                  stroke="var(--v-border)"
                  strokeWidth="0.8"
                  strokeDasharray={y === 230 ? '4 4' : undefined}
                />
              ))}
              {[166, 333, 500, 666, 833].map((x) => (
                <line
                  key={`lng-${x}`}
                  x1={x}
                  y1="0"
                  x2={x}
                  y2="460"
                  stroke="var(--v-border)"
                  strokeWidth="0.8"
                />
              ))}

              {/* Refined cartographic continental silhouettes */}
              <g fill="var(--v-bg-elevated)" stroke="var(--v-border)" strokeWidth="1.15" strokeLinejoin="round">
                <path d="M 65 78 Q 105 58 178 60 Q 252 54 316 74 Q 332 94 294 114 Q 278 134 292 150 Q 268 176 238 182 Q 214 198 228 214 Q 248 224 260 228 Q 238 232 216 218 Q 192 204 176 184 Q 148 164 134 140 Q 104 120 78 102 Z" />
                <path d="M 332 32 Q 368 24 402 44 Q 394 74 358 78 Q 334 64 332 32 Z" />
                <path d="M 266 230 Q 294 222 332 240 Q 374 260 392 292 Q 378 334 348 366 Q 326 404 312 422 Q 296 418 290 388 Q 280 342 268 296 Q 256 264 266 230 Z" />
                <path d="M 466 86 Q 478 82 486 96 Q 480 112 468 110 Z" />
                <path d="M 472 128 Q 476 110 498 104 Q 512 82 542 66 Q 574 64 590 88 Q 598 114 584 134 Q 564 144 544 148 Q 528 156 516 144 Q 496 150 478 144 Z" />
                <path d="M 462 174 Q 494 156 544 162 Q 584 172 604 206 Q 624 224 612 252 Q 596 292 574 336 Q 554 368 534 366 Q 516 344 504 298 Q 492 262 468 244 Q 446 216 462 174 Z" />
                <path d="M 618 296 Q 628 290 632 312 Q 624 332 614 328 Q 612 310 618 296 Z" />
                <path d="M 588 74 Q 674 56 774 62 Q 868 68 912 94 Q 888 122 864 138 Q 848 164 832 184 Q 814 198 796 218 Q 782 232 770 218 Q 758 198 740 202 Q 718 228 704 236 Q 690 226 676 196 Q 650 184 634 198 Q 610 206 594 188 Q 586 164 606 154 Q 586 142 588 112 Z" />
                <path d="M 830 202 Q 840 198 844 216 Q 836 226 828 216 Z" />
                <path d="M 786 244 Q 824 242 862 254 Q 848 264 808 260 Q 782 256 786 244 Z" />
                <path d="M 808 294 Q 856 278 898 296 Q 920 326 904 358 Q 868 378 824 364 Q 796 342 808 294 Z" />
                <path d="M 944 362 Q 956 356 960 374 Q 948 386 938 378 Z" />
              </g>

              {/* Interactive Province Markers */}
              {filtered.map((prov) => {
                const { x, y } = projectLatLng(prov.lat, prov.lng);
                const isSelected = selectedProvince?.id === prov.id;
                const loc = pickLocalized(prov.translations, lang);
                if (!loc) return null;

                return (
                  <g
                    key={prov.id}
                    onClick={() => setSelectedProvinceId(prov.id)}
                    style={{ cursor: 'pointer' }}
                    role="button"
                    tabIndex={0}
                    aria-label={loc.name}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedProvinceId(prov.id);
                      }
                    }}
                  >
                    {isSelected && (
                      <circle
                        cx={x}
                        cy={y}
                        r={15}
                        fill="var(--v-accent)"
                        fillOpacity="0.22"
                      />
                    )}
                    <circle
                      cx={x}
                      cy={y}
                      r={isSelected ? 7.5 : 5.5}
                      fill={isSelected ? 'var(--v-rubric)' : 'var(--v-accent)'}
                      stroke="var(--v-bg-elevated)"
                      strokeWidth="2"
                    />
                    <title>{`${loc.name} (${localizeLocationText(prov.headquartersCity, lang)})`}</title>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Selected Province Inspector Card */}
        {selectedProvince && selectedLoc && (
          <aside
            className="lg:col-span-4 rounded-2xl border p-6 space-y-4"
            style={{
              backgroundColor: 'var(--v-bg-elevated)',
              borderColor: 'var(--v-border)',
            }}
          >
            <div className="space-y-1.5">
              <div
                className="text-xs font-semibold uppercase tracking-wider"
                style={{ color: 'var(--v-accent)' }}
              >
                {selectedProvince.conferenceCode} ·{' '}
                {pickLocalized(PROVINCE_TYPE_NAMES[selectedProvince.provinceType], lang) ??
                  selectedProvince.provinceType}{' '}
                · {uiLabel(lang, 'branchPrefix')}{' '}
                {getBranchDisplayName(selectedProvince.branchCode, lang)}
              </div>
              <h3 className="text-xl font-semibold leading-snug">{selectedLoc.name}</h3>
            </div>

            <div className="space-y-2.5 text-sm">
              <div className="flex items-start gap-2">
                <MapPin className="w-4 h-4 mt-0.5 shrink-0" style={{ color: 'var(--v-accent)' }} />
                <div>
                  <div className="font-medium">
                    {localizeLocationText(selectedProvince.headquartersCity, lang)}
                  </div>
                  <div className="text-xs" style={{ color: 'var(--v-text-muted)' }}>
                    {localizeLocationText(selectedProvince.address, lang)}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-2">
                <Globe2 className="w-4 h-4 mt-0.5 shrink-0" style={{ color: 'var(--v-accent)' }} />
                <div className="text-xs leading-relaxed" style={{ color: 'var(--v-text-muted)' }}>
                  <strong>{uiLabel(lang, 'provCountriesLabel')}</strong>{' '}
                  {selectedProvince.countries.join(', ')}
                </div>
              </div>
            </div>

            <div
              className="pt-3 border-t space-y-1"
              style={{ borderColor: 'var(--v-border)' }}
            >
              <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--v-rubric)' }}>
                {uiLabel(lang, 'provMinistryHeading')}
              </p>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--v-text-muted)' }}>
                {selectedLoc.ministryFields}
              </p>
            </div>

            {selectedProvince.websiteUrl && (
              <a
                href={selectedProvince.websiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold underline pt-1"
                style={{ color: 'var(--v-accent)' }}
              >
                <span>{uiLabel(lang, 'provOfficialSite')}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </aside>
        )}
      </div>

      {/* Global Directory Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((prov) => {
          const loc = pickLocalized(prov.translations, lang);
          if (!loc) return null;
          const active = selectedProvince?.id === prov.id;

          return (
            <button
              key={prov.id}
              type="button"
              onClick={() => setSelectedProvinceId(prov.id)}
              className="text-left rounded-xl border p-4 space-y-2 transition-colors"
              style={{
                backgroundColor: active ? 'var(--v-accent-soft)' : 'var(--v-bg-elevated)',
                borderColor: active ? 'var(--v-accent)' : 'var(--v-border)',
              }}
            >
              <div className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: 'var(--v-accent)' }}>
                {prov.conferenceCode} ·{' '}
                {pickLocalized(PROVINCE_TYPE_NAMES[prov.provinceType], lang) ?? prov.provinceType}
              </div>
              <div className="text-base font-semibold font-editorial">{loc.name}</div>
              <div className="text-xs" style={{ color: 'var(--v-text-muted)' }}>
                {localizeLocationText(prov.headquartersCity, lang)} · {prov.countries.join(', ')}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
