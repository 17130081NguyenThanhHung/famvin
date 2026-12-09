import type { CelebrationRecord } from '../types/liturgy';
import {
  addDaysUTC,
  calculateBaptismOfLordUTC,
  calculateEasterSundayUTC,
  calculateEpiphanyVietnamUTC,
  calculateFirstAdventSundayUTC,
  calculateHolyFamilyUTC,
  computeSeasonalContext,
  parseISODateUTC,
  toISODateUTC,
} from '../engine/easter-calendar';
import { VIETNAMESE_TET_TABLE } from '../engine/lunar-tet';
import { detectDeviceTimezone, getLocalClockSnapshot } from '../engine/timezone-clock';
import {
  normalizeSeasonLayerCode,
  PSALTER_WEEK_ROMAN,
  type SeasonalLayerCode,
} from './liturgical-slot-inheritance';

export type AdminSeasonFilterValue = 'ALL' | SeasonalLayerCode;

/**
 * Either 'ALL', a numeric season week ('1'..'34'), or a Psalter cycle week ('PSALTER_1'..'PSALTER_4')
 * when seasonFilter === 'ALL'.
 */
export type AdminWeekFilterValue = string;

export interface AdminWeekFilterOption {
  value: AdminWeekFilterValue;
  labelVi: string;
  mappedPsalterWeek?: 1 | 2 | 3 | 4;
  seasonWeekNumber?: number;
}

export interface CelebrationSeasonPlacement {
  season: SeasonalLayerCode;
  seasonWeek: number;
  psalterWeek: 1 | 2 | 3 | 4;
  resolvedDateISO?: string;
}

const SEASON_MAX_WEEKS: Record<SeasonalLayerCode, number> = {
  ADVENT: 4,
  CHRISTMAS: 2,
  LENT: 6,
  TRIDUUM: 1,
  EASTER: 8,
  ORDINARY: 34,
};

function getCurrentLocalYear(): number {
  return getLocalClockSnapshot(new Date(), detectDeviceTimezone()).year;
}

