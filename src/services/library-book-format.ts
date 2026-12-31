import type {
  BookCategory,
  LibraryBook,
  LibraryChapter,
  LibraryFootnote,
} from '../types/heritage';

export const LIBRARY_BOOK_CATEGORIES: BookCategory[] = [
  'COSTE_CONFERENCES',
  'COSTE_LETTERS',
  'CONSTITUTIONS',
  'LOUISE_WRITINGS',
  'SPIRITUALITY',
];

const VALID_CATEGORY_SET = new Set<string>(LIBRARY_BOOK_CATEGORIES);

const ROMAN_PAIRS: ReadonlyArray<readonly [number, string]> = [
  [1000, 'M'],
  [900, 'CM'],
  [500, 'D'],
  [400, 'CD'],
  [100, 'C'],
  [90, 'XC'],
  [50, 'L'],
  [40, 'XL'],
  [10, 'X'],
  [9, 'IX'],
  [5, 'V'],
  [4, 'IV'],
  [1, 'I'],
];

function toRomanNumeral(num: number): string {
  const n = Math.floor(num);
  if (!Number.isFinite(n) || n <= 0 || n >= 4000) {
    return String(Math.max(1, Number.isFinite(n) ? n : 1));
  }
  let remaining = n;
  let out = '';
  for (const [value, symbol] of ROMAN_PAIRS) {
    while (remaining >= value) {
      out += symbol;
      remaining -= value;
    }
  }
  return out;
}

const AUTO_CHAPTER_CODE_RE = /^(?:(?:Chương|Chapter|Ch\.?)\s*[IVXLCDM\d]+|[IVXLCDM]+)$/i;

function normalizeFootnotes(raw: unknown): LibraryFootnote[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: LibraryFootnote[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Partial<LibraryFootnote>;
    out.push({
      id: typeof rec.id === 'string' ? rec.id.trim() : String(rec.id ?? '').trim(),
      text: typeof rec.text === 'string' ? rec.text : '',
    });
  }
  return out;
}

export function normalizeLibraryBook(
  book: Partial<LibraryBook> | null | undefined
): LibraryBook {
  const raw = book && typeof book === 'object' ? book : {};
  const id =
    typeof raw.id === 'string' && raw.id.trim().length > 0
      ? raw.id.trim()
      : 'book-untitled';
  const slug =
    typeof raw.slug === 'string' && raw.slug.trim().length > 0
      ? raw.slug.trim()
      : id;
  const category: BookCategory =
    typeof raw.category === 'string' && VALID_CATEGORY_SET.has(raw.category)
      ? (raw.category as BookCategory)
      : 'SPIRITUALITY';

  const normalizedTranslations: LibraryBook['translations'] = {};
  if (raw.translations && typeof raw.translations === 'object') {
    for (const [locale, entry] of Object.entries(raw.translations)) {
      if (!entry || typeof entry !== 'object') continue;
      const loc = entry as Partial<LibraryBook['translations'][string]>;
      const nextLoc: LibraryBook['translations'][string] = {
        title: typeof loc.title === 'string' ? loc.title : '',
        subtitle: typeof loc.subtitle === 'string' ? loc.subtitle : '',
        authorDisplay: typeof loc.authorDisplay === 'string' ? loc.authorDisplay : '',
        description: typeof loc.description === 'string' ? loc.description : '',
      };
      if (typeof loc.translator === 'string') {
        nextLoc.translator = loc.translator;
      }
      if (typeof loc.publisher === 'string') {
        nextLoc.publisher = loc.publisher;
      }
      normalizedTranslations[locale] = nextLoc;
    }
  }

  const rawChapters = Array.isArray(raw.chapters) ? raw.chapters : [];
  const normalizedChapters: LibraryChapter[] = rawChapters.map((ch, idx) => {
    const chObj = ch && typeof ch === 'object' ? (ch as Partial<LibraryChapter>) : {};
    const chapterNumber =
      typeof chObj.chapterNumber === 'number' &&
      Number.isFinite(chObj.chapterNumber) &&
      chObj.chapterNumber > 0
        ? Math.floor(chObj.chapterNumber)
        : idx + 1;
    const chapterCode =
      typeof chObj.chapterCode === 'string' && chObj.chapterCode.trim().length > 0
        ? chObj.chapterCode.trim()
        : toRomanNumeral(chapterNumber);
    const chId =
      typeof chObj.id === 'string' && chObj.id.trim().length > 0
        ? chObj.id.trim()
        : `${id}-ch-${idx + 1}`;

    const chTranslations: LibraryChapter['translations'] = {};
    if (chObj.translations && typeof chObj.translations === 'object') {
      for (const [locale, entry] of Object.entries(chObj.translations)) {
        if (!entry || typeof entry !== 'object') continue;
        const cLoc = entry as Partial<LibraryChapter['translations'][string]>;
        const footnotes = normalizeFootnotes(cLoc.footnotes);
        chTranslations[locale] = {
          title: typeof cLoc.title === 'string' ? cLoc.title : '',
          contentMarkdown:
            typeof cLoc.contentMarkdown === 'string' ? cLoc.contentMarkdown : '',
          ...(footnotes !== undefined ? { footnotes } : {}),
        };
      }
    }

    return {
      id: chId,
      chapterNumber,
      chapterCode,
      translations: chTranslations,
    };
  });

  const normalized: LibraryBook = {
    id,
    slug,
    category,
    translations: normalizedTranslations,
    chapters: normalizedChapters,
  };

  if (
    typeof raw.publicationYear === 'number' &&
    Number.isFinite(raw.publicationYear)
  ) {
    normalized.publicationYear = raw.publicationYear;
  }
  if (typeof raw.coverUrl === 'string' && raw.coverUrl.trim().length > 0) {
    normalized.coverUrl = raw.coverUrl.trim();
  }
  if (typeof raw.updatedAt === 'string' && raw.updatedAt.trim().length > 0) {
    normalized.updatedAt = raw.updatedAt.trim();
  }

  return normalized;
}

