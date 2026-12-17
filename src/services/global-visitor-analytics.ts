import {
  buildLocalDateKey,
  clampMetricCount,
  formatShortChartDate,
  isValidAnalyticsDateKey,
  type DailyAnalyticsRecord,
} from './admin-analytics';

export type AnalyticsRangeFilter = 7 | 14 | 30 | 'ALL';

export const LIVE_PRESENCE_WINDOW_MS = 5 * 60 * 1000; // 5 minutes
export const PRESENCE_HEARTBEAT_INTERVAL_MS = 2 * 60 * 1000; // 2 minutes (tab visible only)
export const PRESENCE_STALE_CLEANUP_MS = 15 * 60 * 1000; // 15 minutes
export const MAX_STORED_VISITORS = 400;

const LOCAL_VISITOR_PROFILE_KEY = 'vincentian_visitor_profile_v1';
const SESSION_CLOUD_PING_KEY = 'vincentian_cloud_session_ping_v1';

export interface LocalVisitorProfile {
  visitorId: string;
  visitorCode: string; // e.g. "V-84A2" (displayed with leading "#")
  countryCode: string; // ISO-2 uppercase e.g. "VN", "FR", "US", or "OTHER"
  timezone: string;
  lang: string; // normalized lowercase e.g. "vi", "en", "fr", "es"
  visits: number;
  firstSeenMs: number;
  lastSeenMs: number;
  cloudRegistered: boolean;
}

export interface DailyTrafficCount {
  users: number;
  sessions: number;
}

export interface GlobalAnalyticsSummaryDoc {
  allTimeUniqueVisitors: number;
  allTimeSessions: number;
  countryCounts: Record<string, number>;
  languageCounts: Record<string, number>;
  dailyTraffic: Record<string, DailyTrafficCount>;
  updatedAt?: string | null;
}

export interface PresenceEntry {
  lastSeenMs: number;
  country: string;
  lang: string;
}

export interface GlobalPresenceDoc {
  active: Record<string, PresenceEntry>;
  updatedAt?: string | null;
}

export interface AnonymizedVisitorEntry {
  code: string; // "V-84A2"
  country: string; // "VN"
  tz: string; // "Asia/Ho_Chi_Minh"
  lang: string; // "vi"
  visits: number;
  firstSeenMs: number;
  lastSeenMs: number;
}

export interface GlobalVisitorsDoc {
  entries: Record<string, AnonymizedVisitorEntry>;
  updatedAt?: string | null;
}

export interface GlobalAnalyticsBundle {
  summary: GlobalAnalyticsSummaryDoc | null;
  presence: GlobalPresenceDoc | null;
  visitors: GlobalVisitorsDoc | null;
}

export interface ReaderTrafficPoint {
  dateKey: string;
  shortLabel: string;
  activeUsers: number;
  readerSessions: number;
}

export interface EditorialActivityPoint {
  dateKey: string;
  shortLabel: string;
  dataEntries: number;
  publications: number;
}

export interface GlobalKpiSummary {
  liveOnlineCount: number;
  allTimeUniqueVisitors: number;
  allTimeSessions: number;
  todaySessions: number;
  distinctCountriesCount: number;
  topCountryCode: string | null;
  topLanguageCode: string | null;
  avgVisitsPerUser: number;
}

export interface CountryDistributionItem {
  countryCode: string;
  countryName: string;
  visitors: number;
  percent: number;
}

export interface LanguageDistributionItem {
  langCode: string;
  label: string;
  visitors: number;
  percent: number;
}

export type LoyaltySegmentKey = 'new_1' | 'regular_2_5' | 'loyal_gt_5';

export interface LoyaltySegmentItem {
  key: LoyaltySegmentKey;
  label: string;
  count: number;
  percent: number;
}

export type VisitorSortField = 'visits' | 'lastSeenMs' | 'firstSeenMs' | 'country' | 'lang' | 'code';

const VALID_VISITOR_CODE_RE = /^V-[A-Z0-9]{4,8}$/;
const VALID_COUNTRY_CODE_RE = /^[A-Z]{2,5}$/;
const VALID_LANG_CODE_RE = /^[a-z]{2,8}$/;

