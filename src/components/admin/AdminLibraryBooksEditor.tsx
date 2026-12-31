import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Pencil,
  Plus,
  Save,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useAppData } from '../../context/AppDataContext';
import { getBookCategoryLabel, pickLocalized, uiLabel } from '../../lib/i18n';
import { filterAdminBooks } from '../../services/admin-advanced-filter';
import {
  LIBRARY_BOOK_CATEGORIES,
  createEmptyChapter,
  extractFootnoteMarkers,
  moveChapter,
  normalizeLibraryBook,
  renumberChapters,
  validateLibraryBookDraft,
} from '../../services/library-book-format';
import type {
  BookCategory,
  LibraryBook,
  LibraryChapter,
  LibraryFootnote,
} from '../../types/heritage';
import { AdminKeywordSearchInput } from './AdminKeywordSearchInput';
import {
  APP_ADMIN_LOCALES,
  APP_ADMIN_LOCALE_META,
  AdminLocaleTabBar,
  LocaleCoverageBadges,
  type AppAdminLocale,
  type LocaleFilledMap,
} from './AdminLocaleTabBar';

export interface BookDeleteRequestTarget {
  collection: 'books';
  id: string;
  label: string;
  description: string;
}

interface AdminLibraryBooksEditorProps {
  lang: string;
  onNotify: (msg: string) => void;
  onRequestDelete: (target: BookDeleteRequestTarget) => void;
}

function deepCloneBook(book: LibraryBook): LibraryBook {
  return normalizeLibraryBook(JSON.parse(JSON.stringify(book)) as Partial<LibraryBook>);
}

function createFreshBookDraft(): LibraryBook {
  const id = `book-cms-${Date.now()}`;
  return {
    id,
    slug: id,
    category: 'SPIRITUALITY',
    publicationYear: new Date().getFullYear(),
    translations: {
      vi: {
        title: '',
        subtitle: '',
        authorDisplay: '',
        description: '',
        translator: '',
        publisher: '',
      },
    },
    chapters: [createEmptyChapter(id, 1)],
  };
}

function cleanBookForSave(raw: LibraryBook): LibraryBook {
  const renumberedChapters: LibraryChapter[] = renumberChapters(raw.chapters).map((ch) => {
    const nextTranslations: LibraryChapter['translations'] = {};
    for (const [locale, entry] of Object.entries(ch.translations)) {
      if (!entry) continue;
      const title = entry.title.trim();
      const contentMarkdown = entry.contentMarkdown;
      const footnotes: LibraryFootnote[] = (entry.footnotes ?? [])
        .map((fn) => ({ id: fn.id.trim(), text: fn.text.trim() }))
        .filter((fn) => fn.id.length > 0 || fn.text.length > 0);

      if (locale === 'vi' || title || contentMarkdown.trim() || footnotes.length > 0) {
        nextTranslations[locale] = {
          title,
          contentMarkdown,
          ...(footnotes.length > 0 ? { footnotes } : {}),
        };
      }
    }
    return {
      ...ch,
      chapterCode: ch.chapterCode.trim(),
      translations: nextTranslations,
    };
  });

  const nextBookTranslations: LibraryBook['translations'] = {};
  for (const [locale, entry] of Object.entries(raw.translations)) {
    if (!entry) continue;
    const title = entry.title.trim();
    const subtitle = entry.subtitle.trim();
    const authorDisplay = entry.authorDisplay.trim();
    const description = entry.description.trim();
    const translator = (entry.translator ?? '').trim();
    const publisher = (entry.publisher ?? '').trim();

    if (
      locale === 'vi' ||
      title ||
      subtitle ||
      authorDisplay ||
      description ||
      translator ||
      publisher
    ) {
      nextBookTranslations[locale] = {
        title,
        subtitle,
        authorDisplay,
        description,
        ...(translator ? { translator } : {}),
        ...(publisher ? { publisher } : {}),
      };
    }
  }

  const trimmedCover = (raw.coverUrl ?? '').trim();
  const year =
    typeof raw.publicationYear === 'number' &&
    Number.isFinite(raw.publicationYear) &&
    raw.publicationYear >= 1500 &&
    raw.publicationYear <= 2100
      ? Math.floor(raw.publicationYear)
      : undefined;

  return {
    id: raw.id,
    slug: raw.slug.trim() || raw.id,
    category: raw.category,
    ...(year !== undefined ? { publicationYear: year } : {}),
    ...(trimmedCover ? { coverUrl: trimmedCover } : {}),
    translations: nextBookTranslations,
    chapters: renumberedChapters,
    updatedAt: new Date().toISOString(),
  };
}

