import {
  getEnglishKpvUnavailableNotice,
  mergeBilingualViAndEnHourSections,
  resolveEnglishKpvHourSections,
  resolveVerbatimPdfHourSections,
  type KpvSanctoraleEntry,
  type PdfHourSection,
  type VerbatimHourResolution,
} from '../lib/kpv-book-loader';
export {
  getEnglishKpvUnavailableNotice,
  mergeBilingualViAndEnHourSections,
  resolveEnglishKpvHourSections,
};
import {
  extractAntiphonsFromSections,
  findPsalmodySectionIndices,
  isPsalmodyHour,
  isPsalmodySectionTitle,
  resolvePsalmodyAntiphonsByPriority,
  composePsalmodySectionsWithAntiphons,
} from '../lib/psalmody-antiphon-composer';
import type {
  InDayLiturgicalOption,
  LiturgicalHourType,
  LiturgicalSeasonCode,
  ResolvedLiturgicalDay,
  StructuredLiturgyBlock,
} from '../types/liturgy';
import { applySeasonalMiddayHymnPriorityToPdfSections } from '../data/hour-supplements';
import {
  isIntercessionsTitle,
  mergeSplitIntercessionBlocks,
} from '../lib/liturgy-block-format';

/**
 * Canonical Liturgical Rank Assembly Mode following the General Instruction of the Liturgy of the Hours (GILH):
 * - SOLEMNITY: 100% Proper / Solemnity (including proper or Sunday W1 psalmody)
 * - FEAST_LORD: 100% Feast of the Lord Proper (keeps proper psalmody)
 * - FEAST_SAINT: Weekday 4-Week Psalter psalmody (unless Sanctorale provides a full proper hour with proper psalms)
 *                + 100% Feast Proper / Common of Saints for all other parts
 * - MEMORIAL_FULL: Outside privileged seasons (Early Advent Dec 1–16, Ordinary Time, Christmas after Jan 2, Easter after Octave):
 *                  Weekday 4-Week Psalter psalmody + 100% Proper / Common of Saints for all remaining parts
 *                  (Invitatory, Hymn, Short Reading, Responsory, Gospel Canticle Antiphon, Intercessions, Collect)
 * - MEMORIAL_COMMEMORATION: Privileged Seasons (Late Advent Dec 17–24 & Lent weekdays):
 *                           100% Seasonal Weekday hour + Saint's Concluding Collect (+ optional OOR Reading II)
 * - FERIA_SEASONAL: 100% Seasonal Weekday / Sunday / 4-Week Psalter
 * - NIGHT_PRAYER: Compline (always from Compline table by day of week / Sunday / Solemnity)
 */
export type LiturgicalAssemblyMode =
  | 'SOLEMNITY'
  | 'FEAST_LORD'
  | 'FEAST_SAINT'
  | 'MEMORIAL_FULL'
  | 'MEMORIAL_COMMEMORATION'
  | 'FERIA_SEASONAL'
  | 'NIGHT_PRAYER';

export interface ResolveAssemblyModeInput {
  activeHour: LiturgicalHourType;
  season: LiturgicalSeasonCode | string;
  month: number;
  day: number;
  rankCode?: string;
  celebrationSlug?: string;
  isSeasonalOption?: boolean;
  isCommemoration?: boolean;
  optionType?: InDayLiturgicalOption['optionType'];
}

const CLOSING_PRAYER_RE = /^(?:lời\s*nguyện|kinh\s*lạy\s*cha)\b/i;
const COLLECT_ONLY_RE = /^lời\s*nguyện\b/i;
const HYMN_TITLE_RE = /^thánh\s*thi\b/i;
const HYMN_OR_LEGACY_GIO_KINH_RE = /^(?:thánh\s*thi|giờ\s*kinh)\b/i;
const INVITATORY_TITLE_RE = /^giáo\s*đầu\b/i;
const INVITATORY_PSALM_TITLE_RE = /^tv\s*(?:94|99|66|23)\b/i;
const READING_TITLE_RE = /^lời\s*chúa\b/i;
const RESPONSORY_TITLE_RE = /^xướng\s*đáp\b/i;
const GOSPEL_ANTIPHON_TITLE_RE = /^(?:tc\s+tin\s+mừng|điệp\s+ca\s+thánh\s+ca\s+tin\s+mừng)/i;
const GOSPEL_CANTICLE_BODY_TITLE_RE = /^(?:thánh\s+ca\s+tin\s+mừng|benedictus|magnificat)/i;
const INTERCESSIONS_TITLE_RE = /^lời\s*cầu\b/i;
const KET_THUC_TITLE_RE = /^kết\s*thúc\b/i;
const READING_1_TITLE_RE = /^(?:bài\s+đọc\s+(?:1|i)\b|first\s+reading\b)/i;
const RESPONSORY_1_TITLE_RE = /^(?:xướng\s+đáp\s+(?:1|i)\b|first\s+responsory\b)/i;
const READING_2_TITLE_RE = /^(?:bài\s+đọc\s+(?:2|ii)\b|second\s+reading\b)/i;
const RESPONSORY_2_TITLE_RE = /^(?:xướng\s+đáp\s+(?:2|ii)\b|second\s+responsory\b)/i;

const SEASONAL_PRIORITY_RANK_CODES = new Set<string>([
  'TRIDUUM',
  'ASH_WEDNESDAY',
  'ASH_WEDNESDAY_HOLY_WEEK',
  'HOLY_WEEK',
  'EASTER_OCTAVE',
  'SUNDAY_ADVENT_LENT_EASTER',
  'SUNDAY_ORDINARY',
  'SUNDAY_CHRISTMAS',
  'WEEKDAY_ADVENT_PRIVILEGED',
  'WEEKDAY_LENT',
  'WEEKDAY_ADVENT',
  'WEEKDAY_CHRISTMAS',
  'WEEKDAY_EASTER',
  'WEEKDAY_ORDINARY',
  'FERIA',
]);

/**
 * Checks whether a date falls in a Privileged Weekday Season where Memorials are demoted
 * to Optional Commemorations (GILH §238–239):
 * - Late Advent: December 17–24
 * - Lent weekdays (from Ash Wednesday through Holy Week)
 */
export function isPrivilegedMemorialDemotionPeriod(
  season: LiturgicalSeasonCode | string,
  month: number,
  day: number
): boolean {
  if (season === 'LENT' || season === 'TRIDUUM') return true;
  if (season === 'ADVENT' && month === 12 && day >= 17 && day <= 24) return true;
  return false;
}

/**
 * Pure deterministic decision matrix mapping a liturgical day/option + active hour
 * to its exact GILH assembly mode.
 */
export function resolveLiturgicalAssemblyMode(
  input: ResolveAssemblyModeInput
): LiturgicalAssemblyMode {
  const {
    activeHour,
    season,
    month,
    day,
    rankCode = '',
    celebrationSlug = '',
    isSeasonalOption = false,
    isCommemoration = false,
    optionType,
  } = input;

  if (activeHour === 'NIGHT_PRAYER') {
    return 'NIGHT_PRAYER';
  }

  if (isCommemoration) {
    return 'MEMORIAL_COMMEMORATION';
  }

  if (
    isSeasonalOption ||
    optionType === 'SEASONAL_WEEKDAY' ||
    celebrationSlug === 'seasonal-default'
  ) {
    return 'FERIA_SEASONAL';
  }

  const normRank = String(rankCode).toUpperCase();

  if (normRank.includes('SOLEMNITY')) {
    return 'SOLEMNITY';
  }

  if (normRank === 'FEAST_LORD') {
    return 'FEAST_LORD';
  }

  if (normRank.includes('FEAST')) {
    return 'FEAST_SAINT';
  }

  if (normRank.includes('MEMORIAL') || normRank === 'COMMEMORATION') {
    if (isPrivilegedMemorialDemotionPeriod(season, month, day)) {
      return 'MEMORIAL_COMMEMORATION';
    }
    return 'MEMORIAL_FULL';
  }

  if (SEASONAL_PRIORITY_RANK_CODES.has(normRank)) {
    return 'FERIA_SEASONAL';
  }

  // Fallback: named saint celebration without explicit rank defaults to MEMORIAL_FULL (or COMMEMORATION in privileged season)
  if (celebrationSlug && celebrationSlug !== 'seasonal-default') {
    return isPrivilegedMemorialDemotionPeriod(season, month, day)
      ? 'MEMORIAL_COMMEMORATION'
      : 'MEMORIAL_FULL';
  }

  return 'FERIA_SEASONAL';
}

