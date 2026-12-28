import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  enrichPsalmCanticleClosingBlocks,
  formatIntercessionsBlocks,
  normalizeDisplayBlocks,
  splitPetitionTwoParts,
} from './liturgy-block-format';
import { parseSafeLiturgicalInline } from '../services/liturgical-smart-formatter';
import { plainTextToRichHtml, richHtmlToPlainText } from './rich-text-sanitizer';
import { SingleBlockView } from '../components/liturgy/StructuredLiturgyRenderer';
import {
  BRANCH_MIGRATION_SCHEMA_VERSION,
  DATA_SCHEMA_VERSION,
} from '../services/data-schema-version';
import type { StructuredLiturgyBlock } from '../types/liturgy';

test('1. Liturgical pause markers (* and †) in Psalms/Canticles NEVER produce <em> or <i> italic tags', () => {
  const ephLine =
    'God chose us in him * before the world began to be holy * and blameless in his sight.';
  const ephDaggerLine =
    'He predestined us * to be his adopted sons through Jesus Christ, such was his will and pleasure, † that all might praise the glorious favor * he has bestowed on us in his beloved.';
  const viPsalmLine =
    'Lạy Chúa là Thiên Chúa toàn năng, Đấng hiện có và đã có, * chúng con xin cảm tạ Ngài † đã lên ngôi hiển trị. *';

  // 1a. parseSafeLiturgicalInline with preserveLiturgicalAsterisk: true
  for (const sample of [ephLine, ephDaggerLine, viPsalmLine, '*tight-asterisk-in-psalm*']) {
    const runs = parseSafeLiturgicalInline(sample, { preserveLiturgicalAsterisk: true });
    assert.equal(
      runs.some((r) => r.italic),
      false,
      `Must NEVER produce italic run for psalm/canticle line: ${sample}`
    );
    assert.equal(
      runs.map((r) => r.text).join(''),
      sample,
      'Must preserve every character including * and † verbatim'
    );
  }

  // 1b. parseSafeLiturgicalInline even WITHOUT options never italicizes spaced liturgical pauses
  const defaultRuns = parseSafeLiturgicalInline(ephDaggerLine);
  assert.equal(defaultRuns.some((r) => r.italic), false);
  assert.equal(defaultRuns.map((r) => r.text).join(''), ephDaggerLine);

  // 1c. plainTextToRichHtml & richHtmlToPlainText preserve liturgical pause * without <em>
  const richHtml = plainTextToRichHtml(ephDaggerLine);
  assert.equal(/<em\b|<i\b/i.test(richHtml), false, 'plainTextToRichHtml must not wrap *...* pause text in <em>/<i>');
  assert.ok(richHtml.includes('*') && richHtml.includes('†'));
  assert.equal(richHtmlToPlainText(ephLine), ephLine);

  // 1d. Actual React SSR output of SingleBlockView for verse stanza
  const stanzaBlock: StructuredLiturgyBlock = {
    type: 'verse',
    role: 'CHOIR_1',
    stanza: 1,
    lines: [ephLine, ephDaggerLine, viPsalmLine],
  };
  const html = renderToStaticMarkup(
    React.createElement(SingleBlockView, {
      block: stanzaBlock,
      lang: 'en',
      showRubrics: true,
      readingLayout: 'CHOIR',
    })
  );
  assert.equal(/<em\b|<i\b/i.test(html), false, 'Rendered psalm/canticle stanza HTML must NEVER contain <em> or <i>');
  assert.ok(html.includes('*'), 'Asterisk * pause marker must remain rendered');
  assert.ok(html.includes('†'), 'Dagger † pause marker must remain rendered');
});

