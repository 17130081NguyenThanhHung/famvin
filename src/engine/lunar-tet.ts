/**
 * Authoritative Vietnamese Lunar Calendar (Âm Lịch Việt Nam, UTC+7 / Asia/Ho_Chi_Minh)
 * implementing Hồ Ngọc Đức's canonical astronomical Solar-to-Lunar algorithm together
 * with the verified 2015–2050 Vietnamese Tết Nguyên Đán table for the Proper Calendar
 * of Vietnam (HĐGMVN).
 */

export interface VietnameseTetYearInfo {
  tetDay1ISO: string; // YYYY-MM-DD (Mùng 1 Tết)
  canChiVi: string;
  zodiacEn: string;
}

export interface VietnameseLunarDate {
  day: number;
  month: number;
  year: number;
  isLeapMonth: boolean;
  canChiYearVi: string;
  labelVi: string;
  /** True on 29 Tết (in 29-day Chạp) or 30 Tết (in 30-day Chạp) — day before Mùng 1 Tết */
  isTetEve: boolean;
  /** True on 29/30 Tết, Mùng 1–3 Tết, or Rằm tháng 8 (Trung Thu) */
  isTraditionalDay: boolean;
}

export interface VietnameseLunarEventMatch {
  lunarDate: VietnameseLunarDate;
  eventKeys: string[];
  isTraditionalDay: boolean;
}

const HEAVENLY_STEMS_VI = ['Canh', 'Tân', 'Nhâm', 'Quý', 'Giáp', 'Ất', 'Bính', 'Đinh', 'Mậu', 'Kỷ'];
const EARTHLY_BRANCHES_VI = ['Thân', 'Dậu', 'Tuất', 'Hợi', 'Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi'];

export function getCanChiYearVi(lunarYear: number): string {
  const stem = HEAVENLY_STEMS_VI[((lunarYear % 10) + 10) % 10];
  const branch = EARTHLY_BRANCHES_VI[((lunarYear % 12) + 12) % 12];
  return `${stem} ${branch}`;
}

/**
 * Exact Vietnamese (UTC+7) Mùng 1 Tết Nguyên Đán dates from 2015 through 2050.
 * Note: 2030 uses Feb 2 (UTC+7 Vietnamese lunar calendar, whereas China UTC+8 is Feb 3).
 */
