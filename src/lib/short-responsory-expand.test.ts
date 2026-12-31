import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  expandCompactShortResponsoryTurns,
  formatResponsoryBlocks,
  normalizeDisplayBlocks,
} from './liturgy-block-format';
import { StructuredLiturgyRenderer } from '../components/liturgy/StructuredLiturgyRenderer';
import type { StructuredLiturgyBlock } from '../types/liturgy';

const SIX_TURN_LABELS = [
  'RESPONSORY_X',
  'RESPONSORY_D',
  'RESPONSORY_X',
  'RESPONSORY_D',
  'RESPONSORY_X',
  'RESPONSORY_D',
] as const;

describe('expandCompactShortResponsoryTurns & unified X/Đ (V./R.) rendering', () => {
  it('Shape A: expands standard XĐ A * B + X C * (and Easter Ha-lê-lui-a, typo Đ C *, no-asterisk, trailing doxology) into exact 6 turns with zero "*" left over', () => {
    // 1. Standard VI XĐ A * B + X C *
    const standard = expandCompactShortResponsoryTurns(
      [
        {
          type: 'paragraph',
          text: 'XĐ Lạy Đức Ki-tô, Con Chúa Trời hằng sống, * xin thương xót chúng con. X Ngài ngự bên hữu Đức Chúa Cha. *',
        },
      ],
      'vi'
    );
    assert.equal(standard.length, 6);
    assert.deepEqual(
      standard.map((b) => b.label),
      [...SIX_TURN_LABELS]
    );
    assert.equal(standard[0].text, 'Lạy Đức Ki-tô, Con Chúa Trời hằng sống, xin thương xót chúng con.');
    assert.equal(standard[1].text, 'Lạy Đức Ki-tô, Con Chúa Trời hằng sống, xin thương xót chúng con.');
    assert.equal(standard[2].text, 'Ngài ngự bên hữu Đức Chúa Cha.');
    // verseC ends with '.', so partB first letter is capitalized
    assert.equal(standard[3].text, 'Xin thương xót chúng con.');
    assert.equal(
      standard[4].text,
      'Vinh danh Chúa Cha và Chúa Con, cùng vinh danh Thánh Thần Thiên Chúa,'
    );
    assert.equal(standard[5].text, 'Lạy Đức Ki-tô, Con Chúa Trời hằng sống, xin thương xót chúng con.');
    for (const blk of standard) {
      assert.equal(blk.text?.includes('*'), false, `Unexpected "*" in "${blk.text}"`);
    }

    // 2. Mid-sentence comma verseC keeps original lowercase casing of partB
    const midSentence = expandCompactShortResponsoryTurns(
      [
        {
          type: 'paragraph',
          text: 'XĐ Lạy Đức Ki-tô, Con Chúa Trời hằng sống, * xin thương xót chúng con. X Ngài ngự bên hữu Đức Chúa Cha, *',
        },
      ],
      'vi'
    );
    assert.equal(midSentence.length, 6);
    assert.equal(midSentence[2].text, 'Ngài ngự bên hữu Đức Chúa Cha,');
    assert.equal(midSentence[3].text, 'xin thương xót chúng con.');

    // 3. Easter Ha-lê-lui-a. Ha-lê-lui-a.
    const easter = expandCompactShortResponsoryTurns(
      [
        {
          type: 'paragraph',
          text: 'XĐ Ngôi Lời đã làm người, * Ha-lê-lui-a. Ha-lê-lui-a. X Và ở giữa chúng ta. *',
        },
      ],
      'vi'
    );
    assert.equal(easter.length, 6);
    assert.deepEqual(
      easter.map((b) => b.label),
      [...SIX_TURN_LABELS]
    );
    assert.equal(easter[0].text, 'Ngôi Lời đã làm người, Ha-lê-lui-a. Ha-lê-lui-a.');
    assert.equal(easter[1].text, 'Ngôi Lời đã làm người, Ha-lê-lui-a. Ha-lê-lui-a.');
    assert.equal(easter[2].text, 'Và ở giữa chúng ta.');
    assert.equal(easter[3].text, 'Ha-lê-lui-a. Ha-lê-lui-a.');
    assert.equal(easter[5].text, 'Ngôi Lời đã làm người, Ha-lê-lui-a. Ha-lê-lui-a.');
    for (const blk of easter) {
      assert.equal(blk.text?.includes('*'), false);
    }

    // 4. Typo "Đ C *" after "XĐ" (real season-advent-christmas.json case)
    const typoD = expandCompactShortResponsoryTurns(
      [
        {
          type: 'paragraph',
          text: 'XĐ Lạy Chúa, Chúa đã đặt các ngài làm thủ lãnh * trên khắp cõi trần gian. Đ Danh thánh Chúa, các ngài sẽ rao truyền. *',
        },
      ],
      'vi'
    );
    assert.equal(typoD.length, 6);
    assert.deepEqual(
      typoD.map((b) => b.label),
      [...SIX_TURN_LABELS]
    );
    assert.equal(
      typoD[0].text,
      'Lạy Chúa, Chúa đã đặt các ngài làm thủ lãnh trên khắp cõi trần gian.'
    );
    assert.equal(typoD[2].text, 'Danh thánh Chúa, các ngài sẽ rao truyền.');
    assert.equal(typoD[3].text, 'Trên khắp cõi trần gian.');
    for (const blk of typoD) {
      assert.equal(blk.text?.includes('*'), false);
    }

    // 5. XĐ without "*" falls back to clause after last comma, and drops trailing doxology block
    const noStarWithDox = expandCompactShortResponsoryTurns(
      [
        {
          type: 'paragraph',
          text: 'XĐ Ngôi Lời đã làm người, nay ở giữa chúng ta. X Từ khởi thủy, Ngôi Lời vốn ở cùng Thiên Chúa.',
        },
        {
          type: 'doxology',
          role: 'ALL',
          text: 'Sáng danh...',
        },
      ],
      'vi'
    );
    assert.equal(noStarWithDox.length, 6);
    assert.equal(noStarWithDox[0].text, 'Ngôi Lời đã làm người, nay ở giữa chúng ta.');
    assert.equal(noStarWithDox[3].text, 'Nay ở giữa chúng ta.');
  });

  it('Doxology Line 5 localizes accurately across all 5 languages (vi, en, fr, es, it)', () => {
    const sample: StructuredLiturgyBlock[] = [
      { type: 'rubric', label: 'RESPONSORY_XD', text: 'Opening part A, * opening part B.' },
      { type: 'rubric', label: 'RESPONSORY_X', text: 'Verse line C. *' },
    ];
    const expected: Record<string, string> = {
      vi: 'Vinh danh Chúa Cha và Chúa Con, cùng vinh danh Thánh Thần Thiên Chúa,',
      en: 'Glory to the Father, and to the Son, and to the Holy Spirit,',
      fr: 'Gloire au Père, et au Fils, et au Saint-Esprit,',
      es: 'Gloria al Padre, y al Hijo, y al Espíritu Santo,',
      it: 'Gloria al Padre e al Figlio e allo Spirito Santo,',
    };

    for (const [lang, doxText] of Object.entries(expected)) {
      const out = normalizeDisplayBlocks(sample, 'Short Responsory', { lang });
      assert.equal(out.length, 6);
      assert.equal(out[4].label, 'RESPONSORY_X');
      assert.equal(out[4].text, doxText, `Doxology mismatch for lang="${lang}"`);
    }
  });

  it('Shape B: expands psalter-w1.json 2-block response format into exact 6 turns with zero "*" left over', () => {
    const psalterPath = path.resolve(process.cwd(), 'public/data/kpv-book/psalter-w1.json');
    const psalter = JSON.parse(fs.readFileSync(psalterPath, 'utf8')) as {
      days: Record<
        string,
        {
          hours: Record<
            string,
            Array<{ title: string; blocks: StructuredLiturgyBlock[] }>
          >;
        }
      >;
    };

    const sunMorning = psalter.days['0']?.hours?.MORNING_PRAYER ?? [];
    const xdSection = sunMorning.find((s) => /^Xướng đáp$/i.test(s.title.trim()));
    assert.ok(xdSection, 'psalter-w1.json Sunday Morning Prayer must have Xướng đáp');
    assert.equal(xdSection.blocks.length, 2);

    const expanded = normalizeDisplayBlocks(xdSection.blocks, xdSection.title, { lang: 'vi' });
    assert.equal(expanded.length, 6);
    assert.deepEqual(
      expanded.map((b) => b.label),
      [...SIX_TURN_LABELS]
    );
    assert.equal(expanded[0].text, expanded[1].text);
    assert.equal(expanded[0].text, expanded[5].text);
    assert.equal(
      expanded[4].text,
      'Vinh danh Chúa Cha và Chúa Con, cùng vinh danh Thánh Thần Thiên Chúa,'
    );
    for (const blk of expanded) {
      assert.equal(blk.text?.includes('*'), false, `Unexpected "*" in "${blk.text}"`);
    }
  });

  it('Guardrails: Office of Readings 2-pair Responsory, Daytime 1-pair V./R. versicles, and 2-line X/Đ versicles are NOT expanded into 6 turns', () => {
    // 1. Office of Readings Responsory I/II (2 response blocks, BOTH have people)
    const oorResponsory: StructuredLiturgyBlock[] = [
      {
        type: 'response',
        role: 'PRESIDER',
        leader: 'Chúa đã phán cùng tôi: Con là Con của Cha.',
        people: 'Ngày hôm nay, Cha đã sinh ra Con.',
      },
      {
        type: 'response',
        role: 'PRESIDER',
        leader: 'Con cứ xin, Cha sẽ ban chư dân làm sản nghiệp.',
        people: 'Ngày hôm nay, Cha đã sinh ra Con.',
      },
    ];
    const oorOut = formatResponsoryBlocks(oorResponsory, 'vi');
    assert.equal(oorOut.length, 2, 'OOR 2-pair Responsory must stay 2 response blocks');
    assert.equal(oorOut[0].type, 'response');
    assert.equal(oorOut[1].type, 'response');

    // 2. Daytime Prayer 1-pair V./R. versicle
    const daytimeVersicle: StructuredLiturgyBlock[] = [
      {
        type: 'response',
        role: 'PRESIDER',
        leader: 'Xin cho con được trí thông minh,',
        people: 'để vâng theo luật Ngài và hết lòng tuân giữ.',
      },
    ];
    const daytimeOut = formatResponsoryBlocks(daytimeVersicle, 'vi');
    assert.equal(daytimeOut.length, 1, 'Daytime 1-pair V./R. must stay 1 response block');
    assert.equal(daytimeOut[0].type, 'response');

    // 3. Christmas Octave 2-line X ... Đ ... versicle
    const octaveVersicle: StructuredLiturgyBlock[] = [
      {
        type: 'paragraph',
        text: 'X Ngôi Lời đã trở nên người phàm, Đ và cư ngụ giữa chúng ta.',
      },
    ];
    const octaveOut = formatResponsoryBlocks(octaveVersicle, 'vi');
    assert.equal(octaveOut.length, 2, '2-line X/Đ versicle must stay 2 blocks');
    assert.equal(octaveOut[0].label, 'RESPONSORY_X');
    assert.equal(octaveOut[1].label, 'RESPONSORY_D');
  });

  it('Shape C: EN 3-pair responsory strips stray leading "- " / "– " and renders 6 turns with localized V. / R. (and X / Đ for VI, V/ / R/ for FR)', () => {
    const enThreePair: StructuredLiturgyBlock[] = [
      {
        type: 'response',
        role: 'ALL',
        leader: 'Christ, Son of the living God, have mercy on us.',
        people: '- Christ, Son of the living God, have mercy on us.',
      },
      {
        type: 'response',
        role: 'ALL',
        leader: 'You are the one who is to come,',
        people: '– have mercy on us.',
      },
      {
        type: 'response',
        role: 'ALL',
        leader: 'Glory to the Father, and to the Son, and to the Holy Spirit,',
        people: 'Christ, Son of the living God, have mercy on us.',
      },
    ];

    const normalizedEn = normalizeDisplayBlocks(enThreePair, 'Short Responsory', { lang: 'en' });
    assert.equal(normalizedEn.length, 6);
    assert.deepEqual(
      normalizedEn.map((b) => b.label),
      [...SIX_TURN_LABELS]
    );
    assert.equal(normalizedEn[1].text, 'Christ, Son of the living God, have mercy on us.');
    assert.equal(normalizedEn[3].text, 'have mercy on us.');

    const enHtml = renderToStaticMarkup(
      React.createElement(StructuredLiturgyRenderer, {
        primaryBlocks: enThreePair,
        sectionTitle: 'Short Responsory',
        overrideLang: 'en',
        overrideShowRubrics: true,
        overrideReadingLayout: 'CHOIR',
      })
    );
    const enTurns = enHtml.match(/data-liturgy-block="responsory-turn"/g) ?? [];
    assert.equal(enTurns.length, 6, 'EN 3-pair responsory must render 6 responsory-turn rows');
    assert.equal(enHtml.includes('- Christ, Son of the living God'), false, 'Leading "- " must be stripped');
    assert.equal(enHtml.includes('– have mercy on us.'), false, 'Leading "– " must be stripped');
    assert.ok(enHtml.includes('>V.<'), 'EN must render V. label');
    assert.ok(enHtml.includes('>R.<'), 'EN must render R. label');
    assert.ok(enHtml.includes('var(--v-rubric)'));
    assert.ok(enHtml.includes('var(--v-accent)'));
    assert.ok(enHtml.includes('var(--v-text-primary)'));
    assert.ok(enHtml.includes('w-6 shrink-0 font-semibold'));
    assert.equal(enHtml.includes('pl-4'), false, 'Responsory turns must not use clunky pl-4 indentation');

    // French uses V/ and R/
    const frHtml = renderToStaticMarkup(
      React.createElement(StructuredLiturgyRenderer, {
        primaryBlocks: [
          {
            type: 'paragraph',
            text: 'XĐ Auprès de toi, Seigneur, * est la source de la vie. X Par ta lumière, nous voyons la lumière. *',
          },
        ],
        sectionTitle: 'Répons',
        overrideLang: 'fr',
        overrideShowRubrics: true,
        overrideReadingLayout: 'CHOIR',
      })
    );
    assert.ok(frHtml.includes('>V/<'), 'FR must render V/ label');
    assert.ok(frHtml.includes('>R/<'), 'FR must render R/ label');
    assert.ok(frHtml.includes('Gloire au Père, et au Fils, et au Saint-Esprit,'));

    // Vietnamese renders X and Đ (without colon) across 6 turns
    const viHtml = renderToStaticMarkup(
      React.createElement(StructuredLiturgyRenderer, {
        primaryBlocks: [
          {
            type: 'response',
            role: 'PRESIDER',
            leader: 'Lạy Chúa, vĩ đại thay',
            people: 'mọi công trình của Chúa.',
          },
          {
            type: 'response',
            role: 'PRESIDER',
            leader: 'Chúa hoàn thành tất cả thật khôn ngoan. *',
          },
        ],
        sectionTitle: 'Xướng đáp',
        overrideLang: 'vi',
        overrideShowRubrics: true,
        overrideReadingLayout: 'CHOIR',
      })
    );
    const viTurns = viHtml.match(/data-liturgy-block="responsory-turn"/g) ?? [];
    assert.equal(viTurns.length, 6, 'VI Shape B must render 6 responsory-turn rows');
    assert.ok(viHtml.includes('>X<'), 'VI must render clean X label');
    assert.ok(viHtml.includes('>Đ<'), 'VI must render clean Đ label');
    assert.equal(viHtml.includes('pl-4'), false);
    assert.equal(/\btext-red-\d{2,3}\b/.test(viHtml), false);
  });

  it('stripLeadingResponsoryDash strips stray dashes and V./R. prefixes cleanly without touching hyphenated words', async () => {
    const { stripLeadingResponsoryDash } = await import('./liturgy-block-format');
    assert.equal(stripLeadingResponsoryDash('- The Lord has made known.'), 'The Lord has made known.');
    assert.equal(stripLeadingResponsoryDash('– have mercy on us.'), 'have mercy on us.');
    assert.equal(stripLeadingResponsoryDash('— All the kings of the earth.'), 'All the kings of the earth.');
    assert.equal(stripLeadingResponsoryDash('V. Lord, open my lips.'), 'Lord, open my lips.');
    assert.equal(stripLeadingResponsoryDash('R. And my mouth will proclaim your praise.'), 'And my mouth will proclaim your praise.');
    assert.equal(stripLeadingResponsoryDash('V./ Come, Lord Jesus.'), 'Come, Lord Jesus.');
    assert.equal(stripLeadingResponsoryDash('R./ Amen.'), 'Amen.');
    assert.equal(stripLeadingResponsoryDash('℣. Glory to the Father'), 'Glory to the Father');
    assert.equal(stripLeadingResponsoryDash('℟. Amen.'), 'Amen.');
    assert.equal(stripLeadingResponsoryDash('Ha-lê-lui-a.'), 'Ha-lê-lui-a.');
  });

  it('Normalizes real EN mixed paragraph+response Responsories (christmas-12-31, christmas-after-epiphany-d4, commons.json, psalter-w2.json) into exact 6 turns with zero stray "- " and zero missing V./R.', () => {
    const readJson = (rel: string) =>
      JSON.parse(fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8'));

    const adventChristmas = readJson('public/data/kpv-book-en/season-advent-christmas.json');
    const commons = readJson('public/data/kpv-book-en/commons.json');
    const psalterW2 = readJson('public/data/kpv-book-en/psalter-w2.json');

    const findResp = (sections: Array<{ title: string; blocks: StructuredLiturgyBlock[] }>) => {
      const sec = sections.find((s) => /^Responsory$/i.test(s.title.trim()));
      assert.ok(sec, 'Expected Responsory section');
      return sec;
    };

    const assertCleanSixTurn = (
      sec: { title: string; blocks: StructuredLiturgyBlock[] },
      label: string
    ) => {
      const out = formatResponsoryBlocks(sec.blocks, 'en');
      assert.equal(out.length, 6, `${label}: expected exact 6 turns, got ${out.length}`);
      assert.deepEqual(
        out.map((b) => b.label),
        [...SIX_TURN_LABELS],
        `${label}: expected exact alternating RESPONSORY_X/D labels`
      );
      for (const blk of out) {
        assert.ok(blk.text && blk.text.trim().length > 0, `${label}: turn text must not be empty`);
        assert.equal(
          /^[-–—]\s+/.test(blk.text!),
          false,
          `${label}: stray leading dash found in "${blk.text}"`
        );
      }

      const html = renderToStaticMarkup(
        React.createElement(StructuredLiturgyRenderer, {
          primaryBlocks: sec.blocks,
          sectionTitle: sec.title,
          overrideLang: 'en',
          overrideShowRubrics: true,
          overrideReadingLayout: 'CHOIR',
        })
      );
      const turns = html.match(/data-liturgy-block="responsory-turn"/g) ?? [];
      assert.equal(turns.length, 6, `${label}: rendered HTML must have 6 responsory-turn rows`);
      const vLabels = html.match(/>V\.</g) ?? [];
      const rLabels = html.match(/>R\.</g) ?? [];
      assert.equal(vLabels.length, 3, `${label}: must render 3 V. labels`);
      assert.equal(rLabels.length, 3, `${label}: must render 3 R. labels`);
      assert.equal(/>[-–—]\s+/.test(html), false, `${label}: rendered HTML must have zero stray "- " prefix`);
    };

    // 1. christmas-12-31 Morning Prayer (paragraph + "- paragraph" + 2 responses)
    assertCleanSixTurn(
      findResp(adventChristmas.entriesById['christmas-12-31'].hours.MORNING_PRAYER),
      'christmas-12-31'
    );

    // 2. christmas-after-epiphany-d4 Morning Prayer (paragraph + "- paragraph" + response + paragraph + "- paragraph")
    assertCleanSixTurn(
      findResp(adventChristmas.entriesById['christmas-after-epiphany-d4'].hours.MORNING_PRAYER),
      'christmas-after-epiphany-d4'
    );

    // 3. christmas-after-epiphany-d6 Morning Prayer
    assertCleanSixTurn(
      findResp(adventChristmas.entriesById['christmas-after-epiphany-d6'].hours.MORNING_PRAYER),
      'christmas-after-epiphany-d6'
    );

    // 4. psalter-w2 Sunday Evening Prayer I (wrapped opening & closing fragments)
    assertCleanSixTurn(
      findResp(psalterW2.days['0'].hours.EVENING_PRAYER_1),
      'psalter-w2 EP1'
    );

    // 5. commons.json THANH_NAM Evening Prayer II (response + response + paragraph + paragraph)
    assertCleanSixTurn(
      findResp(commons.items.THANH_NAM.hours.EVENING_PRAYER_2),
      'commons THANH_NAM EP2'
    );

    // 6. commons.json THANH_NU Morning Prayer (inline " - " split + "For several holy women:" NOTE + second 6-turn responsory)
    const holyWomenSec = findResp(commons.items.THANH_NU.hours.MORNING_PRAYER);
    const holyWomenOut = formatResponsoryBlocks(holyWomenSec.blocks, 'en');
    assert.equal(holyWomenOut.length, 13, 'commons THANH_NU must normalize to 6 + NOTE + 6 blocks');
    assert.deepEqual(
      holyWomenOut.slice(0, 6).map((b) => b.label),
      [...SIX_TURN_LABELS]
    );
    assert.equal(holyWomenOut[2].text, 'He dwells in her; she will not falter.');
    assert.equal(holyWomenOut[3].text, 'His loving presence will be with her.');
    assert.equal(holyWomenOut[6].type, 'rubric');
    assert.equal(holyWomenOut[6].label, 'NOTE');
    assert.equal(holyWomenOut[6].text, 'For several holy women:');
    assert.deepEqual(
      holyWomenOut.slice(7, 13).map((b) => b.label),
      [...SIX_TURN_LABELS]
    );
    for (const blk of holyWomenOut) {
      assert.equal(/^[-–—]\s+/.test(blk.text ?? ''), false);
    }

    // 7. Render safety net: stray "- " inside an already-constructed RESPONSORY_D block is stripped on render
    const safetyHtml = renderToStaticMarkup(
      React.createElement(StructuredLiturgyRenderer, {
        primaryBlocks: [
          { type: 'rubric', label: 'RESPONSORY_X', text: 'V. The Lord has made known.' },
          { type: 'rubric', label: 'RESPONSORY_D', text: '- The Lord has made known.' },
        ],
        sectionTitle: 'Short Responsory',
        overrideLang: 'en',
        overrideShowRubrics: true,
        overrideReadingLayout: 'CHOIR',
      })
    );
    assert.equal(safetyHtml.includes('- The Lord has made known.'), false);
    assert.equal(safetyHtml.includes('V. The Lord has made known.'), false);
  });

  it('Gospel Acclamation & Responsorial Psalm deduplication removes exact/whitespace/punctuation duplicates across vi, en, fr, es, it and real mass-readings packs', async () => {
    const { dedupeBlocksAgainstBannerText } = await import('./liturgy-block-format');

    // Real vi.json and en.json mass-readings packs: every GOSPEL_ACCLAMATION duplicates acclamationVerse in paragraphs
    for (const rel of ['public/data/mass-readings/vi.json', 'public/data/mass-readings/en.json']) {
      const pack = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8')) as {
        entries: Record<
          string,
          {
            parts?: {
              GOSPEL_ACCLAMATION?: { acclamationVerse?: string; paragraphs?: string[] };
              RESPONSORIAL_PSALM?: { psalmResponse?: string; paragraphs?: string[] };
            };
          }
        >;
      };

      let checkedAcclamations = 0;
      for (const [entryKey, entry] of Object.entries(pack.entries)) {
        const acc = entry.parts?.GOSPEL_ACCLAMATION;
        if (!acc?.acclamationVerse) continue;
        checkedAcclamations += 1;
        const blocks: StructuredLiturgyBlock[] = (acc.paragraphs ?? []).map((text) => ({
          type: 'paragraph',
          text,
        }));
        const filtered = dedupeBlocksAgainstBannerText(blocks, acc.acclamationVerse);
        assert.equal(
          filtered.length,
          0,
          `${rel} [${entryKey}]: duplicate Gospel Acclamation paragraph must be completely filtered out`
        );
      }
      assert.ok(checkedAcclamations > 0, `${rel} must contain Gospel Acclamation entries`);
    }

    // Punctuation, smart-quote, whitespace & case normalization across all 5 languages
    const samples: Array<{ banner: string; duplicateBlock: string; extraVerse: string }> = [
      {
        banner: 'Ha-lê-lui-a. Ha-lê-lui-a. Vinh danh Thiên Chúa trên trời.',
        duplicateBlock: '  Ha-lê-lui-a.   Ha-lê-lui-a. Vinh danh Thiên Chúa trên trời! ',
        extraVerse: 'Câu tung hô khác.',
      },
      {
        banner: 'Alleluia, alleluia. “Glory to God in the highest.”',
        duplicateBlock: 'alleluia, alleluia. "Glory to God in the highest."',
        extraVerse: 'Second distinct line.',
      },
      {
        banner: 'Alléluia. Alléluia. Louange à toi, Seigneur !',
        duplicateBlock: 'Alléluia. Alléluia. Louange à toi, Seigneur',
        extraVerse: 'Verset distinct.',
      },
      {
        banner: '¡Aleluya, aleluya! Gloria a Dios en el cielo.',
        duplicateBlock: 'Aleluya, aleluya! Gloria a Dios en el cielo',
        extraVerse: 'Otro versículo.',
      },
      {
        banner: 'Alleluia, alleluia. Gloria a Dio nell’alto dei cieli.',
        duplicateBlock: "Alleluia, alleluia. Gloria a Dio nell'alto dei cieli.",
        extraVerse: 'Altro versetto.',
      },
    ];

    for (const s of samples) {
      const deduped = dedupeBlocksAgainstBannerText(
        [
          { type: 'paragraph', text: s.duplicateBlock },
          { type: 'paragraph', text: s.extraVerse },
        ],
        s.banner
      );
      assert.equal(deduped.length, 1);
      assert.equal(deduped[0].text, s.extraVerse);
    }

    // Responsorial Psalm leadingOnly strips duplicated leading response while keeping body stanzas
    const psalmBlocks: StructuredLiturgyBlock[] = [
      { type: 'verse', text: 'R. Into your hands, O Lord, I commend my spirit.' },
      { type: 'verse', text: '3 Be to me a rock of refuge, a strong fortress to save me.' },
      { type: 'verse', text: 'Into your hands, O Lord, I commend my spirit.' },
    ];
    const dedupedPsalm = dedupeBlocksAgainstBannerText(
      psalmBlocks,
      'Into your hands, O Lord, I commend my spirit.',
      { leadingOnly: true }
    );
    assert.equal(dedupedPsalm.length, 2, 'leadingOnly must strip only leading duplicate psalm response');
    assert.equal(dedupedPsalm[0].text, '3 Be to me a rock of refuge, a strong fortress to save me.');

    // Verify LiturgyWorkspace.tsx uses --v-bg-secondary for gospel-acclamation-banner & skips renderer when empty
    const workspaceSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/components/liturgy/LiturgyWorkspace.tsx'),
      'utf8'
    );
    assert.ok(workspaceSrc.includes('export { dedupeBlocksAgainstBannerText }'));
    assert.ok(workspaceSrc.includes('data-testid="gospel-acclamation-banner"'));
    assert.ok(workspaceSrc.includes('shouldRenderMassBodyBlocks && ('));
  });
});
