/**
 * Decoupled Psalmody & Antiphon Composer
 * (General Instruction of the Liturgy of the Hours — Quy chế Tổng quát Các Giờ Kinh Phụng Vụ).
 *
 * Strictly separates:
 *  - Source 1 (`psalmContent`): Pure Psalm / Canticle verse bodies from the 4-Week Psalter
 *    (or from a Solemnity/Feast if it has proper psalms).
 *  - Source 2 (`antiphons[0..2]`): The 3 Psalmody Antiphons resolved by strict priority:
 *      1. SOLEMNITY_OR_FEAST — Solemnities & Feasts with proper psalm antiphons.
 *      2. SEASONAL_PROPER    — Sundays & Octaves of Advent, Christmas, Lent, Easter,
 *                              Dec 17–24 (Late Advent), and Holy Week. MUST NEVER fall
 *                              back to default Ordinary Time Psalter antiphons when
 *                              seasonal antiphons are defined.
 *      3. PSALTER_DEFAULT    — Ordinary Time weekdays (and early Advent / Lent weekdays
 *                              without proper psalm antiphons) inherit Psalter antiphons.
 *
 * Applies uniformly across Office of Readings (Kinh Sách), Morning Prayer (Kinh Sáng),
 * and Evening Prayer I & II (Kinh Chiều I & II).
 */

import type { LiturgicalHourType, StructuredLiturgyBlock } from '../types/liturgy';

export type AntiphonPriorityTier = 'SOLEMNITY_OR_FEAST' | 'SEASONAL_PROPER' | 'PSALTER_DEFAULT';

export type PsalmodyAntiphonTuple = [string, string, string];

export interface ResolvedPsalmodyAntiphons {
  tier: AntiphonPriorityTier;
  antiphons: PsalmodyAntiphonTuple | null;
  sourceLabel?: string;
}

export interface PsalmodySectionLike {
  id: string;
  title: string;
  citation?: string;
  blocks: StructuredLiturgyBlock[];
}

export function isPsalmodyHour(hour: LiturgicalHourType): boolean {
  return (
    hour === 'OFFICE_OF_READINGS' ||
    hour === 'MORNING_PRAYER' ||
    hour === 'EVENING_PRAYER_1' ||
    hour === 'EVENING_PRAYER_2'
  );
}

const PSALMODY_HYMN_RE =
  /^(?:thánh\s*thi|giờ\s+(?:ba|sáu|chín)\s*[·•:\-–—]?\s*thánh\s*thi)/i;
const PSALMODY_INVITATORY_HEADER_RE = /^(?:giáo\s*đầu|thánh\s*vịnh\s*giáo\s*đầu|thánh\s*vịnh\s*mời\s*gọi|kinh\s*mời\s*gọi)/i;
const PSALMODY_INVITATORY_PSALM_RE = /^tv\s*(?:94|99|66|23)\b/i;

/**
 * Matches psalm/canticle section titles while excluding Gospel Canticles
 * (Benedictus / Magnificat) and Invitatory headers (Giáo đầu / Thánh vịnh giáo đầu).
 *
 * NOTE: Does NOT blindly reject `Tv 99` or `Tv 94` by title alone, because `Tv 99`
 * (Ps 99/100) is the 3rd Psalmody Psalm of Friday Morning Prayer in Psalter Weeks I & III.
 * Use `findPsalmodySectionIndices(sections)` to exclude Invitatory Psalms strictly by position
 * (before `Thánh thi` / directly after `Giáo đầu`).
 */
export function isPsalmodySectionTitle(title: string): boolean {
  const t = (title ?? '').trim();
  if (!t) return false;
  if (PSALMODY_INVITATORY_HEADER_RE.test(t)) return false;
  if (/tc\s*tin\s*mừng|thánh\s*ca\s*tin\s*mừng|benedictus|magnificat/i.test(t)) return false;
  return /^(?:ca\s*vịnh|tv\s*\d+|thánh\s*vịnh\s*\d+|tc\s+[a-zđà-ỹ])/i.test(t);
}

/**
 * Returns the indices of genuine Psalmody (Ca vịnh) sections within an ordered hour section list.
 * Strictly excludes Invitatory Psalms (e.g. Tv 94 / Tv 99 / Tv 66 / Tv 23) ONLY when they appear
 * in the Invitatory slot (before `Thánh thi`, or directly following `Giáo đầu` when no Hymn is present).
 * Inside the Psalmody block after `Thánh thi`, `Tv 99` (and `Tv 94/66/23`) are always included.
 */
