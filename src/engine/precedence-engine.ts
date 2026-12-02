import {
  addDaysUTC,
  computeSeasonalContext,
  parseISODateUTC,
  toISODateUTC,
} from './easter-calendar';
import { getLocalClockSnapshot } from './timezone-clock';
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
}

interface CandidateCelebration {
  celebration: CelebrationRecord;
  effectiveRank: RankRuleRecord;
  effectiveColor: LiturgicalColor;
  effectiveWeight: number;
  isCongregationProper: boolean;
}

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

function getLocalizedTitle(cel: CelebrationRecord, lang: string): { title: string; subtitle?: string } {
  const t =
    cel.translations[lang] ??
    (lang === 'vi' ? cel.translations['vi'] : cel.translations['en']) ??
    cel.translations['en'] ??
    cel.translations['vi'];
  return { title: t?.title ?? cel.slug, subtitle: t?.subtitle };
}

function getRankLabel(rank: RankRuleRecord, lang: string): string {
  return (
    rank.labels[lang] ??
    (lang === 'vi' ? rank.labels['vi'] : rank.labels['en']) ??
    rank.labels['en'] ??
    rank.labels['vi'] ??
    rank.code
  );
}

function evaluateCandidatesForDate(
  dateISO: string,
  branchCode: string,
  celebrations: CelebrationRecord[],
  branchOverrides: BranchOverrideRecord[],
  ranks: Record<string, RankRuleRecord>,
  lang: string
): CandidateCelebration[] {
  const seasonal = computeSeasonalContext(dateISO);
  const [, monthStr, dayStr] = dateISO.split('-');
  const month = Number(monthStr);
  const day = Number(dayStr);

  const overrideMap = new Map<string, BranchOverrideRecord>();
  for (const ov of branchOverrides) {
    if (ov.branchCode === branchCode) overrideMap.set(ov.celebrationId, ov);
  }

  const candidates: CandidateCelebration[] = [];
  const includeVincentianScope = branchCode !== 'DIOCESAN';

  for (const cel of celebrations) {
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

    let matches = false;
    if (cel.celebrationType === 'FIXED_DATE') {
      matches = cel.fixedMonth === month && cel.fixedDay === day;
    } else if (cel.celebrationType === 'MOVEABLE' && seasonal.moveableFeastKey) {
      matches = cel.moveableFormula === seasonal.moveableFeastKey;
    }
    if (!matches) continue;

    const effectiveRankCode = ov?.overrideRankCode ?? cel.baseRankCode;
    const effectiveRank = ranks[effectiveRankCode] ?? ranks['WEEKDAY'];
    const effectiveColor = ov?.overrideColor ?? cel.liturgicalColor;
    const effectiveWeight = effectiveRank.precedenceWeight - (ov?.customPrecedenceBoost ?? 0);

    const isCongregationProper =
      cel.calendarScope === 'VINCENTIAN_FAMILY' ||
      cel.calendarScope === 'BRANCH_SPECIFIC' ||
      Boolean(ov && ov.overrideRankCode !== cel.baseRankCode);

    candidates.push({
      celebration: cel,
      effectiveRank,
      effectiveColor,
      effectiveWeight,
      isCongregationProper,
    });
  }

  // Seasonal Sunday or Weekday fallback candidate
  const weekdayRankCode = seasonal.isSunday
    ? ['ADVENT', 'LENT', 'EASTER'].includes(seasonal.season)
      ? 'SUNDAY_ADVENT_LENT_EASTER'
      : 'SUNDAY_ORDINARY'
    : 'WEEKDAY';

  const seasonalRank = ranks[weekdayRankCode] ?? ranks['WEEKDAY'];
  const dayNames = WEEKDAY_NAMES[lang] ?? WEEKDAY_NAMES['vi'];
  const seasonLabel = SEASON_LABELS[seasonal.season][lang] ?? SEASON_LABELS[seasonal.season]['vi'];
  const weekWord = lang === 'en' ? 'Week' : lang === 'fr' ? 'Semaine' : lang === 'es' ? 'Semana' : lang === 'it' ? 'Settimana' : 'Tuần';
  const seasonalTitle = seasonal.isSunday
    ? `${dayNames[0]} ${weekWord} ${seasonal.seasonWeek} ${seasonLabel}`
    : `${dayNames[seasonal.dayOfWeek]} ${weekWord} ${seasonal.seasonWeek} ${seasonLabel}`;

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
        [lang]: { title: seasonalTitle, subtitle: seasonLabel },
        vi: { title: seasonalTitle, subtitle: SEASON_LABELS[seasonal.season]['vi'] },
      },
    },
    effectiveRank: seasonalRank,
    effectiveColor: seasonal.seasonColor,
    effectiveWeight: seasonalRank.precedenceWeight,
    isCongregationProper: false,
  });

  return candidates.sort((a, b) => a.effectiveWeight - b.effectiveWeight);
}