export function AdminLibraryBooksEditor({
  lang,
  onNotify,
  onRequestDelete,
}: AdminLibraryBooksEditorProps) {
  const { cms, updateCms } = useAppData();
  const isVi = lang === 'vi';
  const bi = (vi: string, en: string) => (isVi ? vi : en);

  const [bookListQuery, setBookListQuery] = useState('');
  const [draft, setDraft] = useState<LibraryBook | null>(null);
  const [editingMode, setEditingMode] = useState<'create' | 'edit' | null>(null);
  const [activeLocale, setActiveLocale] = useState<AppAdminLocale>('vi');
  const [selectedChapterId, setSelectedChapterId] = useState<string | null>(null);
  const [isDirty, setIsDirty] = useState(false);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [coverPreviewBroken, setCoverPreviewBroken] = useState(false);

  const normalizedBooks = useMemo(
    () => cms.books.map((book) => normalizeLibraryBook(book)),
    [cms.books]
  );

  const filteredBooksList = useMemo(
    () => filterAdminBooks(normalizedBooks, bookListQuery),
    [normalizedBooks, bookListQuery]
  );

  // If the book currently open in edit mode was deleted externally via TwoStepDeleteModal, close editor
  useEffect(() => {
    if (editingMode === 'edit' && draft) {
      const stillExists = cms.books.some((b) => b.id === draft.id);
      if (!stillExists) {
        setDraft(null);
        setEditingMode(null);
        setSelectedChapterId(null);
        setIsDirty(false);
        setValidationErrors([]);
      }
    }
  }, [cms.books, draft, editingMode]);

  const confirmDiscardIfDirty = (): boolean => {
    if (!isDirty) return true;
    return window.confirm(
      bi(
        'Bạn có thay đổi chưa lưu. Bạn có chắc muốn bỏ qua và tiếp tục?',
        'You have unsaved changes. Discard them and continue?'
      )
    );
  };

  const handleStartCreate = () => {
    if (!confirmDiscardIfDirty()) return;
    const fresh = createFreshBookDraft();
    setDraft(fresh);
    setEditingMode('create');
    setActiveLocale('vi');
    setSelectedChapterId(fresh.chapters[0]?.id ?? null);
    setIsDirty(false);
    setValidationErrors([]);
    setCoverPreviewBroken(false);
  };

  const handleStartEdit = (book: LibraryBook) => {
    if (draft?.id === book.id && editingMode === 'edit') return;
    if (!confirmDiscardIfDirty()) return;
    const cloned = deepCloneBook(book);
    setDraft(cloned);
    setEditingMode('edit');
    setActiveLocale('vi');
    setSelectedChapterId(cloned.chapters[0]?.id ?? null);
    setIsDirty(false);
    setValidationErrors([]);
    setCoverPreviewBroken(false);
  };

  const handleCancelEdit = () => {
    if (!confirmDiscardIfDirty()) return;
    setDraft(null);
    setEditingMode(null);
    setSelectedChapterId(null);
    setIsDirty(false);
    setValidationErrors([]);
  };

  const updateDraft = (updater: (prev: LibraryBook) => LibraryBook) => {
    setDraft((prev) => (prev ? updater(prev) : prev));
    setIsDirty(true);
    setValidationErrors([]);
  };

  const activeBookLoc = useMemo(() => {
    const entry = draft?.translations[activeLocale];
    return {
      title: entry?.title ?? '',
      subtitle: entry?.subtitle ?? '',
      authorDisplay: entry?.authorDisplay ?? '',
      translator: entry?.translator ?? '',
      publisher: entry?.publisher ?? '',
      description: entry?.description ?? '',
    };
  }, [draft, activeLocale]);

  const updateActiveBookLoc = (
    patch: Partial<LibraryBook['translations'][string]>
  ) => {
    updateDraft((prev) => {
      const current = prev.translations[activeLocale] ?? {
        title: '',
        subtitle: '',
        authorDisplay: '',
        description: '',
      };
      return {
        ...prev,
        translations: {
          ...prev.translations,
          [activeLocale]: {
            ...current,
            ...patch,
          },
        },
      };
    });
  };

  const bookLocaleFilledMap = useMemo<LocaleFilledMap>(() => {
    const map: LocaleFilledMap = {};
    for (const lc of APP_ADMIN_LOCALES) {
      map[lc] = Boolean(draft?.translations[lc]?.title?.trim());
    }
    return map;
  }, [draft]);

  const selectedChapter = useMemo<LibraryChapter | null>(() => {
    if (!draft) return null;
    return (
      draft.chapters.find((c) => c.id === selectedChapterId) ??
      draft.chapters[0] ??
      null
    );
  }, [draft, selectedChapterId]);

  const activeChapterLoc = useMemo(() => {
    const entry = selectedChapter?.translations[activeLocale];
    return {
      title: entry?.title ?? '',
      contentMarkdown: entry?.contentMarkdown ?? '',
      footnotes: entry?.footnotes ?? [],
    };
  }, [selectedChapter, activeLocale]);

  const updateSelectedChapter = (
    updater: (chapter: LibraryChapter) => LibraryChapter
  ) => {
    if (!selectedChapter) return;
    const targetId = selectedChapter.id;
    updateDraft((prev) => ({
      ...prev,
      chapters: prev.chapters.map((ch) => (ch.id === targetId ? updater(ch) : ch)),
    }));
  };

  const updateSelectedChapterLoc = (
    patch: Partial<LibraryChapter['translations'][string]>
  ) => {
    updateSelectedChapter((ch) => {
      const current = ch.translations[activeLocale] ?? {
        title: '',
        contentMarkdown: '',
        footnotes: [],
      };
      return {
        ...ch,
        translations: {
          ...ch.translations,
          [activeLocale]: {
            ...current,
            ...patch,
          },
        },
      };
    });
  };

  const handleAddChapter = () => {
    if (!draft) return;
    let newCh = createEmptyChapter(draft.id, draft.chapters.length + 1);
    const existingIds = new Set(draft.chapters.map((c) => c.id));
    if (existingIds.has(newCh.id)) {
      newCh = { ...newCh, id: `${newCh.id}-${draft.chapters.length + 1}` };
    }
    updateDraft((prev) => ({
      ...prev,
      chapters: renumberChapters([...prev.chapters, newCh]),
    }));
    setSelectedChapterId(newCh.id);
  };

  const handleMoveChapter = (index: number, direction: -1 | 1) => {
    updateDraft((prev) => ({
      ...prev,
      chapters: moveChapter(prev.chapters, index, direction),
    }));
  };

  const handleDeleteChapter = (chapter: LibraryChapter) => {
    if (!draft) return;
    const chTitle =
      pickLocalized(chapter.translations, lang)?.title || chapter.chapterCode;
    const ok = window.confirm(
      bi(
        `Xóa chương "${chapter.chapterCode} · ${chTitle}" khỏi bản nháp sách này?`,
        `Delete chapter "${chapter.chapterCode} · ${chTitle}" from this book draft?`
      )
    );
    if (!ok) return;

    const remaining = renumberChapters(
      draft.chapters.filter((ch) => ch.id !== chapter.id)
    );
    updateDraft((prev) => ({
      ...prev,
      chapters: remaining,
    }));
    if (selectedChapter?.id === chapter.id) {
      setSelectedChapterId(remaining[0]?.id ?? null);
    }
  };

  const handleAddFootnoteRow = () => {
    const existing = activeChapterLoc.footnotes;
    const existingIds = new Set(existing.map((f) => f.id.trim()));
    let nextNum = existing.length + 1;
    while (existingIds.has(String(nextNum))) {
      nextNum += 1;
    }
    updateSelectedChapterLoc({
      footnotes: [...existing, { id: String(nextNum), text: '' }],
    });
  };

  const handleAutoDetectFootnotes = () => {
    const markers = extractFootnoteMarkers(activeChapterLoc.contentMarkdown);
    if (markers.length === 0) {
      onNotify(
        bi(
          'Không tìm thấy dấu chú thích [n] nào trong nội dung chương hiện tại.',
          'No [n] footnote markers found in the current chapter text.'
        )
      );
      return;
    }
    const existing = activeChapterLoc.footnotes;
    const existingIds = new Set(existing.map((f) => f.id.trim()));
    const toAdd: LibraryFootnote[] = markers
      .filter((id) => !existingIds.has(id))
      .map((id) => ({ id, text: '' }));

    if (toAdd.length === 0) {
      onNotify(
        bi(
          'Tất cả các dấu [n] trong nội dung đã có trong danh sách chú thích.',
          'All [n] markers from the text are already listed.'
        )
      );
      return;
    }
    updateSelectedChapterLoc({
      footnotes: [...existing, ...toAdd],
    });
  };

  const handleUpdateFootnote = (
    idx: number,
    patch: Partial<LibraryFootnote>
  ) => {
    const next = activeChapterLoc.footnotes.map((fn, i) =>
      i === idx ? { ...fn, ...patch } : fn
    );
    updateSelectedChapterLoc({ footnotes: next });
  };

  const handleRemoveFootnote = (idx: number) => {
    const next = activeChapterLoc.footnotes.filter((_, i) => i !== idx);
    updateSelectedChapterLoc({ footnotes: next });
  };

  const liveValidation = useMemo(
    () => (draft ? validateLibraryBookDraft(draft) : null),
    [draft]
  );

  const handleSaveBook = () => {
    if (!draft) return;
    const prepared = cleanBookForSave(draft);
    const result = validateLibraryBookDraft(prepared);
    if (!result.ok) {
      setValidationErrors(result.errors);
      return;
    }

    updateCms((prev) => {
      const exists = prev.books.some((b) => b.id === prepared.id);
      const nextBooks = exists
        ? prev.books.map((b) => (b.id === prepared.id ? prepared : b))
        : [prepared, ...prev.books];
      return {
        ...prev,
        books: nextBooks,
      };
    });

    setDraft(prepared);
    setEditingMode('edit');
    setIsDirty(false);
    setValidationErrors([]);
    onNotify('✓ Đã lưu sách vào bộ nhớ cục bộ (chưa xuất bản Cloud)');
  };

  return (
    <section
      className="rounded-2xl border p-5 space-y-5"
      style={{
        backgroundColor: 'var(--v-bg-elevated)',
        borderColor: 'var(--v-border)',
        color: 'var(--v-text-primary)',
      }}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <BookOpen
            className="w-5 h-5 shrink-0"
            style={{ color: 'var(--v-accent)' }}
            aria-hidden="true"
          />
          <div>
            <h3 className="text-lg font-semibold leading-tight">
              {bi(
                `Thư viện Sách (${cms.books.length})`,
                `Library Books (${cms.books.length})`
              )}
            </h3>
            <p className="text-xs" style={{ color: 'var(--v-text-muted)' }}>
              {bi(
                'Biên tập đầy đủ thông tin sách, đa chương, thứ tự chương và chú thích đa ngôn ngữ.',
                'Manage book metadata, multi-chapter ordering, and per-locale footnotes locally.'
              )}
            </p>
          </div>
        </div>

        <button
          type="button"
          data-testid="admin-add-book-btn"
          onClick={handleStartCreate}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold min-h-[44px] transition-opacity hover:opacity-90"
          style={{
            backgroundColor: 'var(--v-accent)',
            color: 'var(--v-accent-contrast)',
          }}
        >
          <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{bi('+ Thêm sách mới', '+ Add new book')}</span>
        </button>
      </div>

      {/* Existing books list */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <p
            className="text-[11px] font-semibold uppercase tracking-wider"
            style={{ color: 'var(--v-text-muted)' }}
          >
            {bi('Sách hiện có', 'Existing books')}
          </p>
          <span
            className="text-[11px] font-mono tabular-nums"
            style={{ color: 'var(--v-text-muted)' }}
          >
            {filteredBooksList.length}/{cms.books.length}
          </span>
        </div>

        <AdminKeywordSearchInput
          compact
          value={bookListQuery}
          onChange={setBookListQuery}
          placeholder={bi(
            'Lọc nhanh tên sách, tác giả, chương...',
            'Filter books by title, author, chapter...'
          )}
          ariaLabel={bi('Lọc danh sách sách Thư viện', 'Filter library books')}
        />

        <div
          className="max-h-72 overflow-y-auto divide-y rounded-xl border"
          style={{
            borderColor: 'var(--v-border)',
            backgroundColor: 'var(--v-bg-secondary)',
          }}
        >
          {filteredBooksList.length === 0 ? (
            <div
              className="p-4 text-center text-xs"
              style={{ color: 'var(--v-text-muted)' }}
            >
              {bi('Không có sách phù hợp từ khóa.', 'No matching books.')}
            </div>
          ) : (
            filteredBooksList.map((bk) => {
              const loc = pickLocalized(bk.translations, lang);
              const title = loc?.title || bk.id;
              const isSelected = draft?.id === bk.id && editingMode === 'edit';
              const bookCoverage: LocaleFilledMap = {};
              for (const lc of APP_ADMIN_LOCALES) {
                bookCoverage[lc] = Boolean(bk.translations[lc]?.title?.trim());
              }
              return (
                <div
                  key={bk.id}
                  className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs"
                  style={{
                    borderColor: 'var(--v-border)',
                    backgroundColor: isSelected
                      ? 'var(--v-accent-soft)'
                      : 'transparent',
                  }}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="font-semibold text-sm truncate">
                      {title}
                    </div>
                    <div
                      className="text-[11px] flex flex-wrap items-center gap-x-2 gap-y-0.5"
                      style={{ color: 'var(--v-text-muted)' }}
                    >
                      {loc?.authorDisplay && (
                        <span>
                          {loc.authorDisplay}
                          {bk.publicationYear ? ` · ${bk.publicationYear}` : ''}
                        </span>
                      )}
                      {!loc?.authorDisplay && bk.publicationYear && (
                        <span>{bk.publicationYear}</span>
                      )}
                      <span>· {getBookCategoryLabel(bk.category, lang)}</span>
                      <span>
                        ·{' '}
                        {uiLabel(lang, 'libChaptersCount', {
                          n: bk.chapters.length,
                        })}
                      </span>
                    </div>
                    <LocaleCoverageBadges filledMap={bookCoverage} />
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      data-testid="admin-book-edit-btn"
                      onClick={() => handleStartEdit(bk)}
                      aria-label={`${bi('Sửa', 'Edit')} ${title}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold min-h-[40px] transition-opacity hover:opacity-85"
                      style={{
                        borderColor: isSelected
                          ? 'var(--v-accent)'
                          : 'var(--v-border)',
                        backgroundColor: 'var(--v-bg-elevated)',
                        color: isSelected
                          ? 'var(--v-accent)'
                          : 'var(--v-text-primary)',
                      }}
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{bi('Sửa', 'Edit')}</span>
                    </button>
                    <button
                      type="button"
                      data-testid="admin-book-delete-btn"
                      aria-label={`${bi('Xóa', 'Delete')} ${title}`}
                      onClick={() =>
                        onRequestDelete({
                          collection: 'books',
                          id: bk.id,
                          label: title,
                          description: bi(
                            'Xóa vĩnh viễn đầu sách này khỏi Thư Viện Di Sản (IndexedDB & Firestore Cloud).',
                            'Permanently delete this book from the Heritage Library (IndexedDB & Firestore Cloud).'
                          ),
                        })
                      }
                      className="inline-flex items-center justify-center p-2 rounded-lg border min-h-[40px] min-w-[40px] transition-opacity hover:opacity-80"
                      style={{
                        borderColor: 'var(--v-border)',
                        backgroundColor: 'var(--v-bg-elevated)',
                        color: 'var(--v-rubric)',
                      }}
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Edit / Create Panel */}
      {draft && (
        <div
          data-testid="admin-book-editor"
          className="rounded-2xl border p-4 sm:p-5 space-y-6"
          style={{
            backgroundColor: 'var(--v-bg-secondary)',
            borderColor: 'var(--v-accent)',
          }}
        >
          <div
            className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b"
            style={{ borderColor: 'var(--v-border)' }}
          >
            <div>
              <p
                className="text-[11px] font-semibold uppercase tracking-wider"
                style={{ color: 'var(--v-accent)' }}
              >
                {editingMode === 'create'
                  ? bi('Thêm đầu sách mới', 'Create New Book')
                  : bi('Chỉnh sửa đầu sách', 'Edit Book')}
              </p>
              <h4 className="text-base font-semibold">
                {draft.translations.vi?.title.trim() ||
                  bi('(Chưa đặt tên sách)', '(Untitled book)')}
              </h4>
            </div>
            <button
              type="button"
              onClick={handleCancelEdit}
              aria-label={bi('Đóng trình biên tập sách', 'Close book editor')}
              className="p-2 rounded-lg border min-h-[40px] min-w-[40px] flex items-center justify-center"
              style={{
                borderColor: 'var(--v-border)',
                backgroundColor: 'var(--v-bg-elevated)',
                color: 'var(--v-text-muted)',
              }}
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          {/* Section A: General Book Information */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h5 className="text-sm font-semibold">
                {bi('Phần A · Thông tin chung', 'Section A · General Information')}
              </h5>
              <AdminLocaleTabBar
                compact
                activeLang={activeLocale}
                onChange={setActiveLocale}
                filledMap={bookLocaleFilledMap}
                requiredLocales={['vi']}
                testId="admin-books-locale-tabs"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <label className="block space-y-1 text-xs">
                <span
                  className="font-semibold"
                  style={{ color: 'var(--v-text-muted)' }}
                >
                  {bi('Tên sách', 'Book title')} (
                  {APP_ADMIN_LOCALE_META[activeLocale].shortLabel})
                  {activeLocale === 'vi' ? ' *' : ''}
                </span>
                <input
                  type="text"
                  value={activeBookLoc.title}
                  onChange={(e) =>
                    updateActiveBookLoc({ title: e.target.value })
                  }
                  placeholder={bi(
                    'Nhập tên đầu sách / bút tích...',
                    'Enter book / manuscript title...'
                  )}
                  className="w-full rounded-lg border px-3 py-2 text-sm min-h-[40px]"
                  style={{
                    backgroundColor: 'var(--v-bg-elevated)',
                    borderColor: 'var(--v-border)',
                    color: 'var(--v-text-primary)',
                  }}
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span
                  className="font-semibold"
                  style={{ color: 'var(--v-text-muted)' }}
                >
                  {bi('Phụ đề / Tên gốc', 'Subtitle / Original title')} (
                  {APP_ADMIN_LOCALE_META[activeLocale].shortLabel})
                </span>
                <input
                  type="text"
                  value={activeBookLoc.subtitle}
                  onChange={(e) =>
                    updateActiveBookLoc({ subtitle: e.target.value })
                  }
                  placeholder={bi(
                    'Phụ đề hoặc tên gốc tiếng Pháp/Latin...',
                    'Subtitle or original title...'
                  )}
                  className="w-full rounded-lg border px-3 py-2 text-sm min-h-[40px]"
                  style={{
                    backgroundColor: 'var(--v-bg-elevated)',
                    borderColor: 'var(--v-border)',
                    color: 'var(--v-text-primary)',
                  }}
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span
                  className="font-semibold"
                  style={{ color: 'var(--v-text-muted)' }}
                >
                  {bi('Tác giả', 'Author')} (
                  {APP_ADMIN_LOCALE_META[activeLocale].shortLabel})
                </span>
                <input
                  type="text"
                  value={activeBookLoc.authorDisplay}
                  onChange={(e) =>
                    updateActiveBookLoc({ authorDisplay: e.target.value })
                  }
                  placeholder={bi(
                    'VD: Thánh Vinh Sơn Phaolô',
                    'e.g. Saint Vincent de Paul'
                  )}
                  className="w-full rounded-lg border px-3 py-2 text-sm min-h-[40px]"
                  style={{
                    backgroundColor: 'var(--v-bg-elevated)',
                    borderColor: 'var(--v-border)',
                    color: 'var(--v-text-primary)',
                  }}
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span
                  className="font-semibold"
                  style={{ color: 'var(--v-text-muted)' }}
                >
                  {bi('Dịch giả / Chuyển ngữ', 'Translator')} (
                  {APP_ADMIN_LOCALE_META[activeLocale].shortLabel})
                </span>
                <input
                  type="text"
                  value={activeBookLoc.translator}
                  onChange={(e) =>
                    updateActiveBookLoc({ translator: e.target.value })
                  }
                  placeholder={bi(
                    'Tên dịch giả hoặc ban chuyển ngữ...',
                    'Translator or translation team...'
                  )}
                  className="w-full rounded-lg border px-3 py-2 text-sm min-h-[40px]"
                  style={{
                    backgroundColor: 'var(--v-bg-elevated)',
                    borderColor: 'var(--v-border)',
                    color: 'var(--v-text-primary)',
                  }}
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span
                  className="font-semibold"
                  style={{ color: 'var(--v-text-muted)' }}
                >
                  {bi('Nhà xuất bản', 'Publisher')} (
                  {APP_ADMIN_LOCALE_META[activeLocale].shortLabel})
                </span>
                <input
                  type="text"
                  value={activeBookLoc.publisher}
                  onChange={(e) =>
                    updateActiveBookLoc({ publisher: e.target.value })
                  }
                  placeholder={bi(
                    'VD: Tỉnh Dòng Việt Nam (CM)',
                    'e.g. New City Press'
                  )}
                  className="w-full rounded-lg border px-3 py-2 text-sm min-h-[40px]"
                  style={{
                    backgroundColor: 'var(--v-bg-elevated)',
                    borderColor: 'var(--v-border)',
                    color: 'var(--v-text-primary)',
                  }}
                />
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1 text-xs">
                  <span
                    className="font-semibold"
                    style={{ color: 'var(--v-text-muted)' }}
                  >
                    {bi('Năm xuất bản', 'Publication year')}
                  </span>
                  <input
                    type="number"
                    min={1500}
                    max={2100}
                    value={draft.publicationYear ?? ''}
                    onChange={(e) => {
                      const val = e.target.value.trim();
                      updateDraft((prev) => {
                        if (!val) {
                          const { publicationYear: _omit, ...rest } = prev;
                          return rest;
                        }
                        const parsed = Number(val);
                        return Number.isFinite(parsed)
                          ? { ...prev, publicationYear: parsed }
                          : prev;
                      });
                    }}
                    placeholder="1924"
                    className="w-full rounded-lg border px-3 py-2 text-sm min-h-[40px]"
                    style={{
                      backgroundColor: 'var(--v-bg-elevated)',
                      borderColor: 'var(--v-border)',
                      color: 'var(--v-text-primary)',
                    }}
                  />
                </label>

                <label className="block space-y-1 text-xs">
                  <span
                    className="font-semibold"
                    style={{ color: 'var(--v-text-muted)' }}
                  >
                    {bi('Thể loại', 'Category')}
                  </span>
                  <select
                    value={draft.category}
                    onChange={(e) =>
                      updateDraft((prev) => ({
                        ...prev,
                        category: e.target.value as BookCategory,
                      }))
                    }
                    className="w-full rounded-lg border px-3 py-2 text-sm min-h-[40px]"
                    style={{
                      backgroundColor: 'var(--v-bg-elevated)',
                      borderColor: 'var(--v-border)',
                      color: 'var(--v-text-primary)',
                    }}
                  >
                    {LIBRARY_BOOK_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {getBookCategoryLabel(cat, lang)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            <label className="block space-y-1 text-xs">
              <span
                className="font-semibold"
                style={{ color: 'var(--v-text-muted)' }}
              >
                {bi('Mô tả ngắn (hiển thị trên kệ sách)', 'Short description')} (
                {APP_ADMIN_LOCALE_META[activeLocale].shortLabel})
              </span>
              <textarea
                rows={2}
                value={activeBookLoc.description}
                onChange={(e) =>
                  updateActiveBookLoc({ description: e.target.value })
                }
                placeholder={bi(
                  'Tóm tắt nội dung ngắn gọn cho thẻ sách...',
                  'Brief summary shown on the library shelf card...'
                )}
                className="w-full rounded-lg border px-3 py-2 text-sm"
                style={{
                  backgroundColor: 'var(--v-bg-elevated)',
                  borderColor: 'var(--v-border)',
                  color: 'var(--v-text-primary)',
                }}
              />
            </label>

            <div className="flex flex-col sm:flex-row sm:items-end gap-3">
              <label className="block flex-1 space-y-1 text-xs">
                <span
                  className="font-semibold"
                  style={{ color: 'var(--v-text-muted)' }}
                >
                  {bi('Ảnh bìa URL (tùy chọn)', 'Cover image URL (optional)')}
                </span>
                <input
                  type="text"
                  value={draft.coverUrl ?? ''}
                  onChange={(e) => {
                    setCoverPreviewBroken(false);
                    updateDraft((prev) => ({
                      ...prev,
                      coverUrl: e.target.value,
                    }));
                  }}
                  placeholder="/images/..."
                  className="w-full rounded-lg border px-3 py-2 text-sm min-h-[40px]"
                  style={{
                    backgroundColor: 'var(--v-bg-elevated)',
                    borderColor: 'var(--v-border)',
                    color: 'var(--v-text-primary)',
                  }}
                />
              </label>
              {draft.coverUrl?.trim() && !coverPreviewBroken && (
                <img
                  src={draft.coverUrl.trim()}
                  alt={bi('Xem trước ảnh bìa', 'Cover preview')}
                  onError={() => setCoverPreviewBroken(true)}
                  className="w-12 h-16 rounded-lg object-cover border shrink-0"
                  style={{ borderColor: 'var(--v-border)' }}
                />
              )}
            </div>
          </div>

          {/* Section B: Table of Contents & Chapters */}
          <div
            data-testid="admin-book-chapters"
            className="pt-4 border-t space-y-4"
            style={{ borderColor: 'var(--v-border)' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h5 className="text-sm font-semibold">
                {bi(
                  `Phần B · Mục lục & Chương (${draft.chapters.length})`,
                  `Section B · Table of Contents & Chapters (${draft.chapters.length})`
                )}
              </h5>
              <button
                type="button"
                data-testid="admin-add-chapter-btn"
                onClick={handleAddChapter}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-semibold min-h-[40px]"
                style={{
                  borderColor: 'var(--v-accent)',
                  backgroundColor: 'var(--v-bg-elevated)',
                  color: 'var(--v-accent)',
                }}
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{bi('+ Thêm chương mới', '+ Add chapter')}</span>
              </button>
            </div>

            {/* Chapters list */}
            <div
              className="rounded-xl border divide-y"
              style={{
                borderColor: 'var(--v-border)',
                backgroundColor: 'var(--v-bg-elevated)',
              }}
            >
              {draft.chapters.length === 0 ? (
                <div
                  className="p-4 text-center text-xs"
                  style={{ color: 'var(--v-text-muted)' }}
                >
                  {bi(
                    'Chưa có chương nào. Hãy nhấn "+ Thêm chương mới".',
                    'No chapters yet. Click "+ Add chapter".'
                  )}
                </div>
              ) : (
                draft.chapters.map((ch, idx) => {
                  const isCurrent = selectedChapter?.id === ch.id;
                  const chDisplayTitle =
                    ch.translations[activeLocale]?.title.trim() ||
                    ch.translations.vi?.title.trim() ||
                    bi('(Chưa có tiêu đề)', '(Untitled chapter)');
                  return (
                    <div
                      key={ch.id}
                      className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                      style={{
                        borderColor: 'var(--v-border)',
                        backgroundColor: isCurrent
                          ? 'var(--v-accent-soft)'
                          : 'transparent',
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedChapterId(ch.id)}
                        className="text-left flex-1 min-w-0 py-1.5"
                        style={{
                          color: isCurrent
                            ? 'var(--v-accent)'
                            : 'var(--v-text-primary)',
                        }}
                      >
                        <span className="font-mono font-semibold mr-1.5">
                          {ch.chapterCode || `#${idx + 1}`}
                        </span>
                        <span className="font-medium truncate">
                          · {chDisplayTitle}
                        </span>
                      </button>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => handleMoveChapter(idx, -1)}
                          aria-label={bi('Chuyển chương lên', 'Move chapter up')}
                          title={bi('Lên', 'Up')}
                          className="p-2 rounded-lg border min-h-[40px] min-w-[40px] flex items-center justify-center disabled:opacity-40"
                          style={{
                            borderColor: 'var(--v-border)',
                            backgroundColor: 'var(--v-bg-secondary)',
                            color: 'var(--v-text-primary)',
                          }}
                        >
                          <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === draft.chapters.length - 1}
                          onClick={() => handleMoveChapter(idx, 1)}
                          aria-label={bi(
                            'Chuyển chương xuống',
                            'Move chapter down'
                          )}
                          title={bi('Xuống', 'Down')}
                          className="p-2 rounded-lg border min-h-[40px] min-w-[40px] flex items-center justify-center disabled:opacity-40"
                          style={{
                            borderColor: 'var(--v-border)',
                            backgroundColor: 'var(--v-bg-secondary)',
                            color: 'var(--v-text-primary)',
                          }}
                        >
                          <ChevronDown
                            className="w-3.5 h-3.5"
                            aria-hidden="true"
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedChapterId(ch.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold min-h-[40px]"
                          style={{
                            borderColor: isCurrent
                              ? 'var(--v-accent)'
                              : 'var(--v-border)',
                            backgroundColor: 'var(--v-bg-secondary)',
                            color: isCurrent
                              ? 'var(--v-accent)'
                              : 'var(--v-text-primary)',
                          }}
                        >
                          <Pencil className="w-3 h-3" aria-hidden="true" />
                          <span>{bi('Sửa', 'Edit')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteChapter(ch)}
                          aria-label={bi('Xóa chương', 'Delete chapter')}
                          className="p-2 rounded-lg border min-h-[40px] min-w-[40px] flex items-center justify-center"
                          style={{
                            borderColor: 'var(--v-border)',
                            backgroundColor: 'var(--v-bg-secondary)',
                            color: 'var(--v-rubric)',
                          }}
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Selected Chapter Editor */}
            {selectedChapter && (
              <div
                className="rounded-xl border p-4 space-y-4"
                style={{
                  borderColor: 'var(--v-border)',
                  backgroundColor: 'var(--v-bg-elevated)',
                }}
              >
                <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                  <label className="md:col-span-4 block space-y-1 text-xs">
                    <span
                      className="font-semibold"
                      style={{ color: 'var(--v-text-muted)' }}
                    >
                      {bi('Mã chương', 'Chapter code')}
                    </span>
                    <input
                      type="text"
                      value={selectedChapter.chapterCode}
                      onChange={(e) =>
                        updateSelectedChapter((ch) => ({
                          ...ch,
                          chapterCode: e.target.value,
                        }))
                      }
                      placeholder="I, II, Huấn dụ 12..."
                      className="w-full rounded-lg border px-3 py-2 text-sm min-h-[40px]"
                      style={{
                        backgroundColor: 'var(--v-bg-secondary)',
                        borderColor: 'var(--v-border)',
                        color: 'var(--v-text-primary)',
                      }}
                    />
                  </label>

                  <label className="md:col-span-8 block space-y-1 text-xs">
                    <span
                      className="font-semibold"
                      style={{ color: 'var(--v-text-muted)' }}
                    >
                      {bi('Tiêu đề chương', 'Chapter title')} (
                      {APP_ADMIN_LOCALE_META[activeLocale].shortLabel})
                      {activeLocale === 'vi' ? ' *' : ''}
                    </span>
                    <input
                      type="text"
                      value={activeChapterLoc.title}
                      onChange={(e) =>
                        updateSelectedChapterLoc({ title: e.target.value })
                      }
                      placeholder={bi(
                        'Nhập tiêu đề chương...',
                        'Enter chapter title...'
                      )}
                      className="w-full rounded-lg border px-3 py-2 text-sm min-h-[40px]"
                      style={{
                        backgroundColor: 'var(--v-bg-secondary)',
                        borderColor: 'var(--v-border)',
                        color: 'var(--v-text-primary)',
                      }}
                    />
                  </label>
                </div>

                <label className="block space-y-1.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className="font-semibold"
                      style={{ color: 'var(--v-text-muted)' }}
                    >
                      {bi('Nội dung chương', 'Chapter content')} (
                      {APP_ADMIN_LOCALE_META[activeLocale].shortLabel})
                    </span>
                    <span
                      className="text-[11px] font-mono"
                      style={{ color: 'var(--v-text-muted)' }}
                    >
                      **đậm**, *nghiêng*, &gt; trích dẫn, [1] chú thích
                    </span>
                  </div>
                  <textarea
                    rows={12}
                    value={activeChapterLoc.contentMarkdown}
                    onChange={(e) =>
                      updateSelectedChapterLoc({
                        contentMarkdown: e.target.value,
                      })
                    }
                    placeholder={bi(
                      'Nhập nội dung chương. Cách đoạn bằng 1 dòng trống. Dùng [1], [2] để gắn chú thích...',
                      'Enter chapter text. Separate paragraphs with a blank line. Use [1], [2] for footnotes...'
                    )}
                    className="w-full rounded-lg border px-3 py-2.5 text-sm leading-relaxed whitespace-pre-wrap"
                    style={{
                      backgroundColor: 'var(--v-bg-secondary)',
                      borderColor: 'var(--v-border)',
                      color: 'var(--v-text-primary)',
                    }}
                  />
                </label>

                {/* Footnotes sub-editor */}
                <div
                  data-testid="admin-chapter-footnotes"
                  className="pt-3 border-t space-y-3"
                  style={{ borderColor: 'var(--v-border)' }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold">
                      {bi(
                        `Chú thích (Footnotes · ${APP_ADMIN_LOCALE_META[activeLocale].shortLabel})`,
                        `Footnotes (${APP_ADMIN_LOCALE_META[activeLocale].shortLabel})`
                      )}
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleAutoDetectFootnotes}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold min-h-[40px]"
                        style={{
                          borderColor: 'var(--v-accent)',
                          backgroundColor: 'var(--v-accent-soft)',
                          color: 'var(--v-accent)',
                        }}
                      >
                        <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>
                          {bi(
                            'Tạo từ dấu [n] trong nội dung',
                            'Auto-add from [n] markers'
                          )}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={handleAddFootnoteRow}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border text-xs font-semibold min-h-[40px]"
                        style={{
                          borderColor: 'var(--v-border)',
                          backgroundColor: 'var(--v-bg-secondary)',
                          color: 'var(--v-text-primary)',
                        }}
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{bi('Thêm chú thích', 'Add footnote')}</span>
                      </button>
                    </div>
                  </div>

                  {activeChapterLoc.footnotes.length === 0 ? (
                    <p
                      className="text-xs"
                      style={{ color: 'var(--v-text-muted)' }}
                    >
                      {bi(
                        'Chưa có chú thích cho ngôn ngữ này.',
                        'No footnotes for this locale yet.'
                      )}
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {activeChapterLoc.footnotes.map((fn, fnIdx) => (
                        <div
                          key={`${selectedChapter.id}-${activeLocale}-fn-${fnIdx}`}
                          className="flex items-start gap-2"
                        >
                          <input
                            type="text"
                            value={fn.id}
                            onChange={(e) =>
                              handleUpdateFootnote(fnIdx, {
                                id: e.target.value,
                              })
                            }
                            aria-label={bi('Mã chú thích', 'Footnote ID')}
                            placeholder="1"
                            className="w-16 sm:w-20 rounded-lg border px-2.5 py-2 text-xs font-mono min-h-[40px] shrink-0"
                            style={{
                              backgroundColor: 'var(--v-bg-secondary)',
                              borderColor: 'var(--v-border)',
                              color: 'var(--v-text-primary)',
                            }}
                          />
                          <input
                            type="text"
                            value={fn.text}
                            onChange={(e) =>
                              handleUpdateFootnote(fnIdx, {
                                text: e.target.value,
                              })
                            }
                            aria-label={bi(
                              'Nội dung chú thích',
                              'Footnote text'
                            )}
                            placeholder={bi(
                              'Nhập nội dung chú thích...',
                              'Enter footnote text...'
                            )}
                            className="flex-1 rounded-lg border px-3 py-2 text-xs min-h-[40px]"
                            style={{
                              backgroundColor: 'var(--v-bg-secondary)',
                              borderColor: 'var(--v-border)',
                              color: 'var(--v-text-primary)',
                            }}
                          />
                          <button
                            type="button"
                            onClick={() => handleRemoveFootnote(fnIdx)}
                            aria-label={bi('Xóa chú thích', 'Remove footnote')}
                            className="p-2 rounded-lg border min-h-[40px] min-w-[40px] flex items-center justify-center shrink-0"
                            style={{
                              borderColor: 'var(--v-border)',
                              backgroundColor: 'var(--v-bg-secondary)',
                              color: 'var(--v-rubric)',
                            }}
                          >
                            <Trash2
                              className="w-3.5 h-3.5"
                              aria-hidden="true"
                            />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Non-blocking warnings */}
            {liveValidation && liveValidation.warnings.length > 0 && (
              <div
                className="rounded-xl border p-3 space-y-1 text-xs"
                style={{
                  borderColor: 'var(--v-border)',
                  backgroundColor: 'var(--v-bg-elevated)',
                  color: 'var(--v-text-muted)',
                }}
              >
                <div
                  className="flex items-center gap-1.5 font-semibold"
                  style={{ color: 'var(--v-accent)' }}
                >
                  <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {bi(
                      'Cảnh báo chú thích (không chặn lưu):',
                      'Footnote warnings (non-blocking):'
                    )}
                  </span>
                </div>
                <ul className="list-disc pl-5 space-y-0.5">
                  {liveValidation.warnings.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Validation Errors */}
          {validationErrors.length > 0 && (
            <div
              role="alert"
              className="rounded-xl border p-3.5 space-y-1 text-xs"
              style={{
                borderColor: 'var(--v-rubric)',
                backgroundColor: 'var(--v-bg-elevated)',
                color: 'var(--v-rubric)',
              }}
            >
              <div className="flex items-center gap-1.5 font-semibold">
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {bi(
                    'Không thể lưu — vui lòng sửa các lỗi sau:',
                    'Cannot save — please fix these errors:'
                  )}
                </span>
              </div>
              <ul className="list-disc pl-5 space-y-0.5">
                {validationErrors.map((err, i) => (
                  <li key={i}>{err}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Footer actions */}
          <div
            className="pt-3 border-t flex flex-wrap items-center justify-end gap-2.5"
            style={{ borderColor: 'var(--v-border)' }}
          >
            <button
              type="button"
              onClick={handleCancelEdit}
              className="px-4 py-2.5 rounded-lg border text-sm font-semibold min-h-[44px]"
              style={{
                borderColor: 'var(--v-border)',
                backgroundColor: 'var(--v-bg-elevated)',
                color: 'var(--v-text-primary)',
              }}
            >
              {bi('Hủy', 'Cancel')}
            </button>
            <button
              type="button"
              data-testid="admin-book-save-btn"
              onClick={handleSaveBook}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold min-h-[44px] transition-opacity hover:opacity-90"
              style={{
                backgroundColor: 'var(--v-accent)',
                color: 'var(--v-accent-contrast)',
              }}
            >
              <Save className="w-4 h-4" aria-hidden="true" />
              <span>{bi('Lưu sách', 'Save book')}</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
