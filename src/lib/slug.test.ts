import test from 'node:test';
import assert from 'node:assert/strict';
import {
  findPrayerBySlug,
  findSaintBySlug,
  getPrayerRouteSlug,
  getSaintRouteSlug,
  toSlug,
} from './slug';
import { INITIAL_SAINTS } from '../data/saints-seed';
import { INITIAL_PRAYERS } from '../data/heritage-seed';

test('toSlug converts Vietnamese diacritics, đ/Đ, punctuation, and whitespace accurately', () => {
  assert.equal(toSlug('Thánh Vinh Sơn Phaolô'), 'thanh-vinh-son-phaolo');
  assert.equal(toSlug('Tuần Cửu Nhật Ảnh Phép Lạ'), 'tuan-cuu-nhat-anh-phep-la');
  assert.equal(toSlug('Chân phước Ján Havlík'), 'chan-phuoc-jan-havlik');
  assert.equal(toSlug('Đức Mẹ Ảnh Phép Lạ — Ngày 27/11!'), 'duc-me-anh-phep-la-ngay-27-11');
  assert.equal(toSlug('  Kinh  Dâng   Ngày (Gia Đình Vinh Sơn)  '), 'kinh-dang-ngay-gia-dinh-vinh-son');
  assert.equal(toSlug(''), '');
});

test('getSaintRouteSlug and findSaintBySlug resolve localized slugs across vi, en, fr, es, it, la', () => {
  const vincent = findSaintBySlug(INITIAL_SAINTS, 'thanh-vinh-son-phaolo');
  assert.ok(vincent, 'Expected to find St. Vincent de Paul by Vietnamese slug');
  assert.equal(vincent.slug, 'st-vincent-de-paul');
  assert.equal(getSaintRouteSlug(vincent, 'vi'), 'thanh-vinh-son-phaolo');
  assert.equal(getSaintRouteSlug(vincent, 'en'), 'st-vincent-de-paul');
  assert.equal(getSaintRouteSlug(vincent, 'fr'), 'saint-vincent-de-paul');

  // Bi-directional reverse resolution from all language variants back to the same saint ID
  assert.equal(findSaintBySlug(INITIAL_SAINTS, 'st-vincent-de-paul')?.id, vincent.id);
  assert.equal(findSaintBySlug(INITIAL_SAINTS, 'saint-vincent-de-paul')?.id, vincent.id);
  assert.equal(findSaintBySlug(INITIAL_SAINTS, getSaintRouteSlug(vincent, 'es'))?.id, vincent.id);
  assert.equal(findSaintBySlug(INITIAL_SAINTS, getSaintRouteSlug(vincent, 'it'))?.id, vincent.id);
  assert.equal(findSaintBySlug(INITIAL_SAINTS, getSaintRouteSlug(vincent, 'la'))?.id, vincent.id);

  const havlik = findSaintBySlug(INITIAL_SAINTS, 'chan-phuoc-jan-havlik');
  assert.ok(havlik, 'Expected to find Bl. Jan Havlik by Vietnamese slug');
  assert.equal(havlik.slug, 'bl-jan-havlik');
  assert.equal(getSaintRouteSlug(havlik, 'vi'), 'chan-phuoc-jan-havlik');
  assert.equal(getSaintRouteSlug(havlik, 'en'), 'bl-jan-havlik');
  assert.equal(findSaintBySlug(INITIAL_SAINTS, getSaintRouteSlug(havlik, 'fr'))?.id, havlik.id);

  // Every seeded saint resolves back to itself across vi, en, fr, es, it, la
  const langs = ['vi', 'en', 'fr', 'es', 'it', 'la'] as const;
  for (const saint of INITIAL_SAINTS) {
    for (const lang of langs) {
      const slug = getSaintRouteSlug(saint, lang);
      assert.ok(slug.length > 0, `Empty slug for saint ${saint.id} (${lang})`);
      assert.equal(
        findSaintBySlug(INITIAL_SAINTS, slug)?.id,
        saint.id,
        `Failed round-trip for saint ${saint.id} in ${lang} via slug "${slug}"`
      );
    }
  }
});

test('getPrayerRouteSlug and findPrayerBySlug resolve localized slugs across languages for INITIAL_PRAYERS', () => {
  const langs = ['vi', 'en', 'fr', 'es', 'it', 'la'] as const;
  for (const prayer of INITIAL_PRAYERS) {
    for (const lang of langs) {
      const slug = getPrayerRouteSlug(prayer, lang);
      assert.ok(slug.length > 0, `Empty slug for prayer ${prayer.id} (${lang})`);
      assert.equal(
        findPrayerBySlug(INITIAL_PRAYERS, slug)?.id,
        prayer.id,
        `Failed round-trip for prayer ${prayer.id} in ${lang} via slug "${slug}"`
      );
    }
    assert.equal(findPrayerBySlug(INITIAL_PRAYERS, prayer.slug)?.id, prayer.id);
  }
});