// Zero-API IANA Timezone -> ISO 3166-1 alpha-2 Country Code mapping
// Focused on worldwide Vincentian Family provinces & major diaspora communities.
const TIMEZONE_TO_COUNTRY: Record<string, string> = {
  // Vietnam & Southeast Asia
  'Asia/Ho_Chi_Minh': 'VN',
  'Asia/Saigon': 'VN',
  'Asia/Manila': 'PH',
  'Asia/Singapore': 'SG',
  'Asia/Bangkok': 'TH',
  'Asia/Jakarta': 'ID',
  'Asia/Makassar': 'ID',
  'Asia/Jayapura': 'ID',
  'Asia/Kuala_Lumpur': 'MY',
  'Asia/Phnom_Penh': 'KH',
  'Asia/Vientiane': 'LA',
  'Asia/Yangon': 'MM',
  'Asia/Rangoon': 'MM',
  // East & South Asia
  'Asia/Tokyo': 'JP',
  'Asia/Seoul': 'KR',
  'Asia/Taipei': 'TW',
  'Asia/Hong_Kong': 'HK',
  'Asia/Shanghai': 'CN',
  'Asia/Kolkata': 'IN',
  'Asia/Calcutta': 'IN',
  'Asia/Colombo': 'LK',
  'Asia/Beirut': 'LB',
  // Europe
  'Europe/Paris': 'FR',
  'Europe/Madrid': 'ES',
  'Atlantic/Canary': 'ES',
  'Europe/Rome': 'IT',
  'Europe/Vatican': 'IT',
  'Europe/London': 'GB',
  'Europe/Dublin': 'IE',
  'Europe/Warsaw': 'PL',
  'Europe/Berlin': 'DE',
  'Europe/Brussels': 'BE',
  'Europe/Zurich': 'CH',
  'Europe/Amsterdam': 'NL',
  'Europe/Lisbon': 'PT',
  'Europe/Vienna': 'AT',
  'Europe/Prague': 'CZ',
  'Europe/Bratislava': 'SK',
  'Europe/Ljubljana': 'SI',
  'Europe/Zagreb': 'HR',
  'Europe/Budapest': 'HU',
  'Europe/Kyiv': 'UA',
  'Europe/Kiev': 'UA',
  'Europe/Bucharest': 'RO',
  'Europe/Athens': 'GR',
  'Europe/Stockholm': 'SE',
  'Europe/Oslo': 'NO',
  'Europe/Copenhagen': 'DK',
  // Americas
  'America/New_York': 'US',
  'America/Chicago': 'US',
  'America/Denver': 'US',
  'America/Los_Angeles': 'US',
  'America/Phoenix': 'US',
  'America/Anchorage': 'US',
  'Pacific/Honolulu': 'US',
  'America/Detroit': 'US',
  'America/Indiana/Indianapolis': 'US',
  'America/Toronto': 'CA',
  'America/Vancouver': 'CA',
  'America/Montreal': 'CA',
  'America/Edmonton': 'CA',
  'America/Winnipeg': 'CA',
  'America/Halifax': 'CA',
  'America/Mexico_City': 'MX',
  'America/Monterrey': 'MX',
  'America/Tijuana': 'MX',
  'America/Cancun': 'MX',
  'America/Bogota': 'CO',
  'America/Lima': 'PE',
  'America/Santiago': 'CL',
  'America/Argentina/Buenos_Aires': 'AR',
  'America/Buenos_Aires': 'AR',
  'America/Sao_Paulo': 'BR',
  'America/Fortaleza': 'BR',
  'America/Recife': 'BR',
  'America/Manaus': 'BR',
  'America/Belem': 'BR',
  'America/Caracas': 'VE',
  'America/Guayaquil': 'EC',
  'America/La_Paz': 'BO',
  'America/Asuncion': 'PY',
  'America/Montevideo': 'UY',
  'America/Guatemala': 'GT',
  'America/Costa_Rica': 'CR',
  'America/Panama': 'PA',
  'America/Havana': 'CU',
  'America/Santo_Domingo': 'DO',
  'America/Port-au-Prince': 'HT',
  'America/Puerto_Rico': 'PR',
  // Oceania
  'Australia/Sydney': 'AU',
  'Australia/Melbourne': 'AU',
  'Australia/Brisbane': 'AU',
  'Australia/Perth': 'AU',
  'Australia/Adelaide': 'AU',
  'Australia/Hobart': 'AU',
  'Pacific/Auckland': 'NZ',
  // Africa
  'Africa/Addis_Ababa': 'ET',
  'Africa/Nairobi': 'KE',
  'Africa/Lagos': 'NG',
  'Africa/Johannesburg': 'ZA',
  'Africa/Cairo': 'EG',
  'Africa/Kinshasa': 'CD',
  'Africa/Lubumbashi': 'CD',
  'Africa/Douala': 'CM',
  'Africa/Abidjan': 'CI',
  'Africa/Dakar': 'SN',
  'Indian/Antananarivo': 'MG',
};

