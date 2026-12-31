import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { INITIAL_BOOKS } from '../data/heritage-seed';
import { UI_LABELS, type SupportedLang } from '../lib/i18n';
import type { LibraryBook, LibraryChapter } from '../types/heritage';
import {
  LIBRARY_BOOK_CATEGORIES,
  buildBookMetadataLine,
  createEmptyChapter,
  extractFootnoteMarkers,
  moveChapter,
  normalizeLibraryBook,
  renumberChapters,
  splitChapterBlocks,
  tokenizeInlineWithFootnotes,
  validateLibraryBookDraft,
} from './library-book-format';

const ROOT_DIR = process.cwd();

describe('library-book-format helpers & Library CRUD/Reader audit', () => {
  it('exports LIBRARY_BOOK_CATEGORIES in shelf tab order', () => {
    assert.deepEqual(LIBRARY_BOOK_CATEGORIES, [
      'COSTE_CONFERENCES',
      'COSTE_LETTERS',
      'CONSTITUTIONS',
      'LOUISE_WRITINGS',
      'SPIRITUALITY',
    ]);
  });

  it('normalizeLibraryBook preserves all 4 INITIAL_BOOKS and safely normalizes minimal legacy objects', () => {
    assert.equal(INITIAL_BOOKS.length, 4);
    for (const seed of INITIAL_BOOKS) {
      const normalized = normalizeLibraryBook(seed);
      assert.equal(normalized.id, seed.id);
      assert.equal(normalized.slug, seed.slug);
      assert.equal(normalized.category, seed.category);
      assert.equal(normalized.chapters.length, seed.chapters.length);
      assert.ok(normalized.translations.vi?.title.length > 0);
    }

    // Minimal legacy object lacking slug, category, translator, publisher, footnotes, chapterCode
    const legacy = normalizeLibraryBook({
      id: 'legacy-book-1',
      translations: {
        vi: {
          title: 'Sách cũ',
          subtitle: '',
          authorDisplay: 'Tác giả cũ',
          description: 'Mô tả cũ',
        },
      },
      chapters: [
        {
          id: 'ch-1',
          chapterNumber: 0,
          chapterCode: '',
          translations: {
            vi: {
              title: 'Mở đầu',
              contentMarkdown: 'Đoạn văn cổ.',
            },
          },
        },
      ],
    });

    assert.equal(legacy.slug, 'legacy-book-1');
    assert.equal(legacy.category, 'SPIRITUALITY');
    assert.equal(legacy.translations.vi.translator, undefined);
    assert.equal(legacy.translations.vi.publisher, undefined);
    assert.equal(legacy.chapters[0].chapterNumber, 1);
    assert.equal(legacy.chapters[0].chapterCode, 'I');
    assert.equal(legacy.chapters[0].translations.vi.footnotes, undefined);

    // Completely empty / malformed object never throws
    const emptyNorm = normalizeLibraryBook({});
    assert.equal(emptyNorm.id, 'book-untitled');
    assert.equal(emptyNorm.slug, 'book-untitled');
    assert.equal(emptyNorm.category, 'SPIRITUALITY');
    assert.deepEqual(emptyNorm.chapters, []);
  });

  it('renumberChapters and moveChapter preserve custom codes, regenerate Roman numerals, and are immutable no-ops at bounds', () => {
    const chapters: LibraryChapter[] = [
      {
        id: 'c1',
        chapterNumber: 9,
        chapterCode: 'Chương I',
        translations: { vi: { title: 'Một', contentMarkdown: 'A' } },
      },
      {
        id: 'c2',
        chapterNumber: 10,
        chapterCode: 'Huấn dụ 12',
        translations: { vi: { title: 'Hai', contentMarkdown: 'B' } },
      },
      {
        id: 'c3',
        chapterNumber: 11,
        chapterCode: '',
        translations: { vi: { title: 'Ba', contentMarkdown: 'C' } },
      },
      {
        id: 'c4',
        chapterNumber: 12,
        chapterCode: 'Chapter 4',
        translations: { vi: { title: 'Bốn', contentMarkdown: 'D' } },
      },
    ];

    const renumbered = renumberChapters(chapters);
    assert.deepEqual(
      renumbered.map((c) => [c.id, c.chapterNumber, c.chapterCode]),
      [
        ['c1', 1, 'I'],
        ['c2', 2, 'Huấn dụ 12'],
        ['c3', 3, 'III'],
        ['c4', 4, 'IV'],
      ]
    );

    // Bounds no-op (index 0 moving up, last index moving down)
    const upAtStart = moveChapter(renumbered, 0, -1);
    assert.notEqual(upAtStart, renumbered);
    assert.deepEqual(
      upAtStart.map((c) => c.id),
      ['c1', 'c2', 'c3', 'c4']
    );

    const downAtEnd = moveChapter(renumbered, 3, 1);
    assert.notEqual(downAtEnd, renumbered);
    assert.deepEqual(
      downAtEnd.map((c) => c.id),
      ['c1', 'c2', 'c3', 'c4']
    );

    // Move c2 ('Huấn dụ 12') up to index 0 -> custom code preserved, c1 moves to index 1 -> becomes 'II'
    const movedUp = moveChapter(renumbered, 1, -1);
    assert.deepEqual(
      movedUp.map((c) => [c.id, c.chapterNumber, c.chapterCode]),
      [
        ['c2', 1, 'Huấn dụ 12'],
        ['c1', 2, 'II'],
        ['c3', 3, 'III'],
        ['c4', 4, 'IV'],
      ]
    );
    // Input array was not mutated
    assert.equal(renumbered[0].id, 'c1');

    // createEmptyChapter
    const emptyCh = createEmptyChapter('book-1', 5);
    assert.ok(emptyCh.id.startsWith('book-1-ch-'));
    assert.equal(emptyCh.chapterNumber, 5);
    assert.equal(emptyCh.chapterCode, 'V');
    assert.equal(emptyCh.translations.vi?.title, '');
  });

  it('extractFootnoteMarkers extracts unique IDs and ignores markdown links [x](url)', () => {
    const content =
      'Văn bản tham khảo [1], trích lại [2], lặp lại [1], ghi chú chữ [a], liên kết [site](https://cmglobal.org) và [doc](https://vinhson.net) cùng [12ab].';
    assert.deepEqual(extractFootnoteMarkers(content), ['1', '2', 'a', '12ab']);
  });

  it('tokenizeInlineWithFootnotes tokenizes bold, italic (* and _), and footnotes while preserving markdown links and snake_case', () => {
    const input =
      'Hãy sống **đơn sơ**, *khiêm nhường* và _hiền hậu_[1]. Xem [link](https://example.com) mã COSTE_XI_32 [a].';
    const tokens = tokenizeInlineWithFootnotes(input);
    assert.deepEqual(tokens, [
      { type: 'text', value: 'Hãy sống ' },
      { type: 'bold', value: 'đơn sơ' },
      { type: 'text', value: ', ' },
      { type: 'italic', value: 'khiêm nhường' },
      { type: 'text', value: ' và ' },
      { type: 'italic', value: 'hiền hậu' },
      { type: 'footnote', value: '1' },
      {
        type: 'text',
        value: '. Xem [link](https://example.com) mã COSTE_XI_32 ',
      },
      { type: 'footnote', value: 'a' },
      { type: 'text', value: '.' },
    ]);
  });

  it('splitChapterBlocks separates quotes and paragraphs while preserving single line breaks', () => {
    const content = [
      'Đoạn một dòng 1\nĐoạn một dòng 2',
      '',
      '> Trích dẫn dòng 1\n> Trích dẫn dòng 2',
      '',
      'Đoạn cuối cùng.',
    ].join('\n');

    assert.deepEqual(splitChapterBlocks(content), [
      { type: 'paragraph', text: 'Đoạn một dòng 1\nĐoạn một dòng 2' },
      { type: 'quote', text: 'Trích dẫn dòng 1\nTrích dẫn dòng 2' },
      { type: 'paragraph', text: 'Đoạn cuối cùng.' },
    ]);
  });

  it('validateLibraryBookDraft catches blocking errors and reports non-blocking footnote warnings', () => {
    const invalidBook: LibraryBook = {
      id: 'b-bad',
      slug: 'b-bad',
      category: 'SPIRITUALITY',
      translations: {
        vi: { title: '   ', subtitle: '', authorDisplay: '', description: '' },
      },
      chapters: [],
    };
    const badRes = validateLibraryBookDraft(invalidBook);
    assert.equal(badRes.ok, false);
    assert.ok(badRes.errors.length >= 2);

    const dupFootnoteBook: LibraryBook = {
      id: 'b-dup',
      slug: 'b-dup',
      category: 'SPIRITUALITY',
      translations: {
        vi: { title: 'Sách hợp lệ', subtitle: '', authorDisplay: '', description: '' },
      },
      chapters: [
        {
          id: 'c1',
          chapterNumber: 1,
          chapterCode: 'I',
          translations: {
            vi: {
              title: 'Chương 1',
              contentMarkdown: 'Nội dung [1]',
              footnotes: [
                { id: '1', text: 'Ghi chú A' },
                { id: '1', text: 'Ghi chú trùng' },
              ],
            },
          },
        },
      ],
    };
    const dupRes = validateLibraryBookDraft(dupFootnoteBook);
    assert.equal(dupRes.ok, false);
    assert.ok(dupRes.errors.some((e) => e.includes('[1]')));

    const warningBook: LibraryBook = {
      id: 'b-warn',
      slug: 'b-warn',
      category: 'COSTE_CONFERENCES',
      translations: {
        vi: { title: 'Huấn dụ', subtitle: '', authorDisplay: '', description: '' },
      },
      chapters: [
        {
          id: 'c1',
          chapterNumber: 1,
          chapterCode: 'I',
          translations: {
            vi: {
              title: 'Mở đầu',
              contentMarkdown: 'Đoạn có dấu [1] và dấu thiếu [2].',
              footnotes: [
                { id: '1', text: 'Giải thích hợp lệ' },
                { id: '9', text: 'Chú thích không được dẫn' },
              ],
            },
          },
        },
      ],
    };
    const warnRes = validateLibraryBookDraft(warningBook);
    assert.equal(warnRes.ok, true);
    assert.equal(warnRes.errors.length, 0);
    assert.equal(warnRes.warnings.length, 2);
    assert.ok(warnRes.warnings.some((w) => w.includes('[2]')));
    assert.ok(warnRes.warnings.some((w) => w.includes('[9]')));
  });

  it('buildBookMetadataLine joins non-empty metadata cleanly', () => {
    assert.equal(
      buildBookMetadataLine(
        {
          authorDisplay: 'Thánh Vinh Sơn Phaolô',
          translator: 'Ban Dịch Thuật CM',
          publisher: 'NXB Tôn Giáo',
        },
        1924,
        'Dịch:'
      ),
      'Thánh Vinh Sơn Phaolô · Dịch: Ban Dịch Thuật CM · NXB Tôn Giáo · 1924'
    );
    assert.equal(
      buildBookMetadataLine(
        { authorDisplay: 'Saint Vincent', translator: '', publisher: '' },
        undefined
      ),
      'Saint Vincent'
    );
    assert.equal(
      buildBookMetadataLine({ translator: 'Fr. John' }, 2020),
      'Fr. John · 2020'
    );
  });

  it('audits AdminLibraryBooksEditor.tsx and HeritageLibraryView.tsx for local-only CMS writes, required testids, and 100% theme CSS variables', () => {
    const adminEditorSrc = fs.readFileSync(
      path.resolve(ROOT_DIR, 'src/components/admin/AdminLibraryBooksEditor.tsx'),
      'utf8'
    );
    const readerSrc = fs.readFileSync(
      path.resolve(ROOT_DIR, 'src/components/heritage/HeritageLibraryView.tsx'),
      'utf8'
    );

    // AdminLibraryBooksEditor required UI hooks and local-only constraint
    assert.ok(adminEditorSrc.includes('data-testid="admin-book-edit-btn"'));
    assert.ok(adminEditorSrc.includes('data-testid="admin-book-delete-btn"'));
    assert.ok(adminEditorSrc.includes('data-testid="admin-book-editor"'));
    assert.ok(adminEditorSrc.includes('data-testid="admin-book-chapters"'));
    assert.ok(adminEditorSrc.includes('data-testid="admin-add-chapter-btn"'));
    assert.ok(adminEditorSrc.includes('data-testid="admin-chapter-footnotes"'));
    assert.ok(adminEditorSrc.includes('data-testid="admin-book-save-btn"'));
    assert.ok(adminEditorSrc.includes('ChevronUp'));
    assert.ok(adminEditorSrc.includes('ChevronDown'));
    assert.ok(adminEditorSrc.includes('moveChapter'));
    assert.ok(adminEditorSrc.includes('updateCms('));
    assert.equal(
      adminEditorSrc.includes('publishCmsToCloud'),
      false,
      'AdminLibraryBooksEditor must NOT reference publishCmsToCloud'
    );
    assert.equal(
      adminEditorSrc.includes('publishChunkedCmsToFirestore'),
      false,
      'AdminLibraryBooksEditor must NOT reference publishChunkedCmsToFirestore'
    );

    // Reader required hooks & safety
    assert.ok(readerSrc.includes('LIBRARY_BOOK_CATEGORIES'));
    assert.ok(readerSrc.includes('data-testid="library-book-meta"'));
    assert.ok(readerSrc.includes('data-testid="library-toc"'));
    assert.ok(readerSrc.includes('data-testid="library-prev-chapter"'));
    assert.ok(readerSrc.includes('data-testid="library-next-chapter"'));
    assert.ok(readerSrc.includes('data-testid="library-footnote-ref"'));
    assert.ok(readerSrc.includes('data-testid="library-footnotes-list"'));
    assert.equal(
      readerSrc.includes('dangerouslySetInnerHTML'),
      false,
      'HeritageLibraryView must NOT use dangerouslySetInnerHTML'
    );
    assert.equal(
      readerSrc.includes('bg-stone-900'),
      false,
      'HeritageLibraryView must replace bg-stone-900 with var(--v-bg-secondary)'
    );

    // Zero hardcoded hex colors or Tailwind color classes in both files
    const forbiddenTwColor =
      /\b(?:bg|text|border|ring)-(?:red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone|white|black)(?:-\d{2,3})?\b/;
    const hexColorRe = /#[0-9a-fA-F]{3,8}\b/;

    assert.equal(
      hexColorRe.test(adminEditorSrc),
      false,
      'AdminLibraryBooksEditor must have 0 hardcoded hex colors'
    );
    assert.equal(
      forbiddenTwColor.test(adminEditorSrc),
      false,
      'AdminLibraryBooksEditor must have 0 Tailwind color classes'
    );
    assert.equal(
      hexColorRe.test(readerSrc),
      false,
      'HeritageLibraryView must have 0 hardcoded hex colors'
    );
    assert.equal(
      forbiddenTwColor.test(readerSrc),
      false,
      'HeritageLibraryView must have 0 Tailwind color classes'
    );
  });

  it('maintains 100% 5-language UI_LABELS key parity for all 11 new lib* keys', () => {
    const newKeys = [
      'libMetaAuthor',
      'libMetaTranslator',
      'libMetaPublisher',
      'libMetaYear',
      'libMetaCategory',
      'libMetaChapters',
      'libFootnotesHeading',
      'libFootnoteRefAria',
      'libPrevChapter',
      'libNextChapter',
      'libTocToggle',
    ] as const;

    const locales: SupportedLang[] = ['vi', 'en', 'fr', 'es', 'it'];
    const viKeys = Object.keys(UI_LABELS.vi).sort();

    for (const locale of locales) {
      assert.deepEqual(
        Object.keys(UI_LABELS[locale]).sort(),
        viKeys,
        `UI_LABELS.${locale} must match UI_LABELS.vi keys`
      );
      for (const key of newKeys) {
        const val = UI_LABELS[locale][key];
        assert.equal(typeof val, 'string', `${locale}.${key} must be string`);
        assert.ok(val.trim().length > 0, `${locale}.${key} must be non-empty`);
      }
      assert.ok(
        UI_LABELS[locale].libFootnoteRefAria.includes('{n}'),
        `${locale}.libFootnoteRefAria must include {n}`
      );
      assert.ok(
        UI_LABELS[locale].libTocToggle.includes('{n}'),
        `${locale}.libTocToggle must include {n}`
      );
    }
  });
});
