import React, { useEffect, useMemo, useState } from 'react';
import { ExternalLink, Globe2, Mail, MapPin, RefreshCw, Search, X } from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import { uiLabel } from '../../lib/i18n';
import globalPresenceRaw from '../../data/globalPresence.json';

interface GlobalPresenceRegion {
  code: string;
  label: string;
  fullName: string;
  count: number;
}

interface GlobalPresenceItem {
  id: string;
  region: string;
  regionCode: string;
  regionFullName: string;
  name: string;
  description: string;
  country: string;
  lat: number;
  lng: number;
  email?: string;
  website?: string;
}

interface GlobalPresenceDataset {
  source: string;
  mapId?: string;
  mapUrl: string;
  kmlUrl: string;
  lastSyncedAt?: string;
  totalCount: number;
  regions: GlobalPresenceRegion[];
  items: GlobalPresenceItem[];
}

const INITIAL_GLOBAL_PRESENCE = globalPresenceRaw as GlobalPresenceDataset;

const GOOGLE_MY_MAPS_EMBED_URL =
  'https://www.google.com/maps/d/embed?mid=1uYHAVB_9F9bsSNYlVDP8FpdtLrKQ9VhL&ehbc=2E312F';
const FALLBACK_GOOGLE_MY_MAPS_VIEWER_URL =
  'https://www.google.com/maps/d/u/0/viewer?mid=1uYHAVB_9F9bsSNYlVDP8FpdtLrKQ9VhL&femb=1&ll=-3.81666561775622e-14%2C55.452846649999984&z=1';
const RUNTIME_GLOBAL_PRESENCE_URL = '/data/global-presence.json';

const REGION_DISPLAY_LABELS: Record<string, Record<string, string>> = {
  CURIA: {
    vi: 'Tổng quyền',
    en: 'General Curia',
    fr: 'Curie Générale',
    es: 'Curia General',
    it: 'Curia Generale',
  },
  MISSIONS: {
    vi: 'Sứ vụ Quốc tế',
    en: 'International Missions',
    fr: 'Missions Internationales',
    es: 'Misiones Internacionales',
    it: 'Missioni Internazionali',
  },
  COVIAM: {
    vi: 'COVIAM · Châu Phi',
    en: 'COVIAM · Africa & Madagascar',
    fr: 'COVIAM · Afrique & Madagascar',
    es: 'COVIAM · África y Madagascar',
    it: 'COVIAM · Africa e Madagascar',
  },
  CLAPVI: {
    vi: 'CLAPVI · Châu Mỹ Latinh',
    en: 'CLAPVI · Latin America',
    fr: 'CLAPVI · Amérique Latine',
    es: 'CLAPVI · América Latina',
    it: 'CLAPVI · America Latina',
  },
  NCV: {
    vi: 'NCV-USA · Hoa Kỳ',
    en: 'NCV-USA · United States',
    fr: 'NCV-USA · États-Unis',
    es: 'NCV-USA · Estados Unidos',
    it: 'NCV-USA · Stati Uniti',
  },
  APVC: {
    vi: 'APVC · Châu Á – Thái Bình Dương',
    en: 'APVC · Asia-Pacific',
    fr: 'APVC · Asie-Pacifique',
    es: 'APVC · Asia-Pacífico',
    it: 'APVC · Asia-Pacifico',
  },
  CEVIM: {
    vi: 'CEVIM · Châu Âu',
    en: 'CEVIM · Europe',
    fr: 'CEVIM · Europe',
    es: 'CEVIM · Europa',
    it: 'CEVIM · Europa',
  },
  REGIONS: {
    vi: 'Các Miền trực thuộc Tỉnh dòng',
    en: 'Regions belonging to Provinces',
    fr: 'Régions rattachées aux Provinces',
    es: 'Regiones pertenecientes a las Provincias',
    it: 'Regioni appartenenti alle Province',
  },
};

function getRegionFriendlyLabel(code: string, fallback: string, lang: string): string {
  const map = REGION_DISPLAY_LABELS[code];
  if (!map) return fallback;
  return map[lang] ?? map.en ?? fallback;
}