const COUNTRY_NAMES: Record<string, { vi: string; en: string; fr: string; es: string }> = {
  VN: { vi: 'Việt Nam', en: 'Vietnam', fr: 'Viêt Nam', es: 'Vietnam' },
  FR: { vi: 'Pháp', en: 'France', fr: 'France', es: 'Francia' },
  US: { vi: 'Hoa Kỳ', en: 'United States', fr: 'États-Unis', es: 'Estados Unidos' },
  ES: { vi: 'Tây Ban Nha', en: 'Spain', fr: 'Espagne', es: 'España' },
  PH: { vi: 'Philippines', en: 'Philippines', fr: 'Philippines', es: 'Filipinas' },
  IT: { vi: 'Ý', en: 'Italy', fr: 'Italie', es: 'Italia' },
  AU: { vi: 'Úc', en: 'Australia', fr: 'Australie', es: 'Australia' },
  CA: { vi: 'Canada', en: 'Canada', fr: 'Canada', es: 'Canadá' },
  GB: { vi: 'Vương quốc Anh', en: 'United Kingdom', fr: 'Royaume-Uni', es: 'Reino Unido' },
  IE: { vi: 'Ireland', en: 'Ireland', fr: 'Irlande', es: 'Irlanda' },
  PL: { vi: 'Ba Lan', en: 'Poland', fr: 'Pologne', es: 'Polonia' },
  DE: { vi: 'Đức', en: 'Germany', fr: 'Allemagne', es: 'Alemania' },
  BE: { vi: 'Bỉ', en: 'Belgium', fr: 'Belgique', es: 'Bélgica' },
  CH: { vi: 'Thụy Sĩ', en: 'Switzerland', fr: 'Suisse', es: 'Suiza' },
  NL: { vi: 'Hà Lan', en: 'Netherlands', fr: 'Pays-Bas', es: 'Países Bajos' },
  PT: { vi: 'Bồ Đào Nha', en: 'Portugal', fr: 'Portugal', es: 'Portugal' },
  BR: { vi: 'Brazil', en: 'Brazil', fr: 'Brésil', es: 'Brasil' },
  MX: { vi: 'Mexico', en: 'Mexico', fr: 'Mexique', es: 'México' },
  CO: { vi: 'Colombia', en: 'Colombia', fr: 'Colombie', es: 'Colombia' },
  AR: { vi: 'Argentina', en: 'Argentina', fr: 'Argentine', es: 'Argentina' },
  PE: { vi: 'Peru', en: 'Peru', fr: 'Pérou', es: 'Perú' },
  CL: { vi: 'Chile', en: 'Chile', fr: 'Chili', es: 'Chile' },
  IN: { vi: 'Ấn Độ', en: 'India', fr: 'Inde', es: 'India' },
  ID: { vi: 'Indonesia', en: 'Indonesia', fr: 'Indonésie', es: 'Indonesia' },
  JP: { vi: 'Nhật Bản', en: 'Japan', fr: 'Japon', es: 'Japón' },
  KR: { vi: 'Hàn Quốc', en: 'South Korea', fr: 'Corée du Sud', es: 'Corea del Sur' },
  SG: { vi: 'Singapore', en: 'Singapore', fr: 'Singapour', es: 'Singapur' },
  TH: { vi: 'Thái Lan', en: 'Thailand', fr: 'Thaïlande', es: 'Tailandia' },
  TW: { vi: 'Đài Loan', en: 'Taiwan', fr: 'Taïwan', es: 'Taiwán' },
  HK: { vi: 'Hồng Kông', en: 'Hong Kong', fr: 'Hong Kong', es: 'Hong Kong' },
  CN: { vi: 'Trung Quốc', en: 'China', fr: 'Chine', es: 'China' },
  MY: { vi: 'Malaysia', en: 'Malaysia', fr: 'Malaisie', es: 'Malasia' },
  NZ: { vi: 'New Zealand', en: 'New Zealand', fr: 'Nouvelle-Zélande', es: 'Nueva Zelanda' },
  ET: { vi: 'Ethiopia', en: 'Ethiopia', fr: 'Éthiopie', es: 'Etiopía' },
  KE: { vi: 'Kenya', en: 'Kenya', fr: 'Kenya', es: 'Kenia' },
  NG: { vi: 'Nigeria', en: 'Nigeria', fr: 'Nigeria', es: 'Nigeria' },
  ZA: { vi: 'Nam Phi', en: 'South Africa', fr: 'Afrique du Sud', es: 'Sudáfrica' },
  MG: { vi: 'Madagascar', en: 'Madagascar', fr: 'Madagascar', es: 'Madagascar' },
  CD: { vi: 'CHDC Congo', en: 'DR Congo', fr: 'RD Congo', es: 'RD Congo' },
  CM: { vi: 'Cameroon', en: 'Cameroon', fr: 'Cameroun', es: 'Camerún' },
  LB: { vi: 'Li-băng', en: 'Lebanon', fr: 'Liban', es: 'Líbano' },
  SI: { vi: 'Slovenia', en: 'Slovenia', fr: 'Slovénie', es: 'Eslovenia' },
  SK: { vi: 'Slovakia', en: 'Slovakia', fr: 'Slovaquie', es: 'Eslovaquia' },
  CZ: { vi: 'Séc', en: 'Czechia', fr: 'Tchéquie', es: 'Chequia' },
  UA: { vi: 'Ukraine', en: 'Ukraine', fr: 'Ukraine', es: 'Ucrania' },
  AT: { vi: 'Áo', en: 'Austria', fr: 'Autriche', es: 'Austria' },
  OTHER: { vi: 'Khác / Toàn cầu', en: 'Other / Global', fr: 'Autre / Mondial', es: 'Otro / Global' },
};

const LANGUAGE_LABELS: Record<string, { vi: string; en: string; fr: string; es: string }> = {
  vi: { vi: 'Tiếng Việt (VI)', en: 'Vietnamese (VI)', fr: 'Vietnamien (VI)', es: 'Vietnamita (VI)' },
  en: { vi: 'Tiếng Anh (EN)', en: 'English (EN)', fr: 'Anglais (EN)', es: 'Inglés (EN)' },
  fr: { vi: 'Tiếng Pháp (FR)', en: 'French (FR)', fr: 'Français (FR)', es: 'Francés (FR)' },
  es: { vi: 'Tiếng Tây Ban Nha (ES)', en: 'Spanish (ES)', fr: 'Espagnol (ES)', es: 'Español (ES)' },
  it: { vi: 'Tiếng Ý (IT)', en: 'Italian (IT)', fr: 'Italien (IT)', es: 'Italiano (IT)' },
  other: { vi: 'Ngôn ngữ khác', en: 'Other', fr: 'Autre', es: 'Otro' },
};

export function normalizeVisitorCode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().toUpperCase().replace(/^#/, '');
  return VALID_VISITOR_CODE_RE.test(cleaned) ? cleaned : null;
}

export function normalizeCountryCode(raw: unknown): string {
  if (typeof raw !== 'string') return 'OTHER';
  const cleaned = raw.trim().toUpperCase();
  if (VALID_COUNTRY_CODE_RE.test(cleaned) && (cleaned.length === 2 || cleaned === 'OTHER')) {
    return cleaned;
  }
  return 'OTHER';
}

export function normalizeAnalyticsLang(raw: unknown): string {
  if (typeof raw !== 'string') return 'vi';
  const primary = raw.trim().toLowerCase().split(/[-_]/)[0] ?? '';
  if (['vi', 'en', 'fr', 'es', 'it'].includes(primary)) {
    return primary;
  }
  if (VALID_LANG_CODE_RE.test(primary)) {
    return 'other';
  }
  return 'vi';
}

