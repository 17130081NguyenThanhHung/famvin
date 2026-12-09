import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_PAGE_BANNERS,
  bannerPositionToObjectPosition,
  interpolateBannerTemplate,
  isPageBannerCustomized,
  resetPageBannerInBundle,
  resolvePageBanner,
  sanitizePageBannersBundle,
  updatePageBannerInBundle,
} from './page-banners';

test('interpolateBannerTemplate replaces {n}, {{totalSaints}}, and {{totalPrayers}} dynamically', () => {
  assert.equal(
    interpolateBannerTemplate('{n} Thánh & Chân phước Gia đình Vinh Sơn', { totalSaints: 85 }),
    '85 Thánh & Chân phước Gia đình Vinh Sơn'
  );
  assert.equal(
    interpolateBannerTemplate('{{totalSaints}} Thánh & Chân phước Gia đình Vinh Sơn', {
      totalSaints: 92,
    }),
    '92 Thánh & Chân phước Gia đình Vinh Sơn'
  );
  assert.equal(
    interpolateBannerTemplate('Kho tàng {{ totalPrayers }} bài kinh truyền thống', {
      totalPrayers: 44,
    }),
    'Kho tàng 44 bài kinh truyền thống'
  );
});

test('resolvePageBanner returns defaults with live saint count when uncustomized', () => {
  const resolved = resolvePageBanner('heritage', 'vi', {}, undefined, { totalSaints: 83 });
  assert.equal(resolved.isCustomized, false);
  assert.equal(resolved.imageUrl, DEFAULT_PAGE_BANNERS.heritage.defaultImageUrl);
  assert.equal(resolved.imagePosition, 'top');
  assert.match(resolved.title, /83/);
  assert.equal(resolved.title.includes('{n}'), false);
});

test('updatePageBannerInBundle stores only customized fields and resolves overrides cleanly', () => {
  const updated = updatePageBannerInBundle(
    {},
    'heritage',
    {
      lang: 'vi',
      subtitle: 'HỒ SƠ CÁC THÁNH',
      title: '{{totalSaints}} Vị Thánh & Chân phước Vinh Sơn',
      description: 'Tổng hợp tiểu sử và ngày lễ trong năm phụng vụ.',
      imageUrl: 'https://example.org/banner-heritage.jpg',
      imagePosition: 'center',
    },
    undefined
  );

  assert.equal(isPageBannerCustomized('heritage', updated), true);
  assert.equal(isPageBannerCustomized('prayers', updated), false);

  const resolvedVi = resolvePageBanner('heritage', 'vi', updated, undefined, { totalSaints: 87 });
  assert.equal(resolvedVi.subtitle, 'HỒ SƠ CÁC THÁNH');
  assert.equal(resolvedVi.title, '87 Vị Thánh & Chân phước Vinh Sơn');
  assert.equal(resolvedVi.rawTitle, '{{totalSaints}} Vị Thánh & Chân phước Vinh Sơn');
  assert.equal(resolvedVi.imageUrl, 'https://example.org/banner-heritage.jpg');
  assert.equal(resolvedVi.imagePosition, 'center');
  assert.equal(resolvedVi.isCustomized, true);

  // English falls back to default copy while sharing the updated banner artwork
  const resolvedEn = resolvePageBanner('heritage', 'en', updated, undefined, { totalSaints: 87 });
  assert.equal(resolvedEn.imageUrl, 'https://example.org/banner-heritage.jpg');
  assert.match(resolvedEn.title, /87/);
});

test('resetPageBannerInBundle reverts banner back to built-in default without touching the other banner', () => {
  let bundle = updatePageBannerInBundle({}, 'heritage', {
    lang: 'vi',
    subtitle: 'Tuỳ chỉnh Di Sản',
    title: 'Tiêu đề mới',
    description: 'Mô tả mới',
    imageUrl: 'https://example.org/h.jpg',
    imagePosition: 'bottom',
  });
  bundle = updatePageBannerInBundle(bundle, 'prayers', {
    lang: 'vi',
    subtitle: 'Tuỳ chỉnh Kinh Nguyện',
    title: 'Kinh nguyện Vinh Sơn',
    description: 'Bộ kinh hằng ngày',
    imageUrl: 'https://example.org/p.jpg',
    imagePosition: 'top',
  });

  const afterReset = resetPageBannerInBundle(bundle, 'heritage');
  assert.equal(isPageBannerCustomized('heritage', afterReset), false);
  assert.equal(isPageBannerCustomized('prayers', afterReset), true);
  assert.equal(afterReset.prayers?.imageUrl, 'https://example.org/p.jpg');
});

test('sanitizePageBannersBundle drops invalid keys, empty strings, and unknown positions', () => {
  const clean = sanitizePageBannersBundle({
    heritage: {
      imageUrl: '  /custom/banner.jpg  ',
      imagePosition: 'invalid-pos',
      translations: {
        VI: { subtitle: '  Nhãn phụ  ', title: '   ' },
      },
    },
    unknownBanner: { imageUrl: 'https://evil.example/x.jpg' },
  });

  assert.equal(clean.heritage?.imageUrl, '/custom/banner.jpg');
  assert.equal(clean.heritage?.imagePosition, undefined);
  assert.deepEqual(clean.heritage?.translations, { vi: { subtitle: 'Nhãn phụ' } });
  assert.equal('unknownBanner' in clean, false);
  assert.equal(bannerPositionToObjectPosition('top'), 'center 36%');
  assert.equal(bannerPositionToObjectPosition('center'), 'center center');
  assert.equal(bannerPositionToObjectPosition('bottom'), 'center 80%');
});
