import type { HourSectionItem, StructuredLiturgyBlock } from '../types/liturgy';
import {
  astNodesToPlainText,
  escapeHtmlText,
  isRichHtmlContent,
  parseSanitizedHtmlToAst,
  plainTextToRichHtml,
  sanitizeRichTextHtml,
  serializeRichTextAst,
  type RichTextAstNode,
} from '../lib/rich-text-sanitizer';

export interface SafeInlineRun {
  text: string;
  rubric?: boolean;
  bold?: boolean;
  italic?: boolean;
  pauseMarker?: boolean;
}

export type FormattingToolbarAction =
  | 'RUBRIC'
  | 'BOLD'
  | 'ITALIC'
  | 'STANZA_BREAK'
  | 'CROSS_SYMBOL'
  | 'VERSICLE_RESPONSE';

export interface FormattingSelectionResult {
  nextValue: string;
  nextSelectionStart: number;
  nextSelectionEnd: number;
}

export interface ParseSafeLiturgicalInlineOptions {
  /**
   * When true (default for Psalms, Canticles, verses, and liturgical prayers),
   * single asterisks (*) and daggers (†) are strictly treated as liturgical pause markers
   * and NEVER parsed as Markdown italics.
   */
  preserveLiturgicalAsterisk?: boolean;
}

/**
 * Safely tokenizes lightweight liturgical inline markers:
 * - [red]...[/red] -> liturgical rubric red
 * - **...** -> bold
 * - Liturgical pause markers (`*` and `†`) -> preserved verbatim (never turned into italic `<em>`)
 * - Tight editor-only `*word*` (no inner leading/trailing spaces) -> italic only when
 *   `preserveLiturgicalAsterisk` is false.
 * Never produces raw HTML; returns plain text runs for React JSX rendering.
 */
export function parseSafeLiturgicalInline(
  input: string,
  options?: ParseSafeLiturgicalInlineOptions
): SafeInlineRun[] {
  if (!input) return [];
  const preserveAsterisk = Boolean(options?.preserveLiturgicalAsterisk);

  // When preserving liturgical asterisks (Psalms, Canticles, verses, prayers):
  // NEVER parse single `*...*` as italic; preserve `*` and `†` as liturgical pause markers.
  // Even in general mode, only tight non-space-bounded `*word*` can be italic, so spaced
  // liturgical pauses (` * ... * `) and daggers (`†`) NEVER trigger italics anywhere.
  const pattern = preserveAsterisk
    ? /(\[red\]([\s\S]*?)\[\/red\]|\*\*([^*\n]+?)\*\*|([*†]))/g
    : /(\[red\]([\s\S]*?)\[\/red\]|\*\*([^*\n]+?)\*\*|(?<!\w)\*(?!\s)([^*\n]*?[^\s*])\*(?!\w)|([*†]))/g;

  const runs: SafeInlineRun[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(input)) !== null) {
    if (match.index > lastIndex) {
      runs.push({ text: input.slice(lastIndex, match.index) });
    }
    if (match[2] !== undefined) {
      runs.push({ text: match[2], rubric: true, italic: true });
    } else if (match[3] !== undefined) {
      runs.push({ text: match[3], bold: true });
    } else if (!preserveAsterisk && match[4] !== undefined) {
      runs.push({ text: match[4], italic: true });
    } else {
      const pauseChar = preserveAsterisk ? match[4] : match[5];
      if (pauseChar) {
        runs.push({ text: pauseChar, pauseMarker: true });
      }
    }
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < input.length) {
    runs.push({ text: input.slice(lastIndex) });
  }

  return runs;
}

/**
 * Applies a 1-tap formatting toolbar action to a plain textarea string,
 * preserving intuitive cursor/selection positions for non-technical editors.
 */
