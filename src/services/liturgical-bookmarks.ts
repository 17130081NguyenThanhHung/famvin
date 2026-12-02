import type { LiturgicalHourType, StructuredLiturgyBlock } from '../types/liturgy';
import type { InvitatoryPsalmId } from '../data/invitatory-psalms';
import type { ComplineHymnId } from '../data/hour-supplements';

export const LITURGICAL_BOOKMARKS_STORAGE_KEY = 'vincentian_liturgy_bookmarks_v1';

export type BookmarkPassageKind = 'HOUR' | 'MASS';

export interface LiturgicalBookmark {
  id: string;
  kind: BookmarkPassageKind;
  dateISO: string;
  formattedDate: string;
  celebrationTitle: string;
  contextLabel: string;
  title: string;
  citation?: string;
  excerpt: string;
  fullText: string;
  note?: string;
  branchCode: string;
  lang: string;
  hour?: LiturgicalHourType;
  sectionId?: string;
  invitatoryPsalm?: InvitatoryPsalmId;
  complineHymn?: ComplineHymnId;
  massMode?: 'PROPER' | 'SEASONAL';
  readingId?: string;
  savedAtISO: string;
}

export type LiturgicalBookmarkDraft = Omit<LiturgicalBookmark, 'savedAtISO'>;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** Builds a deterministic bookmark ID for a specific liturgical passage. */
export function buildPassageBookmarkId(params: {
  kind: BookmarkPassageKind;
  dateISO: string;
  hour?: LiturgicalHourType;
  sectionId?: string;
  invitatoryPsalm?: InvitatoryPsalmId;
  complineHymn?: ComplineHymnId;
  massMode?: 'PROPER' | 'SEASONAL';
  readingId?: string;
}): string {
  if (params.kind === 'HOUR') {
    const parts = [
      'HOUR',
      params.dateISO,
      params.hour ?? 'UNKNOWN',
      params.sectionId ?? 'section',
    ];
    if (params.invitatoryPsalm) parts.push(`psalm-${params.invitatoryPsalm}`);
    if (params.complineHymn) parts.push(`hymn-${params.complineHymn}`);
    return parts.join('|');
  }
  return [
    'MASS',
    params.dateISO,
    params.massMode ?? 'PROPER',
    params.readingId ?? 'reading',
  ].join('|');
}

/** Truncates text cleanly on a word boundary without cutting words in half. */
function truncateOnWordBoundary(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  const slice = text.slice(0, maxLen - 1);
  const lastSpace = slice.lastIndexOf(' ');
  const trimmed = lastSpace > maxLen * 0.6 ? slice.slice(0, lastSpace) : slice;
  return `${trimmed.trimEnd()}…`;
}

/** Flattens structured liturgical blocks into a clean excerpt and full readable text. */
export function extractPassageText(
  blocks: StructuredLiturgyBlock[],
  extraLead?: string
): { excerpt: string; fullText: string } {
  const sections: string[] = [];
  if (extraLead?.trim()) {
    sections.push(extraLead.trim());
  }

  for (const block of blocks) {
    const kind = String(block.type).toLowerCase();
    if (kind === 'response') {
      const parts = [block.leader?.trim(), block.people?.trim()].filter(Boolean);
      if (parts.length > 0) sections.push(parts.join(' / '));
      continue;
    }

    const lineList = (block.lines ?? [])
      .map((line) => line.trim())
      .filter(Boolean);
    const body =
      lineList.length > 0 ? lineList.join('\n') : (block.text?.trim() ?? '');

    if (!body) continue;

    if (kind === 'antiphon') {
      const prefix = block.label?.trim() ? `${block.label.trim()} ` : '';
      sections.push(`${prefix}${body}`);
    } else {
      sections.push(body);
    }
  }

  const fullText = sections.join('\n\n').trim();
  const compact = sections.join(' ').replace(/\s+/g, ' ').trim();
  const excerpt = truncateOnWordBoundary(compact, 240);
  return { excerpt, fullText };
}

function getDefaultStorage(): StorageLike | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function isValidBookmark(item: unknown): item is LiturgicalBookmark {
  if (!item || typeof item !== 'object') return false;
  const rec = item as Record<string, unknown>;
  return (
    typeof rec.id === 'string' &&
    rec.id.length > 0 &&
    (rec.kind === 'HOUR' || rec.kind === 'MASS') &&
    typeof rec.dateISO === 'string' &&
    typeof rec.title === 'string' &&
    typeof rec.celebrationTitle === 'string' &&
    typeof rec.excerpt === 'string' &&
    typeof rec.savedAtISO === 'string'
  );
}

/** Loads saved liturgical passage bookmarks from localStorage, newest first. */
export function loadLiturgicalBookmarks(
  storage: StorageLike | null = getDefaultStorage()
): LiturgicalBookmark[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(LITURGICAL_BOOKMARKS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(isValidBookmark)
      .sort((a, b) => b.savedAtISO.localeCompare(a.savedAtISO));
  } catch {
    return [];
  }
}

/** Persists liturgical passage bookmarks to localStorage. */
export function saveLiturgicalBookmarks(
  bookmarks: LiturgicalBookmark[],
  storage: StorageLike | null = getDefaultStorage()
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(LITURGICAL_BOOKMARKS_STORAGE_KEY, JSON.stringify(bookmarks));
    return true;
  } catch {
    return false;
  }
}

/** Toggles a passage bookmark (adds at top if absent, removes if already saved). */
export function toggleLiturgicalBookmark(
  current: LiturgicalBookmark[],
  draft: LiturgicalBookmarkDraft,
  now: Date = new Date()
): { bookmarks: LiturgicalBookmark[]; added: boolean } {
  const exists = current.some((item) => item.id === draft.id);
  if (exists) {
    return {
      bookmarks: current.filter((item) => item.id !== draft.id),
      added: false,
    };
  }
  const entry: LiturgicalBookmark = {
    ...draft,
    savedAtISO: now.toISOString(),
  };
  return {
    bookmarks: [entry, ...current],
    added: true,
  };
}

/** Removes a bookmark by ID. */
export function removeLiturgicalBookmark(
  current: LiturgicalBookmark[],
  id: string
): LiturgicalBookmark[] {
  return current.filter((item) => item.id !== id);
}

/** Updates or clears the personal reflection note on a saved bookmark. */
export function updateBookmarkNote(
  current: LiturgicalBookmark[],
  id: string,
  note: string
): LiturgicalBookmark[] {
  const clean = note.trim();
  return current.map((item) =>
    item.id === id ? { ...item, note: clean || undefined } : item
  );
}

function foldDiacritics(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

/** Filters bookmarks by passage kind and diacritic-insensitive search query. */
export function filterLiturgicalBookmarks(
  bookmarks: LiturgicalBookmark[],
  options: { kind?: BookmarkPassageKind | 'ALL'; query?: string }
): LiturgicalBookmark[] {
  const kind = options.kind ?? 'ALL';
  const q = foldDiacritics((options.query ?? '').trim());

  return bookmarks.filter((item) => {
    if (kind !== 'ALL' && item.kind !== kind) return false;
    if (!q) return true;
    const haystack = foldDiacritics(
      [
        item.title,
        item.celebrationTitle,
        item.contextLabel,
        item.citation,
        item.formattedDate,
        item.excerpt,
        item.fullText,
        item.note,
      ]
        .filter(Boolean)
        .join(' ')
    );
    return haystack.includes(q);
  });
}
