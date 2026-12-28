import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  INITIAL_CELEBRATIONS,
  INITIAL_OVERRIDES,
  INITIAL_RANKS,
} from '../data/liturgy-seed';
import { resolveLiturgicalDay } from '../engine/precedence-engine';
import {
  BRANCH_MIGRATION_SCHEMA_VERSION,
  DATA_SCHEMA_VERSION,
} from '../services/data-schema-version';
import { parseSafeLiturgicalInline } from '../services/liturgical-smart-formatter';
import type { StructuredLiturgyBlock } from '../types/liturgy';
import {
  clearKpvBookMemoryCache,
  resolveVerbatimPdfHourSections,
} from './kpv-book-loader';
import {
  enrichPsalmCanticleClosingBlocks,
  normalizeDisplayBlocks,
  realignHourSectionItemAntiphons,
} from './liturgy-block-format';
import { shouldRenderUnitDividerBefore } from '../components/liturgy/StructuredLiturgyRenderer';

const EXPECTED_DAN_3_57_88_LINE_COUNTS = [4, 4, 4, 4, 4, 4, 4, 4, 5, 3, 3];
const EXPECTED_DAN_3_57_88_ROLES = [
  'CHOIR_1',
  'CHOIR_2',
  'CHOIR_1',
  'CHOIR_2',
  'CHOIR_1',
  'CHOIR_2',
  'CHOIR_1',
  'CHOIR_2',
  'CHOIR_1',
  'CHOIR_2',
  'CHOIR_1',
];

const CANONICAL_FIRST_LINE = 'Chúc tụng Chúa đi, mọi công trình của Chúa,';
const CANONICAL_LAST_LINE = 'muôn ngàn đời, xin ca tụng suy tôn.';

interface RawSection {
  id?: string;
  title?: string;
  citation?: string;
  blocks?: StructuredLiturgyBlock[];
}

function walkHoursArrays(
  node: unknown,
  pathStr: string,
  cb: (sections: RawSection[], loc: string) => void
) {
  if (!node || typeof node !== 'object') return;
  const rec = node as Record<string, unknown>;
  if (rec.hours && typeof rec.hours === 'object' && !Array.isArray(rec.hours)) {
    for (const [hk, secs] of Object.entries(rec.hours as Record<string, unknown>)) {
      if (Array.isArray(secs)) {
        cb(secs as RawSection[], `${pathStr}.hours.${hk}`);
      }
    }
  }
  if (Array.isArray(node)) {
    node.forEach((el, i) => walkHoursArrays(el, `${pathStr}[${i}]`, cb));
  } else {
    for (const [k, v] of Object.entries(rec)) {
      if (k === 'hours') continue;
      walkHoursArrays(v, pathStr ? `${pathStr}.${k}` : k, cb);
    }
  }
}