export function applyFormattingAction(
  value: string,
  selStart: number,
  selEnd: number,
  action: FormattingToolbarAction
): FormattingSelectionResult {
  const start = Math.max(0, Math.min(selStart, value.length));
  const end = Math.max(start, Math.min(selEnd, value.length));
  const before = value.slice(0, start);
  const selected = value.slice(start, end);
  const after = value.slice(end);

  const wrap = (prefix: string, suffix: string, placeholder: string): FormattingSelectionResult => {
    const body = selected || placeholder;
    const inserted = `${prefix}${body}${suffix}`;
    const nextValue = `${before}${inserted}${after}`;
    const innerStart = start + prefix.length;
    return {
      nextValue,
      nextSelectionStart: innerStart,
      nextSelectionEnd: innerStart + body.length,
    };
  };

  switch (action) {
    case 'RUBRIC':
      return wrap('[red]', '[/red]', 'Chỉ dẫn phụng vụ');
    case 'BOLD':
      return wrap('**', '**', 'Câu nhấn mạnh');
    case 'ITALIC':
      return wrap('*', '*', 'Chữ nghiêng');
    case 'STANZA_BREAK': {
      const prefix = before.endsWith('\n\n') ? '' : before.endsWith('\n') ? '\n' : '\n\n';
      const nextValue = `${before}${prefix}${after}`;
      const caret = before.length + prefix.length;
      return { nextValue, nextSelectionStart: caret, nextSelectionEnd: caret };
    }
    case 'CROSS_SYMBOL': {
      const inserted = '✠ ';
      const nextValue = `${before}${inserted}${selected}${after}`;
      const caret = start + inserted.length + selected.length;
      return { nextValue, nextSelectionStart: caret, nextSelectionEnd: caret };
    }
    case 'VERSICLE_RESPONSE': {
      const leading = before.length > 0 && !before.endsWith('\n') ? '\n' : '';
      const inserted = selected
        ? `${leading}℣. ${selected}\n℟. `
        : `${leading}℣. \n℟. `;
      const nextValue = `${before}${inserted}${after}`;
      const caret = selected
        ? start + inserted.length
        : start + leading.length + 3;
      return { nextValue, nextSelectionStart: caret, nextSelectionEnd: caret };
    }
  }
}

