import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  findMissalFeastByDate,
  findMissalFeastBySaint,
  getMissalFeastPrayers,
  missalFeastToMassReadings,
  searchMissalFeasts,
  type VincentianMissalArchive,
} from './vincentian-missal-loader';

const missalPath = path.resolve(process.cwd(), 'public/data/vincentian-missal/missal.json');
const archive = JSON.parse(fs.readFileSync(missalPath, 'utf-8')) as VincentianMissalArchive;

test('Vincentian Missal JSON contains all 32 feasts and 6 ordinary rites with zero hygiene issues', () => {
  assert.equal(archive.feasts.length, 32);
  assert.equal(archive.ordinaryRites.length, 6);
  assert.equal(archive.totalPages, 187);

  const rawJson = JSON.stringify(archive);
  assert.equal(/Bè\s*[I12]/.test(rawJson), false, 'Must never contain Bè I/Bè II labels');
  assert.equal(/Choir\s*[I12]/i.test(rawJson), false, 'Must never contain Choir I/II labels');
  assert.equal(rawJson.includes('+++'), false, 'Must strip draft +++ markers');
  assert.equal(rawJson.includes('\u00d0'), false, 'Must normalize U+00D0 Ð to U+0110 Đ');
  assert.equal(/\bX\s+Tin Mừng/.test(rawJson), false, 'Must normalize Gospel cross ✠');

  for (const feast of archive.feasts) {
    assert.ok(feast.biographyParagraphs.length > 0, `${feast.mmdd} must have verbatim biography`);
    const partTypes = new Set(feast.massParts.map((p) => p.partType));
    for (const req of [
      'ENTRANCE_ANTIPHON',
      'COLLECT',
      'FIRST_READING',
      'RESPONSORIAL_PSALM',
      'GOSPEL_ACCLAMATION',
      'GOSPEL',
      'PRAYER_OVER_OFFERINGS',
      'PREFACE',
      'COMMUNION_ANTIPHON',
      'PRAYER_AFTER_COMMUNION',
    ] as const) {
      assert.ok(partTypes.has(req), `${feast.mmdd} missing ${req}`);
    }
  }
});

test('Key verbatim feasts match the PDF (Seton, Molla, Louise, Perboyre, Vincent, Spanish Martyrs, Miraculous Medal)', () => {
  const seton = findMissalFeastByDate(archive, '2026-01-04');
  assert.ok(seton);
  assert.match(seton.vietnameseTitle, /Ê-LI-ZA-BÉT AN-NA XE-TÔN/);
  assert.match(seton.biographyParagraphs[0], /New York/);

  const molla = findMissalFeastByDate(archive, '2026-04-28');
  assert.ok(molla);
  const mollaFirstReadings = molla.massParts.filter((p) => p.partType === 'FIRST_READING');
  assert.equal(mollaFirstReadings.length, 2, 'St. Gianna Molla has 2 optional First Readings');

  const louise = findMissalFeastByDate(archive, '2026-05-09');
  assert.ok(louise);
  assert.equal(louise.rankLabel, 'Đại lễ');
  assert.ok(louise.massParts.some((p) => p.partType === 'SECOND_READING'));
  assert.ok(louise.massParts.some((p) => p.partType === 'SOLEMN_BLESSING'));

  const perboyre = findMissalFeastByDate(archive, '2026-09-11');
  assert.ok(perboyre);
  const perboyreFirst = perboyre.massParts.filter((p) => p.partType === 'FIRST_READING');
  assert.equal(perboyreFirst.length, 2);
  assert.match(perboyreFirst[0].citation ?? '', /Hc 51/);
  assert.match(perboyreFirst[1].citation ?? '', /Rm 8/);

  const vincent = findMissalFeastByDate(archive, '2026-09-27');
  assert.ok(vincent);
  assert.equal(vincent.rankLabel, 'Đại lễ');
  assert.ok(vincent.massParts.some((p) => p.partType === 'SECOND_READING'));
  assert.ok(vincent.massParts.some((p) => p.partType === 'GOSPEL' && (p.citation ?? '').includes('Mt 25')));

  const spanishMartyrs = findMissalFeastByDate(archive, '2026-11-06');
  assert.ok(spanishMartyrs?.appendix);
  assert.equal(spanishMartyrs.appendix.groups.length, 2);
  assert.equal(spanishMartyrs.appendix.groups[0].entries.length, 43);
  assert.equal(spanishMartyrs.appendix.groups[1].entries.length, 54);

  const medal = findMissalFeastByDate(archive, '2026-11-27');
  assert.ok(medal);
  assert.match(medal.vietnameseTitle, /ĐỨC MẸ BAN ẢNH LÀM PHÉP LẠ/);
  assert.ok(medal.massParts.some((p) => p.partType === 'GOSPEL' && (p.citation ?? '').includes('Ga 2')));
});

