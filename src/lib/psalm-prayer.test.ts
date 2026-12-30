import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  normalizeDisplayBlocks,
  enrichPsalmCanticleClosingBlocks,
} from './liturgy-block-format';
import {
  clearKpvBookEnMemoryCache,
  clearKpvBookMemoryCache,
  enrichEnglishHourItemsWithPsalmPrayers,
  loadEnPsalmPrayers,
  resolveEnglishKpvHourSections,
  resolveVerbatimPdfHourSections,
} from './kpv-book-loader';
import { UI_LABELS } from './i18n';
import { SingleBlockView } from '../components/liturgy/StructuredLiturgyRenderer';
import {
  blocksToEditorText,
  parseEditorTextToBlocks,
} from '../services/liturgical-smart-formatter';
import { resolveLiturgicalDay } from '../engine/precedence-engine';
import { buildInstantForLocalDateTime } from '../engine/timezone-clock';
import {
  INITIAL_CELEBRATIONS,
  INITIAL_OVERRIDES,
  INITIAL_RANKS,
} from '../data/liturgy-seed';
import {
  BRANCH_MIGRATION_SCHEMA_VERSION,
  DATA_SCHEMA_VERSION,
} from '../services/data-schema-version';
import type {
  HourSectionItem,
  LanguageCode,
  StructuredLiturgyBlock,
} from '../types/liturgy';

const EXPECTED_PSALM_17_PRAYER =
  'Turn our eyes to see the truth of your judgments, Lord, that, when our spirits are tried by fire, the anticipation of seeing you may make us rejoice in your justice.';

function installFsFetch(): { restore: () => void } {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const urlStr = typeof input === 'string' ? input : input.toString();
    const match = urlStr.match(/\/data\/(kpv-book(?:-en)?)\/(.+)$/);
    if (!match) {
      return new Response('Not found', { status: 404 });
    }
    const filePath = path.resolve(process.cwd(), 'public/data', match[1], match[2]);
    const raw = await fs.readFile(filePath, 'utf8');
    return new Response(raw, {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  }) as typeof fetch;

  return {
    restore: () => {
      globalThis.fetch = originalFetch;
      clearKpvBookMemoryCache();
      clearKpvBookEnMemoryCache();
    },
  };
}

function resolveDay(
  dateISO: string,
  timeHHMM = '12:00',
  languageCode: LanguageCode = 'en',
  branchCode = 'CM'
) {
  const instant = buildInstantForLocalDateTime(dateISO, timeHHMM, 'Asia/Ho_Chi_Minh');
  return resolveLiturgicalDay({
    instant,
    ianaTimezone: 'Asia/Ho_Chi_Minh',
    branchCode,
    ranks: INITIAL_RANKS,
    celebrations: INITIAL_CELEBRATIONS,
    branchOverrides: INITIAL_OVERRIDES,
    languageCode,
  });
}

