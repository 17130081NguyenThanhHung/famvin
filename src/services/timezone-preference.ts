import {
  DEFAULT_LITURGICAL_TIMEZONE,
  detectDeviceTimezone,
  getLocalClockSnapshot,
  isValidIanaTimezone,
} from '../engine/timezone-clock';
import type { SupportedLang } from '../lib/i18n';

export const TIMEZONE_PREF_STORAGE_KEY = 'vincentian_timezone_pref_v1';

export type TimezonePreference =
  | { mode: 'auto' }
  | { mode: 'manual'; timeZone: string };

export interface ResolvedTimezoneState {
  mode: 'auto' | 'manual';
  timeZone: string;
  deviceTimeZone: string;
  isAuto: boolean;
}

export interface TimezoneStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface CuratedTimezonePreset {
  timeZone: string;
  labels: Record<SupportedLang, string>;
  regionLabels: Record<SupportedLang, string>;
  aliases: string[];
}

export interface TimezoneOption {
  timeZone: string;
  label: string;
  region: string;
  offsetLabel: string;
  offsetMinutes: number;
  aliases: string[];
  isPreset: boolean;
}

export const DEFAULT_TIMEZONE_PREFERENCE: TimezonePreference = { mode: 'auto' };

export const CURATED_TIMEZONE_PRESETS: readonly CuratedTimezonePreset[] = [
  {
    timeZone: 'Asia/Ho_Chi_Minh',
    labels: {
      vi: 'Việt Nam (TP. Hồ Chí Minh / Hà Nội)',
      en: 'Vietnam (Ho Chi Minh City / Hanoi)',
      fr: 'Viêt Nam (Hô-Chi-Minh-Ville / Hanoï)',
      es: 'Vietnam (Ciudad Ho Chi Minh / Hanói)',
      it: 'Vietnam (Ho Chi Minh / Hanoi)',
    },
    regionLabels: {
      vi: 'Đông Nam Á',
      en: 'Southeast Asia',
      fr: 'Asie du Sud-Est',
      es: 'Sudeste Asiático',
      it: 'Sud-est asiatico',
    },
    aliases: [
      'saigon',
      'sai gon',
      'sài gòn',
      'asia/saigon',
      'vietnam',
      'viet nam',
      'việt nam',
      'ho chi minh',
      'hồ chí minh',
      'hcmc',
      'hanoi',
      'ha noi',
      'hà nội',
      'vn',
      'ict',
    ],
  },
  {
    timeZone: 'Europe/Rome',
    labels: {
      vi: 'Rome / Vatican',
      en: 'Rome / Vatican',
      fr: 'Rome / Vatican',
      es: 'Roma / Vaticano',
      it: 'Roma / Vaticano',
    },
    regionLabels: {
      vi: 'Ý & Tòa Thánh',
      en: 'Italy & Vatican',
      fr: 'Italie & Vatican',
      es: 'Italia y Vaticano',
      it: 'Italia e Vaticano',
    },
    aliases: [
      'rome',
      'roma',
      'vatican',
      'vaticano',
      'holy see',
      'toa thanh',
      'tòa thánh',
      'italy',
      'italia',
      'italie',
      'ý',
      'cet',
      'cest',
    ],
  },
  {
    timeZone: 'Europe/Paris',
    labels: {
      vi: 'Paris (Pháp)',
      en: 'Paris (France)',
      fr: 'Paris (France)',
      es: 'París (Francia)',
      it: 'Parigi (Francia)',
    },
    regionLabels: {
      vi: 'Tây Âu',
      en: 'Western Europe',
      fr: 'Europe de l’Ouest',
      es: 'Europa Occidental',
      it: 'Europa Occidentale',
    },
    aliases: [
      'paris',
      'france',
      'phap',
      'pháp',
      'francia',
      'rue du bac',
      'saint-lazare',
      'cet',
      'cest',
    ],
  },
  {
    timeZone: 'Europe/London',
    labels: {
      vi: 'Luân Đôn (Anh)',
      en: 'London (United Kingdom)',
      fr: 'Londres (Royaume-Uni)',
      es: 'Londres (Reino Unido)',
      it: 'Londra (Regno Unito)',
    },
    regionLabels: {
      vi: 'Tây Âu',
      en: 'Western Europe',
      fr: 'Europe de l’Ouest',
      es: 'Europa Occidental',
      it: 'Europa Occidentale',
    },
    aliases: ['london', 'luan don', 'luân đôn', 'londres', 'londra', 'uk', 'england', 'britain', 'anh', 'gmt', 'bst'],
  },
  {
    timeZone: 'Europe/Madrid',
    labels: {
      vi: 'Madrid (Tây Ban Nha)',
      en: 'Madrid (Spain)',
      fr: 'Madrid (Espagne)',
      es: 'Madrid (España)',
      it: 'Madrid (Spagna)',
    },
    regionLabels: {
      vi: 'Tây Âu',
      en: 'Western Europe',
      fr: 'Europe de l’Ouest',
      es: 'Europa Occidental',
      it: 'Europa Occidentale',
    },
    aliases: ['madrid', 'spain', 'tay ban nha', 'tây ban nha', 'espagne', 'espana', 'españa', 'spagna', 'cet', 'cest'],
  },
  {
    timeZone: 'America/New_York',
    labels: {
      vi: 'New York (Miền Đông Hoa Kỳ)',
      en: 'New York (US Eastern)',
      fr: 'New York (Est des États-Unis)',
      es: 'Nueva York (Este de EE. UU.)',
      it: 'New York (Est degli Stati Uniti)',
    },
    regionLabels: {
      vi: 'Bắc Mỹ',
      en: 'North America',
      fr: 'Amérique du Nord',
      es: 'América del Norte',
      it: 'Nord America',
    },
    aliases: [
      'new york',
      'nueva york',
      'nyc',
      'usa',
      'us',
      'hoa ky',
      'hoa kỳ',
      'my',
      'mỹ',
      'eastern',
      'est',
      'edt',
      'philadelphia',
      'washington',
      'boston',
    ],
  },
  {
    timeZone: 'America/Chicago',
    labels: {
      vi: 'Chicago (Miền Trung Hoa Kỳ)',
      en: 'Chicago (US Central)',
      fr: 'Chicago (Centre des États-Unis)',
      es: 'Chicago (Centro de EE. UU.)',
      it: 'Chicago (Centro degli Stati Uniti)',
    },
    regionLabels: {
      vi: 'Bắc Mỹ',
      en: 'North America',
      fr: 'Amérique du Nord',
      es: 'América del Norte',
      it: 'Nord America',
    },
    aliases: ['chicago', 'central', 'cst', 'cdt', 'usa', 'us', 'dallas', 'houston', 'st louis', 'depaul'],
  },
  {
    timeZone: 'America/Los_Angeles',
    labels: {
      vi: 'Los Angeles (Bờ Tây Hoa Kỳ)',
      en: 'Los Angeles (US Pacific)',
      fr: 'Los Angeles (Pacifique États-Unis)',
      es: 'Los Ángeles (Pacífico de EE. UU.)',
      it: 'Los Angeles (Pacifico Stati Uniti)',
    },
    regionLabels: {
      vi: 'Bắc Mỹ',
      en: 'North America',
      fr: 'Amérique du Nord',
      es: 'América del Norte',
      it: 'Nord America',
    },
    aliases: [
      'los angeles',
      'los angeles',
      'california',
      'pacific',
      'pst',
      'pdt',
      'san francisco',
      'san jose',
      'orange county',
      'seattle',
      'la',
      'usa',
    ],
  },
  {
    timeZone: 'America/Toronto',
    labels: {
      vi: 'Toronto (Canada)',
      en: 'Toronto (Canada)',
      fr: 'Toronto (Canada)',
      es: 'Toronto (Canadá)',
      it: 'Toronto (Canada)',
    },
    regionLabels: {
      vi: 'Bắc Mỹ',
      en: 'North America',
      fr: 'Amérique du Nord',
      es: 'América del Norte',
      it: 'Nord America',
    },
    aliases: ['toronto', 'canada', 'montreal', 'ottawa', 'est', 'edt'],
  },
  {
    timeZone: 'Australia/Sydney',
    labels: {
      vi: 'Sydney (Úc)',
      en: 'Sydney (Australia)',
      fr: 'Sydney (Australie)',
      es: 'Sídney (Australia)',
      it: 'Sydney (Australia)',
    },
    regionLabels: {
      vi: 'Châu Đại Dương',
      en: 'Oceania',
      fr: 'Océanie',
      es: 'Oceanía',
      it: 'Oceania',
    },
    aliases: ['sydney', 'sidney', 'australia', 'uc', 'úc', 'australie', 'melbourne', 'aest', 'aedt'],
  },
  {
    timeZone: 'Asia/Tokyo',
    labels: {
      vi: 'Tokyo (Nhật Bản)',
      en: 'Tokyo (Japan)',
      fr: 'Tokyo (Japon)',
      es: 'Tokio (Japón)',
      it: 'Tokyo (Giappone)',
    },
    regionLabels: {
      vi: 'Đông Á',
      en: 'East Asia',
      fr: 'Asie de l’Est',
      es: 'Asia Oriental',
      it: 'Asia Orientale',
    },
    aliases: ['tokyo', 'tokio', 'japan', 'nhat ban', 'nhật bản', 'japon', 'japón', 'giappone', 'jst'],
  },
  {
    timeZone: 'Asia/Singapore',
    labels: {
      vi: 'Singapore',
      en: 'Singapore',
      fr: 'Singapour',
      es: 'Singapur',
      it: 'Singapore',
    },
    regionLabels: {
      vi: 'Đông Nam Á',
      en: 'Southeast Asia',
      fr: 'Asie du Sud-Est',
      es: 'Sudeste Asiático',
      it: 'Sud-est asiatico',
    },
    aliases: ['singapore', 'singapour', 'singapur', 'sgt'],
  },
  {
    timeZone: 'Asia/Manila',
    labels: {
      vi: 'Manila (Philippines)',
      en: 'Manila (Philippines)',
      fr: 'Manille (Philippines)',
      es: 'Manila (Filipinas)',
      it: 'Manila (Filippine)',
    },
    regionLabels: {
      vi: 'Đông Nam Á',
      en: 'Southeast Asia',
      fr: 'Asie du Sud-Est',
      es: 'Sudeste Asiático',
      it: 'Sud-est asiatico',
    },
    aliases: ['manila', 'manille', 'philippines', 'filipinas', 'filippine', 'pht'],
  },
  {
    timeZone: 'Asia/Seoul',
    labels: {
      vi: 'Seoul (Hàn Quốc)',
      en: 'Seoul (South Korea)',
      fr: 'Séoul (Corée du Sud)',
      es: 'Seúl (Corea del Sur)',
      it: 'Seul (Corea del Sud)',
    },
    regionLabels: {
      vi: 'Đông Á',
      en: 'East Asia',
      fr: 'Asie de l’Est',
      es: 'Asia Oriental',
      it: 'Asia Orientale',
    },
    aliases: ['seoul', 'seul', 'korea', 'han quoc', 'hàn quốc', 'coree', 'corée', 'corea', 'kst'],
  },
  {
    timeZone: 'Africa/Nairobi',
    labels: {
      vi: 'Nairobi (Kenya)',
      en: 'Nairobi (Kenya)',
      fr: 'Nairobi (Kenya)',
      es: 'Nairobi (Kenia)',
      it: 'Nairobi (Kenya)',
    },
    regionLabels: {
      vi: 'Đông Phi',
      en: 'East Africa',
      fr: 'Afrique de l’Est',
      es: 'África Oriental',
      it: 'Africa Orientale',
    },
    aliases: ['nairobi', 'kenya', 'kenia', 'africa', 'chau phi', 'châu phi', 'afrique', 'áfrica', 'eat'],
  },
];