test('missalFeastToMassReadings and getMissalFeastPrayers produce clean structured liturgy', () => {
  const medal = findMissalFeastByDate(archive, '2026-11-27')!;
  const readings = missalFeastToMassReadings(medal);
  assert.ok(readings.some((r) => r.partType === 'ENTRANCE_ANTIPHON'));
  assert.ok(readings.some((r) => r.partType === 'FIRST_READING' && r.citationByLang.vi.includes('Kh 12')));
  const psalm = readings.find((r) => r.partType === 'RESPONSORIAL_PSALM');
  assert.ok(psalm?.psalmResponseByLang?.vi);
  assert.ok((psalm?.blocksByLang.vi ?? []).length >= 3);
  const gospel = readings.find((r) => r.partType === 'GOSPEL');
  assert.ok(gospel?.rubricIntroByLang?.vi?.startsWith('✠'));

  const prayers = getMissalFeastPrayers(medal);
  assert.ok(prayers.some((p) => p.partType === 'COLLECT'));
  assert.ok(prayers.some((p) => p.partType === 'PREFACE' && (p.lines?.length ?? 0) > 10));
  assert.ok(prayers.some((p) => p.partType === 'PRAYER_AFTER_COMMUNION'));
});

test('findMissalFeastBySaint maps cross-date saints and searchMissalFeasts supports diacritic-insensitive search', () => {
  const clet = findMissalFeastBySaint(archive, {
    id: 'saint-francis-regis-clet',
    feastMonth: 2,
    feastDay: 18,
  });
  assert.equal(clet?.mmdd, '07-09');

  const rogue = findMissalFeastBySaint(archive, {
    id: 'blessed-pierre-rene-rogue',
    feastMonth: 3,
    feastDay: 3,
  });
  assert.equal(rogue?.mmdd, '09-02');

  const results = searchMissalFeasts(archive, 'ozanam');
  assert.ok(results.length >= 1);
  assert.ok(results.some((r) => r.mmdd === '09-09'));

  const byDate = searchMissalFeasts(archive, '27/9');
  assert.equal(byDate.length, 1);
  assert.equal(byDate[0].mmdd, '09-27');
});

test('loadVincentianMissal evicts failed/malformed fetches from cache and recovers on retry', async () => {
  const {
    clearVincentianMissalMemoryCache,
    loadVincentianMissal,
  } = await import('./vincentian-missal-loader');

  const originalFetch = globalThis.fetch;
  try {
    clearVincentianMissalMemoryCache();
    let attempt = 0;

    globalThis.fetch = (async () => {
      attempt += 1;
      if (attempt === 1) throw new Error('Network offline');
      if (attempt === 2) {
        return {
          ok: true,
          status: 200,
          headers: new Headers({ 'content-type': 'text/html' }),
          json: async () => ({ feasts: [] }),
        } as unknown as Response;
      }
      if (attempt === 3) {
        return {
          ok: true,
          status: 200,
          headers: new Headers({ 'content-type': 'application/json' }),
          json: async () => ({ broken: true }),
        } as unknown as Response;
      }
      return {
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => archive,
      } as unknown as Response;
    }) as typeof fetch;

    assert.equal(await loadVincentianMissal(), null);
    assert.equal(await loadVincentianMissal(), null);
    assert.equal(await loadVincentianMissal(), null);

    const loaded = await loadVincentianMissal();
    assert.ok(loaded);
    assert.equal(loaded.feasts.length, 32);
    assert.equal(attempt, 4);

    // Cached on subsequent call
    const again = await loadVincentianMissal();
    assert.ok(again);
    assert.equal(attempt, 4);
  } finally {
    clearVincentianMissalMemoryCache();
    globalThis.fetch = originalFetch;
  }
});

test('Vincentian Missal helpers safely handle malformed archives and feasts without throwing', () => {
  const malformedArchive = { feasts: null } as unknown as VincentianMissalArchive;
  assert.equal(findMissalFeastByDate(malformedArchive, '2026-09-27'), null);
  assert.equal(
    findMissalFeastBySaint(malformedArchive, { id: 'saint-vincent-de-paul', feastMonth: 9, feastDay: 27 }),
    null
  );
  assert.deepEqual(searchMissalFeasts(malformedArchive, 'vinh son'), []);

  const malformedFeast = { id: 'broken', mmdd: '09-27', massParts: null } as unknown as VincentianMissalArchive['feasts'][number];
  assert.deepEqual(missalFeastToMassReadings(malformedFeast), []);
  assert.deepEqual(getMissalFeastPrayers(malformedFeast), []);
});