test('2. Canticle · Ephesians 1:3-10 and all EN/VI Canticles normalize & render as uniform alternating stanza blocks matching Psalms 1 & 2', () => {
  const advPath = path.resolve(
    process.cwd(),
    'public/data/kpv-book-en/season-advent-christmas.json'
  );
  const advData = JSON.parse(fs.readFileSync(advPath, 'utf8'));
  const ep1 = advData.entriesById['christmas-holy-family'].hours.EVENING_PRAYER_1;
  const canticleSec = ep1.find((s: { title: string }) => /Ephesians\s+1:3-10/i.test(s.title));
  assert.ok(canticleSec, 'Holy Family First Vespers must include Canticle · Ephesians 1:3-10');

  const normalized = normalizeDisplayBlocks(canticleSec.blocks, canticleSec.title);
  const closed = enrichPsalmCanticleClosingBlocks(normalized, {
    sectionTitle: canticleSec.title,
    sectionCitation: canticleSec.citation,
    lang: 'en',
  });

  // Zero flattened paragraph body blocks
  const strayParagraphs = normalized.filter((b) => b.type === 'paragraph' && !b.label);
  assert.equal(strayParagraphs.length, 0, 'Canticle · Ephesians 1:3-10 must have 0 flattened paragraph blocks');

  // Uniform 6 multi-line verse stanzas with alternating CHOIR_1 / CHOIR_2 roles
  const stanzas = normalized.filter((b) => b.type === 'verse');
  assert.equal(stanzas.length, 6, 'Ephesians 1:3-10 must render as 6 structured stanza blocks');
  assert.deepEqual(
    stanzas.map((s) => s.role),
    ['CHOIR_1', 'CHOIR_2', 'CHOIR_1', 'CHOIR_2', 'CHOIR_1', 'CHOIR_2']
  );
  for (const stanza of stanzas) {
    assert.ok((stanza.lines?.length ?? 0) >= 4, 'Each Ephesians stanza must have 4+ poetic lines');
  }

  // Closing sequence has canonical Doxology + repeated Antiphon
  assert.ok(closed.some((b) => b.type === 'doxology'), 'Ephesians 1:3-10 must close with Doxology');

  // Verify SSR markup renders alternating choir stanza containers identical to Psalms 1 & 2
  const stanza1Html = renderToStaticMarkup(
    React.createElement(SingleBlockView, {
      block: stanzas[0],
      lang: 'en',
      showRubrics: true,
      readingLayout: 'CHOIR',
    })
  );
  const stanza2Html = renderToStaticMarkup(
    React.createElement(SingleBlockView, {
      block: stanzas[1],
      lang: 'en',
      showRubrics: true,
      readingLayout: 'CHOIR',
    })
  );
  assert.ok(stanza1Html.includes('data-liturgy-block="stanza"'));
  assert.ok(stanza1Html.includes('data-choir-role="CHOIR_1"'));
  assert.ok(stanza2Html.includes('data-liturgy-block="stanza"'));
  assert.ok(stanza2Html.includes('data-choir-role="CHOIR_2"'));
  assert.ok(stanza2Html.includes('background-color:var(--v-bg-secondary)'));

  // Defense-in-depth: even if a legacy flattened Canticle paragraph arrives at runtime,
  // normalizeDisplayBlocks promotes it into alternating verse stanza blocks.
  const legacyFlattened: StructuredLiturgyBlock[] = [
    { type: 'antiphon', label: 'Ant.', text: 'The shepherds went in haste.' },
    { type: 'verse', role: 'ALL', stanza: 1, lines: ['God chose us in him * before the world began.'] },
    {
      type: 'paragraph',
      text: 'He predestined us * to be his adopted sons through Jesus Christ, † that all might praise * his beloved.',
    },
    { type: 'verse', role: 'ALL', stanza: 2, lines: ['In him we have been redeemed. Glory...'] },
  ];
  const promoted = normalizeDisplayBlocks(legacyFlattened, 'Canticle · Ephesians 1:3-10');
  const promotedVerses = promoted.filter((b) => b.type === 'verse');
  assert.equal(promotedVerses.length, 3);
  assert.deepEqual(
    promotedVerses.map((v) => v.role),
    ['CHOIR_1', 'CHOIR_2', 'CHOIR_1']
  );
  assert.equal(promotedVerses[2].lines?.[0].includes('Glory...'), false);

  // Full corpus guardrail: ZERO EN Canticles in season-advent-christmas.json or commons.json
  // have flattened body paragraphs (Daniel 3, Ephesians 1, Revelation 15, Philippians 2, Colossians 1, etc.)
  const enDir = path.resolve(process.cwd(), 'public/data/kpv-book-en');
  for (const file of fs.readdirSync(enDir).filter((f) => f.endsWith('.json') && f !== 'index.json')) {
    const json = JSON.parse(fs.readFileSync(path.join(enDir, file), 'utf8'));
    const walk = (node: unknown) => {
      if (!node || typeof node !== 'object') return;
      if (Array.isArray(node)) {
        node.forEach(walk);
        return;
      }
      const obj = node as Record<string, unknown>;
      if (typeof obj.title === 'string' && Array.isArray(obj.blocks)) {
        const isCanticle =
          /canticle/i.test(obj.title) &&
          !/gospel\s+canticle|benedictus|magnificat|nunc\s+dimittis/i.test(obj.title);
        if (isCanticle) {
          const norm = normalizeDisplayBlocks(obj.blocks as StructuredLiturgyBlock[], obj.title);
          const badParas = norm.filter(
            (b) => b.type === 'paragraph' && !b.label && (b.text?.length ?? 0) > 40
          );
          assert.equal(
            badParas.length,
            0,
            `${file} / ${obj.title} must not contain flattened paragraph body blocks`
          );
        }
      }
      for (const [k, v] of Object.entries(obj)) {
        if (k !== 'blocks') walk(v);
      }
    };
    walk(json);
  }
});

