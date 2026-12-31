import type {
  LiturgicalSeasonCode,
  MassReadingItem,
  StructuredLiturgyBlock,
} from '../types/liturgy';
import { buildCanonicalLiturgicalKey } from './liturgical-key';

export type MassReadingPartType = MassReadingItem['partType'];

export type LectionaryCycleCode = 'A' | 'B' | 'C' | 'I' | 'II' | 'SANCTORALE' | 'CUSTOM';

export interface LectionaryPart {
  label?: string;
  citation?: string;
  rubricIntro?: string;
  psalmResponse?: string;
  acclamationVerse?: string;
  paragraphs: string[];
}

export interface LectionaryEntry {
  id?: string;
  liturgicalKey?: string;
  dateRef?: string;
  mmdd?: string;
  title: string;
  sundayCycle?: 'A' | 'B' | 'C';
  weekdayCycle?: 'I' | 'II';
  sourceLabel?: string;
  parts: Partial<Record<MassReadingPartType, LectionaryPart>>;
}

export interface LectionaryDataset {
  packId: string;
  schemaVersion: string;
  cycle: LectionaryCycleCode;
  language: string;
  lastSyncedAt?: string;
  totalEntries?: number;
  sourceAttribution?: string;
  entries: Record<string, LectionaryEntry>;
}

export interface LectionaryManifest {
  schemaVersion: string;
  sourceAttribution?: string;
  packFiles: Partial<Record<LectionaryCycleCode, string>>;
  /**
   * Lists cycle codes whose JSON files have been added under `/public/data/lectionary/`
   * (e.g. `["A", "B", "C", "I", "II", "SANCTORALE"]`).
   * Keeping unpopulated packs out of `availablePacks` prevents unnecessary 404 requests.
   */
  availablePacks: LectionaryCycleCode[];
}

export interface LectionaryLookupQuery {
  dateISO: string;
  celebrationSlug?: string;
  season: LiturgicalSeasonCode;
  seasonWeek: number;
  dayOfWeek: number; // 0 = Sunday .. 6 = Saturday
  sundayCycle: 'A' | 'B' | 'C';
  weekdayCycle: 'ODD' | 'EVEN';
  includeSecondReading?: boolean;
  isFeastOrMemorial?: boolean;
  rankCode?: string;
  lang?: string;
}

export interface LectionaryResolutionResult {
  entry: LectionaryEntry;
  readings: MassReadingItem[];
  sourceLabel: string;
  matchedKey: string;
}

const CANONICAL_PART_ORDER: MassReadingPartType[] = [
  'ENTRANCE_ANTIPHON',
  'FIRST_READING',
  'RESPONSORIAL_PSALM',
  'SECOND_READING',
  'GOSPEL_ACCLAMATION',
  'GOSPEL',
  'COMMUNION_ANTIPHON',
];

const DEFAULT_PART_LABELS: Record<MassReadingPartType, { vi: string; en: string }> = {
  ENTRANCE_ANTIPHON: { vi: 'Ca Nhập Lễ', en: 'Entrance Antiphon' },
  FIRST_READING: { vi: 'Bài Đọc I', en: 'First Reading' },
  RESPONSORIAL_PSALM: { vi: 'Đáp Ca', en: 'Responsorial Psalm' },
  SECOND_READING: { vi: 'Bài Đọc II', en: 'Second Reading' },
  GOSPEL_ACCLAMATION: { vi: 'Tung Hô Tin Mừng', en: 'Gospel Acclamation' },
  GOSPEL: { vi: 'Tin Mừng', en: 'Gospel' },
  COMMUNION_ANTIPHON: { vi: 'Ca Hiệp Lễ', en: 'Communion Antiphon' },
};

const SUPPORTED_MASS_READING_LANGS = new Set(['vi', 'en', 'fr', 'es', 'it']);
const MASS_READINGS_STORAGE_PREFIX = 'famvin_mass_readings_cache_';

function normalizeMassReadingLang(lang?: string): string {
  const normalized = (lang || 'vi').trim().toLowerCase();
  return SUPPORTED_MASS_READING_LANGS.has(normalized) ? normalized : 'en';
}

function normalizeSeasonForLectionary(season: LiturgicalSeasonCode): string {
  if (season === 'ORDINARY_1' || season === 'ORDINARY_2') return 'ORDINARY';
  return season;
}

function isValidLectionaryDataset(data: unknown): data is LectionaryDataset {
  return Boolean(
    data &&
      typeof data === 'object' &&
      'entries' in data &&
      (data as LectionaryDataset).entries &&
      typeof (data as LectionaryDataset).entries === 'object'
  );
}

