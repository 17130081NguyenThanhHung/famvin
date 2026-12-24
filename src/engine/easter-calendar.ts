import type { LiturgicalColor, LiturgicalSeasonCode } from '../types/liturgy';
import {
  getVietnameseLunarLiturgicalEvents,
  type VietnameseLunarDate,
} from './lunar-tet';

export interface SeasonalCalendarContext {
  localDateISO: string;
  liturgicalYear: number;
  sundayCycle: 'A' | 'B' | 'C';
  weekdayCycle: 'ODD' | 'EVEN';
  season: LiturgicalSeasonCode;
  seasonWeek: number;
  psalterWeek: 1 | 2 | 3 | 4;
  dayOfWeek: number;
  isSunday: boolean;
  alleluiaEnabled: boolean;
  seasonColor: LiturgicalColor;
  /** Primary moveable celebration key (Easter cycle, Epiphany, Baptism, Holy Family, Christ the King) */
  moveableFeastKey?: string;
  /** All matching moveable keys for this date (supports e.g. Ash Wednesday coinciding with Mùng 2 Tết in 2026) */
  moveableFeastKeys: string[];
  /** Canonical privilege flags per GNLYC Table of Liturgical Days */
  isLentWeekday: boolean;
  isPrivilegedAdventWeekday: boolean; // Dec 17 – Dec 24
  isChristmasOctaveWeekday: boolean; // Dec 29 – Dec 31
  isHolyWeek: boolean; // Palm Sunday – Holy Saturday
  isEasterOctave: boolean; // Easter Monday – Easter Saturday
  /** Sub-period of Christmas Time: Octave (Dec 25–31), Before Epiphany (Jan 2–7 < Epiphany), After Epiphany (T.2 SHL – T.7 SHL) */
  christmasSubPeriod?: 'OCTAVE' | 'BEFORE_EPIPHANY' | 'AFTER_EPIPHANY';
  /** Vietnamese Lunar Calendar date (Asia/Ho_Chi_Minh, UTC+7) */
  vietnameseLunarDate?: VietnameseLunarDate;
}

function makeUTCDate(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month - 1, day));
}

function getTodayMidnightUTC(): Date {
  const now = new Date();
  return makeUTCDate(now.getUTCFullYear(), now.getUTCMonth() + 1, now.getUTCDate());
}

export function addDaysUTC(date: Date, days: number): Date {
  const safeDate =
    date instanceof Date && !Number.isNaN(date.getTime()) ? date : getTodayMidnightUTC();
  const d = new Date(safeDate.getTime());
  d.setUTCDate(d.getUTCDate() + (Number.isFinite(days) ? days : 0));
  return d;
}

export function diffDaysUTC(a: Date, b: Date): number {
  return Math.round((a.getTime() - b.getTime()) / 86_400_000);
}

export function toISODateUTC(date: Date): string {
  const safeDate =
    date instanceof Date && !Number.isNaN(date.getTime()) ? date : getTodayMidnightUTC();
  return safeDate.toISOString().slice(0, 10);
}

export function parseISODateUTC(iso: string): Date {
  if (typeof iso !== 'string') return getTodayMidnightUTC();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!match) return getTodayMidnightUTC();
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  if (y < 1583 || y > 9999 || m < 1 || m > 12 || d < 1 || d > 31) {
    return getTodayMidnightUTC();
  }
  const parsed = makeUTCDate(y, m, d);
  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.getUTCFullYear() !== y ||
    parsed.getUTCMonth() + 1 !== m ||
    parsed.getUTCDate() !== d
  ) {
    return getTodayMidnightUTC();
  }
  return parsed;
}

/** Butcher-Meeus Gregorian Easter Sunday calculation */
export function calculateEasterSundayUTC(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return makeUTCDate(year, month, day);
}

/** First Sunday of Advent: Sunday nearest to November 30 (Nov 27 – Dec 3) */
export function calculateFirstAdventSundayUTC(year: number): Date {
  const nov30 = makeUTCDate(year, 11, 30);
  const dow = nov30.getUTCDay();
  const offset = dow <= 3 ? -dow : 7 - dow;
  return addDaysUTC(nov30, offset);
}

