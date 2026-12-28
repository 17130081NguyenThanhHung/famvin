import {
  addDaysUTC,
  calculateEasterSundayUTC,
  computeSeasonalContext,
  diffDaysUTC,
  parseISODateUTC,
  toISODateUTC,
} from './easter-calendar';
import { getLocalClockSnapshot } from './timezone-clock';
import {
  mergeCanonicalCelebrations,
  mergeCanonicalRanks,
} from '../data/roman-vietnam-sanctorale';
import { parseFlexibleDayMonth } from '../services/vincentian-calendar-audit';
import type {
  BranchOverrideRecord,
  CelebrationRecord,
  InDayLiturgicalOption,
  LiturgicalColor,
  LiturgicalSeasonCode,
  RankRuleRecord,
  ResolvedLiturgicalDay,
} from '../types/liturgy';

export interface PrecedenceEngineInput {
  instant: Date;
  ianaTimezone: string;
  branchCode: string;
  celebrations: CelebrationRecord[];
  branchOverrides: BranchOverrideRecord[];
  ranks: Record<string, RankRuleRecord>;
  languageCode: string;
  /** Defaults to true: merges built-in 365-day General Roman & Vietnam Proper catalog under CMS celebrations */
  includeBuiltInSanctorale?: boolean;
}

interface CandidateCelebration {
  celebration: CelebrationRecord;
  effectiveRank: RankRuleRecord;
  effectiveColor: LiturgicalColor;
  effectiveWeight: number;
  isCongregationProper: boolean;
  isVietnamProper: boolean;
  isVietnamLocalTraditional: boolean;
  isCommemoration: boolean;
  transferredFromISO?: string;
  sourceMonth?: number;
  sourceDay?: number;
}

/**
 * Vietnam-exclusive local traditional celebrations that must NEVER hard-erase
 * the Universal General Roman Calendar or Global Vincentian Proper Calendar:
 * - In VI: elevated per Vietnam Proper norms while keeping General Roman & Vincentian options 1-tap selectable.
 * - In EN / FR / ES / IT: Universal General Roman / Vincentian Calendar wins by default,
 *   while these Vietnam observances remain selectable at the end of the Option Selector.
 */
const VIETNAM_LOCAL_TRADITIONAL_FORMULAS = new Set([
  'TET_EVE_TAT_NIEN',
  'TET_EVE_GIAO_THUA',
  'TET_DAY_1',
  'TET_DAY_2',
  'TET_DAY_3',
  'MID_AUTUMN_FESTIVAL',
  'VIETNAMESE_MARTYRS_SUNDAY',
]);

const SEASON_LABELS: Record<LiturgicalSeasonCode, Record<string, string>> = {
  ADVENT: { vi: 'Mùa Vọng', en: 'Advent', fr: 'Avent', es: 'Adviento', it: 'Avvento' },
  CHRISTMAS: { vi: 'Mùa Giáng Sinh', en: 'Christmas Time', fr: 'Temps de Noël', es: 'Navidad', it: 'Natale' },
  ORDINARY_1: { vi: 'Mùa Thường Niên', en: 'Ordinary Time', fr: 'Temps Ordinaire', es: 'Tiempo Ordinario', it: 'Tempo Ordinario' },
  LENT: { vi: 'Mùa Chay', en: 'Lent', fr: 'Carême', es: 'Cuaresma', it: 'Quaresima' },
  TRIDUUM: { vi: 'Tam Nhật Vượt Qua', en: 'Paschal Triduum', fr: 'Triduum Pascal', es: 'Triduo Pascual', it: 'Triduo Pasquale' },
  EASTER: { vi: 'Mùa Phục Sinh', en: 'Easter Time', fr: 'Temps Pascal', es: 'Tiempo Pascual', it: 'Tempo Pasquale' },
  ORDINARY_2: { vi: 'Mùa Thường Niên', en: 'Ordinary Time', fr: 'Temps Ordinaire', es: 'Tiempo Ordinario', it: 'Tempo Ordinario' },
};

const WEEKDAY_NAMES: Record<string, string[]> = {
  vi: ['Chúa Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'],
  en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  fr: ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'],
  es: ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'],
  it: ['Domenica', 'Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato'],
};

const ROMAN_WEEKS = [
  '', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X',
  'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX',
  'XXI', 'XXII', 'XXIII', 'XXIV', 'XXV', 'XXVI', 'XXVII', 'XXVIII', 'XXIX', 'XXX',
  'XXXI', 'XXXII', 'XXXIII', 'XXXIV',
];

const SAFE_FALLBACK_WEEKDAY_RANK: RankRuleRecord = {
  code: 'WEEKDAY',
  precedenceWeight: 13,
  hasFirstVespers: false,
  hasSecondReading: false,
  hasGloria: false,
  hasCredo: false,
  labels: {
    vi: 'Ngày Thường',
    en: 'Weekday',
    fr: 'Férie',
    es: 'Feria',
    it: 'Feria',
  },
};

function getLocalizedTitle(
  cel: CelebrationRecord,
  lang: string
): { title: string; subtitle?: string } {
  const translations =
    cel && cel.translations && typeof cel.translations === 'object' ? cel.translations : {};
  const t =
    translations[lang] ??
    (lang === 'vi' ? translations['vi'] : translations['en']) ??
    translations['en'] ??
    translations['vi'];
  return { title: t?.title ?? cel?.slug ?? 'Ngày Phụng Vụ', subtitle: t?.subtitle };
}

function getRankLabel(rank: RankRuleRecord | undefined, lang: string): string {
  const safeRank = rank ?? SAFE_FALLBACK_WEEKDAY_RANK;
  const labels =
    safeRank.labels && typeof safeRank.labels === 'object' ? safeRank.labels : {};
  return (
    labels[lang] ??
    (lang === 'vi' ? labels['vi'] : labels['en']) ??
    labels['en'] ??
    labels['vi'] ??
    safeRank.code
  );
}

function getCalendarSourceLabel(
  cand: CandidateCelebration,
  lang: string
): string | undefined {
  if (cand.celebration.celebrationType === 'WEEKDAY_SEASONAL') return undefined;
  if (cand.isCongregationProper) {
    return lang === 'vi'
      ? 'Lịch Riêng Gia Đình Vinh Sơn'
      : lang === 'fr'
        ? 'Propre de la Famille Vincentienne'
        : lang === 'es'
          ? 'Propio de la Familia Vicenciana'
          : lang === 'it'
            ? 'Proprio della Famiglia Vincenziana'
            : 'Vincentian Family Proper Calendar';
  }
  if (cand.isVietnamProper || cand.celebration.calendarScope === 'LOCAL') {
    return lang === 'vi'
      ? 'Lịch Riêng Giáo Hội Việt Nam'
      : lang === 'fr'
        ? 'Calendrier Propre du Vietnam'
        : lang === 'es'
          ? 'Calendario Propio de Vietnam'
          : lang === 'it'
            ? 'Calendario Proprio del Vietnam'
            : 'Proper Calendar of Vietnam';
  }
  return lang === 'vi'
    ? 'Lịch Phụng Vụ Rôma Chung'
    : lang === 'fr'
      ? 'Calendrier Romain Général'
      : lang === 'es'
        ? 'Calendario Romano General'
        : lang === 'it'
          ? 'Calendario Romano Generale'
          : 'General Roman Calendar';
}