function getDaysInMonthUTC(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function mapSeasonWeekToPsalterWeek(weekNumber: number): 1 | 2 | 3 | 4 {
  const safe = Math.max(1, Math.floor(weekNumber));
  return (((safe - 1) % 4) + 1) as 1 | 2 | 3 | 4;
}

/**
 * Generates contextual week filter options based on the active Season filter.
 */
export function getWeekFilterOptionsForSeason(
  seasonFilter: AdminSeasonFilterValue
): AdminWeekFilterOption[] {
  if (seasonFilter === 'ALL') {
    return [
      { value: 'ALL', labelVi: 'Tất cả các tuần' },
      { value: 'PSALTER_1', labelVi: 'Tuần Thánh Vịnh I', mappedPsalterWeek: 1 },
      { value: 'PSALTER_2', labelVi: 'Tuần Thánh Vịnh II', mappedPsalterWeek: 2 },
      { value: 'PSALTER_3', labelVi: 'Tuần Thánh Vịnh III', mappedPsalterWeek: 3 },
      { value: 'PSALTER_4', labelVi: 'Tuần Thánh Vịnh IV', mappedPsalterWeek: 4 },
    ];
  }

  if (seasonFilter === 'TRIDUUM') {
    return [
      { value: 'ALL', labelVi: 'Toàn bộ Tam Nhật Vượt Qua' },
      {
        value: '1',
        labelVi: 'Tam Nhật (Thứ Năm – Thứ Bảy Tuần Thánh)',
        mappedPsalterWeek: 2,
        seasonWeekNumber: 1,
      },
    ];
  }

  const maxWeeks = SEASON_MAX_WEEKS[seasonFilter];
  const options: AdminWeekFilterOption[] = [
    { value: 'ALL', labelVi: 'Tất cả các tuần trong mùa' },
  ];

  for (let w = 1; w <= maxWeeks; w++) {
    const psalter = mapSeasonWeekToPsalterWeek(w);
    let labelVi = `Tuần ${w} (${PSALTER_WEEK_ROMAN[psalter]})`;

    if (seasonFilter === 'ADVENT') {
      labelVi = `Tuần ${PSALTER_WEEK_ROMAN[w as 1 | 2 | 3 | 4].replace('Tuần ', '')} Mùa Vọng`;
    } else if (seasonFilter === 'CHRISTMAS') {
      labelVi = w === 1 ? 'Tuần I Mùa Giáng Sinh (Bát Nhật)' : 'Tuần II Mùa Giáng Sinh (Hiển Linh)';
    } else if (seasonFilter === 'LENT') {
      labelVi =
        w === 6
          ? `Tuần Thánh (Tuần VI · ${PSALTER_WEEK_ROMAN[psalter]})`
          : `Tuần ${w} Mùa Chay (${PSALTER_WEEK_ROMAN[psalter]})`;
    } else if (seasonFilter === 'EASTER') {
      labelVi =
        w === 1
          ? 'Tuần I Phục Sinh (Tuần Bát Nhật)'
          : w === 8
            ? 'Tuần VIII Phục Sinh (Lễ Hiện Xuống)'
            : `Tuần ${w} Mùa Phục Sinh (${PSALTER_WEEK_ROMAN[psalter]})`;
    } else if (seasonFilter === 'ORDINARY') {
      labelVi = `Tuần ${w} Thường Niên (${PSALTER_WEEK_ROMAN[psalter]})`;
    }

    options.push({
      value: String(w),
      labelVi,
      mappedPsalterWeek: psalter,
      seasonWeekNumber: w,
    });
  }

  return options;
}

/**
 * Resolves the exact calendar date (YYYY-MM-DD) for a fixed or moveable celebration
 * in the given reference year, or null if no date formula applies.
 */
export function resolveCelebrationDateISOForYear(
  celebration: Pick<
    CelebrationRecord,
    'slug' | 'celebrationType' | 'fixedMonth' | 'fixedDay' | 'moveableFormula'
  >,
  referenceYear: number = getCurrentLocalYear()
): string | null {
  // 1. Fixed date celebration (clamping e.g. Feb 29 -> Feb 28 in non-leap years)
  if (
    typeof celebration.fixedMonth === 'number' &&
    typeof celebration.fixedDay === 'number' &&
    celebration.fixedMonth >= 1 &&
    celebration.fixedMonth <= 12 &&
    celebration.fixedDay >= 1 &&
    celebration.fixedDay <= 31
  ) {
    const safeDay = Math.min(
      celebration.fixedDay,
      getDaysInMonthUTC(referenceYear, celebration.fixedMonth)
    );
    const mm = String(celebration.fixedMonth).padStart(2, '0');
    const dd = String(safeDay).padStart(2, '0');
    return `${referenceYear}-${mm}-${dd}`;
  }

  // 2. Moveable celebration: exact EASTER±n offset formula (used by ROMAN_VIETNAM_CELEBRATIONS)
  const rawFormula = (celebration.moveableFormula || '').trim().toUpperCase();
  const slugUpper = (celebration.slug || '').trim().toUpperCase();
  const formula = rawFormula || slugUpper;
  const easter = calculateEasterSundayUTC(referenceYear);

  const easterOffsetMatch = /^EASTER([+-]\d+)$/.exec(rawFormula);
  if (easterOffsetMatch) {
    const offsetDays = Number(easterOffsetMatch[1]);
    if (Number.isFinite(offsetDays)) {
      return toISODateUTC(addDaysUTC(easter, offsetDays));
    }
  }

  // 3. Vietnamese Lunar New Year (Tết Nguyên Đán: Mùng 1, 2, 3)
  const tetMatch = /^TET_DAY_([123])$/.exec(rawFormula) || /TET_NGUYEN_DAN_MUNG_([123])/.exec(slugUpper);
  if (tetMatch) {
    const tetInfo = VIETNAMESE_TET_TABLE[referenceYear];
    if (tetInfo) {
      const dayOffset = Number(tetMatch[1]) - 1;
      return toISODateUTC(addDaysUTC(parseISODateUTC(tetInfo.tetDay1ISO), dayOffset));
    }
  }

  // 4. Canonical moveable anchors (Christmas cycle & Christ the King)
  if (/HOLY_FAMILY/.test(formula)) {
    return toISODateUTC(calculateHolyFamilyUTC(referenceYear));
  }
  if (/EPIPHANY/.test(formula)) {
    return toISODateUTC(calculateEpiphanyVietnamUTC(referenceYear));
  }
  if (/BAPTISM/.test(formula)) {
    return toISODateUTC(calculateBaptismOfLordUTC(referenceYear));
  }
  if (/CHRIST_THE_KING/.test(formula)) {
    return toISODateUTC(addDaysUTC(calculateFirstAdventSundayUTC(referenceYear), -7));
  }

  // 5. Named Easter-cycle fallbacks for custom CMS moveable formulas
  const offsetMap: Array<{ re: RegExp; daysFromEaster: number }> = [
    { re: /ASH_WEDNESDAY/, daysFromEaster: -46 },
    { re: /PALM_SUNDAY/, daysFromEaster: -7 },
    { re: /HOLY_THURSDAY|MAUNDY_THURSDAY/, daysFromEaster: -3 },
    { re: /GOOD_FRIDAY/, daysFromEaster: -2 },
    { re: /HOLY_SATURDAY/, daysFromEaster: -1 },
    { re: /EASTER_SUNDAY|PHUC_SINH/, daysFromEaster: 0 },
    { re: /DIVINE_MERCY/, daysFromEaster: 7 },
    { re: /ASCENSION/, daysFromEaster: 42 },
    { re: /PENTECOST/, daysFromEaster: 49 },
    { re: /MARY_MOTHER_OF_CHURCH/, daysFromEaster: 50 },
    { re: /TRINITY/, daysFromEaster: 56 },
    { re: /CORPUS_CHRISTI/, daysFromEaster: 63 },
    { re: /SACRED_HEART/, daysFromEaster: 68 },
    { re: /IMMACULATE_HEART/, daysFromEaster: 69 },
  ];

  for (const item of offsetMap) {
    if (item.re.test(formula) || item.re.test(slugUpper)) {
      return toISODateUTC(addDaysUTC(easter, item.daysFromEaster));
    }
  }

  return null;
}

/**
 * Resolves the liturgical Season, Season Week, and Psalter Week of a CelebrationRecord
 * for a given reference calendar year (defaults to current local timezone year).
 */
export function resolveCelebrationSeasonPlacement(
  celebration: Pick<
    CelebrationRecord,
    'slug' | 'celebrationType' | 'fixedMonth' | 'fixedDay' | 'moveableFormula'
  >,
  referenceYear: number = getCurrentLocalYear()
): CelebrationSeasonPlacement {
  const resolvedDateISO = resolveCelebrationDateISOForYear(celebration, referenceYear);
  if (resolvedDateISO) {
    const ctx = computeSeasonalContext(resolvedDateISO);
    return {
      season: normalizeSeasonLayerCode(ctx.season),
      seasonWeek: Math.max(1, ctx.seasonWeek),
      psalterWeek: ctx.psalterWeek,
      resolvedDateISO,
    };
  }

  const formula = (celebration.moveableFormula || celebration.slug || '').toUpperCase();
  if (/ADVENT/.test(formula)) {
    return { season: 'ADVENT', seasonWeek: 1, psalterWeek: 1 };
  }
  if (/LENT/.test(formula)) {
    return { season: 'LENT', seasonWeek: 1, psalterWeek: 1 };
  }
  if (/EASTER/.test(formula)) {
    return { season: 'EASTER', seasonWeek: 1, psalterWeek: 1 };
  }

  return { season: 'ORDINARY', seasonWeek: 1, psalterWeek: 1 };
}

/**
 * Checks whether a CelebrationRecord matches the Admin's Season & Week filters.
 */
export function matchesAdminSeasonWeekFilter(params: {
  celebration: CelebrationRecord;
  seasonFilter: AdminSeasonFilterValue;
  weekFilter: AdminWeekFilterValue;
  referenceYear?: number;
}): boolean {
  const { celebration, seasonFilter, weekFilter, referenceYear } = params;
  if (seasonFilter === 'ALL' && weekFilter === 'ALL') {
    return true;
  }

  const placement = resolveCelebrationSeasonPlacement(celebration, referenceYear);

  if (seasonFilter !== 'ALL' && placement.season !== seasonFilter) {
    return false;
  }

  if (weekFilter === 'ALL') {
    return true;
  }

  if (weekFilter.startsWith('PSALTER_')) {
    const targetPsalter = Number(weekFilter.replace('PSALTER_', ''));
    return placement.psalterWeek === targetPsalter;
  }

  const targetWeek = Number(weekFilter);
  if (Number.isFinite(targetWeek) && targetWeek >= 1) {
    return placement.seasonWeek === targetWeek;
  }

  return true;
}

/**
 * Extracts the target Psalter Week (1..4) implied by a selected weekFilter, if any.
 */
export function resolvePsalterWeekFromFilter(
  seasonFilter: AdminSeasonFilterValue,
  weekFilter: AdminWeekFilterValue
): 1 | 2 | 3 | 4 | null {
  if (weekFilter === 'ALL') return null;
  if (weekFilter.startsWith('PSALTER_')) {
    const num = Number(weekFilter.replace('PSALTER_', ''));
    return num >= 1 && num <= 4 ? (num as 1 | 2 | 3 | 4) : null;
  }
  const options = getWeekFilterOptionsForSeason(seasonFilter);
  const found = options.find((o) => o.value === weekFilter);
  return found?.mappedPsalterWeek ?? null;
}
