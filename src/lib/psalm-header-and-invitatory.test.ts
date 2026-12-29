import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import type { HourSectionItem, StructuredLiturgyBlock } from '../types/liturgy';
import {
  enrichPsalmCanticleClosingBlocks,
  normalizeDisplayBlocks,
  parsePsalmMetadataLines,
  resolveClosingAntiphonForSection,
} from './liturgy-block-format';
import {
  INVITATORY_PSALM_ORDER,
  INVITATORY_PSALMS,
  applyFirstHourOfDayToHourItems,
  type InvitatoryPsalmId,
} from '../data/invitatory-psalms';
import { pickLocalized } from './i18n';
import {
  PsalmMetadataHeaderView,
  SingleBlockView,
} from '../components/liturgy/StructuredLiturgyRenderer';

const ALL_FIVE_LANGS = ['vi', 'en', 'fr', 'es', 'it'] as const;

const EXPECTED_DOXOLOGY_PREFIX_BY_LANG: Record<(typeof ALL_FIVE_LANGS)[number], RegExp> = {
  vi: /Vinh danh Chúa Cha và Chúa Con/i,
  en: /Glory to the Father, and to the Son/i,
  fr: /Gloire au Père, et au Fils, et au Saint-Esprit/i,
  es: /Gloria al Padre, y al Hijo/i,
  it: /Gloria al Padre e al Figlio/i,
};

// ============================================================================
// PART 1: Psalm Metadata Header (psalmTitle / psalmSubtitle / psalmEpigraph)
// ============================================================================

test('Extracts Psalm 126 subtitle & Scripture epigraph below Ant. so they never render as plain verse text', () => {
  const raw: StructuredLiturgyBlock[] = [
    {
      type: 'antiphon',
      label: 'Ant. 1',
      text: 'The Lord has done great things for us; we are filled with joy.',
    },
    {
      type: 'verse',
      role: 'ALL',
      stanza: 1,
      lines: [
        'Joyful hope in God',
        'Just as you share in sufferings so you will share in the divine glory (2 Corinthians 1:7).',
      ],
    },
    {
      type: 'verse',
      role: 'ALL',
      stanza: 2,
      lines: [
        'When the Lord delivered Zion from bondage,',
        'it seemed like a dream.',
      ],
    },
  ];

  const out = normalizeDisplayBlocks(raw, 'Psalm 126');
  assert.equal(out[0].type, 'antiphon');
  assert.equal(out[1].type, 'rubric');
  assert.equal(out[1].label, 'PSALM_HEADER');
  assert.equal(out[1].psalmTitle, undefined);
  assert.equal(out[1].psalmSubtitle, 'Joyful hope in God');
  assert.equal(
    out[1].psalmEpigraph,
    'Just as you share in sufferings so you will share in the divine glory (2 Corinthians 1:7).'
  );

  // Stanza 1 must now be the actual first verse, never the epigraph
  const verseBlocks = out.filter((b) => b.type === 'verse');
  assert.equal(verseBlocks.length, 1);
  assert.equal(verseBlocks[0].stanza, 1);
  assert.equal(verseBlocks[0].role, 'CHOIR_1');
  assert.equal(
    verseBlocks[0].lines?.some((l) => /Joyful hope|2 Corinthians/i.test(l)),
    false
  );
});