function formatTotalLocationsLabel(count: number, lang: string): string {
  switch (lang) {
    case 'vi':
      return `${count} đơn vị`;
    case 'fr':
      return `${count} lieux`;
    case 'es':
      return `${count} ubicaciones`;
    case 'it':
      return `${count} sedi`;
    default:
      return `${count} locations`;
  }
}

function formatAllFilterLabel(count: number, lang: string): string {
  switch (lang) {
    case 'vi':
      return `Tất cả (${count})`;
    case 'fr':
      return `Tous (${count})`;
    case 'es':
      return `Todos (${count})`;
    case 'it':
      return `Tutti (${count})`;
    default:
      return `All (${count})`;
  }
}

function formatShowingSummary(shown: number, total: number, lang: string): string {
  switch (lang) {
    case 'vi':
      return `Hiển thị ${shown} / ${total} đơn vị`;
    case 'fr':
      return `Affichage de ${shown} sur ${total} lieux`;
    case 'es':
      return `Mostrando ${shown} de ${total} ubicaciones`;
    case 'it':
      return `Visualizzazione di ${shown} su ${total} sedi`;
    default:
      return `Showing ${shown} of ${total} locations`;
  }
}

function getSafeWebsiteHref(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return null;
}

function formatWebsiteDisplay(href: string): string {
  try {
    const parsed = new URL(href);
    return parsed.hostname.replace(/^www\./i, '');
  } catch {
    return href;
  }
}

const SYNC_DATE_LOCALES: Record<string, string> = {
  vi: 'vi-VN',
  en: 'en-US',
  fr: 'fr-FR',
  es: 'es-ES',
  it: 'it-IT',
};

