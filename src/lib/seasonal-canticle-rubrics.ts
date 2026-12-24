/**
 * Automatic Seasonal Canticle & Paper-Book Rubric Engine
 * (Các Giờ Kinh Phụng Vụ — HĐGM Việt Nam).
 *
 * Replaces static paper-book instructions with smart seasonal automation:
 *  1. Sunday Evening Prayer II 3rd Canticle Auto-Switch:
 *     - Non-Lent seasons (Advent, Christmas, Ordinary Time, Easter):
 *       Render ONLY `Tc Kh 19, 1-2.5-7` ("Hôn lễ Chiên Thiên Chúa"), completely hiding `Tc 1Pr 2, 21-24`.
 *     - Lent (1st Sunday of Lent through Palm Sunday):
 *       Render ONLY `Tc 1Pr 2, 21-24` ("Đức Kitô đã chịu đau khổ vì anh em..."), completely hiding `Tc Kh 19, 1-2.5-7`,
 *       and cleanly separating `Tc 1Pr 2, 21-24` if PDF extraction merged it onto the tail of Psalm 2.
 *  2. Automatic Easter Alleluia `(H)` / `(H.)` resolution:
 *     - In Easter Time (`season === 'EASTER'`): expand `(H)` / `(H.)` into `Ha-lê-lui-a.`.
 *     - Outside Easter Time: strip `(H)` / `(H.)` cleanly.
 *  3. Automatic Lent/Triduum Alleluia omission on Opening Versicles (`Giáo đầu`),
 *     and complete removal of static paper-book seasonal notes like:
 *     - `(Trong Mùa Chay, Tc "Hôn lễ Chiên Thiên Chúa" được thay thế bằng Tc sau đây:)`
 *     - `(Mùa Chay: bỏ "Halêluia")` / `(During Lent, Alleluia is omitted.)`
 *     - `(Mùa Phục Sinh: thêm "Ha-lê-lui-a")`
 *     - Stray PDF chapter markers (`B. Mùa Vọng Và Giáng Sinh, Mùa Chay Và Phục Sinh`).
 */

import type {
  HourSectionItem,
  LiturgicalHourType,
  LiturgicalSeasonCode,
  StructuredLiturgyBlock,
} from '../types/liturgy';

export interface SimpleSectionLike {
  id: string;
  title: string;
  citation?: string;
  blocks: StructuredLiturgyBlock[];
}

export const CANTICLE_REV_19_TITLE = 'Tc Kh 19, 1-2.5-7';
export const CANTICLE_REV_19_CITATION = 'Kh 19, 1-2.5-7';
export const CANTICLE_REV_19_DEFAULT_ANTIPHON =
  'Đức Chúa là Thiên Chúa toàn năng đã lên ngôi hiển trị. Ha-lê-lui-a.';

export const CANTICLE_REV_19_STANZAS: readonly StructuredLiturgyBlock[] = [
  {
    type: 'verse',
    role: 'CHOIR_1',
    stanza: 1,
    lines: [
      'Halêluia. Thiên Chúa ta thờ là Đấng Cứu Độ,',
      'Đấng vinh hiển uy quyền. *',
      'Những lời Người phán quyết',
      'đều chân thật công minh. Halêluia.',
    ],
  },
  {
    type: 'verse',
    role: 'CHOIR_2',
    stanza: 2,
    lines: [
      'Halêluia. Nào ca ngợi Chúa đi,',
      'hỡi tất cả tôi trung của Chúa, *',
      'hỡi những ai lớn nhỏ',
      'hằng kính sợ Người. Halêluia.',
    ],
  },
  {
    type: 'verse',
    role: 'CHOIR_1',
    stanza: 3,
    lines: [
      'Halêluia. Đức Chúa là Thiên Chúa toàn năng',
      'đã lên ngôi hiển trị: *',
      'nào ta hãy vui mừng hoan hỷ',
      'dâng Chúa lời tôn vinh. Halêluia.',
    ],
  },
  {
    type: 'verse',
    role: 'CHOIR_2',
    stanza: 4,
    lines: [
      'Halêluia. Vì nay đã tới ngày',
      'cử hành hôn lễ Chiên Thiên Chúa, *',
      'và Hiền Thê của Người',
      'đã điểm trang lộng lẫy. Halêluia.',
    ],
  },
];

