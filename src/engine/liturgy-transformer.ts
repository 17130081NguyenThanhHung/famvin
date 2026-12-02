import type { HourSectionItem, StructuredLiturgyBlock } from '../types/liturgy';
import { localizeCitation, type SupportedLang } from '../lib/i18n';
import type {
  LiturgyHourSectionRow,
  LiturgySectionType,
  ParsedLiturgyPayload,
} from './liturgy-html-parser';

export interface StructuredSectionJsonb {
  schema_version: '1.0';
  section_order: number;
  section_type: LiturgySectionType;
  citation: string | null;
  canonical_citation: string | null;
  rubric_label: string;
  attribution: string;
  blocks: StructuredLiturgyBlock[];
}

export interface LiturgySectionTranslationRow {
  id: string;
  section_id: string;
  section_order: number;
  section_type: LiturgySectionType;
  language_code: string;
  title: string;
  psalm_citation: string | null;
  canonical_citation: string | null;
  rubric_label: string;
  source_attribution: string;
  structured_content: StructuredSectionJsonb;
}

export interface SharedSectionMetadata {
  section_id: string;
  section_order: number;
  section_type: LiturgySectionType;
  canonical_citation: string | null;
}

export interface TransformLiturgyOptions {
  languageCode?: string;
  sourceAttribution?: string;
  sharedMetadataByOrder?: Record<number, SharedSectionMetadata>;
}

export interface MultilingualTransformResult {
  liturgy_section_translations: LiturgySectionTranslationRow[];
  translations_by_lang: Record<string, LiturgySectionTranslationRow[]>;
  app_hour_sections: HourSectionItem[];
  shared_metadata: SharedSectionMetadata[];
}

const DEFAULT_RUBRIC_LABELS: Record<SupportedLang, Record<LiturgySectionType, string>> = {
  vi: {
    INVITATORY: 'Mở đầu Giờ Kinh · Chủ sự & Cộng đoàn',
    HYMN: 'Thánh Thi · Cộng đoàn hát hoặc đọc luân phiên',
    PSALMODY: 'Thánh Vịnh · Đọc luân phiên',
    READING: 'Bài Đọc Lời Chúa',
    CANTICLE: 'Thánh Ca Tin Mừng · Đứng đọc luân phiên',
    INTERCESSIONS: 'Lời Cầu · Chủ sự xướng & Cộng đoàn thưa',
    CONCLUDING_PRAYER: 'Lời Nguyện Kết Thúc · Chủ sự đọc',
    GENERAL: 'Phụng Vụ Giờ Kinh',
  },
  en: {
    INVITATORY: 'Introductory Verse · Presider & Assembly',
    HYMN: 'Hymn · Alternated or Sung Together',
    PSALMODY: 'Psalmody · Alternating Stanzas',
    READING: 'Scripture Reading',
    CANTICLE: 'Gospel Canticle · Stand',
    INTERCESSIONS: 'Intercessions · Presider & Assembly',
    CONCLUDING_PRAYER: 'Concluding Prayer · Presider',
    GENERAL: 'Liturgy of the Hours',
  },
  fr: {
    INVITATORY: 'Introduction · Président & Assemblée',
    HYMN: 'Hymne · Chantée ou récitée en alternance',
    PSALMODY: 'Psalmodie · Strophes alternées',
    READING: 'Lecture biblique',
    CANTICLE: 'Cantique évangélique · Debout',
    INTERCESSIONS: 'Intercessions · Président & Assemblée',
    CONCLUDING_PRAYER: 'Oraison · Président',
    GENERAL: 'Liturgie des Heures',
  },
  es: {
    INVITATORY: 'Invocación inicial · Presidente y Asamblea',
    HYMN: 'Himno · Cantado o recitado en alternancia',
    PSALMODY: 'Salmodia · Estrofas alternadas',
    READING: 'Lectura bíblica',
    CANTICLE: 'Cántico evangélico · De pie',
    INTERCESSIONS: 'Preces · Presidente y Asamblea',
    CONCLUDING_PRAYER: 'Oración conclusiva · Presidente',
    GENERAL: 'Liturgia de las Horas',
  },
  it: {
    INVITATORY: 'Introduzione · Presidente e Assemblea',
    HYMN: 'Inno · Cantato o recitato a cori alterni',
    PSALMODY: 'Salmodia · Strofe alternate',
    READING: 'Lettura biblica',
    CANTICLE: 'Cantico evangelico · In piedi',
    INTERCESSIONS: 'Intercessioni · Presidente e Assemblea',
    CONCLUDING_PRAYER: 'Orazione conclusiva · Presidente',
    GENERAL: 'Liturgia delle Ore',
  },
};

const BLOCK_DEFAULTS: Record<
  SupportedLang,
  {
    rubric: string;
    antiphon: string;
    response: string;
    doxology: string;
  }
