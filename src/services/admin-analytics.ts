export type AnalyticsRangeDays = 7 | 14 | 30;

export type AnalyticsEventKind = 'USER_ACTIVITY' | 'DATA_ENTRY' | 'PUBLICATION';

export interface DailyAnalyticsRecord {
  dateKey: string; // YYYY-MM-DD (local calendar date)
  activeUsers: number;
  readerSessions: number;
  dataEntries: number;
  publications: number;
  updatedAt?: string | null;
}

export interface AnalyticsChartPoint extends DailyAnalyticsRecord {
  shortLabel: string;
}

export interface AnalyticsSummaryStats {
  totalActiveUsers: number;
  totalReaderSessions: number;
  totalDataEntries: number;
  totalPublications: number;
  avgDailyActiveUsers: number;
  activeDaysCount: number;
  peakPublicationDay: { dateKey: string; count: number } | null;
  peakActivityDay: { dateKey: string; count: number } | null;
  activityDeltaPercent: number | null;
}

const VALID_DATE_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_METRIC_COUNT = 1_000_000;

const LOCAL_STORAGE_RECORDS_KEY = 'vincentian_admin_daily_analytics_v1';
const LOCAL_STORAGE_ACTIVE_DAY_KEY = 'vincentian_last_active_day_v1';
const SESSION_STORAGE_RECORDED_DAY_KEY = 'vincentian_session_recorded_day_v1';

export function isValidAnalyticsDateKey(value: unknown): value is string {
  if (typeof value !== 'string' || !VALID_DATE_KEY_RE.test(value)) {
    return false;
  }
  const [y, m, d] = value.split('-').map(Number);
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const check = new Date(Date.UTC(y, m - 1, d));
  return (
    check.getUTCFullYear() === y &&
    check.getUTCMonth() === m - 1 &&
    check.getUTCDate() === d
  );
}

export function clampMetricCount(value: unknown): number {
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Math.min(MAX_METRIC_COUNT, Math.floor(num));
}

export function buildLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function buildRecentDateKeys(
  days: AnalyticsRangeDays,
  endDate: Date = new Date()
): string[] {
  const base = new Date(endDate.getFullYear(), endDate.getMonth(), endDate.getDate());
  const keys: string[] = [];
  for (let offset = days - 1; offset >= 0; offset -= 1) {
    const cursor = new Date(base);
    cursor.setDate(base.getDate() - offset);
    keys.push(buildLocalDateKey(cursor));
  }
  return keys;
}

const MONTH_ABBR_BY_LANG: Record<string, readonly string[]> = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  fr: ['jan', 'fév', 'mar', 'avr', 'mai', 'jun', 'jul', 'aoû', 'sep', 'oct', 'nov', 'déc'],
  es: ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'],
  it: ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'],
};

export function formatShortChartDate(dateKey: string, lang: string = 'vi'): string {
  if (!isValidAnalyticsDateKey(dateKey)) return dateKey;
  const [, mm, dd] = dateKey.split('-');
  const monthIdx = Number(mm) - 1;
  const dayNum = Number(dd);
  if (lang === 'vi') {
    return `${dd}/${mm}`;
  }
  const abbrs = MONTH_ABBR_BY_LANG[lang] ?? MONTH_ABBR_BY_LANG.en;
  return `${abbrs[monthIdx] ?? mm} ${dayNum}`;
}

export function sanitizeDailyAnalyticsRecord(
  raw: Partial<DailyAnalyticsRecord> | null | undefined,
  fallbackDateKey?: string
): DailyAnalyticsRecord | null {
  const candidateKey = raw?.dateKey ?? fallbackDateKey;
  if (!isValidAnalyticsDateKey(candidateKey)) return null;
  return {
    dateKey: candidateKey,
    activeUsers: clampMetricCount(raw?.activeUsers),
    readerSessions: clampMetricCount(raw?.readerSessions),
    dataEntries: clampMetricCount(raw?.dataEntries),
    publications: clampMetricCount(raw?.publications),
    updatedAt: typeof raw?.updatedAt === 'string' ? raw.updatedAt : null,
  };
}

/**
 * Merges local device analytics records and Firestore cloud analytics records
 * over an ordered sequence of calendar dateKeys without double counting.
 * For each dateKey and metric, takes the highest known monotonic count across
 * local and cloud sources (while preserving zero for days with no recorded events).
 */