const CURATED_PRESET_BY_TZ = new Map<string, CuratedTimezonePreset>(
  CURATED_TIMEZONE_PRESETS.map((preset) => [preset.timeZone, preset])
);

function getDefaultStorage(): TimezoneStorageLike | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage ?? null;
  } catch {
    return null;
  }
}

function isDisallowedAutoTimezone(tz: string): boolean {
  const trimmed = tz.trim();
  return (
    !trimmed ||
    trimmed === 'UTC' ||
    trimmed === 'Etc/UTC' ||
    trimmed === 'GMT' ||
    trimmed === 'Etc/GMT'
  );
}

function normalizeSupportedLang(lang?: string): SupportedLang {
  switch (lang) {
    case 'vi':
    case 'en':
    case 'fr':
    case 'es':
    case 'it':
      return lang;
    default:
      return 'en';
  }
}

function normalizeSearchToken(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .trim();
}

export function loadTimezonePreference(
  storage?: TimezoneStorageLike | null
): TimezonePreference {
  const targetStorage = storage === undefined ? getDefaultStorage() : storage;
  if (!targetStorage) return { mode: 'auto' };

  try {
    const raw = targetStorage.getItem(TIMEZONE_PREF_STORAGE_KEY);
    if (!raw) return { mode: 'auto' };
    const parsed = JSON.parse(raw) as { mode?: unknown; timeZone?: unknown } | null;
    if (!parsed || typeof parsed !== 'object') {
      return { mode: 'auto' };
    }
    if (parsed.mode === 'manual' && typeof parsed.timeZone === 'string') {
      const candidate = parsed.timeZone.trim();
      if (candidate && isValidIanaTimezone(candidate)) {
        return { mode: 'manual', timeZone: candidate };
      }
      return { mode: 'auto' };
    }
    return { mode: 'auto' };
  } catch {
    return { mode: 'auto' };
  }
}