test('1. Canonical 5-step psalm order (Opening Ant -> Verses -> Glory Be -> Psalm-prayer -> Closing Ant) & 5-language theme-safe rendering', () => {
  const inputBlocks: StructuredLiturgyBlock[] = [
    { type: 'antiphon', role: 'ALL', label: 'Ant. 1', text: 'The Lord is my shepherd.' },
    {
      type: 'verse',
      role: 'CHOIR_1',
      stanza: 1,
      lines: ['The Lord is my shepherd;', 'there is nothing I shall want.'],
    },
    {
      type: 'verse',
      role: 'CHOIR_2',
      stanza: 2,
      lines: ['Fresh and green are the pastures', 'where he gives me repose.'],
    },
    {
      type: 'doxology',
      role: 'ALL',
      lines: [
        'Glory to the Father, and to the Son, and to the Holy Spirit:',
        'as it was in the beginning, is now, and will be for ever. Amen.',
      ],
    },
    // Even if Closing Antiphon appears before PSALM_PRAYER in input, closeSinglePsalmUnit enforces canonical order
    { type: 'antiphon', role: 'ALL', label: 'Ant.', text: 'The Lord is my shepherd.' },
    {
      type: 'paragraph',
      label: 'PSALM_PRAYER',
      text: 'Lord Jesus Christ, Shepherd of your Church, lead your people along safe paths.',
    },
  ];

  const normalized = normalizeDisplayBlocks(inputBlocks, 'Psalmody · Psalm 23');
  const closed = enrichPsalmCanticleClosingBlocks(normalized, {
    sectionTitle: 'Psalmody · Psalm 23',
    sectionCitation: 'Psalm 23',
    lang: 'en',
  });

  const openAntIdx = closed.findIndex((b) => b.type === 'antiphon');
  const firstVerseIdx = closed.findIndex((b) => b.type === 'verse');
  const doxIdx = closed.findIndex((b) => b.type === 'doxology');
  const prayerIdx = closed.findIndex((b) => b.label === 'PSALM_PRAYER');
  const closingAntIdx = closed.length - 1;

  assert.equal(openAntIdx, 0, 'Step 1: Opening Antiphon must come first');
  assert.ok(firstVerseIdx > openAntIdx, 'Step 2: Psalm verses must follow Opening Antiphon');
  assert.ok(doxIdx > firstVerseIdx, 'Step 3: Doxology must follow Psalm verses');
  assert.ok(prayerIdx > doxIdx, 'Step 4: Psalm-prayer must appear AFTER Doxology');
  assert.equal(closed[closingAntIdx].type, 'antiphon', 'Step 5: Closing Antiphon must come last');
  assert.ok(closingAntIdx > prayerIdx, 'Step 5: Closing Antiphon must appear AFTER Psalm-prayer');

  // Verify 5-language UI_LABELS and CSS theme variable rendering via StructuredLiturgyRenderer
  const expectedLabels: Record<LanguageCode, string> = {
    vi: 'Lời nguyện sau Thánh Vịnh',
    en: 'Psalm-prayer',
    fr: 'Oraison psalmique',
    es: 'Oración sálmica',
    it: 'Orazione salmica',
  };

  for (const lang of ['vi', 'en', 'fr', 'es', 'it'] as LanguageCode[]) {
    assert.equal(UI_LABELS[lang].psalmPrayerLabel, expectedLabels[lang]);
    const closedForLang = enrichPsalmCanticleClosingBlocks(
      normalizeDisplayBlocks(
        [
          ...inputBlocks.filter((b) => b.label !== 'PSALM_PRAYER'),
          {
            type: 'paragraph',
            label: 'PSALM_PRAYER',
            text: 'Shepherd of your Church, lead us in peace.',
          },
        ],
        'Psalmody · Psalm 23'
      ),
      {
        sectionTitle: 'Psalmody · Psalm 23',
        sectionCitation: 'Psalm 23',
        lang,
      }
    );
    const html = renderToStaticMarkup(
      React.createElement(
        React.Fragment,
        null,
        ...closedForLang.map((block, idx) =>
          React.createElement(SingleBlockView, {
            key: idx,
            block,
            lang,
            showRubrics: true,
            readingLayout: 'CHOIR',
          })
        )
      )
    );
    assert.ok(
      html.includes(expectedLabels[lang]),
      `Rendered HTML for ${lang} must contain localized label "${expectedLabels[lang]}"`
    );
    assert.ok(
      html.includes('var(--v-rubric)'),
      `Rendered Psalm-prayer label for ${lang} must use CSS theme token --v-rubric`
    );
    assert.ok(
      html.includes('var(--v-text-primary)'),
      `Rendered Psalm-prayer body for ${lang} must use CSS theme token --v-text-primary`
    );
    assert.equal(
      /#8b1e1e|#8b1e24|#d32f2f|#a31c24|\btext-red-|\bborder-red-|\bbg-red-/i.test(html),
      false,
      `Rendered HTML for ${lang} must contain ZERO hardcoded red hex or Tailwind red classes`
    );
    // Verify order inside rendered HTML: Opening Ant -> Verses -> Doxology -> Psalm-prayer -> Closing Antiphon
    const prayerPos = html.indexOf('Shepherd of your Church, lead us in peace.');
    const lastAntPos = html.lastIndexOf('The Lord is my shepherd.');
    assert.ok(
      prayerPos > 0 && lastAntPos > prayerPos,
      `HTML order for ${lang}: Psalm-prayer must precede closing Antiphon`
    );
  }
});