/**
 * Extracts ONLY the Ca vịnh psalmody sections (3 psalms/canticles) from an hour,
 * explicitly excluding the Invitatory Psalm (Tv 94 / Tv 99 / Tv 66 / Tv 23) that
 * precedes Thánh thi in Morning Prayer or Office of Readings.
 */
export function extractHourPsalmodySections(
  sections: PdfHourSection[],
  activeHour: LiturgicalHourType
): PdfHourSection[] {
  if (!Array.isArray(sections) || sections.length === 0) return [];
  const { startIdx, endIdx } = locatePsalmodySpan(sections, activeHour);
  if (startIdx < 0 || endIdx <= startIdx) return [];
  return sections.slice(startIdx, endIdx);
}

/**
 * Locates the exact contiguous [startIdx, endIdx) span of the hour's Ca vịnh psalmody
 * (skipping Giáo đầu + Invitatory Psalm Tv 94 before Thánh thi).
 */
export function locatePsalmodySpan(
  sections: PdfHourSection[],
  activeHour: LiturgicalHourType
): { startIdx: number; endIdx: number } {
  if (!Array.isArray(sections) || sections.length === 0) {
    return { startIdx: -1, endIdx: -1 };
  }

  // Find Hymn boundary first (if present) so Invitatory Psalm Tv 94 before Thánh thi is NEVER touched
  const hymnIdx = sections.findIndex((s) => HYMN_TITLE_RE.test((s?.title ?? '').trim()));
  const searchStart =
    hymnIdx >= 0 &&
    (activeHour === 'MORNING_PRAYER' ||
      activeHour === 'OFFICE_OF_READINGS' ||
      activeHour === 'EVENING_PRAYER_1' ||
      activeHour === 'EVENING_PRAYER_2' ||
      activeHour === 'MIDDAY_TERCE' ||
      activeHour === 'MIDDAY_SEXT' ||
      activeHour === 'MIDDAY_NONE')
      ? hymnIdx + 1
      : 0;

  let startIdx = -1;
  for (let i = searchStart; i < sections.length; i += 1) {
    const title = (sections[i]?.title ?? '').trim();
    if (INVITATORY_TITLE_RE.test(title)) continue;
    if (
      hymnIdx < 0 &&
      i <= 1 &&
      INVITATORY_PSALM_TITLE_RE.test(title) &&
      sections.some((s, idx) => idx > i && HYMN_TITLE_RE.test((s?.title ?? '').trim()))
    ) {
      continue;
    }
    if (isPsalmodySectionTitle(title)) {
      startIdx = i;
      break;
    }
    // Stop scanning once we pass into Short Reading / Gospel Canticle / Intercessions
    if (
      READING_TITLE_RE.test(title) ||
      GOSPEL_ANTIPHON_TITLE_RE.test(title) ||
      INTERCESSIONS_TITLE_RE.test(title)
    ) {
      break;
    }
  }

  if (startIdx < 0) return { startIdx: -1, endIdx: -1 };

  let endIdx = startIdx;
  while (endIdx < sections.length && isPsalmodySectionTitle((sections[endIdx]?.title ?? '').trim())) {
    endIdx += 1;
  }

  return { startIdx, endIdx };
}

function cloneSections(sections: PdfHourSection[]): PdfHourSection[] {
  return (Array.isArray(sections) ? sections : []).map((sec) => ({
    ...sec,
    blocks: Array.isArray(sec.blocks) ? sec.blocks.map((b) => ({ ...b })) : [],
    ...(Array.isArray(sec.alternativeBlocks)
      ? {
          alternativeBlocks: sec.alternativeBlocks.map((alt) => ({
            label: alt.label,
            blocks: Array.isArray(alt.blocks) ? alt.blocks.map((b) => ({ ...b })) : [],
          })),
        }
      : {}),
  }));
}

/**
 * Cleans common PDF/OCR text artifacts in KPV book strings:
 * - Joins hyphenated line breaks (`Ma-\nri-a`, `a-\n c`, `ê- n`)
 * - Fixes "Vinhsơ" / "Vinhsơn" typos -> "Vinh Sơn"
 */
export function cleanKpvOcrText(raw: string): string {
  if (!raw) return raw;
  return raw
    .replace(/([A-Za-zÀ-ỹ])-\r?\n\s*([a-zà-ỹ])/g, '$1-$2')
    .replace(/([A-Za-zÀ-ỹ])-\s+([a-zà-ỹ])/g, '$1-$2')
    .replace(/(?<![A-Za-zÀ-ỹ])Vinhsơn(?![A-Za-zÀ-ỹ])/g, 'Vinh Sơn')
    .replace(/(?<![A-Za-zÀ-ỹ])vinhsơn(?![A-Za-zÀ-ỹ])/g, 'Vinh Sơn')
    .replace(/(?<![A-Za-zÀ-ỹ])Vinhsơ(?![A-Za-zÀ-ỹ])/g, 'Vinh Sơn')
    .replace(/(?<![A-Za-zÀ-ỹ])vinhsơ(?![A-Za-zÀ-ỹ])/g, 'Vinh Sơn');
}

export interface ParsedCollectVariant {
  label: string;
  categoryHint?: string;
  seasonHint?: 'ADVENT' | 'CHRISTMAS' | 'EASTER' | 'ORDINARY' | 'LENT';
  blocks: StructuredLiturgyBlock[];
}

function detectSeasonHint(label: string): ParsedCollectVariant['seasonHint'] | undefined {
  const lower = label.toLowerCase();
  if (lower.includes('mùa vọng')) return 'ADVENT';
  if (lower.includes('mùa giáng sinh')) return 'CHRISTMAS';
  if (lower.includes('mùa phục sinh')) return 'EASTER';
  if (lower.includes('mùa chay')) return 'LENT';
  if (lower.includes('thường niên')) return 'ORDINARY';
  return undefined;
}

/**
 * Splits concatenated commons.json Collect blocks (e.g. "Thường Niên Mẫu A ... Mẫu B ... Mẫu C ..."
 * + "Mùa Vọng" + "Mùa Giáng Sinh" or "*Thánh tu sĩ ... *Một thánh nam Mẫu A ... Mẫu B ...")
 * into discrete single Collect variants so the UI renders 1 clean Collect by default with
 * a Mẫu 1 / Mẫu 2 switcher.
 */