function installPublicFetchMock(): () => void {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const rawUrl = typeof input === 'string' ? input : input.toString();
    const cleaned = rawUrl.replace(/^https?:\/\/[^/]+/, '').split('?')[0];
    const rel = cleaned.startsWith('/') ? cleaned.slice(1) : cleaned;
    const fullPath = path.resolve(process.cwd(), 'public', rel);
    if (fs.existsSync(fullPath)) {
      const content = fs.readFileSync(fullPath, 'utf8');
      return new Response(content, {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return new Response('Not found', { status: 404 });
  }) as typeof fetch;

  return () => {
    globalThis.fetch = originalFetch;
  };
}

test('All Tc Đn 3,57-88.56 sections across public/data/kpv-book/*.json have canonical 11 stanzas, 11 * markers, alternating roles, and zero lost ĐC 3', () => {
  const dir = path.resolve(process.cwd(), 'public/data/kpv-book');
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort();

  let totalChecked = 0;

  for (const file of files) {
    const raw = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'));
    walkHoursArrays(raw, file, (secs, loc) => {
      secs.forEach((sec, idx) => {
        const title = sec.title ?? '';
        const cit = sec.citation ?? '';
        if (!/(?:Đn|Dn)\s*3\s*,\s*57\s*[-–—]\s*88/i.test(`${title} ${cit}`)) return;

        totalChecked += 1;
        const blocks = Array.isArray(sec.blocks) ? sec.blocks : [];
        const verses = blocks.filter((b) => b.type === 'verse');
        const lineCounts = verses.map((v) => (v.lines ?? []).length);
        const roles = verses.map((v) => v.role);

        assert.deepEqual(
          lineCounts,
          EXPECTED_DAN_3_57_88_LINE_COUNTS,
          `${loc}[${idx}] must have exact 11 stanzas with line counts [4,4,4,4,4,4,4,4,5,3,3]`
        );
        assert.deepEqual(
          roles,
          EXPECTED_DAN_3_57_88_ROLES,
          `${loc}[${idx}] must alternate CHOIR_1 / CHOIR_2 across all 11 stanzas`
        );
        assert.equal(verses[0].lines?.[0], CANONICAL_FIRST_LINE, `${loc}[${idx}] stanza 1 line 1`);
        assert.equal(verses[10].lines?.[2], CANONICAL_LAST_LINE, `${loc}[${idx}] stanza 11 line 3`);

        const allVerseLines = verses.flatMap((v) => v.lines ?? []);
        const asteriskCount = allVerseLines.reduce(
          (acc, ln) => acc + (ln.match(/\*/g)?.length ?? 0),
          0
        );
        assert.equal(asteriskCount, 11, `${loc}[${idx}] must preserve all 11 * pause markers`);

        // Must NOT have baked-in "(Chú ý: không đọc kinh Vinh danh...)" note in JSON
        const serialized = JSON.stringify(blocks);
        assert.equal(
          /không\s+đọc\s+kinh\s+["“']?Vinh\s+[Dd]anh/i.test(serialized),
          false,
          `${loc}[${idx}] must not bake no-doxology note into JSON stanzas`
        );

        // Next psalm/canticle section must have its opening Antiphon 3 (never lost)
        const nextSec = secs[idx + 1];
        assert.ok(nextSec, `${loc}[${idx}] must have a following psalm section`);
        const nextBlocks = nextSec.blocks ?? [];
        const nextHasAnt3 = nextBlocks.some((b, bi) => {
          if (bi > 1) return false;
          if (b.type === 'antiphon' && Boolean(b.text?.trim())) return true;
          const headLine = (b.text ?? b.lines?.[0] ?? '').trim();
          return /^3[\s.-]/.test(headLine);
        });
        assert.equal(
          nextHasAnt3,
          true,
          `${loc}[${idx}] -> next section "${nextSec.title}" must retain its opening ĐC 3`
        );
      });
    });
  }

  assert.ok(
    totalChecked >= 74,
    `Expected at least 74 Tc Đn 3,57-88.56 sections across kpv-book JSON files, found ${totalChecked}`
  );
});

test('season-easter.json easter-6 splits Tv 148 cleanly after Tc Đn 3,57-88.56 with ĐC 3 and all 8 stanzas intact', () => {
  const easterPath = path.resolve(process.cwd(), 'public/data/kpv-book/season-easter.json');
  const easter = JSON.parse(fs.readFileSync(easterPath, 'utf8'));
  const mp = easter.entries[5].hours.MORNING_PRAYER as RawSection[];

  const danSec = mp[101];
  const tv148Sec = mp[102];

  assert.equal(danSec.title, 'Tc Đn 3,57-88.56');
  assert.equal((danSec.blocks ?? []).filter((b) => b.type === 'verse').length, 11);

  assert.equal(tv148Sec.title, 'Tv 148');
  const tv148Blocks = tv148Sec.blocks ?? [];
  assert.equal(tv148Blocks[0].type, 'antiphon');
  assert.equal(tv148Blocks[0].label, 'ĐC 3');
  assert.match(tv148Blocks[0].text ?? '', /Danh thánh Chúa cao cả vô song/);

  const tv148Verses = tv148Blocks.filter((b) => b.type === 'verse');
  assert.equal(tv148Verses.length, 8, 'Tv 148 must keep all 8 stanzas without losing any line');
  assert.equal(
    tv148Verses[0].lines?.[0],
    'Ca tụng Chúa đi, tự cõi trời thăm thẳm,',
    'Stanza 1 line 1 of Tv 148 must be preserved cleanly'
  );
  assert.match(
    tv148Verses[7].lines?.join(' ') ?? '',
    /dân gần gũi với Người/,
    'Final stanza of Tv 148 must be preserved'
  );
});

test('Morning Prayer on 2026-12-27 (Holy Family) preserves aligned ĐC 1:, ĐC 2:, ĐC 3: opening & closing labels and canonical Tc Đn 3,57-88.56', async () => {
  const restore = installPublicFetchMock();
  clearKpvBookMemoryCache();
  try {
    const resolvedDay = resolveLiturgicalDay({
      instant: new Date('2026-12-27T06:30:00+07:00'),
      ianaTimezone: 'Asia/Ho_Chi_Minh',
      branchCode: 'CM',
      celebrations: INITIAL_CELEBRATIONS,
      branchOverrides: INITIAL_OVERRIDES,
      ranks: INITIAL_RANKS,
      languageCode: 'vi',
    });

    const res = await resolveVerbatimPdfHourSections({
      resolvedDay,
      activeHour: 'MORNING_PRAYER',
    });
    assert.ok(res, '2026-12-27 Morning Prayer must resolve');

    const realigned = realignHourSectionItemAntiphons(res.sections, 'vi');

    const ps1 = realigned.find((s) => /Tv\s*62/i.test(s.titleByLang.vi ?? ''));
    const dan = realigned.find((s) => /Đn\s*3,57-88/i.test(s.titleByLang.vi ?? ''));
    const ps3 = realigned.find((s) => /Tv\s*149/i.test(s.titleByLang.vi ?? ''));

    assert.ok(ps1, '2026-12-27 MP must include Tv 62');
    assert.ok(dan, '2026-12-27 MP must include Tc Đn 3,57-88.56');
    assert.ok(ps3, '2026-12-27 MP must include Tv 149');

    const checkAntiphonLabelPair = (
      sec: typeof ps1,
      expectedLabel: string,
      expectedSnippet: RegExp
    ) => {
      const normalized = normalizeDisplayBlocks(sec!.blocksByLang.vi ?? [], sec!.titleByLang.vi);
      const closed = enrichPsalmCanticleClosingBlocks(normalized, {
        sectionTitle: sec!.titleByLang.vi,
        sectionCitation: sec!.citation,
        lang: 'vi',
      });
      const antiphons = closed.filter((b) => b.type === 'antiphon');
      assert.equal(antiphons.length, 2, `${sec!.titleByLang.vi} must have opening + closing antiphon`);
      assert.equal(antiphons[0].label, expectedLabel);
      assert.equal(antiphons[1].label, expectedLabel);
      assert.match(antiphons[0].text ?? '', expectedSnippet);
      assert.equal(antiphons[0].text, antiphons[1].text);
      return closed;
    };

    checkAntiphonLabelPair(ps1, 'ĐC 1:', /Hằng năm, cha mẹ Đức Giêsu/i);
    const danClosed = checkAntiphonLabelPair(dan, 'ĐC 2:', /Trẻ Giêsu lớn dần và mạnh khỏe/i);
    checkAntiphonLabelPair(ps3, 'ĐC 3:', /Cha mẹ Người rất đỗi ngạc nhiên/i);

    const danVerses = danClosed.filter((b) => b.type === 'verse');
    assert.deepEqual(
      danVerses.map((v) => (v.lines ?? []).length),
      EXPECTED_DAN_3_57_88_LINE_COUNTS
    );
    const noDoxRubrics = danClosed.filter(
      (b) => b.type === 'rubric' && b.label === 'NO_DOXOLOGY_RUBRIC'
    );
    assert.equal(noDoxRubrics.length, 1, 'Tc Đn 3,57-88.56 must emit exactly one NO_DOXOLOGY_RUBRIC');
  } finally {
    restore();
  }
});

test('None of the 11 * pause markers in Tc Đn 3,57-88.56 are ever parsed as italic (<em>)', () => {
  const pw1 = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'public/data/kpv-book/psalter-w1.json'), 'utf8')
  );
  const danSec = (pw1.days['0'].hours.MORNING_PRAYER as RawSection[]).find((s) =>
    /Đn\s*3,57-88/i.test(s.title ?? '')
  );
  assert.ok(danSec);
  const lines = (danSec.blocks ?? [])
    .filter((b) => b.type === 'verse')
    .flatMap((v) => v.lines ?? []);

  let pauseMarkersFound = 0;
  for (const line of lines) {
    const runsPreserved = parseSafeLiturgicalInline(line, { preserveLiturgicalAsterisk: true });
    for (const run of runsPreserved) {
      assert.notEqual(run.italic, true, `Line must never produce italic run: "${line}"`);
      if (run.pauseMarker && run.text === '*') {
        pauseMarkersFound += 1;
      }
    }

    // Even when joined across lines, preserveLiturgicalAsterisk must NEVER pair two * into <em>
    const runsDefault = parseSafeLiturgicalInline(line);
    for (const run of runsDefault) {
      assert.notEqual(run.italic, true, `Default inline parse must not italicize pause line: "${line}"`);
    }
  }
  assert.equal(pauseMarkersFound, 11, 'All 11 * markers must parse as pauseMarker runs');

  const multiLineJoined = lines.join('\n');
  const joinedRuns = parseSafeLiturgicalInline(multiLineJoined, {
    preserveLiturgicalAsterisk: true,
  });
  assert.equal(
    joinedRuns.some((r) => r.italic),
    false,
    'Joined multi-stanza Tc Đn 3,57-88.56 text must never italicize between * markers'
  );
  assert.equal(
    joinedRuns.filter((r) => r.pauseMarker && r.text === '*').length,
    11
  );
});