function readMassReadingsFromLocalCache(lang: string): LectionaryDataset | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(`${MASS_READINGS_STORAGE_PREFIX}${lang}`);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return isValidLectionaryDataset(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function writeMassReadingsToLocalCache(lang: string, dataset: LectionaryDataset): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(`${MASS_READINGS_STORAGE_PREFIX}${lang}`, JSON.stringify(dataset));
  } catch {
    // Ignore storage quota or private browsing errors cleanly
  }
}

function isBrowserOnline(): boolean {
  if (typeof navigator === 'undefined') return true;
  return navigator.onLine !== false;
}

/**
 * Generates ordered canonical lookup keys for a liturgical day in a Lectionary dataset.
 * Index 0 is always the canonical reusable multi-year slug from `buildCanonicalLiturgicalKey`.
 */
export function buildLectionaryLookupKeys(query: LectionaryLookupQuery): string[] {
  const keys: string[] = [];
  const mmdd = query.dateISO.slice(5, 10); // MM-DD
  const weekdayRoman: 'I' | 'II' = query.weekdayCycle === 'ODD' ? 'I' : 'II';
  const normSeason = normalizeSeasonForLectionary(query.season);
  const week = Math.max(1, Math.floor(query.seasonWeek || 1));

  // 0. Highest-priority reusable multi-year canonical liturgical key
  const canonicalKey = buildCanonicalLiturgicalKey(query);
  if (canonicalKey) {
    keys.push(canonicalKey);
  }

  // 1. Exact calendar date override (e.g. "2026-12-25")
  keys.push(query.dateISO);

  // 2. Celebration slug (cycle-specific first, then cycle-agnostic)
  if (query.celebrationSlug && query.celebrationSlug !== 'seasonal-default') {
    keys.push(`${query.celebrationSlug}::${query.sundayCycle}`);
    keys.push(query.celebrationSlug);
  }

  // 3. Fixed Sanctorale MM-DD when celebrating a Saint/Feast/Solemnity
  if (query.isFeastOrMemorial && /^\d{2}-\d{2}$/.test(mmdd)) {
    keys.push(mmdd);
  }

  // 4. Sunday / Solemnity seasonal key (A/B/C)
  if (query.dayOfWeek === 0) {
    keys.push(`${normSeason}-W${week}-SUN-${query.sundayCycle}`);
    keys.push(`${query.season}-W${week}-SUN-${query.sundayCycle}`);
    keys.push(`${normSeason}-W${week}-D0-${query.sundayCycle}`);
  }

  // 5. Weekday seasonal key (I/II) — plus fixed late-Advent / Octave dates like 12-17..12-24
  if (/^\d{2}-\d{2}$/.test(mmdd)) {
    keys.push(`${normSeason}-${mmdd}`);
  }
  keys.push(`${normSeason}-W${week}-D${query.dayOfWeek}-${weekdayRoman}`);
  keys.push(`${query.season}-W${week}-D${query.dayOfWeek}-${weekdayRoman}`);
  keys.push(`${normSeason}-W${week}-D${query.dayOfWeek}`);

  return Array.from(new Set(keys));
}

/**
 * Converts a LectionaryEntry into structured MassReadingItem[] covering all canonical parts
 * (Ca Nhập Lễ, Bài Đọc I, Đáp Ca, [Bài Đọc II on Sundays/Solemnities], Tung Hô Tin Mừng, Tin Mừng, Ca Hiệp Lễ).
 */
export function lectionaryEntryToMassReadings(
  entry: LectionaryEntry,
  options?: {
    idPrefix?: string;
    language?: string;
    includeSecondReading?: boolean;
  }
): MassReadingItem[] {
  const lang = options?.language || 'vi';
  const idPrefix = options?.idPrefix || entry.id || 'lectionary';
  const items: MassReadingItem[] = [];

  for (const partType of CANONICAL_PART_ORDER) {
    if (partType === 'SECOND_READING' && options?.includeSecondReading === false) {
      continue;
    }
    const part = entry.parts[partType];
    if (!part) continue;

    const blocks: StructuredLiturgyBlock[] = (part.paragraphs ?? [])
      .map((p) => p.trim())
      .filter(Boolean)
      .map((text) => ({
        type:
          partType === 'ENTRANCE_ANTIPHON' || partType === 'COMMUNION_ANTIPHON'
            ? 'antiphon'
            : partType === 'RESPONSORIAL_PSALM'
              ? 'verse'
              : 'paragraph',
        text,
      }));

    // Allow Gospel Acclamation or Responsorial Psalm even if only acclamationVerse/psalmResponse is filled
    if (blocks.length === 0 && !part.psalmResponse && !part.acclamationVerse) {
      continue;
    }

    const defLabels = DEFAULT_PART_LABELS[partType];
    const labelByLang: Record<string, string> = {
      vi: lang === 'vi' && part.label ? part.label : defLabels.vi,
      en: lang === 'en' && part.label ? part.label : defLabels.en,
    };
    if (lang !== 'vi' && lang !== 'en' && part.label) {
      labelByLang[lang] = part.label;
    }

    const citationByLang: Record<string, string> = part.citation
      ? { [lang]: part.citation }
      : {};

    items.push({
      id: `${idPrefix}-${partType.toLowerCase()}`,
      partType,
      labelByLang,
      citationByLang,
      rubricIntroByLang: part.rubricIntro ? { [lang]: part.rubricIntro } : undefined,
      psalmResponseByLang: part.psalmResponse ? { [lang]: part.psalmResponse } : undefined,
      acclamationVerseByLang: part.acclamationVerse ? { [lang]: part.acclamationVerse } : undefined,
      blocksByLang: { [lang]: blocks },
    });
  }

  return items;
}