export function deriveVisitorCodeFromId(visitorId: string): string {
  // Deterministic FNV-1a 32-bit hash -> 4-char uppercase base36/hex-safe code (e.g. "V-84A2")
  let hash = 0x811c9dc5;
  for (let i = 0; i < visitorId.length; i += 1) {
    hash ^= visitorId.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  const hex = (hash >>> 0).toString(16).toUpperCase().padStart(8, '0');
  return `V-${hex.slice(0, 4)}`;
}

/**
 * Infers ISO-2 country code strictly client-side from browser IANA timezone
 * and navigator.language locale — ZERO external paid GeoIP APIs.
 */
export function detectCountryFromTimezoneAndLocale(
  timezone?: string | null,
  locale?: string | null
): string {
  const tz = typeof timezone === 'string' ? timezone.trim() : '';
  if (tz && TIMEZONE_TO_COUNTRY[tz]) {
    return TIMEZONE_TO_COUNTRY[tz];
  }
  // Prefix heuristics for common IANA regions
  if (tz.startsWith('America/Argentina/')) return 'AR';
  if (tz.startsWith('America/Indiana/') || tz.startsWith('America/Kentucky/') || tz.startsWith('US/')) {
    return 'US';
  }
  if (tz.startsWith('Australia/')) return 'AU';
  if (tz.startsWith('Canada/')) return 'CA';
  if (tz.startsWith('Brazil/')) return 'BR';

  // Fallback to locale region subtag (e.g., "vi-VN" -> "VN", "en-PH" -> "PH", "fr-CA" -> "CA")
  const loc = typeof locale === 'string' ? locale.trim() : '';
  if (loc) {
    const parts = loc.split(/[-_]/);
    if (parts.length >= 2) {
      const region = parts[parts.length - 1].toUpperCase();
      if (/^[A-Z]{2}$/.test(region)) {
        return region;
      }
    }
    const primary = parts[0]?.toLowerCase();
    if (primary === 'vi') return 'VN';
    if (primary === 'fr') return 'FR';
    if (primary === 'es') return 'ES';
    if (primary === 'it') return 'IT';
    if (primary === 'pl') return 'PL';
    if (primary === 'pt') return 'BR';
  }

  return 'OTHER';
}

export function getCountryDisplayName(countryCode: string, lang: string = 'vi'): string {
  const code = normalizeCountryCode(countryCode);
  const entry = COUNTRY_NAMES[code];
  const locKey = (['vi', 'en', 'fr', 'es'].includes(lang) ? lang : 'en') as 'vi' | 'en' | 'fr' | 'es';
  if (entry) return entry[locKey];
  return code;
}

export function getLanguageDisplayName(langCode: string, uiLang: string = 'vi'): string {
  const code = normalizeAnalyticsLang(langCode);
  const entry = LANGUAGE_LABELS[code] ?? LANGUAGE_LABELS.other;
  const locKey = (['vi', 'en', 'fr', 'es'].includes(uiLang) ? uiLang : 'en') as 'vi' | 'en' | 'fr' | 'es';
  return entry[locKey];
}

export function sanitizeSummaryDoc(raw: unknown): GlobalAnalyticsSummaryDoc | null {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as Record<string, unknown>;

  const countryCounts: Record<string, number> = {};
  if (data.countryCounts && typeof data.countryCounts === 'object') {
    for (const [k, v] of Object.entries(data.countryCounts as Record<string, unknown>)) {
      const code = normalizeCountryCode(k);
      const count = clampMetricCount(v);
      if (count > 0) {
        countryCounts[code] = (countryCounts[code] ?? 0) + count;
      }
    }
  }

  const languageCounts: Record<string, number> = {};
  if (data.languageCounts && typeof data.languageCounts === 'object') {
    for (const [k, v] of Object.entries(data.languageCounts as Record<string, unknown>)) {
      const code = normalizeAnalyticsLang(k);
      const count = clampMetricCount(v);
      if (count > 0) {
        languageCounts[code] = (languageCounts[code] ?? 0) + count;
      }
    }
  }

  const dailyTraffic: Record<string, DailyTrafficCount> = {};
  if (data.dailyTraffic && typeof data.dailyTraffic === 'object') {
    for (const [dateKey, v] of Object.entries(data.dailyTraffic as Record<string, unknown>)) {
      if (!isValidAnalyticsDateKey(dateKey) || !v || typeof v !== 'object') continue;
      const rec = v as Record<string, unknown>;
      const users = clampMetricCount(rec.users);
      const sessions = Math.max(clampMetricCount(rec.sessions), users);
      dailyTraffic[dateKey] = { users, sessions };
    }
  }

  const updatedAt = typeof data.updatedAt === 'string' ? data.updatedAt : null;

  return {
    allTimeUniqueVisitors: clampMetricCount(data.allTimeUniqueVisitors),
    allTimeSessions: clampMetricCount(data.allTimeSessions),
    countryCounts,
    languageCounts,
    dailyTraffic,
    updatedAt,
  };
}

export function sanitizePresenceDoc(raw: unknown): GlobalPresenceDoc | null {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as Record<string, unknown>;
  const active: Record<string, PresenceEntry> = {};

  if (data.active && typeof data.active === 'object') {
    for (const [k, v] of Object.entries(data.active as Record<string, unknown>)) {
      const code = normalizeVisitorCode(k);
      if (!code || !v || typeof v !== 'object') continue;
      const entry = v as Record<string, unknown>;
      const lastSeenMs = Number(entry.lastSeenMs);
      if (!Number.isFinite(lastSeenMs) || lastSeenMs <= 0) continue;
      active[code] = {
        lastSeenMs: Math.floor(lastSeenMs),
        country: normalizeCountryCode(entry.country),
        lang: normalizeAnalyticsLang(entry.lang),
      };
    }
  }

  return {
    active,
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : null,
  };
}

export function sanitizeVisitorsDoc(raw: unknown): GlobalVisitorsDoc | null {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as Record<string, unknown>;
  const entries: Record<string, AnonymizedVisitorEntry> = {};

  if (data.entries && typeof data.entries === 'object') {
    for (const [k, v] of Object.entries(data.entries as Record<string, unknown>)) {
      if (!v || typeof v !== 'object') continue;
      const rec = v as Record<string, unknown>;
      const code = normalizeVisitorCode(rec.code ?? k);
      if (!code) continue;
      const firstSeenMs = Number(rec.firstSeenMs);
      const lastSeenMs = Number(rec.lastSeenMs);
      if (!Number.isFinite(lastSeenMs) || lastSeenMs <= 0) continue;
      const safeFirst = Number.isFinite(firstSeenMs) && firstSeenMs > 0
        ? Math.min(Math.floor(firstSeenMs), Math.floor(lastSeenMs))
        : Math.floor(lastSeenMs);
      const tz = typeof rec.tz === 'string' && rec.tz.trim().length > 0
        ? rec.tz.trim().slice(0, 64)
        : 'UTC';
      entries[code] = {
        code,
        country: normalizeCountryCode(rec.country),
        tz,
        lang: normalizeAnalyticsLang(rec.lang),
        visits: Math.max(1, clampMetricCount(rec.visits)),
        firstSeenMs: safeFirst,
        lastSeenMs: Math.floor(lastSeenMs),
      };
    }
  }

  return {
    entries,
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : null,
  };
}

export function countLiveOnlineVisitors(
  presenceDoc: GlobalPresenceDoc | null,
  localVisitor: LocalVisitorProfile | null,
  nowMs: number = Date.now(),
  windowMs: number = LIVE_PRESENCE_WINDOW_MS
): number {
  const activeCodes = new Set<string>();
  if (presenceDoc?.active) {
    for (const [code, entry] of Object.entries(presenceDoc.active)) {
      if (nowMs - entry.lastSeenMs >= -60_000 && nowMs - entry.lastSeenMs <= windowMs) {
        activeCodes.add(code);
      }
    }
  }
  if (
    localVisitor &&
    nowMs - localVisitor.lastSeenMs >= -60_000 &&
    nowMs - localVisitor.lastSeenMs <= windowMs
  ) {
    activeCodes.add(localVisitor.visitorCode);
  }
  return activeCodes.size;
}

export function findStalePresenceKeys(
  activeMap: Record<string, PresenceEntry>,
  nowMs: number = Date.now(),
  ttlMs: number = PRESENCE_STALE_CLEANUP_MS
): string[] {
  const stale: string[] = [];
  for (const [code, entry] of Object.entries(activeMap)) {
    if (nowMs - entry.lastSeenMs > ttlMs) {
      stale.push(code);
    }
  }
  return stale;
}

export function selectVisitorKeysToPrune(
  entries: Record<string, AnonymizedVisitorEntry>,
  maxEntries: number = MAX_STORED_VISITORS
): string[] {
  const all = Object.values(entries);
  if (all.length <= maxEntries) return [];
  const sortedOldestFirst = [...all].sort((a, b) => a.lastSeenMs - b.lastSeenMs);
  return sortedOldestFirst.slice(0, all.length - maxEntries).map((e) => e.code);
}

/**
 * Merges Firestore `analytics/visitors` entries with the current device's local visitor profile
 * without double counting.
 */
export function mergeAnonymizedVisitors(
  visitorsDoc: GlobalVisitorsDoc | null,
  localVisitor: LocalVisitorProfile | null
): AnonymizedVisitorEntry[] {
  const byCode = new Map<string, AnonymizedVisitorEntry>();
  if (visitorsDoc?.entries) {
    for (const entry of Object.values(visitorsDoc.entries)) {
      byCode.set(entry.code, { ...entry });
    }
  }

  if (localVisitor) {
    const existing = byCode.get(localVisitor.visitorCode);
    if (existing) {
      byCode.set(localVisitor.visitorCode, {
        code: localVisitor.visitorCode,
        country: localVisitor.countryCode !== 'OTHER' ? localVisitor.countryCode : existing.country,
        tz: localVisitor.timezone || existing.tz,
        lang: localVisitor.lang || existing.lang,
        visits: Math.max(existing.visits, localVisitor.visits),
        firstSeenMs: Math.min(existing.firstSeenMs, localVisitor.firstSeenMs),
        lastSeenMs: Math.max(existing.lastSeenMs, localVisitor.lastSeenMs),
      });
    } else {
      byCode.set(localVisitor.visitorCode, {
        code: localVisitor.visitorCode,
        country: localVisitor.countryCode,
        tz: localVisitor.timezone,
        lang: localVisitor.lang,
        visits: Math.max(1, localVisitor.visits),
        firstSeenMs: localVisitor.firstSeenMs,
        lastSeenMs: localVisitor.lastSeenMs,
      });
    }
  }

  return Array.from(byCode.values());
}

/**
 * Builds chronological YYYY-MM-DD date keys for 7, 14, 30, or 'ALL' days.
 * For 'ALL', starts from the earliest known analytics date (bounded to 365 days max,
 * minimum 7 days for chart readability).
 */
export function buildAnalyticsDateKeysForRange(
  range: AnalyticsRangeFilter,
  localRecords: Record<string, DailyAnalyticsRecord>,
  cloudRecords: DailyAnalyticsRecord[],
  summaryDoc: GlobalAnalyticsSummaryDoc | null,
  endDate: Date = new Date()
): string[] {
  const todayBase = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate());
  const todayKey = buildLocalDateKey(todayBase);

  let spanDays: number;
  if (range !== 'ALL') {
    spanDays = range;
  } else {
    const allKeys: string[] = [];
    for (const k of Object.keys(localRecords)) {
      if (isValidAnalyticsDateKey(k)) allKeys.push(k);
    }
    for (const r of cloudRecords) {
      if (isValidAnalyticsDateKey(r.dateKey)) allKeys.push(r.dateKey);
    }
    if (summaryDoc?.dailyTraffic) {
      for (const k of Object.keys(summaryDoc.dailyTraffic)) {
        if (isValidAnalyticsDateKey(k)) allKeys.push(k);
      }
    }
    const validPast = allKeys.filter((k) => k <= todayKey).sort();
    if (validPast.length === 0) {
      spanDays = 14;
    } else {
      const [ey, em, ed] = validPast[0].split('-').map(Number);
      const earliestDate = new Date(ey, em - 1, ed);
      const diffDays = Math.round((todayBase.getTime() - earliestDate.getTime()) / (24 * 60 * 60 * 1000)) + 1;
      spanDays = Math.max(7, Math.min(365, diffDays));
    }
  }

  const keys: string[] = [];
  for (let offset = spanDays - 1; offset >= 0; offset -= 1) {
    const cursor = new Date(todayBase);
    cursor.setDate(todayBase.getDate() - offset);
    keys.push(buildLocalDateKey(cursor));
  }
  return keys;
}