export function parseCommonCollectVariants(
  blocks: StructuredLiturgyBlock[],
  saintTitle?: string,
  season?: LiturgicalSeasonCode | string
): ParsedCollectVariant[] {
  const shortSaintName = (saintTitle ?? '')
    .split(',')[0]
    .replace(/^(?:thánh|chân\s*phước|lễ\s*(?:nhớ|kính|trọng))\s+/i, '')
    .trim();

  const applySaintName = (text: string): string => {
    let next = cleanKpvOcrText(text).trim();
    if (shortSaintName) {
      // Only substitute explicit saint-name placeholders (e.g. "thánh ...", "chân phước T."),
      // NEVER the concluding liturgical ellipsis "Chúng con cầu xin..."
      next = next.replace(
        /((?:các\s+)?(?:thánh|chân\s*phước|vị\s*tử\s*đạo|giám\s*mục|linh\s*mục|trinh\s*nữ|nữ\s*tu)\s+)(?:\.\s*\.\s*\.|…|\bT\.\b|\bN\.\b)/gi,
        `$1${shortSaintName}`
      );
    }
    return next.replace(/\s{2,}/g, ' ').trim();
  };

  const rawEntries: Array<{ categoryHint: string; text: string }> = [];
  let activeRubricHeading = '';

  const splitInlinePrayerSamples = (rawText: string, inheritedCategory: string) => {
    let text = rawText
      .replace(/^Lời\s+nguyện\s+khi\s+không\s+có\s+lời\s+nguyện\s+riêng\s*:\s*/i, '')
      .trim();
    if (!text || /^\(theo\s+ngày\)$/i.test(text)) return;

    // Extract leading category prefix before "Mẫu A" or "Lạy ..."
    let localCategory = inheritedCategory;
    const leadingCatMatch =
      /^(?:\*\s*)?((?:Thường\s+Niên|Mùa\s+(?:Vọng|Giáng\s+Sinh|Phục\s+Sinh|Chay)|(?:Một|Nhiều)\s+thánh(?:\s+(?:nam|nữ|trinh\s+nữ|tử\s+đạo|mục\s+tử|tông\s+đồ|tiến\s+sĩ))?|Thánh(?:\s+(?:viện\s+phụ|tu\s+sĩ|nữ\s+tử\s+đạo|giám\s+mục|linh\s+mục|giáo\s+hoàng|tử\s+đạo|lo\s+việc\s+(?:bác\s+ái|giáo\s+dục)))|Trinh\s+nữ\s+tử\s+đạo|Trong\s+mùa\s+Phục\s+Sinh|Ngoài\s+mùa\s+Phục\s+Sinh)(?:\s*[:\-–])?)\s+(?=(?:Mẫu\s+[A-ZĐ1-9]|Lạy\s+))/i.exec(
        text
      );
    if (leadingCatMatch) {
      localCategory = leadingCatMatch[1].replace(/[:\-–]\s*$/, '').trim();
      text = text.slice(leadingCatMatch[0].length).trim();
    }

    // Split on inline "Mẫu A", "Mẫu B", ..., "Mẫu Đ", "Mẫu 1", "Hoặc:", "Hay là:"
    const markerRe = /(?:^|\s)(?:Mẫu\s+[A-ZĐ1-9]|Hoặc\s*:|Hay\s+là\s*:)\s+/gi;
    const markers: Array<{ index: number; end: number; tag: string }> = [];
    let m: RegExpExecArray | null;
    while ((m = markerRe.exec(text)) !== null) {
      markers.push({
        index: m.index,
        end: m.index + m[0].length,
        tag: m[0].trim().replace(/:$/, ''),
      });
    }

    if (markers.length >= 1) {
      // If there's prayer text before the first marker (e.g. prayer 1 followed by "Hoặc: prayer 2")
      const leadBeforeFirst = text.slice(0, markers[0].index).trim();
      if (leadBeforeFirst.length >= 25 && /^Lạy\s+/i.test(leadBeforeFirst)) {
        rawEntries.push({
          categoryHint: localCategory,
          text: applySaintName(leadBeforeFirst),
        });
      }
      for (let i = 0; i < markers.length; i += 1) {
        const start = markers[i].end;
        const end = i + 1 < markers.length ? markers[i + 1].index : text.length;
        const body = text.slice(start, end).trim();
        if (body.length >= 20) {
          rawEntries.push({
            categoryHint: localCategory,
            text: applySaintName(body),
          });
        }
      }
      return;
    }

    // Fallback: if a single paragraph still contains multiple full collects separated by "Chúng con cầu xin... Lạy "
    const multiPrayerParts = text
      .split(/(?<=Chúng\s+con\s+cầu\s+xin(?:\.\.\.|…|\.)?)\s+(?=(?:Mẫu\s+[A-ZĐ1-9]\s+|Lạy\s+))/i)
      .map((p) => p.replace(/^Mẫu\s+[A-ZĐ1-9]\s+/i, '').trim())
      .filter((p) => p.length >= 20);

    if (multiPrayerParts.length > 1) {
      for (const part of multiPrayerParts) {
        rawEntries.push({
          categoryHint: localCategory,
          text: applySaintName(part),
        });
      }
      return;
    }

    if (text.length >= 20) {
      rawEntries.push({
        categoryHint: localCategory,
        text: applySaintName(text),
      });
    }
  };

  for (const block of blocks) {
    if (!block?.text) continue;
    const raw = block.text.trim();
    if (!raw) continue;
    if (/^Lời\s+nguyện\s+khi\s+không\s+có\s+lời\s+nguyện\s+riêng\s*:?$/i.test(raw)) {
      continue;
    }
    if (block.type === 'rubric' && raw.length <= 80 && !/^Lạy\s+/i.test(raw)) {
      activeRubricHeading = raw.replace(/[:\-–]\s*$/, '').trim();
      continue;
    }
    splitInlinePrayerSamples(raw, activeRubricHeading);
  }

  if (rawEntries.length === 0) return [];

  // Deduplicate identical prayer bodies
  const deduped: Array<{ categoryHint: string; text: string }> = [];
  const seenTexts = new Set<string>();
  for (const entry of rawEntries) {
    const key = entry.text.toLowerCase().slice(0, 120);
    if (seenTexts.has(key)) continue;
    seenTexts.add(key);
    deduped.push(entry);
  }

  // Score each variant so the most liturgically appropriate Collect becomes Mẫu 1 by default
  const normSeason = String(season ?? '').toUpperCase();
  const normSaint = (saintTitle ?? '').toLowerCase();
  const isPluralSaint =
    /\b(?:các\s+thánh|bạn\s+tử\s+đạo|và\s+các\s+bạn|companions|martyrs)\b/i.test(normSaint);

  const scored = deduped.map((entry, originalIdx) => {
    let score = 0;
    const catLower = entry.categoryHint.toLowerCase();
    const sHint = detectSeasonHint(entry.categoryHint);

    // 1. Season alignment (e.g. Advent on 10/12 Our Lady of Loreto -> Mùa Vọng collect first!)
    if (normSeason === 'ADVENT' && sHint === 'ADVENT') score += 50;
    else if (normSeason === 'CHRISTMAS' && sHint === 'CHRISTMAS') score += 50;
    else if (normSeason === 'EASTER' && sHint === 'EASTER') score += 50;
    else if ((normSeason === 'ORDINARY_1' || normSeason === 'ORDINARY_2') && sHint === 'ORDINARY') score += 25;
    else if (sHint && normSeason && !normSeason.startsWith(sHint)) score -= 20;

    // 2. Saint category alignment
    if (isPluralSaint && catLower.includes('nhiều')) score += 30;
    if (!isPluralSaint && catLower.includes('một')) score += 20;
    if (!isPluralSaint && catLower.includes('nhiều')) score -= 15;
    if (normSaint.includes('trinh nữ') && normSaint.includes('tử đạo') && catLower.includes('trinh nữ tử đạo')) score += 40;
    else if (normSaint.includes('trinh nữ') && catLower.includes('trinh nữ')) score += 25;
    else if (normSaint.includes('nữ tu') && catLower.includes('tu sĩ')) score += 25;
    else if (normSaint.includes('bác ái') && catLower.includes('bác ái')) score += 25;
    else if (normSaint.includes('viện phụ') && catLower.includes('viện phụ')) score += 30;
    else if (normSaint.includes('giám mục') && catLower.includes('giám mục')) score += 25;
    else if (normSaint.includes('giáo hoàng') && catLower.includes('giáo hoàng')) score += 25;
    else if (normSaint.includes('linh mục') && catLower.includes('linh mục')) score += 25;

    return { entry, originalIdx, score, sHint };
  });

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.originalIdx - b.originalIdx;
  });

  // Keep a clean, manageable set of variants (up to 6; prioritize top seasonal / relevant ones)
  const selected = scored.slice(0, 6);

  return selected.map((item, idx) => {
    const shortCat = item.entry.categoryHint
      ? item.entry.categoryHint.replace(/^\*\s*/, '').trim()
      : '';
    const isSeasonalTag = Boolean(item.sHint && item.sHint !== 'ORDINARY');
    const label =
      isSeasonalTag && shortCat
        ? `Mẫu ${idx + 1} (${shortCat})`
        : `Mẫu ${idx + 1}`;
    const blocksForVariant: StructuredLiturgyBlock[] = [];
    if (shortCat && selected.length > 1) {
      blocksForVariant.push({
        type: 'rubric',
        label: 'NOTE',
        text: shortCat,
      });
    }
    blocksForVariant.push({
      type: 'paragraph',
      text: item.entry.text,
    });
    return {
      label,
      categoryHint: shortCat || undefined,
      seasonHint: item.sHint,
      blocks: blocksForVariant,
    };
  });
}