export function mergeDailyAnalyticsSeries(
  dateKeys: string[],
  localRecords: Record<string, DailyAnalyticsRecord>,
  cloudRecords: DailyAnalyticsRecord[],
  lang: string = 'vi'
): AnalyticsChartPoint[] {
  const cloudByDate = new Map<string, DailyAnalyticsRecord>();
  for (const rec of cloudRecords) {
    const clean = sanitizeDailyAnalyticsRecord(rec);
    if (clean) {
      cloudByDate.set(clean.dateKey, clean);
    }
  }

  return dateKeys.map((dateKey) => {
    const local = sanitizeDailyAnalyticsRecord(localRecords[dateKey], dateKey);
    const cloud = cloudByDate.get(dateKey) ?? null;

    const activeUsers = Math.max(local?.activeUsers ?? 0, cloud?.activeUsers ?? 0);
    const readerSessions = Math.max(
      local?.readerSessions ?? 0,
      cloud?.readerSessions ?? 0,
      activeUsers
    );
    const dataEntries = Math.max(local?.dataEntries ?? 0, cloud?.dataEntries ?? 0);
    const publications = Math.max(local?.publications ?? 0, cloud?.publications ?? 0);

    const updatedAt = cloud?.updatedAt ?? local?.updatedAt ?? null;

    return {
      dateKey,
      shortLabel: formatShortChartDate(dateKey, lang),
      activeUsers,
      readerSessions,
      dataEntries,
      publications,
      updatedAt,
    };
  });
}

/**
 * Summarizes totals, daily averages, peak days, and period-over-period growth
 * for the selected analytics series. Returns null for activityDeltaPercent when
 * the baseline half has 0 activity to avoid fabricated percentages.
 */
export function summarizeAnalyticsSeries(
  points: AnalyticsChartPoint[]
): AnalyticsSummaryStats {
  if (points.length === 0) {
    return {
      totalActiveUsers: 0,
      totalReaderSessions: 0,
      totalDataEntries: 0,
      totalPublications: 0,
      avgDailyActiveUsers: 0,
      activeDaysCount: 0,
      peakPublicationDay: null,
      peakActivityDay: null,
      activityDeltaPercent: null,
    };
  }

  let totalActiveUsers = 0;
  let totalReaderSessions = 0;
  let totalDataEntries = 0;
  let totalPublications = 0;
  let activeDaysCount = 0;
  let peakPublicationDay: { dateKey: string; count: number } | null = null;
  let peakActivityDay: { dateKey: string; count: number } | null = null;

  for (const pt of points) {
    totalActiveUsers += pt.activeUsers;
    totalReaderSessions += pt.readerSessions;
    totalDataEntries += pt.dataEntries;
    totalPublications += pt.publications;

    if (
      pt.activeUsers > 0 ||
      pt.readerSessions > 0 ||
      pt.dataEntries > 0 ||
      pt.publications > 0
    ) {
      activeDaysCount += 1;
    }

    if (
      pt.publications > 0 &&
      (!peakPublicationDay || pt.publications >= peakPublicationDay.count)
    ) {
      peakPublicationDay = { dateKey: pt.dateKey, count: pt.publications };
    }

    if (
      pt.activeUsers > 0 &&
      (!peakActivityDay || pt.activeUsers >= peakActivityDay.count)
    ) {
      peakActivityDay = { dateKey: pt.dateKey, count: pt.activeUsers };
    }
  }

  const avgDailyActiveUsers = Number((totalActiveUsers / points.length).toFixed(1));

  const splitIndex = Math.floor(points.length / 2);
  let activityDeltaPercent: number | null = null;
  if (splitIndex > 0) {
    const firstHalf = points.slice(0, splitIndex).reduce((sum, p) => sum + p.activeUsers, 0);
    const secondHalf = points.slice(splitIndex).reduce((sum, p) => sum + p.activeUsers, 0);
    if (firstHalf > 0) {
      activityDeltaPercent = Math.round(((secondHalf - firstHalf) / firstHalf) * 100);
    }
  }

  return {
    totalActiveUsers,
    totalReaderSessions,
    totalDataEntries,
    totalPublications,
    avgDailyActiveUsers,
    activeDaysCount,
    peakPublicationDay,
    peakActivityDay,
    activityDeltaPercent,
  };
}

/**
 * Pure reducer that applies a single analytics event to a date-indexed record map.
 */
export function applyAnalyticsEventToMap(
  currentMap: Record<string, DailyAnalyticsRecord>,
  event: {
    kind: AnalyticsEventKind;
    dateKey: string;
    incrementBy?: number;
    isNewDailyUser?: boolean;
    isNewSession?: boolean;
    nowIso?: string;
  }
): Record<string, DailyAnalyticsRecord> {
  if (!isValidAnalyticsDateKey(event.dateKey)) {
    return currentMap;
  }
  const inc = clampMetricCount(event.incrementBy ?? 1) || 1;
  const existing = sanitizeDailyAnalyticsRecord(currentMap[event.dateKey], event.dateKey) ?? {
    dateKey: event.dateKey,
    activeUsers: 0,
    readerSessions: 0,
    dataEntries: 0,
    publications: 0,
    updatedAt: null,
  };

  const next: DailyAnalyticsRecord = {
    ...existing,
    updatedAt: event.nowIso ?? new Date().toISOString(),
  };

  if (event.kind === 'USER_ACTIVITY') {
    if (event.isNewDailyUser) {
      next.activeUsers = clampMetricCount(next.activeUsers + inc);
    }
    if (event.isNewSession) {
      next.readerSessions = clampMetricCount(next.readerSessions + inc);
    }
    if (next.readerSessions < next.activeUsers) {
      next.readerSessions = next.activeUsers;
    }
  } else if (event.kind === 'DATA_ENTRY') {
    next.dataEntries = clampMetricCount(next.dataEntries + inc);
  } else if (event.kind === 'PUBLICATION') {
    next.publications = clampMetricCount(next.publications + inc);
  }

  return {
    ...currentMap,
    [event.dateKey]: next,
  };
}