export function saveTimezonePreference(
  pref: TimezonePreference,
  storage?: TimezoneStorageLike | null
): TimezonePreference {
  const normalized: TimezonePreference =
    pref.mode === 'manual' &&
    typeof pref.timeZone === 'string' &&
    isValidIanaTimezone(pref.timeZone.trim())
      ? { mode: 'manual', timeZone: pref.timeZone.trim() }
      : { mode: 'auto' };

  const targetStorage = storage === undefined ? getDefaultStorage() : storage;
  if (targetStorage) {
    try {
      targetStorage.setItem(TIMEZONE_PREF_STORAGE_KEY, JSON.stringify(normalized));
    } catch {
      // Ignore storage quota or privacy-mode errors
    }
  }
  return normalized;
}

export function resetTimezonePreference(
  storage?: TimezoneStorageLike | null
): TimezonePreference {
  const targetStorage = storage === undefined ? getDefaultStorage() : storage;
  if (targetStorage) {
    try {
      targetStorage.removeItem(TIMEZONE_PREF_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
  }
  return { mode: 'auto' };
}

export function resolveEffectiveTimezone(
  pref: TimezonePreference,
  deviceTz?: string
): ResolvedTimezoneState {
  const rawDevice = deviceTz === undefined ? detectDeviceTimezone() : deviceTz;
  const resolvedDeviceTz =
    typeof rawDevice === 'string' &&
    !isDisallowedAutoTimezone(rawDevice) &&
    isValidIanaTimezone(rawDevice.trim())
      ? rawDevice.trim()
      : DEFAULT_LITURGICAL_TIMEZONE;

  if (
    pref.mode === 'manual' &&
    typeof pref.timeZone === 'string' &&
    isValidIanaTimezone(pref.timeZone.trim())
  ) {
    return {
      mode: 'manual',
      timeZone: pref.timeZone.trim(),
      deviceTimeZone: resolvedDeviceTz,
      isAuto: false,
    };
  }

  return {
    mode: 'auto',
    timeZone: resolvedDeviceTz,
    deviceTimeZone: resolvedDeviceTz,
    isAuto: true,
  };
}

export function getTimezoneOffsetMinutes(tz: string, instant: Date = new Date()): number {
  const safeInstant =
    instant instanceof Date && !Number.isNaN(instant.getTime()) ? instant : new Date();
  const safeTz = isValidIanaTimezone(tz) ? tz : DEFAULT_LITURGICAL_TIMEZONE;

  const snap = getLocalClockSnapshot(safeInstant, safeTz);
  const localHour = Math.floor(snap.hourDecimal);
  const localMinute = Math.round((snap.hourDecimal - localHour) * 60);
  const localAsUtcMs = Date.UTC(
    snap.year,
    snap.month - 1,
    snap.day,
    localHour,
    localMinute,
    0
  );
  const utcMinuteAlignedMs = Date.UTC(
    safeInstant.getUTCFullYear(),
    safeInstant.getUTCMonth(),
    safeInstant.getUTCDate(),
    safeInstant.getUTCHours(),
    safeInstant.getUTCMinutes(),
    0
  );

  return Math.round((localAsUtcMs - utcMinuteAlignedMs) / 60000);
}

export function formatTimezoneOffsetLabel(tz: string, instant: Date = new Date()): string {
  const safeInstant =
    instant instanceof Date && !Number.isNaN(instant.getTime()) ? instant : new Date();
  const safeTz = isValidIanaTimezone(tz) ? tz : DEFAULT_LITURGICAL_TIMEZONE;

  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: safeTz,
      timeZoneName: 'longOffset',
    }).formatToParts(safeInstant);
    const tzPart = parts.find((p) => p.type === 'timeZoneName')?.value?.trim();
    if (tzPart) {
      if (tzPart === 'GMT' || tzPart === 'UTC') {
        return 'UTC+00:00';
      }
      const match = /^(?:GMT|UTC)([+-])(\d{1,2}):?(\d{2})?$/.exec(tzPart);
      if (match) {
        const sign = match[1];
        const hh = match[2].padStart(2, '0');
        const mm = (match[3] ?? '00').padStart(2, '0');
        return `UTC${sign}${hh}:${mm}`;
      }
    }
  } catch {
    // Fall through to deterministic calculation
  }

  const totalMinutes = getTimezoneOffsetMinutes(safeTz, safeInstant);
  const sign = totalMinutes >= 0 ? '+' : '-';
  const absMinutes = Math.abs(totalMinutes);
  const hh = String(Math.floor(absMinutes / 60)).padStart(2, '0');
  const mm = String(absMinutes % 60).padStart(2, '0');
  return `UTC${sign}${hh}:${mm}`;
}

