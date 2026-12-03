import test from 'node:test';
import assert from 'node:assert/strict';
import {
  VINCENTIAN_BOOKLET_PDF_PATH,
  VINCENTIAN_BOOKLET_PRAYERS,
} from './vincentian-daily-prayers';
import { INITIAL_PRAYERS } from './heritage-seed';

test('VINCENTIAN_BOOKLET_PRAYERS includes all key verbatim prayers from KINH HANG NGAY Revised v5.pdf', () => {
  assert.equal(
    VINCENTIAN_BOOKLET_PDF_PATH,
    '/assets/aistudio/KINH_HANG_NGAY_Revised_v5_ee64f3ea.pdf'
  );
  assert.ok(VINCENTIAN_BOOKLET_PRAYERS.length >= 12);

  const ids = new Set(VINCENTIAN_BOOKLET_PRAYERS.map((p) => p.id));
  const expectedIds = [
    'prayer-booklet-daily-offering',
    'prayer-booklet-st-vincent',
    'prayer-booklet-after-meditation',
    'prayer-booklet-vocations-cm',
    'prayer-booklet-st-joseph',
    'prayer-booklet-evening-thanksgiving',
    'prayer-booklet-angelus',
    'prayer-booklet-regina-caeli',
    'prayer-booklet-st-vincent-maxims',
    'prayer-booklet-rosary',
    'prayer-booklet-divine-mercy',
    'prayer-booklet-da-pacem',
    'prayer-booklet-office-chants',
  ];
  for (const id of expectedIds) {
    assert.ok(ids.has(id), `Missing expected prayer ID: ${id}`);
  }
});

test('All 15 maxims of St. Vincent de Paul are preserved verbatim', () => {
  const maxims = VINCENTIAN_BOOKLET_PRAYERS.find(
    (p) => p.id === 'prayer-booklet-st-vincent-maxims'
  );
  assert.ok(maxims);
  const viBlocks = maxims.translations.vi.blocks;
  assert.equal(viBlocks.length, 15);
  assert.match(viBlocks[0].text ?? '', /Tình yêu sáng tạo đến vô tận/);
  assert.match(viBlocks[13].text ?? '', /Mục đích của Tu Hội Truyền Giáo/);
  assert.match(viBlocks[14].text ?? '', /Phải có đời sống nội tâm/);
});

test('INITIAL_PRAYERS merges booklet prayers with existing seed prayers and contains zero choir voice labels', () => {
  const allIds = INITIAL_PRAYERS.map((p) => p.id);
  const uniqueIds = new Set(allIds);
  assert.equal(uniqueIds.size, allIds.length, 'Duplicate prayer IDs found in INITIAL_PRAYERS');
  assert.ok(uniqueIds.has('prayer-booklet-daily-offering'));
  assert.ok(uniqueIds.has('prayer-miraculous-medal-novena'));
  assert.ok(uniqueIds.has('prayer-litany-vincentian'));

  const serialized = JSON.stringify(INITIAL_PRAYERS);
  assert.doesNotMatch(serialized, /Bè I|Bè II|Choir I|Choir II/);
  assert.doesNotMatch(serialized, /\btr\.\s*\d|\bpp?\.\s*\d|\btrang\s*\d|\bPDF\b/i);
  assert.match(serialized, /Chân phước Durando/);
  assert.match(serialized, /Da Pacem Domine, in diebus nostris/);
  assert.match(serialized, /Lạy Chúa là Đấng Israel trông đợi/);
});