export const VIETNAMESE_TET_TABLE: Record<number, VietnameseTetYearInfo> = {
  2015: { tetDay1ISO: '2015-02-19', canChiVi: 'Ất Mùi', zodiacEn: 'Year of the Goat' },
  2016: { tetDay1ISO: '2016-02-08', canChiVi: 'Bính Thân', zodiacEn: 'Year of the Monkey' },
  2017: { tetDay1ISO: '2017-01-28', canChiVi: 'Đinh Dậu', zodiacEn: 'Year of the Rooster' },
  2018: { tetDay1ISO: '2018-02-16', canChiVi: 'Mậu Tuất', zodiacEn: 'Year of the Dog' },
  2019: { tetDay1ISO: '2019-02-05', canChiVi: 'Kỷ Hợi', zodiacEn: 'Year of the Pig' },
  2020: { tetDay1ISO: '2020-01-25', canChiVi: 'Canh Tý', zodiacEn: 'Year of the Rat' },
  2021: { tetDay1ISO: '2021-02-12', canChiVi: 'Tân Sửu', zodiacEn: 'Year of the Buffalo' },
  2022: { tetDay1ISO: '2022-02-01', canChiVi: 'Nhâm Dần', zodiacEn: 'Year of the Tiger' },
  2023: { tetDay1ISO: '2023-01-22', canChiVi: 'Quý Mão', zodiacEn: 'Year of the Cat' },
  2024: { tetDay1ISO: '2024-02-10', canChiVi: 'Giáp Thìn', zodiacEn: 'Year of the Dragon' },
  2025: { tetDay1ISO: '2025-01-29', canChiVi: 'Ất Tỵ', zodiacEn: 'Year of the Snake' },
  2026: { tetDay1ISO: '2026-02-17', canChiVi: 'Bính Ngọ', zodiacEn: 'Year of the Horse' },
  2027: { tetDay1ISO: '2027-02-06', canChiVi: 'Đinh Mùi', zodiacEn: 'Year of the Goat' },
  2028: { tetDay1ISO: '2028-01-26', canChiVi: 'Mậu Thân', zodiacEn: 'Year of the Monkey' },
  2029: { tetDay1ISO: '2029-02-13', canChiVi: 'Kỷ Dậu', zodiacEn: 'Year of the Rooster' },
  2030: { tetDay1ISO: '2030-02-02', canChiVi: 'Canh Tuất', zodiacEn: 'Year of the Dog' },
  2031: { tetDay1ISO: '2031-01-23', canChiVi: 'Tân Hợi', zodiacEn: 'Year of the Pig' },
  2032: { tetDay1ISO: '2032-02-11', canChiVi: 'Nhâm Tý', zodiacEn: 'Year of the Rat' },
  2033: { tetDay1ISO: '2033-01-31', canChiVi: 'Quý Sửu', zodiacEn: 'Year of the Buffalo' },
  2034: { tetDay1ISO: '2034-02-19', canChiVi: 'Giáp Dần', zodiacEn: 'Year of the Tiger' },
  2035: { tetDay1ISO: '2035-02-08', canChiVi: 'Ất Mão', zodiacEn: 'Year of the Cat' },
  2036: { tetDay1ISO: '2036-01-28', canChiVi: 'Bính Thìn', zodiacEn: 'Year of the Dragon' },
  2037: { tetDay1ISO: '2037-02-15', canChiVi: 'Đinh Tỵ', zodiacEn: 'Year of the Snake' },
  2038: { tetDay1ISO: '2038-02-04', canChiVi: 'Mậu Ngọ', zodiacEn: 'Year of the Horse' },
  2039: { tetDay1ISO: '2039-01-24', canChiVi: 'Kỷ Mùi', zodiacEn: 'Year of the Goat' },
  2040: { tetDay1ISO: '2040-02-12', canChiVi: 'Canh Thân', zodiacEn: 'Year of the Monkey' },
  2041: { tetDay1ISO: '2041-02-01', canChiVi: 'Tân Dậu', zodiacEn: 'Year of the Rooster' },
  2042: { tetDay1ISO: '2042-01-22', canChiVi: 'Nhâm Tuất', zodiacEn: 'Year of the Dog' },
  2043: { tetDay1ISO: '2043-02-10', canChiVi: 'Quý Hợi', zodiacEn: 'Year of the Pig' },
  2044: { tetDay1ISO: '2044-01-30', canChiVi: 'Giáp Tý', zodiacEn: 'Year of the Rat' },
  2045: { tetDay1ISO: '2045-02-17', canChiVi: 'Ất Sửu', zodiacEn: 'Year of the Buffalo' },
  2046: { tetDay1ISO: '2046-02-06', canChiVi: 'Bính Dần', zodiacEn: 'Year of the Tiger' },
  2047: { tetDay1ISO: '2047-01-26', canChiVi: 'Đinh Mão', zodiacEn: 'Year of the Cat' },
  2048: { tetDay1ISO: '2048-02-14', canChiVi: 'Mậu Thìn', zodiacEn: 'Year of the Dragon' },
  2049: { tetDay1ISO: '2049-02-02', canChiVi: 'Kỷ Tỵ', zodiacEn: 'Year of the Snake' },
  2050: { tetDay1ISO: '2050-01-23', canChiVi: 'Canh Ngọ', zodiacEn: 'Year of the Horse' },
};

// ---------------------------------------------------------------------------
// Astronomical Vietnamese Lunar Calendar (UTC+7 — Hồ Ngọc Đức algorithm)
// ---------------------------------------------------------------------------
const PI = Math.PI;
const VIETNAM_TIMEZONE_HOURS = 7;

function intFloor(d: number): number {
  return Math.floor(d);
}

/** Julian Day Number for a Gregorian calendar date */
function jdFromDate(dd: number, mm: number, yy: number): number {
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
    jd = dd + intFloor((153 * m + 2) / 5) + 365 * y + intFloor(y / 4) - 32083;
  }
  return jd;
}

/** Compute the k-th New Moon since 1900-01-01 as a Julian Day Number in local timezone (UTC+7) */
function getNewMoonDay(k: number, timeZone = VIETNAM_TIMEZONE_HOURS): number {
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
  C1 = C1 + 0.001 * Math.sin(dr * (2 * F - Mpr)) + 0.0005 * Math.sin(dr * (2 * Mpr + M));
  const deltat =
    T < -11
      ? 0.001 + 0.000839 * T + 0.0002261 * T2 - 0.00000845 * T3 - 0.000000081 * T * T3
      : -0.000278 + 0.000265 * T + 0.000262 * T2;
  const JdNew = Jd1 + C1 - deltat;
  return intFloor(JdNew + 0.5 + timeZone / 24);
}

