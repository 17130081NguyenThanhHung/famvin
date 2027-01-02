import {
  addDaysUTC,
  computeSeasonalContext,
  parseISODateUTC,
  toISODateUTC,
} from '../engine/easter-calendar';
import type {
  HourSectionItem,
  LiturgicalHourType,
  OorYearCycle,
  ResolvedLiturgicalDay,
  StructuredLiturgyBlock,
} from '../types/liturgy';
import {
  normalizePdfHourReadingSections,
  realignPdfHourSectionAntiphons,
} from './liturgy-block-format';
import { extractLeadingReadingSummary } from '../services/scripture-verse-formatter';
import {
  composeAdventHourWithPsalter,
  getAdventDayKey,
  getAdventDayProper,
} from '../data/advent-liturgy-proper';
import {
  composePsalmodySectionsWithAntiphons,
  extractAntiphonsFromSections,
  findPsalmodySectionIndices,
  isPsalmodyHour,
  isPsalmodySectionTitle,
  resolvePsalmodyAntiphonsByPriority,
} from './psalmody-antiphon-composer';
import {
  getYearCycleGospelAntiphon,
  resolveYearCycleAntiphonKey,
  SPECIAL_TRANSITION_LITURGY,
} from '../data/liturgical-year-abc-antiphons';
import { applySeasonalCanticleAndRubrics } from './seasonal-canticle-rubrics';
import {
  cleanKpvOcrText,
  composeSaintHourWithPsalterPsalmody,
  extractCleanCommonCollect,
  extractHourPsalmodySections,
  resolveLiturgicalAssemblyMode,
} from '../engine/liturgical-hour-assembler';
import {
  applyComplineHymnSelectionToPdfSections,
  applySeasonalMiddayHymnPriorityToPdfSections,
} from '../data/hour-supplements';
import {
  buildAfterEpiphanyDaySections,
  buildBaptismOfLordDaySections,
  buildBeforeEpiphanyMiddaySections,
  buildChristmasDayHourSections,
  buildChristmasFirstVespersSections,
  buildChristmasOctaveDaySections,
  buildEpiphanyDaySections,
  buildEpiphanyFirstVespersSections,
  buildHolyFamilyDaySections,
  buildHolyFamilyFirstVespersSections,
  buildMaryMotherOfGodHourSections,
} from '../data/christmas-liturgy-proper';
import {
  getVincentianProperEnBySlug,
  type VincentianEnFullHour,
  type VincentianEnHymn,
  type VincentianProperEnRecord,
} from '../data/vincentian-propers-en';

export const KPV_SOURCE_PDF_PATH =
  '/assets/aistudio/catholicinart.com_Ca_c_Gio___Kinh_Phu_ng_Vu__9ef88538.pdf';

export interface PdfHourSection {
  id: string;
  title: string;
  citation?: string;
  blocks: StructuredLiturgyBlock[];
  alternativeBlocks?: Array<{
    label: string;
    blocks: StructuredLiturgyBlock[];
  }>;
}

export interface KpvPsalterDay {
  dayOfWeek: number;
  dayName: string;
  psalterWeek: 1 | 2 | 3 | 4;
  hours: Partial<Record<LiturgicalHourType, PdfHourSection[]>>;
}

export interface KpvPsalterWeekData {
  psalterWeek: 1 | 2 | 3 | 4;
  title: string;
  days: Record<string, KpvPsalterDay>;
}

export interface KpvComplineDay {
  dayOfWeek: number;
  dayName: string;
  sections: PdfHourSection[];
}

export interface KpvComplineData {
  title: string;
  days: Record<string, KpvComplineDay>;
}

export interface KpvSanctoraleEntry {
  id: string;
  mmdd: string;
  day: number;
  month: number;
  title: string;
  rankNote: string;
  commonRef: string;
  hours: Partial<Record<LiturgicalHourType, PdfHourSection[]>>;
  properSections: PdfHourSection[];
}

export interface KpvSanctoraleMonthData {
  month: number;
  title: string;
  entriesByDate: Record<string, KpvSanctoraleEntry[]>;
}

export interface KpvNamedHoursItem {
  slug: string;
  title: string;
  hours: Partial<Record<LiturgicalHourType, PdfHourSection[]>>;
  properSections?: PdfHourSection[];
}

export interface KpvCollectionData {
  title: string;
  items: Record<string, KpvNamedHoursItem>;
}

export interface KpvSeasonEntry {
  id: string;
  title: string;
  hours: Partial<Record<LiturgicalHourType, PdfHourSection[]>>;
  properSections?: PdfHourSection[];
}

export interface KpvSeasonData {
  season: string;
  title: string;
  entries: KpvSeasonEntry[];
}

export interface KpvBookIndex {
  sourcePdf: string;
  sourceTitle: string;
  totalPages: number;
  psalterWeeks: Record<
    string,
    {
      file: string;
      title: string;
      days: Record<string, { dayName: string; hours: LiturgicalHourType[] }>;
    }
  >;
  complineFile: string;
  sanctoraleMonths: Record<
    string,
    {
      file: string;
      title: string;
      dates: Record<
        string,
        Array<{ id: string; title: string; rankNote: string; commonRef: string }>
      >;
    }
  >;
  solemnities: Array<{ slug: string; title: string; hours: LiturgicalHourType[] }>;
  commons: Array<{ slug: string; title: string; hours: LiturgicalHourType[] }>;
  seasons: Record<
    string,
    {
      file: string;
      title: string;
      entryCount: number;
      entries: Array<{ id: string; title: string; hours: LiturgicalHourType[] }>;
    }
  >;
}

export interface KpvEnBookIndex {
  lang: 'en';
  sourceTitle: string;
  ordinaryRitesFile: string;
  ordinarySundaysFile: string;
  psalterWeeks: Record<
    string,
    {
      file: string;
      days: Record<string, LiturgicalHourType[]>;
    }
  >;
  complineFile: string | null;
  sanctoraleMonths: Record<
    string,
    {
      file: string;
      dates: Record<
        string,
        Array<{
          id: string;
          title: string;
          rankNote: string;
          commonRef: string;
          hours: LiturgicalHourType[];
        }>
      >;
    }
  >;
  solemnities: string[];
  commons: string[];
  seasons: Record<string, string | Record<string, unknown>>;
  copyrightNotice?: string;
}

export interface KpvEnSeasonEntry {
  id: string;
  title: string;
  season: 'ADVENT' | 'CHRISTMAS' | 'LENT' | 'TRIDUUM' | 'EASTER';
  week?: number;
  dayOfWeek?: number;
  mmdd?: string;
  isPartialWeekdayProper?: boolean;
  invitatoryAntiphon?: string;
  hours: Partial<Record<LiturgicalHourType, PdfHourSection[]>>;
}

export interface KpvEnSeasonAdventChristmasData {
  season: string;
  title: string;
  adventHymns?: {
    beforeDec17?: {
      morning?: StructuredLiturgyBlock[];
      evening?: StructuredLiturgyBlock[];
    };
    afterDec17?: {
      morning?: StructuredLiturgyBlock[];
      evening?: StructuredLiturgyBlock[];
    };
  };
  entriesById: Record<string, KpvEnSeasonEntry>;
}

export interface KpvEnSeasonLentEasterData {
  season: string;
  title: string;
  version?: string;
  source?: string;
  entriesById: Record<string, KpvEnSeasonEntry>;
}

export interface KpvEnOorPsalmEntry {
  ref: string;
  antiphon: string;
  psalmPrayer?: string;
  verses?: string[][];
}

export type KpvEnOorPsalmItem = KpvEnOorPsalmEntry;

export interface KpvEnOorResponsory {
  citation?: string;
  pairs: Array<{ leader: string; people: string }>;
}

export interface KpvEnOorEntry {
  feast: string;
  invitatoryAntiphon: string;
  hymn: {
    text: string;
    credit?: string;
  };
  psalms: KpvEnOorPsalmItem[];
  transitionResponsory: {
    leader: string;
    people: string;
  };
  reading1: {
    citation?: string;
    heading?: string;
    source?: string;
    paragraphs: string[];
  };
  responsory1: KpvEnOorResponsory;
  reading2: {
    heading?: string;
    source?: string;
    paragraphs: string[];
  };
  responsory2: KpvEnOorResponsory;
  hasTeDeum?: boolean;
  /** When true (or on Memorials outside Christmas Octave), prefer dynamic Psalter Week OOR psalms */
  usePsalterScheduleOnMemorial?: boolean;
  /** Optional 2-year Biblical lectionary cycle marker ('I' | 'II'); omitted for canonical single-year default */
  yearCycle?: OorYearCycle;
  concludingPrayer: string;
}

export interface KpvEnSeasonalCycleReadings {
  reading1: {
    citation?: string;
    heading?: string;
    source?: string;
    paragraphs: string[];
  };
  responsory1: KpvEnOorResponsory;
  reading2: {
    heading?: string;
    source?: string;
    paragraphs: string[];
  };
  responsory2: KpvEnOorResponsory;
}

export interface KpvEnSeasonalCycleOor {
  invitatoryAntiphon: string;
  hymn: {
    text: string;
    credit?: string;
  };
  transitionResponsory: {
    leader: string;
    people: string;
  };
  concludingPrayer: string;
  /** Canonical single-year fixed OOR readings (default matching kpv.vn & divineoffice.org) */
  defaultReading?: KpvEnSeasonalCycleReadings;
  /** Legacy / optional 3-year Sunday readings map (retained for explicit query compatibility) */
  bySundayCycle?: Partial<Record<'A' | 'B' | 'C', KpvEnSeasonalCycleReadings>>;
  /** Optional 2-year Biblical lectionary readings map ('ODD' = Year I, 'EVEN' = Year II) */
  byWeekdayCycle?: Partial<Record<'ODD' | 'EVEN', KpvEnSeasonalCycleReadings>>;
}

export interface KpvEnOorReadingsData {
  version?: string;
  source?: string;
  teDeum: {
    title: string;
    paragraphs: string[];
    note?: string;
  };
  byKey: Record<string, KpvEnOorEntry>;
  byFixedMmDd?: Record<string, string>;
  bySlug?: Record<string, string>;
  psalmTexts?: Record<string, string[] | string[][]>;
  psalterOorSchedule?: Record<
    string,
    Record<string, Array<{ ref: string; antiphon: string; psalmPrayer?: string; verses?: string[][] }>>
  >;
  seasonalCycles?: Record<string, KpvEnSeasonalCycleOor>;
}

export interface KpvEnPsalmPrayersData {
  version?: string;
  language?: string;
  source?: string;
  note?: string;
  byPsalm: Record<string, string>;
}

export interface KpvEnOrdinarySundayEntry {
  week: number;
  note?: string;
  evening1Antiphon?: string;
  morningAntiphon?: string;
  evening2Antiphon?: string;
  concludingPrayer?: string;
}

export interface KpvEnOrdinarySundaysData {
  title: string;
  weeks: Record<string, KpvEnOrdinarySundayEntry>;
  lentSundayCanticle?: {
    title: string;
    citation?: string;
    blocks: StructuredLiturgyBlock[];
  };
}

export interface KpvEnOrdinaryRitesData {
  morningIntro?: StructuredLiturgyBlock[];
  hourIntro?: StructuredLiturgyBlock[];
  invitatoryPsalms?: Record<
    string,
    { title: string; citation?: string; blocks: StructuredLiturgyBlock[] }
  >;
  benedictus?: { title: string; citation?: string; blocks: StructuredLiturgyBlock[] };
  magnificat?: { title: string; citation?: string; blocks: StructuredLiturgyBlock[] };
  daytimeHymns?: Partial<
    Record<
      'MIDDAY_TERCE' | 'MIDDAY_SEXT' | 'MIDDAY_NONE',
      { title: string; blocks: StructuredLiturgyBlock[] }
    >
  >;
  ourFather?: string;
  conclusions?: { long?: string; short?: string };
  dismissal?: StructuredLiturgyBlock[];
  daytimeDismissal?: StructuredLiturgyBlock[];
}

const jsonCache = new Map<string, Promise<unknown>>();
const jsonCacheEn = new Map<string, Promise<unknown>>();
let kpvCacheBustNonce = 0;

function buildKpvFetchArgs(url: string): { requestUrl: string; init?: RequestInit } {
  if (kpvCacheBustNonce > 0 && typeof window !== 'undefined') {
    const sep = url.includes('?') ? '&' : '?';
    return {
      requestUrl: `${url}${sep}t=${kpvCacheBustNonce}`,
      init: { cache: 'no-store' },
    };
  }
  return { requestUrl: url };
}

export function clearKpvBookEnMemoryCache(): void {
  jsonCacheEn.clear();
  kpvCacheBustNonce += 1;
}

export function clearKpvBookMemoryCache(): void {
  jsonCache.clear();
  jsonCacheEn.clear();
  kpvCacheBustNonce += 1;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

async function fetchCachedJson<T>(
  relativeFile: string,
  validate?: (data: unknown) => data is T
): Promise<T> {
  const url = `/data/kpv-book/${relativeFile}`;
  const existing = jsonCache.get(url);
  if (existing) {
    return existing as Promise<T>;
  }
  const req = (async () => {
    try {
      const { requestUrl, init } = buildKpvFetchArgs(url);
      const res = init ? await fetch(requestUrl, init) : await fetch(requestUrl);
      if (!res.ok) {
        throw new Error(`Failed to fetch KPV book data (${url}): HTTP ${res.status}`);
      }
      const contentType = res.headers?.get?.('content-type') ?? '';
      if (contentType && /text\/html/i.test(contentType)) {
        throw new Error(`Unexpected HTML response when fetching KPV book data (${url})`);
      }
      const parsed: unknown = await res.json();
      if (!isPlainObject(parsed)) {
        throw new Error(`Invalid JSON root payload for KPV book data (${url})`);
      }
      if (validate && !validate(parsed)) {
        throw new Error(`Invalid KPV book schema for (${url})`);
      }
      return parsed as T;
    } catch (err) {
      jsonCache.delete(url);
      throw err;
    }
  })();
  jsonCache.set(url, req);
  return req;
}

export interface OorResponsoryPair {
  leader: string;
  people: string;
}

export interface OorReading1Data {
  citation?: string;
  heading: string;
  source: string;
  paragraphs: string[];
}

export interface OorReading2Data {
  heading: string;
  source: string;
  paragraphs: string[];
}

export interface OorResponsoryData {
  citation?: string;
  pairs: OorResponsoryPair[];
}

export interface OorDayReadingsEntry {
  feast: string;
  invitatoryAntiphon?: string;
  transitionResponsory?: OorResponsoryPair;
  reading1: OorReading1Data;
  responsory1?: OorResponsoryData;
  reading2: OorReading2Data;
  responsory2?: OorResponsoryData;
}

export interface OorReadingsViData {
  version: string;
  source?: string;
  teDeum?: {
    title: string;
    paragraphs: string[];
  };
  byDate: Record<string, OorDayReadingsEntry>;
  bySlug?: Record<string, string>;
  byFixedMmDd?: Record<string, string>;
}

export function loadOorReadingsVi(): Promise<OorReadingsViData> {
  return fetchCachedJson<OorReadingsViData>(
    'oor-readings-vi.json',
    (d): d is OorReadingsViData => isPlainObject(d) && isPlainObject(d.byDate)
  );
}

const OOR_SLUG_ALIAS_MAP: Record<string, string> = {
  'advent-sunday-4': 'advent-sunday-4',
  'sunday-4-advent': 'advent-sunday-4',
  'advent-4-sunday': 'advent-sunday-4',
  christmas: 'christmas',
  'christmas-day': 'christmas',
  'nativity-of-the-lord': 'christmas',
  'holy-family': 'holy-family',
  'feast-of-the-holy-family': 'holy-family',
  'mary-mother-of-god': 'mary-mother-of-god',
  'solemnity-of-mary-mother-of-god': 'mary-mother-of-god',
  epiphany: 'epiphany',
  'epiphany-of-the-lord': 'epiphany',
  'after-epiphany-mon': 'after-epiphany-mon',
  'after-epiphany-tue': 'after-epiphany-tue',
  'after-epiphany-wed': 'after-epiphany-wed',
  'after-epiphany-thu': 'after-epiphany-thu',
  'after-epiphany-fri': 'after-epiphany-fri',
};

/**
 * Looks up the day's Office of Readings (Kinh Sách) full texts in oor-readings-vi.json
 * using the canonical priority:
 * 1) Exact date `byDate[dateISO]`
 * 2) Celebration / contextual slug `bySlug[slug]`
 * 3) Fixed calendar `byFixedMmDd[mmdd]` (only when NOT a Sunday, i.e. dayOfWeek !== 0)
 */
export function lookupOorReadingsEntry(
  data: OorReadingsViData,
  params: {
    dateISO: string;
    slug?: string;
    mmdd?: string;
    dayOfWeek?: number;
    season?: string;
    seasonWeek?: number;
    christmasSubPeriod?: 'OCTAVE' | 'BEFORE_EPIPHANY' | 'AFTER_EPIPHANY';
  }
): OorDayReadingsEntry | null {
  if (!data || !isPlainObject(data.byDate)) return null;

  const { dateISO, slug, season, seasonWeek, christmasSubPeriod } = params;
  const parsed = parseLocalDateParts(dateISO);
  const mmdd = params.mmdd ?? parsed.mmdd;
  const dayOfWeek = params.dayOfWeek ?? parsed.dayOfWeek;

  // 1) Exact YYYY-MM-DD match
  if (dateISO && data.byDate[dateISO]) {
    return data.byDate[dateISO];
  }

  // 2) Slug match (explicit slug, aliases, and computed seasonal feast/weekday slugs)
  if (data.bySlug && isPlainObject(data.bySlug)) {
    const slugCandidates: string[] = [];
    if (slug) {
      slugCandidates.push(slug);
      const aliased = OOR_SLUG_ALIAS_MAP[slug];
      if (aliased && aliased !== slug) slugCandidates.push(aliased);
    }
    if (season === 'ADVENT' && seasonWeek === 4 && dayOfWeek === 0) {
      slugCandidates.push('advent-sunday-4');
    }
    if (parsed.month === 12 && parsed.day === 25) {
      slugCandidates.push('christmas');
    }
    if (
      (parsed.month === 12 && parsed.day >= 26 && parsed.day <= 31 && dayOfWeek === 0) ||
      (parsed.month === 12 && parsed.day === 30 && dayOfWeek === 5)
    ) {
      slugCandidates.push('holy-family');
    }
    if (parsed.month === 1 && parsed.day === 1) {
      slugCandidates.push('mary-mother-of-god');
    }
    if (
      season === 'CHRISTMAS' &&
      parsed.month === 1 &&
      parsed.day >= 2 &&
      parsed.day <= 8 &&
      dayOfWeek === 0
    ) {
      slugCandidates.push('epiphany');
    }
    if (season === 'CHRISTMAS' && christmasSubPeriod === 'AFTER_EPIPHANY') {
      if (dayOfWeek === 1) slugCandidates.push('after-epiphany-mon');
      if (dayOfWeek === 2) slugCandidates.push('after-epiphany-tue');
      if (dayOfWeek === 3) slugCandidates.push('after-epiphany-wed');
      if (dayOfWeek === 4) slugCandidates.push('after-epiphany-thu');
      if (dayOfWeek === 5) slugCandidates.push('after-epiphany-fri');
    }

    for (const cand of slugCandidates) {
      const targetDateKey = data.bySlug[cand];
      if (targetDateKey && data.byDate[targetDateKey]) {
        return data.byDate[targetDateKey];
      }
    }
  }

  // 3) Fixed MM-DD match (only when NOT a Sunday)
  if (dayOfWeek !== 0 && mmdd && data.byFixedMmDd && isPlainObject(data.byFixedMmDd)) {
    const targetDateKey = data.byFixedMmDd[mmdd];
    if (targetDateKey && data.byDate[targetDateKey]) {
      return data.byDate[targetDateKey];
    }
  }

  return null;
}

/**
 * Converts an OorDayReadingsEntry into the 5 canonical kpv.vn Office of Readings sections:
 * 1) Xướng đáp (chuyển tiếp trước Bài đọc)
 * 2) Bài đọc I (Kinh Thánh)
 * 3) Xướng đáp I
 * 4) Bài đọc II (Giáo Phụ / Thánh nhân)
 * 5) Xướng đáp II
 */
export function buildOorReadingsSections(
  entry: OorDayReadingsEntry,
  idPrefix = 'oor-kpv'
): PdfHourSection[] {
  const sections: PdfHourSection[] = [];

  if (entry.transitionResponsory?.leader || entry.transitionResponsory?.people) {
    sections.push({
      id: `${idPrefix}-transition-resp`,
      title: 'Xướng đáp',
      blocks: [
        {
          type: 'response',
          role: 'PRESIDER',
          label: 'RESPONSORY',
          leader: entry.transitionResponsory.leader ?? '',
          people: entry.transitionResponsory.people ?? '',
        },
      ],
    });
  }

  if (entry.reading1) {
    const r1Blocks: StructuredLiturgyBlock[] = [];
    const { summary, bodyParagraphs } = extractLeadingReadingSummary(
      entry.reading1.paragraphs ?? []
    );
    if (entry.reading1.heading?.trim()) {
      r1Blocks.push({
        type: 'rubric',
        label: 'READING_HEADING',
        text: entry.reading1.heading.trim(),
      });
    }
    if (summary) {
      r1Blocks.push({
        type: 'rubric',
        label: 'READING_SUMMARY',
        text: summary,
      });
    }
    if (entry.reading1.source?.trim()) {
      r1Blocks.push({
        type: 'rubric',
        label: 'READING_SOURCE',
        text: entry.reading1.source.trim(),
      });
    }
    for (const para of bodyParagraphs) {
      r1Blocks.push({ type: 'paragraph', text: para });
    }
    sections.push({
      id: `${idPrefix}-reading-1`,
      title: 'Bài đọc I',
      ...(entry.reading1.citation?.trim() ? { citation: entry.reading1.citation.trim() } : {}),
      blocks: r1Blocks,
    });
  }

  if (entry.responsory1 && Array.isArray(entry.responsory1.pairs) && entry.responsory1.pairs.length > 0) {
    sections.push({
      id: `${idPrefix}-responsory-1`,
      title: 'Xướng đáp I',
      ...(entry.responsory1.citation?.trim() ? { citation: entry.responsory1.citation.trim() } : {}),
      blocks: entry.responsory1.pairs.map((pair) => ({
        type: 'response',
        role: 'PRESIDER',
        label: 'RESPONSORY',
        leader: pair.leader,
        people: pair.people,
      })),
    });
  }

  if (entry.reading2) {
    const r2Blocks: StructuredLiturgyBlock[] = [];
    if (entry.reading2.heading?.trim()) {
      r2Blocks.push({
        type: 'rubric',
        label: 'READING_HEADING',
        text: entry.reading2.heading.trim(),
      });
    }
    if (entry.reading2.source?.trim()) {
      r2Blocks.push({
        type: 'rubric',
        label: 'READING_SOURCE',
        text: entry.reading2.source.trim(),
      });
    }
    for (const para of entry.reading2.paragraphs ?? []) {
      const cleaned = para?.trim();
      if (cleaned) {
        r2Blocks.push({ type: 'paragraph', text: cleaned });
      }
    }
    sections.push({
      id: `${idPrefix}-reading-2`,
      title: 'Bài đọc II',
      blocks: r2Blocks,
    });
  }

  if (entry.responsory2 && Array.isArray(entry.responsory2.pairs) && entry.responsory2.pairs.length > 0) {
    sections.push({
      id: `${idPrefix}-responsory-2`,
      title: 'Xướng đáp II',
      ...(entry.responsory2.citation?.trim() ? { citation: entry.responsory2.citation.trim() } : {}),
      blocks: entry.responsory2.pairs.map((pair) => ({
        type: 'response',
        role: 'PRESIDER',
        label: 'RESPONSORY',
        leader: pair.leader,
        people: pair.people,
      })),
    });
  }

  return sections;
}

const OOR_READING_1_RE = /^(?:bài\s+đọc\s+(?:1|i)\b|first\s+reading\b)/i;
const OOR_READING_2_RE = /^(?:bài\s+đọc\s+(?:2|ii)\b|second\s+reading\b)/i;
const OOR_STANDALONE_TRANSITION_RESP_RE = /^xướng\s+đáp$/i;
const OOR_POST_READINGS_ANCHOR_RE =
  /thánh\s+(?:thi|ca).*te\s*deum|te\s*deum|lời\s+nguyện|concluding\s+prayer|kết\s+thúc/i;

/**
 * Injects the 5 canonical Office of Readings sections (transition responsory, Reading I,
 * Responsory I, Reading II, Responsory II) right after Psalmody and before Te Deum / Lời nguyện,
 * replacing any `oor-readings-rubric-note` placeholder and deduplicating any standalone transition
 * Xướng đáp. Preserves hours that already have both real Reading I and Reading II intact.
 */
export function injectOorReadingsIntoPdfSections(
  sections: PdfHourSection[],
  entry: OorDayReadingsEntry | null,
  idPrefix = 'oor-kpv'
): PdfHourSection[] {
  if (!entry || !Array.isArray(sections) || sections.length === 0) {
    return sections;
  }

  const hasRealReading1 = sections.some(
    (s) =>
      s.id !== 'oor-readings-rubric-note' &&
      OOR_READING_1_RE.test((s.title ?? '').trim()) &&
      Array.isArray(s.blocks) &&
      s.blocks.some((b) => b.type === 'paragraph' || b.type === 'verse')
  );
  const hasRealReading2 = sections.some(
    (s) =>
      s.id !== 'oor-readings-rubric-note' &&
      OOR_READING_2_RE.test((s.title ?? '').trim()) &&
      Array.isArray(s.blocks) &&
      s.blocks.some((b) => b.type === 'paragraph' || b.type === 'verse')
  );

  if (hasRealReading1 && hasRealReading2) {
    return sections;
  }

  const injected = buildOorReadingsSections(entry, idPrefix);
  if (injected.length === 0) {
    return sections;
  }

  const filtered = sections.filter((sec) => {
    if (sec.id === 'oor-readings-rubric-note') return false;
    // Remove standalone transition Xướng đáp right after Psalmody when we are injecting the full OOR block set
    if (
      !hasRealReading1 &&
      !hasRealReading2 &&
      OOR_STANDALONE_TRANSITION_RESP_RE.test((sec.title ?? '').trim())
    ) {
      return false;
    }
    return true;
  });

  const insertIdx = filtered.findIndex((sec) =>
    OOR_POST_READINGS_ANCHOR_RE.test((sec.title ?? '').trim())
  );

  if (insertIdx >= 0) {
    filtered.splice(insertIdx, 0, ...injected);
  } else {
    filtered.push(...injected);
  }

  return filtered;
}

export function loadKpvIndex(): Promise<KpvBookIndex> {
  return fetchCachedJson<KpvBookIndex>(
    'index.json',
    (d): d is KpvBookIndex =>
      isPlainObject(d) && isPlainObject(d.sanctoraleMonths) && isPlainObject(d.psalterWeeks)
  );
}

export function loadPsalterWeek(week: 1 | 2 | 3 | 4): Promise<KpvPsalterWeekData> {
  return fetchCachedJson<KpvPsalterWeekData>(
    `psalter-w${week}.json`,
    (d): d is KpvPsalterWeekData => isPlainObject(d) && isPlainObject(d.days)
  );
}

export function loadCompline(): Promise<KpvComplineData> {
  return fetchCachedJson<KpvComplineData>(
    'compline.json',
    (d): d is KpvComplineData => isPlainObject(d) && isPlainObject(d.days)
  );
}

export function loadSanctoraleMonth(month: number): Promise<KpvSanctoraleMonthData> {
  const mm = String(Math.max(1, Math.min(12, month))).padStart(2, '0');
  return fetchCachedJson<KpvSanctoraleMonthData>(
    `sanctorale-${mm}.json`,
    (d): d is KpvSanctoraleMonthData => isPlainObject(d) && isPlainObject(d.entriesByDate)
  );
}

export function loadCommons(): Promise<KpvCollectionData> {
  return fetchCachedJson<KpvCollectionData>(
    'commons.json',
    (d): d is KpvCollectionData => isPlainObject(d) && isPlainObject(d.items)
  );
}

export function loadSolemnities(): Promise<KpvCollectionData> {
  return fetchCachedJson<KpvCollectionData>(
    'solemnities.json',
    (d): d is KpvCollectionData => isPlainObject(d) && isPlainObject(d.items)
  );
}

export function loadSeason(
  seasonKey: 'ADVENT' | 'LENT' | 'EASTER'
): Promise<KpvSeasonData> {
  const fileMap: Record<'ADVENT' | 'LENT' | 'EASTER', string> = {
    ADVENT: 'season-advent-christmas.json',
    LENT: 'season-lent.json',
    EASTER: 'season-easter.json',
  };
  return fetchCachedJson<KpvSeasonData>(
    fileMap[seasonKey],
    (d): d is KpvSeasonData => isPlainObject(d) && Array.isArray(d.entries)
  );
}

/**
 * Isolated English KPV book fetcher (/data/kpv-book-en/) using its own cache namespace
 * so Vietnamese /data/kpv-book/ data and cache are never overwritten or altered.
 */
async function fetchCachedEnJson<T>(
  relativeFile: string,
  validate?: (data: unknown) => data is T
): Promise<T> {
  const url = `/data/kpv-book-en/${relativeFile}`;
  const existing = jsonCacheEn.get(url);
  if (existing) {
    return existing as Promise<T>;
  }
  const req = (async () => {
    try {
      const { requestUrl, init } = buildKpvFetchArgs(url);
      const res = init ? await fetch(requestUrl, init) : await fetch(requestUrl);
      if (!res.ok) {
        throw new Error(`Failed to fetch English KPV book data (${url}): HTTP ${res.status}`);
      }
      const contentType = res.headers?.get?.('content-type') ?? '';
      if (contentType && /text\/html/i.test(contentType)) {
        throw new Error(`Unexpected HTML response when fetching English KPV book data (${url})`);
      }
      const parsed: unknown = await res.json();
      if (!isPlainObject(parsed)) {
        throw new Error(`Invalid JSON root payload for English KPV book data (${url})`);
      }
      if (validate && !validate(parsed)) {
        throw new Error(`Invalid English KPV book schema for (${url})`);
      }
      return parsed as T;
    } catch (err) {
      jsonCacheEn.delete(url);
      throw err;
    }
  })();
  jsonCacheEn.set(url, req);
  return req;
}

export function loadKpvEnIndex(): Promise<KpvEnBookIndex> {
  return fetchCachedEnJson<KpvEnBookIndex>(
    'index.json',
    (d): d is KpvEnBookIndex =>
      isPlainObject(d) && isPlainObject(d.sanctoraleMonths) && isPlainObject(d.psalterWeeks)
  );
}

export function loadEnPsalterWeek(week: 1 | 2 | 3 | 4): Promise<KpvPsalterWeekData> {
  return fetchCachedEnJson<KpvPsalterWeekData>(
    `psalter-w${week}.json`,
    (d): d is KpvPsalterWeekData => isPlainObject(d) && isPlainObject(d.days)
  );
}

export function loadEnCommons(): Promise<KpvCollectionData> {
  return fetchCachedEnJson<KpvCollectionData>(
    'commons.json',
    (d): d is KpvCollectionData => isPlainObject(d) && isPlainObject(d.items)
  );
}

export function loadEnSolemnities(): Promise<KpvCollectionData> {
  return fetchCachedEnJson<KpvCollectionData>(
    'solemnities.json',
    (d): d is KpvCollectionData => isPlainObject(d) && isPlainObject(d.items)
  );
}

export function loadEnSanctoraleMonth(month: number): Promise<KpvSanctoraleMonthData> {
  const mm = String(Math.max(1, Math.min(12, month))).padStart(2, '0');
  return fetchCachedEnJson<KpvSanctoraleMonthData>(
    `sanctorale-${mm}.json`,
    (d): d is KpvSanctoraleMonthData => isPlainObject(d) && isPlainObject(d.entriesByDate)
  );
}

export function loadEnOrdinarySundays(): Promise<KpvEnOrdinarySundaysData> {
  return fetchCachedEnJson<KpvEnOrdinarySundaysData>(
    'ordinary-sundays.json',
    (d): d is KpvEnOrdinarySundaysData => isPlainObject(d) && isPlainObject(d.weeks)
  );
}

export function loadEnOrdinaryRites(): Promise<KpvEnOrdinaryRitesData> {
  return fetchCachedEnJson<KpvEnOrdinaryRitesData>(
    'ordinary-rites.json',
    (d): d is KpvEnOrdinaryRitesData => isPlainObject(d)
  );
}

export function loadEnCompline(): Promise<KpvComplineData> {
  return fetchCachedEnJson<KpvComplineData>(
    'compline.json',
    (d): d is KpvComplineData => isPlainObject(d) && isPlainObject(d.days)
  );
}

export function loadEnAdventChristmas(): Promise<KpvEnSeasonAdventChristmasData> {
  return fetchCachedEnJson<KpvEnSeasonAdventChristmasData>(
    'season-advent-christmas.json',
    (d): d is KpvEnSeasonAdventChristmasData =>
      isPlainObject(d) && isPlainObject(d.entriesById)
  );
}

export function loadEnLent(): Promise<KpvEnSeasonLentEasterData> {
  return fetchCachedEnJson<KpvEnSeasonLentEasterData>(
    'season-lent.json',
    (d): d is KpvEnSeasonLentEasterData =>
      isPlainObject(d) && isPlainObject(d.entriesById)
  );
}

export function loadEnEaster(): Promise<KpvEnSeasonLentEasterData> {
  return fetchCachedEnJson<KpvEnSeasonLentEasterData>(
    'season-easter.json',
    (d): d is KpvEnSeasonLentEasterData =>
      isPlainObject(d) && isPlainObject(d.entriesById)
  );
}

export function loadEnOorReadings(): Promise<KpvEnOorReadingsData> {
  return fetchCachedEnJson<KpvEnOorReadingsData>(
    'oor-readings-en.json',
    (d): d is KpvEnOorReadingsData =>
      isPlainObject(d) && isPlainObject(d.byKey) && isPlainObject(d.teDeum)
  );
}

export async function loadEnPsalmPrayers(): Promise<Record<string, string>> {
  const data = await fetchCachedEnJson<KpvEnPsalmPrayersData>(
    'psalm-prayers-en.json',
    (d): d is KpvEnPsalmPrayersData => isPlainObject(d) && isPlainObject(d.byPsalm)
  );
  return data.byPsalm;
}

const CLOSING_PRAYER_TITLE_RE = /^(?:lời\s*nguyện|kinh\s*lạy\s*cha)\b/i;
const COLLECT_ONLY_TITLE_RE = /^lời\s*nguyện\b/i;
const NEW_HOUR_START_TITLE_RE = /^(?:thánh\s*thi|giáo\s*đầu)\b/i;
const PSALM_TITLE_RE = /^(?:ca\s*vịnh|tv\b|tc\b|thánh\s*vịnh)/i;
const READING_TITLE_RE = /^lời\s*chúa\b/i;
const RESPONSORY_TITLE_RE = /^xướng\s*đáp\b/i;
const HYMN_TITLE_RE = /^thánh\s*thi\b/i;
const KET_THUC_TITLE_RE = /^kết\s*thúc\b/i;
const GIAO_DAU_TITLE_RE = /^giáo\s*đầu\b/i;

function trimSpilloverAfterClosingPrayer(cycle: PdfHourSection[]): PdfHourSection[] {
  for (let i = 4; i < cycle.length - 1; i++) {
    const curTitle = (cycle[i]?.title ?? '').trim();
    const nextTitle = (cycle[i + 1]?.title ?? '').trim();
    if (
      KET_THUC_TITLE_RE.test(curTitle) ||
      (CLOSING_PRAYER_TITLE_RE.test(curTitle) &&
        (NEW_HOUR_START_TITLE_RE.test(nextTitle) || PSALM_TITLE_RE.test(nextTitle)))
    ) {
      return cycle.slice(0, i + 1);
    }
  }
  return cycle;
}

/**
 * Splits a multi-day seasonal or common PDF section array into individual day-cycles
 * (at every restarting section ID such as `*-s1` or repeated ID boundary) and returns
 * the exact requested cycle cleanly trimmed of any trailing next-day Office spillover.
 */
export function extractSeasonalHourCycle(
  sections: PdfHourSection[],
  cycleIndex = 0
): PdfHourSection[] {
  if (sections.length <= 1) return sections;

  const cycles: PdfHourSection[][] = [];
  let currentCycle: PdfHourSection[] = [];
  let seenInCycle = new Set<string>();

  for (const sec of sections) {
    const id = sec?.id ?? '';
    const isRestart =
      currentCycle.length > 0 &&
      ((id && seenInCycle.has(id)) || (currentCycle.length >= 4 && /-s1$/i.test(id)));
    if (isRestart) {
      cycles.push(trimSpilloverAfterClosingPrayer(currentCycle));
      currentCycle = [sec];
      seenInCycle = new Set<string>(id ? [id] : []);
    } else {
      currentCycle.push(sec);
      if (id) seenInCycle.add(id);
    }
  }
  if (currentCycle.length > 0) {
    cycles.push(trimSpilloverAfterClosingPrayer(currentCycle));
  }

  if (cycles.length === 0) return sections;
  const safeIdx = Math.min(Math.max(0, cycleIndex), cycles.length - 1);
  return cycles[safeIdx];
}

/**
 * Extracts the primary (index 0) liturgical hour from a concatenated seasonal PDF array.
 */
export function extractPrimarySeasonalHourSections(
  sections: PdfHourSection[]
): PdfHourSection[] {
  return extractSeasonalHourCycle(sections, 0);
}

/**
 * When a seasonal Midday array (e.g. Christmas, Epiphany, Holy Week, Easter Sunday)
 * contains 2 or 3 concatenated (Lời Chúa + Xướng đáp) pairs for Terce/Sext/None,
 * extracts ONLY the single reading & responsory matching `activeHour`, keeping
 * the hymn and midday psalms intact and appending `fallbackCollect` if missing.
 */
export function normalizeSeasonalMiddaySections(
  sections: PdfHourSection[],
  activeHour: LiturgicalHourType,
  fallbackCollect?: PdfHourSection
): PdfHourSection[] {
  if (
    activeHour !== 'MIDDAY_TERCE' &&
    activeHour !== 'MIDDAY_SEXT' &&
    activeHour !== 'MIDDAY_NONE'
  ) {
    return sections;
  }

  const readingIndices: number[] = [];
  for (let i = 0; i < sections.length; i++) {
    if (READING_TITLE_RE.test((sections[i]?.title ?? '').trim())) {
      readingIndices.push(i);
    }
  }

  let result: PdfHourSection[];
  if (readingIndices.length >= 2) {
    const firstReadingIdx = readingIndices[0];
    const headerAndPsalms = sections.slice(0, firstReadingIdx);

    const pairs: PdfHourSection[][] = readingIndices.map((rIdx, idx) => {
      const nextRIdx = readingIndices[idx + 1] ?? sections.length;
      const slice: PdfHourSection[] = [sections[rIdx]];
      for (let j = rIdx + 1; j < nextRIdx; j++) {
        const t = (sections[j]?.title ?? '').trim();
        if (RESPONSORY_TITLE_RE.test(t) || CLOSING_PRAYER_TITLE_RE.test(t)) {
          slice.push(sections[j]);
        }
      }
      return slice;
    });

    const chosenPairIdx =
      activeHour === 'MIDDAY_TERCE'
        ? 0
        : activeHour === 'MIDDAY_SEXT'
          ? Math.min(1, pairs.length - 1)
          : pairs.length - 1;

    result = [...headerAndPsalms, ...pairs[chosenPairIdx]];
  } else {
    result = [...sections];
  }

  const hasCollect = result.some((s) => CLOSING_PRAYER_TITLE_RE.test((s.title ?? '').trim()));
  if (!hasCollect && fallbackCollect) {
    result.push({
      ...fallbackCollect,
      id: `${fallbackCollect.id}-midday-collect`,
      title: 'Lời nguyện',
    });
  }
  return result;
}

/**
 * For Sanctorale / Common / Solemnity Midday Sext or None hours that omit the 3 Gradual Psalms
 * (printed once under Terce in the KPV book) or omit the Collect, inherits the psalms from
 * Terce (or Psalter fallback) and appends the feast's Collect cleanly.
 */
function inheritMiddayPsalmsAndCollect(params: {
  sections: PdfHourSection[];
  activeHour: LiturgicalHourType;
  terceSections?: PdfHourSection[];
  fallbackCollect?: PdfHourSection;
}): PdfHourSection[] {
  const { sections, activeHour, terceSections, fallbackCollect } = params;
  if (
    activeHour !== 'MIDDAY_TERCE' &&
    activeHour !== 'MIDDAY_SEXT' &&
    activeHour !== 'MIDDAY_NONE'
  ) {
    return sections;
  }

  const out = [...sections];
  const hasPsalms = out.some((s) => PSALM_TITLE_RE.test((s.title ?? '').trim()));
  if (!hasPsalms && terceSections && terceSections.length > 0) {
    const tercePsalms = terceSections.filter((s) => PSALM_TITLE_RE.test((s.title ?? '').trim()));
    if (tercePsalms.length > 0) {
      const insertAt = out.findIndex((s) => READING_TITLE_RE.test((s.title ?? '').trim()));
      if (insertAt >= 0) {
        out.splice(insertAt, 0, ...tercePsalms);
      } else {
        out.push(...tercePsalms);
      }
    }
  }

  const hasCollect = out.some((s) => CLOSING_PRAYER_TITLE_RE.test((s.title ?? '').trim()));
  if (!hasCollect && fallbackCollect) {
    const ketThucIdx = out.findIndex((s) => KET_THUC_TITLE_RE.test((s.title ?? '').trim()));
    const collectSec: PdfHourSection = {
      ...fallbackCollect,
      id: `${fallbackCollect.id}-midday-collect`,
      title: 'Lời nguyện',
    };
    if (ketThucIdx >= 0) {
      out.splice(ketThucIdx, 0, collectSec);
    } else {
      out.push(collectSec);
    }
  }

  return out;
}

const CANONICAL_VINH_DANH_VI =
  'Vinh danh Chúa Cha và Chúa Con, cùng vinh danh Thánh Thần Thiên Chúa, tự muôn đời và chính hiện nay luôn mãi đến thiên thu vạn đại. A-men.';

const LEGACY_SANG_DANH_FULL_RE =
  /Sáng\s+danh\s+Đức\s+Chúa\s+Cha\s+và\s+Đức\s+Chúa\s+Con\s+và\s+Đức\s+Chúa\s+Thánh\s+Thần\.\s*Như\s+đã\s+có\s+trước\s+vô\s+cùng\s+và\s+bây\s+giờ\s+và\s+hằng\s+có\s+và\s+đời\s+đời\s+chẳng\s+cùng\.\s*A-?men\./gi;

const ABBREV_SANG_DANH_RE =
  /(?:^|\b)Sáng\s+danh(?:\s+Đức\s+Chúa\s+Cha)?(?:\s*\.{2,}|\s*…|\s*\.)(?=\s|$)/gi;

function expandVinhDanhText(text: string): string {
  if (!text || !/Sáng\s+danh/i.test(text)) return text;
  return text
    .replace(LEGACY_SANG_DANH_FULL_RE, CANONICAL_VINH_DANH_VI)
    .replace(ABBREV_SANG_DANH_RE, CANONICAL_VINH_DANH_VI);
}

/**
 * Shortens long Trinitarian Collect endings to the canonical GILH §54 short form
 * for Midday Prayer (Giờ Ba / Giờ Sáu / Giờ Chín).
 */
export function shortenMiddayCollectConclusion(text: string): string {
  if (!text) return text;
  let out = text.trim();

  // Case 1: Directed to the Father through the Son ("... Người (là Thiên Chúa) hằng sống và hiển trị cùng Chúa...")
  const nguoiLongRe =
    /([,;:.]?)\s*Người(?:\s+là\s+Thiên\s+Chúa)?\s+hằng\s+sống\s+và\s+hiển\s+trị\s+cùng\s+Chúa[\s\S]*$/i;
  if (nguoiLongRe.test(out)) {
    out = out.replace(nguoiLongRe, '. Người hằng sống và hiển trị muôn đời.');
    return out.replace(/\.{2,}/g, '.').replace(/\s+/g, ' ').trim();
  }

  // Case 2: Directed to the Son ("... Chúa/Ngài (là Thiên Chúa) hằng sống và hiển trị cùng (Đức/Thiên) Chúa Cha...")
  const chuaLongRe =
    /([,;:.]?)\s*(?:Chúa|Ngài)(?:\s+là\s+Thiên\s+Chúa)?\s+hằng\s+sống\s+và\s+hiển\s+trị\s+cùng\s+(?:Đức\s+|Thiên\s+)?Chúa\s+Cha[\s\S]*$/i;
  if (chuaLongRe.test(out)) {
    out = out.replace(chuaLongRe, '. Chúa hằng sống và hiển trị muôn đời.');
    return out.replace(/\.{2,}/g, '.').replace(/\s+/g, ' ').trim();
  }

  // Case 3: Directed to the Father with "... hiệp nhất với Chúa Thánh Thần đến muôn thuở muôn đời."
  const trinitarianTailRe =
    /hằng\s+sống\s+và\s+hiển\s+trị(?:\s+cùng[\s\S]*?|\s*,?\s*(?:hiệp\s+nhất|trong\s+sự\s+hiệp\s+nhất)[\s\S]*?)(?:đến\s+)?muôn\s+(?:thuở\s+)?muôn\s+đời\.?(?:\s*A-?men\.?)?$/i;
  if (trinitarianTailRe.test(out)) {
    out = out.replace(trinitarianTailRe, 'hằng sống và hiển trị muôn đời.');
    return out.replace(/\s+/g, ' ').trim();
  }

  return out;
}

function buildCanonicalOpeningSection(
  activeHour: LiturgicalHourType,
  season?: string
): PdfHourSection {
  const isLent = season === 'LENT' || season === 'TRIDUUM';
  return {
    id: `auto-giao-dau-${activeHour.toLowerCase()}`,
    title: 'Giáo đầu',
    blocks: [
      {
        type: 'response',
        role: 'PRESIDER',
        leader: 'Lạy Chúa Trời, xin tới giúp con.',
        people: [
          'Muôn lạy Chúa, xin mau phù trợ.',
          isLent ? CANONICAL_VINH_DANH_VI : `${CANONICAL_VINH_DANH_VI} Ha-lê-lui-a.`,
        ].join('\n'),
      },
    ],
  };
}

/**
 * Repairs common PDF extraction artifacts across all KPV hours:
 * - Fixes truncated Magnificat heading (`"Linh hồn tôi ngợi khen Đức` -> `...Đức Chúa"`)
 * - Removes noisy inline PDF navigation notes from psalm/canticle titles
 * - Strips stray trailing `Thánh thi` after `Kết thúc` (e.g., Friday Compline)
 * - Cleans `"Giờ Kinh"` placeholder headers and numeric day prefixes on `Lời nguyện`
 * - Ensures canonical `Giáo đầu` begins Office of Readings and Evening Prayer I/II
 */
export function polishKpvPdfSections(
  sections: PdfHourSection[],
  activeHour: LiturgicalHourType,
  season?: string,
  dateISO?: string
): PdfHourSection[] {
  if (sections.length === 0) return sections;

  const cleaned: PdfHourSection[] = [];
  let pendingIntroRubric: StructuredLiturgyBlock | null = null;
  let passedKetThuc = false;

  for (let i = 0; i < sections.length; i++) {
    const raw = sections[i];
    let title = (raw.title ?? '').trim();
    let citation = raw.citation;
    let blocks = Array.isArray(raw.blocks) ? raw.blocks.map((b) => ({ ...b })) : [];

    // Drop stray trailing hymn/chapter artifact after Kết thúc (e.g. Friday Compline)
    if (passedKetThuc && HYMN_TITLE_RE.test(title)) {
      continue;
    }

    // Handle placeholder "Giờ Kinh" sections from PDF page breaks
    if (/^giờ\s*kinh$/i.test(title)) {
      const firstText = (
        blocks[0]?.text ??
        blocks[0]?.leader ??
        blocks[0]?.lines?.[0] ??
        ''
      ).trim();
      if (/lạy\s*chúa\s*trời/i.test(firstText)) {
        title = 'Giáo đầu';
      } else if (/^\(tức\s+sau\s+kinh\s+chiều/i.test(firstText)) {
        pendingIntroRubric = { type: 'rubric', label: 'NOTE', text: firstText };
        continue;
      } else if (
        blocks.length <= 2 &&
        (/giáo\s*đầu/i.test(firstText) ||
          /ngày\s*thường\s*trong\s*năm/i.test(firstText) ||
          /có\s*thể\s*đọc\s*kinh\s*sách/i.test(firstText))
      ) {
        continue;
      } else if (cleaned.length === 0 && activeHour === 'MORNING_PRAYER') {
        title = 'Giáo đầu';
      } else if (
        cleaned.length === 0 &&
        (activeHour === 'MIDDAY_TERCE' ||
          activeHour === 'MIDDAY_SEXT' ||
          activeHour === 'MIDDAY_NONE') &&
        /^ca\s*vịnh/i.test(firstText)
      ) {
        title = 'Ca vịnh';
      }
    }

    // Normalize every Magnificat section heading and strip any split `Chúa" (Magnificat)` / bare `Magnificat` line from body
    if (/thánh\s*ca\s*tin\s*mừng\s*["“]?linh\s*hồn\s*tôi\s*ngợi\s*khen\s*đức/i.test(title)) {
      title = 'Thánh ca Tin Mừng “Linh hồn tôi ngợi khen Đức Chúa” (Magnificat)';
      if (!citation || !/lc\s*1/i.test(citation)) {
        citation = 'Lc 1,46-55';
      }
      const strayMagRe = /^(?:chúa["”]?\s*\(?magnificat\)?|\(?magnificat\)?)$/i;
      blocks = blocks.flatMap((blk) => {
        if (blk.text && strayMagRe.test(blk.text.trim())) {
          return [];
        }
        if (blk.lines && blk.lines.length > 0) {
          const restLines = blk.lines.filter((line) => !strayMagRe.test(line.trim()));
          if (restLines.length === 0) return [];
          if (restLines.length !== blk.lines.length) {
            return [{ ...blk, lines: restLines }];
          }
        }
        return [blk];
      });
    }

    // Clean noisy rubric/antiphon text baked into titles
    const gluedDcMatch = title.match(/^(tv\s+\d+(?:\s*\(\d+\))?)\s*đc\s*:\s*(.+)$/i);
    if (/^tc\s+kh\s+19,1-2\.5-7\s*\/\s*mùa\s+chay/i.test(title)) {
      title = 'Tc Kh 19,1-2.5-7';
    } else if (/^tc\s+tin\s+mừng\s+đc\s+thay\s+đổi/i.test(title)) {
      title = 'Điệp ca Thánh ca Tin Mừng';
    } else if (gluedDcMatch) {
      title = gluedDcMatch[1].trim();
      const antPrefix = gluedDcMatch[2].trim();
      const firstBlk = blocks[0];
      const hasExistingAntiphon = blocks.some((b) => b.type === 'antiphon');
      if (!hasExistingAntiphon && antPrefix) {
        if (firstBlk?.type === 'paragraph' && firstBlk.text?.trim()) {
          const continuation = firstBlk.text.trim().replace(/,([^\s])/g, ', $1');
          blocks[0] = {
            type: 'antiphon',
            role: 'ALL',
            label: 'ĐC:',
            text: `${antPrefix} ${continuation}`.replace(/\s+/g, ' ').trim(),
          };
        } else {
          blocks = [
            {
              type: 'antiphon',
              role: 'ALL',
              label: 'ĐC:',
              text: antPrefix,
            },
            ...blocks,
          ];
        }
      }
    } else if (/^ca\s+vịnh\s*·\s*tv\s+103\s*\(104\)ca\s+tụng/i.test(title)) {
      title = 'Ca vịnh · Tv 103 (104)';
    }

    // Strip leading day-number artifacts and stray "Lời nguyện thay đổi mỗi ngày." rubric from Collect / Kinh Lạy Cha
    if (CLOSING_PRAYER_TITLE_RE.test(title)) {
      let strippedRubric = false;
      blocks = blocks.flatMap((b) => {
        if (typeof b.text === 'string') {
          let t = b.text.trim();
          if (/^Lời\s+nguyện\s+thay\s+đổi\s+mỗi\s+ngày\.?$/i.test(t) || /^Lời\s+nguyện\.?$/i.test(t)) {
            strippedRubric = true;
            return [];
          }
          if (/^Lời\s+nguyện\s+thay\s+đổi\s+mỗi\s+ngày\.?\s+/i.test(t)) {
            t = t.replace(/^Lời\s+nguyện\s+thay\s+đổi\s+mỗi\s+ngày\.?\s+/i, '').trim();
            strippedRubric = true;
          }
          t = t
            .replace(/^(?:(?:[2-7]\s*[-–.]\s*)|(?:Ngày\s+\d+\s+))(?=(?:Lạy|Xin|Chúng\s+ta)\b)/i, '')
            .replace(/\s*T[2-7]\s*Kinh\s*Sách\s*$/i, '')
            .trim();
          return t ? [{ ...b, text: t }] : [];
        }
        return [b];
      });
      if (
        strippedRubric &&
        /^kinh\s*lạy\s*cha\b/i.test(title) &&
        blocks.some((b) => typeof b.text === 'string' && /^(?:Lạy|Xin|Chúng\s+ta)\b/i.test(b.text.trim()))
      ) {
        title = 'Lời nguyện';
      }
    }

    // Root Cause 4: Strip trailing PDF bleed junk in Responsories ("Lời nguyện khi...", "Giờ Sáu", "Giờ Chín")
    // and standalone "Giờ Ba/Sáu/Chín" bleed lines at the end of Midday psalm sections.
    if (/^xướng\s*đáp\b/i.test(title)) {
      const RESP_JUNK_WHOLE_RE = /^(?:Lời\s+nguyện\s+khi\b.*|Giờ\s+(?:Ba|Sáu|Chín)\s*)$/i;
      const RESP_JUNK_TAIL_RE = /(?:\s*Lời\s+nguyện\s+khi\b.*$|\s*Giờ\s+(?:Ba|Sáu|Chín)\s*$)/i;
      blocks = blocks.flatMap((b) => {
        const nextBlk = { ...b };
        if (typeof nextBlk.text === 'string') {
          const t = nextBlk.text.trim();
          if (RESP_JUNK_WHOLE_RE.test(t)) return [];
          if (RESP_JUNK_TAIL_RE.test(t)) {
            const stripped = t.replace(RESP_JUNK_TAIL_RE, '').trim();
            if (!stripped) return [];
            nextBlk.text = stripped;
          }
        }
        if (typeof nextBlk.people === 'string' && RESP_JUNK_TAIL_RE.test(nextBlk.people)) {
          nextBlk.people = nextBlk.people.replace(RESP_JUNK_TAIL_RE, '').trim();
        }
        if (typeof nextBlk.leader === 'string' && RESP_JUNK_TAIL_RE.test(nextBlk.leader)) {
          nextBlk.leader = nextBlk.leader.replace(RESP_JUNK_TAIL_RE, '').trim();
        }
        return [nextBlk];
      });
    } else if (isPsalmodySectionTitle(title)) {
      blocks = blocks.filter(
        (b) => !(b.type === 'paragraph' && typeof b.text === 'string' && /^Giờ\s+(?:Ba|Sáu|Chín)\s*$/i.test(b.text.trim()))
      );
    }

    // Sanitize raw PDF page-range table stubs ("1-10 11-20 21 – 29 30 - 34") on Ordinary Time Sundays
    // in psalter-w1..4.json without modifying public/data/kpv-book/*.json.
    const VI_ORDINARY_SUNDAY_PAGE_STUB_RE =
      /^\s*1\s*[-–—]\s*10\s+11\s*[-–—]\s*20\s+21\s*[-–—]\s*29\s+30\s*[-–—]\s*34\s*$/;
    const hasOrdinarySundayPageStub = blocks.some(
      (b) => typeof b.text === 'string' && VI_ORDINARY_SUNDAY_PAGE_STUB_RE.test(b.text)
    );
    if (hasOrdinarySundayPageStub) {
      const isGospelAntiphonSec =
        /^(?:Tc\s+Tin\s+Mừng|Điệp\s+ca\s+Thánh\s+ca\s+Tin\s+Mừng)/i.test(title);
      const isClosingPrayerSec = CLOSING_PRAYER_TITLE_RE.test(title);
      const rubricText = isGospelAntiphonSec
        ? 'Đọc Điệp ca Thánh ca Tin Mừng theo Chúa Nhật Thường Niên tương ứng.'
        : isClosingPrayerSec
          ? 'Đọc Lời nguyện theo Chúa Nhật Thường Niên tương ứng.'
          : 'Đọc phần riêng theo Chúa Nhật Thường Niên tương ứng.';
      blocks = blocks.flatMap((b) => {
        const t = (b.text ?? '').trim();
        if (VI_ORDINARY_SUNDAY_PAGE_STUB_RE.test(t)) {
          return [{ type: 'rubric' as const, label: 'NOTE', text: rubricText }];
        }
        // Drop orphan "Tuần I/II/III/IV" page-footer text paired with the stub (e.g. W3 Sunday EP2 Lời nguyện)
        if (/^Tuần\s+(?:I{1,3}|IV|[1-4])$/i.test(t)) {
          return [];
        }
        return [b];
      });
    }

    // Strip PDF TOC / footer bleed artifacts from Solemnities (e.g. "Phần Chung Phần Chung",
    // "Thánh Tâm Chúa Giêsu Thánh Tâm Chúa Giêsu K Trưa KChiều II",
    // "Mình Và Máu Thánh Chúa KiTô Mình Và Máu Thánh Chúa KiTô Kinh Chiều I...")
    const VI_PDF_FOOTER_WHOLE_BLOCK_RE =
      /^(?:Phần\s+Chung(?:\s+Phần\s+Chung)+|Thánh\s+Tâm\s+Chúa\s+Giêsu\s+Thánh\s+Tâm\s+Chúa\s+Giêsu\b.*|Mình\s+Và\s+Máu\s+Thánh\s+Chúa\s+KiTô\s+Mình\s+Và\s+Máu\s+Thánh\s+Chúa\s+KiTô\b.*)$/i;
    const VI_PDF_FOOTER_TRAILING_INLINE_RE =
      /(?:\s+Phần\s+Chung){2,}\s*$|\s+Thánh\s+Tâm\s+Chúa\s+Giêsu\s+Thánh\s+Tâm\s+Chúa\s+Giêsu\b.*$|\s+Mình\s+Và\s+Máu\s+Thánh\s+Chúa\s+KiTô\s+Mình\s+Và\s+Máu\s+Thánh\s+Chúa\s+KiTô\b.*$/i;
    blocks = blocks.flatMap((b) => {
      if (typeof b.text === 'string') {
        const trimmedText = b.text.trim();
        if (VI_PDF_FOOTER_WHOLE_BLOCK_RE.test(trimmedText)) {
          return [];
        }
        if (VI_PDF_FOOTER_TRAILING_INLINE_RE.test(trimmedText)) {
          const stripped = trimmedText.replace(VI_PDF_FOOTER_TRAILING_INLINE_RE, '').trim();
          return stripped ? [{ ...b, text: stripped }] : [];
        }
      }
      return [b];
    });

    if (pendingIntroRubric && GIAO_DAU_TITLE_RE.test(title)) {
      blocks = [pendingIntroRubric, ...blocks];
      pendingIntroRubric = null;
    }

    if (KET_THUC_TITLE_RE.test(title)) {
      passedKetThuc = true;
    }

    // Enforce single canonical Opening Versicle on Evening Prayer I/II (never "xin mở miệng con" or "Sáng danh Đức Chúa Cha")
    if (
      (activeHour === 'EVENING_PRAYER_1' || activeHour === 'EVENING_PRAYER_2') &&
      GIAO_DAU_TITLE_RE.test(title)
    ) {
      const keptRubrics = blocks.filter((b) => b.type === 'rubric');
      blocks = [...keptRubrics, ...buildCanonicalOpeningSection(activeHour, season).blocks];
    }

    // Shorten long Collect conclusions on Midday Prayer hours (GILH §54)
    if (
      (activeHour === 'MIDDAY_TERCE' ||
        activeHour === 'MIDDAY_SEXT' ||
        activeHour === 'MIDDAY_NONE') &&
      COLLECT_ONLY_TITLE_RE.test(title)
    ) {
      blocks = blocks.map((b) =>
        typeof b.text === 'string' && b.type !== 'rubric'
          ? { ...b, text: shortenMiddayCollectConclusion(b.text) }
          : b
      );
    }

    // Clean any residual OCR hyphenation / typos ("Vinhsơ" / "Vinhsơn"), expand abbreviated "Sáng danh...", and generic "Giờ Kinh" headings
    title = cleanKpvOcrText(title);
    if (/^giờ\s*kinh$/i.test(title)) {
      if (blocks.every((b) => b?.type === 'antiphon')) {
        title = 'Tc Tin Mừng';
      } else if (blocks.some((b) => b?.type === 'verse')) {
        title = 'Thánh thi';
      } else {
        title = 'Lời nguyện';
      }
    }
    const cleanBlockOcr = (blk: StructuredLiturgyBlock): StructuredLiturgyBlock => ({
      ...blk,
      ...(typeof blk.text === 'string' ? { text: expandVinhDanhText(cleanKpvOcrText(blk.text)) } : {}),
      ...(typeof blk.leader === 'string'
        ? { leader: expandVinhDanhText(cleanKpvOcrText(blk.leader)) }
        : {}),
      ...(typeof blk.people === 'string'
        ? { people: expandVinhDanhText(cleanKpvOcrText(blk.people)) }
        : {}),
      ...(Array.isArray(blk.lines)
        ? {
            lines: blk.lines.map((ln) =>
              typeof ln === 'string' ? expandVinhDanhText(cleanKpvOcrText(ln)) : ln
            ),
          }
        : {}),
    });
    blocks = blocks.map(cleanBlockOcr);
    const cleanedAlts = Array.isArray(raw.alternativeBlocks)
      ? raw.alternativeBlocks.map((alt) => ({
          label: cleanKpvOcrText(alt.label),
          blocks: alt.blocks.map(cleanBlockOcr),
        }))
      : undefined;

    cleaned.push({
      ...raw,
      title,
      citation: citation ? cleanKpvOcrText(citation) : citation,
      blocks,
      ...(cleanedAlts ? { alternativeBlocks: cleanedAlts } : {}),
    });
  }

  // Ensure canonical Giáo đầu opens Office of Readings and Evening Prayer I/II when missing
  if (
    (activeHour === 'OFFICE_OF_READINGS' ||
      activeHour === 'EVENING_PRAYER_1' ||
      activeHour === 'EVENING_PRAYER_2') &&
    cleaned.length > 0 &&
    !GIAO_DAU_TITLE_RE.test((cleaned[0]?.title ?? '').trim())
  ) {
    cleaned.unshift(buildCanonicalOpeningSection(activeHour, season));
  }

  // Office of Readings (Kinh Sách): when KPV book data does not contain full Bài đọc I / II,
  // display a clear pastoral rubric note right before Lời nguyện so the reader is informed.
  if (activeHour === 'OFFICE_OF_READINGS' && cleaned.length > 0) {
    const hasReading1 = cleaned.some((s) =>
      /^(?:bài\s+đọc\s+(?:1|i)\b|first\s+reading\b)/i.test((s.title ?? '').trim())
    );
    const hasReading2 = cleaned.some((s) =>
      /^(?:bài\s+đọc\s+(?:2|ii)\b|second\s+reading\b)/i.test((s.title ?? '').trim())
    );
    if (!hasReading1 || !hasReading2) {
      const missingParts =
        !hasReading1 && !hasReading2
          ? 'Bài đọc I (Kinh Thánh) và Bài đọc II (Giáo Phụ / Hạnh các Thánh)'
          : !hasReading1
            ? 'Bài đọc I (Kinh Thánh)'
            : 'Bài đọc II (Giáo Phụ / Hạnh các Thánh)';
      const noteSec: PdfHourSection = {
        id: 'oor-readings-rubric-note',
        title: !hasReading1 && !hasReading2 ? 'Bài đọc I & Bài đọc II' : !hasReading1 ? 'Bài đọc I' : 'Bài đọc II',
        blocks: [
          {
            type: 'rubric',
            label: 'NOTE',
            text: `Ấn bản Sách Các Giờ Kinh Phụng Vụ (HĐGMVN) rút gọn hiện chưa bao gồm toàn văn ${missingParts} của ngày này. Quý cộng đoàn có thể đọc tiếp theo Sách Kinh Sách trọn bộ hoặc Lịch Phụng Vụ hàng năm.`,
          },
        ],
      };
      const insertIdx = cleaned.findIndex((s) =>
        CLOSING_PRAYER_TITLE_RE.test((s.title ?? '').trim())
      );
      if (insertIdx >= 0) {
        cleaned.splice(insertIdx, 0, noteSec);
      } else {
        cleaned.push(noteSec);
      }
    }
  }

  const withSeasonalMiddayHymn = applySeasonalMiddayHymnPriorityToPdfSections(
    cleaned,
    activeHour,
    season,
    dateISO
  );

  const withSeasonalCanticleAndRubrics = applySeasonalCanticleAndRubrics(
    withSeasonalMiddayHymn,
    activeHour,
    season
  );

  return normalizePdfHourReadingSections(
    realignPdfHourSectionAntiphons(withSeasonalCanticleAndRubrics)
  );
}

/**
 * Formats a clean human-readable source label for a KPV hour without raw PDF chapter suffixes
 * like "Kinh Chiều I", "KINH SÁCH", or duplicated "Kinh Tối Kinh Tối".
 */
export function cleanKpvSourceLabel(rawTitle: string, fallbackTitle?: string): string {
  const stripped = rawTitle
    .replace(/\s+(?:Kinh\s+Chiều\s+I{1,2}|Kinh\s+Sách|Kinh\s+Sáng)\s*$/i, '')
    .replace(/\s+và\s+các\s+ngày\s+khác:\s*$/i, '')
    .replace(/^Kinh\s+Tối\s+Kinh\s+Tối\b/i, 'Kinh Tối')
    .trim();

  if (
    fallbackTitle &&
    (!stripped || /^(?:lễ\s+trọng|lễ\s+kính|lễ\s+nhớ)$/i.test(stripped))
  ) {
    return fallbackTitle;
  }
  return stripped || fallbackTitle || rawTitle;
}

/**
 * Guarantees unique `id` values across raw PdfHourSection arrays so React keys never collide.
 */
export function deduplicatePdfSectionIds(
  sections: PdfHourSection[]
): PdfHourSection[] {
  const seenCounts = new Map<string, number>();
  return sections.map((sec, idx) => {
    const baseId = sec.id || `sec-${idx + 1}`;
    const count = (seenCounts.get(baseId) ?? 0) + 1;
    seenCounts.set(baseId, count);
    if (count === 1) return sec;
    return {
      ...sec,
      id: `${baseId}--${count}`,
    };
  });
}

/**
 * Guarantees unique `id` values across HourSectionItem arrays before rendering or bookmarking.
 */
export function ensureUniqueHourSectionIds(
  sections: HourSectionItem[]
): HourSectionItem[] {
  const seenCounts = new Map<string, number>();
  return sections.map((sec, idx) => {
    const baseId = sec.id || `hour-sec-${idx + 1}`;
    const count = (seenCounts.get(baseId) ?? 0) + 1;
    seenCounts.set(baseId, count);
    if (count === 1) return sec;
    return {
      ...sec,
      id: `${baseId}--${count}`,
    };
  });
}

/**
 * Converts verbatim PDF sections into standard HourSectionItem records
 * compatible with StructuredLiturgyRenderer and LiturgyWorkspace,
 * guaranteeing globally unique section IDs within the returned hour.
 */
export function pdfSectionsToHourItems(
  sections: PdfHourSection[],
  idPrefix = 'pdf'
): HourSectionItem[] {
  const seenCounts = new Map<string, number>();
  return sections
    .filter((sec) => Array.isArray(sec.blocks) && sec.blocks.length > 0)
    .map((sec, idx) => {
      const baseId = `${idPrefix}-${sec.id || idx + 1}`;
      const count = (seenCounts.get(baseId) ?? 0) + 1;
      seenCounts.set(baseId, count);
      const uniqueId = count === 1 ? baseId : `${baseId}--${count}`;
      return {
        id: uniqueId,
        titleByLang: { vi: sec.title },
        citation: sec.citation,
        blocksByLang: { vi: sec.blocks },
        ...(Array.isArray(sec.alternativeBlocks) && sec.alternativeBlocks.length > 1
          ? {
              alternativeVariants: sec.alternativeBlocks.map((alt) => ({
                label: alt.label,
                blocksByLang: { vi: alt.blocks },
              })),
            }
          : {}),
      };
    });
}

/**
 * Explicit slug -> Common of Saints table evaluated BEFORE heuristic keyword scanning,
 * guaranteeing that celebrations whose titles mention another figure (e.g.
 * "Thánh Giuse, Bạn Trăm Năm Đức Trinh Nữ Maria" on 19/03) never mismatch.
 */
const EXPLICIT_SLUG_TO_COMMON: Record<string, string> = {
  'st-joseph': 'THANH_NAM',
  'saint-joseph': 'THANH_NAM',
  'joseph-husband-of-mary': 'THANH_NAM',
  'st-joseph-husband-of-mary': 'THANH_NAM',
  'st-joseph-the-worker': 'THANH_NAM',
  'joseph-the-worker': 'THANH_NAM',
  'mary-mother-of-the-church': 'DUC_MARIA',
  'our-lady-of-loreto': 'DUC_MARIA',
  'miraculous-medal': 'DUC_MARIA',
  'our-lady-of-the-miraculous-medal': 'DUC_MARIA',
  'immaculate-conception': 'DUC_MARIA',
  'st-vincent-de-paul': 'THANH_MUC_TU',
  'st-louise-de-marillac': 'THANH_NU',
  'st-catherine-laboure': 'THANH_TRINH_NU',
  'st-john-of-the-cross': 'THANH_TIEN_SI',
  'bl-giulia-nemesia-valle': 'THANH_TRINH_NU',
  'bl-marco-antonio-durando': 'THANH_MUC_TU',
  'bl-frederic-ozanam': 'THANH_NAM',
  'bl-rosalie-rendu': 'THANH_TRINH_NU',
  'st-elizabeth-ann-seton': 'THANH_NU',
  'st-justin-de-jacobis': 'THANH_MUC_TU',
};

function isStJosephReference(text: string): boolean {
  return (
    text.includes('thánh giuse') ||
    text.includes('thanh giuse') ||
    text.includes('bạn trăm năm') ||
    text.includes('ban tram nam') ||
    /\b(?:st|saint)-?joseph\b/i.test(text) ||
    text.includes('joseph-husband-of-mary') ||
    text.includes('giuse thợ')
  );
}

/**
 * Resolves a Common slug from a PDF rubric note such as
 * "Lễ nhớ, xem Phần Chung Các Thánh Mục Tử".
 */
export function resolveCommonSlugFromRef(commonRef: string | undefined): string | null {
  if (!commonRef) return null;
  const text = commonRef.toLowerCase().trim();
  if (EXPLICIT_SLUG_TO_COMMON[text]) {
    return EXPLICIT_SLUG_TO_COMMON[text];
  }
  // Check St. Joseph / "Bạn Trăm Năm" BEFORE Virgin Mary so "Thánh Giuse, Bạn Trăm Năm Đức Trinh Nữ Maria"
  // NEVER falls into DUC_MARIA!
  if (isStJosephReference(text)) {
    return 'THANH_NAM';
  }
  if (
    text.includes('đức trinh nữ maria') ||
    text.includes('đức maria') ||
    text.includes('đức mẹ') ||
    text.includes('mẹ hội thánh') ||
    text.includes('mother-of-the-church') ||
    text.includes('ảnh phép lạ') ||
    text.includes('miraculous') ||
    text.includes('lôrêtô') ||
    text.includes('loreto')
  ) {
    return 'DUC_MARIA';
  }
  if (text.includes('cung hiến') || text.includes('thánh đường')) return 'CUNG_HIEN';
  if (text.includes('tử đạo') || text.includes('martyr')) return 'THANH_TU_DAO';
  if (
    text.includes('tông đồ') ||
    text.includes('thánh sử') ||
    text.includes('apostle') ||
    text.includes('evangelist')
  ) {
    return 'THANH_TONG_DO';
  }
  if (
    text.includes('tiến sĩ') ||
    text.includes('tsĩ') ||
    text.includes('doctor') ||
    text.includes('gioan thánh giá') ||
    text.includes('john-of-the-cross') ||
    text.includes('ambrôsiô') ||
    text.includes('ambrose') ||
    text.includes('gioan đamascênô') ||
    text.includes('john-damascene') ||
    text.includes('tôma aquinô') ||
    text.includes('augustinô') ||
    text.includes('gioan kim khẩu')
  ) {
    return 'THANH_TIEN_SI';
  }
  if (
    text.includes('trinh nữ') ||
    text.includes('virgin') ||
    text.includes('nữ tu') ||
    text.includes('labouré') ||
    text.includes('rosalie') ||
    text.includes('lucia') ||
    text.includes('nemesia')
  ) {
    return 'THANH_TRINH_NU';
  }
  if (
    text.includes('quả phụ') ||
    text.includes('hiền mẫu') ||
    text.includes('thánh nữ') ||
    text.includes('nữ tử') ||
    text.includes('marillac') ||
    text.includes('seton') ||
    text.includes('gamelin')
  ) {
    return 'THANH_NU';
  }
  if (
    text.includes('mục tử') ||
    text.includes('giám mục') ||
    text.includes('linh mục') ||
    text.includes('giáo hoàng') ||
    text.includes('bishop') ||
    text.includes('priest') ||
    text.includes('pastor') ||
    text.includes('pope') ||
    text.includes('durando') ||
    text.includes('vinh sơn') ||
    text.includes('vincent') ||
    text.includes('jacobis') ||
    text.includes('phanxicô xaviê') ||
    text.includes('francis-xavier') ||
    text.includes('nicôla')
  ) {
    return 'THANH_MUC_TU';
  }
  if (text.includes('thánh nam') || text.includes('tu sĩ') || text.includes('giáo dân')) {
    return 'THANH_NAM';
  }
  return null;
}

/**
 * Infers the appropriate Common of Saints slug when a Solemnity/Feast/Memorial
 * does not explicitly specify a Common reference in the General Roman Sanctorale PDF.
 */
export function inferCommonSlugForCelebration(params: {
  title?: string;
  slug?: string;
  color?: string;
}): string | null {
  const normSlug = (params.slug ?? '').toLowerCase().trim();
  if (normSlug && EXPLICIT_SLUG_TO_COMMON[normSlug]) {
    return EXPLICIT_SLUG_TO_COMMON[normSlug];
  }
  const combined = `${params.title ?? ''} ${params.slug ?? ''}`.toLowerCase();
  // Always check St. Joseph / "Bạn Trăm Năm" BEFORE any Marian check!
  if (isStJosephReference(combined)) {
    return 'THANH_NAM';
  }
  // Check Martyrs / Virgins / Saints named Maria (e.g. St. Maria Goretti, St. Mary Magdalene) BEFORE generic "maria"!
  if (
    combined.includes('miraculous-medal') ||
    combined.includes('đức mẹ') ||
    combined.includes('đức trinh nữ maria') ||
    combined.includes('đức maria') ||
    combined.includes('mother-of-the-church') ||
    combined.includes('mẹ hội thánh') ||
    combined.includes('our-lady') ||
    combined.includes('lôrêtô') ||
    combined.includes('loreto')
  ) {
    return 'DUC_MARIA';
  }
  if (
    params.color === 'RED' &&
    !/(ngũ tuần|hiện xuống|pentecost|thứ sáu tuần thánh|good-friday|lễ lá|palm-sunday|suy tôn thánh giá|exaltation-of-the-holy-cross)/i.test(
      combined
    )
  ) {
    if (/(tông đồ|thánh sử|apostle|evangelist)/i.test(combined)) {
      return 'THANH_TONG_DO';
    }
    return 'THANH_TU_DAO';
  }
  if (combined.includes('tử đạo') || combined.includes('martyr')) {
    return 'THANH_TU_DAO';
  }
  const fromRef = resolveCommonSlugFromRef(combined);
  if (fromRef) return fromRef;
  return 'THANH_NAM';
}

/**
 * Maps a resolved liturgical day to its corresponding verbatim seasonal KPV file & entry selector.
 */
export function resolveSeasonLookup(params: {
  season: string;
  seasonWeek: number;
  month: number;
  day: number;
  dayOfWeek: number;
  displayedSlug: string;
  christmasSubPeriod?: 'OCTAVE' | 'BEFORE_EPIPHANY' | 'AFTER_EPIPHANY';
  activeHour?: LiturgicalHourType;
}): { seasonKey: 'ADVENT' | 'LENT' | 'EASTER'; entryId?: string; dayPrefix?: string } | null {
  const {
    season,
    seasonWeek,
    month,
    day,
    dayOfWeek,
    displayedSlug,
    christmasSubPeriod,
    activeHour,
  } = params;

  if (
    displayedSlug === 'christmas-day' ||
    displayedSlug === 'nativity-of-the-lord' ||
    (month === 12 && day === 25)
  ) {
    return { seasonKey: 'ADVENT', entryId: 'advent-44' };
  }
  if (
    displayedSlug === 'epiphany' ||
    displayedSlug === 'epiphany-of-the-lord' ||
    displayedSlug === 'baptism-of-the-lord' ||
    (season === 'CHRISTMAS' && christmasSubPeriod === 'AFTER_EPIPHANY') ||
    (season === 'CHRISTMAS' && month === 1 && day >= 7) ||
    (season === 'CHRISTMAS' &&
      month === 1 &&
      day === 6 &&
      activeHour === 'EVENING_PRAYER_2')
  ) {
    return { seasonKey: 'ADVENT', entryId: 'advent-46' };
  }
  if (
    displayedSlug === 'holy-family' ||
    (season === 'CHRISTMAS' && ((month === 12 && day >= 26) || (month === 1 && day <= 6)))
  ) {
    return { seasonKey: 'ADVENT', entryId: 'advent-45' };
  }
  if (season === 'ADVENT') {
    if (month === 12 && day >= 17 && day <= 24) {
      return { seasonKey: 'ADVENT', dayPrefix: `Ngày ${day} tháng 12` };
    }
    if (seasonWeek >= 1 && seasonWeek <= 4) {
      return { seasonKey: 'ADVENT', entryId: `advent-${seasonWeek}` };
    }
  }
  if (season === 'LENT' || season === 'TRIDUUM') {
    if (displayedSlug === 'ash-wednesday') return { seasonKey: 'LENT', entryId: 'lent-1' };
    if (season === 'LENT' && seasonWeek === 0) {
      if (dayOfWeek === 4) return { seasonKey: 'LENT', entryId: 'lent-2' };
      if (dayOfWeek === 5) return { seasonKey: 'LENT', entryId: 'lent-3' };
      if (dayOfWeek === 6) return { seasonKey: 'LENT', entryId: 'lent-4' };
    }
    if (
      displayedSlug === 'palm-sunday' ||
      (season === 'LENT' && seasonWeek === 6 && dayOfWeek === 0)
    ) {
      return { seasonKey: 'LENT', entryId: 'lent-4' };
    }
    if (season === 'LENT' && seasonWeek >= 1 && seasonWeek <= 5) {
      return { seasonKey: 'LENT', entryId: 'lent-4' };
    }
    const holyWeekMap: Record<string, string> = {
      'monday-holy-week': 'lent-5',
      'tuesday-holy-week': 'lent-6',
      'wednesday-holy-week': 'lent-7',
      'holy-thursday': 'lent-8',
      'good-friday': 'lent-9',
      'holy-saturday': 'lent-10',
    };
    if (holyWeekMap[displayedSlug]) {
      return { seasonKey: 'LENT', entryId: holyWeekMap[displayedSlug] };
    }
  }
  if (season === 'EASTER') {
    const easterMap: Record<string, string> = {
      'easter-sunday': 'easter-1',
      'monday-easter-octave': 'easter-2',
      'tuesday-easter-octave': 'easter-3',
      'wednesday-easter-octave': 'easter-4',
      'thursday-easter-octave': 'easter-4',
      'friday-easter-octave': 'easter-5',
      'saturday-easter-octave': 'easter-6',
    };
    if (easterMap[displayedSlug]) {
      return { seasonKey: 'EASTER', entryId: easterMap[displayedSlug] };
    }
    if (
      displayedSlug === 'ascension-of-the-lord' ||
      displayedSlug === 'pentecost-sunday' ||
      (seasonWeek >= 2 && seasonWeek <= 8)
    ) {
      return { seasonKey: 'EASTER', entryId: 'easter-6' };
    }
  }
  return null;
}

interface SeasonalHourCyclePlan {
  morningCycle: number;
  eveningCycle: number;
  usePsalterForMidday: boolean;
  usePsalterForWeekdayReadings: boolean;
  mergeIncompleteWithPsalter: boolean;
}

function getSeasonalHourCyclePlan(params: {
  entryId?: string;
  dayPrefix?: string;
  season: string;
  seasonWeek: number;
  month: number;
  day: number;
  dayOfWeek: number;
  displayedSlug: string;
  christmasSubPeriod?: 'OCTAVE' | 'BEFORE_EPIPHANY' | 'AFTER_EPIPHANY';
}): SeasonalHourCyclePlan {
  const {
    entryId,
    dayPrefix,
    season,
    seasonWeek,
    month,
    day,
    dayOfWeek,
    displayedSlug,
    christmasSubPeriod,
  } = params;

  // Dec 17-24 O-Antiphon days have partial PDF extracts; merge onto Psalter to ensure complete hours
  if (dayPrefix) {
    return {
      morningCycle: 0,
      eveningCycle: 0,
      usePsalterForMidday: true,
      usePsalterForWeekdayReadings: true,
      mergeIncompleteWithPsalter: true,
    };
  }

  // Advent Weeks 1..4 (each entry contains 7 Morning cycles Sun..Sat & 6 Evening cycles Sun..Fri)
  if (entryId && /^advent-[1-4]$/.test(entryId)) {
    return {
      morningCycle: dayOfWeek,
      eveningCycle: Math.min(dayOfWeek, 5),
      usePsalterForMidday: true,
      usePsalterForWeekdayReadings: dayOfWeek !== 0,
      mergeIncompleteWithPsalter: false,
    };
  }

  // Christmas Octave & Jan 2-6 (Before Epiphany) inside advent-45
  // Verified verbatim indices in advent-45:
  // MP: 0=Holy Family, 1..6=Dec26..31, 7=Jan1, 8..12=Jan2..6
  // EP2: 0=Holy Family, 1..3=Octave, 4..5=CN.2GS/Octave, 6=Jan1, 7..10=Jan2..5
  if (entryId === 'advent-45') {
    let mpIdx = 0;
    let epIdx = 0;
    if (displayedSlug === 'holy-family') {
      mpIdx = 0;
      epIdx = 0;
    } else if (month === 12 && day >= 26 && day <= 31) {
      mpIdx = day - 25; // 1=Dec26 .. 6=Dec31
      epIdx = day <= 28 ? day - 25 : day - 28; // 1=Dec29, 2=Dec30, 3=Dec31
    } else if (month === 1 && day === 1) {
      mpIdx = 7;
      epIdx = 6;
    } else if (month === 1 && day >= 2 && day <= 6) {
      mpIdx = day + 6; // 8=Jan2 .. 12=Jan6
      epIdx = Math.min(day + 5, 10); // 7=Jan2 .. 10=Jan5 (Jan 6 EP2 routes to advent-46[0])
    }
    return {
      morningCycle: mpIdx,
      eveningCycle: epIdx,
      usePsalterForMidday: mpIdx > 0,
      usePsalterForWeekdayReadings: mpIdx > 0,
      mergeIncompleteWithPsalter: false,
    };
  }

  // Epiphany / Jan 6 EP2 / Jan 7 Before Epiphany / Post-Epiphany Weekdays (T.2 SHL – T.7 SHL) / Baptism of the Lord inside advent-46
  // Verified verbatim indices in advent-46:
  // MP: 0=Jan7(Before Epiphany), 1=Epiphany, 2..7=Mon..Sat after Epiphany, 8=Baptism of the Lord
  // EP2: 0=Jan6/7(Before Epiphany), 1=Epiphany, 2..6=Mon..Fri after Epiphany, 7=Baptism of the Lord
  if (entryId === 'advent-46') {
    const isEpiphany = displayedSlug === 'epiphany' || displayedSlug === 'epiphany-of-the-lord';
    const isBaptism = displayedSlug === 'baptism-of-the-lord';
    let mpIdx = 0;
    let epIdx = 0;
    if (isEpiphany) {
      mpIdx = 1;
      epIdx = 1;
    } else if (isBaptism) {
      mpIdx = 8;
      epIdx = 7;
    } else if (christmasSubPeriod === 'BEFORE_EPIPHANY' || (month === 1 && day <= 7 && christmasSubPeriod !== 'AFTER_EPIPHANY')) {
      mpIdx = 0;
      epIdx = 0;
    } else {
      // Post-Epiphany weekday: Mon(1)->2, Tue(2)->3, ..., Sat(6)->7
      mpIdx = Math.min(Math.max(2, dayOfWeek + 1), 7);
      epIdx = Math.min(Math.max(2, dayOfWeek + 1), 6);
    }
    return {
      morningCycle: mpIdx,
      eveningCycle: epIdx,
      usePsalterForMidday: !isEpiphany && !isBaptism,
      usePsalterForWeekdayReadings: !isEpiphany && !isBaptism,
      mergeIncompleteWithPsalter: false,
    };
  }

  // Ash Wednesday, Thu/Fri after Ash Wed, Holy Week & Triduum: fall back to Psalter Week IV/II + proper Collect for OOR when OOR is absent
  if (
    entryId === 'lent-1' ||
    entryId === 'lent-2' ||
    entryId === 'lent-3' ||
    entryId === 'lent-5' ||
    entryId === 'lent-6' ||
    entryId === 'lent-7' ||
    entryId === 'lent-8' ||
    entryId === 'lent-9' ||
    entryId === 'lent-10'
  ) {
    return {
      morningCycle: 0,
      eveningCycle: 0,
      usePsalterForMidday: false,
      usePsalterForWeekdayReadings: true,
      mergeIncompleteWithPsalter: false,
    };
  }

  // Lent Weeks 1..5 & Palm Sunday (Week 6) inside lent-4
  // MP cycle 0 = Sat after Ash Wed; Weeks 1..6 = 1 + (wk-1)*7 + dow (Palm Sunday = 1 + 5*7 + 0 = 36)
  // EP2 cycle = (wk-1)*6 + min(dow, 5) (Palm Sunday = 5*6 + 0 = 30)
  if (
    entryId === 'lent-4' &&
    season === 'LENT' &&
    (displayedSlug === 'palm-sunday' || (seasonWeek >= 1 && seasonWeek <= 6))
  ) {
    const effectiveWeek = displayedSlug === 'palm-sunday' ? 6 : seasonWeek;
    return {
      morningCycle: 1 + (effectiveWeek - 1) * 7 + dayOfWeek,
      eveningCycle: (effectiveWeek - 1) * 6 + Math.min(dayOfWeek, 5),
      usePsalterForMidday: true,
      usePsalterForWeekdayReadings: true,
      mergeIncompleteWithPsalter: false,
    };
  }

  // Thursday of Easter Octave is cycle 1 of easter-4
  if (entryId === 'easter-4' && displayedSlug === 'thursday-easter-octave') {
    return {
      morningCycle: 1,
      eveningCycle: 1,
      usePsalterForMidday: false,
      usePsalterForWeekdayReadings: false,
      mergeIncompleteWithPsalter: false,
    };
  }

  // Easter Weeks 2..7, Ascension (Week 7 Sun), and Pentecost (Week 8 Sun) inside easter-6
  // MP cycle 0 = Sat Easter Octave; Weeks 2..8 = 1 + (wk-2)*7 + dow (Ascension = 36, Pentecost = 43)
  // EP2 cycle = (wk-2)*6 + min(dow, 5) (Ascension = 30, Pentecost = 36)
  if (
    entryId === 'easter-6' &&
    season === 'EASTER' &&
    (displayedSlug === 'pentecost-sunday' ||
      displayedSlug === 'ascension-of-the-lord' ||
      (seasonWeek >= 2 && seasonWeek <= 8))
  ) {
    const effectiveWeek =
      displayedSlug === 'pentecost-sunday'
        ? 8
        : displayedSlug === 'ascension-of-the-lord'
          ? 7
          : seasonWeek;
    return {
      morningCycle: 1 + (effectiveWeek - 2) * 7 + dayOfWeek,
      eveningCycle: (effectiveWeek - 2) * 6 + Math.min(dayOfWeek, 5),
      usePsalterForMidday: true,
      usePsalterForWeekdayReadings: true,
      mergeIncompleteWithPsalter: false,
    };
  }

  return {
    morningCycle: 0,
    eveningCycle: 0,
    usePsalterForMidday: false,
    usePsalterForWeekdayReadings: false,
    mergeIncompleteWithPsalter: false,
  };
}

/**
 * Merges a partial seasonal fragment (such as Dec 17-24 Advent entries missing Benedictus/Magnificat/Collect)
 * onto the canonical 4-Week Psalter base hour so every hour is liturgically complete.
 */
function mergePartialSeasonalWithPsalter(
  psalterSections: PdfHourSection[],
  seasonalSections: PdfHourSection[]
): PdfHourSection[] {
  if (seasonalSections.length === 0) return psalterSections;
  const hasClosingPrayer = seasonalSections.some((s) =>
    CLOSING_PRAYER_TITLE_RE.test((s.title ?? '').trim())
  );
  if (hasClosingPrayer && seasonalSections.length >= 8) {
    return seasonalSections;
  }

  let merged = psalterSections.map((s) => ({ ...s, blocks: [...s.blocks] }));

  // Strictly replace single-value slots (never append a second copy when base already has one)
  const replaceSingleSlot = (matcher: RegExp, fallbackAppend = false) => {
    const seasonalMatch = seasonalSections.find((s) => matcher.test((s.title ?? '').trim()));
    if (!seasonalMatch) return;
    const firstIdx = merged.findIndex((s) => matcher.test((s.title ?? '').trim()));
    if (firstIdx >= 0) {
      merged[firstIdx] = seasonalMatch;
      merged = merged.filter((s, idx) => idx === firstIdx || !matcher.test((s.title ?? '').trim()));
    } else if (fallbackAppend) {
      merged.push(seasonalMatch);
    }
  };

  replaceSingleSlot(HYMN_TITLE_RE);
  replaceSingleSlot(GIAO_DAU_TITLE_RE);
  replaceSingleSlot(/^Lời\s+Chúa\b/i);
  replaceSingleSlot(/^Xướng\s+đáp\b/i);
  replaceSingleSlot(/^(?:Điệp\s+ca\s+Thánh\s+ca\s+Tin\s+Mừng|Tc\s+Tin\s+Mừng(?:\s+ĐC\b.*|\s*$))/i);
  replaceSingleSlot(/^Lời\s+cầu\b/i);
  replaceSingleSlot(CLOSING_PRAYER_TITLE_RE, true);

  // Decoupled Psalmody & Antiphon Composition:
  // - If seasonal fragment provides full proper psalm bodies (2+ psalm sections with verses),
  //   replace the psalter's psalmody block cleanly instead of duplicating psalms.
  // - Otherwise, if seasonal fragment provides 3 proper seasonal psalm antiphons without full psalm
  //   bodies (e.g., Sundays/Octaves of Lent, Easter, Christmas, Holy Week), keep the Psalter's
  //   pure psalm bodies and wrap them with Tier 2 SEASONAL_PROPER antiphons.
  const seasonalPsalmIndices = findPsalmodySectionIndices(seasonalSections);
  const seasonalPsalms = seasonalPsalmIndices.map((idx) => seasonalSections[idx]);
  const seasonalPsalmsHaveFullVerses =
    seasonalPsalms.length >= 2 &&
    seasonalPsalms.every((s) =>
      Array.isArray(s.blocks) && s.blocks.some((b) => b && b.type === 'verse')
    );

  if (seasonalPsalmsHaveFullVerses) {
    const mergedPsalmIndices = findPsalmodySectionIndices(merged);
    if (mergedPsalmIndices.length > 0) {
      const firstPsalmIdx = mergedPsalmIndices[0];
      let psalmSpan = 0;
      while (
        firstPsalmIdx + psalmSpan < merged.length &&
        isPsalmodySectionTitle(merged[firstPsalmIdx + psalmSpan]?.title ?? '')
      ) {
        psalmSpan++;
      }
      if (psalmSpan > 0) {
        merged.splice(firstPsalmIdx, psalmSpan, ...seasonalPsalms);
      }
    }
  } else {
    const seasonalAntiphons = extractAntiphonsFromSections(seasonalSections);
    if (seasonalAntiphons) {
      const resolved = resolvePsalmodyAntiphonsByPriority({
        seasonalProperAntiphons: seasonalAntiphons,
      });
      merged = composePsalmodySectionsWithAntiphons(merged, resolved);
    }
  }

  return merged;
}

/**
 * Pure helper that merges partial CMS proper sections (e.g., Admin-authored Proper Collect "Lời nguyện",
 * Proper Antiphon "Điệp ca", or Proper Hymn "Thánh thi") ON TOP of a full verbatim Psalter/Common hour
 * so the 4-Week Psalter psalms are preserved alongside Vincentian proper prayers.
 * If Admin authored a full custom hour (>= 3 sections), it replaces the base hour cleanly.
 */
export function mergeCmsProperOverridesIntoBaseSections(
  baseSections: HourSectionItem[],
  cmsProperSections: HourSectionItem[] | undefined
): HourSectionItem[] {
  const safeBase = Array.isArray(baseSections)
    ? baseSections.filter((s): s is HourSectionItem => Boolean(s && typeof s === 'object'))
    : [];
  const safeProper = Array.isArray(cmsProperSections)
    ? cmsProperSections.filter(
        (s): s is HourSectionItem => Boolean(s && typeof s === 'object' && s.id !== 'svp-mp-1')
      )
    : [];

  if (safeProper.length === 0) {
    return safeBase;
  }
  if (safeBase.length === 0 || safeProper.length >= 3) {
    return safeProper;
  }

  let merged = safeBase.map((sec) => ({
    ...sec,
    titleByLang: sec.titleByLang ?? {},
    blocksByLang: sec.blocksByLang ?? {},
  }));

  const replaceAllMatching = (
    matcher: RegExp,
    replacement: HourSectionItem,
    fallbackPosition: 'unshift' | 'push'
  ) => {
    const firstIdx = merged.findIndex((s) =>
      matcher.test((s.titleByLang?.vi ?? s.titleByLang?.en ?? '').toLowerCase())
    );
    if (firstIdx >= 0) {
      merged[firstIdx] = replacement;
      merged = merged.filter(
        (s, idx) =>
          idx === firstIdx ||
          !matcher.test((s.titleByLang?.vi ?? s.titleByLang?.en ?? '').toLowerCase())
      );
    } else if (fallbackPosition === 'unshift') {
      merged.unshift(replacement);
    } else {
      merged.push(replacement);
    }
  };

  for (const rawProper of safeProper) {
    const properSec: HourSectionItem = {
      ...rawProper,
      titleByLang: rawProper.titleByLang ?? {},
      blocksByLang: rawProper.blocksByLang ?? {},
    };
    const title = (properSec.titleByLang.vi ?? properSec.titleByLang.en ?? '').toLowerCase();
    if (/lời\s*nguyện|collect|oratio/i.test(title)) {
      replaceAllMatching(/lời\s*nguyện|collect|oratio/i, properSec, 'push');
    } else if (/thánh\s*thi|hymn/i.test(title)) {
      replaceAllMatching(/thánh\s*thi|hymn/i, properSec, 'unshift');
    } else if (/^lời\s*chúa|short\s*reading/i.test(title)) {
      replaceAllMatching(/^lời\s*chúa|short\s*reading/i, properSec, 'push');
    } else if (/^xướng\s*đáp|short\s*responsory/i.test(title)) {
      replaceAllMatching(/^xướng\s*đáp|short\s*responsory/i, properSec, 'push');
    } else if (/điệp\s*ca|antiphon|benedictus|magnificat/i.test(title)) {
      const idx = merged.findIndex((s) =>
        /tc\s*tin\s*mừng|thánh\s*ca\s*tin\s*mừng|benedictus|magnificat/i.test(
          (s.titleByLang?.vi ?? s.titleByLang?.en ?? '').toLowerCase()
        )
      );
      if (idx >= 0) {
        const existing = merged[idx];
        const nextBlocksByLang = { ...(existing.blocksByLang ?? {}) };
        for (const [l, properBlocks] of Object.entries(properSec.blocksByLang ?? {})) {
          if (!Array.isArray(properBlocks)) continue;
          const baseBlocks = Array.isArray(nextBlocksByLang[l]) ? nextBlocksByLang[l] : [];
          const nonAnt = baseBlocks.filter((b) => b.type !== 'antiphon');
          nextBlocksByLang[l] = [...properBlocks, ...nonAnt];
        }
        merged[idx] = { ...existing, blocksByLang: nextBlocksByLang };
      } else {
        merged.push(properSec);
      }
    } else {
      merged.push(properSec);
    }
  }

  return merged;
}

/**
 * Pure helper that combines a verbatim base hour (from the 4-Week Psalter or Common of Saints)
 * with a feast/memorial's verbatim proper sections (proper Gospel Canticle antiphon and proper Collect).
 */
export function mergeMemorialWithBaseHour(
  baseSections: PdfHourSection[],
  entry: KpvSanctoraleEntry,
  activeHour: LiturgicalHourType
): PdfHourSection[] {
  const properHour = entry?.hours?.[activeHour];

  // If the Sanctorale entry already contains a full proper hour (>= 2 sections with psalm verses or non-stub proper hour), return verbatim.
  const properPsalmIndexSet = new Set(
    Array.isArray(properHour) ? findPsalmodySectionIndices(properHour) : []
  );
  const properHourHasFullPsalms =
    Array.isArray(properHour) &&
    properHour.some(
      (sec, idx) =>
        properPsalmIndexSet.has(idx) &&
        Array.isArray(sec?.blocks) &&
        sec.blocks.some((b) => b && b.type === 'verse')
    );
  const properFeastPsalmAntiphons =
    Array.isArray(properHour) && isPsalmodyHour(activeHour)
      ? extractAntiphonsFromSections(properHour)
      : null;

  const properHourHasCollect =
    Array.isArray(properHour) &&
    properHour.some((sec) => /lời\s*nguyện/i.test(sec?.title ?? ''));
  const properHourHasFullNonPsalmodyStructure =
    Array.isArray(properHour) &&
    !isPsalmodyHour(activeHour) &&
    properHour.length >= 3 &&
    properHourHasCollect;

  if (
    Array.isArray(properHour) &&
    (properHourHasFullPsalms || properHourHasFullNonPsalmodyStructure)
  ) {
    return properHour;
  }

  let merged: PdfHourSection[] = (Array.isArray(baseSections) ? baseSections : []).map((sec) => ({
    ...sec,
    blocks: Array.isArray(sec.blocks) ? [...sec.blocks] : [],
  }));

  // 0. Tier 1 (SOLEMNITY_OR_FEAST): If the Feast/Solemnity defines 3 proper psalmody antiphons
  // without repeating full psalm bodies, wrap base psalm bodies cleanly via the decoupled composer.
  if (properFeastPsalmAntiphons) {
    const resolvedTier1 = resolvePsalmodyAntiphonsByPriority({
      solemnityOrFeastAntiphons: properFeastPsalmAntiphons,
      solemnityLabel: entry.title,
    });
    merged = composePsalmodySectionsWithAntiphons(merged, resolvedTier1);
  }

  // 0b. Apply verbatim proper Hymn ("Thánh thi") when the Sanctorale entry provides one
  const properHymn = (Array.isArray(properHour) ? properHour : []).find(
    (sec) =>
      /^thánh\s*thi\b/i.test((sec?.title ?? '').trim()) &&
      Array.isArray(sec?.blocks) &&
      sec.blocks.some((b) => b?.type === 'verse' || b?.type === 'paragraph')
  );
  if (properHymn) {
    const hymnIdx = merged.findIndex((sec) => /^thánh\s*thi\b/i.test((sec?.title ?? '').trim()));
    if (hymnIdx >= 0) {
      merged[hymnIdx] = {
        ...properHymn,
        blocks: [...properHymn.blocks],
      };
    } else {
      merged.unshift({
        ...properHymn,
        blocks: [...properHymn.blocks],
      });
    }
  }

  // 1. Apply verbatim proper Gospel Canticle antiphon for Morning Prayer (Benedictus) or Evening Prayer (Magnificat)
  // Exclude psalmody sections when properFeastPsalmAntiphons were already applied to Ca vịnh.
  const properAntiphonBlocks = (Array.isArray(properHour) ? properHour : [])
    .filter((_sec, idx) => !(properFeastPsalmAntiphons && properPsalmIndexSet.has(idx)))
    .flatMap((sec) =>
      (Array.isArray(sec?.blocks) ? sec.blocks : []).filter((b) => b?.type === 'antiphon')
    );

  if (properAntiphonBlocks.length > 0) {
    const canticleIdx = merged.findIndex((sec) =>
      /tc\s*tin\s*mừng|thánh\s*ca\s*tin\s*mừng|benedictus|magnificat/i.test(sec.title ?? '')
    );
    if (canticleIdx >= 0) {
      const existing = merged[canticleIdx];
      const nonAntiphons = existing.blocks.filter((b) => b.type !== 'antiphon');
      merged[canticleIdx] = {
        ...existing,
        blocks: [...properAntiphonBlocks, ...nonAntiphons],
      };
    } else {
      merged.unshift({
        id: `${entry.id}-proper-ant`,
        title: `Điệp ca lễ ${entry.title}`,
        blocks: properAntiphonBlocks,
      });
    }
  }

  // 2. Apply verbatim proper Collect ("Lời nguyện") from the Sanctorale entry
  const properSections = Array.isArray(entry?.properSections) ? entry.properSections : [];
  const properCollect = properSections.find((sec) =>
    /lời\s*nguyện/i.test(sec?.title ?? '')
  );
  if (properCollect && Array.isArray(properCollect.blocks) && properCollect.blocks.length > 0) {
    const collectIdx = merged.findIndex((sec) => CLOSING_PRAYER_TITLE_RE.test((sec.title ?? '').trim()));
    if (collectIdx >= 0) {
      merged[collectIdx] = {
        ...properCollect,
        id: `${entry.id}-proper-collect`,
        title: 'Lời nguyện',
      };
    } else {
      merged.push({
        ...properCollect,
        id: `${entry.id}-proper-collect`,
        title: 'Lời nguyện',
      });
    }
  }

  return merged;
}

const READING_2_SECTION_TITLE_RE = /^(?:bài\s+đọc\s+(?:2|ii)|second\s+reading)\b/i;
const RESPONSORY_2_SECTION_TITLE_RE = /^(?:xướng\s+đáp\s+(?:2|ii)|second\s+responsory)\b/i;

/**
 * Non-destructively appends a Commemoration Saint's optional Reading II (in Office of Readings)
 * and Closing Collect ("Lời nguyện Kỷ niệm") onto an intact Lent / Dec 17–24 Seasonal Weekday hour.
 * Never removes or alters any seasonal hymn, psalm, antiphon, O-antiphon, intercession, or seasonal Collect.
 */
export function appendCommemorationToSeasonalHour(params: {
  seasonalSections: PdfHourSection[];
  activeHour: LiturgicalHourType;
  saintTitle: string;
  commemorationCollect?: PdfHourSection | null;
  commemorationReading2?: PdfHourSection | null;
  commemorationResponsory2?: PdfHourSection | null;
}): PdfHourSection[] {
  const {
    seasonalSections,
    activeHour,
    saintTitle,
    commemorationCollect,
    commemorationReading2,
    commemorationResponsory2,
  } = params;

  if (activeHour === 'NIGHT_PRAYER') {
    return seasonalSections;
  }

  const out: PdfHourSection[] = [...seasonalSections];
  const safeTitle = saintTitle.trim() || 'Vị Thánh';

  // 1. In Office of Readings (Kinh Sách): insert Saint's Reading II (+ Responsory II) right before Lời nguyện
  if (
    activeHour === 'OFFICE_OF_READINGS' &&
    commemorationReading2 &&
    Array.isArray(commemorationReading2.blocks) &&
    commemorationReading2.blocks.length > 0
  ) {
    const reading2Sections: PdfHourSection[] = [
      {
        id: `comm-reading2-${commemorationReading2.id || 'saint'}`,
        title: `Bài đọc II · Kỷ niệm ${safeTitle}`,
        citation: commemorationReading2.citation,
        blocks: [
          {
            type: 'rubric',
            label: 'NOTE',
            text: `(Kỷ niệm ${safeTitle}: có thể đọc thêm Bài đọc II về vị Thánh sau Bài đọc II của ngày trong mùa)`,
          },
          ...commemorationReading2.blocks,
        ],
      },
    ];
    if (
      commemorationResponsory2 &&
      Array.isArray(commemorationResponsory2.blocks) &&
      commemorationResponsory2.blocks.length > 0
    ) {
      reading2Sections.push({
        id: `comm-resp2-${commemorationResponsory2.id || 'saint'}`,
        title: `Xướng đáp · Kỷ niệm ${safeTitle}`,
        blocks: commemorationResponsory2.blocks,
      });
    }

    const collectIdx = out.findIndex((s) => CLOSING_PRAYER_TITLE_RE.test((s.title ?? '').trim()));
    if (collectIdx >= 0) {
      out.splice(collectIdx, 0, ...reading2Sections);
    } else {
      out.push(...reading2Sections);
    }
  }

  // 2. Append Saint's Commemoration Collect right after the seasonal Lời nguyện (and before Kết thúc if present)
  if (
    commemorationCollect &&
    Array.isArray(commemorationCollect.blocks) &&
    commemorationCollect.blocks.length > 0
  ) {
    const commNoteBlock: StructuredLiturgyBlock = {
      type: 'rubric',
      label: 'NOTE',
      text: `(Chế độ Kỷ niệm: giữ nguyên toàn bộ giờ kinh ngày thường trong mùa, đọc thêm lời nguyện kính ${safeTitle} ở phần kết thúc)`,
    };
    const commCollectSec: PdfHourSection = {
      id: `comm-collect-${commemorationCollect.id || 'saint'}`,
      title: `Lời nguyện Kỷ niệm · ${safeTitle}`,
      blocks: [commNoteBlock, ...commemorationCollect.blocks],
      ...(Array.isArray(commemorationCollect.alternativeBlocks) &&
      commemorationCollect.alternativeBlocks.length > 1
        ? {
            alternativeBlocks: commemorationCollect.alternativeBlocks.map((alt) => ({
              label: alt.label,
              blocks: [commNoteBlock, ...alt.blocks],
            })),
          }
        : {}),
    };

    const ketThucIdx = out.findIndex((s) => KET_THUC_TITLE_RE.test((s.title ?? '').trim()));
    if (ketThucIdx >= 0) {
      out.splice(ketThucIdx, 0, commCollectSec);
    } else {
      out.push(commCollectSec);
    }
  }

  return out;
}

/**
 * Non-destructively appends/replaces Commemoration sections on already-converted HourSectionItem[]
 * when CMS overrides or the Vincentian Missal supply a proper Collect / Reading II for a commemorated Saint.
 */
export function appendCommemorationToHourItems(params: {
  sections: HourSectionItem[];
  activeHour: LiturgicalHourType;
  saintTitle: string;
  lang: string;
  collectBlocks?: StructuredLiturgyBlock[] | null;
  reading2Blocks?: StructuredLiturgyBlock[] | null;
  responsory2Blocks?: StructuredLiturgyBlock[] | null;
}): HourSectionItem[] {
  const {
    sections,
    activeHour,
    saintTitle,
    lang,
    collectBlocks,
    reading2Blocks,
    responsory2Blocks,
  } = params;

  if (activeHour === 'NIGHT_PRAYER') return sections;
  const safeTitle = saintTitle.trim() || 'Saint';
  const out = [...sections];

  // Insert/replace Reading II in Office of Readings if supplied and not already present
  if (
    activeHour === 'OFFICE_OF_READINGS' &&
    reading2Blocks &&
    reading2Blocks.length > 0 &&
    !out.some((s) => s.id.startsWith('comm-reading2-'))
  ) {
    const r2Sec: HourSectionItem = {
      id: 'comm-reading2-cms',
      titleByLang: {
        vi: `Bài đọc II · Kỷ niệm ${safeTitle}`,
        en: `Second Reading · Commemoration of ${safeTitle}`,
        [lang]:
          lang === 'vi'
            ? `Bài đọc II · Kỷ niệm ${safeTitle}`
            : `Second Reading · Commemoration of ${safeTitle}`,
      },
      blocksByLang: {
        vi: reading2Blocks,
        [lang]: reading2Blocks,
      },
    };
    const toInsert: HourSectionItem[] = [r2Sec];
    if (responsory2Blocks && responsory2Blocks.length > 0) {
      toInsert.push({
        id: 'comm-resp2-cms',
        titleByLang: {
          vi: `Xướng đáp · Kỷ niệm ${safeTitle}`,
          en: `Responsory · Commemoration of ${safeTitle}`,
          [lang]:
            lang === 'vi'
              ? `Xướng đáp · Kỷ niệm ${safeTitle}`
              : `Responsory · Commemoration of ${safeTitle}`,
        },
        blocksByLang: {
          vi: responsory2Blocks,
          [lang]: responsory2Blocks,
        },
      });
    }

    const collectIdx = out.findIndex((s) =>
      CLOSING_PRAYER_TITLE_RE.test((s.titleByLang[lang] ?? s.titleByLang.vi ?? '').trim())
    );
    if (collectIdx >= 0) {
      out.splice(collectIdx, 0, ...toInsert);
    } else {
      out.push(...toInsert);
    }
  }

  // Insert or upgrade Commemoration Collect when CMS/Missal provides a proper prayer
  if (collectBlocks && collectBlocks.length > 0) {
    const noteBlock: StructuredLiturgyBlock = {
      type: 'rubric',
      label: 'NOTE',
      text:
        lang === 'vi'
          ? `(Chế độ Kỷ niệm: giữ nguyên toàn bộ giờ kinh ngày thường trong mùa, đọc thêm lời nguyện kính ${safeTitle} ở phần kết thúc)`
          : `(Commemoration mode: keep the full seasonal weekday hour and add the Collect of ${safeTitle} at the conclusion)`,
    };
    const newCollectSec: HourSectionItem = {
      id: 'comm-collect-proper',
      titleByLang: {
        vi: `Lời nguyện Kỷ niệm · ${safeTitle}`,
        en: `Commemoration Collect · ${safeTitle}`,
        [lang]:
          lang === 'vi'
            ? `Lời nguyện Kỷ niệm · ${safeTitle}`
            : `Commemoration Collect · ${safeTitle}`,
      },
      blocksByLang: {
        vi: [noteBlock, ...collectBlocks],
        [lang]: [noteBlock, ...collectBlocks],
      },
    };

    const existingCommIdx = out.findIndex(
      (s) => s.id.includes('comm-collect-') || /^lời\s+nguyện\s+kỷ\s+niệm/i.test(s.titleByLang.vi ?? '')
    );
    if (existingCommIdx >= 0) {
      out[existingCommIdx] = newCollectSec;
    } else {
      const ketThucIdx = out.findIndex((s) =>
        KET_THUC_TITLE_RE.test((s.titleByLang[lang] ?? s.titleByLang.vi ?? '').trim())
      );
      if (ketThucIdx >= 0) {
        out.splice(ketThucIdx, 0, newCollectSec);
      } else {
        out.push(newCollectSec);
      }
    }
  }

  return out;
}

/**
 * Parses YYYY-MM-DD cleanly into month (1..12), day (1..31), mmdd ("MM-DD"), and dayOfWeek (0=Sun..6=Sat).
 */
export function parseLocalDateParts(localDateISO: string): {
  year: number;
  month: number;
  day: number;
  mmdd: string;
  dayOfWeek: number;
} {
  const [y, m, d] = localDateISO.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1, 12, 0, 0));
  const mm = String(m || 1).padStart(2, '0');
  const dd = String(d || 1).padStart(2, '0');
  return {
    year: y,
    month: m || 1,
    day: d || 1,
    mmdd: `${mm}-${dd}`,
    dayOfWeek: dt.getUTCDay(),
  };
}

const SLUG_TO_SOLEMNITY: Record<string, string> = {
  'most-holy-trinity': 'CHUA_BA_NGOI',
  'corpus-christi': 'MINH_MAU_THANH',
  'sacred-heart': 'THANH_TAM',
  'immaculate-heart': 'TRAI_TIM_ME',
  'christ-the-king': 'KITO_VUA',
  'all-souls': 'CAU_CHO_TIN_HUU',
};

export interface VerbatimHourResolution {
  sections: HourSectionItem[];
  sourceLabel: string;
  invitatoryAntiphon?: string;
}

function normalizeDiacritics(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

function pickBestSanctoraleCandidate(
  candidates: KpvSanctoraleEntry[],
  displayedTitle?: string,
  displayedSlug?: string
): KpvSanctoraleEntry | undefined {
  if (candidates.length <= 1) return candidates[0];
  const targetTokens = normalizeDiacritics(`${displayedTitle ?? ''} ${displayedSlug ?? ''}`)
    .split(/[^a-z0-9]+/)
    .filter((tok) => tok.length >= 3 && !['thanh', 'le', 'linh', 'muc', 'giam', 'tu', 'dao', 'trinh', 'nu', 'saint'].includes(tok));

  if (targetTokens.length === 0) return candidates[0];

  let bestEntry = candidates[0];
  let bestScore = -1;

  for (const cand of candidates) {
    const normTitle = normalizeDiacritics(cand.title);
    let tokenMatches = 0;
    for (const tok of targetTokens) {
      if (normTitle.includes(tok)) tokenMatches += 1;
    }
    const hourCount = Object.keys(cand.hours ?? {}).length;
    const hasProperCollect = (cand.properSections ?? []).some((s) =>
      CLOSING_PRAYER_TITLE_RE.test((s?.title ?? '').trim())
    );
    // Prefer entries with actual hour texts (e.g. 03-19 full St. Joseph Solemnity vs empty heading stub)
    const richnessBonus = tokenMatches > 0 ? hourCount * 10 + (hasProperCollect ? 5 : 0) : 0;
    const score = tokenMatches + richnessBonus;
    if (score > bestScore) {
      bestScore = score;
      bestEntry = cand;
    }
  }
  return bestEntry;
}

const SPECIAL_LITURGICAL_SEASONS = new Set<string>([
  'ADVENT',
  'CHRISTMAS',
  'LENT',
  'TRIDUUM',
  'EASTER',
]);

/**
 * Resolves the paper-book `A. Ngày Thường Trong Năm / B. Mùa` split inside Psalter
 * Office of Readings (e.g. Saturday W1 `Tv 130/131` vs `Tv 104 (105)`, Saturday W2
 * `Tv 135` vs `Tv 105`, Friday/Saturday W4 `Tv 54/49` vs `Tv 77`).
 * - In Special Seasons (Advent, Christmas, Lent, Triduum, Easter): keeps Hymn + Seasonal Historical Psalm (B).
 * - In Ordinary Time: keeps Hymn + Ordinary Time Psalm(s) + Responsory (A), stripping B.
 */
function selectPsalterOorSeasonalSplit(
  sections: PdfHourSection[],
  season?: string
): PdfHourSection[] {
  const splitRespIdx = sections.findIndex(
    (s, idx) =>
      idx > 0 &&
      idx < sections.length - 1 &&
      /^xướng\s*đáp\b/i.test((s.title ?? '').trim()) &&
      s.blocks.some(
        (b) =>
          b.type === 'rubric' &&
          typeof b.text === 'string' &&
          /thánh\s*thi\s*theo\s*mùa/i.test(b.text)
      )
  );
  if (splitRespIdx < 0) return sections;

  const isSpecialSeason = Boolean(season && SPECIAL_LITURGICAL_SEASONS.has(season));
  const stripTrailingSeasonNote = (sec: PdfHourSection): PdfHourSection => ({
    ...sec,
    blocks: sec.blocks.filter(
      (b) =>
        !(
          (b.type === 'paragraph' || b.type === 'rubric') &&
          typeof b.text === 'string' &&
          /^(?:Xướng\s+đáp\s+theo\s+Mùa\.?|Phần\s+còn\s+lại\.?|Thánh\s+thi\s+theo\s+Mùa\.?)$/i.test(
            b.text.trim()
          )
        )
    ),
  });

  if (isSpecialSeason) {
    const hymn = sections.find(
      (s, idx) => idx < splitRespIdx && HYMN_TITLE_RE.test((s.title ?? '').trim())
    );
    const seasonalPsalms = sections.slice(splitRespIdx + 1).map(stripTrailingSeasonNote);
    return hymn ? [hymn, ...seasonalPsalms] : seasonalPsalms;
  }

  return sections.slice(0, splitRespIdx + 1).map(stripTrailingSeasonNote);
}

async function loadPsalterBaseHour(
  psalterWeek: 1 | 2 | 3 | 4,
  dayOfWeek: number,
  activeHour: LiturgicalHourType,
  season?: string
): Promise<{ sections: PdfHourSection[]; label: string }> {
  const psalter = await loadPsalterWeek(psalterWeek);
  const targetDayKey = activeHour === 'EVENING_PRAYER_1' ? '0' : String(dayOfWeek);
  const dayData = psalter.days[targetDayKey] ?? psalter.days['0'];
  const lookupHour: LiturgicalHourType =
    activeHour === 'EVENING_PRAYER_1' && !dayData?.hours[activeHour]
      ? 'EVENING_PRAYER_2'
      : activeHour;
  const rawSections =
    dayData?.hours[lookupHour] ??
    dayData?.hours.EVENING_PRAYER_2 ??
    dayData?.hours.MORNING_PRAYER ??
    [];
  const sections =
    activeHour === 'OFFICE_OF_READINGS'
      ? selectPsalterOorSeasonalSplit(rawSections, season)
      : rawSections;
  return {
    sections,
    label: `${psalter.title} · ${dayData?.dayName ?? ''}`,
  };
}

const COMPLINE_SOLEMNITY_RANK_CODES = new Set<string>([
  'SOLEMNITY_LORD',
  'SOLEMNITY_GENERAL',
  'SOLEMNITY_PROPER',
  'TRIDUUM',
]);

function isChristmasOctaveDate(localDateISO?: string): boolean {
  if (!localDateISO) return false;
  const { month, day } = parseLocalDateParts(localDateISO);
  return (month === 12 && day >= 25 && day <= 31) || (month === 1 && day === 1);
}

/**
 * Canonical GILH #88 Night Prayer (Compline) Day Selector:
 * 1. Eve of a Sunday or Solemnity (`hasFirstVespersEve`, e.g. Saturday evening,
 *    Dec 24 eve, Dec 31 eve, Sep 26 eve on CM) -> Saturday Evening Compline ('6': Tv 4, Tv 133, Đnl 6,4-7).
 * 2. Sunday (`todayDayOfWeek === 0`), any Solemnity on any weekday (e.g. Dec 25,
 *    Jan 1, Mar 19, Sep 27 CM), OR any day within the Octave of Christmas (Dec 25–Jan 1)
 *    -> Sunday Compline ('0': Tv 90, Kh 22,4-5).
 * 3. All other days (including Feasts & Memorials) -> exact weekday Compline ('1'..'5').
 */
export function resolveComplineDayKey(
  resolvedDay: ResolvedLiturgicalDay,
  todayDayOfWeek: number
): '0' | '1' | '2' | '3' | '4' | '5' | '6' {
  if (resolvedDay.hasFirstVespersEve) {
    return '6';
  }
  const todayRankCode =
    resolvedDay.todayOwnContext?.celebration.rankCode ??
    resolvedDay.primaryCelebration.rankCode ??
    '';
  if (
    todayDayOfWeek === 0 ||
    COMPLINE_SOLEMNITY_RANK_CODES.has(todayRankCode) ||
    isChristmasOctaveDate(resolvedDay.localDateISO)
  ) {
    return '0';
  }
  const clamped = Math.min(Math.max(0, todayDayOfWeek), 6);
  return String(clamped) as '0' | '1' | '2' | '3' | '4' | '5' | '6';
}

/**
 * Formats the Night Prayer (Compline) source label across all 5 UI languages (`vi`, `en`, `fr`, `es`, `it`).
 * When a Solemnity Vigil falls on a weekday other than Saturday (`complineDayKey === '6' && todayDayOfWeek !== 6`,
 * e.g., Thursday Dec 24 or Thursday Dec 31), NEVER print "Thứ Bảy" / "Saturday" — instead display
 * `"Kinh Tối · Vọng Lễ Trọng (<tên lễ>)"` (localized for `en`/`fr`/`es`/`it`).
 */
export function formatComplineSourceLabel(params: {
  resolvedDay: ResolvedLiturgicalDay;
  complineDayKey: '0' | '1' | '2' | '3' | '4' | '5' | '6';
  todayDayOfWeek: number;
  dayName: string;
  lang?: string;
}): string {
  const { resolvedDay, complineDayKey, todayDayOfWeek, dayName } = params;
  const lang = (params.lang || 'vi').trim().toLowerCase();

  const todayRankCode =
    resolvedDay.todayOwnContext?.celebration.rankCode ??
    resolvedDay.primaryCelebration.rankCode ??
    '';
  const fvCeleb = resolvedDay.firstVespersContext?.celebration;
  const fvTitle = fvCeleb?.title?.trim() ?? '';
  const isVigilSolemnityOrFeastLord = Boolean(
    resolvedDay.hasFirstVespersEve &&
      fvCeleb &&
      (fvCeleb.rankCode.includes('SOLEMNITY') || fvCeleb.rankCode === 'FEAST_LORD')
  );

  // Non-Saturday Eve of Solemnity (complineDayKey === '6' on Mon..Fri): NEVER print "Thứ Bảy" / "Saturday"
  if (complineDayKey === '6' && todayDayOfWeek !== 6) {
    if (lang === 'vi') {
      const vigilCore = fvTitle
        ? `Kinh Tối · Vọng Lễ Trọng (${fvTitle})`
        : 'Kinh Tối · Vọng Lễ Trọng';
      return `${vigilCore} — Các Giờ Kinh Phụng Vụ`;
    }
    if (lang === 'fr') {
      const vigilCore = fvTitle
        ? `Complies · Vigile de Solennité (${fvTitle})`
        : 'Complies · Vigile de Solennité';
      return `${vigilCore} — Liturgie des Heures`;
    }
    if (lang === 'es') {
      const vigilCore = fvTitle
        ? `Completas · Vigilia de Solemnidad (${fvTitle})`
        : 'Completas · Vigilia de Solemnidad';
      return `${vigilCore} — Liturgia de las Horas`;
    }
    if (lang === 'it') {
      const vigilCore = fvTitle
        ? `Compieta · Vigilia di Solennità (${fvTitle})`
        : 'Compieta · Vigilia di Solennità';
      return `${vigilCore} — Liturgia delle Ore`;
    }
    const vigilCore = fvTitle
      ? `Night Prayer · Vigil of Solemnity (${fvTitle})`
      : 'Night Prayer · Vigil of Solemnity';
    return `${vigilCore} — Liturgy of the Hours (English)`;
  }

  if (lang === 'vi') {
    const cleanName = cleanKpvSourceLabel(`Kinh Tối ${dayName}`);
    const ritualSuffix =
      isVigilSolemnityOrFeastLord && fvTitle
        ? ` (Vọng ${fvTitle})`
        : complineDayKey === '0' && todayDayOfWeek !== 0
          ? COMPLINE_SOLEMNITY_RANK_CODES.has(todayRankCode)
            ? ' (Lễ Trọng)'
            : ' (Tuần Bát Nhật Giáng Sinh)'
          : '';
    return `${cleanName}${ritualSuffix} — Các Giờ Kinh Phụng Vụ`;
  }

  const vigilSuffix = isVigilSolemnityOrFeastLord && fvTitle ? ` (${fvTitle})` : '';
  if (lang === 'fr') {
    return `Complies · ${dayName}${vigilSuffix} — Liturgie des Heures`;
  }
  if (lang === 'es') {
    return `Completas · ${dayName}${vigilSuffix} — Liturgia de las Horas`;
  }
  if (lang === 'it') {
    return `Compieta · ${dayName}${vigilSuffix} — Liturgia delle Ore`;
  }
  return `Night Prayer · ${dayName}${vigilSuffix} — Liturgy of the Hours (English)`;
}

/**
 * Resolves the exact verbatim Vietnamese Liturgy of the Hours sections
 * from the extracted PDF book for the given liturgical day, hour, and active option.
 */
export async function resolveVerbatimPdfHourSections(params: {
  resolvedDay: ResolvedLiturgicalDay;
  activeHour: LiturgicalHourType;
  displayedSlug?: string;
  displayedTitle?: string;
  displayedRankCode?: string;
  isSeasonalOption?: boolean;
  isCommemorationOption?: boolean;
  commemorationSlug?: string;
  commemorationTitle?: string;
  sourceMonth?: number;
  sourceDay?: number;
}): Promise<VerbatimHourResolution | null> {
  const {
    resolvedDay,
    activeHour,
    sourceMonth,
    sourceDay,
    isCommemorationOption,
    commemorationSlug,
    commemorationTitle,
  } = params;
  const displayedSlug = params.displayedSlug ?? resolvedDay.primaryCelebration.slug ?? '';
  const displayedTitle = params.displayedTitle ?? resolvedDay.primaryCelebration.title;
  const displayedRankCode = params.displayedRankCode ?? resolvedDay.primaryCelebration.rankCode ?? '';
  const isSeasonalOption =
    Boolean(isCommemorationOption) ||
    (params.isSeasonalOption ?? displayedSlug === 'seasonal-default');

  const isMidday =
    activeHour === 'MIDDAY_TERCE' ||
    activeHour === 'MIDDAY_SEXT' ||
    activeHour === 'MIDDAY_NONE';

  // When First Vespers (EVENING_PRAYER_1) is viewed on a Saturday or Eve of Solemnity
  // (whether auto-activated after 16:30 or manually clicked earlier in the day),
  // advance the effective liturgical lookup date by +1 day so First Vespers resolves
  // tomorrow's exact Sunday/Solemnity (e.g., Dec 12 Saturday -> Dec 13 Sunday III Advent,
  // or Dec 7 evening -> Dec 8 Immaculate Conception).
  // Conversely, if a user clicks Morning/Midday Prayer on Saturday evening, keep today's date!
  const {
    month: todayMonth,
    day: todayDay,
    dayOfWeek: todayDayOfWeek,
  } = parseLocalDateParts(resolvedDay.localDateISO);

  const useTomorrowForFirstVespers =
    activeHour === 'EVENING_PRAYER_1' &&
    (resolvedDay.isFirstVespersActive ||
      Boolean(resolvedDay.hasFirstVespersEve) ||
      todayDayOfWeek === 6);

  const effectiveDateISO = useTomorrowForFirstVespers
    ? toISODateUTC(addDaysUTC(parseISODateUTC(resolvedDay.localDateISO), 1))
    : resolvedDay.localDateISO;

  // Always compute seasonal context for the effective lookup date so that:
  // - EVENING_PRAYER_1 gets tomorrow's Sunday/Solemnity seasonWeek & psalterWeek
  // - Morning/Midday clicked on Saturday evening (after 16:30) gets today's own Saturday seasonWeek & psalterWeek
  const effectiveSeasonal = computeSeasonalContext(effectiveDateISO);

  const effectiveSeason = effectiveSeasonal.season;
  const effectiveSeasonWeek = effectiveSeasonal.seasonWeek;
  const effectivePsalterWeek: 1 | 2 | 3 | 4 = effectiveSeasonal.psalterWeek;

  const { month, day, mmdd, dayOfWeek } = parseLocalDateParts(effectiveDateISO);

  // If a Solemnity was canonically transferred (e.g., Dec 8 -> Dec 9), look up its original Sanctorale date
  const lookupMonth = sourceMonth ?? month;
  const lookupMmdd =
    sourceMonth && sourceDay
      ? `${String(sourceMonth).padStart(2, '0')}-${String(sourceDay).padStart(2, '0')}`
      : mmdd;

  const finalize = async (
    rawSections: PdfHourSection[],
    idPrefix: string,
    sourceLabel: string
  ): Promise<VerbatimHourResolution> => {
    let workingSections = rawSections;
    let invitatoryAntiphon: string | undefined;

    if (activeHour === 'OFFICE_OF_READINGS' || activeHour === 'MORNING_PRAYER') {
      let oorEntry: OorDayReadingsEntry | null = null;
      try {
        const oorData = await loadOorReadingsVi();
        oorEntry = lookupOorReadingsEntry(oorData, {
          dateISO: effectiveDateISO,
          slug: isSeasonalOption ? undefined : displayedSlug,
          mmdd,
          dayOfWeek,
          season: effectiveSeason,
          seasonWeek: effectiveSeasonWeek,
          christmasSubPeriod: effectiveSeasonal.christmasSubPeriod,
        });
      } catch {
        oorEntry = null;
      }

      if (activeHour === 'OFFICE_OF_READINGS' && oorEntry) {
        workingSections = injectOorReadingsIntoPdfSections(
          workingSections,
          oorEntry,
          `${idPrefix}-oor`
        );
      }

      // Unified Invitatory Antiphon resolver shared between OOR and Morning Prayer:
      // Priority:
      // 1) Explicit antiphon already authored in Morning Prayer's Giáo đầu section
      // 2) Celebration / Feast / Solemnity / Memorial (oorEntry.invitatoryAntiphon or proper slug)
      // 3) Special Season (Advent proper, Christmas Octave / Before Epiphany / After Epiphany)
      // 4) 4-Week Psalter Morning Prayer Giáo đầu antiphon
      const existingGdIdx = workingSections.findIndex((s) =>
        GIAO_DAU_TITLE_RE.test((s.title ?? '').trim())
      );
      const existingGdAnt =
        existingGdIdx >= 0
          ? workingSections[existingGdIdx].blocks.find(
              (b) => b.type === 'antiphon' && Boolean(b.text?.trim())
            )?.text?.trim()
          : undefined;

      if (activeHour === 'MORNING_PRAYER' && existingGdAnt) {
        invitatoryAntiphon = existingGdAnt;
      }

      if (!invitatoryAntiphon && oorEntry?.invitatoryAntiphon?.trim()) {
        invitatoryAntiphon = oorEntry.invitatoryAntiphon.trim();
      }

      if (!invitatoryAntiphon) {
        const normSlug = (displayedSlug ?? '').toLowerCase();
        if (
          normSlug === 'mary-mother-of-god' ||
          normSlug === 'solemnity-of-mary-mother-of-god' ||
          (month === 1 && day === 1)
        ) {
          invitatoryAntiphon =
            'Ta hãy hát mừng Trinh Mẫu Ma-ri-a và thờ lạy Chúa Ki-tô là Thánh Tử Người.';
        } else if (
          normSlug === 'epiphany' ||
          normSlug === 'epiphany-of-the-lord' ||
          normSlug === 'baptism-of-the-lord' ||
          (effectiveSeason === 'CHRISTMAS' &&
            (effectiveSeasonal.christmasSubPeriod === 'AFTER_EPIPHANY' ||
              (month === 1 && day >= 2 && day <= 8 && dayOfWeek === 0)))
        ) {
          invitatoryAntiphon =
            'Đức Ki-tô xuất hiện cho ta thấy, nào ta hãy đến bái thờ Người.';
        } else if (effectiveSeason === 'CHRISTMAS') {
          invitatoryAntiphon =
            'Đức Ki-tô đã giáng trần cứu độ chúng ta, nào ta hãy đến bái thờ Người !';
        } else if (effectiveSeason === 'ADVENT') {
          const adventKey = getAdventDayKey({
            seasonWeek: effectiveSeasonWeek,
            month,
            day,
            dayOfWeek,
          });
          const adventProper = adventKey ? getAdventDayProper(adventKey) : undefined;
          if (adventProper?.invitatoryAntiphon?.trim()) {
            invitatoryAntiphon = adventProper.invitatoryAntiphon.trim();
          }
        }
      }

      if (!invitatoryAntiphon) {
        try {
          const morningPsalter = await loadPsalterBaseHour(
            effectivePsalterWeek,
            dayOfWeek,
            'MORNING_PRAYER',
            effectiveSeason
          );
          const gdSec = morningPsalter.sections.find((s) =>
            GIAO_DAU_TITLE_RE.test((s.title ?? '').trim())
          );
          const antBlock = gdSec?.blocks.find(
            (b) => b.type === 'antiphon' && Boolean(b.text?.trim())
          );
          if (antBlock?.text?.trim()) {
            invitatoryAntiphon = antBlock.text.trim();
          }
        } catch {
          // Ignore fallback errors
        }
      }

      // Ensure Morning Prayer Giáo đầu always contains the resolved Invitatory Antiphon block
      // (fixes Solemnities like 01/01 Mary Mother of God and 03/01 Epiphany where PDF Giáo đầu omitted the ĐC block)
      if (activeHour === 'MORNING_PRAYER' && invitatoryAntiphon && !existingGdAnt) {
        const antBlock: StructuredLiturgyBlock = {
          type: 'antiphon',
          role: 'ALL',
          label: 'ĐC:',
          text: invitatoryAntiphon,
        };
        if (existingGdIdx >= 0) {
          workingSections = workingSections.map((s, idx) =>
            idx === existingGdIdx ? { ...s, blocks: [...s.blocks, antBlock] } : s
          );
        } else {
          workingSections = [
            {
              id: `${idPrefix}-giao-dau`,
              title: 'Giáo đầu',
              blocks: [antBlock],
            },
            ...workingSections,
          ];
        }
      }
    }

    return {
      sections: pdfSectionsToHourItems(
        polishKpvPdfSections(workingSections, activeHour, effectiveSeason, effectiveDateISO),
        idPrefix
      ),
      sourceLabel,
      ...(invitatoryAntiphon ? { invitatoryAntiphon } : {}),
    };
  };

  // Authoritative Christmas, Christmas Octave (Dec 24–Jan 1), Holy Family,
  // Mary Mother of God (Jan 1), Epiphany (Jan 2–3), and Before-Epiphany Midday resolver.
  const resolveChristmasAndEpiphanyProper = async (): Promise<{
    sections: PdfHourSection[];
    sourceLabel: string;
    idPrefix: string;
  } | null> => {
    const previewSlug = resolvedDay.firstVespersContext?.celebration?.slug ?? '';
    const isHolyFamilyDay =
      displayedSlug === 'holy-family' ||
      (month === 12 && day >= 26 && day <= 31 && dayOfWeek === 0) ||
      (month === 12 && day === 30 && dayOfWeek === 5); // Dec 30 when Dec 25 is Sunday (no Sunday in Octave)
    const isEpiphanyDay =
      displayedSlug === 'epiphany-of-the-lord' ||
      displayedSlug === 'epiphany' ||
      (effectiveSeason === 'CHRISTMAS' && month === 1 && day >= 2 && day <= 8 && dayOfWeek === 0);

    // A. First Vespers (EVENING_PRAYER_1) for Christmas (24/12), Holy Family (26/12), Mary Mother of God (31/12), Epiphany (02/01)
    if (activeHour === 'EVENING_PRAYER_1') {
      if (
        (month === 12 && day === 25) ||
        previewSlug === 'nativity-of-the-lord' ||
        previewSlug === 'christmas-day'
      ) {
        const [seasonData, janData, psalterW1] = await Promise.all([
          loadSeason('ADVENT'),
          loadSanctoraleMonth(1),
          loadPsalterWeek(1),
        ]);
        const advent44 = seasonData.entries.find((e) => e.id === 'advent-44');
        const sanc0101 = janData.entriesByDate['01-01']?.[0];
        if (advent44 && sanc0101) {
          return {
            sections: buildChristmasFirstVespersSections({ advent44, sanc0101, psalterW1 }),
            idPrefix: 'xmas-ep1-proper',
            sourceLabel: 'Kinh Chiều I · Vọng Lễ Chúa Giáng Sinh — Các Giờ Kinh Phụng Vụ',
          };
        }
      }

      if (previewSlug === 'holy-family' || isHolyFamilyDay) {
        const [seasonData, janData] = await Promise.all([
          loadSeason('ADVENT'),
          loadSanctoraleMonth(1),
        ]);
        const advent45 = seasonData.entries.find((e) => e.id === 'advent-45');
        const sanc0101 = janData.entriesByDate['01-01']?.[0];
        if (advent45 && sanc0101) {
          return {
            sections: buildHolyFamilyFirstVespersSections({
              advent45,
              sanc0101,
              sundayCycle: effectiveSeasonal.sundayCycle,
            }),
            idPrefix: `holy-family-ep1-${effectiveSeasonal.sundayCycle}`,
            sourceLabel: 'Kinh Chiều I · Lễ Thánh Gia Thất — Các Giờ Kinh Phụng Vụ',
          };
        }
      }

      if (month === 1 && day === 1) {
        const janData = await loadSanctoraleMonth(1);
        const sanc0101 = janData.entriesByDate['01-01']?.[0];
        const ep1 = sanc0101?.hours.EVENING_PRAYER_1;
        if (sanc0101 && ep1 && ep1.length > 0) {
          return {
            sections: ep1,
            idPrefix: 'sanc-01-01-ep1-proper',
            sourceLabel: 'Kinh Chiều I · Lễ Đức Maria, Mẹ Thiên Chúa (01/01) — Các Giờ Kinh Phụng Vụ',
          };
        }
      }

      if (
        previewSlug === 'epiphany-of-the-lord' ||
        previewSlug === 'epiphany' ||
        isEpiphanyDay
      ) {
        const seasonData = await loadSeason('ADVENT');
        const advent46 = seasonData.entries.find((e) => e.id === 'advent-46');
        if (advent46) {
          const sections = buildEpiphanyFirstVespersSections({ advent46 });
          if (sections) {
            return {
              sections,
              idPrefix: 'epiphany-ep1-proper',
              sourceLabel: 'Kinh Chiều I · Lễ Chúa Hiển Linh — Các Giờ Kinh Phụng Vụ',
            };
          }
        }
      }

      if (
        previewSlug === 'baptism-of-the-lord' ||
        displayedSlug === 'baptism-of-the-lord'
      ) {
        const seasonData = await loadSeason('ADVENT');
        const advent46 = seasonData.entries.find((e) => e.id === 'advent-46');
        if (advent46) {
          const sections = buildBaptismOfLordDaySections({
            advent46,
            activeHour: 'EVENING_PRAYER_1',
            sundayCycle: effectiveSeasonal.sundayCycle,
          });
          if (sections) {
            return {
              sections,
              idPrefix: `baptism-of-the-lord-ep1-${effectiveSeasonal.sundayCycle}`,
              sourceLabel: 'Kinh Chiều I · Lễ Chúa Giêsu Chịu Phép Rửa — Các Giờ Kinh Phụng Vụ',
            };
          }
        }
      }
      return null;
    }

    // B. Christmas Day (25/12) — Morning Prayer normalization & clean Midday split
    if (month === 12 && day === 25) {
      const seasonData = await loadSeason('ADVENT');
      const advent44 = seasonData.entries.find((e) => e.id === 'advent-44');
      if (advent44) {
        const sections = buildChristmasDayHourSections({ advent44, activeHour });
        if (sections) {
          return {
            sections,
            idPrefix: `xmas-day-${activeHour}`,
            sourceLabel: 'Lễ Chúa Giáng Sinh (25/12) — Các Giờ Kinh Phụng Vụ',
          };
        }
      }
      return null;
    }

    // C. Holy Family (Sunday within Christmas Octave, or Dec 30 when Dec 25 is Sunday)
    if (isHolyFamilyDay) {
      const [seasonData, psalterW1] = await Promise.all([
        loadSeason('ADVENT'),
        loadPsalterWeek(1),
      ]);
      const advent45 = seasonData.entries.find((e) => e.id === 'advent-45');
      if (advent45) {
        const sections = buildHolyFamilyDaySections({
          advent45,
          psalterW1,
          activeHour,
          sundayCycle: effectiveSeasonal.sundayCycle,
        });
        if (sections) {
          return {
            sections,
            idPrefix: `holy-family-${effectiveSeasonal.sundayCycle}-${activeHour}`,
            sourceLabel: 'Lễ Thánh Gia Thất — Các Giờ Kinh Phụng Vụ',
          };
        }
      }
      return null;
    }

    // D. Christmas Octave Days (Dec 26 St. Stephen, Dec 27 St. John, Dec 28 Holy Innocents, Dec 29–31 Octave)
    if (month === 12 && day >= 26 && day <= 31) {
      const seasonData = await loadSeason('ADVENT');
      const advent45 = seasonData.entries.find((e) => e.id === 'advent-45');
      if (advent45) {
        let todayPsalterMiddayPsalms: PdfHourSection[] = [];
        if (isMidday) {
          const psalterBase = await loadPsalterBaseHour(effectivePsalterWeek, dayOfWeek, activeHour);
          todayPsalterMiddayPsalms = extractHourPsalmodySections(psalterBase.sections, activeHour);
        }
        const sections = buildChristmasOctaveDaySections({
          day,
          advent45,
          activeHour,
          todayPsalterMiddayPsalms,
        });
        if (sections) {
          const octaveLabelByDay: Record<number, string> = {
            26: 'Thánh Têphanô, tử đạo tiên khởi (26/12)',
            27: 'Thánh Gioan, Tông đồ, tác giả sách Tin Mừng (27/12)',
            28: 'Các Thánh Anh Hài, tử đạo (28/12)',
            29: 'Ngày thứ năm trong Tuần Bát Nhật Giáng Sinh (29/12)',
            30: 'Ngày thứ sáu trong Tuần Bát Nhật Giáng Sinh (30/12)',
            31: 'Ngày thứ bảy trong Tuần Bát Nhật Giáng Sinh (31/12)',
          };
          return {
            sections,
            idPrefix: `xmas-octave-${day}-${activeHour}`,
            sourceLabel: `${octaveLabelByDay[day] ?? displayedTitle} — Các Giờ Kinh Phụng Vụ`,
          };
        }
      }
      return null;
    }

    // E. Mary, Mother of God (01/01) — OOR Collect, MP Ca vịnh normalization, clean Gradual-Psalm Midday
    if (month === 1 && day === 1) {
      const [janData, commons] = await Promise.all([loadSanctoraleMonth(1), loadCommons()]);
      const sanc0101 = janData.entriesByDate['01-01']?.[0];
      const ducMariaCommon = commons.items.DUC_MARIA;
      if (sanc0101 && ducMariaCommon) {
        const sections = buildMaryMotherOfGodHourSections({
          sanc0101,
          ducMariaCommon,
          activeHour,
        });
        if (sections) {
          return {
            sections,
            idPrefix: `sanc-01-01-proper-${activeHour}`,
            sourceLabel: 'Lễ Đức Maria, Mẹ Thiên Chúa (01/01) — Các Giờ Kinh Phụng Vụ',
          };
        }
      }
      return null;
    }

    // F. Epiphany of the Lord (03/01 in 2027 or Epiphany Sunday)
    if (isEpiphanyDay) {
      const [seasonData, psalterW1, psalterW3] = await Promise.all([
        loadSeason('ADVENT'),
        loadPsalterWeek(1),
        loadPsalterWeek(3),
      ]);
      const advent46 = seasonData.entries.find((e) => e.id === 'advent-46');
      if (advent46) {
        const sections = buildEpiphanyDaySections({
          advent46,
          psalterW1,
          psalterW3,
          activeHour,
        });
        if (sections) {
          return {
            sections,
            idPrefix: `epiphany-day-${activeHour}`,
            sourceLabel: 'Lễ Chúa Hiển Linh — Các Giờ Kinh Phụng Vụ',
          };
        }
      }
      return null;
    }

    // G. Christmas Time weekdays before Epiphany (Jan 2–7) — Midday Prayer
    if (
      effectiveSeason === 'CHRISTMAS' &&
      effectiveSeasonal.christmasSubPeriod === 'BEFORE_EPIPHANY' &&
      isMidday &&
      month === 1 &&
      day >= 2 &&
      day <= 7
    ) {
      const [seasonData, psalterBase] = await Promise.all([
        loadSeason('ADVENT'),
        loadPsalterBaseHour(effectivePsalterWeek, dayOfWeek, activeHour),
      ]);
      const advent45 = seasonData.entries.find((e) => e.id === 'advent-45');
      if (advent45) {
        const todayPsalterMiddayPsalms = extractHourPsalmodySections(
          psalterBase.sections,
          activeHour
        );
        const sections = buildBeforeEpiphanyMiddaySections({
          day,
          advent45,
          activeHour: activeHour as 'MIDDAY_TERCE' | 'MIDDAY_SEXT' | 'MIDDAY_NONE',
          todayPsalterMiddayPsalms,
        });
        return {
          sections,
          idPrefix: `before-epiphany-${day}-${activeHour}`,
          sourceLabel: `Mùa Giáng Sinh · Ngày ${day}/1 (${psalterBase.label}) — Các Giờ Kinh Phụng Vụ`,
        };
      }
    }

    // H. Baptism of the Lord — Office of Readings (Kinh Sách) proper resolution
    //    (First Vespers / EVENING_PRAYER_1 is handled earlier in block A.)
    if (
      displayedSlug === 'baptism-of-the-lord' &&
      activeHour === 'OFFICE_OF_READINGS'
    ) {
      const seasonData = await loadSeason('ADVENT');
      const advent46 = seasonData.entries.find((e) => e.id === 'advent-46');
      if (advent46) {
        const sections = buildBaptismOfLordDaySections({
          advent46,
          activeHour,
          sundayCycle: effectiveSeasonal.sundayCycle,
        });
        if (sections) {
          return {
            sections,
            idPrefix: `baptism-of-the-lord-${activeHour}`,
            sourceLabel: 'Lễ Chúa Giêsu Chịu Phép Rửa — Các Giờ Kinh Phụng Vụ',
          };
        }
      }
    }

    // I. Weekdays After Epiphany (Mon–Sat between Epiphany and Baptism of the Lord)
    if (
      effectiveSeason === 'CHRISTMAS' &&
      effectiveSeasonal.christmasSubPeriod === 'AFTER_EPIPHANY' &&
      dayOfWeek >= 1 &&
      dayOfWeek <= 6 &&
      displayedSlug !== 'baptism-of-the-lord' &&
      displayedSlug !== 'epiphany' &&
      displayedSlug !== 'epiphany-of-the-lord'
    ) {
      const [seasonData, psalterBase] = await Promise.all([
        loadSeason('ADVENT'),
        isMidday
          ? loadPsalterBaseHour(effectivePsalterWeek, dayOfWeek, activeHour)
          : Promise.resolve(null),
      ]);
      const advent46 = seasonData.entries.find((e) => e.id === 'advent-46');
      if (advent46) {
        const todayPsalterMiddayPsalms = psalterBase
          ? extractHourPsalmodySections(psalterBase.sections, activeHour)
          : undefined;
        const sections = buildAfterEpiphanyDaySections({
          advent46,
          dayOfWeek,
          activeHour,
          todayPsalterMiddayPsalms,
        });
        if (sections) {
          return {
            sections,
            idPrefix: `after-epiphany-d${dayOfWeek}-${activeHour}`,
            sourceLabel: psalterBase
              ? `Mùa Giáng Sinh · Sau Lễ Hiển Linh (${psalterBase.label}) — Các Giờ Kinh Phụng Vụ`
              : 'Mùa Giáng Sinh · Sau Lễ Hiển Linh — Các Giờ Kinh Phụng Vụ',
          };
        }
      }
    }

    return null;
  };

  // Helper to resolve a seasonal proper hour for a given date/season (also used as base for Advent/Lent/Easter memorials)
  const resolveSeasonalEntrySections = async (
    overrideBaseLabel?: string
  ): Promise<{
    sections: PdfHourSection[];
    sourceLabel: string;
    idPrefix: string;
  } | null> => {
    const xmasEpiphanyProper = await resolveChristmasAndEpiphanyProper();
    if (xmasEpiphanyProper) {
      return xmasEpiphanyProper;
    }
    // Authoritative Advent Day-Key resolution (Weeks I–III, Sundays I–IV, and Dec 17–24):
    // Always inherits exact 4-Week Psalter psalmody (Ca vịnh) while overlaying each day's
    // distinct official Vietnamese Các Giờ Kinh Phụng Vụ (HĐGMVN) Invitatory, Advent Hymns,
    // Short Readings, Short Responsories, Benedictus/Magnificat Antiphons (incl. O-Antiphons),
    // Intercessions, and Collect — preventing Week I texts from bleeding into Weeks II–III.
    if (effectiveSeason === 'ADVENT') {
      const adventDayKey = getAdventDayKey({
        seasonWeek: effectiveSeasonWeek,
        month,
        day,
        dayOfWeek,
      });
      if (adventDayKey) {
        const psalterBase = await loadPsalterBaseHour(
          effectivePsalterWeek,
          dayOfWeek,
          activeHour,
          effectiveSeason
        );
        if (psalterBase.sections.length > 0) {
          const adventProper = getAdventDayProper(adventDayKey);
          const composed = composeAdventHourWithPsalter({
            psalterSections: psalterBase.sections,
            activeHour,
            dayKey: adventDayKey,
            effectiveMonth: month,
            effectiveDay: day,
            calendarMonth: todayMonth,
            calendarDay: todayDay,
            dayOfWeek,
            sundayCycle: effectiveSeasonal.sundayCycle,
          });
          const cleanAdventLabel =
            overrideBaseLabel ??
            (displayedTitle && displayedSlug !== 'seasonal-default'
              ? displayedTitle
              : adventProper.titleVi);
          const firstVespersPrefix =
            activeHour === 'EVENING_PRAYER_1' && !/kinh chiều\s*i\b/i.test(cleanAdventLabel)
              ? 'Kinh Chiều I · '
              : '';
          return {
            sections: composed,
            idPrefix: `advent-${adventDayKey}-${effectiveSeasonal.sundayCycle}-${activeHour}`,
            sourceLabel: `${firstVespersPrefix}${cleanAdventLabel} (${psalterBase.label}) — Các Giờ Kinh Phụng Vụ`,
          };
        }
      }
    }

    const seasonLookup = resolveSeasonLookup({
      season: effectiveSeason,
      seasonWeek: effectiveSeasonWeek,
      month,
      day,
      dayOfWeek,
      displayedSlug,
      christmasSubPeriod: effectiveSeasonal.christmasSubPeriod,
      activeHour,
    });
    if (!seasonLookup) return null;

    const seasonData = await loadSeason(seasonLookup.seasonKey);
    const plan = getSeasonalHourCyclePlan({
      entryId: seasonLookup.entryId,
      dayPrefix: seasonLookup.dayPrefix,
      season: effectiveSeason,
      seasonWeek: effectiveSeasonWeek,
      month,
      day,
      dayOfWeek,
      displayedSlug,
      christmasSubPeriod: effectiveSeasonal.christmasSubPeriod,
    });

    const lookupHour: LiturgicalHourType =
      activeHour === 'EVENING_PRAYER_1' ? 'EVENING_PRAYER_2' : activeHour;

    let matchedEntry = seasonLookup.entryId
      ? seasonData.entries.find((e) => e.id === seasonLookup.entryId)
      : undefined;
    if (!matchedEntry && seasonLookup.dayPrefix) {
      matchedEntry =
        seasonData.entries.find(
          (e) =>
            e.title.startsWith(seasonLookup.dayPrefix!) &&
            Boolean(e.hours[activeHour]?.length || e.hours[lookupHour]?.length)
        ) ?? seasonData.entries.find((e) => e.title.startsWith(seasonLookup.dayPrefix!));
    }
    if (!matchedEntry) return null;

    // Extract this day's proper Collect ("Lời nguyện") from Morning Prayer cycle for Midday/Evening/Readings enrichment
    const rawMorning = matchedEntry.hours.MORNING_PRAYER;
    const morningCycleSecs = rawMorning
      ? extractSeasonalHourCycle(rawMorning, plan.morningCycle)
      : [];
    const dayProperCollect = morningCycleSecs.find((s) =>
      COLLECT_ONLY_TITLE_RE.test((s.title ?? '').trim())
    );

    const cleanEntryLabel =
      overrideBaseLabel ??
      (displayedTitle && displayedSlug !== 'seasonal-default'
        ? displayedTitle
        : displayedTitle || cleanKpvSourceLabel(matchedEntry.title));

    // 3a. Midday hours for seasonal weeks whose PDF midday array is corrupted (Advent 1-4, Lent 1-5, Easter 2-7, Dec 17-24)
    if (isMidday && plan.usePsalterForMidday) {
      const psalterBase = await loadPsalterBaseHour(effectivePsalterWeek, dayOfWeek, activeHour);
      if (psalterBase.sections.length === 0) return null;
      const mergedMidday = dayProperCollect
        ? psalterBase.sections.map((s) =>
            COLLECT_ONLY_TITLE_RE.test((s.title ?? '').trim())
              ? { ...dayProperCollect, id: `${s.id}-seasonal-collect`, title: 'Lời nguyện' }
              : s
          )
        : psalterBase.sections;
      let withCollect = mergedMidday;
      if (
        dayProperCollect &&
        !mergedMidday.some((s) => COLLECT_ONLY_TITLE_RE.test((s.title ?? '').trim()))
      ) {
        const ketThucIdx = mergedMidday.findIndex((s) =>
          KET_THUC_TITLE_RE.test((s.title ?? '').trim())
        );
        const collectSec: PdfHourSection = {
          ...dayProperCollect,
          id: 'seasonal-midday-collect',
          title: 'Lời nguyện',
        };
        if (ketThucIdx >= 0) {
          withCollect = [
            ...mergedMidday.slice(0, ketThucIdx),
            collectSec,
            ...mergedMidday.slice(ketThucIdx),
          ];
        } else {
          withCollect = [...mergedMidday, collectSec];
        }
      }
      return {
        sections: withCollect,
        idPrefix: `season-${matchedEntry.id}-d${dayOfWeek}-${activeHour}`,
        sourceLabel: `${cleanEntryLabel} (${psalterBase.label}) — Các Giờ Kinh Phụng Vụ`,
      };
    }

    // 3b. Office of Readings on weekdays where the seasonal chapter only carries Sunday's Office of Readings
    if (activeHour === 'OFFICE_OF_READINGS' && plan.usePsalterForWeekdayReadings) {
      const psalterBase = await loadPsalterBaseHour(
        effectivePsalterWeek,
        dayOfWeek,
        activeHour,
        effectiveSeason
      );
      if (psalterBase.sections.length === 0) return null;
      const seasonalHymn = matchedEntry.hours.OFFICE_OF_READINGS?.find((s) =>
        HYMN_TITLE_RE.test((s.title ?? '').trim())
      );
      const mergedOor = psalterBase.sections.map((s) =>
        seasonalHymn && HYMN_TITLE_RE.test((s.title ?? '').trim()) ? seasonalHymn : s
      );
      if (dayProperCollect && !mergedOor.some((s) => COLLECT_ONLY_TITLE_RE.test((s.title ?? '').trim()))) {
        mergedOor.push({ ...dayProperCollect, id: `seasonal-oor-collect`, title: 'Lời nguyện' });
      }
      return {
        sections: mergedOor,
        idPrefix: `season-${matchedEntry.id}-d${dayOfWeek}-OFFICE_OF_READINGS`,
        sourceLabel: `${cleanEntryLabel} (${psalterBase.label}) — Các Giờ Kinh Phụng Vụ`,
      };
    }

    // 3c. Standard seasonal hour (Sunday/Weekday Morning Prayer, Evening Prayer I/II, Christmas/Easter/Holy Week Midday)
    const rawSeasonSecs = matchedEntry.hours[activeHour] ?? matchedEntry.hours[lookupHour];
    if (!rawSeasonSecs || rawSeasonSecs.length === 0) return null;

    let seasonSecs: PdfHourSection[];
    if (isMidday) {
      seasonSecs = normalizeSeasonalMiddaySections(rawSeasonSecs, activeHour, dayProperCollect);
    } else {
      const cycleIdx =
        activeHour === 'MORNING_PRAYER'
          ? plan.morningCycle
          : activeHour === 'EVENING_PRAYER_2' || activeHour === 'EVENING_PRAYER_1'
            ? plan.eveningCycle
            : 0;
      seasonSecs = extractSeasonalHourCycle(rawSeasonSecs, cycleIdx);
    }

    if (plan.mergeIncompleteWithPsalter) {
      const psalterBase = await loadPsalterBaseHour(
        effectivePsalterWeek,
        dayOfWeek,
        activeHour,
        effectiveSeason
      );
      if (psalterBase.sections.length > 0) {
        seasonSecs = mergePartialSeasonalWithPsalter(psalterBase.sections, seasonSecs);
      }
    }

    // If a seasonal Evening/Readings hour omits Lời nguyện (e.g., Lent Sunday Evening Prayer says "Lời nguyện như Kinh Sáng"), inherit this day's proper Collect
    if (
      dayProperCollect &&
      !seasonSecs.some((s) => COLLECT_ONLY_TITLE_RE.test((s.title ?? '').trim()))
    ) {
      const ketThucIdx = seasonSecs.findIndex((s) =>
        KET_THUC_TITLE_RE.test((s.title ?? '').trim())
      );
      const collectSec: PdfHourSection = {
        ...dayProperCollect,
        id: `seasonal-proper-collect-${matchedEntry.id}`,
        title: 'Lời nguyện',
      };
      if (ketThucIdx >= 0) {
        seasonSecs = [
          ...seasonSecs.slice(0, ketThucIdx),
          collectSec,
          ...seasonSecs.slice(ketThucIdx),
        ];
      } else {
        seasonSecs = [...seasonSecs, collectSec];
      }
    }

    if (seasonSecs.length === 0) return null;

    // Helper to cleanly replace/insert the Gospel Canticle antiphon section (Tc Tin Mừng)
    const applyGospelAntiphon = (
      targetSections: PdfHourSection[],
      antiphonText: string,
      antiphonLabel: string
    ): PdfHourSection[] => {
      const next = targetSections.map((s) => ({ ...s, blocks: [...s.blocks] }));
      const tcAntIdx = next.findIndex((s) =>
        /^(?:Tc\s+Tin\s+Mừng|Điệp\s+ca\s+Thánh\s+ca\s+Tin\s+Mừng)/i.test((s.title ?? '').trim())
      );
      const antiphonBlock: StructuredLiturgyBlock = {
        type: 'antiphon',
        role: 'ALL',
        label: antiphonLabel,
        text: antiphonText,
      };
      if (tcAntIdx >= 0) {
        next[tcAntIdx] = {
          ...next[tcAntIdx],
          title: 'Tc Tin Mừng',
          blocks: [antiphonBlock],
        };
        return next;
      }
      const canticleBodyIdx = next.findIndex((s) =>
        /^(?:Thánh\s+ca\s+Tin\s+Mừng|Benedictus|Magnificat)/i.test((s.title ?? '').trim())
      );
      const antSection: PdfHourSection = {
        id: `cycle-ant-${matchedEntry.id}-${activeHour}`,
        title: 'Tc Tin Mừng',
        blocks: [antiphonBlock],
      };
      if (canticleBodyIdx >= 0) {
        next.splice(canticleBodyIdx, 0, antSection);
      } else {
        next.push(antSection);
      }
      return next;
    };

    // Apply authoritative Year A / B / C Gospel Canticle antiphon for all 3-year cycle
    // Sundays & Feasts (Holy Family, Baptism of the Lord, Lent 1-5, Palm Sunday, Easter 2-7, Ascension).
    const yearCycleKey = resolveYearCycleAntiphonKey({
      season: effectiveSeason,
      seasonWeek: effectiveSeasonWeek,
      dayOfWeek,
      displayedSlug,
    });
    if (yearCycleKey) {
      const cycleAntiphon = getYearCycleGospelAntiphon({
        key: yearCycleKey,
        sundayCycle: effectiveSeasonal.sundayCycle,
        activeHour,
      });
      if (cycleAntiphon) {
        seasonSecs = applyGospelAntiphon(seasonSecs, cycleAntiphon, 'ĐC:');
      }
    }

    // Apply proper First Vespers Vigil overlays for Christmas Vigil (24/12 eve) and Pentecost Vigil (Sat before Pentecost)
    const firstVespersPrefix =
      activeHour === 'EVENING_PRAYER_1' && !/kinh chiều\s*i\b/i.test(cleanEntryLabel)
        ? 'Kinh Chiều I · '
        : '';
    let resolvedLabel = `${firstVespersPrefix}${cleanEntryLabel} (${seasonData.title}) — Các Giờ Kinh Phụng Vụ`;
    if (
      activeHour === 'EVENING_PRAYER_1' &&
      (displayedSlug === 'nativity-of-the-lord' ||
        displayedSlug === 'christmas-day' ||
        (month === 12 && day === 25))
    ) {
      const vigil = SPECIAL_TRANSITION_LITURGY.CHRISTMAS_VIGIL_EVENING_1;
      seasonSecs = applyGospelAntiphon(seasonSecs, vigil.magnificatAntiphon, 'ĐC:');
      seasonSecs = seasonSecs.map((s) => {
        if (READING_TITLE_RE.test((s.title ?? '').trim())) {
          return {
            ...s,
            title: `Lời Chúa (${vigil.readingCitation})`,
            citation: vigil.readingCitation,
            blocks: [{ type: 'paragraph', text: vigil.readingText }],
          };
        }
        if (COLLECT_ONLY_TITLE_RE.test((s.title ?? '').trim())) {
          return {
            ...s,
            blocks: [{ type: 'paragraph', text: vigil.collect }],
          };
        }
        return s;
      });
      resolvedLabel = `${vigil.titleVi} — Các Giờ Kinh Phụng Vụ`;
    } else if (
      activeHour === 'EVENING_PRAYER_1' &&
      (displayedSlug === 'pentecost-sunday' ||
        (effectiveSeason === 'EASTER' && effectiveSeasonWeek === 8 && dayOfWeek === 0))
    ) {
      const vigil = SPECIAL_TRANSITION_LITURGY.PENTECOST_VIGIL_EVENING_1;
      seasonSecs = applyGospelAntiphon(seasonSecs, vigil.magnificatAntiphon, 'ĐC:');
      seasonSecs = seasonSecs.map((s) => {
        if (READING_TITLE_RE.test((s.title ?? '').trim())) {
          return {
            ...s,
            title: `Lời Chúa (${vigil.readingCitation})`,
            citation: vigil.readingCitation,
            blocks: [{ type: 'paragraph', text: vigil.readingText }],
          };
        }
        if (COLLECT_ONLY_TITLE_RE.test((s.title ?? '').trim())) {
          return {
            ...s,
            blocks: [{ type: 'paragraph', text: vigil.collect }],
          };
        }
        return s;
      });
      resolvedLabel = `${vigil.titleVi} — Các Giờ Kinh Phụng Vụ`;
    }

    return {
      sections: seasonSecs,
      idPrefix: `season-${matchedEntry.id}-c${plan.morningCycle}-${effectiveSeasonal.sundayCycle}-${activeHour}`,
      sourceLabel: resolvedLabel,
    };
  };

  try {
    // 1. Night Prayer (Compline) — 7 verbatim days from compline.json following GILH #88:
    //    - Eve of Sunday or Solemnity (hasFirstVespersEve) -> Saturday Evening Compline ('6': Tv 4, Tv 133, Đnl 6,4-7)
    //    - Sunday OR Solemnity (any day of week: Dec 25, Jan 1, Mar 19, Sep 27 CM, etc.) -> Sunday Compline ('0': Tv 90, Kh 22,4-5)
    //    - All other days (including Feasts & Memorials) -> Weekday Compline ('1'..'5')
    if (activeHour === 'NIGHT_PRAYER') {
      const compline = await loadCompline();
      const complineDayKey = resolveComplineDayKey(resolvedDay, todayDayOfWeek);
      const dayEntry = compline.days[complineDayKey] ?? compline.days['0'];
      if (!dayEntry) return null;
      const defaultComplineHymnId = effectiveSeason === 'EASTER' ? 'easter' : '1';
      const { sections: hymnFilteredSections } = applyComplineHymnSelectionToPdfSections(
        dayEntry.sections,
        defaultComplineHymnId,
        true
      );

      // Canonical Compline resolver (GILH §88 & kpv.vn):
      // 1. Strip any leaked Paschal Triduum responsory outside TRIDUUM; inject exact Triduum antiphon only during TRIDUUM.
      // 2. Select ONLY ONE concluding prayer for Saturday/Sunday/Solemnity/Octave Compline (never concatenate rubrics/prayers).
      const COMPLINE_PRAYER_NON_SUNDAY_SOLEMNITY =
        'Lạy Chúa, xin thăm viếng nhà này, và đuổi xa mọi âm mưu ma quỷ. Xin sai thiên thần Chúa đến ở nơi đây, để gìn giữ chúng con bình an, và xin tuôn đổ phúc lành trên chúng con luôn mãi. Chúng con cầu xin nhờ Đức Ki-tô, Chúa chúng con.';
      const COMPLINE_PRAYER_SATURDAY_EVE =
        'Lạy Chúa, xin viếng thăm chúng con đêm nay, để sớm mai, nhờ quyền năng Chúa, chúng con được thức dậy và hân hoan mừng ngày Đức Ki-tô phục sinh. Người hằng sống và hiển trị muôn đời.';
      const COMPLINE_PRAYER_SUNDAY_EVE =
        'Lạy Chúa, chúng con khiêm tốn dâng lời khẩn nguyện : hôm nay chúng con đã mừng mầu nhiệm Đức Ki-tô Phục Sinh, xin cho chúng con thoát mọi điều tai ác, được Chúa cho nghỉ ngơi bình an, và thức dậy hân hoan ca tụng Chúa. Chúng con cầu xin nhờ Đức Ki-tô, Chúa chúng con.';

      const TRIDUUM_COMPLINE_ANTIPHON_BY_DOW: Record<number, string> = {
        4: 'Vì chúng ta, Đức Ki-tô đã vâng lời cho đến nỗi bằng lòng chịu chết.',
        5: 'Vì chúng ta, Đức Ki-tô đã vâng lời cho đến nỗi bằng lòng chịu chết, chết trên cây thập tự.',
        6: 'Vì chúng ta, Đức Ki-tô đã vâng lời cho đến nỗi bằng lòng chịu chết, chết trên cây thập tự. Chính vì thế, Thiên Chúa đã siêu tôn Người, và tặng ban danh hiệu trổi vượt trên muôn ngàn danh hiệu.',
      };

      const isTriduumEvening =
        effectiveSeason === 'TRIDUUM' || resolvedDay.season === 'TRIDUUM';
      const isNonSundaySolemnityOrOctaveCompline =
        (complineDayKey === '6' && todayDayOfWeek !== 6) ||
        (complineDayKey === '0' && todayDayOfWeek !== 0);

      const resolvedComplineSections: PdfHourSection[] = hymnFilteredSections.map((sec) => {
        const title = (sec.title ?? '').trim();

        // Filter Responsory: strip any Tam nhật Thánh text outside Triduum; use Triduum antiphon only in Triduum
        if (/^xướng\s*đáp\b/i.test(title)) {
          if (isTriduumEvening && TRIDUUM_COMPLINE_ANTIPHON_BY_DOW[todayDayOfWeek]) {
            return {
              ...sec,
              blocks: [
                {
                  type: 'antiphon',
                  role: 'ALL',
                  label: 'ĐC:',
                  text: TRIDUUM_COMPLINE_ANTIPHON_BY_DOW[todayDayOfWeek],
                },
              ],
            };
          }
          const cleanedRespBlocks = sec.blocks.filter((b) => {
            const txt = [b.text, b.leader, b.people, ...(b.lines ?? [])]
              .filter(Boolean)
              .join(' ');
            return !/tam\s+nhật\s+thánh|vì\s+chúng\s+ta,?\s*đức\s+ki-?tô\s+đã\s+vâng\s+lời/i.test(
              txt
            );
          });
          return { ...sec, blocks: cleanedRespBlocks };
        }

        // Select ONLY ONE concluding prayer on Saturday/Sunday/Solemnity/Octave Compline
        if (
          (complineDayKey === '6' || complineDayKey === '0') &&
          /^lời\s*nguyện\b/i.test(title)
        ) {
          const selectedPrayer = isNonSundaySolemnityOrOctaveCompline
            ? COMPLINE_PRAYER_NON_SUNDAY_SOLEMNITY
            : todayDayOfWeek === 6
              ? COMPLINE_PRAYER_SATURDAY_EVE
              : COMPLINE_PRAYER_SUNDAY_EVE;
          return {
            ...sec,
            blocks: [{ type: 'paragraph', text: selectedPrayer }],
          };
        }

        return sec;
      });

      const complineSourceLabel = formatComplineSourceLabel({
        resolvedDay,
        complineDayKey,
        todayDayOfWeek,
        dayName: dayEntry.dayName,
        lang: 'vi',
      });
      return finalize(
        resolvedComplineSections,
        `compline-d${complineDayKey}`,
        complineSourceLabel
      );
    }

    // 1.5 Authoritative Christmas, Christmas Octave (Dec 24–Jan 1), Holy Family,
    //     Mary Mother of God (Jan 1), and Epiphany (Jan 2–3) Proper Dispatch.
    //     (Skip when user explicitly chose Commemoration mode on Dec 29/31 so Step 2.5 appends the saint's Collect!)
    if (!isCommemorationOption) {
      const xmasProper = await resolveChristmasAndEpiphanyProper();
      if (xmasProper) {
        return finalize(xmasProper.sections, xmasProper.idPrefix, xmasProper.sourceLabel);
      }
    }

    // 2. Moveable Solemnities of the Lord / Mary / All Souls
    const solemnitySlug = SLUG_TO_SOLEMNITY[displayedSlug];
    if (solemnitySlug && !isSeasonalOption) {
      const solemnities = await loadSolemnities();
      const item = solemnities.items[solemnitySlug];
      const lookupHour =
        activeHour === 'EVENING_PRAYER_1' && !item?.hours[activeHour]
          ? 'EVENING_PRAYER_2'
          : activeHour;
      const rawSecs = item?.hours[lookupHour];
      if (item && rawSecs && rawSecs.length > 0) {
        const collect = item.hours.MORNING_PRAYER?.find((s) =>
          CLOSING_PRAYER_TITLE_RE.test((s.title ?? '').trim())
        );
        const secs = isMidday
          ? inheritMiddayPsalmsAndCollect({
              sections: normalizeSeasonalMiddaySections(rawSecs, activeHour, collect),
              activeHour,
              terceSections: item.hours.MIDDAY_TERCE,
              fallbackCollect: collect,
            })
          : rawSecs;
        return finalize(
          secs,
          `solemnity-${solemnitySlug}-${lookupHour}`,
          `${cleanKpvSourceLabel(item.title, displayedTitle)} — Các Giờ Kinh Phụng Vụ`
        );
      }
    }

    // 2.2 Moveable Memorial: BVM, Mother of the Church (Monday after Pentecost, EASTER+50).
    // Resolve directly before fixed-date Sanctorale lookup so it never collides with a fixed saint on that date (e.g., May 25 St. Mary Magdalene de' Pazzi).
    if (displayedSlug === 'mary-mother-of-the-church' && !isSeasonalOption) {
      const mom = SPECIAL_TRANSITION_LITURGY.MARY_MOTHER_OF_THE_CHURCH;
      const commons = await loadCommons();
      const bvmCommon = commons.items.DUC_MARIA;
      const lookupHour: LiturgicalHourType =
        activeHour === 'EVENING_PRAYER_1' && !bvmCommon?.hours[activeHour]
          ? 'EVENING_PRAYER_2'
          : activeHour;
      const rawBvmSecs = bvmCommon?.hours[activeHour] ?? bvmCommon?.hours[lookupHour] ?? [];
      const slicedBvm = extractSeasonalHourCycle(rawBvmSecs, 0);
      const bvmCommonSections = isMidday
        ? inheritMiddayPsalmsAndCollect({
            sections: normalizeSeasonalMiddaySections(slicedBvm, activeHour),
            activeHour,
            terceSections: bvmCommon?.hours.MIDDAY_TERCE,
          })
        : slicedBvm;
      const bvmMorningSections = extractSeasonalHourCycle(
        bvmCommon?.hours.MORNING_PRAYER ?? [],
        0
      );
      const psalterBase = await loadPsalterBaseHour(
        effectivePsalterWeek,
        dayOfWeek,
        activeHour,
        effectiveSeason
      );

      const composed = composeSaintHourWithPsalterPsalmody({
        activeHour,
        assemblyMode: 'MEMORIAL_FULL',
        commonSections: bvmCommonSections,
        commonMorningSections: bvmMorningSections,
        psalterSections: psalterBase.sections,
        properOverride: {
          collect: mom.collect,
          benedictusAntiphon: mom.benedictusAntiphon,
          magnificatAntiphon: mom.magnificatAntiphon,
        },
        saintTitle: mom.titleVi,
        saintIdPrefix: `moveable-mary-mother-of-the-church-${activeHour}`,
        season: effectiveSeason,
      });

      if (composed.length > 0) {
        return finalize(
          composed,
          `moveable-mary-mother-of-the-church-${activeHour}`,
          `${mom.titleVi} (${bvmCommon?.title ?? 'Phần Chung Đức Maria'} · Ca vịnh ${psalterBase.label}) — Các Giờ Kinh Phụng Vụ`
        );
      }
    }

    // 2.5 Commemoration Mode (Lent weekdays & Late Advent Dec 17-24):
    // Keep 100% of the Seasonal Weekday hour intact, and ONLY append the Saint's Collect
    // (plus Reading II / Responsory II in Office of Readings if available).
    const computedAssemblyMode = resolveLiturgicalAssemblyMode({
      activeHour,
      season: effectiveSeason,
      month,
      day,
      rankCode: displayedRankCode,
      celebrationSlug: displayedSlug,
      isSeasonalOption,
      isCommemoration: isCommemorationOption,
    });

    if (isCommemorationOption || computedAssemblyMode === 'MEMORIAL_COMMEMORATION') {
      const seasonalResolved = await resolveSeasonalEntrySections();
      let baseSections: PdfHourSection[] = seasonalResolved?.sections ?? [];
      let basePrefix = seasonalResolved?.idPrefix ?? `comm-season-${effectiveDateISO}-${activeHour}`;
      let baseLabel = seasonalResolved?.sourceLabel ?? '';

      if (baseSections.length === 0) {
        const psalterBase = await loadPsalterBaseHour(
          effectivePsalterWeek,
          dayOfWeek,
          activeHour,
          effectiveSeason
        );
        baseSections = psalterBase.sections;
        basePrefix = `comm-psalter-w${effectivePsalterWeek}-d${dayOfWeek}-${activeHour}`;
        baseLabel = `${psalterBase.label} — Các Giờ Kinh Phụng Vụ`;
      }

      if (baseSections.length > 0) {
        const saintTitle = commemorationTitle || displayedTitle || 'Vị Thánh';
        const saintSlug = commemorationSlug || displayedSlug;

        let commCollect: PdfHourSection | null = null;
        let commReading2: PdfHourSection | null = null;
        let commResponsory2: PdfHourSection | null = null;

        // Try exact Sanctorale KPV entry for this date & saint
        const index = await loadKpvIndex();
        const mmKey = String(lookupMonth).padStart(2, '0');
        let matchedEntry: KpvSanctoraleEntry | undefined;
        if (index.sanctoraleMonths[mmKey]?.dates[lookupMmdd]?.length) {
          const monthData = await loadSanctoraleMonth(lookupMonth);
          const candidates = monthData.entriesByDate[lookupMmdd] ?? [];
          const picked = pickBestSanctoraleCandidate(candidates, saintTitle, saintSlug);
          // Only accept Sanctorale entry if it actually matches this saint (avoid grabbing an unrelated Roman saint on a Vincentian Blessed's date!)
          if (picked) {
            const targetTokens = normalizeDiacritics(`${saintTitle} ${saintSlug}`)
              .split(/[^a-z0-9]+/)
              .filter(
                (tok) =>
                  tok.length >= 3 &&
                  !['thanh', 'chan', 'phuoc', 'le', 'linh', 'muc', 'giam', 'tu', 'dao', 'trinh', 'nu', 'saint', 'blessed'].includes(tok)
              );
            const normPicked = normalizeDiacritics(picked.title);
            const hasTokenOverlap =
              targetTokens.length === 0 || targetTokens.some((tok) => normPicked.includes(tok));
            if (hasTokenOverlap) {
              matchedEntry = picked;
            }
          }
        }

        if (matchedEntry) {
          const propSecs = Array.isArray(matchedEntry.properSections)
            ? matchedEntry.properSections
            : [];
          commCollect =
            propSecs.find((s) => CLOSING_PRAYER_TITLE_RE.test((s?.title ?? '').trim())) ??
            matchedEntry.hours?.MORNING_PRAYER?.find((s) =>
              CLOSING_PRAYER_TITLE_RE.test((s?.title ?? '').trim())
            ) ??
            null;

          if (activeHour === 'OFFICE_OF_READINGS') {
            const oorSecs = matchedEntry.hours?.OFFICE_OF_READINGS ?? [];
            commReading2 =
              oorSecs.find((s) => READING_2_SECTION_TITLE_RE.test((s?.title ?? '').trim())) ??
              propSecs.find((s) => READING_2_SECTION_TITLE_RE.test((s?.title ?? '').trim())) ??
              null;
            commResponsory2 =
              oorSecs.find((s) => RESPONSORY_2_SECTION_TITLE_RE.test((s?.title ?? '').trim())) ??
              propSecs.find((s) => RESPONSORY_2_SECTION_TITLE_RE.test((s?.title ?? '').trim())) ??
              null;
          }
        }

        // Fallback Collect from Common of Saints if Saint isn't in Roman Sanctorale PDF
        if (!commCollect) {
          const inferredCommon =
            resolveCommonSlugFromRef(matchedEntry?.commonRef || matchedEntry?.rankNote) ??
            inferCommonSlugForCelebration({
              title: saintTitle,
              slug: saintSlug,
              color: resolvedDay.primaryCelebration.color,
            });
          if (inferredCommon) {
            const commons = await loadCommons();
            const commonItem = commons.items[inferredCommon];
            const commonMorning = extractSeasonalHourCycle(
              commonItem?.hours?.MORNING_PRAYER ?? [],
              0
            );
            commCollect = extractCleanCommonCollect(
              commonMorning,
              saintTitle,
              `comm-${saintSlug}`,
              effectiveSeason
            );
          }
        }

        const withCommemoration = appendCommemorationToSeasonalHour({
          seasonalSections: baseSections,
          activeHour,
          saintTitle,
          commemorationCollect: commCollect,
          commemorationReading2: commReading2,
          commemorationResponsory2: commResponsory2,
        });

        return finalize(
          withCommemoration,
          `${basePrefix}-comm-${saintSlug}`,
          `${baseLabel.replace(/\s*—\s*Các Giờ Kinh Phụng Vụ$/, '')} · Kỷ niệm ${saintTitle} — Các Giờ Kinh Phụng Vụ`
        );
      }
    }

    // 3. Seasonal Proper Hours (Advent I–IV Sundays & Weekdays, Dec 17–24 O-Antiphons, Christmas, Holy Family, Epiphany, Baptism, Ash Wednesday, Lent I–V, Holy Week, Easter I–VII)
    if (
      isSeasonalOption ||
      displayedSlug === 'seasonal-default' ||
      displayedRankCode === 'SUNDAY_ADVENT_LENT_EASTER' ||
      displayedRankCode === 'TRIDUUM' ||
      displayedRankCode === 'ASH_WEDNESDAY' ||
      displayedRankCode === 'ASH_WEDNESDAY_HOLY_WEEK' ||
      displayedRankCode === 'HOLY_WEEK' ||
      displayedRankCode === 'EASTER_OCTAVE' ||
      displayedRankCode === 'SOLEMNITY_LORD' ||
      displayedSlug === 'ash-wednesday' ||
      displayedSlug === 'holy-family' ||
      displayedSlug === 'epiphany' ||
      displayedSlug === 'epiphany-of-the-lord' ||
      displayedSlug === 'baptism-of-the-lord' ||
      displayedSlug === 'christmas-day' ||
      displayedSlug === 'nativity-of-the-lord'
    ) {
      const seasonalResolved = await resolveSeasonalEntrySections();
      if (seasonalResolved) {
        return finalize(
          seasonalResolved.sections,
          seasonalResolved.idPrefix,
          seasonalResolved.sourceLabel
        );
      }
    }

    const resolveSolemnityMiddaySections = async (params: {
      effectiveSaintMode: 'SOLEMNITY' | 'FEAST_LORD' | 'FEAST_SAINT' | 'MEMORIAL_FULL';
      commons: KpvCollectionData | null;
      commonSlug: string | null;
      slicedCommon: PdfHourSection[];
      terceSections?: PdfHourSection[];
    }): Promise<{
      commonSections: PdfHourSection[];
      solemnityMiddayFallbackSections: PdfHourSection[];
    }> => {
      const { effectiveSaintMode, commons, commonSlug, slicedCommon, terceSections } = params;
      const isSolemnitySextOrNone =
        (effectiveSaintMode === 'SOLEMNITY' || effectiveSaintMode === 'FEAST_LORD') &&
        (activeHour === 'MIDDAY_SEXT' || activeHour === 'MIDDAY_NONE');

      if (!isMidday) {
        return { commonSections: slicedCommon, solemnityMiddayFallbackSections: [] };
      }

      const normalizedCommon = normalizeSeasonalMiddaySections(slicedCommon, activeHour);
      const hasPsalmody = normalizedCommon.some((s) =>
        PSALM_TITLE_RE.test((s?.title ?? '').trim())
      );

      if (isSolemnitySextOrNone && (normalizedCommon.length < 2 || !hasPsalmody)) {
        const resolvedCommons = commons ?? (await loadCommons());
        const ducMariaMidday = extractSeasonalHourCycle(
          resolvedCommons.items.DUC_MARIA?.hours?.[activeHour] ?? [],
          0
        );
        const gradualPsalms = ducMariaMidday.filter((s) =>
          PSALM_TITLE_RE.test((s?.title ?? '').trim())
        );

        let solemnityMiddayFallbackSections: PdfHourSection[] = [];
        let fallbackPsalms: PdfHourSection[] = gradualPsalms;

        if (gradualPsalms.length > 0) {
          if (commonSlug === 'DUC_MARIA' || normalizedCommon.length >= 2) {
            solemnityMiddayFallbackSections = ducMariaMidday;
          } else {
            const sundayW1 = await loadPsalterBaseHour(1, 0, activeHour, effectiveSeason);
            const sunSecs = sundayW1.sections;
            if (sunSecs.length > 0) {
              const firstPsalmIdx = sunSecs.findIndex((s) =>
                PSALM_TITLE_RE.test((s?.title ?? '').trim())
              );
              const lastPsalmIdx = sunSecs.reduce(
                (acc, s, idx) => (PSALM_TITLE_RE.test((s?.title ?? '').trim()) ? idx : acc),
                -1
              );
              if (firstPsalmIdx >= 0 && lastPsalmIdx >= firstPsalmIdx) {
                solemnityMiddayFallbackSections = [
                  ...sunSecs.slice(0, firstPsalmIdx),
                  ...gradualPsalms,
                  ...sunSecs.slice(lastPsalmIdx + 1),
                ];
              } else {
                solemnityMiddayFallbackSections = ducMariaMidday;
              }
            } else {
              solemnityMiddayFallbackSections = ducMariaMidday;
            }
          }
        } else {
          const sundayW1 = await loadPsalterBaseHour(1, 0, activeHour, effectiveSeason);
          solemnityMiddayFallbackSections = sundayW1.sections;
          fallbackPsalms = sundayW1.sections.filter((s) =>
            PSALM_TITLE_RE.test((s?.title ?? '').trim())
          );
        }

        if (normalizedCommon.length >= 2) {
          const enrichedCommon = inheritMiddayPsalmsAndCollect({
            sections: normalizedCommon,
            activeHour,
            terceSections: fallbackPsalms,
          });
          return {
            commonSections: enrichedCommon,
            solemnityMiddayFallbackSections,
          };
        }

        return {
          commonSections: normalizedCommon,
          solemnityMiddayFallbackSections,
        };
      }

      const enriched = inheritMiddayPsalmsAndCollect({
        sections: normalizedCommon,
        activeHour,
        terceSections,
      });
      return { commonSections: enriched, solemnityMiddayFallbackSections: [] };
    };

    // 4. Sanctorale (12 months of fixed feasts/memorials in PDF, e.g. 12-03 St. Francis Xavier, 12-08 Immaculate Conception, 09-27 St. Vincent de Paul)
    if (!isSeasonalOption) {
      const index = await loadKpvIndex();
      const mmKey = String(lookupMonth).padStart(2, '0');
      const hasSanctoraleDate = Boolean(index.sanctoraleMonths[mmKey]?.dates[lookupMmdd]?.length);

      if (hasSanctoraleDate) {
        const monthData = await loadSanctoraleMonth(lookupMonth);
        const candidates = monthData.entriesByDate[lookupMmdd] ?? [];
        const pickedEntry = pickBestSanctoraleCandidate(candidates, displayedTitle, displayedSlug);

        // Verify token overlap so a Vincentian Proper Blessed sharing a date with a General Roman saint
        // (e.g., a Vincentian Blessed vs a different Roman saint) never grabs the wrong Roman entry.
        // Note: Some solemnities in the extracted KPV PDF carry a generic rank heading as `title`
        // (e.g., 12-08 'Lễ trọng'); if the PDF entry has no specific name tokens, accept it.
        let entry: KpvSanctoraleEntry | undefined;
        if (pickedEntry) {
          const genericStopwords = new Set([
            'thanh',
            'chan',
            'phuoc',
            'le',
            'linh',
            'muc',
            'giam',
            'tu',
            'dao',
            'trinh',
            'nu',
            'saint',
            'blessed',
            'nho',
            'kinh',
            'trong',
            'buoc',
            'cac',
            'ngay',
            'thang',
          ]);
          const extractNameTokens = (raw: string): string[] =>
            normalizeDiacritics(raw)
              .split(/[^a-z0-9]+/)
              .filter((tok) => tok.length >= 3 && !genericStopwords.has(tok));

          const targetTokens = extractNameTokens(`${displayedTitle ?? ''} ${displayedSlug ?? ''}`);
          const pickedTokens = extractNameTokens(pickedEntry.title ?? '');
          const normPicked = normalizeDiacritics(pickedEntry.title ?? '');
          const hasTokenOverlap =
            targetTokens.length === 0 ||
            pickedTokens.length === 0 ||
            targetTokens.some((tok) => normPicked.includes(tok));
          if (hasTokenOverlap) {
            entry = pickedEntry;
          }
        }

        if (entry) {
          const lookupHour: LiturgicalHourType =
            activeHour === 'EVENING_PRAYER_1' && !entry.hours[activeHour]
              ? 'EVENING_PRAYER_2'
              : activeHour;
          const displayEntryName = cleanKpvSourceLabel(entry.title, displayedTitle);

          // Full proper feast in PDF (Solemnities & Feasts like 01-01, 03-19, 08-15, 11-01, 11-24, 12-08)
          // Guard against stub feast hours (e.g. St. Andrew 11-30 MP/EP2 which only contain antiphon stubs
          // referencing "Ca vịnh tuần I Chúa nhật" / "Ca vịnh lấy Phần Chung") so they fall through to
          // full Common-of-Saints assembly with proper antiphons.
          const directSecs = entry.hours?.[lookupHour];
          const isCompleteDirectHour = (() => {
            if (!Array.isArray(directSecs) || directSecs.length < 2) return false;
            if (
              lookupHour === 'MORNING_PRAYER' ||
              lookupHour === 'EVENING_PRAYER_1' ||
              lookupHour === 'EVENING_PRAYER_2'
            ) {
              const hasStubRef = directSecs.some((sec) => {
                const t = (sec?.title ?? '').trim();
                const firstTxt = (sec?.blocks?.[0]?.text ?? '').trim();
                return (
                  /^Ca\s+vịnh\s+(?:tuần\s+I|lấy\s+Phần\s+Chung)/i.test(t) ||
                  /^Ca\s+vịnh\s+(?:tuần\s+I|lấy\s+Phần\s+Chung)/i.test(firstTxt)
                );
              });
              if (hasStubRef) return false;
              const hasReading = directSecs.some((s) =>
                /^lời\s*chúa\b/i.test((s?.title ?? '').trim())
              );
              const hasIntercessions = directSecs.some((s) =>
                /^lời\s*cầu\b/i.test((s?.title ?? '').trim())
              );
              if (directSecs.length < 4 && !hasReading && !hasIntercessions) {
                return false;
              }
            }
            return true;
          })();
          if (Array.isArray(directSecs) && isCompleteDirectHour) {
            const entryProperSections = Array.isArray(entry.properSections) ? entry.properSections : [];
            const collect =
              entryProperSections.find((s) => CLOSING_PRAYER_TITLE_RE.test((s?.title ?? '').trim())) ??
              entry.hours?.MORNING_PRAYER?.find((s) =>
                CLOSING_PRAYER_TITLE_RE.test((s?.title ?? '').trim())
              );
            const enrichedDirect = isMidday
              ? inheritMiddayPsalmsAndCollect({
                  sections: normalizeSeasonalMiddaySections(directSecs, activeHour, collect),
                  activeHour,
                  terceSections: entry.hours?.MIDDAY_TERCE,
                  fallbackCollect: collect,
                })
              : directSecs;
            return finalize(
              enrichedDirect,
              `sanc-${entry.id}-${lookupHour}`,
              `${displayEntryName} (${entry.day}/${entry.month}) — Các Giờ Kinh Phụng Vụ`
            );
          }

          // Assemble Solemnity, Feast, or Memorial using the canonical GILH matrix:
          // - Non-psalmody parts (Giáo đầu, Thánh thi, Bài đọc ngắn, Xướng đáp, Điệp ca Tin Mừng, Lời cầu, Lời nguyện):
          //   Proper -> 100% synchronized from matched Common of Saints (NEVER mixed with Advent/Seasonal Weekday!)
          // - Ca vịnh (Psalmody): Weekday 4-Week Psalter for MEMORIAL_FULL (and FEAST_SAINT Midday);
          //   Proper / Common / Sunday W1 / Gradual psalmody for SOLEMNITY, FEAST_LORD, and FEAST_SAINT (non-Midday).
          const effectiveSaintMode =
            computedAssemblyMode === 'SOLEMNITY' ||
            computedAssemblyMode === 'FEAST_LORD' ||
            computedAssemblyMode === 'FEAST_SAINT' ||
            computedAssemblyMode === 'MEMORIAL_FULL'
              ? computedAssemblyMode
              : 'MEMORIAL_FULL';

          // Strong-season Memorial rubric (Advent & Christmas Time): Midday Hours (Terce/Sext/None)
          // follow the seasonal weekday (reading, responsory, and seasonal collect) rather than Common of Saints.
          if (
            isMidday &&
            effectiveSaintMode === 'MEMORIAL_FULL' &&
            (effectiveSeason === 'ADVENT' || effectiveSeason === 'CHRISTMAS')
          ) {
            const seasonalMidday = await resolveSeasonalEntrySections();
            if (seasonalMidday) {
              return finalize(
                seasonalMidday.sections,
                seasonalMidday.idPrefix,
                seasonalMidday.sourceLabel
              );
            }
          }

          const commonSlug =
            resolveCommonSlugFromRef(entry.commonRef || entry.rankNote) ??
            resolveCommonSlugFromRef(entry.title) ??
            inferCommonSlugForCelebration({
              title: displayedTitle || entry.title,
              slug: displayedSlug,
              color: resolvedDay.primaryCelebration.color,
            });

          let commonSections: PdfHourSection[] = [];
          let commonMorningSections: PdfHourSection[] = [];
          let commonLabel = '';
          let solemnityMiddayFallbackSections: PdfHourSection[] = [];
          let loadedCommons: KpvCollectionData | null = null;
          let commonTerceSections: PdfHourSection[] | undefined;

          if (commonSlug) {
            loadedCommons = await loadCommons();
            const commonItem = loadedCommons.items[commonSlug];
            if (commonItem) {
              commonLabel = commonItem.title;
              const rawCommonSecs =
                commonItem.hours[activeHour] ?? commonItem.hours[lookupHour] ?? [];
              commonSections = extractSeasonalHourCycle(rawCommonSecs, 0);
              commonTerceSections = commonItem.hours.MIDDAY_TERCE;
              commonMorningSections = extractSeasonalHourCycle(
                commonItem.hours.MORNING_PRAYER ?? [],
                0
              );
            }
          }

          if (isMidday) {
            const middayResolved = await resolveSolemnityMiddaySections({
              effectiveSaintMode,
              commons: loadedCommons,
              commonSlug: commonSlug ?? null,
              slicedCommon: commonSections,
              terceSections: commonTerceSections,
            });
            commonSections = middayResolved.commonSections;
            solemnityMiddayFallbackSections = middayResolved.solemnityMiddayFallbackSections;
          }

          const psalterBase = await loadPsalterBaseHour(
            effectivePsalterWeek,
            dayOfWeek,
            activeHour,
            effectiveSeason
          );

          const composed = composeSaintHourWithPsalterPsalmody({
            activeHour,
            assemblyMode: effectiveSaintMode,
            commonSections,
            commonMorningSections,
            psalterSections: psalterBase.sections,
            solemnityMiddayFallbackSections,
            sanctoraleEntry: entry,
            saintTitle: displayEntryName,
            saintIdPrefix: `sanc-${entry.id}-${lookupHour}`,
            season: effectiveSeason,
            dateISO: effectiveDateISO,
          });

          if (composed.length > 0) {
            const labelParts: string[] = [];
            if (commonLabel) labelParts.push(commonLabel);
            if (
              effectiveSaintMode === 'FEAST_SAINT' &&
              activeHour === 'MORNING_PRAYER'
            ) {
              labelParts.push('Ca vịnh Chúa Nhật Tuần I');
            } else if (
              (effectiveSaintMode === 'MEMORIAL_FULL' ||
                (effectiveSaintMode === 'FEAST_SAINT' && isMidday)) &&
              psalterBase.label
            ) {
              labelParts.push(`Ca vịnh ${psalterBase.label}`);
            }
            const sourceSuffix = labelParts.length > 0 ? ` (${labelParts.join(' · ')})` : '';
            return finalize(
              composed,
              `sanc-assembled-${entry.id}-${lookupHour}`,
              `${displayEntryName}${sourceSuffix} — Các Giờ Kinh Phụng Vụ`
            );
          }
        }
      }

      // 4b. Vincentian Proper Solemnities, Feasts & Memorials (and Moveable Memorials like Mary Mother of the Church)
      // not in General Roman Sanctorale PDF:
      // Assemble cleanly via the same canonical GILH matrix:
      // - Non-psalmody parts 100% from matched Common of Saints (+ Proper overrides for Mary Mother of the Church or CMS)
      // - Ca vịnh from Weekday 4-Week Psalter (for Memorials & Saint Feasts) or Common Sunday W1 (for Solemnities).
      if (displayedSlug !== 'seasonal-default') {
        const effectiveSaintMode =
          computedAssemblyMode === 'SOLEMNITY' ||
          computedAssemblyMode === 'FEAST_LORD' ||
          computedAssemblyMode === 'FEAST_SAINT' ||
          computedAssemblyMode === 'MEMORIAL_FULL'
            ? computedAssemblyMode
            : 'MEMORIAL_FULL';

        if (
          isMidday &&
          effectiveSaintMode === 'MEMORIAL_FULL' &&
          (effectiveSeason === 'ADVENT' || effectiveSeason === 'CHRISTMAS')
        ) {
          const seasonalMidday = await resolveSeasonalEntrySections();
          if (seasonalMidday) {
            return finalize(
              seasonalMidday.sections,
              seasonalMidday.idPrefix,
              seasonalMidday.sourceLabel
            );
          }
        }

        const inferredCommon = inferCommonSlugForCelebration({
          title: displayedTitle,
          slug: displayedSlug,
          color: resolvedDay.primaryCelebration.color,
        });

        let commonSections: PdfHourSection[] = [];
        let commonMorningSections: PdfHourSection[] = [];
        let commonLabel = '';
        let solemnityMiddayFallbackSections: PdfHourSection[] = [];
        let loadedCommons: KpvCollectionData | null = null;
        let commonTerceSections: PdfHourSection[] | undefined;

        if (inferredCommon) {
          loadedCommons = await loadCommons();
          const commonItem = loadedCommons.items[inferredCommon];
          const lookupHour: LiturgicalHourType =
            activeHour === 'EVENING_PRAYER_1' && !commonItem?.hours[activeHour]
              ? 'EVENING_PRAYER_2'
              : activeHour;
          if (commonItem) {
            commonLabel = commonItem.title;
            const rawCommonSecs =
              commonItem.hours[activeHour] ?? commonItem.hours[lookupHour] ?? [];
            commonSections = extractSeasonalHourCycle(rawCommonSecs, 0);
            commonTerceSections = commonItem.hours.MIDDAY_TERCE;
            commonMorningSections = extractSeasonalHourCycle(
              commonItem.hours.MORNING_PRAYER ?? [],
              0
            );
          }
        }

        if (isMidday) {
          const middayResolved = await resolveSolemnityMiddaySections({
            effectiveSaintMode,
            commons: loadedCommons,
            commonSlug: inferredCommon ?? null,
            slicedCommon: commonSections,
            terceSections: commonTerceSections,
          });
          commonSections = middayResolved.commonSections;
          solemnityMiddayFallbackSections = middayResolved.solemnityMiddayFallbackSections;
        }

        const psalterBase = await loadPsalterBaseHour(
          effectivePsalterWeek,
          dayOfWeek,
          activeHour,
          effectiveSeason
        );

        const mom =
          displayedSlug === 'mary-mother-of-the-church'
            ? SPECIAL_TRANSITION_LITURGY.MARY_MOTHER_OF_THE_CHURCH
            : null;

        const composed = composeSaintHourWithPsalterPsalmody({
          activeHour,
          assemblyMode: effectiveSaintMode,
          commonSections,
          commonMorningSections,
          psalterSections: psalterBase.sections,
          solemnityMiddayFallbackSections,
          properOverride: mom
            ? {
                collect: mom.collect,
                benedictusAntiphon: mom.benedictusAntiphon,
                magnificatAntiphon: mom.magnificatAntiphon,
              }
            : null,
          saintTitle: displayedTitle ?? displayedSlug,
          saintIdPrefix: `vf-${displayedSlug}-${activeHour}`,
          season: effectiveSeason,
          dateISO: effectiveDateISO,
        });

        if (composed.length > 0) {
          const labelParts: string[] = [];
          if (commonLabel) labelParts.push(commonLabel);
          if (
            effectiveSaintMode === 'FEAST_SAINT' &&
            activeHour === 'MORNING_PRAYER'
          ) {
            labelParts.push('Ca vịnh Chúa Nhật Tuần I');
          } else if (
            (effectiveSaintMode === 'MEMORIAL_FULL' ||
              (effectiveSaintMode === 'FEAST_SAINT' && isMidday)) &&
            psalterBase.label
          ) {
            labelParts.push(`Ca vịnh ${psalterBase.label}`);
          }
          const sourceSuffix = labelParts.length > 0 ? ` (${labelParts.join(' · ')})` : '';
          return finalize(
            composed,
            `vf-assembled-${inferredCommon ?? 'common'}-${displayedSlug}-${activeHour}`,
            `${displayedTitle ?? displayedSlug}${sourceSuffix} — Các Giờ Kinh Phụng Vụ`
          );
        }
      }
    }

    // 5. Default: Exact 4-Week Psalter verbatim for the current Psalter Week & day of week
    const psalterBase = await loadPsalterBaseHour(
      effectivePsalterWeek,
      dayOfWeek,
      activeHour,
      effectiveSeason
    );
    if (psalterBase.sections.length === 0) return null;

    return finalize(
      psalterBase.sections,
      `psalter-w${effectivePsalterWeek}-d${activeHour === 'EVENING_PRAYER_1' ? '0' : String(dayOfWeek)}-${activeHour}`,
      `${psalterBase.label} — Các Giờ Kinh Phụng Vụ`
    );
  } catch (err) {
    console.warn('[KPV Book Loader] Fallback to CMS bundle:', err);
    return null;
  }
}

// ============================================================================
// ENGLISH LITURGY OF THE HOURS LOADER & ASSEMBLER (/data/kpv-book-en/)
// ============================================================================

export const KPV_EN_SUPPORTED_HOURS: ReadonlySet<LiturgicalHourType> = new Set<LiturgicalHourType>([
  'EVENING_PRAYER_1',
  'OFFICE_OF_READINGS',
  'MORNING_PRAYER',
  'MIDDAY_TERCE',
  'MIDDAY_SEXT',
  'MIDDAY_NONE',
  'EVENING_PRAYER_2',
  'NIGHT_PRAYER',
]);

export function isEnglishKpvSupportedHour(hour: LiturgicalHourType): boolean {
  return KPV_EN_SUPPORTED_HOURS.has(hour);
}

/**
 * Canonical Grail / ICEL English psalms used in Office of Readings that are not present
 * in the 4-week daytime/morning/evening Psalter files (`psalter-w1..w4.json`).
 */
const EN_OOR_PSALM_FALLBACKS: Record<string, StructuredLiturgyBlock[]> = {
  '2': [
    {
      type: 'verse',
      role: 'CHOIR_1',
      stanza: 1,
      lines: [
        'Why this tumult among nations,',
        'among peoples this useless murmuring?',
        'They arise, the kings of the earth,',
        'princes plot against the Lord and his Anointed.',
        '“Come, let us break their fetters,',
        'come, let us cast off their yoke.”',
      ],
    },
    {
      type: 'verse',
      role: 'CHOIR_2',
      stanza: 2,
      lines: [
        'He who sits in the heavens laughs;',
        'the Lord is laughing them to scorn.',
        'Then he will speak in his anger,',
        'his rage will strike them with terror.',
        '“It is I who have set up my king',
        'on Zion, my holy mountain.”',
      ],
    },
    {
      type: 'verse',
      role: 'CHOIR_1',
      stanza: 3,
      lines: [
        'I will announce the decree of the Lord:',
        'The Lord said to me: “You are my Son.',
        'It is I who have begotten you this day.',
        'Ask and I shall bequeath you the nations,',
        'put the ends of the earth in your possession.',
        'With a rod of iron you will break them,',
        'shatter them like a potter’s jar.”',
      ],
    },
    {
      type: 'verse',
      role: 'CHOIR_2',
      stanza: 4,
      lines: [
        'Now, O kings, understand,',
        'take warning, rulers of the earth;',
        'serve the Lord with awe',
        'and trembling, pay him your homage',
        'lest he be angry and you perish;',
        'for suddenly his anger will blaze.',
        'Blessed are they who put their trust in God.',
      ],
    },
  ],
};

const EN_OOR_SLUG_ALIASES: Record<string, string> = {
  'advent-sunday-4': 'advent-sunday-4',
  'fourth-sunday-of-advent': 'advent-sunday-4',
  'sunday-4-advent': 'advent-sunday-4',
  'st-stephen': 'saint-stephen',
  'stephen-first-martyr': 'saint-stephen',
  'saint-stephen': 'saint-stephen',
  'holy-family': 'holy-family',
  'feast-of-the-holy-family': 'holy-family',
  'the-holy-family': 'holy-family',
  'holy-innocents': 'holy-innocents',
  'the-holy-innocents': 'holy-innocents',
  'feast-of-the-holy-innocents': 'holy-innocents',
  christmas: 'nativity-of-the-lord',
  'christmas-day': 'nativity-of-the-lord',
  'nativity-of-the-lord': 'nativity-of-the-lord',
  'mary-mother-of-god': 'mary-mother-of-god',
  'solemnity-of-mary-mother-of-god': 'mary-mother-of-god',
  'sts-basil-gregory': 'basil-and-gregory',
  'basil-and-gregory': 'basil-and-gregory',
  'saints-basil-and-gregory': 'basil-and-gregory',
  'elizabeth-ann-seton': 'elizabeth-ann-seton',
  'st-elizabeth-ann-seton': 'elizabeth-ann-seton',
  'saint-elizabeth-ann-seton': 'elizabeth-ann-seton',
  epiphany: 'epiphany-of-the-lord',
  'epiphany-of-the-lord': 'epiphany-of-the-lord',
  'solemnity-of-the-epiphany': 'epiphany-of-the-lord',
  'baptism-of-the-lord': 'baptism-of-the-lord',
  'feast-of-the-baptism-of-the-lord': 'baptism-of-the-lord',
};

function isEnDoxologyLikeBlock(blk: StructuredLiturgyBlock): boolean {
  if (blk.type === 'doxology') return true;
  const combined = [blk.text, blk.leader, blk.people, ...(blk.lines ?? [])]
    .filter(Boolean)
    .join(' ');
  return /Glory\s+(?:be\s+)?to\s+the\s+Father/i.test(combined);
}

function findEnglishPsalmVersesByRef(
  psalmRef: string,
  psalterWeeks: KpvPsalterWeekData[],
  ordinaryRites: KpvEnOrdinaryRitesData | null,
  oorPsalmTexts?: Record<string, string[] | string[][]>
): StructuredLiturgyBlock[] {
  const rawOorPsalm = oorPsalmTexts?.[psalmRef];
  if (Array.isArray(rawOorPsalm) && rawOorPsalm.length > 0) {
    if (Array.isArray(rawOorPsalm[0])) {
      const stanzas = (rawOorPsalm as string[][])
        .map((stanza) =>
          Array.isArray(stanza) ? stanza.map((l) => String(l).trim()).filter(Boolean) : []
        )
        .filter((stanza) => stanza.length > 0);
      if (stanzas.length > 0) {
        return stanzas.map((stanzaLines, idx) => ({
          type: 'verse' as const,
          role: 'ALL' as const,
          stanza: idx + 1,
          lines: stanzaLines,
        }));
      }
    } else {
      const flatLines = (rawOorPsalm as string[]).map((s) => String(s).trim()).filter(Boolean);
      if (flatLines.some((s) => /\r?\n/.test(s))) {
        return flatLines.map((stanzaStr, idx) => ({
          type: 'verse' as const,
          role: 'ALL' as const,
          stanza: idx + 1,
          lines: stanzaStr
            .split(/\r?\n/)
            .map((l) => l.trim())
            .filter(Boolean),
        }));
      }
      if (flatLines.length > 0) {
        return [
          {
            type: 'verse' as const,
            role: 'ALL' as const,
            stanza: 1,
            lines: flatLines,
          },
        ];
      }
    }
  }

  const numMatch = psalmRef.match(/\bPsalm\s+(\d+[A-B]?)\b/i);
  const psalmNum = numMatch?.[1]?.toUpperCase() ?? '';
  if (!psalmNum) return [];

  const exactRe = new RegExp(`\\bPsalm\\s+${psalmNum}(?:\\s*$|\\s*\\()`, 'i');
  const letterARe = /^[0-9]+$/.test(psalmNum)
    ? new RegExp(`\\bPsalm\\s+${psalmNum}A\\b`, 'i')
    : null;
  const prefixRe = new RegExp(`\\bPsalm\\s+${psalmNum}(?:\\b|:|[A-B]\\b)`, 'i');

  const extractCleanVerses = (blocks: StructuredLiturgyBlock[]): StructuredLiturgyBlock[] =>
    blocks
      .filter((b) => {
        if (b.type === 'antiphon' || b.type === 'doxology') return false;
        if (isEnDoxologyLikeBlock(b)) return false;
        if (b.type === 'rubric') {
          const t = (b.text ?? '').trim();
          if (/Repeat\s+Invitatory\s+Antiphon/i.test(t) || /^Ant(?:iphon)?\.?/i.test(t)) {
            return false;
          }
          // Preserve poetic subtitle rubrics only if meaningful; skip generic psalmody rubrics
          return false;
        }
        return b.type === 'verse';
      })
      .map((b) => ({
        ...b,
        ...(Array.isArray(b.lines) ? { lines: [...b.lines] } : {}),
      }));

  const partMatch = psalmRef.match(/\(\s*Part\s+(I{1,3})\s*\)/i);
  const requestedPart = partMatch?.[1]?.toUpperCase() as 'I' | 'II' | 'III' | undefined;

  const slicePsalmPartIfNeeded = (verses: StructuredLiturgyBlock[]): StructuredLiturgyBlock[] => {
    if (!requestedPart || verses.length < 4) return verses;
    // Canonical liturgical split for Psalm 33: Part I = vv. 1–11 (through "from age to age"),
    // Part II = vv. 12–22 (starting at "They are happy, whose God is the Lord").
    if (psalmNum === '33') {
      const splitIdx = verses.findIndex((b) =>
        (b.lines ?? []).some((ln) => /They are happy,\s*whose God is the Lord/i.test(ln))
      );
      if (splitIdx > 0) {
        return requestedPart === 'I'
          ? verses.slice(0, splitIdx)
          : requestedPart === 'II'
            ? verses.slice(splitIdx)
            : verses;
      }
    }
    const mid = Math.ceil(verses.length / 2);
    if (requestedPart === 'I') return verses.slice(0, mid);
    if (requestedPart === 'II') return verses.slice(mid);
    return verses;
  };

  let letterACandidate: StructuredLiturgyBlock[] | null = null;
  let partialCandidate: StructuredLiturgyBlock[] | null = null;
  for (const weekData of psalterWeeks) {
    for (const dayEntry of Object.values(weekData.days ?? {})) {
      for (const hourSecs of Object.values(dayEntry.hours ?? {})) {
        if (!Array.isArray(hourSecs)) continue;
        for (const sec of hourSecs) {
          const title = (sec.title ?? '').trim();
          if (exactRe.test(title)) {
            const verses = extractCleanVerses(sec.blocks ?? []);
            if (verses.length > 0) return slicePsalmPartIfNeeded(verses);
          } else if (letterARe && !letterACandidate && letterARe.test(title)) {
            const verses = extractCleanVerses(sec.blocks ?? []);
            if (verses.length > 0) letterACandidate = verses;
          } else if (!partialCandidate && prefixRe.test(title)) {
            const verses = extractCleanVerses(sec.blocks ?? []);
            if (verses.length > 0) partialCandidate = verses;
          }
        }
      }
    }
  }

  if (letterACandidate && letterACandidate.length > 0) {
    return slicePsalmPartIfNeeded(letterACandidate);
  }

  if (partialCandidate && partialCandidate.length > 0) {
    return slicePsalmPartIfNeeded(partialCandidate);
  }

  if (psalmNum === '24' && ordinaryRites?.invitatoryPsalms?.PSALM_24?.blocks?.length) {
    const verses = extractCleanVerses(ordinaryRites.invitatoryPsalms.PSALM_24.blocks);
    if (verses.length > 0) return slicePsalmPartIfNeeded(verses);
  }

  const fallback = EN_OOR_PSALM_FALLBACKS[psalmNum];
  return fallback
    ? slicePsalmPartIfNeeded(
        fallback.map((b) => ({
          ...b,
          ...(Array.isArray(b.lines) ? { lines: [...b.lines] } : {}),
        }))
      )
    : [];
}

function buildEnglishTeDeumSection(teDeum: KpvEnOorReadingsData['teDeum']): PdfHourSection {
  const blocks: StructuredLiturgyBlock[] = [];
  let stanzaIdx = 0;

  for (const rawPara of teDeum.paragraphs ?? []) {
    const trimmed = rawPara.trim();
    if (!trimmed) continue;
    const lines = trimmed
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    const isVersicleBlock = lines.length >= 2 && /^V\.\s*/i.test(lines[0]);
    if (isVersicleBlock) {
      if (teDeum.note?.trim()) {
        blocks.push({
          type: 'rubric',
          label: 'NOTE',
          text: teDeum.note.trim(),
        });
      }
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (/^V\.\s*/i.test(line)) {
          const leader = line.replace(/^V\.\s*/i, '').trim();
          const next = lines[i + 1];
          const people =
            next && /^R\.\s*/i.test(next) ? next.replace(/^R\.\s*/i, '').trim() : '';
          if (people) i += 1;
          blocks.push({
            type: 'response',
            label: 'RESPONSORY',
            role: 'ALL',
            leader,
            people,
          });
        }
      }
      continue;
    }

    stanzaIdx += 1;
    blocks.push({
      type: 'verse',
      role: stanzaIdx % 2 === 1 ? 'CHOIR_1' : 'CHOIR_2',
      stanza: stanzaIdx,
      lines,
    });
  }

  return {
    id: 'en-oor-te-deum',
    title: teDeum.title || 'Te Deum',
    blocks,
  };
}

export function shouldIncludeEnglishTeDeum(params: {
  dateISO: string;
  rankCode: string;
  season: string;
  dayOfWeek: number;
  christmasSubPeriod?: string;
  entryHasTeDeum?: boolean;
}): boolean {
  const { dateISO, rankCode, season, dayOfWeek, christmasSubPeriod, entryHasTeDeum } = params;
  if (entryHasTeDeum === false) return false;
  if (entryHasTeDeum === true) return true;
  if (rankCode.startsWith('SOLEMNITY') || rankCode.startsWith('FEAST')) return true;
  if (
    christmasSubPeriod === 'OCTAVE' ||
    rankCode === 'EASTER_OCTAVE' ||
    isChristmasOctaveDate(dateISO)
  ) {
    return true;
  }
  if (dayOfWeek === 0 && season !== 'LENT' && season !== 'TRIDUUM') return true;
  return false;
}

function isLateAdventMmdd(mmdd?: string): boolean {
  if (!mmdd) return false;
  const m = mmdd.match(/^12-(\d{2})$/);
  if (!m) return false;
  const d = Number(m[1]);
  return d >= 17 && d <= 24;
}

export function lookupOorReadingsEnEntry(
  oorData: KpvEnOorReadingsData,
  params: {
    displayedSlug: string;
    mmdd: string;
    lookupMmdd: string;
    isHolyFamilyDay: boolean;
    isEpiphanyDay?: boolean;
    isBaptismDay?: boolean;
    isAdventSunday4?: boolean;
    isSeasonalOption: boolean;
  }
): { key: string; entry: KpvEnOorEntry } | null {
  const {
    displayedSlug,
    mmdd,
    lookupMmdd,
    isHolyFamilyDay,
    isEpiphanyDay,
    isBaptismDay,
    isAdventSunday4,
    isSeasonalOption,
  } = params;
  const bySlug = oorData.bySlug ?? {};
  const byFixedMmDd = oorData.byFixedMmDd ?? {};
  const byKey = oorData.byKey ?? {};

  const tryKey = (k: string | undefined): { key: string; entry: KpvEnOorEntry } | null => {
    if (!k) return null;
    const entry = byKey[k];
    return entry ? { key: k, entry } : null;
  };

  if (isAdventSunday4) {
    const adv4 = tryKey(bySlug['advent-sunday-4'] ?? byFixedMmDd['12-20'] ?? '12-20');
    if (adv4) return adv4;
  }

  if (isHolyFamilyDay) {
    const hf = tryKey(bySlug['holy-family'] ?? 'holy-family');
    if (hf) return hf;
  }

  if (isEpiphanyDay) {
    const ep = tryKey(bySlug['epiphany-of-the-lord'] ?? 'epiphany-of-the-lord');
    if (ep) return ep;
  }

  if (isBaptismDay) {
    const bp = tryKey(bySlug['baptism-of-the-lord'] ?? 'baptism-of-the-lord');
    if (bp) return bp;
  }

  const normalizedSlug = EN_OOR_SLUG_ALIASES[displayedSlug] ?? displayedSlug;
  if (normalizedSlug) {
    const slugHit = tryKey(bySlug[normalizedSlug] ?? bySlug[displayedSlug] ?? normalizedSlug);
    if (slugHit) return slugHit;
  }

  if (
    !isSeasonalOption ||
    isChristmasOctaveDate(`2026-${mmdd}`) ||
    isLateAdventMmdd(mmdd)
  ) {
    const fixedHit = tryKey(byFixedMmDd[lookupMmdd] ?? byFixedMmDd[mmdd]);
    if (fixedHit) return fixedHit;
  }

  return null;
}

/**
 * Pure helper that builds a complete 8-part English Office of Readings entry (`KpvEnOorEntry`)
 * combining `oorData.seasonalCycles` and `oorData.psalterOorSchedule`.
 *
 * Canonical liturgical cycle rule (matching kpv.vn & divineoffice.org):
 * - Default (when `yearCycle` is omitted): single-year fixed cycle via `defaultReading`
 *   (falling back cleanly to the season's primary reading if `defaultReading` is absent).
 * - Optional 2-year Biblical lectionary (`yearCycle: 'I' | 'II'`): `'I' -> ODD`, `'II' -> EVEN`.
 * - Optional legacy Sunday cycle query (`useSundayCycleOverride: true` or no `defaultReading`):
 *   honors `bySundayCycle[sundayCycle]`.
 */
export function resolveSeasonalCycleOorEntry(
  oorData: KpvEnOorReadingsData,
  params: {
    season: string;
    sundayCycle?: 'A' | 'B' | 'C';
    weekdayCycle?: 'ODD' | 'EVEN';
    yearCycle?: OorYearCycle;
    useSundayCycleOverride?: boolean;
    psalterWeek: 1 | 2 | 3 | 4;
    dayOfWeek: number;
    isSundayOrSolemnity: boolean;
    feastTitle?: string;
    fallbackCollect?: string;
  }
): KpvEnOorEntry | null {
  const {
    season,
    sundayCycle = 'A',
    weekdayCycle = 'ODD',
    yearCycle,
    useSundayCycleOverride = false,
    psalterWeek,
    dayOfWeek,
    isSundayOrSolemnity,
    feastTitle,
    fallbackCollect,
  } = params;

  const seasonalCycles = oorData.seasonalCycles;
  if (!seasonalCycles) return null;

  const mappedSeason =
    season === 'ORDINARY_1' || season === 'ORDINARY_2'
      ? 'ORDINARY'
      : season === 'ADVENT' ||
          season === 'CHRISTMAS' ||
          season === 'LENT' ||
          season === 'TRIDUUM' ||
          season === 'EASTER'
        ? season
        : 'ORDINARY';

  const cycleData = seasonalCycles[mappedSeason] ?? seasonalCycles.ORDINARY;
  if (!cycleData) return null;

  let readingsBundle: KpvEnSeasonalCycleReadings | undefined;
  if (yearCycle === 'I' || yearCycle === 'II') {
    const requestedParity: 'ODD' | 'EVEN' = yearCycle === 'I' ? 'ODD' : 'EVEN';
    readingsBundle =
      cycleData.byWeekdayCycle?.[requestedParity] ??
      cycleData.defaultReading ??
      cycleData.byWeekdayCycle?.ODD ??
      cycleData.bySundayCycle?.A;
  } else if (useSundayCycleOverride && isSundayOrSolemnity) {
    readingsBundle =
      cycleData.bySundayCycle?.[sundayCycle] ??
      cycleData.defaultReading ??
      cycleData.bySundayCycle?.A ??
      cycleData.byWeekdayCycle?.[weekdayCycle] ??
      cycleData.byWeekdayCycle?.ODD;
  } else if (cycleData.defaultReading) {
    readingsBundle = cycleData.defaultReading;
  } else {
    // Backwards-compatible fallback when a JSON payload does not yet declare defaultReading
    readingsBundle = isSundayOrSolemnity
      ? cycleData.bySundayCycle?.[sundayCycle] ??
        cycleData.bySundayCycle?.A ??
        cycleData.byWeekdayCycle?.[weekdayCycle] ??
        cycleData.byWeekdayCycle?.ODD
      : cycleData.byWeekdayCycle?.[weekdayCycle] ??
        cycleData.byWeekdayCycle?.ODD ??
        cycleData.byWeekdayCycle?.EVEN ??
        cycleData.bySundayCycle?.A;
  }

  if (!readingsBundle) return null;

  const weekKey = String(psalterWeek);
  const dowKey = String(dayOfWeek);
  const scheduledPsalms =
    oorData.psalterOorSchedule?.[weekKey]?.[dowKey] ??
    oorData.psalterOorSchedule?.['1']?.[dowKey] ??
    oorData.psalterOorSchedule?.['1']?.['0'] ??
    [];

  const psalms: KpvEnOorPsalmItem[] = scheduledPsalms.map((p) => ({
    ref: p.ref,
    antiphon: p.antiphon,
    ...(p.psalmPrayer ? { psalmPrayer: p.psalmPrayer } : {}),
    ...(p.verses ? { verses: p.verses } : {}),
  }));

  const seasonDisplayNames: Record<string, string> = {
    ADVENT: 'Advent',
    CHRISTMAS: 'Christmas Time',
    LENT: 'Lent',
    TRIDUUM: 'Sacred Paschal Triduum',
    EASTER: 'Easter Time',
    ORDINARY: 'Ordinary Time',
  };

  const resolvedFeast =
    feastTitle?.trim() || `${seasonDisplayNames[mappedSeason] ?? 'Ordinary Time'} — Office of Readings`;

  return {
    feast: resolvedFeast,
    invitatoryAntiphon: cycleData.invitatoryAntiphon,
    hymn: {
      text: cycleData.hymn.text,
      ...(cycleData.hymn.credit ? { credit: cycleData.hymn.credit } : {}),
    },
    psalms,
    transitionResponsory: {
      leader: cycleData.transitionResponsory.leader,
      people: cycleData.transitionResponsory.people,
    },
    reading1: {
      ...(readingsBundle.reading1.citation ? { citation: readingsBundle.reading1.citation } : {}),
      ...(readingsBundle.reading1.heading ? { heading: readingsBundle.reading1.heading } : {}),
      ...(readingsBundle.reading1.source ? { source: readingsBundle.reading1.source } : {}),
      paragraphs: [...(readingsBundle.reading1.paragraphs ?? [])],
    },
    responsory1: {
      ...(readingsBundle.responsory1.citation ? { citation: readingsBundle.responsory1.citation } : {}),
      pairs: (readingsBundle.responsory1.pairs ?? []).map((p) => ({ ...p })),
    },
    reading2: {
      ...(readingsBundle.reading2.heading ? { heading: readingsBundle.reading2.heading } : {}),
      ...(readingsBundle.reading2.source ? { source: readingsBundle.reading2.source } : {}),
      paragraphs: [...(readingsBundle.reading2.paragraphs ?? [])],
    },
    responsory2: {
      ...(readingsBundle.responsory2.citation ? { citation: readingsBundle.responsory2.citation } : {}),
      pairs: (readingsBundle.responsory2.pairs ?? []).map((p) => ({ ...p })),
    },
    ...(yearCycle ? { yearCycle } : {}),
    concludingPrayer: fallbackCollect?.trim() || cycleData.concludingPrayer,
  };
}

function extractEnInvitatoryAntiphonFromSections(sections: PdfHourSection[]): string | undefined {
  for (const sec of sections) {
    const title = (sec.title ?? '').trim();
    if (!EN_INTRO_RE.test(title) && !EN_INVITATORY_RE.test(title)) continue;
    for (const blk of sec.blocks ?? []) {
      if (blk.type === 'antiphon' && blk.text?.trim()) {
        const cleaned = blk.text.trim();
        if (!/Repeat\s+Invitatory/i.test(cleaned)) {
          return cleaned;
        }
      }
    }
  }
  return undefined;
}

function buildEnInvitatorySections(
  invitatoryAntiphon: string,
  ordinaryRites: KpvEnOrdinaryRitesData | null
): PdfHourSection[] {
  const introBlocks: StructuredLiturgyBlock[] = [
    {
      type: 'response',
      role: 'ALL',
      leader: 'Lord, open my lips.',
      people: 'And my mouth will proclaim your praise.',
    },
    {
      type: 'antiphon',
      role: 'ALL',
      label: 'Ant.',
      text: invitatoryAntiphon,
    },
  ];

  const ps95Template = ordinaryRites?.invitatoryPsalms?.PSALM_95;
  const ps95Verses: StructuredLiturgyBlock[] = ps95Template?.blocks?.length
    ? ps95Template.blocks
        .filter(
          (blk) =>
            blk.type === 'verse' &&
            !/^Psalm\s+95$/i.test((blk.lines?.[0] ?? blk.text ?? '').trim())
        )
        .map((blk, idx) => ({
          ...blk,
          role: idx % 2 === 0 ? 'CHOIR_1' : 'CHOIR_2',
          stanza: idx + 1,
          ...(Array.isArray(blk.lines) ? { lines: [...blk.lines] } : {}),
        }))
    : [
        {
          type: 'verse',
          role: 'CHOIR_1',
          stanza: 1,
          lines: [
            'Come, let us sing to the Lord',
            'and shout with joy to the Rock who saves us.',
            'Let us approach him with praise and thanksgiving',
            'and sing joyful songs to the Lord.',
          ],
        },
      ];

  const ps95Blocks: StructuredLiturgyBlock[] = [
    {
      type: 'rubric',
      label: 'PSALM_HEADER',
      psalmTitle: 'Psalm 95',
      psalmSubtitle: 'Venite, exultemus · A call to praise God',
      lines: ['Psalm 95', 'Venite, exultemus · A call to praise God'],
    },
    ...ps95Verses,
  ];

  return [
    {
      id: 'en-oor-intro',
      title: 'Introduction',
      blocks: introBlocks,
    },
    {
      id: 'en-oor-invitatory',
      title: 'Invitatory · Psalm 95',
      citation: 'Psalm 95',
      blocks: ps95Blocks,
    },
  ];
}

export type EnComplineMarianKey =
  | 'ALMA_REDEMPTORIS'
  | 'AVE_REGINA'
  | 'REGINA_CAELI'
  | 'SALVE_REGINA';

/**
 * Selects the single canonical Marian Antiphon for English Night Prayer (Compline)
 * according to the liturgical season:
 * - Advent -> Feb 2 (Presentation of the Lord): Alma Redemptoris Mater
 * - Feb 3 -> Holy Week (including Lent & Triduum): Ave Regina Caelorum
 * - Easter Season: Regina Caeli
 * - Ordinary Time (after Pentecost): Salve Regina
 */
export function resolveEnglishComplineMarianKey(
  season: string,
  month: number,
  day: number
): EnComplineMarianKey {
  if (season === 'EASTER') {
    return 'REGINA_CAELI';
  }
  if (
    season === 'ADVENT' ||
    season === 'CHRISTMAS' ||
    month === 1 ||
    (month === 2 && day <= 2)
  ) {
    return 'ALMA_REDEMPTORIS';
  }
  if (
    season === 'LENT' ||
    season === 'TRIDUUM' ||
    (season === 'ORDINARY_1' && ((month === 2 && day >= 3) || month === 3))
  ) {
    return 'AVE_REGINA';
  }
  return 'SALVE_REGINA';
}

const EN_MARIAN_RUBRIC_MATCHERS: Record<EnComplineMarianKey, RegExp> = {
  ALMA_REDEMPTORIS: /Alma\s+Redemptoris\s+Mater/i,
  AVE_REGINA: /Ave\s+Regina\s+Caelorum/i,
  REGINA_CAELI: /Regina\s+Caeli/i,
  SALVE_REGINA: /Salve,?\s+Regina/i,
};

/**
 * Filters English Compline sections to enforce canonical GILH rules:
 * 1. Emits ONLY ONE Concluding Prayer (Saturday Vigil vs Sunday vs Non-Sunday Solemnity),
 *    never merging two prayers with "Or, on solemnities that do not occur on Sunday:".
 * 2. Emits ONLY ONE seasonal Marian Antiphon (never dumping all 4 antiphons).
 * 3. Strips any duplicate "Glory be to the Father..." in Nunc Dimittis if present.
 */
export function filterEnglishComplineSections(
  sections: PdfHourSection[],
  params: {
    dayKey: '0' | '1' | '2' | '3' | '4' | '5' | '6';
    todayDayOfWeek: number;
    season: string;
    month: number;
    day: number;
  }
): PdfHourSection[] {
  const { dayKey, todayDayOfWeek, season, month, day } = params;
  const targetMarian = resolveEnglishComplineMarianKey(season, month, day);
  const targetMarianRe = EN_MARIAN_RUBRIC_MATCHERS[targetMarian];

  // Determine whether to pick the "Or, on solemnities that do not occur on Sunday:" prayer
  // - dayKey === '6': Saturday Vigil (`todayDayOfWeek === 6`) uses prayer 1 ("Lord, be with us...");
  //   Eve of a non-Sunday Solemnity (`todayDayOfWeek !== 6`) uses prayer 2 ("Lord, we beg you to visit this house...").
  // - dayKey === '0': Sunday (`todayDayOfWeek === 0`) uses prayer 1 ("Lord, we have celebrated today...");
  //   Non-Sunday Solemnity or Christmas Octave weekday (`todayDayOfWeek !== 0`) uses prayer 2 ("Lord, we beg you to visit this house...").
  const useNonSundaySolemnityPrayer =
    (dayKey === '0' && todayDayOfWeek !== 0) ||
    (dayKey === '6' && todayDayOfWeek !== 6);

  return clonePdfSections(sections).map((sec) => {
    const title = (sec.title ?? '').trim();

    // 1. Concluding Prayer: split on "Or, on solemnities that do not occur on Sunday:"
    if (EN_CONCLUDING_PRAYER_RE.test(title)) {
      const splitIdx = sec.blocks.findIndex(
        (b) =>
          b.type === 'rubric' &&
          /on\s+solemnities\s+that\s+do\s+not\s+occur\s+on\s+Sunday/i.test(b.text ?? '')
      );
      if (splitIdx >= 0) {
        const primaryBlocks = sec.blocks.slice(0, splitIdx).filter((b) => (b.text ?? '').trim().length > 0);
        const solemnityBlocks = sec.blocks.slice(splitIdx + 1).filter((b) => (b.text ?? '').trim().length > 0);
        return {
          ...sec,
          blocks: useNonSundaySolemnityPrayer && solemnityBlocks.length > 0
            ? solemnityBlocks
            : primaryBlocks,
        };
      }
      return sec;
    }

    // 2. Concluding Blessing & Marian Antiphon: keep Blessing + ONLY the 1 seasonal Marian Antiphon
    if (/Marian\s+Antiphon/i.test(title)) {
      const marianHeaderIdx = sec.blocks.findIndex((b) =>
        /Antiphon\s+of\s+the\s+Blessed\s+Virgin\s+Mary/i.test(b.text ?? '')
      );
      if (marianHeaderIdx >= 0) {
        const blessingPrefix = sec.blocks.slice(0, marianHeaderIdx + 1);
        const marianTail = sec.blocks.slice(marianHeaderIdx + 1);
        const matchedBlocks: StructuredLiturgyBlock[] = [];
        for (let i = 0; i < marianTail.length; i++) {
          const blk = marianTail[i];
          if (blk.type === 'rubric' && targetMarianRe.test(blk.text ?? '')) {
            matchedBlocks.push(blk);
            // Collect all verse/paragraph blocks belonging to this antiphon until the next Marian rubric
            for (let j = i + 1; j < marianTail.length; j++) {
              const nextBlk = marianTail[j];
              if (
                nextBlk.type === 'rubric' &&
                Object.values(EN_MARIAN_RUBRIC_MATCHERS).some((re) => re.test(nextBlk.text ?? ''))
              ) {
                break;
              }
              matchedBlocks.push(nextBlk);
            }
            break;
          }
        }
        if (matchedBlocks.length > 0) {
          return {
            ...sec,
            blocks: [...blessingPrefix, ...matchedBlocks],
          };
        }
      }
      return sec;
    }

    // 3. Clean closing antiphon label ("Ant. 2" -> "Ant.") on single-psalm Compline sections
    if (/Psalmody\s*·\s*Psalm\s+(?:91|86|143)\b/i.test(title)) {
      return {
        ...sec,
        blocks: sec.blocks.map((blk) =>
          blk.type === 'antiphon' && /^Ant\.\s*2$/i.test((blk.label ?? '').trim())
            ? { ...blk, label: 'Ant.' }
            : blk
        ),
      };
    }

    return sec;
  });
}

/**
 * Normalizes English Daytime Prayer (Terce / Sext / None) sections:
 * 1. Splits any embedded Responsory (`response` block) out of `Short Reading` into its own
 *    standalone `Responsory` section.
 * 2. Enforces GILH §54 short conclusion (`Through Christ our Lord.`) on Daytime Concluding Prayer
 *    and strips stray trailing `Amen.` after `Through Christ our Lord.`.
 */
export function normalizeEnglishDaytimePrayerSections(
  sections: PdfHourSection[]
): PdfHourSection[] {
  const out: PdfHourSection[] = [];

  for (const sec of sections) {
    const title = (sec.title ?? '').trim();

    if (EN_SHORT_READING_RE.test(title)) {
      const readingBlocks: StructuredLiturgyBlock[] = [];
      const respBlocks: StructuredLiturgyBlock[] = [];
      for (const blk of sec.blocks ?? []) {
        if (blk.type === 'response') {
          respBlocks.push({
            ...blk,
            label: blk.label || 'RESPONSORY',
          });
        } else {
          readingBlocks.push(blk);
        }
      }
      if (readingBlocks.length > 0) {
        out.push({ ...sec, blocks: readingBlocks });
      }
      if (respBlocks.length > 0) {
        out.push({
          id: `${sec.id}-responsory`,
          title: 'Responsory',
          blocks: respBlocks,
        });
      }
      continue;
    }

    if (EN_CONCLUDING_PRAYER_RE.test(title)) {
      const normalizedBlocks = (sec.blocks ?? []).map((blk) => {
        if (blk.type !== 'paragraph' || !blk.text) return blk;
        let text = blk.text.trim();
        // Normalize long Trinitarian Father-addressed ending to GILH §54 short conclusion
        text = text.replace(
          /\b(?:We\s+ask\s+this\s+through|Through)\s+our\s+Lord\s+Jesus\s+Christ,\s+your\s+Son,\s+who\s+lives\s+and\s+reigns\s+with\s+you\s+in\s+the\s+unity\s+of\s+the\s+Holy\s+Spirit,\s*(?:one\s+)?God,\s*for\s+ever\s+and\s+ever\.?(?:\s*Amen\.?)?$/i,
          'Through Christ our Lord.'
        );
        // Strip stray trailing "Amen." after short conclusion
        text = text.replace(
          /(Through\s+Christ\s+our\s+Lord\.)\s*Amen\.?$/i,
          '$1'
        );
        return { ...blk, text };
      });
      out.push({ ...sec, blocks: normalizedBlocks });
      continue;
    }

    out.push(sec);
  }

  return out;
}

const EN_PSALM_SECTION_RE = /^(?:Psalmody|Psalm\s+\d+|Canticle\s*[–—\-]|Canticle\s+(?:[1-3]\s+)?[A-Z])/i;
const EN_GOSPEL_CANTICLE_RE =
  /^Canticle\s+of\s+(?:Zechariah|Mary|Simeon)\b|^(?:Benedictus|Magnificat|Nunc\s+Dimittis)\b/i;
const EN_CONCLUDING_PRAYER_RE = /^(?:Concluding\s+Prayer|Prayer|Collect)\b/i;
const EN_HYMN_RE = /^Hymn\b/i;
const EN_INTRO_RE = /^Introduction\b/i;
const EN_INVITATORY_RE = /^Invitatory\b/i;
const EN_SHORT_READING_RE = /^Short\s+Reading\b/i;
const EN_RESPONSORY_RE = /^(?:Short\s+)?Responsory\b/i;
const EN_INTERCESSIONS_RE = /^Intercessions\b/i;
const EN_LORDS_PRAYER_RE = /^(?:The\s+)?(?:Lord['’]s\s+Prayer|Our\s+Father)\b/i;
const EN_DISMISSAL_RE = /^(?:Dismissal|Conclusion|Concluding\s+Blessing)\b/i;
const EN_PROPER_SUNDAY_ANT_PLACEHOLDER_RE = /Proper\s+Sunday\s+Canticle\s+Antiphon/i;
const EN_PROPER_SUNDAY_COLLECT_PLACEHOLDER_RE = /Proper\s+Sunday\s+Concluding\s+Prayer/i;

function clonePdfSections(sections: PdfHourSection[]): PdfHourSection[] {
  return sections.map((sec) => ({
    ...sec,
    blocks: Array.isArray(sec.blocks)
      ? sec.blocks.map((b) => ({
          ...b,
          ...(Array.isArray(b.lines) ? { lines: [...b.lines] } : {}),
        }))
      : [],
    ...(Array.isArray(sec.alternativeBlocks)
      ? {
          alternativeBlocks: sec.alternativeBlocks.map((alt) => ({
            label: alt.label,
            blocks: alt.blocks.map((b) => ({
              ...b,
              ...(Array.isArray(b.lines) ? { lines: [...b.lines] } : {}),
            })),
          })),
        }
      : {}),
  }));
}

/**
 * Converts English PdfHourSection[] from /data/kpv-book-en/ into HourSectionItem[]
 * with English-only language maps (`titleByLang.en`, `blocksByLang.en`).
 */
export function pdfSectionsToEnHourItems(
  sections: PdfHourSection[],
  idPrefix = 'pdf-en'
): HourSectionItem[] {
  const seenCounts = new Map<string, number>();
  return sections
    .filter((sec) => Array.isArray(sec.blocks) && sec.blocks.length > 0)
    .map((sec, idx) => {
      const baseId = `${idPrefix}-${sec.id || idx + 1}`;
      const count = (seenCounts.get(baseId) ?? 0) + 1;
      seenCounts.set(baseId, count);
      const uniqueId = count === 1 ? baseId : `${baseId}--${count}`;
      return {
        id: uniqueId,
        titleByLang: { en: sec.title },
        citation: sec.citation,
        blocksByLang: { en: sec.blocks },
        ...(Array.isArray(sec.alternativeBlocks) && sec.alternativeBlocks.length > 1
          ? {
              alternativeVariants: sec.alternativeBlocks.map((alt) => ({
                label: alt.label,
                blocksByLang: { en: alt.blocks },
              })),
            }
          : {}),
      };
    });
}

const EN_PSALM_NUMBER_RE =
  /\bPsalm\s+(\d{1,3})(?:\s*[A-Za-z])?(?:\s*[:.,]\s*(\d+)\s*[-–—]\s*(\d+))?/i;
const EN_PSALM_PART_RE = /\bPart\s+(I|II|III|IV|1|2|3|4)\b/i;
const EN_PSALM_PRAYER_RUBRIC_RE = /^Psalm[- ]prayer\s*:?/i;
const EN_PSALM_PRAYER_EXCLUDED_RE =
  /\b(?:Canticle|Invitatory|Hymn|Introduction|Short\s+Reading|Responsory|Intercessions|Concluding\s+Prayer|Prayer|Collect|Lord['’]s\s+Prayer|Our\s+Father|Dismissal|Conclusion|Benedictus|Magnificat|Nunc\s+Dimittis|Te\s+Deum|Isaiah|Daniel|Revelation|Philippians|Colossians|Ephesians|1\s+Peter|1\s+Timothy|Tobit|Exodus|Deuteronomy|Habakkuk|1\s+Samuel|1\s+Chronicles|Jeremiah|Ezekiel|Wisdom|Sirach|Judith|Romans|1\s+Corinthians)\b/i;

const PSALM_119_ROMAN_TO_INDEX: Record<string, number> = {
  I: 1,
  II: 2,
  III: 3,
  IV: 4,
  V: 5,
  VI: 6,
  VII: 7,
  VIII: 8,
  IX: 9,
  X: 10,
  XI: 11,
  XII: 12,
  XIII: 13,
  XIV: 14,
  XV: 15,
  XVI: 16,
  XVII: 17,
  XVIII: 18,
  XIX: 19,
  XX: 20,
  XXI: 21,
  XXII: 22,
};

const PSALM_119_HEBREW_TO_INDEX: Record<string, number> = {
  aleph: 1,
  alef: 1,
  beth: 2,
  bet: 2,
  gimel: 3,
  ghimel: 3,
  daleth: 4,
  dalet: 4,
  he: 5,
  waw: 6,
  vav: 6,
  vau: 6,
  zayin: 7,
  zain: 7,
  heth: 8,
  cheth: 8,
  het: 8,
  teth: 9,
  tet: 9,
  yod: 10,
  jod: 10,
  yodh: 10,
  kaph: 11,
  caph: 11,
  kaf: 11,
  lamed: 12,
  lamedh: 12,
  mem: 13,
  nun: 14,
  samekh: 15,
  samech: 15,
  ayin: 16,
  ain: 16,
  pe: 17,
  peh: 17,
  tsade: 18,
  sade: 18,
  tzade: 18,
  sadhe: 18,
  qoph: 19,
  koph: 19,
  qof: 19,
  kof: 19,
  resh: 20,
  shin: 21,
  sin: 21,
  taw: 22,
  tav: 22,
  tau: 22,
};

function psalm119IndexToKey(stropheIdx: number): string | undefined {
  if (stropheIdx < 1 || stropheIdx > 22) return undefined;
  const start = (stropheIdx - 1) * 8 + 1;
  const end = stropheIdx * 8;
  return `119:${start}-${end}`;
}

function resolvePsalm119StropheKey(
  title: string,
  citation: string | undefined,
  blocks: StructuredLiturgyBlock[],
  explicitRange?: { start: number; end: number }
): string | undefined {
  if (explicitRange) {
    return `119:${explicitRange.start}-${explicitRange.end}`;
  }

  const candidateTexts: string[] = [title];
  if (citation) candidateTexts.push(citation);
  for (const blk of blocks.slice(0, 4)) {
    if (blk.psalmTitle) candidateTexts.push(blk.psalmTitle);
    if (blk.text) candidateTexts.push(blk.text);
    if (Array.isArray(blk.lines) && blk.lines.length > 0) {
      candidateTexts.push(blk.lines[0]);
      if (blk.lines[1]) candidateTexts.push(blk.lines[1]);
    }
  }

  // 1. Explicit verse range anywhere in title/citation/header
  for (const raw of candidateTexts) {
    const rangeMatch = raw.match(/\b119\s*[:.,]\s*(\d+)\s*[-–—]\s*(\d+)\b/);
    if (rangeMatch) {
      return `119:${Number(rangeMatch[1])}-${Number(rangeMatch[2])}`;
    }
  }

  // 2. Roman numeral paired with Hebrew strophe name, e.g. "XIV (Nun)", "II (Beth)", "XIX (Koph)"
  for (const raw of candidateTexts) {
    const pairMatch = raw.match(
      /\b(XXII|XXI|XX|XIX|XVIII|XVII|XVI|XV|XIV|XIII|XII|XI|X|IX|VIII|VII|VI|V|IV|III|II|I)\s*\(\s*([A-Za-z]+)\s*\)/i
    );
    if (pairMatch) {
      const romanIdx = PSALM_119_ROMAN_TO_INDEX[pairMatch[1].toUpperCase()];
      const hebrewIdx = PSALM_119_HEBREW_TO_INDEX[pairMatch[2].toLowerCase()];
      const resolved = romanIdx ?? hebrewIdx;
      if (resolved) return psalm119IndexToKey(resolved);
    }
  }

  // 3. Explicit Hebrew letter name (skip ambiguous 2-letter "he"/"pe" unless parenthesized or exact header)
  for (const raw of candidateTexts) {
    const parenMatch = raw.match(/\(\s*([A-Za-z]{2,8})\s*\)/);
    if (parenMatch) {
      const idx = PSALM_119_HEBREW_TO_INDEX[parenMatch[1].toLowerCase()];
      if (idx) return psalm119IndexToKey(idx);
    }
    const tokens = raw.match(/\b[A-Za-z]{3,8}\b/g) ?? [];
    for (const tok of tokens) {
      const lower = tok.toLowerCase();
      if (lower === 'sin') continue;
      const idx = PSALM_119_HEBREW_TO_INDEX[lower];
      if (idx) return psalm119IndexToKey(idx);
    }
  }

  // 4. Standalone Roman numeral in PSALM_HEADER
  for (const blk of blocks.slice(0, 3)) {
    if (blk.label === 'PSALM_HEADER' && blk.psalmTitle) {
      const m = blk.psalmTitle
        .trim()
        .match(/^(XXII|XXI|XX|XIX|XVIII|XVII|XVI|XV|XIV|XIII|XII|XI|X|IX|VIII|VII|VI|V|IV|III|II|I)\b/);
      if (m) {
        const idx = PSALM_119_ROMAN_TO_INDEX[m[1].toUpperCase()];
        if (idx) return psalm119IndexToKey(idx);
      }
    }
  }

  return undefined;
}

function normalizePsalmPartRoman(rawPart: string): 'I' | 'II' | 'III' | 'IV' | null {
  const up = rawPart.trim().toUpperCase();
  if (up === 'I' || up === '1') return 'I';
  if (up === 'II' || up === '2') return 'II';
  if (up === 'III' || up === '3') return 'III';
  if (up === 'IV' || up === '4') return 'IV';
  return null;
}

function extractPsalmPartLabel(
  title: string,
  citation: string | undefined,
  blocks: StructuredLiturgyBlock[]
): 'I' | 'II' | 'III' | 'IV' | null {
  const titleMatch = title.match(EN_PSALM_PART_RE) ?? citation?.match(EN_PSALM_PART_RE);
  if (titleMatch) {
    return normalizePsalmPartRoman(titleMatch[1]);
  }
  for (const blk of blocks.slice(0, 5)) {
    if (blk.type !== 'rubric') continue;
    const textMatch = (blk.text ?? '').match(EN_PSALM_PART_RE);
    if (textMatch) {
      return normalizePsalmPartRoman(textMatch[1]);
    }
    const psTitleMatch = (blk.psalmTitle ?? '').match(EN_PSALM_PART_RE);
    if (psTitleMatch) {
      return normalizePsalmPartRoman(psTitleMatch[1]);
    }
  }
  return null;
}

function hasExistingEnglishPsalmPrayer(
  sec: HourSectionItem,
  enBlocks: StructuredLiturgyBlock[]
): boolean {
  if (sec.psalmPrayer?.trim() || sec.psalmPrayerByLang?.en?.trim()) {
    return true;
  }
  for (const blk of enBlocks) {
    if (blk.label === 'PSALM_PRAYER' && blk.text?.trim()) {
      return true;
    }
    if (blk.type === 'rubric' && EN_PSALM_PRAYER_RUBRIC_RE.test((blk.text ?? '').trim())) {
      return true;
    }
  }
  return false;
}

function insertPsalmPrayerIntoEnBlocks(
  enBlocks: StructuredLiturgyBlock[],
  prayerText: string
): StructuredLiturgyBlock[] {
  const prayerBlock: StructuredLiturgyBlock = {
    type: 'paragraph',
    label: 'PSALM_PRAYER',
    text: prayerText,
  };
  const next = [...enBlocks];
  // Place before any trailing closing antiphon (and trailing NOTE rubrics) so raw blocks
  // already respect: Verses -> Doxology -> PSALM_PRAYER -> Closing Antiphon.
  let insertAt = next.length;
  while (
    insertAt > 0 &&
    next[insertAt - 1].type === 'rubric' &&
    next[insertAt - 1].label === 'NOTE'
  ) {
    insertAt--;
  }
  if (insertAt > 0 && next[insertAt - 1].type === 'antiphon') {
    // Only treat as closing antiphon if at least one verse precedes it
    const hasPrecedingVerse = next.slice(0, insertAt - 1).some((b) => b.type === 'verse');
    if (hasPrecedingVerse) {
      insertAt--;
    }
  }
  next.splice(insertAt, 0, prayerBlock);
  return next;
}

/**
 * Enriches English (and fallback non-VI) psalmody HourSectionItems with ICEL Psalm-prayers
 * from `/data/kpv-book-en/psalm-prayers-en.json`.
 *
 * Liturgical rules enforced:
 * - Skips Invitatory, Canticles, and non-psalmody sections (or unhydrated stub sections).
 * - Tracks `lastPsalmNum` so divided psalm continuations titled bare `"Psalmody"` (Part II / III)
 *   inherit their parent psalm number.
 * - Attaches Psalm-prayer ONLY to undivided psalms OR the FINAL part of a divided psalm
 *   (never to Part I when Part II of the same psalm immediately follows).
 * - Preserves any existing embedded `PSALM_PRAYER` / `Psalm Prayer:` without duplicating.
 * - For Psalm 119, matches exact verse range or Roman/Hebrew strophe key; never guesses.
 * - NEVER called for Vietnamese (`vi`).
 */
export function enrichEnglishHourItemsWithPsalmPrayers(
  items: HourSectionItem[],
  byPsalm: Record<string, string>
): HourSectionItem[] {
  if (!items.length || !byPsalm || Object.keys(byPsalm).length === 0) {
    return items;
  }

  interface AnalyzedPsalmMeta {
    isPsalmody: boolean;
    psalmNum: number | null;
    explicitRange?: { start: number; end: number };
    partLabel: 'I' | 'II' | 'III' | 'IV' | null;
  }

  let lastPsalmNum: number | null = null;
  let lastWasDividedPart = false;

  const analyzed: AnalyzedPsalmMeta[] = items.map((sec) => {
    const title = (sec.titleByLang?.en ?? '').trim();
    const citation = sec.citation?.trim();
    const enBlocks = sec.blocksByLang?.en ?? [];
    const hasVerses = enBlocks.some((b) => b.type === 'verse' && b.label !== 'PETITION');

    const hasCanticleHeader = enBlocks.slice(0, 3).some(
      (b) =>
        b.label === 'PSALM_HEADER' &&
        /\bCanticle\b/i.test(`${b.psalmTitle ?? ''} ${b.text ?? ''}`)
    );

    const isPsalmody =
      hasVerses &&
      /^(?:Psalmody|Psalm\s+\d+)/i.test(title) &&
      !EN_PSALM_PRAYER_EXCLUDED_RE.test(title) &&
      !(citation && EN_PSALM_PRAYER_EXCLUDED_RE.test(citation)) &&
      !hasCanticleHeader;

    if (!isPsalmody) {
      lastPsalmNum = null;
      lastWasDividedPart = false;
      return { isPsalmody: false, psalmNum: null, partLabel: null };
    }

    let explicitPsalmNum: number | null = null;
    let explicitRange: { start: number; end: number } | undefined;

    const headerTitle = enBlocks
      .slice(0, 3)
      .find((b) => b.label === 'PSALM_HEADER')?.psalmTitle;
    const matchSource =
      title.match(EN_PSALM_NUMBER_RE) ??
      citation?.match(EN_PSALM_NUMBER_RE) ??
      headerTitle?.match(EN_PSALM_NUMBER_RE);

    if (matchSource) {
      const parsedNum = Number(matchSource[1]);
      if (parsedNum >= 1 && parsedNum <= 150) {
        explicitPsalmNum = parsedNum;
        if (matchSource[2] && matchSource[3]) {
          explicitRange = {
            start: Number(matchSource[2]),
            end: Number(matchSource[3]),
          };
        }
      }
    }

    const partLabel = extractPsalmPartLabel(title, citation, enBlocks);
    let resolvedPsalmNum = explicitPsalmNum;

    if (resolvedPsalmNum === null) {
      const isExplicitContinuation =
        partLabel === 'II' || partLabel === 'III' || partLabel === 'IV';
      if (lastPsalmNum !== null && (isExplicitContinuation || lastWasDividedPart)) {
        resolvedPsalmNum = lastPsalmNum;
      }
    }

    if (resolvedPsalmNum !== null) {
      lastPsalmNum = resolvedPsalmNum;
      lastWasDividedPart = partLabel !== null || lastWasDividedPart;
    } else {
      lastPsalmNum = null;
      lastWasDividedPart = false;
    }

    return {
      isPsalmody: true,
      psalmNum: resolvedPsalmNum,
      explicitRange,
      partLabel,
    };
  });

  return items.map((sec, idx) => {
    const meta = analyzed[idx];
    if (!meta.isPsalmody || meta.psalmNum === null) {
      return sec;
    }

    // Divided psalm rule: NEVER attach Psalm-prayer if the immediately following section
    // is a continuation of the same psalm (e.g. Part I followed by Part II, or Part II before Part III).
    const nextMeta = analyzed[idx + 1];
    if (
      nextMeta &&
      nextMeta.isPsalmody &&
      nextMeta.psalmNum === meta.psalmNum &&
      (nextMeta.partLabel === 'II' ||
        nextMeta.partLabel === 'III' ||
        nextMeta.partLabel === 'IV' ||
        meta.partLabel === 'I' ||
        meta.partLabel === 'II' ||
        meta.partLabel === 'III')
    ) {
      return sec;
    }

    const enBlocks = sec.blocksByLang?.en ?? [];
    if (hasExistingEnglishPsalmPrayer(sec, enBlocks)) {
      return sec;
    }

    const title = (sec.titleByLang?.en ?? '').trim();
    const lookupKey =
      meta.psalmNum === 119
        ? resolvePsalm119StropheKey(title, sec.citation, enBlocks, meta.explicitRange)
        : String(meta.psalmNum);

    if (!lookupKey) {
      return sec;
    }

    const matchedPrayer = byPsalm[lookupKey]?.trim();
    if (!matchedPrayer) {
      return sec;
    }

    const updatedEnBlocks = insertPsalmPrayerIntoEnBlocks(enBlocks, matchedPrayer);
    return {
      ...sec,
      psalmPrayer: matchedPrayer,
      psalmPrayerByLang: {
        ...sec.psalmPrayerByLang,
        en: matchedPrayer,
      },
      blocksByLang: {
        ...sec.blocksByLang,
        en: updatedEnBlocks,
      },
    };
  });
}

/**
 * Replaces the Ordinary Time Sunday placeholders ("Proper Sunday Canticle Antiphon (Ordinary Time)"
 * and "Proper Sunday Concluding Prayer (Ordinary Time)") in English Psalter Sunday hours with the
 * exact Sunday week antiphon and concluding prayer from ordinary-sundays.json.
 */
export function applyOrdinarySundayEnOverlays(
  sections: PdfHourSection[],
  activeHour: LiturgicalHourType,
  weekEntry: KpvEnOrdinarySundayEntry | undefined
): PdfHourSection[] {
  if (!weekEntry || sections.length === 0) return sections;

  const antiphonText =
    activeHour === 'EVENING_PRAYER_1'
      ? weekEntry.evening1Antiphon
      : activeHour === 'MORNING_PRAYER'
        ? weekEntry.morningAntiphon
        : activeHour === 'EVENING_PRAYER_2'
          ? weekEntry.evening2Antiphon
          : undefined;
  const collectText = weekEntry.concludingPrayer?.trim();
  const isMidday =
    activeHour === 'MIDDAY_TERCE' ||
    activeHour === 'MIDDAY_SEXT' ||
    activeHour === 'MIDDAY_NONE';

  let replacedCollect = false;

  const next: PdfHourSection[] = clonePdfSections(sections).map((sec): PdfHourSection => {
    const title = (sec.title ?? '').trim();

    if (antiphonText && EN_GOSPEL_CANTICLE_RE.test(title)) {
      let replacedAnt = false;
      const updatedBlocks: StructuredLiturgyBlock[] = sec.blocks.map((blk) => {
        if (
          blk.type === 'rubric' &&
          EN_PROPER_SUNDAY_ANT_PLACEHOLDER_RE.test(blk.text ?? '')
        ) {
          replacedAnt = true;
          return {
            type: 'antiphon' as const,
            role: 'ALL' as const,
            label: 'Ant.',
            text: antiphonText.trim(),
          };
        }
        return blk;
      });
      if (!replacedAnt && !updatedBlocks.some((b) => b.type === 'antiphon')) {
        updatedBlocks.unshift({
          type: 'antiphon',
          role: 'ALL',
          label: 'Ant.',
          text: antiphonText.trim(),
        });
      }
      return { ...sec, blocks: updatedBlocks };
    }

    if (collectText && EN_CONCLUDING_PRAYER_RE.test(title)) {
      const hasPlaceholder = sec.blocks.some(
        (blk) =>
          blk.type === 'rubric' &&
          EN_PROPER_SUNDAY_COLLECT_PLACEHOLDER_RE.test(blk.text ?? '')
      );
      if (hasPlaceholder || isMidday) {
        replacedCollect = true;
        return {
          ...sec,
          blocks: [{ type: 'paragraph' as const, text: collectText }],
        };
      }
    }

    return sec;
  });

  if (collectText && !replacedCollect) {
    const collectSection: PdfHourSection = {
      id: `ordinary-sun-w${weekEntry.week}-collect`,
      title: 'Concluding Prayer',
      blocks: [{ type: 'paragraph', text: collectText }],
    };
    const dismissalIdx = next.findIndex((s) => EN_DISMISSAL_RE.test((s.title ?? '').trim()));
    if (dismissalIdx >= 0) {
      next.splice(dismissalIdx, 0, collectSection);
    } else {
      next.push(collectSection);
    }
  }

  return next;
}

function isPseudoAntiphonVerseBlock(blk: StructuredLiturgyBlock): boolean {
  if (blk.type !== 'verse') return false;
  const joined = (Array.isArray(blk.lines) ? blk.lines.join(' ') : blk.text ?? '').trim();
  return /^Antiphon(?:\s+on\s+Psalms)?\s*[:.]/i.test(joined);
}

function isEnglishPsalmodyBodySection(sec: PdfHourSection): boolean {
  const title = (sec.title ?? '').trim();
  if (!EN_PSALM_SECTION_RE.test(title)) return false;
  if (EN_GOSPEL_CANTICLE_RE.test(title)) return false;
  if (EN_INVITATORY_RE.test(title)) return false;
  return (
    Array.isArray(sec.blocks) &&
    sec.blocks.some((b) => b.type === 'verse' && !isPseudoAntiphonVerseBlock(b))
  );
}

function extractAntiphonFromStubBlocks(blocks: StructuredLiturgyBlock[]): string[] {
  const found: string[] = [];
  for (const blk of blocks) {
    if (blk.type === 'antiphon' && blk.text?.trim()) {
      found.push(blk.text.trim());
    } else if (blk.type === 'rubric' && blk.text) {
      const m = blk.text.match(/^Antiphon(?:\s+on\s+Psalms)?\s*[:.]\s*(.+)$/is);
      if (m && m[1]?.trim()) {
        found.push(m[1].trim());
      }
    } else if (isPseudoAntiphonVerseBlock(blk)) {
      const joined = (Array.isArray(blk.lines) ? blk.lines.join(' ') : blk.text ?? '').trim();
      const m = joined.match(/^Antiphon(?:\s+on\s+Psalms)?\s*[:.]\s*(.+)$/is);
      if (m && m[1]?.trim()) {
        found.push(m[1].trim());
      }
    }
  }
  return found;
}

/**
 * If an English Feast/Solemnity/Common hour contains a stub Psalmody section (e.g.
 * "Psalms and canticle from Sunday, Week I, p. 23.", "Psalms and canticle from Evening Prayer I
 * in the common of the Blessed Virgin Mary.", or "Psalms from the current weekday in the Psalter.")
 * with antiphons only and no real psalm verses, hydrates the full English psalm bodies from the
 * appropriate Common or Psalter source while preserving the proper antiphons.
 */
function hydrateEnglishStubPsalmody(params: {
  sections: PdfHourSection[];
  sundayW1Sections: PdfHourSection[];
  weekdayPsalterSections: PdfHourSection[];
  commonSections?: PdfHourSection[];
  activeHour: LiturgicalHourType;
}): PdfHourSection[] {
  const {
    sections,
    sundayW1Sections,
    weekdayPsalterSections,
    commonSections = [],
    activeHour,
  } = params;
  const hasRealPsalmody = sections.some(isEnglishPsalmodyBodySection);
  if (hasRealPsalmody) return sections;

  const isMidday =
    activeHour === 'MIDDAY_TERCE' ||
    activeHour === 'MIDDAY_SEXT' ||
    activeHour === 'MIDDAY_NONE';

  const stubIdx = sections.findIndex((sec, idx) => {
    const title = (sec.title ?? '').trim();
    const joined = (sec.blocks ?? [])
      .map((b) => b.text ?? (Array.isArray(b.lines) ? b.lines.join(' ') : ''))
      .join(' ');
    if (EN_PSALM_SECTION_RE.test(title) && !EN_GOSPEL_CANTICLE_RE.test(title)) {
      return !isEnglishPsalmodyBodySection(sec);
    }
    if (
      isMidday &&
      idx > 0 &&
      EN_INTRO_RE.test(title) &&
      /psalms?\s+from|antiphon(?:\s+on\s+psalms)?\s*:/i.test(joined)
    ) {
      return true;
    }
    return false;
  });

  if (stubIdx < 0) return sections;

  const stubSec = sections[stubIdx];
  const stubText = (stubSec.blocks ?? [])
    .map((b) => b.text ?? (Array.isArray(b.lines) ? b.lines.join(' ') : ''))
    .join(' ');
  const wantsCommon = /\bcommon\s+of\b/i.test(stubText);
  const wantsSundayW1 = /sunday,?\s*week\s*i\b/i.test(stubText);

  const commonPsalmBodies = commonSections.filter(isEnglishPsalmodyBodySection);
  const sundayW1PsalmBodies = sundayW1Sections.filter(isEnglishPsalmodyBodySection);
  const weekdayPsalmBodies = weekdayPsalterSections.filter(isEnglishPsalmodyBodySection);

  let chosenBodies: PdfHourSection[];
  if (wantsCommon && commonPsalmBodies.length > 0) {
    chosenBodies = commonPsalmBodies;
  } else if (wantsSundayW1 && sundayW1PsalmBodies.length > 0) {
    chosenBodies = sundayW1PsalmBodies;
  } else if (isMidday && weekdayPsalmBodies.length > 0) {
    chosenBodies = weekdayPsalmBodies;
  } else if (commonPsalmBodies.length > 0) {
    chosenBodies = commonPsalmBodies;
  } else if (weekdayPsalmBodies.length > 0) {
    chosenBodies = weekdayPsalmBodies;
  } else {
    chosenBodies = sundayW1PsalmBodies;
  }

  const hydratedPsalms = clonePdfSections(chosenBodies);
  if (hydratedPsalms.length === 0) return sections;

  const properAntiphons = extractAntiphonFromStubBlocks(stubSec.blocks ?? []);
  if (properAntiphons.length > 0) {
    if (properAntiphons.length === 1 && isMidday) {
      // Single antiphon framing the 3 Midday psalms
      const singleAnt = properAntiphons[0];
      for (let i = 0; i < hydratedPsalms.length; i++) {
        const blocks = hydratedPsalms[i].blocks.filter((b) => b.type !== 'antiphon');
        if (i === 0) {
          blocks.unshift({ type: 'antiphon', role: 'ALL', label: 'Ant.', text: singleAnt });
        }
        if (i === hydratedPsalms.length - 1) {
          blocks.push({ type: 'antiphon', role: 'ALL', label: 'Ant.', text: singleAnt });
        }
        hydratedPsalms[i] = { ...hydratedPsalms[i], blocks };
      }
    } else {
      for (let i = 0; i < hydratedPsalms.length; i++) {
        const ant = properAntiphons[i] ?? properAntiphons[0];
        if (!ant) continue;
        const blocks = hydratedPsalms[i].blocks.filter((b) => b.type !== 'antiphon');
        blocks.unshift({
          type: 'antiphon',
          role: 'ALL',
          label: properAntiphons.length >= 3 ? `Ant. ${i + 1}` : 'Ant.',
          text: ant,
        });
        blocks.push({ type: 'antiphon', role: 'ALL', label: 'Ant.', text: ant });
        hydratedPsalms[i] = { ...hydratedPsalms[i], blocks };
      }
    }
  }

  const next = clonePdfSections(sections);
  next.splice(stubIdx, 1, ...hydratedPsalms);
  return next;
}

/**
 * Hydrates a stub English `Invitatory · Psalm 95` section (antiphon + rubric only, no psalm verses)
 * with the full Psalm 95 blocks from `ordinary-rites.json` while preserving the proper antiphon.
 */
function hydrateEnglishInvitatoryStub(
  sections: PdfHourSection[],
  ordinaryRites: KpvEnOrdinaryRitesData | null
): PdfHourSection[] {
  const ps95 = ordinaryRites?.invitatoryPsalms?.PSALM_95;
  if (!ps95?.blocks?.length) return sections;

  return sections.map((sec) => {
    if (!EN_INVITATORY_RE.test((sec.title ?? '').trim())) return sec;
    const hasVerses = (sec.blocks ?? []).some((b) => b.type === 'verse');
    if (hasVerses) return sec;

    const antBlock = (sec.blocks ?? []).find((b) => b.type === 'antiphon' && b.text?.trim());
    const antText = antBlock?.text?.trim() ?? '';

    const hydratedBlocks: StructuredLiturgyBlock[] = [];
    if (antText) {
      hydratedBlocks.push({ type: 'antiphon', role: 'ALL', label: 'Ant.', text: antText });
    }
    hydratedBlocks.push({
      type: 'rubric',
      label: 'PSALM_HEADER',
      psalmTitle: 'Psalm 95',
      psalmSubtitle: 'Venite, exultemus · A call to praise God',
      lines: ['Psalm 95', 'Venite, exultemus · A call to praise God'],
    });
    let stanzaIdx = 0;
    for (const blk of ps95.blocks) {
      if (blk.type !== 'verse') continue;
      if (/^Psalm\s+95$/i.test((blk.lines?.[0] ?? blk.text ?? '').trim())) continue;
      stanzaIdx += 1;
      hydratedBlocks.push({
        ...blk,
        role: stanzaIdx % 2 === 1 ? 'CHOIR_1' : 'CHOIR_2',
        stanza: stanzaIdx,
        ...(Array.isArray(blk.lines) ? { lines: [...blk.lines] } : {}),
      });
    }
    return {
      ...sec,
      citation: sec.citation ?? ps95.citation,
      blocks: hydratedBlocks,
    };
  });
}

/**
 * Expands inline "BENEDICTUS (Canticle of Zechariah)\nAntiphon: ..." or
 * "MAGNIFICAT (Canticle of Mary)\nAntiphon: ..." paragraphs embedded inside a Feast/Common
 * Responsory or Short Reading section, AND hydrates stub Gospel Canticle sections
 * (antiphon + "Full text of the Canticle of ..." rubric without verses) using ordinary-rites.json.
 */
function expandInlineEnglishGospelCanticle(
  sections: PdfHourSection[],
  activeHour: LiturgicalHourType,
  ordinaryRites: KpvEnOrdinaryRitesData | null
): PdfHourSection[] {
  const isMorning = activeHour === 'MORNING_PRAYER';
  const isEvening = activeHour === 'EVENING_PRAYER_1' || activeHour === 'EVENING_PRAYER_2';
  if (!isMorning && !isEvening) return sections;

  const canticleTemplate = isMorning ? ordinaryRites?.benedictus : ordinaryRites?.magnificat;
  if (!canticleTemplate) return sections;

  // Case A: Gospel Canticle section already exists — hydrate if it is a stub without verse blocks
  if (sections.some((s) => EN_GOSPEL_CANTICLE_RE.test((s.title ?? '').trim()))) {
    return sections.map((sec) => {
      if (!EN_GOSPEL_CANTICLE_RE.test((sec.title ?? '').trim())) return sec;
      const hasVerses = (sec.blocks ?? []).some((b) => b.type === 'verse');
      if (hasVerses) return sec;

      const antBlocks = (sec.blocks ?? []).filter((b) => b.type === 'antiphon' && b.text?.trim());
      const nonStubBlocks = (sec.blocks ?? []).filter(
        (b) =>
          b.type !== 'antiphon' &&
          !(b.type === 'rubric' && /Full\s+text\s+of\s+the\s+Canticle/i.test(b.text ?? ''))
      );
      const templateBlocks = canticleTemplate.blocks.map((b) => ({
        ...b,
        ...(Array.isArray(b.lines) ? { lines: [...b.lines] } : {}),
      }));
      const openingAnt = antBlocks[0]
        ? { ...antBlocks[0], role: antBlocks[0].role ?? ('ALL' as const), label: antBlocks[0].label ?? 'Ant.' }
        : null;
      return {
        ...sec,
        citation: sec.citation ?? canticleTemplate.citation,
        blocks: [
          ...(openingAnt ? [openingAnt] : []),
          ...nonStubBlocks,
          ...templateBlocks,
        ],
      };
    });
  }

  // Case B: Inline BENEDICTUS / MAGNIFICAT paragraph inside Responsory or Short Reading
  const headingPattern = isMorning
    ? /(?:^|\n)\s*BENEDICTUS(?:\s*\([^)]*\))?\s*(?:\n|\s+)(?:Ant(?:iphon)?\.?\s*:\s*)?([\s\S]+)$/i
    : /(?:^|\n)\s*MAGNIFICAT(?:\s*\([^)]*\))?\s*(?:\n|\s+)(?:Ant(?:iphon)?\.?\s*:\s*)?([\s\S]+)$/i;

  const out: PdfHourSection[] = [];
  for (const sec of sections) {
    let extractedAntiphon: string | null = null;
    const keptBlocks: StructuredLiturgyBlock[] = [];
    for (let i = 0; i < sec.blocks.length; i++) {
      const blk = sec.blocks[i];
      if (blk.type === 'paragraph' && blk.text) {
        const trimmed = blk.text.trim();
        if (
          (isMorning && /^BENEDICTUS\b/i.test(trimmed)) ||
          (isEvening && /^MAGNIFICAT\b/i.test(trimmed))
        ) {
          const match = trimmed.match(headingPattern);
          if (match && match[1]?.trim()) {
            extractedAntiphon = match[1].trim();
            continue;
          }
          // Sometimes "MAGNIFICAT (Canticle of Mary)" is one paragraph and "Antiphon: ..." is the next
          const nextBlk = sec.blocks[i + 1];
          if (nextBlk?.type === 'paragraph' && /^Ant(?:iphon)?\.?\s*:/i.test((nextBlk.text ?? '').trim())) {
            extractedAntiphon = (nextBlk.text ?? '').replace(/^Ant(?:iphon)?\.?\s*:\s*/i, '').trim();
            i += 1;
            continue;
          }
        }
      }
      keptBlocks.push(blk);
    }

    if (keptBlocks.length > 0) {
      out.push({ ...sec, blocks: keptBlocks });
    }
    if (extractedAntiphon) {
      out.push({
        id: `${sec.id}-gospel-canticle`,
        title: canticleTemplate.title,
        citation: canticleTemplate.citation,
        blocks: [
          { type: 'antiphon', role: 'ALL', label: 'Ant.', text: extractedAntiphon },
          ...canticleTemplate.blocks.map((b) => ({
            ...b,
            ...(Array.isArray(b.lines) ? { lines: [...b.lines] } : {}),
          })),
        ],
      });
    }
  }
  return out;
}

function isFullEnglishHour(sections: PdfHourSection[] | undefined): sections is PdfHourSection[] {
  if (!Array.isArray(sections) || sections.length < 4) return false;
  return sections.some((s) =>
    /^(?:Psalmody|Psalm\s+\d+|Short\s+Reading|Responsory|Intercessions)/i.test(
      (s.title ?? '').trim()
    )
  );
}

/**
 * Pure helper that merges an English Sanctorale entry (full Feast/Solemnity OR partial Memorial
 * such as 09-27 St. Vincent de Paul with Benedictus/Magnificat Antiphon + Concluding Prayer)
 * cleanly with the English 4-Week Psalter and/or Common of Saints base hour.
 */
export function mergeEnglishMemorialOrFeastWithBase(params: {
  basePsalterSections: PdfHourSection[];
  sundayW1Sections: PdfHourSection[];
  commonSections: PdfHourSection[];
  commonCollectSection?: PdfHourSection;
  entry: KpvSanctoraleEntry;
  activeHour: LiturgicalHourType;
  isMemorial: boolean;
  ordinaryRites?: KpvEnOrdinaryRitesData | null;
}): PdfHourSection[] {
  const {
    basePsalterSections,
    sundayW1Sections,
    commonSections,
    commonCollectSection,
    entry,
    activeHour,
    isMemorial,
    ordinaryRites = null,
  } = params;

  const lookupHour: LiturgicalHourType =
    activeHour === 'EVENING_PRAYER_1' && !entry.hours[activeHour]
      ? 'EVENING_PRAYER_2'
      : activeHour;
  const properHour = entry.hours?.[lookupHour];
  const properCollect =
    (entry.properSections ?? []).find((s) =>
      EN_CONCLUDING_PRAYER_RE.test((s?.title ?? '').trim())
    ) ??
    (commonCollectSection && commonCollectSection.blocks?.length
      ? {
          ...commonCollectSection,
          blocks: commonCollectSection.blocks[0]
            ? [{ ...commonCollectSection.blocks[0] }]
            : [...commonCollectSection.blocks],
        }
      : undefined);

  const isRealEnglishIntercessions = (sec: PdfHourSection | undefined): boolean => {
    if (!sec || !EN_INTERCESSIONS_RE.test((sec.title ?? '').trim())) return false;
    if (!Array.isArray(sec.blocks) || sec.blocks.length === 0) return false;
    const joined = sec.blocks
      .map((b) => `${b.text ?? ''} ${b.leader ?? ''} ${b.people ?? ''}`)
      .join(' ')
      .trim();
    if (/^(?:intercessions\s+)?from\s+the\s+(?:evening\s+prayer|common|morning\s+prayer)\b/i.test(joined)) {
      return false;
    }
    return sec.blocks.length >= 2 || joined.length >= 80;
  };

  // Case A: Full proper English hour (Solemnity / major Feast like 03-19, 08-06, 08-10, 08-15, 09-14, 09-29, 11-01)
  // Memorials (isMemorial === true) ALWAYS preserve weekday/seasonal Psalmody via Case B even when they
  // provide proper Short Reading, Responsory, Benedictus, Intercessions, and Concluding Prayer (e.g., 01-02 Sts. Basil & Gregory).
  if (!isMemorial && isFullEnglishHour(properHour)) {
    let resolved = clonePdfSections(properHour);

    const ep2Sections = Array.isArray(entry.hours?.EVENING_PRAYER_2)
      ? entry.hours.EVENING_PRAYER_2
      : [];
    const ep2Hymn = ep2Sections.find(
      (s) => EN_HYMN_RE.test((s.title ?? '').trim()) && s.blocks.some((b) => b.type === 'verse')
    );
    const commonHymn = commonSections.find(
      (s) => EN_HYMN_RE.test((s.title ?? '').trim()) && s.blocks.some((b) => b.type === 'verse')
    );
    const fallbackHymn = commonHymn ?? sundayW1Sections.find(
      (s) => EN_HYMN_RE.test((s.title ?? '').trim()) && s.blocks.some((b) => b.type === 'verse')
    );

    // Replace stub Hymn rubrics ("Hymn from the Evening Prayer II.", "Hymn, from the common of...")
    resolved = resolved.map((sec) => {
      if (EN_HYMN_RE.test((sec.title ?? '').trim()) && !sec.blocks.some((b) => b.type === 'verse')) {
        const stubText = sec.blocks.map((b) => b.text ?? '').join(' ');
        const prefersEp2 = /evening\s+prayer\s*ii\b/i.test(stubText);
        const chosenHymn = (prefersEp2 ? ep2Hymn : undefined) ?? commonHymn ?? ep2Hymn ?? fallbackHymn;
        if (chosenHymn) {
          return { ...chosenHymn, id: `${entry.id}-enriched-hymn`, blocks: [...chosenHymn.blocks] };
        }
      }
      return sec;
    });

    // If Morning/Evening Prayer omits Hymn entirely (e.g. 08-10 St. Lawrence Morning Prayer), insert Common Hymn
    const isMorningOrEvening =
      activeHour === 'MORNING_PRAYER' ||
      activeHour === 'EVENING_PRAYER_1' ||
      activeHour === 'EVENING_PRAYER_2';
    if (isMorningOrEvening && !resolved.some((s) => EN_HYMN_RE.test((s.title ?? '').trim())) && fallbackHymn) {
      const invIdx = resolved.findIndex((s) => EN_INVITATORY_RE.test((s.title ?? '').trim()));
      const introIdx = resolved.findIndex((s) => EN_INTRO_RE.test((s.title ?? '').trim()));
      const insertAt = invIdx >= 0 ? invIdx + 1 : introIdx >= 0 ? introIdx + 1 : 0;
      resolved.splice(insertAt, 0, {
        ...fallbackHymn,
        id: `${entry.id}-common-hymn`,
        blocks: [...fallbackHymn.blocks],
      });
    }

    resolved = hydrateEnglishStubPsalmody({
      sections: resolved,
      sundayW1Sections,
      weekdayPsalterSections: basePsalterSections,
      commonSections,
      activeHour,
    });
    resolved = expandInlineEnglishGospelCanticle(resolved, activeHour, ordinaryRites);

    // Enrich missing or stub Intercessions on Morning / Evening Prayer I & II from EP2 / Common / Sunday W1
    if (isMorningOrEvening) {
      const interIdx = resolved.findIndex((s) => EN_INTERCESSIONS_RE.test((s.title ?? '').trim()));
      const existingInter = interIdx >= 0 ? resolved[interIdx] : undefined;
      if (!isRealEnglishIntercessions(existingInter)) {
        const stubText = (existingInter?.blocks ?? []).map((b) => b.text ?? '').join(' ');
        const prefersEp2 = /evening\s+prayer\s*ii\b/i.test(stubText);
        const ep2Inter = ep2Sections.find(isRealEnglishIntercessions);
        const commonInter = commonSections.find(isRealEnglishIntercessions);
        const sunW1Inter = sundayW1Sections.find(isRealEnglishIntercessions);
        const baseInter = basePsalterSections.find(isRealEnglishIntercessions);
        const chosenInter =
          (prefersEp2 ? ep2Inter : undefined) ??
          commonInter ??
          ep2Inter ??
          sunW1Inter ??
          baseInter;

        if (chosenInter) {
          const enrichedInter: PdfHourSection = {
            ...chosenInter,
            id: `${entry.id}-enriched-intercessions`,
            blocks: chosenInter.blocks.map((b) => ({
              ...b,
              ...(Array.isArray(b.lines) ? { lines: [...b.lines] } : {}),
            })),
          };
          if (interIdx >= 0) {
            resolved[interIdx] = enrichedInter;
          } else {
            const insertBeforeIdx = resolved.findIndex(
              (s) =>
                EN_LORDS_PRAYER_RE.test((s.title ?? '').trim()) ||
                EN_CONCLUDING_PRAYER_RE.test((s.title ?? '').trim()) ||
                EN_DISMISSAL_RE.test((s.title ?? '').trim())
            );
            if (insertBeforeIdx >= 0) {
              resolved.splice(insertBeforeIdx, 0, enrichedInter);
            } else {
              resolved.push(enrichedInter);
            }
          }
        }
      }
    }

    // Ensure Midday hours have a daytime hymn when omitted in Sanctorale
    if (
      (activeHour === 'MIDDAY_TERCE' ||
        activeHour === 'MIDDAY_SEXT' ||
        activeHour === 'MIDDAY_NONE') &&
      !resolved.some((s) => EN_HYMN_RE.test((s.title ?? '').trim()))
    ) {
      const psalterHymn = basePsalterSections.find((s) => EN_HYMN_RE.test((s.title ?? '').trim()));
      const riteHymn = ordinaryRites?.daytimeHymns?.[activeHour];
      const hymnToInsert: PdfHourSection | null = psalterHymn
        ? { ...psalterHymn, blocks: [...psalterHymn.blocks] }
        : riteHymn
          ? { id: `${entry.id}-midday-hymn`, title: riteHymn.title, blocks: [...riteHymn.blocks] }
          : null;
      if (hymnToInsert) {
        const introIdx = resolved.findIndex((s) => EN_INTRO_RE.test((s.title ?? '').trim()));
        resolved.splice(introIdx >= 0 ? introIdx + 1 : 0, 0, hymnToInsert);
      }
    }

    if (
      properCollect &&
      !resolved.some((s) => EN_CONCLUDING_PRAYER_RE.test((s.title ?? '').trim()))
    ) {
      const dismissalIdx = resolved.findIndex((s) => EN_DISMISSAL_RE.test((s.title ?? '').trim()));
      const collectCopy: PdfHourSection = {
        ...properCollect,
        id: `${entry.id}-proper-collect`,
        title: 'Concluding Prayer',
      };
      if (dismissalIdx >= 0) {
        resolved.splice(dismissalIdx, 0, collectCopy);
      } else {
        resolved.push(collectCopy);
      }
    }
    return resolved;
  }

  // Case B: Partial proper English hour (e.g. 09-27 St. Vincent de Paul with Benedictus/Magnificat + Concluding Prayer)
  // OR empty hours (e.g. 09-30 St. Jerome with Concluding Prayer only).
  let base: PdfHourSection[];
  if (!isMemorial && commonSections.length >= 4) {
    base = hydrateEnglishStubPsalmody({
      sections: clonePdfSections(commonSections),
      sundayW1Sections,
      weekdayPsalterSections: basePsalterSections,
      activeHour,
    });
    base = expandInlineEnglishGospelCanticle(base, activeHour, ordinaryRites);
  } else {
    base = clonePdfSections(basePsalterSections);
  }

  if (base.length === 0 && commonSections.length > 0) {
    base = hydrateEnglishStubPsalmody({
      sections: clonePdfSections(commonSections),
      sundayW1Sections,
      weekdayPsalterSections: basePsalterSections,
      activeHour,
    });
    base = expandInlineEnglishGospelCanticle(base, activeHour, ordinaryRites);
  }

  if (base.length === 0) {
    return Array.isArray(properHour) ? clonePdfSections(properHour) : [];
  }

  const replaceSectionMatching = (
    target: PdfHourSection[],
    matcher: RegExp,
    replacement: PdfHourSection,
    insertBefore?: RegExp
  ): PdfHourSection[] => {
    const idx = target.findIndex((s) => matcher.test((s.title ?? '').trim()));
    if (idx >= 0) {
      target[idx] = replacement;
      return target;
    }
    if (insertBefore) {
      const beforeIdx = target.findIndex((s) => insertBefore.test((s.title ?? '').trim()));
      if (beforeIdx >= 0) {
        target.splice(beforeIdx, 0, replacement);
        return target;
      }
    }
    target.push(replacement);
    return target;
  };

  let appliedProperCollect = false;
  let appliedProperHymn = false;
  const properSectionsList: PdfHourSection[] = Array.isArray(properHour) ? properHour : [];

  for (const sec of properSectionsList) {
    const title = (sec.title ?? '').trim();
    if (!title || !Array.isArray(sec.blocks) || sec.blocks.length === 0) continue;

    if (EN_GOSPEL_CANTICLE_RE.test(title)) {
      const cleanedCanticle = cleanEnglishGospelCanticleSection({
        ...sec,
        blocks: [...sec.blocks],
      });
      const hasCanticleVerses = cleanedCanticle.blocks.some((b) => b.type === 'verse');
      if (hasCanticleVerses) {
        base = replaceSectionMatching(
          base,
          EN_GOSPEL_CANTICLE_RE,
          cleanedCanticle,
          EN_INTERCESSIONS_RE
        );
      } else {
        const properAnts = extractAntiphonFromStubBlocks(cleanedCanticle.blocks);
        const cantIdx = base.findIndex((s) => EN_GOSPEL_CANTICLE_RE.test((s.title ?? '').trim()));
        if (properAnts.length > 0 && cantIdx >= 0) {
          const existing = base[cantIdx];
          const nonAnt = existing.blocks.filter(
            (b) =>
              b.type !== 'antiphon' &&
              !(b.type === 'rubric' && EN_PROPER_SUNDAY_ANT_PLACEHOLDER_RE.test(b.text ?? ''))
          );
          base[cantIdx] = {
            ...existing,
            blocks: [
              { type: 'antiphon', role: 'ALL', label: 'Ant.', text: properAnts[0] },
              ...nonAnt,
              { type: 'antiphon', role: 'ALL', label: 'Ant.', text: properAnts[0] },
            ],
          };
        } else {
          base = replaceSectionMatching(
            base,
            EN_GOSPEL_CANTICLE_RE,
            cleanedCanticle,
            EN_INTERCESSIONS_RE
          );
        }
      }
      continue;
    }

    // Some Memorials (e.g. 09-16 Sts. Cornelius & Cyprian) encode their Benedictus/Magnificat
    // antiphon inside a stub "Introduction" section containing a single rubric "Antiphon: ...".
    if (EN_INTRO_RE.test(title)) {
      const stubAnts = extractAntiphonFromStubBlocks(sec.blocks);
      if (stubAnts.length > 0 && !sec.blocks.some((b) => b.type === 'response')) {
        const cantIdx = base.findIndex((s) => EN_GOSPEL_CANTICLE_RE.test((s.title ?? '').trim()));
        if (cantIdx >= 0) {
          const existing = base[cantIdx];
          const nonAnt = existing.blocks.filter(
            (b) =>
              b.type !== 'antiphon' &&
              !(b.type === 'rubric' && EN_PROPER_SUNDAY_ANT_PLACEHOLDER_RE.test(b.text ?? ''))
          );
          base[cantIdx] = {
            ...existing,
            blocks: [
              { type: 'antiphon', role: 'ALL', label: 'Ant.', text: stubAnts[0] },
              ...nonAnt,
            ],
          };
        }
      }
      continue;
    }

    if (EN_HYMN_RE.test(title) && sec.blocks.some((b) => b.type === 'verse')) {
      appliedProperHymn = true;
      base = replaceSectionMatching(
        base,
        EN_HYMN_RE,
        { ...sec, blocks: [...sec.blocks] },
        EN_PSALM_SECTION_RE
      );
      continue;
    }
    if (EN_SHORT_READING_RE.test(title)) {
      base = replaceSectionMatching(
        base,
        EN_SHORT_READING_RE,
        { ...sec, blocks: [...sec.blocks] },
        EN_RESPONSORY_RE
      );
      continue;
    }
    if (EN_RESPONSORY_RE.test(title)) {
      base = replaceSectionMatching(
        base,
        EN_RESPONSORY_RE,
        { ...sec, blocks: [...sec.blocks] },
        EN_GOSPEL_CANTICLE_RE
      );
      continue;
    }
    if (EN_INTERCESSIONS_RE.test(title)) {
      base = replaceSectionMatching(
        base,
        EN_INTERCESSIONS_RE,
        { ...sec, blocks: [...sec.blocks] },
        EN_LORDS_PRAYER_RE
      );
      continue;
    }
    if (EN_CONCLUDING_PRAYER_RE.test(title)) {
      appliedProperCollect = true;
      base = replaceSectionMatching(
        base,
        EN_CONCLUDING_PRAYER_RE,
        { ...sec, id: `${entry.id}-proper-collect`, title: 'Concluding Prayer', blocks: [...sec.blocks] },
        EN_DISMISSAL_RE
      );
    }
  }

  // Memorial Hymn Priority (GILH): for Morning Prayer & Evening Prayer II, if properHour did not
  // supply a real Hymn, use the matched Common of Saints Hymn rather than letting a seasonal
  // weekday or psalter Hymn override the Memorial's Common Hymn.
  if (
    isMemorial &&
    !appliedProperHymn &&
    (activeHour === 'MORNING_PRAYER' || activeHour === 'EVENING_PRAYER_2')
  ) {
    const commonHymn = commonSections.find(
      (s) =>
        EN_HYMN_RE.test((s?.title ?? '').trim()) &&
        Array.isArray(s.blocks) &&
        s.blocks.some((b) => b.type === 'verse')
    );
    if (commonHymn) {
      base = replaceSectionMatching(
        base,
        EN_HYMN_RE,
        {
          ...commonHymn,
          id: `${entry.id}-common-hymn`,
          blocks: commonHymn.blocks.map((b) => ({
            ...b,
            ...(Array.isArray(b.lines) ? { lines: [...b.lines] } : {}),
          })),
        },
        EN_PSALM_SECTION_RE
      );
    }
  }

  if (!appliedProperCollect && properCollect && properCollect.blocks.length > 0) {
    base = replaceSectionMatching(
      base,
      EN_CONCLUDING_PRAYER_RE,
      {
        ...properCollect,
        id: `${entry.id}-proper-collect`,
        title: 'Concluding Prayer',
        blocks: [...properCollect.blocks],
      },
      EN_DISMISSAL_RE
    );
  }

  return base;
}

const EN_SEASONAL_FEAST_SLUGS = new Set<string>([
  'seasonal-default',
  'ash-wednesday',
  'holy-family',
  'epiphany',
  'epiphany-of-the-lord',
  'baptism-of-the-lord',
  'christmas-day',
  'nativity-of-the-lord',
  'palm-sunday',
  'monday-holy-week',
  'tuesday-holy-week',
  'wednesday-holy-week',
  'holy-thursday',
  'good-friday',
  'holy-saturday',
  'easter-sunday',
  'monday-easter-octave',
  'tuesday-easter-octave',
  'wednesday-easter-octave',
  'thursday-easter-octave',
  'friday-easter-octave',
  'saturday-easter-octave',
  'divine-mercy-sunday',
  'ascension',
  'ascension-of-the-lord',
  'pentecost',
  'pentecost-sunday',
]);

const EN_DOXOLOGY_TEXT =
  'Glory to the Father, and to the Son, and to the Holy Spirit: as it was in the beginning, is now, and will be for ever. Amen.';

function splitEnParagraphs(text: string): StructuredLiturgyBlock[] {
  return text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => ({ type: 'paragraph' as const, text: p }));
}

function buildVincentianEnHymnBlocks(hymn: VincentianEnHymn): StructuredLiturgyBlock[] {
  const blocks: StructuredLiturgyBlock[] = hymn.stanzas.map((lines, idx) => ({
    type: 'verse',
    role: 'ALL',
    stanza: idx + 1,
    lines: [...lines],
  }));
  if (hymn.credit) {
    blocks.push({ type: 'rubric', text: hymn.credit });
  }
  return blocks;
}

/**
 * Builds complete English Liturgy of the Hours sections for CM & DC Full Offices
 * (St. Louise de Marillac, St. Vincent de Paul, Translation of Relics of St. Vincent,
 * and Our Lady of the Miraculous Medal).
 */
export function buildVincentianEnFullHourSections(params: {
  proper: VincentianProperEnRecord;
  officeRecord: VincentianProperEnRecord;
  hourData: VincentianEnFullHour;
  activeHour: LiturgicalHourType;
  ordinaryRites: KpvEnOrdinaryRitesData | null;
  sundayW1Sections: PdfHourSection[];
  pastorsEp1Sections: PdfHourSection[];
}): PdfHourSection[] {
  const {
    proper,
    officeRecord,
    hourData,
    activeHour,
    ordinaryRites,
    sundayW1Sections,
    pastorsEp1Sections,
  } = params;

  const sections: PdfHourSection[] = [];
  const isMorning = activeHour === 'MORNING_PRAYER';

  // 1. Introduction
  const introBlocks: StructuredLiturgyBlock[] =
    isMorning && ordinaryRites?.morningIntro?.length
      ? ordinaryRites.morningIntro.map((b) => ({ ...b }))
      : !isMorning && ordinaryRites?.hourIntro?.length
        ? ordinaryRites.hourIntro.map((b) => ({ ...b }))
        : isMorning
          ? [
              {
                type: 'response',
                role: 'ALL',
                leader: 'Lord, open my lips.',
                people: 'And my mouth shall proclaim your praise.',
              },
              {
                type: 'response',
                role: 'ALL',
                leader: 'Glory to the Father, and to the Son, and to the Holy Spirit:',
                people: 'as it was in the beginning, is now, and will be for ever. Amen.',
              },
            ]
          : [
              {
                type: 'response',
                role: 'ALL',
                leader: 'God, come to my assistance.',
                people: 'Lord, make haste to help me.',
              },
              {
                type: 'response',
                role: 'ALL',
                leader: 'Glory to the Father, and to the Son, and to the Holy Spirit:',
                people: 'as it was in the beginning, is now, and will be for ever. Amen. Alleluia.',
              },
            ];

  sections.push({
    id: 'vf-en-intro',
    title: 'Introduction',
    blocks: introBlocks,
  });

  // 2. Invitatory (Morning Prayer)
  if (isMorning && officeRecord.invitatoryAntiphonEn) {
    const invAnt = officeRecord.invitatoryAntiphonEn;
    const invTemplate = ordinaryRites?.invitatoryPsalms?.PSALM_95;
    const invBlocks: StructuredLiturgyBlock[] = [
      { type: 'antiphon', role: 'ALL', label: 'Ant.', text: invAnt },
      {
        type: 'rubric',
        label: 'PSALM_HEADER',
        psalmTitle: 'Psalm 95',
        psalmSubtitle: 'Venite, exultemus · A call to praise God',
        lines: ['Psalm 95', 'Venite, exultemus · A call to praise God'],
      },
    ];
    if (invTemplate?.blocks?.length) {
      let stanzaIdx = 0;
      for (const blk of invTemplate.blocks) {
        if (blk.type !== 'verse') continue;
        if (/^Psalm\s+95$/i.test((blk.lines?.[0] ?? blk.text ?? '').trim())) continue;
        stanzaIdx += 1;
        invBlocks.push({
          ...blk,
          role: stanzaIdx % 2 === 1 ? 'CHOIR_1' : 'CHOIR_2',
          stanza: stanzaIdx,
          ...(Array.isArray(blk.lines) ? { lines: [...blk.lines] } : {}),
        });
      }
    }
    sections.push({
      id: 'vf-en-invitatory',
      title: 'Invitatory · Psalm 95',
      citation: 'Psalm 95',
      blocks: invBlocks,
    });
  }

  // 3. Hymn (+ optional alternative hymn from the CM & DC Propers booklet)
  const primaryHymnBlocks = buildVincentianEnHymnBlocks(hourData.hymn);
  const alternativeBlocks = hourData.alternativeHymn
    ? [
        {
          label: hourData.hymn.title ?? 'Primary Hymn',
          blocks: primaryHymnBlocks,
        },
        {
          label: hourData.alternativeHymn.title ?? 'Alternative Hymn',
          blocks: buildVincentianEnHymnBlocks(hourData.alternativeHymn),
        },
      ]
    : undefined;

  sections.push({
    id: 'vf-en-hymn',
    title: 'Hymn',
    blocks: primaryHymnBlocks,
    ...(alternativeBlocks ? { alternativeBlocks } : {}),
  });

  // 4. Psalmody (Inline or Hydrated from Sunday Week I / Common of Pastors EP1)
  if (hourData.psalmodySource === 'INLINE' && hourData.inlinePsalms?.length) {
    hourData.inlinePsalms.forEach((psalm, idx) => {
      const pBlocks: StructuredLiturgyBlock[] = [
        { type: 'antiphon', role: 'ALL', label: psalm.antiphonLabel, text: psalm.antiphon },
        ...psalm.stanzas.map((lines, sIdx) => ({
          type: 'verse' as const,
          role: 'ALL' as const,
          stanza: sIdx + 1,
          lines: [...lines],
        })),
      ];
      if (psalm.includeDoxology !== false) {
        pBlocks.push({ type: 'doxology', role: 'ALL', text: EN_DOXOLOGY_TEXT });
      }
      pBlocks.push({
        type: 'antiphon',
        role: 'ALL',
        label: psalm.antiphonLabel,
        text: psalm.antiphon,
      });
      sections.push({
        id: `vf-en-psalm-${idx + 1}`,
        title: psalm.title,
        citation: psalm.citation,
        blocks: pBlocks,
      });
    });
  } else {
    const sourcePool =
      hourData.psalmodySource === 'COMMON_PASTORS_EP1' ? pastorsEp1Sections : sundayW1Sections;
    const hydratedBodies = clonePdfSections(sourcePool.filter(isEnglishPsalmodyBodySection));
    const antiphons = hourData.antiphons ?? ['', '', ''];
    hydratedBodies.forEach((psalmSec, idx) => {
      const ant = antiphons[idx]?.trim();
      const cleanedBlocks = psalmSec.blocks.filter((b) => b.type !== 'antiphon');
      if (ant) {
        cleanedBlocks.unshift({
          type: 'antiphon',
          role: 'ALL',
          label: `Ant. ${idx + 1}`,
          text: ant,
        });
        cleanedBlocks.push({
          type: 'antiphon',
          role: 'ALL',
          label: `Ant. ${idx + 1}`,
          text: ant,
        });
      }
      sections.push({
        ...psalmSec,
        id: `vf-en-psalm-${idx + 1}`,
        blocks: cleanedBlocks,
      });
    });
  }

  // 5. Short Reading
  sections.push({
    id: 'vf-en-short-reading',
    title: 'Short Reading',
    citation: hourData.shortReading.citation,
    blocks: splitEnParagraphs(hourData.shortReading.text),
  });

  // 6. Responsory
  sections.push({
    id: 'vf-en-responsory',
    title: 'Responsory',
    citation: hourData.responsory.citation,
    blocks: [
      {
        type: 'response',
        role: 'ALL',
        leader: hourData.responsory.v1,
        people: hourData.responsory.r1,
      },
      {
        type: 'response',
        role: 'ALL',
        leader: hourData.responsory.v2,
        people: hourData.responsory.r2,
      },
      {
        type: 'response',
        role: 'ALL',
        leader: 'Glory to the Father, and to the Son, and to the Holy Spirit.',
        people: hourData.responsory.gloryResponse,
      },
    ],
  });

  // 7. Gospel Canticle (Benedictus / Magnificat)
  const isBenedictus = hourData.gospelCanticle.kind === 'BENEDICTUS';
  const canticleTemplate = isBenedictus ? ordinaryRites?.benedictus : ordinaryRites?.magnificat;
  const canticleBlocks: StructuredLiturgyBlock[] = [
    { type: 'antiphon', role: 'ALL', label: 'Ant.', text: hourData.gospelCanticle.antiphon },
  ];
  if (canticleTemplate?.blocks?.length) {
    let hasDoxology = false;
    for (const blk of canticleTemplate.blocks) {
      if (blk.type === 'doxology') {
        hasDoxology = true;
        canticleBlocks.push({ ...blk });
        continue;
      }
      if (blk.type === 'verse' && Array.isArray(blk.lines)) {
        const cleanedLines = blk.lines.map((ln) => ln.replace(/\s*Glory\s+to[….]+$/i, '').trim());
        canticleBlocks.push({ ...blk, lines: cleanedLines });
        continue;
      }
      canticleBlocks.push({
        ...blk,
        ...(Array.isArray(blk.lines) ? { lines: [...blk.lines] } : {}),
      });
    }
    if (!hasDoxology) {
      canticleBlocks.push({ type: 'doxology', role: 'ALL', text: EN_DOXOLOGY_TEXT });
    }
  }
  canticleBlocks.push({
    type: 'antiphon',
    role: 'ALL',
    label: 'Ant.',
    text: hourData.gospelCanticle.antiphon,
  });

  sections.push({
    id: 'vf-en-gospel-canticle',
    title:
      canticleTemplate?.title ??
      (isBenedictus ? 'Canticle of Zechariah (Benedictus)' : 'Canticle of Mary (Magnificat)'),
    citation: canticleTemplate?.citation ?? (isBenedictus ? 'Luke 1:68-79' : 'Luke 1:46-55'),
    blocks: canticleBlocks,
  });

  // 8. Intercessions
  sections.push({
    id: 'vf-en-intercessions',
    title: 'Intercessions',
    blocks: [
      { type: 'paragraph', text: hourData.intercessions.intro },
      { type: 'rubric', text: hourData.intercessions.response },
      ...hourData.intercessions.petitions.map((p) => ({
        type: 'response' as const,
        role: 'ALL' as const,
        leader: p.intention,
        people: p.response,
      })),
    ],
  });

  // 9. The Lord's Prayer
  sections.push({
    id: 'vf-en-lords-prayer',
    title: "The Lord's Prayer",
    blocks: [
      {
        type: 'paragraph',
        text:
          ordinaryRites?.ourFather ??
          'Our Father, Who art in Heaven, hallowed be Thy name; Thy Kingdom come, Thy will be done on earth as it is in Heaven. Give us this day our daily bread; and forgive us our trespasses as we forgive those who trespass against us; and lead us not into temptation, but deliver us from evil.',
      },
    ],
  });

  // 10. Concluding Prayer (uses `proper.concludingPrayerEn` so inherited offices like April 26 use their own Prayer)
  sections.push({
    id: 'vf-en-concluding-prayer',
    title: 'Concluding Prayer',
    blocks: splitEnParagraphs(proper.concludingPrayerEn || hourData.concludingPrayer),
  });

  // 11. Dismissal
  if (ordinaryRites?.dismissal?.length) {
    sections.push({
      id: 'vf-en-dismissal',
      title: 'Dismissal',
      blocks: ordinaryRites.dismissal.map((b) => ({ ...b })),
    });
  }

  return sections;
}

/**
 * Overlays CM & DC English Proper Gospel Canticle Antiphons (when present) and Proper
 * Concluding Prayer onto an English Psalter or General Roman base hour.
 */
export function applyVincentianEnMemorialOverlays(
  sections: PdfHourSection[],
  activeHour: LiturgicalHourType,
  proper: VincentianProperEnRecord
): PdfHourSection[] {
  const next = clonePdfSections(sections);
  const canticleAntiphon =
    activeHour === 'MORNING_PRAYER'
      ? proper.benedictusAntiphonEn
      : activeHour === 'EVENING_PRAYER_1' || activeHour === 'EVENING_PRAYER_2'
        ? proper.magnificatAntiphonEn
        : undefined;

  let replacedCollect = false;
  const collectBlocks = splitEnParagraphs(proper.concludingPrayerEn);

  const updated = next.map((sec): PdfHourSection => {
    const title = (sec.title ?? '').trim();

    if (canticleAntiphon && EN_GOSPEL_CANTICLE_RE.test(title)) {
      const bodyBlocks = sec.blocks.filter(
        (b) =>
          b.type !== 'antiphon' &&
          !(b.type === 'rubric' && EN_PROPER_SUNDAY_ANT_PLACEHOLDER_RE.test(b.text ?? ''))
      );
      return {
        ...sec,
        blocks: [
          { type: 'antiphon', role: 'ALL', label: 'Ant.', text: canticleAntiphon },
          ...bodyBlocks,
          { type: 'antiphon', role: 'ALL', label: 'Ant.', text: canticleAntiphon },
        ],
      };
    }

    if (collectBlocks.length > 0 && EN_CONCLUDING_PRAYER_RE.test(title)) {
      replacedCollect = true;
      return {
        ...sec,
        title: 'Concluding Prayer',
        blocks: collectBlocks,
      };
    }

    return sec;
  });

  if (collectBlocks.length > 0 && !replacedCollect) {
    const collectSec: PdfHourSection = {
      id: `vf-en-collect-${proper.slug}`,
      title: 'Concluding Prayer',
      blocks: collectBlocks,
    };
    const dismissalIdx = updated.findIndex((s) => EN_DISMISSAL_RE.test((s.title ?? '').trim()));
    if (dismissalIdx >= 0) {
      updated.splice(dismissalIdx, 0, collectSec);
    } else {
      updated.push(collectSec);
    }
  }

  return updated;
}

const EN_CANTICLE_STUB_ANTIPHON_RE =
  /^(?:\(Canticle\s+of\s+(?:Mary|Zechariah|Simeon)\)\s*)?(?:Ant(?:iphon)?\.?\s*:?|The\s+antiphon\s+is\s+taken\s+from\s+the\s+office\s+of\s+the\s+day[^]*)$/i;
const EN_CANTICLE_PREFIX_RE =
  /^(?:\(Canticle\s+of\s+(?:Mary|Zechariah|Simeon)\)\s*)+(?:Ant(?:iphon)?\.?\s*:\s*)?/i;
const EN_DEC_O_ANT_RUBRIC_RE = /^December\s+1[789]\s*:|^December\s+2[0-3]\s*:/i;
const EN_CANTICLE_DAY_ANT_RUBRIC_RE =
  /The\s+(?:Magnificat(?:\s+O-)?|Benedictus\s+)?antiphon\s+is\s+taken\s+from\s+the\s+(?:office\s+of\s+the\s+)?day/i;
const EN_MIDDAY_COLLECT_SPILLOVER_RE =
  /^(?:At\s+one\s+of\s+the\s+hours\b|PSALMODY\b|Psalm\s+\d+\b|Antiphon\s+1\b)/i;
const EN_RUBRIC_ANTIPHON_INLINE_RE = /^Antiphon(?:\s+on\s+Psalms)?(?:\s*[:.]\s*|\s+)(.+)$/is;

function cleanEnglishAntiphonText(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed || EN_CANTICLE_STUB_ANTIPHON_RE.test(trimmed)) return '';
  return trimmed.replace(EN_CANTICLE_PREFIX_RE, '').trim();
}

function cleanEnglishConcludingPrayerBlocks(
  blocks: StructuredLiturgyBlock[]
): StructuredLiturgyBlock[] {
  const cleaned: StructuredLiturgyBlock[] = [];
  for (const blk of blocks) {
    const text = (
      blk.text ??
      (Array.isArray(blk.lines) ? blk.lines.join(' ') : '') ??
      ''
    ).trim();
    if (text && EN_MIDDAY_COLLECT_SPILLOVER_RE.test(text)) {
      break;
    }
    cleaned.push({
      ...blk,
      ...(Array.isArray(blk.lines) ? { lines: [...blk.lines] } : {}),
    });
  }
  return cleaned;
}

function cleanEnglishGospelCanticleSection(sec: PdfHourSection): PdfHourSection {
  const cleanedBlocks: StructuredLiturgyBlock[] = [];
  for (const blk of sec.blocks) {
    if (blk.type === 'antiphon') {
      const cleaned = cleanEnglishAntiphonText(blk.text ?? '');
      if (!cleaned) continue;
      cleanedBlocks.push({ ...blk, text: cleaned });
      continue;
    }
    cleanedBlocks.push({
      ...blk,
      ...(Array.isArray(blk.lines) ? { lines: [...blk.lines] } : {}),
    });
  }
  return { ...sec, blocks: cleanedBlocks };
}

function extractEnglishCanticleAntiphonFromHour(
  hourSections: PdfHourSection[] | undefined
): string | null {
  if (!Array.isArray(hourSections)) return null;
  const canticle = hourSections.find((s) => EN_GOSPEL_CANTICLE_RE.test((s.title ?? '').trim()));
  if (!canticle) return null;
  for (const blk of canticle.blocks) {
    if (blk.type === 'antiphon') {
      const cleaned = cleanEnglishAntiphonText(blk.text ?? '');
      if (cleaned) return cleaned;
    }
  }
  return null;
}

function extractEnglishOAntiphonFromEntry(entry: KpvEnSeasonEntry | undefined): string | null {
  return extractEnglishCanticleAntiphonFromHour(entry?.hours?.EVENING_PRAYER_2);
}

function extractEnglishBenedictusAntiphonFromEntry(
  entry: KpvEnSeasonEntry | undefined
): string | null {
  return extractEnglishCanticleAntiphonFromHour(entry?.hours?.MORNING_PRAYER);
}

function injectEnglishCanticleAntiphon(
  sections: PdfHourSection[],
  antiphonText: string
): PdfHourSection[] {
  return clonePdfSections(sections).map((sec) => {
    if (!EN_GOSPEL_CANTICLE_RE.test((sec.title ?? '').trim())) return sec;
    const bodyBlocks = sec.blocks.filter((blk) => {
      if (blk.type === 'antiphon') return false;
      if (blk.type === 'rubric') {
        const txt = (blk.text ?? '').trim();
        if (EN_DEC_O_ANT_RUBRIC_RE.test(txt) || EN_CANTICLE_DAY_ANT_RUBRIC_RE.test(txt)) {
          return false;
        }
      }
      return true;
    });
    return {
      ...sec,
      blocks: [
        { type: 'antiphon', role: 'ALL', label: 'Ant.', text: antiphonText },
        ...bodyBlocks,
        { type: 'antiphon', role: 'ALL', label: 'Ant.', text: antiphonText },
      ],
    };
  });
}

function stripAllAntiphonBlocksFromPsalm(blocks: StructuredLiturgyBlock[]): StructuredLiturgyBlock[] {
  return blocks.filter((b) => {
    if (b.type === 'antiphon') return false;
    if (b.type === 'rubric' && EN_RUBRIC_ANTIPHON_INLINE_RE.test((b.text ?? '').trim())) {
      return false;
    }
    if (isPseudoAntiphonVerseBlock(b)) return false;
    return true;
  });
}

function applySeasonalAntiphonsToDaytimePsalms(
  psalmSections: PdfHourSection[],
  seasonalAntiphons: string[]
): PdfHourSection[] {
  if (psalmSections.length === 0 || seasonalAntiphons.length === 0) return psalmSections;
  const out = clonePdfSections(psalmSections);
  if (seasonalAntiphons.length === 1) {
    const singleAnt = seasonalAntiphons[0];
    for (let i = 0; i < out.length; i++) {
      const blocks = stripAllAntiphonBlocksFromPsalm(out[i].blocks);
      if (i === 0) {
        blocks.unshift({ type: 'antiphon', role: 'ALL', label: 'Ant.', text: singleAnt });
      }
      if (i === out.length - 1) {
        blocks.push({ type: 'antiphon', role: 'ALL', label: 'Ant.', text: singleAnt });
      }
      out[i] = { ...out[i], blocks };
    }
    return out;
  }

  for (let i = 0; i < out.length; i++) {
    const ant = seasonalAntiphons[i] ?? seasonalAntiphons[0];
    if (!ant) continue;
    const blocks = stripAllAntiphonBlocksFromPsalm(out[i].blocks);
    blocks.unshift({
      type: 'antiphon',
      role: 'ALL',
      label: `Ant. ${i + 1}`,
      text: ant,
    });
    blocks.push({ type: 'antiphon', role: 'ALL', label: 'Ant.', text: ant });
    out[i] = { ...out[i], blocks };
  }
  return out;
}

function normalizeEmbeddedDaytimePsalmAntiphons(sections: PdfHourSection[]): PdfHourSection[] {
  const psalmIndices: number[] = [];
  for (let i = 0; i < sections.length; i++) {
    if (isEnglishPsalmodyBodySection(sections[i])) {
      psalmIndices.push(i);
    }
  }
  if (psalmIndices.length === 0) return sections;

  let firstPromotedAnt: string | null = null;
  let anyAntiphonFound = false;

  for (const idx of psalmIndices) {
    const sec = sections[idx];
    const nextBlocks: StructuredLiturgyBlock[] = sec.blocks.map((blk) => {
      if (blk.type === 'antiphon' && blk.text?.trim()) {
        anyAntiphonFound = true;
        return blk;
      }
      if (blk.type === 'rubric' && blk.text) {
        const m = blk.text.trim().match(EN_RUBRIC_ANTIPHON_INLINE_RE);
        if (m && m[1]?.trim()) {
          anyAntiphonFound = true;
          const antText = m[1].trim();
          if (!firstPromotedAnt) firstPromotedAnt = antText;
          return {
            type: 'antiphon' as const,
            role: 'ALL' as const,
            label: 'Ant.',
            text: antText,
          };
        }
      }
      return blk;
    });
    sections[idx] = { ...sec, blocks: nextBlocks };
  }

  // If a single rubric antiphon was promoted on the first embedded psalm (e.g., Jan 1 Sext/None),
  // also append the closing antiphon to the last psalm if it does not already end with one.
  if (firstPromotedAnt && anyAntiphonFound) {
    const lastIdx = psalmIndices[psalmIndices.length - 1];
    const lastBlocks = sections[lastIdx].blocks;
    const lastBlk = lastBlocks[lastBlocks.length - 1];
    if (!lastBlk || lastBlk.type !== 'antiphon') {
      sections[lastIdx] = {
        ...sections[lastIdx],
        blocks: [
          ...lastBlocks,
          { type: 'antiphon', role: 'ALL', label: 'Ant.', text: firstPromotedAnt },
        ],
      };
    }
  }

  return sections;
}

function hydrateEnglishSeasonalMiddaySections(params: {
  sections: PdfHourSection[];
  entry: KpvEnSeasonEntry;
  psalterMiddaySections: PdfHourSection[];
  fallbackCommonSections?: PdfHourSection[];
}): PdfHourSection[] {
  const { sections, entry, psalterMiddaySections, fallbackCommonSections = [] } = params;
  const next = clonePdfSections(sections);

  // 1. Clean any raw psalm spillover inside MIDDAY_NONE Concluding Prayer
  for (let i = 0; i < next.length; i++) {
    if (EN_CONCLUDING_PRAYER_RE.test((next[i].title ?? '').trim())) {
      const cleanedBlocks = cleanEnglishConcludingPrayerBlocks(next[i].blocks);
      if (cleanedBlocks.length > 0) {
        next[i] = { ...next[i], blocks: cleanedBlocks };
      }
    }
  }

  // 2. Borrow Concluding Prayer from MIDDAY_NONE or MORNING_PRAYER when omitted on Terce/Sext
  const hasCollect = next.some(
    (s) => EN_CONCLUDING_PRAYER_RE.test((s.title ?? '').trim()) && s.blocks.length > 0
  );
  if (!hasCollect) {
    const donorPool = [
      ...(entry.hours.MIDDAY_NONE ?? []),
      ...(entry.hours.MORNING_PRAYER ?? []),
      ...(entry.hours.EVENING_PRAYER_2 ?? []),
    ];
    const donorCollect = donorPool.find((s) =>
      EN_CONCLUDING_PRAYER_RE.test((s.title ?? '').trim())
    );
    if (donorCollect) {
      const cleanedBlocks = cleanEnglishConcludingPrayerBlocks(donorCollect.blocks);
      if (cleanedBlocks.length > 0) {
        const collectCopy: PdfHourSection = {
          id: `${entry.id}-midday-collect`,
          title: 'Concluding Prayer',
          blocks: cleanedBlocks,
        };
        const dismissalIdx = next.findIndex((s) => EN_DISMISSAL_RE.test((s.title ?? '').trim()));
        if (dismissalIdx >= 0) {
          next.splice(dismissalIdx, 0, collectCopy);
        } else {
          next.push(collectCopy);
        }
      }
    }
  }

  // 3. Extract any seasonal "Psalmody Antiphon" stub section before checking embedded vs. Psalter psalms
  const antSecIdx = next.findIndex((s) => /^Psalmody\s+Antiphon$/i.test((s.title ?? '').trim()));
  let seasonalAntiphons: string[] = [];
  if (antSecIdx >= 0) {
    seasonalAntiphons = extractAntiphonFromStubBlocks(next[antSecIdx].blocks);
    next.splice(antSecIdx, 1);
  }

  // 4. Honor embedded proper Daytime Psalms directly when present (e.g., Christmas Sext Ps 19B/47/48,
  //    Jan 1 Terce/Sext/None, Epiphany Sext Ps 47/86/98, Holy Family Sext Ps 118, Advent IV Sext Ps 23/76)
  if (next.some(isEnglishPsalmodyBodySection)) {
    normalizeEmbeddedDaytimePsalmAntiphons(next);
    if (seasonalAntiphons.length > 0) {
      const embeddedIndices: number[] = [];
      const embeddedSections: PdfHourSection[] = [];
      for (let i = 0; i < next.length; i++) {
        if (isEnglishPsalmodyBodySection(next[i])) {
          embeddedIndices.push(i);
          embeddedSections.push(next[i]);
        }
      }
      const updatedEmbedded = applySeasonalAntiphonsToDaytimePsalms(
        embeddedSections,
        seasonalAntiphons
      );
      for (let k = 0; k < embeddedIndices.length; k++) {
        next[embeddedIndices[k]] = updatedEmbedded[k];
      }
    }
    return next;
  }

  // 5. Hydrate full English Daytime Psalms from Psalter (or Common fallback) and ALWAYS override
  //    all Psalter antiphons with the seasonal Psalmody Antiphon whenever present
  const commonBodies = fallbackCommonSections.filter(isEnglishPsalmodyBodySection);
  const psalterBodies = psalterMiddaySections.filter(isEnglishPsalmodyBodySection);
  const rawChosen = clonePdfSections(commonBodies.length > 0 ? commonBodies : psalterBodies);

  if (rawChosen.length > 0) {
    const chosenBodies =
      seasonalAntiphons.length > 0
        ? applySeasonalAntiphonsToDaytimePsalms(rawChosen, seasonalAntiphons)
        : rawChosen;

    const hymnIdx = next.findIndex((s) => EN_HYMN_RE.test((s.title ?? '').trim()));
    const introIdx = next.findIndex((s) => EN_INTRO_RE.test((s.title ?? '').trim()));
    const insertAt = hymnIdx >= 0 ? hymnIdx + 1 : introIdx >= 0 ? introIdx + 1 : 0;
    next.splice(insertAt, 0, ...chosenBodies);
  }

  return next;
}

function assembleEnglishPartialAdventWeekday(params: {
  entry: KpvEnSeasonEntry;
  activeHour: LiturgicalHourType;
  afterDec17Hymns?: {
    morning?: StructuredLiturgyBlock[];
    evening?: StructuredLiturgyBlock[];
  };
  psalterBaseSections: PdfHourSection[];
  ordinaryRites: KpvEnOrdinaryRitesData | null;
}): PdfHourSection[] {
  const { entry, activeHour, afterDec17Hymns, psalterBaseSections, ordinaryRites } = params;
  const properSections = clonePdfSections(entry.hours[activeHour] ?? []).map((sec) =>
    EN_GOSPEL_CANTICLE_RE.test((sec.title ?? '').trim())
      ? cleanEnglishGospelCanticleSection(sec)
      : sec
  );
  if (properSections.length === 0) return [];

  const isMorning = activeHour === 'MORNING_PRAYER';
  const base = clonePdfSections(psalterBaseSections);
  const assembled: PdfHourSection[] = [];

  // 1. Introduction (and Invitatory for Morning Prayer)
  const intro = base.find((s) => EN_INTRO_RE.test((s.title ?? '').trim()));
  if (intro) {
    assembled.push(intro);
  }
  if (isMorning) {
    const invitatory = base.find((s) => EN_INVITATORY_RE.test((s.title ?? '').trim()));
    if (invitatory) {
      const properInvAnt = entry.invitatoryAntiphon?.trim();
      if (properInvAnt) {
        const updatedBlocks = invitatory.blocks.map((blk) =>
          blk.type === 'antiphon' ? { ...blk, text: properInvAnt } : blk
        );
        if (!updatedBlocks.some((b) => b.type === 'antiphon')) {
          updatedBlocks.unshift({ type: 'antiphon', role: 'ALL', label: 'Ant.', text: properInvAnt });
        }
        assembled.push({ ...invitatory, blocks: updatedBlocks });
      } else {
        assembled.push(invitatory);
      }
    }
  }

  // 2. Post-Dec-17 Advent Hymn
  const seasonalHymnBlocks = isMorning ? afterDec17Hymns?.morning : afterDec17Hymns?.evening;
  if (Array.isArray(seasonalHymnBlocks) && seasonalHymnBlocks.length > 0) {
    assembled.push({
      id: `${entry.id}-${activeHour.toLowerCase()}-hymn`,
      title: 'Hymn',
      blocks: seasonalHymnBlocks.map((b) => ({
        ...b,
        ...(Array.isArray(b.lines) ? { lines: [...b.lines] } : {}),
      })),
    });
  } else {
    const baseHymn = base.find((s) => EN_HYMN_RE.test((s.title ?? '').trim()));
    if (baseHymn) assembled.push(baseHymn);
  }

  // 3. Weekday Psalter Psalmody
  const psalmodySections = base.filter(isEnglishPsalmodyBodySection);
  assembled.push(...psalmodySections);

  // 4. Proper Dec 17–24 Short Reading, Responsory, Gospel Canticle (incl. O-Antiphon), Intercessions, Lord's Prayer, Concluding Prayer
  assembled.push(...properSections);

  // 5. Dismissal
  if (!assembled.some((s) => EN_DISMISSAL_RE.test((s.title ?? '').trim()))) {
    const baseDismissal = base.find((s) => EN_DISMISSAL_RE.test((s.title ?? '').trim()));
    if (baseDismissal) {
      assembled.push(baseDismissal);
    } else if (ordinaryRites?.dismissal?.length) {
      assembled.push({
        id: `${entry.id}-dismissal`,
        title: 'Dismissal',
        blocks: ordinaryRites.dismissal.map((b) => ({ ...b })),
      });
    }
  }

  return assembled;
}

/**
 * Resolves verbatim English Liturgy of the Hours sections from /data/kpv-book-en/
 * for supported hours (EVENING_PRAYER_1, MORNING_PRAYER, MIDDAY_TERCE/SEXT/NONE, EVENING_PRAYER_2, NIGHT_PRAYER),
 * covering Ordinary Time, Advent, Christmas, Compline, Commons, Solemnities, and Proper of Saints.
 *
 * Returns `null` cleanly whenever the active hour or seasonal proper is outside the English
 * source book's scope (OFFICE_OF_READINGS, or Lent/Triduum/Easter seasonal propers)
 * so the UI can gracefully fall back and show an informative English notice.
 */
export async function resolveEnglishKpvHourSections(params: {
  resolvedDay: ResolvedLiturgicalDay;
  activeHour: LiturgicalHourType;
  branchCode?: string;
  languageCode?: string;
  displayedSlug?: string;
  displayedTitle?: string;
  displayedRankCode?: string;
  isSeasonalOption?: boolean;
  isCommemorationOption?: boolean;
  commemorationSlug?: string;
  commemorationTitle?: string;
  sourceMonth?: number;
  sourceDay?: number;
}): Promise<VerbatimHourResolution | null> {
  const {
    resolvedDay,
    activeHour,
    sourceMonth,
    sourceDay,
    isCommemorationOption,
  } = params;

  if (!isEnglishKpvSupportedHour(activeHour)) {
    return null;
  }

  // Load ICEL English Psalm-prayers once per resolution (strictly non-VI; never used for Vietnamese).
  const enPsalmPrayers =
    params.languageCode === 'vi'
      ? {}
      : await loadEnPsalmPrayers().catch(() => ({} as Record<string, string>));

  const displayedSlug = params.displayedSlug ?? resolvedDay.primaryCelebration.slug ?? '';
  const displayedTitle = params.displayedTitle ?? resolvedDay.primaryCelebration.title;
  const displayedRankCode = params.displayedRankCode ?? resolvedDay.primaryCelebration.rankCode ?? '';
  const isSeasonalOption =
    Boolean(isCommemorationOption) ||
    (params.isSeasonalOption ?? displayedSlug === 'seasonal-default');

  const {
    month: todayMonth,
    day: todayDay,
    dayOfWeek: todayDayOfWeek,
  } = parseLocalDateParts(resolvedDay.localDateISO);

  const isMidday =
    activeHour === 'MIDDAY_TERCE' ||
    activeHour === 'MIDDAY_SEXT' ||
    activeHour === 'MIDDAY_NONE';

  const finalizeEn = (
    sections: PdfHourSection[],
    idPrefix: string,
    sourceLabel: string,
    explicitInvitatoryAntiphon?: string
  ): VerbatimHourResolution | null => {
    const prepared = isMidday
      ? normalizeEnglishDaytimePrayerSections(sections)
      : sections;
    const rawItems = pdfSectionsToEnHourItems(prepared, idPrefix);
    if (rawItems.length === 0) return null;
    const items =
      params.languageCode === 'vi'
        ? rawItems
        : enrichEnglishHourItemsWithPsalmPrayers(rawItems, enPsalmPrayers);
    const invitatoryAntiphon =
      explicitInvitatoryAntiphon ??
      (activeHour === 'MORNING_PRAYER' || activeHour === 'OFFICE_OF_READINGS'
        ? extractEnInvitatoryAntiphonFromSections(prepared)
        : undefined);
    return {
      sections: items,
      sourceLabel,
      ...(invitatoryAntiphon ? { invitatoryAntiphon } : {}),
    };
  };

  // 0. Night Prayer (Compline) — /data/kpv-book-en/compline.json (all seasons, GILH day selection)
  if (activeHour === 'NIGHT_PRAYER') {
    try {
      const compline = await loadEnCompline();
      const dayKey = resolveComplineDayKey(resolvedDay, todayDayOfWeek);
      const dayEntry = compline.days[dayKey] ?? compline.days['0'];
      if (dayEntry?.sections?.length) {
        const filteredCompline = filterEnglishComplineSections(dayEntry.sections, {
          dayKey,
          todayDayOfWeek,
          season: resolvedDay.season,
          month: todayMonth,
          day: todayDay,
        });
        const complineSourceLabel = formatComplineSourceLabel({
          resolvedDay,
          complineDayKey: dayKey,
          todayDayOfWeek,
          dayName: dayEntry.dayName,
          lang: params.languageCode ?? 'en',
        });
        return finalizeEn(
          filteredCompline,
          `en-compline-d${dayKey}`,
          complineSourceLabel
        );
      }
    } catch (err) {
      console.warn('[KPV English Book Loader] Compline load fallback:', err);
    }
    return null;
  }

  const useTomorrowForFirstVespers =
    activeHour === 'EVENING_PRAYER_1' &&
    (resolvedDay.isFirstVespersActive ||
      Boolean(resolvedDay.hasFirstVespersEve) ||
      todayDayOfWeek === 6);

  const effectiveDateISO = useTomorrowForFirstVespers
    ? toISODateUTC(addDaysUTC(parseISODateUTC(resolvedDay.localDateISO), 1))
    : resolvedDay.localDateISO;

  const effectiveSeasonal = computeSeasonalContext(effectiveDateISO);
  const effectiveSeason = effectiveSeasonal.season;
  const effectiveSeasonWeek = effectiveSeasonal.seasonWeek;
  const effectivePsalterWeek: 1 | 2 | 3 | 4 = effectiveSeasonal.psalterWeek;
  const isOrdinaryTime = effectiveSeason === 'ORDINARY_1' || effectiveSeason === 'ORDINARY_2';
  const isAdventOrChristmas = effectiveSeason === 'ADVENT' || effectiveSeason === 'CHRISTMAS';
  const isLentOrTriduum = effectiveSeason === 'LENT' || effectiveSeason === 'TRIDUUM';
  const isEaster = effectiveSeason === 'EASTER';
  const isSpecialSeason = isAdventOrChristmas || isLentOrTriduum || isEaster;

  const { month, day, mmdd, dayOfWeek } = parseLocalDateParts(effectiveDateISO);
  const lookupMonth = sourceMonth ?? month;
  const lookupMmdd =
    sourceMonth && sourceDay
      ? `${String(sourceMonth).padStart(2, '0')}-${String(sourceDay).padStart(2, '0')}`
      : mmdd;

  const previewSlug = resolvedDay.firstVespersContext?.celebration?.slug ?? '';
  const isHolyFamilyDay =
    displayedSlug === 'holy-family' ||
    (activeHour === 'EVENING_PRAYER_1' && previewSlug === 'holy-family') ||
    (month === 12 && day >= 26 && day <= 31 && dayOfWeek === 0) ||
    (month === 12 && day === 30 && dayOfWeek === 5);
  const isEpiphanyDay =
    displayedSlug === 'epiphany-of-the-lord' ||
    displayedSlug === 'epiphany' ||
    (activeHour === 'EVENING_PRAYER_1' &&
      (previewSlug === 'epiphany-of-the-lord' || previewSlug === 'epiphany')) ||
    (effectiveSeason === 'CHRISTMAS' && month === 1 && day >= 2 && day <= 8 && dayOfWeek === 0);
  const isBaptismDay =
    displayedSlug === 'baptism-of-the-lord' ||
    (activeHour === 'EVENING_PRAYER_1' && previewSlug === 'baptism-of-the-lord') ||
    (effectiveSeason === 'CHRISTMAS' &&
      month === 1 &&
      ((day >= 9 && day <= 13 && dayOfWeek === 0) || ((day === 8 || day === 9) && dayOfWeek === 1)));
  const isChristmasOctaveOrVigil =
    (month === 12 && day >= 25 && day <= 31) ||
    (month === 1 && day === 1) ||
    (todayMonth === 12 &&
      todayDay === 24 &&
      (activeHour === 'EVENING_PRAYER_1' || activeHour === 'EVENING_PRAYER_2'));
  const isLateAdventDec17To24 = effectiveSeason === 'ADVENT' && month === 12 && day >= 17 && day <= 24;

  // 0b. Office of Readings (English) — /data/kpv-book-en/oor-readings-en.json with ZERO Vietnamese fallback & ZERO placeholder
  if (activeHour === 'OFFICE_OF_READINGS') {
    try {
      const [oorData, ordinaryRites] = await Promise.all([
        loadEnOorReadings().catch(() => null),
        loadEnOrdinaryRites().catch(() => null),
      ]);

      const isAdventSunday4 =
        effectiveSeason === 'ADVENT' && effectiveSeasonWeek === 4 && dayOfWeek === 0;

      const oorMatch = oorData
        ? lookupOorReadingsEnEntry(oorData, {
            displayedSlug,
            mmdd,
            lookupMmdd,
            isHolyFamilyDay,
            isEpiphanyDay,
            isBaptismDay,
            isAdventSunday4,
            isSeasonalOption,
          })
        : null;

      let resolvedKey: string | null = oorMatch?.key ?? null;
      let resolvedEntry: KpvEnOorEntry | null = oorMatch?.entry ?? null;

      if (oorData && !resolvedEntry) {
        const mpFallback = await resolveEnglishKpvHourSections({
          ...params,
          activeHour: 'MORNING_PRAYER',
        }).catch(() => null);

        const borrowedCollectSec = mpFallback?.sections.find((s) =>
          EN_CONCLUDING_PRAYER_RE.test((s.titleByLang?.en ?? '').trim())
        );
        const borrowedCollectText = borrowedCollectSec?.blocksByLang?.en
          ?.map((b) => (b.text ?? '').trim())
          .filter((t) => t && !/^Proper\s+Sunday/i.test(t))
          .join('\n')
          .trim();

        const isSundayOrSolemnity =
          dayOfWeek === 0 ||
          displayedRankCode.startsWith('SOLEMNITY') ||
          displayedRankCode.startsWith('SUNDAY') ||
          displayedRankCode === 'EASTER_TRIDUUM';

        const seasonalEntry = resolveSeasonalCycleOorEntry(oorData, {
          season: effectiveSeason,
          sundayCycle: effectiveSeasonal.sundayCycle,
          weekdayCycle: effectiveSeasonal.weekdayCycle,
          psalterWeek: effectivePsalterWeek,
          dayOfWeek,
          isSundayOrSolemnity,
          feastTitle: displayedTitle,
          fallbackCollect: borrowedCollectText || undefined,
        });

        if (seasonalEntry) {
          resolvedKey = `seasonal-${effectiveSeason.toLowerCase()}-default-w${effectivePsalterWeek}-d${dayOfWeek}`;
          resolvedEntry = seasonalEntry;
        }
      }

      if (oorData && resolvedEntry && resolvedKey) {
        const key = resolvedKey;
        const entry = resolvedEntry;
        const psalterWeeks = await Promise.all([
          loadEnPsalterWeek(1).catch(() => null),
          loadEnPsalterWeek(2).catch(() => null),
          loadEnPsalterWeek(3).catch(() => null),
          loadEnPsalterWeek(4).catch(() => null),
        ]);
        const validPsalterWeeks = psalterWeeks.filter((w): w is KpvPsalterWeekData => Boolean(w));

        const sections: PdfHourSection[] = [
          ...buildEnInvitatorySections(entry.invitatoryAntiphon, ordinaryRites),
        ];

        // Hymn + optional credit rubric
        const hymnStanzas = entry.hymn.text
          .split(/\n\s*\n/)
          .map((s) => s.trim())
          .filter(Boolean);
        const hymnBlocks: StructuredLiturgyBlock[] = hymnStanzas.map((stanza, idx) => ({
          type: 'verse',
          role: 'ALL',
          stanza: idx + 1,
          lines: stanza.split(/\r?\n/).map((l) => l.trim()).filter(Boolean),
        }));
        if (entry.hymn.credit?.trim()) {
          hymnBlocks.push({
            type: 'rubric',
            label: 'NOTE',
            text: entry.hymn.credit.trim(),
          });
        }
        sections.push({
          id: `en-oor-${key}-hymn`,
          title: 'Hymn',
          blocks: hymnBlocks,
        });

        // Psalmody (3 Psalms with Antiphons 1–3, full English verses [inline or Psalter], Doxology, Psalm-prayer, and Closing Ant.)
        const extractPsalmNumKey = (ref: string): string | null => {
          const m = ref.match(/\bPsalm\s+(\d+)\b/i);
          return m ? m[1] : null;
        };

        // On Memorials outside the Christmas Octave (12-25..01-01), use the dynamic Psalter Week
        // OOR psalms for `(effectivePsalterWeek, dayOfWeek)` whenever all 3 psalms resolve full verses.
        const isMemorialOutsideChristmasOctave =
          Boolean(oorMatch) &&
          /MEMORIAL/i.test(displayedRankCode) &&
          !/SOLEMNITY|FEAST/i.test(displayedRankCode) &&
          !isChristmasOctaveDate(effectiveDateISO);

        let effectivePsalms: KpvEnOorPsalmItem[] = entry.psalms;
        if (isMemorialOutsideChristmasOctave) {
          const scheduledMemorialPsalms =
            oorData.psalterOorSchedule?.[String(effectivePsalterWeek)]?.[String(dayOfWeek)];
          if (
            Array.isArray(scheduledMemorialPsalms) &&
            scheduledMemorialPsalms.length === 3 &&
            scheduledMemorialPsalms.every((p) => {
              if (Array.isArray(p.verses) && p.verses.length > 0) return true;
              const resolvedVerses = findEnglishPsalmVersesByRef(
                p.ref,
                validPsalterWeeks,
                ordinaryRites,
                oorData.psalmTexts
              );
              return resolvedVerses.length > 0;
            })
          ) {
            effectivePsalms = scheduledMemorialPsalms;
          }
        }

        effectivePsalms.forEach((psalmItem, pIdx) => {
          const antLabel = `Ant. ${pIdx + 1}`;
          const verses: StructuredLiturgyBlock[] = psalmItem.verses?.length
            ? psalmItem.verses.map((stanzaLines, idx) => ({
                type: 'verse' as const,
                role: (idx % 2 === 0 ? 'CHOIR_1' : 'CHOIR_2') as 'CHOIR_1' | 'CHOIR_2',
                stanza: idx + 1,
                lines: [...stanzaLines],
              }))
            : findEnglishPsalmVersesByRef(
                psalmItem.ref,
                validPsalterWeeks,
                ordinaryRites,
                oorData.psalmTexts
              );

          const psalmBlocks: StructuredLiturgyBlock[] = [
            {
              type: 'antiphon',
              role: 'ALL',
              label: antLabel,
              text: psalmItem.antiphon,
            },
            ...verses,
            {
              type: 'doxology',
              role: 'ALL',
              lines: [
                'Glory to the Father, and to the Son, and to the Holy Spirit:',
                'as it was in the beginning, is now, and will be for ever. Amen.',
              ],
            },
          ];

          const curNum = extractPsalmNumKey(psalmItem.ref);
          const nextItem = effectivePsalms[pIdx + 1];
          const nextNum = nextItem ? extractPsalmNumKey(nextItem.ref) : null;
          const isNonFinalDividedPart = Boolean(curNum && nextNum && curNum === nextNum);

          const explicitPrayer = psalmItem.psalmPrayer?.trim();
          const hydratedPrayer =
            explicitPrayer ||
            (!isNonFinalDividedPart && curNum ? enPsalmPrayers[curNum]?.trim() : undefined);

          if (hydratedPrayer) {
            psalmBlocks.push({
              type: 'paragraph',
              label: 'PSALM_PRAYER',
              text: hydratedPrayer,
            });
          }

          psalmBlocks.push({
            type: 'antiphon',
            role: 'ALL',
            label: antLabel,
            text: psalmItem.antiphon,
          });
          sections.push({
            id: `en-oor-${key}-psalm-${pIdx + 1}`,
            title: `Psalmody · ${psalmItem.ref}`,
            blocks: psalmBlocks,
          });
        });

        // Transition Responsory (V./ R./)
        if (entry.transitionResponsory?.leader) {
          sections.push({
            id: `en-oor-${key}-transition-resp`,
            title: 'Responsory',
            blocks: [
              {
                type: 'response',
                label: 'RESPONSORY',
                role: 'ALL',
                leader: entry.transitionResponsory.leader,
                people: entry.transitionResponsory.people,
              },
            ],
          });
        }

        // First Reading
        const r1Blocks: StructuredLiturgyBlock[] = [];
        const enR1Split = extractLeadingReadingSummary(entry.reading1.paragraphs ?? []);
        if (entry.reading1.heading?.trim()) {
          r1Blocks.push({
            type: 'rubric',
            label: 'READING_HEADING',
            text: entry.reading1.heading.trim(),
          });
        }
        if (enR1Split.summary) {
          r1Blocks.push({
            type: 'rubric',
            label: 'READING_SUMMARY',
            text: enR1Split.summary,
          });
        }
        if (entry.reading1.source?.trim()) {
          r1Blocks.push({
            type: 'rubric',
            label: 'READING_SOURCE',
            text: entry.reading1.source.trim(),
          });
        }
        for (const para of enR1Split.bodyParagraphs) {
          r1Blocks.push({ type: 'paragraph', text: para });
        }
        sections.push({
          id: `en-oor-${key}-reading-1`,
          title: 'First Reading',
          citation: entry.reading1.citation,
          blocks: r1Blocks,
        });

        // Responsory 1
        if (entry.responsory1?.pairs?.length) {
          sections.push({
            id: `en-oor-${key}-resp-1`,
            title: 'Responsory',
            citation: entry.responsory1.citation,
            blocks: entry.responsory1.pairs.map((pair) => ({
              type: 'response',
              label: 'RESPONSORY',
              role: 'ALL',
              leader: pair.leader,
              people: pair.people,
            })),
          });
        }

        // Second Reading
        const r2Blocks: StructuredLiturgyBlock[] = [];
        if (entry.reading2.heading?.trim()) {
          r2Blocks.push({
            type: 'rubric',
            label: 'READING_HEADING',
            text: entry.reading2.heading.trim(),
          });
        }
        if (entry.reading2.source?.trim()) {
          r2Blocks.push({
            type: 'rubric',
            label: 'READING_SOURCE',
            text: entry.reading2.source.trim(),
          });
        }
        for (const para of entry.reading2.paragraphs ?? []) {
          if (para.trim()) r2Blocks.push({ type: 'paragraph', text: para.trim() });
        }
        sections.push({
          id: `en-oor-${key}-reading-2`,
          title: 'Second Reading',
          blocks: r2Blocks,
        });

        // Responsory 2
        if (entry.responsory2?.pairs?.length) {
          sections.push({
            id: `en-oor-${key}-resp-2`,
            title: 'Responsory',
            citation: entry.responsory2.citation,
            blocks: entry.responsory2.pairs.map((pair) => ({
              type: 'response',
              label: 'RESPONSORY',
              role: 'ALL',
              leader: pair.leader,
              people: pair.people,
            })),
          });
        }

        // Te Deum (GILH §68)
        if (
          shouldIncludeEnglishTeDeum({
            dateISO: effectiveDateISO,
            rankCode: displayedRankCode,
            season: effectiveSeason,
            dayOfWeek,
            christmasSubPeriod: effectiveSeasonal.christmasSubPeriod,
            entryHasTeDeum: entry.hasTeDeum,
          })
        ) {
          sections.push(buildEnglishTeDeumSection(oorData.teDeum));
        }

        // Concluding Prayer
        if (entry.concludingPrayer?.trim()) {
          sections.push({
            id: `en-oor-${key}-collect`,
            title: 'Concluding Prayer',
            blocks: [{ type: 'paragraph', text: entry.concludingPrayer.trim() }],
          });
        }

        // Acclamation
        sections.push({
          id: `en-oor-${key}-acclamation`,
          title: 'Acclamation',
          blocks: [
            {
              type: 'response',
              role: 'ALL',
              leader: 'Let us praise the Lord.',
              people: 'And give him thanks.',
            },
          ],
        });

        return finalizeEn(
          sections,
          `en-oor-${key}`,
          `${entry.feast} — Office of Readings (English)`,
          entry.invitatoryAntiphon
        );
      }

      // Defensive fallback if oor-readings-en.json itself failed to load (never leak Vietnamese)
      return finalizeEn(
        [
          ...buildEnInvitatorySections('Come, let us worship the Lord.', ordinaryRites),
          {
            id: 'en-oor-acclamation',
            title: 'Acclamation',
            blocks: [
              {
                type: 'response',
                role: 'ALL',
                leader: 'Let us praise the Lord.',
                people: 'And give him thanks.',
              },
            ],
          },
        ],
        `en-oor-safe-${effectiveDateISO}`,
        'Office of Readings — Liturgy of the Hours (English)',
        'Come, let us worship the Lord.'
      );
    } catch (err) {
      console.warn('[KPV English Book Loader] Office of Readings error:', err);
      // Even on unexpected error, never leak Vietnamese in EN Office of Readings
      return finalizeEn(
        [
          ...buildEnInvitatorySections('Come, let us worship the Lord.', null),
          {
            id: 'en-oor-error-acclamation',
            title: 'Acclamation',
            blocks: [
              {
                type: 'response',
                role: 'ALL',
                leader: 'Let us praise the Lord.',
                people: 'And give him thanks.',
              },
            ],
          },
        ],
        `en-oor-safe-${effectiveDateISO}`,
        'Office of Readings — Liturgy of the Hours (English)',
        'Come, let us worship the Lord.'
      );
    }
  }

  const loadEnPsalterBase = async (
    week: 1 | 2 | 3 | 4,
    dow: number,
    hour: LiturgicalHourType
  ): Promise<{ sections: PdfHourSection[]; label: string }> => {
    const psalter = await loadEnPsalterWeek(week);
    const dayKey = hour === 'EVENING_PRAYER_1' ? '0' : String(dow);
    const dayEntry = psalter.days[dayKey] ?? psalter.days['0'];
    const raw =
      dayEntry?.hours[hour] ??
      (hour === 'EVENING_PRAYER_1' ? dayEntry?.hours.EVENING_PRAYER_2 : undefined) ??
      [];
    return {
      sections: clonePdfSections(raw),
      label: `${psalter.title} · ${dayEntry?.dayName ?? ''}`.trim(),
    };
  };

  const resolveAdventChristmasSeasonalBase = async (): Promise<{
    sections: PdfHourSection[];
    idPrefix: string;
    sourceLabel: string;
  } | null> => {
    if (!isAdventOrChristmas) return null;
    const seasonData = await loadEnAdventChristmas();

    let entryId: string | null = null;
    let targetHour: LiturgicalHourType = activeHour;
    let oAntiphonDay: number | null = null;
    let benedictusAntiphonDay: number | null = null;

    // Dec 24 Evening Prayer is Christmas First Vespers (EVENING_PRAYER_1 of christmas-12-25)
    if (
      todayMonth === 12 &&
      todayDay === 24 &&
      (activeHour === 'EVENING_PRAYER_1' || activeHour === 'EVENING_PRAYER_2')
    ) {
      entryId = 'christmas-12-25';
      targetHour = 'EVENING_PRAYER_1';
    } else if (effectiveSeason === 'CHRISTMAS') {
      if (
        (month === 12 && day === 25) ||
        displayedSlug === 'nativity-of-the-lord' ||
        displayedSlug === 'christmas-day'
      ) {
        entryId = 'christmas-12-25';
      } else if (isHolyFamilyDay) {
        entryId = 'christmas-holy-family';
      } else if (month === 12 && day >= 26 && day <= 31) {
        entryId = `christmas-12-${day}`;
      } else if (month === 1 && day === 1) {
        entryId = 'christmas-01-01';
      } else if (isEpiphanyDay) {
        entryId = 'christmas-epiphany';
      } else if (isBaptismDay) {
        entryId = 'christmas-baptism';
      } else if (dayOfWeek === 0 || activeHour === 'EVENING_PRAYER_1') {
        entryId = 'christmas-2nd-sunday';
      } else if (effectiveSeasonal.christmasSubPeriod === 'AFTER_EPIPHANY') {
        const clampedDow = Math.min(Math.max(1, dayOfWeek), 6);
        entryId = `christmas-after-epiphany-d${clampedDow}`;
      } else {
        const clampedDow = Math.min(Math.max(1, dayOfWeek), 6);
        entryId = `christmas-before-epiphany-d${clampedDow}`;
      }
    } else if (effectiveSeason === 'ADVENT') {
      const isAdvent4Sunday =
        effectiveSeasonWeek >= 4 && (dayOfWeek === 0 || activeHour === 'EVENING_PRAYER_1');
      if (isAdvent4Sunday) {
        entryId = 'advent-w4-d0';
        if (activeHour === 'EVENING_PRAYER_1' && todayMonth === 12 && todayDay >= 17 && todayDay <= 23) {
          oAntiphonDay = todayDay;
        } else if (activeHour === 'EVENING_PRAYER_2' && month === 12 && day >= 17 && day <= 23) {
          oAntiphonDay = day;
        } else if (activeHour === 'MORNING_PRAYER' && month === 12 && day >= 17 && day <= 24) {
          benedictusAntiphonDay = day;
        }
      } else if (month === 12 && day >= 17 && day <= 24) {
        entryId = `advent-12-${day}`;
      } else {
        const clampedWeek = Math.min(Math.max(1, effectiveSeasonWeek), 3);
        const dKey = activeHour === 'EVENING_PRAYER_1' ? 0 : dayOfWeek;
        entryId = `advent-w${clampedWeek}-d${dKey}`;
      }
    }

    if (!entryId) return null;
    const entry = seasonData.entriesById[entryId];
    if (!entry) return null;

    const lookupHour: LiturgicalHourType =
      targetHour === 'EVENING_PRAYER_1' && !entry.hours[targetHour]
        ? 'EVENING_PRAYER_2'
        : targetHour;
    const rawHourSections = entry.hours[lookupHour];
    if (!Array.isArray(rawHourSections) || rawHourSections.length === 0) return null;

    let resolved: PdfHourSection[];

    if (
      entry.isPartialWeekdayProper &&
      (lookupHour === 'MORNING_PRAYER' || lookupHour === 'EVENING_PRAYER_2')
    ) {
      const [psalterBase, ordinaryRites] = await Promise.all([
        loadEnPsalterBase(effectivePsalterWeek, dayOfWeek, lookupHour),
        loadEnOrdinaryRites().catch(() => null),
      ]);
      resolved = assembleEnglishPartialAdventWeekday({
        entry,
        activeHour: lookupHour,
        afterDec17Hymns: seasonData.adventHymns?.afterDec17,
        psalterBaseSections: psalterBase.sections,
        ordinaryRites,
      });
    } else if (isMidday) {
      const hasEmbeddedMiddayPsalms = rawHourSections.some(isEnglishPsalmodyBodySection);
      const [psalterMidday, commonsData] = hasEmbeddedMiddayPsalms
        ? [{ sections: [] as PdfHourSection[], label: '' }, null]
        : await Promise.all([
            loadEnPsalterBase(effectivePsalterWeek, dayOfWeek, lookupHour),
            entryId === 'christmas-01-01' ? loadEnCommons().catch(() => null) : Promise.resolve(null),
          ]);
      const ducMariaMidday = commonsData?.items?.DUC_MARIA?.hours?.[lookupHour] ?? [];
      resolved = hydrateEnglishSeasonalMiddaySections({
        sections: rawHourSections,
        entry,
        psalterMiddaySections: psalterMidday.sections,
        fallbackCommonSections: ducMariaMidday,
      });
    } else {
      resolved = clonePdfSections(rawHourSections).map((sec) =>
        EN_GOSPEL_CANTICLE_RE.test((sec.title ?? '').trim())
          ? cleanEnglishGospelCanticleSection(sec)
          : sec
      );

      if (entryId === 'advent-w4-d0' && oAntiphonDay !== null) {
        const oEntry = seasonData.entriesById[`advent-12-${oAntiphonDay}`];
        const oAntiphon = extractEnglishOAntiphonFromEntry(oEntry);
        if (oAntiphon) {
          resolved = injectEnglishCanticleAntiphon(resolved, oAntiphon);
        }
      } else if (entryId === 'advent-w4-d0' && benedictusAntiphonDay !== null) {
        const dayEntry = seasonData.entriesById[`advent-12-${benedictusAntiphonDay}`];
        const benedictusAntiphon = extractEnglishBenedictusAntiphonFromEntry(dayEntry);
        if (benedictusAntiphon) {
          resolved = injectEnglishCanticleAntiphon(resolved, benedictusAntiphon);
        }
      }

      if (!resolved.some(isEnglishPsalmodyBodySection)) {
        const [sundayW1, weekdayBase] = await Promise.all([
          loadEnPsalterBase(1, 0, lookupHour),
          loadEnPsalterBase(effectivePsalterWeek, dayOfWeek, lookupHour),
        ]);
        resolved = hydrateEnglishStubPsalmody({
          sections: resolved,
          sundayW1Sections: sundayW1.sections,
          weekdayPsalterSections: weekdayBase.sections,
          activeHour: lookupHour,
        });
      }
    }

    if (resolved.length === 0) return null;
    return {
      sections: resolved,
      idPrefix: `en-season-${entryId}-${lookupHour}`,
      sourceLabel: `${entry.title} — Liturgy of the Hours (English)`,
    };
  };

  const resolveLentTriduumEasterSeasonalBase = async (): Promise<{
    sections: PdfHourSection[];
    idPrefix: string;
    sourceLabel: string;
  } | null> => {
    if (!isLentOrTriduum && !isEaster) return null;

    let seasonData: KpvEnSeasonLentEasterData;
    let entryId: string | null = null;

    if (isLentOrTriduum) {
      seasonData = await loadEnLent();

      if (effectiveSeason === 'TRIDUUM') {
        if (displayedSlug === 'holy-thursday' || dayOfWeek === 4) {
          entryId = 'triduum-holy-thu';
        } else if (displayedSlug === 'good-friday' || dayOfWeek === 5) {
          entryId = 'triduum-good-fri';
        } else {
          entryId = 'triduum-holy-sat';
        }
      } else if (effectiveSeasonWeek === 0) {
        if (activeHour === 'EVENING_PRAYER_1' && dayOfWeek === 6) {
          entryId = 'lent-w1-d0';
        } else if (dayOfWeek === 3 || displayedSlug === 'ash-wednesday') {
          entryId = 'lent-ash-wed';
        } else if (dayOfWeek === 4) {
          entryId = 'lent-ash-thu';
        } else if (dayOfWeek === 5) {
          entryId = 'lent-ash-fri';
        } else {
          entryId = 'lent-ash-sat';
        }
      } else if (effectiveSeasonWeek >= 6) {
        if (dayOfWeek === 0 || activeHour === 'EVENING_PRAYER_1' || displayedSlug === 'palm-sunday') {
          entryId = 'lent-palm-sun';
        } else if (dayOfWeek === 1) {
          entryId = 'lent-holy-mon';
        } else if (dayOfWeek === 2) {
          entryId = 'lent-holy-tue';
        } else {
          entryId = 'lent-holy-wed';
        }
      } else {
        // Weeks 1–5 of Lent
        const week = Math.min(Math.max(1, effectiveSeasonWeek), 5);
        if (activeHour === 'EVENING_PRAYER_1') {
          if (dayOfWeek === 6) {
            const nextWeek = week + 1;
            entryId = nextWeek >= 6 ? 'lent-palm-sun' : `lent-w${nextWeek}-d0`;
          } else {
            entryId = `lent-w${week}-d0`;
          }
        } else {
          entryId = `lent-w${week}-d${dayOfWeek}`;
        }
      }
    } else {
      seasonData = await loadEnEaster();
      const combinedSlug =
        activeHour === 'EVENING_PRAYER_1' && previewSlug
          ? `${displayedSlug} ${previewSlug}`
          : displayedSlug;

      if (/pentecost/i.test(combinedSlug) || effectiveSeasonWeek >= 8) {
        entryId = 'easter-pentecost';
      } else if (/after-asc|after_asc/i.test(combinedSlug)) {
        entryId = dayOfWeek === 6 ? 'easter-after-asc-sat' : 'easter-after-asc-fri';
      } else if (/ascension/i.test(combinedSlug)) {
        entryId = 'easter-ascension';
      } else if (effectiveSeasonWeek === 1) {
        if (dayOfWeek === 0 || displayedSlug === 'easter-sunday') {
          entryId = 'easter-sun';
        } else if (dayOfWeek === 6 && activeHour === 'EVENING_PRAYER_1') {
          entryId = 'easter-w2-d0';
        } else {
          const octDow = Math.min(Math.max(1, dayOfWeek), 6);
          entryId = `easter-oct-d${octDow}`;
        }
      } else {
        // Weeks 2–7 of Easter (includes easter-w6-d4..d6 when Ascension is transferred to Sunday)
        const week = Math.min(Math.max(2, effectiveSeasonWeek), 7);
        if (activeHour === 'EVENING_PRAYER_1') {
          if (dayOfWeek === 6) {
            const nextWeek = week + 1;
            entryId = nextWeek >= 8 ? 'easter-pentecost' : `easter-w${nextWeek}-d0`;
          } else {
            entryId = `easter-w${week}-d0`;
          }
        } else {
          entryId = `easter-w${week}-d${dayOfWeek}`;
        }
      }
    }

    if (!entryId) return null;
    const entry = seasonData.entriesById[entryId];
    if (!entry) return null;

    const lookupHour: LiturgicalHourType =
      targetHourForSeason(activeHour, entry.hours);
    const rawHourSections = entry.hours[lookupHour];
    if (!Array.isArray(rawHourSections) || rawHourSections.length === 0) return null;

    const isEasterSolemnOrOctave =
      isEaster &&
      (entryId === 'easter-sun' ||
        entryId.startsWith('easter-oct-') ||
        entryId === 'easter-w2-d0' ||
        entryId === 'easter-ascension' ||
        entryId === 'easter-pentecost');
    const isLentSunday =
      isLentOrTriduum && (entryId === 'lent-palm-sun' || /^lent-w[1-5]-d0$/.test(entryId));

    let resolved: PdfHourSection[];

    if (isMidday) {
      const psalterMidday = isEasterSolemnOrOctave
        ? await loadEnPsalterBase(1, 0, lookupHour)
        : await loadEnPsalterBase(effectivePsalterWeek, dayOfWeek, lookupHour);
      resolved = hydrateEnglishSeasonalMiddaySections({
        sections: rawHourSections,
        entry,
        psalterMiddaySections: psalterMidday.sections,
      });
    } else {
      // Determine exact Psalter source for Psalmody hydration:
      // - Easter Sunday/Octave/2nd Sunday/Ascension/Pentecost use Sunday Week I
      // - Good Friday Morning Prayer uses Friday Week I (Ps 51, Habakkuk 3, Ps 147)
      // - All other Lent/Triduum/Easter Sundays & weekdays use their current Psalter Week + dayOfWeek
      const psalterWeekForEntry: 1 | 2 | 3 | 4 =
        entryId === 'triduum-good-fri' && lookupHour === 'MORNING_PRAYER'
          ? 1
          : effectivePsalterWeek;
      const psalterDowForEntry =
        lookupHour === 'EVENING_PRAYER_1' || /-d0$|palm-sun/.test(entryId) ? 0 : dayOfWeek;

      const [sundayW1, weekdayBase, ordinaryRites, ordinarySundays] = await Promise.all([
        loadEnPsalterBase(1, 0, lookupHour),
        loadEnPsalterBase(psalterWeekForEntry, psalterDowForEntry, lookupHour),
        loadEnOrdinaryRites().catch(() => null),
        isLentSunday && lookupHour === 'EVENING_PRAYER_2'
          ? loadEnOrdinarySundays().catch(() => null)
          : Promise.resolve(null),
      ]);

      resolved = clonePdfSections(rawHourSections);
      resolved = hydrateEnglishInvitatoryStub(resolved, ordinaryRites);

      if (!resolved.some(isEnglishPsalmodyBodySection)) {
        // On Lent/Easter Sundays of Weeks 2–4, Palm Sunday, and Triduum, pass weekdayBase as sundayW1
        // so hydrateEnglishStubPsalmody hydrates that exact week's Sunday/Triduum psalms instead of forcing Week I.
        const effectiveSundayBase = isEasterSolemnOrOctave
          ? sundayW1.sections
          : weekdayBase.sections;
        resolved = hydrateEnglishStubPsalmody({
          sections: resolved,
          sundayW1Sections: effectiveSundayBase,
          weekdayPsalterSections: weekdayBase.sections,
          activeHour: lookupHour,
        });
      }

      // On Sundays of Lent (including Palm Sunday) Evening Prayer II, replace Revelation 19:1-7
      // with the Lenten Sunday Canticle (1 Peter 2:21b-24) to preserve Alleluia omission in Lent.
      if (isLentSunday && lookupHour === 'EVENING_PRAYER_2' && ordinarySundays?.lentSundayCanticle) {
        const revIdx = resolved.findIndex((s) => /Revelation\s+19/i.test((s.title ?? '').trim()));
        if (revIdx >= 0) {
          const existingAnts = resolved[revIdx].blocks.filter((b) => b.type === 'antiphon');
          const openAnt = existingAnts[0];
          const closeAnt = existingAnts[existingAnts.length - 1] ?? openAnt;
          const lentCant = ordinarySundays.lentSundayCanticle;
          resolved[revIdx] = {
            id: `${entryId}-lent-sunday-canticle`,
            title: lentCant.title,
            citation: lentCant.citation,
            blocks: [
              ...(openAnt ? [{ ...openAnt }] : []),
              ...lentCant.blocks.map((b) => ({
                ...b,
                ...(Array.isArray(b.lines) ? { lines: [...b.lines] } : {}),
              })),
              ...(closeAnt ? [{ ...closeAnt }] : []),
            ],
          };
        }
      }

      resolved = expandInlineEnglishGospelCanticle(resolved, lookupHour, ordinaryRites);
    }

    if (resolved.length === 0) return null;
    return {
      sections: resolved,
      idPrefix: `en-season-${entryId}-${lookupHour}`,
      sourceLabel: `${entry.title} — Liturgy of the Hours (English)`,
    };
  };

  function targetHourForSeason(
    requested: LiturgicalHourType,
    hours: Partial<Record<LiturgicalHourType, PdfHourSection[]>>
  ): LiturgicalHourType {
    if (requested === 'EVENING_PRAYER_1' && !hours[requested] && hours.EVENING_PRAYER_2) {
      return 'EVENING_PRAYER_2';
    }
    return requested;
  }

  const resolveSpecialSeasonalBase = async (): Promise<{
    sections: PdfHourSection[];
    idPrefix: string;
    sourceLabel: string;
  } | null> => {
    if (isAdventOrChristmas) return resolveAdventChristmasSeasonalBase();
    if (isLentOrTriduum || isEaster) return resolveLentTriduumEasterSeasonalBase();
    return null;
  };

  try {
    // 1. Solemnities of the Lord & Office for the Dead (CHUA_BA_NGOI, MINH_MAU_THANH, THANH_TAM, TRAI_TIM_ME, KITO_VUA, CAU_CHO_TIN_HUU)
    const solemnitySlug = SLUG_TO_SOLEMNITY[displayedSlug];
    if (solemnitySlug && !isSeasonalOption) {
      const [solemnities, sundayW1, weekdayBase, ordinaryRites] = await Promise.all([
        loadEnSolemnities(),
        loadEnPsalterBase(1, 0, activeHour),
        loadEnPsalterBase(effectivePsalterWeek, dayOfWeek, activeHour),
        loadEnOrdinaryRites().catch(() => null),
      ]);
      const item = solemnities.items[solemnitySlug];
      const lookupHour: LiturgicalHourType =
        activeHour === 'EVENING_PRAYER_1' && !item?.hours[activeHour]
          ? 'EVENING_PRAYER_2'
          : activeHour;
      const rawSecs = item?.hours[lookupHour];
      if (item && Array.isArray(rawSecs) && rawSecs.length > 0) {
        let hydrated = hydrateEnglishStubPsalmody({
          sections: clonePdfSections(rawSecs),
          sundayW1Sections: sundayW1.sections,
          weekdayPsalterSections: weekdayBase.sections,
          activeHour,
        });
        hydrated = expandInlineEnglishGospelCanticle(hydrated, activeHour, ordinaryRites);
        return finalizeEn(
          hydrated,
          `en-solemnity-${solemnitySlug}-${lookupHour}`,
          `${item.title} — Liturgy of the Hours (English)`
        );
      }
    }

    // 2. Non-Ordinary special seasons:
    //    - Advent & Christmas -> season-advent-christmas.json
    //    - Lent, Holy Week & Sacred Paschal Triduum -> season-lent.json
    //    - Easter, Easter Octave, Ascension & Pentecost -> season-easter.json
    const isSeasonalDay =
      isSeasonalOption ||
      isCommemorationOption ||
      EN_SEASONAL_FEAST_SLUGS.has(displayedSlug) ||
      displayedRankCode === 'SUNDAY_ADVENT_LENT_EASTER' ||
      displayedRankCode === 'TRIDUUM' ||
      displayedRankCode === 'ASH_WEDNESDAY' ||
      displayedRankCode === 'ASH_WEDNESDAY_HOLY_WEEK' ||
      displayedRankCode === 'PRIVILEGED_WEEKDAY_HOLY_WEEK' ||
      displayedRankCode === 'HOLY_WEEK' ||
      displayedRankCode === 'EASTER_OCTAVE';

    const isPrivilegedSeasonalWindow =
      isChristmasOctaveOrVigil ||
      isLateAdventDec17To24 ||
      isHolyFamilyDay ||
      isEpiphanyDay ||
      isBaptismDay ||
      effectiveSeason === 'TRIDUUM' ||
      (effectiveSeason === 'LENT' && (effectiveSeasonWeek === 0 || effectiveSeasonWeek >= 6)) ||
      (effectiveSeason === 'EASTER' &&
        (effectiveSeasonWeek === 1 ||
          effectiveSeasonWeek >= 8 ||
          /ascension|pentecost/i.test(displayedSlug)));

    if (isSpecialSeason && (isSeasonalDay || isPrivilegedSeasonalWindow)) {
      const seasonalResolved = await resolveSpecialSeasonalBase();
      if (seasonalResolved) {
        return finalizeEn(
          seasonalResolved.sections,
          seasonalResolved.idPrefix,
          seasonalResolved.sourceLabel
        );
      }
    }

    // 2b. Vincentian Family (CM & DC) English Propers (22 celebrations from Propers_Final.pdf)
    // Strictly gated to Vincentian branches so DIOCESAN retains the General Roman Calendar.
    const effectiveBranchCode = params.branchCode ?? resolvedDay.branchCode;
    const isVincentianBranch = effectiveBranchCode !== 'DIOCESAN';
    const vincentianProper =
      isVincentianBranch && !isSeasonalDay
        ? getVincentianProperEnBySlug(displayedSlug)
        : undefined;

    if (vincentianProper && vincentianProper.kind !== 'GENERAL_ROMAN_COLLECT_OVERLAY') {
      if (
        vincentianProper.kind === 'FULL_OFFICE' ||
        vincentianProper.kind === 'INHERIT_FULL_OFFICE'
      ) {
        const officeRecord = vincentianProper.inheritsFromSlug
          ? getVincentianProperEnBySlug(vincentianProper.inheritsFromSlug) ?? vincentianProper
          : vincentianProper;
        const properHourData =
          officeRecord.hours?.[activeHour as 'EVENING_PRAYER_1' | 'MORNING_PRAYER' | 'EVENING_PRAYER_2'] ??
          (activeHour === 'EVENING_PRAYER_1' ? officeRecord.hours?.EVENING_PRAYER_2 : undefined);

        if (
          properHourData &&
          (activeHour === 'EVENING_PRAYER_1' ||
            activeHour === 'MORNING_PRAYER' ||
            activeHour === 'EVENING_PRAYER_2')
        ) {
          const needsSundayW1 = properHourData.psalmodySource === 'SUNDAY_WEEK_1';
          const needsPastorsEp1 = properHourData.psalmodySource === 'COMMON_PASTORS_EP1';
          const [ordinaryRites, sundayW1, commonsData] = await Promise.all([
            loadEnOrdinaryRites().catch(() => null),
            needsSundayW1
              ? loadEnPsalterBase(1, 0, 'MORNING_PRAYER')
              : Promise.resolve({ sections: [] as PdfHourSection[], label: '' }),
            needsPastorsEp1 ? loadEnCommons().catch(() => null) : Promise.resolve(null),
          ]);
          const pastorsEp1Sections =
            commonsData?.items?.THANH_MUC_TU?.hours?.EVENING_PRAYER_1 ?? [];

          const fullSections = buildVincentianEnFullHourSections({
            proper: vincentianProper,
            officeRecord,
            hourData: properHourData,
            activeHour,
            ordinaryRites,
            sundayW1Sections: sundayW1.sections,
            pastorsEp1Sections,
          });
          if (fullSections.length > 0) {
            return finalizeEn(
              fullSections,
              `en-vf-proper-${vincentianProper.slug}-${activeHour}`,
              `${vincentianProper.titleEn} (CM & DC Proper · ${vincentianProper.bookletRankEn}) — Liturgy of the Hours (English)`
            );
          }
        }

        // Midday hours (Terce / Sext / None) for FULL_OFFICE / INHERIT_FULL_OFFICE:
        // Use the English Psalter Midday base + Proper Concluding Prayer.
        const psalterBase = await loadEnPsalterBase(effectivePsalterWeek, dayOfWeek, activeHour);
        if (psalterBase.sections.length > 0) {
          const composed = applyVincentianEnMemorialOverlays(
            psalterBase.sections,
            activeHour,
            vincentianProper
          );
          return finalizeEn(
            composed,
            `en-vf-midday-${vincentianProper.slug}-${activeHour}`,
            `${vincentianProper.titleEn} (CM & DC Proper · ${psalterBase.label}) — Liturgy of the Hours (English)`
          );
        }
      }

      if (vincentianProper.kind === 'MEMORIAL_PROPER') {
        const seasonalBase = isSpecialSeason
          ? await resolveSpecialSeasonalBase()
          : null;
        const psalterBase = seasonalBase
          ? { sections: seasonalBase.sections, label: seasonalBase.sourceLabel.replace(/\s*—.*$/, '') }
          : await loadEnPsalterBase(effectivePsalterWeek, dayOfWeek, activeHour);
        if (psalterBase.sections.length > 0) {
          const composed = applyVincentianEnMemorialOverlays(
            psalterBase.sections,
            activeHour,
            vincentianProper
          );
          const commonPrefix = vincentianProper.commonNoteEn
            ? `${vincentianProper.commonNoteEn} · `
            : '';
          return finalizeEn(
            composed,
            `en-vf-memorial-${vincentianProper.slug}-${activeHour}`,
            `${vincentianProper.titleEn} (${commonPrefix}CM & DC Proper · ${psalterBase.label}) — Liturgy of the Hours (English)`
          );
        }
      }
    }

    // 3. Sanctorale (181 General Roman Calendar MM-DD dates across sanctorale-01..12.json)
    if (!isSeasonalDay) {
      const enIndex = await loadKpvEnIndex();
      const mmKey = String(lookupMonth).padStart(2, '0');
      const hasSanctoraleDate = Boolean(enIndex.sanctoraleMonths[mmKey]?.dates[lookupMmdd]?.length);

      if (hasSanctoraleDate) {
        const monthData = await loadEnSanctoraleMonth(lookupMonth);
        const candidates = monthData.entriesByDate[lookupMmdd] ?? [];
        const picked = pickBestSanctoraleCandidate(candidates, displayedTitle, displayedSlug);

        if (picked) {
          // Verify saint token overlap so a Vincentian Blessed sharing a date with an unrelated Roman saint
          // falls through to Common of Saints instead of grabbing the wrong Roman saint's prayers.
          const genericStopwords = new Set([
            'thanh', 'chan', 'phuoc', 'le', 'linh', 'muc', 'giam', 'tu', 'dao', 'trinh', 'nu',
            'saint', 'st', 'blessed', 'bl', 'memorial', 'feast', 'solemnity', 'priest', 'bishop',
            'martyr', 'martyrs', 'virgin', 'doctor', 'church', 'abbot', 'pope', 'deacon',
            'religious', 'apostle', 'evangelist', 'the', 'and', 'of', 'our', 'lady',
          ]);
          const extractTokens = (raw: string): string[] =>
            normalizeDiacritics(raw)
              .split(/[^a-z0-9]+/)
              .filter((tok) => tok.length >= 3 && !genericStopwords.has(tok));
          const targetTokens = extractTokens(`${displayedTitle ?? ''} ${displayedSlug ?? ''}`);
          const normPicked = normalizeDiacritics(picked.title ?? '');
          const pickedTokens = extractTokens(picked.title ?? '');
          const normTargetCombined = normalizeDiacritics(`${displayedTitle ?? ''} ${displayedSlug ?? ''}`);
          const isExactKnownSlugMatch =
            (displayedSlug === 'st-vincent-de-paul' && lookupMmdd === '09-27') ||
            (displayedSlug === 'immaculate-conception' && lookupMmdd === '12-08') ||
            ((displayedSlug === 'st-joseph' || displayedSlug === 'joseph-husband-of-mary') &&
              lookupMmdd === '03-19') ||
            (displayedSlug === 'all-saints' && lookupMmdd === '11-01') ||
            (displayedSlug === 'all-souls' && lookupMmdd === '11-02') ||
            (displayedSlug === 'assumption' && lookupMmdd === '08-15') ||
            (lookupMmdd === '07-09' && /zhao|trieu\s*vinh|trung\s*hoa|china/i.test(normTargetCombined)) ||
            (lookupMmdd === '01-04' && /seton|elizabeth/i.test(normTargetCombined));
          const hasOverlap =
            isExactKnownSlugMatch ||
            targetTokens.length === 0 ||
            pickedTokens.length === 0 ||
            targetTokens.some((tok) => normPicked.includes(tok));

          if (hasOverlap) {
            const isMemorialRank =
              /MEMORIAL/i.test(displayedRankCode) ||
              (/memorial/i.test(picked.rankNote ?? '') &&
                !/SOLEMNITY|FEAST/i.test(displayedRankCode));

            const lookupHour: LiturgicalHourType =
              activeHour === 'EVENING_PRAYER_1' && !picked.hours[activeHour]
                ? 'EVENING_PRAYER_2'
                : activeHour;
            const hasFullHourInEntry = !isMemorialRank && isFullEnglishHour(picked.hours?.[lookupHour]);

            if (isOrdinaryTime || isSpecialSeason || hasFullHourInEntry || !isMemorialRank) {
              const commonSlug =
                (picked.commonRef && enIndex.commons.includes(picked.commonRef)
                  ? picked.commonRef
                  : null) ??
                resolveCommonSlugFromRef(picked.commonRef || picked.rankNote) ??
                inferCommonSlugForCelebration({
                  title: displayedTitle || picked.title,
                  slug: displayedSlug,
                  color: resolvedDay.primaryCelebration.color,
                });

              const [seasonalBase, rawPsalterBase, sundayW1, commonsData, ordinaryRites] =
                await Promise.all([
                  isSpecialSeason && isMemorialRank
                    ? resolveSpecialSeasonalBase()
                    : Promise.resolve(null),
                  loadEnPsalterBase(effectivePsalterWeek, dayOfWeek, activeHour),
                  loadEnPsalterBase(1, 0, activeHour),
                  commonSlug ? loadEnCommons().catch(() => null) : Promise.resolve(null),
                  loadEnOrdinaryRites().catch(() => null),
                ]);

              const psalterBase =
                seasonalBase && seasonalBase.sections.length > 0
                  ? {
                      sections: seasonalBase.sections,
                      label: seasonalBase.sourceLabel.replace(/\s*—.*$/, ''),
                    }
                  : rawPsalterBase;

              const commonItem = commonSlug ? commonsData?.items[commonSlug] : undefined;
              const commonLookupHour: LiturgicalHourType =
                activeHour === 'EVENING_PRAYER_1' && !commonItem?.hours[activeHour]
                  ? 'EVENING_PRAYER_2'
                  : activeHour;
              const commonSections = commonItem?.hours[commonLookupHour] ?? [];
              const commonCollectSection = commonItem?.properSections?.find((s) =>
                EN_CONCLUDING_PRAYER_RE.test((s?.title ?? '').trim())
              );

              const merged = mergeEnglishMemorialOrFeastWithBase({
                basePsalterSections: psalterBase.sections,
                sundayW1Sections: sundayW1.sections,
                commonSections,
                commonCollectSection,
                entry: picked,
                activeHour,
                isMemorial: isMemorialRank,
                ordinaryRites,
              });

              if (merged.length > 0) {
                const isCmCollectOverlay =
                  vincentianProper?.kind === 'GENERAL_ROMAN_COLLECT_OVERLAY';
                const finalMerged = isCmCollectOverlay
                  ? applyVincentianEnMemorialOverlays(merged, activeHour, vincentianProper)
                  : merged;
                const suffix = hasFullHourInEntry
                  ? `${picked.day}/${picked.month}`
                  : isMemorialRank
                    ? psalterBase.label
                    : commonItem?.title ?? psalterBase.label;
                const labelTitle = isCmCollectOverlay
                  ? `${vincentianProper.titleEn}${vincentianProper.subtitleEn ? ` — ${vincentianProper.subtitleEn}` : ''}`
                  : picked.title;
                const labelSuffix = isCmCollectOverlay
                  ? `${suffix} · CM & DC Proper`
                  : suffix;
                return finalizeEn(
                  finalMerged,
                  `en-sanc-${picked.id}-${lookupHour}${isCmCollectOverlay ? '-cm' : ''}`,
                  `${labelTitle} (${labelSuffix}) — Liturgy of the Hours (English)`
                );
              }
            }
          }
        }
      }

      // 3b. Non-Roman / Vincentian Feast or Memorial during any liturgical season -> English Common + Base
      if ((isOrdinaryTime || isSpecialSeason) && displayedSlug !== 'seasonal-default') {
        const inferredCommon = inferCommonSlugForCelebration({
          title: displayedTitle,
          slug: displayedSlug,
          color: resolvedDay.primaryCelebration.color,
        });
        const isMemorialRank =
          /MEMORIAL/i.test(displayedRankCode) || !/SOLEMNITY|FEAST/i.test(displayedRankCode);

        const [seasonalBase, rawPsalterBase, sundayW1, commonsData, ordinaryRites] =
          await Promise.all([
            isSpecialSeason && isMemorialRank
              ? resolveSpecialSeasonalBase()
              : Promise.resolve(null),
            loadEnPsalterBase(effectivePsalterWeek, dayOfWeek, activeHour),
            loadEnPsalterBase(1, 0, activeHour),
            inferredCommon ? loadEnCommons().catch(() => null) : Promise.resolve(null),
            loadEnOrdinaryRites().catch(() => null),
          ]);

        const psalterBase =
          seasonalBase && seasonalBase.sections.length > 0
            ? {
                sections: seasonalBase.sections,
                label: seasonalBase.sourceLabel.replace(/\s*—.*$/, ''),
              }
            : rawPsalterBase;

        const commonItem = inferredCommon ? commonsData?.items[inferredCommon] : undefined;
        const commonLookupHour: LiturgicalHourType =
          activeHour === 'EVENING_PRAYER_1' && !commonItem?.hours[activeHour]
            ? 'EVENING_PRAYER_2'
            : activeHour;
        const commonSections = commonItem?.hours[commonLookupHour] ?? [];

        if (!isMemorialRank && commonSections.length >= 4) {
          let hydrated = hydrateEnglishStubPsalmody({
            sections: clonePdfSections(commonSections),
            sundayW1Sections: sundayW1.sections,
            weekdayPsalterSections: psalterBase.sections,
            activeHour,
          });
          hydrated = expandInlineEnglishGospelCanticle(hydrated, activeHour, ordinaryRites);
          return finalizeEn(
            hydrated,
            `en-common-${inferredCommon}-${displayedSlug}-${activeHour}`,
            `${displayedTitle || commonItem?.title || inferredCommon} (${commonItem?.title ?? 'Common of Saints'}) — Liturgy of the Hours (English)`
          );
        }

        // Memorial: Psalter / Seasonal weekday base + Common Concluding Prayer if available
        let composed = clonePdfSections(psalterBase.sections);
        const commonCollect = commonItem?.properSections?.find((s) =>
          EN_CONCLUDING_PRAYER_RE.test((s?.title ?? '').trim())
        );
        if (commonCollect && commonCollect.blocks.length > 0) {
          const collectIdx = composed.findIndex((s) =>
            EN_CONCLUDING_PRAYER_RE.test((s.title ?? '').trim())
          );
          const firstParagraph = commonCollect.blocks[0];
          const replacement: PdfHourSection = {
            id: `en-common-collect-${inferredCommon}`,
            title: 'Concluding Prayer',
            blocks: firstParagraph ? [{ ...firstParagraph }] : [...commonCollect.blocks],
          };
          if (collectIdx >= 0) {
            composed[collectIdx] = replacement;
          } else {
            const dismissalIdx = composed.findIndex((s) =>
              EN_DISMISSAL_RE.test((s.title ?? '').trim())
            );
            if (dismissalIdx >= 0) {
              composed.splice(dismissalIdx, 0, replacement);
            } else {
              composed.push(replacement);
            }
          }
        }
        return finalizeEn(
          composed,
          `en-memorial-${displayedSlug}-${activeHour}`,
          `${displayedTitle || displayedSlug} (${commonItem?.title ? `${commonItem.title} · ` : ''}${psalterBase.label}) — Liturgy of the Hours (English)`
        );
      }
    }

    // 4. Special Seasons (Advent, Christmas, Lent, Triduum, Easter) Seasonal Fallback, or Ordinary Time Sunday (Weeks 1–34) & Weekday 4-Week Psalter
    if (isSpecialSeason) {
      const seasonalResolved = await resolveSpecialSeasonalBase();
      if (seasonalResolved) {
        return finalizeEn(
          seasonalResolved.sections,
          seasonalResolved.idPrefix,
          seasonalResolved.sourceLabel
        );
      }
      return null;
    }

    if (!isOrdinaryTime) {
      return null;
    }

    const psalterBase = await loadEnPsalterBase(effectivePsalterWeek, dayOfWeek, activeHour);
    if (psalterBase.sections.length === 0) return null;

    let finalSections = psalterBase.sections;
    let sourceLabel = `${psalterBase.label} — Liturgy of the Hours (English)`;

    if (dayOfWeek === 0 || activeHour === 'EVENING_PRAYER_1') {
      const ordinarySundays = await loadEnOrdinarySundays().catch(() => null);
      const weekEntry = ordinarySundays?.weeks?.[String(effectiveSeasonWeek)];
      if (weekEntry) {
        finalSections = applyOrdinarySundayEnOverlays(finalSections, activeHour, weekEntry);
        const vespersPrefix = activeHour === 'EVENING_PRAYER_1' ? 'Evening Prayer I · ' : '';
        sourceLabel = `${vespersPrefix}Sunday, Week ${effectiveSeasonWeek} in Ordinary Time (${psalterBase.label}) — Liturgy of the Hours (English)`;
      }
    }

    return finalizeEn(
      finalSections,
      `en-psalter-w${effectivePsalterWeek}-d${activeHour === 'EVENING_PRAYER_1' ? '0' : String(dayOfWeek)}-${activeHour}`,
      sourceLabel
    );
  } catch (err) {
    console.warn('[KPV English Book Loader] Fallback to default source:', err);
    return null;
  }
}

/**
 * Returns an informative English fallback notice explaining why Vietnamese official KPV text
 * is shown when a specific celebration proper is not yet available in English.
 * All liturgical seasons (Ordinary Time, Advent, Christmas, Lent, Sacred Paschal Triduum, and Easter)
 * are now fully supported in English.
 */
export function getEnglishKpvUnavailableNotice(
  activeHour: LiturgicalHourType,
  season: string
): string {
  if (activeHour === 'OFFICE_OF_READINGS') {
    return 'The English edition includes the complete Office of Readings across all liturgical seasons and 3-year / 2-year cycles.';
  }
  const seasonNames: Record<string, string> = {
    LENT: 'Lent',
    TRIDUUM: 'Sacred Paschal Triduum',
    EASTER: 'Easter',
    ADVENT: 'Advent',
    CHRISTMAS: 'Christmas',
  };
  const seasonName = seasonNames[season];
  if (seasonName) {
    return `The English edition includes full seasonal propers for Ordinary Time, Advent, Christmas, Lent, Sacred Paschal Triduum, and Easter; official Vietnamese (KPV) texts are displayed as a fallback for this specific ${seasonName} hour.`;
  }
  return 'Liturgical texts for this hour are displayed in Vietnamese (official KPV edition) while English texts for this celebration are being prepared.';
}

type BilingualAlignSlot =
  | 'INTRO'
  | 'INVITATORY'
  | 'HYMN'
  | 'PSALM_1'
  | 'PSALM_2'
  | 'PSALM_3'
  | 'SHORT_READING'
  | 'RESPONSORY'
  | 'GOSPEL_ANTIPHON'
  | 'GOSPEL_CANTICLE'
  | 'INTERCESSIONS'
  | 'OUR_FATHER'
  | 'COLLECT'
  | 'DISMISSAL';

function classifyBilingualSlot(
  sec: HourSectionItem,
  psalmCounter: { count: number },
  passedReading: { value: boolean }
): BilingualAlignSlot | null {
  const title = (sec.titleByLang?.vi ?? sec.titleByLang?.en ?? '').trim();
  if (!title) return null;

  if (/^(?:Giáo\s+đầu|Introduction)\b/i.test(title)) return 'INTRO';
  if (/^(?:Thánh\s+vịnh\s+giáo\s+đầu|Thánh\s+vịnh\s+Mời\s+gọi|Kinh\s+Mời\s+gọi|Mời\s+gọi|Invitatory)\b/i.test(title)) return 'INVITATORY';
  if (/^(?:Thánh\s+thi|Hymn)\b/i.test(title)) return 'HYMN';
  if (/^(?:Lời\s+Chúa|Bài\s+đọc\s+ngắn|Short\s+Reading)\b/i.test(title)) {
    passedReading.value = true;
    return 'SHORT_READING';
  }
  if (/^(?:Xướng\s+đáp|(?:Short\s+)?Responsory)\b/i.test(title)) return 'RESPONSORY';
  if (/^(?:Tc\s+Tin\s+Mừng|Điệp\s+ca\s+Thánh\s+ca\s+Tin\s+Mừng)\b/i.test(title)) {
    return 'GOSPEL_ANTIPHON';
  }
  if (
    /^(?:Thánh\s+ca\s+Tin\s+Mừng|Tc\s+Si-?mê-?on|Canticle\s+of\s+(?:Zechariah|Mary|Simeon)|Benedictus|Magnificat|Nunc\s+Dimittis)\b/i.test(
      title
    )
  ) {
    return 'GOSPEL_CANTICLE';
  }
  if (/^(?:Lời\s+cầu|Intercessions)\b/i.test(title)) return 'INTERCESSIONS';
  if (/^(?:Kinh\s+Lạy\s+Cha|(?:The\s+)?Lord['’]s\s+Prayer|Our\s+Father)\b/i.test(title)) {
    return 'OUR_FATHER';
  }
  if (/^(?:Lời\s+nguyện|Concluding\s+Prayer|Prayer|Collect)\b/i.test(title)) return 'COLLECT';
  if (
    /^(?:Kết\s+thúc|Kinh\s+Đức\s+Mẹ|Dismissal|Conclusion|Concluding\s+Blessing|Marian\s+Antiphon)\b/i.test(
      title
    )
  ) {
    return 'DISMISSAL';
  }

  if (
    !passedReading.value &&
    /^(?:Ca\s+vịnh|Tv\b|Tc\b|Thánh\s+vịnh|Psalmody|Psalm\s+\d+|Canticle\s*[–—\-]|Canticle\s+(?:[1-3]\s+)?[A-Z])/i.test(
      title
    )
  ) {
    psalmCounter.count += 1;
    if (psalmCounter.count === 1) return 'PSALM_1';
    if (psalmCounter.count === 2) return 'PSALM_2';
    if (psalmCounter.count === 3) return 'PSALM_3';
  }
  return null;
}

/**
 * Aligns Vietnamese and English HourSectionItem arrays by canonical liturgical slot
 * so Bilingual mode (VI + EN or EN + VI) pairs every section accurately (Intro, Invitatory,
 * Hymn, Psalms 1–3, Short Reading, Responsory, Gospel Canticle, Intercessions, Concluding Prayer)
 * even when section counts differ between the two editions.
 */
export function mergeBilingualViAndEnHourSections(
  viSections: HourSectionItem[],
  enSections: HourSectionItem[],
  primaryLang: string
): HourSectionItem[] {
  if (enSections.length === 0) return viSections;
  if (viSections.length === 0) return enSections;

  const indexBySlot = (list: HourSectionItem[]): Map<BilingualAlignSlot, HourSectionItem> => {
    const map = new Map<BilingualAlignSlot, HourSectionItem>();
    const psalmCounter = { count: 0 };
    const passedReading = { value: false };
    for (const sec of list) {
      const slot = classifyBilingualSlot(sec, psalmCounter, passedReading);
      if (slot && !map.has(slot)) {
        map.set(slot, sec);
      }
    }
    return map;
  };

  const viBySlot = indexBySlot(viSections);
  const enBySlot = indexBySlot(enSections);

  const isEnPrimary = primaryLang === 'en';
  const baseList = isEnPrimary ? enSections : viSections;
  const basePsalmCounter = { count: 0 };
  const basePassedReading = { value: false };

  return baseList.map((baseSec, idx) => {
    const slot = classifyBilingualSlot(baseSec, basePsalmCounter, basePassedReading);

    if (isEnPrimary) {
      // EN primary + VI secondary
      if (slot === 'GOSPEL_CANTICLE') {
        const viAnt = viBySlot.get('GOSPEL_ANTIPHON');
        const viCant = viBySlot.get('GOSPEL_CANTICLE');
        const combinedViBlocks = [
          ...(viAnt?.blocksByLang?.vi ?? []),
          ...(viCant?.blocksByLang?.vi ?? []),
        ];
        if (combinedViBlocks.length > 0) {
          return {
            ...baseSec,
            titleByLang: {
              ...baseSec.titleByLang,
              vi: viCant?.titleByLang?.vi ?? viAnt?.titleByLang?.vi ?? 'Thánh ca Tin Mừng',
            },
            blocksByLang: {
              ...baseSec.blocksByLang,
              vi: combinedViBlocks,
            },
          };
        }
      }
      const pairedVi = (slot ? viBySlot.get(slot) : undefined) ?? viSections[idx];
      if (!pairedVi?.blocksByLang?.vi?.length) return baseSec;
      return {
        ...baseSec,
        titleByLang: {
          ...pairedVi.titleByLang,
          ...baseSec.titleByLang,
        },
        blocksByLang: {
          ...pairedVi.blocksByLang,
          ...baseSec.blocksByLang,
        },
      };
    }

    // VI primary + EN secondary
    if (slot === 'GOSPEL_ANTIPHON') {
      const enCant = enBySlot.get('GOSPEL_CANTICLE');
      const enAntBlocks = (enCant?.blocksByLang?.en ?? []).filter((b) => b.type === 'antiphon');
      if (enAntBlocks.length > 0) {
        return {
          ...baseSec,
          titleByLang: {
            ...baseSec.titleByLang,
            en: 'Gospel Canticle Antiphon',
          },
          blocksByLang: {
            ...baseSec.blocksByLang,
            en: enAntBlocks,
          },
        };
      }
    }

    if (slot === 'GOSPEL_CANTICLE') {
      const enCant = enBySlot.get('GOSPEL_CANTICLE');
      const hasSeparateViAnt = viBySlot.has('GOSPEL_ANTIPHON');
      if (enCant?.blocksByLang?.en?.length) {
        const enBlocks = hasSeparateViAnt
          ? enCant.blocksByLang.en.filter((b) => b.type !== 'antiphon')
          : enCant.blocksByLang.en;
        return {
          ...baseSec,
          titleByLang: {
            ...baseSec.titleByLang,
            en: enCant.titleByLang?.en ?? 'Gospel Canticle',
          },
          blocksByLang: {
            ...baseSec.blocksByLang,
            en: enBlocks.length > 0 ? enBlocks : enCant.blocksByLang.en,
          },
        };
      }
    }

    const pairedEn = (slot ? enBySlot.get(slot) : undefined) ?? enSections[idx];
    if (!pairedEn?.blocksByLang?.en?.length) return baseSec;
    const pairedEnPsalmPrayer =
      pairedEn.psalmPrayerByLang?.en?.trim() || pairedEn.psalmPrayer?.trim();
    return {
      ...baseSec,
      titleByLang: {
        ...baseSec.titleByLang,
        en: pairedEn.titleByLang?.en,
      },
      blocksByLang: {
        ...baseSec.blocksByLang,
        en: pairedEn.blocksByLang.en,
      },
      ...(pairedEnPsalmPrayer
        ? {
            psalmPrayerByLang: {
              ...baseSec.psalmPrayerByLang,
              en: pairedEnPsalmPrayer,
            },
          }
        : {}),
    };
  });
}

/**
 * Extensible registry of static Liturgy of the Hours book packs under `/public/data/`.
 * Adding a future native pack (e.g. `fr: '/data/kpv-book-fr'`) plugs directly into the
 * resolution chain without rewriting the loader or workspace.
 */
export const LOH_STATIC_BOOK_BASE_URLS = {
  vi: '/data/kpv-book',
  en: '/data/kpv-book-en',
} as const;

export type LohStaticBookLang = keyof typeof LOH_STATIC_BOOK_BASE_URLS;

export const AVAILABLE_LOH_BOOK_LANGS: readonly LohStaticBookLang[] = ['vi', 'en'];

export function hasStaticLohBookForLang(lang: string): lang is LohStaticBookLang {
  const normalized = (lang || 'vi').trim().toLowerCase();
  return (AVAILABLE_LOH_BOOK_LANGS as readonly string[]).includes(normalized);
}

/**
 * Computes the ordered static book fallback chain for a given UI language:
 * - `vi` -> `['vi']` (`/data/kpv-book/` unchanged)
 * - `en` -> `['en', 'vi']` (`/data/kpv-book-en/` -> `/data/kpv-book/` if missing)
 * - `fr` / `es` / `it` (and any future non-VI language):
 *   `[lang, 'en', 'vi']` (native `kpv-book-${lang}` when added -> `kpv-book-en` -> `kpv-book` only if EN unavailable)
 */
export function resolveLohBookFallbackChain(lang: string): readonly string[] {
  const normalized = (lang || 'vi').trim().toLowerCase();
  if (normalized === 'vi') return ['vi'];
  if (normalized === 'en') return ['en', 'vi'];
  return [normalized, 'en', 'vi'];
}

/**
 * Returns true when the Liturgy workspace should fetch the parallel English KPV archive
 * (`/data/kpv-book-en/`): always true for `en`, `fr`, `es`, `it` (and any non-`vi` language),
 * or when bilingual mode includes a non-`vi` language.
 * Keeps single-language Vietnamese (`vi`) 100% isolated on `/data/kpv-book/`.
 */
export function shouldLoadEnglishKpvForLang(
  primaryLang: string,
  bilingualEnabled: boolean,
  secondaryLang?: string
): boolean {
  const primary = (primaryLang || 'vi').trim().toLowerCase();
  if (primary !== 'vi') return true;
  if (!bilingualEnabled) return false;
  const secondary = (secondaryLang || '').trim().toLowerCase();
  return Boolean(secondary && secondary !== 'vi');
}

export interface SelectLohHourSectionsParams {
  lang: string;
  bilingualEnabled: boolean;
  secondaryLanguage?: string;
  customPsalterHourSections?: HourSectionItem[] | null;
  cmsProperOverrideSections?: HourSectionItem[] | null;
  hasFullLocalizedCmsProperOverride: boolean;
  verbatimViSections?: HourSectionItem[] | null;
  englishSections?: HourSectionItem[] | null;
  isEnglishHourLoading?: boolean;
  showHourLoadingSkeleton?: boolean;
  cmsFallbackSections?: HourSectionItem[] | null;
}

export interface SelectLohHourSectionsResult {
  sections: HourSectionItem[];
  sourceLang: 'cms' | 'vi' | 'en' | string;
  isEnglishFallbackForOtherLang: boolean;
  isVietnameseFallbackForNonVi: boolean;
}

/**
 * Pure, deterministic selector for Liturgy of the Hours sections across all 5 languages:
 * - Preserves `vi` (`/data/kpv-book/`) and `en` (`/data/kpv-book-en/`) 100% intact.
 * - For `fr`, `es`, `it`: prioritizes full CMS `blocksByLang[lang]` override if present,
 *   then falls back to English (`/data/kpv-book-en/`), and only falls back to Vietnamese
 *   (`/data/kpv-book/`) if the English hour is unavailable.
 */
export function selectLohHourSectionsForLanguage(
  params: SelectLohHourSectionsParams
): SelectLohHourSectionsResult {
  const {
    lang,
    bilingualEnabled,
    secondaryLanguage,
    customPsalterHourSections,
    cmsProperOverrideSections,
    hasFullLocalizedCmsProperOverride,
    verbatimViSections,
    englishSections,
    isEnglishHourLoading = false,
    showHourLoadingSkeleton = false,
    cmsFallbackSections = [],
  } = params;

  const normalizedLang = (lang || 'vi').trim().toLowerCase();
  const hasVi = Boolean(verbatimViSections && verbatimViSections.length > 0);
  const hasEn = Boolean(englishSections && englishSections.length > 0);
  const cmsOverrideList = cmsProperOverrideSections ?? undefined;
  const cmsFallbackList = cmsFallbackSections ?? [];

  if (customPsalterHourSections && customPsalterHourSections.length > 0) {
    return {
      sections: customPsalterHourSections,
      sourceLang: 'cms',
      isEnglishFallbackForOtherLang: false,
      isVietnameseFallbackForNonVi: false,
    };
  }

  // Full localized CMS override for any non-VI language always takes priority
  if (
    normalizedLang !== 'vi' &&
    hasFullLocalizedCmsProperOverride &&
    cmsOverrideList &&
    cmsOverrideList.length > 0
  ) {
    if (!bilingualEnabled || !hasVi || !verbatimViSections) {
      return {
        sections: cmsOverrideList,
        sourceLang: normalizedLang,
        isEnglishFallbackForOtherLang: false,
        isVietnameseFallbackForNonVi: false,
      };
    }
    return {
      sections: cmsOverrideList.map((sec, idx) => {
        const pdfSec = verbatimViSections[idx];
        return pdfSec
          ? {
              ...sec,
              titleByLang: { ...sec.titleByLang, vi: pdfSec.titleByLang.vi },
              blocksByLang: { ...sec.blocksByLang, vi: pdfSec.blocksByLang.vi },
            }
          : sec;
      }),
      sourceLang: normalizedLang,
      isEnglishFallbackForOtherLang: false,
      isVietnameseFallbackForNonVi: false,
    };
  }

  // Non-VI languages (`en`, `fr`, `es`, `it`, ...): prefer English `/data/kpv-book-en/` over Vietnamese
  if (normalizedLang !== 'vi') {
    const isFallbackFromOtherLang = normalizedLang !== 'en';
    if (hasEn && englishSections) {
      if (bilingualEnabled && secondaryLanguage === 'vi' && hasVi && verbatimViSections) {
        const mergedViBase = mergeCmsProperOverridesIntoBaseSections(
          verbatimViSections,
          cmsOverrideList
        );
        return {
          sections: mergeBilingualViAndEnHourSections(mergedViBase, englishSections, 'en'),
          sourceLang: 'en',
          isEnglishFallbackForOtherLang: isFallbackFromOtherLang,
          isVietnameseFallbackForNonVi: false,
        };
      }
      return {
        sections: englishSections,
        sourceLang: 'en',
        isEnglishFallbackForOtherLang: isFallbackFromOtherLang,
        isVietnameseFallbackForNonVi: false,
      };
    }

    // While English archive is still loading, avoid flashing Vietnamese fallback
    if (isEnglishHourLoading || showHourLoadingSkeleton) {
      return {
        sections: [],
        sourceLang: 'en',
        isEnglishFallbackForOtherLang: false,
        isVietnameseFallbackForNonVi: false,
      };
    }

    // Only fall back to Vietnamese `/data/kpv-book/` when the English hour is unavailable
    if (hasVi && verbatimViSections) {
      const mergedViBase = mergeCmsProperOverridesIntoBaseSections(
        verbatimViSections,
        cmsOverrideList
      );
      return {
        sections: mergedViBase,
        sourceLang: 'vi',
        isEnglishFallbackForOtherLang: false,
        isVietnameseFallbackForNonVi: true,
      };
    }

    return {
      sections: cmsFallbackList,
      sourceLang: 'cms',
      isEnglishFallbackForOtherLang: false,
      isVietnameseFallbackForNonVi: false,
    };
  }

  // Vietnamese (`vi`): 100% preserved on `/data/kpv-book/`
  if (hasVi && verbatimViSections) {
    const mergedViBase = mergeCmsProperOverridesIntoBaseSections(
      verbatimViSections,
      cmsOverrideList
    );
    if (!bilingualEnabled) {
      return {
        sections: mergedViBase,
        sourceLang: 'vi',
        isEnglishFallbackForOtherLang: false,
        isVietnameseFallbackForNonVi: false,
      };
    }
    if (hasEn && englishSections && secondaryLanguage !== 'vi') {
      return {
        sections: mergeBilingualViAndEnHourSections(mergedViBase, englishSections, 'vi'),
        sourceLang: 'vi',
        isEnglishFallbackForOtherLang: false,
        isVietnameseFallbackForNonVi: false,
      };
    }
    return {
      sections: mergedViBase.map((sec, idx) => {
        const pairedCms = cmsFallbackList[idx];
        return pairedCms
          ? {
              ...sec,
              titleByLang: { ...pairedCms.titleByLang, ...sec.titleByLang },
              blocksByLang: { ...pairedCms.blocksByLang, ...sec.blocksByLang },
            }
          : sec;
      }),
      sourceLang: 'vi',
      isEnglishFallbackForOtherLang: false,
      isVietnameseFallbackForNonVi: false,
    };
  }

  if (showHourLoadingSkeleton) {
    return {
      sections: [],
      sourceLang: 'vi',
      isEnglishFallbackForOtherLang: false,
      isVietnameseFallbackForNonVi: false,
    };
  }

  return {
    sections: cmsFallbackList,
    sourceLang: 'cms',
    isEnglishFallbackForOtherLang: false,
    isVietnameseFallbackForNonVi: false,
  };
}


