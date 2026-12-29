import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import type { StructuredLiturgyBlock } from '../types/liturgy';
import {
  enrichPsalmCanticleClosingBlocks,
  isIntercessionsTitle,
  isPsalmOrCanticleTitle,
  isResponsoryTitle,
  normalizeDisplayBlocks,
  normalizePsalmAndCanticleStanzaBlocks,
} from './liturgy-block-format';
import { SingleBlockView } from '../components/liturgy/StructuredLiturgyRenderer';
import {
  BRANCH_MIGRATION_SCHEMA_VERSION,
  DATA_SCHEMA_VERSION,
} from '../services/data-schema-version';

const ROOT_DIR = process.cwd();
const EN_DIR = path.resolve(ROOT_DIR, 'public/data/kpv-book-en');
const VI_DIR = path.resolve(ROOT_DIR, 'public/data/kpv-book');

const GOSPEL_CANTICLE_ANTIPHON_SECTION_RE =
  /^(?:Tc\s+Tin\s+Mừng(?:\s+ĐC\b.*|\s*$)|Điệp\s+ca\s+Thánh\s+ca\s+Tin\s+Mừng|Gospel\s+Canticle\s+Antiphon)/i;
const TRAILING_GLORY_RE = /\s*Glory(?:\s+Be)?\.\.\.\s*$/i;
const ALLEUIA_TYPO_RE = /\balleuia\b/i;

const ALL_FIVE_LANGS = ['vi', 'en', 'fr', 'es', 'it'] as const;

const EXPECTED_DOXOLOGY_PREFIX_BY_LANG: Record<(typeof ALL_FIVE_LANGS)[number], RegExp> = {
  vi: /Vinh danh Chúa Cha và Chúa Con/i,
  en: /Glory to the Father, and to the Son/i,
  fr: /Gloire au Père, et au Fils, et au Saint-Esprit/i,
  es: /Gloria al Padre, y al Hijo/i,
  it: /Gloria al Padre e al Figlio/i,
};

function isTargetPsalmSection(title: string): boolean {
  const t = title.trim();
  if (!t || !isPsalmOrCanticleTitle(t)) return false;
  if (isIntercessionsTitle(t) || isResponsoryTitle(t)) return false;
  if (GOSPEL_CANTICLE_ANTIPHON_SECTION_RE.test(t)) return false;
  return true;
}

test('1. Full corpus audit (EN & VI): 0 orphan 1-line verse blocks, 0 glued "Glory..." suffixes, and 0 "alleuia" typos across all files', () => {
  for (const [lang, dir] of [
    ['en', EN_DIR],
    ['vi', VI_DIR],
  ] as const) {
    const files = fs
      .readdirSync(dir)
      .filter((f) => f.endsWith('.json') && f !== 'index.json')
      .sort();

    assert.ok(files.length >= 20, `${lang} corpus must contain all book JSON files`);
    let psalmSectionsChecked = 0;

    for (const file of files) {
      const raw = fs.readFileSync(path.join(dir, file), 'utf8');
      assert.equal(
        ALLEUIA_TYPO_RE.test(raw),
        false,
        `[${lang}] ${file} must contain 0 misspelled "alleuia" tokens`
      );

      const json = JSON.parse(raw);
      const walk = (node: unknown, loc: string) => {
        if (!node || typeof node !== 'object') return;
        if (Array.isArray(node)) {
          node.forEach((item, idx) => walk(item, `${loc}[${idx}]`));
          return;
        }
        const obj = node as Record<string, unknown>;
        if (typeof obj.title === 'string' && Array.isArray(obj.blocks)) {
          const blocks = obj.blocks as StructuredLiturgyBlock[];
          const isPsalm = isTargetPsalmSection(obj.title);
          if (isPsalm) psalmSectionsChecked += 1;

          for (let bi = 0; bi < blocks.length; bi += 1) {
            const blk = blocks[bi];
            const lines =
              Array.isArray(blk.lines) && blk.lines.length > 0
                ? blk.lines.map((l) => String(l).trim()).filter(Boolean)
                : typeof blk.text === 'string'
                  ? blk.text
                      .split(/\r?\n/)
                      .map((l) => l.trim())
                      .filter(Boolean)
                  : [];

            // Zero Melody: rubrics left as 1-line verses anywhere
            if (blk.type === 'verse' && blk.label !== 'PETITION' && lines.length === 1) {
              assert.equal(
                /^Melody\s*:/i.test(lines[0]),
                false,
                `[${lang}] ${file} :: ${loc} (${obj.title}) block [${bi}] still stores Melody: rubric as 1-line verse`
              );
            }

            if (isPsalm) {
              // Zero glued trailing "Glory..." / "Glory Be..." suffixes on verse/paragraph/antiphon blocks
              if (blk.type === 'verse' || blk.type === 'paragraph' || blk.type === 'antiphon') {
                for (const ln of lines) {
                  assert.equal(
                    TRAILING_GLORY_RE.test(ln),
                    false,
                    `[${lang}] ${file} :: ${loc} (${obj.title}) block [${bi}] still has glued Glory... suffix: "${ln}"`
                  );
                }
              }

              // Zero orphan or misclassified 1-line verse blocks in Psalm/Canticle sections
              if (blk.type === 'verse' && blk.label !== 'PETITION') {
                assert.ok(
                  lines.length >= 2,
                  `[${lang}] ${file} :: ${loc} (${obj.title}) block [${bi}] must NOT be an orphan 1-line verse: ${JSON.stringify(lines)}`
                );
              }
            }
          }
        }
        for (const [k, v] of Object.entries(obj)) {
          if (k !== 'blocks') {
            walk(v, loc ? `${loc}.${k}` : k);
          }
        }
      };

      walk(json, '');
    }

    assert.ok(
      psalmSectionsChecked >= 2000,
      `${lang} must audit all Psalm/Canticle sections (checked ${psalmSectionsChecked})`
    );
  }
});