export const CANTICLE_1PET_2_TITLE = 'Tc 1Pr 2, 21-24';
export const CANTICLE_1PET_2_CITATION = '1Pr 2, 21-24';
export const CANTICLE_1PET_2_DEFAULT_ANTIPHON =
  'Đức Ki-tô đã chịu đau khổ vì anh em, để lại một gương mẫu cho anh em dõi bước theo Người.';

export const CANTICLE_1PET_2_STANZAS: readonly StructuredLiturgyBlock[] = [
  {
    type: 'verse',
    role: 'CHOIR_1',
    stanza: 1,
    lines: [
      'Đức Kitô đã chịu đau khổ vì anh em,',
      'để lại một gương mẫu',
      'cho anh em dõi bước theo Người.',
    ],
  },
  {
    type: 'verse',
    role: 'CHOIR_2',
    stanza: 2,
    lines: [
      'Người không hề phạm tội;',
      'chẳng ai thấy miệng Người',
      'nói một lời gian dối.',
    ],
  },
  {
    type: 'verse',
    role: 'CHOIR_1',
    stanza: 3,
    lines: [
      'Bị nguyền rủa, Người không nguyền rủa lại,',
      'chịu đau khổ mà chẳng ngăm đe; *',
      'nhưng một bề phó thác',
      'cho Đấng xét xử công bình.',
    ],
  },
  {
    type: 'verse',
    role: 'CHOIR_2',
    stanza: 4,
    lines: [
      'Tội lỗi của chúng ta,',
      'chính Người đã mang vào thân thể',
      'mà đưa lên cây thập giá, *',
      'để một khi đã chết đối với tội,',
      'chúng ta sống cuộc đời công chính.',
    ],
  },
  {
    type: 'verse',
    role: 'CHOIR_1',
    stanza: 5,
    lines: [
      'Vì Người phải mang những vết thương',
      'mà anh em đã được chữa lành.',
    ],
  },
];