test('2. Strict null/empty omission when psalmPrayer is empty or whitespace, and Vietnamese (vi) NEVER receives injected psalmPrayer', async () => {
  const emptyInputs: StructuredLiturgyBlock[] = [
    { type: 'antiphon', role: 'ALL', label: 'ĐC:', text: 'Chúa là mục tử chăn dắt tôi.' },
    {
      type: 'verse',
      role: 'CHOIR_1',
      stanza: 1,
      lines: ['Chúa là mục tử chăn dắt tôi,', 'tôi chẳng thiếu thốn gì.'],
    },
    { type: 'paragraph', label: 'PSALM_PRAYER', text: '   \n\t  ' },
    { type: 'paragraph', label: 'PSALM_PRAYER', text: '' },
  ];

  const normalized = normalizeDisplayBlocks(emptyInputs, 'Thánh vịnh 22');
  assert.equal(
    normalized.some((b) => b.label === 'PSALM_PRAYER'),
    false,
    'Empty/whitespace PSALM_PRAYER blocks must be stripped completely'
  );

  // SingleBlockView MUST strictly return null (empty string in SSR) for empty or whitespace PSALM_PRAYER
  for (const emptyText of ['', '   ', '\n\t  ', undefined]) {
    for (const lang of ['vi', 'en', 'fr', 'es', 'it'] as LanguageCode[]) {
      const renderedEmpty = renderToStaticMarkup(
        React.createElement(SingleBlockView, {
          block: {
            type: 'paragraph',
            label: 'PSALM_PRAYER',
            text: emptyText,
          },
          lang,
          showRubrics: true,
          readingLayout: 'CHOIR',
        })
      );
      assert.equal(
        renderedEmpty,
        '',
        `SingleBlockView must return null (0 markup) for empty PSALM_PRAYER on lang=${lang}`
      );
    }
  }

  // Also verify real Vietnamese KPV hour resolution never injects any psalmPrayer
  const { restore } = installFsFetch();
  try {
    const day = resolveDay('2026-12-30', '12:00', 'vi');
    const viSext = await resolveVerbatimPdfHourSections({
      resolvedDay: day,
      activeHour: 'MIDDAY_SEXT',
    });
    assert.ok(viSext && viSext.sections.length > 0, 'VI MIDDAY_SEXT must resolve');
    for (const sec of viSext.sections) {
      assert.equal(sec.psalmPrayer, undefined, `VI section "${sec.id}" must NOT have flat psalmPrayer`);
      assert.equal(sec.psalmPrayerByLang?.vi, undefined, `VI section "${sec.id}" must NOT have psalmPrayerByLang.vi`);
      const hasViPrayerBlock = (sec.blocksByLang?.vi ?? []).some((b) => b.label === 'PSALM_PRAYER');
      assert.equal(hasViPrayerBlock, false, `VI section "${sec.id}" must NOT contain any PSALM_PRAYER block`);
    }
  } finally {
    restore();
  }
});