/**
 * Chart 1 — Reader Traffic Series (Active Readers & Prayer Sessions), strictly separated
 * from CMS editorial metrics so high publication counts never flatten reader traffic.
 */
export function buildReaderTrafficSeries(
  dateKeys: string[],
  localRecords: Record<string, DailyAnalyticsRecord>,
  cloudRecords: DailyAnalyticsRecord[],
  summaryDoc: GlobalAnalyticsSummaryDoc | null,
  lang: string = 'vi'
): ReaderTrafficPoint[] {
  const cloudByDate = new Map<string, DailyAnalyticsRecord>();
  for (const r of cloudRecords) {
    if (isValidAnalyticsDateKey(r.dateKey)) {
      cloudByDate.set(r.dateKey, r);
    }
  }

  return dateKeys.map((dateKey) => {
    const local = localRecords[dateKey];
    const cloud = cloudByDate.get(dateKey);
    const summaryDay = summaryDoc?.dailyTraffic?.[dateKey];

    const activeUsers = Math.max(
      clampMetricCount(local?.activeUsers),
      clampMetricCount(cloud?.activeUsers),
      clampMetricCount(summaryDay?.users)
    );
    const readerSessions = Math.max(
      clampMetricCount(local?.readerSessions),
      clampMetricCount(cloud?.readerSessions),
      clampMetricCount(summaryDay?.sessions),
      activeUsers
    );

    return {
      dateKey,
      shortLabel: formatShortChartDate(dateKey, lang),
      activeUsers,
      readerSessions,
    };
  });
}