test('Defensive guard in normalizeDisplayBlocks splits any merged 8-line stanza in Tc Đn 3,57-88.56 into 4-line stanzas with alternating choir roles', () => {
  const mergedInput: StructuredLiturgyBlock[] = [
    {
      type: 'antiphon',
      role: 'ALL',
      label: 'ĐC 2:',
      text: 'Chúc tụng Chúa đi.',
    },
    {
      type: 'verse',
      role: 'CHOIR_1',
      stanza: 1,
      lines: [
        'Chúc tụng Chúa đi, mọi công trình của Chúa,',
        'muôn ngàn đời, hãy ca tụng suy tôn. *',
        'Chúc tụng Chúa đi, các thiên sứ của Người,',
        'chúc tụng Chúa đi, chín tầng trời thăm thẳm.',
        'Chúc tụng Chúa đi, nguồn nước tận cao xanh,',
        'chúc tụng Chúa đi, mọi cơ binh thượng giới, *',
        'Chúc tụng Chúa đi, mặt trời với mặt trăng,',
        'chúc tụng Chúa đi, hỡi tinh tú muôn ngàn.',
      ],
    },
    {
      type: 'verse',
      role: 'CHOIR_2',
      stanza: 2,
      lines: [
        'Chúc tụng Chúa đi, nào mưa sương tất cả,',
        'chúc tụng Chúa đi, mọi luồng gió cơn dông, *',
        'Chúc tụng Chúa đi, sức nóng với lửa hồng,',
        'chúc tụng Chúa đi, trời nồng và khí lạnh.',
      ],
    },
  ];

  const normalized = normalizeDisplayBlocks(mergedInput, 'Tc Đn 3,57-88.56');
  const verses = normalized.filter((b) => b.type === 'verse');
  assert.equal(verses.length, 3);
  assert.deepEqual(
    verses.map((v) => (v.lines ?? []).length),
    [4, 4, 4]
  );
  assert.deepEqual(
    verses.map((v) => v.role),
    ['CHOIR_1', 'CHOIR_2', 'CHOIR_1']
  );
  assert.deepEqual(
    verses.map((v) => v.stanza),
    [1, 2, 3]
  );
});