function buildFallbackDisplayParts(timeZone: string): { label: string; region: string } {
  const segments = timeZone.split('/').map((s) => s.replace(/_/g, ' '));
  if (segments.length === 1) {
    return { label: segments[0], region: segments[0] };
  }
  const city = segments[segments.length - 1];
  const region = segments.slice(0, -1).join(' / ');
  return { label: city, region };
}

export function getTimezoneDisplayLabel(timeZone: string, lang: string = 'vi'): string {
  const normalizedLang = normalizeSupportedLang(lang);
  const canonicalLookup = timeZone === 'Asia/Saigon' ? 'Asia/Ho_Chi_Minh' : timeZone;
  const preset = CURATED_PRESET_BY_TZ.get(canonicalLookup);
  if (preset) {
    return preset.labels[normalizedLang];
  }
  return buildFallbackDisplayParts(timeZone).label;
}

function listSupportedIanaTimezones(): string[] {
  try {
    const intlWithSupported = Intl as typeof Intl & {
      supportedValuesOf?: (key: string) => string[];
    };
    if (typeof intlWithSupported.supportedValuesOf === 'function') {
      return intlWithSupported.supportedValuesOf('timeZone').filter((tz) => isValidIanaTimezone(tz));
    }
  } catch {
    // Fallback to curated list only
  }
  return [];
}

