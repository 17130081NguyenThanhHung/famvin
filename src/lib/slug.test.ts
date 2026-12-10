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

test('getSaintRouteSlug and findSaintBySlug resolve canonical Vietnamese and legacy seed slugs across INITIAL_SAINTS', () => {
  const vincent = findSaintBySlug(INITIAL_SAINTS, 'thanh-vinh-son-phaolo');
  assert.ok(vincent, 'Expected to find St. Vincent de Paul by Vietnamese slug');
  assert.equal(vincent.slug, 'st-vincent-de-paul');
  assert.equal(getSaintRouteSlug(vincent), 'thanh-vinh-son-phaolo');

  const havlik = findSaintBySlug(INITIAL_SAINTS, 'chan-phuoc-jan-havlik');
  assert.ok(havlik, 'Expected to find Bl. Jan Havlik by Vietnamese slug');
  assert.equal(havlik.slug, 'bl-jan-havlik');
  assert.equal(getSaintRouteSlug(havlik), 'chan-phuoc-jan-havlik');

  // Legacy English seed slug still resolves cleanly
  assert.equal(findSaintBySlug(INITIAL_SAINTS, 'st-louise-de-marillac')?.slug, 'st-louise-de-marillac');

  // Every seeded saint resolves back to itself via its canonical Vietnamese route slug
  for (const saint of INITIAL_SAINTS) {
    const slug = getSaintRouteSlug(saint);
    assert.ok(slug.length > 0, `Empty slug for saint ${saint.id}`);
    assert.equal(findSaintBySlug(INITIAL_SAINTS, slug)?.id, saint.id);
  }
});

test('getPrayerRouteSlug and findPrayerBySlug resolve canonical Vietnamese and legacy slugs across INITIAL_PRAYERS', () => {
  for (const prayer of INITIAL_PRAYERS) {
    const slug = getPrayerRouteSlug(prayer);
    assert.ok(slug.length > 0, `Empty slug for prayer ${prayer.id}`);
    assert.equal(findPrayerBySlug(INITIAL_PRAYERS, slug)?.id, prayer.id);
    assert.equal(findPrayerBySlug(INITIAL_PRAYERS, prayer.slug)?.id, prayer.id);
  }
});