function formatSeasonalTitle(
  dateISO: string,
  lang: string
): { title: string; subtitle: string } {
  const seasonal = computeSeasonalContext(dateISO);
  const dayNames = WEEKDAY_NAMES[lang] ?? WEEKDAY_NAMES['vi'];
  const seasonLabel = SEASON_LABELS[seasonal.season][lang] ?? SEASON_LABELS[seasonal.season]['vi'];

  // Special seasonal weekday labels: days after Ash Wednesday (seasonWeek === 0)
  if (seasonal.season === 'LENT' && seasonal.seasonWeek === 0 && !seasonal.isSunday) {
    const afterAsh =
      lang === 'vi'
        ? `${dayNames[seasonal.dayOfWeek]} sau Lễ Tro`
        : lang === 'fr'
          ? `${dayNames[seasonal.dayOfWeek]} après les Cendres`
          : lang === 'es'
            ? `${dayNames[seasonal.dayOfWeek]} después de Ceniza`
            : lang === 'it'
              ? `${dayNames[seasonal.dayOfWeek]} dopo le Ceneri`
              : `${dayNames[seasonal.dayOfWeek]} after Ash Wednesday`;
    return { title: afterAsh, subtitle: seasonLabel };
  }

  // Special seasonal labels: Advent Dec 17–24 ("O" Antiphons / Tuần Cửu Nhật Giáng Sinh)
  const month = Number(dateISO.slice(5, 7));
  const day = Number(dateISO.slice(8, 10));
  if (seasonal.isPrivilegedAdventWeekday) {
    const title =
      lang === 'vi'
        ? `Ngày ${day} tháng 12 · ${dayNames[seasonal.dayOfWeek]} Tuần ${ROMAN_WEEKS[seasonal.seasonWeek] ?? seasonal.seasonWeek} Mùa Vọng`
        : `${dayNames[seasonal.dayOfWeek]}, December ${day} · Advent Week ${seasonal.seasonWeek}`;
    const sub =
      lang === 'vi'
        ? 'Tuần Cửu Nhật Giáng Sinh (Điệp ca O)'
        : 'Late Advent Privileged Weekday (O Antiphons)';
    return { title, subtitle: sub };
  }

  // Special seasonal labels: Christmas Octave weekdays Dec 29–31
  if (seasonal.isChristmasOctaveWeekday) {
    const octaveDayNum = day - 24;
    const title =
      lang === 'vi'
        ? `Ngày thứ ${octaveDayNum} trong Tuần Bát Nhật Giáng Sinh`
        : `Day ${octaveDayNum} within the Octave of the Nativity`;
    return { title, subtitle: seasonLabel };
  }

  // Special seasonal labels: January 1 is the Octave Day of the Nativity (NEVER Week II of Christmas)
  if (seasonal.season === 'CHRISTMAS' && month === 1 && day === 1) {
    const title =
      lang === 'vi'
        ? 'Ngày Bát Nhật Giáng Sinh'
        : lang === 'fr'
          ? "Jour Octave de la Nativité du Seigneur"
          : lang === 'es'
            ? 'Día Octavo de la Natividad del Señor'
            : lang === 'it'
              ? 'Ottava del Natale del Signore'
              : 'Octave Day of the Nativity of the Lord';
    return { title, subtitle: seasonLabel };
  }

  // Special seasonal labels: Christmas Time weekdays in January (Before Epiphany vs After Epiphany)
  if (seasonal.season === 'CHRISTMAS' && month === 1 && !seasonal.isSunday) {
    if (seasonal.christmasSubPeriod === 'AFTER_EPIPHANY') {
      const title =
        lang === 'vi'
          ? `${dayNames[seasonal.dayOfWeek]} sau Lễ Hiển Linh`
          : lang === 'fr'
            ? `${dayNames[seasonal.dayOfWeek]} après l'Épiphanie`
            : lang === 'es'
              ? `${dayNames[seasonal.dayOfWeek]} después de Epifanía`
              : lang === 'it'
                ? `${dayNames[seasonal.dayOfWeek]} dopo l'Epifania`
                : `${dayNames[seasonal.dayOfWeek]} after Epiphany`;
      return { title, subtitle: seasonLabel };
    }
    if (day >= 2 && day <= 7) {
      const title =
        lang === 'vi'
          ? `Ngày ${day} tháng 1 · Trước Lễ Hiển Linh`
          : lang === 'fr'
            ? `${day} janvier · Avant l'Épiphanie`
            : lang === 'es'
              ? `${day} de enero · Antes de Epifanía`
              : lang === 'it'
                ? `${day} gennaio · Prima dell'Epifania`
                : `January ${day} · Before Epiphany`;
      return { title, subtitle: seasonLabel };
    }
  }

  // Regular Sundays & Weekdays
  const weekWord =
    lang === 'en'
      ? 'Week'
      : lang === 'fr'
        ? 'Semaine'
        : lang === 'es'
          ? 'Semana'
          : lang === 'it'
            ? 'Settimana'
            : 'Tuần';
  const weekDisplay =
    lang === 'vi'
      ? ROMAN_WEEKS[seasonal.seasonWeek] || String(seasonal.seasonWeek)
      : String(seasonal.seasonWeek);

  const title = seasonal.isSunday
    ? lang === 'vi'
      ? `${dayNames[0]} ${weekWord} ${weekDisplay} ${seasonLabel}`
      : `${dayNames[0]} · ${weekWord} ${weekDisplay} of ${seasonLabel}`
    : lang === 'vi'
      ? `${dayNames[seasonal.dayOfWeek]} ${weekWord} ${weekDisplay} ${seasonLabel}`
      : `${dayNames[seasonal.dayOfWeek]} · ${weekWord} ${weekDisplay} of ${seasonLabel}`;

  return { title, subtitle: seasonLabel };
}

/**
 * Canonical First Vespers (Kinh Chiều I) rule per GNLYC #11 & #59:
 * - HAS First Vespers on the preceding evening:
 *   1. Every Sunday of the year (SUNDAY_ADVENT_LENT_EASTER, SUNDAY_ORDINARY)
 *   2. Every Solemnity (General Roman, Vietnam Proper, or Vincentian Family Proper)
 *   3. Feasts of the Lord (FEAST_LORD: Holy Family, Presentation 02/02, Baptism of the Lord,
 *      Transfiguration 06/08, Exaltation of the Holy Cross 14/09, Lateran Basilica 09/11)
 *      ONLY when falling on a Sunday.
 * - NEVER has First Vespers:
 *   All Feasts of the Blessed Virgin Mary & Saints (including Vincentian Proper Feasts),
 *   all Obligatory/Optional Memorials, Commemorations, and Weekdays.
 */
export function doesCelebrationHaveFirstVespers(
  rankCode: string,
  isSunday: boolean
): boolean {
  switch (rankCode) {
    case 'SOLEMNITY_LORD':
    case 'SOLEMNITY_GENERAL':
    case 'SOLEMNITY_PROPER':
    case 'SUNDAY_ADVENT_LENT_EASTER':
    case 'SUNDAY_ORDINARY':
      return true;
    case 'FEAST_LORD':
      return isSunday;
    default:
      return false;
  }
}

/**
 * Canonical Solemnity transfer resolver (GNLYC #5 & #60):
 * Computes the actual date ISO on which a fixed-date celebration is observed in a given calendar year.
 * Returns `{ observedDateISO, transferredFromISO }`.
 */