/**
 * Epiphany of the Lord (Vietnam HĐGMVN norm):
 * Celebrated on the Sunday occurring between January 2 and January 8 inclusive.
 */
export function calculateEpiphanyVietnamUTC(year: number): Date {
  for (let day = 2; day <= 8; day++) {
    const dt = makeUTCDate(year, 1, day);
    if (dt.getUTCDay() === 0) return dt;
  }
  return makeUTCDate(year, 1, 6);
}

/**
 * Baptism of the Lord (GNLYC #38 + Vietnam Epiphany-on-Sunday norm):
 * - Normally the Sunday after Epiphany.
 * - If Epiphany falls on January 7 or January 8, Baptism of the Lord is celebrated on the following Monday.
 */
export function calculateBaptismOfLordUTC(year: number): Date {
  const epiphany = calculateEpiphanyVietnamUTC(year);
  const epiphanyDay = epiphany.getUTCDate();
  if (epiphanyDay === 7 || epiphanyDay === 8) {
    return addDaysUTC(epiphany, 1);
  }
  return addDaysUTC(epiphany, 7);
}

/**
 * Feast of the Holy Family (GNLYC):
 * - Sunday within the Octave of Christmas (Dec 26 – Dec 31).
 * - If Christmas (Dec 25) falls on a Sunday, Holy Family is celebrated on Friday, December 30.
 */
export function calculateHolyFamilyUTC(year: number): Date {
  const christmas = makeUTCDate(year, 12, 25);
  if (christmas.getUTCDay() === 0) {
    return makeUTCDate(year, 12, 30);
  }
  const daysToSunday = 7 - christmas.getUTCDay();
  return addDaysUTC(christmas, daysToSunday);
}

/**
 * Canonical Liturgical Year Cycle (Năm Phụng Vụ A / B / C):
 * Always transitions on the First Sunday of Advent (late November / early December),
 * never waiting until January 1:
 *  - 2025-11-30 → 2026-11-28: Year A (liturgical year 2026)
 *  - 2026-11-29 → 2027-11-27: Year B (liturgical year 2027)
 *  - 2027-11-28 → 2028-12-02: Year C (liturgical year 2028)
 */
export function getLiturgicalYearCycle(dateInput: Date | string): 'A' | 'B' | 'C' {
  const date =
    typeof dateInput === 'string'
      ? parseISODateUTC(dateInput)
      : makeUTCDate(
          dateInput.getUTCFullYear(),
          dateInput.getUTCMonth() + 1,
          dateInput.getUTCDate()
        );
  const year = date.getUTCFullYear();
  const adventThisYear = calculateFirstAdventSundayUTC(year);
  const liturgicalYear = date >= adventThisYear ? year + 1 : year;
  const sundayCycleMap: Record<number, 'A' | 'B' | 'C'> = { 1: 'A', 2: 'B', 0: 'C' };
  return sundayCycleMap[((liturgicalYear % 3) + 3) % 3] ?? 'A';
}

export interface MoveableFeastsForYear {
  year: number;
  epiphany: string;
  baptismOfLord: string;
  ashWednesday: string;        // E - 46
  palmSunday: string;          // E - 7
  holyThursday: string;        // E - 3 (Triduum begins in the evening)
  goodFriday: string;          // E - 2
  holySaturday: string;        // E - 1
  easterSunday: string;        // E (Triduum ends after Evening Prayer II)
  easterOctaveStart: string;   // E
  easterOctaveEnd: string;     // E + 7 (2nd Sunday of Easter / Divine Mercy)
  ascension: string;           // E + 42 (Vietnam: 7th Sunday of Easter)
  pentecost: string;           // E + 49
  maryMotherOfChurch: string;  // E + 50 (Monday after Pentecost)
  mostHolyTrinity: string;     // E + 56
  corpusChristi: string;       // E + 63 (Vietnam: Sunday after Trinity)
  sacredHeart: string;         // E + 68 (Friday after Corpus Christi)
  immaculateHeart: string;     // E + 69 (Saturday after Sacred Heart)
  vietnameseMartyrsSunday: string; // Penultimate Sunday (Sunday before Christ the King, Vietnam Proper)
  christTheKing: string;       // Sunday before 1st Sunday of Advent
  firstSundayOfAdvent: string; // Sunday nearest Nov 30
  holyFamily: string;          // Sunday in Christmas Octave, or Fri Dec 30
}

