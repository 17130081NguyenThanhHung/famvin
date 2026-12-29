import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  formatIntercessionsBlocks,
  isIntercessionsTitle,
  mergeSplitIntercessionBlocks,
  normalizeDisplayBlocks,
} from './liturgy-block-format';
import { SingleBlockView } from '../components/liturgy/StructuredLiturgyRenderer';
import {
  BRANCH_MIGRATION_SCHEMA_VERSION,
  DATA_SCHEMA_VERSION,
} from '../services/data-schema-version';
import type { StructuredLiturgyBlock } from '../types/liturgy';

const ROOT_DIR = process.cwd();
const EN_DIR = path.resolve(ROOT_DIR, 'public/data/kpv-book-en');
const VI_DIR = path.resolve(ROOT_DIR, 'public/data/kpv-book');

const OR_DIVIDER_RE = /^(?:Or|Hoặc)\s*:?$/i;
const PETITION_DASH_RE = /\s[-–—]\s?|,\s*[-–—]\s*/;
const DANGLING_END_RE =
  /(?:[,;]|\b(?:was|is|are|were|that|which|who|whom|whose|to|in|of|for|by|with|from|and|or|the|a|an|your|our|his|her|their|của|là|mà|để|cho|và|với|trong|trên|bởi|từ|về|khi|như|vì))$/i;