/**
 * Chart 2 — Editorial & CMS Publication Series (Data Entries & Cloud Publications),
 * with its own independent Y-axis scale.
 */
export function buildEditorialActivitySeries(
  dateKeys: string[],
  localRecords: Record<string, DailyAnalyticsRecord>,
  cloudRecords: DailyAnalyticsRecord[],
  lang: string = 'vi'
): EditorialActivityPoint[] {
  const cloudByDate = new Map<string, DailyAnalyticsRecord>();
  for (const r of cloudRecords) {
    if (isValidAnalyticsDateKey(r.dateKey)) {
      cloudByDate.set(r.dateKey, r);
    }
  }

  return dateKeys.map((dateKey) => {
    const local = localRecords[dateKey];
    const cloud = cloudByDate.get(dateKey);
    return {
      dateKey,
      shortLabel: formatShortChartDate(dateKey, lang),
      dataEntries: Math.max(
        clampMetricCount(local?.dataEntries),
        clampMetricCount(cloud?.dataEntries)
      ),
      publications: Math.max(
        clampMetricCount(local?.publications),
        clampMetricCount(cloud?.publications)
      ),
    };
  });
}

export function computeCountryDistribution(
  summaryDoc: GlobalAnalyticsSummaryDoc | null,
  mergedVisitors: AnonymizedVisitorEntry[],
  lang: string = 'vi'
): CountryDistributionItem[] {
  const counts: Record<string, number> = {};

  // Start from visitor-level counts
  const visitorCountryCounts: Record<string, number> = {};
  for (const v of mergedVisitors) {
    const cc = normalizeCountryCode(v.country);
    visitorCountryCounts[cc] = (visitorCountryCounts[cc] ?? 0) + 1;
  }

  // Merge with all-time summary countryCounts without double counting
  const allCodes = new Set<string>([
    ...Object.keys(visitorCountryCounts),
    ...Object.keys(summaryDoc?.countryCounts ?? {}),
  ]);

  for (const code of allCodes) {
    const fromVisitors = visitorCountryCounts[code] ?? 0;
    const fromSummary = clampMetricCount(summaryDoc?.countryCounts?.[code]);
    const merged = Math.max(fromVisitors, fromSummary);
    if (merged > 0) {
      counts[code] = merged;
    }
  }

  const total = Object.values(counts).reduce((sum, n) => sum + n, 0);
  if (total === 0) return [];

  return Object.entries(counts)
    .map(([countryCode, visitors]) => ({
      countryCode,
      countryName: getCountryDisplayName(countryCode, lang),
      visitors,
      percent: Math.round((visitors / total) * 1000) / 10,
    }))
    .sort((a, b) => b.visitors - a.visitors || a.countryCode.localeCompare(b.countryCode));
}

export function computeLanguageDistribution(
  summaryDoc: GlobalAnalyticsSummaryDoc | null,
  mergedVisitors: AnonymizedVisitorEntry[],
  uiLang: string = 'vi'
): LanguageDistributionItem[] {
  const visitorLangCounts: Record<string, number> = {};
  for (const v of mergedVisitors) {
    const lc = normalizeAnalyticsLang(v.lang);
    visitorLangCounts[lc] = (visitorLangCounts[lc] ?? 0) + 1;
  }

  const allLangs = new Set<string>([
    ...Object.keys(visitorLangCounts),
    ...Object.keys(summaryDoc?.languageCounts ?? {}),
  ]);

  const counts: Record<string, number> = {};
  for (const lc of allLangs) {
    const merged = Math.max(
      visitorLangCounts[lc] ?? 0,
      clampMetricCount(summaryDoc?.languageCounts?.[lc])
    );
    if (merged > 0) {
      counts[lc] = merged;
    }
  }

  const total = Object.values(counts).reduce((sum, n) => sum + n, 0);
  if (total === 0) return [];

  return Object.entries(counts)
    .map(([langCode, visitors]) => ({
      langCode,
      label: getLanguageDisplayName(langCode, uiLang),
      visitors,
      percent: Math.round((visitors / total) * 1000) / 10,
    }))
    .sort((a, b) => b.visitors - a.visitors || a.langCode.localeCompare(b.langCode));
}