/**
 * Computes all canonical moveable liturgical dates for a civil year from Easter Sunday (E),
 * applying Vietnam HĐGMVN norms (Ascension E + 42, Corpus Christi E + 63, Epiphany Sun Jan 2–8).
 */
export function calculateMoveableFeastsForYear(year: number): MoveableFeastsForYear {
  const easter = calculateEasterSundayUTC(year);
  const firstAdvent = calculateFirstAdventSundayUTC(year);
  return {
    year,
    epiphany: toISODateUTC(calculateEpiphanyVietnamUTC(year)),
    baptismOfLord: toISODateUTC(calculateBaptismOfLordUTC(year)),
    ashWednesday: toISODateUTC(addDaysUTC(easter, -46)),
    palmSunday: toISODateUTC(addDaysUTC(easter, -7)),
    holyThursday: toISODateUTC(addDaysUTC(easter, -3)),
    goodFriday: toISODateUTC(addDaysUTC(easter, -2)),
    holySaturday: toISODateUTC(addDaysUTC(easter, -1)),
    easterSunday: toISODateUTC(easter),
    easterOctaveStart: toISODateUTC(easter),
    easterOctaveEnd: toISODateUTC(addDaysUTC(easter, 7)),
    ascension: toISODateUTC(addDaysUTC(easter, 42)),
    pentecost: toISODateUTC(addDaysUTC(easter, 49)),
    maryMotherOfChurch: toISODateUTC(addDaysUTC(easter, 50)),
    mostHolyTrinity: toISODateUTC(addDaysUTC(easter, 56)),
    corpusChristi: toISODateUTC(addDaysUTC(easter, 63)),
    sacredHeart: toISODateUTC(addDaysUTC(easter, 68)),
    immaculateHeart: toISODateUTC(addDaysUTC(easter, 69)),
    vietnameseMartyrsSunday: toISODateUTC(addDaysUTC(firstAdvent, -14)),
    christTheKing: toISODateUTC(addDaysUTC(firstAdvent, -7)),
    firstSundayOfAdvent: toISODateUTC(firstAdvent),
    holyFamily: toISODateUTC(calculateHolyFamilyUTC(year)),
  };
}