test('3. Intercessions response renders italic with crimson ℟. (EN) and Đ: (VI) labels', () => {
  const enRespBlock: StructuredLiturgyBlock = {
    type: 'rubric',
    label: 'INTERCESSION_RESPONSE',
    text: 'Lord, you are our example and our savior.',
  };
  const enHtml = renderToStaticMarkup(
    React.createElement(SingleBlockView, {
      block: enRespBlock,
      lang: 'en',
      showRubrics: true,
      readingLayout: 'CHOIR',
    })
  );
  assert.ok(enHtml.includes('data-liturgy-block="intercession-response"'));
  assert.ok(enHtml.includes('℟.'), 'EN intercession response must show ℟. label');
  assert.ok(enHtml.includes('var(--v-rubric)'), 'Response label must use rubric crimson color');
  assert.ok(enHtml.includes('italic'), 'EN intercession response must be italic');
  assert.ok(enHtml.includes('Lord, you are our example and our savior.'));

  const viRespBlock: StructuredLiturgyBlock = {
    type: 'rubric',
    label: 'INTERCESSION_RESPONSE',
    text: 'Lạy Chúa, xin nhậm lời chúng con.',
  };
  const viHtml = renderToStaticMarkup(
    React.createElement(SingleBlockView, {
      block: viRespBlock,
      lang: 'vi',
      showRubrics: true,
      readingLayout: 'CHOIR',
    })
  );
  assert.ok(viHtml.includes('Đ:'), 'VI intercession response must show Đ: label');
  assert.ok(viHtml.includes('var(--v-rubric)'));
  assert.ok(viHtml.includes('italic'));
  assert.ok(viHtml.includes('Lạy Chúa, xin nhậm lời chúng con.'));
});