> = {
  vi: {
    rubric: 'Chỉ dẫn phụng vụ',
    antiphon: 'ĐC',
    response: 'Xướng / Đáp',
    doxology: 'Vinh danh',
  },
  en: {
    rubric: 'Rubric',
    antiphon: 'Ant.',
    response: 'V./ R./',
    doxology: 'Doxology',
  },
  fr: {
    rubric: 'Rubrique',
    antiphon: 'Ant.',
    response: 'V./ R./',
    doxology: 'Doxologie',
  },
  es: {
    rubric: 'Rúbrica',
    antiphon: 'Ant.',
    response: 'V./ R./',
    doxology: 'Doxología',
  },
  it: {
    rubric: 'Rubrica',
    antiphon: 'Ant.',
    response: 'V./ R./',
    doxology: 'Dossologia',
  },
};

const CITATION_PATTERN =
  /\b((?:1\s*|2\s*)?(?:Tv|Ps|Sal|Lc|Lk|Mt|Ga|Jn|Gv|Mc|Mk|Cv|Acts|Ac|Hch|At|Is|Gr|Jer|Jr|Ger|Ed|Ezek|Ez|Đn|Dn|Dan|Rm|Rom|Cr|Cor|Co|Gl|Gal|Ep|Eph|Pl|Phil|Cl|Col|Tx|Thess|Tm|Tim|Dt|Heb|He|Hb|Eb|Gc|Jas|Jc|Pr|Pet|Pt|Pe|Gđt|Kh|Rev|Ap|St|Gen|Gn|Xh|Ex|Es|Đnl|Deut|Hc|Sir|Kn|Wis|Cn|Prov)\s*\d+(?:\s*\(\d+\))?(?:[,.:]\s*[\d\-a-z.]+)?)/i;

// Patterns matching voice / choir role labels and reading-voice directives across vi, en, fr, es, it
const COMBINED_VOICE_ROLE_PATTERNS: RegExp[] = [
  /(?:đọc|hát)\s+đối\s+đáp\s*(?:(?:bè|choir|chœur|choeur|coro)\s*(?:I{1,2}|1|2)\s*[/|&·\-–—]\s*(?:bè|choir|chœur|choeur|coro)\s*(?:I{1,2}|1|2))?/gi,
  /(?:bè|choir|chœur|choeur|coro|voice|side|bên)\s*(?:I{1,2}|1|2)\s*[/|&·\-–—]\s*(?:bè|choir|chœur|choeur|coro|voice|side|bên)\s*(?:I{1,2}|1|2)(?:\s+alternation)?/gi,
  /[\[\(]\s*(?:bè|choir|chœur|choeur|coro|voice|side)\s*(?:I{1,2}|1|2)(?:\s*(?:đọc|hát|xướng|đáp|thưa|[·•:\-–—]\s*\d+))?\s*[\]\)]/gi,
  /[\[\(]\s*(?:giọng\s+đọc(?:\s*:\s*[^\]\)]+)?|hát\s+đối\s+đáp|đọc\s+đối\s+đáp|đọc\s+chung|hát\s+chung|cả\s+cộng\s+đoàn(?:\s+(?:đọc|hát|thưa|đáp))?|cộng\s+đoàn\s+(?:đọc\s+chung|đáp|thưa)|chủ\s+sự\s+(?:đọc|xướng)|nam\s*[/|&\-]\s*nữ|bên\s+phải\s*[/|&\-]\s*bên\s+trái|bên\s+trái\s*[/|&\-]\s*bên\s+phải|all\s+together|choir\s+alternation|alternating\s+choirs?|cantor\s*[/|&]\s*all)\s*[\]\)]/gi,
];

const LEADING_VOICE_ROLE_PATTERN =
  /^\s*(?:(?:bè|choir|chœur|choeur|coro|voice|side)\s*(?:I{1,2}|1|2)(?:\s*(?:đọc|hát|xướng|đáp|thưa|[·•\-–—]\s*\d+))?|giọng\s+đọc(?:\s*:\s*[^\n:]+)?|(?:đọc|hát)\s+(?:đối\s+đáp|chung)|cả\s+cộng\s+đoàn\s+(?:đọc|hát)|cộng\s+đoàn\s+đọc\s+chung|bên\s+(?:phải|trái)|nam\s*[/|&]\s*nữ|all\s+together)(?:\s*[:.\-–—·•|]\s*|\s*$)/i;

const STANDALONE_VOICE_ROLE_PATTERN =
  /^\s*(?:(?:bè|choir|chœur|choeur|coro|voice|side)\s*(?:I{1,2}|1|2)(?:\s*(?:đọc|hát|xướng|đáp|thưa|[·•:\-–—]\s*\d+))?|giọng\s+đọc(?:\s*:\s*.+)?|(?:đọc|hát)\s+(?:đối\s+đáp|chung)|cả\s+cộng\s+đoàn(?:\s+(?:đọc|hát))?|cộng\s+đoàn\s+đọc\s+chung|bên\s+(?:phải|trái)|all\s+together|choir\s+alternation)\s*$/i;