/**
 * Extracts a clean fallback Collect from a Common of Saints' Morning Prayer or Evening Prayer
 * (which in commons.json may live in either a `Lời nguyện` section or inside `Kinh Lạy Cha`
 * prefixed with "Lời nguyện khi không có lời nguyện riêng: ...").
 * Always displays ONLY 1 default Collect and attaches `alternativeBlocks` when multiple samples exist.
 */
export function extractCleanCommonCollect(
  commonSections: PdfHourSection[],
  saintTitle?: string,
  idPrefix = 'common',
  season?: LiturgicalSeasonCode | string
): PdfHourSection | null {
  if (!Array.isArray(commonSections) || commonSections.length === 0) return null;

  const directCollect = commonSections.find((s) =>
    COLLECT_ONLY_RE.test((s?.title ?? '').trim())
  );
  if (directCollect && Array.isArray(directCollect.blocks) && directCollect.blocks.length > 0) {
    const variants = parseCommonCollectVariants(directCollect.blocks, saintTitle, season);
    if (variants.length > 0) {
      return {
        ...directCollect,
        id: `${idPrefix}-common-collect`,
        title: 'Lời nguyện',
        blocks: variants[0].blocks,
        ...(variants.length > 1
          ? {
              alternativeBlocks: variants.map((v) => ({
                label: v.label,
                blocks: v.blocks,
              })),
            }
          : {}),
      };
    }
  }

  const ourFatherWithCollect = commonSections.find((s) =>
    /^kinh\s*lạy\s*cha\b/i.test((s?.title ?? '').trim())
  );
  if (
    ourFatherWithCollect &&
    Array.isArray(ourFatherWithCollect.blocks) &&
    ourFatherWithCollect.blocks.length > 0
  ) {
    const variants = parseCommonCollectVariants(ourFatherWithCollect.blocks, saintTitle, season);
    if (variants.length > 0) {
      return {
        id: `${idPrefix}-common-collect`,
        title: 'Lời nguyện',
        blocks: variants[0].blocks,
        ...(variants.length > 1
          ? {
              alternativeBlocks: variants.map((v) => ({
                label: v.label,
                blocks: v.blocks,
              })),
            }
          : {}),
      };
    }
  }

  return null;
}

function replaceOrInsertCollect(
  sections: PdfHourSection[],
  collectSection: PdfHourSection
): PdfHourSection[] {
  const out = [...sections];
  // Remove any placeholder "Kinh Lạy Cha" or old "Lời nguyện" sections at the tail before inserting the clean Collect
  const firstClosingIdx = out.findIndex((s) => CLOSING_PRAYER_RE.test((s?.title ?? '').trim()));
  if (firstClosingIdx >= 0) {
    const filtered = out.filter((s, idx) => idx === firstClosingIdx || !CLOSING_PRAYER_RE.test((s?.title ?? '').trim()));
    const targetIdx = filtered.findIndex((s) => CLOSING_PRAYER_RE.test((s?.title ?? '').trim()));
    if (targetIdx >= 0) {
      filtered[targetIdx] = collectSection;
    } else {
      filtered.push(collectSection);
    }
    return filtered;
  }
  const ketThucIdx = out.findIndex((s) => KET_THUC_TITLE_RE.test((s?.title ?? '').trim()));
  if (ketThucIdx >= 0) {
    out.splice(ketThucIdx, 0, collectSection);
  } else {
    out.push(collectSection);
  }
  return out;
}

function stripPlaceholderOurFatherSection(sections: PdfHourSection[]): PdfHourSection[] {
  return sections.filter((s) => {
    if (!/^kinh\s*lạy\s*cha\b/i.test((s?.title ?? '').trim())) return true;
    const joined = (s.blocks ?? []).map((b) => b?.text ?? '').join(' ');
    return !/lời\s+nguyện\s+khi\s+không\s+có\s+lời\s+nguyện\s+riêng/i.test(joined);
  });
}

function replaceSingleSectionByTitle(
  sections: PdfHourSection[],
  matcher: RegExp,
  replacement: PdfHourSection
): PdfHourSection[] {
  const idx = sections.findIndex((s) => matcher.test((s?.title ?? '').trim()));
  if (idx >= 0) {
    const next = [...sections];
    next[idx] = replacement;
    return next;
  }
  return sections;
}

export interface ComposeSaintHourParams {
  activeHour: LiturgicalHourType;
  assemblyMode: 'SOLEMNITY' | 'FEAST_LORD' | 'FEAST_SAINT' | 'MEMORIAL_FULL';
  commonSections: PdfHourSection[];
  commonMorningSections?: PdfHourSection[];
  psalterSections: PdfHourSection[];
  solemnityMiddayFallbackSections?: PdfHourSection[];
  sanctoraleEntry?: KpvSanctoraleEntry | null;
  properOverride?: {
    collect?: string;
    benedictusAntiphon?: string;
    magnificatAntiphon?: string;
    reading2?: PdfHourSection | null;
    responsory2?: PdfHourSection | null;
  } | null;
  saintTitle: string;
  saintIdPrefix: string;
  season?: LiturgicalSeasonCode | string;
  dateISO?: string;
}

const SAINT_PLACEHOLDER_RE = /\b(Thánh|thánh|Chân\s+phước|chân\s+phước)\s*(?:(?:\.\s*){2,}|…+)/g;
const OOR_HYMN_LIKE_MORNING_RE = /Thánh\s+thi\s+như\s+Kinh\s+Sáng/i;

function extractShortVietnameseSaintName(saintTitle: string): string {
  const cleaned = (saintTitle ?? '')
    .replace(/\([^)]*\)/g, ' ')
    .split(',')[0]
    .replace(/^(?:Lễ\s+(?:trọng|kính|nhớ)?\s*)/i, '')
    .replace(/^(?:Các\s+)?(?:Thánh|Chân\s+phước)\s+/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || saintTitle.trim();
}

function substituteSaintPlaceholdersInSections(
  sections: PdfHourSection[],
  saintTitle: string
): PdfHourSection[] {
  const shortName = extractShortVietnameseSaintName(saintTitle);
  if (!shortName) return sections;

  const replaceText = (text: string): string => {
    if (!SAINT_PLACEHOLDER_RE.test(text)) return text;
    SAINT_PLACEHOLDER_RE.lastIndex = 0;
    return text.replace(SAINT_PLACEHOLDER_RE, (_match, prefix: string) => `${prefix} ${shortName}`);
  };

  return sections.map((sec) => ({
    ...sec,
    blocks: (sec.blocks ?? []).map((blk) => {
      if (blk.type !== 'antiphon' && blk.type !== 'paragraph') return blk;
      return {
        ...blk,
        ...(typeof blk.text === 'string' ? { text: replaceText(blk.text) } : {}),
      };
    }),
  }));
}