function normCompare(s?: string): string {
  return (s ?? '')
    .trim()
    .replace(/^(?:℟\.?|R\.\/?|Đ:?)\s*/i, '')
    .replace(/[.!?:;,\s]+$/g, '')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

function collectIntercessionSections(dir: string) {
  const files = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.json') && f !== 'index.json')
    .sort();
  const sections: Array<{
    file: string;
    loc: string;
    id: string;
    title: string;
    blocks: StructuredLiturgyBlock[];
  }> = [];

  for (const file of files) {
    const json = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
    const walk = (node: unknown, loc: string) => {
      if (!node || typeof node !== 'object') return;
      if (Array.isArray(node)) {
        node.forEach((item, idx) => walk(item, `${loc}[${idx}]`));
        return;
      }
      const obj = node as Record<string, unknown>;
      if (
        typeof obj.title === 'string' &&
        Array.isArray(obj.blocks) &&
        isIntercessionsTitle(obj.title)
      ) {
        sections.push({
          file,
          loc,
          id: typeof obj.id === 'string' ? obj.id : obj.title,
          title: obj.title,
          blocks: obj.blocks as StructuredLiturgyBlock[],
        });
      }
      for (const [k, v] of Object.entries(obj)) {
        if (k !== 'blocks') {
          walk(v, loc ? `${loc}.${k}` : k);
        }
      }
    };
    walk(json, '');
  }
  return { files, sections };
}

test('1. Full corpus audit (EN & VI): 0 mid-sentence R./Đ:, 0 duplicate consecutive R./Đ:, 0 orphan opening paragraphs, 0 "forseen" typos', () => {
  for (const [lang, dir] of [
    ['en', EN_DIR],
    ['vi', VI_DIR],
  ] as const) {
    const { files, sections } = collectIntercessionSections(dir);
    assert.ok(sections.length >= 400, `${lang} must scan all Intercessions sections (got ${sections.length})`);

    // Check spelling typo "forseen" across every EN JSON file
    if (lang === 'en') {
      for (const file of files) {
        const raw = fs.readFileSync(path.join(dir, file), 'utf8');
        assert.equal(
          /\bforseen\b/i.test(raw),
          false,
          `${file} must contain 0 occurrences of misspelled "forseen"`
        );
      }
    }

    for (const sec of sections) {
      // 1a. Raw JSON must have 0 orphan opening paragraphs or split fragments
      const merged = mergeSplitIntercessionBlocks(sec.blocks);
      assert.equal(
        merged.length,
        sec.blocks.length,
        `[${lang}] ${sec.file} :: ${sec.loc} (${sec.id}) must have 0 orphan/split raw Intercessions blocks`
      );

      // 1b. Formatted output checks
      const formatted = formatIntercessionsBlocks(sec.blocks);
      const petitions = formatted.filter((b) => b.type === 'verse' && b.label === 'PETITION');

      for (let i = 0; i < formatted.length; i += 1) {
        const cur = formatted[i];
        const prev = i > 0 ? formatted[i - 1] : null;

        // Zero consecutive duplicate INTERCESSION_RESPONSE blocks
        if (
          cur.type === 'rubric' &&
          cur.label === 'INTERCESSION_RESPONSE' &&
          prev &&
          prev.type === 'rubric' &&
          prev.label === 'INTERCESSION_RESPONSE'
        ) {
          assert.fail(`[${lang}] ${sec.file} :: ${sec.loc} has consecutive duplicate INTERCESSION_RESPONSE blocks`);
        }

        if (cur.type === 'verse' && cur.label === 'PETITION') {
          const lines = cur.lines && cur.lines.length > 0 ? cur.lines : cur.text ? [cur.text] : [];
          const firstLine = (lines[0] ?? '').trim();
          const lastLine = (lines[lines.length - 1] ?? '').trim();
          const hasResp = Boolean(cur.people && cur.people.trim());

          // Never turn "Or:" / "Hoặc:" into a petition
          assert.equal(
            OR_DIVIDER_RE.test(firstLine) || OR_DIVIDER_RE.test(lastLine),
            false,
            `[${lang}] ${sec.file} :: ${sec.loc} turned Or:/Hoặc: into a PETITION`
          );

          // Never insert R./Đ: after a dangling comma, semicolon, or EN/VI connector word
          if (hasResp) {
            assert.equal(
              DANGLING_END_RE.test(lastLine),
              false,
              `[${lang}] ${sec.file} :: ${sec.loc} inserted R./Đ: after dangling line: "${lastLine}"`
            );
            assert.notEqual(
              normCompare(lastLine),
              normCompare(cur.people),
              `[${lang}] ${sec.file} :: ${sec.loc} duplicated response text in petition line: "${lastLine}"`
            );
          }

          // Never start a petition with a lowercase split fragment
          assert.equal(
            /^\p{Ll}/u.test(firstLine) && !/^[-–—]/.test(firstLine),
            false,
            `[${lang}] ${sec.file} :: ${sec.loc} has lowercase-starting split petition: "${firstLine}"`
          );
        }
      }

      // Raw check: zero paragraphs without dash directly preceding a response after Intro/Refrain
      let state: 'INTRO' | 'RESP' | 'PET' = 'INTRO';
      for (let i = 0; i < sec.blocks.length; i += 1) {
        const b = sec.blocks[i];
        const next = sec.blocks[i + 1];
        const txt = (b.text ?? '').trim();
        if ((b.type === 'paragraph' || b.type === 'rubric') && OR_DIVIDER_RE.test(txt)) {
          state = 'INTRO';
          continue;
        }
        if (b.type === 'rubric') continue;
        if (state === 'INTRO') {
          state = b.type === 'response' ? 'PET' : sec.blocks.length === 1 ? 'PET' : 'RESP';
          continue;
        }
        if (state === 'RESP') {
          if (b.type === 'antiphon') {
            const nextText = typeof next?.text === 'string' ? next.text : '';
            const isIntroCont =
              Boolean(next) &&
              next.type === 'paragraph' &&
              Boolean(nextText) &&
              !PETITION_DASH_RE.test(nextText) &&
              nextText.trim().length <= 140 &&
              (txt.endsWith(':') || /^(?:Let\s+us|Now\s+let\s+us|We\s+worship\s+him)/i.test(txt)) &&
              i + 2 < sec.blocks.length;
            if (!isIntroCont) state = 'PET';
            continue;
          }
          if (b.type === 'paragraph' && !PETITION_DASH_RE.test(txt) && txt.length <= 160 && i + 1 < sec.blocks.length) {
            state = 'PET';
            continue;
          }
          state = 'PET';
        }
        if (b.type === 'paragraph' && next && next.type === 'response' && !PETITION_DASH_RE.test(txt)) {
          assert.fail(
            `[${lang}] ${sec.file} :: ${sec.loc} still has orphan paragraph before response at [${i}]: "${txt}"`
          );
        }
      }

      // Sanity: responses on petitions never exceed petition count
      const respCount = petitions.filter((p) => Boolean(p.people?.trim())).length;
      assert.ok(respCount <= petitions.length);
    }
  }
});

test('2. Runtime defensive guard (formatIntercessionsBlocks & mergeSplitIntercessionBlocks) automatically merges unnormalized split EN & VI petitions before inserting R./Đ:', () => {
  // 2a. Raw unnormalized split EN blocks (exact historical christmas-12-29 bug shape)
  const rawBrokenEn: StructuredLiturgyBlock[] = [
    {
      type: 'paragraph',
      text: 'Because God has been merciful to us and sent his Son to us, the Prince of peace, let us cry out with confidence:',
    },
    { type: 'paragraph', text: 'Peace to his people on earth.' },
    { type: 'paragraph', text: 'Almighty God, Father of the Lord, Jesus Christ,' },
    {
      type: 'response',
      role: 'ALL',
      leader: 'the Church now celebrates your saving love,',
      people: 'graciously receive our praise.',
    },
    { type: 'paragraph', text: 'In praise of your Son whose coming was' },
    { type: 'paragraph', text: 'joyously foreseen by Abraham, hoped for by the patriarchs,' },
    {
      type: 'response',
      role: 'ALL',
      leader: 'announced by the prophets and yearned for by the Gentiles,',
      people: 'save the whole people of Israel.',
    },
    { type: 'paragraph', text: 'Or:' },
    { type: 'paragraph', text: 'Let us pray to Christ the Lord:' },
    { type: 'paragraph', text: 'Lord, have mercy.' },
    {
      type: 'response',
      role: 'ALL',
      leader: 'You once took on the weakness of our human condition,',
      people: 'be light now for those who do not see, strength for the wavering',
    },
    { type: 'paragraph', text: 'and comfort for the troubled heart.' },
  ];

  const formattedEn = formatIntercessionsBlocks(rawBrokenEn);
  const enPetitions = formattedEn.filter((b) => b.type === 'verse' && b.label === 'PETITION');
  assert.equal(enPetitions.length, 3, 'Must merge split opening & trailing paragraphs into exact 3 complete petitions');

  assert.equal(
    enPetitions[0].lines?.[0],
    'Almighty God, Father of the Lord, Jesus Christ, the Church now celebrates your saving love,'
  );
  assert.equal(enPetitions[0].lines?.[1], 'graciously receive our praise.');
  assert.equal(enPetitions[0].people, 'Peace to his people on earth.');

  assert.equal(
    enPetitions[1].lines?.[0],
    'In praise of your Son whose coming was joyously foreseen by Abraham, hoped for by the patriarchs, announced by the prophets and yearned for by the Gentiles,'
  );
  assert.equal(enPetitions[1].lines?.[1], 'save the whole people of Israel.');
  assert.equal(enPetitions[1].people, 'Peace to his people on earth.');

  // Trailing continuation merged onto Part 2 without inserting extra R.
  assert.equal(
    enPetitions[2].lines?.[1],
    'be light now for those who do not see, strength for the wavering and comfort for the troubled heart.'
  );
  assert.equal(enPetitions[2].people, 'Lord, have mercy.');

  // "Or:" remains a NOTE rubric, never a petition with R.
  const orNote = formattedEn.find((b) => b.type === 'rubric' && b.label === 'NOTE' && b.text === 'Or:');
  assert.ok(orNote, 'Or: divider must be preserved as NOTE rubric without R.');

  // 2b. Raw unnormalized split VI blocks (dangling VI connector words + detached dash clause)
  const rawBrokenVi: StructuredLiturgyBlock[] = [
    { type: 'paragraph', text: 'Chúng ta hãy tha thiết dâng lời cầu xin:' },
    { type: 'paragraph', text: 'Lạy Chúa, xin nhậm lời chúng con.' },
    { type: 'paragraph', text: 'Lạy Chúa là ánh sáng của' },
    { type: 'paragraph', text: 'muôn dân, đã đến để' },
    { type: 'paragraph', text: 'cứu độ nhân loại, – xin soi sáng tâm hồn chúng con.' },
    { type: 'paragraph', text: 'Xin Chúa thương ban bình an cho thế giới,' },
    { type: 'paragraph', text: '– để mọi người sống yêu thương hiệp nhất.' },
    { type: 'paragraph', text: 'Hoặc:' },
    { type: 'paragraph', text: 'Ta hãy khẩn cầu Chúa:' },
    { type: 'paragraph', text: 'Xin Chúa thương xót chúng con.' },
    { type: 'paragraph', text: 'Xin giữ gìn Hội Thánh Chúa luôn trung thành với Tin Mừng.' },
  ];

  const formattedVi = formatIntercessionsBlocks(rawBrokenVi);
  const viPetitions = formattedVi.filter((b) => b.type === 'verse' && b.label === 'PETITION');
  assert.equal(viPetitions.length, 3, 'Must merge split VI connector/dash blocks into exact 3 complete petitions');
  assert.equal(
    viPetitions[0].lines?.[0],
    'Lạy Chúa là ánh sáng của muôn dân, đã đến để cứu độ nhân loại'
  );
  assert.equal(viPetitions[0].lines?.[1], '– xin soi sáng tâm hồn chúng con.');
  assert.equal(viPetitions[0].people, 'Lạy Chúa, xin nhậm lời chúng con.');

  assert.equal(viPetitions[1].lines?.[0], 'Xin Chúa thương ban bình an cho thế giới');
  assert.equal(viPetitions[1].lines?.[1], '– để mọi người sống yêu thương hiệp nhất.');
  assert.equal(viPetitions[1].people, 'Lạy Chúa, xin nhậm lời chúng con.');

  assert.equal(viPetitions[2].people, 'Xin Chúa thương xót chúng con.');

  // 2c. SingleBlockView renders exact 1 ℟. per complete petition and suppresses duplicate response
  const renderedHtml = renderToStaticMarkup(
    React.createElement(SingleBlockView, {
      block: enPetitions[1],
      lang: 'en',
      showRubrics: true,
      readingLayout: 'CHOIR',
    })
  );
  assert.equal((renderedHtml.match(/℟\./g) ?? []).length, 1);
  assert.ok(renderedHtml.includes('Peace to his people on earth.'));
});

test('3. 2026-12-29 EN Morning Prayer has exact 4 petitions, 4 "R. Peace to his people on earth." responses, and uses "foreseen"; Evening Prayer has exact 5 petitions with 1 R. each', () => {
  const advJson = JSON.parse(
    fs.readFileSync(path.join(EN_DIR, 'season-advent-christmas.json'), 'utf8')
  );
  const dec29 = advJson.entriesById['christmas-12-29'];
  assert.ok(dec29, 'season-advent-christmas.json must include christmas-12-29');

  // 3a. Morning Prayer
  const mpInter = (dec29.hours.MORNING_PRAYER as Array<{ title: string; blocks: StructuredLiturgyBlock[] }>).find(
    (s) => /^Intercessions/i.test(s.title)
  );
  assert.ok(mpInter, '2026-12-29 EN Morning Prayer must include Intercessions');

  const mpFormatted = normalizeDisplayBlocks(mpInter.blocks, mpInter.title);
  const mpRefrain = mpFormatted.filter(
    (b) => b.type === 'rubric' && b.label === 'INTERCESSION_RESPONSE'
  );
  assert.equal(mpRefrain.length, 1, 'Morning Prayer must have exactly 1 header INTERCESSION_RESPONSE');
  assert.equal(mpRefrain[0].text, 'Peace to his people on earth.');

  const mpPetitions = mpFormatted.filter((b) => b.type === 'verse' && b.label === 'PETITION');
  assert.equal(mpPetitions.length, 4, '2026-12-29 EN Morning Prayer must have exactly 4 petitions');

  const mpResponses = mpPetitions.map((p) => p.people);
  assert.deepEqual(mpResponses, [
    'Peace to his people on earth.',
    'Peace to his people on earth.',
    'Peace to his people on earth.',
    'Peace to his people on earth.',
  ]);

  const mpFullText = mpPetitions.flatMap((p) => p.lines ?? []).join(' ');
  assert.ok(mpFullText.includes('foreseen'), '2026-12-29 EN Morning Prayer must use "foreseen"');
  assert.equal(/\bforseen\b/i.test(mpFullText), false, '2026-12-29 EN Morning Prayer must NOT contain "forseen"');

  for (const p of mpPetitions) {
    assert.equal(p.lines?.length, 2, 'Each Morning Prayer petition must split cleanly into 2 parts');
    assert.equal(
      DANGLING_END_RE.test((p.lines?.[1] ?? '').trim()),
      false,
      `Petition must not end on dangling token: ${JSON.stringify(p.lines)}`
    );
  }

  // 3b. Evening Prayer (EVENING_PRAYER_2)
  const epInter = (dec29.hours.EVENING_PRAYER_2 as Array<{ title: string; blocks: StructuredLiturgyBlock[] }>).find(
    (s) => /^Intercessions/i.test(s.title)
  );
  assert.ok(epInter, '2026-12-29 EN Evening Prayer must include Intercessions');

  const epFormatted = normalizeDisplayBlocks(epInter.blocks, epInter.title);
  const epRefrain = epFormatted.filter(
    (b) => b.type === 'rubric' && b.label === 'INTERCESSION_RESPONSE'
  );
  assert.equal(epRefrain.length, 1);
  assert.equal(epRefrain[0].text, 'God of compassion, take pity on us.');

  const epPetitions = epFormatted.filter((b) => b.type === 'verse' && b.label === 'PETITION');
  assert.equal(epPetitions.length, 5, '2026-12-29 EN Evening Prayer must have exactly 5 petitions');
  for (const p of epPetitions) {
    assert.equal(p.lines?.length, 2);
    assert.equal(p.people, 'God of compassion, take pity on us.');
  }
});

test('4. Schema version guardrails remain untouched', () => {
  assert.equal(DATA_SCHEMA_VERSION, '2026.12.28.1');
  assert.equal(BRANCH_MIGRATION_SCHEMA_VERSION, '2026.12.17.1');
});