function resolveSupportedLang(languageCode: string): SupportedLang {
  const normalized = languageCode.trim().toLowerCase();
  if (normalized in DEFAULT_RUBRIC_LABELS) {
    return normalized as SupportedLang;
  }
  return normalized === 'vi' ? 'vi' : 'en';
}

function cleanCitation(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ').replace(/[.,;:]+$/, '');
}

const TO_CANONICAL_CITATION_RULES: [RegExp, string][] = [
  [/\b(?:Tv|Sal)\b/g, 'Ps'],
  [/\bLc\b/g, 'Lk'],
  [/\b(?:Ga|Gv)\b/g, 'Jn'],
  [/\bMc\b/g, 'Mk'],
  [/\b(?:Cv|Ac|Hch|At)\b/g, 'Acts'],
  [/\b(?:Cr|Co)\b/g, 'Cor'],
  [/\bPl\b/g, 'Phil'],
  [/\bCl\b/g, 'Col'],
  [/\bTx\b/g, 'Thess'],
  [/\bTm\b/g, 'Tim'],
  [/\b(?:Dt|He|Hb|Eb)\b/g, 'Heb'],
  [/\b(?:Gc|Jc)\b/g, 'Jas'],
  [/\b(?:Pr|Pt|Pe)\b/g, 'Pet'],
  [/\b(?:Kh|Ap)\b/g, 'Rev'],
  [/\b(?:St|Gn)\b/g, 'Gen'],
  [/\b(?:Xh|Es)\b/g, 'Ex'],
  [/\bĐnl\b/g, 'Deut'],
  [/\bCn\b/g, 'Prov'],
  [/\bHc\b/g, 'Sir'],
  [/\b(?:Gr|Jr|Ger)\b/g, 'Jer'],
  [/\b(?:Ed|Ez)\b/g, 'Ezek'],
  [/\b(?:Đn|Dn)\b/g, 'Dan'],
  [/\bRom\b/g, 'Rm'],
  [/\bGal\b/g, 'Gl'],
  [/\bEph\b/g, 'Ep'],
];

const CANONICAL_TO_VI_RULES: [RegExp, string][] = [
  [/\bPs\b/g, 'Tv'],
  [/\bLk\b/g, 'Lc'],
  [/\bJn\b/g, 'Ga'],
  [/\bMk\b/g, 'Mc'],
  [/\bActs\b/g, 'Cv'],
  [/\bCor\b/g, 'Cr'],
  [/\bPhil\b/g, 'Pl'],
  [/\bCol\b/g, 'Cl'],
  [/\bThess\b/g, 'Tx'],
  [/\bTim\b/g, 'Tm'],
  [/\bHeb\b/g, 'Dt'],
  [/\bJas\b/g, 'Gc'],
  [/\bPet\b/g, 'Pr'],
  [/\bRev\b/g, 'Kh'],
  [/\bGen\b/g, 'St'],
  [/\bEx\b/g, 'Xh'],
  [/\bDeut\b/g, 'Đnl'],
  [/\bProv\b/g, 'Cn'],
  [/\bSir\b/g, 'Hc'],
  [/\bJer\b/g, 'Gr'],
  [/\bEzek\b/g, 'Ed'],
  [/\bDan\b/g, 'Đn'],
];

/**
 * Strips voice/choir role labels ('Bè I', 'Bè II', 'Bè 1', 'Bè 2', 'Choir I', 'Choir II',
 * 'Chœur I/II', 'Coro I/II', and numbered variants like 'Bè I · 1') from scraped text or labels.
 */