export function resolveLiturgicalDay(input: PrecedenceEngineInput): ResolvedLiturgicalDay {
  const lang = input.languageCode || 'vi';
  const clockInit = getLocalClockSnapshot(input.instant, input.ianaTimezone, false);
  const seasonalToday = computeSeasonalContext(clockInit.localDateISO);

  const todayCandidates = evaluateCandidatesForDate(
    clockInit.localDateISO,
    input.branchCode,
    input.celebrations,
    input.branchOverrides,
    input.ranks,
    lang
  );

  // Automatic First Vespers activation after 16:00 local time on eve of Sunday / Solemnity
  let isFirstVespersActive = false;
  let tomorrowWinner: CandidateCelebration | undefined;

  if (clockInit.hourDecimal >= 16.0) {
    const tomorrowISO = toISODateUTC(addDaysUTC(parseISODateUTC(clockInit.localDateISO), 1));
    const tomorrowCandidates = evaluateCandidatesForDate(
      tomorrowISO,
      input.branchCode,
      input.celebrations,
      input.branchOverrides,
      input.ranks,
      lang
    );
    tomorrowWinner = tomorrowCandidates[0];
    const todayWinner = todayCandidates[0];

    if (
      tomorrowWinner &&
      tomorrowWinner.effectiveRank.hasFirstVespers &&
      tomorrowWinner.effectiveWeight <= todayWinner.effectiveWeight
    ) {
      isFirstVespersActive = true;
    }
  }

  const finalClock = getLocalClockSnapshot(
    input.instant,
    input.ianaTimezone,
    isFirstVespersActive
  );

  const primary =
    isFirstVespersActive &&
    finalClock.detectedHour === 'EVENING_PRAYER_1' &&
    tomorrowWinner
      ? tomorrowWinner
      : todayCandidates[0];

  const primaryLoc = getLocalizedTitle(primary.celebration, lang);

  // Build In-day Option Tabs whenever a Memorial or multiple feasts coincide
  const availableOptions: InDayLiturgicalOption[] = [];
  const topIsMemorial =
    primary.effectiveRank.code === 'MEMORIAL_OBLIGATORY' ||
    primary.effectiveRank.code === 'MEMORIAL_OPTIONAL';

  const nonSeasonalCount = todayCandidates.filter(
    (c) => c.celebration.celebrationType !== 'WEEKDAY_SEASONAL'
  ).length;

  if (topIsMemorial || (nonSeasonalCount >= 2 && primary.effectiveRank.precedenceWeight >= 8)) {
    const properCand = todayCandidates.find((c) => c.isCongregationProper);
    const seasonalCand = todayCandidates.find(
      (c) => c.celebration.celebrationType === 'WEEKDAY_SEASONAL'
    );
    const generalMemorial = todayCandidates.find(
      (c) =>
        !c.isCongregationProper &&
        c.celebration.celebrationType !== 'WEEKDAY_SEASONAL' &&
        c.celebration.id !== properCand?.celebration.id
    );

    const opt1Prefix =
      lang === 'vi'
        ? 'Phương án 1 · Lễ riêng:'
        : lang === 'fr'
          ? 'Option 1 · Propre :'
          : lang === 'es'
            ? 'Opción 1 · Propio:'
            : lang === 'it'
              ? 'Opzione 1 · Proprio:'
              : 'Option 1 · Proper:';
    const opt2Label =
      lang === 'vi'
        ? 'Phương án 2 · Kinh thường & Bài đọc trong mùa'
        : lang === 'fr'
          ? 'Option 2 · Office et Lectures de la Férie'
          : lang === 'es'
            ? 'Opción 2 · Oficio y Lecturas Feriales'
            : lang === 'it'
              ? 'Opzione 2 · Ufficio e Letture Feriali'
              : 'Option 2 · Seasonal Weekday Office & Readings';
    const opt3Prefix =
      lang === 'vi'
        ? 'Phương án 3 · Lịch chung:'
        : lang === 'fr'
          ? 'Option 3 · Calendrier Général :'
          : lang === 'es'
            ? 'Opción 3 · Calendario General:'
            : lang === 'it'
              ? 'Opzione 3 · Calendario Generale:'
              : 'Option 3 · General Calendar:';

    if (properCand) {
      const loc = getLocalizedTitle(properCand.celebration, lang);
      availableOptions.push({
        optionId: `opt-proper-${properCand.celebration.id}`,
        optionType: 'PROPER_CONGREGATION',
        label: `${opt1Prefix} ${loc.title}`,
        celebrationId: properCand.celebration.id,
        celebrationSlug: properCand.celebration.slug,
        title: loc.title,
        subtitle: loc.subtitle,
        rankCode: properCand.effectiveRank.code,
        rankLabel: getRankLabel(properCand.effectiveRank, lang),
        liturgicalColor: properCand.effectiveColor,
        linkedSaintIds: properCand.celebration.linkedSaintIds,
      });
    }

    if (seasonalCand) {
      const loc = getLocalizedTitle(seasonalCand.celebration, lang);
      availableOptions.push({
        optionId: `opt-seasonal-${seasonalCand.celebration.id}`,
        optionType: 'SEASONAL_WEEKDAY',
        label: opt2Label,
        celebrationId: seasonalCand.celebration.id,
        celebrationSlug: seasonalCand.celebration.slug,
        title: loc.title,
        subtitle: loc.subtitle,
        rankCode: seasonalCand.effectiveRank.code,
        rankLabel: getRankLabel(seasonalCand.effectiveRank, lang),
        liturgicalColor: seasonalCand.effectiveColor,
        linkedSaintIds: [],
      });
    }

    if (generalMemorial) {
      const loc = getLocalizedTitle(generalMemorial.celebration, lang);
      availableOptions.push({
        optionId: `opt-general-${generalMemorial.celebration.id}`,
        optionType: 'GENERAL_MEMORIAL',
        label: `${opt3Prefix} ${loc.title}`,
        celebrationId: generalMemorial.celebration.id,
        celebrationSlug: generalMemorial.celebration.slug,
        title: loc.title,
        subtitle: loc.subtitle,
        rankCode: generalMemorial.effectiveRank.code,
        rankLabel: getRankLabel(generalMemorial.effectiveRank, lang),
        liturgicalColor: generalMemorial.effectiveColor,
        linkedSaintIds: generalMemorial.celebration.linkedSaintIds,
      });
    }
  }

  return {
    localDateISO: finalClock.localDateISO,
    localTimeDisplay: finalClock.localTimeDisplay,
    ianaTimezone: finalClock.ianaTimezone,
    activeHour: finalClock.detectedHour,
    isFirstVespersActive,
    season: seasonalToday.season,
    seasonWeek: seasonalToday.seasonWeek,
    psalterWeek: seasonalToday.psalterWeek,
    sundayCycle: seasonalToday.sundayCycle,
    weekdayCycle: seasonalToday.weekdayCycle,
    alleluiaEnabled: seasonalToday.alleluiaEnabled,
    hasSecondReading: primary.effectiveRank.hasSecondReading,
    primaryCelebration: {
      id: primary.celebration.id,
      slug: primary.celebration.slug,
      title: primaryLoc.title,
      subtitle: primaryLoc.subtitle,
      rankCode: primary.effectiveRank.code,
      rankLabel: getRankLabel(primary.effectiveRank, lang),
      color: primary.effectiveColor,
      linkedSaintIds: primary.celebration.linkedSaintIds,
    },
    availableOptions,
  };
}
