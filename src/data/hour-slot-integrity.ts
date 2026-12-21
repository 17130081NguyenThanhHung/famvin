import type {
  HourSectionItem,
  LiturgicalHourType,
  StructuredLiturgyBlock,
} from '../types/liturgy';

const HYMN_TITLE_RE =
  /^(?:Thánh\s+[Tt]hi|Giờ\s+(?:Ba|Sáu|Chín)\s*[·•:\-–—]?\s*Thánh\s+[Tt]hi|Hymn|Hymne|Himno|Inno)\b/i;

const TE_DEUM_TITLE_RE = /\bTe\s*Deum\b|Lạy\s+Thiên\s+Chúa|Thánh\s+(?:thi|ca)\s+Tạ\s+ơn/i;

const SHORT_READING_TITLE_RE =
  /^(?:Lời\s+Chúa|Bài\s+đọc\s+ngắn|Short\s+Reading|Lecture\s+brève|Lectura\s+breve|Lettura\s+breve)\b/i;

const SHORT_RESPONSORY_TITLE_RE =
  /^(?:Xướng\s+đáp|(?:Short\s+)?Responsory|Répons\s+bref|Responsorio\s+breve)\b/i;

const GOSPEL_CANTICLE_ANTIPHON_TITLE_RE =
  /^(?:Điệp\s+ca\s+Thánh\s+ca\s+Tin\s+Mừng|Tc\s+Tin\s+Mừng(?:\s+ĐC\b.*|\s*$)|Điệp\s+ca\s+(?:Benedictus|Magnificat|Nunc\s+Dimittis)|Gospel\s+Canticle\s+Antiphon)\b/i;

const GOSPEL_CANTICLE_BODY_TITLE_RE =
  /^(?:Thánh\s+ca\s+Tin\s+Mừng|Canticle\s+of\s+(?:Zechariah|Mary|Simeon)|Benedictus|Magnificat|Nunc\s+Dimittis)\b/i;

const CONCLUDING_PRAYER_TITLE_RE =
  /^(?:Lời\s+nguyện|Concluding\s+Prayer|Prayer|Collect|Oraison|Oración|Orazione)\b/i;

const COMMEMORATION_PRAYER_TITLE_RE =
  /K[ỷỉ]\s+niệm|Tưởng\s+niệm|Kính\s+nhớ|Commemoration|Mémoire|Conmemoración|Memoria\s+facoltativa/i;

const DOXOLOGY_TEXT_RE =
  /^(?:Vinh\s+danh\s+Chúa\s+Cha|Sáng\s+danh\s+Đức\s+Chúa\s+Cha|Glory\s+to\s+the\s+Father|Gloire\s+au\s+Père|Gloria\s+al\s+Padre|Glória\s+Patri)/i;

/**
 * Returns true if the section title represents a liturgical Hymn ("Thánh thi"),
 * excluding the Office of Readings Te Deum hymn ("Thánh thi “Lạy Thiên Chúa” (Te Deum)").
 */
export function isHymnSectionTitle(title?: string): boolean {
  if (!title) return false;
  const trimmed = title.trim();
  if (TE_DEUM_TITLE_RE.test(trimmed)) return false;
  return HYMN_TITLE_RE.test(trimmed);
}

function isDoxologyLikeBlock(block: StructuredLiturgyBlock): boolean {
  if (block.type === 'doxology') return true;
  if (block.type !== 'verse' && block.type !== 'paragraph') return false;
  const txt = (block.lines && block.lines.length > 0 ? block.lines.join(' ') : block.text ?? '').trim();
  if (!txt || txt.length > 260) return false;
  return DOXOLOGY_TEXT_RE.test(txt);
}

/**
 * Strips any accidental Doxology ("Vinh danh Chúa Cha...") or Antiphon ("ĐC:") blocks
 * from a Hymn section so every Hymn strictly concludes with its final poetic stanza.
 */