export function renumberChapters(chapters: readonly LibraryChapter[]): LibraryChapter[] {
  return chapters.map((chapter, index) => {
    const nextNumber = index + 1;
    const trimmedCode = (chapter.chapterCode ?? '').trim();
    const shouldRegenerate =
      trimmedCode.length === 0 || AUTO_CHAPTER_CODE_RE.test(trimmedCode);
    return {
      ...chapter,
      chapterNumber: nextNumber,
      chapterCode: shouldRegenerate ? toRomanNumeral(nextNumber) : trimmedCode,
    };
  });
}

export function moveChapter(
  chapters: readonly LibraryChapter[],
  index: number,
  direction: -1 | 1
): LibraryChapter[] {
  const target = index + direction;
  if (
    index < 0 ||
    index >= chapters.length ||
    target < 0 ||
    target >= chapters.length
  ) {
    return chapters.slice();
  }
  const next = chapters.slice();
  const temp = next[index];
  next[index] = next[target];
  next[target] = temp;
  return renumberChapters(next);
}

export function createEmptyChapter(
  bookId: string,
  nextNumber: number
): LibraryChapter {
  const safeNum = Math.max(1, Math.floor(nextNumber));
  return {
    id: `${bookId}-ch-${Date.now()}`,
    chapterNumber: safeNum,
    chapterCode: toRomanNumeral(safeNum),
    translations: {
      vi: {
        title: '',
        contentMarkdown: '',
        footnotes: [],
      },
    },
  };
}

