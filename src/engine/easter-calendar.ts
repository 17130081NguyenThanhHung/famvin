import type { LiturgicalColor, LiturgicalSeasonCode } from '../types/liturgy';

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
  moveableFeastKey?: string;
}

function makeUTCDate(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month - 1, day));
}

export function addDaysUTC(date: Date, days: number): Date {
  const d = new Date(date.getTime());
  d.setUTCDate(d.getUTCDate() + days);
  return d;
}

function diffDaysUTC(a: Date, b: Date): number {
  return Math.round((a.getTime() - b.getTime()) / 86_400_000);
}

export function toISODateUTC(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function parseISODateUTC(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return makeUTCDate(y, m, d);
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

/** First Sunday of Advent: Sunday nearest to November 30 */
export function calculateFirstAdventSundayUTC(year: number): Date {
  const nov30 = makeUTCDate(year, 11, 30);
  const dow = nov30.getUTCDay();
  const offset = dow <= 3 ? -dow : 7 - dow;
  return addDaysUTC(nov30, offset);
}

/** Baptism of the Lord: Sunday after January 6 */
export function calculateBaptismOfLordUTC(year: number): Date {
  const jan6 = makeUTCDate(year, 1, 6);
  const dow = jan6.getUTCDay();
  const daysToSunday = dow === 0 ? 7 : 7 - dow;
  return addDaysUTC(jan6, daysToSunday);
}

export function computeSeasonalContext(localDateISO: string): SeasonalCalendarContext {
  const date = parseISODateUTC(localDateISO);
  const year = date.getUTCFullYear();
  const dayOfWeek = date.getUTCDay();
  const isSunday = dayOfWeek === 0;

  const adventThisYear = calculateFirstAdventSundayUTC(year);
  const christmasThisYear = makeUTCDate(year, 12, 25);

  const liturgicalYear = date >= adventThisYear ? year + 1 : year;
  const sundayCycleMap: Record<number, 'A' | 'B' | 'C'> = { 1: 'A', 2: 'B', 0: 'C' };
  const sundayCycle = sundayCycleMap[liturgicalYear % 3];
  const weekdayCycle = liturgicalYear % 2 === 1 ? 'ODD' : 'EVEN';

  const easter = calculateEasterSundayUTC(year);
  const ashWednesday = addDaysUTC(easter, -46);
  const holyThursday = addDaysUTC(easter, -3);
  const pentecost = addDaysUTC(easter, 49);
  const baptismOfLord = calculateBaptismOfLordUTC(year);
  const christKing = addDaysUTC(adventThisYear, -7);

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
    const refChristmas =
      date >= christmasThisYear ? christmasThisYear : makeUTCDate(year - 1, 12, 25);
    seasonWeek = Math.floor(diffDaysUTC(date, refChristmas) / 7) + 1;
    psalterWeek = (((seasonWeek - 1) % 4) + 1) as 1 | 2 | 3 | 4;
    seasonColor = 'WHITE';
  } else if (date > baptismOfLord && date < ashWednesday) {
    season = 'ORDINARY_1';
    const mondayAfterBaptism = addDaysUTC(baptismOfLord, 1);
    seasonWeek =
      date < mondayAfterBaptism
        ? 1
        : Math.floor(diffDaysUTC(date, mondayAfterBaptism) / 7) + 1;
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
    seasonColor = seasonWeek === 4 && isSunday ? 'ROSE' : 'VIOLET';
  } else if (date >= holyThursday && date < easter) {
    season = 'TRIDUUM';
    seasonWeek = 1;
    psalterWeek = 1;
    seasonColor = diffDaysUTC(date, easter) === -2 ? 'RED' : 'WHITE';
  } else if (date >= easter && date <= pentecost) {
    season = 'EASTER';
    seasonWeek = Math.floor(diffDaysUTC(date, easter) / 7) + 1;
    psalterWeek = (((seasonWeek - 1) % 4) + 1) as 1 | 2 | 3 | 4;
    seasonColor = date.getTime() === pentecost.getTime() ? 'RED' : 'WHITE';
  } else {
    season = 'ORDINARY_2';
    const daysToChristKing = diffDaysUTC(christKing, date);
    const weeksBeforeChristKing = Math.ceil(daysToChristKing / 7);
    seasonWeek = Math.max(6, Math.min(34, 34 - weeksBeforeChristKing));
    if (isSunday && date.getTime() === christKing.getTime()) seasonWeek = 34;
    psalterWeek = (((seasonWeek - 1) % 4) + 1) as 1 | 2 | 3 | 4;
    seasonColor = date.getTime() === christKing.getTime() ? 'WHITE' : 'GREEN';
  }

  const easterOffset = diffDaysUTC(date, easter);
  let moveableFeastKey: string | undefined;
  if ([0, -46, -7, -3, -2, -1, 39, 49, 56, 60, 68].includes(easterOffset)) {
    moveableFeastKey = `EASTER${easterOffset >= 0 ? '+' : ''}${easterOffset}`;
  } else if (date.getTime() === baptismOfLord.getTime()) {
    moveableFeastKey = 'BAPTISM_OF_LORD';
  } else if (date.getTime() === christKing.getTime()) {
    moveableFeastKey = 'CHRIST_THE_KING';
  }

  return {
    localDateISO,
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
    moveableFeastKey,
  };
}
