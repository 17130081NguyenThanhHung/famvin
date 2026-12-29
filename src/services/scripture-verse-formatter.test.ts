import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  extractLeadingReadingSummary,
  formatScriptureVerses,
  getLocalizedReadingLabel,
  isClosingReadingAcclamation,
  ScriptureReadingParagraphs,
  ScriptureVerseText,
  VERSE_SUP_CLASS_NAME,
} from './scripture-verse-formatter';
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
      html.includes(`<sup class="${VERSE_SUP_CLASS_NAME}">1,15</sup>`),
      'Expected exact superscript markup for 1,15'
    );
    assert.ok(
      html.includes(`<sup class="${VERSE_SUP_CLASS_NAME}">16</sup>`),
      'Expected exact superscript markup for 16'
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
    assert.ok(inlineHtml.includes(`<sup class="${VERSE_SUP_CLASS_NAME}">2:1</sup>`));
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
});