export function resolveFixedCelebrationDateForYear(
  cel: CelebrationRecord,
  year: number,
  effectiveRankCode: string
): { observedDateISO: string; transferredFromISO?: string; month: number; day: number } | null {
  if (cel.celebrationType !== 'FIXED_DATE') {
    return null;
  }

  const parsed = parseFlexibleDayMonth({
    fixedMonth: cel.fixedMonth,
    fixedDay: cel.fixedDay,
    feastDate: (cel as unknown as { feastDate?: string }).feastDate,
  });
  if (!parsed) {
    return null;
  }

  const originalDate = new Date(Date.UTC(year, parsed.month - 1, parsed.day));
  const originalISO = toISODateUTC(originalDate);

  const isSolemnity =
    effectiveRankCode === 'SOLEMNITY_LORD' ||
    effectiveRankCode === 'SOLEMNITY_GENERAL' ||
    effectiveRankCode === 'SOLEMNITY_PROPER';

  if (!isSolemnity || cel.transferRule === 'NONE') {
    return { observedDateISO: originalISO, month: parsed.month, day: parsed.day };
  }

  const easter = calculateEasterSundayUTC(year);
  const easterOffset = diffDaysUTC(originalDate, easter);
  const origSeasonal = computeSeasonalContext(originalISO);

  // Rule 1: St. Joseph (Mar 19)
  if (cel.transferRule === 'ST_JOSEPH' || cel.slug === 'st-joseph') {
    // If Mar 19 falls during Holy Week (Palm Sunday to Easter Sunday): Saturday before Palm Sunday
    if (easterOffset >= -7 && easterOffset <= 0) {
      return {
        observedDateISO: toISODateUTC(addDaysUTC(easter, -8)),
        transferredFromISO: originalISO,
        month: parsed.month,
        day: parsed.day,
      };
    }
    // If Mar 19 falls on a Sunday of Lent: transferred to Monday Mar 20
    if (origSeasonal.isSunday && origSeasonal.season === 'LENT') {
      return {
        observedDateISO: toISODateUTC(addDaysUTC(originalDate, 1)),
        transferredFromISO: originalISO,
        month: parsed.month,
        day: parsed.day,
      };
    }
    return { observedDateISO: originalISO, month: parsed.month, day: parsed.day };
  }

  // Rule 2: Annunciation (Mar 25)
  if (cel.transferRule === 'ANNUNCIATION' || cel.slug === 'annunciation') {
    // If Mar 25 falls during Holy Week or Easter Octave (Palm Sunday .. 2nd Sunday of Easter): Monday after 2nd Sunday of Easter
    if (easterOffset >= -7 && easterOffset <= 7) {
      return {
        observedDateISO: toISODateUTC(addDaysUTC(easter, 8)),
        transferredFromISO: originalISO,
        month: parsed.month,
        day: parsed.day,
      };
    }
    // If Mar 25 falls on a Sunday of Lent: transferred to Monday Mar 26
    if (origSeasonal.isSunday && origSeasonal.season === 'LENT') {
      return {
        observedDateISO: toISODateUTC(addDaysUTC(originalDate, 1)),
        transferredFromISO: originalISO,
        month: parsed.month,
        day: parsed.day,
      };
    }
    return { observedDateISO: originalISO, month: parsed.month, day: parsed.day };
  }

  // Rule 3A: Any other Solemnity (including Vincentian Proper Solemnities) impeded by Holy Week
  // or the Easter Octave (Palm Sunday E-7 through 2nd Sunday of Easter E+7) is transferred to
  // the Monday after the 2nd Sunday of Easter (E+8), or Tuesday (E+9) if Annunciation occupies E+8.
  if (easterOffset >= -7 && easterOffset <= 7) {
    const mar25 = new Date(Date.UTC(year, 2, 25));
    const mar25Offset = diffDaysUTC(mar25, easter);
    const annunciationTakesE8 = mar25Offset >= -7 && mar25Offset <= 7;
    const targetOffset = annunciationTakesE8 ? 9 : 8;
    return {
      observedDateISO: toISODateUTC(addDaysUTC(easter, targetOffset)),
      transferredFromISO: originalISO,
      month: parsed.month,
      day: parsed.day,
    };
  }

  // Rule 3B: Standard & Vincentian Proper Solemnities falling on a Sunday of Advent, Lent, or Easter
  // (precedence weight 3) are automatically transferred to the following Monday (GNLYC #5).
  if (
    origSeasonal.isSunday &&
    (origSeasonal.season === 'ADVENT' ||
      origSeasonal.season === 'LENT' ||
      origSeasonal.season === 'EASTER')
  ) {
    return {
      observedDateISO: toISODateUTC(addDaysUTC(originalDate, 1)),
      transferredFromISO: originalISO,
      month: parsed.month,
      day: parsed.day,
    };
  }

  return { observedDateISO: originalISO, month: parsed.month, day: parsed.day };
}

function normalizeCanonicalRankCode(
  rawCode: string | undefined,
  cel: CelebrationRecord
): string {
  const normalized = (rawCode ?? '').trim().toUpperCase();
  if (!normalized) return 'WEEKDAY';
  switch (normalized) {
    case 'OBL_MEMORIAL':
    case 'OBLIGATORY_MEMORIAL':
    case 'MEMORIAL':
      return 'MEMORIAL_OBLIGATORY';
    case 'OPT_MEMORIAL':
    case 'OPTIONAL_MEMORIAL':
      return 'MEMORIAL_OPTIONAL';
    case 'COMMEMORATION':
      return 'MEMORIAL_COMMEMORATION';
    case 'SOLEMNITY':
      return cel.calendarScope === 'VINCENTIAN_FAMILY' ||
        cel.calendarScope === 'BRANCH_SPECIFIC'
        ? 'SOLEMNITY_PROPER'
        : 'SOLEMNITY_GENERAL';
    case 'FEAST_OF_THE_LORD':
      return 'FEAST_LORD';
    case 'SUNDAY':
      return 'SUNDAY_ORDINARY';
    default:
      return normalized;
  }
}