test('shouldRenderUnitDividerBefore triggers after closing repeated AntiphonBox before RomanDivisionHeading or next Psalm heading', () => {
  const blocks: StructuredLiturgyBlock[] = [
    { type: 'rubric', label: 'ROMAN_DIVISION', text: 'I' },
    { type: 'antiphon', label: 'ĐC 1:', text: 'Điệp ca mở đầu I.' },
    { type: 'verse', role: 'CHOIR_1', lines: ['Câu thơ 1.'] },
    { type: 'doxology', text: 'Vinh danh Chúa Cha...' },
    { type: 'antiphon', label: 'ĐC 1:', text: 'Điệp ca mở đầu I.' },
    { type: 'rubric', label: 'ROMAN_DIVISION', text: 'II' },
    { type: 'antiphon', label: 'ĐC 2:', text: 'Điệp ca mở đầu II.' },
    { type: 'verse', role: 'CHOIR_1', lines: ['Câu thơ 2.'] },
    { type: 'doxology', text: 'Vinh danh Chúa Cha...' },
    { type: 'antiphon', label: 'ĐC 2:', text: 'Điệp ca mở đầu II.' },
    { type: 'rubric', label: 'HEADING', text: 'Tv 149' },
  ];

  assert.equal(shouldRenderUnitDividerBefore(blocks, 0), false);
  assert.equal(shouldRenderUnitDividerBefore(blocks, 1), false);
  assert.equal(shouldRenderUnitDividerBefore(blocks, 5), true, 'Divider before Roman division II');
  assert.equal(shouldRenderUnitDividerBefore(blocks, 6), false);
  assert.equal(shouldRenderUnitDividerBefore(blocks, 10), true, 'Divider before next Psalm heading');
});

test('Schema version guardrails — DATA_SCHEMA_VERSION bumped to 2026.12.28.1 and BRANCH_MIGRATION_SCHEMA_VERSION preserved', () => {
  assert.equal(DATA_SCHEMA_VERSION, '2026.12.28.1');
  assert.equal(BRANCH_MIGRATION_SCHEMA_VERSION, '2026.12.17.1');
});