test('2. Runtime normalizer merges orphan 1-line fragments ("to see your strength..." -> Stanza 1; "On my bed..." -> Stanza 3) and reclassifies metadata BEFORE CHOIR_1/CHOIR_2 alternation across all 5 languages', () => {
  // 2a. Exact historical broken Psalm 63 shape with orphan lines & glued Glory...
  const rawBrokenPsalm63: StructuredLiturgyBlock[] = [
    {
      type: 'antiphon',
      label: 'Ant.',
      text: 'Tell us, shepherds, what have you seen? Who has appeared on earth? We have seen a newborn infant and a choir of angels praising the Lord, alleluia.',
    },
    { type: 'rubric', text: 'Deus, Deus meus' },
    {
      type: 'verse',
      role: 'ALL',
      stanza: 1,
      lines: [
        'O God, you are my God, for you I long;',
        'for you my soul is thirsting.',
        'My body pines for you',
        'like a dry, weary land without water.',
        'So I gaze on you in the sanctuary',
      ],
    },
    {
      type: 'verse',
      role: 'ALL',
      stanza: 2,
      lines: ['to see your strength and your glory.'],
    },
    {
      type: 'verse',
      role: 'ALL',
      stanza: 3,
      lines: [
        'For your love is better than life,',
        'my lips will speak your praise.',
        'So I will bless you all my life,',
        'in your name I will lift up my hands.',
        'My soul shall be filled as with a banquet,',
        'my mouth shall praise you with joy.',
      ],
    },
    {
      type: 'verse',
      role: 'ALL',
      stanza: 4,
      lines: ['On my bed I remember you.'],
    },
    {
      type: 'verse',
      role: 'ALL',
      stanza: 5,
      lines: [
        'On you I muse through the night',
        'for you have been my help;',
        'in the shadow of your wings I rejoice.',
        'My soul clings to you;',
        'your right hand holds me fast. Glory...',
      ],
    },
    {
      type: 'antiphon',
      label: 'Ant.',
      text: 'Tell us, shepherds, what have you seen? Who has appeared on earth? We have seen a newborn infant and a choir of angels praising the Lord, alleluia.',
    },
  ];

  const sectionTitleByLang: Record<(typeof ALL_FIVE_LANGS)[number], string> = {
    vi: 'Tv 62 (63), 2-9',
    en: 'Psalmody · Psalm 63:2-9',
    fr: 'Psaume 63',
    es: 'Salmo 63',
    it: 'Salmo 63',
  };

  for (const lang of ALL_FIVE_LANGS) {
    const title = sectionTitleByLang[lang];
    const normalized = normalizeDisplayBlocks(rawBrokenPsalm63, title);
    const closed = enrichPsalmCanticleClosingBlocks(normalized, {
      sectionTitle: title,
      sectionCitation: 'Psalm 63:2-9',
      lang,
    });

    const antiphons = closed.filter((b) => b.type === 'antiphon');
    const verses = closed.filter((b) => b.type === 'verse');
    const doxologies = closed.filter((b) => b.type === 'doxology');

    // Canonical 4-part layout: 1 opening Ant -> 3 continuous alternating stanzas -> 1 localized Glory Be -> 1 closing Ant
    assert.equal(antiphons.length, 2, `[${lang}] must have 1 opening + 1 closing Antiphon`);
    assert.equal(verses.length, 3, `[${lang}] orphan lines must merge into exact 3 stanzas`);
    assert.equal(doxologies.length, 1, `[${lang}] must have exact 1 closing Doxology`);

    assert.equal(verses[0].role, 'CHOIR_1');
    assert.equal(verses[1].role, 'CHOIR_2');
    assert.equal(verses[2].role, 'CHOIR_1');

    assert.equal(verses[0].lines?.length, 6);
    assert.equal(verses[1].lines?.length, 6);
    assert.equal(verses[2].lines?.length, 6);

    assert.equal(
      verses[0].lines?.[5],
      'to see your strength and your glory.',
      `[${lang}] lowercase orphan must attach to end of Stanza 1`
    );
    assert.equal(
      verses[2].lines?.[0],
      'On my bed I remember you.',
      `[${lang}] uppercase orphan after sentence end must attach to start of Stanza 3`
    );
    assert.equal(
      verses[2].lines?.[5],
      'your right hand holds me fast.',
      `[${lang}] trailing Glory... must be stripped cleanly`
    );

    const doxText = (doxologies[0].lines ?? [doxologies[0].text ?? '']).join(' ');
    assert.match(doxText, EXPECTED_DOXOLOGY_PREFIX_BY_LANG[lang]);
  }

  // 2b. Reclassification of misclassified 1-line verse metadata (Hebrew title, rubrics, Antiphon:)
  const misclassifiedInput: StructuredLiturgyBlock[] = [
    { type: 'verse', role: 'ALL', lines: ['Antiphon on Psalms: The Lord is my shepherd.'] },
    { type: 'verse', role: 'ALL', lines: ['XVIII (Sade)'] },
    { type: 'verse', role: 'ALL', lines: ['If this feast falls on Sunday, then psalms from Sunday, Week I.'] },
    { type: 'verse', role: 'ALL', lines: ['Revelation 11:17-18, 12:10-12, see p. 101'] },
    { type: 'verse', role: 'ALL', lines: ['Melody: Mainz 76.76 with Refrain'] },
    {
      type: 'verse',
      role: 'ALL',
      lines: ['Lord, you are just indeed;', 'your decrees are right. Glory Be...'],
    },
  ];
  const reclassified = normalizePsalmAndCanticleStanzaBlocks(misclassifiedInput, 'Psalmody · Psalm 119');
  assert.equal(reclassified[0].type, 'antiphon');
  assert.equal(reclassified[0].text, 'The Lord is my shepherd.');
  assert.equal(reclassified[1].type, 'rubric');
  assert.equal(reclassified[1].label, 'PSALM_HEADER');
  assert.equal(reclassified[1].psalmTitle, 'XVIII (Sade)');
  assert.equal(reclassified[2].type, 'rubric');
  assert.equal(reclassified[3].type, 'rubric');
  assert.equal(reclassified[4].type, 'rubric');
  assert.equal(reclassified[5].type, 'verse');
  assert.equal(reclassified[5].role, 'CHOIR_1');
  assert.equal(reclassified[5].lines?.[1], 'your decrees are right.');

  // 2c. Dan 3:57-88,56 still omits Glory Be across all 5 languages
  const danRaw: StructuredLiturgyBlock[] = [
    { type: 'antiphon', label: 'Ant.', text: 'Bless the Lord, all you works of the Lord.' },
    { type: 'verse', role: 'ALL', lines: ['Bless the Lord, all you works of the Lord,', 'praise and exalt him above all for ever.'] },
    { type: 'verse', role: 'ALL', lines: ['Angels of the Lord, bless the Lord,', 'you heavens, bless the Lord.'] },
  ];
  for (const lang of ALL_FIVE_LANGS) {
    const danOut = enrichPsalmCanticleClosingBlocks(
      normalizeDisplayBlocks(danRaw, 'Canticle · Daniel 3:57-88, 56'),
      { sectionTitle: 'Canticle · Daniel 3:57-88, 56', sectionCitation: 'Daniel 3:57-88, 56', lang }
    );
    assert.equal(
      danOut.some((b) => b.type === 'doxology'),
      false,
      `[${lang}] Dan 3:57-88,56 must omit Doxology`
    );
  }

  // 2d. StructuredLiturgyRenderer safety guard: orphan 1-line verse NEVER gets CHOIR_2 gray background or antiphon card styling
  const orphanHtml = renderToStaticMarkup(
    React.createElement(SingleBlockView, {
      block: {
        type: 'verse',
        role: 'CHOIR_2',
        lines: ['to see your strength and your glory.'],
      },
      lang: 'en',
      showRubrics: true,
      readingLayout: 'CHOIR',
    })
  );
  assert.equal(orphanHtml.includes('data-liturgy-block="antiphon"'), false);
  assert.equal(orphanHtml.includes('var(--v-bg-secondary)'), false);
  assert.ok(orphanHtml.includes('data-choir-role="CHOIR_1"'));

  // Multi-line CHOIR_2 stanza DOES still receive normal choir shading (never antiphon card)
  const normalChoir2Html = renderToStaticMarkup(
    React.createElement(SingleBlockView, {
      block: {
        type: 'verse',
        role: 'CHOIR_2',
        lines: ['For your love is better than life,', 'my lips will speak your praise.'],
      },
      lang: 'en',
      showRubrics: true,
      readingLayout: 'CHOIR',
    })
  );
  assert.equal(normalChoir2Html.includes('data-liturgy-block="antiphon"'), false);
  assert.ok(normalChoir2Html.includes('var(--v-bg-secondary)'));
  assert.ok(normalChoir2Html.includes('data-choir-role="CHOIR_2"'));
});