/**
 * Composes a complete Saint celebration hour (Solemnity, Feast, or Memorial outside privileged seasons)
 * by synchronizing:
 * 1. Non-psalmody parts (Giáo đầu, Thánh thi, Bài đọc ngắn, Xướng đáp, Điệp ca Tin Mừng, Lời cầu, Lời nguyện):
 *    100% from Proper (if available) -> matched Common of Saints (NEVER mixing Advent/Seasonal Weekday parts!).
 * 2. Ca vịnh (3 Psalms/Canticles + Antiphons, GILH §§227–230):
 *    - SOLEMNITY & FEAST_LORD: NEVER swap to weekday 4-week psalter (uses Proper / Common /
 *      Sunday Week I / Gradual Complementary psalmody).
 *    - FEAST_SAINT: MORNING_PRAYER, EVENING_PRAYER_1, EVENING_PRAYER_2, and OFFICE_OF_READINGS
 *      ALWAYS keep Sunday Week I / Common of Saints psalmody; only Midday (Terce/Sext/None)
 *      may fall back to weekday psalter when Proper/Common lacks complementary midday psalms.
 *    - MEMORIAL_FULL: ALWAYS uses the Weekday 4-Week Psalter for all hours.
 */
export function composeSaintHourWithPsalterPsalmody(
  params: ComposeSaintHourParams
): PdfHourSection[] {
  const {
    activeHour,
    assemblyMode,
    commonSections,
    commonMorningSections = [],
    psalterSections,
    solemnityMiddayFallbackSections = [],
    sanctoraleEntry,
    properOverride,
    saintTitle,
    saintIdPrefix,
    season,
    dateISO,
  } = params;

  const isMidday =
    activeHour === 'MIDDAY_TERCE' ||
    activeHour === 'MIDDAY_SEXT' ||
    activeHour === 'MIDDAY_NONE';
  const lookupHour: LiturgicalHourType =
    activeHour === 'EVENING_PRAYER_1' &&
    !(sanctoraleEntry?.hours?.[activeHour]?.length)
      ? 'EVENING_PRAYER_2'
      : activeHour;
  const properHour = sanctoraleEntry?.hours?.[lookupHour] ?? [];

const STUB_PSALMODY_REF_RE = /^Ca\s+vịnh\s+(?:tuần\s+I|lấy\s+Phần\s+Chung)/i;
const PSALM_OPENING_SPLIT_RE =
  /\s+(?:Lạy\s+Thiên\s+Chúa,\s+Ngài\s+là\s+Chúa\s+con\s+thờ|Chúc\s+tụng\s+Chúa\s+đi,\s+mọi\s+công\s+trình|Hát\s+lên\s+mừng\s+Chúa)\b/i;

function isStubPsalmodySection(sec: PdfHourSection | null | undefined): boolean {
  if (!sec) return false;
  const title = (sec.title ?? '').trim();
  if (STUB_PSALMODY_REF_RE.test(title)) return true;
  const firstText = (sec.blocks?.[0]?.text ?? '').trim();
  return STUB_PSALMODY_REF_RE.test(firstText);
}

function isStubProperHour(
  properHour: PdfHourSection[] | undefined,
  activeHour: LiturgicalHourType
): boolean {
  if (!Array.isArray(properHour) || properHour.length === 0) return false;
  if (
    activeHour === 'MORNING_PRAYER' ||
    activeHour === 'EVENING_PRAYER_1' ||
    activeHour === 'EVENING_PRAYER_2'
  ) {
    if (properHour.some((sec) => isStubPsalmodySection(sec))) return true;
    const hasReading = properHour.some((s) => READING_TITLE_RE.test((s?.title ?? '').trim()));
    const hasIntercessions = properHour.some((s) =>
      INTERCESSIONS_TITLE_RE.test((s?.title ?? '').trim())
    );
    if (properHour.length < 4 && !hasReading && !hasIntercessions) {
      return true;
    }
  }
  return false;
}

function extractNumberedStubAntiphons(
  properHour: PdfHourSection[] | undefined
): [string, string, string] | null {
  if (!Array.isArray(properHour)) return null;
  const found: Partial<Record<1 | 2 | 3, string>> = {};
  for (const sec of properHour) {
    if (!isStubPsalmodySection(sec)) continue;
    for (const blk of sec.blocks ?? []) {
      if (blk.type === 'paragraph' && typeof blk.text === 'string') {
        const m = blk.text.trim().match(/^([1-3])\s+(.+)$/);
        if (m) {
          const num = Number(m[1]) as 1 | 2 | 3;
          const antPart = m[2].split(PSALM_OPENING_SPLIT_RE)[0].replace(/\s+/g, ' ').trim();
          if (antPart && !found[num]) {
            found[num] = antPart;
          }
        }
      } else if (blk.type === 'verse' && Array.isArray(blk.lines)) {
        let activeNum: (1 | 2 | 3) | null = null;
        let parts: string[] = [];
        const flush = () => {
          if (activeNum && parts.length > 0 && !found[activeNum]) {
            found[activeNum] = parts.join(' ').replace(/\s+/g, ' ').trim();
          }
          activeNum = null;
          parts = [];
        };
        for (const rawLine of blk.lines) {
          const line = rawLine.trim();
          if (!line) continue;
          const m = line.match(/^([1-3])\s+(.+)$/);
          if (m) {
            flush();
            activeNum = Number(m[1]) as 1 | 2 | 3;
            parts = [m[2].trim()];
          } else if (activeNum) {
            parts.push(line);
          }
        }
        flush();
      }
    }
  }
  if (found[1] && found[2] && found[3]) {
    return [found[1], found[2], found[3]];
  }
  return null;
}

  // 0. If the Sanctorale entry already supplies a FULL proper hour with psalm verses
  //    (e.g. Solemnities like 08/12 Immaculate Conception, 19/03 St. Joseph, 01/11 All Saints, 24/11 Vietnamese Martyrs,
  //     or Feasts of the Lord / Major Feasts with proper psalms), honor it directly for SOLEMNITY/FEAST_LORD/FEAST_SAINT.
  const properIsStub = isStubProperHour(properHour, activeHour);
  const properPsalmIndexSet = new Set(
    Array.isArray(properHour) ? findPsalmodySectionIndices(properHour) : []
  );
  const properHourHasFullPsalms =
    Array.isArray(properHour) &&
    !properIsStub &&
    properHour.some(
      (sec, idx) =>
        properPsalmIndexSet.has(idx) &&
        Array.isArray(sec?.blocks) &&
        sec.blocks.some((b) => b && b.type === 'verse')
    );

  if (
    Array.isArray(properHour) &&
    properHour.length >= 2 &&
    properHourHasFullPsalms &&
    !properIsStub &&
    assemblyMode !== 'MEMORIAL_FULL'
  ) {
    return cloneSections(properHour);
  }

  // 1. Start from the matched Common of Saints for the hour (never from Advent/Seasonal Weekday!)
  let composed = cloneSections(commonSections);

  // Trim any leaked next-Common tail from PDF extraction (e.g. THANH_TONG_DO EP2 leaking "Phần Chung Thánh Trinh Nữ")
  const leakedNextCommonIdx = composed.findIndex(
    (sec) =>
      Array.isArray(sec?.blocks) &&
      sec.blocks.some((b) => typeof b?.text === 'string' && /^Phần\s+Chung\s+/i.test(b.text.trim()))
  );
  if (leakedNextCommonIdx > 0) {
    composed = composed.slice(0, leakedNextCommonIdx);
  }

  const isSolemnityOrFeastLord =
    assemblyMode === 'SOLEMNITY' || assemblyMode === 'FEAST_LORD';

  // Special handling when a Common has sparse/empty sections for Midday Sext/None (e.g. THANH_TU_DAO):
  // NEVER fall back to weekday 4-week psalter for SOLEMNITY or FEAST_LORD.
  if (isMidday && composed.length < 2) {
    if (isSolemnityOrFeastLord) {
      if (solemnityMiddayFallbackSections.length > 0) {
        composed = cloneSections(solemnityMiddayFallbackSections);
      }
    } else if (psalterSections.length > 0) {
      composed = cloneSections(psalterSections);
    }
  } else if (
    composed.length === 0 &&
    psalterSections.length > 0 &&
    !(isMidday && isSolemnityOrFeastLord)
  ) {
    composed = cloneSections(psalterSections);
  }

  // For SOLEMNITY / FEAST_LORD Midday Sext & None: if the matched Common supplied Hymn / Reading /
  // Responsory without psalmody sections (e.g. THANH_MUC_TU, THANH_NAM), inject canonical Gradual /
  // Complementary or Sunday Week I psalmody from solemnityMiddayFallbackSections while preserving
  // the matched Common's non-psalmody parts.
  if (
    isMidday &&
    isSolemnityOrFeastLord &&
    solemnityMiddayFallbackSections.length > 0 &&
    findPsalmodySectionIndices(composed).length === 0
  ) {
    const fallbackPsalms = extractHourPsalmodySections(solemnityMiddayFallbackSections, activeHour);
    if (fallbackPsalms.length > 0) {
      const readingIdx = composed.findIndex((s) => READING_TITLE_RE.test((s?.title ?? '').trim()));
      const hymnIdx = composed.findIndex((s) => HYMN_TITLE_RE.test((s?.title ?? '').trim()));
      const insertAt = readingIdx >= 0 ? readingIdx : hymnIdx >= 0 ? hymnIdx + 1 : 0;
      composed = [
        ...composed.slice(0, insertAt),
        ...cloneSections(fallbackPsalms),
        ...composed.slice(insertAt),
      ];
    }
  }

  // Preserve Common single Midday antiphon for Feasts/Solemnities before swapping weekday psalms
  // and before seasonal midday hymn priority overwrites the Common hymn section.
  let commonSingleMiddayAntiphon: string | null = null;
  if (
    isMidday &&
    (assemblyMode === 'FEAST_SAINT' || assemblyMode === 'FEAST_LORD' || assemblyMode === 'SOLEMNITY')
  ) {
    for (const sec of composed) {
      const antBlk = (sec?.blocks ?? []).find((b) => b?.type === 'antiphon' && b.text?.trim());
      if (antBlk?.text?.trim()) {
        let antText = antBlk.text.trim();
        if (season !== 'EASTER') {
          antText = antText.replace(/\s*\(H\)\s*/gi, '').trim();
        }
        commonSingleMiddayAntiphon = antText;
        break;
      }
    }
    if (commonSingleMiddayAntiphon) {
      composed = composed.map((sec) =>
        HYMN_TITLE_RE.test((sec?.title ?? '').trim())
          ? { ...sec, blocks: (sec.blocks ?? []).filter((b) => b?.type !== 'antiphon') }
          : sec
      );
    }
  }

  // Normalize Office of Readings (Kinh Sách): Commons only store Hymn + 3 Psalms + Responsory.
  // Inject Common Invitatory (from Common Morning Prayer) at top, and Psalter Reading I + Responsory I
  // (+ Proper/Psalter Reading II & Responsory II) after the psalmody.
  if (activeHour === 'OFFICE_OF_READINGS') {
    const hasInvitatory = composed.some((s) => INVITATORY_TITLE_RE.test((s?.title ?? '').trim()));
    if (!hasInvitatory && commonMorningSections.length > 0) {
      const commonInv = commonMorningSections.find((s) =>
        INVITATORY_TITLE_RE.test((s?.title ?? '').trim())
      );
      const commonInvPsalm = commonMorningSections.find((s) =>
        INVITATORY_PSALM_TITLE_RE.test((s?.title ?? '').trim())
      );
      const prefix: PdfHourSection[] = [];
      if (commonInv) prefix.push({ ...commonInv, blocks: [...(commonInv.blocks ?? [])] });
      if (commonInvPsalm) {
        prefix.push({ ...commonInvPsalm, blocks: [...(commonInvPsalm.blocks ?? [])] });
      }
      if (prefix.length > 0) {
        composed = [...prefix, ...composed];
      }
    }

    // Rename generic "Giờ Kinh" hymn heading in THANH_TIEN_SI / THANH_NAM OOR to "Thánh thi" for clean UI labeling,
    // and replace "Thánh thi như Kinh Sáng" cross-reference stubs with the actual Common Morning Prayer Hymn.
    const commonMorningHymn = commonMorningSections.find(
      (s) =>
        HYMN_TITLE_RE.test((s?.title ?? '').trim()) &&
        Array.isArray(s.blocks) &&
        s.blocks.some((b) => b?.type === 'verse')
    );
    composed = composed.map((s) => {
      const trimmedTitle = (s?.title ?? '').trim();
      const normalizedSec = /^giờ\s*kinh$/i.test(trimmedTitle) ? { ...s, title: 'Thánh thi' } : s;
      const isOorHymnStub =
        HYMN_TITLE_RE.test((normalizedSec?.title ?? '').trim()) &&
        Array.isArray(normalizedSec.blocks) &&
        !normalizedSec.blocks.some((b) => b?.type === 'verse') &&
        normalizedSec.blocks.some(
          (b) => typeof b?.text === 'string' && OOR_HYMN_LIKE_MORNING_RE.test(b.text)
        );
      if (isOorHymnStub && commonMorningHymn) {
        return {
          ...commonMorningHymn,
          id: `${saintIdPrefix}-oor-hymn`,
          title: 'Thánh thi',
          blocks: commonMorningHymn.blocks.map((b) => ({
            ...b,
            ...(Array.isArray(b.lines) ? { lines: [...b.lines] } : {}),
          })),
        };
      }
      return normalizedSec;
    });

    const hasReading1 = composed.some((s) => READING_1_TITLE_RE.test((s?.title ?? '').trim()));
    if (!hasReading1 && psalterSections.length > 0) {
      const psalterReading1 = psalterSections.find((s) =>
        READING_1_TITLE_RE.test((s?.title ?? '').trim())
      );
      const psalterResp1 = psalterSections.find((s) =>
        RESPONSORY_1_TITLE_RE.test((s?.title ?? '').trim())
      );
      if (psalterReading1) composed.push({ ...psalterReading1, blocks: [...psalterReading1.blocks] });
      if (psalterResp1) composed.push({ ...psalterResp1, blocks: [...psalterResp1.blocks] });
    }

    const hasReading2 = composed.some((s) => READING_2_TITLE_RE.test((s?.title ?? '').trim()));
    if (!hasReading2) {
      const entryProp = Array.isArray(sanctoraleEntry?.properSections)
        ? sanctoraleEntry!.properSections
        : [];
      const properR2 =
        properOverride?.reading2 ??
        properHour.find((s) => READING_2_TITLE_RE.test((s?.title ?? '').trim())) ??
        entryProp.find((s) => READING_2_TITLE_RE.test((s?.title ?? '').trim())) ??
        psalterSections.find((s) => READING_2_TITLE_RE.test((s?.title ?? '').trim())) ??
        null;
      const properResp2 =
        properOverride?.responsory2 ??
        properHour.find((s) => RESPONSORY_2_TITLE_RE.test((s?.title ?? '').trim())) ??
        entryProp.find((s) => RESPONSORY_2_TITLE_RE.test((s?.title ?? '').trim())) ??
        psalterSections.find((s) => RESPONSORY_2_TITLE_RE.test((s?.title ?? '').trim())) ??
        null;
      if (properR2) composed.push({ ...properR2, blocks: [...properR2.blocks] });
      if (properResp2) composed.push({ ...properResp2, blocks: [...properResp2.blocks] });
    }
  }

  // 2. CORE RUBRIC (GILH §§227–230):
  //    - SOLEMNITY & FEAST_LORD: NEVER swap to weekday 4-week psalter.
  //    - FEAST_SAINT: MORNING_PRAYER, EVENING_PRAYER_1, EVENING_PRAYER_2, and OFFICE_OF_READINGS
  //      ALWAYS keep Sunday Week I / Common of Saints psalmody (never swapped to weekday psalter).
  //      Only MIDDAY_TERCE / MIDDAY_SEXT / MIDDAY_NONE of FEAST_SAINT may fall back to weekday
  //      psalter if the Common/Proper has no complementary/proper midday psalms.
  //    - MEMORIAL_FULL: ALWAYS uses the Weekday 4-Week Psalter for all hours.
  const properUsesSundayOrCommonPsalmody =
    assemblyMode === 'FEAST_SAINT' &&
    (!isMidday ||
      (Array.isArray(properHour) && properHour.some((sec) => isStubPsalmodySection(sec))));

  const shouldUseWeekdayPsalterPsalmody =
    assemblyMode === 'MEMORIAL_FULL' ||
    (assemblyMode === 'FEAST_SAINT' && isMidday && !properUsesSundayOrCommonPsalmody);

  if (shouldUseWeekdayPsalterPsalmody && psalterSections.length > 0) {
    const weekdayPsalms = extractHourPsalmodySections(psalterSections, activeHour);
    if (weekdayPsalms.length > 0) {
      const span = locatePsalmodySpan(composed, activeHour);
      if (span.startIdx >= 0 && span.endIdx > span.startIdx) {
        composed = [
          ...composed.slice(0, span.startIdx),
          ...cloneSections(weekdayPsalms),
          ...composed.slice(span.endIdx),
        ];
      } else if (isMidday) {
        // Common Midday Sext/None often omits psalms; insert Weekday Psalter Midday psalms right after Thánh thi (or at start)
        const hymnIdx = composed.findIndex((s) => HYMN_TITLE_RE.test((s?.title ?? '').trim()));
        const insertAt = hymnIdx >= 0 ? hymnIdx + 1 : 0;
        composed = [
          ...composed.slice(0, insertAt),
          ...cloneSections(weekdayPsalms),
          ...composed.slice(insertAt),
        ];
      }
    }
  }

  // Apply Common single Midday antiphon to the swapped weekday psalms (stripping Ordinary Time weekday antiphons)
  if (isMidday && commonSingleMiddayAntiphon) {
    const middayPsalmIndices = findPsalmodySectionIndices(composed);
    if (middayPsalmIndices.length > 0) {
      const firstPsalmIdx = middayPsalmIndices[0];
      const psalmIdxSet = new Set(middayPsalmIndices);
      composed = composed.map((sec, idx) => {
        if (!psalmIdxSet.has(idx)) return sec;
        const withoutAnts = (sec.blocks ?? []).filter((b) => b?.type !== 'antiphon');
        if (idx === firstPsalmIdx) {
          return {
            ...sec,
            blocks: [
              {
                type: 'antiphon' as const,
                role: 'ALL' as const,
                label: 'ĐC:',
                text: commonSingleMiddayAntiphon,
              },
              ...withoutAnts,
            ],
          };
        }
        return { ...sec, blocks: withoutAnts };
      });
    }
  }

  // 3. Apply Tier 1 Proper Psalmody Antiphons ONLY for Solemnity / Feast that specifies 3 proper psalm antiphons
  const properFeastPsalmAntiphons =
    (assemblyMode === 'SOLEMNITY' || assemblyMode === 'FEAST_LORD' || assemblyMode === 'FEAST_SAINT') &&
    Array.isArray(properHour) &&
    isPsalmodyHour(activeHour)
      ? (extractNumberedStubAntiphons(properHour) ?? extractAntiphonsFromSections(properHour))
      : null;

  if (properFeastPsalmAntiphons) {
    const resolvedTier1 = resolvePsalmodyAntiphonsByPriority({
      solemnityOrFeastAntiphons: properFeastPsalmAntiphons,
      solemnityLabel: saintTitle,
    });
    composed = composePsalmodySectionsWithAntiphons(composed, resolvedTier1);
  }

  // 4. Overlay any Proper non-psalmody sections from the Sanctorale entry (Hymn, Reading, Responsory, Intercessions)
  if (Array.isArray(properHour) && properHour.length > 0) {
    for (const sec of properHour) {
      if (isStubPsalmodySection(sec)) continue;
      const title = (sec?.title ?? '').trim();
      if (!title || !Array.isArray(sec.blocks) || sec.blocks.length === 0) continue;
      if (isPsalmodySectionTitle(title)) continue;
      const isHymnCandidate =
        HYMN_TITLE_RE.test(title) ||
        (HYMN_OR_LEGACY_GIO_KINH_RE.test(title) &&
          sec.blocks.some((b) => b?.type === 'verse'));
      if (isHymnCandidate) {
        composed = replaceSingleSectionByTitle(composed, HYMN_OR_LEGACY_GIO_KINH_RE, {
          ...sec,
          title: 'Thánh thi',
          blocks: [...sec.blocks],
        });
      } else if (READING_TITLE_RE.test(title)) {
        composed = replaceSingleSectionByTitle(composed, READING_TITLE_RE, {
          ...sec,
          blocks: [...sec.blocks],
        });
      } else if (RESPONSORY_TITLE_RE.test(title)) {
        composed = replaceSingleSectionByTitle(composed, RESPONSORY_TITLE_RE, {
          ...sec,
          blocks: [...sec.blocks],
        });
      } else if (INTERCESSIONS_TITLE_RE.test(title)) {
        composed = replaceSingleSectionByTitle(composed, INTERCESSIONS_TITLE_RE, {
          ...sec,
          blocks: [...sec.blocks],
        });
      }
    }

    // Apply Proper Gospel Canticle Antiphon (Benedictus / Magnificat) if present in properHour
    const properAntiphonBlocks = properHour
      .filter(
        (sec, idx) =>
          !isStubPsalmodySection(sec) &&
          !(properFeastPsalmAntiphons && properPsalmIndexSet.has(idx))
      )
      .flatMap((sec) =>
        (Array.isArray(sec?.blocks) ? sec.blocks : []).filter((b) => b?.type === 'antiphon')
      );

    if (properAntiphonBlocks.length > 0) {
      composed = applyGospelCanticleAntiphon(
        composed,
        properAntiphonBlocks,
        `${saintIdPrefix}-proper-gospel-ant`
      );
    }
  }

  // 5. Apply explicit properOverride Gospel Canticle Antiphon if provided (e.g. Mary Mother of the Church)
  const overrideAntText =
    activeHour === 'MORNING_PRAYER'
      ? properOverride?.benedictusAntiphon
      : activeHour === 'EVENING_PRAYER_1' || activeHour === 'EVENING_PRAYER_2'
        ? properOverride?.magnificatAntiphon
        : undefined;
  if (overrideAntText && overrideAntText.trim()) {
    composed = applyGospelCanticleAntiphon(
      composed,
      [{ type: 'antiphon', role: 'ALL', label: 'ĐC:', text: overrideAntText.trim() }],
      `${saintIdPrefix}-override-gospel-ant`
    );
  }

  // 6. Apply Proper Collect ("Lời nguyện") -> else clean Common Collect (stripping "Kinh Lạy Cha" placeholder wrapper)
  const properSections = Array.isArray(sanctoraleEntry?.properSections)
    ? sanctoraleEntry!.properSections
    : [];
  const sanctoraleCollect =
    properSections.find((sec) => COLLECT_ONLY_RE.test((sec?.title ?? '').trim())) ??
    sanctoraleEntry?.hours?.MORNING_PRAYER?.find((sec) =>
      COLLECT_ONLY_RE.test((sec?.title ?? '').trim())
    ) ??
    null;

  if (properOverride?.collect && properOverride.collect.trim()) {
    composed = replaceOrInsertCollect(composed, {
      id: `${saintIdPrefix}-proper-collect`,
      title: 'Lời nguyện',
      blocks: [{ type: 'paragraph', text: properOverride.collect.trim() }],
    });
  } else if (
    sanctoraleCollect &&
    Array.isArray(sanctoraleCollect.blocks) &&
    sanctoraleCollect.blocks.length > 0
  ) {
    composed = replaceOrInsertCollect(composed, {
      ...sanctoraleCollect,
      id: `${saintIdPrefix}-proper-collect`,
      title: 'Lời nguyện',
      blocks: sanctoraleCollect.blocks.map((b) => ({ ...b })),
    });
  } else {
    const cleanCommonCollect =
      extractCleanCommonCollect(composed, saintTitle, saintIdPrefix, season) ??
      extractCleanCommonCollect(commonMorningSections, saintTitle, saintIdPrefix, season);
    if (cleanCommonCollect) {
      composed = replaceOrInsertCollect(composed, cleanCommonCollect);
    } else {
      composed = stripPlaceholderOurFatherSection(composed);
    }
  }

  if (isMidday && season) {
    composed = applySeasonalMiddayHymnPriorityToPdfSections(composed, activeHour, season, dateISO);
  }

  composed = substituteSaintPlaceholdersInSections(composed, saintTitle);

  return composed;
}