export function computeSeasonalContext(localDateISO: string): SeasonalCalendarContext {
  const date = parseISODateUTC(localDateISO);
  const normalizedDateISO = toISODateUTC(date);
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + 1;
  const day = date.getUTCDate();
  const dayOfWeek = date.getUTCDay();
  const isSunday = dayOfWeek === 0;

  const adventThisYear = calculateFirstAdventSundayUTC(year);
  const christmasThisYear = makeUTCDate(year, 12, 25);

  const liturgicalYear = date >= adventThisYear ? year + 1 : year;
  const sundayCycle = getLiturgicalYearCycle(normalizedDateISO);
  const weekdayCycle = Math.abs(liturgicalYear) % 2 === 1 ? 'ODD' : 'EVEN';

  const easter = calculateEasterSundayUTC(year);
  const ashWednesday = addDaysUTC(easter, -46);
  const palmSunday = addDaysUTC(easter, -7);
  const holyThursday = addDaysUTC(easter, -3);
  const pentecost = addDaysUTC(easter, 49);
  const epiphany = calculateEpiphanyVietnamUTC(year);
  const baptismOfLord = calculateBaptismOfLordUTC(year);
  const holyFamily = calculateHolyFamilyUTC(year);
  const christKing = addDaysUTC(adventThisYear, -7);
  const vietnameseMartyrsSunday = addDaysUTC(adventThisYear, -14);

  let season: LiturgicalSeasonCode = 'ORDINARY_1';
  let seasonWeek = 1;
  let psalterWeek: 1 | 2 | 3 | 4 = 1;
  let seasonColor: LiturgicalColor = 'GREEN';

  if (date >= adventThisYear && date < christmasThisYear) {
    season = 'ADVENT';
    seasonWeek = Math.floor(diffDaysUTC(date, adventThisYear) / 7) + 1;
    psalterWeek = (((seasonWeek - 1) % 4) + 1) as 1 | 2 | 3 | 4;
    seasonColor = seasonWeek === 3 && isSunday ? 'ROSE' : 'VIOLET';
  } else if (date >= christmasThisYear || date <= baptismOfLord) {
    season = 'CHRISTMAS';
    // Canonical KPV & GILH Christmas Psalter cycle (reusable for all years):
    // - Do NOT reset Psalter Week on Dec 25; continue Week IV from Advent IV through Saturday after Christmas.
    // - Begin Week I on the Sunday in the Christmas Octave (Feast of the Holy Family),
    //   or on Jan 1 when Dec 25 falls on a Sunday (no Sunday between Dec 26–31).
    // - Begin Week II on Epiphany Sunday through the Feast of the Baptism of the Lord.
    if (date >= christmasThisYear) {
      const hasSundayInOctave = holyFamily.getUTCDay() === 0;
      psalterWeek = hasSundayInOctave && date >= holyFamily ? 1 : 4;
      seasonWeek = 1;
    } else {
      const isEpiphanyOrAfter = date >= epiphany;
      psalterWeek = isEpiphanyOrAfter ? 2 : 1;
      seasonWeek = date > epiphany ? 2 : 1;
    }
    seasonColor = 'WHITE';
  } else if (date > baptismOfLord && date < ashWednesday) {
    season = 'ORDINARY_1';
    // Ordinary Time Week 1 begins on the day after Baptism of the Lord.
    // Find the Sunday that anchors Week 1 (if Baptism is Sunday, that Sunday; if Monday, the day before).
    const week1Sunday =
      baptismOfLord.getUTCDay() === 0 ? baptismOfLord : addDaysUTC(baptismOfLord, -1);
    seasonWeek = Math.floor(diffDaysUTC(date, week1Sunday) / 7) + 1;
    psalterWeek = (((seasonWeek - 1) % 4) + 1) as 1 | 2 | 3 | 4;
    seasonColor = 'GREEN';
  } else if (date >= ashWednesday && date < holyThursday) {
    season = 'LENT';
    if (diffDaysUTC(date, ashWednesday) < 4) {
      seasonWeek = 0;
      psalterWeek = 4;
    } else {
      const lent1 = addDaysUTC(ashWednesday, 4);
      seasonWeek = Math.floor(diffDaysUTC(date, lent1) / 7) + 1;
      psalterWeek = (((seasonWeek - 1) % 4) + 1) as 1 | 2 | 3 | 4;
    }
    if (date.getTime() === palmSunday.getTime()) {
      seasonColor = 'RED';
    } else {
      seasonColor = seasonWeek === 4 && isSunday ? 'ROSE' : 'VIOLET';
    }
  } else if (date >= holyThursday && date < easter) {
    season = 'TRIDUUM';
    seasonWeek = 1;
    psalterWeek = 2;
    const offset = diffDaysUTC(date, easter);
    seasonColor = offset === -2 ? 'RED' : offset === -1 ? 'VIOLET' : 'WHITE';
  } else if (date >= easter && date <= pentecost) {
    season = 'EASTER';
    seasonWeek = Math.floor(diffDaysUTC(date, easter) / 7) + 1;
    psalterWeek = (((seasonWeek - 1) % 4) + 1) as 1 | 2 | 3 | 4;
    seasonColor = date.getTime() === pentecost.getTime() ? 'RED' : 'WHITE';
  } else {
    season = 'ORDINARY_2';
    const daysToChristKing = diffDaysUTC(christKing, date);
    const weeksBeforeChristKing = Math.ceil(daysToChristKing / 7);
    seasonWeek = Math.max(5, Math.min(34, 34 - weeksBeforeChristKing));
    if (isSunday && date.getTime() === christKing.getTime()) seasonWeek = 34;
    psalterWeek = (((seasonWeek - 1) % 4) + 1) as 1 | 2 | 3 | 4;
    seasonColor = date.getTime() === christKing.getTime() ? 'WHITE' : 'GREEN';
  }

  const easterOffset = diffDaysUTC(date, easter);
  const moveableFeastKeys: string[] = [];

  // Easter cycle moveable feasts (includes Vietnam transferred Ascension +42 and Corpus Christi +63)
  const EASTER_CYCLE_OFFSETS = new Set([
    -46, // Ash Wednesday
    -7,  // Palm Sunday
    -6,  // Monday of Holy Week
    -5,  // Tuesday of Holy Week
    -4,  // Wednesday of Holy Week
    -3,  // Holy Thursday
    -2,  // Good Friday
    -1,  // Holy Saturday
    0,   // Easter Sunday
    1, 2, 3, 4, 5, 6, // Easter Octave Mon-Sat
    7,   // Divine Mercy Sunday (2nd Sunday of Easter)
    42,  // Ascension of the Lord (Vietnam: 7th Sunday of Easter)
    49,  // Pentecost Sunday
    50,  // Blessed Virgin Mary, Mother of the Church
    56,  // Most Holy Trinity
    63,  // Most Holy Body and Blood of Christ (Corpus Christi — Vietnam Sunday)
    68,  // Most Sacred Heart of Jesus
    69,  // Immaculate Heart of Mary
  ]);

  if (EASTER_CYCLE_OFFSETS.has(easterOffset)) {
    moveableFeastKeys.push(`EASTER${easterOffset >= 0 ? '+' : ''}${easterOffset}`);
  }
  if (date.getTime() === epiphany.getTime()) {
    moveableFeastKeys.push('EPIPHANY');
  }
  if (date.getTime() === baptismOfLord.getTime()) {
    moveableFeastKeys.push('BAPTISM_OF_LORD');
  }
  if (date.getTime() === holyFamily.getTime()) {
    moveableFeastKeys.push('HOLY_FAMILY');
  }
  if (date.getTime() === vietnameseMartyrsSunday.getTime()) {
    moveableFeastKeys.push('VIETNAMESE_MARTYRS_SUNDAY');
  }
  if (date.getTime() === christKing.getTime()) {
    moveableFeastKeys.push('CHRIST_THE_KING');
  }

  // Vietnamese Lunar Calendar observances (29/30 Tết Tất Niên & Giao Thừa, Mùng 1–3 Tết, Rằm tháng 8 Trung Thu)
  let vietnameseLunarDate: VietnameseLunarDate | undefined;
  try {
    const lunarMatch = getVietnameseLunarLiturgicalEvents(normalizedDateISO);
    vietnameseLunarDate = lunarMatch.lunarDate;
    for (const key of lunarMatch.eventKeys) {
      moveableFeastKeys.push(key);
    }
  } catch {
    // Ignore lunar lookup errors so seasonal resolution remains resilient
  }

  const isHolyWeek = easterOffset >= -7 && easterOffset <= -1;
  const isEasterOctave = easterOffset >= 0 && easterOffset <= 7;
  const isLentWeekday =
    season === 'LENT' && !isSunday && easterOffset > -46 && easterOffset < -7;
  const isPrivilegedAdventWeekday =
    season === 'ADVENT' && !isSunday && month === 12 && day >= 17 && day <= 24;
  const isChristmasOctaveWeekday =
    season === 'CHRISTMAS' && !isSunday && month === 12 && day >= 29 && day <= 31;

  let christmasSubPeriod: SeasonalCalendarContext['christmasSubPeriod'];
  if (season === 'CHRISTMAS') {
    if (month === 12 && day >= 25) {
      christmasSubPeriod = 'OCTAVE';
    } else if (date > epiphany && date <= baptismOfLord) {
      christmasSubPeriod = 'AFTER_EPIPHANY';
    } else {
      christmasSubPeriod = 'BEFORE_EPIPHANY';
    }
  }

  return {
    localDateISO: normalizedDateISO,
    liturgicalYear,
    sundayCycle,
    weekdayCycle,
    season,
    seasonWeek,
    psalterWeek,
    dayOfWeek,
    isSunday,
    alleluiaEnabled: season !== 'LENT' && season !== 'TRIDUUM',
    seasonColor,
    moveableFeastKey: moveableFeastKeys[0],
    moveableFeastKeys,
    isLentWeekday,
    isPrivilegedAdventWeekday,
    isChristmasOctaveWeekday,
    isHolyWeek,
    isEasterOctave,
    christmasSubPeriod,
    vietnameseLunarDate,
  };
}