test('4. Intercessions two-part petition splitter handles :, —, –, -, \\n, and smart comma rules (EN & VI), rendering upright Part 1 and indented bordered italic Part 2', () => {
  // 4a. Direct splitPetitionTwoParts checks across ALL separator styles
  assert.deepEqual(
    splitPetitionTwoParts(
      'Christ, you made yourself subject to Mary and Joseph: teach us to respect and obey whoever holds rightful authority.'
    ),
    [
      'Christ, you made yourself subject to Mary and Joseph:',
      'teach us to respect and obey whoever holds rightful authority.',
    ]
  );

  assert.deepEqual(
    splitPetitionTwoParts(
      'Christ, after three days your anxious parents found you in your Father’s house, teach all to seek first the kingdom of God.'
    ),
    [
      'Christ, after three days your anxious parents found you in your Father’s house,',
      'teach all to seek first the kingdom of God.',
    ]
  );

  assert.deepEqual(
    splitPetitionTwoParts(
      'You loved your parents and they loved you, may every family stand firm and peaceful in mutual love.'
    ),
    [
      'You loved your parents and they loved you,',
      'may every family stand firm and peaceful in mutual love.',
    ]
  );

  assert.deepEqual(
    splitPetitionTwoParts(
      'Savior of the world, you shed your blood for our redemption, grant peace to the whole world.'
    ),
    [
      'Savior of the world, you shed your blood for our redemption,',
      'grant peace to the whole world.',
    ]
  );

  assert.deepEqual(
    splitPetitionTwoParts(
      'Lord Jesus, you rose from the dead — welcome our departed brothers and sisters into eternal joy.'
    ),
    [
      'Lord Jesus, you rose from the dead',
      '– welcome our departed brothers and sisters into eternal joy.',
    ]
  );

  assert.deepEqual(
    splitPetitionTwoParts(
      'Lạy Chúa Giê-su, Chúa đã vâng phục Đức Maria và Thánh Giuse, xin dạy chúng con biết sống khiêm nhường.'
    ),
    [
      'Lạy Chúa Giê-su, Chúa đã vâng phục Đức Maria và Thánh Giuse,',
      'xin dạy chúng con biết sống khiêm nhường.',
    ]
  );

  assert.deepEqual(
    splitPetitionTwoParts(
      'Chúa đã lập gia đình Nadarét làm gương mẫu, nguyện xin cho mọi gia đình được sống hiệp nhất yêu thương.'
    ),
    [
      'Chúa đã lập gia đình Nadarét làm gương mẫu,',
      'nguyện xin cho mọi gia đình được sống hiệp nhất yêu thương.',
    ]
  );

  assert.deepEqual(
    splitPetitionTwoParts(
      'Lạy Chúa là ánh sáng muôn dân, ước gì mọi người nhận biết tình thương cứu độ của Chúa.'
    ),
    [
      'Lạy Chúa là ánh sáng muôn dân,',
      'ước gì mọi người nhận biết tình thương cứu độ của Chúa.',
    ]
  );

  // 4b. Actual Holy Family First Vespers EN Intercessions (2026-12-26 /en/liturgy/2026-12-26/first-vespers)
  const advPath = path.resolve(
    process.cwd(),
    'public/data/kpv-book-en/season-advent-christmas.json'
  );
  const advData = JSON.parse(fs.readFileSync(advPath, 'utf8'));
  const ep1 = advData.entriesById['christmas-holy-family'].hours.EVENING_PRAYER_1;
  const interSec = ep1.find((s: { title: string }) => /^Intercessions/i.test(s.title));
  assert.ok(interSec, 'Holy Family First Vespers must include Intercessions');

  const formatted = formatIntercessionsBlocks(interSec.blocks);
  assert.equal(formatted[0].type, 'paragraph');
  assert.equal(formatted[1].type, 'rubric');
  assert.equal(formatted[1].label, 'INTERCESSION_RESPONSE');
  assert.equal(formatted[1].text, 'Lord, you are our example and our savior.');

  const petitions = formatted.filter((b) => b.type === 'verse' && b.label === 'PETITION');
  assert.equal(petitions.length, 5);
  for (const p of petitions) {
    assert.equal(p.lines?.length, 2, `Every petition must split cleanly into 2 parts: ${JSON.stringify(p.lines)}`);
    assert.equal(p.people, 'Lord, you are our example and our savior.');
  }

  // Specifically verify the comma-separated 4th petition
  assert.equal(
    petitions[3].lines?.[0],
    'Christ, after three days your anxious parents found you in your Father’s house,'
  );
  assert.equal(petitions[3].lines?.[1], 'teach all to seek first the kingdom of God.');

  // 4c. Actual React SSR markup for a 2-part PETITION:
  // Part 1 upright (`not-italic`), NOT inside `border-l-2`;
  // Part 2 indented on separate line with `border-l-2` AND `italic`!
  const petHtml = renderToStaticMarkup(
    React.createElement(SingleBlockView, {
      block: petitions[3],
      lang: 'en',
      showRubrics: true,
      readingLayout: 'CHOIR',
    })
  );
  const part1Match = petHtml.match(/<p[^>]*data-liturgy-block="petition-part-1"[^>]*>([\s\S]*?)<\/p>/);
  const part2Match = petHtml.match(/<div[^>]*data-liturgy-block="petition-part-2"[^>]*>([\s\S]*?)<\/div>/);
  assert.ok(part1Match, 'Must render dedicated petition-part-1 element');
  assert.ok(part2Match, 'Must render dedicated petition-part-2 element');
  assert.ok(part1Match[0].includes('not-italic'), 'Part 1 must be upright (not-italic)');
  assert.equal(part1Match[0].includes('border-l-2'), false, 'Part 1 must NOT share Part 2 vertical border');
  assert.ok(part2Match[0].includes('border-l-2'), 'Part 2 must have left vertical border (border-l-2)');
  assert.ok(part2Match[0].includes('italic'), 'Part 2 must be italic');
  assert.ok(petHtml.includes('data-liturgy-block="petition-response"'));
  assert.ok(petHtml.includes('℟.'));
});