function applyGospelCanticleAntiphon(
  sections: PdfHourSection[],
  antiphonBlocks: StructuredLiturgyBlock[],
  id: string
): PdfHourSection[] {
  const next = [...sections];
  const tcIdx = next.findIndex((s) => GOSPEL_ANTIPHON_TITLE_RE.test((s?.title ?? '').trim()));
  if (tcIdx >= 0) {
    const existing = next[tcIdx];
    const nonAntiphons = (existing.blocks ?? []).filter((b) => b.type !== 'antiphon');
    next[tcIdx] = {
      ...existing,
      title: 'Tc Tin Mừng',
      blocks: [...antiphonBlocks, ...nonAntiphons],
    };
    return next;
  }

  const bodyIdx = next.findIndex((s) =>
    GOSPEL_CANTICLE_BODY_TITLE_RE.test((s?.title ?? '').trim())
  );
  const antSec: PdfHourSection = {
    id,
    title: 'Tc Tin Mừng',
    blocks: antiphonBlocks,
  };
  if (bodyIdx >= 0) {
    next.splice(bodyIdx, 0, antSec);
  } else {
    next.push(antSec);
  }
  return next;
}

function normalizeIntercessionsInResolution(
  resolution: VerbatimHourResolution | null
): VerbatimHourResolution | null {
  if (!resolution || !Array.isArray(resolution.sections)) return resolution;
  let changed = false;
  const nextSections = resolution.sections.map((sec) => {
    if (!sec || !sec.blocksByLang) return sec;
    const titles = Object.values(sec.titleByLang ?? {});
    if (!titles.some((t) => isIntercessionsTitle(t))) {
      return sec;
    }
    let secChanged = false;
    const nextBlocksByLang: typeof sec.blocksByLang = { ...sec.blocksByLang };
    for (const [langKey, langBlocks] of Object.entries(sec.blocksByLang)) {
      if (!Array.isArray(langBlocks) || langBlocks.length <= 1) continue;
      const merged = mergeSplitIntercessionBlocks(langBlocks);
      if (merged.length !== langBlocks.length) {
        nextBlocksByLang[langKey as keyof typeof nextBlocksByLang] = merged;
        secChanged = true;
      }
    }
    if (secChanged) {
      changed = true;
      return { ...sec, blocksByLang: nextBlocksByLang };
    }
    return sec;
  });
  return changed ? { ...resolution, sections: nextSections } : resolution;
}

