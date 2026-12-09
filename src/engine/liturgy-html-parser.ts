import * as cheerio from 'cheerio';
import type {
  HourSectionItem,
  LiturgicalHourType,
  StructuredLiturgyBlock,
} from '../types/liturgy';
import { detectDeviceTimezone, getLocalClockSnapshot } from './timezone-clock';

export type LiturgySectionType =
  | 'INVITATORY'
  | 'HYMN'
  | 'PSALMODY'
  | 'READING'
  | 'CANTICLE'
  | 'INTERCESSIONS'
  | 'CONCLUDING_PRAYER'
  | 'GENERAL';

export interface LiturgyHoursEntryRow {
  id: string;
  celebration_slug: string;
  hour_type: LiturgicalHourType;
  language_code: string;
  liturgical_date: string;
  title: string;
  source_url: string;
  psalter_week: 1 | 2 | 3 | 4;
  parsed_at: string;
}

export interface LiturgyHourSectionRow {
  id: string;
  entry_id: string;
  section_order: number;
  section_type: LiturgySectionType;
  title: string;
  citation: string | null;
  content_blocks: StructuredLiturgyBlock[];
}

export interface ParsedLiturgyPayload {
  liturgy_hours_entries: LiturgyHoursEntryRow[];
  liturgy_hour_sections: LiturgyHourSectionRow[];
  app_hour_sections: HourSectionItem[];
}

export interface ParseLiturgyHtmlOptions {
  celebrationSlug?: string;
  hourType?: LiturgicalHourType;
  languageCode?: string;
  liturgicalDate?: string;
  sourceUrl?: string;
  psalterWeek?: 1 | 2 | 3 | 4;
}

const ALLOWED_FETCH_HOSTS = new Set([
  'kpv.vn',
  'www.kpv.vn',
  'ktcgkpv.org',
  'www.ktcgkpv.org',
]);

/**
 * Validates that a remote URL uses HTTPS and points strictly to an allowlisted liturgical host
 * (blocks private IPs, loopback, metadata endpoints, and arbitrary hosts).
 */
export function validateAllowedLiturgyUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('URL không hợp lệ.');
  }
  if (parsed.protocol !== 'https:') {
    throw new Error('Chỉ cho phép giao thức HTTPS.');
  }
  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_FETCH_HOSTS.has(host)) {
    throw new Error(
      `Tên miền "${host}" không nằm trong danh sách cho phép (${Array.from(ALLOWED_FETCH_HOSTS).join(', ')}).`
    );
  }
  return parsed;
}

function classifySectionType(heading: string): LiturgySectionType {
  const h = heading.toLowerCase();
  if (h.includes('mở đầu') || h.includes('xướng') || h.includes('invitatory') || h.includes('introduction') || h.includes('invocación') || h.includes('introduzione')) return 'INVITATORY';
  if (h.includes('thánh thi') || h.includes('hymn') || h.includes('himno') || h.includes('inno')) return 'HYMN';
  if (h.includes('thánh vịnh') || h.includes('psalm') || h.includes('psaume') || h.includes('salmo') || h.includes('điệp ca')) return 'PSALMODY';
  if (h.includes('bài đọc') || h.includes('lời chúa') || h.includes('reading') || h.includes('lecture') || h.includes('lectura') || h.includes('lettura')) return 'READING';
  if (h.includes('thánh ca') || h.includes('cantique') || h.includes('cántico') || h.includes('cantico') || h.includes('benedictus') || h.includes('magnificat') || h.includes('nunc dimittis')) return 'CANTICLE';
  if (h.includes('lời cầu') || h.includes('intercession') || h.includes('preces') || h.includes('intercessioni')) return 'INTERCESSIONS';
  if (h.includes('lời nguyện') || h.includes('kết thúc') || h.includes('prayer') || h.includes('oraison') || h.includes('oración') || h.includes('orazione')) return 'CONCLUDING_PRAYER';
  return 'GENERAL';
}

function extractCitation(heading: string): { cleanTitle: string; citation: string | null } {
  const match = heading.match(/\(([^)]*(?:Tv|Ps|Lc|Mt|Ga|Mc|Is|Rm|Ep|Cr|Kh|St|Gđt|Pl|Cl|Dt)\s*[^)]*)\)/i);
  if (!match) return { cleanTitle: heading.trim(), citation: null };
  const citation = match[1].trim();
  const cleanTitle = heading.replace(match[0], '').replace(/\s{2,}/g, ' ').trim();
  return { cleanTitle: cleanTitle || heading.trim(), citation };
}