export function sanitizeHymnBlocks(blocks: StructuredLiturgyBlock[]): StructuredLiturgyBlock[] {
  if (!Array.isArray(blocks) || blocks.length === 0) return blocks;
  return blocks.filter((b) => {
    if (b.type === 'antiphon') return false;
    if (isDoxologyLikeBlock(b)) return false;
    return true;
  });
}

type SingleValueSlotKind =
  | 'HYMN'
  | 'SHORT_READING'
  | 'SHORT_RESPONSORY'
  | 'GOSPEL_CANTICLE_ANTIPHON'
  | 'GOSPEL_CANTICLE_BODY'
  | 'CONCLUDING_PRAYER';

function classifySingleValueSlot(
  section: HourSectionItem,
  activeHour: LiturgicalHourType
): SingleValueSlotKind | null {
  const title = (section.titleByLang?.vi ?? section.titleByLang?.en ?? '').trim();
  if (!title) return null;

  if (TE_DEUM_TITLE_RE.test(title) || section.id === 'canonical-te-deum') {
    return null;
  }

  if (HYMN_TITLE_RE.test(title)) {
    return 'HYMN';
  }

  // Office of Readings legitimately has 2 Readings and 2 Responsories — never collapse those!
  if (activeHour !== 'OFFICE_OF_READINGS') {
    if (SHORT_READING_TITLE_RE.test(title)) return 'SHORT_READING';
    if (SHORT_RESPONSORY_TITLE_RE.test(title)) return 'SHORT_RESPONSORY';
  }

  if (GOSPEL_CANTICLE_ANTIPHON_TITLE_RE.test(title)) {
    return 'GOSPEL_CANTICLE_ANTIPHON';
  }
  if (GOSPEL_CANTICLE_BODY_TITLE_RE.test(title)) {
    return 'GOSPEL_CANTICLE_BODY';
  }
  if (CONCLUDING_PRAYER_TITLE_RE.test(title) && !COMMEMORATION_PRAYER_TITLE_RE.test(title)) {
    return 'CONCLUDING_PRAYER';
  }
  return null;
}

/**
 * Enforces strict single-slot uniqueness and Hymn closure hygiene across all 7 Liturgical Hours:
 *
 * 1. **Single Hymn Guarantee (Rule 1):** At most ONE Hymn ("Thánh thi") per hour across all 7 hours
 *    (keeping the authoritative higher-priority Hymn and dropping any duplicate base Hymn).
 * 2. **Strict No-Doxology / No-Antiphon on Hymns (Rule 2):** Ensures the Hymn section never carries
 *    a Doxology ("Sáng Danh") or Antiphon frame.
 * 3. **Single-Value Slot Uniqueness (Rule 3):** Guarantees no duplicate Short Reading, Short Responsory,
 *    Gospel Canticle Antiphon, Gospel Canticle Body, or primary Concluding Prayer (while preserving
 *    Office of Readings Reading I/II & Responsory I/II and optional Commemoration prayers).
 */
export function enforceStrictHourSlotUniqueness(
  sections: HourSectionItem[],
  activeHour: LiturgicalHourType
): HourSectionItem[] {
  if (!Array.isArray(sections) || sections.length === 0) {
    return sections;
  }

  const seenSlots = new Set<SingleValueSlotKind>();
  const out: HourSectionItem[] = [];

  for (const sec of sections) {
    if (!sec || typeof sec !== 'object') continue;
    const slot = classifySingleValueSlot(sec, activeHour);

    if (slot) {
      if (seenSlots.has(slot)) {
        // Drop duplicate single-value slot (strict override, never append a second copy)
        continue;
      }
      seenSlots.add(slot);

      if (slot === 'HYMN') {
        const sanitizedBlocksByLang: Record<string, StructuredLiturgyBlock[]> = {};
        for (const [langKey, blocks] of Object.entries(sec.blocksByLang ?? {})) {
          sanitizedBlocksByLang[langKey] = Array.isArray(blocks)
            ? sanitizeHymnBlocks(blocks)
            : blocks;
        }
        out.push({
          ...sec,
          blocksByLang: sanitizedBlocksByLang,
        });
        continue;
      }
    }

    out.push(sec);
  }

  return out;
}
