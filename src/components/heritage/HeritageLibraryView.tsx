import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookMarked,
  BookOpen,
  Bookmark,
  Search,
  Trash2,
} from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { useStudio } from '../../context/StudioContext';
import { BOOK_CATEGORY_NAMES, pickLocalized, uiLabel } from '../../lib/i18n';
import type { BookCategory, LibraryBook } from '../../types/heritage';

const CATEGORY_KEYS: BookCategory[] = [
  'COSTE_CONFERENCES',
  'COSTE_LETTERS',
  'CONSTITUTIONS',
  'LOUISE_WRITINGS',
  'SPIRITUALITY',
];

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
  const readerRef = useRef<HTMLDivElement | null>(null);

  const activeBook: LibraryBook | null = useMemo(
    () => cms.books.find((b) => b.id === activeBookId) ?? null,
    [cms.books, activeBookId]
  );

  const activeChapter = useMemo(() => {
    if (!activeBook) return null;
    return (
      activeBook.chapters.find((c) => c.id === activeChapterId) ??
      activeBook.chapters[0] ??
      null
    );
  }, [activeBook, activeChapterId]);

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
      const book = cms.books.find((b) => b.id === parsed.bookId);
      const chapter = book?.chapters.find((c) => c.id === parsed.chapterId);
      if (!book || !chapter) return null;
      return { book, chapter };
    } catch {
      return null;
    }
  }, [cms.books, activeBookId, activeChapterId]);

  // Full-text search across book titles, descriptions, and every chapter body
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const hits: {
      book: LibraryBook;
      chapterId: string;
      chapterTitle: string;
      snippet: string;
    }[] = [];

    for (const book of cms.books) {
      for (const ch of book.chapters) {
        const loc = pickLocalized(ch.translations, lang);
        if (!loc) continue;
        const haystack = `${loc.title} ${loc.contentMarkdown}`.toLowerCase();
        const idx = haystack.indexOf(q);
        if (idx !== -1) {
          const bodyIdx = loc.contentMarkdown.toLowerCase().indexOf(q);
          const start = Math.max(0, bodyIdx - 50);
          const snippet =
            bodyIdx >= 0
              ? `…${loc.contentMarkdown.slice(start, start + 180)}…`
              : loc.contentMarkdown.slice(0, 160);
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
  }, [cms.books, searchQuery, lang]);

  const filteredBooks = useMemo(() => {
    return cms.books.filter((book) => {
      if (selectedCategory !== 'ALL' && book.category !== selectedCategory) return false;
      if (!searchQuery.trim()) return true;
      const q = searchQuery.trim().toLowerCase();
      const loc = pickLocalized(book.translations, lang);
      const metaMatch = loc
        ? loc.title.toLowerCase().includes(q) ||
          loc.authorDisplay.toLowerCase().includes(q) ||
          loc.description.toLowerCase().includes(q)
        : false;
      const chapterMatch = book.chapters.some((ch) => {
        const cl = pickLocalized(ch.translations, lang);
        return cl
          ? cl.title.toLowerCase().includes(q) ||
              cl.contentMarkdown.toLowerCase().includes(q)
          : false;
      });
      return metaMatch || chapterMatch;
    });
  }, [cms.books, selectedCategory, searchQuery, lang]);

  const handleSaveCurrentBookmark = async () => {
    if (!activeBook || !activeChapter) return;
    const id = `${activeBook.id}__${activeChapter.id}`;
    const scrollPct = readerRef.current
      ? Math.min(
          100,
          Math.round(
            (window.scrollY / Math.max(1, document.body.scrollHeight - window.innerHeight)) * 100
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
    const chapSecondary = pickLocalized(activeChapter.translations, prefs.secondaryLanguage);
    if (!bookLoc || !chapPrimary) return null;

    const showBilingual =
      prefs.bilingualEnabled && prefs.secondaryLanguage !== lang && Boolean(chapSecondary);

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
            }}
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{uiLabel(lang, 'libBackToShelf')}</span>
          </button>

          <div className="text-xs font-medium" style={{ color: 'var(--v-text-muted)' }}>
            {bookLoc.authorDisplay} ·{' '}
            {pickLocalized(BOOK_CATEGORY_NAMES[activeBook.category], lang) ?? activeBook.category}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Chapter Outline & Bookmark Sidebar */}
          <aside
            className="lg:col-span-4 rounded-2xl border p-5 space-y-5"
            style={{
              backgroundColor: 'var(--v-bg-elevated)',
              borderColor: 'var(--v-border)',
            }}
          >
            <div>
              <h2 className="text-xl font-semibold leading-snug">{bookLoc.title}</h2>
              <p className="text-xs mt-1" style={{ color: 'var(--v-text-muted)' }}>
                {bookLoc.subtitle}
              </p>
            </div>

            <div className="space-y-1.5">
              <p
                className="text-xs font-semibold uppercase tracking-wider mb-2"
                style={{ color: 'var(--v-text-muted)' }}
              >
                {uiLabel(lang, 'libToc', { n: activeBook.chapters.length })}
              </p>
              {activeBook.chapters.map((ch) => {
                const cl = pickLocalized(ch.translations, lang);
                const active = ch.id === activeChapter.id;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => setActiveChapterId(ch.id)}
                    className="w-full text-left px-3 py-2.5 rounded-lg border text-sm transition-colors min-h-[44px]"
                    style={{
                      borderColor: active ? 'var(--v-accent)' : 'var(--v-border)',
                      backgroundColor: active ? 'var(--v-accent-soft)' : 'transparent',
                      color: active ? 'var(--v-accent)' : 'var(--v-text-primary)',
                    }}
                  >
                    <span className="text-xs font-semibold mr-1.5 opacity-75">
                      {ch.chapterCode}
                    </span>
                    <span>{cl?.title ?? ch.chapterCode}</span>
                  </button>
                );
              })}
            </div>

            <div className="pt-4 border-t space-y-2.5" style={{ borderColor: 'var(--v-border)' }}>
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
                <Bookmark className="w-4 h-4" />
                <span>{uiLabel(lang, 'libSaveBookmark')}</span>
              </button>
              {savedNotice && (
                <p className="text-xs font-medium" style={{ color: 'var(--v-accent)' }}>
                  {savedNotice}
                </p>
              )}
            </div>
          </aside>

          {/* Main Book Reader Pane */}
          <article
            className="lg:col-span-8 rounded-2xl border p-6 sm:p-10 space-y-6"
            style={{
              backgroundColor: 'var(--v-bg-elevated)',
              borderColor: 'var(--v-border)',
            }}
          >
            <header className="pb-4 border-b" style={{ borderColor: 'var(--v-border)' }}>
              <p
                className="text-xs font-semibold uppercase tracking-widest"
                style={{ color: 'var(--v-rubric)' }}
              >
                {activeChapter.chapterCode}
              </p>
              <h1 className="text-2xl sm:text-3xl font-semibold mt-1">{chapPrimary.title}</h1>
            </header>

            {showBilingual && chapSecondary ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-4 font-reader">
                  {chapPrimary.contentMarkdown.split('\n\n').map((para, idx) => (
                    <p key={idx} className="m-0">
                      {para}
                    </p>
                  ))}
                </div>
                <div
                  className="space-y-4 font-reader md:pl-6 md:border-l"
                  style={{ borderColor: 'var(--v-border)' }}
                >
                  {chapSecondary.contentMarkdown.split('\n\n').map((para, idx) => (
                    <p key={idx} className="m-0 opacity-90">
                      {para}
                    </p>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-4 font-reader">
                {chapPrimary.contentMarkdown.split('\n\n').map((para, idx) => (
                  <p key={idx} className="m-0">
                    {para}
                  </p>
                ))}
              </div>
            )}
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
            <p className="text-sm leading-relaxed" style={{ color: 'var(--v-text-muted)' }}>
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
                <BookMarked className="w-4 h-4" />
                <span>
                  {uiLabel(lang, 'libContinueReading')}{' '}
                  {pickLocalized(lastRead.chapter.translations, lang)?.title}
                </span>
              </button>
            </div>
          )}
        </div>
        <div className="md:col-span-4 min-h-[180px] bg-stone-900">
          <img
            src="/src/assets/images/vincentian_library_manuscript_1795740440175.jpg"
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
          {(['ALL', ...CATEGORY_KEYS] as const).map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className="px-3 py-2 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 min-h-[44px]"
                style={{
                  borderColor: active ? 'var(--v-accent)' : 'var(--v-border)',
                  backgroundColor: active ? 'var(--v-accent-soft)' : 'var(--v-bg-elevated)',
                  color: active ? 'var(--v-accent)' : 'var(--v-text-primary)',
                }}
              >
                {cat === 'ALL'
                  ? uiLabel(lang, 'all')
                  : pickLocalized(BOOK_CATEGORY_NAMES[cat], lang) ?? cat}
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
          <p className="text-xs font-semibold uppercase tracking-wider" style={{ color: 'var(--v-text-muted)' }}>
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
                  <div className="text-xs font-semibold" style={{ color: 'var(--v-accent)' }}>
                    {pickLocalized(hit.book.translations, lang)?.title} · {hit.chapterTitle}
                  </div>
                  <p className="text-sm mt-1 line-clamp-2" style={{ color: 'var(--v-text-muted)' }}>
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
          return (
            <article
              key={book.id}
              className="rounded-2xl border p-6 flex flex-col justify-between gap-4"
              style={{
                backgroundColor: 'var(--v-bg-elevated)',
                borderColor: 'var(--v-border)',
              }}
            >
              <div className="space-y-2">
                <div
                  className="text-xs font-semibold uppercase tracking-wider"
                  style={{ color: 'var(--v-accent)' }}
                >
                  {pickLocalized(BOOK_CATEGORY_NAMES[book.category], lang) ?? book.category} ·{' '}
                  {uiLabel(lang, 'libChaptersCount', { n: book.chapters.length })}
                  {book.publicationYear ? ` · ${book.publicationYear}` : ''}
                </div>
                <h3 className="text-xl font-semibold leading-snug">{loc.title}</h3>
                <p className="text-xs font-medium" style={{ color: 'var(--v-text-muted)' }}>
                  {loc.authorDisplay}
                </p>
                <p className="text-sm leading-relaxed pt-1" style={{ color: 'var(--v-text-muted)' }}>
                  {loc.description}
                </p>
              </div>

              <div className="pt-3 border-t flex items-center justify-between gap-3" style={{ borderColor: 'var(--v-border)' }}>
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
                  <BookOpen className="w-4 h-4" />
                  <span>{uiLabel(lang, 'libOpenReader')}</span>
                </button>
                <span className="text-xs" style={{ color: 'var(--v-text-muted)' }}>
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
          <h3 className="text-sm font-semibold uppercase tracking-wider" style={{ color: 'var(--v-text-muted)' }}>
            {uiLabel(lang, 'libSavedBookmarksTitle', { n: bookmarks.length })}
          </h3>
          <div className="divide-y" style={{ borderColor: 'var(--v-border)' }}>
            {bookmarks.map((bm) => {
              const bk = cms.books.find((b) => b.id === bm.bookId);
              const ch = bk?.chapters.find((c) => c.id === bm.chapterId);
              return (
                <div key={bm.id} className="py-3 flex items-center justify-between gap-4">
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
                    <div className="text-xs mt-0.5" style={{ color: 'var(--v-text-muted)' }}>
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
                    <Trash2 className="w-4 h-4" />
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
