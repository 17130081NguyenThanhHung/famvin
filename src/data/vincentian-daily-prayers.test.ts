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

test('All 15 maxims of St. Vincent de Paul are preserved verbatim in VI and accurately translated in EN', () => {
  const maxims = VINCENTIAN_BOOKLET_PRAYERS.find(
    (p) => p.id === 'prayer-booklet-st-vincent-maxims'
  );
  assert.ok(maxims);
  const viBlocks = maxims.translations.vi.blocks;
  assert.equal(viBlocks.length, 15);
  assert.match(viBlocks[0].text ?? '', /Tình yêu sáng tạo đến vô tận/);
  assert.match(viBlocks[13].text ?? '', /Mục đích của Tu Hội Truyền Giáo/);
  assert.match(viBlocks[14].text ?? '', /Phải có đời sống nội tâm/);

  const enTrans = maxims.translations.en;
  assert.ok(enTrans);
  assert.equal(enTrans.title, 'Maxims of Our Holy Founder Saint Vincent de Paul');
  assert.equal(enTrans.blocks.length, 15);
  assert.match(enTrans.blocks[0].text ?? '', /Love is inventive to infinity.*SV XI, 145-146/);
  assert.match(enTrans.blocks[13].text ?? '', /Congregation of the Mission.*\(C 1\)/);
  assert.match(enTrans.blocks[14].text ?? '', /interior life.*SV XII, 131/);
  assert.doesNotMatch(JSON.stringify(enTrans), /Tình yêu sáng tạo|Gia nghiệp của chúng ta/);
});

test('Evening Thanksgiving has solemn Vietnamese translation while preserving English original verbatim', () => {
  const tg = VINCENTIAN_BOOKLET_PRAYERS.find(
    (p) => p.id === 'prayer-booklet-evening-thanksgiving'
  );
  assert.ok(tg);
  assert.equal(tg.translations.vi.title, 'Kinh Tạ Ơn Buổi Tối');
  assert.match(tg.translations.vi.blocks[0]?.text ?? '', /Lạy Thiên Chúa của con, con tôn thờ Chúa/);
  assert.doesNotMatch(tg.translations.vi.blocks[0]?.text ?? '', /I adore you, my God/);
  assert.equal(tg.translations.en?.title, 'Act Of Thanksgiving (Evening)');
  assert.match(
    tg.translations.en?.blocks[0]?.text ?? '',
    /^I adore you, my God, and thank you for having created me/
  );
});

test('Divine Mercy prayer already includes both Vietnamese pleas (1) and (2) verbatim', () => {
  const mercy = VINCENTIAN_BOOKLET_PRAYERS.find(
    (p) => p.id === 'prayer-booklet-divine-mercy'
  );
  assert.ok(mercy);
  const viSerialized = JSON.stringify(mercy.translations.vi);
  assert.match(viSerialized, /KINH CẦU XIN LÒNG THƯƠNG XÓT CHÚA \(1\)/);
  assert.match(viSerialized, /Ôi Thiên Chúa, Đấng đầy lòng trắc ẩn/);
  assert.match(viSerialized, /KINH CẦU XIN LÒNG THƯƠNG XÓT CHÚA \(2\)/);
  assert.match(viSerialized, /Lạy Cha,\/ Đấng đầy lòng trắc ẩn/);
  assert.match(viSerialized, /Chúa là Thiên Đàng,\/ là Đấng cứu rỗi/);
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