export function stripVoiceRoleLabels(input: string): string {
  if (!input) return '';
  let out = input;

  for (const pattern of COMBINED_VOICE_ROLE_PATTERNS) {
    out = out.replace(pattern, ' ');
  }

  // Strip repeated leading voice role markers (e.g. "Bè I · 1: ...")
  let prev: string;
  do {
    prev = out;
    out = out.replace(LEADING_VOICE_ROLE_PATTERN, '');
  } while (out !== prev);

  if (STANDALONE_VOICE_ROLE_PATTERN.test(out)) {
    return '';
  }

  return out
    .replace(/\[\s*\]|\(\s*\)/g, '')
    .replace(/\s*[·•]\s*(?=[·•]|$)/g, '')
    .replace(/^\s*[·•:\-–—|]+\s*/, '')
    .replace(/\s*[·•\-–—|]+\s*$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Returns true if the supplied label contains only a voice/choir role marker (or is empty).
 */
export function isVoiceRoleLabelOnly(label: string | undefined | null): boolean {
  if (!label) return true;
  return stripVoiceRoleLabels(label).length === 0;
}

/**
 * Normalizes a Scripture/Psalm citation into a consistent language-neutral canonical form
 * (e.g. "Tv 115, 10-19", "Sal 115, 10-19", "Ps 115, 10-19" -> "Ps 115, 10-19").
 */
export function canonicalizeCitation(citation: string | null | undefined): string | null {
  if (!citation || !citation.trim()) return null;
  let result = cleanCitation(citation);
  for (const [pattern, replacement] of TO_CANONICAL_CITATION_RULES) {
    result = result.replace(pattern, replacement);
  }
  return cleanCitation(result);
}

/**
 * Formats a canonical Scripture/Psalm citation into the target language's standard abbreviation
 * (e.g. "Ps 115, 10-19" -> "Tv 115, 10-19" in vi, "Ps 115, 10-19" in en/fr, "Sal 115, 10-19" in es/it).
 */
export function formatCitationForLanguage(
  citation: string | null | undefined,
  languageCode: string
): string | null {
  const canonical = canonicalizeCitation(citation);
  if (!canonical) return null;

  const lang = resolveSupportedLang(languageCode);
  let viForm = canonical;
  for (const [pattern, replacement] of CANONICAL_TO_VI_RULES) {
    viForm = viForm.replace(pattern, replacement);
  }
  if (lang === 'vi') {
    return cleanCitation(viForm);
  }
  return cleanCitation(localizeCitation(viForm, lang));
}

/**
 * Sanitizes a single scraped liturgy block by stripping voice/choir role labels ('Bè I', 'Bè II',
 * 'Choir I', 'Choir II', etc.) from text, lines, leader/people fields, and labels.
 */
export function sanitizeLiturgyBlock(block: StructuredLiturgyBlock): StructuredLiturgyBlock | null {
  const cleanedLabel = block.label ? stripVoiceRoleLabels(block.label) : '';
  const hasMeaningfulLabel = cleanedLabel.length > 0;

  if (block.type === 'verse') {
    const rawLines =
      Array.isArray(block.lines) && block.lines.length > 0
        ? block.lines
        : block.text
          ? block.text.split(/\r?\n/)
          : [];

    const sanitizedLines = rawLines
      .map((line) => stripVoiceRoleLabels(line))
      .filter((line) => line.length > 0);

    if (sanitizedLines.length === 0) return null;

    return {
      type: 'verse',
      ...(block.role ? { role: block.role } : {}),
      ...(typeof block.stanza === 'number' ? { stanza: block.stanza } : {}),
      ...(hasMeaningfulLabel ? { label: cleanedLabel } : {}),
      lines: sanitizedLines,
    };
  }

  if (block.type === 'response') {
    const leader = block.leader ? stripVoiceRoleLabels(block.leader) : '';
    const people = block.people ? stripVoiceRoleLabels(block.people) : '';
    if (!leader && !people) return null;
    return {
      type: 'response',
      role: block.role ?? 'PRESIDER',
      ...(hasMeaningfulLabel ? { label: cleanedLabel } : {}),
      ...(leader ? { leader } : {}),
      ...(people ? { people } : {}),
    };
  }

  const text = block.text ? stripVoiceRoleLabels(block.text) : '';
  if (!text) return null;

  return {
    type: block.type,
    ...(block.role ? { role: block.role } : {}),
    ...(hasMeaningfulLabel ? { label: cleanedLabel } : {}),
    text,
  };
}

/**
 * Normalizes a scraped `LiturgyHourSectionRow` by sanitizing its title, citation,
 * and content blocks of any voice/choir role markers.
 */
export function normalizeScrapedSection(section: LiturgyHourSectionRow): LiturgyHourSectionRow {
  const sanitizedBlocks = (section.content_blocks ?? [])
    .map((block) => sanitizeLiturgyBlock(block))
    .filter((block): block is StructuredLiturgyBlock => block !== null);

  const cleanedTitle = stripVoiceRoleLabels(section.title) || section.title.trim();
  const cleanedCitation = section.citation ? cleanCitation(section.citation) : null;

  return {
    ...section,
    title: cleanedTitle,
    citation: cleanedCitation,
    content_blocks: sanitizedBlocks,
  };
}

/**
 * Extracts and normalizes a Scripture or Psalm citation from a section's metadata,
 * title, opening blocks, or an optional fallback citation (e.g. "Tv 50 (51), 3-6", "Lc 1, 68-79").
 */
export function resolvePsalmCitation(
  section: LiturgyHourSectionRow,
  fallbackCitation?: string | null
): string | null {
  if (section.citation && section.citation.trim()) {
    return cleanCitation(section.citation);
  }

  const fromTitle = section.title.match(CITATION_PATTERN);
  if (fromTitle) {
    return cleanCitation(fromTitle[1]);
  }

  for (const block of (section.content_blocks ?? []).slice(0, 3)) {
    const candidate = block.label || block.text || block.lines?.[0] || '';
    const found = candidate.match(CITATION_PATTERN);
    if (found) {
      return cleanCitation(found[1]);
    }
  }

  if (fallbackCitation && fallbackCitation.trim()) {
    return cleanCitation(fallbackCitation);
  }

  return null;
}

/**
 * Resolves the primary liturgical rubric label for a section, prioritizing an explicit
 * leading rubric label (sanitized of voice/choir markers) if present, otherwise assigning
 * the canonical language-specific rubric label for the section type.
 */
export function resolveRubricLabel(
  section: LiturgyHourSectionRow,
  languageCode: string
): string {
  const firstRubric = (section.content_blocks ?? []).find(
    (b) => b.type === 'rubric' && b.text && b.text.trim().length > 0
  );
  const explicitLabel = firstRubric?.label ? stripVoiceRoleLabels(firstRubric.label) : '';
  if (explicitLabel) {
    return explicitLabel;
  }
  const lang = resolveSupportedLang(languageCode);
  const table = DEFAULT_RUBRIC_LABELS[lang];
  return table[section.section_type] ?? table.GENERAL;
}

function normalizeAttribution(
  sourceUrl: string | undefined,
  languageCode: string,
  override?: string
): string {
  if (override && override.trim()) return override.trim();
  if (sourceUrl && sourceUrl.toLowerCase().includes('kpv.vn')) {
    return 'Nhóm Phiên Dịch Các Giờ Kinh Phụng Vụ (kpv.vn)';
  }
  if (sourceUrl && sourceUrl.toLowerCase().includes('ktcgkpv.org')) {
    return 'Nhóm Phiên Dịch Các Giờ Kinh Phụng Vụ (ktcgkpv.org)';
  }
  const lang = resolveSupportedLang(languageCode);
  const defaults: Record<SupportedLang, string> = {
    vi: 'Gia Đình Vinh Sơn · Phụng Vụ Giờ Kinh',
    en: 'Vincentian Family · Liturgy of the Hours',
    fr: 'Famille Vincentienne · Liturgie des Heures',
    es: 'Familia Vicenciana · Liturgia de las Horas',
    it: 'Famiglia Vincenziana · Liturgia delle Ore',
  };
  return defaults[lang];
}

/**
 * Normalizes individual structured liturgy blocks into a uniform cross-language JSONB schema:
 * - Strips all voice/choir role labels ('Bè I', 'Bè II', 'Choir I', 'Choir II', etc.)
 * - Ensures every verse block uses a consistent `lines: string[]` structure and sequential `stanza`
 * - Preserves antiphon citation attribution and zero `undefined` properties across all languages
 */
export function normalizeBlocksForJsonb(
  blocks: StructuredLiturgyBlock[],
  languageCode: string,
  psalmCitation: string | null,
  sectionType?: LiturgySectionType
): StructuredLiturgyBlock[] {
  const lang = resolveSupportedLang(languageCode);
  const labels = BLOCK_DEFAULTS[lang];
  const isStanzaicSection =
    sectionType === 'PSALMODY' || sectionType === 'CANTICLE' || sectionType === 'HYMN';
  let stanzaIdx = 0;

  return blocks
    .map((rawBlock): StructuredLiturgyBlock | null => {
      const block = sanitizeLiturgyBlock(rawBlock);
      if (!block) return null;

      if (block.type === 'rubric') {
        const text = block.text?.trim();
        if (!text) return null;
        return {
          type: 'rubric',
          label: block.label?.trim() || labels.rubric,
          text,
        };
      }

      if (block.type === 'antiphon') {
        const text = block.text?.trim();
        if (!text) return null;
        const rawBaseLabel = block.label?.trim() || labels.antiphon;
        const isGenericAntiphonLabel = /^(ĐC|Điệp\s*ca|Ant\.?|Antiphona)$/i.test(rawBaseLabel);
        const canonicalBaseLabel = isGenericAntiphonLabel ? labels.antiphon : rawBaseLabel;
        const label =
          psalmCitation && !canonicalBaseLabel.includes(psalmCitation) && isGenericAntiphonLabel
            ? `${canonicalBaseLabel} (${psalmCitation})`
            : canonicalBaseLabel;
        return {
          type: 'antiphon',
          label,
          text,
        };
      }

      if (block.type === 'response') {
        const leader = block.leader?.trim() ?? '';
        const people = block.people?.trim() ?? '';
        if (!leader && !people) return null;
        return {
          type: 'response',
          role: 'PRESIDER',
          label: block.label?.trim() || labels.response,
          ...(leader ? { leader } : {}),
          ...(people ? { people } : {}),
        };
      }

      if (block.type === 'verse') {
        const lines = (block.lines ?? []).map((l) => l.trim()).filter(Boolean);
        if (lines.length === 0) return null;
        stanzaIdx += 1;
        const role = block.role ?? (stanzaIdx % 2 === 1 ? 'CHOIR_1' : 'CHOIR_2');
        const cleanedLabel = block.label?.trim();
        return {
          type: 'verse',
          role,
          stanza: stanzaIdx,
          ...(cleanedLabel && !isVoiceRoleLabelOnly(cleanedLabel) ? { label: cleanedLabel } : {}),
          lines,
        };
      }

      if (block.type === 'doxology') {
        const text = block.text?.trim();
        if (!text) return null;
        return {
          type: 'doxology',
          role: 'ALL',
          label: block.label?.trim() || labels.doxology,
          text,
        };
      }

      const text = block.text?.trim();
      if (!text) return null;

      if (isStanzaicSection) {
        const lines = text
          .split(/\r?\n/)
          .map((l) => stripVoiceRoleLabels(l))
          .filter(Boolean);
        if (lines.length === 0) return null;
        stanzaIdx += 1;
        const role = block.role ?? (stanzaIdx % 2 === 1 ? 'CHOIR_1' : 'CHOIR_2');
        return {
          type: 'verse',
          role,
          stanza: stanzaIdx,
          lines,
        };
      }

      return {
        type: 'paragraph',
        ...(block.label?.trim() ? { label: block.label.trim() } : {}),
        text,
      };
    })
    .filter((b): b is StructuredLiturgyBlock => b !== null);
}

/**
 * Maps scraped/parsed liturgical data (`ParsedLiturgyPayload`) into normalized structured
 * JSONB rows ready for `liturgy_section_translations`, sanitized of voice/choir labels
 * ('Bè I', 'Bè II', 'Choir I', 'Choir II') and structurally uniform across languages.
 */
export function transformToLiturgySectionTranslations(
  parsed: ParsedLiturgyPayload,
  options: TransformLiturgyOptions = {}
): LiturgySectionTranslationRow[] {
  const entry = parsed.liturgy_hours_entries[0];
  const languageCode = (options.languageCode ?? entry?.language_code ?? 'vi').trim().toLowerCase();
  const sourceAttribution = normalizeAttribution(
    entry?.source_url,
    languageCode,
    options.sourceAttribution
  );

  return parsed.liturgy_hour_sections.map((rawSection) => {
    const section = normalizeScrapedSection(rawSection);
    const shared = options.sharedMetadataByOrder?.[section.section_order];
    const sectionId = shared?.section_id ?? section.id;
    const sectionType = shared?.section_type ?? section.section_type;

    const extractedCitation = resolvePsalmCitation(section, shared?.canonical_citation);
    const canonicalCitation =
      shared?.canonical_citation ?? canonicalizeCitation(extractedCitation);
    const localizedCitation = formatCitationForLanguage(canonicalCitation, languageCode);

    const rubricLabel = resolveRubricLabel(
      { ...section, section_type: sectionType },
      languageCode
    );
    const normalizedBlocks = normalizeBlocksForJsonb(
      section.content_blocks,
      languageCode,
      localizedCitation,
      sectionType
    );

    const structuredContent: StructuredSectionJsonb = {
      schema_version: '1.0',
      section_order: section.section_order,
      section_type: sectionType,
      citation: localizedCitation,
      canonical_citation: canonicalCitation,
      rubric_label: rubricLabel,
      attribution: sourceAttribution,
      blocks: normalizedBlocks,
    };

    return {
      id: `${sectionId}__${languageCode}`,
      section_id: sectionId,
      section_order: section.section_order,
      section_type: sectionType,
      language_code: languageCode,
      title: section.title.trim(),
      psalm_citation: localizedCitation,
      canonical_citation: canonicalCitation,
      rubric_label: rubricLabel,
      source_attribution: sourceAttribution,
      structured_content: structuredContent,
    };
  });
}

/**
 * Normalizes and aligns translated liturgical payloads across multiple languages (e.g., vi, en, fr, es, it)
 * so every language entry shares the exact same `section_id`, `section_order`, `section_type`,
 * `canonical_citation`, localized `psalm_citation`, and sanitized block schema.
 */
export function transformMultilingualLiturgyEntries(
  payloadsByLang: Record<string, ParsedLiturgyPayload>,
  options: Omit<TransformLiturgyOptions, 'languageCode' | 'sharedMetadataByOrder'> = {}
): MultilingualTransformResult {
  const langEntries = Object.entries(payloadsByLang).filter(
    ([, payload]) => payload && Array.isArray(payload.liturgy_hour_sections)
  );

  // Build shared canonical metadata per section_order across all provided languages
  // Prioritize Vietnamese or English as canonical section_id source when available
  const orderedLangs = [...langEntries].sort(([a], [b]) => {
    const priority = (code: string) => (code === 'vi' ? 0 : code === 'en' ? 1 : 2);
    return priority(a) - priority(b);
  });

  const sharedMetadataByOrder: Record<number, SharedSectionMetadata> = {};
  const allOrders = new Set<number>();

  for (const [, payload] of orderedLangs) {
    for (const rawSection of payload.liturgy_hour_sections) {
      const section = normalizeScrapedSection(rawSection);
      const order = section.section_order;
      allOrders.add(order);

      const resolvedCitation = canonicalizeCitation(resolvePsalmCitation(section));
      const existing = sharedMetadataByOrder[order];

      if (!existing) {
        sharedMetadataByOrder[order] = {
          section_id: section.id,
          section_order: order,
          section_type: section.section_type,
          canonical_citation: resolvedCitation,
        };
      } else {
        if (!existing.canonical_citation && resolvedCitation) {
          existing.canonical_citation = resolvedCitation;
        }
        if (existing.section_type === 'GENERAL' && section.section_type !== 'GENERAL') {
          existing.section_type = section.section_type;
        }
      }
    }
  }

  const translationsByLang: Record<string, LiturgySectionTranslationRow[]> = {};
  const allTranslations: LiturgySectionTranslationRow[] = [];

  for (const [langCode, payload] of langEntries) {
    const normalizedLang = langCode.trim().toLowerCase();
    const rows = transformToLiturgySectionTranslations(payload, {
      ...options,
      languageCode: normalizedLang,
      sharedMetadataByOrder,
    });
    translationsByLang[normalizedLang] = rows;
    allTranslations.push(...rows);
  }

  const sortedOrders = Array.from(allOrders).sort((a, b) => a - b);
  const sharedMetadata = sortedOrders.map((order) => sharedMetadataByOrder[order]);

  const appHourSections: HourSectionItem[] = sharedMetadata.map((meta) => {
    const titleByLang: Record<string, string> = {};
    const blocksByLang: Record<string, StructuredLiturgyBlock[]> = {};

    for (const [langCode, rows] of Object.entries(translationsByLang)) {
      const match = rows.find((r) => r.section_order === meta.section_order);
      if (match) {
        titleByLang[langCode] = match.title;
        blocksByLang[langCode] = match.structured_content.blocks;
      }
    }

    return {
      id: meta.section_id,
      titleByLang,
      ...(meta.canonical_citation ? { citation: meta.canonical_citation } : {}),
      blocksByLang,
    };
  });

  return {
    liturgy_section_translations: allTranslations,
    translations_by_lang: translationsByLang,
    app_hour_sections: appHourSections,
    shared_metadata: sharedMetadata,
  };
}

export interface NormalizeScrapedContentOptions {
  languageCode?: string;
  sectionType?: LiturgySectionType;
  sectionOrder?: number;
  citation?: string | null;
  sourceUrl?: string;
  sourceAttribution?: string;
}

function decodeHtmlEntities(raw: string): string {
  return raw
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'");
}

function htmlOrTextToParagraphs(content: string): string[] {
  if (!content || !content.trim()) return [];
  const hasHtml = /<\/?[a-z][\s\S]*?>/i.test(content);
  if (!hasHtml) {
    return content
      .replace(/\r\n/g, '\n')
      .split(/\n\s*\n+/)
      .map((chunk) => chunk.trim())
      .filter(Boolean);
  }

  const normalized = decodeHtmlEntities(
    content
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<style[\s\S]*?<\/style>/gi, '')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(?:p|div|li|section|article|blockquote|h[1-6]|tr)>/gi, '\n\n')
      .replace(/<[^>]+>/g, '')
  );

  return normalized
    .replace(/\r\n/g, '\n')
    .split(/\n\s*\n+/)
    .map((chunk) => chunk.trim())
    .filter(Boolean);
}

