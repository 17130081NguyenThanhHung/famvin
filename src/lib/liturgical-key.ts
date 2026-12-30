import type { LiturgicalHourType, LiturgicalSeasonCode } from '../types/liturgy';

export interface CanonicalLiturgicalKeyQuery {
  dateISO: string;
  celebrationSlug?: string;
  season: LiturgicalSeasonCode;
  seasonWeek: number;
  dayOfWeek: number; // 0 = Sunday .. 6 = Saturday
  sundayCycle: 'A' | 'B' | 'C';
  weekdayCycle: 'ODD' | 'EVEN';
  isFeastOrMemorial?: boolean;
  rankCode?: string;
}

export interface ExternalLiturgyFallbackParams {
  lang: string;
  dateISO: string;
  mode: 'MASS' | 'HOURS';
  hour?: LiturgicalHourType | 'EVENING_PRAYER';
}

const WEEKDAY_ABBR = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;

const SEASON_KEY_PREFIX: Record<LiturgicalSeasonCode, string> = {
  ADVENT: 'advent',
  CHRISTMAS: 'christmas',
  ORDINARY_1: 'ordinary',
  LENT: 'lent',
  TRIDUUM: 'triduum',
  EASTER: 'easter',
  ORDINARY_2: 'ordinary',
};

const KPV_HOUR_SLUG_MAP: Record<LiturgicalHourType | 'EVENING_PRAYER', string> = {
  OFFICE_OF_READINGS: 'office_of_readings',
  MORNING_PRAYER: 'lauds',
  MIDDAY_TERCE: 'terce',
  MIDDAY_SEXT: 'sext',
  MIDDAY_NONE: 'none',
  EVENING_PRAYER: 'vespers',
  EVENING_PRAYER_1: 'vespers',
  EVENING_PRAYER_2: 'vespers',
  NIGHT_PRAYER: 'compline',
};

const CHRISTMAS_OCTAVE_BY_MMDD: Record<string, string> = {
  '12-25': 'christmas-nativity',
  '12-26': 'christmas-octave-day-2',
  '12-27': 'christmas-octave-day-3',
  '12-28': 'christmas-octave-day-4',
  '12-29': 'christmas-octave-day-5',
  '12-30': 'christmas-octave-day-6',
  '12-31': 'christmas-octave-day-7',
  '01-01': 'solemnity-mary-mother-of-god',
};

/**
 * Computes a single reusable multi-year canonical liturgical key matching
 * static datasets in `public/data/mass-readings/{lang}.json` and
 * `public/data/liturgy-hours/{lang}.json`.
 */