function isRubricElement($el: cheerio.Cheerio<any>): boolean {
  const cls = ($el.attr('class') ?? '').toLowerCase();
  const style = ($el.attr('style') ?? '').toLowerCase();
  return (
    cls.includes('rubric') ||
    cls.includes('red') ||
    cls.includes('chudo') ||
    cls.includes('huongdan') ||
    style.includes('color: red') ||
    style.includes('color:red') ||
    style.includes('#c') ||
    style.includes('#9') ||
    style.includes('#a') ||
    style.includes('#b')
  );
}

function normalizeWhitespace(input: string): string {
  return input.replace(/\u00a0/g, ' ').replace(/[ \t]+/g, ' ').trim();
}

/**
 * Pure Cheerio HTML parser that extracts liturgical text safely (plain text only, no raw HTML)
 * and maps it into `liturgy_hours_entries`, `liturgy_hour_sections`, and app `HourSectionItem[]`.
 */
export function parseLiturgicalHtml(
  html: string,
  options: ParseLiturgyHtmlOptions = {}
): ParsedLiturgyPayload {
  const $ = cheerio.load(html);

  // Strip executable / non-content tags before extracting text
  $('script, style, noscript, iframe, nav, footer, header, form, button, svg').remove();

  const celebrationSlug = options.celebrationSlug || 'DEFAULT_PSALTER';
  const hourType: LiturgicalHourType = options.hourType || 'MORNING_PRAYER';
  const languageCode = options.languageCode || 'vi';
  const liturgicalDate =
    options.liturgicalDate ||
    getLocalClockSnapshot(new Date(), detectDeviceTimezone()).localDateISO;
  const sourceUrl = options.sourceUrl || 'https://kpv.vn/';
  const psalterWeek = options.psalterWeek || 1;

  const entryId = `entry-${celebrationSlug}-${hourType.toLowerCase()}-${liturgicalDate}`;

  // Pick main liturgical content root if present, else body
  const $root =
    $('main, article, .liturgy-content, .entry-content, .post-content, #content').first().length > 0
      ? $('main, article, .liturgy-content, .entry-content, .post-content, #content').first()
      : $('body');

  const pageTitle =
    normalizeWhitespace($root.find('h1').first().text()) ||
    normalizeWhitespace($('title').first().text()) ||
    'Giờ Kinh Phụng Vụ';

  interface WorkingSection {
    title: string;
    citation: string | null;
    sectionType: LiturgySectionType;
    blocks: StructuredLiturgyBlock[];
  }

  const sections: WorkingSection[] = [];
  let currentSection: WorkingSection = {
    title: 'Mở đầu Giờ Kinh',
    citation: null,
    sectionType: 'INVITATORY',
    blocks: [],
  };

  let choirToggle = 1;
  let stanzaCounter = 1;

  const flushCurrentIfNonEmpty = () => {
    if (currentSection.blocks.length > 0) {
      sections.push(currentSection);
    }
  };

  const elements = $root.find('h2, h3, h4, p, blockquote, li').toArray();

  for (const node of elements) {
    const $el = $(node);
    const tag = node.tagName.toLowerCase();
    const rawText = normalizeWhitespace($el.text());
    if (!rawText) continue;

    if (tag === 'h2' || tag === 'h3' || tag === 'h4') {
      flushCurrentIfNonEmpty();
      const { cleanTitle, citation } = extractCitation(rawText);
      currentSection = {
        title: cleanTitle,
        citation,
        sectionType: classifySectionType(cleanTitle),
        blocks: [],
      };
      choirToggle = 1;
      stanzaCounter = 1;
      continue;
    }

    // 1. Rubric detection (red liturgical instructions)
    if (isRubricElement($el)) {
      currentSection.blocks.push({
        type: 'rubric',
        text: rawText,
      });
      continue;
    }

    // 2. Antiphon detection ("ĐC:", "ĐC 1:", "Ant.", "Điệp ca:")
    const antMatch = rawText.match(/^(ĐC(?:\s*\d+)?|Điệp\s*ca(?:\s*\d+)?|Ant\.?(?:\s*\d+)?)\s*[:.]\s*(.+)$/i);
    if (antMatch) {
      currentSection.blocks.push({
        type: 'antiphon',
        label: antMatch[1].trim(),
        text: antMatch[2].trim(),
      });
      continue;
    }

    // 3. Presider / Congregation response detection ("X." / "Đ." or "Chủ sự:" / "Cộng đoàn:" or "V./" / "R./")
    const respInlineMatch = rawText.match(
      /^(?:X\.|Chủ\s*sự:|V\.\/)\s*(.+?)\s+(?:Đ\.|Cộng\s*đoàn:|Thưa:|R\.\/)\s*(.+)$/i
    );
    if (respInlineMatch) {
      currentSection.blocks.push({
        type: 'response',
        leader: respInlineMatch[1].trim(),
        people: respInlineMatch[2].trim(),
      });
      continue;
    }

    const leaderOnlyMatch = rawText.match(/^(?:X\.|Chủ\s*sự:|V\.\/)\s*(.+)$/i);
    if (leaderOnlyMatch) {
      currentSection.blocks.push({
        type: 'response',
        leader: leaderOnlyMatch[1].trim(),
        people: '',
      });
      continue;
    }

    const peopleOnlyMatch = rawText.match(/^(?:Đ\.|Cộng\s*đoàn:|Thưa:|R\.\/)\s*(.+)$/i);
    if (peopleOnlyMatch) {
      const prev = currentSection.blocks[currentSection.blocks.length - 1];
      if (prev && prev.type === 'response' && !prev.people) {
        prev.people = peopleOnlyMatch[1].trim();
      } else {
        currentSection.blocks.push({
          type: 'response',
          people: peopleOnlyMatch[1].trim(),
        });
      }
      continue;
    }

    // 4. Doxology detection
    if (/^Vinh\s+danh\s+Chúa\s+Cha|^Glory\s+to\s+the\s+Father/i.test(rawText)) {
      currentSection.blocks.push({
        type: 'doxology',
        text: rawText,
      });
      continue;
    }

    // 5. Psalmody / Canticle / Hymn alternating Choir I / Choir II verses
    if (
      currentSection.sectionType === 'PSALMODY' ||
      currentSection.sectionType === 'CANTICLE' ||
      currentSection.sectionType === 'HYMN'
    ) {
      // Split multiline stanza on <br> or line breaks
      const innerWithBreaks = ($el.html() ?? '').replace(/<br\s*\/?>/gi, '\n');
      const $tmp = cheerio.load(`<div>${innerWithBreaks}</div>`);
      const lines = $tmp('div')
        .text()
        .split('\n')
        .map((l) => normalizeWhitespace(l))
        .filter(Boolean);

      const role = choirToggle === 1 ? 'CHOIR_1' : 'CHOIR_2';
      currentSection.blocks.push({
        type: 'verse',
        role,
        stanza: stanzaCounter,
        lines: lines.length > 0 ? lines : [rawText],
      });
      choirToggle = choirToggle === 1 ? 2 : 1;
      stanzaCounter += 1;
      continue;
    }

    // 6. Standard paragraph
    currentSection.blocks.push({
      type: 'paragraph',
      text: rawText,
    });
  }

  flushCurrentIfNonEmpty();

  const entryRow: LiturgyHoursEntryRow = {
    id: entryId,
    celebration_slug: celebrationSlug,
    hour_type: hourType,
    language_code: languageCode,
    liturgical_date: liturgicalDate,
    title: pageTitle,
    source_url: sourceUrl,
    psalter_week: psalterWeek,
    parsed_at: new Date().toISOString(),
  };

  const sectionRows: LiturgyHourSectionRow[] = sections.map((sec, idx) => ({
    id: `${entryId}-sec-${idx + 1}`,
    entry_id: entryId,
    section_order: idx + 1,
    section_type: sec.sectionType,
    title: sec.title,
    citation: sec.citation,
    content_blocks: sec.blocks,
  }));

  const appHourSections: HourSectionItem[] = sectionRows.map((row) => ({
    id: row.id,
    titleByLang: { [languageCode]: row.title },
    ...(row.citation ? { citation: row.citation } : {}),
    blocksByLang: { [languageCode]: row.content_blocks },
  }));

  return {
    liturgy_hours_entries: [entryRow],
    liturgy_hour_sections: sectionRows,
    app_hour_sections: appHourSections,
  };
}
