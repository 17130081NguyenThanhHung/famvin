import type { CelebrationRecord } from '../types/liturgy';
import {
  calculateEasterSundayUTC,
  computeSeasonalContext,
  toISODateUTC,
  addDaysUTC,
} from '../engine/easter-calendar';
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
}

const SEASON_MAX_WEEKS: Record<SeasonalLayerCode, number> = {
  ADVENT: 4,
  CHRISTMAS: 2,
  LENT: 6,
  TRIDUUM: 1,
  EASTER: 8,
  ORDINARY: 34,
};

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
 * Resolves the liturgical Season, Season Week, and Psalter Week of a CelebrationRecord
 * for a given reference calendar year (defaults to current year).
 */
export function resolveCelebrationSeasonPlacement(
  celebration: Pick<
    CelebrationRecord,
    'slug' | 'celebrationType' | 'fixedMonth' | 'fixedDay' | 'moveableFormula'
  >,
  referenceYear: number = new Date().getUTCFullYear()
): CelebrationSeasonPlacement {
  // 1. Fixed date celebration -> compute exact liturgical context for that calendar date
  if (
    typeof celebration.fixedMonth === 'number' &&
    typeof celebration.fixedDay === 'number' &&
    celebration.fixedMonth >= 1 &&
    celebration.fixedMonth <= 12 &&
    celebration.fixedDay >= 1 &&
    celebration.fixedDay <= 31
  ) {
    const mm = String(celebration.fixedMonth).padStart(2, '0');
    const dd = String(celebration.fixedDay).padStart(2, '0');
    const ctx = computeSeasonalContext(`${referenceYear}-${mm}-${dd}`);
    return {
      season: normalizeSeasonLayerCode(ctx.season),
      seasonWeek: Math.max(1, ctx.seasonWeek),
      psalterWeek: ctx.psalterWeek,
    };
  }

  // 2. Moveable celebration -> map formula/slug relative to Easter or fixed liturgical anchors
  const formula = (celebration.moveableFormula || celebration.slug || '').toUpperCase();
  const easter = calculateEasterSundayUTC(referenceYear);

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
    if (item.re.test(formula)) {
      const targetISO = toISODateUTC(addDaysUTC(easter, item.daysFromEaster));
      const ctx = computeSeasonalContext(targetISO);
      return {
        season: normalizeSeasonLayerCode(ctx.season),
        seasonWeek: Math.max(1, ctx.seasonWeek),
        psalterWeek: ctx.psalterWeek,
      };
    }
  }

  if (/HOLY_FAMILY|EPIPHANY|BAPTISM/.test(formula)) {
    const iso = /HOLY_FAMILY/.test(formula)
      ? `${referenceYear}-12-28`
      : /EPIPHANY/.test(formula)
        ? `${referenceYear}-01-06`
        : `${referenceYear}-01-11`;
    const ctx = computeSeasonalContext(iso);
    return {
      season: normalizeSeasonLayerCode(ctx.season),
      seasonWeek: Math.max(1, ctx.seasonWeek),
      psalterWeek: ctx.psalterWeek,
    };
  }

  if (/CHRIST_THE_KING/.test(formula)) {
    return { season: 'ORDINARY', seasonWeek: 34, psalterWeek: 2 };
  }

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
