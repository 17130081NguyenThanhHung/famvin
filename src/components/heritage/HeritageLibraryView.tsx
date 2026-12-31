import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookMarked,
  BookOpen,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  List,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { useStudio } from '../../context/StudioContext';
import { getBookCategoryLabel, pickLocalized, uiLabel } from '../../lib/i18n';
import {
  LIBRARY_BOOK_CATEGORIES,
  buildBookMetadataLine,
  normalizeLibraryBook,
  splitChapterBlocks,
  tokenizeInlineWithFootnotes,
} from '../../services/library-book-format';
import type { LibraryBook, LibraryFootnote } from '../../types/heritage';

interface ChapterBodyRendererProps {
  chapterId: string;
  colKey: string;
  contentMarkdown: string;
  footnotes?: LibraryFootnote[];
  lang: string;
  dimmed?: boolean;
}

function ChapterBodyRenderer({
  chapterId,
  colKey,
  contentMarkdown,
  footnotes,
  lang,
  dimmed = false,
}: ChapterBodyRendererProps) {
  const [openFootnoteKey, setOpenFootnoteKey] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const validFootnotes = useMemo(
    () =>
      (footnotes ?? [])
        .map((fn) => ({ id: fn.id.trim(), text: fn.text.trim() }))
        .filter((fn) => fn.id.length > 0 && fn.text.length > 0),
    [footnotes]
  );

  const footnoteMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const fn of validFootnotes) {
      if (!map.has(fn.id)) map.set(fn.id, fn.text);
    }
    return map;
  }, [validFootnotes]);

  const blocks = useMemo(
    () => splitChapterBlocks(contentMarkdown),
    [contentMarkdown]
  );

  // Close open footnote popover when chapter/content changes
  useEffect(() => {
    setOpenFootnoteKey(null);
  }, [chapterId, colKey]);

  // Close popover on outside click or Escape key
  useEffect(() => {
    if (!openFootnoteKey) return;
    const handleMouseDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpenFootnoteKey(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenFootnoteKey(null);
      }
    };
    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [openFootnoteKey]);

  const idPrefix = colKey === 'primary' ? chapterId : `${chapterId}-${colKey}`;
  const seenRefIds = new Set<string>();

  const renderInlineText = (line: string, lineKey: string) => {
    const tokens = tokenizeInlineWithFootnotes(line);
    return tokens.map((tok, idx) => {
      const key = `${lineKey}-t-${idx}`;
      if (tok.type === 'bold') {
        return <strong key={key}>{tok.value}</strong>;
      }
      if (tok.type === 'italic') {
        return <em key={key}>{tok.value}</em>;
      }
      if (tok.type === 'footnote') {
        const noteText = footnoteMap.get(tok.value);
        if (!noteText) {
          return (
            <sup
              key={key}
              className="text-[0.7em] font-medium px-0.5"
              style={{ color: 'var(--v-text-muted)' }}
            >
              [{tok.value}]
            </sup>
          );
        }

        const popKey = `${key}-${tok.value}`;
        const isOpen = openFootnoteKey === popKey;
        const isFirstRef = !seenRefIds.has(tok.value);
        seenRefIds.add(tok.value);
        const refAnchorId = isFirstRef
          ? `fnref-${idPrefix}-${tok.value}`
          : undefined;
        const fnAnchorId = `fn-${idPrefix}-${tok.value}`;

        return (
          <span key={key} className="relative inline-block align-baseline">
            <sup className="text-[0.7em] leading-none">
              <button
                type="button"
                id={refAnchorId}
                data-testid="library-footnote-ref"
                aria-label={uiLabel(lang, 'libFootnoteRefAria', {
                  n: tok.value,
                })}
                aria-expanded={isOpen}
                onClick={(e) => {
                  e.stopPropagation();
                  setOpenFootnoteKey((prev) => (prev === popKey ? null : popKey));
                }}
                className="font-semibold px-0.5 rounded hover:underline cursor-pointer"
                style={{ color: 'var(--v-accent)' }}
              >
                [{tok.value}]
              </button>
            </sup>

            {isOpen && (
              <span
                role="tooltip"
                className="absolute left-0 top-full mt-1.5 z-30 w-64 sm:w-80 rounded-xl border p-3 shadow-lg text-xs leading-relaxed block font-sans not-italic font-normal"
                style={{
                  backgroundColor: 'var(--v-bg-elevated)',
                  borderColor: 'var(--v-accent)',
                  color: 'var(--v-text-primary)',
                }}
              >
                <span className="flex items-start justify-between gap-2">
                  <span>
                    <strong
                      className="mr-1"
                      style={{ color: 'var(--v-accent)' }}
                    >
                      [{tok.value}]
                    </strong>
                    {noteText}
                  </span>
                  <button
                    type="button"
                    onClick={() => setOpenFootnoteKey(null)}
                    aria-label={uiLabel(lang, 'close')}
                    className="p-0.5 rounded shrink-0 hover:opacity-75"
                    style={{ color: 'var(--v-text-muted)' }}
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </span>
                <a
                  href={`#${fnAnchorId}`}
                  onClick={() => setOpenFootnoteKey(null)}
                  className="mt-2 inline-block text-[11px] font-semibold hover:underline"
                  style={{ color: 'var(--v-accent)' }}
                >
                  ↓ {uiLabel(lang, 'libFootnotesHeading')}
                </a>
              </span>
            )}
          </span>
        );
      }
      return <React.Fragment key={key}>{tok.value}</React.Fragment>;
    });
  };

  const renderLinesWithBreaks = (text: string, blockKey: string) => {
    const lines = text.split('\n');
    return lines.map((line, lIdx) => (
      <React.Fragment key={`${blockKey}-l-${lIdx}`}>
        {renderInlineText(line, `${blockKey}-l-${lIdx}`)}
        {lIdx < lines.length - 1 && <br />}
      </React.Fragment>
    ));
  };

  return (
    <div ref={containerRef} className="space-y-4">
      <div className={`space-y-4 font-reader ${dimmed ? 'opacity-90' : ''}`}>
        {blocks.map((block, bIdx) => {
          const bKey = `${colKey}-b-${bIdx}`;
          if (block.type === 'quote') {
            return (
              <blockquote
                key={bKey}
                className="m-0 pl-4 py-1 border-l-2 italic"
                style={{
                  borderColor: 'var(--v-accent)',
                  color: 'var(--v-text-primary)',
                }}
              >
                {renderLinesWithBreaks(block.text, bKey)}
              </blockquote>
            );
          }
          return (
            <p key={bKey} className="m-0">
              {renderLinesWithBreaks(block.text, bKey)}
            </p>
          );
        })}
      </div>

      {validFootnotes.length > 0 && (
        <section
          data-testid="library-footnotes-list"
          className="pt-5 mt-6 border-t space-y-2.5"
          style={{ borderColor: 'var(--v-border)' }}
        >
          <h3
            className="text-xs font-semibold uppercase tracking-wider"
            style={{ color: 'var(--v-text-muted)' }}
          >
            {uiLabel(lang, 'libFootnotesHeading')}
          </h3>
          <ol className="space-y-1.5 text-sm leading-relaxed list-none p-0 m-0">
            {validFootnotes.map((fn) => (
              <li
                key={fn.id}
                id={`fn-${idPrefix}-${fn.id}`}
                className="flex items-baseline gap-2"
                style={{ color: 'var(--v-text-muted)' }}
              >
                <span
                  className="text-xs font-semibold font-mono shrink-0"
                  style={{ color: 'var(--v-accent)' }}
                >
                  {fn.id}.
                </span>
                <span className="flex-1">
                  <span style={{ color: 'var(--v-text-primary)' }}>
                    {fn.text}
                  </span>{' '}
                  <a
                    href={`#fnref-${idPrefix}-${fn.id}`}
                    aria-label={uiLabel(lang, 'libFootnoteRefAria', {
                      n: fn.id,
                    })}
                    className="text-xs font-semibold hover:underline"
                    style={{ color: 'var(--v-accent)' }}
                  >
                    ↩
                  </a>
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}

export function HeritageLibraryView() {
  const { cms, bookmarks, saveBookmark, removeBookmark } = useAppData();
  const { prefs } = useStudio();
  const lang = prefs.primaryLanguage;

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [activeBookId, setActiveBookId] = useState<string | null>(null);
  const [activeChapterId, setActiveChapterId] = useState<string | null>(null);
  const [noteInput, setNoteInput] = useState('');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [mobileTocOpen, setMobileTocOpen] = useState(false);
  const [brokenCoverIds, setBrokenCoverIds] = useState<Record<string, boolean>>(
    {}
  );

  const readerRef = useRef<HTMLDivElement | null>(null);
  const articleRef = useRef<HTMLElement | null>(null);

  const normalizedBooks = useMemo<LibraryBook[]>(
    () => cms.books.map((b) => normalizeLibraryBook(b)),
    [cms.books]
  );

  const activeBook: LibraryBook | null = useMemo(
    () => normalizedBooks.find((b) => b.id === activeBookId) ?? null,
    [normalizedBooks, activeBookId]
  );

  const activeChapterIndex = useMemo(() => {
    if (!activeBook || activeBook.chapters.length === 0) return -1;
    const idx = activeBook.chapters.findIndex((c) => c.id === activeChapterId);
    return idx >= 0 ? idx : 0;
  }, [activeBook, activeChapterId]);

  const activeChapter = useMemo(() => {
    if (!activeBook || activeChapterIndex < 0) return null;
    return activeBook.chapters[activeChapterIndex] ?? null;
  }, [activeBook, activeChapterIndex]);

  const handleSelectChapter = (chapterId: string) => {
    setActiveChapterId(chapterId);
    setMobileTocOpen(false);
    window.requestAnimationFrame(() => {
      articleRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  // Restore saved reading position or note when opening a chapter
  useEffect(() => {
    if (!activeBook || !activeChapter) return;
    const id = `${activeBook.id}__${activeChapter.id}`;
    const existing = bookmarks.find((b) => b.id === id);
    setNoteInput(existing?.note ?? '');
    try {
      localStorage.setItem(
        'vincentian_last_read',
        JSON.stringify({ bookId: activeBook.id, chapterId: activeChapter.id })
      );
    } catch {
      // ignore
    }
  }, [activeBook, activeChapter, bookmarks]);

  const lastRead = useMemo(() => {
    try {
      const raw = localStorage.getItem('vincentian_last_read');
      if (!raw) return null;
      const parsed = JSON.parse(raw) as { bookId: string; chapterId: string };
      const book = normalizedBooks.find((b) => b.id === parsed.bookId);
      const chapter = book?.chapters.find((c) => c.id === parsed.chapterId);
      if (!book || !chapter) return null;
      return { book, chapter };
    } catch {
      return null;
    }
  }, [normalizedBooks, activeBookId, activeChapterId]);

  // Full-text search across book titles, descriptions, chapter bodies, and footnotes
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const hits: {
      book: LibraryBook;
      chapterId: string;
      chapterTitle: string;
      snippet: string;
    }[] = [];

    for (const book of normalizedBooks) {
      for (const ch of book.chapters) {
        const loc = pickLocalized(ch.translations, lang);
        if (!loc) continue;
        const footnotesJoined = (loc.footnotes ?? [])
          .map((f) => f.text)
          .filter(Boolean)
          .join(' ');
        const haystack =
          `${loc.title} ${loc.contentMarkdown} ${footnotesJoined}`.toLowerCase();
        if (haystack.includes(q)) {
          const bodyIdx = loc.contentMarkdown.toLowerCase().indexOf(q);
          let snippet: string;
          if (bodyIdx >= 0) {
            const start = Math.max(0, bodyIdx - 50);
            snippet = `…${loc.contentMarkdown.slice(start, start + 180)}…`;
          } else if (footnotesJoined.toLowerCase().includes(q)) {
            const fnIdx = footnotesJoined.toLowerCase().indexOf(q);
            const start = Math.max(0, fnIdx - 50);
            snippet = `…${footnotesJoined.slice(start, start + 180)}…`;
          } else {
            snippet = loc.contentMarkdown.slice(0, 160);
          }
          hits.push({
            book,
            chapterId: ch.id,
            chapterTitle: loc.title,
            snippet,
          });
        }
      }
    }
    return hits;
  }, [normalizedBooks, searchQuery, lang]);

  const filteredBooks = useMemo(() => {
    return normalizedBooks.filter((book) => {
      if (selectedCategory !== 'ALL' && book.category !== selectedCategory)
        return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.trim().toLowerCase();
      const loc = pickLocalized(book.translations, lang);
      const metaMatch = loc
        ? loc.title.toLowerCase().includes(q) ||
          loc.subtitle.toLowerCase().includes(q) ||
          loc.authorDisplay.toLowerCase().includes(q) ||
          (loc.translator ?? '').toLowerCase().includes(q) ||
          (loc.publisher ?? '').toLowerCase().includes(q) ||
          loc.description.toLowerCase().includes(q)
        : false;
      const chapterMatch = book.chapters.some((ch) => {
        const cl = pickLocalized(ch.translations, lang);
        if (!cl) return false;
        const fnText = (cl.footnotes ?? []).map((f) => f.text).join(' ');
        return (
          cl.title.toLowerCase().includes(q) ||
          cl.contentMarkdown.toLowerCase().includes(q) ||
          fnText.toLowerCase().includes(q)
        );
      });
      return metaMatch || chapterMatch;
    });
  }, [normalizedBooks, selectedCategory, searchQuery, lang]);

  const handleSaveCurrentBookmark = async () => {
    if (!activeBook || !activeChapter) return;
    const id = `${activeBook.id}__${activeChapter.id}`;
    const scrollPct = readerRef.current
      ? Math.min(
          100,
          Math.round(
            (window.scrollY /
              Math.max(1, document.body.scrollHeight - window.innerHeight)) *
              100
          )
        )
      : 0;
    await saveBookmark({
      id,
      bookId: activeBook.id,
      chapterId: activeChapter.id,
      scrollPercentage: scrollPct,
      note: noteInput.trim() || uiLabel(lang, 'libBookmarkLabel'),
      updatedAt: new Date().toISOString(),
    });
    setSavedNotice(
      lang === 'vi'
        ? 'Đã lưu vị trí đọc và ghi chú ngoại tuyến.'
        : 'Saved reading position and note offline.'
    );
    window.setTimeout(() => setSavedNotice(null), 2600);
  };

  // Interactive Web Reader View
  if (activeBook && activeChapter) {
    const bookLoc = pickLocalized(activeBook.translations, lang);
    const chapPrimary = pickLocalized(activeChapter.translations, lang);
    const chapSecondary = pickLocalized(
      activeChapter.translations,
      prefs.secondaryLanguage
    );
    if (!bookLoc || !chapPrimary) return null;

    const showBilingual =
      prefs.bilingualEnabled &&
      prefs.secondaryLanguage !== lang &&
      Boolean(chapSecondary);

    const prevChapter =
      activeChapterIndex > 0
        ? activeBook.chapters[activeChapterIndex - 1]
        : null;
    const nextChapter =
      activeChapterIndex >= 0 &&
      activeChapterIndex < activeBook.chapters.length - 1
        ? activeBook.chapters[activeChapterIndex + 1]
        : null;

    const metaItems: Array<{ label: string; value: string }> = [];
    if (bookLoc.authorDisplay?.trim()) {
      metaItems.push({
        label: uiLabel(lang, 'libMetaAuthor'),
        value: bookLoc.authorDisplay.trim(),
      });
    }
    if (bookLoc.translator?.trim()) {
      metaItems.push({
        label: uiLabel(lang, 'libMetaTranslator'),
        value: bookLoc.translator.trim(),
      });
    }
    if (bookLoc.publisher?.trim()) {
      metaItems.push({
        label: uiLabel(lang, 'libMetaPublisher'),
        value: bookLoc.publisher.trim(),
      });
    }
    if (activeBook.publicationYear) {
      metaItems.push({
        label: uiLabel(lang, 'libMetaYear'),
        value: String(activeBook.publicationYear),
      });
    }
    metaItems.push({
      label: uiLabel(lang, 'libMetaCategory'),
      value: getBookCategoryLabel(activeBook.category, lang),
    });
    metaItems.push({
      label: uiLabel(lang, 'libMetaChapters'),
      value: uiLabel(lang, 'libChaptersCount', {
        n: activeBook.chapters.length,
      }),
    });

    const renderChapterButtons = () => (
      <div className="space-y-1.5">
        {activeBook.chapters.map((ch) => {
          const cl = pickLocalized(ch.translations, lang);
          const active = ch.id === activeChapter.id;
          return (
            <button
              key={ch.id}
              type="button"
              onClick={() => handleSelectChapter(ch.id)}
              aria-current={active ? 'true' : undefined}
              className="w-full text-left px-3 py-2.5 rounded-lg border text-sm transition-colors min-h-[44px]"
              style={{
                borderColor: active ? 'var(--v-accent)' : 'var(--v-border)',
                backgroundColor: active
                  ? 'var(--v-accent-soft)'
                  : 'transparent',
                color: active ? 'var(--v-accent)' : 'var(--v-text-primary)',
              }}
            >
              <span className="text-xs font-semibold mr-1.5 opacity-75">
                {ch.chapterCode}
              </span>
              <span>{cl?.title || ch.chapterCode}</span>
            </button>
          );
        })}
      </div>
    );

    return (
      <div className="space-y-6" ref={readerRef}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setActiveBookId(null)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border text-sm font-medium min-h-[40px]"
            style={{
              borderColor: 'var(--v-border)',
              backgroundColor: 'var(--v-bg-elevated)',
              color: 'var(--v-text-primary)',
            }}
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>{uiLabel(lang, 'libBackToShelf')}</span>
          </button>

          <div
            className="text-xs font-medium"
            style={{ color: 'var(--v-text-muted)' }}
          >
            {buildBookMetadataLine(
              bookLoc,
              activeBook.publicationYear,
              `${uiLabel(lang, 'libMetaTranslator')}:`
            )}
          </div>
        </div>

        {/* Book Detail / Reader Metadata Header */}
        <header
          data-testid="library-book-meta"
          className="rounded-2xl border p-5 sm:p-6 space-y-4"
          style={{
            backgroundColor: 'var(--v-bg-elevated)',
            borderColor: 'var(--v-border)',
          }}
        >
          <div className="flex items-start gap-4">
            {activeBook.coverUrl && !brokenCoverIds[activeBook.id] && (
              <img
                src={activeBook.coverUrl}
                alt={bookLoc.title}
                referrerPolicy="no-referrer"
                onError={() =>
                  setBrokenCoverIds((prev) => ({
                    ...prev,
                    [activeBook.id]: true,
                  }))
                }
                className="w-16 h-24 rounded-xl object-cover border shrink-0 hidden sm:block"
                style={{ borderColor: 'var(--v-border)' }}
              />
            )}
            <div className="min-w-0 flex-1 space-y-1">
              <h2 className="text-xl sm:text-2xl font-semibold leading-snug">
                {bookLoc.title}
              </h2>
              {bookLoc.subtitle && (
                <p
                  className="text-sm"
                  style={{ color: 'var(--v-text-muted)' }}
                >
                  {bookLoc.subtitle}
                </p>
              )}
            </div>
          </div>

          <dl
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-2 pt-3 border-t text-xs"
            style={{ borderColor: 'var(--v-border)' }}
          >
            {metaItems.map((item) => (
              <div key={item.label} className="flex items-baseline gap-1.5">
                <dt
                  className="font-semibold shrink-0"
                  style={{ color: 'var(--v-text-muted)' }}
                >
                  {item.label}:
                </dt>
                <dd
                  className="m-0 font-medium"
                  style={{ color: 'var(--v-text-primary)' }}
                >
                  {item.value}
                </dd>
              </div>
            ))}
          </dl>
        </header>

        {/* Mobile Collapsible TOC */}
        <div className="lg:hidden">
          <button
            type="button"
            onClick={() => setMobileTocOpen((prev) => !prev)}
            aria-expanded={mobileTocOpen}
            className="w-full flex items-center justify-between gap-2 px-4 py-3 rounded-xl border text-sm font-semibold min-h-[44px]"
            style={{
              backgroundColor: 'var(--v-bg-elevated)',
              borderColor: mobileTocOpen
                ? 'var(--v-accent)'
                : 'var(--v-border)',
              color: mobileTocOpen
                ? 'var(--v-accent)'
                : 'var(--v-text-primary)',
            }}
          >
            <span className="inline-flex items-center gap-2">
              <List className="w-4 h-4" aria-hidden="true" />
              <span>
                {uiLabel(lang, 'libTocToggle').replace(
                  '{n}',
                  String(activeBook.chapters.length)
                )}
              </span>
            </span>
            <span className="text-xs" style={{ color: 'var(--v-text-muted)' }}>
              {activeChapter.chapterCode}
            </span>
          </button>
          {mobileTocOpen && (
            <nav
              aria-label={uiLabel(lang, 'libToc', {
                n: activeBook.chapters.length,
              })}
              className="mt-2 rounded-2xl border p-3 max-h-[60vh] overflow-y-auto"
              style={{
                backgroundColor: 'var(--v-bg-elevated)',
                borderColor: 'var(--v-border)',
              }}
            >
              {renderChapterButtons()}
            </nav>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Desktop Sticky Chapter Outline & Bookmark Sidebar */}
          <aside
            className="lg:col-span-4 lg:sticky lg:top-20 rounded-2xl border p-5 space-y-5"
            style={{
              backgroundColor: 'var(--v-bg-elevated)',
              borderColor: 'var(--v-border)',
            }}
          >
            <nav
              data-testid="library-toc"
              aria-label={uiLabel(lang, 'libToc', {
                n: activeBook.chapters.length,
              })}
              className="hidden lg:block space-y-2"
            >
              <p
                className="text-xs font-semibold uppercase tracking-wider"
                style={{ color: 'var(--v-text-muted)' }}
              >
                {uiLabel(lang, 'libToc', { n: activeBook.chapters.length })}
              </p>
              <div className="max-h-[70vh] overflow-y-auto pr-1">
                {renderChapterButtons()}
              </div>
            </nav>

            <div
              className="lg:pt-4 lg:border-t space-y-2.5"
              style={{ borderColor: 'var(--v-border)' }}
            >
              <label
                htmlFor="reader-bookmark-note"
                className="text-xs font-semibold uppercase tracking-wider block"
                style={{ color: 'var(--v-text-muted)' }}
              >
                {uiLabel(lang, 'libBookmarkLabel')}
              </label>
              <textarea
                id="reader-bookmark-note"
                rows={2}
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder={uiLabel(lang, 'libBookmarkPlaceholder')}
                className="w-full rounded-lg border px-3 py-2 text-sm"
                style={{
                  borderColor: 'var(--v-border)',
                  backgroundColor: 'var(--v-bg-secondary)',
                  color: 'var(--v-text-primary)',
                }}
              />
              <button
                type="button"
                onClick={handleSaveCurrentBookmark}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-sm font-semibold min-h-[44px]"
                style={{
                  backgroundColor: 'var(--v-accent)',
                  color: 'var(--v-accent-contrast)',
                }}
              >
                <Bookmark className="w-4 h-4" aria-hidden="true" />
                <span>{uiLabel(lang, 'libSaveBookmark')}</span>
              </button>
              {savedNotice && (
                <p
                  className="text-xs font-medium"
                  style={{ color: 'var(--v-accent)' }}
                >
                  {savedNotice}
                </p>
              )}
            </div>
          </aside>

          {/* Main Book Reader Pane */}
          <article
            ref={articleRef}
            className="lg:col-span-8 rounded-2xl border p-6 sm:p-10 space-y-6 scroll-mt-20"
            style={{
              backgroundColor: 'var(--v-bg-elevated)',
              borderColor: 'var(--v-border)',
            }}
          >
            <header
              className="pb-4 border-b"
              style={{ borderColor: 'var(--v-border)' }}
            >
              <p
                className="text-xs font-semibold uppercase tracking-widest"
                style={{ color: 'var(--v-rubric)' }}
              >
                {activeChapter.chapterCode}
              </p>
              <h1 className="text-2xl sm:text-3xl font-semibold mt-1">
                {chapPrimary.title}
              </h1>
            </header>

            {showBilingual && chapSecondary ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <ChapterBodyRenderer
                  chapterId={activeChapter.id}
                  colKey="primary"
                  contentMarkdown={chapPrimary.contentMarkdown}
                  footnotes={chapPrimary.footnotes}
                  lang={lang}
                />
                <div
                  className="md:pl-6 md:border-l"
                  style={{ borderColor: 'var(--v-border)' }}
                >
                  <ChapterBodyRenderer
                    chapterId={activeChapter.id}
                    colKey={`sec-${prefs.secondaryLanguage}`}
                    contentMarkdown={chapSecondary.contentMarkdown}
                    footnotes={chapSecondary.footnotes}
                    lang={prefs.secondaryLanguage}
                    dimmed
                  />
                </div>
              </div>
            ) : (
              <ChapterBodyRenderer
                chapterId={activeChapter.id}
                colKey="primary"
                contentMarkdown={chapPrimary.contentMarkdown}
                footnotes={chapPrimary.footnotes}
                lang={lang}
              />
            )}

            {/* Prev / Next Chapter Navigation */}
            <nav
              aria-label={uiLabel(lang, 'libToc', {
                n: activeBook.chapters.length,
              })}
              className="pt-6 border-t flex items-center justify-between gap-3"
              style={{ borderColor: 'var(--v-border)' }}
            >
              <button
                type="button"
                data-testid="library-prev-chapter"
                disabled={!prevChapter}
                onClick={() => prevChapter && handleSelectChapter(prevChapter.id)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border text-sm font-semibold min-h-[44px] disabled:opacity-40"
                style={{
                  borderColor: 'var(--v-border)',
                  backgroundColor: 'var(--v-bg-secondary)',
                  color: 'var(--v-text-primary)',
                }}
              >
                <ChevronLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{uiLabel(lang, 'libPrevChapter')}</span>
              </button>

              <button
                type="button"
                data-testid="library-next-chapter"
                disabled={!nextChapter}
                onClick={() => nextChapter && handleSelectChapter(nextChapter.id)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border text-sm font-semibold min-h-[44px] disabled:opacity-40"
                style={{
                  borderColor: 'var(--v-border)',
                  backgroundColor: 'var(--v-bg-secondary)',
                  color: 'var(--v-text-primary)',
                }}
              >
                <span>{uiLabel(lang, 'libNextChapter')}</span>
                <ChevronRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>
            </nav>
          </article>
        </div>
      </div>
    );
  }

  // Shelf & Full-Text Search Overview
  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div
        className="rounded-2xl border overflow-hidden grid grid-cols-1 md:grid-cols-12"
        style={{
          backgroundColor: 'var(--v-bg-elevated)',
          borderColor: 'var(--v-border)',
        }}
      >
        <div className="md:col-span-8 p-6 sm:p-8 flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <p
              className="text-xs font-semibold uppercase tracking-widest"
              style={{ color: 'var(--v-accent)' }}
            >
              {uiLabel(lang, 'libEyebrow')}
            </p>
            <h2 className="text-2xl sm:text-3xl font-semibold">
              {uiLabel(lang, 'libHeading')}
            </h2>
            <p
              className="text-sm leading-relaxed"
              style={{ color: 'var(--v-text-muted)' }}
            >
              {uiLabel(lang, 'libSubtitle')}
            </p>
          </div>

          {lastRead && (
            <div className="pt-2">
              <button
                type="button"
                onClick={() => {
                  setActiveBookId(lastRead.book.id);
                  setActiveChapterId(lastRead.chapter.id);
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold min-h-[44px]"
                style={{
                  backgroundColor: 'var(--v-accent)',
                  color: 'var(--v-accent-contrast)',
                }}
              >
                <BookMarked className="w-4 h-4" aria-hidden="true" />
                <span>
                  {uiLabel(lang, 'libContinueReading')}{' '}
                  {pickLocalized(lastRead.chapter.translations, lang)?.title}
                </span>
              </button>
            </div>
          )}
        </div>
        <div
          className="md:col-span-4 min-h-[180px]"
          style={{ backgroundColor: 'var(--v-bg-secondary)' }}
        >
          <img
            src="/images/vincentian_library_manuscript_1795740440175.jpg"
            alt={uiLabel(lang, 'libHeading')}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      </div>

      {/* Full-Text Search & Category Filter */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search
            className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2"
            style={{ color: 'var(--v-text-muted)' }}
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={uiLabel(lang, 'libSearchPlaceholder')}
            aria-label={uiLabel(lang, 'libSearchPlaceholder')}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border text-sm min-h-[44px]"
            style={{
              backgroundColor: 'var(--v-bg-elevated)',
              borderColor: 'var(--v-border)',
              color: 'var(--v-text-primary)',
            }}
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto">
          {(['ALL', ...LIBRARY_BOOK_CATEGORIES] as const).map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className="px-3 py-2 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 min-h-[44px]"
                style={{
                  borderColor: active ? 'var(--v-accent)' : 'var(--v-border)',
                  backgroundColor: active
                    ? 'var(--v-accent-soft)'
                    : 'var(--v-bg-elevated)',
                  color: active ? 'var(--v-accent)' : 'var(--v-text-primary)',
                }}
              >
                {cat === 'ALL'
                  ? uiLabel(lang, 'all')
                  : getBookCategoryLabel(cat, lang)}
              </button>
            );
          })}
        </div>
      </div>

      {/* Full-text chapter hits when searching */}
      {searchQuery.trim().length >= 2 && (
        <div
          className="rounded-2xl border p-5 space-y-3"
          style={{
            backgroundColor: 'var(--v-bg-secondary)',
            borderColor: 'var(--v-border)',
          }}
        >
          <p
            className="text-xs font-semibold uppercase tracking-wider"
            style={{ color: 'var(--v-text-muted)' }}
          >
            {uiLabel(lang, 'libFullTextResults', { n: searchResults.length })}
          </p>
          {searchResults.length === 0 ? (
            <p className="text-sm" style={{ color: 'var(--v-text-muted)' }}>
              {uiLabel(lang, 'libNoResults')}
            </p>
          ) : (
            <div className="space-y-2">
              {searchResults.map((hit) => (
                <button
                  key={`${hit.book.id}-${hit.chapterId}`}
                  type="button"
                  onClick={() => {
                    setActiveBookId(hit.book.id);
                    setActiveChapterId(hit.chapterId);
                  }}
                  className="w-full text-left p-3.5 rounded-xl border transition-colors hover:opacity-90"
                  style={{
                    backgroundColor: 'var(--v-bg-elevated)',
                    borderColor: 'var(--v-border)',
                  }}
                >
                  <div
                    className="text-xs font-semibold"
                    style={{ color: 'var(--v-accent)' }}
                  >
                    {pickLocalized(hit.book.translations, lang)?.title} ·{' '}
                    {hit.chapterTitle}
                  </div>
                  <p
                    className="text-sm mt-1 line-clamp-2"
                    style={{ color: 'var(--v-text-muted)' }}
                  >
                    {hit.snippet}
                  </p>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Book Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {filteredBooks.map((book) => {
          const loc = pickLocalized(book.translations, lang);
          if (!loc) return null;
          const metadataLine = buildBookMetadataLine(
            loc,
            book.publicationYear,
            `${uiLabel(lang, 'libMetaTranslator')}:`
          );
          const showCover = Boolean(book.coverUrl && !brokenCoverIds[book.id]);

          return (
            <article
              key={book.id}
              className="rounded-2xl border p-6 flex flex-col justify-between gap-4"
              style={{
                backgroundColor: 'var(--v-bg-elevated)',
                borderColor: 'var(--v-border)',
              }}
            >
              <div className="flex items-start gap-4">
                {showCover && book.coverUrl && (
                  <img
                    src={book.coverUrl}
                    alt={loc.title}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setBrokenCoverIds((prev) => ({
                        ...prev,
                        [book.id]: true,
                      }))
                    }
                    className="w-16 h-24 rounded-xl object-cover border shrink-0"
                    style={{ borderColor: 'var(--v-border)' }}
                  />
                )}

                <div className="min-w-0 flex-1 space-y-1.5">
                  <div
                    className="text-xs font-semibold uppercase tracking-wider"
                    style={{ color: 'var(--v-accent)' }}
                  >
                    {getBookCategoryLabel(book.category, lang)} ·{' '}
                    {uiLabel(lang, 'libChaptersCount', {
                      n: book.chapters.length,
                    })}
                  </div>
                  <h3 className="text-xl font-semibold leading-snug">
                    {loc.title}
                  </h3>
                  {loc.subtitle && (
                    <p
                      className="text-xs leading-snug"
                      style={{ color: 'var(--v-text-muted)' }}
                    >
                      {loc.subtitle}
                    </p>
                  )}
                  {metadataLine && (
                    <p
                      className="text-xs font-medium"
                      style={{ color: 'var(--v-text-muted)' }}
                    >
                      {metadataLine}
                    </p>
                  )}
                  {loc.description && (
                    <p
                      className="text-sm leading-relaxed pt-1 line-clamp-3"
                      style={{ color: 'var(--v-text-muted)' }}
                    >
                      {loc.description}
                    </p>
                  )}
                </div>
              </div>

              <div
                className="pt-3 border-t flex items-center justify-between gap-3"
                style={{ borderColor: 'var(--v-border)' }}
              >
                <button
                  type="button"
                  onClick={() => {
                    setActiveBookId(book.id);
                    setActiveChapterId(book.chapters[0]?.id ?? null);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold min-h-[40px]"
                  style={{
                    backgroundColor: 'var(--v-accent)',
                    color: 'var(--v-accent-contrast)',
                  }}
                >
                  <BookOpen className="w-4 h-4" aria-hidden="true" />
                  <span>{uiLabel(lang, 'libOpenReader')}</span>
                </button>
                <span
                  className="text-xs"
                  style={{ color: 'var(--v-text-muted)' }}
                >
                  {uiLabel(lang, 'libBilingualSupported')}
                </span>
              </div>
            </article>
          );
        })}
      </div>

      {/* Saved Bookmarks List */}
      {bookmarks.length > 0 && (
        <section
          className="rounded-2xl border p-5 space-y-3"
          style={{
            backgroundColor: 'var(--v-bg-elevated)',
            borderColor: 'var(--v-border)',
          }}
        >
          <h3
            className="text-sm font-semibold uppercase tracking-wider"
            style={{ color: 'var(--v-text-muted)' }}
          >
            {uiLabel(lang, 'libSavedBookmarksTitle', { n: bookmarks.length })}
          </h3>
          <div className="divide-y" style={{ borderColor: 'var(--v-border)' }}>
            {bookmarks.map((bm) => {
              const bk = normalizedBooks.find((b) => b.id === bm.bookId);
              const ch = bk?.chapters.find((c) => c.id === bm.chapterId);
              return (
                <div
                  key={bm.id}
                  className="py-3 flex items-center justify-between gap-4"
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (bk && ch) {
                        setActiveBookId(bk.id);
                        setActiveChapterId(ch.id);
                      }
                    }}
                    className="text-left flex-1"
                  >
                    <div className="text-sm font-semibold">
                      {pickLocalized(bk?.translations, lang)?.title} ·{' '}
                      {pickLocalized(ch?.translations, lang)?.title}
                    </div>
                    <div
                      className="text-xs mt-0.5"
                      style={{ color: 'var(--v-text-muted)' }}
                    >
                      {bm.note}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => void removeBookmark(bm.id)}
                    aria-label={uiLabel(lang, 'close')}
                    className="p-2 rounded-lg hover:opacity-75 min-h-[40px] min-w-[40px] flex items-center justify-center"
                    style={{ color: 'var(--v-rubric)' }}
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
