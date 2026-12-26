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

const GOOGLE_MY_MAPS_EMBED_URL =
  'https://www.google.com/maps/d/embed?mid=1uYHAVB_9F9bsSNYlVDP8FpdtLrKQ9VhL&ehbc=2E312F';
const GOOGLE_MY_MAPS_VIEWER_URL =
  'https://www.google.com/maps/d/u/0/viewer?mid=1uYHAVB_9F9bsSNYlVDP8FpdtLrKQ9VhL&femb=1&ll=-3.81666561775622e-14%2C55.452846649999984&z=1';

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

      {/* Embedded Google My Maps Global Presence Map + Selected Detail Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div
          className="lg:col-span-8 rounded-2xl border p-4 sm:p-5 overflow-hidden"
          style={{
            backgroundColor: 'var(--v-bg-elevated)',
            borderColor: 'var(--v-border)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 min-w-0">
              <span
                className="text-xs font-semibold uppercase tracking-wider"
                style={{ color: 'var(--v-text-muted)' }}
              >
                {uiLabel(lang, 'provMapIframeTitle')}
              </span>
              <span className="text-xs tabular-nums" style={{ color: 'var(--v-text-muted)' }}>
                · {uiLabel(lang, 'provUnits', { n: filtered.length })}
              </span>
            </div>

            <a
              href={GOOGLE_MY_MAPS_VIEWER_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
              style={{
                backgroundColor: 'var(--v-bg-secondary)',
                borderColor: 'var(--v-border)',
                color: 'var(--v-accent)',
              }}
            >
              <span>{uiLabel(lang, 'provOpenFullMap')}</span>
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
            </a>
          </div>

          <div
            className="w-full rounded-2xl overflow-hidden border leading-none"
            style={{
              backgroundColor: 'var(--v-bg-secondary)',
              borderColor: 'var(--v-border)',
            }}
          >
            <iframe
              src={GOOGLE_MY_MAPS_EMBED_URL}
              title={uiLabel(lang, 'provMapIframeTitle')}
              loading="lazy"
              allowFullScreen
              referrerPolicy="no-referrer-when-downgrade"
              className="w-full h-[400px] md:h-[520px] border-0"
            />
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