test('3. 2026-12-29 EN Morning Prayer Psalm 63:2-9 has exact 1 opening Ant., 3 alternating 6-line stanzas, 1 closing Glory Be, 1 closing Ant., and "alleluia."', () => {
  const advJson = JSON.parse(
    fs.readFileSync(path.join(EN_DIR, 'season-advent-christmas.json'), 'utf8')
  );
  const dec29 = advJson.entriesById['christmas-12-29'];
  assert.ok(dec29, 'season-advent-christmas.json must include christmas-12-29');

  const mp = dec29.hours.MORNING_PRAYER as Array<{
    id: string;
    title: string;
    citation?: string;
    blocks: StructuredLiturgyBlock[];
  }>;
  const ps63 = mp.find((s) => /Psalm\s+63/i.test(s.title));
  assert.ok(ps63, '2026-12-29 EN Morning Prayer must include Psalm 63:2-9');

  // Verify raw JSON already has 3 clean 6-line stanzas, 0 Glory..., and "alleluia."
  const rawVerses = ps63.blocks.filter((b) => b.type === 'verse');
  assert.equal(rawVerses.length, 3, 'Raw JSON Psalm 63:2-9 must have exactly 3 stanzas');
  for (const v of rawVerses) {
    assert.equal(v.lines?.length, 6, 'Each raw Psalm 63:2-9 stanza must have exactly 6 lines');
  }
  assert.equal(rawVerses[0].lines?.[5], 'to see your strength and your glory.');
  assert.equal(rawVerses[2].lines?.[0], 'On my bed I remember you.');
  assert.equal(rawVerses[2].lines?.[5], 'your right hand holds me fast.');

  // Full render pipeline: normalizeDisplayBlocks -> enrichPsalmCanticleClosingBlocks
  const normalized = normalizeDisplayBlocks(ps63.blocks, ps63.title);
  const rendered = enrichPsalmCanticleClosingBlocks(normalized, {
    sectionTitle: ps63.title,
    sectionCitation: ps63.citation,
    lang: 'en',
  });

  // Exact block order: [opening Ant., PSALM_HEADER, Stanza 1, Stanza 2, Stanza 3, Glory Be, closing Ant.]
  assert.equal(rendered.length, 7);
  assert.equal(rendered[0].type, 'antiphon');
  assert.equal(rendered[1].type, 'rubric');
  assert.equal(rendered[1].label, 'PSALM_HEADER');
  assert.equal(rendered[1].psalmSubtitle, 'Deus, Deus meus');

  assert.equal(rendered[2].type, 'verse');
  assert.equal(rendered[2].role, 'CHOIR_1');
  assert.equal(rendered[2].lines?.length, 6);

  assert.equal(rendered[3].type, 'verse');
  assert.equal(rendered[3].role, 'CHOIR_2');
  assert.equal(rendered[3].lines?.length, 6);

  assert.equal(rendered[4].type, 'verse');
  assert.equal(rendered[4].role, 'CHOIR_1');
  assert.equal(rendered[4].lines?.length, 6);

  assert.equal(rendered[5].type, 'doxology');
  assert.match((rendered[5].lines ?? []).join(' '), /Glory to the Father, and to the Son/i);

  assert.equal(rendered[6].type, 'antiphon');
  assert.ok(rendered[0].text?.includes('alleluia.'));
  assert.ok(rendered[6].text?.includes('alleluia.'));
  assert.equal(ALLEUIA_TYPO_RE.test(rendered[0].text ?? ''), false);
  assert.equal(ALLEUIA_TYPO_RE.test(rendered[6].text ?? ''), false);
});

test('4. Schema version guardrails remain untouched', () => {
  assert.equal(DATA_SCHEMA_VERSION, '2026.12.28.1');
  assert.equal(BRANCH_MIGRATION_SCHEMA_VERSION, '2026.12.17.1');
});