const REV_19_SECTION_RE = /^tc\s+kh\s*19\b/i;
const PET_2_SECTION_RE = /^tc\s+1\s*pr\s*2\b/i;
const PET_2_LINE_MARKER_RE = /^tc\s+1\s*pr\s*2\s*,?\s*21\s*[-–]\s*24\b/i;
const REV_19_REPLACE_NOTE_RE =
  /\(?\s*trong\s+mùa\s+chay,?\s*(?:tc|thánh\s+ca)\s*["“]?hôn\s+lễ\s+chiên\s+thiên/i;
const REV_19_REPLACE_TAIL_RE =
  /chúa["”]?\s*được\s+thay\s+thế\s+bằng\s+(?:tc|thánh\s+ca)\s+sau\s+đây\s*:?\s*\)?|được\s+thay\s+thế\s+bằng\s+(?:tc|thánh\s+ca)\s+sau\s+đây\s*:?\s*\)?/i;
const GIAO_DAU_SECTION_RE = /^giáo\s*đầu\b|^introduction\b|^introducción\b|^introduzione\b/i;

const PAPER_SEASONAL_RUBRIC_RE =
  /\(\s*(?:trong\s+)?(?:mùa\s+chay|mùa\s+phục\s+sinh)\s*[:.,-]?\s*(?:bỏ|không\s+đọc|thêm|đọc\s+thêm|thay\s+thế)[^()]{0,160}\)\.?|\(\s*(?:during\s+lent[^()]{0,120}|en\s+carême[^()]{0,120}|en\s+cuaresma[^()]{0,120}|in\s+quaresima[^()]{0,120})\)\.?|\(\s*(?:bỏ|không\s+đọc|thêm|đọc\s+thêm)\s+["“]?(?:ha-?lê-?lui-?a|alleluia)["”]?\s*(?:trong\s+)?(?:mùa\s+chay|mùa\s+phục\s+sinh)?[^()]{0,80}\)\.?/gi;

const STRAY_PDF_SEASON_HEADING_RE =
  /(?:Phần\s+còn\s+lại\s+)?B\.\s*Mùa\s+Vọng\s+Và\s+Giáng\s+Sinh,\s*Mùa\s+Chay\s+Và\s+Phục\s+Sinh\.?/gi;

const EASTER_ALLELUIA_MARKER_RE = /\s*\(\s*(?:H\.?|Ha-?lê-?lui-?a\.?)\s*\)/gi;

const ALLELUIA_WORD_RE = /\b(?:ha-?lê-?lui-?a|alleluia|alléluia|aleluya)\b/i;

function cloneStanzas(stanzas: readonly StructuredLiturgyBlock[]): StructuredLiturgyBlock[] {
  return stanzas.map((b) => ({
    ...b,
    ...(Array.isArray(b.lines) ? { lines: [...b.lines] } : {}),
  }));
}

function isLentOrTriduum(season?: LiturgicalSeasonCode | string): boolean {
  return season === 'LENT' || season === 'TRIDUUM';
}

function isEasterSeason(season?: LiturgicalSeasonCode | string): boolean {
  return season === 'EASTER';
}

function stripAlleluiaFromOpeningText(text: string): string {
  return text
    .replace(/\s*(?:Ha-?lê-?lui-?a|Alleluia|Alléluia|Aleluya)\.?\s*$/gim, '')
    .replace(/\s+\n/g, '\n')
    .trim();
}

/**
 * Resolves static paper-book seasonal rubrics inside a single string:
 * - Expands `(H)` / `(H.)` to `Ha-lê-lui-a.` in Easter Time; removes it outside Easter Time.
 * - Removes `(Mùa Chay: bỏ "Halêluia")`, `(Mùa Phục Sinh: thêm "Ha-lê-lui-a")`,
 *   `(Trong Mùa Chay, Tc "Hôn lễ Chiên Thiên Chúa" được thay thế bằng Tc sau đây:)`,
 *   and stray `B. Mùa Vọng Và Giáng Sinh, Mùa Chay Và Phục Sinh` PDF chapter headings.
 * - Optionally strips `Halêluia.` from Opening Versicles (`Giáo đầu`) during Lent/Triduum.
 */
export function cleanSeasonalRubricsInText(
  rawText: string,
  season?: LiturgicalSeasonCode | string,
  options?: { isOpeningVersicle?: boolean }
): string {
  if (!rawText) return '';
  let text = rawText;

  // 1. Resolve `(H)` / `(H.)` Easter Alleluia shorthand
  if (EASTER_ALLELUIA_MARKER_RE.test(text)) {
    text = text.replace(EASTER_ALLELUIA_MARKER_RE, (_match, offset: number, full: string) => {
      if (!isEasterSeason(season)) {
        return '';
      }
      const before = full.slice(0, offset).trimEnd();
      if (/(?:ha-?lê-?lui-?a|alleluia)[.!?]?\s*$/i.test(before)) {
        return '';
      }
      if (!before) return 'Ha-lê-lui-a.';
      return /[.!?…:;]$/.test(before) ? ' Ha-lê-lui-a.' : '. Ha-lê-lui-a.';
    });
  }

  // 2. Strip paper-book seasonal instructions handled automatically by the engine
  text = text.replace(PAPER_SEASONAL_RUBRIC_RE, ' ');
  text = text.replace(STRAY_PDF_SEASON_HEADING_RE, '');
  text = text.replace(REV_19_REPLACE_NOTE_RE, '');
  text = text.replace(REV_19_REPLACE_TAIL_RE, '');

  // 3. Automatic Lent/Triduum Alleluia omission on Opening Versicle (Giáo đầu)
  if (options?.isOpeningVersicle && isLentOrTriduum(season)) {
    text = stripAlleluiaFromOpeningText(text);
  }

  // Normalize spaces while preserving intentional line breaks
  return text
    .split('\n')
    .map((ln) => ln.replace(/\s{2,}/g, ' ').trim())
    .filter((ln, idx, arr) => ln.length > 0 || (idx > 0 && idx < arr.length - 1))
    .join('\n')
    .trim();
}

/**
 * Cleans paper-book seasonal rubric suffixes from a section title
 * (e.g. `"Tc Kh 19,12.57 / (mùa Chay dưới)"` -> `"Tc Kh 19, 1-2.5-7"`).
 */
export function cleanSeasonalRubricsInTitle(title: string): string {
  const trimmed = (title ?? '').trim();
  if (!trimmed) return '';
  if (REV_19_SECTION_RE.test(trimmed)) {
    return CANTICLE_REV_19_TITLE;
  }
  if (PET_2_SECTION_RE.test(trimmed)) {
    return CANTICLE_1PET_2_TITLE;
  }
  return trimmed
    .replace(/\s*\/\s*\(?mùa\s+chay[^)]*\)?/gi, '')
    .replace(/\s*\(\s*mùa\s+chay\s+(?:coi|xem)?\s*dưới[^)]*\)/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/**
 * Extracts the first valid antiphon string from a canticle section's blocks.
 */
function extractPrimaryAntiphonText(blocks: StructuredLiturgyBlock[]): string | null {
  for (const b of blocks) {
    if (!b) continue;
    if (b.type === 'antiphon' && typeof b.text === 'string' && b.text.trim().length >= 4) {
      return b.text.trim();
    }
  }
  return null;
}

const REV_19_LINE_MARKER_RE = /^(?:[xX]\s+)?tc\s+kh\s*19\s*,?\s*1\s*[-–]?\s*2\.?\s*5\s*[-–]?\s*7\b/i;

/**
 * Splits a merged 3rd Canticle (`Tc 1Pr 2, 21-24` in `season-lent.json` OR `(x )Tc Kh 19, 1-2.5-7`
 * in `season-easter.json`) that PDF extraction accidentally attached to the end of Psalm 2.
 */
function splitMergedSundayCanticleFromPsalmSection<T extends SimpleSectionLike>(sec: T): T[] {
  const blocks = Array.isArray(sec.blocks) ? sec.blocks : [];
  if (blocks.length < 3 || REV_19_SECTION_RE.test(sec.title) || PET_2_SECTION_RE.test(sec.title)) {
    return [sec];
  }

  let splitBlockIdx = -1;
  let splitLineIdx = -1;
  let matchedKind: '1PET2' | 'REV19' | null = null;

  for (let bi = 0; bi < blocks.length; bi++) {
    const b = blocks[bi];
    if (!b) continue;
    if (b.type === 'paragraph' && typeof b.text === 'string') {
      const t = b.text.trim();
      if (PET_2_LINE_MARKER_RE.test(t)) {
        splitBlockIdx = bi;
        splitLineIdx = -1;
        matchedKind = '1PET2';
        break;
      }
      if (REV_19_LINE_MARKER_RE.test(t)) {
        splitBlockIdx = bi;
        splitLineIdx = -1;
        matchedKind = 'REV19';
        break;
      }
    }
    if (b.type === 'verse' && Array.isArray(b.lines)) {
      const petIdx = b.lines.findIndex((ln) => PET_2_LINE_MARKER_RE.test((ln ?? '').trim()));
      if (petIdx >= 0) {
        splitBlockIdx = bi;
        splitLineIdx = petIdx;
        matchedKind = '1PET2';
        break;
      }
      const revIdx = b.lines.findIndex((ln) => REV_19_LINE_MARKER_RE.test((ln ?? '').trim()));
      if (revIdx >= 0) {
        splitBlockIdx = bi;
        splitLineIdx = revIdx;
        matchedKind = 'REV19';
        break;
      }
    }
  }

  if (splitBlockIdx < 0 || !matchedKind) return [sec];

  // Build cleaned Psalm 2 blocks (strictly before canticle marker)
  const psalmBlocks: StructuredLiturgyBlock[] = blocks.slice(0, splitBlockIdx).map((b) => ({
    ...b,
    ...(Array.isArray(b.lines) ? { lines: [...b.lines] } : {}),
  }));
  const tailLinesAfterMarker: string[] = [];

  const splitBlock = blocks[splitBlockIdx];
  if (splitLineIdx >= 0 && splitBlock.type === 'verse' && Array.isArray(splitBlock.lines)) {
    const beforeLines = splitBlock.lines.slice(0, splitLineIdx);
    if (beforeLines.length > 0) {
      psalmBlocks.push({ ...splitBlock, lines: beforeLines });
    }
    tailLinesAfterMarker.push(...splitBlock.lines.slice(splitLineIdx + 1));
  }

  // Extract the Sunday 3rd antiphon from lines right after the canticle marker
  const afterBlocks = blocks.slice(splitBlockIdx + 1);
  let antiphonText: string | null = null;

  if (tailLinesAfterMarker.length > 0) {
    const cleanedTailLines = tailLinesAfterMarker
      .map((ln) => ln.trim())
      .filter((ln) => ln.length > 0 && !/^ĐC\s*\d*\s*:?$/i.test(ln));
    const joined = cleanedTailLines.join(' ').replace(/\s+/g, ' ').trim();
    if (joined.length >= 6 && /^(?:ĐC\s*\d*\s*:?\s*|3\s*[-–.]?\s+)/i.test(joined)) {
      antiphonText = joined.replace(/^(?:ĐC\s*\d*\s*:\s*|3\s*[-–.]?\s+)/i, '').trim();
    } else if (joined.length >= 6 && tailLinesAfterMarker.some((ln) => /^ĐC\s*\d*\s*:?$/i.test(ln.trim()))) {
      antiphonText = joined.replace(/^3\s*[-–.]?\s+/, '').trim();
    }
  }

  if (!antiphonText) {
    for (const ab of afterBlocks.slice(0, 2)) {
      if (ab.type === 'antiphon' && ab.text?.trim()) {
        antiphonText = ab.text.trim();
        break;
      }
      if (ab.type === 'verse' && Array.isArray(ab.lines)) {
        const joined = ab.lines.join(' ').replace(/\s+/g, ' ').trim();
        if (/^(?:ĐC\s*\d*\s*:?\s*|3\s*[-–.]?\s+)/i.test(joined)) {
          antiphonText = joined.replace(/^(?:ĐC\s*\d*\s*:\s*|3\s*[-–.]?\s+)/i, '').trim();
          break;
        }
      }
    }
  }

  const isRev19 = matchedKind === 'REV19';
  const canticleSection: T = {
    ...sec,
    id: `${sec.id}-${isRev19 ? 'tc-kh-19' : 'tc-1pr-2'}`,
    title: isRev19 ? CANTICLE_REV_19_TITLE : CANTICLE_1PET_2_TITLE,
    citation: isRev19 ? CANTICLE_REV_19_CITATION : CANTICLE_1PET_2_CITATION,
    blocks: [
      {
        type: 'antiphon',
        label: 'ĐC 3:',
        text: antiphonText || (isRev19 ? CANTICLE_REV_19_DEFAULT_ANTIPHON : CANTICLE_1PET_2_DEFAULT_ANTIPHON),
      },
      ...cloneStanzas(isRev19 ? CANTICLE_REV_19_STANZAS : CANTICLE_1PET_2_STANZAS),
    ],
  };

  return [{ ...sec, blocks: psalmBlocks }, canticleSection];
}

/**
 * Automatically selects the single proper 3rd Canticle for Sunday Evening Prayer II:
 * - Outside Lent (`ADVENT`, `CHRISTMAS`, `ORDINARY_1`, `ORDINARY_2`, `EASTER`):
 *   ONLY `Tc Kh 19, 1-2.5-7` (Hôn lễ Chiên Thiên Chúa), hiding `Tc 1Pr 2, 21-24`.
 * - During Lent (`LENT`):
 *   ONLY `Tc 1Pr 2, 21-24` (Đức Kitô đã chịu đau khổ vì anh em...), hiding `Tc Kh 19, 1-2.5-7`.
 * Always removes paper-book substitution notes (`(Trong Mùa Chay, Tc "Hôn lễ Chiên Thiên Chúa"...)`).
 */
export function applySundayEveningCanticleAutoSwitch<T extends SimpleSectionLike>(
  sections: readonly T[],
  activeHour: LiturgicalHourType,
  season?: LiturgicalSeasonCode | string
): T[] {
  if (sections.length === 0) return [];

  const isLent = season === 'LENT';
  const expanded: T[] = [];

  for (const sec of sections) {
    if (activeHour === 'EVENING_PRAYER_2') {
      expanded.push(...splitMergedSundayCanticleFromPsalmSection(sec));
    } else {
      expanded.push(sec);
    }
  }

  return expanded.map((sec) => {
    const title = (sec.title ?? '').trim();
    const isRev19 = REV_19_SECTION_RE.test(title);
    const isPet2 = PET_2_SECTION_RE.test(title);

    if (!isRev19 && !isPet2) {
      return sec;
    }

    // Outside Evening Prayer II (or non-Sunday contexts), still strip any paper-book Rev 19/1Pet 2 bleed
    const existingAntiphon = extractPrimaryAntiphonText(sec.blocks);

    if (activeHour === 'EVENING_PRAYER_2' && isLent) {
      // LENT: Strictly render Tc 1Pr 2, 21-24 ONLY (never Tc Kh 19)
      const safeLentAntiphon =
        existingAntiphon && !ALLELUIA_WORD_RE.test(existingAntiphon)
          ? existingAntiphon
          : CANTICLE_1PET_2_DEFAULT_ANTIPHON;
      return {
        ...sec,
        title: CANTICLE_1PET_2_TITLE,
        citation: CANTICLE_1PET_2_CITATION,
        blocks: [
          {
            type: 'antiphon',
            label: 'ĐC:',
            text: safeLentAntiphon,
          },
          ...cloneStanzas(CANTICLE_1PET_2_STANZAS),
        ],
      };
    }

    if (isRev19) {
      // NON-LENT: Strictly render Tc Kh 19, 1-2.5-7 ONLY (never Tc 1Pr 2, never paper-book note)
      const safeAntiphon = existingAntiphon || CANTICLE_REV_19_DEFAULT_ANTIPHON;
      return {
        ...sec,
        title: CANTICLE_REV_19_TITLE,
        citation: CANTICLE_REV_19_CITATION,
        blocks: [
          {
            type: 'antiphon',
            label: 'ĐC:',
            text: safeAntiphon,
          },
          ...cloneStanzas(CANTICLE_REV_19_STANZAS),
        ],
      };
    }

    // Standalone Tc 1Pr 2, 21-24 in Lent (already clean)
    return {
      ...sec,
      title: CANTICLE_1PET_2_TITLE,
      citation: CANTICLE_1PET_2_CITATION,
    };
  });
}

/**
 * Applies seasonal rubric automation to a single block list:
 * - Expands/strips `(H)` / `(H.)` and standalone `{ type: 'rubric', text: 'H' }`
 * - Removes paper-book seasonal instruction notes (`(Mùa Chay: bỏ "Halêluia")`, etc.)
 * - Omits `Halêluia` on `Giáo đầu` in Lent/Triduum
 */
export function applySeasonalRubricsToBlocks(
  blocks: readonly StructuredLiturgyBlock[],
  season?: LiturgicalSeasonCode | string,
  options?: { isOpeningVersicle?: boolean }
): StructuredLiturgyBlock[] {
  const out: StructuredLiturgyBlock[] = [];

  for (const rawBlock of blocks) {
    if (!rawBlock) continue;

    // Handle standalone `{ type: 'rubric', text: 'H' }` marker from PDF extraction
    if (
      rawBlock.type === 'rubric' &&
      typeof rawBlock.text === 'string' &&
      /^\(?H\.?\)?$/i.test(rawBlock.text.trim())
    ) {
      if (isEasterSeason(season) && out.length > 0) {
        const prev = out[out.length - 1];
        if (prev.type === 'antiphon' && prev.text && !ALLELUIA_WORD_RE.test(prev.text)) {
          const trimmedPrev = prev.text.trimEnd();
          out[out.length - 1] = {
            ...prev,
            text: /[.!?…]$/.test(trimmedPrev)
              ? `${trimmedPrev} Ha-lê-lui-a.`
              : `${trimmedPrev}. Ha-lê-lui-a.`,
          };
        }
      }
      continue;
    }

    // Drop pure seasonal paper-book rubric blocks (e.g. `(Mùa Chay: bỏ "Halêluia")`)
    if (rawBlock.type === 'rubric' && typeof rawBlock.text === 'string') {
      const cleanedRubric = cleanSeasonalRubricsInText(rawBlock.text, season, options);
      if (!cleanedRubric) continue;
      out.push({ ...rawBlock, text: cleanedRubric });
      continue;
    }

    const next: StructuredLiturgyBlock = { ...rawBlock };

    if (typeof rawBlock.text === 'string') {
      const cleaned = cleanSeasonalRubricsInText(rawBlock.text, season, options);
      if (!cleaned && rawBlock.type === 'paragraph') {
        continue;
      }
      next.text = cleaned;
    }

    if (typeof rawBlock.leader === 'string') {
      next.leader = cleanSeasonalRubricsInText(rawBlock.leader, season, options);
    }

    if (typeof rawBlock.people === 'string') {
      next.people = cleanSeasonalRubricsInText(rawBlock.people, season, options);
    }

    if (Array.isArray(rawBlock.lines)) {
      const cleanedLines = rawBlock.lines
        .map((ln) => cleanSeasonalRubricsInText(ln, season, options))
        .filter((ln) => ln.length > 0);
      if (cleanedLines.length === 0) continue;
      next.lines = cleanedLines;
    }

    out.push(next);
  }

  return out;
}

/**
 * Applies both Sunday Evening Canticle auto-switching and automatic seasonal rubrics
 * across a list of flat `PdfHourSection`-shaped sections.
 */
export function applySeasonalCanticleAndRubrics<T extends SimpleSectionLike>(
  sections: readonly T[],
  activeHour: LiturgicalHourType,
  season?: LiturgicalSeasonCode | string
): T[] {
  const withCanticle = applySundayEveningCanticleAutoSwitch(sections, activeHour, season);
  return withCanticle.map((sec) => {
    const cleanTitle = cleanSeasonalRubricsInTitle(sec.title);
    const isOpeningVersicle = GIAO_DAU_SECTION_RE.test(cleanTitle);
    return {
      ...sec,
      title: cleanTitle,
      blocks: applySeasonalRubricsToBlocks(sec.blocks, season, { isOpeningVersicle }),
    };
  });
}

/**
 * Applies automatic seasonal rubric resolution across multilingual `HourSectionItem[]`
 * (covering CMS fallback bundles, Midday supplements, Compline, and KPV hours).
 */
export function applySeasonalRubricsToHourItems(
  sections: readonly HourSectionItem[],
  activeHour: LiturgicalHourType,
  season?: LiturgicalSeasonCode | string
): HourSectionItem[] {
  return sections.map((sec) => {
    const primaryTitle = sec.titleByLang?.vi ?? sec.titleByLang?.en ?? '';
    const cleanPrimaryTitle = cleanSeasonalRubricsInTitle(primaryTitle);
    const isOpeningVersicle = GIAO_DAU_SECTION_RE.test(cleanPrimaryTitle);

    const nextTitleByLang: Record<string, string> = { ...(sec.titleByLang ?? {}) };
    if (nextTitleByLang.vi) {
      nextTitleByLang.vi = cleanSeasonalRubricsInTitle(nextTitleByLang.vi);
    }

    const nextBlocksByLang: Record<string, StructuredLiturgyBlock[]> = {};
    for (const [lk, blks] of Object.entries(sec.blocksByLang ?? {})) {
      if (!Array.isArray(blks)) continue;
      nextBlocksByLang[lk] = applySeasonalRubricsToBlocks(blks, season, {
        isOpeningVersicle,
      });
    }

    // Also enforce Sunday EP2 3rd canticle auto-switch on Vietnamese HourSectionItems if ever loaded outside KPV loader
    if (
      activeHour === 'EVENING_PRAYER_2' &&
      (REV_19_SECTION_RE.test(cleanPrimaryTitle) || PET_2_SECTION_RE.test(cleanPrimaryTitle)) &&
      Array.isArray(nextBlocksByLang.vi)
    ) {
      const switched = applySundayEveningCanticleAutoSwitch(
        [
          {
            id: sec.id,
            title: cleanPrimaryTitle,
            citation: sec.citation,
            blocks: nextBlocksByLang.vi,
          },
        ],
        activeHour,
        season
      )[0];
      if (switched) {
        nextTitleByLang.vi = switched.title;
        nextBlocksByLang.vi = applySeasonalRubricsToBlocks(switched.blocks, season, {
          isOpeningVersicle: false,
        });
        return {
          ...sec,
          titleByLang: nextTitleByLang,
          citation: switched.citation ?? sec.citation,
          blocksByLang: nextBlocksByLang,
        };
      }
    }

    return {
      ...sec,
      titleByLang: nextTitleByLang,
      blocksByLang: nextBlocksByLang,
    };
  });
}