const SECTION_HEADING_PATTERNS: { re: RegExp; id: string; canonicalVi: string; canonicalEn: string }[] = [
  {
    re: /^(?:mở\s+đầu|giáo\s+đầu|opening|introduction)(?:\s*[:.\-–—].*)?$/i,
    id: 'opening',
    canonicalVi: 'Mở đầu',
    canonicalEn: 'Opening',
  },
  {
    re: /^(?:thánh\s+vịnh\s+giáo\s+đầu|thánh\s+vịnh\s+đáp\s+ca|thánh\s+vịnh\s+mời\s+gọi|(?:giáo\s+đầu\s+)?kinh\s+mời\s+gọi(?:\s*\(giáo\s+đầu\))?|invitatory)(?:\s*[:.\-–—].*)?$/i,
    id: 'invitatory',
    canonicalVi: 'Thánh vịnh giáo đầu',
    canonicalEn: 'Invitatory Psalm',
  },
  {
    re: /^(?:thánh\s+thi|hymn)(?:\s*[:.\-–—].*)?$/i,
    id: 'hymn',
    canonicalVi: 'Thánh thi',
    canonicalEn: 'Hymn',
  },
  {
    re: /^(?:thánh\s+vịnh(?:\s+(?:1|2|3|i|ii|iii|\d+))?|thánh\s+ca\s+cựu\s+ước|thánh\s+ca\s+tân\s+ước|psalm(?:\s+\d+)?|canticle)(?:\s*[:.\-–—(].*)?$/i,
    id: 'psalm',
    canonicalVi: 'Thánh vịnh',
    canonicalEn: 'Psalm',
  },
  {
    re: /^(?:đọc\s+sách\s+ngắn|lời\s+chúa|bài\s+đọc(?:\s+ngắn|\s+i|\s+ii|\s+1|\s+2)?|short\s+reading|scripture\s+reading)(?:\s*[:.\-–—].*)?$/i,
    id: 'reading',
    canonicalVi: 'Đọc sách ngắn',
    canonicalEn: 'Short Reading',
  },
  {
    re: /^(?:xướng\s+đáp(?:\s+ngắn)?|responsory)(?:\s*[:.\-–—].*)?$/i,
    id: 'responsory',
    canonicalVi: 'Xướng đáp',
    canonicalEn: 'Responsory',
  },
  {
    re: /^(?:thánh\s+ca\s+tin\s+mừng|benedictus|magnificat|nunc\s+dimittis|gospel\s+canticle)(?:\s*[:.\-–—].*)?$/i,
    id: 'gospel-canticle',
    canonicalVi: 'Thánh ca Tin Mừng',
    canonicalEn: 'Gospel Canticle',
  },
  {
    re: /^(?:lời\s+cầu|lời\s+nguyện\s+tín\s+hữu|intercessions?)(?:\s*[:.\-–—].*)?$/i,
    id: 'intercessions',
    canonicalVi: 'Lời cầu',
    canonicalEn: 'Intercessions',
  },
  {
    re: /^(?:lời\s+nguyện(?:\s+kết)?|kết\s+thúc|kinh\s+lạy\s+cha|ca\s+vãn\s+kính\s+đức\s+mẹ|concluding\s+prayer|conclusion|marian\s+antiphon)(?:\s*[:.\-–—].*)?$/i,
    id: 'concluding-prayer',
    canonicalVi: 'Lời nguyện kết',
    canonicalEn: 'Concluding Prayer',
  },
];

const PSALM_PRAYER_PREFIX_RE =
  /^(?:Psalm[- ]prayer|Lời\s+nguyện\s+(?:sau\s+)?Thánh\s+[Vv]ịnh|Oraison\s+psalmique|Oración\s+sálmica|Orazione\s+salmica)\s*:\s*([\s\S]+)$/i;

const SPECIAL_LINE_START_RE =
  /^(?:Chủ\s+sự|Cộng\s+đoàn|Tất\s+cả|Xướng\s+đáp|Xướng|Đáp|XĐ|X|Đ|ĐC(?:\s*\d+)?|Điệp\s+ca(?:\s*\d+)?|℣\.?|℟\.?|V\.\/|R\.\/|✠|\(|\[red\]|Thinh\s+lặng|Sau\s+đó|Nếu\s+có|Trong\s+mùa|Mùa\s+Chay|Mùa\s+Phục\s+Sinh|Vinh\s+danh\s+Chúa\s+Cha|Psalm[- ]prayer\s*:|Lời\s+nguyện\s+(?:sau\s+)?Thánh\s+[Vv]ịnh\s*:|Oraison\s+psalmique\s*:|Oración\s+sálmica\s*:|Orazione\s+salmica\s*:)/i;

const SENTENCE_TERMINATOR_RE = /[.!?;:…»”")]$/;

/**
 * Cleans raw text copied from PDF files (Sách Kinh Phụng Vụ, Sách Lễ, Sổ Tay Kinh):
 * - Removes control chars, soft hyphens, and collapses repeated horizontal spaces
 * - Joins accidental mid-sentence PDF line breaks while preserving stanza breaks,
 *   liturgical cue lines (Chủ sự:, Cộng đoàn:, X:, Đ:, ℣., ℟., ĐC:), section headings,
 *   and short poetic verse lines.
 */
export function cleanRawPdfText(raw: string): string {
  if (!raw) return '';
  const normalized = raw
    .replace(/\u00ad/g, '') // soft hyphen
    .replace(/\r\n?/g, '\n')
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  const rawParagraphs = normalized.split(/\n{2,}/);
  const cleanedParagraphs: string[] = [];

  for (const para of rawParagraphs) {
    const rawLines = para
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    if (rawLines.length === 0) continue;

    // Detect if this paragraph is poetic/psalm verses (short lines with capitalized or poetic cadence)
    const avgLen =
      rawLines.reduce((sum, l) => sum + l.length, 0) / Math.max(1, rawLines.length);
    const hasHeadingOrCue = rawLines.some(
      (l) => SPECIAL_LINE_START_RE.test(l) || Boolean(matchSectionHeading(l))
    );
    const looksLikePoetry =
      rawLines.length >= 2 &&
      !hasHeadingOrCue &&
      avgLen <= 56 &&
      rawLines.filter((l) => /[,.;!?]$/.test(l) || /^[A-ZÀ-Ỹ]/.test(l)).length >=
        Math.ceil(rawLines.length * 0.6);

    if (looksLikePoetry) {
      cleanedParagraphs.push(rawLines.join('\n'));
      continue;
    }

    const mergedLines: string[] = [];
    for (const line of rawLines) {
      if (mergedLines.length === 0) {
        mergedLines.push(line);
        continue;
      }

      const prev = mergedLines[mergedLines.length - 1];
      const prevIsHeading = Boolean(matchSectionHeading(prev));
      const currIsHeading = Boolean(matchSectionHeading(line));
      const currIsCue = SPECIAL_LINE_START_RE.test(line);
      const prevIsParentheticalRubric = /^\(.*\)$/.test(prev);
      const currIsParentheticalRubric = /^\(.*\)$/.test(line);

      // Join hyphenated PDF word split across lines (e.g. "truyền-\ngiáo")
      if (/[a-zà-ỹ]-$/i.test(prev) && /^[a-zà-ỹ]/i.test(line) && !currIsCue) {
        mergedLines[mergedLines.length - 1] = `${prev.slice(0, -1)}${line}`;
        continue;
      }

      // Join mid-sentence broken PDF lines when neither line is a cue/heading and prev lacks terminal punctuation
      const shouldJoinBrokenSentence =
        !prevIsHeading &&
        !currIsHeading &&
        !currIsCue &&
        !prevIsParentheticalRubric &&
        !currIsParentheticalRubric &&
        !SENTENCE_TERMINATOR_RE.test(prev) &&
        (/^[a-zà-ỹ0-9,;)]/.test(line) || prev.length > 58);

      if (shouldJoinBrokenSentence) {
        mergedLines[mergedLines.length - 1] = `${prev} ${line}`;
      } else {
        mergedLines.push(line);
      }
    }

    cleanedParagraphs.push(mergedLines.join('\n'));
  }

  return cleanedParagraphs.join('\n\n').trim();
}

export function matchSectionHeading(
  line: string
): { id: string; title: string; canonicalEn: string } | null {
  const trimmed = line.trim().replace(/^#+\s*/, '');
  if (!trimmed || trimmed.length > 88) return null;
  for (const spec of SECTION_HEADING_PATTERNS) {
    if (spec.re.test(trimmed)) {
      const normalizedTitle =
        spec.id === 'invitatory' &&
        /^(?:thánh\s+vịnh\s+mời\s+gọi|(?:giáo\s+đầu\s+)?kinh\s+mời\s+gọi(?:\s*\(giáo\s+đầu\))?)$/i.test(
          trimmed
        )
          ? spec.canonicalVi
          : trimmed;
      return { id: spec.id, title: normalizedTitle, canonicalEn: spec.canonicalEn };
    }
  }
  return null;
}

const RUBRIC_CUE_LINE_RE =
  /^(?:Thinh\s+lặng|Sau\s+đó|Nếu\s+có|Nếu\s+đọc|Trong\s+mùa|Mùa\s+Chay|Mùa\s+Phục\s+Sinh|Đứng|Ngồi|Quỳ|Làm\s+dấu\s+Thánh\s+Giá|Cúi\s+đầu|Silent\s+pause|All\s+stand|All\s+kneel)/i;

function groupTopLevelRichNodes(ast: RichTextAstNode[]): RichTextAstNode[] {
  const BLOCK_TAGS = new Set(['p', 'div', 'ul', 'ol', 'blockquote']);
  const grouped: RichTextAstNode[] = [];
  let inlineBuf: RichTextAstNode[] = [];

  const flushInline = () => {
    if (inlineBuf.length === 0) return;
    const plain = astNodesToPlainText(inlineBuf).trim();
    if (plain) {
      grouped.push({
        type: 'element',
        tag: 'p',
        children: inlineBuf,
      });
    }
    inlineBuf = [];
  };

  for (const node of ast) {
    if (node.type === 'element' && BLOCK_TAGS.has(node.tag)) {
      flushInline();
      grouped.push(node);
    } else {
      inlineBuf.push(node);
    }
  }
  flushInline();
  return grouped;
}

function parseRichHtmlToBlocks(rawHtml: string): StructuredLiturgyBlock[] {
  const ast = parseSanitizedHtmlToAst(rawHtml);
  const topBlocks = groupTopLevelRichNodes(ast);
  const blocks: StructuredLiturgyBlock[] = [];

  for (const node of topBlocks) {
    const plain = astNodesToPlainText([node]).trim();
    if (!plain) continue;
    const html = serializeRichTextAst([node]);

    const antiphonMatch = plain.match(/^(?:ĐC|Điệp\s+ca)(?:\s*(\d+))?\s*[:.]\s*([\s\S]+)$/i);
    if (antiphonMatch && node.type === 'element' && (node.tag === 'p' || node.tag === 'div')) {
      blocks.push({
        type: 'antiphon',
        label: antiphonMatch[1] ? `ĐC ${antiphonMatch[1]}` : 'ĐC',
        text: antiphonMatch[2].trim(),
        html,
      });
      continue;
    }

    if (/^Vinh\s+danh\s+Chúa\s+Cha|^Glory\s+be\s+to\s+the\s+Father|^Gloria\s+Patri/i.test(plain)) {
      blocks.push({
        type: 'doxology',
        text: plain,
        html,
      });
      continue;
    }

    const psalmPrayerHtmlMatch = plain.match(PSALM_PRAYER_PREFIX_RE);
    if (psalmPrayerHtmlMatch && node.type === 'element' && (node.tag === 'p' || node.tag === 'div')) {
      const prayerText = psalmPrayerHtmlMatch[1].trim();
      if (prayerText) {
        blocks.push({
          type: 'paragraph',
          label: 'PSALM_PRAYER',
          text: prayerText,
        });
      }
      continue;
    }

    blocks.push({
      type: 'paragraph',
      role: 'ALL',
      text: plain,
      html,
    });
  }

  return blocks;
}

/**
 * Converts normalized editor text (either rich WYSIWYG HTML or plain text with [red], **, *, ℣., ℟., Chủ sự:, Cộng đoàn:, ĐC:)
 * into StructuredLiturgyBlock[] for direct rendering via StructuredLiturgyRenderer and CMS storage.
 */
export function parseEditorTextToBlocks(rawText: string): StructuredLiturgyBlock[] {
  if (!rawText || !rawText.trim()) return [];
  if (isRichHtmlContent(rawText)) {
    return parseRichHtmlToBlocks(rawText);
  }

  const cleaned = cleanRawPdfText(rawText);
  if (!cleaned) return [];

  const blocks: StructuredLiturgyBlock[] = [];
  const paragraphs = cleaned.split(/\n{2,}/);
  let choirToggle = 0;

  for (const para of paragraphs) {
    const lines = para
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) continue;

    // Check if the entire paragraph is a pure stanza of verse lines (2+ non-cue lines)
    const hasCueLines = lines.some(
      (l) =>
        /^(?:Chủ\s+sự|Cộng\s+đoàn|Xướng\s+đáp|Xướng|Đáp|XĐ|X|Đ|℣\.?|℟\.?|V\.\/|R\.\/|ĐC(?:\s*\d+)?|Điệp\s+ca(?:\s*\d+)?)\s*[:.]?/i.test(
          l
        ) ||
        PSALM_PRAYER_PREFIX_RE.test(l) ||
        /^\(.*\)$/.test(l) ||
        /^\[red\].*\[\/red\]$/i.test(l) ||
        RUBRIC_CUE_LINE_RE.test(l)
    );

    if (!hasCueLines && lines.length >= 2) {
      choirToggle += 1;
      blocks.push({
        type: 'verse',
        role: choirToggle % 2 === 1 ? 'CHOIR_1' : 'CHOIR_2',
        stanza: choirToggle,
        lines,
      });
      continue;
    }

    // Parse line by line, pairing consecutive Chủ sự / Cộng đoàn or Xướng / Đáp or ℣ / ℟
    let i = 0;
    while (i < lines.length) {
      const line = lines[i];

      // Full-line [red]...[/red] rubric
      const redTagMatch = line.match(/^\[red\]([\s\S]+)\[\/red\]$/i);
      if (redTagMatch) {
        blocks.push({ type: 'rubric', text: redTagMatch[1].trim() });
        i += 1;
        continue;
      }

      // Parenthetical ritual instruction (e.g. "(Thinh lặng giây lát...)" or "(Đứng)")
      if (/^\([^()]{2,180}\)$/.test(line)) {
        blocks.push({ type: 'rubric', text: line });
        i += 1;
        continue;
      }

      // Standalone rubric cue sentence ("Thinh lặng giây lát để xét mình...")
      if (RUBRIC_CUE_LINE_RE.test(line)) {
        blocks.push({ type: 'rubric', text: line });
        i += 1;
        continue;
      }

      // Antiphon line: "ĐC 1: ..." / "Điệp ca: ..."
      const antiphonMatch = line.match(/^(?:ĐC|Điệp\s+ca)(?:\s*(\d+))?\s*[:.]\s*(.+)$/i);
      if (antiphonMatch) {
        blocks.push({
          type: 'antiphon',
          label: antiphonMatch[1] ? `ĐC ${antiphonMatch[1]}` : 'ĐC',
          text: antiphonMatch[2].trim(),
        });
        i += 1;
        continue;
      }

      // Doxology line
      if (/^Vinh\s+danh\s+Chúa\s+Cha|^Glory\s+be\s+to\s+the\s+Father|^Gloria\s+Patri/i.test(line)) {
        blocks.push({ type: 'doxology', text: line });
        i += 1;
        continue;
      }

      // XĐ: line (Responsory combined cue)
      const xdMatch = line.match(/^(?:XĐ|Xướng\s+đáp)\s*[:.]\s*(.+)$/i);
      if (xdMatch) {
        blocks.push({
          type: 'rubric',
          label: 'RESPONSORY_XD',
          text: xdMatch[1].trim(),
        });
        i += 1;
        continue;
      }

      // Leader / Versicle line: Chủ sự:, Xướng:, X:, ℣., V./
      const leaderMatch = line.match(
        /^(Chủ\s+sự|Xướng|X|℣|V\.\/)\s*[:.]?\s*(.+)$/i
      );
      if (leaderMatch) {
        const cueToken = leaderMatch[1];
        const leaderText = leaderMatch[2].trim();
        const isResponsory = /^(?:Xướng|X|℣|V\.\/)$/i.test(cueToken);

        // Check if next line is the matching Response (Cộng đoàn:, Đáp:, Đ:, ℟., R./)
        const nextLine = lines[i + 1];
        const peopleMatch = nextLine?.match(
          /^(?:Cộng\s+đoàn|Đáp|Đ|℟|R\.\/)\s*[:.]?\s*(.+)$/i
        );
        if (peopleMatch) {
          blocks.push({
            type: 'response',
            role: 'PRESIDER',
            ...(isResponsory ? { label: 'RESPONSORY' } : {}),
            leader: leaderText,
            people: peopleMatch[1].trim(),
          });
          i += 2;
          continue;
        }

        blocks.push({
          type: 'response',
          role: 'PRESIDER',
          ...(isResponsory ? { label: 'RESPONSORY' } : {}),
          leader: leaderText,
        });
        i += 1;
        continue;
      }

      // Standalone Response line: Cộng đoàn:, Đáp:, Đ:, ℟., R./
      const peopleOnlyMatch = line.match(
        /^(Cộng\s+đoàn|Đáp|Đ|℟|R\.\/)\s*[:.]?\s*(.+)$/i
      );
      if (peopleOnlyMatch) {
        const isResponsory = /^(?:Đáp|Đ|℟|R\.\/)$/i.test(peopleOnlyMatch[1]);
        blocks.push({
          type: 'response',
          role: 'CONGREGATION',
          ...(isResponsory ? { label: 'RESPONSORY' } : {}),
          people: peopleOnlyMatch[2].trim(),
        });
        i += 1;
        continue;
      }

      // Optional Psalm-prayer line across all 5 languages
      const psalmPrayerMatch = line.match(PSALM_PRAYER_PREFIX_RE);
      if (psalmPrayerMatch) {
        const prayerText = psalmPrayerMatch[1].trim();
        if (prayerText) {
          blocks.push({
            type: 'paragraph',
            label: 'PSALM_PRAYER',
            text: prayerText,
          });
        }
        i += 1;
        continue;
      }

      // Inline rubric prefix inside a regular line or regular paragraph
      blocks.push({
        type: 'paragraph',
        role: 'ALL',
        text: line,
      });
      i += 1;
    }
  }

  return blocks;
}

export interface SmartFormattedHourResult {
  cleanedText: string;
  sections: HourSectionItem[];
  detectedSectionCount: number;
  detectedRubricCount: number;
}

/**
 * Smart Paste & Auto-Format for full Liturgy of the Hours pastes:
 * Cleans broken PDF lines, highlights liturgical rubrics, and automatically splits
 * recognized canonical sections (Mở đầu, Thánh thi, Thánh vịnh 1-3, Đọc sách ngắn,
 * Xướng đáp, Thánh ca Tin Mừng, Lời cầu, Lời nguyện kết).
 */
export function smartFormatLiturgicalHour(
  rawText: string,
  lang: string = 'vi'
): SmartFormattedHourResult {
  if (!rawText || !rawText.trim()) {
    return { cleanedText: '', sections: [], detectedSectionCount: 0, detectedRubricCount: 0 };
  }

  if (isRichHtmlContent(rawText)) {
    const sanitized = sanitizeRichTextHtml(rawText);
    const topNodes = groupTopLevelRichNodes(parseSanitizedHtmlToAst(sanitized));
    const buckets: { id: string; title: string; titleEn: string; nodes: RichTextAstNode[] }[] = [];
    const usedIds = new Map<string, number>();

    const nextUniqueId = (baseId: string) => {
      const count = (usedIds.get(baseId) ?? 0) + 1;
      usedIds.set(baseId, count);
      return count === 1 ? baseId : `${baseId}-${count}`;
    };

    for (const node of topNodes) {
      const plain = astNodesToPlainText([node]).trim();
      if (!plain) continue;
      const isSingleLineParagraph =
        node.type === 'element' &&
        (node.tag === 'p' || node.tag === 'div') &&
        !plain.includes('\n');
      const heading = isSingleLineParagraph ? matchSectionHeading(plain) : null;
      if (heading) {
        buckets.push({
          id: nextUniqueId(heading.id),
          title: heading.title,
          titleEn: heading.canonicalEn,
          nodes: [],
        });
        continue;
      }
      if (buckets.length === 0) {
        buckets.push({
          id: nextUniqueId('section'),
          title: lang === 'vi' ? 'Phần kinh chính' : 'Main Section',
          titleEn: 'Main Section',
          nodes: [],
        });
      }
      buckets[buckets.length - 1].nodes.push(node);
    }

    let rubricCount = 0;
    const sections: HourSectionItem[] = buckets
      .map((bucket) => {
        const bucketHtml = serializeRichTextAst(bucket.nodes);
        const blocks = parseRichHtmlToBlocks(bucketHtml);
        rubricCount += blocks.filter(
          (b) =>
            b.type === 'rubric' ||
            b.type === 'response' ||
            (b.html && /#991B1B|var\(--v-rubric\)/i.test(b.html))
        ).length;
        return {
          id: bucket.id,
          titleByLang: {
            [lang]: bucket.title,
            ...(lang !== 'en' ? { en: bucket.titleEn } : {}),
          },
          blocksByLang: {
            [lang]: blocks,
          },
        };
      })
      .filter((sec) => (sec.blocksByLang[lang]?.length ?? 0) > 0);

    return {
      cleanedText: sanitized,
      sections,
      detectedSectionCount: sections.length,
      detectedRubricCount: rubricCount,
    };
  }

  const cleanedText = cleanRawPdfText(rawText);
  if (!cleanedText) {
    return { cleanedText: '', sections: [], detectedSectionCount: 0, detectedRubricCount: 0 };
  }

  const lines = cleanedText.split('\n');
  const buckets: { id: string; title: string; titleEn: string; lines: string[] }[] = [];
  const usedIds = new Map<string, number>();

  const nextUniqueId = (baseId: string) => {
    const count = (usedIds.get(baseId) ?? 0) + 1;
    usedIds.set(baseId, count);
    return count === 1 ? baseId : `${baseId}-${count}`;
  };

  for (const line of lines) {
    const heading = matchSectionHeading(line);
    if (heading) {
      buckets.push({
        id: nextUniqueId(heading.id),
        title: heading.title,
        titleEn: heading.canonicalEn,
        lines: [],
      });
      continue;
    }

    if (buckets.length === 0) {
      buckets.push({
        id: nextUniqueId('section'),
        title: lang === 'vi' ? 'Phần kinh chính' : 'Main Section',
        titleEn: 'Main Section',
        lines: [],
      });
    }
    buckets[buckets.length - 1].lines.push(line);
  }

  let rubricCount = 0;
  const sections: HourSectionItem[] = buckets
    .map((bucket) => {
      const bodyText = bucket.lines.join('\n').trim();
      const blocks = parseEditorTextToBlocks(bodyText);
      rubricCount += blocks.filter(
        (b) =>
          b.type === 'rubric' ||
          b.type === 'response' ||
          (b.text && /\[red\]/.test(b.text))
      ).length;
      return {
        id: bucket.id,
        titleByLang: {
          [lang]: bucket.title,
          ...(lang !== 'en' ? { en: bucket.titleEn } : {}),
        },
        blocksByLang: {
          [lang]: blocks,
        },
      };
    })
    .filter((sec) => (sec.blocksByLang[lang]?.length ?? 0) > 0);

  return {
    cleanedText,
    sections,
    detectedSectionCount: sections.length,
    detectedRubricCount: rubricCount,
  };
}

function singleBlockToPlainEditorText(block: StructuredLiturgyBlock): string {
  if (block.type === 'rubric') {
    if (block.label === 'RESPONSORY_XD' && block.text) {
      return `XĐ: ${block.text}`;
    }
    if (block.label === 'RESPONSORY_X' && block.text) {
      return `X: ${block.text}`;
    }
    if (block.label === 'RESPONSORY_D' && block.text) {
      return `Đ: ${block.text}`;
    }
    if (block.text) {
      return /^\(.*\)$/.test(block.text) ? block.text : `[red]${block.text}[/red]`;
    }
    return '';
  }

  if (block.type === 'antiphon' && block.text) {
    const tag = block.label ? block.label.replace(/:$/, '') : 'ĐC';
    return `${tag}: ${block.text}`;
  }

  if (block.type === 'response') {
    const isResp = block.label === 'RESPONSORY';
    const lines: string[] = [];
    if (block.leader) {
      lines.push(`${isResp ? '℣.' : 'Chủ sự:'} ${block.leader}`);
    }
    if (block.people) {
      lines.push(`${isResp ? '℟.' : 'Cộng đoàn:'} ${block.people}`);
    }
    return lines.join('\n');
  }

  if (block.type === 'verse') {
    if (block.lines && block.lines.length > 0) {
      return block.lines.join('\n');
    }
    return block.text ?? '';
  }

  if (block.type === 'doxology' && block.text) {
    return block.text;
  }

  if (block.label === 'PSALM_PRAYER') {
    const trimmed = (block.text ?? '').trim();
    return trimmed ? `Psalm-prayer: ${trimmed}` : '';
  }

  return block.text ?? '';
}

/**
 * Serializes StructuredLiturgyBlock[] back into clean, human-readable text (or sanitized HTML if rich blocks are present)
 * so editors can inspect and refine existing prayers or hours losslessly.
 */
export function blocksToEditorText(blocks: StructuredLiturgyBlock[]): string {
  if (!blocks || blocks.length === 0) return '';

  const hasRichHtml = blocks.some((b) => Boolean(b.html));
  if (hasRichHtml) {
    return blocks
      .map((block) => {
        if (block.html) return sanitizeRichTextHtml(block.html);
        const plain = singleBlockToPlainEditorText(block);
        return plain ? plainTextToRichHtml(plain) : '';
      })
      .filter(Boolean)
      .join('');
  }

  const parts: string[] = [];
  for (const block of blocks) {
    const serialized = singleBlockToPlainEditorText(block);
    if (serialized) parts.push(serialized);
  }
  return parts.join('\n\n');
}

/**
 * Serializes HourSectionItem[] into a single clean human-editable document
 * with section headings separated by blank lines (or rich HTML if rich blocks exist).
 */
export function hourSectionsToEditorText(
  sections: HourSectionItem[],
  lang: string
): string {
  if (!sections || sections.length === 0) return '';

  const hasRichHtml = sections.some((sec) =>
    (sec.blocksByLang[lang] ?? []).some((b) => Boolean(b.html))
  );

  if (hasRichHtml) {
    return sections
      .map((sec) => {
        const title =
          sec.titleByLang[lang] ?? sec.titleByLang.vi ?? sec.titleByLang.en ?? sec.id;
        const blocks = sec.blocksByLang[lang] ?? [];
        const bodyHtml = blocks
          .map((block) => {
            if (block.html) return sanitizeRichTextHtml(block.html);
            const plain = singleBlockToPlainEditorText(block);
            return plain ? plainTextToRichHtml(plain) : '';
          })
          .filter(Boolean)
          .join('');
        return `<p><strong>${escapeHtmlText(title)}</strong></p>${bodyHtml}`;
      })
      .filter(Boolean)
      .join('');
  }

  return sections
    .map((sec) => {
      const title =
        sec.titleByLang[lang] ?? sec.titleByLang.vi ?? sec.titleByLang.en ?? sec.id;
      const blocks = sec.blocksByLang[lang] ?? [];
      const body = blocksToEditorText(blocks);
      return body ? `${title}\n${body}` : title;
    })
    .filter(Boolean)
    .join('\n\n');
}

/**
 * Builds a deterministic CMS bundle key for structured Psalter/Season Liturgy Hours.
 */
export function buildPsalterHourKey(params: {
  psalterWeek: 1 | 2 | 3 | 4;
  dayOfWeek: number; // 0 (Sunday) .. 6 (Saturday)
  season: string;
}): string {
  return `PSALTER_W${params.psalterWeek}_D${params.dayOfWeek}_${params.season}`;
}