test('Extracts Psalm 119 · I (Aleph) 3-line header (title + subtitle + epigraph) and Psalm 110 cleanly', () => {
  const ps119Raw: StructuredLiturgyBlock[] = [
    { type: 'antiphon', label: 'Ant.', text: 'Blessed are they who walk in the law of the Lord.' },
    {
      type: 'verse',
      role: 'ALL',
      stanza: 1,
      lines: [
        'I (Aleph)',
        'Meditation on God’s law',
        'Loving God means keeping his commandments (1 John 5:3).',
      ],
    },
    {
      type: 'verse',
      role: 'ALL',
      stanza: 2,
      lines: ['They are happy whose life is blameless,', 'who follow God’s law!'],
    },
  ];

  const ps119Out = normalizeDisplayBlocks(ps119Raw, 'Psalm 119 · I (Aleph)');
  assert.equal(ps119Out[0].type, 'antiphon');
  assert.equal(ps119Out[1].label, 'PSALM_HEADER');
  assert.equal(ps119Out[1].psalmTitle, 'I (Aleph)');
  assert.equal(ps119Out[1].psalmSubtitle, 'Meditation on God’s law');
  assert.equal(
    ps119Out[1].psalmEpigraph,
    'Loving God means keeping his commandments (1 John 5:3).'
  );
  assert.equal(ps119Out.filter((b) => b.type === 'verse').length, 1);

  const ps110Raw: StructuredLiturgyBlock[] = [
    { type: 'antiphon', label: 'Ant.', text: 'The Lord will extend your mighty scepter from Zion.' },
    {
      type: 'verse',
      role: 'ALL',
      lines: [
        'Psalm 110',
        'The Messiah, king and priest',
        'Christ’s reign will last until all his enemies are made subject to him (1 Corinthians 15:25).',
      ],
    },
    {
      type: 'verse',
      role: 'ALL',
      lines: ['The Lord’s revelation to my Master:', '“Sit on my right...”'],
    },
  ];
  const ps110Out = normalizeDisplayBlocks(ps110Raw, 'Psalm 110');
  assert.equal(ps110Out[1].label, 'PSALM_HEADER');
  assert.equal(ps110Out[1].psalmTitle, 'Psalm 110');
  assert.equal(ps110Out[1].psalmSubtitle, 'The Messiah, king and priest');
  assert.match(ps110Out[1].psalmEpigraph ?? '', /1 Corinthians 15:25/);
  assert.equal(ps110Out.filter((b) => b.type === 'verse').length, 1);
});

test('Extracts Psalm 63 Latin incipit rubric (Deus, Deus meus), prose epigraph without parens, and Canticle/VI citations', () => {
  // Pattern 1: Christmas Octave Dec 29 Psalm 63 Latin incipit rubric
  const ps63Latin = normalizeDisplayBlocks(
    [
      { type: 'antiphon', label: 'Ant.', text: 'Tell us, shepherds, what have you seen?' },
      { type: 'rubric', text: 'Deus, Deus meus' },
      { type: 'verse', role: 'ALL', lines: ['O God, you are my God, for you I long;', 'for you my soul is thirsting.'] },
    ],
    'Psalmody · Psalm 63:2-9'
  );
  assert.equal(ps63Latin[1].label, 'PSALM_HEADER');
  assert.equal(ps63Latin[1].psalmSubtitle, 'Deus, Deus meus');
  assert.equal(ps63Latin[1].psalmTitle, undefined);
  assert.equal(ps63Latin[1].psalmEpigraph, undefined);

  // Pattern 2: Psalter Psalm 63 2-line prose epigraph without parenthetical citation
  const ps63Prose = normalizeDisplayBlocks(
    [
      { type: 'antiphon', label: 'Ant.', text: 'My soul is thirsting for you, O Lord my God.' },
      {
        type: 'verse',
        role: 'ALL',
        lines: [
          'A soul thirsting for God',
          'Whoever has left the darkness of sin yearns for God.',
        ],
      },
      { type: 'verse', role: 'ALL', lines: ['O God, you are my God, for you I long;'] },
    ],
    'Psalm 63:2-9'
  );
  assert.equal(ps63Prose[1].label, 'PSALM_HEADER');
  assert.equal(ps63Prose[1].psalmSubtitle, 'A soul thirsting for God');
  assert.equal(
    ps63Prose[1].psalmEpigraph,
    'Whoever has left the darkness of sin yearns for God.'
  );
  assert.equal(ps63Prose.filter((b) => b.type === 'verse').length, 1);

  // Pattern 3: Canticle with (Revelation 19:5) & Vietnamese (Kh 19,5)
  const revCanticle = normalizeDisplayBlocks(
    [
      { type: 'antiphon', label: 'Ant.', text: 'Praise our God, all you his servants.' },
      {
        type: 'paragraph',
        text: 'Canticle — Revelation 19:1-7',
      },
      {
        type: 'paragraph',
        text: 'Praise our God, all you his servants who fear him (Revelation 19:5).',
      },
      { type: 'verse', role: 'CHOIR_1', lines: ['Alleluia. Salvation, glory, and power to our God.'] },
    ],
    'Canticle · Revelation 19:1-7'
  );
  assert.equal(revCanticle[1].label, 'PSALM_HEADER');
  assert.equal(revCanticle[1].psalmTitle, 'Canticle — Revelation 19:1-7');
  assert.match(revCanticle[1].psalmEpigraph ?? '', /\(Revelation 19:5\)/);
  assert.equal(revCanticle.filter((b) => b.type === 'paragraph').length, 0);

  const viCanticle = normalizeDisplayBlocks(
    [
      { type: 'antiphon', label: 'ĐC:', text: 'Hỡi toàn thể tôi trung Chúa, hãy ca ngợi Người.' },
      {
        type: 'paragraph',
        text: 'Hãy ca ngợi Thiên Chúa chúng ta, hỡi tất cả tôi trung của Người (Kh 19,5).',
      },
      { type: 'verse', role: 'CHOIR_1', lines: ['Ha-lê-lui-a! Ơn cứu độ, vinh quang và uy quyền thuộc về Chúa.'] },
    ],
    'Tc Kh 19,1-7'
  );
  assert.equal(viCanticle[1].label, 'PSALM_HEADER');
  assert.match(viCanticle[1].psalmEpigraph ?? '', /\(Kh 19,5\)/);
  assert.equal(viCanticle.filter((b) => b.type === 'paragraph').length, 0);
});

