import type {
  HourSectionItem,
  PsalmMetadataHeader,
  StructuredLiturgyBlock,
} from '../types/liturgy';

const RED_HEADING_RE =
  /^(?:Ca\s+[Vv][iị]nh(?:\s*[·•:\-–—/]?\s*.*)?|T[Vv]\s*\d+(?:\s*[A-Za-z])?(?:\s*\(\d+\))?(?:[,.\s\-–—].*)?|Thánh\s+[Vv]ịnh\s*(?:\d+(?:\s*[A-Za-z])?(?:\s*\(\d+\))?(?:[,.\s\-–—].*)?|Giáo\s+đầu(?:\s+.*)?)|Thánh\s+[Tt]hi(?:\s*[·•:\-–—(\s].*)?|Thánh\s+ca\s*(?:Tin\s+Mừng|[A-ZĐÀ-Ỹ][a-zà-ỹđ]*\s*\d+.*|“|")|Tc\s+(?:Tin\s+Mừng|[A-ZĐÀ-Ỹ][a-zà-ỹđ]*\s*\d+.*)|(?:Giờ\s+(?:Ba|Sáu|Chín))(?:\s*[·•:\-–—]?\s*Thánh\s+[Tt]hi)?|Mùa\s+(?:Phục\s+Sinh|Chay|Vọng|Giáng\s+Sinh|Thường\s+Niên)|Ngoài\s+Mùa\s+Phục\s+Sinh|\*?Kết\s+thúc(?:\s*:.*)?|[IVX]{1,4}\.)$/i;

const HYMN_SECTION_TITLE_RE =
  /^(?:Thánh\s+thi|Hymn|Hymne|Himno|Hymnus|Inno)\b/i;

const HYMN_INTERNAL_HEADING_RE =
  /^(?:Thánh\s+[Tt]hi(?:\s*[·•:\-–—(\s].*)?|(?:Giờ\s+(?:Ba|Sáu|Chín))(?:\s*[·•:\-–—]?\s*Thánh\s+[Tt]hi)?|Mùa\s+(?:Phục\s+Sinh|Chay|Vọng|Giáng\s+Sinh|Thường\s+Niên)|Ngoài\s+Mùa\s+Phục\s+Sinh|\*?Kết\s+thúc(?:\s*:.*)?|[IVX]{1,4}\.)$/i;

const PSALM_OR_CANTICLE_SECTION_RE =
  /^(?:Ca\s+[Vv][iị]nh|T[Vv]\s*\d+|Thánh\s+[Vv]ịnh\s*(?:\d+|Giáo\s+đầu)|Tc\s+|Thánh\s+ca|Psalmody|Invitatory\s*(?:Psalm\b|[·•:\-–—]\s*(?:Ps(?:alm|aume)?|Salmo|T[Vv]))|Psaume\s+invitatoire|Salmo\s+invitatorio|Ps(?:alm|aume)?\s*\d+|Salmo\s*\d+|Canticle|Cantique|C[áa]ntico|Benedictus|Magnificat|Nunc\s+[Dd]imittis)/i;

const CANTICLE_SECTION_TITLE_RE =
  /(?:^|\b)(?:Tc\s+|Thánh\s+ca|Canticle|Cantique|C[áa]ntico|Benedictus|Magnificat|Nunc\s+[Dd]imittis)(?:\b|$)/i;

const INTERCESSIONS_SECTION_RE =
  /^(?:Lời\s+cầu|Intercessions|Prière\s+d['’]intercession|Preces|Intercessioni)/i;

const RESPONSORY_SECTION_RE =
  /^(?:Xướng\s+đáp|Short\s+Responsory|Responsory|Répons|Responsorio)/i;

const ANTIPHON_LINE_RE =
  /^(?:([IVX]+\.|[1-9]\.)\s*)?(ĐC(?:\s*\d+)?|Điệp\s+ca(?:\s*\d+)?)\s*[:.]?\s*(.*)$/i;

const ROMAN_NUMERAL_PREFIX_RE =
  /^(I{1,3}|IV|VI{0,3}|V|IX|XI{0,3}|X)\.\s*(.*)$/;

const ROMAN_NUMERAL_DC_TEXT_RE =
  /^(I{1,3}|IV|VI{0,3}|V|IX|XI{0,3}|X)\.\s*(ĐC(?:\s*\d+)?|Điệp\s+ca(?:\s*\d+)?)\s*:?\s*(.*)$/i;

const ROMAN_DIVISION_STANDALONE_RE =
  /^(I{1,3}|IV|VI{0,3}|V|IX|XI{0,3}|X)\.?$/;

const GLUED_CAVINH_TV_RE = /\b(Ca\s+[Vv][iị]nh)\s*(T[Vv]\s*\d+)/g;

/**
 * Extracts a leading Roman numeral psalm division marker (e.g. "I", "II", "III", "IV", "V", "VI")
 * from an antiphon's `label` (e.g. "I. ĐC:", "II. ĐC:") or `text` (e.g. "I. ĐC: Chúa xử tốt..."),
 * returning the standalone Roman numeral alongside the cleaned `ĐC:` label and antiphon text.
 */
export function parseRomanDivisionFromAntiphon(
  rawLabel?: string,
  rawText?: string
): {
  romanNumeral: string | null;
  antiphonLabel: string;
  antiphonText: string;
} {
  let romanNumeral: string | null = null;
  let cleanedLabel = (rawLabel ?? '').trim();
  let cleanedText = (rawText ?? '').trim();

  // 1. Check leading Roman numeral in label (e.g. "I. ĐC:", "II. ĐC 2:")
  const labelMatch = cleanedLabel.match(ROMAN_NUMERAL_PREFIX_RE);
  if (labelMatch) {
    romanNumeral = labelMatch[1].toUpperCase();
    cleanedLabel = labelMatch[2].trim();
  }

  // 2. Check leading Roman numeral + ĐC: in text (e.g. "I. ĐC: Chúa xử tốt...")
  const textMatch = cleanedText.match(ROMAN_NUMERAL_DC_TEXT_RE);
  if (textMatch) {
    if (!romanNumeral) {
      romanNumeral = textMatch[1].toUpperCase();
    }
    if (!cleanedLabel) {
      cleanedLabel = textMatch[2].trim();
    }
    cleanedText = textMatch[3].trim();
  }

  return {
    romanNumeral,
    antiphonLabel: formatAntiphonLabel(cleanedLabel || 'ĐC'),
    antiphonText: cleanedText,
  };
}

/**
 * Returns the clean uppercase Roman numeral (without trailing dot) if the line is a
 * standalone psalm division marker (e.g. "I.", "II.", "III.", "IV", "V", "VI."), or null.
 */
export function extractStandaloneRomanDivision(raw?: string): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  const m = trimmed.match(ROMAN_DIVISION_STANDALONE_RE);
  return m ? m[1].toUpperCase() : null;
}

/**
 * Formats an antiphon label cleanly with a trailing colon (e.g. "ĐC" -> "ĐC:", "ĐC 1" -> "ĐC 1:").
 * Never retains Roman numeral division prefixes ("I. ĐC:" -> "ĐC:").
 */
export function formatAntiphonLabel(rawLabel?: string): string {
  const withoutRoman = (rawLabel ?? 'ĐC')
    .trim()
    .replace(ROMAN_NUMERAL_PREFIX_RE, '$2')
    .trim();
  const cleaned = (withoutRoman || 'ĐC').replace(/[.:]+$/, '');
  if (!cleaned) return 'ĐC:';
  if (/^đc(\s*\d+)?$/i.test(cleaned)) {
    return `${cleaned.replace(/^đc/i, 'ĐC')}:`;
  }
  return `${cleaned}:`;
}

const GOSPEL_ANTIPHON_LEADING_DAY_WITH_DC_RE =
  /^(?:[1-7]\s*[.\-–—]\s*)?(?:ĐC|Điệp\s+ca)\s*[:.]\s*/i;

const GOSPEL_ANTIPHON_LEADING_DAY_NUM_RE = /^[1-7]\s*[.\-–—]\s+/;

const GOSPEL_CANTICLE_FULL_BODY_TEXT_RE =
  /Chúc\s+tụng\s+Đức\s+Chúa|Linh\s+hồn\s+tôi\s+ngợi\s+khen|Muôn\s+lạy\s+Chúa,?\s*giờ\s+đây|Blessed\s+be\s+the\s+Lord|My\s+soul\s+proclaims|Lord,\s+now\s+you\s+let\s+your\s+servant/i;

/**
 * Cleans Gospel Canticle (Benedictus / Magnificat / Nunc Dimittis) antiphon text by
 * rejoining hyphenated PDF wraps and stripping weekday/sequence prefixes like
 * "1.", "2.", ..., "7.", "4-", "6 -", or "2- ĐC:".
 */
export function cleanGospelCanticleAntiphonText(raw: string): string {
  if (!raw) return '';
  return raw
    .replace(/\s{2,}/g, ' ')
    .trim()
    .replace(GOSPEL_ANTIPHON_LEADING_DAY_WITH_DC_RE, '')
    .replace(GOSPEL_ANTIPHON_LEADING_DAY_NUM_RE, '')
    .replace(/-\s+(?=[a-zà-ỹđ])/g, '-')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function cleanGospelCanticleAntiphonLabel(rawLabel?: string): string {
  const stripped = (rawLabel ?? 'ĐC')
    .trim()
    .replace(/^[1-7]\s*[.\-–—]\s*/, '');
  return formatAntiphonLabel(stripped || 'ĐC');
}

/**
 * Normalizes spacing in liturgical headings like "Ca vịnhTv 23" -> "Ca vịnh · Tv 23"
 * and "Ca vinh" -> "Ca vịnh" without altering any prayer wording.
 */
export function normalizeLiturgicalHeadingText(text: string): string {
  let out = text.trim();
  if (/^Ca\s+vinh$/i.test(out)) {
    return 'Ca vịnh';
  }
  out = out.replace(/^Ca\s+vinh(\s*[·•:\-–—]?\s*T[Vv]\s*\d+.*)$/i, 'Ca vịnh $1');
  out = out.replace(GLUED_CAVINH_TV_RE, '$1 · $2');
  out = out.replace(/\s{2,}/g, ' ').trim();
  return out;
}

/**
 * Returns true if a standalone line is a liturgical rubric heading that must be
 * highlighted in liturgical red (e.g., "Ca vịnh", "Tv 23", "TV 23", "Thánh vịnh 94", "Tc Tb 13,2-8").
 */
export function isLiturgicalRedHeading(text: string | undefined): boolean {
  if (!text) return false;
  const s = text.trim();
  if (!s || s.length > 110) return false;
  return RED_HEADING_RE.test(s);
}

/**
 * Returns true if a section title denotes a Psalm or Canticle (where lines before ĐC: are epigraph quotes).
 */
export function isPsalmOrCanticleTitle(sectionTitle?: string): boolean {
  if (!sectionTitle) return false;
  return PSALM_OR_CANTICLE_SECTION_RE.test(sectionTitle.trim());
}

/**
 * Returns true if a section title denotes Intercessions ("Lời cầu").
 */
export function isIntercessionsTitle(sectionTitle?: string): boolean {
  if (!sectionTitle) return false;
  return INTERCESSIONS_SECTION_RE.test(sectionTitle.trim());
}

/**
 * Returns true if a section title denotes a Short Responsory ("Xướng đáp").
 */
export function isResponsoryTitle(sectionTitle?: string): boolean {
  if (!sectionTitle) return false;
  return RESPONSORY_SECTION_RE.test(sectionTitle.trim());
}

/**
 * Splits continuous inline Short Responsory text (e.g. "XĐ ... * ... X ... *" or "X ... Đ ...")
 * into distinct per-turn lines so each Xướng / Đáp stands on its own line.
 */
export function splitInlineResponsoryTurns(
  text: string
): Array<{ tag: 'XĐ:' | 'X:' | 'Đ:'; text: string }> | null {
  const trimmed = text.trim();
  if (!trimmed) return null;

  // Match Vietnamese liturgical markers: XĐ / X. / X: / X / Đ. / Đ: / Đ at start or after whitespace
  const markerRe = /(?:^|\s)(XĐ|Xướng|Đáp|[XĐ])(?:[.:])?(?=\s+)/g;
  const matches: Array<{ index: number; tokenEnd: number; rawTag: string }> = [];
  let m: RegExpExecArray | null;
  while ((m = markerRe.exec(trimmed)) !== null) {
    const rawTag = m[1];
    // Avoid matching standalone 'X' / 'Đ' unless at start of string or preceded by punctuation/marker
    const charBefore = m.index > 0 ? trimmed.slice(0, m.index).trimEnd().slice(-1) : '';
    const isStart = m.index === 0;
    const isValidMidBoundary =
      rawTag === 'XĐ' ||
      rawTag === 'Xướng' ||
      rawTag === 'Đáp' ||
      /[.,;:!?*)”"']/.test(charBefore) ||
      matches.length > 0;
    if (!isStart && !isValidMidBoundary) continue;
    matches.push({
      index: m.index,
      tokenEnd: m.index + m[0].length,
      rawTag,
    });
  }

  if (matches.length === 0) return null;
  // Require at least one marker at the very beginning so regular prose is never split accidentally
  if (matches[0].index !== 0) return null;

  const turns: Array<{ tag: 'XĐ:' | 'X:' | 'Đ:'; text: string }> = [];
  for (let i = 0; i < matches.length; i++) {
    const cur = matches[i];
    const nextStart = i + 1 < matches.length ? matches[i + 1].index : trimmed.length;
    const body = trimmed.slice(cur.tokenEnd, nextStart).trim();
    if (!body) continue;
    const tag: 'XĐ:' | 'X:' | 'Đ:' =
      cur.rawTag === 'XĐ'
        ? 'XĐ:'
        : cur.rawTag === 'Đ' || cur.rawTag === 'Đáp'
          ? 'Đ:'
          : 'X:';
    turns.push({ tag, text: body });
  }

  return turns.length > 0 ? turns : null;
}

const SHORT_RESPONSORY_DOXOLOGY_BY_LANG: Record<string, string> = {
  vi: 'Vinh danh Chúa Cha và Chúa Con, cùng vinh danh Thánh Thần Thiên Chúa,',
  en: 'Glory to the Father, and to the Son, and to the Holy Spirit,',
  fr: 'Gloire au Père, et au Fils, et au Saint-Esprit,',
  es: 'Gloria al Padre, y al Hijo, y al Espíritu Santo,',
  it: 'Gloria al Padre e al Figlio e allo Spirito Santo,',
};

function shortDoxology(lang?: string): string {
  const code = (lang ?? 'vi').trim().toLowerCase().slice(0, 2);
  return SHORT_RESPONSORY_DOXOLOGY_BY_LANG[code] ?? SHORT_RESPONSORY_DOXOLOGY_BY_LANG.vi;
}

function stripResponsoryAsterisks(text: string): string {
  return text
    .replace(/\s*\*\s*/g, ' ')
    .replace(/\s+([.,;:!?])/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function cleanJoinResponsoryOpening(partA: string, partB: string): string {
  const a = stripResponsoryAsterisks(partA);
  const b = stripResponsoryAsterisks(partB);
  if (!a) return b;
  if (!b) return a;
  return `${a} ${b}`.replace(/\s{2,}/g, ' ').trim();
}

function cleanResponsoryVerseC(raw: string): string {
  const withoutDoxology = raw
    .replace(/\s*(?:Vinh\s+danh\s+Chúa\s+Cha|Sáng\s+danh)[\s\S]*$/i, '')
    .trim();
  return stripResponsoryAsterisks(withoutDoxology);
}

function capitalizeFirstChar(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return '';
  return trimmed.replace(/^(\p{Ll})/u, (ch) => ch.toLocaleUpperCase());
}

function formatPartBForTurn4(partB: string, verseC: string): string {
  const cleanedB = stripResponsoryAsterisks(partB);
  if (!cleanedB) return '';
  const trimmedVerseC = verseC.trim();
  if (/[.!?]["”’)]*$/.test(trimmedVerseC)) {
    return capitalizeFirstChar(cleanedB);
  }
  return cleanedB;
}

function extractShortResponsoryParts(xdText: string): {
  partA: string;
  partB: string;
  fullOpening: string;
} {
  const trimmed = xdText.trim();
  const starIdx = trimmed.indexOf('*');
  if (starIdx >= 0) {
    const rawA = trimmed.slice(0, starIdx).trim();
    const rawB = trimmed.slice(starIdx + 1).trim();
    const partA = stripResponsoryAsterisks(rawA);
    const partB = stripResponsoryAsterisks(rawB) || partA;
    const fullOpening = cleanJoinResponsoryOpening(partA, partB);
    return { partA, partB, fullOpening };
  }

  const cleanedFull = stripResponsoryAsterisks(trimmed);
  const lastCommaIdx = cleanedFull.lastIndexOf(',');
  if (lastCommaIdx >= 0 && lastCommaIdx < cleanedFull.length - 1) {
    const partA = cleanedFull.slice(0, lastCommaIdx + 1).trim();
    const partB = cleanedFull.slice(lastCommaIdx + 1).trim();
    if (partB) {
      return { partA, partB, fullOpening: cleanedFull };
    }
  }
  return { partA: cleanedFull, partB: cleanedFull, fullOpening: cleanedFull };
}

function buildSixTurnShortResponsory(
  fullOpening: string,
  partB: string,
  verseC: string,
  lang?: string
): StructuredLiturgyBlock[] {
  const formattedPartB = formatPartBForTurn4(partB, verseC);
  return [
    { type: 'rubric', label: 'RESPONSORY_X', text: fullOpening },
    { type: 'rubric', label: 'RESPONSORY_D', text: fullOpening },
    { type: 'rubric', label: 'RESPONSORY_X', text: verseC },
    { type: 'rubric', label: 'RESPONSORY_D', text: formattedPartB },
    { type: 'rubric', label: 'RESPONSORY_X', text: shortDoxology(lang) },
    { type: 'rubric', label: 'RESPONSORY_D', text: fullOpening },
  ];
}

const LEADING_RESPONSORY_PREFIX_RE =
  /^(?:[-–—]\s+|(?:[VvRr]\.\/|[VvRr][./]|[℣℟]\.?)\s+)/;

/**
 * Cleanly strips stray leading responsory dash or V./R. markers
 * (`- `, `– `, `— `, `V. `, `R. `, `V./ `, `R./ `, `V/ `, `R/ `, `℣. `, `℟. `)
 * without touching hyphenated words (e.g. "Ha-lê-lui-a").
 */
export function stripLeadingResponsoryDash(text?: string): string | undefined {
  if (!text) return text;
  let cleaned = text.trim();
  while (LEADING_RESPONSORY_PREFIX_RE.test(cleaned)) {
    cleaned = cleaned.replace(LEADING_RESPONSORY_PREFIX_RE, '').trim();
  }
  return cleaned;
}

function normalizeBannerCompareText(text?: string | null): string {
  if (!text) return '';
  return text
    .normalize('NFKC')
    .replace(
      /^(?:(?:ĐC|Điệp\s+ca|Đáp|Đ|R\.\/|R\/|R\.|℟\.?|V\.\/|V\/|V\.|℣\.?)\s*[:.]?\s*)/i,
      ''
    )
    .replace(/[“”„‟«»"‘’‚‛'`]/g, "'")
    .replace(/[\s\u00A0]+/g, ' ')
    .replace(/^[.,;:!?¡¿—–\-\s]+|[.,;:!?¡¿—–\-\s]+$/g, '')
    .trim()
    .toLowerCase();
}

function extractBlockPlainTextForBannerCompare(block: StructuredLiturgyBlock): string {
  if (block.text && block.text.trim()) return block.text;
  if (block.lines && block.lines.length > 0) return block.lines.join(' ');
  return '';
}

/**
 * Filters out structured blocks whose text duplicates a banner text already shown above
 * (e.g. Gospel Acclamation `effectiveAcclamation` or Responsorial Psalm `psalmResponse`).
 * When `options.leadingOnly` is true, strips only contiguous leading duplicate blocks
 * (ideal for Responsorial Psalm so internal refrains remain untouched if present).
 */
export function dedupeBlocksAgainstBannerText(
  blocks: StructuredLiturgyBlock[],
  bannerText?: string | null,
  options?: { leadingOnly?: boolean }
): StructuredLiturgyBlock[] {
  if (!Array.isArray(blocks) || blocks.length === 0) return blocks;
  const target = normalizeBannerCompareText(bannerText);
  if (!target) return blocks;

  if (options?.leadingOnly) {
    let startIdx = 0;
    while (startIdx < blocks.length) {
      const candidate = normalizeBannerCompareText(
        extractBlockPlainTextForBannerCompare(blocks[startIdx])
      );
      if (candidate && candidate === target) {
        startIdx += 1;
      } else {
        break;
      }
    }
    return startIdx > 0 ? blocks.slice(startIdx) : blocks;
  }

  return blocks.filter((block) => {
    const candidate = normalizeBannerCompareText(
      extractBlockPlainTextForBannerCompare(block)
    );
    if (!candidate) return true;
    return candidate !== target;
  });
}

const RESPONSORY_RUBRIC_NOTE_RE =
  /^(?:For\s+[^.\n]{2,90}:|(?:Short\s+)?Responsory\s+(?:from|of|in)\b|Tam\s+nhật\s+Thánh\b|(?:From|Use|See|Repeat)\s+(?:the\s+)?(?:Evening|Morning|Daytime|Night|Common|Office)\b|(?:BENEDICTUS|MAGNIFICAT|NUNC\s+DIMITTIS)\b|Antiphon\s*:)/i;

const RESPONSORY_DOXOLOGY_LINE_RE =
  /^(?:Glory\s+(?:be\s+)?to\s+the\s+Father|Vinh\s+danh\s+Chúa\s+Cha|Sáng\s+danh\s+Đức\s+Chúa\s+Cha|Gloire\s+au\s+Père|Gloria\s+al\s+Padre)/i;

function isResponsoryRubricNoteText(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return false;
  return RESPONSORY_RUBRIC_NOTE_RE.test(trimmed);
}

function isResponsoryDoxologyText(text?: string): boolean {
  if (!text) return false;
  return RESPONSORY_DOXOLOGY_LINE_RE.test(text.trim());
}

function joinWrappedResponsoryFragment(base: string, fragment: string): string {
  const a = base.trim();
  const b = fragment.trim();
  if (!a) return b;
  if (!b) return a;
  // Rejoin mid-word OCR wraps such as "Lord, show u" + "s your mercy and love."
  if (/\s[a-z]{1,2}$/.test(a) && /^[a-z]{1,2}\s/.test(b)) {
    return `${a}${b}`;
  }
  return `${a} ${b}`.replace(/\s{2,}/g, ' ').trim();
}

function splitInlineDashResponsoryTurn(text: string): [string, string] | null {
  const trimmed = text.trim();
  if (!trimmed || /^[-–—]\s+/.test(trimmed)) return null;
  const match = trimmed.match(/^(.*?)\s+[-–—]\s+(.+)$/s);
  if (!match) return null;
  const first = stripLeadingResponsoryDash(match[1]) ?? '';
  const second = stripLeadingResponsoryDash(match[2]) ?? '';
  if (first.length < 3 || second.length < 3) return null;
  return [first, second];
}

function convertShortResponsoryGroupResponses(
  group: StructuredLiturgyBlock[]
): StructuredLiturgyBlock[] {
  if (group.length === 0) return group;

  let responseCount = 0;
  let explicitTurnCount = 0;
  let hasDoxology = false;

  for (const blk of group) {
    if (blk.type === 'response') {
      responseCount += 1;
      if (isResponsoryDoxologyText(blk.leader)) {
        hasDoxology = true;
      }
    } else if (
      blk.type === 'rubric' &&
      (blk.label === 'RESPONSORY_X' || blk.label === 'RESPONSORY_D')
    ) {
      explicitTurnCount += 1;
      if (isResponsoryDoxologyText(blk.text)) {
        hasDoxology = true;
      }
    }
  }

  const totalPairs = responseCount + Math.floor(explicitTurnCount / 2);
  const isShortResponsoryGroup =
    responseCount > 0 && (totalPairs >= 3 || explicitTurnCount > 0 || hasDoxology);

  if (!isShortResponsoryGroup) {
    return group;
  }

  const unified: StructuredLiturgyBlock[] = [];
  for (const blk of group) {
    if (blk.type === 'response') {
      const cleanedLeader = stripLeadingResponsoryDash(blk.leader);
      const cleanedPeople = stripLeadingResponsoryDash(blk.people);
      if (cleanedLeader) {
        unified.push({
          type: 'rubric',
          label: 'RESPONSORY_X',
          text: cleanedLeader,
        });
      }
      if (cleanedPeople) {
        unified.push({
          type: 'rubric',
          label: 'RESPONSORY_D',
          text: cleanedPeople,
        });
      }
      continue;
    }
    unified.push(blk);
  }
  return unified;
}

/**
 * Pure helper that detects and expands compact Morning/Evening Short Responsory shapes into
 * 6 explicit alternating turns (`RESPONSORY_X`, `RESPONSORY_D`, `RESPONSORY_X`, `RESPONSORY_D`,
 * `RESPONSORY_X`, `RESPONSORY_D`):
 * - Shape A: VI `XĐ A * B` + `X C *` (or typo `Đ C *`, Easter `Ha-lê-lui-a`, or `XĐ` without `*`).
 * - Shape B: Exactly 2 `response` blocks where `blocks[0]` has both `leader` + `people` and
 *   `blocks[1]` has `leader` with NO `people` (psalter-w1..4.json Morning/Evening format).
 *   Leaves Office of Readings 2-pair Responsories (both have `people`), Daytime 1-pair V./R.
 *   versicles, and 2-line `X ... Đ ...` versicles completely untouched.
 * - Shape C: Mixed EN/VI `paragraph` + `response` Short Responsories (including line-wrapped
 *   fragments, inline `" - "` splits, consecutive paragraph pairs with stray `"- "` prefixes,
 *   and 3-pair `response` blocks): normalizes all Morning/Evening Short Responsory turns into
 *   uniform `RESPONSORY_X` / `RESPONSORY_D` blocks while preserving rubric notes (`NOTE`).
 */
export function expandCompactShortResponsoryTurns(
  blocks: StructuredLiturgyBlock[],
  lang?: string
): StructuredLiturgyBlock[] {
  if (!Array.isArray(blocks) || blocks.length === 0) return blocks;

  // Shape B: Strictly 2 'response' blocks where blocks[0] has leader + people
  // and blocks[1] has leader with NO people.
  if (
    blocks.length === 2 &&
    blocks[0].type === 'response' &&
    Boolean(blocks[0].leader?.trim()) &&
    Boolean(blocks[0].people?.trim()) &&
    blocks[1].type === 'response' &&
    Boolean(blocks[1].leader?.trim()) &&
    !blocks[1].people?.trim()
  ) {
    const partA = blocks[0].leader!.trim();
    const partB = stripResponsoryAsterisks(blocks[0].people!.trim());
    const fullOpening = cleanJoinResponsoryOpening(partA, partB);
    const verseC = cleanResponsoryVerseC(blocks[1].leader!.trim());
    return buildSixTurnShortResponsory(fullOpening, partB, verseC, lang);
  }

  // Step 1: Normalize inline VI XĐ / X / Đ turns, rubric notes, and strip stray dashes on responses.
  const preExpanded: StructuredLiturgyBlock[] = [];
  for (const block of blocks) {
    if (block.type === 'paragraph' && block.text) {
      const txt = block.text.trim();
      if (!txt) continue;

      const turns = splitInlineResponsoryTurns(txt);
      if (turns) {
        for (const turn of turns) {
          if (turn.tag === 'XĐ:') {
            preExpanded.push({
              type: 'rubric',
              label: 'RESPONSORY_XD',
              text: turn.text,
            });
          } else if (turn.tag === 'X:') {
            preExpanded.push({
              type: 'rubric',
              label: 'RESPONSORY_X',
              text: stripLeadingResponsoryDash(turn.text) ?? turn.text,
            });
          } else {
            preExpanded.push({
              type: 'rubric',
              label: 'RESPONSORY_D',
              text: stripLeadingResponsoryDash(turn.text) ?? turn.text,
            });
          }
        }
        continue;
      }

      // Handle "Tam nhật Thánh Thứ 5 : ..." prefix cleanly
      const triduumMatch = txt.match(/^(Tam\s+nhật\s+Thánh[^:]*?)\s*:\s*(.+)$/i);
      if (triduumMatch) {
        preExpanded.push({ type: 'rubric', label: 'NOTE', text: `${triduumMatch[1].trim()}:` });
        preExpanded.push({ type: 'paragraph', text: triduumMatch[2].trim() });
        continue;
      }

      // Preserve non-turn rubrics/notes (e.g. "For several holy women:", "Responsory from...")
      if (isResponsoryRubricNoteText(txt)) {
        preExpanded.push({ type: 'rubric', label: 'NOTE', text: txt });
        continue;
      }

      preExpanded.push(block);
      continue;
    }

    if (block.type === 'response') {
      const cleanedLeader = block.leader ? stripLeadingResponsoryDash(block.leader) : block.leader;
      const cleanedPeople = block.people ? stripLeadingResponsoryDash(block.people) : block.people;
      preExpanded.push({
        ...block,
        ...(cleanedLeader !== undefined ? { leader: cleanedLeader } : {}),
        ...(cleanedPeople !== undefined ? { people: cleanedPeople } : {}),
        label: block.label || 'RESPONSORY',
      });
      continue;
    }

    if (
      block.type === 'rubric' &&
      (block.label === 'RESPONSORY_X' || block.label === 'RESPONSORY_D') &&
      block.text
    ) {
      preExpanded.push({
        ...block,
        text: stripLeadingResponsoryDash(block.text) ?? block.text,
      });
      continue;
    }

    preExpanded.push(block);
  }

  // Step 2: Shape A expansion (VI RESPONSORY_XD + following RESPONSORY_X/D -> 6 turns)
  const afterShapeA: StructuredLiturgyBlock[] = [];
  for (let i = 0; i < preExpanded.length; i += 1) {
    const cur = preExpanded[i];
    const next = preExpanded[i + 1];
    if (
      cur.type === 'rubric' &&
      cur.label === 'RESPONSORY_XD' &&
      Boolean(cur.text?.trim()) &&
      next &&
      next.type === 'rubric' &&
      (next.label === 'RESPONSORY_X' || next.label === 'RESPONSORY_D') &&
      Boolean(next.text?.trim())
    ) {
      const { partB, fullOpening } = extractShortResponsoryParts(cur.text!);
      const verseC = cleanResponsoryVerseC(next.text!);
      afterShapeA.push(...buildSixTurnShortResponsory(fullOpening, partB, verseC, lang));
      i += 1; // consume next (verseC)

      // Skip any redundant trailing standalone doxology block ("Vinh danh..." / "Sáng danh...")
      const after = preExpanded[i + 1];
      if (after && after.type === 'doxology') {
        i += 1;
      }
      continue;
    }

    afterShapeA.push(cur);
  }

  // Step 3: Rejoin line-wrapped EN paragraph fragments onto adjacent response blocks
  // (e.g. psalter-w2 "From the rising...," + R(leader:"may the name..."),
  //  or R(people:"Lord, show u") + para("s your mercy and love.")).
  const rejoined: StructuredLiturgyBlock[] = [];
  for (let i = 0; i < afterShapeA.length; i += 1) {
    const cur = afterShapeA[i];
    const next = afterShapeA[i + 1];
    const prev = rejoined[rejoined.length - 1];

    // Case W1: Standalone leading wrapped fragment before a response whose leader starts lowercase
    if (
      cur.type === 'paragraph' &&
      cur.text &&
      (!prev || prev.type !== 'paragraph') &&
      next &&
      next.type === 'response' &&
      next.leader &&
      /^\p{Ll}/u.test(next.leader.trim())
    ) {
      const curTxt = cur.text.trim();
      const isPlainWrapFragment =
        !/^[-–—]\s+/.test(curTxt) &&
        !splitInlineDashResponsoryTurn(curTxt) &&
        !isResponsoryDoxologyText(curTxt) &&
        !/[.!?]$/.test(curTxt);
      if (isPlainWrapFragment) {
        rejoined.push({
          ...next,
          leader: joinWrappedResponsoryFragment(curTxt, next.leader),
        });
        i += 1; // consumed next response
        continue;
      }
    }

    // Case W2: Trailing wrapped continuation immediately following a response block's `people`
    if (
      cur.type === 'paragraph' &&
      cur.text &&
      prev &&
      prev.type === 'response' &&
      prev.people
    ) {
      const curTxt = cur.text.trim();
      const isNotDashOrSplit =
        !/^[-–—]\s+/.test(curTxt) &&
        !splitInlineDashResponsoryTurn(curTxt) &&
        !isResponsoryDoxologyText(curTxt);
      const startsLowercase = /^\p{Ll}/u.test(curTxt);
      const isTrailingDoxologyContinuation =
        isResponsoryDoxologyText(prev.leader) &&
        (!next || (next.type === 'rubric' && next.label === 'NOTE')) &&
        rejoined.some(
          (earlier) =>
            earlier.type === 'response' &&
            earlier.leader &&
            normalizeBannerCompareText(
              joinWrappedResponsoryFragment(prev.people!, curTxt)
            ) === normalizeBannerCompareText(earlier.leader)
        );

      if (isNotDashOrSplit && (startsLowercase || isTrailingDoxologyContinuation)) {
        rejoined[rejoined.length - 1] = {
          ...prev,
          people: joinWrappedResponsoryFragment(prev.people, curTxt),
        };
        continue;
      }
    }

    rejoined.push(cur);
  }

  // Step 4: Split inline " - " responsory paragraphs & pair consecutive responsory paragraphs
  // into alternating RESPONSORY_X + RESPONSORY_D turns.
  const paired: StructuredLiturgyBlock[] = [];
  for (let i = 0; i < rejoined.length; i += 1) {
    const cur = rejoined[i];
    if (cur.type === 'paragraph' && cur.text) {
      const inlinePair = splitInlineDashResponsoryTurn(cur.text);
      if (inlinePair) {
        paired.push({ type: 'rubric', label: 'RESPONSORY_X', text: inlinePair[0] });
        paired.push({ type: 'rubric', label: 'RESPONSORY_D', text: inlinePair[1] });
        continue;
      }

      const next = rejoined[i + 1];
      if (next && next.type === 'paragraph' && next.text && !splitInlineDashResponsoryTurn(next.text)) {
        const lineX = stripLeadingResponsoryDash(cur.text) ?? cur.text.trim();
        const lineD = stripLeadingResponsoryDash(next.text) ?? next.text.trim();
        if (lineX) {
          paired.push({ type: 'rubric', label: 'RESPONSORY_X', text: lineX });
        }
        if (lineD) {
          paired.push({ type: 'rubric', label: 'RESPONSORY_D', text: lineD });
        }
        i += 1; // consumed pair
        continue;
      }
    }
    paired.push(cur);
  }

  // Step 5: Convert `type: 'response'` blocks inside Morning/Evening Short Responsory groups
  // (split by NOTE rubrics) into identical RESPONSORY_X + RESPONSORY_D turns so all 6 lines
  // share identical hanging-indent alignment and CSS variables, while leaving OOR 2-pair
  // Responsories and Daytime 1-pair Versicles untouched as `type: 'response'`.
  const finalOut: StructuredLiturgyBlock[] = [];
  let currentGroup: StructuredLiturgyBlock[] = [];

  const flushGroup = () => {
    if (currentGroup.length === 0) return;
    finalOut.push(...convertShortResponsoryGroupResponses(currentGroup));
    currentGroup = [];
  };

  for (const blk of paired) {
    if (blk.type === 'rubric' && blk.label === 'NOTE') {
      flushGroup();
      finalOut.push(blk);
    } else {
      currentGroup.push(blk);
    }
  }
  flushGroup();

  return finalOut;
}

/**
 * Formats all blocks inside a "Xướng đáp" (Short Responsory) section so that
 * compact Morning/Evening Short Responsories expand into 6 full X / Đ (V. / R.) turns,
 * inline X/Đ versicles split cleanly onto distinct lines, and EN responsories strip stray dashes.
 */
export function formatResponsoryBlocks(
  blocks: StructuredLiturgyBlock[],
  lang?: string
): StructuredLiturgyBlock[] {
  return expandCompactShortResponsoryTurns(blocks, lang);
}

/**
 * Attempts to split an embedded antiphon ("ĐC: ...") off the end of a string
 * (for example, inside `response.people` in Giáo đầu).
 */
export function splitEmbeddedAntiphon(
  text: string
): { before: string; romanNumeral?: string; antiphonLabel: string; antiphonText: string } | null {
  const trimmed = text.trim();
  if (!trimmed) return null;

  // Check if the entire string starts with ĐC: (optionally preceded by Roman numeral I., II., III.)
  const wholeMatch = trimmed.match(ANTIPHON_LINE_RE);
  if (wholeMatch && wholeMatch[3].trim()) {
    const roman = extractStandaloneRomanDivision(wholeMatch[1]);
    const prefix = !roman && wholeMatch[1] ? `${wholeMatch[1]} ` : '';
    return {
      before: '',
      ...(roman ? { romanNumeral: roman } : {}),
      antiphonLabel: formatAntiphonLabel(`${prefix}${wholeMatch[2]}`),
      antiphonText: wholeMatch[3].trim(),
    };
  }

  // Check if ĐC: appears mid-string (e.g., after "Cho con cất tiếng ngợi khen Ngài. ĐC: ...")
  const m = trimmed.match(
    /^(.*?)\s+((?:(?:[IVX]+\.|[1-9]\.|Giờ\s+(?:Ba|Sáu|Chín|[369]))\s*)?(?:ĐC(?:\s*\d+)?|Điệp\s+ca(?:\s*\d+)?)\s*[:.]\s*.+)$/i
  );
  if (!m) return null;
  const before = m[1].trim();
  const tail = m[2].trim();
  const tailMatch = tail.match(
    /^(?:([IVX]+\.|[1-9]\.|Giờ\s+(?:Ba|Sáu|Chín|[369]))\s*)?(ĐC(?:\s*\d+)?|Điệp\s+ca(?:\s*\d+)?)\s*[:.]?\s*(.*)$/i
  );
  if (!tailMatch || !tailMatch[3].trim()) return null;

  const roman = extractStandaloneRomanDivision(tailMatch[1]);
  const prefix = !roman && tailMatch[1] ? `${tailMatch[1]} ` : '';
  return {
    before,
    ...(roman ? { romanNumeral: roman } : {}),
    antiphonLabel: formatAntiphonLabel(`${prefix}${tailMatch[2]}`),
    antiphonText: tailMatch[3].trim(),
  };
}

const PARENTHETICAL_RUBRIC_KEYWORDS_RE =
  /Mùa\s+Chay|Mùa\s+Phục\s+Sinh|bỏ\s+["“]?Halêluia|bỏ\s+["“]?Alleluia|Sau\s+đó,?\s+nên\s+thinh\s+lặng|xét\s+mình|công\s+thức\s+thống\s+hối|Có\s+thể\s+(?:dùng|thay\s+thế|đọc|hát)|Tức\s+sau\s+Kinh|During\s+Lent|omit\s+Alleluia|examination\s+of\s+conscience/i;

/**
 * Extracts parenthetical liturgical rubric instructions (such as `(Mùa Chay: bỏ "Halêluia")`
 * or `(Sau đó, nên thinh lặng giây lát để xét mình...)`) out of spoken liturgical text
 * without touching Bible citations like `(Ga 1,3)` or `(Tv 94)`.
 */
export function extractParentheticalRubricNotes(text: string): {
  spoken: string;
  notes: string[];
} {
  const notes: string[] = [];
  const spoken = text
    .replace(/\(([^()]{8,400})\)\.?/g, (full, inner: string) => {
      if (PARENTHETICAL_RUBRIC_KEYWORDS_RE.test(inner)) {
        const cleanNote = `(${inner.trim().replace(/\s+/g, ' ')})`;
        notes.push(cleanNote);
        return ' ';
      }
      return full;
    })
    .replace(/\s{2,}/g, ' ')
    .trim();

  return { spoken, notes };
}

/**
 * Splits merged congregational response clauses in Giáo đầu (`Cộng đoàn:`) onto distinct lines
 * so each prayer clause (response, Glory Be part 1, Glory Be part 2) stands on its own line.
 */
export function splitResponsePeopleLines(text: string): string {
  const normalized = text.trim();
  if (!normalized) return '';
  return normalized
    .split(/\r?\n/)
    .flatMap((line) =>
      line
        .trim()
        .replace(
          /\s+(?=(?:Vinh\s+danh\s+Chúa\s+Cha|Sáng\s+danh\s+Đức\s+Chúa\s+Cha|Tự\s+muôn\s+đời|Như\s+đã\s+có|Glory\s+to\s+the\s+Father|As\s+it\s+was\s+in\s+the\s+beginning))/gi,
          '\n'
        )
        .split('\n')
    )
    .map((ln) => ln.trim())
    .filter(Boolean)
    .join('\n');
}

const EN_PETITION_COMMA_STARTER_RE =
  /^(?:teach|may|grant|give|help|keep|make|let|bring|show|guide|welcome|admit|establish|send|fill|save|heal|restore|open|pour|strengthen|direct|renew|cleanse|forgive|protect|lead|deliver|remember|hear|have\s+mercy|look\s+(?:with|upon|on)|bless|comfort|lighten|confirm|gather|unite|sustain|watch\s+over|do\s+not|be\s+(?:light|our|with|near|merciful)|that\s+(?:we|they|all|your|the|our)|so\s+that)\b/i;

const VI_PETITION_COMMA_STARTER_RE =
  /^(?:xin|nguyện|ước\s+gì|hãy|để\s+(?:chúng\s+con|mọi\s+người|họ|các|tất\s+cả|những)|chớ\s+để|đừng\s+để)(?=\s|$|[.,;:!?])/i;

const INTERCESSION_OR_DIVIDER_RE = /^(?:Or|Hoặc)\s*:?$/i;

const INTERCESSION_INTRO_CONTINUATION_RE =
  /^(?:Let\s+us\s+(?:make|pray|ask|cry|turn|call|worship)|Now\s+let\s+us\s+|We\s+worship\s+him\b|In\s+our\s+need\b|Chúng\s+ta\s+hãy\b|Ta\s+hãy\b)/i;

const INTERCESSION_PETITION_DASH_RE = /\s[-–—]\s?|,\s*[-–—]\s*/;

const INTERCESSION_SENTENCE_END_RE = /[.!?…”"’)]$/;

const INTERCESSION_DANGLING_END_RE =
  /(?:[,;:]|\b(?:was|is|are|were|that|which|who|whom|whose|to|in|of|for|by|with|from|and|or|the|a|an|your|our|his|her|their|của|là|mà|để|cho|và|với|trong|trên|bởi|từ|về|khi|như|vì))$/i;

const INTERCESSION_INVITATION_COLON_VERB_RE =
  /(?:cầu\s+xin(?:\s+\S+)?|nguyện\s+xin(?:\s+\S+)?|kêu\s+xin(?:\s+\S+)?|cầu\s+nguyện|nguyện\s+cầu|van\s+xin(?:\s+\S+)?|khẩn\s+cầu|khẩn\s+nguyện|nài\s+xin(?:\s+\S+)?|thưa(?:\s+\S+){0,3}\s+rằng|tung\s+hô|ca\s+ngợi(?:\s+\S+)?|cảm\s+tạ(?:\s+\S+)?|let\s+us\s+(?:pray|ask|say|cry|call)[^:]{0,40}|saying|we\s+(?:pray|ask|say|cry)[^:]{0,20})\s*$/i;

function stripLeadingResponsePrefix(text: string): string {
  return text.trim().replace(/^(?:℟\.?|R\.\/?|Đ:?)\s*/i, '').trim();
}

function isSameNormalizedText(a?: string, b?: string): boolean {
  if (!a || !b) return false;
  const norm = (s: string) => s.trim().replace(/[.!?:;,\s]+$/g, '').replace(/\s+/g, ' ').toLowerCase();
  return norm(a) === norm(b);
}

/**
 * Locates the opening invitation colon inside a single merged Intercessions paragraph
 * without being fooled by colons inside the first petition (e.g. "Chúa đã hứa : ở đâu...")
 * or Scripture quotes inside the invitation (e.g. "Chúa Giêsu đã nói: \"...\" Vậy ta hãy cầu nguyện:").
 */
function findInvitationColonIndex(raw: string): number {
  const prefixWindow = raw.slice(0, 280);
  const colons: number[] = [];
  for (let idx = 16; idx < prefixWindow.length; idx += 1) {
    if (prefixWindow[idx] === ':') {
      colons.push(idx);
    }
  }
  if (colons.length === 0) return -1;
  if (colons.length === 1) return colons[0];

  for (const idx of colons) {
    const before = raw.slice(0, idx).trim();
    const after = raw.slice(idx + 1).trim();
    if (!after) continue;
    // Skip colons followed by lowercase text (e.g., "điều răn mới : là phải yêu thương nhau.")
    if (/^\p{Ll}/u.test(after)) continue;
    if (INTERCESSION_INVITATION_COLON_VERB_RE.test(before)) {
      return idx;
    }
  }

  return colons[colons.length - 1];
}

function isFollowedByResponseInIncompleteChain(
  blocks: StructuredLiturgyBlock[],
  startIdx: number
): boolean {
  for (let j = startIdx; j < blocks.length; j += 1) {
    const b = blocks[j];
    if (b.type === 'response') return true;
    if (b.type !== 'paragraph' || !b.text) return false;
    const t = b.text.trim();
    if (!t || INTERCESSION_OR_DIVIDER_RE.test(t) || INTERCESSION_PETITION_DASH_RE.test(t)) {
      return false;
    }
    if (INTERCESSION_SENTENCE_END_RE.test(t) && !INTERCESSION_DANGLING_END_RE.test(t)) {
      return false;
    }
  }
  return false;
}

/**
 * Defensive runtime merger for Intercessions ("Lời cầu" / "Intercessions"):
 * Runs BEFORE inserting any `R.` / `Đ:` refrains so split-line orphan `paragraph` fragments
 * (such as multi-line EN/VI petition openings sitting before a `response` block, or trailing
 * lowercase / leading-dash continuation fragments) are cleanly rejoined onto their petition
 * with a single space and zero dropped words, while preserving Intro, Refrain, and "Or:"/"Hoặc:" boundaries.
 */
export function mergeSplitIntercessionBlocks(
  blocks: StructuredLiturgyBlock[]
): StructuredLiturgyBlock[] {
  if (!Array.isArray(blocks) || blocks.length <= 1) return blocks;

  const out: StructuredLiturgyBlock[] = [];
  let state: 'EXPECT_INTRO' | 'EXPECT_RESPONSE' | 'PETITIONS' = 'EXPECT_INTRO';
  let activeResponse: string | undefined;
  let pendingPrefix: string[] = [];
  let petitionsStartOutIdx = -1;

  const flushPendingPrefix = () => {
    if (pendingPrefix.length === 0) return;
    const merged = pendingPrefix.join(' ').replace(/\s+/g, ' ').trim();
    pendingPrefix = [];
    if (merged) {
      out.push({ type: 'paragraph', text: merged });
    }
  };

  for (let i = 0; i < blocks.length; i += 1) {
    const block = blocks[i];

    // Already-normalized Intercessions response/petition blocks
    if (block.type === 'rubric' && block.label === 'INTERCESSION_RESPONSE') {
      flushPendingPrefix();
      activeResponse = stripLeadingResponsePrefix(block.text ?? '');
      out.push(block);
      state = 'PETITIONS';
      petitionsStartOutIdx = out.length;
      continue;
    }
    if (block.type === 'verse' && block.label === 'PETITION') {
      flushPendingPrefix();
      out.push(block);
      state = 'PETITIONS';
      if (petitionsStartOutIdx < 0) petitionsStartOutIdx = out.length - 1;
      continue;
    }

    // "Or:" / "Hoặc:" resets state for an alternative Intercessions set
    if (
      (block.type === 'paragraph' || block.type === 'rubric') &&
      block.text &&
      INTERCESSION_OR_DIVIDER_RE.test(block.text.trim())
    ) {
      flushPendingPrefix();
      out.push(block);
      state = 'EXPECT_INTRO';
      activeResponse = undefined;
      petitionsStartOutIdx = -1;
      continue;
    }

    if (block.type === 'rubric') {
      flushPendingPrefix();
      out.push(block);
      continue;
    }

    if (state === 'EXPECT_INTRO') {
      if (block.type === 'response' && block.leader && block.people) {
        activeResponse = stripLeadingResponsePrefix(block.people);
        out.push(block);
        state = 'PETITIONS';
        petitionsStartOutIdx = out.length;
        continue;
      }

      if (block.type === 'paragraph' && block.text) {
        const txt = block.text.trim();
        if (isSelfContainedMergedIntercessionBlock(block)) {
          out.push(block);
          state = 'PETITIONS';
          petitionsStartOutIdx = out.length;
          continue;
        }
        const introSentences = txt.split(/(?<=[.!?])\s+(?=[A-ZĐÀ-Ỹ"“])/);
        if (
          introSentences.length === 2 &&
          !txt.endsWith(':') &&
          splitPetitionTwoParts(introSentences[1]).length === 2 &&
          blocks.length >= 3
        ) {
          out.push(block);
          state = 'PETITIONS';
          petitionsStartOutIdx = out.length;
          continue;
        }
        out.push(block);
        state = 'EXPECT_RESPONSE';
        continue;
      }

      out.push(block);
      continue;
    }

    if (state === 'EXPECT_RESPONSE') {
      const nextBlock = blocks[i + 1];

      if (block.type === 'antiphon' && block.text) {
        const cleaned = stripLeadingResponsePrefix(block.text);
        const isMisTaggedIntroContinuation =
          Boolean(nextBlock) &&
          nextBlock.type === 'paragraph' &&
          Boolean(nextBlock.text) &&
          !nextBlock.text!.includes('\n') &&
          !INTERCESSION_PETITION_DASH_RE.test(nextBlock.text!) &&
          nextBlock.text!.trim().length <= 140 &&
          (cleaned.endsWith(':') || INTERCESSION_INTRO_CONTINUATION_RE.test(cleaned)) &&
          i + 2 < blocks.length;

        if (isMisTaggedIntroContinuation) {
          out.push(block);
          continue;
        }

        activeResponse = cleaned;
        out.push(block);
        state = 'PETITIONS';
        petitionsStartOutIdx = out.length;
        continue;
      }

      if (block.type === 'paragraph' && block.text) {
        const raw = block.text.trim();
        const cleaned = stripLeadingResponsePrefix(raw);
        const looksLikePetition =
          raw.includes('\n') ||
          INTERCESSION_PETITION_DASH_RE.test(raw) ||
          /^[^:\n]{12,}:\s+.+/.test(raw);
        const hasMoreBlocks = i + 1 < blocks.length;

        if (!looksLikePetition && cleaned.length > 0 && cleaned.length <= 160 && hasMoreBlocks) {
          activeResponse = cleaned;
          out.push(block);
          state = 'PETITIONS';
          petitionsStartOutIdx = out.length;
          continue;
        }

        state = 'PETITIONS';
        petitionsStartOutIdx = out.length;
      } else {
        state = 'PETITIONS';
        petitionsStartOutIdx = out.length;
      }
    }

    // state === 'PETITIONS'
    if (block.type === 'antiphon' && block.text) {
      flushPendingPrefix();
      activeResponse = stripLeadingResponsePrefix(block.text);
      out.push(block);
      petitionsStartOutIdx = out.length;
      continue;
    }

    if (block.type === 'paragraph' && block.text) {
      const txt = block.text.trim();
      if (!txt) continue;

      // 1. Trailing continuation of the immediately preceding petition block
      if (pendingPrefix.length === 0 && petitionsStartOutIdx >= 0 && out.length > petitionsStartOutIdx) {
        const prev = out[out.length - 1];
        const startsLowerOrDash = /^\p{Ll}/u.test(txt) || /^[-–—]\s*/.test(txt);
        if (startsLowerOrDash && prev.type === 'response') {
          const prevPeople = (prev.people ?? '').trim();
          const prevIsRefrainResponse =
            Boolean(activeResponse) && isSameNormalizedText(prevPeople, activeResponse);
          if (
            !prevIsRefrainResponse &&
            prevPeople &&
            (!INTERCESSION_SENTENCE_END_RE.test(prevPeople) || INTERCESSION_DANGLING_END_RE.test(prevPeople))
          ) {
            out[out.length - 1] = {
              ...prev,
              people: `${prevPeople} ${txt}`.replace(/\s+/g, ' ').trim(),
            };
            continue;
          }
        } else if (startsLowerOrDash && prev.type === 'paragraph' && prev.text) {
          const prevText = prev.text.trim();
          if (
            !INTERCESSION_SENTENCE_END_RE.test(prevText) ||
            INTERCESSION_DANGLING_END_RE.test(prevText)
          ) {
            out[out.length - 1] = {
              ...prev,
              text: `${prevText} ${txt}`.replace(/\s+/g, ' ').trim(),
            };
            continue;
          }
        }
      }

      // 2. Incomplete opening fragment(s) before a following response or continuation paragraph
      const nextBlock = blocks[i + 1];
      const hasDash = INTERCESSION_PETITION_DASH_RE.test(txt);
      const isIncompleteEnding =
        !INTERCESSION_SENTENCE_END_RE.test(txt) || INTERCESSION_DANGLING_END_RE.test(txt);

      if (!hasDash && nextBlock) {
        if (nextBlock.type === 'response') {
          const nextLeader = (nextBlock.leader ?? '').trim();
          const nextStartsLower = /^\p{Ll}/u.test(nextLeader);
          const nextPeopleIsRefrain =
            Boolean(activeResponse) &&
            Boolean(nextBlock.people) &&
            isSameNormalizedText(nextBlock.people, activeResponse);
          if (isIncompleteEnding || nextStartsLower || nextPeopleIsRefrain) {
            pendingPrefix.push(txt);
            continue;
          }
        } else if (
          nextBlock.type === 'paragraph' &&
          nextBlock.text &&
          !INTERCESSION_OR_DIVIDER_RE.test(nextBlock.text.trim())
        ) {
          const nextTxt = nextBlock.text.trim();
          const nextStartsLowerOrDash = /^\p{Ll}/u.test(nextTxt) || /^[-–—]\s*/.test(nextTxt);
          if (
            isIncompleteEnding &&
            (nextStartsLowerOrDash || isFollowedByResponseInIncompleteChain(blocks, i + 1))
          ) {
            pendingPrefix.push(txt);
            continue;
          }
        }
      }

      // 3. Complete paragraph (flush any accumulated opening fragments onto its front)
      if (pendingPrefix.length > 0) {
        const merged = [...pendingPrefix, txt].join(' ').replace(/\s+/g, ' ').trim();
        pendingPrefix = [];
        out.push({ ...block, text: merged });
      } else {
        out.push(block);
      }
      continue;
    }

    if (block.type === 'response') {
      if (pendingPrefix.length > 0) {
        const prefixJoined = pendingPrefix.join(' ').replace(/\s+/g, ' ').trim();
        pendingPrefix = [];
        const leader = (block.leader ?? '').trim();
        const people = (block.people ?? '').trim();
        if (leader && people && activeResponse && isSameNormalizedText(people, activeResponse)) {
          // Split Vế 1 (prefixJoined) + Vế 2 (leader) + Refrain (people) -> canonical 2-part response
          out.push({
            ...block,
            leader: prefixJoined,
            people: leader,
          });
        } else if (leader) {
          out.push({
            ...block,
            leader: `${prefixJoined} ${leader}`.replace(/\s+/g, ' ').trim(),
          });
        } else {
          out.push({
            ...block,
            leader: prefixJoined,
          });
        }
        continue;
      }
      out.push(block);
      continue;
    }

    flushPendingPrefix();
    out.push(block);
  }

  flushPendingPrefix();
  return out;
}

/**
 * Splits an Intercession petition cleanly into 2 parts:
 * - Part 1 (Vế 1 / Lời xướng): invocation / mystery recalled
 * - Part 2 (Vế 2 / Câu xin): petition request clause
 *
 * Supports:
 * 1. Explicit newline (`\n`)
 * 2. Dash separators (`—`, `–`, ` - `, `, -`, `,-`)
 * 3. Colon separator (`: `)
 * 4. Smart comma separator (`,`) when followed by an EN or VI petition clause starter
 *    (e.g. `, teach ...`, `, may ...`, `, grant ...`, `, xin ...`, `, nguyện ...`, `, ước gì ...`).
 */
export function splitPetitionTwoParts(
  raw: string,
  activeResponse?: string
): string[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];

  // 1. Explicit newline separation
  if (trimmed.includes('\n')) {
    const rawLines = trimmed
      .split(/\r?\n/)
      .map((ln) => ln.trim())
      .filter(Boolean);
    if (rawLines.length >= 2) {
      const first = rawLines[0];
      const secondRaw = rawLines.slice(1).join(' ').trim();
      const secondStripped = secondRaw.replace(/^[-–—]\s*/, '').trim();
      if (activeResponse && isSameNormalizedText(secondStripped, activeResponse)) {
        // The second line merely repeats the congregational response; try splitting `first` itself
        const firstSplit = splitPetitionTwoParts(first, undefined);
        return firstSplit.length > 0 ? firstSplit : [first];
      }
      if (first && secondStripped) {
        const hadDashPrefix = /^[-–—]\s*/.test(secondRaw);
        return [first, hadDashPrefix ? `– ${secondStripped}` : secondStripped];
      }
    }
  }

  // 2. Dash separators: ` - `, ` – `, ` — `, `, -`, `,-` (never breaks hyphenated words like "Giê-su")
  const dashMatch = trimmed.match(/^(.*?)(?:\s+[-–—]\s*|,\s*[-–—]\s*|\s*[–—]\s+)(.+)$/);
  if (dashMatch && dashMatch[1].trim() && dashMatch[2].trim()) {
    const part1 = dashMatch[1].trim();
    const part2 = dashMatch[2].trim();
    if (part1.length >= 6 && part2.length >= 4) {
      return [part1, `– ${part2}`];
    }
  }

  // 3. Colon separator (`: `) where part 1 is a substantive invocation/statement
  const colonMatch = trimmed.match(/^([^:\n]{12,}:)\s+(.+)$/);
  if (colonMatch && colonMatch[1].trim() && colonMatch[2].trim()) {
    const part1 = colonMatch[1].trim();
    const part2 = colonMatch[2].trim();
    if (activeResponse && isSameNormalizedText(part2, activeResponse)) {
      return [part1];
    }
    if (part2.length >= 6) {
      return [part1, part2];
    }
  }

  // 4. Smart comma separator for petitions lacking `:`, `—`, `–`, `-`, or `\n`
  const commaCandidates: Array<{ before: string; after: string }> = [];
  const commaRe = /,\s+/g;
  let cm: RegExpExecArray | null;
  while ((cm = commaRe.exec(trimmed)) !== null) {
    const splitEnd = cm.index + 1; // keep comma at end of part 1
    const before = trimmed.slice(0, splitEnd).trim();
    const after = trimmed.slice(cm.index + cm[0].length).trim();
    if (before.length < 12 || after.length < 8) continue;
    if (EN_PETITION_COMMA_STARTER_RE.test(after) || VI_PETITION_COMMA_STARTER_RE.test(after)) {
      commaCandidates.push({ before, after });
    }
  }

  if (commaCandidates.length > 0) {
    // Prefer a match after a substantive first clause (>= 18 chars) so short vocatives like "Lord," are skipped
    const preferred =
      commaCandidates.find((c) => c.before.length >= 18) ?? commaCandidates[0];
    return [preferred.before, preferred.after];
  }

  return [trimmed];
}

function isSelfContainedMergedIntercessionBlock(block: StructuredLiturgyBlock): boolean {
  if (block.type !== 'paragraph' && block.type !== 'doxology') return false;
  const raw = (block.text ?? '').trim();
  if (raw.length < 150) return false;
  // Multi-line single block holding invitation + response + petitions
  if (raw.includes('\n')) {
    const lines = raw
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length >= 3 && lines[0].endsWith(':')) return true;
  }
  // Single paragraph holding multiple petitions separated by sentence boundaries + dashes or colons
  const sentenceCount = raw.split(/(?<=[.!?])\s+(?=[A-ZĐÀ-Ỹ"“])/).length;
  if (sentenceCount >= 4) return true;
  if (sentenceCount >= 3 && INTERCESSION_PETITION_DASH_RE.test(raw)) return true;
  return false;
}

/**
 * Splits Intercessions ("Lời cầu" / "Intercessions") across both EN and VI formats into
 * distinct structured blocks:
 * - Opening invitation (`paragraph`)
 * - Congregational response (`rubric` with `label: 'INTERCESSION_RESPONSE'`)
 * - Each individual petition (`verse` with `label: 'PETITION'`, cleanly split into 2 lines:
 *   Vế 1 = invocation/statement, Vế 2 = petition clause, plus `people` = congregational response).
 *
 * Always merges split-line orphan `paragraph` fragments BEFORE inserting `R.` / `Đ:`,
 * and guarantees `R.` / `Đ:` is emitted at most once per complete petition (never mid-sentence
 * and never twice consecutively).
 */
export function formatIntercessionsBlocks(
  rawBlocks: StructuredLiturgyBlock[]
): StructuredLiturgyBlock[] {
  const blocks = mergeSplitIntercessionBlocks(rawBlocks);
  const result: StructuredLiturgyBlock[] = [];

  const pushIntercessionResponse = (text: string) => {
    const cleaned = stripLeadingResponsePrefix(text);
    if (!cleaned) return;
    const prev = result[result.length - 1];
    if (
      prev &&
      prev.type === 'rubric' &&
      prev.label === 'INTERCESSION_RESPONSE' &&
      isSameNormalizedText(prev.text, cleaned)
    ) {
      return;
    }
    result.push({
      type: 'rubric',
      label: 'INTERCESSION_RESPONSE',
      text: cleaned,
    });
  };

  const pushPetitionText = (sent: string, responseText?: string) => {
    const trimmed = sent.trim();
    if (!trimmed || INTERCESSION_OR_DIVIDER_RE.test(trimmed)) return;
    // Never emit a bare repeated refrain as a petition with R. appended again
    if (responseText && isSameNormalizedText(stripLeadingResponsePrefix(trimmed), responseText)) {
      return;
    }
    const parts = splitPetitionTwoParts(trimmed, responseText);
    if (parts.length === 0) return;
    const lastPart = parts[parts.length - 1].trim();
    const attachResponse =
      Boolean(responseText) &&
      !isSameNormalizedText(stripLeadingResponsePrefix(lastPart), responseText);
    result.push({
      type: 'verse',
      role: 'CHOIR_1',
      label: 'PETITION',
      lines: parts,
      ...(attachResponse && responseText ? { people: responseText } : {}),
    });
  };

  const parseSingleMergedBlock = (rawText: string) => {
    const raw = rawText.trim();
    if (!raw) return;

    // 0. Fast-path for explicitly newline-structured Intercessions:
    //    line 0 = opening invitation (ending with ":"), line 1 = congregational response, lines 2+ = individual petitions
    if (raw.includes('\n')) {
      const rawLines = raw
        .split(/\r?\n/)
        .map((ln) => ln.trim())
        .filter(Boolean);
      if (
        rawLines.length >= 3 &&
        rawLines[0].endsWith(':') &&
        !INTERCESSION_PETITION_DASH_RE.test(rawLines[1]) &&
        rawLines[1].length <= 160
      ) {
        const invitation = rawLines[0];
        const responseText = stripLeadingResponsePrefix(rawLines[1]);
        result.push({ type: 'paragraph', text: invitation });
        pushIntercessionResponse(responseText);
        for (let i = 2; i < rawLines.length; i++) {
          pushPetitionText(rawLines[i], responseText);
        }
        return;
      }
    }

    // 1. Check for opening invitation ending with ":" within the first 280 chars.
    let remainder = raw;
    let activeResponse: string | undefined;
    const colonIdx = findInvitationColonIndex(raw);
    if (colonIdx > 15) {
      const invitation = raw.slice(0, colonIdx + 1).trim();
      remainder = raw.slice(colonIdx + 1).trim();
      result.push({ type: 'paragraph', text: invitation });

      const firstSentenceMatch = remainder.match(/^([^.!?\n]+[.!?])\s+(.+)$/s);
      if (firstSentenceMatch) {
        const candResp = stripLeadingResponsePrefix(firstSentenceMatch[1]);
        const afterResp = firstSentenceMatch[2].trim();
        const hasPetitionDash = INTERCESSION_PETITION_DASH_RE.test(candResp);
        if (!hasPetitionDash && candResp.length <= 160) {
          activeResponse = candResp;
          pushIntercessionResponse(candResp);
          remainder = afterResp;
        }
      }
    }

    // 2. Split remaining petitions cleanly onto separate blocks at sentence boundaries
    const sentences = remainder
      .split(/(?<=[.!?])\s+(?=[A-ZĐÀ-Ỹ"“])/)
      .map((s) => s.trim())
      .filter(Boolean);

    let startIdx = 0;
    if (
      colonIdx <= 15 &&
      sentences.length >= 2 &&
      !INTERCESSION_PETITION_DASH_RE.test(sentences[0]) &&
      sentences.slice(1).some((s) => INTERCESSION_PETITION_DASH_RE.test(s))
    ) {
      result.push({ type: 'paragraph', text: sentences[0] });
      startIdx = 1;
    }

    for (let i = startIdx; i < sentences.length; i++) {
      pushPetitionText(sentences[i], activeResponse);
    }
  };

  // Detect if blocks are purely self-contained merged VI paragraphs (e.g. 1 giant paragraph, or 2 numbered options "1. ..." / "2. ...")
  const allSelfContained =
    blocks.length > 0 &&
    blocks.every(
      (b) =>
        isSelfContainedMergedIntercessionBlock(b) ||
        (b.type === 'rubric' && b.label !== 'INTERCESSION_RESPONSE')
    );

  if (allSelfContained) {
    for (const block of blocks) {
      if (block.type === 'paragraph' || block.type === 'doxology') {
        parseSingleMergedBlock(block.text ?? '');
      } else {
        result.push(block);
      }
    }
    return result;
  }

  // Handle VI special case: `[paragraph "intro:"]` followed by `[doxology "Vinh danh... petition1... petition2..."]`
  if (
    blocks.length === 2 &&
    blocks[0].type === 'paragraph' &&
    blocks[1].type === 'doxology' &&
    (blocks[1].text?.length ?? 0) > 180
  ) {
    const merged = `${(blocks[0].text ?? '').trim()} ${(blocks[1].text ?? '').trim()}`.trim();
    parseSingleMergedBlock(merged);
    return result;
  }

  // Multi-block Intercessions (all EN formats + multi-paragraph VI formats)
  let state: 'EXPECT_INTRO' | 'EXPECT_RESPONSE' | 'PETITIONS' = 'EXPECT_INTRO';
  let activeResponse: string | undefined;

  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];

    // Already normalized blocks (idempotency)
    if (block.type === 'rubric' && block.label === 'INTERCESSION_RESPONSE') {
      activeResponse = stripLeadingResponsePrefix(block.text ?? '');
      pushIntercessionResponse(activeResponse);
      state = 'PETITIONS';
      continue;
    }
    if (block.type === 'verse' && block.label === 'PETITION') {
      result.push(block);
      state = 'PETITIONS';
      continue;
    }

    // "Or:" / "Hoặc:" divider resets state for alternative Intercessions set
    if (
      (block.type === 'paragraph' || block.type === 'rubric') &&
      block.text &&
      INTERCESSION_OR_DIVIDER_RE.test(block.text.trim())
    ) {
      result.push({ type: 'rubric', label: 'NOTE', text: block.text.trim() });
      state = 'EXPECT_INTRO';
      activeResponse = undefined;
      continue;
    }

    if (block.type === 'rubric') {
      result.push(block);
      continue;
    }

    if (state === 'EXPECT_INTRO') {
      if (block.type === 'response' && block.leader && block.people) {
        // e.g. psalter-w3 D0 MP: leader = invitation ending in ":", people = congregational response
        result.push({ type: 'paragraph', text: block.leader.trim() });
        activeResponse = stripLeadingResponsePrefix(block.people);
        pushIntercessionResponse(activeResponse);
        state = 'PETITIONS';
        continue;
      }

      if (block.type === 'paragraph' && block.text) {
        const txt = block.text.trim();
        if (isSelfContainedMergedIntercessionBlock(block)) {
          parseSingleMergedBlock(txt);
          state = 'PETITIONS';
          continue;
        }
        // Check VI multi-paragraph pattern where intro + first petition are merged in block 0
        // (e.g. "Ta hãy cầu xin Chúa Kitô... Nơi nào có oán ghét hận thù, Xin giúp con xây dựng tình thương.")
        const introSentences = txt.split(/(?<=[.!?])\s+(?=[A-ZĐÀ-Ỹ"“])/);
        if (
          introSentences.length === 2 &&
          !txt.endsWith(':') &&
          splitPetitionTwoParts(introSentences[1]).length === 2 &&
          blocks.length >= 3
        ) {
          result.push({ type: 'paragraph', text: introSentences[0].trim() });
          pushPetitionText(introSentences[1].trim(), undefined);
          state = 'PETITIONS';
          continue;
        }

        result.push({ type: 'paragraph', text: txt });
        state = 'EXPECT_RESPONSE';
        continue;
      }

      result.push(block);
      continue;
    }

    if (state === 'EXPECT_RESPONSE') {
      const nextBlock = blocks[i + 1];

      if (block.type === 'antiphon' && block.text) {
        const cleaned = stripLeadingResponsePrefix(block.text);
        // Guard against mis-tagged 2nd intro sentence (e.g. "Let us make our humble prayer:" followed by real short response paragraph)
        const isMisTaggedIntroContinuation =
          Boolean(nextBlock) &&
          nextBlock.type === 'paragraph' &&
          Boolean(nextBlock.text) &&
          !nextBlock.text!.includes('\n') &&
          !INTERCESSION_PETITION_DASH_RE.test(nextBlock.text!) &&
          nextBlock.text!.trim().length <= 140 &&
          (cleaned.endsWith(':') || INTERCESSION_INTRO_CONTINUATION_RE.test(cleaned)) &&
          i + 2 < blocks.length;

        if (isMisTaggedIntroContinuation) {
          result.push({ type: 'paragraph', text: cleaned });
          continue;
        }

        activeResponse = cleaned;
        pushIntercessionResponse(activeResponse);
        state = 'PETITIONS';
        continue;
      }

      if (block.type === 'paragraph' && block.text) {
        const raw = block.text.trim();
        const cleaned = stripLeadingResponsePrefix(raw);
        const looksLikePetition =
          raw.includes('\n') ||
          INTERCESSION_PETITION_DASH_RE.test(raw) ||
          /^[^:\n]{12,}:\s+.+/.test(raw);
        const hasMoreBlocks = i + 1 < blocks.length;

        if (!looksLikePetition && cleaned.length > 0 && cleaned.length <= 160 && hasMoreBlocks) {
          activeResponse = cleaned;
          pushIntercessionResponse(activeResponse);
          state = 'PETITIONS';
          continue;
        }

        // No separate response block existed; treat this block as the first petition
        state = 'PETITIONS';
      } else {
        state = 'PETITIONS';
      }
    }

    // state === 'PETITIONS'
    if (block.type === 'response') {
      const leader = (block.leader ?? '').trim();
      const people = (block.people ?? '').trim();

      if (leader && people) {
        if (activeResponse && isSameNormalizedText(people, activeResponse)) {
          // Check if previous emitted block was a 1-line petition head waiting for its continuation
          const prev = result[result.length - 1];
          if (
            prev &&
            prev.type === 'verse' &&
            prev.label === 'PETITION' &&
            prev.lines &&
            prev.lines.length === 1 &&
            !INTERCESSION_SENTENCE_END_RE.test(prev.lines[0].trim())
          ) {
            prev.lines = [prev.lines[0], leader];
            prev.people = activeResponse;
          } else {
            pushPetitionText(leader, activeResponse);
          }
        } else {
          // Standard EN response-structured petition: leader = Vế 1, people = Vế 2
          const attachResponse =
            Boolean(activeResponse) &&
            !isSameNormalizedText(stripLeadingResponsePrefix(people), activeResponse);
          result.push({
            type: 'verse',
            role: 'CHOIR_1',
            label: 'PETITION',
            lines: [leader, people],
            ...(attachResponse && activeResponse ? { people: activeResponse } : {}),
          });
        }
        continue;
      }

      if (leader || people) {
        pushPetitionText(leader || people, activeResponse);
        continue;
      }
    }

    if (block.type === 'paragraph' && block.text) {
      const txt = block.text.trim();
      pushPetitionText(txt, activeResponse);
      continue;
    }

    if (block.type === 'antiphon' && block.text) {
      activeResponse = stripLeadingResponsePrefix(block.text);
      pushIntercessionResponse(activeResponse);
      continue;
    }

    result.push(block);
  }

  return result;
}

/**
 * Splits a single line that glued a liturgical heading (like "Ca vịnhTv 23")
 * and/or antiphon ("ĐC: ...") onto the same line.
 */
function expandParagraphText(text: string): StructuredLiturgyBlock[] {
  const cleaned = normalizeLiturgicalHeadingText(text);
  if (!cleaned) return [];

  const standaloneRoman = extractStandaloneRomanDivision(cleaned);
  if (standaloneRoman) {
    return [{ type: 'rubric', label: 'ROMAN_DIVISION', text: standaloneRoman }];
  }

  if (isLiturgicalRedHeading(cleaned)) {
    return [{ type: 'rubric', label: 'HEADING', text: cleaned }];
  }

  const antSplit = splitEmbeddedAntiphon(cleaned);
  if (antSplit) {
    const out: StructuredLiturgyBlock[] = [];
    if (antSplit.before) {
      out.push(...expandParagraphText(antSplit.before));
    }
    if (antSplit.romanNumeral) {
      out.push({ type: 'rubric', label: 'ROMAN_DIVISION', text: antSplit.romanNumeral });
    }
    out.push({
      type: 'antiphon',
      label: antSplit.antiphonLabel,
      text: antSplit.antiphonText,
    });
    return out;
  }

  const gluedHeadingPrefix = cleaned.match(
    /^(Ca\s+[Vv][iị]nh(?:\s*·\s*T[Vv]\s*\d+[A-Za-z]?(?:\s*\(\d+\))?)?)\s+(.+)$/
  );
  if (gluedHeadingPrefix && gluedHeadingPrefix[1].length <= 40) {
    const rest = gluedHeadingPrefix[2].trim();
    if (!/^tuần\s+[IVX1-4]/i.test(rest) && !/^và\s+/i.test(rest) && !/^theo\s+/i.test(rest)) {
      return [
        { type: 'rubric', label: 'HEADING', text: gluedHeadingPrefix[1].trim() },
        ...expandParagraphText(rest),
      ];
    }
  }

  return [{ type: 'paragraph', text: cleaned }];
}

// ---------------------------------------------------------------------------
// Psalm / Canticle Metadata Header (psalmTitle / psalmSubtitle / psalmEpigraph)
// ---------------------------------------------------------------------------

const PSALM_META_TITLE_LINE_RE =
  /^(?:(?:Ps(?:alm|aume)?|Salmo|T[Vv]|Thánh\s+[Vv]ịnh)\s*\d+[A-Za-z]?(?:\s*(?:[:.,]\s*[\d,\-–—\s]+|\(\d+\)|[·•:\-–—]\s*.*))?|(?:Canticle|Cantique|C[áa]ntico|Thánh\s+ca|Tc)(?:\s*(?:[—–\-:·•]\s*.+|\s+(?:of|from|de|del|di)\s+.+|\s+[A-ZĐÀ-Ỹ0-9][\wÀ-ỹĐđ.,:\-–—\s]*))|[IVX]{1,5}\s*\([A-Za-zÀ-ỹ'’-]{2,18}\))$/i;

const PSALM_META_HEBREW_SECTION_RE = /^[IVX]{1,5}\s*\([A-Za-zÀ-ỹ'’-]{2,18}\)$/i;

const PSALM_EPIGRAPH_CITATION_RE =
  /\((?:(?:cf\.?|x\.?|xem|see|v\.?)\s+)?(?:[1-3]\s*)?[A-ZĐÀ-Ỹ][A-Za-zÀ-ỹĐđ.\s'’-]{1,40}(?:\s+\d{1,3}(?:[,.:;\-\d\s–—a-zA-Z]*)?)?\)\s*[.!?]?\s*$/;

const PSALM_EPIGRAPH_NON_CITATION_PAREN_RE =
  /\((?:Repeat\s+Invitatory|The\s+Antiphon|Antiphon|Chú\s+ý|Không\s+đọc|p\.\s*\d+|or\s+Psalm|alleluia|halêluia|optional|omitted)/i;

const PSALM_NON_META_RUBRIC_RE =
  /^(?:Part\s+[IVX\d]+\b|Psalms?\s+and\s+canticle\s+see\b|See\s+(?:Psalm|page|p\.)|Invitatory\s+Psalm\s+\d+\s*\(|Repeat\s+Invitatory|\(?\s*The\s+Antiphon\s+is\b|\(?\s*Repeat\s+Invitatory|\(?\s*Chú\s+ý\s*:|\(?\s*Không\s+đọc\s+kinh|In\s+Lent\b|Outside\s+Lent\b|During\s+(?:Lent|Easter)\b|Mùa\s+(?:Chay|Phục\s+Sinh|Vọng|Giáng\s+Sinh|Thường\s+Niên)\b|Ngoài\s+Mùa\b|(?:Or|Hoặc)\s*:?$)/i;

const PSALM_INVITATORY_NOISE_RUBRIC_RE =
  /^\(?\s*(?:The\s+Antiphon\s+is\s+recited\s+and\s+then\s+repeated|Repeat\s+Invitatory\s+Antiphon)\.?\)?$/i;

const PSALM_LATIN_INCIPIT_RE =
  /^(?:Venite,\s*exultemus|Jubilate\s+Deo|Deus\s+misereatur|Domini\s+est\s+terra|Deus,\s*Deus\s+meus|Cantate\s+Domino|Laudate,\s*pueri|Lauda,\s*Jerusalem|Laetatus\s+sum|Nisi\s+Dominus|Miserere\s+mei(?:,\s*Deus)?|De\s+profundis|Confitemini\s+Domino|Dixit\s+Dominus|Beatus\s+vir|Dominus\s+regit\s+me|In\s+exitu\s+Israel|Credidi|Levavi\s+oculos|Ecce\s+quam\s+bonum|Super\s+flumina|Exaudi,\s*Domine|Ad\s+te,\s*Domine|Caeli\s+enarrant|Omnes\s+gentes|Quam\s+dilecta|Fundamenta\s+eius|Bonum\s+est\s+confiteri|Verba\s+mea|Domine,\s*Dominus\s+noster|Conserva\s+me|Iudica\s+me|Te\s+decet\s+hymnus|Exsurgat\s+Deus|Inclina,\s*Domine|Misericordias\s+Domini|Dominus\s+regnavit|Benedic,\s*anima\s+mea|Qui\s+habitat|Afferte\s+Domino|Exaltabo\s+te|Laudate\s+Dominum|Benedictus\s+Dominus|In\s+convertendo|Memento,\s*Domine|Domine,\s*probasti|Voce\s+mea|Dilexi,\s*quoniam|Beati\s+omnes|Saepe\s+expugnaverunt|Domine,\s*non\s+est|Quare\s+fremuerunt|Domine,\s*quid\s+multiplicati|Cum\s+invocarem|Domine,\s*ne\s+in\s+furore|In\s+Domino\s+confido|Salvum\s+me\s+fac|Usquequo,\s*Domine|Dixit\s+insipiens|Domine,\s*quis\s+habitabit|Exaudiat\s+te|Deus,\s*Deus\s+meus,\s*respice|Afferte|Benedicam\s+Dominum|Noli\s+aemulari|Quemadmodum|Eructavit\s+cor|Deus\s+noster\s+refugium|Magnus\s+Dominus|Audite\s+haec|Deus\s+deorum|Exaudi,\s*Deus|Quid\s+gloriaris|Deus,\s*in\s+nomine|Nonne\s+Deo|Exaudi,\s*Deus,\s*orationem|Quam\s+bonus\s+Israel|Ut\s+quid,\s*Deus|Confitebimur\s+tibi|Notus\s+in\s+Iudaea|Attendite,\s*popule|Deus,\s*venerunt|Qui\s+regis\s+Israel|Exsultate\s+Deo|Deus\s+stetit|Benedixisti,\s*Domine|Domine,\s*Deus\s+salutis|Domine,\s*refugium|Deus\s+ultionum|Paratum\s+cor|Beati\s+immaculati|Ad\s+Dominum\s+cum\s+tribularer|Ad\s+te\s+levavi|Nisi\s+quia\s+Dominus|Qui\s+confidunt|Eripe\s+me,\s*Domine|Domine,\s*clamavi|Domine,\s*exaudi|Lauda,\s*anima\s+mea)(?:\s+[a-z]{2,14})?$/i;

const POETIC_VERSE_OPENING_RE =
  /^(?:O\s+(?:Lord|God|praise|blessed|give|sing|come|gates|Israel|Zion|Jerusalem|my\s+soul|my\s+God)|Happy\s+(?:the|are|is)|Blessed\s+(?:be|are|is)|Praise\s+(?:the|him|God)|Sing\s+(?:to|a\s+new)|Give\s+thanks|Come,\s+(?:let|then|bless)|I\s+(?:will|love|lift|cried|call|give|thank|praise|rejoice|trust|wait|have\s+set|lift\s+up)|My\s+(?:soul|heart|God|shepherd|king|mouth|voice)|The\s+Lord\s+(?:is\s+my|hears|watches|guards|reigns|said|spoke|built|has\s+done|brought|takes)|When\s+(?:the\s+Lord|Israel)|Why\s+do|How\s+(?:great|good|lovely|long|blessed)|Hear\s+(?:my|us|me|O)|Save\s+(?:me|us|your)|Have\s+mercy|Out\s+of\s+the\s+depths|In\s+you,\s+O\s+Lord|To\s+you,\s+O\s+Lord|Lord,\s+(?:you|I|hear|remember|my|now|our)|Mighty\s+and\s+wonderful|Let\s+(?:the|all|us|Israel|my)|May\s+(?:God|the\s+Lord)|Cry\s+out|Go\s+within|Know\s+that|Who\s+(?:shall|is)|For\s+(?:he\s+is|the\s+Lord|you)|Lạy\s+Chúa|Hãy\s+|Hát\s+lên|Chúc\s+tụng|Phúc\s+thay|Sao\s+|Tôi\s+|Linh\s+hồn\s+tôi|Muôn\s+lạy)/i;

const PROSE_EPIGRAPH_SENTENCE_RE =
  /^(?:Whoever|Those\s+who|He\s+is\s+seated|This\s+psalm|Ths\s+psalm|Christ|Jesus|You\s+are\s+God:\s*we\s+praise|The\s+dawn\s+from\s+on\s+high|Blessed\s+be\s+the\s+God|Just\s+as|Companions\s+with|Loving\s+God|God\s+(?:has|is|calls|raises|will)|Our\s+Lord|In\s+Christ|By\s+his|Through\s+him|The\s+Church|We\s+(?:praise|are|share)|Whoever\s+follows|Nhờ\s+|Chính\s+|Ai\s+|Đức\s+Ki-?tô|Chúa\s+Ki-?tô|Thánh\s+vịnh\s+này)/i;

export function isPsalmTitleMetadataLine(raw?: string): boolean {
  if (!raw) return false;
  const line = raw.trim();
  if (!line || line.length > 110) return false;
  if (/[*†]/.test(line)) return false;
  if (PSALM_NON_META_RUBRIC_RE.test(line)) return false;
  if (PSALM_EPIGRAPH_CITATION_RE.test(line) && !PSALM_META_HEBREW_SECTION_RE.test(line)) {
    return false;
  }
  return PSALM_META_TITLE_LINE_RE.test(line);
}

export function isPsalmEpigraphMetadataLine(raw?: string): boolean {
  if (!raw) return false;
  const line = raw.trim();
  if (!line || line.length < 18 || line.length > 360) return false;
  if (/[*†]/.test(line)) return false;
  if (PSALM_META_HEBREW_SECTION_RE.test(line)) return false;
  if (PSALM_EPIGRAPH_NON_CITATION_PAREN_RE.test(line)) return false;
  if (!PSALM_EPIGRAPH_CITATION_RE.test(line)) return false;
  const openIdx = line.lastIndexOf('(');
  return openIdx >= 12;
}

export function isPsalmLatinIncipitLine(raw?: string): boolean {
  if (!raw) return false;
  const line = raw.trim();
  if (!line || line.length > 60) return false;
  if (/[*†!?]/.test(line)) return false;
  return PSALM_LATIN_INCIPIT_RE.test(line);
}

function isLikelySubtitleLine(raw?: string): boolean {
  if (!raw) return false;
  const line = raw.trim();
  if (!line || line.length < 4 || line.length > 115) return false;
  if (/[*†]/.test(line)) return false;
  if (/[,;!?:\u2014]$/.test(line)) return false;
  if (PSALM_NON_META_RUBRIC_RE.test(line)) return false;
  if (/^[a-zà-ỹđ]/.test(line)) return false;
  return true;
}

function hasAnyPsalmMetadata(meta?: PsalmMetadataHeader | null): boolean {
  if (!meta) return false;
  return Boolean(
    meta.psalmTitle?.trim() || meta.psalmSubtitle?.trim() || meta.psalmEpigraph?.trim()
  );
}

function mergePsalmMetadata(
  base?: PsalmMetadataHeader | null,
  extra?: PsalmMetadataHeader | null
): PsalmMetadataHeader {
  const clean = (v?: string) => (v && v.trim() ? v.trim() : undefined);
  const title = clean(base?.psalmTitle) ?? clean(extra?.psalmTitle);
  const subtitle = clean(base?.psalmSubtitle) ?? clean(extra?.psalmSubtitle);
  const epigraph = clean(base?.psalmEpigraph) ?? clean(extra?.psalmEpigraph);
  const out: PsalmMetadataHeader = {};
  if (title) out.psalmTitle = title;
  if (subtitle) out.psalmSubtitle = subtitle;
  if (epigraph) out.psalmEpigraph = epigraph;
  return out;
}

/**
 * Classifies 1..N raw metadata lines into structured `{ psalmTitle, psalmSubtitle, psalmEpigraph }`
 * fields. Empty/absent fields are omitted cleanly.
 */
export function parsePsalmMetadataLines(
  rawLines: string[],
  options?: { preferEpigraphForSingleSentence?: boolean }
): PsalmMetadataHeader {
  const lines = rawLines
    .flatMap((l) => l.split(/\r?\n/))
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return {};

  if (lines.length === 1) {
    const only = lines[0];
    if (isPsalmTitleMetadataLine(only)) {
      return { psalmTitle: only };
    }
    if (isPsalmEpigraphMetadataLine(only)) {
      return { psalmEpigraph: only };
    }
    if (
      options?.preferEpigraphForSingleSentence &&
      /[.!?]$/.test(only) &&
      !isPsalmLatinIncipitLine(only)
    ) {
      return { psalmEpigraph: only };
    }
    return { psalmSubtitle: only };
  }

  const meta: PsalmMetadataHeader = {};
  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i];
    const remaining = lines.slice(i + 1);
    if (!meta.psalmTitle && isPsalmTitleMetadataLine(ln)) {
      meta.psalmTitle = ln;
      continue;
    }
    if (
      !meta.psalmTitle &&
      i === 0 &&
      /^[IVX]{1,4}\.?$/.test(ln) &&
      remaining.some((r) => isPsalmEpigraphMetadataLine(r))
    ) {
      meta.psalmTitle = ln.replace(/\.$/, '');
      continue;
    }
    if (isPsalmEpigraphMetadataLine(ln)) {
      meta.psalmEpigraph = meta.psalmEpigraph ? `${meta.psalmEpigraph} ${ln}` : ln;
      continue;
    }
    if (!meta.psalmSubtitle) {
      meta.psalmSubtitle = ln;
      continue;
    }
    meta.psalmEpigraph = meta.psalmEpigraph ? `${meta.psalmEpigraph} ${ln}` : ln;
  }

  return meta;
}

/**
 * Marks psalm subtitles and Scripture epigraph quotes appearing AFTER a Psalm/Canticle
 * heading and BEFORE the first `ĐC:` antiphon as `EPIGRAPH` blocks with parsed metadata fields.
 */
function markPreAntiphonEpigraphs(
  blocks: StructuredLiturgyBlock[],
  sectionIsPsalmOrCanticle: boolean
): StructuredLiturgyBlock[] {
  const out = blocks.map((b) => ({ ...b }));

  const convertRangeToEpigraphs = (startIdx: number, endIdx: number) => {
    for (let i = startIdx; i < endIdx; i++) {
      const b = out[i];
      if (b.type === 'rubric' && (b.label === 'HEADING' || b.label === 'ROMAN_DIVISION' || b.label === 'PSALM_HEADER')) continue;
      if (b.type === 'rubric' && b.label === 'EPIGRAPH') {
        if (!hasAnyPsalmMetadata(b)) {
          const lines = (b.lines && b.lines.length > 0 ? b.lines : b.text ? [b.text] : []).filter(Boolean);
          const parsed = parsePsalmMetadataLines(lines, { preferEpigraphForSingleSentence: true });
          out[i] = { ...b, ...parsed };
        }
        continue;
      }
      if (b.type === 'verse') {
        const lines = (b.lines && b.lines.length > 0 ? b.lines : [b.text ?? '']).filter(Boolean);
        const parsed = parsePsalmMetadataLines(lines, { preferEpigraphForSingleSentence: true });
        out[i] = { type: 'rubric', label: 'EPIGRAPH', lines, ...parsed };
      } else if (b.type === 'paragraph' && b.text) {
        const lines = [b.text];
        const parsed = parsePsalmMetadataLines(lines, { preferEpigraphForSingleSentence: true });
        out[i] = { type: 'rubric', label: 'EPIGRAPH', lines, ...parsed };
      }
    }
  };

  // 1. Top of a Psalm / Canticle section up to its first opening antiphon
  if (sectionIsPsalmOrCanticle) {
    const firstAntIdx = out.findIndex((b) => b.type === 'antiphon');
    const hasBodyAfterFirstAnt =
      firstAntIdx >= 0 &&
      out.slice(firstAntIdx + 1).some((b) => b.type === 'verse' || b.type === 'paragraph');
    if (firstAntIdx > 0 && firstAntIdx <= 4 && hasBodyAfterFirstAnt) {
      convertRangeToEpigraphs(0, firstAntIdx);
    }
  }

  // 2. Also handle inline red Psalm/Canticle HEADING blocks followed by quotes before ĐC:
  for (let i = 0; i < out.length; i++) {
    const b = out[i];
    if (b.type === 'rubric' && b.label === 'HEADING' && isPsalmOrCanticleTitle(b.text)) {
      let antIdx = -1;
      for (let j = i + 1; j < Math.min(out.length, i + 5); j++) {
        if (out[j].type === 'antiphon') {
          antIdx = j;
          break;
        }
      }
      const hasBodyAfterAnt =
        antIdx >= 0 &&
        out.slice(antIdx + 1).some((x) => x.type === 'verse' || x.type === 'paragraph');
      if (antIdx > i + 1 && hasBodyAfterAnt) {
        convertRangeToEpigraphs(i + 1, antIdx);
      }
    }
  }

  return out;
}

/**
 * Inspects lines of a raw `verse` or `paragraph` block sitting immediately after an opening
 * `Ant.` / `ĐC:` (or at the top of a Psalm without an internal opening antiphon) and determines
 * how many leading lines (or all lines) are Psalm metadata (title / subtitle / Scripture epigraph).
 * Never extracts real poetic psalm verses.
 */
function inspectRawBlockForLeadingPsalmMetadata(
  rawLines: string[],
  hasFollowingBodyBlock: boolean,
  alreadyHasTitleOrSubtitle: boolean
): { metaLines: string[]; remainingLines: string[] } | null {
  const lines = rawLines.map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) return null;

  // Case A: 3-line standalone or leading [title / Hebrew letter, subtitle, epigraph]
  if (
    lines.length >= 3 &&
    (lines.length > 3 || hasFollowingBodyBlock) &&
    isPsalmTitleMetadataLine(lines[0]) &&
    isLikelySubtitleLine(lines[1]) &&
    (isPsalmEpigraphMetadataLine(lines[2]) ||
      (lines.length === 3 &&
        hasFollowingBodyBlock &&
        !/[*†!?]$/.test(lines[2]) &&
        !/^[a-zà-ỹđ]/.test(lines[2]) &&
        lines[2].length >= 25))
  ) {
    return { metaLines: lines.slice(0, 3), remainingLines: lines.slice(3) };
  }

  // Case B1: 2-line standalone or leading [title / Roman / subtitle, epigraph with (Citation)]
  if (
    lines.length >= 2 &&
    (lines.length > 2 || hasFollowingBodyBlock) &&
    isPsalmEpigraphMetadataLine(lines[1]) &&
    (isPsalmTitleMetadataLine(lines[0]) ||
      /^[IVX]{1,4}\.?$/.test(lines[0]) ||
      isLikelySubtitleLine(lines[0]))
  ) {
    return { metaLines: lines.slice(0, 2), remainingLines: lines.slice(2) };
  }

  // Case B2: 2-line standalone or leading [Psalm title / Hebrew letter, Latin incipit or thematic subtitle]
  if (
    lines.length >= 2 &&
    (lines.length > 2 || hasFollowingBodyBlock) &&
    isPsalmTitleMetadataLine(lines[0]) &&
    (isPsalmLatinIncipitLine(lines[1]) ||
      (isLikelySubtitleLine(lines[1]) && !POETIC_VERSE_OPENING_RE.test(lines[1])))
  ) {
    // If line 2 is also a citation epigraph it was already caught in Case A
    return { metaLines: lines.slice(0, 2), remainingLines: lines.slice(2) };
  }

  // Case B3: Standalone 2-line [thematic subtitle, prose epigraph sentence without parenthetical citation]
  // e.g. Psalm 63: ["A soul thirsting for God", "Whoever has left the darkness of sin yearns for God."]
  //      Psalm 5:  ["A morning prayer asking for help", "Those who welcome the Word as the guest of their hearts will have abiding joy."]
  if (
    lines.length === 2 &&
    hasFollowingBodyBlock &&
    isLikelySubtitleLine(lines[0]) &&
    lines[0].length <= 85 &&
    !POETIC_VERSE_OPENING_RE.test(lines[0]) &&
    !/[*†]/.test(lines[1]) &&
    !/[!?]$/.test(lines[1]) &&
    !/^[a-zà-ỹđ]/.test(lines[1]) &&
    lines[1].length >= 30 &&
    (PROSE_EPIGRAPH_SENTENCE_RE.test(lines[1]) ||
      (/\.$/.test(lines[1]) && lines[1].length >= 42 && !POETIC_VERSE_OPENING_RE.test(lines[1])))
  ) {
    return { metaLines: lines, remainingLines: [] };
  }

  // Case C: 1-line metadata (or 1 leading title/epigraph/Latin-incipit line glued onto a stanza)
  if (lines.length === 1 && hasFollowingBodyBlock) {
    const only = lines[0];
    if (
      isPsalmTitleMetadataLine(only) ||
      isPsalmEpigraphMetadataLine(only) ||
      isPsalmLatinIncipitLine(only)
    ) {
      return { metaLines: [only], remainingLines: [] };
    }
    // Single short thematic subtitle paragraph right after a parsed title (e.g. block 1 = "Psalm 126", block 2 = "Joyful hope in God")
    if (
      alreadyHasTitleOrSubtitle &&
      isLikelySubtitleLine(only) &&
      only.length <= 85 &&
      !/[.!?]$/.test(only) &&
      !POETIC_VERSE_OPENING_RE.test(only)
    ) {
      return { metaLines: [only], remainingLines: [] };
    }
  } else if (lines.length > 1) {
    const first = lines[0];
    if (isPsalmTitleMetadataLine(first) || isPsalmEpigraphMetadataLine(first)) {
      return { metaLines: [first], remainingLines: lines.slice(1) };
    }
  }

  return null;
}

/**
 * Extracts structured Psalm/Canticle Metadata Headers (`psalmTitle`, `psalmSubtitle`, `psalmEpigraph`)
 * immediately below opening `Ant.` / `ĐC:` boxes (or at the start of Psalms without an internal
 * opening antiphon such as Invitatory Psalms), stripping raw title/subtitle/epigraph lines out of
 * body `verse`/`paragraph` blocks so they never render as plain black text.
 */
export function extractPsalmMetadataHeaders(
  blocks: StructuredLiturgyBlock[],
  sectionTitle?: string,
  explicitMeta?: PsalmMetadataHeader
): StructuredLiturgyBlock[] {
  if (!blocks || blocks.length === 0) {
    if (hasAnyPsalmMetadata(explicitMeta)) {
      return [{ type: 'rubric', label: 'PSALM_HEADER', ...mergePsalmMetadata(explicitMeta) }];
    }
    return blocks;
  }

  const trimmedTitle = (sectionTitle ?? '').trim();
  const isPsalmOrCanticle =
    Boolean(trimmedTitle && isPsalmOrCanticleTitle(trimmedTitle)) &&
    !isIntercessionsTitle(trimmedTitle) &&
    !isResponsoryTitle(trimmedTitle) &&
    !GOSPEL_CANTICLE_ANTIPHON_SECTION_RE.test(trimmedTitle) &&
    !HYMN_SECTION_TITLE_RE.test(trimmedTitle);

  if (!isPsalmOrCanticle && !hasAnyPsalmMetadata(explicitMeta)) {
    return blocks;
  }

  // First strip any Invitatory instructional rubric noise like "(The Antiphon is recited and then repeated)"
  const cleanedInput = blocks.filter(
    (b) =>
      !(
        b.type === 'rubric' &&
        !b.label &&
        b.text &&
        PSALM_INVITATORY_NOISE_RUBRIC_RE.test(b.text.trim())
      )
  );

  // Locate opening antiphon positions that are followed by spoken psalm body blocks
  const isBodyLike = (b: StructuredLiturgyBlock): boolean =>
    (b.type === 'verse' && b.label !== 'PETITION') ||
    (b.type === 'paragraph' && !b.label && Boolean(b.text?.trim()));

  const out: StructuredLiturgyBlock[] = [];
  let idx = 0;
  let appliedExplicitMeta = false;

  const consumeMetadataSlotAt = (startIdx: number, attachExplicit: boolean): number => {
    let cursor = startIdx;
    const collectedLines: string[] = [];
    let collectedMeta: PsalmMetadataHeader = {};
    let consumedAny = false;
    let remainingTailBlock: StructuredLiturgyBlock | null = null;

    while (cursor < cleanedInput.length) {
      const b = cleanedInput[cursor];
      if (!b || b.html) break;

      if (b.type === 'antiphon' || b.type === 'doxology' || b.type === 'response') {
        break;
      }

      // Already structured PSALM_HEADER or EPIGRAPH block right below Ant. / at start
      if (b.type === 'rubric' && (b.label === 'PSALM_HEADER' || b.label === 'EPIGRAPH')) {
        if (hasAnyPsalmMetadata(b)) {
          collectedMeta = mergePsalmMetadata(collectedMeta, {
            psalmTitle: b.psalmTitle,
            psalmSubtitle: b.psalmSubtitle,
            psalmEpigraph: b.psalmEpigraph,
          });
        } else {
          const rLines = (b.lines && b.lines.length > 0 ? b.lines : b.text ? [b.text] : []).filter(Boolean);
          collectedLines.push(...rLines);
        }
        consumedAny = true;
        cursor += 1;
        continue;
      }

      // Post-antiphon HEADING block that is a psalm/canticle title (e.g. "Tv 126" or "Psalm 126")
      if (
        b.type === 'rubric' &&
        b.label === 'HEADING' &&
        b.text &&
        isPsalmTitleMetadataLine(b.text.trim()) &&
        cleanedInput.slice(cursor + 1).some(isBodyLike)
      ) {
        collectedLines.push(b.text.trim());
        consumedAny = true;
        cursor += 1;
        continue;
      }

      // Plain unlabeled rubric block right after Ant. (e.g. "Deus, Deus meus", "Joyful hope in God", "(2 Corinthians 1:7)")
      if (b.type === 'rubric' && !b.label) {
        const rLines = (
          b.lines && b.lines.length > 0
            ? b.lines
            : b.text
              ? b.text.split(/\r?\n/)
              : []
        )
          .map((l) => l.trim())
          .filter(Boolean);
        const allMetaSafe =
          rLines.length > 0 &&
          rLines.every(
            (l) =>
              !PSALM_NON_META_RUBRIC_RE.test(l) &&
              !/[*†]/.test(l) &&
              !/[,;!?]$/.test(l) &&
              l.length <= 360
          );
        const hasBodyAfter = cleanedInput.slice(cursor + 1).some(isBodyLike);
        if (allMetaSafe && hasBodyAfter) {
          collectedLines.push(...rLines);
          consumedAny = true;
          cursor += 1;
          continue;
        }
        break;
      }

      // Raw verse or unlabeled paragraph block right below Ant. / at start
      if (
        (b.type === 'verse' && b.label !== 'PETITION') ||
        (b.type === 'paragraph' && !b.label)
      ) {
        const rawLines =
          b.lines && b.lines.length > 0
            ? b.lines.flatMap((ln) => ln.split(/\r?\n/))
            : (b.text ?? '').split(/\r?\n/);
        const hasFollowingBody = cleanedInput.slice(cursor + 1).some(isBodyLike);
        const alreadyHasSome =
          consumedAny || collectedLines.length > 0 || hasAnyPsalmMetadata(collectedMeta);
        const inspected = inspectRawBlockForLeadingPsalmMetadata(
          rawLines,
          hasFollowingBody,
          alreadyHasSome
        );
        if (!inspected) break;

        collectedLines.push(...inspected.metaLines);
        consumedAny = true;
        cursor += 1;

        if (inspected.remainingLines.length > 0) {
          remainingTailBlock =
            b.type === 'verse'
              ? { ...b, lines: inspected.remainingLines }
              : { ...b, text: inspected.remainingLines.join('\n') };
          break;
        }
        continue;
      }

      break;
    }

    const parsedFromLines =
      collectedLines.length > 0
        ? parsePsalmMetadataLines(collectedLines, {
            preferEpigraphForSingleSentence:
              collectedLines.length === 1 &&
              !isPsalmLatinIncipitLine(collectedLines[0]) &&
              /[.!?]$/.test(collectedLines[0]),
          })
        : {};

    const combined = mergePsalmMetadata(
      attachExplicit ? explicitMeta : undefined,
      mergePsalmMetadata(collectedMeta, parsedFromLines)
    );

    if (hasAnyPsalmMetadata(combined)) {
      if (attachExplicit && hasAnyPsalmMetadata(explicitMeta)) {
        appliedExplicitMeta = true;
      }
      out.push({
        type: 'rubric',
        label: 'PSALM_HEADER',
        ...combined,
      });
    } else if (consumedAny) {
      // Fallback: preserve original blocks if parsing yielded nothing
      return startIdx;
    }

    if (remainingTailBlock) {
      out.push(remainingTailBlock);
    }

    return cursor;
  };

  // Check whether the section starts with verses/rubrics directly (no opening antiphon before first body block)
  const firstAntIdx = cleanedInput.findIndex((b) => b.type === 'antiphon');
  const firstBodyIdx = cleanedInput.findIndex(isBodyLike);
  const startsWithoutOpeningAntiphon =
    firstAntIdx < 0 || (firstBodyIdx >= 0 && firstBodyIdx < firstAntIdx);

  if (startsWithoutOpeningAntiphon) {
    // Skip any leading ROMAN_DIVISION / HEADING blocks before checking index slot
    while (
      idx < cleanedInput.length &&
      cleanedInput[idx].type === 'rubric' &&
      (cleanedInput[idx].label === 'ROMAN_DIVISION' ||
        (cleanedInput[idx].label === 'HEADING' &&
          !isPsalmTitleMetadataLine(cleanedInput[idx].text)))
    ) {
      out.push(cleanedInput[idx]);
      idx += 1;
    }
    idx = consumeMetadataSlotAt(idx, true);
  }

  while (idx < cleanedInput.length) {
    const block = cleanedInput[idx];
    out.push(block);
    idx += 1;

    if (block.type === 'antiphon') {
      // Only treat as an opening antiphon if spoken psalm body blocks follow it
      const hasBodyAfter = cleanedInput.slice(idx).some(isBodyLike);
      if (hasBodyAfter) {
        idx = consumeMetadataSlotAt(idx, !appliedExplicitMeta);
      }
    }
  }

  return out;
}

const TRAILING_GLORY_ELLIPSIS_RE = /\s*Glory(?:\s+Be)?\.\.\.\s*$/i;

const SHORT_SEASONAL_RUBRIC_RE =
  /^(?:Mùa\s+(?:Chay|Phục\s+Sinh|Vọng|Giáng\s+Sinh|Thường\s+Niên)|Ngoài\s+Mùa\s+(?:Chay|Phục\s+Sinh)|In\s+Lent|Outside\s+Lent|During\s+(?:Lent|Easter)|Or)\s*:?$/i;

const MISCLASSIFIED_RUBRIC_VERSE_RE =
  /^(?:Melody\s*:|If\s+this\s+feast\b|See\s+(?:p\.|page|Psalm)\b|Psalms?\s+and\s+canticle\s+see\b)|\bsee\s+p\.\s*\d+/i;

const MISCLASSIFIED_ANTIPHON_VERSE_RE =
  /^(?:Antiphon(?:\s+on\s+Psalms?)?|Antienne|Antífona|Antifona|Điệp\s+ca)\s*(?::\s*|\s+(?=[A-ZÀ-ỸĐ"“«]))(.+)$/i;

const PSALM_SENTENCE_END_PUNCT_RE = /[.!?…”"»’]$/;

const PSALM_RESP_REFRAIN_RE = /^R\.\s+\S/i;

function isRawPsalmMetadataVerseLines(lines: string[]): boolean {
  if (lines.length === 0 || lines.length > 3) return false;
  if (isPsalmEpigraphMetadataLine(lines[lines.length - 1])) return true;
  if (
    lines.length === 2 &&
    isLikelySubtitleLine(lines[0]) &&
    !POETIC_VERSE_OPENING_RE.test(lines[0]) &&
    !/[*†!?]$/.test(lines[1]) &&
    PROSE_EPIGRAPH_SENTENCE_RE.test(lines[1])
  ) {
    return true;
  }
  return false;
}

function isMergeablePoeticVerse(block?: StructuredLiturgyBlock): block is StructuredLiturgyBlock & { lines: string[] } {
  return Boolean(
    block &&
      block.type === 'verse' &&
      block.label !== 'PETITION' &&
      Array.isArray(block.lines) &&
      block.lines.length > 0 &&
      !isRawPsalmMetadataVerseLines(block.lines)
  );
}

/**
 * Strips glued trailing "Glory..." / "Glory Be..." suffixes, reclassifies misclassified
 * 1-line `verse` blocks (Psalm 119 Hebrew letter titles, Latin incipits, rubrics such as
 * `Melody:...`, `If this feast...`, `see p. ...`, and `Antiphon:` / `Antiphon on Psalms:` lines),
 * and merges remaining orphan 1-line `verse` fragments into adjacent poetic stanzas
 * BEFORE alternating `CHOIR_1` / `CHOIR_2` roles are assigned.
 */
export function reclassifyAndMergeOrphanPsalmVerses(
  blocks: StructuredLiturgyBlock[]
): { blocks: StructuredLiturgyBlock[]; changed: boolean } {
  if (!Array.isArray(blocks) || blocks.length === 0) {
    return { blocks, changed: false };
  }

  let changed = false;

  // Pass 1: Strip trailing "Glory..." / "Glory Be..." and reclassify misclassified 1-line verse blocks
  const pass1: StructuredLiturgyBlock[] = [];
  for (let idx = 0; idx < blocks.length; idx += 1) {
    const block = blocks[idx];
    const prevBlock = pass1.length > 0 ? pass1[pass1.length - 1] : undefined;

    if (block.type === 'antiphon' && typeof block.text === 'string' && TRAILING_GLORY_ELLIPSIS_RE.test(block.text)) {
      const cleanedText = block.text.replace(TRAILING_GLORY_ELLIPSIS_RE, '').trimEnd();
      pass1.push({ ...block, text: cleanedText });
      changed = true;
      continue;
    }

    if (block.type === 'verse' && block.label !== 'PETITION') {
      const rawLines =
        block.lines && block.lines.length > 0
          ? [...block.lines]
          : block.text
            ? block.text.split(/\r?\n/)
            : [];
      const cleanedLines = rawLines
        .map((ln) => {
          const trimmed = ln.trim();
          const stripped = trimmed.replace(TRAILING_GLORY_ELLIPSIS_RE, '').trimEnd();
          if (stripped !== trimmed) changed = true;
          return stripped;
        })
        .filter((ln) => ln.length > 0);

      if (cleanedLines.length === 0) {
        changed = true;
        continue;
      }

      if (cleanedLines.length === 1) {
        const only = cleanedLines[0];

        // 1a. Psalm 119 Hebrew letter section headings (e.g. "II (Beth)", "VI (Vau)", "XVIII (Sade)")
        if (PSALM_META_HEBREW_SECTION_RE.test(only)) {
          pass1.push({
            type: 'rubric',
            label: 'PSALM_HEADER',
            psalmTitle: only,
          });
          changed = true;
          continue;
        }

        // 1b. Standalone Latin incipit (e.g. "Laudate, pueri", "Lauda, Jerusalem", "Laetatus sum")
        if (isPsalmLatinIncipitLine(only)) {
          pass1.push({
            type: 'rubric',
            label: 'PSALM_HEADER',
            psalmSubtitle: only,
          });
          changed = true;
          continue;
        }

        // 1b2. Standalone Scripture / Patristic epigraph citation stored as 1-line verse
        if (isPsalmEpigraphMetadataLine(only)) {
          pass1.push({
            type: 'rubric',
            label: 'PSALM_HEADER',
            psalmEpigraph: only,
          });
          changed = true;
          continue;
        }

        // 1b3. Psalm-prayer body stored as 1-line verse right after a "Psalm-prayer" rubric
        if (
          prevBlock &&
          prevBlock.type === 'rubric' &&
          typeof prevBlock.text === 'string' &&
          /^Psalm[- ]prayer\s*:?$/i.test(prevBlock.text.trim())
        ) {
          pass1.pop();
          pass1.push({
            type: 'paragraph',
            label: 'PSALM_PRAYER',
            text: only,
          });
          changed = true;
          continue;
        }

        // 1c. Rubric instructions misclassified as verse (e.g. "Melody:...", "If this feast...", "see p. ...")
        if (MISCLASSIFIED_RUBRIC_VERSE_RE.test(only)) {
          pass1.push({
            type: 'rubric',
            text: only,
          });
          changed = true;
          continue;
        }

        // 1d. Misclassified Antiphon line ("Antiphon:...", "Antiphon on Psalms:...", "Antiphon Mary...")
        const antMatch = only.match(MISCLASSIFIED_ANTIPHON_VERSE_RE);
        if (antMatch && antMatch[1].trim()) {
          const isViPrefix = /^Điệp\s+ca/i.test(only);
          pass1.push({
            type: 'antiphon',
            role: 'ALL',
            label: isViPrefix ? 'ĐC:' : 'Ant.',
            text: antMatch[1].trim(),
          });
          changed = true;
          continue;
        }

        // 1e. Trailing antiphon text split off a glued "...Antiphon 2" on the preceding antiphon block
        if (
          prevBlock &&
          prevBlock.type === 'antiphon' &&
          typeof prevBlock.text === 'string' &&
          /Antiphon\s*([1-3])?\s*$/i.test(prevBlock.text)
        ) {
          const gluedMatch = prevBlock.text.match(/Antiphon\s*([1-3])?\s*$/i);
          const antNum = gluedMatch?.[1];
          prevBlock.text = prevBlock.text.replace(/\s*Antiphon\s*[1-3]?\s*$/i, '').trimEnd();
          pass1.push({
            type: 'antiphon',
            role: 'ALL',
            label: antNum ? `Ant. ${antNum}` : 'Ant.',
            text: only,
          });
          changed = true;
          continue;
        }

        // 1f. Flattened multi-couplet stanza collapsed onto 1 line with "*" pause markers
        if (/\s\*\s/.test(only) && only.length >= 60) {
          const splitLines = only
            .replace(/\s+\*\s+/g, ' *\n')
            .replace(/([.!?;])\s+(?=[A-ZÀ-ỸĐ“"])/g, '$1\n')
            .split('\n')
            .map((l) => l.trim())
            .filter(Boolean);
          if (splitLines.length >= 2) {
            pass1.push({
              ...block,
              lines: splitLines,
            });
            changed = true;
            continue;
          }
        }
      }

      pass1.push({
        ...block,
        lines: cleanedLines,
      });
      continue;
    }

    pass1.push({ ...block });
  }

  // Track whether the psalm/canticle uses multi-line stanzas (vs. compact 1-line-per-stanza format)
  const hasOriginalMultiLineVerse = blocks.some(
    (b) =>
      b.type === 'verse' &&
      b.label !== 'PETITION' &&
      Array.isArray(b.lines) &&
      b.lines.filter((ln) => ln.trim().length > 0).length >= 2 &&
      !isRawPsalmMetadataVerseLines(b.lines)
  );

  // Pass 2: Merge remaining orphan 1-line `verse` fragments into adjacent poetic stanzas
  const working: StructuredLiturgyBlock[] = pass1.map((b) =>
    b.type === 'verse' && Array.isArray(b.lines) ? { ...b, lines: [...b.lines] } : { ...b }
  );
  const merged: StructuredLiturgyBlock[] = [];

  for (let i = 0; i < working.length; i += 1) {
    const cur = working[i];
    if (
      cur.type === 'verse' &&
      cur.label !== 'PETITION' &&
      Array.isArray(cur.lines) &&
      cur.lines.length === 1 &&
      !isRawPsalmMetadataVerseLines(cur.lines)
    ) {
      const line0 = cur.lines[0].trim();
      const prev = merged.length > 0 ? merged[merged.length - 1] : undefined;
      const canMergePrev = isMergeablePoeticVerse(prev);
      const next = i + 1 < working.length ? working[i + 1] : undefined;
      const canMergeNext = isMergeablePoeticVerse(next);

      // Responsorial canticle refrain (e.g. "R. Praise the Lord, all you nations." in 1 Tim 3:16)
      if (PSALM_RESP_REFRAIN_RE.test(line0)) {
        if (canMergePrev && prev) {
          prev.lines = [...prev.lines, line0];
          changed = true;
          continue;
        }
        merged.push({ type: 'rubric', text: line0 });
        changed = true;
        continue;
      }

      if (canMergePrev || canMergeNext) {
        const prevLastLine = canMergePrev && prev ? prev.lines[prev.lines.length - 1].trim() : '';
        const prevEndsSentence = !canMergePrev || PSALM_SENTENCE_END_PUNCT_RE.test(prevLastLine);
        const currStartsLower = /^\p{Ll}/u.test(line0);
        const currEndsSentence = PSALM_SENTENCE_END_PUNCT_RE.test(line0);
        const nextFirstLine = canMergeNext && next ? next.lines[0].trim() : '';

        // In compact 1-line-per-stanza canticles (no multi-line stanzas at all), keep complete
        // sentence-ending stanzas distinct instead of collapsing the entire canticle into 1 block.
        if (!hasOriginalMultiLineVerse && prevEndsSentence && !currStartsLower && currEndsSentence) {
          merged.push(cur);
          continue;
        }

        // If prev ends with ":" introducing the next stanza, and this uppercase non-terminal line
        // opens a lowercase continuation in `next` (e.g. Isaiah 45, Deut 32), attach to start of `next`.
        const isColonCoupletOpener =
          canMergePrev &&
          canMergeNext &&
          prevLastLine.endsWith(':') &&
          !currStartsLower &&
          !currEndsSentence &&
          /^\p{Ll}/u.test(nextFirstLine);

        if (isColonCoupletOpener && next) {
          next.lines = [line0, ...next.lines];
          changed = true;
          continue;
        }

        // Rule 1: If previous verse does NOT end with sentence punctuation OR orphan starts lowercase -> append to prev
        if (canMergePrev && prev && (!prevEndsSentence || currStartsLower)) {
          prev.lines = [...prev.lines, line0];
          changed = true;
          continue;
        }

        // Rule 2: Else if a following verse exists -> prepend to start of next
        if (canMergeNext && next) {
          next.lines = [line0, ...next.lines];
          changed = true;
          continue;
        }

        // Rule 3: Else (end of Psalm/Canticle) -> append to end of prev
        if (canMergePrev && prev) {
          prev.lines = [...prev.lines, line0];
          changed = true;
          continue;
        }
      }
    }

    merged.push(cur);
  }

  return { blocks: merged, changed };
}

/**
 * Normalizes Psalm and Canticle body blocks so that:
 * 1. Misclassified 1-line `verse` blocks (Psalm 119 Hebrew letter headings, Latin incipits,
 *    rubrics like `Melody:...` / `If this feast...` / `see p. ...`, and `Antiphon:` lines)
 *    are reclassified cleanly before stanza alternation.
 * 2. Trailing glued `"Glory..."` / `"Glory Be..."` placeholders at the end of a verse line
 *    are stripped cleanly (canonical Doxology is appended by `enrichPsalmCanticleClosingBlocks`).
 * 3. Flattened `paragraph` stanzas inside Canticles (or containing `*` / `†` pause markers)
 *    are promoted into uniform `verse` stanza blocks matching Psalms 1 & 2.
 * 4. Orphan 1-line `verse` fragments are merged into their proper adjacent stanza BEFORE
 *    assigning alternating `CHOIR_1` / `CHOIR_2` roles so no orphan line ever renders as a
 *    standalone shaded gray card.
 */
export function normalizePsalmAndCanticleStanzaBlocks(
  blocks: StructuredLiturgyBlock[],
  sectionTitle?: string
): StructuredLiturgyBlock[] {
  if (!sectionTitle || !isPsalmOrCanticleTitle(sectionTitle)) return blocks;
  if (isIntercessionsTitle(sectionTitle) || isResponsoryTitle(sectionTitle)) return blocks;
  if (GOSPEL_CANTICLE_ANTIPHON_SECTION_RE.test(sectionTitle.trim())) return blocks;

  const isCanticle = CANTICLE_SECTION_TITLE_RE.test(sectionTitle.trim());
  const isDan35788 = /(?:Đn|Dn)\s*3\s*,\s*57\s*[-–—]\s*88/i.test(sectionTitle.trim());
  const hasAnyVerse = blocks.some((b) => b.type === 'verse' && b.label !== 'PETITION');

  // Identify closing boundary (doxology or closing antiphon after body) so trailing Psalm Prayers stay paragraphs
  let closingBoundaryIdx = blocks.length;
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    if (b.type === 'doxology' || isDoxologyBlock(b)) {
      closingBoundaryIdx = i;
      break;
    }
    if (b.type === 'antiphon' && i > 0) {
      const hadBodyBefore = blocks
        .slice(0, i)
        .some((x) => (x.type === 'verse' && x.label !== 'PETITION') || (x.type === 'paragraph' && !x.label && (x.text?.length ?? 0) > 40));
      const hasBodyAfter = blocks
        .slice(i + 1)
        .some((x) => x.type === 'verse' && x.label !== 'PETITION');
      if (hadBodyBefore && !hasBodyAfter) {
        closingBoundaryIdx = i;
        break;
      }
    }
  }

  // Stage 1: Promote flattened Canticle body paragraphs into `verse` blocks (before orphan merge)
  const promoted: StructuredLiturgyBlock[] = [];
  let seenVerseBeforePromotion = false;
  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];
    if (block.type === 'verse' && block.label !== 'PETITION') {
      seenVerseBeforePromotion = true;
      promoted.push(block);
      continue;
    }
    if (
      block.type === 'paragraph' &&
      !block.label &&
      block.text &&
      i < closingBoundaryIdx
    ) {
      const txt = block.text.trim();
      const hasPauseMarker = /[*†]/.test(txt);
      const isShortRubric = txt.length < 40 && !hasPauseMarker && SHORT_SEASONAL_RUBRIC_RE.test(txt);
      const isSandwichedBetweenVerses =
        seenVerseBeforePromotion &&
        blocks.slice(i + 1, closingBoundaryIdx).some((b) => b.type === 'verse' && b.label !== 'PETITION');

      if (!isShortRubric && (hasPauseMarker || isSandwichedBetweenVerses || (isCanticle && !hasAnyVerse && txt.length >= 25))) {
        const cleanedText = txt.replace(TRAILING_GLORY_ELLIPSIS_RE, '').trim();
        const lines = cleanedText
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean);
        seenVerseBeforePromotion = true;
        promoted.push({
          type: 'verse',
          role: 'ALL',
          lines: lines.length > 0 ? lines : [cleanedText],
        });
        continue;
      }
    }
    promoted.push(block);
  }

  // Stage 2: Reclassify misclassified 1-line verse blocks, strip trailing "Glory...",
  // and merge orphan 1-line verse fragments BEFORE assigning CHOIR_1 / CHOIR_2.
  const { blocks: mergedBlocks, changed: didReclassifyOrMerge } =
    reclassifyAndMergeOrphanPsalmVerses(promoted);

  const hasDan35788Merged8Line =
    isDan35788 &&
    mergedBlocks.some((b) => {
      if (b.type !== 'verse' || b.label === 'PETITION') return false;
      const lines =
        b.lines && b.lines.length > 0
          ? b.lines
          : b.text
            ? b.text.split(/\r?\n/)
            : [];
      return lines.filter((ln) => ln.trim().length > 0).length === 8;
    });

  // Stage 3: Assign alternating CHOIR_1 / CHOIR_2 roles and clean stanza numbers
  const out: StructuredLiturgyBlock[] = [];
  let stanzaCounter = 0;
  let seenVerseInUnit = false;
  let renumberStanzasInUnit = hasDan35788Merged8Line || didReclassifyOrMerge;

  for (let i = 0; i < mergedBlocks.length; i++) {
    const block = mergedBlocks[i];

    // Reset stanza alternation per psalm division / sub-unit
    if (
      block.type === 'rubric' &&
      (block.label === 'HEADING' || block.label === 'ROMAN_DIVISION')
    ) {
      stanzaCounter = 0;
      seenVerseInUnit = false;
      renumberStanzasInUnit = hasDan35788Merged8Line || didReclassifyOrMerge;
      out.push(block);
      continue;
    }

    if (block.type === 'rubric' && block.label === 'PSALM_HEADER') {
      if (!seenVerseInUnit) {
        renumberStanzasInUnit = true;
      }
      out.push(block);
      continue;
    }

    if (block.type === 'antiphon') {
      if (seenVerseInUnit) {
        stanzaCounter = 0;
        seenVerseInUnit = false;
        renumberStanzasInUnit = hasDan35788Merged8Line || didReclassifyOrMerge;
      }
      out.push(block);
      continue;
    }

    if (block.type === 'verse' && block.label !== 'PETITION') {
      const rawLines =
        block.lines && block.lines.length > 0
          ? [...block.lines]
          : block.text
            ? block.text.split(/\r?\n/)
            : [];
      const cleanedLines = rawLines
        .map((ln) => ln.replace(TRAILING_GLORY_ELLIPSIS_RE, '').trimEnd())
        .filter((ln) => ln.trim().length > 0);

      // Defensive guard: if any Tc Đn 3,57-88.56 stanza slips in with 8 merged lines,
      // split it into two 4-line stanzas and re-alternate CHOIR_1 / CHOIR_2 cleanly.
      if (isDan35788 && cleanedLines.length === 8) {
        for (let offset = 0; offset < 8; offset += 4) {
          stanzaCounter += 1;
          seenVerseInUnit = true;
          out.push({
            ...block,
            role: stanzaCounter % 2 === 1 ? 'CHOIR_1' : 'CHOIR_2',
            stanza: stanzaCounter,
            lines: cleanedLines.slice(offset, offset + 4),
          });
        }
        continue;
      }

      stanzaCounter += 1;
      seenVerseInUnit = true;
      const role =
        !renumberStanzasInUnit && (block.role === 'CHOIR_1' || block.role === 'CHOIR_2')
          ? block.role
          : stanzaCounter % 2 === 1
            ? 'CHOIR_1'
            : 'CHOIR_2';

      out.push({
        ...block,
        role,
        stanza: renumberStanzasInUnit ? stanzaCounter : block.stanza ?? stanzaCounter,
        lines: cleanedLines.length > 0 ? cleanedLines : block.lines,
      });
      continue;
    }

    out.push(block);
  }

  return out;
}

/**
 * Normalizes structured liturgical blocks for display so that:
 * 1. Giáo đầu NEVER renders `ĐC:` on the same line as `Cộng đoàn:` (always splits to a new antiphon block).
 * 2. Every `ĐC:` / `ĐC 1:` label is formatted cleanly and marked for liturgical red display.
 * 3. Embedded liturgical headings like `Ca vịnh`, `Tv 23`, `TV 23`, `Tc ...` inside verse/paragraph
 *    blocks are extracted into red heading blocks (`type: 'rubric', label: 'HEADING'`).
 * 4. Lines after `Tv ...` / `Ca vịnh ...` and before `ĐC:` are marked as thin-italic `EPIGRAPH` quotes.
 * 5. Intercessions (`Lời cầu`) split into clean individual lines for invitation, response, and each petition.
 * 6. Poetic line breaks in `verse` blocks are strictly preserved.
 */
export interface NormalizeDisplayBlocksOptions {
  sundayCycle?: 'A' | 'B' | 'C';
  psalmMeta?: PsalmMetadataHeader;
  lang?: string;
}

const INLINE_PSALM_PRAYER_RUBRIC_RE = /^Psalm[- ]prayer\s*:\s*([\s\S]+)$/i;
const STANDALONE_PSALM_PRAYER_HEADING_RE = /^Psalm[- ]prayer\s*:?$/i;

export function normalizeDisplayBlocks(
  blocks: StructuredLiturgyBlock[],
  sectionTitle?: string,
  options?: NormalizeDisplayBlocksOptions
): StructuredLiturgyBlock[] {
  const result: StructuredLiturgyBlock[] = [];

  const pushRomanDivisionIfNotDup = (roman: string) => {
    const prev = result[result.length - 1];
    if (prev && prev.type === 'rubric' && prev.label === 'ROMAN_DIVISION' && prev.text === roman) {
      return;
    }
    result.push({ type: 'rubric', label: 'ROMAN_DIVISION', text: roman });
  };

  for (let blockIdx = 0; blockIdx < blocks.length; blockIdx++) {
    const block = blocks[blockIdx];
    if (block.html) {
      result.push(block);
      continue;
    }

    // Explicitly sanitize PSALM_PRAYER blocks: drop empty/whitespace-only, trim non-empty
    if (block.label === 'PSALM_PRAYER') {
      const cleanedPrayer = (block.text ?? '').replace(/\s*\r?\n\s*/g, ' ').trim();
      if (cleanedPrayer) {
        result.push({
          ...block,
          type: 'paragraph',
          label: 'PSALM_PRAYER',
          text: cleanedPrayer,
        });
      }
      continue;
    }

    if (block.type === 'antiphon') {
      const parsed = parseRomanDivisionFromAntiphon(block.label, block.text);
      if (parsed.romanNumeral) {
        pushRomanDivisionIfNotDup(parsed.romanNumeral);
      }
      result.push({
        ...block,
        label: parsed.antiphonLabel,
        text: parsed.antiphonText,
      });
      continue;
    }

    if (block.type === 'rubric') {
      const trimmedRubric = (block.text ?? '').trim();

      // 1) Inline rubric: "Psalm Prayer: ..." / "Psalm-prayer: ..."
      const inlinePsalmPrayerMatch = trimmedRubric.match(INLINE_PSALM_PRAYER_RUBRIC_RE);
      if (inlinePsalmPrayerMatch) {
        const prayerText = inlinePsalmPrayerMatch[1].replace(/\s*\r?\n\s*/g, ' ').trim();
        if (prayerText) {
          result.push({
            type: 'paragraph',
            label: 'PSALM_PRAYER',
            text: prayerText,
          });
        }
        continue;
      }

      // 2) Two-block rubric: standalone "Psalm-prayer" / "Psalm Prayer:" + following paragraph OR verse
      if (STANDALONE_PSALM_PRAYER_HEADING_RE.test(trimmedRubric)) {
        const nextBlock = blocks[blockIdx + 1];
        if (nextBlock && (nextBlock.type === 'paragraph' || nextBlock.type === 'verse')) {
          const rawNextText =
            nextBlock.type === 'verse'
              ? nextBlock.lines && nextBlock.lines.length > 0
                ? nextBlock.lines.join(' ')
                : nextBlock.text ?? ''
              : nextBlock.text ?? '';
          const prayerText = rawNextText.replace(/\s*\r?\n\s*/g, ' ').trim();
          blockIdx += 1;
          if (prayerText) {
            result.push({
              type: 'paragraph',
              label: 'PSALM_PRAYER',
              text: prayerText,
            });
          }
        }
        continue;
      }

      const standaloneRoman =
        block.label === 'ROMAN_DIVISION' || block.label === 'HEADING' || !block.label
          ? extractStandaloneRomanDivision(block.text)
          : null;
      if (standaloneRoman) {
        pushRomanDivisionIfNotDup(standaloneRoman);
        continue;
      }
    }

    if (block.type === 'response') {
      const rawLeader = (block.leader ?? '').trim();
      const rawPeople = (block.people ?? '').trim();

      const leaderSplit = extractParentheticalRubricNotes(rawLeader);
      const peopleSplit = extractParentheticalRubricNotes(rawPeople);
      const leader = leaderSplit.spoken;
      const people = peopleSplit.spoken;
      const extractedNotes = [...leaderSplit.notes, ...peopleSplit.notes];

      const pushExtractedNotes = () => {
        for (const note of extractedNotes) {
          result.push({ type: 'rubric', label: 'NOTE', text: note });
        }
      };

      const peopleAnt = people ? splitEmbeddedAntiphon(people) : null;
      if (peopleAnt) {
        if (leader || peopleAnt.before) {
          result.push({
            ...block,
            leader: leader || undefined,
            people: peopleAnt.before ? splitResponsePeopleLines(peopleAnt.before) : undefined,
          });
        }
        pushExtractedNotes();
        if (peopleAnt.romanNumeral) {
          pushRomanDivisionIfNotDup(peopleAnt.romanNumeral);
        }
        result.push({
          type: 'antiphon',
          label: peopleAnt.antiphonLabel,
          text: peopleAnt.antiphonText,
        });
        continue;
      }

      const leaderAnt = !people && leader ? splitEmbeddedAntiphon(leader) : null;
      if (leaderAnt) {
        if (leaderAnt.before) {
          result.push({
            ...block,
            leader: leaderAnt.before,
          });
        }
        pushExtractedNotes();
        if (leaderAnt.romanNumeral) {
          pushRomanDivisionIfNotDup(leaderAnt.romanNumeral);
        }
        result.push({
          type: 'antiphon',
          label: leaderAnt.antiphonLabel,
          text: leaderAnt.antiphonText,
        });
        continue;
      }

      result.push({
        ...block,
        leader: leader || undefined,
        people: people ? splitResponsePeopleLines(people) : undefined,
      });
      pushExtractedNotes();
      continue;
    }

    if (block.type === 'verse') {
      const rawLines =
        block.lines && block.lines.length > 0
          ? block.lines.flatMap((ln) => ln.split(/\r?\n/))
          : (block.text ?? '').split(/\r?\n/);

      // Check for trailing parenthetical rubric note split across last 1-2 lines
      // (e.g. "(Có thể thay thế thánh thi bằng một bài hát thích" / "hợp)")
      const trailingNotes: string[] = [];
      while (rawLines.length > 0) {
        const last = rawLines[rawLines.length - 1].trim();
        const prev = rawLines.length >= 2 ? rawLines[rawLines.length - 2].trim() : '';
        if (last.startsWith('(') && last.endsWith(')') && PARENTHETICAL_RUBRIC_KEYWORDS_RE.test(last)) {
          trailingNotes.unshift(last);
          rawLines.pop();
          continue;
        }
        if (
          prev.startsWith('(') &&
          !prev.endsWith(')') &&
          last.endsWith(')') &&
          PARENTHETICAL_RUBRIC_KEYWORDS_RE.test(`${prev} ${last}`)
        ) {
          trailingNotes.unshift(`${prev} ${last}`.replace(/\s+/g, ' '));
          rawLines.pop();
          rawLines.pop();
          continue;
        }
        break;
      }

      let pendingLines: string[] = [];
      let pendingAntiphon: { label: string; parts: string[] } | null = null;

      const flushVerse = () => {
        if (pendingLines.length > 0) {
          result.push({
            ...block,
            lines: pendingLines,
          });
          pendingLines = [];
        }
      };

      const flushAntiphon = () => {
        if (pendingAntiphon) {
          result.push({
            type: 'antiphon',
            label: pendingAntiphon.label,
            text: pendingAntiphon.parts.join(' ').trim(),
          });
          pendingAntiphon = null;
        }
      };

      const isHymnSection = Boolean(sectionTitle && HYMN_SECTION_TITLE_RE.test(sectionTitle.trim()));

      for (const rawLine of rawLines) {
        const ln = normalizeLiturgicalHeadingText(rawLine);
        if (!ln) continue;

        const standaloneRoman = !isHymnSection ? extractStandaloneRomanDivision(ln) : null;
        if (standaloneRoman) {
          flushVerse();
          flushAntiphon();
          pushRomanDivisionIfNotDup(standaloneRoman);
          continue;
        }

        const isHeadingLine = isHymnSection
          ? HYMN_INTERNAL_HEADING_RE.test(ln)
          : isLiturgicalRedHeading(ln);
        if (isHeadingLine) {
          flushVerse();
          flushAntiphon();
          result.push({ type: 'rubric', label: 'HEADING', text: ln });
          continue;
        }

        if (isHymnSection && /^Melody\s*:/i.test(ln)) {
          flushVerse();
          flushAntiphon();
          result.push({ type: 'rubric', text: ln });
          continue;
        }

        const antMatch = ln.match(ANTIPHON_LINE_RE);
        if (antMatch && antMatch[3].trim()) {
          flushVerse();
          flushAntiphon();
          const roman = extractStandaloneRomanDivision(antMatch[1]);
          if (roman) {
            pushRomanDivisionIfNotDup(roman);
          }
          const prefix = !roman && antMatch[1] ? `${antMatch[1]} ` : '';
          pendingAntiphon = {
            label: formatAntiphonLabel(`${prefix}${antMatch[2]}`),
            parts: [antMatch[3].trim()],
          };
          continue;
        }

        // Recover PDF drop-cap OCR artifact where leading "Đ" of "ĐC:" was stripped (e.g. "C: Lạy Thiên Chúa...")
        // OR numbered seasonal antiphons ("1 Xi-on là thành trì...", "2 Đến cả đi...", "3 Này Chúa chúng ta...")
        // where KPV PDF omitted the red "ĐC" prefix before 1 / 2 / 3.
        if (
          isPsalmOrCanticleTitle(sectionTitle) &&
          pendingLines.length === 0 &&
          !pendingAntiphon &&
          result.every((b) => b.type !== 'antiphon')
        ) {
          const droppedCapMatch = ln.match(/^C:\s+(.+)$/);
          if (droppedCapMatch && droppedCapMatch[1].trim()) {
            pendingAntiphon = {
              label: 'ĐC:',
              parts: [droppedCapMatch[1].trim()],
            };
            continue;
          }

          const hasLaterVerse = blocks.slice(blockIdx + 1).some((b) => b.type === 'verse');
          const priorVerseCount = result.filter((b) => b.type === 'verse').length;
          const numberedAntMatch =
            hasLaterVerse && priorVerseCount <= 1
              ? ln.match(/^([1-3])(?:\.)?\s+([A-ZÀ-ỸĐ].+)$/)
              : null;
          if (numberedAntMatch && numberedAntMatch[2].trim()) {
            pendingAntiphon = {
              label: `ĐC ${numberedAntMatch[1]}:`,
              parts: [numberedAntMatch[2].trim()],
            };
            continue;
          }
        }

        if (pendingAntiphon) {
          pendingAntiphon.parts.push(ln);
          continue;
        }

        pendingLines.push(rawLine.trim());
      }

      flushVerse();
      if (pendingAntiphon) {
        // Rejoin hyphenated PDF line wraps like "Ha- / lê-lui-a" cleanly
        const joinedAnt = pendingAntiphon.parts
          .join(' ')
          .replace(/-\s+(?=[a-zà-ỹđ])/gi, '-')
          .replace(/\s{2,}/g, ' ')
          .trim();
        result.push({
          type: 'antiphon',
          label: pendingAntiphon.label,
          text: joinedAnt,
        });
        pendingAntiphon = null;
      }
      for (const note of trailingNotes) {
        result.push({ type: 'rubric', label: 'NOTE', text: note });
      }
      continue;
    }

    if (block.type === 'paragraph') {
      const txt = (block.text ?? '').trim();
      if (!txt) continue;
      if (block.label) {
        result.push(block);
      } else {
        const { spoken, notes } = extractParentheticalRubricNotes(txt);
        if (spoken) {
          result.push(...expandParagraphText(spoken));
        }
        for (const note of notes) {
          result.push({ type: 'rubric', label: 'NOTE', text: note });
        }
      }
      continue;
    }

    result.push(block);
  }

  // Post-pass 1: Mark pre-ĐC psalm subtitles / Scripture quotes as thin-italic EPIGRAPH blocks
  const withEpigraphs = markPreAntiphonEpigraphs(result, isPsalmOrCanticleTitle(sectionTitle));

  // Post-pass 2: Split Intercessions ("Lời cầu") into clean individual lines
  if (isIntercessionsTitle(sectionTitle)) {
    return formatIntercessionsBlocks(withEpigraphs);
  }

  // Post-pass 3: Split & expand Short Responsory ("Xướng đáp") turns cleanly onto distinct lines
  if (isResponsoryTitle(sectionTitle)) {
    return formatResponsoryBlocks(withEpigraphs, options?.lang);
  }

  // Post-pass 4: Normalize Gospel Canticle (Benedictus / Magnificat / Nunc Dimittis)
  // opening antiphons into clean styled `antiphon` blocks with weekday numbers (1.-7. / 1--7-) stripped.
  const afterGospelAntiphons =
    sectionTitle && GOSPEL_CANTICLE_BODY_RE.test(sectionTitle.trim())
      ? normalizeGospelCanticleAntiphonBlocks(withEpigraphs, sectionTitle, options?.sundayCycle)
      : withEpigraphs;

  // Post-pass 5: Extract structured Psalm Metadata Headers (psalmTitle / psalmSubtitle / psalmEpigraph)
  // below opening Ant./ĐC: boxes so title/subtitle/epigraph lines never render as plain black verses.
  const withPsalmHeaders = extractPsalmMetadataHeaders(
    afterGospelAntiphons,
    sectionTitle,
    options?.psalmMeta
  );

  // Post-pass 6: Ensure uniform Psalm & Canticle stanza blocks (alternating choir roles + no flattened Canticle paragraphs)
  const finalBlocks = normalizePsalmAndCanticleStanzaBlocks(withPsalmHeaders, sectionTitle);
  return finalBlocks.filter((b) => !(b.label === 'PSALM_PRAYER' && !b.text?.trim()));
}

export interface AntiphonRef {
  label?: string;
  text: string;
}

const CANONICAL_DOXOLOGY_LINES_BY_LANG: Record<string, string[]> = {
  vi: [
    'Vinh danh Chúa Cha và Chúa Con,',
    'cùng vinh danh Thánh Thần Thiên Chúa,',
    '',
    'tự muôn đời và chính hiện nay',
    'luôn mãi đến thiên thu vạn đại. A-men.',
  ],
  en: [
    'Glory to the Father, and to the Son,',
    'and to the Holy Spirit:',
    '',
    'as it was in the beginning, is now,',
    'and will be for ever. Amen.',
  ],
  fr: [
    'Gloire au Père, et au Fils, et au Saint-Esprit,',
    '',
    'pour les siècles des siècles. Amen.',
  ],
  es: [
    'Gloria al Padre, y al Hijo,',
    'y al Espíritu Santo.',
    '',
    'Como era en el principio, ahora y siempre,',
    'por los siglos de los siglos. Amén.',
  ],
  it: [
    'Gloria al Padre e al Figlio',
    'e allo Spirito Santo.',
    '',
    'Come era nel principio, e ora e sempre,',
    'nei secoli dei secoli. Amen.',
  ],
  la: [
    'Glória Patri, et Fílio,',
    'et Spirítui Sancto.',
    '',
    'Sicut erat in princípio, et nunc, et semper,',
    'et in sǽcula sæculórum. Amen.',
  ],
};

/**
 * Returns the canonical 2-stanza liturgical Doxology ("Sáng Danh") lines for a given language,
 * using an empty string '' as the poetic stanza separator.
 */
export function getCanonicalDoxologyLines(lang?: string): string[] {
  const key = (lang ?? 'vi').toLowerCase().slice(0, 2);
  return [...(CANONICAL_DOXOLOGY_LINES_BY_LANG[key] ?? CANONICAL_DOXOLOGY_LINES_BY_LANG.vi)];
}

/**
 * Creates a canonical structured Doxology ("Sáng Danh") block.
 */
export function createCanonicalDoxologyBlock(lang?: string): StructuredLiturgyBlock {
  const lines = getCanonicalDoxologyLines(lang);
  return {
    type: 'doxology',
    role: 'ALL',
    label: 'DOXOLOGY',
    lines,
    text: lines.join('\n'),
  };
}

const NON_PSALM_CLOSURE_TITLE_RE =
  /^(?:Giáo\s+đầu|Invitatory(?!\s*(?:Psalm\b|[·•:\-–—]\s*(?:Ps(?:alm|aume)?|Salmo|T[Vv]|Thánh\s+vịnh)))|Introduction|Introducción|Introduzione|Invitatoire|Invitatorio|Opening|Mở\s+đầu|Thánh\s+[Tt]hi|Hymn|Hymne|Himno|Inno|Te\s+Deum|Lời\s+Chúa|Bài\s+đọc|Reading|Short\s+Reading|Lecture|Lectura|Lettura|Xướng\s+đáp|Short\s+Responsory|Responsory|Répons|Responsorio|Lời\s+cầu|Intercessions|Prière\s+d['’]intercession|Preces|Intercessioni|Lời\s+nguyện|Prayer|Collect|Oraison|Oración|Orazione|Kết\s+thúc|Conclusion|Ca\s+vãn|Salve\s+Regina|Alma\s+Redemptoris|Ave\s+Regina|Regina\s+Caeli|Điệp\s+ca\s+Thánh\s+ca\s+Tin\s+Mừng|Xét\s+mình|Giờ\s+Kinh)\b/i;

const BARE_TC_TIN_MUNG_ANTIPHON_RE =
  /^Tc\s+Tin\s+Mừng(?:\s+ĐC\b.*|\s*$)/i;

const NON_PSALM_CONTAINS_RE =
  /\b(?:Te\s+Deum|Ca\s+vãn|Salve\s+Regina|Alma\s+Redemptoris|Ave\s+Regina|Regina\s+Caeli)\b|&\s*(?:Lời\s+Nguyện|Prayer|Oraison)\b/i;

const PSALM_OR_CANTICLE_CLOSURE_TITLE_RE =
  /(?:^|\b)(?:Ca\s+[Vv][iị]nh|Psalmody|Psalmodie|Salmodia|T[Vv]\s*\d+|Thánh\s+[Vv]ịnh\s*(?:\d+|Giáo\s+đầu)|Tc\s+(?:Tin\s+Mừng|[A-ZĐÀ-Ỹ0-9][\wÀ-ỹĐđ]*)|Thánh\s+ca|Ps(?:alm|aume)?\s*(?:\d+|invitatoire)|Salmo\s*(?:\d+|invitatorio)|Canticle|Cantique|C[áa]ntico|Benedictus|Magnificat|Nunc\s+[Dd]imittis|Chúc\s+tụng\s+Đức\s+Chúa|Linh\s+hồn\s+tôi\s+ngợi\s+khen|Muôn\s+lạy\s+Chúa)(?:\b|$)/i;

const PSALM_OR_CANTICLE_CITATION_RE =
  /^(?:T[Vv]\s*\d+|Thánh\s+[Vv]ịnh\s*\d+|Ps(?:alm)?\s*\d+|Đn\s*3\s*[,.:]\s*57|Dn\s*3\s*[,.:]\s*57|Lc\s*1\s*[,.:]\s*(?:46|68)|Lc\s*2\s*[,.:]\s*29|(?:Ep|Kh|Pl|Cl|Is|Tb|Xh|Gr|Ed|Kb|Gđt|Kn|Hc|Đnl|1\s*Sm|1\s*Sb|1\s*Pr|1\s*Tm)\s+\d+)/i;

const DANIEL_THREE_YOUNG_MEN_REF_RE =
  /(?:Đn|Dn|Dan(?:iel)?)\s*3\s*[,.:]\s*57\s*[-–—]\s*88|Thánh\s+ca\s+Ba\s+Thanh\s+Niên/i;

const DANIEL_THREE_YOUNG_MEN_TEXT_RE =
  /Chúc\s+tụng\s+Chúa\s+đi,\s*(?:mọi|toàn\s+thể)\s+công\s+trình\s+của\s+Chúa|Nào\s+chúc\s+tụng\s+Chúa\s+Cha,?\s*Chúa\s+Con,?\s*và\s+Chúa\s+Thánh\s+Thần|Bless\s+the\s+Lord,\s+all\s+you\s+works\s+of\s+the\s+Lord|Let\s+us\s+bless\s+the\s+Father,?\s*and\s+the\s+Son,?\s*and\s+the\s+Holy\s+Spirit|Toutes\s+les\s+œuvres\s+du\s+Seigneur,\s*bénissez\s+le\s+Seigneur|Criaturas\s+todas\s+del\s+Señor,\s*bendecid\s+al\s+Señor|Opere\s+tutte\s+del\s+Signore,\s*benedite\s+il\s+Signore/i;

const DOXOLOGY_TEXT_RE =
  /(?:Vinh\s+danh\s+Chúa\s+Cha|Sáng\s+danh\s+Đức\s+Chúa\s+Cha|Glory\s+(?:be\s+)?to\s+the\s+Father|Gloire\s+au\s+Père|Gloria\s+al\s+Padre|Glória\s+Patri)/i;

const INVITATORY_PSALM_CLOSURE_RE =
  /(?:^|\b)(?:T[Vv]|Thánh\s+[Vv]ịnh|Ps(?:alm|aume)?|Salmo)\s*(?:94|95|99|100|66|67|23|24)\b|Thánh\s+vịnh\s+giáo\s+đầu|Invitatory\s+Psalm|Psaume\s+invitatoire|Salmo\s+invitatorio/i;

const GIAO_DAU_SECTION_RE =
  /^(?:Giáo\s+đầu|Invitatory|Introduction|Invitatoire|Invitatorio|Introducción|Introduzione|Opening)\b/i;

const GOSPEL_CANTICLE_BODY_RE =
  /(?:Thánh\s+ca\s+Tin\s+Mừng|Tc\s+Tin\s+Mừng|Benedictus|Magnificat|Nunc\s+[Dd]imittis|Chúc\s+tụng\s+Đức\s+Chúa|Linh\s+hồn\s+tôi\s+ngợi\s+khen|Muôn\s+lạy\s+Chúa)/i;

const GOSPEL_CANTICLE_ANTIPHON_SECTION_RE =
  /^(?:Điệp\s+ca\s+Thánh\s+ca\s+Tin\s+Mừng|Tc\s+Tin\s+Mừng|Điệp\s+ca\s+(?:Benedictus|Magnificat|Nunc\s+Dimittis)|Gospel\s+Canticle\s+Antiphon)/i;

const PAGE_REFERENCE_PLACEHOLDER_RE = /^[\d\s\-–—.,/]+$/;

function blockPlainText(block: StructuredLiturgyBlock): string {
  if (block.lines && block.lines.length > 0) {
    return block.lines.join(' ').trim();
  }
  return (block.text ?? '').trim();
}

/**
 * Returns true if the unit represents the Canticle of the Three Young Men (Daniel 3:57-88.56),
 * which liturgically omits the Doxology ("Sáng Danh") because the canticle itself concludes with
 * a Trinitarian blessing. Note: Daniel 3:52-57 (Tuesday Week 1) is NOT excluded and retains Sáng Danh.
 */
export function isDanielThreeYoungMenCanticle(
  sectionTitle?: string,
  sectionCitation?: string,
  blocks?: StructuredLiturgyBlock[]
): boolean {
  if (sectionTitle && DANIEL_THREE_YOUNG_MEN_REF_RE.test(sectionTitle)) {
    return true;
  }
  if (sectionCitation && DANIEL_THREE_YOUNG_MEN_REF_RE.test(sectionCitation)) {
    return true;
  }
  if (blocks && blocks.length > 0) {
    for (const block of blocks) {
      const txt = blockPlainText(block);
      if (!txt) continue;
      if (DANIEL_THREE_YOUNG_MEN_REF_RE.test(txt) || DANIEL_THREE_YOUNG_MEN_TEXT_RE.test(txt)) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Returns true if a block is already a Doxology ("Sáng Danh" / "Vinh danh Chúa Cha...").
 */
export function isDoxologyBlock(block: StructuredLiturgyBlock): boolean {
  if (block.type === 'doxology') return true;
  if (block.type === 'response') {
    const combined = `${block.leader ?? ''} ${block.people ?? ''}`.trim();
    return combined.length > 0 && combined.length <= 260 && DOXOLOGY_TEXT_RE.test(combined);
  }
  if (block.type !== 'verse' && block.type !== 'paragraph') return false;
  const txt = blockPlainText(block);
  if (!txt || txt.length > 260) return false;
  return DOXOLOGY_TEXT_RE.test(txt);
}

function isSpokenPsalmBodyBlock(block: StructuredLiturgyBlock): boolean {
  if (block.label === 'PSALM_PRAYER') {
    return false;
  }
  if (block.type === 'verse') {
    return block.label !== 'PETITION';
  }
  if (block.type === 'paragraph') {
    const txt = (block.text ?? '').trim();
    if (!txt || txt.length < 20) return false;
    if (PAGE_REFERENCE_PLACEHOLDER_RE.test(txt)) return false;
    return true;
  }
  return false;
}

/**
 * Returns true if a section or sub-unit represents a Psalm, Old/New Testament Canticle,
 * Invitatory Psalm, or Gospel Canticle that should close with Doxology + Repeated Antiphon.
 */
export function isPsalmOrCanticleUnitForClosure(
  unitTitle?: string,
  sectionCitation?: string,
  unitBlocks?: StructuredLiturgyBlock[]
): boolean {
  const title = (unitTitle ?? '').trim();
  if (
    title &&
    (NON_PSALM_CLOSURE_TITLE_RE.test(title) ||
      NON_PSALM_CONTAINS_RE.test(title) ||
      BARE_TC_TIN_MUNG_ANTIPHON_RE.test(title))
  ) {
    return false;
  }

  const blocks = unitBlocks ?? [];
  const hasVerseBlocks = blocks.some((b) => b.type === 'verse' && b.label !== 'PETITION');
  const hasSpokenBody = hasVerseBlocks || blocks.some((b) => isSpokenPsalmBodyBlock(b));
  if (!hasSpokenBody) {
    return false;
  }

  // Defense-in-depth: a bare "Ca vịnh" section with only 1-2 short antiphon blocks (no real psalm verses)
  // must NEVER receive a Doxology as if it were an independent psalm.
  if (/^Ca\s+[Vv][iị]nh$/i.test(title)) {
    const firstAntIdx = blocks.findIndex((b) => b.type === 'antiphon');
    const bodyAfterAnt =
      firstAntIdx >= 0
        ? blocks.slice(firstAntIdx + 1).some((b) => isSpokenPsalmBodyBlock(b))
        : false;
    const totalSpokenBlocks = blocks.filter((b) => isSpokenPsalmBodyBlock(b)).length;
    if (firstAntIdx >= 0 && !bodyAfterAnt) {
      return false;
    }
    if (totalSpokenBlocks <= 1 && blocks.length <= 2) {
      const onlyText = blockPlainText(blocks[0] ?? { type: 'paragraph' });
      if (/^(?:ĐC\b|[1-3](?:\.)?\s+[A-ZÀ-ỸĐ“"'])/.test(onlyText) || onlyText.length < 220) {
        return false;
      }
    }
  }

  const matchesTitle = Boolean(title && PSALM_OR_CANTICLE_CLOSURE_TITLE_RE.test(title));
  const matchesCitation = Boolean(
    sectionCitation && PSALM_OR_CANTICLE_CITATION_RE.test(sectionCitation.trim())
  );
  const hasInlineCanticleRubric = blocks.some(
    (b) =>
      b.type === 'rubric' &&
      /\b(?:Benedictus|Magnificat|Nunc\s+[Dd]imittis)\b/i.test(blockPlainText(b))
  );

  if (!matchesTitle && !matchesCitation && !hasInlineCanticleRubric) {
    return false;
  }

  // Require real verse blocks unless the title explicitly names a Psalm/Canticle
  if (!hasVerseBlocks && !matchesTitle) {
    return false;
  }

  return true;
}

/**
 * Parses Sunday cycle (A / B / C) antiphons from multi-cycle seasonal "Tc Tin Mừng" text lines.
 */
function extractAllSeasonalCycleAntiphons(
  lines: string[]
): Array<{ cycle: 'A' | 'B' | 'C'; label: string; text: string }> {
  const byCycle: Record<string, string[]> = {};
  let active: 'A' | 'B' | 'C' | null = null;
  for (const raw of lines) {
    const ln = raw.trim();
    if (!ln) continue;
    // Standalone marker line ("A.", "B.", "C.", "Năm A", "A-")
    const markerOnly = ln.match(/^(?:Năm\s+)?([ABC])\s*[:.\-–]?\s*$/i);
    if (markerOnly) {
      active = markerOnly[1].toUpperCase() as 'A' | 'B' | 'C';
      if (!byCycle[active]) byCycle[active] = [];
      continue;
    }
    const m = ln.match(/^(?:Năm\s+)?([ABC])(?:\s*[:.\-–]\s*(?:ĐC\s*:?\s*)?|\s+)(.+)$/i);
    if (m && /^[A-ZÀ-ỸĐ“"'–—-]/.test(m[2].trim())) {
      active = m[1].toUpperCase() as 'A' | 'B' | 'C';
      byCycle[active] = [m[2].trim()];
      continue;
    }
    if (active) {
      byCycle[active].push(ln);
    }
  }
  const order: Array<'A' | 'B' | 'C'> = ['A', 'B', 'C'];
  const out: Array<{ cycle: 'A' | 'B' | 'C'; label: string; text: string }> = [];
  for (const cycle of order) {
    if (!byCycle[cycle] || byCycle[cycle].length === 0) continue;
    const text = cleanGospelCanticleAntiphonText(byCycle[cycle].join(' '));
    if (!text) continue;
    out.push({ cycle, label: `ĐC (Năm ${cycle}):`, text });
  }
  return out;
}

/**
 * Extracts a single Sunday cycle (A / B / C) antiphon from multi-cycle seasonal "Tc Tin Mừng" text blocks.
 */
function extractSeasonalCycleAntiphon(
  lines: string[],
  sundayCycle?: 'A' | 'B' | 'C'
): AntiphonRef | null {
  const all = extractAllSeasonalCycleAntiphons(lines);
  if (all.length === 0) return null;
  const matched = sundayCycle ? all.find((c) => c.cycle === sundayCycle) : undefined;
  if (matched) {
    return { label: matched.label, text: matched.text };
  }
  return { label: 'ĐC:', text: all[0].text };
}

/**
 * Normalizes opening antiphon blocks inside Gospel Canticle sections (`Tc Tin Mừng`,
 * `Benedictus`, `Magnificat`, `Nunc Dimittis`):
 * - Cleans weekday numbering prefixes (`1.`..`7.`, `1-`..`7-`, `2- ĐC:`) on existing `antiphon` blocks.
 * - Filters multi-cycle A / B / C antiphon sequences (e.g. paragraph "A." + antiphon + "B." + antiphon)
 *   to the active `sundayCycle` when present.
 * - Promotes bare `verse` / `paragraph` opening antiphons in `Tc Tin Mừng` sections into real
 *   `type: 'antiphon'` blocks so they render in the exact same styled `AntiphonBox` as the closing ĐC:.
 */
function normalizeGospelCanticleAntiphonBlocks(
  blocks: StructuredLiturgyBlock[],
  sectionTitle: string,
  sundayCycle?: 'A' | 'B' | 'C'
): StructuredLiturgyBlock[] {
  if (!blocks || blocks.length === 0) return blocks;

  const hasExistingAntiphon = blocks.some(
    (b) => b.type === 'antiphon' && Boolean(b.text && b.text.trim())
  );
  const joinedAllText = blocks.map((b) => blockPlainText(b)).join('\n');
  const containsCanticleBody = GOSPEL_CANTICLE_FULL_BODY_TEXT_RE.test(joinedAllText);

  // Check if a dedicated Gospel Canticle antiphon section contains multi-cycle A/B/C antiphon blocks
  // (e.g., Holy Family / Easter III–VI where KPV PDF splits into `[paragraph "A."] [antiphon "..."] [paragraph "B."] [antiphon "..."]`).
  if (
    hasExistingAntiphon &&
    !containsCanticleBody &&
    GOSPEL_CANTICLE_ANTIPHON_SECTION_RE.test(sectionTitle.trim())
  ) {
    const cycleLines: string[] = [];
    for (const b of blocks) {
      const txt = blockPlainText(b).trim();
      if (!txt) continue;
      // Split trailing inline marker like "... Halêluia. B." onto separate line (only after sentence punctuation)
      const splitTrailing = txt.replace(/([.!?"”])\s+([BC])\.\s*$/, '$1\n$2.');
      cycleLines.push(...splitTrailing.split(/\r?\n/));
    }
    const parsedMultiCycle = extractAllSeasonalCycleAntiphons(cycleLines);
    if (parsedMultiCycle.length >= 2) {
      if (sundayCycle) {
        const matched = parsedMultiCycle.find((c) => c.cycle === sundayCycle);
        if (matched) {
          return [
            {
              type: 'antiphon',
              role: 'ALL',
              label: matched.label,
              text: matched.text,
            },
          ];
        }
      }
      return parsedMultiCycle.map((c) => ({
        type: 'antiphon',
        role: 'ALL',
        label: c.label,
        text: c.text,
      }));
    }
  }

  // If the section already contains typed antiphon blocks OR contains the full canticle verses,
  // simply sanitize any existing `antiphon` block's label and text without altering canticle verses.
  if (hasExistingAntiphon || containsCanticleBody) {
    return blocks.map((b) => {
      if (b.type !== 'antiphon' || !b.text) return b;
      return {
        ...b,
        label: cleanGospelCanticleAntiphonLabel(b.label),
        text: cleanGospelCanticleAntiphonText(b.text),
      };
    });
  }

  // Only promote bare verse/paragraph blocks in dedicated Gospel Canticle antiphon sections
  // (e.g. "Tc Tin Mừng", "Tc Tin Mừng ĐC", "Tc Tin Mừng ĐC thay đổi mỗi ngày.", "Điệp ca Thánh ca Tin Mừng").
  if (!GOSPEL_CANTICLE_ANTIPHON_SECTION_RE.test(sectionTitle.trim())) {
    return blocks;
  }

  const allLines: string[] = [];
  for (const b of blocks) {
    if (b.type !== 'verse' && b.type !== 'paragraph') continue;
    if (b.lines && b.lines.length > 0) {
      allLines.push(...b.lines);
    } else if (b.text) {
      allLines.push(...b.text.split(/\r?\n/));
    }
  }

  const cleanLines = allLines
    .map((l) => l.trim())
    .filter((l) => Boolean(l) && !PAGE_REFERENCE_PLACEHOLDER_RE.test(l));

  if (cleanLines.length === 0) return blocks;

  // Guard against mislabeled intercession sections (e.g. "Lời cầu thay đổi mỗi ngày.")
  if (/^Lời\s+cầu\b/i.test(cleanLines[0])) {
    return blocks;
  }

  // Check multi-cycle Sunday A / B / C antiphons
  const cycleAntiphons = extractAllSeasonalCycleAntiphons(cleanLines);
  if (cycleAntiphons.length > 0) {
    if (sundayCycle) {
      const matched = cycleAntiphons.find((c) => c.cycle === sundayCycle);
      if (matched) {
        return [
          {
            type: 'antiphon',
            role: 'ALL',
            label: matched.label,
            text: matched.text,
          },
        ];
      }
    }
    return cycleAntiphons.map((c) => ({
      type: 'antiphon',
      role: 'ALL',
      label: c.label,
      text: c.text,
    }));
  }

  const cleanedText = cleanGospelCanticleAntiphonText(cleanLines.join(' '));
  if (!cleanedText || PAGE_REFERENCE_PLACEHOLDER_RE.test(cleanedText)) {
    return blocks;
  }

  return [
    {
      type: 'antiphon',
      role: 'ALL',
      label: 'ĐC:',
      text: cleanedText,
    },
  ];
}

/**
 * Extracts the opening antiphon from a section's blocks (after display normalization).
 * When `allowFallbackText` is true (used for dedicated Gospel Canticle Antiphon sections
 * like "Tc Tin Mừng" in seasonal KPV files where the antiphon is stored as a bare verse/paragraph),
 * also extracts clean text or A/B/C cycle antiphons.
 */
export function extractOpeningAntiphonFromBlocks(
  blocks: StructuredLiturgyBlock[],
  sectionTitle?: string,
  options?: { allowFallbackText?: boolean; sundayCycle?: 'A' | 'B' | 'C' }
): AntiphonRef | null {
  if (!blocks || blocks.length === 0) return null;
  const normalized = normalizeDisplayBlocks(blocks, sectionTitle, {
    sundayCycle: options?.sundayCycle,
  });
  for (const block of normalized) {
    if (block.type === 'antiphon' && block.text && block.text.trim().length > 0) {
      return {
        label: cleanGospelCanticleAntiphonLabel(block.label || 'ĐC'),
        text: cleanGospelCanticleAntiphonText(block.text),
      };
    }
  }

  if (!options?.allowFallbackText) return null;

  const allLines: string[] = [];
  for (const block of normalized) {
    if (block.type !== 'verse' && block.type !== 'paragraph') continue;
    if (block.lines && block.lines.length > 0) {
      allLines.push(...block.lines);
    } else if (block.text) {
      allLines.push(...block.text.split(/\r?\n/));
    }
  }
  const cleanLines = allLines
    .map((l) => l.trim())
    .filter((l) => Boolean(l) && !PAGE_REFERENCE_PLACEHOLDER_RE.test(l));
  if (cleanLines.length === 0) return null;

  const cycleAnt = extractSeasonalCycleAntiphon(cleanLines, options.sundayCycle);
  if (cycleAnt) return cycleAnt;

  const joined = cleanGospelCanticleAntiphonText(cleanLines.join(' '));
  if (!joined || PAGE_REFERENCE_PLACEHOLDER_RE.test(joined)) return null;
  return { label: 'ĐC:', text: joined };
}

/**
 * Resolves a fallback closing antiphon from the immediately preceding liturgical section when:
 * - An Invitatory Psalm (Tv 94 / 99 / 66 / 23) immediately follows "Giáo đầu" (which holds the Invitatory ĐC:)
 * - A Gospel Canticle (Benedictus / Magnificat / Nunc Dimittis) immediately follows a separate
 *   "Điệp ca Thánh ca Tin Mừng" / "Tc Tin Mừng" antiphon section.
 */
export function resolveClosingAntiphonForSection<T>(
  sections: T[],
  index: number,
  getTitle: (section: T) => string,
  getBlocks: (section: T) => StructuredLiturgyBlock[],
  getCitation?: (section: T) => string | undefined,
  sundayCycle?: 'A' | 'B' | 'C'
): AntiphonRef | null {
  if (index <= 0 || index >= sections.length) return null;
  const current = sections[index];
  const prev = sections[index - 1];
  if (!current || !prev) return null;

  const curTitle = (getTitle(current) ?? '').trim();
  const curCitation = (getCitation?.(current) ?? '').trim();
  const prevTitle = (getTitle(prev) ?? '').trim();

  const isInvitatoryPsalm =
    INVITATORY_PSALM_CLOSURE_RE.test(curTitle) || INVITATORY_PSALM_CLOSURE_RE.test(curCitation);
  if (isInvitatoryPsalm && GIAO_DAU_SECTION_RE.test(prevTitle)) {
    return extractOpeningAntiphonFromBlocks(getBlocks(prev), prevTitle);
  }

  const isGospelCanticleBody =
    GOSPEL_CANTICLE_BODY_RE.test(curTitle) &&
    !GOSPEL_CANTICLE_ANTIPHON_SECTION_RE.test(curTitle);
  if (isGospelCanticleBody && GOSPEL_CANTICLE_ANTIPHON_SECTION_RE.test(prevTitle)) {
    return extractOpeningAntiphonFromBlocks(getBlocks(prev), prevTitle, {
      allowFallbackText: true,
      sundayCycle,
    });
  }

  return null;
}

function isPsalmHeadingBlock(block: StructuredLiturgyBlock): boolean {
  if (block.type !== 'rubric' || block.label !== 'HEADING') return false;
  const txt = (block.text ?? '').trim();
  return PSALM_OR_CANTICLE_CLOSURE_TITLE_RE.test(txt);
}

function isRomanDivisionBlock(block: StructuredLiturgyBlock): boolean {
  return block.type === 'rubric' && block.label === 'ROMAN_DIVISION';
}

function splitIntoPsalmUnits(
  blocks: StructuredLiturgyBlock[]
): StructuredLiturgyBlock[][] {
  if (blocks.length === 0) return [];
  const units: StructuredLiturgyBlock[][] = [];
  let current: StructuredLiturgyBlock[] = [];
  let currentHasBody = false;

  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];

    // Split before a new inline Psalm/Canticle heading or Roman numeral division (I, II, III...)
    // if the current unit already has verses so each division closes cleanly with Doxology + ĐC:
    // BEFORE the next division's centered Roman numeral heading.
    if (currentHasBody && (isPsalmHeadingBlock(block) || isRomanDivisionBlock(block))) {
      units.push(current);
      current = [block];
      currentHasBody = false;
      continue;
    }

    // Split before a new opening antiphon if current unit already has verses AND another verse follows
    if (currentHasBody && block.type === 'antiphon') {
      let hasFollowingBodyBeforeHeading = false;
      for (let j = i + 1; j < blocks.length; j++) {
        if (isPsalmHeadingBlock(blocks[j]) || isRomanDivisionBlock(blocks[j])) break;
        if (isSpokenPsalmBodyBlock(blocks[j])) {
          hasFollowingBodyBeforeHeading = true;
          break;
        }
      }
      if (hasFollowingBodyBeforeHeading) {
        units.push(current);
        current = [block];
        currentHasBody = false;
        continue;
      }
    }

    current.push(block);
    if (isSpokenPsalmBodyBlock(block) && !isDoxologyBlock(block)) {
      currentHasBody = true;
    }
  }

  if (current.length > 0) {
    units.push(current);
  }
  return units;
}

interface SingleUnitClosureFlags {
  suppressClosingAntiphon?: boolean;
  explicitClosingAntiphon?: AntiphonRef | null;
  stripMidUnitDoxologies?: boolean;
}

const NO_DOXOLOGY_INLINE_NOTE_RE =
  /\(?\s*(?:Chú\s+ý\s*:\s*)?không\s+đọc\s+kinh\s+["“']?Vinh\s+[Dd]anh["”']?\s+cuối\s+thánh\s+ca(?:\s+này\.?)?\s*\)?/i;

const NO_DOXOLOGY_CONTINUATION_TAIL_RE = /^(?:ca\s+này|này)\.?\)?$/i;

const CANONICAL_NO_DOXOLOGY_RUBRIC_TEXT =
  '(Chú ý: không đọc kinh "Vinh Danh" cuối thánh ca này.)';

function stripNoDoxologyNoteFromBlocks(blocks: StructuredLiturgyBlock[]): {
  cleaned: StructuredLiturgyBlock[];
  foundNote: boolean;
} {
  let foundNote = false;
  const cleaned: StructuredLiturgyBlock[] = [];

  for (const block of blocks) {
    if (block.type === 'rubric') {
      const txt = (block.text ?? '').trim();
      if (block.label === 'NO_DOXOLOGY_RUBRIC' || NO_DOXOLOGY_INLINE_NOTE_RE.test(txt)) {
        foundNote = true;
        continue;
      }
      cleaned.push(block);
      continue;
    }

    if (block.type === 'verse' && Array.isArray(block.lines) && block.lines.length > 0) {
      const nextLines: string[] = [];
      let skippingWrappedTail = false;
      for (const rawLine of block.lines) {
        const trimmed = rawLine.trim();
        if (skippingWrappedTail) {
          skippingWrappedTail = false;
          if (NO_DOXOLOGY_CONTINUATION_TAIL_RE.test(trimmed)) {
            continue;
          }
        }
        if (NO_DOXOLOGY_INLINE_NOTE_RE.test(trimmed)) {
          foundNote = true;
          const stripped = trimmed.replace(NO_DOXOLOGY_INLINE_NOTE_RE, '').trim();
          if (stripped) {
            nextLines.push(stripped);
          }
          if (!trimmed.includes(')')) {
            skippingWrappedTail = true;
          }
          continue;
        }
        nextLines.push(rawLine);
      }
      if (nextLines.length > 0) {
        cleaned.push(
          nextLines.length === block.lines.length ? block : { ...block, lines: nextLines }
        );
      }
      continue;
    }

    if (block.type === 'paragraph' && typeof block.text === 'string') {
      const trimmed = block.text.trim();
      if (NO_DOXOLOGY_INLINE_NOTE_RE.test(trimmed)) {
        foundNote = true;
        const stripped = trimmed.replace(NO_DOXOLOGY_INLINE_NOTE_RE, '').trim();
        if (stripped) {
          cleaned.push({ ...block, text: stripped });
        }
        continue;
      }
    }

    cleaned.push(block);
  }

  return { cleaned, foundNote };
}

function closeSinglePsalmUnit(
  unitBlocks: StructuredLiturgyBlock[],
  unitTitle: string | undefined,
  sectionCitation: string | undefined,
  lang: string | undefined,
  fallbackAntiphon: AntiphonRef | null | undefined,
  unitFlags?: SingleUnitClosureFlags
): StructuredLiturgyBlock[] {
  if (!isPsalmOrCanticleUnitForClosure(unitTitle, sectionCitation, unitBlocks)) {
    return unitBlocks;
  }

  // Separate inline/standalone no-doxology rubric and trailing NOTE blocks cleanly
  const { cleaned: sanitizedUnitBlocks, foundNote: hadNoDoxologyNote } =
    stripNoDoxologyNoteFromBlocks(unitBlocks);

  // Separate PSALM_PRAYER blocks so they always render AFTER Doxology and BEFORE Closing Antiphon
  const psalmPrayerBlocks: StructuredLiturgyBlock[] = [];
  const coreCandidates: StructuredLiturgyBlock[] = [];
  for (const blk of sanitizedUnitBlocks) {
    if (blk.label === 'PSALM_PRAYER') {
      const cleanedPrayer = blk.text?.trim();
      if (cleanedPrayer) {
        psalmPrayerBlocks.push({
          ...blk,
          type: 'paragraph',
          label: 'PSALM_PRAYER',
          text: cleanedPrayer,
        });
      }
    } else {
      coreCandidates.push(blk);
    }
  }

  let coreEnd = coreCandidates.length;
  while (
    coreEnd > 0 &&
    coreCandidates[coreEnd - 1].type === 'rubric' &&
    coreCandidates[coreEnd - 1].label === 'NOTE'
  ) {
    coreEnd--;
  }
  const rawCore = coreCandidates.slice(0, coreEnd);
  const trailingNotes = coreCandidates.slice(coreEnd);

  // Locate first and last spoken psalm/canticle body indices (excluding doxology blocks)
  let firstBodyIdx = -1;
  let lastBodyIdx = -1;
  for (let i = 0; i < rawCore.length; i++) {
    if (isSpokenPsalmBodyBlock(rawCore[i]) && !isDoxologyBlock(rawCore[i])) {
      if (firstBodyIdx < 0) firstBodyIdx = i;
      lastBodyIdx = i;
    }
  }
  if (firstBodyIdx < 0 || lastBodyIdx < 0) {
    return unitBlocks;
  }

  // When a multi-segment psalm is designated as a single continuous unit (e.g., two parts of Tv 118
  // combined into 1 psalm), strip any accidental mid-unit Doxology blocks appearing before the final verse.
  const coreBeforeAfter = unitFlags?.stripMidUnitDoxologies
    ? rawCore.slice(0, lastBodyIdx + 1).filter((b) => !isDoxologyBlock(b))
    : rawCore.slice(0, lastBodyIdx + 1);
  const afterBody = rawCore.slice(lastBodyIdx + 1);

  // Find opening antiphon (appearing before the first spoken verse)
  let openingAntiphon: AntiphonRef | null = null;
  for (let i = 0; i < firstBodyIdx; i++) {
    const b = rawCore[i];
    if (b.type === 'antiphon' && b.text && b.text.trim()) {
      openingAntiphon = {
        label: formatAntiphonLabel(b.label || 'ĐC'),
        text: b.text.trim(),
      };
      break;
    }
  }
  if (!openingAntiphon && fallbackAntiphon && fallbackAntiphon.text.trim()) {
    openingAntiphon = {
      label: formatAntiphonLabel(fallbackAntiphon.label || 'ĐC'),
      text: fallbackAntiphon.text.trim(),
    };
  }

  // Inspect blocks AFTER lastBodyIdx to avoid duplicating existing Doxology or closing Antiphon
  const existingDoxology = afterBody.find((b) => isDoxologyBlock(b));
  const existingClosingAntiphon = afterBody.find((b) => b.type === 'antiphon');
  const otherAfterBody = afterBody.filter(
    (b) => b !== existingDoxology && b !== existingClosingAntiphon
  );

  const omitDoxology = isDanielThreeYoungMenCanticle(unitTitle, sectionCitation, coreBeforeAfter);

  const output: StructuredLiturgyBlock[] = [...coreBeforeAfter, ...otherAfterBody];

  if (!omitDoxology) {
    if (existingDoxology) {
      // Preserve custom HTML doxology blocks; otherwise emit canonical 2-stanza localized Doxology
      // (fixes single-line legacy doxologies and EN fallback doxologies rendered under fr/es/it).
      if (existingDoxology.html) {
        output.push(existingDoxology);
      } else {
        output.push(createCanonicalDoxologyBlock(lang));
      }
    } else {
      output.push(createCanonicalDoxologyBlock(lang));
    }
  } else {
    if (existingDoxology) {
      // Respect explicit author block if somehow present, though Dan 3:57-88 omits Doxology
      output.push(existingDoxology);
    }
    if (hadNoDoxologyNote || lang === 'vi') {
      output.push({
        type: 'rubric',
        label: 'NO_DOXOLOGY_RUBRIC',
        text: CANONICAL_NO_DOXOLOGY_RUBRIC_TEXT,
      });
    }
  }

  // 4. Optional Psalm-prayer: MUST appear AFTER Doxology (or NO_DOXOLOGY_RUBRIC) and BEFORE Closing Antiphon
  if (psalmPrayerBlocks.length > 0) {
    output.push(...psalmPrayerBlocks);
  }

  // 5. Closing Antiphon
  const explicitClosing =
    unitFlags?.explicitClosingAntiphon && unitFlags.explicitClosingAntiphon.text.trim()
      ? {
          label: formatAntiphonLabel(unitFlags.explicitClosingAntiphon.label || 'ĐC'),
          text: unitFlags.explicitClosingAntiphon.text.trim(),
        }
      : null;

  if (explicitClosing) {
    output.push({
      type: 'antiphon',
      role: 'ALL',
      label: explicitClosing.label,
      text: explicitClosing.text,
    });
  } else if (!unitFlags?.suppressClosingAntiphon) {
    if (existingClosingAntiphon) {
      output.push(existingClosingAntiphon);
    } else if (openingAntiphon) {
      output.push({
        type: 'antiphon',
        role: 'ALL',
        label: formatAntiphonLabel(openingAntiphon.label || 'ĐC'),
        text: openingAntiphon.text,
      });
    }
  }

  return [...output, ...trailingNotes];
}

export interface PsalmCanticleClosureOptions {
  sectionTitle?: string;
  sectionCitation?: string;
  lang?: string;
  fallbackAntiphon?: AntiphonRef | null;
  /** Suppress repeating the opening antiphon at the end of this psalm unit (Single-Antiphon Midday Psalms 1 & 2). */
  suppressClosingAntiphon?: boolean;
  /** Explicit closing antiphon to append after the final Doxology (Single-Antiphon Midday final Psalm). */
  explicitClosingAntiphon?: AntiphonRef | null;
  /** Keep all blocks in the section as one continuous psalm unit with only one Doxology at the end. */
  keepAsSingleUnit?: boolean;
  /**
   * For multi-division psalm sections (e.g. Tv 117 I/II/III, Tv 7 I/II) in Single-Antiphon Midday mode:
   * emit Doxology after each division, suppress closing antiphon on non-final divisions,
   * and emit explicitClosingAntiphon only after the final division.
   */
  singleAntiphonAcrossSubUnits?: boolean;
}

/**
 * Automatically closes every Psalm, Canticle, Invitatory Psalm, and Gospel Canticle unit
 * with the canonical liturgical sequence:
 *   Opening ĐC: -> Psalm / Canticle verses -> Doxology ("Sáng Danh", omitted for Dan 3:57-88.56) -> Repeated ĐC:
 *
 * Also supports Single-Antiphon Midday Prayer mode (Special Seasons & Solemnities/Feasts) where:
 *   Opening ĐC: -> Psalm 1 + Doxology -> Psalm 2 + Doxology -> Psalm 3 + Doxology -> Repeated ĐC:
 * and continuous multi-part single psalm units (`keepAsSingleUnit`) where Doxology is emitted once at the end.
 */
export function enrichPsalmCanticleClosingBlocks(
  normalizedBlocks: StructuredLiturgyBlock[],
  options: PsalmCanticleClosureOptions = {}
): StructuredLiturgyBlock[] {
  if (!normalizedBlocks || normalizedBlocks.length === 0) {
    return normalizedBlocks;
  }

  // Absolute liturgical rule: Hymns ("Thánh thi") NEVER receive an automatic Doxology ("Sáng Danh")
  // or repeated Antiphon frame — strip any accidental doxology blocks and end at the final stanza.
  const trimmedTitle = (options.sectionTitle ?? '').trim();
  if (trimmedTitle && HYMN_REALIGN_TITLE_RE.test(trimmedTitle)) {
    return normalizedBlocks.filter((b) => !isDoxologyBlock(b));
  }

  const units = options.keepAsSingleUnit
    ? [normalizedBlocks]
    : splitIntoPsalmUnits(normalizedBlocks);
  if (units.length === 0) return normalizedBlocks;

  const out: StructuredLiturgyBlock[] = [];
  for (let i = 0; i < units.length; i++) {
    const unit = units[i];
    const isLastUnit = i === units.length - 1;
    const headingBlock = unit.find((b) => isPsalmHeadingBlock(b));
    const unitTitle = headingBlock?.text?.trim() || options.sectionTitle;
    const unitCitation = units.length === 1 ? options.sectionCitation : undefined;
    const unitFallback = i === 0 ? options.fallbackAntiphon : undefined;

    const unitSuppressClosing = options.singleAntiphonAcrossSubUnits
      ? !isLastUnit
        ? true
        : Boolean(options.suppressClosingAntiphon)
      : Boolean(options.suppressClosingAntiphon);
    const unitExplicitClosing = isLastUnit ? options.explicitClosingAntiphon : null;

    out.push(
      ...closeSinglePsalmUnit(unit, unitTitle, unitCitation, options.lang, unitFallback, {
        suppressClosingAntiphon: unitSuppressClosing,
        explicitClosingAntiphon: unitExplicitClosing,
        stripMidUnitDoxologies: Boolean(options.keepAsSingleUnit),
      })
    );
  }
  return out;
}

const STANDALONE_CA_VINH_RE = /^Ca\s+[Vv][iị]nh$/i;
const HYMN_REALIGN_TITLE_RE =
  /^(?:Thánh\s+[Tt]hi|Giờ\s+(?:Ba|Sáu|Chín)\s*[·•:\-–—]?\s*Thánh\s+[Tt]hi|Hymn|Hymne|Himno|Inno)\b/i;
const PSALM_REALIGN_BODY_TITLE_RE =
  /^(?:Ca\s+[Vv][iị]nh\s*[·•:\-–—]|T[Vv]\s*\d+|Thánh\s+[Vv]ịnh\s*\d+|Tc\s+(?!Tin\s+Mừng(?:\s+ĐC\b.*|\s*$))|Thánh\s+ca\s+(?!Tin\s+Mừng\s*$)|Ps(?:alm|aume)?\s*\d+|Salmo\s*\d+)/i;

function joinCleanAntiphonLines(lines: string[]): string {
  return lines
    .map((l) => l.trim())
    .filter((l) => Boolean(l) && !STANDALONE_CA_VINH_RE.test(l))
    .join(' ')
    .replace(/-\s+(?=[a-zà-ỹđ])/gi, '-')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function parseAntiphonLinesToBlock(
  lines: string[],
  allowedNums: ReadonlySet<'1' | '2' | '3'>,
  defaultNum?: '1' | '2' | '3'
): StructuredLiturgyBlock | null {
  const filtered = lines
    .map((l) => l.trim())
    .filter((l) => Boolean(l) && !STANDALONE_CA_VINH_RE.test(l));
  if (filtered.length === 0) return null;

  const first = filtered[0];
  const rest = filtered.slice(1);

  const explicitMatch = first.match(ANTIPHON_LINE_RE);
  if (explicitMatch && explicitMatch[3].trim()) {
    const label = formatAntiphonLabel(explicitMatch[2]);
    const text = joinCleanAntiphonLines([explicitMatch[3].trim(), ...rest]);
    if (!text) return null;
    return { type: 'antiphon', role: 'ALL', label, text };
  }

  const numberedMatch = first.match(/^([1-3])(?:\.)?\s+([A-ZÀ-ỸĐ“"'].+)$/);
  if (numberedMatch && allowedNums.has(numberedMatch[1] as '1' | '2' | '3')) {
    const num = numberedMatch[1];
    const text = joinCleanAntiphonLines([numberedMatch[2].trim(), ...rest]);
    if (!text) return null;
    return { type: 'antiphon', role: 'ALL', label: `ĐC ${num}:`, text };
  }

  if (defaultNum) {
    const text = joinCleanAntiphonLines(filtered);
    if (!text) return null;
    return { type: 'antiphon', role: 'ALL', label: `ĐC ${defaultNum}:`, text };
  }

  return null;
}

function blockRawLines(block: StructuredLiturgyBlock): string[] {
  if (block.lines && block.lines.length > 0) {
    return block.lines.map((l) => l.trim()).filter(Boolean);
  }
  if (block.text) {
    return block.text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
  }
  return [];
}

function isTrailingAntiphonStartLine(
  line: string,
  allowedNums: ReadonlySet<'1' | '2' | '3'>
): boolean {
  const trimmed = line.trim();
  if (!trimmed) return false;
  const explicit = trimmed.match(ANTIPHON_LINE_RE);
  if (explicit && explicit[3].trim()) return true;
  const numMatch = trimmed.match(/^([1-3])(?:\.)?\s+([A-ZÀ-ỸĐ“"'].+)$/);
  return Boolean(numMatch && allowedNums.has(numMatch[1] as '1' | '2' | '3'));
}

function sectionHasOpeningAntiphon(
  blocks: StructuredLiturgyBlock[],
  sectionTitle: string
): boolean {
  if (!blocks || blocks.length === 0) return false;
  const normalized = normalizeDisplayBlocks(blocks, sectionTitle);
  for (const b of normalized) {
    if (b.type === 'antiphon' && b.text && b.text.trim().length > 0) {
      return true;
    }
    if (b.type === 'verse' && b.label !== 'PETITION') {
      return false;
    }
  }
  return false;
}

function extractTrailingAntiphonFromSectionBlocks(
  blocks: StructuredLiturgyBlock[],
  allowedNums: ReadonlySet<'1' | '2' | '3'>
): {
  remainingBlocks: StructuredLiturgyBlock[];
  extractedAntiphon: StructuredLiturgyBlock;
} | null {
  if (!blocks || blocks.length === 0) return null;

  const lastIdx = blocks.length - 1;
  const lastBlock = blocks[lastIdx];

  // Case A: Last block is already a typed antiphon block (e.g., trailing ĐC 2 / ĐC 3)
  if (lastBlock.type === 'antiphon' && lastBlock.text && lastBlock.text.trim()) {
    const cleanText = lastBlock.text
      .trim()
      .replace(/-\s+(?=[a-zà-ỹđ])/gi, '-')
      .replace(/\s{2,}/g, ' ');
    return {
      remainingBlocks: blocks.slice(0, lastIdx),
      extractedAntiphon: {
        type: 'antiphon',
        role: 'ALL',
        label: formatAntiphonLabel(lastBlock.label || 'ĐC'),
        text: cleanText,
      },
    };
  }

  if (lastBlock.type !== 'verse' && lastBlock.type !== 'paragraph') {
    return null;
  }

  const lines = blockRawLines(lastBlock);
  if (lines.length === 0) return null;

  // Case B: Whole last block is the next psalm's antiphon (e.g. "1 Mẹ trong trắng...", "2 Mẹ là vinh hiển...", "3 Áo Mẹ trắng...")
  if (lines.length <= 7 && isTrailingAntiphonStartLine(lines[0], allowedNums)) {
    const parsed = parseAntiphonLinesToBlock(lines, allowedNums);
    if (parsed) {
      const remaining = blocks.slice(0, lastIdx);
      // Drop stray trailing "Ca vịnh" heading line left behind on Thánh thi
      if (
        remaining.length > 0 &&
        STANDALONE_CA_VINH_RE.test(blockPlainText(remaining[remaining.length - 1]))
      ) {
        remaining.pop();
      }
      return { remainingBlocks: remaining, extractedAntiphon: parsed };
    }
  }

  // Case C: Next psalm's antiphon is glued inline onto the bottom lines of the last stanza
  // (e.g. "...che chở phù trì. / 2 Trẻ Giêsu lớn dần..." or "...(Không đọc kinh 'Vinh danh'...) / 3 Cha mẹ Người...")
  for (let li = 1; li < lines.length; li++) {
    const candidateLines = lines.slice(li);
    if (candidateLines.length > 7) continue;
    if (!isTrailingAntiphonStartLine(lines[li], allowedNums)) continue;

    const parsed = parseAntiphonLinesToBlock(candidateLines, allowedNums);
    if (!parsed) continue;

    const keptLines = lines.slice(0, li);
    // Strip a stray standalone "Ca vịnh" marker right above the antiphon
    while (keptLines.length > 0 && STANDALONE_CA_VINH_RE.test(keptLines[keptLines.length - 1])) {
      keptLines.pop();
    }
    const remaining = blocks.slice(0, lastIdx);
    if (keptLines.length > 0) {
      remaining.push(
        lastBlock.lines
          ? { ...lastBlock, lines: keptLines }
          : { ...lastBlock, text: keptLines.join('\n') }
      );
    }
    return { remainingBlocks: remaining, extractedAntiphon: parsed };
  }

  return null;
}

function prependAntiphonToPsalmBlocks(
  blocks: StructuredLiturgyBlock[],
  antiphon: StructuredLiturgyBlock
): StructuredLiturgyBlock[] {
  const next = blocks.map((b) => ({ ...b }));
  // If the first block is a short 1-line subtitle paragraph without terminal period (e.g. "Muôn loài muôn vật hãy ca ngợi Chúa"),
  // convert it cleanly into an EPIGRAPH rubric right below the opening ĐC: so it renders in thin italic.
  if (
    next.length > 0 &&
    next[0].type === 'paragraph' &&
    !next[0].label &&
    next[0].text &&
    next[0].text.trim().length > 0 &&
    next[0].text.trim().length <= 80 &&
    !/[.!?]$/.test(next[0].text.trim())
  ) {
    next[0] = {
      type: 'rubric',
      label: 'EPIGRAPH',
      lines: [next[0].text.trim()],
    };
  }
  return [antiphon, ...next];
}

/**
 * Realigns shifted KPV PDF psalm/canticle antiphons across adjacent sections of a Liturgical Hour:
 * 1. Removes phantom standalone "Ca vịnh" sections that hold only Antiphon 1 ("1 Lạy Đức Maria...")
 *    and moves ĐC 1: onto the top of Psalm 1 (e.g. Tv 121, Tv 112, Tv 62, Tv 23).
 * 2. Extracts Antiphon 1 trapped at the tail of "Thánh thi" and moves ĐC 1: onto Psalm 1.
 * 3. Extracts Antiphon 2 / Antiphon 3 trapped at the tail of Psalm 1 / Psalm 2 (either as a whole
 *    trailing block or glued inline onto the last stanza) and moves ĐC 2: / ĐC 3: onto the next Psalm/Canticle.
 *
 * Guarantees strict 1-to-1 pairing (ĐC 1 + Psalm 1, ĐC 2 + Psalm 2, ĐC 3 + Psalm/Canticle 3)
 * and is 100% idempotent across already-aligned hours (Midday, Compline, Psalter Weeks, Firestore overrides).
 */
export function realignPsalmAntiphonsAcrossSections<T>(
  sections: T[],
  getTitle: (section: T) => string,
  getBlocks: (section: T) => StructuredLiturgyBlock[],
  withBlocks: (section: T, blocks: StructuredLiturgyBlock[]) => T
): T[] {
  if (!sections || sections.length < 2) return sections;

  const working = sections.map((sec) =>
    withBlocks(
      sec,
      getBlocks(sec).map((b) => ({ ...b }))
    )
  );
  const droppedIndices = new Set<number>();

  const ALLOWED_1 = new Set<'1' | '2' | '3'>(['1']);
  const ALLOWED_23 = new Set<'1' | '2' | '3'>(['2', '3']);

  for (let i = 0; i < working.length - 1; i++) {
    if (droppedIndices.has(i)) continue;
    const cur = working[i];
    const next = working[i + 1];
    const curTitle = (getTitle(cur) ?? '').trim();
    const nextTitle = (getTitle(next) ?? '').trim();

    if (!PSALM_REALIGN_BODY_TITLE_RE.test(nextTitle)) continue;

    const curBlocks = getBlocks(cur);
    const nextBlocks = getBlocks(next);
    if (curBlocks.length === 0) continue;

    // Never push a duplicate antiphon if the target psalm already has its own opening antiphon
    if (sectionHasOpeningAntiphon(nextBlocks, nextTitle)) continue;

    // Pattern 1: Standalone phantom "Ca vịnh" section containing ONLY Antiphon 1 (1-2 short blocks)
    if (STANDALONE_CA_VINH_RE.test(curTitle) && curBlocks.length <= 2) {
      let extracted: StructuredLiturgyBlock | null = null;
      if (curBlocks.length === 1 && curBlocks[0].type === 'antiphon' && curBlocks[0].text?.trim()) {
        extracted = {
          type: 'antiphon',
          role: 'ALL',
          label: formatAntiphonLabel(curBlocks[0].label || 'ĐC 1'),
          text: curBlocks[0].text.trim(),
        };
      } else {
        const allLines = curBlocks.flatMap((b) => blockRawLines(b));
        if (allLines.length > 0 && allLines.length <= 7) {
          extracted = parseAntiphonLinesToBlock(allLines, ALLOWED_1, '1');
        }
      }
      if (extracted) {
        working[i + 1] = withBlocks(next, prependAntiphonToPsalmBlocks(nextBlocks, extracted));
        droppedIndices.add(i);
        continue;
      }
    }

    // Pattern 2: Antiphon 1 trapped at the tail of "Thánh thi" before Psalm 1
    if (HYMN_REALIGN_TITLE_RE.test(curTitle)) {
      // Guard against Compline multi-option hymns ("1. / ... / 2. / ...")
      const isMultiOptionHymn = curBlocks.some((b) =>
        blockRawLines(b).some((l) => /^[12]\.$/.test(l))
      );
      if (!isMultiOptionHymn) {
        const res = extractTrailingAntiphonFromSectionBlocks(curBlocks, ALLOWED_1);
        if (res && res.remainingBlocks.length > 0) {
          working[i] = withBlocks(cur, res.remainingBlocks);
          working[i + 1] = withBlocks(
            next,
            prependAntiphonToPsalmBlocks(nextBlocks, res.extractedAntiphon)
          );
          continue;
        }
      }
    }

    // Pattern 3 & 4: Antiphon 2 / Antiphon 3 trapped at the tail of Psalm 1 / Canticle 2
    if (PSALM_REALIGN_BODY_TITLE_RE.test(curTitle) && curBlocks.length >= 2) {
      const res = extractTrailingAntiphonFromSectionBlocks(curBlocks, ALLOWED_23);
      if (res && res.remainingBlocks.length > 0) {
        working[i] = withBlocks(cur, res.remainingBlocks);
        working[i + 1] = withBlocks(
          next,
          prependAntiphonToPsalmBlocks(nextBlocks, res.extractedAntiphon)
        );
      }
    }
  }

  return working.filter((_, idx) => !droppedIndices.has(idx));
}

/**
 * Realigns shifted psalm/canticle antiphons on flat PdfHourSection arrays (KPV JSON books).
 */
export function realignPdfHourSectionAntiphons<
  T extends { title: string; blocks: StructuredLiturgyBlock[] },
>(sections: T[]): T[] {
  return realignPsalmAntiphonsAcrossSections(
    sections,
    (s) => s.title,
    (s) => s.blocks,
    (s, blocks) => ({ ...s, blocks })
  );
}

/**
 * Realigns shifted psalm/canticle antiphons on localized HourSectionItem arrays
 * (used across LiturgyWorkspace, Firestore overrides, IndexedDB cache, and Admin Live Previews).
 */
export function realignHourSectionItemAntiphons(
  sections: HourSectionItem[],
  lang: string = 'vi'
): HourSectionItem[] {
  return realignPsalmAntiphonsAcrossSections(
    sections,
    (s) => s.titleByLang?.[lang] ?? s.titleByLang?.vi ?? s.id,
    (s) => s.blocksByLang?.[lang] ?? s.blocksByLang?.vi ?? [],
    (s, blocks) => ({
      ...s,
      blocksByLang: {
        ...(s.blocksByLang ?? {}),
        [s.blocksByLang?.[lang] ? lang : 'vi']: blocks,
      },
    })
  );
}

// ---------------------------------------------------------------------------
// Scripture & Patristic Reading Normalization (Lời Chúa / Bài đọc I / Bài đọc II)
// ---------------------------------------------------------------------------

const SCRIPTURE_READING_TITLE_RE =
  /^(?:Lời\s+Chúa|Bài\s+[Đđ]ọc(?:\s+(?:ngắn|I{1,2}|[12]))?|Tin\s+Mừng|Short\s+Reading|First\s+Reading|Second\s+Reading|Scripture\s+Reading|Reading(?:\s+(?:I{1,2}|[12]))?|Gospel|Parole\s+de\s+Dieu|Première\s+Lecture|Seconde\s+Lecture|Deuxième\s+Lecture|Lecture(?:\s+(?:I{1,2}|[12]))?|Évangile|Primera\s+Lectura|Segunda\s+Lectura|Lectura(?:\s+(?:breve|I{1,2}|[12]))?|Evangelio|Prima\s+Lettura|Seconda\s+Lettura|Lettura(?:\s+(?:breve|I{1,2}|[12]))?|Vangelo)(?:\s*[:(\-–—·•\s]|$)/i;

const SECOND_READING_TITLE_RE =
  /^(?:Bài\s+[Đđ]ọc\s+(?:II|2)|Second\s+Reading|Reading\s+(?:II|2)|Seconde\s+Lecture|Deuxième\s+Lecture|Lecture\s+(?:II|2)|Segunda\s+Lectura|Lectura\s+(?:II|2)|Seconda\s+Lettura|Lettura\s+(?:II|2))/i;

/**
 * Biblical books that legitimately take a numeric prefix (1/2/3) in Vietnamese & international abbreviations / full English names.
 */
const NUMBERED_BIBLICAL_BOOK_RE =
  /^(?:Sm|V|Sb|Mcb|Cr|Tx|Tm|Pr|Ga|Corinthians|Cor|Peter|Pet|John|Jn|Jo|Thessalonians|Thess|Th|Timothy|Tim|Kings|Kgs|Kg|Samuel|Sam|Chronicles|Chr|Ch|Maccabees|Macc|Mac|Re|R|P|Pi|Co|Ts)\b/i;

/**
 * Matches a standard Scripture citation such as:
 * "Is 7,14b-15", "x. Is 61,10", "x 1Cr 1,7b-9", "1 Pr 5,1-4", "1 Thessalonians 3:12-13", "1 Corinthians 15:22-23", "Rm 8,28-30", "Đnl 7,6.8-9", "Gđt 13,18-19", "1 V 8,51-53a", "2Cr 1,3-5", "1Ga 5,20"
 */
const SCRIPTURE_CITATION_VALUE_RE =
  /^(?:(?:x|cf|xem)\.?\s*)?(?:[1-3]\s*)?[A-ZĐÀ-Ỹ][A-Za-zÀ-ỹĐđ]{0,16}\.?\s*\d{1,3}\s*(?:[,:]\s*\d[\d\s,.\-–—;a-zA-Z]*|[-–—]\s*\d[\d\s,.\-–—;a-zA-Z]*)?$/;

const PATRISTIC_CITATION_VALUE_RE =
  /^(?:Trích\s+|Thánh\s+|Chân\s+phước\s+|Đức\s+|CĐ\s+|Công\s+đồng\s+|Hiến\s+chế\s+|Sách\s+|Thư\s+|Bài\s+giảng\s+|St\.?\s+|Bl\.?\s+)/i;

const LEADING_WEEKDAY_PREFIX_RE =
  /^(?:(?:Ngày\s+(?:thứ\s+)?\d{1,2}(?:\s+tháng\s+\d{1,2})?(?:\s+Giờ\s+(?:Ba|Sáu|Chín|[369]))?)|(?:Thứ\s+(?:Hai|Ba|Tư|Năm|Sáu|Bảy|[2-7])(?:\s+Giờ\s+(?:Ba|Sáu|Chín|[369]))?)|(?:Chúa\s+Nhật(?:\s+[IVX]+|\s+\d+)?(?:\s+Giờ\s+(?:Ba|Sáu|Chín|[369]))?))(?=\s*(?:[:.,\-–—·•(]|\s|$))/i;

const STANDALONE_WEEKDAY_ONLY_RE =
  /^(?:(?:Ngày\s+(?:thứ\s+)?\d{1,2}(?:\s+tháng\s+\d{1,2})?(?:\s+Giờ\s+(?:Ba|Sáu|Chín|[369]))?)|(?:Thứ\s+(?:Hai|Ba|Tư|Năm|Sáu|Bảy|[2-7])(?:\s+Giờ\s+(?:Ba|Sáu|Chín|[369]))?)|(?:Chúa\s+Nhật(?:\s+[IVX]+|\s+\d+)?(?:\s+Giờ\s+(?:Ba|Sáu|Chín|[369]))?))[:.,\-–—·•\s]*$/i;

/**
 * Returns true if a section title represents a Scripture or Patristic Reading block
 * ("Lời Chúa", "Bài đọc ngắn", "Bài đọc I", "Bài đọc II", etc.).
 */
export function isScriptureReadingTitle(sectionTitle?: string): boolean {
  if (!sectionTitle) return false;
  return SCRIPTURE_READING_TITLE_RE.test(sectionTitle.trim());
}

/**
 * Cleans a raw reading citation by removing surrounding parentheses/brackets and
 * fixing PDF artifacts like "1 Rm 5,12-21" (where "1" came from "Bài đọc 1").
 */
export function cleanReadingCitationString(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  let cleaned = raw
    .trim()
    .replace(/^[\s([{"'“\-–—:·•]+/, '')
    .replace(/[\s)\]}"'”\-–—:·•]+$/, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  if (!cleaned) return undefined;

  // Fix PDF extractor bleed: "1 Rm 5,12-21" -> "Rm 5,12-21" when the book is NOT a 1/2/3 book
  const strayNumMatch = cleaned.match(/^1\s+([A-ZĐÀ-Ỹ][A-Za-zÀ-ỹĐđ]*\.?\s*\d.*)$/);
  if (strayNumMatch && !NUMBERED_BIBLICAL_BOOK_RE.test(strayNumMatch[1])) {
    cleaned = strayNumMatch[1].trim();
  }

  // Normalize "x 1Cr 1,7b-9" -> "x. 1Cr 1,7b-9"
  cleaned = cleaned.replace(/^x\s+(?=(?:[1-3]\s*)?[A-ZĐÀ-Ỹ])/i, 'x. ');

  return cleaned || undefined;
}

function looksLikeReadingCitation(candidate: string, isSecondReading: boolean): boolean {
  const cleaned = cleanReadingCitationString(candidate);
  if (!cleaned || cleaned.length < 2 || cleaned.length > 90) return false;
  if (PARENTHETICAL_RUBRIC_KEYWORDS_RE.test(cleaned)) return false;
  if (STANDALONE_WEEKDAY_ONLY_RE.test(cleaned)) return false;
  if (SCRIPTURE_CITATION_VALUE_RE.test(cleaned) && /\d/.test(cleaned)) {
    return true;
  }
  if (isSecondReading && PATRISTIC_CITATION_VALUE_RE.test(cleaned)) {
    return true;
  }
  return false;
}

/**
 * Splits a reading section title such as:
 * - "Lời Chúa (Is 7,14b-15)" -> { title: "Lời Chúa", citation: "Is 7,14b-15" }
 * - "Bài đọc 1 – 1Cr 2,1-16" -> { title: "Bài đọc I", citation: "1Cr 2,1-16" }
 * - "Bài đọc 1 Rm 5,12-21"   -> { title: "Bài đọc I", citation: "Rm 5,12-21" }
 * - "Bài đọc 2"              -> { title: "Bài đọc II", citation: existingCitation }
 */
export function normalizeReadingTitleAndCitation(
  rawTitle: string,
  existingCitation?: string | null
): { title: string; citation?: string } {
  const trimmed = rawTitle.trim();
  if (!isScriptureReadingTitle(trimmed)) {
    return {
      title: trimmed,
      citation: existingCitation?.trim() || undefined,
    };
  }

  const isSecondReading = SECOND_READING_TITLE_RE.test(trimmed);
  let title = trimmed;
  let extractedFromTitle: string | undefined;

  // 1. Trailing parenthetical citation in title: "Lời Chúa (Is 7,14b-15)" or "Bài đọc I (Rm 5,12-21)"
  const parenTitleMatch = title.match(/^(.*?)\s*\(([^()]{2,90})\)\s*$/);
  if (parenTitleMatch && looksLikeReadingCitation(parenTitleMatch[2], isSecondReading)) {
    title = parenTitleMatch[1].replace(/[:\-–—·•\s]+$/, '').trim();
    extractedFromTitle = cleanReadingCitationString(parenTitleMatch[2]);
  }

  // 2. "Bài đọc 1 – 1Cr 2,1-16", "Bài đọc I: Rm 8,28-39", or "Bài Đọc 1 Rm 5,12-21"
  const readingDashOrBareMatch = title.match(
    /^(Bài\s+[Đđ]ọc(?:\s+(?:ngắn|I{1,2}|[12]))?|Lời\s+Chúa)\s*(?:[–—\-:·•]\s*|\s+)((?:(?:x|cf)\.?\s*)?(?:[1-3]\s*)?[A-ZĐÀ-Ỹ][A-Za-zÀ-ỹĐđ]{0,7}\.?\s*\d{1,3}[\d\s,.:;\-–—a-zA-Z]*)$/i
  );
  if (readingDashOrBareMatch && looksLikeReadingCitation(readingDashOrBareMatch[2], isSecondReading)) {
    title = readingDashOrBareMatch[1].trim();
    extractedFromTitle = extractedFromTitle ?? cleanReadingCitationString(readingDashOrBareMatch[2]);
  }

  // 3. Canonicalize "Bài đọc 1" / "Bài Đọc 1" -> "Bài đọc I" and "Bài đọc 2" / "Bài Đọc 2" -> "Bài đọc II"
  if (/^Bài\s+[Đđ]ọc\s+1$/i.test(title)) {
    title = 'Bài đọc I';
  } else if (/^Bài\s+[Đđ]ọc\s+2$/i.test(title)) {
    title = 'Bài đọc II';
  } else if (/^Bài\s+[Đđ]ọc\s+I$/i.test(title)) {
    title = 'Bài đọc I';
  } else if (/^Bài\s+[Đđ]ọc\s+II$/i.test(title)) {
    title = 'Bài đọc II';
  } else if (/^Lời\s+[Cc]húa$/i.test(title)) {
    title = 'Lời Chúa';
  }

  // Clean existing citation and merge with title citation
  const cleanedExisting = cleanReadingCitationString(existingCitation);
  let finalCitation = extractedFromTitle ?? cleanedExisting;
  if (extractedFromTitle && cleanedExisting) {
    // Prefer whichever is cleaner/more informative (e.g. "x. Is 61,10" over "Is 61,10")
    finalCitation =
      extractedFromTitle.length >= cleanedExisting.length
        ? extractedFromTitle
        : cleanedExisting;
  }

  return {
    title,
    citation: finalCitation,
  };
}

function cleanLeadingReadingText(
  rawText: string,
  isSecondReading: boolean
): {
  cleanedText: string;
  extractedCitation?: string;
  modified: boolean;
} {
  let working = rawText.trim();
  if (!working) {
    return { cleanedText: '', modified: false };
  }

  let modified = false;
  let extractedCitation: string | undefined;

  // Step 1: Remove redundant leading weekday / day-of-week prefix ("Thứ Hai", "Thứ Tư", "Chúa Nhật", "Ngày 6 Giờ Ba", etc.)
  const dayMatch = working.match(LEADING_WEEKDAY_PREFIX_RE);
  if (dayMatch) {
    const remainder = working
      .slice(dayMatch[0].length)
      .replace(/^[\s:.,\-–—·•]+/, '')
      .trim();
    // Only strip when it leaves either a citation, body text, or was a standalone weekday marker
    if (remainder.length > 0 || STANDALONE_WEEKDAY_ONLY_RE.test(working)) {
      working = remainder;
      modified = true;
    }
  }

  // Step 2: Extract leading parenthetical citation e.g. "(Is 7,14b-15) Này đây..."
  const parenMatch = working.match(/^\(([^()]{2,90})\)\s*(?:[:.,\-–—·•]\s*)?(.*)$/s);
  if (parenMatch && looksLikeReadingCitation(parenMatch[1], isSecondReading)) {
    extractedCitation = cleanReadingCitationString(parenMatch[1]);
    working = parenMatch[2].trim();
    modified = true;
  }

  return {
    cleanedText: working,
    extractedCitation,
    modified,
  };
}

/**
 * Normalizes a single Scripture / Patristic Reading section (Lời Chúa, Bài đọc ngắn,
 * Bài đọc I, Bài đọc II):
 * 1. Strips embedded citation from the title into `citation` (without parentheses).
 * 2. Strips redundant leading weekday prefixes ("Thứ Hai".."Chúa Nhật", "Ngày 2"..) from the text.
 * 3. Extracts leading parenthetical or standalone-line citations (e.g. "(Is 7,14b-15)", "Pl 3,20b-21")
 *    out of the body text into `citation` so the reading starts directly with Scripture.
 * Idempotent and safe on already-clean sections.
 */
export function normalizeScriptureReadingData(params: {
  title: string;
  citation?: string;
  blocks: StructuredLiturgyBlock[];
}): {
  title: string;
  citation?: string;
  blocks: StructuredLiturgyBlock[];
} {
  const { title: rawTitle, citation: rawCitation, blocks: rawBlocks } = params;
  if (!isScriptureReadingTitle(rawTitle)) {
    return { title: rawTitle, citation: rawCitation, blocks: rawBlocks };
  }

  const isSecondReading = SECOND_READING_TITLE_RE.test(rawTitle.trim());
  const { title, citation: titleCitation } = normalizeReadingTitleAndCitation(rawTitle, rawCitation);
  let finalCitation = titleCitation;

  if (!Array.isArray(rawBlocks) || rawBlocks.length === 0) {
    return { title, citation: finalCitation, blocks: rawBlocks };
  }

  const blocks: StructuredLiturgyBlock[] = rawBlocks.map((b) => ({
    ...b,
    lines: b.lines ? [...b.lines] : undefined,
  }));

  // Run up to 2 passes on the leading block in case block[0] was a standalone weekday/day or citation line
  for (let pass = 0; pass < 2 && blocks.length > 0; pass++) {
    const first = blocks[0];
    if (!first) break;

    if (first.type === 'paragraph' && typeof first.text === 'string') {
      const original = first.text.trim();

      // Case A: Standalone scripture citation block (e.g. "Pl 3,20b-21" or "(Is 2,3)") followed by body blocks
      if (
        blocks.length > 1 &&
        original.length <= 48 &&
        looksLikeReadingCitation(original, isSecondReading)
      ) {
        const cleanedCite = cleanReadingCitationString(original);
        if (cleanedCite) {
          finalCitation = finalCitation ?? cleanedCite;
          blocks.shift();
          continue;
        }
      }

      // Case B: Leading weekday prefix and/or parenthetical citation
      const { cleanedText, extractedCitation, modified } = cleanLeadingReadingText(
        original,
        isSecondReading
      );
      if (extractedCitation) {
        finalCitation = finalCitation ?? extractedCitation;
      }
      if (modified) {
        if (!cleanedText && blocks.length > 1) {
          blocks.shift();
          continue;
        }
        if (cleanedText) {
          blocks[0] = { ...first, text: cleanedText };
        }
      }
      break;
    }

    if (first.type === 'verse' && Array.isArray(first.lines) && first.lines.length > 0) {
      const firstLine = (first.lines[0] ?? '').trim();
      const { cleanedText, extractedCitation, modified } = cleanLeadingReadingText(
        firstLine,
        isSecondReading
      );
      if (extractedCitation) {
        finalCitation = finalCitation ?? extractedCitation;
      }
      if (modified) {
        const nextLines = cleanedText
          ? [cleanedText, ...first.lines.slice(1)]
          : first.lines.slice(1);
        if (nextLines.length === 0 && blocks.length > 1) {
          blocks.shift();
          continue;
        }
        blocks[0] = { ...first, lines: nextLines };
      }
      break;
    }

    break;
  }

  return {
    title,
    citation: finalCitation,
    blocks,
  };
}

/**
 * Normalizes all Reading sections inside a flat PdfHourSection array.
 */
export function normalizePdfHourReadingSections<
  T extends { title: string; citation?: string; blocks: StructuredLiturgyBlock[] },
>(sections: T[]): T[] {
  return sections.map((sec) => {
    if (!isScriptureReadingTitle(sec.title)) return sec;
    const normalized = normalizeScriptureReadingData({
      title: sec.title,
      citation: sec.citation,
      blocks: sec.blocks,
    });
    return {
      ...sec,
      title: normalized.title,
      citation: normalized.citation,
      blocks: normalized.blocks,
    };
  });
}

/**
 * Normalizes all Reading sections inside an HourSectionItem array across every present language.
 */
export function normalizeHourSectionItemReadings(
  sections: HourSectionItem[],
  lang: string = 'vi'
): HourSectionItem[] {
  return sections.map((sec) => {
    const primaryTitle = sec.titleByLang?.[lang] ?? sec.titleByLang?.vi ?? '';
    if (!isScriptureReadingTitle(primaryTitle)) return sec;

    const nextTitleByLang: Record<string, string> = { ...(sec.titleByLang ?? {}) };
    const nextBlocksByLang: Record<string, StructuredLiturgyBlock[]> = {
      ...(sec.blocksByLang ?? {}),
    };
    let finalCitation = sec.citation;

    const langKeys = Array.from(
      new Set([lang, 'vi', ...Object.keys(nextTitleByLang), ...Object.keys(nextBlocksByLang)])
    );

    for (const lk of langKeys) {
      const t = nextTitleByLang[lk];
      const b = nextBlocksByLang[lk];
      if (!t && !b) continue;
      const effectiveTitle = t ?? primaryTitle;
      if (!isScriptureReadingTitle(effectiveTitle)) continue;

      const normalized = normalizeScriptureReadingData({
        title: effectiveTitle,
        citation: finalCitation,
        blocks: Array.isArray(b) ? b : [],
      });
      if (t !== undefined) {
        nextTitleByLang[lk] = normalized.title;
      }
      if (b !== undefined) {
        nextBlocksByLang[lk] = normalized.blocks;
      }
      if (normalized.citation) {
        finalCitation = normalized.citation;
      }
    }

    return {
      ...sec,
      titleByLang: nextTitleByLang,
      citation: finalCitation,
      blocksByLang: nextBlocksByLang,
    };
  });
}



