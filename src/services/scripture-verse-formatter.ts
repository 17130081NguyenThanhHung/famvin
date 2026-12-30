import React from 'react';
import { uiLabel } from '../lib/i18n';

export interface ScriptureVerseToken {
  type: 'text' | 'verse';
  value: string;
}

export const VERSE_SUP_CLASS_NAME =
  'text-[0.65em] font-semibold text-[var(--v-rubric-soft)] mr-[0.22em] select-none align-super';

const MAX_SCRIPTURE_CHAPTER = 150;
const MAX_SCRIPTURE_VERSE = 176;

/**
 * Anti-false-positive guard: NEVER superscript a number immediately preceded by these temporal,
 * numerical, or citation words across vi | en | fr | es | it.
 */
const PRECEDED_BY_GUARD_RE =
  /(?:^|[\s([{"'“‘«\-–—])(?:năm|tháng|ngày|giờ|tuổi|thứ|số|chương|câu|lần|khoảng|hơn|gần|year|years|day|days|chapter|chapters|verse|verses|an|ans|año|años|anno|anni)\s*$/iu;

/**
 * Anti-false-positive guard: NEVER superscript a number immediately followed by these unit/noun
 * words or `%` across vi | en | fr | es | it.
 * Note: deliberately omits singular French "an" so English verse openings like "2 an angel..." are never blocked.
 */
const FOLLOWED_BY_GUARD_RE =
  /^(?:%|\s*(?:tông\s+đồ|môn\s+đệ|ngày|đêm|năm|tháng|giờ|tuần|lần|người|đồng|chiếc|bánh|cá|chiên|tuổi|thước|dặm|chi\s+tộc|apostles?|disciples?|days?|nights?|years?|months?|times?|people|men|loaves|loaf|fish|pieces?|tribes?|jours?|ans|fois|días?|años?|veces|vez|giorni|giorno|anni|anno|volte|volta|%)(?=$|[^\p{L}\p{N}]))/u;

const ORDINAL_SUFFIX_RE = /^(?:st|nd|rd|th|er|re|ère|e|o|a)(?=$|[^\p{L}\p{N}])/iu;

const PUNCTUATION_BEFORE_VERSE_RE = /[.!?;:,”"’'»)\]]\s+$/u;

const POETIC_PUNCTUATION_BEFORE_VERSE_RE = /[.!?;:,”"’'»)\]*†–—]\s+$/u;

const CLOSING_ACCLAMATION_RE =
  /^(?:Đó\s+là\s+[Ll]ời\s+Chúa\.?|Lời\s+Chúa\.?|The\s+(?:[Ww]ord|[Gg]ospel)\s+of\s+the\s+Lord\.?|Word\s+of\s+the\s+Lord\.?|Parole\s+du\s+Seigneur\.?|Acclamons\s+la\s+Parole\s+de\s+Dieu\.?|Palabra\s+de\s+Dios\.?|Palabra\s+del\s+Señor\.?|Parola\s+di\s+Dio\.?|Parola\s+del\s+Signore\.?)$/i;

/**
 * Returns true if a paragraph is a liturgical closing acclamation of a Scripture reading
 * (e.g. "Đó là Lời Chúa.", "The word of the Lord.", "Parole du Seigneur.", etc.).
 */
export function isClosingReadingAcclamation(text: string): boolean {
  if (!text) return false;
  return CLOSING_ACCLAMATION_RE.test(text.trim());
}

interface RawCandidate {
  start: number;
  end: number;
  consumeEnd: number;
  value: string;
  chapter: number | null;
  verse: number;
  hasSuffix: boolean;
  isGlued: boolean;
  atParagraphStart: boolean;
}

function isBlockedByContext(text: string, start: number, end: number): boolean {
  const before = text.slice(0, start);
  if (PRECEDED_BY_GUARD_RE.test(before)) {
    return true;
  }
  const after = text.slice(end);
  if (FOLLOWED_BY_GUARD_RE.test(after)) {
    return true;
  }
  return false;
}

/**
 * Scans a paragraph for all syntactically valid candidate verse markers
 * (both `ch,v` / `ch:v`, leading `ch vWord`, and standalone `1..176` markers)
 * after applying hard range and anti-false-positive word guards.
 */
function scanParagraphCandidates(para: string): RawCandidate[] {
  const candidates: RawCandidate[] = [];
  let scanOffset = 0;

  // Special case at start of paragraph: chapter + space + verse glued to uppercase word
  // e.g. "63 7Tôi xin nhắc lại..." or "64 1Như lửa đốt..." (present in kpv-book Is 63-64)
  const leadingChVGlued = para.match(/^(\s*)(\d{1,3})\s+(\d{1,3})([a-d]{1,2})?(?=\p{Lu})/u);
  if (leadingChVGlued) {
    const ch = Number(leadingChVGlued[2]);
    const v = Number(leadingChVGlued[3]);
    const suffix = leadingChVGlued[4] ?? '';
    const start = leadingChVGlued[1].length;
    const end = leadingChVGlued[0].length;
    if (
      ch >= 1 &&
      ch <= MAX_SCRIPTURE_CHAPTER &&
      v >= 1 &&
      v <= MAX_SCRIPTURE_VERSE &&
      !isBlockedByContext(para, start, end)
    ) {
      candidates.push({
        start,
        end,
        consumeEnd: end,
        value: `${ch},${v}${suffix}`,
        chapter: ch,
        verse: v,
        hasSuffix: Boolean(suffix),
        isGlued: true,
        atParagraphStart: true,
      });
      scanOffset = end;
    }
  }

  // General candidate matcher:
  // - Must begin at paragraph start or right after whitespace/opening quote/bracket
  // - Matches `ch,v` / `ch:v` (with optional 1-2 letter part suffix [a-d]{1,2})
  //   OR standalone `v` (with optional 1-2 letter part suffix [a-d]{1,2})
  // - Must be followed by whitespace + letter/opening quote/bracket, OR directly by a letter/opening quote/bracket (glued)
  const re =
    /(?:^|(?<=[\s"“‘'«(\[]))(\d{1,3})(?:([,:])(\d{1,3}))?(?:([a-d]{1,2})(?=\s|\p{Lu}|["“‘'«(\[]))?(?=(?:\s+[\p{L}"“‘'«(\[])|(?:\p{L})|(?:["“‘'«(\[]\p{L}))/gu;
  re.lastIndex = scanOffset;

  let m: RegExpExecArray | null;
  while ((m = re.exec(para)) !== null) {
    const start = m.index;
    const rawValue = m[0];
    const end = start + rawValue.length;
    const hasChapSep = Boolean(m[2] && m[3]);
    const ch = hasChapSep ? Number(m[1]) : null;
    const v = hasChapSep ? Number(m[3]) : Number(m[1]);
    const hasSuffix = Boolean(m[4]);

    if (ch !== null && (ch < 1 || ch > MAX_SCRIPTURE_CHAPTER)) continue;
    if (v < 1 || v > MAX_SCRIPTURE_VERSE) continue;

    // Never match the first half of a number range like "10-12" or "1–5" or a decimal "3.5"
    const nextChar = para[end] ?? '';
    const isGlued = !/\s/.test(nextChar);
    if (isGlued) {
      // Glued without space: must be followed by a letter or opening quote/bracket, and not an ordinal like 1st/2nd/3rd/4th
      if (!/[\p{L}"“‘'«(\[]/u.test(nextChar)) continue;
      if (ORDINAL_SUFFIX_RE.test(para.slice(end))) continue;
    }

    // Consume a single space after the verse number (if whitespace follows) so `sup` `mr-0.5` renders cleanly
    let consumeEnd = end;
    if (!isGlued) {
      const wsMatch = para.slice(end).match(/^\s+/);
      if (wsMatch) {
        consumeEnd = end + wsMatch[0].length;
      }
    }

    if (isBlockedByContext(para, start, end)) continue;

    const atParagraphStart = para.slice(0, start).trim().length === 0;
    candidates.push({
      start,
      end,
      consumeEnd,
      value: rawValue,
      chapter: ch,
      verse: v,
      hasSuffix,
      isGlued,
      atParagraphStart,
    });
  }

  return candidates;
}

/**
 * Checks whether a single paragraph starts with a valid verse number marker
 * (used both for detecting verse-numbered readings and separating leading thematic summaries).
 */
export function startsWithScriptureVerseNumber(para: string): boolean {
  const trimmed = (para ?? '').trim();
  if (!trimmed || isClosingReadingAcclamation(trimmed)) return false;
  const candidates = scanParagraphCandidates(trimmed);
  if (candidates.length === 0) return false;
  const first = candidates[0];
  if (!first.atParagraphStart) return false;
  if (first.isGlued && first.chapter === null) {
    // Leading glued number without space must be followed by an uppercase letter (e.g. "1Như", "13Chúa")
    const nextChar = trimmed[first.end] ?? '';
    if (!/\p{Lu}/u.test(nextChar)) return false;
  }
  return true;
}

/**
 * Determines whether a multi-paragraph reading genuinely carries Scripture verse numbering.
 * Patristic / unnumbered readings (e.g. Office of Readings II) return `false` so they pass
 * through untouched with 0 `verse` tokens.
 */
function hasScriptureVerseNumbering(paragraphs: string[]): boolean {
  const ascendingCandidates: number[] = [];

  for (const rawPara of paragraphs) {
    const para = (rawPara ?? '').trim();
    if (!para || isClosingReadingAcclamation(para)) continue;

    const candidates = scanParagraphCandidates(para);
    for (const c of candidates) {
      // 1. Any paragraph starting with a valid unguarded verse marker
      if (c.atParagraphStart) {
        if (!c.isGlued || c.chapter !== null || /\p{Lu}/u.test(para[c.end] ?? '')) {
          return true;
        }
      }
      // 2. Any explicit `ch,v` or `ch:v` marker in verse position (e.g. `1,15`, `2,1`, `1:15`)
      if (c.chapter !== null) {
        return true;
      }
      // 3. Collect unglued mid-paragraph candidates preceded by sentence/clause punctuation for ascending sequence check
      if (!c.isGlued && PUNCTUATION_BEFORE_VERSE_RE.test(para.slice(0, c.start))) {
        ascendingCandidates.push(c.verse);
      }
    }
  }

  // Check if there is an ascending sequence of at least 2 verse numbers (e.g. ... 2 ... 3 ...)
  for (let i = 0; i < ascendingCandidates.length; i++) {
    const a = ascendingCandidates[i];
    for (let j = i + 1; j < ascendingCandidates.length; j++) {
      const b = ascendingCandidates[j];
      if (b > a && b <= a + 5) {
        return true;
      }
    }
  }

  return false;
}

/**
 * Pure multi-paragraph Scripture verse tokenizer.
 *
 * - First detects whether the passage actually contains verse numbering; unnumbered Patristic
 *   readings (Reading II) return every paragraph verbatim as a single `{ type: 'text' }` token
 *   with 0 `verse` tokens.
 * - Tracks `(currentChapter, currentVerse)` across paragraphs so chapter transitions (`1,15` -> `2,1`),
 *   verse jumps at paragraph boundaries (`Xh 1,8-16.22` -> `^22 `), post-punctuation mid-paragraph
 *   verses (including commas like `, 16 vì...`, `, 2 kính...`), and sequential mid-clause verses
 *   are all tokenized accurately.
 * - Strictly enforces anti-false-positive guards (`> 176`, preceded-by and followed-by blocklists).
 */
export function formatScriptureVerses(paragraphs: string[]): ScriptureVerseToken[][] {
  if (!Array.isArray(paragraphs) || paragraphs.length === 0) {
    return [];
  }

  if (!hasScriptureVerseNumbering(paragraphs)) {
    return paragraphs.map((p) => (p ? [{ type: 'text', value: p }] : []));
  }

  let currentChapter: number | null = null;
  let currentVerse: number | null = null;

  return paragraphs.map((para) => {
    if (!para) return [];
    if (isClosingReadingAcclamation(para)) {
      return [{ type: 'text', value: para }];
    }

    const candidates = scanParagraphCandidates(para);
    if (candidates.length === 0) {
      return [{ type: 'text', value: para }];
    }

    const accepted: RawCandidate[] = [];

    for (let i = 0; i < candidates.length; i++) {
      const c = candidates[i];
      const before = para.slice(0, c.start);
      const afterChar = para[c.end] ?? '';

      let accept = false;

      if (c.chapter !== null) {
        // Explicit `ch,v` or `ch:v` (e.g. `1,15`, `2,1`, `1:15`, `49,9b`, `63,7`)
        if (
          c.atParagraphStart ||
          PUNCTUATION_BEFORE_VERSE_RE.test(before) ||
          currentChapter === null ||
          c.chapter === currentChapter ||
          c.chapter === currentChapter + 1
        ) {
          accept = true;
        }
      } else if (c.atParagraphStart) {
        // Paragraph-initial standalone verse number (e.g. `^22 ` in Xh 1,8-16.22, `^1 `, `^1Như`)
        if (!c.isGlued || /\p{Lu}/u.test(afterChar)) {
          accept = true;
        }
      } else {
        // Mid-paragraph standalone verse number
        const afterPunct = PUNCTUATION_BEFORE_VERSE_RE.test(before);
        if (c.isGlued) {
          // Glued mid-paragraph number (e.g. `2khi thấy`, `3Người ta` in Is 64): require strict sequential step
          if (currentVerse !== null && c.verse === currentVerse + 1) {
            accept = true;
          }
        } else if (currentVerse !== null) {
          const isExactNext = c.verse === currentVerse + 1;
          const isSmallForwardJump = c.verse > currentVerse && c.verse <= currentVerse + 5;
          const isSameVersePart = c.hasSuffix && c.verse === currentVerse;
          if (isExactNext || isSameVersePart) {
            accept = true;
          } else if (isSmallForwardJump && afterPunct) {
            accept = true;
          }
        } else if (afterPunct) {
          // First verse seen mid-paragraph (unnumbered opening verse followed by `2 ... 3 ...`)
          const hasPartner = candidates
            .slice(i + 1)
            .some((next) => next.chapter === null && next.verse > c.verse && next.verse <= c.verse + 5);
          if (hasPartner || c.verse <= 5) {
            accept = true;
          }
        }
      }

      if (accept) {
        accepted.push(c);
        if (c.chapter !== null) {
          currentChapter = c.chapter;
        }
        currentVerse = c.verse;
      }
    }

    if (accepted.length === 0) {
      return [{ type: 'text', value: para }];
    }

    const tokens: ScriptureVerseToken[] = [];
    let cursor = 0;

    for (const c of accepted) {
      if (c.start > cursor) {
        tokens.push({ type: 'text', value: para.slice(cursor, c.start) });
      }
      tokens.push({ type: 'verse', value: c.value });
      cursor = c.consumeEnd;
    }

    if (cursor < para.length) {
      tokens.push({ type: 'text', value: para.slice(cursor) });
    }

    return tokens;
  });
}

/**
 * Pure single-line poetic verse tokenizer for Responsorial Psalms (`Đáp ca`),
 * Mass Antiphons (`Điệp ca`), and Psalm Responses.
 * Detects leading and inline verse numbers (including 1- and 2-letter subdivisions such as
 * `1`, `2`, `8a`, `8b`, `12a`, `12b`, `3bc`, `4ab`, `3cd`, `16bc`) without requiring
 * multi-line sequence context, while strictly honoring PRECEDED_BY_GUARD_RE,
 * FOLLOWED_BY_GUARD_RE, ORDINAL_SUFFIX_RE, MAX_SCRIPTURE_VERSE, and range/decimal guards.
 */
export function formatPoeticLineVerses(line: string): ScriptureVerseToken[] {
  if (!line) return [];
  if (isClosingReadingAcclamation(line)) {
    return [{ type: 'text', value: line }];
  }

  const candidates = scanParagraphCandidates(line);
  if (candidates.length === 0) {
    return [{ type: 'text', value: line }];
  }

  const accepted: RawCandidate[] = [];
  let lastVerse: number | null = null;

  for (const c of candidates) {
    const before = line.slice(0, c.start);
    const afterChar = line[c.end] ?? '';
    const isUpperOrQuoteAfter = /[\p{Lu}"“‘'«(\[]/u.test(afterChar);

    let accept = false;

    if (c.atParagraphStart) {
      if (!c.isGlued || c.chapter !== null || isUpperOrQuoteAfter) {
        accept = true;
      }
    } else if (c.chapter !== null) {
      if (!c.isGlued || isUpperOrQuoteAfter) {
        accept = true;
      }
    } else if (c.hasSuffix) {
      if (!c.isGlued || isUpperOrQuoteAfter) {
        accept = true;
      }
    } else if (POETIC_PUNCTUATION_BEFORE_VERSE_RE.test(before)) {
      if (!c.isGlued || isUpperOrQuoteAfter) {
        accept = true;
      }
    } else if (
      !c.isGlued &&
      lastVerse !== null &&
      c.verse === lastVerse + 1 &&
      isUpperOrQuoteAfter
    ) {
      accept = true;
    }

    if (accept) {
      accepted.push(c);
      lastVerse = c.verse;
    }
  }

  if (accepted.length === 0) {
    return [{ type: 'text', value: line }];
  }

  const tokens: ScriptureVerseToken[] = [];
  let cursor = 0;

  for (const c of accepted) {
    if (c.start > cursor) {
      tokens.push({ type: 'text', value: line.slice(cursor, c.start) });
    }
    tokens.push({ type: 'verse', value: c.value });
    cursor = c.consumeEnd;
  }

  if (cursor < line.length) {
    tokens.push({ type: 'text', value: line.slice(cursor) });
  }

  return tokens;
}

/**
 * Separates a leading non-numbered thematic summary paragraph (`paragraphs[0]`) from
 * verse-numbered Scripture paragraphs (`paragraphs[1+]`), such as in `oor-readings-vi.json`
 * (`2026-12-29` `Cl 1,1-14`, `2026-12-30` `Cl 1,15 - 2,3`, etc.), so the summary can be
 * displayed in italic muted style ABOVE the bold `source` attribution line.
 */
export function extractLeadingReadingSummary(paragraphs: string[]): {
  summary: string | null;
  bodyParagraphs: string[];
} {
  const cleaned = (paragraphs ?? []).map((p) => (p ?? '').trim()).filter(Boolean);
  if (cleaned.length < 2) {
    return { summary: null, bodyParagraphs: cleaned };
  }
  const first = cleaned[0];
  const second = cleaned[1];
  if (
    !startsWithScriptureVerseNumber(first) &&
    !hasScriptureVerseNumbering([first]) &&
    startsWithScriptureVerseNumber(second)
  ) {
    return {
      summary: first,
      bodyParagraphs: cleaned.slice(1),
    };
  }
  return { summary: null, bodyParagraphs: cleaned };
}

/**
 * Resolves the canonical localized Line 1 reading label across all 5 supported languages
 * (`vi | en | fr | es | it`):
 * - Reading I -> `BÀI ĐỌC I` / `READING I` / `PREMIÈRE LECTURE` / `PRIMERA LECTURA` / `PRIMA LETTURA`
 * - Reading II -> `BÀI ĐỌC II` / `READING II` / `SECONDE LECTURE` / `SEGUNDA LECTURA` / `SECONDA LETTURA`
 * - Gospel -> `TIN MỪNG` / `GOSPEL` / `ÉVANGILE` / `EVANGELIO` / `VANGELO`
 * - Short Reading -> `LỜI CHÚA` / `SHORT READING` / `PAROLE DE DIEU` / `LECTURA BREVE` / `LETTURA BREVE`
 * Preserves optional trailing qualifiers such as `(Chọn I)` / `(Option I)` when present.
 */
export function getLocalizedReadingLabel(
  rawTitleOrPartType: string,
  lang: string,
  options?: { partType?: string }
): string {
  const raw = (rawTitleOrPartType ?? '').trim();
  const partType = (options?.partType ?? '').trim().toUpperCase();

  // Preserve optional parenthetical option/length qualifier such as "(Chọn I)" / "(Option A)" / "(Ngắn)"
  const qualifierMatch = raw.match(/\(([^()]{1,40})\)\s*$/);
  const qualifier =
    qualifierMatch &&
    /^(?:chọn|option|mẫu|ngắn|dài|short|long|breve|brève|larga|lunga|forma)\b/i.test(
      qualifierMatch[1].trim()
    )
      ? ` (${qualifierMatch[1].trim()})`
      : '';

  if (
    partType === 'GOSPEL' ||
    /^(?:tin\s+mừng|gospel|évangile|evangelio|vangelo)\b/i.test(raw)
  ) {
    return `${uiLabel(lang, 'readingLabelGospel')}${qualifier}`;
  }

  if (
    partType === 'SECOND_READING' ||
    /^(?:bài\s+đọc\s*(?:2|ii)|second\s+reading|reading\s*(?:2|ii)|seconde\s+lecture|deuxième\s+lecture|segunda\s+lectura|seconda\s+lettura)\b/i.test(
      raw
    )
  ) {
    return `${uiLabel(lang, 'readingLabelSecond')}${qualifier}`;
  }

  if (
    partType === 'FIRST_READING' ||
    /^(?:bài\s+đọc(?:\s*(?:1|i))?(?:\s*\(|$)|first\s+reading|reading\s*(?:1|i)|première\s+lecture|primera\s+lectura|prima\s+lettura)\b/i.test(
      raw
    )
  ) {
    return `${uiLabel(lang, 'readingLabelFirst')}${qualifier}`;
  }

  if (
    /^(?:lời\s+chúa|bài\s+đọc\s+ngắn|short\s+reading|parole\s+de\s+dieu|lectura\s+breve|lettura\s+breve)\b/i.test(
      raw
    )
  ) {
    return `${uiLabel(lang, 'readingLabelShort')}${qualifier}`;
  }

  return raw;
}

export interface ScriptureVerseTextProps {
  tokens?: ScriptureVerseToken[];
  text?: string;
  enableVerseNumbers?: boolean;
}

function renderVerseTokensWithWordPairing(
  tokens: ScriptureVerseToken[],
  renderText?: (chunk: string) => React.ReactNode
): React.ReactElement {
  const emitText = (chunk: string): React.ReactNode =>
    renderText ? renderText(chunk) : chunk;

  const children: React.ReactNode[] = [];

  for (let i = 0; i < tokens.length; i += 1) {
    const tok = tokens[i];
    if (tok.type === 'verse') {
      const supEl = React.createElement(
        'sup',
        {
          'data-scripture-verse': 'true',
          className: VERSE_SUP_CLASS_NAME,
        },
        tok.value
      );
      const nextTok = tokens[i + 1];
      if (nextTok && nextTok.type === 'text') {
        const wordMatch = nextTok.value.match(/^\s*(\S+)([\s\S]*)$/);
        if (wordMatch) {
          const [, firstWord, rest] = wordMatch;
          children.push(
            React.createElement(
              'span',
              {
                key: `v-${i}`,
                className: 'whitespace-nowrap',
              },
              supEl,
              emitText(firstWord)
            )
          );
          if (rest) {
            children.push(
              React.createElement(React.Fragment, { key: `r-${i}` }, emitText(rest))
            );
          }
          i += 1;
          continue;
        }
      }
      children.push(React.cloneElement(supEl, { key: `v-${i}` }));
    } else {
      children.push(
        React.createElement(React.Fragment, { key: `t-${i}` }, emitText(tok.value))
      );
    }
  }

  return React.createElement(React.Fragment, null, ...children);
}

/**
 * Safe React renderer for tokenized Scripture text (ZERO `dangerouslySetInnerHTML`).
 * Renders each `verse` token as a subtle rubric superscript `<sup>` paired cleanly with the
 * immediately following non-whitespace word via `whitespace-nowrap`.
 */
export function ScriptureVerseText({
  tokens,
  text,
  enableVerseNumbers = true,
}: ScriptureVerseTextProps): React.ReactElement {
  const resolvedTokens: ScriptureVerseToken[] =
    tokens ??
    (text
      ? enableVerseNumbers
        ? (formatScriptureVerses([text])[0] ?? [{ type: 'text', value: text }])
        : [{ type: 'text', value: text }]
      : []);

  return renderVerseTokensWithWordPairing(resolvedTokens);
}

export interface PoeticVerseLineProps {
  text: string;
  tokens?: ScriptureVerseToken[];
  renderText?: (chunk: string) => React.ReactNode;
}

/**
 * Safe React renderer for poetic liturgical lines (Responsorial Psalm stanzas, Mass Antiphons,
 * Psalm Responses) with synchronized `<sup>` verse numbers paired cleanly with the following word.
 */
export function PoeticVerseLine({
  text,
  tokens,
  renderText,
}: PoeticVerseLineProps): React.ReactElement {
  const resolvedTokens = tokens ?? formatPoeticLineVerses(text);
  return renderVerseTokensWithWordPairing(resolvedTokens, renderText);
}

export interface ScriptureReadingParagraphsProps {
  paragraphs: string[];
  className?: string;
  paragraphClassName?: string;
  enableVerseNumbers?: boolean;
  highlightClosingAcclamation?: boolean;
}

/**
 * Reusable multi-paragraph Scripture reading body renderer.
 * Runs `formatScriptureVerses` across all body paragraphs together for accurate cross-paragraph
 * `(chapter, verse)` tracking, and preserves prominent rubric styling for closing acclamations
 * such as "Đó là Lời Chúa." / "The word of the Lord.".
 */
export function ScriptureReadingParagraphs({
  paragraphs,
  className = 'space-y-3',
  paragraphClassName = 'font-reader m-0 leading-[var(--v-reader-lh)]',
  enableVerseNumbers = true,
  highlightClosingAcclamation = true,
}: ScriptureReadingParagraphsProps): React.ReactElement | null {
  const cleaned = (paragraphs ?? []).map((p) => (p ?? '').trim()).filter(Boolean);
  if (cleaned.length === 0) return null;

  const tokenizedList = enableVerseNumbers
    ? formatScriptureVerses(cleaned)
    : cleaned.map((p): ScriptureVerseToken[] => [{ type: 'text', value: p }]);

  return React.createElement(
    'div',
    { className },
    ...cleaned.map((para, idx) => {
      if (highlightClosingAcclamation && isClosingReadingAcclamation(para)) {
        return React.createElement(
          'p',
          {
            key: idx,
            'data-liturgy-block': 'reading-acclamation',
            className: 'font-reader m-0 italic font-medium leading-[var(--v-reader-lh)]',
            style: { color: 'var(--v-rubric)' },
          },
          para
        );
      }
      return React.createElement(
        'p',
        {
          key: idx,
          className: paragraphClassName,
        },
        React.createElement(ScriptureVerseText, {
          tokens: tokenizedList[idx] ?? [{ type: 'text', value: para }],
        })
      );
    })
  );
}