/** Sun's longitude sector (0..11) at midnight local time for Julian Day Number `dayNumber` */
function getSunLongitudeSector(dayNumber: number, timeZone = VIETNAM_TIMEZONE_HOURS): number {
  const T = (dayNumber - 0.5 - timeZone / 24 - 2451545.0) / 36525;
  const T2 = T * T;
  const dr = PI / 180;
  const M = 357.5291 + 35999.0503 * T - 0.0001559 * T2 - 0.00000048 * T * T2;
  const L0 = 280.46645 + 36000.76983 * T + 0.0003032 * T2;
  let DL = (1.9146 - 0.004817 * T - 0.000014 * T2) * Math.sin(dr * M);
  DL = DL + (0.019993 - 0.000101 * T) * Math.sin(dr * 2 * M) + 0.00029 * Math.sin(dr * 3 * M);
  let L = (L0 + DL) * dr;
  L = L - PI * 2 * intFloor(L / (PI * 2));
  return intFloor((L / PI) * 6);
}

/** Find the start day of Lunar Month 11 (containing Winter Solstice) in Gregorian year `yy` */
function getLunarMonth11(yy: number, timeZone = VIETNAM_TIMEZONE_HOURS): number {
  const off = jdFromDate(31, 12, yy) - 2415021;
  const k = intFloor(off / 29.530588853);
  let nm = getNewMoonDay(k, timeZone);
  const sunLong = getSunLongitudeSector(nm, timeZone);
  if (sunLong >= 9) {
    nm = getNewMoonDay(k - 1, timeZone);
  }
  return nm;
}

