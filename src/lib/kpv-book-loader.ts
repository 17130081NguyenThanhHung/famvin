import {
  addDaysUTC,
  computeSeasonalContext,
  parseISODateUTC,
  toISODateUTC,
} from '../engine/easter-calendar';
import type {
  HourSectionItem,
  LiturgicalHourType,
  ResolvedLiturgicalDay,
  StructuredLiturgyBlock,
} from '../types/liturgy';
import {
  normalizePdfHourReadingSections,
  realignPdfHourSectionAntiphons,
} from './liturgy-block-format';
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
  resolveLiturgicalAssemblyMode,
} from '../engine/liturgical-hour-assembler';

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

const jsonCache = new Map<string, Promise<unknown>>();

export function clearKpvBookMemoryCache(): void {
  jsonCache.clear();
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
      const res = await fetch(url);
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
          'Muôn lạy Chúa xin mau phù trợ.',
          'Vinh danh Chúa Cha và Chúa Con cùng vinh danh Thánh Thần Thiên Chúa.',
          isLent
            ? 'Tự muôn đời và chính hiện nay, luôn mãi đến thiên thu vạn đại. Amen.'
            : 'Tự muôn đời và chính hiện nay, luôn mãi đến thiên thu vạn đại. Amen. Halêluia.',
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
  season?: string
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
    if (/^tc\s+kh\s+19,1-2\.5-7\s*\/\s*mùa\s+chay/i.test(title)) {
      title = 'Tc Kh 19,1-2.5-7';
    } else if (/^tc\s+tin\s+mừng\s+đc\s+thay\s+đổi/i.test(title)) {
      title = 'Điệp ca Thánh ca Tin Mừng';
    } else if (/^tv\s+\d+(?:\s*\(\d+\))?đc:/i.test(title)) {
      title = title.replace(/đc:.*$/i, '').trim();
    } else if (/^ca\s+vịnh\s*·\s*tv\s+103\s*\(104\)ca\s+tụng/i.test(title)) {
      title = 'Ca vịnh · Tv 103 (104)';
    }

    // Strip leading day-number artifacts from Lời nguyện in seasonal cycles ("2- Lạy Chúa...", "Ngày 7 Lạy...")
    if (CLOSING_PRAYER_TITLE_RE.test(title) && blocks[0]?.type === 'paragraph' && blocks[0].text) {
      blocks[0] = {
        ...blocks[0],
        text: blocks[0].text
          .replace(/^(?:(?:[2-7]\s*[-–.]\s*)|(?:Ngày\s+\d+\s+))(?=(?:Lạy|Xin|Chúng\s+ta)\b)/i, '')
          .trim(),
      };
    }

    if (pendingIntroRubric && GIAO_DAU_TITLE_RE.test(title)) {
      blocks = [pendingIntroRubric, ...blocks];
      pendingIntroRubric = null;
    }

    if (KET_THUC_TITLE_RE.test(title)) {
      passedKetThuc = true;
    }

    // Clean any residual OCR hyphenation / typos ("Vinhsơ" / "Vinhsơn") and generic "Giờ Kinh" headings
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
      ...(typeof blk.text === 'string' ? { text: cleanKpvOcrText(blk.text) } : {}),
      ...(typeof blk.leader === 'string' ? { leader: cleanKpvOcrText(blk.leader) } : {}),
      ...(typeof blk.people === 'string' ? { people: cleanKpvOcrText(blk.people) } : {}),
      ...(Array.isArray(blk.lines)
        ? { lines: blk.lines.map((ln) => (typeof ln === 'string' ? cleanKpvOcrText(ln) : ln)) }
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

  const withSeasonalCanticleAndRubrics = applySeasonalCanticleAndRubrics(
    cleaned,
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
    ? cmsProperSections.filter((s): s is HourSectionItem => Boolean(s && typeof s === 'object'))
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

async function loadPsalterBaseHour(
  psalterWeek: 1 | 2 | 3 | 4,
  dayOfWeek: number,
  activeHour: LiturgicalHourType
): Promise<{ sections: PdfHourSection[]; label: string }> {
  const psalter = await loadPsalterWeek(psalterWeek);
  const targetDayKey = activeHour === 'EVENING_PRAYER_1' ? '0' : String(dayOfWeek);
  const dayData = psalter.days[targetDayKey] ?? psalter.days['0'];
  const lookupHour: LiturgicalHourType =
    activeHour === 'EVENING_PRAYER_1' && !dayData?.hours[activeHour]
      ? 'EVENING_PRAYER_2'
      : activeHour;
  const sections =
    dayData?.hours[lookupHour] ??
    dayData?.hours.EVENING_PRAYER_2 ??
    dayData?.hours.MORNING_PRAYER ??
    [];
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

/**
 * Canonical GILH #88 Night Prayer (Compline) Day Selector:
 * 1. Eve of a Sunday or Solemnity (`hasFirstVespersEve`, e.g. Saturday evening,
 *    Dec 24 eve, Dec 31 eve, Sep 26 eve on CM) -> Saturday Evening Compline ('6': Tv 4, Tv 133, Đnl 6,4-7).
 * 2. Sunday (`todayDayOfWeek === 0`) OR any Solemnity on any weekday (e.g. Dec 25,
 *    Jan 1, Mar 19, Sep 27 CM) -> Sunday Compline ('0': Tv 90, Kh 22,4-5).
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
  if (todayDayOfWeek === 0 || COMPLINE_SOLEMNITY_RANK_CODES.has(todayRankCode)) {
    return '0';
  }
  const clamped = Math.min(Math.max(0, todayDayOfWeek), 6);
  return String(clamped) as '0' | '1' | '2' | '3' | '4' | '5' | '6';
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

  const finalize = (
    rawSections: PdfHourSection[],
    idPrefix: string,
    sourceLabel: string
  ): VerbatimHourResolution => ({
    sections: pdfSectionsToHourItems(
      polishKpvPdfSections(rawSections, activeHour, effectiveSeason),
      idPrefix
    ),
    sourceLabel,
  });

  // Helper to resolve a seasonal proper hour for a given date/season (also used as base for Advent/Lent/Easter memorials)
  const resolveSeasonalEntrySections = async (
    overrideBaseLabel?: string
  ): Promise<{
    sections: PdfHourSection[];
    sourceLabel: string;
    idPrefix: string;
  } | null> => {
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
          activeHour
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
      const psalterBase = await loadPsalterBaseHour(effectivePsalterWeek, dayOfWeek, activeHour);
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
      const psalterBase = await loadPsalterBaseHour(effectivePsalterWeek, dayOfWeek, activeHour);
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
        seasonSecs = applyGospelAntiphon(
          seasonSecs,
          cycleAntiphon,
          `ĐC (Năm ${effectiveSeasonal.sundayCycle}):`
        );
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
      const cleanName = cleanKpvSourceLabel(`Kinh Tối ${dayEntry.dayName}`);
      const ritualSuffix =
        complineDayKey === '0' && todayDayOfWeek !== 0
          ? ' (Lễ Trọng)'
          : complineDayKey === '6' && todayDayOfWeek !== 6
            ? ' (Áp Lễ Trọng)'
            : '';
      return finalize(
        dayEntry.sections,
        `compline-d${complineDayKey}`,
        `${cleanName}${ritualSuffix} — Các Giờ Kinh Phụng Vụ`
      );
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
      const psalterBase = await loadPsalterBaseHour(effectivePsalterWeek, dayOfWeek, activeHour);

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
        const psalterBase = await loadPsalterBaseHour(effectivePsalterWeek, dayOfWeek, activeHour);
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
          const directSecs = entry.hours?.[lookupHour];
          if (Array.isArray(directSecs) && directSecs.length >= 2) {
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
          // - Ca vịnh (Psalmody): Weekday 4-Week Psalter for MEMORIAL_FULL & FEAST_SAINT;
          //   Proper / Common Sunday W1 psalmody for SOLEMNITY & FEAST_LORD.
          const effectiveSaintMode =
            computedAssemblyMode === 'SOLEMNITY' ||
            computedAssemblyMode === 'FEAST_LORD' ||
            computedAssemblyMode === 'FEAST_SAINT' ||
            computedAssemblyMode === 'MEMORIAL_FULL'
              ? computedAssemblyMode
              : 'MEMORIAL_FULL';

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

          if (commonSlug) {
            const commons = await loadCommons();
            const commonItem = commons.items[commonSlug];
            if (commonItem) {
              commonLabel = commonItem.title;
              const rawCommonSecs =
                commonItem.hours[activeHour] ?? commonItem.hours[lookupHour] ?? [];
              const slicedCommon = extractSeasonalHourCycle(rawCommonSecs, 0);
              commonSections = isMidday
                ? inheritMiddayPsalmsAndCollect({
                    sections: normalizeSeasonalMiddaySections(slicedCommon, activeHour),
                    activeHour,
                    terceSections: commonItem.hours.MIDDAY_TERCE,
                  })
                : slicedCommon;
              commonMorningSections = extractSeasonalHourCycle(
                commonItem.hours.MORNING_PRAYER ?? [],
                0
              );
            }
          }

          const psalterBase = await loadPsalterBaseHour(
            effectivePsalterWeek,
            dayOfWeek,
            activeHour
          );

          const composed = composeSaintHourWithPsalterPsalmody({
            activeHour,
            assemblyMode: effectiveSaintMode,
            commonSections,
            commonMorningSections,
            psalterSections: psalterBase.sections,
            sanctoraleEntry: entry,
            saintTitle: displayEntryName,
            saintIdPrefix: `sanc-${entry.id}-${lookupHour}`,
            season: effectiveSeason,
          });

          if (composed.length > 0) {
            const labelParts: string[] = [];
            if (commonLabel) labelParts.push(commonLabel);
            if (
              (effectiveSaintMode === 'MEMORIAL_FULL' || effectiveSaintMode === 'FEAST_SAINT') &&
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

        const inferredCommon = inferCommonSlugForCelebration({
          title: displayedTitle,
          slug: displayedSlug,
          color: resolvedDay.primaryCelebration.color,
        });

        let commonSections: PdfHourSection[] = [];
        let commonMorningSections: PdfHourSection[] = [];
        let commonLabel = '';

        if (inferredCommon) {
          const commons = await loadCommons();
          const commonItem = commons.items[inferredCommon];
          const lookupHour: LiturgicalHourType =
            activeHour === 'EVENING_PRAYER_1' && !commonItem?.hours[activeHour]
              ? 'EVENING_PRAYER_2'
              : activeHour;
          if (commonItem) {
            commonLabel = commonItem.title;
            const rawCommonSecs =
              commonItem.hours[activeHour] ?? commonItem.hours[lookupHour] ?? [];
            const slicedCommon = extractSeasonalHourCycle(rawCommonSecs, 0);
            commonSections = isMidday
              ? inheritMiddayPsalmsAndCollect({
                  sections: normalizeSeasonalMiddaySections(slicedCommon, activeHour),
                  activeHour,
                  terceSections: commonItem.hours.MIDDAY_TERCE,
                })
              : slicedCommon;
            commonMorningSections = extractSeasonalHourCycle(
              commonItem.hours.MORNING_PRAYER ?? [],
              0
            );
          }
        }

        const psalterBase = await loadPsalterBaseHour(
          effectivePsalterWeek,
          dayOfWeek,
          activeHour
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
        });

        if (composed.length > 0) {
          const labelParts: string[] = [];
          if (commonLabel) labelParts.push(commonLabel);
          if (
            (effectiveSaintMode === 'MEMORIAL_FULL' || effectiveSaintMode === 'FEAST_SAINT') &&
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
    const psalterBase = await loadPsalterBaseHour(effectivePsalterWeek, dayOfWeek, activeHour);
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
