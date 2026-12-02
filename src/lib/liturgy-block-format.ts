import type { StructuredLiturgyBlock } from '../types/liturgy';

const RED_HEADING_RE =
  /^(?:Ca\s+[Vv][iị]nh(?:\s*[·•:\-–—/]?\s*.*)?|T[Vv]\s*\d+(?:\s*[A-Za-z])?(?:\s*\(\d+\))?(?:[,.\s\-–—].*)?|Thánh\s+[Vv]ịnh(?:\s+.*)?|Thánh\s+[Tt]hi(?:\s*[·•:\-–—(\s].*)?|Thánh\s+ca(?:\s+.*)?|Tc\s+(?:Tin\s+Mừng|[A-ZĐÀ-Ỹ][a-zà-ỹđ]*\s*\d+.*)|(?:Giờ\s+(?:Ba|Sáu|Chín))(?:\s*[·•:\-–—]?\s*Thánh\s+[Tt]hi)?|Mùa\s+(?:Phục\s+Sinh|Chay|Vọng|Giáng\s+Sinh|Thường\s+Niên)|Ngoài\s+Mùa\s+Phục\s+Sinh|\*?Kết\s+thúc(?:\s*:.*)?|[IVX]{1,4}\.)$/i;

const PSALM_OR_CANTICLE_SECTION_RE =
  /^(?:Ca\s+[Vv][iị]nh|T[Vv]\s*\d+|Thánh\s+[Vv]ịnh|Tc\s+|Thánh\s+ca|Ps(?:alm)?\s*\d+)/i;

const INTERCESSIONS_SECTION_RE =
  /^(?:Lời\s+cầu|Intercessions|Prière\s+d['’]intercession|Preces|Intercessioni)/i;

const RESPONSORY_SECTION_RE =
  /^(?:Xướng\s+đáp|Short\s+Responsory|Responsory|Répons|Responsorio)/i;

const ANTIPHON_LINE_RE =
  /^(?:([IVX]+\.|[1-9]\.)\s*)?(ĐC(?:\s*\d+)?|Điệp\s+ca(?:\s*\d+)?)\s*[:.]?\s*(.*)$/i;

const GLUED_CAVINH_TV_RE = /\b(Ca\s+[Vv][iị]nh)\s*(T[Vv]\s*\d+)/g;

/**
 * Formats an antiphon label cleanly with a trailing colon (e.g. "ĐC" -> "ĐC:", "ĐC 1" -> "ĐC 1:").
 */
export function formatAntiphonLabel(rawLabel?: string): string {
  const cleaned = (rawLabel ?? 'ĐC').trim().replace(/[.:]+$/, '');
  if (!cleaned) return 'ĐC:';
  if (/^đc(\s*\d+)?$/i.test(cleaned)) {
    return `${cleaned.replace(/^đc/i, 'ĐC')}:`;
  }
  return `${cleaned}:`;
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

/**
 * Formats all blocks inside a "Xướng đáp" (Short Responsory) section so that
 * inline XĐ/X/Đ turns, multi-sentence responses, and rubric prefixes always break onto
 * clean, distinct lines rather than running continuously.
 */
export function formatResponsoryBlocks(
  blocks: StructuredLiturgyBlock[]
): StructuredLiturgyBlock[] {
  const out: StructuredLiturgyBlock[] = [];

  for (const block of blocks) {
    if (block.type === 'paragraph' && block.text) {
      const txt = block.text.trim();
      const turns = splitInlineResponsoryTurns(txt);
      if (turns) {
        for (const turn of turns) {
          if (turn.tag === 'XĐ:') {
            // If XĐ contains an asterisk (*), break onto XĐ line cleanly and preserve asterisk
            out.push({
              type: 'rubric',
              label: 'RESPONSORY_XD',
              text: turn.text,
            });
          } else if (turn.tag === 'X:') {
            out.push({
              type: 'rubric',
              label: 'RESPONSORY_X',
              text: turn.text,
            });
          } else {
            out.push({
              type: 'rubric',
              label: 'RESPONSORY_D',
              text: turn.text,
            });
          }
        }
        continue;
      }

      // Handle "Tam nhật Thánh Thứ 5 : ..." prefix cleanly
      const triduumMatch = txt.match(/^(Tam\s+nhật\s+Thánh[^:]*?)\s*:\s*(.+)$/i);
      if (triduumMatch) {
        out.push({ type: 'rubric', label: 'NOTE', text: `${triduumMatch[1].trim()}:` });
        out.push({ type: 'paragraph', text: triduumMatch[2].trim() });
        continue;
      }

      out.push(block);
      continue;
    }

    if (block.type === 'response') {
      // Tag response blocks inside Xướng đáp so renderer displays crisp X: / Đ: lines
      out.push({
        ...block,
        label: block.label || 'RESPONSORY',
      });
      continue;
    }

    out.push(block);
  }

  return out;
}

/**
 * Attempts to split an embedded antiphon ("ĐC: ...") off the end of a string
 * (for example, inside `response.people` in Giáo đầu).
 */
export function splitEmbeddedAntiphon(
  text: string
): { before: string; antiphonLabel: string; antiphonText: string } | null {
  const trimmed = text.trim();
  if (!trimmed) return null;

  // Check if the entire string starts with ĐC:
  const wholeMatch = trimmed.match(ANTIPHON_LINE_RE);
  if (wholeMatch && wholeMatch[3].trim()) {
    const prefix = wholeMatch[1] ? `${wholeMatch[1]} ` : '';
    return {
      before: '',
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

  const prefix = tailMatch[1] ? `${tailMatch[1]} ` : '';
  return {
    before,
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

/**
 * Splits a merged Vietnamese/multilingual Intercessions ("Lời cầu") paragraph into
 * distinct lines: opening invitation, congregational acclamation/response, and each
 * individual petition on its own block (splitting leader / "- response" cleanly).
 */
export function formatIntercessionsBlocks(
  blocks: StructuredLiturgyBlock[]
): StructuredLiturgyBlock[] {
  const result: StructuredLiturgyBlock[] = [];

  for (const block of blocks) {
    if (block.type !== 'paragraph' || !block.text) {
      result.push(block);
      continue;
    }

    const raw = block.text.trim();
    if (raw.length < 70) {
      result.push(block);
      continue;
    }

    // 1. Check for opening invitation ending with ":" within the first 280 chars
    let remainder = raw;
    const colonIdx = raw.indexOf(':');
    if (colonIdx > 15 && colonIdx < 280) {
      const invitation = raw.slice(0, colonIdx + 1).trim();
      remainder = raw.slice(colonIdx + 1).trim();
      result.push({ type: 'paragraph', text: invitation });

      // Check if the first sentence right after ":" is the short congregational response
      const firstSentenceMatch = remainder.match(/^([^.!?]+[.!?])\s+(.+)$/);
      if (firstSentenceMatch) {
        const candResp = firstSentenceMatch[1].trim();
        const afterResp = firstSentenceMatch[2].trim();
        const hasPetitionDash = /\s[-–—]\s?/.test(candResp);
        if (!hasPetitionDash && candResp.length <= 145) {
          result.push({
            type: 'rubric',
            label: 'INTERCESSION_RESPONSE',
            text: candResp,
          });
          remainder = afterResp;
        }
      }
    }

    // 2. Split remaining petitions cleanly onto separate blocks at sentence boundaries
    // Preserve verbatim wording; never break inside quoted dialogue or lowercase continuation.
    const sentences = remainder
      .split(/(?<=[.!?])\s+(?=[A-ZĐÀ-Ỹ"“])/)
      .map((s) => s.trim())
      .filter(Boolean);

    // If no opening ":" existed and the first sentence has no dash while subsequent sentences do,
    // treat sentence 0 as the opening invitation.
    let startIdx = 0;
    if (
      colonIdx <= 15 &&
      sentences.length >= 2 &&
      !/\s[-–—]\s?/.test(sentences[0]) &&
      sentences.slice(1).some((s) => /\s[-–—]\s?/.test(s))
    ) {
      result.push({ type: 'paragraph', text: sentences[0] });
      startIdx = 1;
    }

    for (let i = startIdx; i < sentences.length; i++) {
      const sent = sentences[i];
      // Split petition on " - " / " -" / " – " / " — "
      const dashMatch = sent.match(/^(.*?)\s+[-–—]\s*(.+)$/);
      if (dashMatch && dashMatch[1].trim() && dashMatch[2].trim()) {
        result.push({
          type: 'verse',
          role: 'CHOIR_1',
          label: 'PETITION',
          lines: [dashMatch[1].trim(), `– ${dashMatch[2].trim()}`],
        });
      } else {
        result.push({
          type: 'verse',
          role: 'CHOIR_1',
          label: 'PETITION',
          lines: [sent],
        });
      }
    }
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

  if (isLiturgicalRedHeading(cleaned)) {
    return [{ type: 'rubric', label: 'HEADING', text: cleaned }];
  }

  const antSplit = splitEmbeddedAntiphon(cleaned);
  if (antSplit) {
    const out: StructuredLiturgyBlock[] = [];
    if (antSplit.before) {
      out.push(...expandParagraphText(antSplit.before));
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

/**
 * Marks psalm subtitles and Scripture epigraph quotes appearing AFTER a Psalm/Canticle
 * heading and BEFORE the first `ĐC:` antiphon as thin-italic `EPIGRAPH` blocks.
 */
function markPreAntiphonEpigraphs(
  blocks: StructuredLiturgyBlock[],
  sectionIsPsalmOrCanticle: boolean
): StructuredLiturgyBlock[] {
  const out = blocks.map((b) => ({ ...b }));

  const convertRangeToEpigraphs = (startIdx: number, endIdx: number) => {
    for (let i = startIdx; i < endIdx; i++) {
      const b = out[i];
      if (b.type === 'rubric' && b.label === 'HEADING') continue;
      if (b.type === 'rubric' && b.label === 'EPIGRAPH') continue;
      if (b.type === 'verse') {
        const lines = (b.lines && b.lines.length > 0 ? b.lines : [b.text ?? '']).filter(Boolean);
        out[i] = { type: 'rubric', label: 'EPIGRAPH', lines };
      } else if (b.type === 'paragraph' && b.text) {
        out[i] = { type: 'rubric', label: 'EPIGRAPH', lines: [b.text] };
      }
    }
  };

  // 1. Top of a Psalm / Canticle section up to its first antiphon
  if (sectionIsPsalmOrCanticle) {
    const firstAntIdx = out.findIndex((b) => b.type === 'antiphon');
    if (firstAntIdx > 0 && firstAntIdx <= 4) {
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
      if (antIdx > i + 1) {
        convertRangeToEpigraphs(i + 1, antIdx);
      }
    }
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
export function normalizeDisplayBlocks(
  blocks: StructuredLiturgyBlock[],
  sectionTitle?: string
): StructuredLiturgyBlock[] {
  const result: StructuredLiturgyBlock[] = [];

  for (const block of blocks) {
    if (block.type === 'antiphon') {
      result.push({
        ...block,
        label: formatAntiphonLabel(block.label),
        text: (block.text ?? '').trim(),
      });
      continue;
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

      for (const rawLine of rawLines) {
        const ln = normalizeLiturgicalHeadingText(rawLine);
        if (!ln) continue;

        if (isLiturgicalRedHeading(ln)) {
          flushVerse();
          flushAntiphon();
          result.push({ type: 'rubric', label: 'HEADING', text: ln });
          continue;
        }

        const antMatch = ln.match(ANTIPHON_LINE_RE);
        if (antMatch && antMatch[3].trim()) {
          flushVerse();
          flushAntiphon();
          const prefix = antMatch[1] ? `${antMatch[1]} ` : '';
          pendingAntiphon = {
            label: formatAntiphonLabel(`${prefix}${antMatch[2]}`),
            parts: [antMatch[3].trim()],
          };
          continue;
        }

        if (pendingAntiphon) {
          pendingAntiphon.parts.push(ln);
          continue;
        }

        pendingLines.push(rawLine.trim());
      }

      flushVerse();
      flushAntiphon();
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

  // Post-pass 3: Split Short Responsory ("Xướng đáp") turns cleanly onto distinct lines
  if (isResponsoryTitle(sectionTitle)) {
    return formatResponsoryBlocks(withEpigraphs);
  }

  return withEpigraphs;
}