export function buildCanonicalLiturgicalKey(query: CanonicalLiturgicalKeyQuery): string {
  const mmdd = /^\d{4}-\d{2}-\d{2}$/.test(query.dateISO) ? query.dateISO.slice(5, 10) : '';
  const slug = (query.celebrationSlug || '').trim().toLowerCase();
  const dow = Number.isInteger(query.dayOfWeek)
    ? ((query.dayOfWeek % 7) + 7) % 7
    : 0;
  const dayAbbr = WEEKDAY_ABBR[dow] ?? 'mon';
  const weekdayRoman: 'I' | 'II' = query.weekdayCycle === 'ODD' ? 'I' : 'II';
  const week = Math.max(1, Math.floor(query.seasonWeek || 1));
  const seasonPrefix = SEASON_KEY_PREFIX[query.season] ?? 'ordinary';
  const isSeasonalDefault = !slug || slug === 'seasonal-default';

  // 1. Canonical moveable Christmas-season Lord feasts (checked BEFORE MM-DD so Holy Family wins on Dec 27/30)
  if (slug === 'holy-family') {
    return 'holy-family';
  }
  if (slug === 'epiphany-of-the-lord' || slug === 'epiphany') {
    return 'epiphany-of-the-lord';
  }
  if (slug === 'baptism-of-the-lord' || slug === 'baptism') {
    return 'baptism-of-the-lord';
  }

  // 2. Canonical Nativity & Solemnity of Mary, Mother of God (by slug or fixed MM-DD)
  if (
    slug === 'nativity-of-the-lord' ||
    slug === 'christmas-nativity' ||
    slug === 'christmas' ||
    mmdd === '12-25'
  ) {
    return 'christmas-nativity';
  }
  if (
    slug === 'mary-mother-of-god' ||
    slug === 'solemnity-mary-mother-of-god' ||
    slug === 'solemnity-of-mary-mother-of-god' ||
    mmdd === '01-01'
  ) {
    return 'solemnity-mary-mother-of-god';
  }

  // 3. Remaining Christmas Octave fixed dates (Dec 26–31)
  if (mmdd && CHRISTMAS_OCTAVE_BY_MMDD[mmdd]) {
    return CHRISTMAS_OCTAVE_BY_MMDD[mmdd];
  }
  if (slug === 'st-stephen' || slug === 'saint-stephen') {
    return 'christmas-octave-day-2';
  }
  if (slug === 'holy-innocents') {
    return 'christmas-octave-day-4';
  }

  // 4. Late Advent privileged weekdays (Dec 17–24, excluding Advent Sundays)
  if (
    dow !== 0 &&
    mmdd >= '12-17' &&
    mmdd <= '12-24' &&
    (query.season === 'ADVENT' || isSeasonalDefault)
  ) {
    return `advent-dec-${mmdd.slice(3, 5)}`;
  }

  // 5. January 2 & Christmas Time weekdays before/after Epiphany
  if (mmdd === '01-02' && (query.season === 'CHRISTMAS' || slug === 'sts-basil-gregory' || isSeasonalDefault)) {
    return 'christmas-jan-02';
  }
  if (query.season === 'CHRISTMAS' && dow !== 0) {
    if (query.seasonWeek >= 2 && (isSeasonalDefault || !query.isFeastOrMemorial)) {
      return `christmas-after-epiphany-${dayAbbr}`;
    }
    if (isSeasonalDefault && mmdd.startsWith('01-')) {
      return `christmas-jan-${mmdd.slice(3, 5)}`;
    }
  }

  // 6. Named Solemnities & Feasts (outside seasonal defaults)
  if (!isSeasonalDefault) {
    const rankCode = (query.rankCode || '').toUpperCase();
    if (rankCode.includes('SOLEMNITY')) {
      return slug.startsWith('solemnity-') ? slug : `solemnity-${slug}`;
    }
    if (
      query.isFeastOrMemorial ||
      (rankCode.length > 0 && !rankCode.includes('WEEKDAY') && !rankCode.includes('SUNDAY'))
    ) {
      return slug;
    }
  }

  // 7. Sundays: {season}-{week}-sunday-{A|B|C}
  if (dow === 0) {
    return `${seasonPrefix}-${week}-sunday-${query.sundayCycle}`;
  }

  // 8. Ordinary Time weekdays: ordinary-w{week}-{mon..sat}-year-{I|II}
  if (seasonPrefix === 'ordinary') {
    return `ordinary-w${week}-${dayAbbr}-year-${weekdayRoman}`;
  }

  // 9. Other seasonal weekdays: {season}-w{week}-{mon..sat}
  return `${seasonPrefix}-w${week}-${dayAbbr}`;
}

/**
 * Builds an external liturgical reference URL (opening in a new browser tab, never iframe):
 * - Vietnamese (`vi`): kpv.vn Mass Readings or Liturgy of the Hours
 * - English / French / Spanish / Italian (`en | fr | es | it`): divineoffice.org
 */
export function buildExternalLiturgyFallbackUrl(params: ExternalLiturgyFallbackParams): string {
  const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(params.dateISO)
    ? params.dateISO
    : new Date().toISOString().slice(0, 10);

  if (params.lang === 'vi') {
    if (params.mode === 'MASS') {
      return `https://kpv.vn/liturgy/mass-readings?date=${safeDate}`;
    }
    const kpvHourSlug = params.hour ? (KPV_HOUR_SLUG_MAP[params.hour] ?? 'lauds') : 'lauds';
    return `https://kpv.vn/liturgy/hours?date=${safeDate}&hour=${kpvHourSlug}`;
  }

  return `https://divineoffice.org/?date=${safeDate.replace(/-/g, '')}`;
}