/**
 * Pure resolver operating on an in-memory LectionaryDataset (ideal for unit testing and caching).
 */
export function resolveLectionaryEntryFromDataset(
  dataset: LectionaryDataset,
  query: LectionaryLookupQuery
): LectionaryResolutionResult | null {
  if (!dataset || !dataset.entries || typeof dataset.entries !== 'object') return null;
  const candidateKeys = buildLectionaryLookupKeys(query);

  for (const key of candidateKeys) {
    const entry = dataset.entries[key];
    if (!entry) continue;
    const readings = lectionaryEntryToMassReadings(entry, {
      idPrefix: `lec-${dataset.packId}-${key}`,
      language: dataset.language || query.lang || 'vi',
      includeSecondReading: query.includeSecondReading,
    });
    if (readings.length > 0) {
      return {
        entry,
        readings,
        sourceLabel:
          entry.sourceLabel ||
          dataset.sourceAttribution ||
          'Sách Bài Đọc Thánh Lễ (Lectionary)',
        matchedKey: key,
      };
    }
  }
  return null;
}

let cachedManifest: LectionaryManifest | null | undefined;
let manifestPromise: Promise<LectionaryManifest | null> | null = null;
const packCache = new Map<string, LectionaryDataset | null>();
const staticMassPackCache = new Map<string, LectionaryDataset | null>();
const staticMassPackPromises = new Map<string, Promise<LectionaryDataset | null>>();
const staticMassRefreshedLangs = new Set<string>();
let lectionaryCacheBustNonce = 0;

function buildLectionaryFetchArgs(url: string): { requestUrl: string; init?: RequestInit } {
  if (lectionaryCacheBustNonce > 0) {
    const sep = url.includes('?') ? '&' : '?';
    return {
      requestUrl: `${url}${sep}t=${lectionaryCacheBustNonce}`,
      init: { cache: 'no-store' },
    };
  }
  return { requestUrl: url };
}

export function clearLectionaryCache(): void {
  cachedManifest = undefined;
  manifestPromise = null;
  packCache.clear();
  staticMassPackCache.clear();
  staticMassPackPromises.clear();
  staticMassRefreshedLangs.clear();
  lectionaryCacheBustNonce += 1;
}