export function findPsalmodySectionIndices(
  sections: readonly PsalmodySectionLike[]
): number[] {
  if (!Array.isArray(sections) || sections.length === 0) return [];
  const hymnIdx = sections.findIndex((s) => PSALMODY_HYMN_RE.test((s?.title ?? '').trim()));
  const startScan = hymnIdx >= 0 ? hymnIdx + 1 : 0;
  const indices: number[] = [];

  for (let i = startScan; i < sections.length; i += 1) {
    const title = (sections[i]?.title ?? '').trim();
    if (!title) continue;
    // When no Thánh thi is present in a fragment, still skip an Invitatory psalm directly after Giáo đầu
    if (
      hymnIdx < 0 &&
      i === 1 &&
      PSALMODY_INVITATORY_HEADER_RE.test((sections[0]?.title ?? '').trim()) &&
      PSALMODY_INVITATORY_PSALM_RE.test(title)
    ) {
      continue;
    }
    if (isPsalmodySectionTitle(title)) {
      indices.push(i);
    }
  }

  return indices;
}

function normalizeAntiphonTuple(
  raw?: readonly string[] | null
): PsalmodyAntiphonTuple | null {
  if (!Array.isArray(raw) || raw.length < 3) return null;
  const cleaned = raw.slice(0, 3).map((s) => (typeof s === 'string' ? s.trim() : ''));
  if (cleaned.some((s) => s.length < 4)) return null;
  return [cleaned[0], cleaned[1], cleaned[2]];
}

/**
 * Resolves the authoritative 3 psalmody antiphons using strict 3-tier GILH precedence:
 *   1. Solemnity / Feast proper antiphons
 *   2. Seasonal / Sunday / Octave / Dec 17-24 / Holy Week proper antiphons
 *   3. Default 4-Week Psalter antiphons (null override = preserve Psalter antiphons)
 */
export function resolvePsalmodyAntiphonsByPriority(input: {
  solemnityOrFeastAntiphons?: readonly string[] | null;
  seasonalProperAntiphons?: readonly string[] | null;
  solemnityLabel?: string;
  seasonalLabel?: string;
}): ResolvedPsalmodyAntiphons {
  const feastTuple = normalizeAntiphonTuple(input.solemnityOrFeastAntiphons);
  if (feastTuple) {
    return {
      tier: 'SOLEMNITY_OR_FEAST',
      antiphons: feastTuple,
      sourceLabel: input.solemnityLabel,
    };
  }

  const seasonalTuple = normalizeAntiphonTuple(input.seasonalProperAntiphons);
  if (seasonalTuple) {
    return {
      tier: 'SEASONAL_PROPER',
      antiphons: seasonalTuple,
      sourceLabel: input.seasonalLabel,
    };
  }

  return {
    tier: 'PSALTER_DEFAULT',
    antiphons: null,
  };
}

/**
 * Strips all baked-in antiphons from a single psalm/canticle section, returning pure `psalmContent`.
 * Also removes stray PDF-parsed numbered antiphon lead-in blocks (e.g. `"1 Trong ngày đó..."`)
 * when they sit directly before psalm verses.
 */