function evaluateCandidatesForDate(
  dateISO: string,
  branchCode: string,
  celebrations: CelebrationRecord[],
  branchOverrides: BranchOverrideRecord[],
  ranks: Record<string, RankRuleRecord>,
  lang: string
): {
  candidates: CandidateCelebration[];
  seasonalContextTitle: string;
  transferredOutCelebrations: NonNullable<ResolvedLiturgicalDay['transferredOutCelebrations']>;
} {
  const seasonal = computeSeasonalContext(dateISO);
  const year = Number(dateISO.slice(0, 4));
  const currentMonth = Number(dateISO.slice(5, 7));
  const currentDay = Number(dateISO.slice(8, 10));

  const overrideMap = new Map<string, BranchOverrideRecord>();
  if (Array.isArray(branchOverrides)) {
    for (const ov of branchOverrides) {
      if (ov && typeof ov === 'object' && ov.branchCode === branchCode && typeof ov.celebrationId === 'string') {
        overrideMap.set(ov.celebrationId, ov);
      }
    }
  }

  const candidates: CandidateCelebration[] = [];
  const transferredOutCelebrations: NonNullable<ResolvedLiturgicalDay['transferredOutCelebrations']> = [];
  const includeVincentianScope = branchCode !== 'DIOCESAN';

  const isPrivilegedSeasonForMemorials =
    seasonal.isLentWeekday || seasonal.isPrivilegedAdventWeekday;

  const safeCelebrations = Array.isArray(celebrations) ? celebrations : [];
  const safeRanks = ranks && typeof ranks === 'object' ? ranks : {};

  for (const cel of safeCelebrations) {
    if (!cel || typeof cel !== 'object' || typeof cel.id !== 'string' || typeof cel.slug !== 'string') {
      continue;
    }
    const ov = overrideMap.get(cel.id);
    if (ov?.isSuppressed) continue;

    // If Diocesan branch is chosen and no explicit override exists, skip Vincentian-only celebrations
    if (
      !includeVincentianScope &&
      !ov &&
      (cel.calendarScope === 'VINCENTIAN_FAMILY' || cel.calendarScope === 'BRANCH_SPECIFIC')
    ) {
      continue;
    }

    const baseEffectiveRankCode = normalizeCanonicalRankCode(
      ov?.overrideRankCode ?? cel.baseRankCode ?? 'WEEKDAY',
      cel
    );
    let matches = false;
    let transferredFromISO: string | undefined;
    let resolvedSourceMonth = cel.fixedMonth;
    let resolvedSourceDay = cel.fixedDay;

    if (cel.celebrationType === 'FIXED_DATE') {
      const resolvedFixed = resolveFixedCelebrationDateForYear(cel, year, baseEffectiveRankCode);
      if (resolvedFixed) {
        if (resolvedFixed.observedDateISO === dateISO) {
          matches = true;
          transferredFromISO = resolvedFixed.transferredFromISO;
          resolvedSourceMonth = resolvedFixed.month;
          resolvedSourceDay = resolvedFixed.day;
        } else if (
          resolvedFixed.month === currentMonth &&
          resolvedFixed.day === currentDay &&
          resolvedFixed.transferredFromISO === dateISO
        ) {
          const loc = getLocalizedTitle(cel, lang);
          const obsDay = resolvedFixed.observedDateISO.slice(8, 10);
          const obsMonth = resolvedFixed.observedDateISO.slice(5, 7);
          const obsYear = resolvedFixed.observedDateISO.slice(0, 4);
          const reason =
            lang === 'vi'
              ? `Lễ Trọng trùng ngày phụng vụ bậc cao hơn nên được dời sang ngày ${obsDay}/${obsMonth}/${obsYear} theo Quy chế Năm Phụng Vụ (GNLYC)`
              : `Solemnity impeded by a higher-precedence liturgical day and canonically transferred to ${resolvedFixed.observedDateISO} per GNLYC`;
          transferredOutCelebrations.push({
            id: cel.id,
            slug: cel.slug,
            title: loc.title,
            observedDateISO: resolvedFixed.observedDateISO,
            reason,
          });
        }
      }
    } else if (cel.celebrationType === 'MOVEABLE' && cel.moveableFormula) {
      matches = seasonal.moveableFeastKeys.includes(cel.moveableFormula);
    }

    if (!matches) continue;

    const isVietnameseLocale = lang === 'vi';
    const isVietnamLocalTraditional = Boolean(
      cel.moveableFormula && VIETNAM_LOCAL_TRADITIONAL_FORMULAS.has(cel.moveableFormula)
    );

    let effectiveRankCode = baseEffectiveRankCode;
    // Universal Calendar fidelity for Nov 24 (St. Andrew Dũng-Lạc & Companions):
    // In Vietnam Proper (VI) it is a Solemnity; on the Universal Roman Calendar (EN/FR/ES/IT)
    // it is an Obligatory Memorial unless overridden by a branch override.
    if (!isVietnameseLocale && !ov && cel.slug === 'vietnamese-martyrs') {
      effectiveRankCode = 'MEMORIAL_OBLIGATORY';
    }

    let effectiveRank =
      safeRanks[effectiveRankCode] ?? safeRanks['WEEKDAY'] ?? SAFE_FALLBACK_WEEKDAY_RANK;
    let effectiveColor: LiturgicalColor =
      ov?.overrideColor ??
      (cel.slug === 'mary-mother-of-the-church' && cel.liturgicalColor === 'GREEN'
        ? 'WHITE'
        : cel.liturgicalColor) ??
      (cel.slug === 'mary-mother-of-the-church' ? 'WHITE' : seasonal.seasonColor) ??
      'GREEN';
    let isCommemoration = false;

    // Canonical GNLYC rule: During Lent weekdays & Advent Dec 17-24,
    // Obligatory & Optional Memorials (weight 10..11) are reduced to Optional Memorial / Commemorations (weight 12),
    // keeping seasonal Violet weekday color, Psalms, Antiphons, and Readings while allowing optional Saint Collect!
    if (
      isPrivilegedSeasonForMemorials &&
      (effectiveRankCode === 'MEMORIAL_OBLIGATORY' || effectiveRankCode === 'MEMORIAL_OPTIONAL')
    ) {
      effectiveRankCode = 'MEMORIAL_COMMEMORATION';
      effectiveRank = safeRanks['MEMORIAL_COMMEMORATION'] ?? effectiveRank;
      effectiveColor = seasonal.seasonColor; // Violet
      isCommemoration = true;
    }

    const boost = typeof ov?.customPrecedenceBoost === 'number' && Number.isFinite(ov.customPrecedenceBoost)
      ? ov.customPrecedenceBoost
      : 0;
    // Canonical guard: Feasts of Mary & Saints (FEAST, weight 8) NEVER outrank any Sunday (weight 7 or 3).
    // Locale-aware Vietnam Proper rule:
    // - In VI: Mùng 2 & Mùng 3 Tết take default precedence over an Ordinary Time Sunday (weight 6 < 7),
    //   while still yielding to Ash Wednesday (weight 2) and Sundays of Lent/Advent/Easter (weight 3),
    //   and keeping General Roman & Vincentian options 1-tap selectable.
    // - In EN / FR / ES / IT: Vietnam-exclusive traditional feasts NEVER override the Universal Roman
    //   or Global Vincentian calendar by default (weight 14 > WEEKDAY 13), remaining available at the end of options.
    const isVietnamTetOrdinaryPrivilege =
      isVietnameseLocale &&
      (cel.moveableFormula === 'TET_DAY_2' || cel.moveableFormula === 'TET_DAY_3') &&
      (seasonal.season === 'ORDINARY_1' || seasonal.season === 'ORDINARY_2');
    const rawWeight = effectiveRank.precedenceWeight - boost;
    const effectiveWeight =
      !isVietnameseLocale && isVietnamLocalTraditional
        ? 14
        : isVietnamTetOrdinaryPrivilege
          ? 6
          : effectiveRankCode === 'FEAST'
            ? Math.max(8, rawWeight)
            : rawWeight;

    const isCongregationProper =
      cel.calendarScope === 'VINCENTIAN_FAMILY' ||
      cel.calendarScope === 'BRANCH_SPECIFIC' ||
      Boolean(ov && ov.overrideRankCode !== cel.baseRankCode);

    candidates.push({
      celebration: {
        ...cel,
        linkedSaintIds: Array.isArray(cel.linkedSaintIds) ? cel.linkedSaintIds : [],
      },
      effectiveRank,
      effectiveColor,
      effectiveWeight,
      isCongregationProper,
      isVietnamProper: Boolean(cel.isVietnamProper || cel.calendarScope === 'LOCAL'),
      isVietnamLocalTraditional,
      isCommemoration,
      transferredFromISO,
      sourceMonth: resolvedSourceMonth,
      sourceDay: resolvedSourceDay,
    });
  }

  // Seasonal Sunday or Weekday fallback candidate
  let weekdayRankCode: string;
  if (seasonal.isSunday) {
    weekdayRankCode = ['ADVENT', 'LENT', 'EASTER'].includes(seasonal.season)
      ? 'SUNDAY_ADVENT_LENT_EASTER'
      : 'SUNDAY_ORDINARY';
  } else if (
    seasonal.isLentWeekday ||
    seasonal.isPrivilegedAdventWeekday ||
    seasonal.isChristmasOctaveWeekday
  ) {
    weekdayRankCode = 'PRIVILEGED_WEEKDAY';
  } else {
    weekdayRankCode = 'WEEKDAY';
  }

  const seasonalRank =
    safeRanks[weekdayRankCode] ?? safeRanks['WEEKDAY'] ?? SAFE_FALLBACK_WEEKDAY_RANK;
  const { title: seasonalTitle, subtitle: seasonalSubtitle } = formatSeasonalTitle(dateISO, lang);
  const seasonLabelEntry = SEASON_LABELS[seasonal.season] ?? SEASON_LABELS.ORDINARY_1;

  candidates.push({
    celebration: {
      id: `seasonal-${seasonal.season}-${seasonal.seasonWeek}-${seasonal.dayOfWeek}`,
      slug: 'seasonal-default',
      calendarScope: 'GENERAL_ROMAN',
      celebrationType: 'WEEKDAY_SEASONAL',
      baseRankCode: weekdayRankCode,
      liturgicalColor: seasonal.seasonColor,
      linkedSaintIds: [],
      translations: {
        [lang]: { title: seasonalTitle, subtitle: seasonalSubtitle },
        vi: { title: formatSeasonalTitle(dateISO, 'vi').title, subtitle: seasonLabelEntry['vi'] },
        en: { title: formatSeasonalTitle(dateISO, 'en').title, subtitle: seasonLabelEntry['en'] },
      },
    },
    effectiveRank: seasonalRank,
    effectiveColor: seasonal.seasonColor,
    effectiveWeight: seasonalRank.precedenceWeight,
    isCongregationProper: false,
    isVietnamProper: false,
    isVietnamLocalTraditional: false,
    isCommemoration: false,
  });

  // Deterministic canonical tie-breaker:
  // 1. In non-Vietnamese locales, Vietnam-exclusive local traditional observances sort last.
  // 2. General Church Calendar (Sunday, Solemnity, Feast, Privileged Weekday, Obligatory/Optional Memorial,
  //    Seasonal Weekday) and Branch Founder Proper Solemnities (SOLEMNITY_PROPER) ALWAYS sort ahead of
  //    non-Solemnity Vincentian Proper celebrations, which surface as secondary options in In-Day Option Tabs.
  // 3. Lower precedenceWeight wins (Solemnity < Feast < Privileged Weekday < Obligatory Memorial < Optional Memorial < Weekday)
  // 4. On equal weight on Vincentian branches: Congregation Proper > Vietnam Proper > General Roman
  // 5. On equal weight on Diocesan branch: Vietnam Proper > General Roman
  // 6. Moveable Easter-cycle celebrations take priority over coinciding fixed-date General Roman memorials of equal rank.
  const isVietnameseLocaleForSort = lang === 'vi';
  candidates.sort((a, b) => {
    const aIsDeferredVn = !isVietnameseLocaleForSort && a.isVietnamLocalTraditional;
    const bIsDeferredVn = !isVietnameseLocaleForSort && b.isVietnamLocalTraditional;
    if (aIsDeferredVn !== bIsDeferredVn) {
      return aIsDeferredVn ? 1 : -1;
    }
    const aIsSecondaryVincentian =
      a.isCongregationProper && a.effectiveRank.code !== 'SOLEMNITY_PROPER';
    const bIsSecondaryVincentian =
      b.isCongregationProper && b.effectiveRank.code !== 'SOLEMNITY_PROPER';
    if (aIsSecondaryVincentian !== bIsSecondaryVincentian) {
      return aIsSecondaryVincentian ? 1 : -1;
    }
    if (a.effectiveWeight !== b.effectiveWeight) {
      return a.effectiveWeight - b.effectiveWeight;
    }
    if (includeVincentianScope && a.isCongregationProper !== b.isCongregationProper) {
      return a.isCongregationProper ? -1 : 1;
    }
    if (a.isVietnamProper !== b.isVietnamProper) {
      return a.isVietnamProper ? -1 : 1;
    }
    const aIsMoveable = a.celebration.celebrationType === 'MOVEABLE';
    const bIsMoveable = b.celebration.celebrationType === 'MOVEABLE';
    if (aIsMoveable !== bIsMoveable) {
      return aIsMoveable ? -1 : 1;
    }
    return 0;
  });

  return {
    candidates,
    seasonalContextTitle: seasonalTitle,
    transferredOutCelebrations,
  };
}