async function fetchStaticMassReadingsPack(lang: string): Promise<LectionaryDataset | null> {
  const url = `/data/mass-readings/${lang}.json`;
  try {
    const { requestUrl, init } = buildLectionaryFetchArgs(url);
    const res = init ? await fetch(requestUrl, init) : await fetch(requestUrl);
    if (!res.ok) return null;
    const parsed: unknown = await res.json();
    if (!isValidLectionaryDataset(parsed)) return null;
    staticMassPackCache.set(lang, parsed);
    staticMassRefreshedLangs.add(lang);
    writeMassReadingsToLocalCache(lang, parsed);
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Loads `/data/mass-readings/{lang}.json` with in-memory + SSR/Node-safe localStorage offline caching
 * and silent background refresh when online (ZERO Firestore reads).
 */
export async function loadStaticMassReadingsPack(lang: string): Promise<LectionaryDataset | null> {
  const normalizedLang = normalizeMassReadingLang(lang);

  if (staticMassPackCache.has(normalizedLang)) {
    const cached = staticMassPackCache.get(normalizedLang) ?? null;
    if (cached && !staticMassRefreshedLangs.has(normalizedLang) && isBrowserOnline()) {
      staticMassRefreshedLangs.add(normalizedLang);
      void fetchStaticMassReadingsPack(normalizedLang);
    }
    return cached;
  }

  const localCached = readMassReadingsFromLocalCache(normalizedLang);
  if (localCached) {
    staticMassPackCache.set(normalizedLang, localCached);
    if (isBrowserOnline() && !staticMassRefreshedLangs.has(normalizedLang)) {
      staticMassRefreshedLangs.add(normalizedLang);
      void fetchStaticMassReadingsPack(normalizedLang);
    }
    return localCached;
  }

  const pending = staticMassPackPromises.get(normalizedLang);
  if (pending) return pending;

  const request = fetchStaticMassReadingsPack(normalizedLang)
    .then((dataset) => {
      staticMassPackPromises.delete(normalizedLang);
      if (!dataset) {
        staticMassPackCache.set(normalizedLang, null);
      }
      return dataset;
    })
    .catch(() => {
      staticMassPackPromises.delete(normalizedLang);
      staticMassPackCache.set(normalizedLang, null);
      return null;
    });

  staticMassPackPromises.set(normalizedLang, request);
  return request;
}

export async function loadLectionaryManifest(): Promise<LectionaryManifest | null> {
  if (cachedManifest !== undefined) return cachedManifest;
  if (manifestPromise) return manifestPromise;
  const { requestUrl, init } = buildLectionaryFetchArgs('/data/lectionary/manifest.json');
  manifestPromise = (init ? fetch(requestUrl, init) : fetch(requestUrl))
    .then(async (res) => {
      if (!res.ok) return null;
      const parsed = (await res.json()) as LectionaryManifest;
      cachedManifest = parsed && Array.isArray(parsed.availablePacks) ? parsed : null;
      return cachedManifest;
    })
    .catch(() => {
      cachedManifest = null;
      return null;
    });
  return manifestPromise;
}

async function loadLectionaryPack(url: string): Promise<LectionaryDataset | null> {
  if (packCache.has(url)) return packCache.get(url) ?? null;
  try {
    const { requestUrl, init } = buildLectionaryFetchArgs(url);
    const res = init ? await fetch(requestUrl, init) : await fetch(requestUrl);
    if (!res.ok) {
      packCache.set(url, null);
      return null;
    }
    const dataset = (await res.json()) as LectionaryDataset;
    const valid = isValidLectionaryDataset(dataset) ? dataset : null;
    packCache.set(url, valid);
    return valid;
  } catch {
    packCache.set(url, null);
    return null;
  }
}

/**
 * Resolves full Mass Readings static-first:
 * 1. `/data/mass-readings/${lang}.json` (offline-cached in memory + localStorage, ZERO Firestore reads)
 * 2. Fallback to `/data/lectionary/manifest.json` cycle packs when installed
 * Returns `null` cleanly when no reading exists for the requested day/language.
 */
export async function resolveLectionaryReadingsForDay(
  query: LectionaryLookupQuery
): Promise<LectionaryResolutionResult | null> {
  const effectiveLang = normalizeMassReadingLang(query.lang);

  // 1. Static-first per-language Mass Readings JSON
  const staticDataset = await loadStaticMassReadingsPack(effectiveLang);
  if (staticDataset) {
    const resolvedStatic = resolveLectionaryEntryFromDataset(staticDataset, {
      ...query,
      lang: effectiveLang,
    });
    if (resolvedStatic) {
      return resolvedStatic;
    }
  }

  // 2. Fallback to legacy /data/lectionary/manifest.json packs if configured
  const manifest = await loadLectionaryManifest();
  if (!manifest || manifest.availablePacks.length === 0) return null;

  const available = new Set(manifest.availablePacks);
  const weekdayRoman: LectionaryCycleCode = query.weekdayCycle === 'ODD' ? 'I' : 'II';
  const orderedPacks: LectionaryCycleCode[] = [];

  if (query.isFeastOrMemorial && available.has('SANCTORALE')) {
    orderedPacks.push('SANCTORALE');
  }
  if (query.dayOfWeek === 0 || query.includeSecondReading) {
    if (available.has(query.sundayCycle)) orderedPacks.push(query.sundayCycle);
  }
  if (available.has(weekdayRoman)) {
    orderedPacks.push(weekdayRoman);
  }
  if (available.has(query.sundayCycle) && !orderedPacks.includes(query.sundayCycle)) {
    orderedPacks.push(query.sundayCycle);
  }
  if (available.has('SANCTORALE') && !orderedPacks.includes('SANCTORALE')) {
    orderedPacks.push('SANCTORALE');
  }

  for (const cycleCode of orderedPacks) {
    const url = manifest.packFiles?.[cycleCode];
    if (!url) continue;
    const dataset = await loadLectionaryPack(url);
    if (!dataset) continue;
    const resolved = resolveLectionaryEntryFromDataset(dataset, query);
    if (resolved) return resolved;
  }

  return null;
}