export function extractPsalmContentBlocks(
  blocks: StructuredLiturgyBlock[]
): StructuredLiturgyBlock[] {
  const safe = Array.isArray(blocks) ? blocks : [];
  const withoutTypedAntiphons = safe.filter((b) => b && b.type !== 'antiphon');

  // If the very first remaining block is a PDF-extracted numbered antiphon ("1 ...", "2 ...", "3 ...")
  // or OCR-truncated antiphon ("C: ...", "ĐC: ...") preceding actual psalm verses, strip it so no duplicate antiphon remains.
  if (withoutTypedAntiphons.length >= 2) {
    const first = withoutTypedAntiphons[0];
    const firstText =
      first.type === 'paragraph'
        ? (first.text ?? '').trim()
        : first.type === 'verse' && Array.isArray(first.lines)
          ? first.lines.join(' ').trim()
          : '';
    if (/^(?:Đ?C\s*:|[123]\s+[A-ZĐÀ-Ỹ"“])/.test(firstText)) {
      return withoutTypedAntiphons.slice(1);
    }
  }

  return withoutTypedAntiphons;
}

/**
 * Extracts a 3-antiphon tuple from a list of verbatim Feast/Seasonal sections (e.g., from KPV JSON),
 * handling both typed `antiphon` blocks and PDF-numbered `"1 ..."` / `"2 ..."` / `"3 ..."` blocks.
 */
export function extractAntiphonsFromSections(
  sections: readonly PsalmodySectionLike[]
): PsalmodyAntiphonTuple | null {
  const psalmIndices = findPsalmodySectionIndices(sections);
  const psalmSections = psalmIndices.map((idx) => sections[idx]);
  if (psalmSections.length === 0) return null;

  const collected: string[] = [];

  for (const sec of psalmSections) {
    const typedAnts = (sec.blocks ?? []).filter(
      (b) => b && b.type === 'antiphon' && typeof b.text === 'string' && b.text.trim().length >= 4
    );
    if (typedAnts.length > 0) {
      for (const a of typedAnts) {
        const cleaned = (a.text ?? '')
          .replace(/^(?:ĐC\s*\d*\s*:\s*|[123]\s+)/i, '')
          .trim();
        if (cleaned.length >= 4) {
          collected.push(cleaned);
        }
      }
      continue;
    }

    // Fallback: inspect first block if it starts with PDF-numbered antiphon ("1 ...", "2 ...", "3 ...")
    const first = sec.blocks?.[0];
    if (first) {
      const rawText =
        first.type === 'paragraph'
          ? (first.text ?? '').trim()
          : first.type === 'verse' && Array.isArray(first.lines)
            ? first.lines.join(' ').replace(/\s+/g, ' ').trim()
            : '';
      if (/^[123]\s+[A-ZĐÀ-Ỹ"“]/.test(rawText)) {
        collected.push(rawText.replace(/^[123]\s+/, '').trim());
      }
    }
  }

  return normalizeAntiphonTuple(collected);
}

/**
 * Composes decoupled `psalmContent` (from the 4-Week Psalter or Feast) with the resolved
 * authoritative `antiphons[0..2]` across Office of Readings, Morning Prayer, and Evening Prayer.
 *
 * - For standard 3-section psalmody (`psalmSections.length === 3`), maps each slot 1-to-1
 *   (`0 -> 1 -> 2`), stripping all baked-in Psalter/Ordinary antiphons first.
 * - For combined multi-division psalmody (`psalmSections.length < 3`, such as Week 2 OOR Tv 103
 *   I/II/III or Week 3 OOR Tv 144 I/II/III), replaces each antiphon division sequentially (`0 -> 1 -> 2`).
 */
export function composePsalmodySectionsWithAntiphons<T extends PsalmodySectionLike>(
  sections: readonly T[],
  resolved: ResolvedPsalmodyAntiphons
): T[] {
  if (!resolved.antiphons || sections.length === 0) {
    return [...sections];
  }

  const antiphons = resolved.antiphons;
  const psalmIndices = findPsalmodySectionIndices(sections);

  if (psalmIndices.length === 0) {
    return [...sections];
  }

  const nextSections = [...sections];

  // Case A: Standard 3 distinct psalm/canticle sections (Morning, Evening I/II, Week 1 OOR)
  if (psalmIndices.length >= 3) {
    for (let slot = 0; slot < 3; slot += 1) {
      const secIdx = psalmIndices[slot];
      const sec = nextSections[secIdx];
      const pureContent = extractPsalmContentBlocks(sec.blocks);
      nextSections[secIdx] = {
        ...sec,
        blocks: [
          {
            type: 'antiphon',
            label: 'ĐC:',
            text: antiphons[slot],
          },
          ...pureContent,
        ],
      };
    }
    return nextSections;
  }

  // Case B: Combined multi-division psalm sections (e.g., Week 2 OOR Tv 103, Week 3 OOR Tv 144, Week 4 OOR Tv 23 + Tv 65)
  let cursor = 0;
  for (const secIdx of psalmIndices) {
    const sec = nextSections[secIdx];
    const antiphonBlockCount = sec.blocks.filter((b) => b && b.type === 'antiphon').length;

    if (antiphonBlockCount >= 2) {
      const replacedBlocks = sec.blocks.map((block) => {
        if (block && block.type === 'antiphon' && cursor < 3) {
          const replacementText = antiphons[cursor++];
          return {
            type: 'antiphon' as const,
            label: 'ĐC:',
            text: replacementText,
          };
        }
        return block;
      });
      nextSections[secIdx] = {
        ...sec,
        blocks: replacedBlocks,
      };
    } else if (cursor < 3) {
      const replacementText = antiphons[cursor++];
      const pureContent = extractPsalmContentBlocks(sec.blocks);
      nextSections[secIdx] = {
        ...sec,
        blocks: [
          {
            type: 'antiphon',
            label: 'ĐC:',
            text: replacementText,
          },
          ...pureContent,
        ],
      };
    }
  }

  return nextSections;
}