export function getAllSearchableTimezones(
  lang: string = 'vi',
  instant: Date = new Date()
): TimezoneOption[] {
  const normalizedLang = normalizeSupportedLang(lang);
  const seen = new Set<string>();
  const options: TimezoneOption[] = [];

  for (const preset of CURATED_TIMEZONE_PRESETS) {
    seen.add(preset.timeZone);
    options.push({
      timeZone: preset.timeZone,
      label: preset.labels[normalizedLang],
      region: preset.regionLabels[normalizedLang],
      offsetLabel: formatTimezoneOffsetLabel(preset.timeZone, instant),
      offsetMinutes: getTimezoneOffsetMinutes(preset.timeZone, instant),
      aliases: [...preset.aliases],
      isPreset: true,
    });
  }

  const supported = listSupportedIanaTimezones();
  for (const tz of supported) {
    if (seen.has(tz)) continue;
    seen.add(tz);
    const { label, region } = buildFallbackDisplayParts(tz);
    options.push({
      timeZone: tz,
      label,
      region,
      offsetLabel: formatTimezoneOffsetLabel(tz, instant),
      offsetMinutes: getTimezoneOffsetMinutes(tz, instant),
      aliases: [],
      isPreset: false,
    });
  }

  return options;
}

function buildOffsetSearchTokens(offsetLabel: string): string[] {
  const lower = offsetLabel.toLowerCase(); // e.g. "utc+07:00"
  const tokens = [lower];
  const match = /^utc([+-])(\d{2}):(\d{2})$/.exec(lower);
  if (match) {
    const sign = match[1];
    const hNum = Number(match[2]);
    const mm = match[3];
    tokens.push(`${sign}${match[2]}:${mm}`);
    tokens.push(`gmt${sign}${match[2]}:${mm}`);
    if (mm === '00') {
      tokens.push(`utc${sign}${hNum}`);
      tokens.push(`utc${sign}${match[2]}`);
      tokens.push(`gmt${sign}${hNum}`);
      tokens.push(`${sign}${hNum}`);
      tokens.push(`${sign}${match[2]}`);
    } else {
      tokens.push(`utc${sign}${hNum}:${mm}`);
      tokens.push(`gmt${sign}${hNum}:${mm}`);
      tokens.push(`${sign}${hNum}:${mm}`);
    }
  }
  return tokens;
}

