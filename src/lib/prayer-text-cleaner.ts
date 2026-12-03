import type { VincentianPrayerItem } from '../types/heritage';

type PrayerTranslationEntry = VincentianPrayerItem['translations'][string];
type PrayerBlockEntry = PrayerTranslationEntry['blocks'][number];

const LEGACY_PDF_INSTRUCTION_VI =
  /Mở tệp\s*["“]?Sổ Tay Kinh Hằng Ngày\s*\(PDF gốc\)["”]?\s*ở phía trên để xem đầy đủ khuông nhạc trang\s*[\d–-]+.?/i;
const LEGACY_PDF_INSTRUCTION_EN =
  /Open the original\s*["“]?Daily Prayers Booklet\s*\(PDF\)["”]?\s*above to view full musical notation on pages\s*[\d–-]+.?/i;

/**
 * Strips legacy print/PDF page citations (e.g. "(tr. 3–4)", "— tr. 22–38", "(pp. 13–14)", "(p. 12)")
 * and external PDF booklet instructions from hydrated IndexedDB/Firestore prayer items
 * without altering custom Admin prayer content.
 */
export function stripLegacyPageAndPdfNotes(text: string): string {
  if (!text) return text;

  if (LEGACY_PDF_INSTRUCTION_VI.test(text)) {
    return 'Danh mục các bài hát và thánh ca thường dùng trong Giờ Kinh cộng đoàn Gia đình Vinh Sơn.';
  }
  if (LEGACY_PDF_INSTRUCTION_EN.test(text)) {
    return 'Index of chants and hymns used in Vincentian community Liturgy of the Hours.';
  }

  let cleaned = text
    // Legacy sheet music index parentheticals in titles
    .replace(/\s*\(Danh Mục Bản Nhạc\s*[—–-]\s*tr\.\s*[\d–-]+\)/gi, '')
    .replace(/\s*\(Sheet Music Index\s*[—–-]\s*pp?\.\s*[\d–-]+\)/gi, '')
    // Legacy booklet-with-pages parentheticals & suffixes in rubric instructions
    .replace(/\s*\(Sổ tay Kinh Hằng Ngày,\s*tr\.\s*[\d–-]+(?:\s*&\s*tr\.\s*[\d–-]+)?\)/gi, '')
    .replace(/\s*[—–-]\s*Sổ tay Kinh Hằng Ngày\s*\(tr\.\s*[\d–-]+(?:\s*&\s*tr\.\s*[\d–-]+)?\)/gi, '')
    .replace(/\s*\(Vincentian Daily Prayers Booklet,\s*pp?\.\s*[\d–-]+(?:\s*&\s*[\d–-]+)?\)/gi, '')
    // Generic parenthetical page ranges like "(tr. 4–5)", "(tr. 4–5 & tr. 21)", "(pp. 7 & 23)", "(p. 37)"
    .replace(
      /\s*\(\s*(?:tr|pp?)\.\s*[\d–-]+(?:\s*&\s*(?:(?:tr|pp?)\.\s*)?[\d–-]+)?\s*\)/gi,
      ''
    )
    // Trailing dash page ranges per line like " — tr. 22" or " — pp. 31–32"
    .replace(/[ \t]*[—–-][ \t]*(?:tr|pp?)\.\s*[\d–-]+(?=\s*(?:\n|$))/gim, '')
    // Legacy PDF suffix
    .replace(/\s*\(PDF(?:\s+gốc)?\)/gi, '')
    // Legacy sheet-music heading text
    .replace(
      /Mục lục các bài hát có khuông nhạc trong Sổ tay Kinh Hằng Ngày:/gi,
      'Danh mục các bài hát trong Giờ Kinh:'
    )
    .replace(
      /Index of musical scores included in the Vincentian Daily Prayers Booklet:/gi,
      'Index of chants and hymns:'
    );

  // Tidy punctuation spacing left behind before periods or colons
  cleaned = cleaned
    .replace(/\s+([.:])/g, '$1')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();

  return cleaned;
}

function cleanBlock(block: PrayerBlockEntry): PrayerBlockEntry {
  return {
    ...block,
    ...(block.label ? { label: stripLegacyPageAndPdfNotes(block.label) } : {}),
    ...(block.text ? { text: stripLegacyPageAndPdfNotes(block.text) } : {}),
    ...(block.lines ? { lines: block.lines.map(stripLegacyPageAndPdfNotes) } : {}),
  };
}

function cleanTranslation(t: PrayerTranslationEntry): PrayerTranslationEntry {
  return {
    ...t,
    title: stripLegacyPageAndPdfNotes(t.title),
    ...(t.rubricInstruction
      ? { rubricInstruction: stripLegacyPageAndPdfNotes(t.rubricInstruction) }
      : {}),
    blocks: Array.isArray(t.blocks) ? t.blocks.map(cleanBlock) : [],
  };
}

export function sanitizePrayersForWebReader(
  prayers: VincentianPrayerItem[]
): VincentianPrayerItem[] {
  return prayers.map((prayer) => {
    const cleanedTranslations: Record<string, PrayerTranslationEntry> = {};
    for (const [langCode, translation] of Object.entries(prayer.translations ?? {})) {
      cleanedTranslations[langCode] = cleanTranslation(translation);
    }
    return {
      ...prayer,
      translations: cleanedTranslations,
    };
  });
}