test('5. Compline Nunc Dimittis (EN & VI) — all 7 days have proper separated stanzas, single Doxology, closing Antiphon, and 0 <em> tags', () => {
  const enComplinePath = path.resolve(process.cwd(), 'public/data/kpv-book-en/compline.json');
  const enCompline = JSON.parse(fs.readFileSync(enComplinePath, 'utf8'));

  const expectedEnStanzas: string[][] = [
    ['Lord, now you let your servant go in peace;', 'your word has been fulfilled:'],
    [
      'my own eyes have seen the salvation',
      'which you have prepared in the sight of every people:',
    ],
    ['a light to reveal you to the nations', 'and the glory of your people Israel.'],
  ];

  for (const dayKey of ['0', '1', '2', '3', '4', '5', '6']) {
    const day = enCompline.days[dayKey];
    assert.ok(day, `EN compline.json must include day ${dayKey}`);
    const nunc = day.sections.find((s: { title?: string }) =>
      /Canticle\s+of\s+Simeon|Nunc\s+Dimittis/i.test(s.title ?? '')
    );
    assert.ok(nunc, `EN compline.json day ${dayKey} must include Canticle of Simeon (Nunc Dimittis)`);

    // Verify raw JSON blocks have exact 3 verse stanzas (2 lines each), verbatim text, 1 Doxology, 2 Antiphons
    const rawVerses = (nunc.blocks as StructuredLiturgyBlock[]).filter((b) => b.type === 'verse');
    assert.equal(rawVerses.length, 3, `EN day ${dayKey} Nunc Dimittis must have exactly 3 verse stanzas`);
    assert.deepEqual(
      rawVerses.map((v) => v.stanza),
      [1, 2, 3],
      `EN day ${dayKey} Nunc Dimittis stanzas must be numbered 1, 2, 3`
    );
    assert.deepEqual(
      rawVerses.map((v) => v.lines),
      expectedEnStanzas,
      `EN day ${dayKey} Nunc Dimittis must keep 100% verbatim lines split 2-2-2`
    );

    // Verify normalized + closed blocks preserve 3 stanzas with alternating CHOIR_1 / CHOIR_2 / CHOIR_1
    const normalized = normalizeDisplayBlocks(nunc.blocks, nunc.title);
    const closed = enrichPsalmCanticleClosingBlocks(normalized, {
      sectionTitle: nunc.title,
      sectionCitation: nunc.citation,
      lang: 'en',
    });

    const normVerses = closed.filter((b) => b.type === 'verse');
    assert.equal(normVerses.length, 3, `Normalized EN day ${dayKey} Nunc Dimittis must have 3 stanzas`);
    assert.deepEqual(
      normVerses.map((v) => v.role),
      ['CHOIR_1', 'CHOIR_2', 'CHOIR_1'],
      `EN day ${dayKey} Nunc Dimittis must alternate CHOIR_1 / CHOIR_2 / CHOIR_1`
    );
    for (const v of normVerses) {
      assert.equal(v.lines?.length, 2, `Each EN day ${dayKey} Nunc Dimittis stanza must have 2 lines`);
    }

    // Exactly 1 Glory to the Father + opening and closing Antiphon
    const doxologies = closed.filter(
      (b) =>
        b.type === 'doxology' ||
        /Glory\s+(?:be\s+)?to\s+the\s+Father/i.test([b.text, ...(b.lines ?? [])].filter(Boolean).join(' '))
    );
    assert.equal(doxologies.length, 1, `EN day ${dayKey} Nunc Dimittis must have exactly 1 Glory to the Father`);
    assert.equal(closed[0]?.type, 'antiphon', `EN day ${dayKey} Nunc Dimittis must open with Antiphon`);
    assert.equal(closed[closed.length - 1]?.type, 'antiphon', `EN day ${dayKey} Nunc Dimittis must close with repeated Antiphon`);

    // Render every stanza via React SSR SingleBlockView: 0 <em> or <i> tags and alternating choir shading
    const renderedStanzas = normVerses.map((v) =>
      renderToStaticMarkup(
        React.createElement(SingleBlockView, {
          block: v,
          lang: 'en',
          showRubrics: true,
          readingLayout: 'CHOIR',
        })
      )
    );
    for (const html of renderedStanzas) {
      assert.equal(/<em\b|<i\b/i.test(html), false, `EN day ${dayKey} Nunc Dimittis stanza must emit 0 <em>/<i> tags`);
      assert.ok(html.includes('data-liturgy-block="stanza"'));
    }
    assert.ok(renderedStanzas[0].includes('data-choir-role="CHOIR_1"'));
    assert.ok(renderedStanzas[1].includes('data-choir-role="CHOIR_2"'));
    assert.ok(renderedStanzas[1].includes('background-color:var(--v-bg-secondary)'));
    assert.ok(renderedStanzas[2].includes('data-choir-role="CHOIR_1"'));
  }

  // Verify VI compline.json across all 7 days keeps its 2 clean stanzas, preserves '*', and renders 0 <em> tags
  const viComplinePath = path.resolve(process.cwd(), 'public/data/kpv-book/compline.json');
  const viCompline = JSON.parse(fs.readFileSync(viComplinePath, 'utf8'));
  for (const dayKey of ['0', '1', '2', '3', '4', '5', '6']) {
    const day = viCompline.days[dayKey];
    assert.ok(day, `VI compline.json must include day ${dayKey}`);
    const nunc = day.sections.find((s: { title?: string }) =>
      /Nunc\s+dimittis|Muôn\s+lạy\s+Chúa/i.test(s.title ?? '')
    );
    assert.ok(nunc, `VI compline.json day ${dayKey} must include Nunc Dimittis`);

    const verses = (nunc.blocks as StructuredLiturgyBlock[]).filter((b) => b.type === 'verse');
    assert.equal(verses.length, 2, `VI day ${dayKey} Nunc Dimittis must keep 2 separated stanzas`);
    assert.deepEqual(
      verses.map((v) => v.role),
      ['CHOIR_1', 'CHOIR_2']
    );
    assert.ok(
      verses[1].lines?.some((ln) => ln.includes('*')),
      `VI day ${dayKey} Nunc Dimittis stanza 2 must preserve liturgical pause '*'`
    );
    for (const blk of nunc.blocks as StructuredLiturgyBlock[]) {
      const html = renderToStaticMarkup(
        React.createElement(SingleBlockView, {
          block: blk,
          lang: 'vi',
          showRubrics: true,
          readingLayout: 'CHOIR',
        })
      );
      assert.equal(
        /<em\b|<i\b/i.test(html),
        false,
        `VI day ${dayKey} Nunc Dimittis block must emit 0 <em>/<i> tags from '*'`
      );
    }
  }
});

test('6. Schema & branch guardrails — DATA_SCHEMA_VERSION is 2026.12.28.1 and BRANCH_MIGRATION_SCHEMA_VERSION remains 2026.12.17.1', () => {
  assert.equal(DATA_SCHEMA_VERSION, '2026.12.28.1');
  assert.equal(BRANCH_MIGRATION_SCHEMA_VERSION, '2026.12.17.1');
});