export function resolveLiturgicalDay(input: PrecedenceEngineInput): ResolvedLiturgicalDay {
  const lang = input.languageCode || 'vi';
  const clockInit = getLocalClockSnapshot(input.instant, input.ianaTimezone, false);
  const seasonalToday = computeSeasonalContext(clockInit.localDateISO);

  const effectiveCelebrations =
    input.includeBuiltInSanctorale === false
      ? input.celebrations
      : mergeCanonicalCelebrations(input.celebrations);
  const effectiveRanks = mergeCanonicalRanks(input.ranks);

  const {
    candidates: todayCandidates,
    seasonalContextTitle,
    transferredOutCelebrations,
  } = evaluateCandidatesForDate(
    clockInit.localDateISO,
    input.branchCode,
    effectiveCelebrations,
    input.branchOverrides,
    effectiveRanks,
    lang
  );

  // Always evaluate tomorrow to know whether today is a Saturday / Eve of Solemnity (hasFirstVespersEve)
  // so UI shows a single "Kinh Chiều I" tab all day, and auto-activates First Vespers from 16:30 local time.
  const tomorrowISO = toISODateUTC(addDaysUTC(parseISODateUTC(clockInit.localDateISO), 1));
  const seasonalTomorrow = computeSeasonalContext(tomorrowISO);
  const { candidates: tomorrowCandidates } = evaluateCandidatesForDate(
    tomorrowISO,
    input.branchCode,
    effectiveCelebrations,
    input.branchOverrides,
    effectiveRanks,
    lang
  );
  const tomorrowWinner = tomorrowCandidates[0];
  const todayWinner = todayCandidates[0];

  const tomorrowHasFirstVespers = Boolean(
    tomorrowWinner &&
      doesCelebrationHaveFirstVespers(
        tomorrowWinner.effectiveRank.code,
        seasonalTomorrow.isSunday
      )
  );

  const hasFirstVespersEve = Boolean(
    tomorrowWinner &&
      tomorrowHasFirstVespers &&
      tomorrowWinner.effectiveWeight <= todayWinner.effectiveWeight
  );

  const isFirstVespersActive = hasFirstVespersEve && clockInit.hourDecimal >= 16.5;

  const finalClock = getLocalClockSnapshot(
    input.instant,
    input.ianaTimezone,
    isFirstVespersActive
  );

  const nonSeasonalCands = todayCandidates.filter(
    (c) => c.celebration.celebrationType !== 'WEEKDAY_SEASONAL'
  );
  const seasonalCand = todayCandidates.find(
    (c) => c.celebration.celebrationType === 'WEEKDAY_SEASONAL'
  );

  // Canonical Catholic Liturgical Rule (Optional Memorials):
  // Across all seasons (Advent, Christmas, Easter, Ordinary Time), if a weekday ONLY has
  // Optional Memorial(s) (MEMORIAL_OPTIONAL, weight 11) and no Solemnity, Sunday, Feast,
  // Privileged Weekday, or Obligatory Memorial, ALWAYS default to the Seasonal Weekday
  // while keeping the Optional Memorial(s) selectable right beside it.
  const isOptionalMemorialOnlyDay =
    !isFirstVespersActive &&
    Boolean(seasonalCand) &&
    todayCandidates.length > 0 &&
    todayCandidates[0].effectiveRank.code === 'MEMORIAL_OPTIONAL';

  // Canonical Dec 24 Evening Boundary (GNLYC #33):
  // Once First Vespers of Christmas begins on the evening of Dec 24 (16:30 onward, including Night Prayer / Christmas Vigil),
  // Advent ends completely and Christmas Time begins.
  const isDec24EveningTransition =
    clockInit.localDateISO.endsWith('-12-24') &&
    clockInit.hourDecimal >= 16.5 &&
    Boolean(tomorrowWinner);

  const isTomorrowVigilSolemnityOrFeastLord = Boolean(
    hasFirstVespersEve &&
      tomorrowWinner &&
      (tomorrowWinner.effectiveRank.code.includes('SOLEMNITY') ||
        tomorrowWinner.effectiveRank.code === 'FEAST_LORD')
  );

  const isEvening1Primary =
    (isFirstVespersActive &&
      (finalClock.detectedHour === 'EVENING_PRAYER_1' ||
        (finalClock.detectedHour === 'NIGHT_PRAYER' && isTomorrowVigilSolemnityOrFeastLord)) &&
      Boolean(tomorrowWinner)) ||
    isDec24EveningTransition;

  const todayOwnPrimary =
    !isEvening1Primary && isOptionalMemorialOnlyDay && seasonalCand
      ? seasonalCand
      : Boolean(seasonalCand) &&
          todayCandidates.length > 0 &&
          todayCandidates[0].effectiveRank.code === 'MEMORIAL_OPTIONAL'
        ? seasonalCand!
        : todayCandidates[0];

  const primary = isEvening1Primary && tomorrowWinner ? tomorrowWinner : todayOwnPrimary;

  const primaryLoc = getLocalizedTitle(primary.celebration, lang);
  const activeSeasonalRaw = isEvening1Primary ? seasonalTomorrow : seasonalToday;

  // Canonical Holy Thursday Boundary (GNLYC #19):
  // Lent continues through Holy Thursday morning/midday until the Evening Mass of the Lord's Supper;
  // Paschal Triduum begins from Holy Thursday evening (16:30 onward) through Evening Prayer II of Easter Sunday.
  const todayYear = Number(clockInit.localDateISO.slice(0, 4));
  const easterThisYear = calculateEasterSundayUTC(todayYear);
  const holyThursdayISO = toISODateUTC(addDaysUTC(easterThisYear, -3));
  const easterSundayISO = toISODateUTC(easterThisYear);

  let effectiveSeason = activeSeasonalRaw.season;
  let effectiveSeasonWeek = activeSeasonalRaw.seasonWeek;
  let seasonTransitionNote: string | undefined;

  if (isDec24EveningTransition) {
    effectiveSeason = 'CHRISTMAS';
    effectiveSeasonWeek = 1;
    seasonTransitionNote =
      lang === 'vi'
        ? 'Mùa Vọng kết thúc · Mùa Giáng Sinh bắt đầu từ chiều ngày 24/12 (Kinh Chiều I Lễ Giáng Sinh)'
        : 'Advent concludes · Christmas Time begins from the evening of December 24 (First Vespers of the Nativity)';
  } else if (clockInit.localDateISO === holyThursdayISO) {
    if (clockInit.hourDecimal < 16.5) {
      effectiveSeason = 'LENT';
      effectiveSeasonWeek = 6;
      seasonTransitionNote =
        lang === 'vi'
          ? 'Mùa Chay tiếp diễn đến trước Thánh lễ Tiệc Ly · Tam Nhật Vượt Qua khai mạc từ chiều tối Thứ Năm Tuần Thánh'
          : 'Lent continues until the Evening Mass of the Lord’s Supper · The Paschal Triduum begins this evening';
    } else {
      effectiveSeason = 'TRIDUUM';
      effectiveSeasonWeek = 1;
      seasonTransitionNote =
        lang === 'vi'
          ? 'Tam Nhật Vượt Qua khai mạc từ chiều tối Thứ Năm Tuần Thánh đến hết Kinh Chiều II Chúa Nhật Phục Sinh'
          : 'The Paschal Triduum begins from Holy Thursday evening through Evening Prayer II of Easter Sunday';
    }
  } else if (clockInit.localDateISO === easterSundayISO) {
    seasonTransitionNote =
      lang === 'vi'
        ? 'Đỉnh cao Tam Nhật Vượt Qua (kết thúc sau Kinh Chiều II hôm nay) · Khai mạc Tuần Bát Nhật và Mùa Phục Sinh'
        : 'Summit of the Paschal Triduum (concluding after Evening Prayer II today) · Opening of the Easter Octave';
  }

  const activeSeasonal = {
    ...activeSeasonalRaw,
    season: effectiveSeason,
    seasonWeek: effectiveSeasonWeek,
  };

  const vestmentColorOptionalNote =
    primary.effectiveColor === 'ROSE'
      ? lang === 'vi'
        ? 'tùy chọn màu Tím'
        : lang === 'fr'
          ? 'violet facultatif'
          : lang === 'es'
            ? 'morado opcional'
            : lang === 'it'
              ? 'viola facoltativo'
              : 'Violet optional'
      : undefined;

  const firstVespersContext =
    hasFirstVespersEve && tomorrowWinner
      ? (() => {
          const tLoc = getLocalizedTitle(tomorrowWinner.celebration, lang);
          return {
            localDateISO: tomorrowISO,
            season: seasonalTomorrow.season,
            seasonWeek: seasonalTomorrow.seasonWeek,
            psalterWeek: seasonalTomorrow.psalterWeek,
            sundayCycle: seasonalTomorrow.sundayCycle,
            weekdayCycle: seasonalTomorrow.weekdayCycle,
            alleluiaEnabled: seasonalTomorrow.alleluiaEnabled,
            celebration: {
              id: tomorrowWinner.celebration.id,
              slug: tomorrowWinner.celebration.slug,
              title: tLoc.title,
              subtitle: tLoc.subtitle,
              rankCode: tomorrowWinner.effectiveRank.code,
              rankLabel: getRankLabel(tomorrowWinner.effectiveRank, lang),
              color: tomorrowWinner.effectiveColor,
              linkedSaintIds: Array.isArray(tomorrowWinner.celebration.linkedSaintIds)
                ? tomorrowWinner.celebration.linkedSaintIds
                : [],
            },
            calendarSourceLabel: getCalendarSourceLabel(tomorrowWinner, lang),
            sourceMonth: tomorrowWinner.sourceMonth,
            sourceDay: tomorrowWinner.sourceDay,
          };
        })()
      : undefined;

  const todayOwnContext = isEvening1Primary
    ? (() => {
        const ownLoc = getLocalizedTitle(todayOwnPrimary.celebration, lang);
        return {
          season: seasonalToday.season,
          seasonWeek: seasonalToday.seasonWeek,
          psalterWeek: seasonalToday.psalterWeek,
          celebration: {
            id: todayOwnPrimary.celebration.id,
            slug: todayOwnPrimary.celebration.slug,
            title: ownLoc.title,
            subtitle: ownLoc.subtitle,
            rankCode: todayOwnPrimary.effectiveRank.code,
            rankLabel: getRankLabel(todayOwnPrimary.effectiveRank, lang),
            color: todayOwnPrimary.effectiveColor,
            linkedSaintIds: Array.isArray(todayOwnPrimary.celebration.linkedSaintIds)
              ? todayOwnPrimary.celebration.linkedSaintIds
              : [],
          },
          calendarSourceLabel: getCalendarSourceLabel(todayOwnPrimary, lang),
          sourceMonth: todayOwnPrimary.sourceMonth,
          sourceDay: todayOwnPrimary.sourceDay,
        };
      })()
    : undefined;

  // Build In-Day Option Tabs:
  // - Never shown on Triduum, Ash Wednesday, Holy Week, Easter Octave
  // - Shown on Memorials (Obligatory / Optional), Privileged Weekdays with commemorations,
  //   multiple coinciding Feasts/Memorials, OR any day containing a Vietnam Local Traditional observance
  //   (Tất Niên/Giao Thừa, Mùng 1–3 Tết, Trung Thu, Chúa Nhật Kính Trọng Thể Các Thánh Tử Đạo VN, 24/11)
  //   so General Roman, Vincentian Proper, and Vietnam Proper remain 1-tap switchable worldwide.
  const availableOptions: InDayLiturgicalOption[] = [];
  const topWeight = primary.effectiveWeight;
  const isVietnameseLocale = lang === 'vi';
  const includeVincentianScope = input.branchCode !== 'DIOCESAN';
  const vietnamTraditionalCands = nonSeasonalCands.filter(
    (c) => c.isVietnamLocalTraditional
  );
  const isNov24MartyrsDay = nonSeasonalCands.some(
    (c) => c.celebration.slug === 'vietnamese-martyrs'
  );
  const hasVietnamMultiOptionDay =
    vietnamTraditionalCands.length > 0 || (isNov24MartyrsDay && todayCandidates.length >= 2);

  const isStrictNoOverrideDay =
    primary.effectiveRank.code === 'TRIDUUM' ||
    primary.effectiveRank.code === 'ASH_WEDNESDAY' ||
    primary.effectiveRank.code === 'PRIVILEGED_WEEKDAY_HOLY_WEEK' ||
    primary.effectiveRank.code === 'EASTER_OCTAVE';

  const secondaryVincentianCands = nonSeasonalCands.filter(
    (c) =>
      c.celebration.id !== primary.celebration.id &&
      (c.isCongregationProper ||
        (includeVincentianScope && c.celebration.linkedSaintIds.length > 0))
  );
  const hasSecondaryVincentianOnNormalDay =
    primary.effectiveRank.code !== 'SOLEMNITY_PROPER' &&
    secondaryVincentianCands.length > 0;

  const shouldOfferOptions =
    !isFirstVespersActive &&
    !isStrictNoOverrideDay &&
    nonSeasonalCands.length >= 1 &&
    ((topWeight >= 8 && (topWeight >= 9 || nonSeasonalCands.length >= 2)) ||
      hasSecondaryVincentianOnNormalDay ||
      (hasVietnamMultiOptionDay && todayCandidates.length >= 2));

  if (shouldOfferOptions) {
    const properCands = nonSeasonalCands.filter(
      (c) => c.isCongregationProper && !c.isVietnamLocalTraditional
    );
    const generalCands = nonSeasonalCands.filter(
      (c) => !c.isCongregationProper && !c.isVietnamLocalTraditional
    );

    const optProperPrefix =
      lang === 'vi'
        ? 'Lễ riêng GĐVS:'
        : lang === 'fr'
          ? 'Propre FV :'
          : lang === 'es'
            ? 'Propio FV:'
            : lang === 'it'
              ? 'Proprio FV:'
              : 'Vincentian Proper:';
    const optSeasonalLabel =
      seasonalToday.isSunday
        ? lang === 'vi'
          ? `Lịch Chung Rôma: ${seasonalContextTitle}`
          : lang === 'fr'
            ? `Calendrier Romain : ${seasonalContextTitle}`
            : lang === 'es'
              ? `Calendario Romano: ${seasonalContextTitle}`
              : lang === 'it'
                ? `Calendario Romano: ${seasonalContextTitle}`
                : `General Roman: ${seasonalContextTitle}`
        : lang === 'vi'
          ? `Ngày thường trong mùa (${seasonalContextTitle})`
          : lang === 'fr'
            ? `Férie du temps (${seasonalContextTitle})`
            : lang === 'es'
              ? `Feria del tiempo (${seasonalContextTitle})`
              : lang === 'it'
                ? `Feria del tempo (${seasonalContextTitle})`
                : `Seasonal Weekday (${seasonalContextTitle})`;
    const optGeneralPrefix =
      lang === 'vi'
        ? 'Lịch chung:'
        : lang === 'fr'
          ? 'Calendrier Général :'
          : lang === 'es'
            ? 'Calendario General:'
            : lang === 'it'
              ? 'Calendario Generale:'
              : 'General Calendar:';
    const optVietnamPrefix =
      lang === 'vi'
        ? 'Lễ truyền thống VN:'
        : lang === 'fr'
          ? 'Propre du Vietnam :'
          : lang === 'es'
            ? 'Propio de Vietnam:'
            : lang === 'it'
              ? 'Proprio del Vietnam:'
              : 'Vietnam Proper:';

    const formatCommemorationLabel = (title: string): string => {
      if (lang === 'vi') return `+ Kỷ niệm ${title} (Thêm lời nguyện)`;
      if (lang === 'fr') return `+ Mémoire : ${title} (Ajouter l'oraison)`;
      if (lang === 'es') return `+ Conmemoración: ${title} (Añadir oración)`;
      if (lang === 'it') return `+ Commemorazione: ${title} (Aggiungi orazione)`;
      return `+ Commemoration: ${title} (Add Collect)`;
    };

    const toOption = (
      cand: CandidateCelebration,
      optionType: InDayLiturgicalOption['optionType'],
      prefix?: string
    ): InDayLiturgicalOption => {
      const loc = getLocalizedTitle(cand.celebration, lang);
      return {
        optionId:
          optionType === 'PROPER_CONGREGATION'
            ? `opt-proper-${cand.celebration.id}`
            : optionType === 'SEASONAL_WEEKDAY'
              ? `opt-seasonal-${cand.celebration.id}`
              : optionType === 'VIETNAM_TRADITIONAL'
                ? `opt-vietnam-${cand.celebration.id}`
                : `opt-general-${cand.celebration.id}`,
        optionType,
        label:
          optionType === 'SEASONAL_WEEKDAY'
            ? optSeasonalLabel
            : cand.isCommemoration
              ? formatCommemorationLabel(loc.title)
              : prefix
                ? `${prefix} ${loc.title}`
                : loc.title,
        celebrationId: cand.celebration.id,
        celebrationSlug: cand.celebration.slug,
        title: loc.title,
        subtitle: loc.subtitle,
        rankCode: cand.effectiveRank.code,
        rankLabel: getRankLabel(cand.effectiveRank, lang),
        liturgicalColor: cand.effectiveColor,
        linkedSaintIds: cand.celebration.linkedSaintIds,
        isCommemoration: cand.isCommemoration,
        sourceMonth: cand.sourceMonth,
        sourceDay: cand.sourceDay,
      };
    };

    const pushUniqueOption = (opt: InDayLiturgicalOption) => {
      if (!availableOptions.some((existing) => existing.celebrationId === opt.celebrationId)) {
        availableOptions.push(opt);
      }
    };

    if (hasVietnamMultiOptionDay) {
      // Structured global multi-option presentation:
      // 1. General Roman Calendar (Obligatory/Higher Roman celebration + Seasonal Sunday/Weekday)
      // 2. Vincentian Family Proper (if any on this day)
      // 3. Vietnam Traditional / Proper (in VI: slot 3 before Optional Memorials; in EN/FR/ES/IT: at the very end)
      // 4. General Roman Optional Memorials (if any)
      const generalCoreCands = generalCands.filter(
        (c) => c.effectiveRank.code !== 'MEMORIAL_OPTIONAL'
      );
      const generalOptionalCands = generalCands.filter(
        (c) => c.effectiveRank.code === 'MEMORIAL_OPTIONAL'
      );

      for (const g of generalCoreCands) {
        pushUniqueOption(toOption(g, 'GENERAL_MEMORIAL', optGeneralPrefix));
      }
      if (seasonalCand) {
        pushUniqueOption(toOption(seasonalCand, 'SEASONAL_WEEKDAY'));
      }
      for (const p of properCands) {
        pushUniqueOption(toOption(p, 'PROPER_CONGREGATION', optProperPrefix));
      }

      if (isVietnameseLocale) {
        for (const vn of vietnamTraditionalCands) {
          pushUniqueOption(toOption(vn, 'VIETNAM_TRADITIONAL', optVietnamPrefix));
        }
        for (const optG of generalOptionalCands) {
          pushUniqueOption(toOption(optG, 'GENERAL_MEMORIAL', optGeneralPrefix));
        }
      } else {
        for (const optG of generalOptionalCands) {
          pushUniqueOption(toOption(optG, 'GENERAL_MEMORIAL', optGeneralPrefix));
        }
        for (const vn of vietnamTraditionalCands) {
          pushUniqueOption(toOption(vn, 'VIETNAM_TRADITIONAL', optVietnamPrefix));
        }
      }
    } else if (primary.celebration.celebrationType === 'WEEKDAY_SEASONAL' && seasonalCand) {
      // General Church Sunday or Seasonal/Privileged Weekday wins Option 1; Vincentian saints & optional memorials follow as secondary options
      pushUniqueOption(toOption(seasonalCand, 'SEASONAL_WEEKDAY'));
      for (const p of properCands) {
        pushUniqueOption(toOption(p, 'PROPER_CONGREGATION', optProperPrefix));
      }
      if (topWeight <= 7) {
        // On Sundays, only surface coinciding Vincentian-linked saints (e.g. St. Vincent de Paul on DC Sunday) as optional secondary tabs
        for (const g of generalCands) {
          if (includeVincentianScope && g.celebration.linkedSaintIds.length > 0) {
            pushUniqueOption(toOption(g, 'PROPER_CONGREGATION', optProperPrefix));
          }
        }
      } else {
        for (const g of generalCands) {
          pushUniqueOption(toOption(g, 'GENERAL_MEMORIAL', optGeneralPrefix));
        }
      }
    } else if (properCands.length > 0 && primary.isCongregationProper) {
      // Branch Founder Proper Solemnity wins primary
      for (const p of properCands) {
        pushUniqueOption(toOption(p, 'PROPER_CONGREGATION', optProperPrefix));
      }
      if (seasonalCand && topWeight >= 10) {
        pushUniqueOption(toOption(seasonalCand, 'SEASONAL_WEEKDAY'));
      }
      for (const g of generalCands) {
        pushUniqueOption(toOption(g, 'GENERAL_MEMORIAL', optGeneralPrefix));
      }
    } else {
      // General Roman Solemnity, Feast, or Obligatory Memorial wins Option 1; coinciding Vincentian saints follow as secondary options
      if (topWeight <= 7) {
        pushUniqueOption(toOption(primary, 'GENERAL_MEMORIAL', optGeneralPrefix));
        for (const p of properCands) {
          pushUniqueOption(toOption(p, 'PROPER_CONGREGATION', optProperPrefix));
        }
        for (const g of generalCands) {
          if (
            g.celebration.id !== primary.celebration.id &&
            includeVincentianScope &&
            g.celebration.linkedSaintIds.length > 0
          ) {
            pushUniqueOption(toOption(g, 'PROPER_CONGREGATION', optProperPrefix));
          }
        }
      } else {
        for (const g of generalCands) {
          pushUniqueOption(toOption(g, 'GENERAL_MEMORIAL', optGeneralPrefix));
        }
        for (const p of properCands) {
          pushUniqueOption(toOption(p, 'PROPER_CONGREGATION', optProperPrefix));
        }
        if (seasonalCand && topWeight >= 10) {
          pushUniqueOption(toOption(seasonalCand, 'SEASONAL_WEEKDAY'));
        }
      }
    }
  }

  // Build coinciding Vincentian commemorations when a higher-precedence day (Solemnity, Sunday,
  // Ash Wednesday, Holy Week, Easter Octave, All Souls) outranks a Vincentian celebration on the same date.
  // Example: March 19 (Solemnity of St. Joseph) + Bl. Matilde Téllez Robles;
  //          Feb 18, 2026 (Ash Wednesday) + St. Francis Régis Clet.
  const coincidingCommemorations: InDayLiturgicalOption[] = [];
  if (!isFirstVespersActive && topWeight <= 7) {
    const secondaryVincentian = nonSeasonalCands.filter(
      (c) => c.isCongregationProper && c.celebration.id !== primary.celebration.id
    );
    const commPrefix =
      lang === 'vi'
        ? 'Trùng ngày · GĐVS:'
        : lang === 'fr'
          ? 'Coïncidence · FV :'
          : lang === 'es'
            ? 'Coincide · FV:'
            : lang === 'it'
              ? 'Coincide · FV:'
              : 'Coinciding · VF:';

    for (const cand of secondaryVincentian) {
      const loc = getLocalizedTitle(cand.celebration, lang);
      coincidingCommemorations.push({
        optionId: `comm-vincentian-${cand.celebration.id}`,
        optionType: 'PROPER_CONGREGATION',
        label: `${commPrefix} ${loc.title}`,
        celebrationId: cand.celebration.id,
        celebrationSlug: cand.celebration.slug,
        title: loc.title,
        subtitle: loc.subtitle,
        rankCode: cand.effectiveRank.code,
        rankLabel: getRankLabel(cand.effectiveRank, lang),
        liturgicalColor: cand.effectiveColor,
        linkedSaintIds: cand.celebration.linkedSaintIds,
        isCommemoration: true,
        sourceMonth: cand.sourceMonth,
        sourceDay: cand.sourceDay,
      });
    }
  }

  return {
    localDateISO: finalClock.localDateISO,
    localTimeDisplay: finalClock.localTimeDisplay,
    ianaTimezone: finalClock.ianaTimezone,
    branchCode: input.branchCode,
    activeHour: finalClock.detectedHour,
    isFirstVespersActive,
    hasFirstVespersEve,
    firstVespersContext,
    todayOwnContext,
    season: activeSeasonal.season,
    seasonWeek: activeSeasonal.seasonWeek,
    psalterWeek: activeSeasonal.psalterWeek,
    sundayCycle: activeSeasonal.sundayCycle,
    weekdayCycle: activeSeasonal.weekdayCycle,
    alleluiaEnabled: activeSeasonal.alleluiaEnabled,
    hasSecondReading: primary.effectiveRank.hasSecondReading,
    hasGloria: primary.effectiveRank.hasGloria,
    hasCredo: primary.effectiveRank.hasCredo,
    seasonalContextTitle:
      primary.celebration.celebrationType === 'WEEKDAY_SEASONAL' ||
      primary.celebration.slug === 'baptism-of-the-lord'
        ? undefined
        : seasonalContextTitle,
    transferredFromISO: primary.transferredFromISO,
    transferredOutCelebrations:
      !isEvening1Primary && transferredOutCelebrations.length > 0
        ? transferredOutCelebrations
        : undefined,
    vestmentColorOptionalNote,
    seasonTransitionNote,
    calendarSourceLabel: getCalendarSourceLabel(primary, lang),
    sourceMonth: primary.sourceMonth,
    sourceDay: primary.sourceDay,
    vietnameseLunarDate: seasonalToday.vietnameseLunarDate,
    primaryCelebration: {
      id: primary.celebration.id,
      slug: primary.celebration.slug,
      title: primaryLoc.title,
      subtitle: primaryLoc.subtitle,
      rankCode: primary.effectiveRank.code,
      rankLabel: getRankLabel(primary.effectiveRank, lang),
      color: primary.effectiveColor,
      linkedSaintIds: Array.isArray(primary.celebration.linkedSaintIds)
        ? primary.celebration.linkedSaintIds
        : [],
    },
    availableOptions,
    coincidingCommemorations:
      coincidingCommemorations.length > 0 ? coincidingCommemorations : undefined,
  };
}

