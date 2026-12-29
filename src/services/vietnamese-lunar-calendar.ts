/**
 * Offline Astronomical Vietnamese Lunar Calendar (Âm Lịch Việt Nam)
 *
 * Pure TypeScript implementation of Hồ Ngọc Đức's astronomical algorithm
 * based on Jean Meeus ("Astronomical Algorithms", 1998) for New Moon (Sóc)
 * and Sun Longitude (Trung Khí) calculated at Vietnam Standard Time (UTC+7).
 *
 * Zero external API calls — 100% deterministic and offline.
 */

export interface VietnameseLunarDateResult {
  lunarDay: number;
  lunarMonth: number;
  lunarYear: number;
  isLeapMonth: boolean;
  canChiYear: string;
  formattedDateLine: string;
  formattedYearLine: string;
}

const PI = Math.PI;
const VIETNAM_TIMEZONE_HOURS = 7;

const HEAVENLY_STEMS = [
  'Giáp',
  'Ất',
  'Bính',
  'Đinh',
  'Mậu',
  'Kỷ',
  'Canh',
  'Tân',
  'Nhâm',
  'Quý',
] as const;

const EARTHLY_BRANCHES = [
  'Tý',
  'Sửu',
  'Dần',
  'Mão',
  'Thìn',
  'Tỵ',
  'Ngọ',
  'Mùi',
  'Thân',
  'Dậu',
  'Tuất',
  'Hợi',
] as const;

function intFloor(value: number): number {
  return Math.floor(value);
}

/**
 * Compute Julian Day Number (JDN) from Gregorian/Julian calendar date.
 */
export function jdFromDate(dd: number, mm: number, yy: number): number {
  const a = intFloor((14 - mm) / 12);
  const y = yy + 4800 - a;
  const m = mm + 12 * a - 3;
  let jd =
    dd +
    intFloor((153 * m + 2) / 5) +
    365 * y +
    intFloor(y / 4) -
    intFloor(y / 100) +
    intFloor(y / 400) -
    32045;
  if (jd < 2299161) {
    jd =
      dd +
      intFloor((153 * m + 2) / 5) +
      365 * y +
      intFloor(y / 4) -
      32083;
  }
  return jd;
}

/**
 * Compute the time of the k-th new moon after the new moon of 1/1/1900 13:52 UCT
 * (measured as the number of days since 1/1/4713 BC noon UCT).
 * Jean Meeus, "Astronomical Algorithms", Chapter 49.
 */
function newMoon(k: number): number {
  const T = k / 1236.85;
  const T2 = T * T;
  const T3 = T2 * T;
  const dr = PI / 180;

  let Jd1 = 2415020.75933 + 29.53058868 * k + 0.0001178 * T2 - 0.000000155 * T3;
  Jd1 += 0.00033 * Math.sin((166.56 + 132.87 * T - 0.009173 * T2) * dr);

  const M = 359.2242 + 29.10535608 * k - 0.0000333 * T2 - 0.00000347 * T3;
  const Mpr = 306.0253 + 385.81691806 * k + 0.0107306 * T2 + 0.00001236 * T3;
  const F = 21.2964 + 390.67050646 * k - 0.0016528 * T2 - 0.00000239 * T3;

  let C1 = (0.1734 - 0.000393 * T) * Math.sin(M * dr) + 0.0021 * Math.sin(2 * dr * M);
  C1 = C1 - 0.4068 * Math.sin(Mpr * dr) + 0.0161 * Math.sin(dr * 2 * Mpr);
  C1 -= 0.0004 * Math.sin(dr * 3 * Mpr);
  C1 = C1 + 0.0104 * Math.sin(dr * 2 * F) - 0.0051 * Math.sin(dr * (M + Mpr));
  C1 = C1 - 0.0074 * Math.sin(dr * (M - Mpr)) + 0.0004 * Math.sin(dr * (2 * F + M));
  C1 = C1 - 0.0004 * Math.sin(dr * (2 * F - M)) - 0.0006 * Math.sin(dr * (2 * F + Mpr));
  C1 = C1 + 0.0010 * Math.sin(dr * (2 * F - Mpr)) + 0.0005 * Math.sin(dr * (2 * Mpr + M));

  let deltat: number;
  if (T < -11) {
    deltat = 0.001 + 0.000839 * T + 0.0002261 * T2 - 0.00000845 * T3 - 0.000000081 * T * T3;
  } else {
    deltat = -0.000278 + 0.000265 * T + 0.000262 * T2;
  }

  return Jd1 + C1 - deltat;
}

/**
 * Compute the longitude of the sun at any Julian Day (in radians).
 * Jean Meeus, "Astronomical Algorithms", Chapter 25.
 */