export function extractFootnoteMarkers(content: string): string[] {
  if (!content) return [];
  const regex = /\[(\w{1,4})\](?!\()/g;
  const seen = new Set<string>();
  const out: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = regex.exec(content)) !== null) {
    const id = match[1];
    if (id && !seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

export type InlineBookToken = {
  type: 'text' | 'bold' | 'italic' | 'footnote';
  value: string;
};

export function tokenizeInlineWithFootnotes(text: string): InlineBookToken[] {
  if (!text) return [];
  const regex =
    /\*\*([^*\n]+?)\*\*|\*([^*\n]+?)\*|(?<![\p{L}\p{N}_])_([^_\n]+?)_(?![\p{L}\p{N}_])|\[(\w{1,4})\](?!\()/gu;
  const tokens: InlineBookToken[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ type: 'text', value: text.slice(lastIndex, match.index) });
    }
    if (match[1] !== undefined) {
      tokens.push({ type: 'bold', value: match[1] });
    } else if (match[2] !== undefined) {
      tokens.push({ type: 'italic', value: match[2] });
    } else if (match[3] !== undefined) {
      tokens.push({ type: 'italic', value: match[3] });
    } else if (match[4] !== undefined) {
      tokens.push({ type: 'footnote', value: match[4] });
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    tokens.push({ type: 'text', value: text.slice(lastIndex) });
  }

  return tokens;
}

export type ChapterContentBlock = {
  type: 'paragraph' | 'quote';
  text: string;
};

export function splitChapterBlocks(content: string): ChapterContentBlock[] {
  if (!content) return [];
  const normalized = content.replace(/\r\n?/g, '\n');
  const rawBlocks = normalized.split(/\n\s*\n/);
  const blocks: ChapterContentBlock[] = [];

  for (const rawBlock of rawBlocks) {
    const trimmed = rawBlock.trim();
    if (!trimmed) continue;

    const lines = rawBlock.split('\n');
    const nonEmptyLines = lines.filter((line) => line.trim().length > 0);
    const isQuote =
      nonEmptyLines.length > 0 &&
      nonEmptyLines.every((line) => line.startsWith('> ') || line.trim() === '>');

    if (isQuote) {
      const stripped = lines
        .filter((line) => line.trim().length > 0)
        .map((line) => (line.startsWith('> ') ? line.slice(2) : line.trim() === '>' ? '' : line))
        .join('\n')
        .trim();
      if (stripped) {
        blocks.push({ type: 'quote', text: stripped });
      }
    } else {
      blocks.push({ type: 'paragraph', text: trimmed });
    }
  }

  return blocks;
}

export function validateLibraryBookDraft(book: LibraryBook): {
  ok: boolean;
  errors: string[];
  warnings: string[];
} {
  const errors: string[] = [];
  const warnings: string[] = [];

  const viTitle = book.translations?.vi?.title?.trim() ?? '';
  if (!viTitle) {
    errors.push('Vui lòng nhập Tên sách (tiếng Việt).');
  }

  const chapters = Array.isArray(book.chapters) ? book.chapters : [];
  if (chapters.length === 0) {
    errors.push('Sách cần có ít nhất 1 chương.');
  } else {
    const hasChapterWithViTitle = chapters.some(
      (ch) => Boolean(ch.translations?.vi?.title?.trim())
    );
    if (!hasChapterWithViTitle) {
      errors.push('Cần ít nhất 1 chương có tiêu đề tiếng Việt.');
    }
  }

  chapters.forEach((chapter, idx) => {
    const label = chapter.chapterCode?.trim() || `#${idx + 1}`;
    const translations = chapter.translations ?? {};

    if (
      chapters.length > 1 &&
      !(translations.vi?.title?.trim()) &&
      chapters.some((ch) => Boolean(ch.translations?.vi?.title?.trim()))
    ) {
      warnings.push(`Chương ${label} chưa có tiêu đề tiếng Việt.`);
    }

    for (const [locale, tr] of Object.entries(translations)) {
      if (!tr) continue;
      const footnotes = Array.isArray(tr.footnotes) ? tr.footnotes : [];
      const seenIds = new Set<string>();
      const footnoteTextById = new Map<string, string>();

      for (const fn of footnotes) {
        const fid = (fn.id ?? '').trim();
        if (!fid) {
          errors.push(
            `Chương ${label} (${locale.toUpperCase()}): có chú thích chưa nhập mã [n].`
          );
          continue;
        }
        if (seenIds.has(fid)) {
          errors.push(
            `Chương ${label} (${locale.toUpperCase()}): trùng mã chú thích [${fid}].`
          );
        } else {
          seenIds.add(fid);
          footnoteTextById.set(fid, (fn.text ?? '').trim());
        }
      }

      const markers = extractFootnoteMarkers(tr.contentMarkdown ?? '');
      const markerSet = new Set(markers);

      for (const markerId of markers) {
        const fnText = footnoteTextById.get(markerId);
        if (!fnText) {
          warnings.push(
            `Chương ${label} (${locale.toUpperCase()}): dấu [${markerId}] trong nội dung chưa có văn bản chú thích.`
          );
        }
      }

      for (const fid of seenIds) {
        if (!markerSet.has(fid)) {
          warnings.push(
            `Chương ${label} (${locale.toUpperCase()}): chú thích [${fid}] chưa được dẫn trong nội dung.`
          );
        }
      }
    }
  });

  return {
    ok: errors.length === 0,
    errors,
    warnings,
  };
}

export function buildBookMetadataLine(
  loc: Partial<LibraryBook['translations'][string]> | undefined | null,
  publicationYear?: number,
  translatorPrefix?: string
): string {
  const parts: string[] = [];
  const author = loc?.authorDisplay?.trim();
  if (author) parts.push(author);

  const translator = loc?.translator?.trim();
  if (translator) {
    const prefix = translatorPrefix?.trim();
    parts.push(prefix ? `${prefix} ${translator}` : translator);
  }

  const publisher = loc?.publisher?.trim();
  if (publisher) parts.push(publisher);

  if (typeof publicationYear === 'number' && Number.isFinite(publicationYear)) {
    parts.push(String(publicationYear));
  }

  return parts.join(' · ');
}