function inferSectionTypeFromContent(
  paragraphs: string[],
  citation: string | null
): LiturgySectionType {
  const joined = paragraphs.join('\n').toLowerCase();
  if (/magnificat|benedictus|nunc\s+dimittis|linh\s+hồn\s+tôi\s+ngợi\s+khen|chúc\s+tụng\s+đức\s+chúa|my\s+soul\s+proclaims|blessed\s+be\s+the\s+lord/i.test(joined)) {
    return 'CANTICLE';
  }
  if (/^(?:đc|điệp\s*ca|ant\.?|antiphona)\b/im.test(joined) || (citation && /^(?:Tv|Ps|Sal)\b/i.test(citation))) {
    return 'PSALMODY';
  }
  if (/^(?:x\.|v\.)\s*.+(?:đ\.|r\.)\s*/im.test(joined)) {
    return 'INVITATORY';
  }
  if (paragraphs.some((p) => p.includes('\n'))) {
    return 'PSALMODY';
  }
  return 'GENERAL';
}

/**
 * Sanitizes raw scraped liturgical content (plain text or HTML from kpv.vn or translated sources),
 * removing all voice/choir role labels ('Bè I', 'Bè II', 'Choir I', 'Choir II', reading voice cues)
 * and returning a uniform `StructuredSectionJsonb` structure consistent across all languages.
 */