const LOYALTY_LABELS: Record<LoyaltySegmentKey, { vi: string; en: string; fr: string; es: string }> = {
  new_1: {
    vi: 'Khách mới (1 lần)',
    en: 'New visitors (1 visit)',
    fr: 'Nouveaux (1 visite)',
    es: 'Nuevos (1 visita)',
  },
  regular_2_5: {
    vi: 'Đọc thường xuyên (2–5 lần)',
    en: 'Regular readers (2–5 visits)',
    fr: 'Réguliers (2–5 visites)',
    es: 'Frecuentes (2–5 visitas)',
  },
  loyal_gt_5: {
    vi: 'Trung thành (>5 lần)',
    en: 'Loyal community (>5 visits)',
    fr: 'Fidèles (>5 visites)',
    es: 'Fieles (>5 visitas)',
  },
};

export function computeLoyaltySegments(
  mergedVisitors: AnonymizedVisitorEntry[],
  lang: string = 'vi'
): LoyaltySegmentItem[] {
  let newCount = 0;
  let regularCount = 0;
  let loyalCount = 0;

  for (const v of mergedVisitors) {
    if (v.visits <= 1) {
      newCount += 1;
    } else if (v.visits <= 5) {
      regularCount += 1;
    } else {
      loyalCount += 1;
    }
  }

  const total = newCount + regularCount + loyalCount;
  const locKey = (['vi', 'en', 'fr', 'es'].includes(lang) ? lang : 'en') as 'vi' | 'en' | 'fr' | 'es';
  const pct = (count: number) => (total > 0 ? Math.round((count / total) * 1000) / 10 : 0);

  return [
    { key: 'new_1', label: LOYALTY_LABELS.new_1[locKey], count: newCount, percent: pct(newCount) },
    { key: 'regular_2_5', label: LOYALTY_LABELS.regular_2_5[locKey], count: regularCount, percent: pct(regularCount) },
    { key: 'loyal_gt_5', label: LOYALTY_LABELS.loyal_gt_5[locKey], count: loyalCount, percent: pct(loyalCount) },
  ];
}

export function computeGlobalKpis(params: {
  bundle: GlobalAnalyticsBundle;
  localVisitor: LocalVisitorProfile | null;
  localAnalyticsMap: Record<string, DailyAnalyticsRecord>;
  cloudAnalyticsRecords: DailyAnalyticsRecord[];
  lang?: string;
  nowMs?: number;
}): GlobalKpiSummary {
  const { bundle, localVisitor, localAnalyticsMap, cloudAnalyticsRecords, lang = 'vi', nowMs = Date.now() } = params;
  const mergedVisitors = mergeAnonymizedVisitors(bundle.visitors, localVisitor);
  const countries = computeCountryDistribution(bundle.summary, mergedVisitors, lang);
  const languages = computeLanguageDistribution(bundle.summary, mergedVisitors, lang);

  const liveOnlineCount = countLiveOnlineVisitors(bundle.presence, localVisitor, nowMs);

  const todayKey = buildLocalDateKey(new Date(nowMs));
  const cloudToday = cloudAnalyticsRecords.find((r) => r.dateKey === todayKey);
  const todaySessions = Math.max(
    clampMetricCount(localAnalyticsMap[todayKey]?.readerSessions),
    clampMetricCount(cloudToday?.readerSessions),
    clampMetricCount(bundle.summary?.dailyTraffic?.[todayKey]?.sessions)
  );

  // Sum daily sessions across all known days as a floor for allTimeSessions
  const allDateKeys = buildAnalyticsDateKeysForRange(
    'ALL',
    localAnalyticsMap,
    cloudAnalyticsRecords,
    bundle.summary,
    new Date(nowMs)
  );
  const allTraffic = buildReaderTrafficSeries(
    allDateKeys,
    localAnalyticsMap,
    cloudAnalyticsRecords,
    bundle.summary,
    lang
  );
  const sumDailySessions = allTraffic.reduce((acc, p) => acc + p.readerSessions, 0);
  const sumVisitorVisits = mergedVisitors.reduce((acc, v) => acc + v.visits, 0);

  const allTimeUniqueVisitors = Math.max(
    clampMetricCount(bundle.summary?.allTimeUniqueVisitors),
    mergedVisitors.length,
    localVisitor ? 1 : 0
  );

  const allTimeSessions = Math.max(
    clampMetricCount(bundle.summary?.allTimeSessions),
    sumDailySessions,
    sumVisitorVisits,
    todaySessions,
    allTimeUniqueVisitors
  );

  const namedCountries = countries.filter((c) => c.countryCode !== 'OTHER');
  const distinctCountriesCount = namedCountries.length > 0 ? namedCountries.length : countries.length;

  const avgVisitsPerUser =
    allTimeUniqueVisitors > 0
      ? Number((allTimeSessions / allTimeUniqueVisitors).toFixed(1))
      : 0;

  return {
    liveOnlineCount,
    allTimeUniqueVisitors,
    allTimeSessions,
    todaySessions,
    distinctCountriesCount,
    topCountryCode: countries[0]?.countryCode ?? null,
    topLanguageCode: languages[0]?.langCode ?? null,
    avgVisitsPerUser,
  };
}

export function filterAndSortVisitors(
  visitors: AnonymizedVisitorEntry[],
  options: {
    search?: string;
    sortBy?: VisitorSortField;
    sortDir?: 'asc' | 'desc';
    lang?: string;
  } = {}
): AnonymizedVisitorEntry[] {
  const { search = '', sortBy = 'visits', sortDir = 'desc', lang = 'vi' } = options;
  const q = search.trim().toLowerCase();

  const filtered = q
    ? visitors.filter((v) => {
        const countryName = getCountryDisplayName(v.country, lang).toLowerCase();
        return (
          `#${v.code}`.toLowerCase().includes(q) ||
          v.code.toLowerCase().includes(q) ||
          v.country.toLowerCase().includes(q) ||
          countryName.includes(q) ||
          v.tz.toLowerCase().includes(q) ||
          v.lang.toLowerCase().includes(q)
        );
      })
    : visitors;

  const mult = sortDir === 'asc' ? 1 : -1;
  return [...filtered].sort((a, b) => {
    if (sortBy === 'visits') {
      return (a.visits - b.visits) * mult || (b.lastSeenMs - a.lastSeenMs);
    }
    if (sortBy === 'lastSeenMs') {
      return (a.lastSeenMs - b.lastSeenMs) * mult;
    }
    if (sortBy === 'firstSeenMs') {
      return (a.firstSeenMs - b.firstSeenMs) * mult;
    }
    if (sortBy === 'country') {
      return a.country.localeCompare(b.country) * mult || (b.visits - a.visits);
    }
    if (sortBy === 'lang') {
      return a.lang.localeCompare(b.lang) * mult || (b.visits - a.visits);
    }
    return a.code.localeCompare(b.code) * mult;
  });
}