function sunLongitude(jdn: number): number {
  const T = (jdn - 2451545.0) / 36525;
  const T2 = T * T;
  const dr = PI / 180;

  const M = 357.52910 + 35999.05030 * T - 0.0001559 * T2 - 0.00000048 * T * T2;
  const L0 = 280.46645 + 36000.76983 * T + 0.0003032 * T2;

  let DL = (1.914600 - 0.004817 * T - 0.000014 * T2) * Math.sin(dr * M);
  DL += (0.019993 - 0.000101 * T) * Math.sin(dr * 2 * M) + 0.000290 * Math.sin(dr * 3 * M);

  let L = (L0 + DL) * dr;
  L -= PI * 2 * intFloor(L / (PI * 2));
  return L;
}

/**
 * Compute sun position (0..11, corresponding to major solar terms / Trung Khí)
 * at midnight of the given local day in `timeZone`.
 */
function getSunLongitudeSector(dayNumber: number, timeZone: number): number {
  return intFloor((sunLongitude(dayNumber - 0.5 - timeZone / 24) / PI) * 6);
}

/**
 * Compute the local Julian Day Number of the k-th new moon (Sóc) in `timeZone`.
 */
function getNewMoonDay(k: number, timeZone: number): number {
  return intFloor(newMoon(k) + 0.5 + timeZone / 24);
}

/**
 * Find the local day that starts lunar month 11 (containing Winter Solstice) of year `yy`.
 */
function getLunarMonth11(yy: number, timeZone: number): number {
  const off = jdFromDate(31, 12, yy) - 2415021;
  const k = intFloor(off / 29.530588853);
  let nm = getNewMoonDay(k, timeZone);
  const sunLong = getSunLongitudeSector(nm, timeZone);
  if (sunLong >= 9) {
    nm = getNewMoonDay(k - 1, timeZone);
  }
  return nm;
}

/**
 * Find the index of the leap month after the month starting on local JDN `a11`.
 */
function getLeapMonthOffset(a11: number, timeZone: number): number {
  const k = intFloor((a11 - 2415021.076998695) / 29.530588853 + 0.5);
  let last = 0;
  let i = 1;
  let arc = getSunLongitudeSector(getNewMoonDay(k + i, timeZone), timeZone);
  do {
    last = arc;
    i++;
    arc = getSunLongitudeSector(getNewMoonDay(k + i, timeZone), timeZone);
  } while (arc !== last && i < 14);
  return i - 1;
}

/**
 * Compute the Vietnamese Sexagenary Cycle (Can Chi) name for a lunar year.
 */
export function getVietnameseCanChiYear(lunarYear: number): string {
  const stemIndex = (((lunarYear + 6) % 10) + 10) % 10;
  const branchIndex = (((lunarYear + 8) % 12) + 12) % 12;
  return `${HEAVENLY_STEMS[stemIndex]} ${EARTHLY_BRANCHES[branchIndex]}`;
}

/**
 * Convert a Gregorian solar date (day, month, year) to the Vietnamese Lunar Calendar (UTC+7).
 */
export function convertSolarToVietnameseLunar(
  day: number,
  month: number,
  year: number
): VietnameseLunarDateResult {
  const timeZone = VIETNAM_TIMEZONE_HOURS;
  const dayNumber = jdFromDate(day, month, year);
  const k = intFloor((dayNumber - 2415021.076998695) / 29.530588853);

  let monthStart = getNewMoonDay(k + 1, timeZone);
  if (monthStart > dayNumber) {
    monthStart = getNewMoonDay(k, timeZone);
  }

  let a11 = getLunarMonth11(year, timeZone);
  let b11 = a11;
  let lunarYear: number;

  if (a11 >= monthStart) {
    lunarYear = year;
    a11 = getLunarMonth11(year - 1, timeZone);
  } else {
    lunarYear = year + 1;
    b11 = getLunarMonth11(year + 1, timeZone);
  }

  const lunarDay = dayNumber - monthStart + 1;
  const diff = intFloor((monthStart - a11) / 29);
  let isLeapMonth = false;
  let lunarMonth = diff + 11;

  if (b11 - a11 > 365) {
    const leapMonthDiff = getLeapMonthOffset(a11, timeZone);
    if (diff >= leapMonthDiff) {
      lunarMonth = diff + 10;
      if (diff === leapMonthDiff) {
        isLeapMonth = true;
      }
    }
  }

  if (lunarMonth > 12) {
    lunarMonth -= 12;
  }
  if (lunarMonth >= 11 && diff < 4) {
    lunarYear -= 1;
  }

  const canChiYear = getVietnameseCanChiYear(lunarYear);
  const formattedDateLine = `${lunarDay} tháng ${lunarMonth}${isLeapMonth ? ' (nhuận)' : ''}`;
  const formattedYearLine = `Năm ${canChiYear}`;

  return {
    lunarDay,
    lunarMonth,
    lunarYear,
    isLeapMonth,
    canChiYear,
    formattedDateLine,
    formattedYearLine,
  };
}

/**
 * Convenience helper to convert a YYYY-MM-DD solar date string into Vietnamese Lunar date.
 */
export function convertIsoToVietnameseLunar(dateISO: string): VietnameseLunarDateResult | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateISO.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) {
    return null;
  }
  return convertSolarToVietnameseLunar(day, month, year);
}