test('3. Parser normalizes inline "Psalm Prayer: ..." (1 block) AND 2-block "Psalm-prayer" + paragraph/verse, plus editor round-trip', () => {
  // Case A: Inline rubric (120 blocks in season-advent-christmas.json)
  const inlineBlocks: StructuredLiturgyBlock[] = [
    {
      type: 'rubric',
      text: 'Psalm Prayer: Lord God, you gave the peoples of the world\nto your beloved Son as his inheritance.',
    },
  ];
  const normInline = normalizeDisplayBlocks(inlineBlocks, 'Psalmody · Psalm 2');
  assert.equal(normInline.length, 1);
  assert.equal(normInline[0].type, 'paragraph');
  assert.equal(normInline[0].label, 'PSALM_PRAYER');
  assert.equal(
    normInline[0].text,
    'Lord God, you gave the peoples of the world to your beloved Son as his inheritance.'
  );

  // Case B: 2-block rubric + paragraph
  const twoBlockParagraph: StructuredLiturgyBlock[] = [
    { type: 'rubric', text: 'Psalm-prayer' },
    {
      type: 'paragraph',
      text: 'Lord Jesus, uphold those who hope in you and give us your counsel.',
    },
  ];
  const normTwoPara = normalizeDisplayBlocks(twoBlockParagraph, 'Psalmody · Psalm 16');
  assert.equal(normTwoPara.length, 1);
  assert.equal(normTwoPara[0].type, 'paragraph');
  assert.equal(normTwoPara[0].label, 'PSALM_PRAYER');
  assert.equal(
    normTwoPara[0].text,
    'Lord Jesus, uphold those who hope in you and give us your counsel.'
  );

  // Case C: 2-block rubric + verse (18 blocks in psalter-w1..3.json)
  const twoBlockVerse: StructuredLiturgyBlock[] = [
    { type: 'rubric', text: 'Psalm-prayer:' },
    {
      type: 'verse',
      role: 'ALL',
      lines: [
        'Father, you protect and strengthen those who hope in you;',
        'grant that we may see your goodness in the land of the living.',
      ],
    },
  ];
  const normTwoVerse = normalizeDisplayBlocks(twoBlockVerse, 'Psalmody · Psalm 27');
  assert.equal(normTwoVerse.length, 1);
  assert.equal(normTwoVerse[0].type, 'paragraph');
  assert.equal(normTwoVerse[0].label, 'PSALM_PRAYER');
  assert.equal(
    normTwoVerse[0].text,
    'Father, you protect and strengthen those who hope in you; grant that we may see your goodness in the land of the living.'
  );

  // Case D: Orphan empty Psalm-prayer rubric heading -> dropped
  const orphanRubric: StructuredLiturgyBlock[] = [{ type: 'rubric', text: 'Psalm-prayer' }];
  assert.equal(normalizeDisplayBlocks(orphanRubric, 'Psalmody · Psalm 8').length, 0);

  // Case E: Editor text round-trip (blocksToEditorText -> parseEditorTextToBlocks)
  const editorText = blocksToEditorText(normTwoPara);
  assert.match(editorText, /^Psalm-prayer:\s+Lord Jesus/);
  const reparsed = parseEditorTextToBlocks(editorText);
  assert.equal(reparsed.length, 1);
  assert.equal(reparsed[0].type, 'paragraph');
  assert.equal(reparsed[0].label, 'PSALM_PRAYER');
  assert.equal(reparsed[0].text, normTwoPara[0].text);
});