test('Structured psalmMeta works uniformly across all 5 languages, hides missing fields cleanly, and renders exact typography', () => {
  // Only psalmSubtitle set (e.g. Vietnamese omitting psalmTitle & psalmEpigraph) -> hides missing fields cleanly
  const viOnlySubHtml = renderToStaticMarkup(
    React.createElement(PsalmMetadataHeaderView, {
      psalmSubtitle: 'Kêu mời ca tụng Thiên Chúa',
    })
  );
  assert.ok(viOnlySubHtml.includes('data-liturgy-block="psalm-header"'));
  assert.ok(viOnlySubHtml.includes('data-liturgy-field="psalm-subtitle"'));
  assert.equal(viOnlySubHtml.includes('data-liturgy-field="psalm-title"'), false);
  assert.equal(viOnlySubHtml.includes('data-liturgy-field="psalm-epigraph"'), false);

  // All 3 empty -> renders nothing at all
  const emptyHtml = renderToStaticMarkup(
    React.createElement(PsalmMetadataHeaderView, {
      psalmTitle: '   ',
      psalmSubtitle: '',
      psalmEpigraph: undefined,
    })
  );
  assert.equal(emptyHtml, '');

  // All 3 fields present -> exact required CSS classes
  const fullHtml = renderToStaticMarkup(
    React.createElement(SingleBlockView, {
      block: {
        type: 'rubric',
        label: 'PSALM_HEADER',
        psalmTitle: 'Psalm 126',
        psalmSubtitle: 'Joyful hope in God',
        psalmEpigraph: 'Companions with him in suffering (2 Corinthians 1:7).',
      },
      lang: 'en',
      showRubrics: false, // Must still render even when ceremonial rubrics are hidden
      readingLayout: 'CHOIR',
    })
  );
  assert.ok(fullHtml.includes('data-liturgy-block="psalm-header"'));
  assert.ok(fullHtml.includes('mb-4'));
  assert.ok(fullHtml.includes('pb-1'));
  assert.ok(fullHtml.includes('text-center'));
  assert.ok(fullHtml.includes('font-semibold'));
  assert.ok(fullHtml.includes('text-[var(--v-rubric)]'));
  assert.ok(fullHtml.includes('text-[var(--v-rubric-soft)]'));
  assert.ok(fullHtml.includes('italic'));
  assert.ok(fullHtml.includes('text-sm'));
  assert.ok(fullHtml.includes('text-[var(--v-text-muted)]'));
  assert.equal(fullHtml.includes('font-light'), false);

  // Explicit options.psalmMeta injected right below opening Ant. across all 5 languages
  for (const lang of ALL_FIVE_LANGS) {
    const out = normalizeDisplayBlocks(
      [
        { type: 'antiphon', label: lang === 'vi' ? 'ĐC:' : 'Ant.', text: 'Sample antiphon.' },
        { type: 'verse', role: 'CHOIR_1', lines: ['Line 1 of stanza 1,', 'Line 2 of stanza 1.'] },
      ],
      lang === 'vi' ? 'Tv 125' : 'Psalm 126',
      {
        psalmMeta: {
          psalmTitle: lang === 'vi' ? undefined : 'Psalm 126',
          psalmSubtitle: `Subtitle (${lang})`,
          psalmEpigraph: `Epigraph (${lang}) (2 Cor 1:7).`,
        },
      }
    );
    assert.equal(out[0].type, 'antiphon');
    assert.equal(out[1].label, 'PSALM_HEADER');
    assert.equal(out[1].psalmSubtitle, `Subtitle (${lang})`);
    assert.equal(out[1].psalmEpigraph, `Epigraph (${lang}) (2 Cor 1:7).`);
    if (lang === 'vi') {
      assert.equal(out[1].psalmTitle, undefined);
    } else {
      assert.equal(out[1].psalmTitle, 'Psalm 126');
    }
  }
});