/** Find the leap month offset following Lunar Month 11 starting at `a11` */
function getLeapMonthOffset(a11: number, timeZone = VIETNAM_TIMEZONE_HOURS): number {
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

function convertSolarToLunarRaw(
  dd: number,
  mm: number,
  yy: number,
  timeZone = VIETNAM_TIMEZONE_HOURS
): { day: number; month: number; year: number; isLeapMonth: boolean; jd: number } {
  const dayNumber = jdFromDate(dd, mm, yy);
  const k = intFloor((dayNumber - 2415021.076998695) / 29.530588853);
  let monthStart = getNewMoonDay(k + 1, timeZone);
  if (monthStart > dayNumber) {
    monthStart = getNewMoonDay(k, timeZone);
  }
  let a11 = getLunarMonth11(yy, timeZone);
  let b11 = a11;
  let lunarYear: number;
  if (a11 >= monthStart) {
    lunarYear = yy;
    a11 = getLunarMonth11(yy - 1, timeZone);
  } else {
    lunarYear = yy + 1;
    b11 = getLunarMonth11(yy + 1, timeZone);
  }
  const lunarDay = dayNumber - monthStart + 1;
  const diff = intFloor((monthStart - a11) / 29);
  let lunarLeap = false;
  let lunarMonth = diff + 11;
  if (b11 - a11 > 365) {
    const leapMonthDiff = getLeapMonthOffset(a11, timeZone);
    if (diff >= leapMonthDiff) {
      lunarMonth = diff + 10;
      if (diff === leapMonthDiff) {
        lunarLeap = true;
      }
    }
  }
  if (lunarMonth > 12) {
    lunarMonth -= 12;
  }
  if (lunarMonth >= 11 && diff < 4) {
    lunarYear -= 1;
  }
  return {
    day: lunarDay,
    month: lunarMonth,
    year: lunarYear,
    isLeapMonth: lunarLeap,
    jd: dayNumber,
  };
}

function isoToUtcMs(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function addDaysISO(iso: string, deltaDays: number): string {
  const dt = new Date(isoToUtcMs(iso) + deltaDays * 86_400_000);
  return dt.toISOString().slice(0, 10);
}

/**
 * Converts a civil Gregorian date (`YYYY-MM-DD`) to the Vietnamese Lunar Calendar
 * (`Asia/Ho_Chi_Minh`, UTC+7) with traditional liturgical day flags.
 */
export function solarToVietnameseLunar(localDateISO: string): VietnameseLunarDate {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(localDateISO.trim());
  if (!match) {
    return {
      day: 1,
      month: 1,
      year: 2027,
      isLeapMonth: false,
      canChiYearVi: getCanChiYearVi(2027),
      labelVi: '01/01 ÂL',
      isTetEve: false,
      isTraditionalDay: false,
    };
  }
  const yy = Number(match[1]);
  const mm = Number(match[2]);
  const dd = Number(match[3]);

  const raw = convertSolarToLunarRaw(dd, mm, yy, VIETNAM_TIMEZONE_HOURS);

  // Check if tomorrow is Mùng 1 Tết (determines both 29 Tết and 30 Tết cleanly)
  const tomorrowISO = addDaysISO(localDateISO, 1);
  const tY = Number(tomorrowISO.slice(0, 4));
  const tM = Number(tomorrowISO.slice(5, 7));
  const tD = Number(tomorrowISO.slice(8, 10));
  const tomorrowRaw = convertSolarToLunarRaw(tD, tM, tY, VIETNAM_TIMEZONE_HOURS);

  const isTetEve =
    (tomorrowRaw.month === 1 && tomorrowRaw.day === 1 && !tomorrowRaw.isLeapMonth) ||
    VIETNAMESE_TET_TABLE[tY]?.tetDay1ISO === tomorrowISO;

  const isTetDays = !raw.isLeapMonth && raw.month === 1 && raw.day >= 1 && raw.day <= 3;
  const isMidAutumn = !raw.isLeapMonth && raw.month === 8 && raw.day === 15;
  const isTraditionalDay = isTetEve || isTetDays || isMidAutumn;

  const ddStr = String(raw.day).padStart(2, '0');
  const mmStr = String(raw.month).padStart(2, '0');
  const leapSuffix = raw.isLeapMonth ? ' nhuận' : '';
  const labelVi = `${ddStr}/${mmStr}${leapSuffix} ÂL`;

  return {
    day: raw.day,
    month: raw.month,
    year: raw.year,
    isLeapMonth: raw.isLeapMonth,
    canChiYearVi: getCanChiYearVi(raw.year),
    labelVi,
    isTetEve,
    isTraditionalDay,
  };
}

/**
 * Returns 1, 2, or 3 if `localDateISO` falls on Mùng 1, Mùng 2, or Mùng 3 Tết Nguyên Đán,
 * along with Can Chi metadata; otherwise returns null.
 * Uses the verified 2015–2050 table first and falls back to the UTC+7 astronomical algorithm for any year.
 */
export function getVietnameseTetDay(
  localDateISO: string
): { dayNumber: 1 | 2 | 3; info: VietnameseTetYearInfo } | null {
  const year = Number(localDateISO.slice(0, 4));
  const entry = VIETNAMESE_TET_TABLE[year];
  if (entry) {
    const diffDays = Math.round((isoToUtcMs(localDateISO) - isoToUtcMs(entry.tetDay1ISO)) / 86_400_000);
    if (diffDays === 0) return { dayNumber: 1, info: entry };
    if (diffDays === 1) return { dayNumber: 2, info: entry };
    if (diffDays === 2) return { dayNumber: 3, info: entry };
    return null;
  }

  const lunar = solarToVietnameseLunar(localDateISO);
  if (!lunar.isLeapMonth && lunar.month === 1 && lunar.day >= 1 && lunar.day <= 3) {
    const tetDay1ISO = addDaysISO(localDateISO, -(lunar.day - 1));
    return {
      dayNumber: lunar.day as 1 | 2 | 3,
      info: {
        tetDay1ISO,
        canChiVi: lunar.canChiYearVi,
        zodiacEn: `Lunar Year ${lunar.year}`,
      },
    };
  }
  return null;
}

/**
 * Computes all Vietnamese Lunar-based liturgical & pastoral celebration keys for `localDateISO`:
 * - 29/30 Tết (day before Mùng 1 Tết): `TET_EVE_TAT_NIEN`, `TET_EVE_GIAO_THUA`
 * - Mùng 1–3 Tết (01/01–03/01 ÂL): `TET_DAY_1`, `TET_DAY_2`, `TET_DAY_3`
 * - Rằm tháng 8 (15/08 ÂL — Tết Trung Thu): `MID_AUTUMN_FESTIVAL`
 */
export function getVietnameseLunarLiturgicalEvents(
  localDateISO: string
): VietnameseLunarEventMatch {
  const lunarDate = solarToVietnameseLunar(localDateISO);
  const eventKeys: string[] = [];

  const tetMatch = getVietnameseTetDay(localDateISO);
  if (tetMatch) {
    eventKeys.push(`TET_DAY_${tetMatch.dayNumber}`);
  } else if (lunarDate.isTetEve) {
    eventKeys.push('TET_EVE_TAT_NIEN', 'TET_EVE_GIAO_THUA');
  }

  if (!lunarDate.isLeapMonth && lunarDate.month === 8 && lunarDate.day === 15) {
    eventKeys.push('MID_AUTUMN_FESTIVAL');
  }

  return {
    lunarDate,
    eventKeys,
    isTraditionalDay: eventKeys.length > 0,
  };
}