function formatLastSyncedAt(isoTimestamp: string | undefined, lang: string): string | null {
  if (!isoTimestamp || typeof isoTimestamp !== 'string') return null;
  const parsed = new Date(isoTimestamp);
  if (Number.isNaN(parsed.getTime())) return null;
  const locale = SYNC_DATE_LOCALES[lang] ?? 'en-US';
  try {
    return new Intl.DateTimeFormat(locale, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(parsed);
  } catch {
    return isoTimestamp.slice(0, 10);
  }
}

function isValidGlobalPresenceDataset(payload: unknown): payload is GlobalPresenceDataset {
  if (!payload || typeof payload !== 'object') return false;
  const candidate = payload as Partial<GlobalPresenceDataset>;
  if (!Array.isArray(candidate.regions) || candidate.regions.length === 0) return false;
  if (!Array.isArray(candidate.items) || candidate.items.length === 0) return false;
  const validRegions = candidate.regions.every(
    (r) =>
      r &&
      typeof r === 'object' &&
      typeof r.code === 'string' &&
      typeof r.label === 'string' &&
      typeof r.count === 'number'
  );
  const validItems = candidate.items.every(
    (item) =>
      item &&
      typeof item === 'object' &&
      typeof item.id === 'string' &&
      typeof item.name === 'string' &&
      typeof item.regionCode === 'string' &&
      typeof item.lat === 'number' &&
      typeof item.lng === 'number'
  );
  return validRegions && validItems;
}

export function HeritageProvincesView() {
  const { prefs } = useStudio();
  const lang = prefs.primaryLanguage;

  const [dataset, setDataset] = useState<GlobalPresenceDataset>(INITIAL_GLOBAL_PRESENCE);
  const [regionFilter, setRegionFilter] = useState<string>('ALL');
  const [query, setQuery] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    fetch(RUNTIME_GLOBAL_PRESENCE_URL, {
      cache: 'no-cache',
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: unknown) => {
        if (!active || !isValidGlobalPresenceDataset(payload)) return;
        setDataset({
          ...payload,
          totalCount:
            typeof payload.totalCount === 'number' ? payload.totalCount : payload.items.length,
        });
      })
      .catch(() => {
        // Silently retain bundled static JSON when offline or running in Capacitor/local mode
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  const viewerUrl = dataset.mapUrl || FALLBACK_GOOGLE_MY_MAPS_VIEWER_URL;
  const totalCount =
    typeof dataset.totalCount === 'number' ? dataset.totalCount : dataset.items.length;
  const formattedSyncedAt = useMemo(
    () => formatLastSyncedAt(dataset.lastSyncedAt, lang),
    [dataset.lastSyncedAt, lang]
  );

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return dataset.items.filter((item) => {
      if (regionFilter !== 'ALL' && item.regionCode !== regionFilter) return false;
      if (!q) return true;
      const friendlyRegion = getRegionFriendlyLabel(item.regionCode, item.region, lang).toLowerCase();
      return (
        item.name.toLowerCase().includes(q) ||
        item.country.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.region.toLowerCase().includes(q) ||
        item.regionFullName.toLowerCase().includes(q) ||
        item.regionCode.toLowerCase().includes(q) ||
        friendlyRegion.includes(q)
      );
    });
  }, [dataset.items, regionFilter, query, lang]);

  const hasActiveFilters = regionFilter !== 'ALL' || query.trim().length > 0;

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

        <div className="relative w-full sm:w-80">
          <Search
            className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            style={{ color: 'var(--v-text-muted)' }}
          />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={uiLabel(lang, 'provSearchPlaceholder')}
            aria-label={uiLabel(lang, 'provSearchPlaceholder')}
            className="w-full pl-9 pr-9 py-2 rounded-lg border text-sm min-h-[42px]"
            style={{
              backgroundColor: 'var(--v-bg-elevated)',
              borderColor: 'var(--v-border)',
              color: 'var(--v-text-primary)',
            }}
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label={uiLabel(lang, 'provClearSearch')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md transition-opacity hover:opacity-80"
              style={{ color: 'var(--v-text-muted)' }}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Embedded Google My Maps Global Presence Map */}
      <div
        className="rounded-2xl border p-4 sm:p-5 overflow-hidden"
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
              · {formatTotalLocationsLabel(totalCount, lang)}
            </span>
          </div>

          <a
            href={viewerUrl}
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

        <div
          className="mt-3 px-3 py-2 rounded-lg border flex flex-wrap items-center justify-between gap-2 text-xs"
          style={{
            backgroundColor: 'var(--v-bg-secondary)',
            borderColor: 'var(--v-border)',
            color: 'var(--v-text-muted)',
          }}
        >
          <span className="inline-flex items-center gap-1.5 min-w-0">
            <RefreshCw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{uiLabel(lang, 'provAutoSyncNote')}</span>
          </span>
          {formattedSyncedAt && (
            <time
              dateTime={dataset.lastSyncedAt}
              className="tabular-nums whitespace-nowrap shrink-0"
            >
              {formattedSyncedAt}
            </time>
          )}
        </div>
      </div>

      {/* Region / Folder Filter Bar */}
      <div className="space-y-3">
        <div
          data-testid="provinces-conference-filters"
          className="flex flex-wrap items-center gap-2 pb-1"
        >
          <button
            type="button"
            onClick={() => setRegionFilter('ALL')}
            className="px-3.5 py-2 rounded-lg border text-xs font-semibold whitespace-nowrap shrink-0 min-h-[40px] transition-colors"
            style={{
              borderColor: regionFilter === 'ALL' ? 'var(--v-accent)' : 'var(--v-border)',
              backgroundColor:
                regionFilter === 'ALL' ? 'var(--v-accent)' : 'var(--v-bg-elevated)',
              color:
                regionFilter === 'ALL' ? 'var(--v-accent-contrast)' : 'var(--v-text-primary)',
            }}
          >
            {formatAllFilterLabel(totalCount, lang)}
          </button>

          {dataset.regions.map((region) => {
            const active = regionFilter === region.code;
            const friendlyLabel = getRegionFriendlyLabel(region.code, region.label, lang);
            return (
              <button
                key={region.code}
                type="button"
                onClick={() => setRegionFilter(region.code)}
                title={region.fullName}
                className="px-3.5 py-2 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 min-h-[40px] transition-colors"
                style={{
                  borderColor: active ? 'var(--v-accent)' : 'var(--v-border)',
                  backgroundColor: active ? 'var(--v-accent-soft)' : 'var(--v-bg-elevated)',
                  color: active ? 'var(--v-accent)' : 'var(--v-text-primary)',
                }}
              >
                {friendlyLabel} ({region.count})
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs" style={{ color: 'var(--v-text-muted)' }}>
          <span className="tabular-nums">
            {formatShowingSummary(filteredItems.length, totalCount, lang)}
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setRegionFilter('ALL');
                setQuery('');
              }}
              className="font-semibold underline underline-offset-2"
              style={{ color: 'var(--v-accent)' }}
            >
              {uiLabel(lang, 'provResetFilters')}
            </button>
          )}
        </div>
      </div>

      {/* Global Directory Cards Grid */}
      {filteredItems.length === 0 ? (
        <div
          className="rounded-2xl border p-8 text-center space-y-3"
          style={{
            backgroundColor: 'var(--v-bg-elevated)',
            borderColor: 'var(--v-border)',
          }}
        >
          <p className="text-sm font-medium" style={{ color: 'var(--v-text-primary)' }}>
            {uiLabel(lang, 'provEmptySearch')}
          </p>
          <button
            type="button"
            onClick={() => {
              setRegionFilter('ALL');
              setQuery('');
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-semibold"
            style={{
              backgroundColor: 'var(--v-bg-secondary)',
              borderColor: 'var(--v-border)',
              color: 'var(--v-accent)',
            }}
          >
            {uiLabel(lang, 'provViewAllLocations', { count: totalCount })}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredItems.map((item) => {
            const regionLabel = getRegionFriendlyLabel(item.regionCode, item.region, lang);
            const websiteHref = getSafeWebsiteHref(item.website);
            const mapsHref = `https://www.google.com/maps?q=${item.lat},${item.lng}`;

            return (
              <article
                key={item.id}
                className="rounded-2xl border p-5 flex flex-col justify-between gap-4 transition-colors"
                style={{
                  backgroundColor: 'var(--v-bg-elevated)',
                  borderColor: 'var(--v-border)',
                }}
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className="inline-flex items-center px-2.5 py-1 rounded-md border text-[11px] font-semibold uppercase tracking-wider"
                      style={{
                        backgroundColor: 'var(--v-accent-soft)',
                        borderColor: 'var(--v-border)',
                        color: 'var(--v-accent)',
                      }}
                      title={item.regionFullName}
                    >
                      {regionLabel}
                    </span>

                    <span
                      className="inline-flex items-center gap-1 text-xs font-medium"
                      style={{ color: 'var(--v-text-muted)' }}
                    >
                      <Globe2 className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--v-accent)' }} />
                      <span>{item.country}</span>
                    </span>
                  </div>

                  <h3 className="text-base sm:text-lg font-semibold font-editorial leading-snug">
                    {item.name}
                  </h3>

                  {item.description && (
                    <p
                      className="text-xs sm:text-sm leading-relaxed whitespace-pre-line break-words"
                      style={{ color: 'var(--v-text-muted)' }}
                    >
                      {item.description}
                    </p>
                  )}
                </div>

                <div
                  className="pt-3 border-t flex flex-wrap items-center gap-x-4 gap-y-2 text-xs"
                  style={{ borderColor: 'var(--v-border)' }}
                >
                  {item.email && (
                    <a
                      href={`mailto:${item.email}`}
                      className="inline-flex items-center gap-1.5 font-medium underline underline-offset-2 break-all"
                      style={{ color: 'var(--v-accent)' }}
                    >
                      <Mail className="w-3.5 h-3.5 shrink-0" />
                      <span>{item.email}</span>
                    </a>
                  )}

                  {websiteHref && (
                    <a
                      href={websiteHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 font-medium underline underline-offset-2"
                      style={{ color: 'var(--v-accent)' }}
                    >
                      <Globe2 className="w-3.5 h-3.5 shrink-0" />
                      <span>{formatWebsiteDisplay(websiteHref)}</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  )}

                  <a
                    href={mapsHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={uiLabel(lang, 'provOpenGoogleMaps')}
                    className="inline-flex items-center gap-1 font-medium tabular-nums ml-auto transition-opacity hover:opacity-80"
                    style={{ color: 'var(--v-text-muted)' }}
                  >
                    <MapPin className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--v-accent)' }} />
                    <span>
                      {item.lat.toFixed(4)}, {item.lng.toFixed(4)}
                    </span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
