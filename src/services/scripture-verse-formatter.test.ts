import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  extractLeadingReadingSummary,
  formatPoeticLineVerses,
  formatScriptureVerses,
  getLocalizedReadingLabel,
  isClosingReadingAcclamation,
  PoeticVerseLine,
  ScriptureReadingParagraphs,
  ScriptureVerseText,
  VERSE_SUP_CLASS_NAME,
} from './scripture-verse-formatter';
import { StructuredLiturgyRenderer } from '../components/liturgy/StructuredLiturgyRenderer';
import { buildOorReadingsSections, type OorDayReadingsEntry } from '../lib/kpv-book-loader';
import { UI_LABELS } from '../lib/i18n';

const VI_OOR_PATH = path.resolve(process.cwd(), 'public/data/kpv-book/oor-readings-vi.json');
const EN_OOR_PATH = path.resolve(process.cwd(), 'public/data/kpv-book-en/oor-readings-en.json');

interface OorJsonFile {
  byDate?: Record<string, OorDayReadingsEntry>;
  byKey?: Record<string, OorDayReadingsEntry>;
}

const viOorData: OorJsonFile = JSON.parse(fs.readFileSync(VI_OOR_PATH, 'utf8'));
const enOorData: OorJsonFile = JSON.parse(fs.readFileSync(EN_OOR_PATH, 'utf8'));

function collectVerseValues(paragraphs: string[]): string[] {
  return formatScriptureVerses(paragraphs)
    .flat()
    .filter((tok) => tok.type === 'verse')
    .map((tok) => tok.value);
}