function generateAnonymousVisitorId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().replace(/-/g, '').slice(0, 16);
  }
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `${ts}${rand}`.slice(0, 16);
}

function detectBrowserTimezone(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return typeof tz === 'string' && tz.trim().length > 0 ? tz.trim().slice(0, 64) : 'UTC';
  } catch {
    return 'UTC';
  }
}

function detectBrowserLocale(): string {
  try {
    if (typeof navigator !== 'undefined') {
      return navigator.language || (Array.isArray(navigator.languages) ? navigator.languages[0] : '') || 'vi-VN';
    }
  } catch {
    // ignore
  }
  return 'vi-VN';
}

export function loadLocalVisitorProfile(): LocalVisitorProfile | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = window.localStorage.getItem(LOCAL_VISITOR_PROFILE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LocalVisitorProfile>;
    if (!parsed || typeof parsed.visitorId !== 'string' || !parsed.visitorId) return null;
    const visitorCode = normalizeVisitorCode(parsed.visitorCode) ?? deriveVisitorCodeFromId(parsed.visitorId);
    const now = Date.now();
    return {
      visitorId: parsed.visitorId,
      visitorCode,
      countryCode: normalizeCountryCode(parsed.countryCode),
      timezone: typeof parsed.timezone === 'string' && parsed.timezone ? parsed.timezone.slice(0, 64) : 'UTC',
      lang: normalizeAnalyticsLang(parsed.lang),
      visits: Math.max(1, clampMetricCount(parsed.visits)),
      firstSeenMs: Number.isFinite(parsed.firstSeenMs) && (parsed.firstSeenMs as number) > 0 ? Math.floor(parsed.firstSeenMs as number) : now,
      lastSeenMs: Number.isFinite(parsed.lastSeenMs) && (parsed.lastSeenMs as number) > 0 ? Math.floor(parsed.lastSeenMs as number) : now,
      cloudRegistered: Boolean(parsed.cloudRegistered),
    };
  } catch {
    return null;
  }
}

export function saveLocalVisitorProfile(profile: LocalVisitorProfile): LocalVisitorProfile {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(LOCAL_VISITOR_PROFILE_KEY, JSON.stringify(profile));
    } catch {
      // ignore quota / private mode errors
    }
  }
  return profile;
}

/**
 * Ensures the current browser has a persistent anonymous visitor profile in localStorage,
 * increments visit count at most once per browser session (sessionStorage guard),
 * and returns flags indicating whether Firestore summary should record a new session / unique visitor.
 */
export function ensureAndTouchLocalVisitorSession(
  preferredLang?: string,
  nowMs: number = Date.now()
): {
  profile: LocalVisitorProfile;
  shouldSyncSessionToCloud: boolean;
  isFirstEverCloudVisit: boolean;
  isNewDailyVisitor: boolean;
} {
  const tz = detectBrowserTimezone();
  const locale = detectBrowserLocale();
  const countryCode = detectCountryFromTimezoneAndLocale(tz, locale);
  const lang = normalizeAnalyticsLang(preferredLang || locale);
  const todayKey = buildLocalDateKey(new Date(nowMs));

  const existing = loadLocalVisitorProfile();
  let alreadyPingedThisSession = false;
  if (typeof window !== 'undefined' && window.sessionStorage) {
    try {
      alreadyPingedThisSession = window.sessionStorage.getItem(SESSION_CLOUD_PING_KEY) === todayKey;
    } catch {
      alreadyPingedThisSession = false;
    }
  }

  let profile: LocalVisitorProfile;
  let isNewDailyVisitor = false;

  if (!existing) {
    const visitorId = generateAnonymousVisitorId();
    profile = {
      visitorId,
      visitorCode: deriveVisitorCodeFromId(visitorId),
      countryCode,
      timezone: tz,
      lang,
      visits: 1,
      firstSeenMs: nowMs,
      lastSeenMs: nowMs,
      cloudRegistered: false,
    };
    isNewDailyVisitor = true;
  } else {
    const prevDateKey = buildLocalDateKey(new Date(existing.lastSeenMs));
    isNewDailyVisitor = prevDateKey !== todayKey;
    profile = {
      ...existing,
      countryCode: countryCode !== 'OTHER' ? countryCode : existing.countryCode,
      timezone: tz || existing.timezone,
      lang,
      visits: alreadyPingedThisSession ? existing.visits : existing.visits + 1,
      lastSeenMs: nowMs,
    };
  }

  saveLocalVisitorProfile(profile);

  const shouldSyncSessionToCloud = !alreadyPingedThisSession;
  const isFirstEverCloudVisit = !profile.cloudRegistered;

  return {
    profile,
    shouldSyncSessionToCloud,
    isFirstEverCloudVisit,
    isNewDailyVisitor,
  };
}

export function markVisitorSessionSyncedToCloud(
  profile: LocalVisitorProfile,
  dateKey: string = buildLocalDateKey()
): LocalVisitorProfile {
  const updated: LocalVisitorProfile = {
    ...profile,
    cloudRegistered: true,
    lastSeenMs: Date.now(),
  };
  saveLocalVisitorProfile(updated);
  if (typeof window !== 'undefined' && window.sessionStorage) {
    try {
      window.sessionStorage.setItem(SESSION_CLOUD_PING_KEY, dateKey);
    } catch {
      // ignore
    }
  }
  return updated;
}