test('Does NOT misclassify real 2-line poetic psalm stanzas as metadata headers', () => {
  const realStanzas: StructuredLiturgyBlock[] = [
    { type: 'antiphon', label: 'Ant.', text: 'Praise the Lord, Jerusalem.' },
    { type: 'verse', role: 'CHOIR_1', lines: ['O praise the Lord, Jerusalem!', 'Zion praise your God!'] },
    { type: 'verse', role: 'CHOIR_2', lines: ['O Lord, my heart is not proud', 'nor haughty my eyes.'] },
  ];
  const out = normalizeDisplayBlocks(realStanzas, 'Psalm 147');
  assert.equal(out.some((b) => b.label === 'PSALM_HEADER'), false);
  assert.equal(out.filter((b) => b.type === 'verse').length, 2);

  // parsePsalmMetadataLines sanity check
  const parsed = parsePsalmMetadataLines(['Psalm 95', 'Venite, exultemus']);
  assert.equal(parsed.psalmTitle, 'Psalm 95');
  assert.equal(parsed.psalmSubtitle, 'Venite, exultemus');
  assert.equal(parsed.psalmEpigraph, undefined);
});

// ============================================================================
// PART 2: All 4 Invitatory Psalms across all 5 languages (vi | en | fr | es | it)
// ============================================================================

test('All 4 Invitatory Psalms (Ps 95, 100, 67, 24) contain 0 interleaved antiphons/doxologies in source data', () => {
  for (const id of INVITATORY_PSALM_ORDER) {
    const def = INVITATORY_PSALMS[id];
    assert.equal(
      def.versesEn.some((b) => b.type === 'antiphon' || b.type === 'doxology'),
      false,
      `versesEn for Psalm ${id} must contain ZERO interleaved antiphons or doxologies`
    );
    assert.equal(
      def.versesVi.some((b) => b.type === 'antiphon' || b.type === 'doxology'),
      false,
      `versesVi for Psalm ${id} must contain ZERO interleaved antiphons or doxologies`
    );
  }
});