export interface LiturgicalDayResolutionResult {
  day: ResolvedLiturgicalDay;
  usedFallback: boolean;
  error: string | null;
}

/**
 * Guaranteed-safe emergency fallback ResolvedLiturgicalDay when liturgical engine resolution
 * fails unexpectedly (e.g., corrupted storage snapshot or invalid date/timezone state).
 */
export function buildFallbackLiturgicalDay(options?: {
  ianaTimezone?: string;
  languageCode?: string;
}): ResolvedLiturgicalDay {
  const lang = options?.languageCode || 'vi';
  const clock = getLocalClockSnapshot(new Date(), options?.ianaTimezone || 'Asia/Ho_Chi_Minh', false);
  const seasonal = computeSeasonalContext(clock.localDateISO);
  const seasonalTitle = formatSeasonalTitle(clock.localDateISO, lang);

  return {
    localDateISO: clock.localDateISO,
    localTimeDisplay: clock.localTimeDisplay,
    ianaTimezone: clock.ianaTimezone,
    activeHour: clock.detectedHour,
    isFirstVespersActive: false,
    season: seasonal.season,
    seasonWeek: seasonal.seasonWeek,
    psalterWeek: seasonal.psalterWeek,
    sundayCycle: seasonal.sundayCycle,
    weekdayCycle: seasonal.weekdayCycle,
    alleluiaEnabled: seasonal.alleluiaEnabled,
    hasSecondReading: seasonal.isSunday,
    hasGloria: seasonal.isSunday && seasonal.season !== 'ADVENT' && seasonal.season !== 'LENT',
    hasCredo: seasonal.isSunday,
    primaryCelebration: {
      id: `fallback-${clock.localDateISO}`,
      slug: 'seasonal-default',
      title: seasonalTitle.title,
      subtitle: seasonalTitle.subtitle,
      rankCode: seasonal.isSunday ? 'SUNDAY_ORDINARY' : 'WEEKDAY',
      rankLabel: getRankLabel(SAFE_FALLBACK_WEEKDAY_RANK, lang),
      color: seasonal.seasonColor,
      linkedSaintIds: [],
    },
    availableOptions: [],
  };
}