/**
 * High-level entry point requested by the Liturgical Architecture specification:
 * `assembleLiturgicalHour(date, hour, option)` — delegates cleanly to the verbatim KPV
 * assembler pipeline using the exact selected option & liturgical rank matrix.
 */
export async function assembleLiturgicalHour(
  resolvedDay: ResolvedLiturgicalDay,
  hour: LiturgicalHourType,
  option?: InDayLiturgicalOption | null
): Promise<VerbatimHourResolution | null> {
  const isCommemoration = Boolean(option?.isCommemoration);
  const fv = resolvedDay.firstVespersContext;
  const useVigilCelebration =
    !option &&
    Boolean(fv) &&
    (hour === 'EVENING_PRAYER_1' ||
      (hour === 'NIGHT_PRAYER' &&
        (fv!.celebration.rankCode.includes('SOLEMNITY') ||
          fv!.celebration.rankCode === 'FEAST_LORD')));

  const isSeasonalOption =
    isCommemoration ||
    option?.optionType === 'SEASONAL_WEEKDAY' ||
    (!option &&
      (useVigilCelebration
        ? fv!.celebration.slug === 'seasonal-default'
        : resolvedDay.primaryCelebration.slug === 'seasonal-default'));

  const displayedSlug = isCommemoration
    ? resolvedDay.primaryCelebration.slug
    : option?.celebrationSlug ??
      (useVigilCelebration ? fv!.celebration.slug : resolvedDay.primaryCelebration.slug);
  const displayedTitle = isCommemoration
    ? resolvedDay.primaryCelebration.title
    : option?.title ??
      (useVigilCelebration ? fv!.celebration.title : resolvedDay.primaryCelebration.title);
  const displayedRankCode = isCommemoration
    ? resolvedDay.primaryCelebration.rankCode
    : option?.rankCode ??
      (useVigilCelebration ? fv!.celebration.rankCode : resolvedDay.primaryCelebration.rankCode);

  const res = await resolveVerbatimPdfHourSections({
    resolvedDay,
    activeHour: hour,
    displayedSlug,
    displayedTitle,
    displayedRankCode,
    isSeasonalOption,
    isCommemorationOption: isCommemoration,
    commemorationTitle: isCommemoration ? option?.title : undefined,
    commemorationSlug: isCommemoration ? option?.celebrationSlug : undefined,
    sourceMonth: option?.sourceMonth ?? (useVigilCelebration ? fv!.sourceMonth : resolvedDay.sourceMonth),
    sourceDay: option?.sourceDay ?? (useVigilCelebration ? fv!.sourceDay : resolvedDay.sourceDay),
  });
  return normalizeIntercessionsInResolution(res);
}