describe('scripture-verse-formatter', () => {
  it('formats Cl 1,15 - 2,3 (2026-12-30) with multi-paragraph chapter/verse tracking and extracts leading summary above source', () => {
    const entry = viOorData.byDate?.['2026-12-30'];
    assert.ok(entry?.reading1, 'Expected 2026-12-30 OOR Reading I in oor-readings-vi.json');
    assert.equal(entry.reading1.citation, 'Cl 1,15 - 2,3');

    const { summary, bodyParagraphs } = extractLeadingReadingSummary(entry.reading1.paragraphs);
    assert.ok(summary, 'Expected thematic summary extracted from paragraphs[0]');
    assert.match(summary, /Chủ Tể vũ trụ/i);
    assert.ok(bodyParagraphs[0].startsWith('1,15 '), 'Expected bodyParagraphs[0] to start with 1,15');

    const verses = collectVerseValues(bodyParagraphs);
    assert.deepEqual(verses, [
      '1,15',
      '16',
      '17',
      '18',
      '19',
      '20',
      '21',
      '22',
      '23',
      '24',
      '25',
      '26',
      '27',
      '28',
      '29',
      '2,1',
      '2',
      '3',
    ]);

    // Verify 4-part block order from buildOorReadingsSections:
    // READING_HEADING -> READING_SUMMARY (ABOVE source) -> READING_SOURCE -> body paragraphs
    const sections = buildOorReadingsSections(entry, 'test-dec30');
    const r1 = sections.find((s) => s.id === 'test-dec30-reading-1');
    assert.ok(r1, 'Expected Reading I section');
    assert.equal(r1.blocks[0].type, 'rubric');
    assert.equal(r1.blocks[0].label, 'READING_HEADING');
    assert.equal(r1.blocks[1].type, 'rubric');
    assert.equal(r1.blocks[1].label, 'READING_SUMMARY');
    assert.equal(r1.blocks[1].text, summary);
    assert.equal(r1.blocks[2].type, 'rubric');
    assert.equal(r1.blocks[2].label, 'READING_SOURCE');
    assert.match(r1.blocks[2].text ?? '', /Trích thư của thánh Phao-lô/i);
    assert.equal(r1.blocks[3].type, 'paragraph');
    assert.ok((r1.blocks[3].text ?? '').startsWith('1,15 '));
  });

  it('formats Cl 1,1-14 (2026-12-29) including comma-preceded verse ", 2 kính..." and capitalized "13 Người..."', () => {
    const entry = viOorData.byDate?.['2026-12-29'];
    assert.ok(entry?.reading1, 'Expected 2026-12-29 OOR Reading I in oor-readings-vi.json');
    assert.equal(entry.reading1.citation, 'Cl 1,1-14');

    const { summary, bodyParagraphs } = extractLeadingReadingSummary(entry.reading1.paragraphs);
    assert.ok(summary, 'Expected thematic summary extracted from paragraphs[0]');
    assert.ok(bodyParagraphs[0].startsWith('1 '), 'Expected bodyParagraphs[0] to start with verse 1');

    const verses = collectVerseValues(bodyParagraphs);
    assert.deepEqual(verses, [
      '1',
      '2',
      '3',
      '4',
      '5',
      '6',
      '7',
      '8',
      '9',
      '10',
      '11',
      '12',
      '13',
      '14',
    ]);

    const sections = buildOorReadingsSections(entry, 'test-dec29');
    const r1 = sections.find((s) => s.id === 'test-dec29-reading-1');
    assert.ok(r1);
    const summaryIdx = r1.blocks.findIndex((b) => b.label === 'READING_SUMMARY');
    const sourceIdx = r1.blocks.findIndex((b) => b.label === 'READING_SOURCE');
    assert.ok(summaryIdx > 0 && sourceIdx > summaryIdx, 'READING_SUMMARY must appear ABOVE READING_SOURCE');
  });

  it('formats Xh 1,8-16.22 (2026-12-28) without false summary extraction and handles paragraph-start jump ^22', () => {
    const entry = viOorData.byDate?.['2026-12-28'];
    assert.ok(entry?.reading1, 'Expected 2026-12-28 OOR Reading I in oor-readings-vi.json');
    assert.equal(entry.reading1.citation, 'Xh 1,8-16.22');

    const { summary, bodyParagraphs } = extractLeadingReadingSummary(entry.reading1.paragraphs);
    assert.equal(summary, null, 'Xh 1,8-16.22 starts directly with verse 8 and has no leading summary');

    const verses = collectVerseValues(bodyParagraphs);
    assert.deepEqual(verses, ['8', '9', '10', '11', '12', '13', '14', '15', '16', '22']);
  });

  it('formats English colon notation (1:15 / 2:1) and sequential verses cleanly', () => {
    const enPassage = [
      '1:15 He is the image of the invisible God, the firstborn of all creation. 16 For in him were created all things in heaven and on earth. 17 He is before all things, and in him all things hold together.',
      '2:1 For I want you to know how great a struggle I am having for you, 2 that their hearts may be encouraged as they are brought together in love, 3 in whom are hidden all the treasures of wisdom and knowledge.',
      'The word of the Lord.',
    ];

    const verses = collectVerseValues(enPassage);
    assert.deepEqual(verses, ['1:15', '16', '17', '2:1', '2', '3']);

    // Verify closing acclamation is never tokenized for verses and is detected accurately
    const tokenized = formatScriptureVerses(enPassage);
    assert.deepEqual(tokenized[2], [{ type: 'text', value: 'The word of the Lord.' }]);
    assert.equal(isClosingReadingAcclamation('The word of the Lord.'), true);
    assert.equal(isClosingReadingAcclamation('Đó là Lời Chúa.'), true);
    assert.equal(isClosingReadingAcclamation('Parole du Seigneur.'), true);
    assert.equal(isClosingReadingAcclamation('Palabra de Dios.'), true);
    assert.equal(isClosingReadingAcclamation('Parola di Dio.'), true);
  });

  it('enforces anti-false-positive guards for quantities, years, citations, and >176 numbers', () => {
    const guardedScripture = [
      '1 Khi ấy, Đức Giê-su gọi 12 tông đồ lại và sai các ông đi. 2 Người ăn chay 40 ngày và 40 đêm trong hoang địa.',
      '3 Trong năm 2026 hay khoảng 1000 năm trước, ông đã chối Thầy 3 lần trước khi gà gáy. 4 Hãy xem chương 5 và câu 12 để hiểu thêm, với 50% lòng tin.',
    ];

    const verses = collectVerseValues(guardedScripture);
    assert.deepEqual(verses, ['1', '2', '3', '4']);

    const guardedEnglish = [
      '1 Jesus called the 12 apostles together and sent them out. 2 He fasted for 40 days and 40 nights in the desert.',
      '3 In the year 2026, Peter denied him 3 times before the cock crowed, after feeding 5000 people with 5 loaves and 2 fish.',
    ];
    assert.deepEqual(collectVerseValues(guardedEnglish), ['1', '2', '3']);

    const guardedMultilingualProse = [
      'En el año 2026, durante 40 días, lo repitió 3 veces ante 12 apóstoles.',
      'En l’an 2026, pendant 40 jours et 3 fois, il parla.',
      'Nell’anno 2026, per 40 giorni e 3 volte, egli predicò.',
    ];
    assert.deepEqual(collectVerseValues(guardedMultilingualProse), []);
  });

  it('returns plain text verbatim with 0 verse tokens for ALL unnumbered Patristic Reading II entries', () => {
    const viEntries = Object.entries(viOorData.byDate ?? {});
    assert.ok(viEntries.length >= 20, 'Expected full VI OOR dataset');
    for (const [dateKey, entry] of viEntries) {
      const r2 = entry.reading2;
      if (!r2?.paragraphs?.length) continue;
      const result = formatScriptureVerses(r2.paragraphs);
      const verseTokens = result.flat().filter((tok) => tok.type === 'verse');
      assert.equal(
        verseTokens.length,
        0,
        `Expected 0 verse tokens in Patristic Reading II for ${dateKey}, got ${verseTokens.map((t) => t.value).join(', ')}`
      );
      r2.paragraphs.forEach((p, idx) => {
        assert.deepEqual(result[idx], [{ type: 'text', value: p }]);
      });
    }

    const enEntries = Object.entries(enOorData.byKey ?? {});
    for (const [key, entry] of enEntries) {
      const r2 = entry.reading2;
      if (!r2?.paragraphs?.length) continue;
      const verseTokens = collectVerseValues(r2.paragraphs);
      assert.equal(
        verseTokens.length,
        0,
        `Expected 0 verse tokens in EN Patristic Reading II for ${key}`
      );
    }
  });

  it('renders React <ScriptureVerseText /> and <ScriptureReadingParagraphs /> safely with exact <sup> classes and closing acclamation highlight', () => {
    const html = renderToStaticMarkup(
      React.createElement(ScriptureReadingParagraphs, {
        paragraphs: [
          '1,15 Thánh Tử là hình ảnh Thiên Chúa vô hình, 16 vì trong Người, muôn vật được tạo thành.',
          'Đó là Lời Chúa.',
        ],
      })
    );

    assert.ok(
      html.includes(`<span class="whitespace-nowrap"><sup data-scripture-verse="true" class="${VERSE_SUP_CLASS_NAME}">1,15</sup>Thánh</span>`),
      'Expected exact superscript + whitespace-nowrap word pairing markup for 1,15'
    );
    assert.ok(
      html.includes(`<span class="whitespace-nowrap"><sup data-scripture-verse="true" class="${VERSE_SUP_CLASS_NAME}">16</sup>vì</span>`),
      'Expected exact superscript + whitespace-nowrap word pairing markup for 16'
    );
    assert.ok(
      html.includes('data-liturgy-block="reading-acclamation"'),
      'Expected closing acclamation block to retain rubric styling'
    );

    const inlineHtml = renderToStaticMarkup(
      React.createElement(ScriptureVerseText, {
        text: '2:1 For I want you to know.',
      })
    );
    assert.ok(
      inlineHtml.includes(`<span class="whitespace-nowrap"><sup data-scripture-verse="true" class="${VERSE_SUP_CLASS_NAME}">2:1</sup>For</span>`),
      'Expected ScriptureVerseText to pair 2:1 with following word inside whitespace-nowrap'
    );
  });

  it('maintains 100% UI_LABELS key parity and localized reading labels across all 5 languages (vi | en | fr | es | it)', () => {
    const langs = ['vi', 'en', 'fr', 'es', 'it'] as const;
    const baseKeys = Object.keys(UI_LABELS.vi).sort();
    for (const lang of langs) {
      assert.deepEqual(
        Object.keys(UI_LABELS[lang]).sort(),
        baseKeys,
        `UI_LABELS.${lang} must have 100% key parity with UI_LABELS.vi`
      );
    }

    assert.equal(getLocalizedReadingLabel('Bài đọc I', 'vi'), 'BÀI ĐỌC I');
    assert.equal(getLocalizedReadingLabel('Bài đọc I', 'en'), 'READING I');
    assert.equal(getLocalizedReadingLabel('Bài đọc I', 'fr'), 'PREMIÈRE LECTURE');
    assert.equal(getLocalizedReadingLabel('Bài đọc I', 'es'), 'PRIMERA LECTURA');
    assert.equal(getLocalizedReadingLabel('Bài đọc I', 'it'), 'PRIMA LETTURA');

    assert.equal(getLocalizedReadingLabel('Bài đọc II', 'vi'), 'BÀI ĐỌC II');
    assert.equal(getLocalizedReadingLabel('Bài đọc II', 'en'), 'READING II');
    assert.equal(getLocalizedReadingLabel('Bài đọc II', 'fr'), 'SECONDE LECTURE');
    assert.equal(getLocalizedReadingLabel('Bài đọc II', 'es'), 'SEGUNDA LECTURA');
    assert.equal(getLocalizedReadingLabel('Bài đọc II', 'it'), 'SECONDA LETTURA');

    assert.equal(getLocalizedReadingLabel('Tin Mừng', 'vi', { partType: 'GOSPEL' }), 'TIN MỪNG');
    assert.equal(getLocalizedReadingLabel('Gospel', 'en', { partType: 'GOSPEL' }), 'GOSPEL');
    assert.equal(getLocalizedReadingLabel('Tin Mừng', 'fr', { partType: 'GOSPEL' }), 'ÉVANGILE');
    assert.equal(getLocalizedReadingLabel('Tin Mừng', 'es', { partType: 'GOSPEL' }), 'EVANGELIO');
    assert.equal(getLocalizedReadingLabel('Tin Mừng', 'it', { partType: 'GOSPEL' }), 'VANGELO');

    assert.equal(getLocalizedReadingLabel('Lời Chúa', 'vi'), 'LỜI CHÚA');
    assert.equal(getLocalizedReadingLabel('Lời Chúa', 'en'), 'SHORT READING');
    assert.equal(getLocalizedReadingLabel('Lời Chúa', 'fr'), 'PAROLE DE DIEU');
    assert.equal(getLocalizedReadingLabel('Lời Chúa', 'es'), 'LECTURA BREVE');
    assert.equal(getLocalizedReadingLabel('Lời Chúa', 'it'), 'LETTURA BREVE');
  });

  it('formatPoeticLineVerses converts 1- and 2-letter subdivisions cleanly without breaking dates, units, ordinals, or sticking to letters', () => {
    const cases: { line: string; expectedVerses: string[] }[] = [
      { line: '1 Hát lên mừng Chúa một bài ca mới,', expectedVerses: ['1'] },
      { line: '2 Chúc tụng danh Người đi, * 3 Loan truyền ơn cứu độ.', expectedVerses: ['2', '3'] },
      { line: '8a hãy dâng lên Chúa vinh quang xứng danh Người,', expectedVerses: ['8a'] },
      { line: '8b Hãy bưng lễ vật mà vào khuôn viên đền thánh.', expectedVerses: ['8b'] },
      { line: '12a Trời hãy vui lên, 12b Hỡi cây cối trong rừng hãy reo mừng.', expectedVerses: ['12a', '12b'] },
      { line: '3bc Xin Ngài thương đoái nhìn dân riêng của Ngài,', expectedVerses: ['3bc'] },
      { line: '4ab For the Lord is great and highly to be praised.', expectedVerses: ['4ab'] },
      { line: '3cd Laudate Dominum omnes gentes.', expectedVerses: ['3cd'] },
      { line: '16bc Vì Chúa ngự đến xét xử địa cầu.', expectedVerses: ['16bc'] },
      { line: '7 Ascribe to the LORD, you families of nations, 8a ascribe to the LORD glory and strength.', expectedVerses: ['7', '8a'] },
      { line: '10 Tell among the nations: the LORD is king. 13 For he comes to rule the earth.', expectedVerses: ['10', '13'] },
      { line: '8aHãy dâng lên Chúa, 12bHỡi cây cối trong rừng.', expectedVerses: ['8a', '12b'] },
      { line: '3bcXin Ngài thương xót, 16bcVì Chúa rất nhân từ.', expectedVerses: ['3bc', '16bc'] },
    ];

    for (const { line, expectedVerses } of cases) {
      const tokens = formatPoeticLineVerses(line);
      const verses = tokens.filter((t) => t.type === 'verse').map((t) => t.value);
      assert.deepEqual(verses, expectedVerses, `Expected verses ${JSON.stringify(expectedVerses)} for "${line}"`);
    }

    // Anti-false-positive guards: dates, units, ordinals, ranges, decimals, >176
    const guardedLines = [
      'Trong năm 2026, ngày 15 tháng 8, cộng đoàn tạ ơn.',
      'Chúa gọi 12 tông đồ và ăn chay 40 ngày 40 đêm với 50% lòng tin.',
      'On the 1st Sunday, 2nd Reading, 3rd Hour, and 4th Week of Advent.',
      'He walked 10-12 miles and measured 3.5 cubits after 200 years.',
    ];
    for (const guarded of guardedLines) {
      const verses = formatPoeticLineVerses(guarded).filter((t) => t.type === 'verse');
      assert.equal(verses.length, 0, `Expected 0 false-positive verses for "${guarded}", got ${JSON.stringify(verses)}`);
    }

    // PoeticVerseLine pairs <sup> + immediately following word in whitespace-nowrap with mr-[0.22em]
    const poeticHtml = renderToStaticMarkup(
      React.createElement(PoeticVerseLine, {
        text: '8a hãy dâng lên Chúa, 16bc Vì Chúa nhân từ.',
      })
    );
    assert.ok(VERSE_SUP_CLASS_NAME.includes('mr-[0.22em]'));
    assert.ok(VERSE_SUP_CLASS_NAME.includes('text-[var(--v-rubric-soft)]'));
    assert.ok(
      poeticHtml.includes(`<span class="whitespace-nowrap"><sup data-scripture-verse="true" class="${VERSE_SUP_CLASS_NAME}">8a</sup>hãy</span>`),
      'Expected 8a paired with "hãy" inside whitespace-nowrap'
    );
    assert.ok(
      poeticHtml.includes(`<span class="whitespace-nowrap"><sup data-scripture-verse="true" class="${VERSE_SUP_CLASS_NAME}">16bc</sup>Vì</span>`),
      'Expected 16bc paired with "Vì" inside whitespace-nowrap'
    );
  });

  it('StructuredLiturgyRenderer renders RESPONSORIAL_PSALM with <sup> + var(--v-rubric-soft) + text-left + separate <p> per line, and prose readings with universal text-justify and 0 hardcoded red colors', () => {
    // 1. RESPONSORIAL_PSALM stored as multi-line stanza in block.text + Mass Antiphon
    const psalmHtml = renderToStaticMarkup(
      React.createElement(StructuredLiturgyRenderer, {
        primaryBlocks: [
          {
            type: 'verse',
            text: '1 Hát lên mừng Chúa một bài ca mới, *\n2 chúc tụng danh Người đi.\n8a hãy dâng lên Chúa vinh quang, †\n12b Hỡi cây cối trong rừng hãy reo mừng.\n16bc Vì Chúa ngự đến xét xử địa cầu.',
          },
          {
            type: 'antiphon',
            label: 'ĐC:',
            text: '7 Ascribe to the LORD glory and strength.',
          },
        ],
        sectionTitle: 'Đáp Ca',
        isReadingSection: false,
        enablePsalmodyClosure: false,
        enableVerseSuperscript: true,
        overrideLang: 'vi',
        overrideShowRubrics: true,
        overrideReadingLayout: 'CHOIR',
      })
    );

    // Separate <p> per poetic line inside the stanza, all text-left (never text-justify)
    const stanzaPMatches = psalmHtml.match(/<p class="m-0 leading-\[var\(--v-reader-lh\)\] text-left">/g) ?? [];
    assert.equal(stanzaPMatches.length, 5, 'Expected 5 separate text-left <p> lines for multi-line Responsorial Psalm block.text');
    assert.equal(psalmHtml.includes('text-justify'), false, 'Responsorial Psalm & Antiphon must never use text-justify');

    // Synchronized <sup data-scripture-verse="true"> with var(--v-rubric-soft) on verses AND antiphon
    for (const v of ['1', '2', '8a', '12b', '16bc', '7']) {
      assert.ok(
        psalmHtml.includes(`<sup data-scripture-verse="true" class="${VERSE_SUP_CLASS_NAME}">${v}</sup>`),
        `Expected synchronized <sup> for verse "${v}" in Responsorial Psalm / Antiphon`
      );
    }
    assert.ok(psalmHtml.includes('var(--v-rubric-soft)'), 'Verse superscripts must use var(--v-rubric-soft)');
    assert.ok(psalmHtml.includes('data-liturgy-pause-marker="true"'), 'Liturgical pause markers (* / †) must remain intact');

    // 2. Prose readings (FIRST_READING, SECOND_READING, GOSPEL, Short Reading) across all 5 languages use universal text-justify (no md:text-justify)
    const readingCases = [
      { title: 'Bài đọc I', lang: 'vi', text: '1,15 Thánh Tử là hình ảnh Thiên Chúa vô hình.' },
      { title: 'Second Reading', lang: 'en', text: '1:15 He is the image of the invisible God.' },
      { title: 'Évangile', lang: 'fr', text: '1 Au commencement était le Verbe.' },
      { title: 'Lectura breve', lang: 'es', text: '1 Hermanos, manténganse firmes en la fe.' },
      { title: 'Lettura breve', lang: 'it', text: '1 Fratelli, siate saldi nella fede.' },
    ];

    const forbiddenColorRe = /#8b1e1e|#8b1e24|#d32f2f|#a31c24|\b(?:text|border|bg)-red-\d{2,3}\b/i;
    assert.equal(forbiddenColorRe.test(psalmHtml), false, 'Responsorial Psalm HTML must have 0 hardcoded red colors');

    for (const rc of readingCases) {
      const readingHtml = renderToStaticMarkup(
        React.createElement(StructuredLiturgyRenderer, {
          primaryBlocks: [{ type: 'paragraph', text: rc.text }],
          sectionTitle: rc.title,
          isReadingSection: true,
          overrideLang: rc.lang,
          overrideShowRubrics: true,
          overrideReadingLayout: 'CHOIR',
        })
      );
      assert.ok(
        /(?<!md:)text-justify\b/.test(readingHtml),
        `Expected bare text-justify on prose reading "${rc.title}" (${rc.lang})`
      );
      assert.equal(
        readingHtml.includes('md:text-justify'),
        false,
        `Prose reading "${rc.title}" (${rc.lang}) must NOT restrict text-justify with md: prefix`
      );
      assert.equal(
        forbiddenColorRe.test(readingHtml),
        false,
        `Prose reading "${rc.title}" (${rc.lang}) must have 0 hardcoded red colors`
      );
    }
  });
});