export function searchTimezoneOptions(
  query: string,
  lang: string = 'vi',
  instant: Date = new Date()
): TimezoneOption[] {
  const all = getAllSearchableTimezones(lang, instant);
  const normalizedQuery = normalizeSearchToken(query);
  if (!normalizedQuery) return all;

  const queryTerms = normalizedQuery.split(/\s+/).filter(Boolean);
  if (queryTerms.length === 0) return all;

  const scored: Array<{ option: TimezoneOption; score: number }> = [];

  for (const option of all) {
    const normLabel = normalizeSearchToken(option.label);
    const normRegion = normalizeSearchToken(option.region);
    const normTz = normalizeSearchToken(option.timeZone);
    const normTzSpaced = normTz.replace(/[/_]/g, ' ');
    const normAliases = option.aliases.map(normalizeSearchToken);
    const offsetTokens = buildOffsetSearchTokens(option.offsetLabel);

    const searchableFields = [
      normLabel,
      normRegion,
      normTz,
      normTzSpaced,
      ...normAliases,
      ...offsetTokens,
    ];

    const matchesAllTerms = queryTerms.every((term) =>
      searchableFields.some((field) => field.includes(term))
    );
    if (!matchesAllTerms) continue;

    let score = option.isPreset ? 100 : 0;
    if (
      normTz === normalizedQuery ||
      normLabel === normalizedQuery ||
      normAliases.includes(normalizedQuery) ||
      offsetTokens.includes(normalizedQuery)
    ) {
      score += 500;
    } else if (
      normLabel.startsWith(normalizedQuery) ||
      normTz.startsWith(normalizedQuery) ||
      normAliases.some((alias) => alias.startsWith(normalizedQuery))
    ) {
      score += 250;
    } else if (
      normAliases.some((alias) => alias.includes(normalizedQuery)) ||
      normLabel.includes(normalizedQuery)
    ) {
      score += 120;
    }

    scored.push({ option, score });
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.option.label.localeCompare(b.option.label);
  });

  return scored.map((entry) => entry.option);
}