test('4. Divided psalm rule (Part I none, final part gets prayer), Psalm 119 strophe lookup, and 2026-12-30 EN MIDDAY_SEXT Psalm 17 verification', async () => {
  const { restore } = installFsFetch();
  try {
    const byPsalm = await loadEnPsalmPrayers();
    assert.equal(Object.keys(byPsalm).length, 107, 'psalm-prayers-en.json must contain 107 prayers');
    assert.equal(byPsalm['17'], EXPECTED_PSALM_17_PRAYER);

    // Synthetic divided 3-part Psalm (Psalm 22: Part I -> Part II -> Part III) + Psalm 119 strophes
    const syntheticItems: HourSectionItem[] = [
      {
        id: 'p119-nun',
        titleByLang: { en: 'Psalmody · Psalm 119' },
        citation: 'Psalm 119',
        blocksByLang: {
          en: [
            { type: 'rubric', label: 'PSALM_HEADER', psalmTitle: 'XIV (Nun)' },
            { type: 'verse', role: 'ALL', lines: ['Your word is a lamp for my steps.'] },
          ],
        },
      },
      {
        id: 'p119-beth',
        titleByLang: { en: 'Psalmody · Psalm 119' },
        citation: 'Psalm 119',
        blocksByLang: {
          en: [
            { type: 'rubric', label: 'PSALM_HEADER', psalmTitle: 'II (Beth)' },
            { type: 'verse', role: 'ALL', lines: ['How shall the young remain sinless?'] },
          ],
        },
      },
      {
        id: 'p22-1',
        titleByLang: { en: 'Psalmody · Psalm 22' },
        citation: 'Psalm 22',
        blocksByLang: {
          en: [
            { type: 'rubric', label: 'I', text: 'Part I' },
            { type: 'verse', role: 'ALL', lines: ['My God, my God, why have you forsaken me?'] },
          ],
        },
      },
      {
        id: 'p22-2',
        titleByLang: { en: 'Psalmody' },
        blocksByLang: {
          en: [
            { type: 'rubric', label: 'II', text: 'Part II' },
            { type: 'verse', role: 'ALL', lines: ['Many bulls have surrounded me.'] },
          ],
        },
      },
      {
        id: 'p22-3',
        titleByLang: { en: 'Psalmody' },
        blocksByLang: {
          en: [
            { type: 'rubric', label: 'III', text: 'Part III' },
            { type: 'verse', role: 'ALL', lines: ['I will tell of your name to my brethren.'] },
          ],
        },
      },
    ];

    const enriched = enrichEnglishHourItemsWithPsalmPrayers(syntheticItems, byPsalm);
    assert.equal(enriched[0].psalmPrayer, byPsalm['119:105-112'], 'Psalm 119 XIV (Nun) must map to 119:105-112');
    assert.equal(enriched[1].psalmPrayer, undefined, 'Psalm 119 II (Beth) is absent in byPsalm -> must NOT guess');
    assert.equal(enriched[2].psalmPrayer, undefined, 'Divided Psalm 22 Part I must NOT have Psalm-prayer');
    assert.equal(enriched[3].psalmPrayer, undefined, 'Divided Psalm 22 Part II (non-final) must NOT have Psalm-prayer');
    assert.equal(enriched[4].psalmPrayer, byPsalm['22'], 'Divided Psalm 22 Part III (final) MUST receive Psalm 22 prayer');

    // Special Integration Check: 2026-12-30 EN MIDDAY_SEXT
    const dec30 = resolveDay('2026-12-30', '12:00');
    const enSext = await resolveEnglishKpvHourSections({
      resolvedDay: dec30,
      activeHour: 'MIDDAY_SEXT',
      languageCode: 'en',
    });
    assert.ok(enSext && enSext.sections.length > 0, '2026-12-30 EN MIDDAY_SEXT must resolve');

    const ps17Part1Idx = enSext.sections.findIndex((s) =>
      /\bPsalm\s+17\b/i.test(s.titleByLang?.en ?? '')
    );
    assert.ok(ps17Part1Idx >= 0, '2026-12-30 EN MIDDAY_SEXT must contain Psalm 17 Part I');

    const ps17Part1 = enSext.sections[ps17Part1Idx];
    const ps17Part2 = enSext.sections[ps17Part1Idx + 1];
    assert.ok(ps17Part2, '2026-12-30 EN MIDDAY_SEXT must contain Psalm 17 Part II immediately after Part I');

    // Part I MUST NOT have a Psalm-prayer
    assert.equal(ps17Part1.psalmPrayer, undefined, 'Psalm 17 Part I must NOT have psalmPrayer');
    assert.equal(
      (ps17Part1.blocksByLang?.en ?? []).some((b) => b.label === 'PSALM_PRAYER'),
      false,
      'Psalm 17 Part I blocks must NOT contain PSALM_PRAYER'
    );

    // Part II MUST receive exact Psalm 17 prayer
    assert.equal(ps17Part2.psalmPrayer, EXPECTED_PSALM_17_PRAYER);
    assert.equal(ps17Part2.psalmPrayerByLang?.en, EXPECTED_PSALM_17_PRAYER);

    // Verify rendered display block order on Psalm 17 Part II:
    // Verses -> Glory to the Father... -> PSALM_PRAYER -> Closing Ant. Mary treasured...
    const normalizedPart2 = normalizeDisplayBlocks(
      ps17Part2.blocksByLang?.en ?? [],
      ps17Part2.titleByLang?.en
    );
    const closedPart2 = enrichPsalmCanticleClosingBlocks(normalizedPart2, {
      sectionTitle: ps17Part2.titleByLang?.en,
      sectionCitation: ps17Part2.citation,
      lang: 'en',
    });

    const doxIdx = closedPart2.findIndex((b) => b.type === 'doxology');
    const prayerIdx = closedPart2.findIndex((b) => b.label === 'PSALM_PRAYER');
    const closingAntIdx = closedPart2.findIndex(
      (b) => b.type === 'antiphon' && /Mary treasured/i.test(b.text ?? '')
    );

    assert.ok(doxIdx >= 0, 'Psalm 17 Part II must have Glory to the Father doxology');
    assert.ok(prayerIdx > doxIdx, 'Psalm 17 Part II Psalm-prayer must appear AFTER Glory to the Father');
    assert.ok(
      closingAntIdx > prayerIdx,
      'Psalm 17 Part II Closing Antiphon ("Mary treasured...") must appear AFTER Psalm-prayer'
    );
    assert.equal(closedPart2[prayerIdx].text, EXPECTED_PSALM_17_PRAYER);
  } finally {
    restore();
  }
});

test('5. Schema version safety constraints remain untouched', () => {
  assert.equal(DATA_SCHEMA_VERSION, '2026.12.28.1');
  assert.equal(BRANCH_MIGRATION_SCHEMA_VERSION, '2026.12.17.1');
});