/**
 * Prunes local analytics map to the most recent `maxDays` entries so storage stays compact.
 */
export function pruneAnalyticsMap(
  records: Record<string, DailyAnalyticsRecord>,
  maxDays: number = 90
): Record<string, DailyAnalyticsRecord> {
  const validKeys = Object.keys(records)
    .filter((k) => isValidAnalyticsDateKey(k))
    .sort()
    .slice(-Math.max(1, maxDays));
  const out: Record<string, DailyAnalyticsRecord> = {};
  for (const key of validKeys) {
    const clean = sanitizeDailyAnalyticsRecord(records[key], key);
    if (clean) out[key] = clean;
  }
  return out;
}

export function loadLocalAnalyticsMap(): Record<string, DailyAnalyticsRecord> {
  if (typeof window === 'undefined' || !window.localStorage) {
    return {};
  }
  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_RECORDS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, Partial<DailyAnalyticsRecord>>;
    if (!parsed || typeof parsed !== 'object') return {};
    const sanitized: Record<string, DailyAnalyticsRecord> = {};
    for (const [k, v] of Object.entries(parsed)) {
      const clean = sanitizeDailyAnalyticsRecord(v, k);
      if (clean) {
        sanitized[clean.dateKey] = clean;
      }
    }
    return pruneAnalyticsMap(sanitized);
  } catch {
    return {};
  }
}

export function saveLocalAnalyticsMap(
  records: Record<string, DailyAnalyticsRecord>
): Record<string, DailyAnalyticsRecord> {
  const pruned = pruneAnalyticsMap(records);
  if (typeof window === 'undefined' || !window.localStorage) {
    return pruned;
  }
  try {
    window.localStorage.setItem(LOCAL_STORAGE_RECORDS_KEY, JSON.stringify(pruned));
  } catch {
    // Ignore storage quota / private mode failures
  }
  return pruned;
}

export function recordLocalAnalyticsEvent(
  kind: AnalyticsEventKind,
  date: Date = new Date()
): {
  map: Record<string, DailyAnalyticsRecord>;
  todayRecord: DailyAnalyticsRecord;
} {
  const dateKey = buildLocalDateKey(date);
  const currentMap = loadLocalAnalyticsMap();

  let isNewDailyUser = false;
  let isNewSession = false;

  if (kind === 'USER_ACTIVITY') {
    if (typeof window !== 'undefined') {
      try {
        const lastActiveDay = window.localStorage?.getItem(LOCAL_STORAGE_ACTIVE_DAY_KEY);
        if (lastActiveDay !== dateKey) {
          isNewDailyUser = true;
          window.localStorage?.setItem(LOCAL_STORAGE_ACTIVE_DAY_KEY, dateKey);
        }
      } catch {
        isNewDailyUser = !currentMap[dateKey]?.activeUsers;
      }

      try {
        const recordedSessionDay = window.sessionStorage?.getItem(SESSION_STORAGE_RECORDED_DAY_KEY);
        if (recordedSessionDay !== dateKey) {
          isNewSession = true;
          window.sessionStorage?.setItem(SESSION_STORAGE_RECORDED_DAY_KEY, dateKey);
        }
      } catch {
        isNewSession = isNewDailyUser;
      }
    } else {
      isNewDailyUser = !currentMap[dateKey]?.activeUsers;
      isNewSession = true;
    }

    // Ensure today has at least 1 active user & session if storage was reset
    if (!currentMap[dateKey]?.activeUsers) {
      isNewDailyUser = true;
    }
    if (!currentMap[dateKey]?.readerSessions) {
      isNewSession = true;
    }
  }

  const nextMap = saveLocalAnalyticsMap(
    applyAnalyticsEventToMap(currentMap, {
      kind,
      dateKey,
      isNewDailyUser,
      isNewSession,
      nowIso: date.toISOString(),
    })
  );

  const todayRecord = nextMap[dateKey] ?? {
    dateKey,
    activeUsers: 0,
    readerSessions: 0,
    dataEntries: 0,
    publications: 0,
    updatedAt: date.toISOString(),
  };

  return { map: nextMap, todayRecord };
}