export function normalizeScrapedContent(
  content: string,
  options: NormalizeScrapedContentOptions = {}
): StructuredSectionJsonb {
  const languageCode = (options.languageCode ?? 'vi').trim().toLowerCase();
  const sectionOrder = options.sectionOrder ?? 1;
  const sourceAttribution = normalizeAttribution(
    options.sourceUrl ?? 'https://kpv.vn/',
    languageCode,
    options.sourceAttribution
  );

  const paragraphs = htmlOrTextToParagraphs(content);
  const detectedCitationMatch = content.match(CITATION_PATTERN);
  const rawCitation = options.citation ?? (detectedCitationMatch ? detectedCitationMatch[1] : null);
  const canonicalCitation = canonicalizeCitation(rawCitation);
  const localizedCitation = formatCitationForLanguage(canonicalCitation, languageCode);
  const sectionType =
    options.sectionType ?? inferSectionTypeFromContent(paragraphs, canonicalCitation);

  const isStanzaic =
    sectionType === 'PSALMODY' || sectionType === 'CANTICLE' || sectionType === 'HYMN';

  const rawBlocks: StructuredLiturgyBlock[] = [];
  let stanzaToggle = 1;

  for (const chunk of paragraphs) {
    const rawLines = chunk
      .split('\n')
      .map((line) => stripVoiceRoleLabels(line))
      .filter((line) => line.length > 0);

    if (rawLines.length === 0) continue;

    const singleLine = rawLines.join(' ').trim();

    // 1. Antiphon
    const antMatch = singleLine.match(/^(ĐC|Điệp\s*ca|Ant\.?|Antiphona)\s*[:.\-–]?\s*(.+)$/i);
    if (antMatch) {
      rawBlocks.push({
        type: 'antiphon',
        label: antMatch[1].trim(),
        text: antMatch[2].trim(),
      });
      continue;
    }

    // 2. Versicle / Response pair (X./Đ., V./R., Chủ sự:/Cộng đoàn:)
    const vrMatch = singleLine.match(
      /^(?:X\.|V\.|Chủ\s*sự\s*:|Presider\s*:)\s*(.+?)\s+(?:Đ\.|R\.|Cộng\s*đoàn\s*:|All\s*:)\s*(.+)$/i
    );
    if (vrMatch) {
      rawBlocks.push({
        type: 'response',
        role: 'PRESIDER',
        leader: vrMatch[1].trim(),
        people: vrMatch[2].trim(),
      });
      continue;
    }

    // 3. Doxology
    if (
      /^(?:Vinh\s+danh\s+Chúa\s+Cha|Glory\s+to\s+the\s+Father|Gloire\s+au\s+Père|Gloria\s+al\s+Padre)/i.test(
        singleLine
      )
    ) {
      rawBlocks.push({
        type: 'doxology',
        role: 'ALL',
        text: singleLine,
      });
      continue;
    }

    // 4. Explicit liturgical posture rubric (not voice cues, which were already stripped)
    if (
      /^(?:Mọi\s+người\s+đứng|Đứng\s+đọc|Thinh\s+lặng|All\s+stand|Silence|Tous\s+se\s+lèvent)/i.test(
        singleLine
      )
    ) {
      rawBlocks.push({
        type: 'rubric',
        text: singleLine,
      });
      continue;
    }

    // 5. Psalmody / Canticle / Hymn verses or multiline stanzas
    if (isStanzaic || rawLines.length > 1) {
      rawBlocks.push({
        type: 'verse',
        role: stanzaToggle === 1 ? 'CHOIR_1' : 'CHOIR_2',
        lines: rawLines,
      });
      stanzaToggle = stanzaToggle === 1 ? 2 : 1;
      continue;
    }

    // 6. Standard prose paragraph
    rawBlocks.push({
      type: 'paragraph',
      text: singleLine,
    });
  }

  const normalizedBlocks = normalizeBlocksForJsonb(
    rawBlocks,
    languageCode,
    localizedCitation,
    sectionType
  );

  const rubricLabel =
    DEFAULT_RUBRIC_LABELS[resolveSupportedLang(languageCode)][sectionType] ??
    DEFAULT_RUBRIC_LABELS[resolveSupportedLang(languageCode)].GENERAL;

  return {
    schema_version: '1.0',
    section_order: sectionOrder,
    section_type: sectionType,
    citation: localizedCitation,
    canonical_citation: canonicalCitation,
    rubric_label: rubricLabel,
    attribution: sourceAttribution,
    blocks: normalizedBlocks,
  };
}