/**
 * Parallel English Liturgy of the Hours assembly entry point reading strictly from
 * `/data/kpv-book-en/` without touching any Vietnamese (`vi`) cache or dataset.
 * Returns `null` when the requested hour/season falls outside the English dataset scope
 * (e.g. Office of Readings, Night Prayer, or Seasonal Propers in Advent/Christmas/Lent/Easter).
 */
export async function assembleEnglishLiturgicalHour(
  resolvedDay: ResolvedLiturgicalDay,
  hour: LiturgicalHourType,
  option?: InDayLiturgicalOption | null
): Promise<VerbatimHourResolution | null> {
  const isCommemoration = Boolean(option?.isCommemoration);
  const isSeasonalOption =
    isCommemoration ||
    option?.optionType === 'SEASONAL_WEEKDAY' ||
    (!option && resolvedDay.primaryCelebration.slug === 'seasonal-default');

  const displayedSlug = isCommemoration
    ? resolvedDay.primaryCelebration.slug
    : option?.celebrationSlug ?? resolvedDay.primaryCelebration.slug;
  const displayedTitle = isCommemoration
    ? resolvedDay.primaryCelebration.title
    : option?.title ?? resolvedDay.primaryCelebration.title;
  const displayedRankCode = isCommemoration
    ? resolvedDay.primaryCelebration.rankCode
    : option?.rankCode ?? resolvedDay.primaryCelebration.rankCode;

  const res = await resolveEnglishKpvHourSections({
    resolvedDay,
    activeHour: hour,
    displayedSlug,
    displayedTitle,
    displayedRankCode,
    isSeasonalOption,
    isCommemorationOption: isCommemoration,
    commemorationTitle: isCommemoration ? option?.title : undefined,
    commemorationSlug: isCommemoration ? option?.celebrationSlug : undefined,
    sourceMonth: option?.sourceMonth ?? resolvedDay.sourceMonth,
    sourceDay: option?.sourceDay ?? resolvedDay.sourceDay,
  });
  return normalizeIntercessionsInResolution(res);
}