/**
 * Crash-proof wrapper around `resolveLiturgicalDay` for UI components and background services.
 * Detects invalid instants and catches any unexpected runtime error, returning a complete
 * fallback `ResolvedLiturgicalDay` together with diagnostic state so the UI can show a
 * non-blocking recovery banner instead of crashing.
 */
export function resolveLiturgicalDaySafe(
  input: PrecedenceEngineInput
): LiturgicalDayResolutionResult {
  const hasInvalidInstant =
    !(input?.instant instanceof Date) || Number.isNaN(input.instant.getTime());

  try {
    const resolved = resolveLiturgicalDay({
      ...input,
      instant: hasInvalidInstant ? new Date() : input.instant,
    });
    if (!resolved?.primaryCelebration?.title || !resolved.localDateISO) {
      throw new Error('Incomplete liturgical day resolution result.');
    }
    if (hasInvalidInstant) {
      return {
        day: resolved,
        usedFallback: true,
        error: 'Ngày hoặc giờ mô phỏng không hợp lệ; hệ thống đã tự động chuyển về ngày hôm nay.',
      };
    }
    return {
      day: resolved,
      usedFallback: false,
      error: null,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      day: buildFallbackLiturgicalDay({
        ianaTimezone: input?.ianaTimezone,
        languageCode: input?.languageCode,
      }),
      usedFallback: true,
      error: message || 'Không thể phân giải dữ liệu lịch phụng vụ.',
    };
  }
}
