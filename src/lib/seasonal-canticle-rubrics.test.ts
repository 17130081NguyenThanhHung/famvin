import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  applySeasonalCanticleAndRubrics,
  applySeasonalRubricsToBlocks,
  applySeasonalRubricsToHourItems,
  applySundayEveningCanticleAutoSwitch,
  cleanSeasonalRubricsInText,
} from './seasonal-canticle-rubrics';
import {
  clearKpvBookMemoryCache,
  resolveVerbatimPdfHourSections,
} from './kpv-book-loader';
import { resolveLiturgicalDay } from '../engine/precedence-engine';
import { ROMAN_VIETNAM_CELEBRATIONS } from '../data/roman-vietnam-sanctorale';
import {
  applyMiddaySupplementsToHourItems,
  buildMiddayGiaoDauBlocksByLang,
} from '../data/hour-supplements';

function installDiskFetchMock() {
  const originalFetch = globalThis.fetch;
  clearKpvBookMemoryCache();
  globalThis.fetch = (async (input: string | URL | Request) => {
    const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.pathname : input.url;
    const relPath = urlStr.replace(/^https?:\/\/[^/]+/, '').replace(/^\/+/, '');
    const fullPath = path.join(process.cwd(), 'public', relPath);
    if (!fs.existsSync(fullPath)) {
      return new Response('Not found', { status: 404 });
    }
    const content = fs.readFileSync(fullPath, 'utf8');
    return new Response(content, {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as typeof fetch;
  return () => {
    globalThis.fetch = originalFetch;
    clearKpvBookMemoryCache();
  };
}

function flattenSectionsText(
  sections: Array<{
    titleByLang?: Record<string, string>;
    title?: string;
    blocksByLang?: Record<string, Array<{ text?: string; lines?: string[]; leader?: string; people?: string }>>;
    blocks?: Array<{ text?: string; lines?: string[]; leader?: string; people?: string }>;
  }>
): string {
  return sections
    .map((s) => {
      const title = s.titleByLang?.vi ?? s.title ?? '';
      const blks = s.blocksByLang?.vi ?? s.blocks ?? [];
      const body = blks
        .map((b) => b.text ?? b.lines?.join(' ') ?? `${b.leader ?? ''} ${b.people ?? ''}`)
        .join('\n');
      return `${title}\n${body}`;
    })
    .join('\n---\n');
}

function resolveDay(dateISO: string, timeHHMM = '17:30') {
  return resolveLiturgicalDay({
    instant: new Date(`${dateISO}T${timeHHMM}:00+07:00`),
    ianaTimezone: 'Asia/Ho_Chi_Minh',
    branchCode: 'CM',
    branchOverrides: [],
    languageCode: 'vi',
    celebrations: ROMAN_VIETNAM_CELEBRATIONS,
    ranks: {},
  });
}

test('Sunday Evening Prayer II outside Lent (Advent, Christmas, Ordinary, Easter — all 4 Psalter weeks) shows ONLY Tc Kh 19 and hides Tc 1Pr 2 + paper notes', async () => {
  const restore = installDiskFetchMock();
  try {
    const nonLentSundays = [
      { label: 'Advent I (W1)', date: '2026-11-29' },
      { label: 'Advent II (W2)', date: '2026-12-06' },
      { label: 'Advent III (W3)', date: '2026-12-13' },
      { label: 'Advent IV (W4)', date: '2026-12-20' },
      { label: 'Ordinary W11 (W3)', date: '2026-06-14' },
      { label: 'Ordinary W12 (W4)', date: '2026-06-21' },
      { label: 'Ordinary W17 (W1)', date: '2026-07-26' },
      { label: 'Ordinary W14 (W2)', date: '2026-07-05' },
      { label: 'Easter II (W2)', date: '2026-04-12' },
    ];

    for (const sun of nonLentSundays) {
      const day = resolveDay(sun.date, '17:30');
      const ep2 = await resolveVerbatimPdfHourSections({
        resolvedDay: day,
        activeHour: 'EVENING_PRAYER_2',
      });
      assert.ok(ep2 && ep2.sections.length >= 6, `${sun.label} (${sun.date}) EP2 missing sections`);

      const titles = ep2.sections.map((s) => s.titleByLang.vi);
      const text = flattenSectionsText(ep2.sections);

      assert.ok(
        titles.some((t) => /^Tc Kh 19, 1-2\.5-7$/i.test(t)),
        `${sun.label} (${sun.date}) must display clean title "Tc Kh 19, 1-2.5-7", got: ${titles.join(' | ')}`
      );
      assert.ok(
        text.includes('cử hành hôn lễ Chiên Thiên Chúa'),
        `${sun.label} (${sun.date}) must include Rev 19 canticle body`
      );
      assert.equal(
        /1\s*Pr\s*2|Đức Kitô đã chịu đau khổ vì anh em|thay thế bằng|mùa chay coi dưới|mùa chay dưới/i.test(text),
        false,
        `${sun.label} (${sun.date}) must NEVER show Tc 1Pr 2 or paper-book Lent substitution note`
      );
      assert.equal(
        /\(Mùa Chay:\s*bỏ/i.test(text),
        false,
        `${sun.label} (${sun.date}) must NEVER print raw "(Mùa Chay: bỏ Halêluia)" note`
      );
    }
  } finally {
    restore();
  }
});

test('Sunday Evening Prayer II during Lent (1st Sunday of Lent through Palm Sunday) automatically switches to ONLY Tc 1Pr 2, 21-24 and hides Tc Kh 19 + Alleluia', async () => {
  const restore = installDiskFetchMock();
  try {
    const lentSundays = [
      { label: 'Lent I', date: '2026-02-22', expectedAnt3: 'Này chúng ta lên thành Giê-ru-sa-lem' },
      { label: 'Lent II', date: '2026-03-01', expectedAnt3: 'Đến như Con Một Chúa cũng chẳng từ' },
      { label: 'Lent III', date: '2026-03-08', expectedAnt3: 'Những bệnh hoạn tật nguyền của ta' },
      { label: 'Lent IV', date: '2026-03-15', expectedAnt3: 'Thiên Chúa đã thực hiện' },
      { label: 'Lent V', date: '2026-03-22', expectedAnt3: 'Người đã bị đâm vì chúng ta phạm tội' },
      { label: 'Palm Sunday', date: '2026-03-29', expectedAnt3: 'Tội lỗi chúng ta Đức Kitô đã mang vào thân thể' },
    ];

    for (const sun of lentSundays) {
      const day = resolveDay(sun.date, '17:30');
      const ep2 = await resolveVerbatimPdfHourSections({
        resolvedDay: day,
        activeHour: 'EVENING_PRAYER_2',
      });
      assert.ok(ep2 && ep2.sections.length >= 6, `${sun.label} (${sun.date}) EP2 missing sections`);

      const titles = ep2.sections.map((s) => s.titleByLang.vi);
      const text = flattenSectionsText(ep2.sections);

      assert.ok(
        titles.some((t) => /^Tc 1Pr 2, 21-24$/i.test(t)),
        `${sun.label} (${sun.date}) must display standalone "Tc 1Pr 2, 21-24", got: ${titles.join(' | ')}`
      );
      assert.ok(
        text.includes('Đức Kitô đã chịu đau khổ vì anh em'),
        `${sun.label} (${sun.date}) must include 1Pet 2 canticle body`
      );
      assert.ok(
        text.includes(sun.expectedAnt3),
        `${sun.label} (${sun.date}) must include its exact Lent Sunday 3rd antiphon "${sun.expectedAnt3}"`
      );
      assert.equal(
        /Tc Kh 19|Hôn lễ Chiên Thiên Chúa|thay thế bằng/i.test(text),
        false,
        `${sun.label} (${sun.date}) must NEVER show Tc Kh 19 or paper-book substitution notes`
      );

      // Giáo đầu in Lent omits Halêluia automatically and prints no paper-book note
      const giaoDau = ep2.sections.find((s) => /^Giáo đầu/i.test(s.titleByLang.vi));
      assert.ok(giaoDau, `${sun.label} must have Giáo đầu`);
      const gdText = flattenSectionsText([giaoDau]);
      assert.equal(/Halêluia|Ha-lê-lui-a/i.test(gdText), false, `${sun.label} Giáo đầu must omit Halêluia in Lent`);
      assert.equal(/Mùa Chay:\s*bỏ/i.test(gdText), false, `${sun.label} Giáo đầu must not print paper-book rubric`);
    }
  } finally {
    restore();
  }
});

test('Auto-switch converts Psalter Tc Kh 19 into Tc 1Pr 2, 21-24 when season is LENT and keeps Tc Kh 19 otherwise', () => {
  const sample = [
    {
      id: 'ep2-s5',
      title: 'Tc Kh 19,1-2.5-7/ Mùa Chay coi dưới',
      citation: 'Kh 19,1-2.5-7',
      blocks: [
        { type: 'antiphon' as const, label: 'ĐC:', text: 'Đức Chúa là Thiên Chúa toàn năng đã lên ngôi hiển trị. Halêluia.' },
        {
          type: 'verse' as const,
          role: 'CHOIR_1' as const,
          stanza: 1,
          lines: [
            'Halêluia. Vì nay đã tới ngày',
            '(Trong Mùa Chay, Tc "Hôn lễ Chiên Thiên Chúa"',
            'được thay thế bằng Tc sau đây:)',
            'Tc 1Pr 2,21-24',
            'Đức Kitô đã chịu đau khổ vì anh em,',
          ],
        },
      ],
    },
  ];

  const ordinary = applySundayEveningCanticleAutoSwitch(sample, 'EVENING_PRAYER_2', 'ORDINARY_2');
  assert.equal(ordinary[0].title, 'Tc Kh 19, 1-2.5-7');
  assert.equal(ordinary[0].blocks.length, 5); // 1 antiphon + 4 Rev 19 stanzas
  assert.equal(JSON.stringify(ordinary[0].blocks).includes('1Pr 2'), false);

  const lent = applySundayEveningCanticleAutoSwitch(sample, 'EVENING_PRAYER_2', 'LENT');
  assert.equal(lent[0].title, 'Tc 1Pr 2, 21-24');
  assert.equal(lent[0].blocks.length, 6); // 1 antiphon + 5 1Pet 2 stanzas
  assert.equal(JSON.stringify(lent[0].blocks).includes('Hôn lễ Chiên'), false);
  assert.equal(JSON.stringify(lent[0].blocks).includes('Halêluia'), false);
});

test('Seasonal rubric engine automatically expands (H) in Easter Time and strips (H) and static paper-book notes in all other seasons', () => {
  assert.equal(
    cleanSeasonalRubricsInText('Xin Chúa cứu độ con bởi vì Ngài nhân hậu. (H)', 'EASTER'),
    'Xin Chúa cứu độ con bởi vì Ngài nhân hậu. Ha-lê-lui-a.'
  );
  assert.equal(
    cleanSeasonalRubricsInText('Xin Chúa cứu độ con bởi vì Ngài nhân hậu. (H)', 'ORDINARY_2'),
    'Xin Chúa cứu độ con bởi vì Ngài nhân hậu.'
  );
  assert.equal(
    cleanSeasonalRubricsInText('Xin Chúa cứu độ con bởi vì Ngài nhân hậu. (H)', 'LENT'),
    'Xin Chúa cứu độ con bởi vì Ngài nhân hậu.'
  );
  assert.equal(
    cleanSeasonalRubricsInText(
      'Tự muôn đời và chính hiện nay, luôn mãi đến thiên thu vạn đại. Amen. Halêluia. (Mùa Chay: bỏ "Halêluia").',
      'LENT',
      { isOpeningVersicle: true }
    ),
    'Tự muôn đời và chính hiện nay, luôn mãi đến thiên thu vạn đại. Amen.'
  );
  assert.equal(
    cleanSeasonalRubricsInText(
      'Tự muôn đời và chính hiện nay, luôn mãi đến thiên thu vạn đại. Amen. Halêluia. (Mùa Chay: bỏ "Halêluia").',
      'ADVENT',
      { isOpeningVersicle: true }
    ),
    'Tự muôn đời và chính hiện nay, luôn mãi đến thiên thu vạn đại. Amen. Halêluia.'
  );

  // Standalone { type: 'rubric', text: 'H' } block handling
  const blocksWithBareH = [
    { type: 'antiphon' as const, label: 'ĐC:', text: 'Chúa ban ân sủng và tỏ lòng từ bi.' },
    { type: 'rubric' as const, text: 'H' },
  ];
  const easterOut = applySeasonalRubricsToBlocks(blocksWithBareH, 'EASTER');
  assert.equal(easterOut.length, 1);
  assert.equal(easterOut[0].text, 'Chúa ban ân sủng và tỏ lòng từ bi. Ha-lê-lui-a.');

  const adventOut = applySeasonalRubricsToBlocks(blocksWithBareH, 'ADVENT');
  assert.equal(adventOut.length, 1);
  assert.equal(adventOut[0].text, 'Chúa ban ân sủng và tỏ lòng từ bi.');
});

test('Midday Giáo đầu and Psalter JSON files contain zero raw paper-book seasonal substitution or (Mùa Chay: bỏ "Halêluia") notes', () => {
  // Midday Giáo đầu auto-switches Alleluia by season with zero paper-book notes
  const lentGd = buildMiddayGiaoDauBlocksByLang('LENT');
  assert.equal(lentGd.vi.length, 1);
  assert.equal(/Halêluia|Mùa Chay/i.test(JSON.stringify(lentGd.vi)), false);

  const adventGd = buildMiddayGiaoDauBlocksByLang('ADVENT');
  assert.equal(adventGd.vi.length, 1);
  assert.ok(adventGd.vi[0].people?.includes('Halêluia.'));
  assert.equal(/Mùa Chay/i.test(JSON.stringify(adventGd.vi)), false);

  // applyMiddaySupplementsToHourItems + applySeasonalRubricsToHourItems
  const middayLent = applySeasonalRubricsToHourItems(
    applyMiddaySupplementsToHourItems(
      [{ id: 'p1', titleByLang: { vi: 'Ca vịnh · Tv 119' }, blocksByLang: { vi: [{ type: 'paragraph', text: 'Test' }] } }],
      'MIDDAY_SEXT',
      'LENT'
    ),
    'MIDDAY_SEXT',
    'LENT'
  );
  assert.equal(/Halêluia|Mùa Chay/i.test(JSON.stringify(middayLent[0])), false);

  // Direct verification of all 4 Psalter JSON files on disk
  for (const w of [1, 2, 3, 4]) {
    const raw = fs.readFileSync(path.join(process.cwd(), `public/data/kpv-book/psalter-w${w}.json`), 'utf8');
    assert.equal(/thay thế bằng|mùa chay coi dưới|mùa chay dưới|Mùa Chay:\s*bỏ/i.test(raw), false, `psalter-w${w}.json still has raw paper-book seasonal note`);
  }

  // Verify applySeasonalCanticleAndRubrics clears stray PDF chapter headings
  const cleaned = applySeasonalCanticleAndRubrics(
    [
      {
        id: 's1',
        title: 'Xướng đáp',
        blocks: [
          {
            type: 'response',
            leader: 'Đến mà xem',
            people: 'Đấng gieo kinh hãi. B. Mùa Vọng Và Giáng Sinh, Mùa Chay Và Phục Sinh',
          },
        ],
      },
    ],
    'OFFICE_OF_READINGS',
    'ORDINARY_1'
  );
  assert.equal(cleaned[0].blocks[0].people, 'Đấng gieo kinh hãi.');
});