test('All 4 Invitatory Psalms x all 5 languages (including real 2026-12-29 EN Morning Prayer) render 1 opening Ant, 0 mid-stanza Ant/Glory Be, 1 localized Glory Be, 1 closing Ant, and 0 duplicate Psalm 95 sections', () => {
  // Load real 2026-12-29 Morning Prayer sections from public/data/kpv-book-en/season-advent-christmas.json
  const christmasJsonPath = path.resolve(
    process.cwd(),
    'public/data/kpv-book-en/season-advent-christmas.json'
  );
  const christmasJson = JSON.parse(fs.readFileSync(christmasJsonPath, 'utf8'));
  const dec29RawMp = christmasJson.entriesById['christmas-12-29'].hours.MORNING_PRAYER as Array<{
    id: string;
    title: string;
    citation?: string;
    blocks: StructuredLiturgyBlock[];
  }>;

  const antVi = 'Chúa Ki-tô đã giáng sinh vì chúng ta, nào ta cùng đến bái thờ Người.';
  const antEn = 'Christ is born for us; come let us adore him.';

  // Build realistic bilingual HourSectionItem[] from real 2026-12-29 data + an intentional duplicate Psalm 95 stub to prove deduplication
  const baseSections: HourSectionItem[] = [
    {
      id: dec29RawMp[0].id,
      titleByLang: { vi: 'Giáo đầu', en: dec29RawMp[0].title },
      blocksByLang: {
        vi: [
          {
            type: 'response',
            leader: 'Lạy Chúa Trời, xin mở miệng con,',
            people: 'cho con cất tiếng ngợi khen Ngài.',
          },
          { type: 'antiphon', label: 'ĐC:', text: antVi },
        ],
        en: dec29RawMp[0].blocks,
      },
    },
    {
      id: dec29RawMp[1].id,
      titleByLang: { vi: 'Thánh vịnh 94 (95)', en: dec29RawMp[1].title },
      citation: dec29RawMp[1].citation,
      blocksByLang: {
        vi: INVITATORY_PSALMS['94'].versesVi,
        en: dec29RawMp[1].blocks,
      },
    },
    // Simulated leaked duplicate Psalm 95 before Hymn
    {
      id: 'leaked-duplicate-ps95',
      titleByLang: { en: 'Invitatory · Psalm 95' },
      citation: 'Psalm 95',
      blocksByLang: { en: dec29RawMp[1].blocks },
    },
    {
      id: dec29RawMp[2].id,
      titleByLang: { vi: 'Thánh thi', en: dec29RawMp[2].title },
      blocksByLang: {
        vi: [{ type: 'verse', role: 'ALL', lines: ['Thánh thi mẫu'] }],
        en: dec29RawMp[2].blocks,
      },
    },
  ];

  for (const psalmId of INVITATORY_PSALM_ORDER as InvitatoryPsalmId[]) {
    for (const lang of ALL_FIVE_LANGS) {
      const applied = applyFirstHourOfDayToHourItems({
        sections: baseSections,
        activeHour: 'MORNING_PRAYER',
        firstHourOfDay: 'MORNING_PRAYER',
        selectedPsalmId: psalmId,
        season: 'CHRISTMAS',
        invitatoryAntiphonVi: antVi,
        invitatoryAntiphonEn: antEn,
        hasVietnameseHour: true,
      });

      assert.ok(
        applied.invitatoryPsalmSectionId,
        `[${lang} / Ps ${psalmId}] must expose invitatoryPsalmSectionId`
      );

      // Verify NO duplicate Invitatory Psalm leaked before Hymn
      const hymnIdx = applied.sections.findIndex((s) =>
        /^(?:Thánh\s+thi|Hymn)/i.test(s.titleByLang?.vi ?? s.titleByLang?.en ?? '')
      );
      assert.equal(
        hymnIdx,
        2,
        `[${lang} / Ps ${psalmId}] must have exactly 2 sections before Hymn (Opening + 1 Invitatory Psalm), got ${hymnIdx}`
      );

      const openingSec = applied.sections[0];
      const psalmSec = applied.sections[1];

      // 1. Opening section: exactly 1 opening Antiphon, 0 Doxologies
      const openingTitle = pickLocalized(openingSec.titleByLang, lang) ?? openingSec.id;
      const openingBlocks = normalizeDisplayBlocks(
        pickLocalized(openingSec.blocksByLang, lang) ?? [],
        openingTitle
      );
      const openingAntiphons = openingBlocks.filter((b) => b.type === 'antiphon');
      assert.equal(
        openingAntiphons.length,
        1,
        `[${lang} / Ps ${psalmId}] Opening must have exactly 1 opening Antiphon`
      );
      assert.equal(
        openingBlocks.some((b) => b.type === 'doxology'),
        false,
        `[${lang} / Ps ${psalmId}] Opening must have 0 Doxologies`
      );

      // 2. Invitatory Psalm section through full render pipeline
      const psalmTitle = pickLocalized(psalmSec.titleByLang, lang) ?? psalmSec.id;
      const rawPsalmBlocks = pickLocalized(psalmSec.blocksByLang, lang) ?? [];
      const closingAnt = resolveClosingAntiphonForSection(
        applied.sections,
        1,
        (sec) => pickLocalized(sec.titleByLang, lang) ?? sec.id,
        (sec) => pickLocalized(sec.blocksByLang, lang) ?? [],
        (sec) => sec.citation
      );
      assert.ok(
        closingAnt && closingAnt.text.trim().length > 0,
        `[${lang} / Ps ${psalmId}] resolveClosingAntiphonForSection must resolve opening antiphon`
      );

      const normalized = normalizeDisplayBlocks(rawPsalmBlocks, psalmTitle);
      const finalBlocks = enrichPsalmCanticleClosingBlocks(normalized, {
        sectionTitle: psalmTitle,
        sectionCitation: psalmSec.citation,
        lang,
        fallbackAntiphon: closingAnt,
        keepAsSingleUnit: psalmSec.psalmodyClosing?.keepAsSingleUnit,
      });

      // Header block must be present at index 0
      assert.equal(
        finalBlocks[0].type,
        'rubric',
        `[${lang} / Ps ${psalmId}] must start with Psalm Metadata Header`
      );
      assert.equal(finalBlocks[0].label, 'PSALM_HEADER');

      // Count verses, doxologies, antiphons inside Invitatory Psalm
      const verseIndices = finalBlocks
        .map((b, i) => (b.type === 'verse' ? i : -1))
        .filter((i) => i >= 0);
      const doxIndices = finalBlocks
        .map((b, i) => (b.type === 'doxology' ? i : -1))
        .filter((i) => i >= 0);
      const antIndices = finalBlocks
        .map((b, i) => (b.type === 'antiphon' ? i : -1))
        .filter((i) => i >= 0);

      assert.ok(verseIndices.length >= 3, `[${lang} / Ps ${psalmId}] must have all psalm stanzas`);
      assert.equal(
        doxIndices.length,
        1,
        `[${lang} / Ps ${psalmId}] must have EXACTLY 1 Closing Doxology (got ${doxIndices.length})`
      );
      assert.equal(
        antIndices.length,
        1,
        `[${lang} / Ps ${psalmId}] must have EXACTLY 1 Closing Antiphon inside psalm section (got ${antIndices.length})`
      );

      // Zero interleaved antiphons or doxologies between stanzas
      const firstVerse = verseIndices[0];
      const lastVerse = verseIndices[verseIndices.length - 1];
      assert.equal(
        lastVerse - firstVerse + 1,
        verseIndices.length,
        `[${lang} / Ps ${psalmId}] stanzas must be 100% contiguous with 0 interleaved antiphons or Glory Be`
      );

      // Stanzas alternate CHOIR_1 / CHOIR_2 cleanly
      verseIndices.forEach((vIdx, k) => {
        assert.equal(
          finalBlocks[vIdx].role,
          k % 2 === 0 ? 'CHOIR_1' : 'CHOIR_2',
          `[${lang} / Ps ${psalmId}] stanza ${k + 1} must alternate choir roles`
        );
      });

      // Closing order: [..., lastVerse, Doxology (localized), Closing Antiphon]
      assert.equal(doxIndices[0], finalBlocks.length - 2);
      assert.equal(antIndices[0], finalBlocks.length - 1);

      const doxText = (finalBlocks[doxIndices[0]].lines ?? [finalBlocks[doxIndices[0]].text ?? '']).join(' ');
      assert.match(
        doxText,
        EXPECTED_DOXOLOGY_PREFIX_BY_LANG[lang],
        `[${lang} / Ps ${psalmId}] Closing Doxology must be localized for "${lang}", got "${doxText}"`
      );

      const expectedAntText = lang === 'vi' ? antVi : antEn;
      assert.equal(
        finalBlocks[antIndices[0]].text,
        expectedAntText,
        `[${lang} / Ps ${psalmId}] Closing Antiphon must match Opening Antiphon`
      );
    }
  }
});
