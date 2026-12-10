import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAdminPath,
  buildHeritagePath,
  buildHomePath,
  buildLiturgyPath,
  buildPrayersPath,
  extractLangFromPathname,
  isDetailDeepLinkRoute,
  isKnownAppPathname,
  localizeAppPath,
  parseAppPathname,
  resolveInitialBootRoute,
  stripLangQueryParam,
} from './app-router';

test('parseAppPathname and buildLiturgyPath handle root, date, hour, and Mass nested routes', () => {
  assert.deepEqual(parseAppPathname('/'), {
    main: 'LITURGY',
    subModule: 'HOURS',
    dateISO: null,
    hour: null,
    lang: null,
  });
  assert.deepEqual(parseAppPathname('/phung-vu'), {
    main: 'LITURGY',
    subModule: 'HOURS',
    dateISO: null,
    hour: null,
    lang: null,
  });
  assert.deepEqual(parseAppPathname('/phung-vu/2026-12-10'), {
    main: 'LITURGY',
    subModule: 'HOURS',
    dateISO: '2026-12-10',
    hour: null,
    lang: null,
  });
  assert.deepEqual(parseAppPathname('/phung-vu/2026-12-10/kinh-sang'), {
    main: 'LITURGY',
    subModule: 'HOURS',
    dateISO: '2026-12-10',
    hour: 'MORNING_PRAYER',
    lang: null,
  });
  assert.deepEqual(parseAppPathname('/phung-vu/2026-12-10/kinh-chieu'), {
    main: 'LITURGY',
    subModule: 'HOURS',
    dateISO: '2026-12-10',
    hour: 'EVENING_PRAYER_2',
    lang: null,
  });
  assert.deepEqual(parseAppPathname('/phung-vu/2026-12-10/bai-doc'), {
    main: 'LITURGY',
    subModule: 'MASS',
    dateISO: '2026-12-10',
    hour: null,
    lang: null,
  });
  assert.deepEqual(parseAppPathname('/phung-vu/kinh-toi'), {
    main: 'LITURGY',
    subModule: 'HOURS',
    dateISO: null,
    hour: 'NIGHT_PRAYER',
    lang: null,
  });

  // Invalid date gracefully falls back to default today liturgy
  assert.deepEqual(parseAppPathname('/phung-vu/2026-02-31/kinh-sang'), {
    main: 'LITURGY',
    subModule: 'HOURS',
    dateISO: null,
    hour: null,
    lang: null,
  });

  assert.equal(
    buildLiturgyPath({ dateISO: '2026-12-10', subModule: 'HOURS', hour: 'MORNING_PRAYER' }),
    '/phung-vu/2026-12-10/kinh-sang'
  );
  assert.equal(
    buildLiturgyPath({
      dateISO: '2026-12-10',
      subModule: 'HOURS',
      hour: 'MORNING_PRAYER',
      lang: 'en',
    }),
    '/en/phung-vu/2026-12-10/kinh-sang'
  );
  assert.equal(
    buildLiturgyPath({ dateISO: '2026-12-10', subModule: 'MASS', lang: 'fr' }),
    '/fr/phung-vu/2026-12-10/bai-doc'
  );
  assert.equal(buildLiturgyPath(), '/phung-vu');
  assert.equal(buildLiturgyPath({ lang: 'vi' }), '/phung-vu');
  assert.equal(buildLiturgyPath({ lang: 'es' }), '/es/phung-vu');
});

test('parseAppPathname and buildHeritagePath handle saints deep links, sub-tabs, and i18n prefixes', () => {
  assert.deepEqual(parseAppPathname('/di-san'), {
    main: 'HERITAGE',
    subTab: 'SAINTS',
    saintSlug: null,
    lang: null,
  });
  assert.deepEqual(parseAppPathname('/di-san/thanh-vinh-son-phaolo'), {
    main: 'HERITAGE',
    subTab: 'SAINTS',
    saintSlug: 'thanh-vinh-son-phaolo',
    lang: null,
  });
  assert.deepEqual(parseAppPathname('/en/di-san/thanh-vinh-son-phaolo'), {
    main: 'HERITAGE',
    subTab: 'SAINTS',
    saintSlug: 'thanh-vinh-son-phaolo',
    lang: 'en',
  });
  assert.deepEqual(parseAppPathname('/en/di-san'), {
    main: 'HERITAGE',
    subTab: 'SAINTS',
    saintSlug: null,
    lang: 'en',
  });
  assert.deepEqual(parseAppPathname('/fr/di-san/thu-vien'), {
    main: 'HERITAGE',
    subTab: 'LIBRARY',
    saintSlug: null,
    lang: 'fr',
  });

  assert.equal(
    buildHeritagePath({ subTab: 'SAINTS', saintSlug: 'Thánh Vinh Sơn Phaolô' }),
    '/di-san/thanh-vinh-son-phaolo'
  );
  assert.equal(
    buildHeritagePath({
      subTab: 'SAINTS',
      saintSlug: 'Thánh Vinh Sơn Phaolô',
      lang: 'en',
    }),
    '/en/di-san/thanh-vinh-son-phaolo'
  );
  assert.equal(
    buildHeritagePath({ subTab: 'SUPERIORS', lang: 'vi' }),
    '/di-san/be-tren-tong-quyen'
  );
  assert.equal(
    buildHeritagePath({ subTab: 'SUPERIORS', lang: 'la' }),
    '/la/di-san/be-tren-tong-quyen'
  );
});

test('parseAppPathname and buildPrayersPath handle categories, nested category+prayer, and i18n prefixes', () => {
  assert.deepEqual(parseAppPathname('/kinh-nguyen'), {
    main: 'PRAYERS',
    category: null,
    prayerSlug: null,
    lang: null,
  });
  assert.deepEqual(parseAppPathname('/fr/kinh-nguyen'), {
    main: 'PRAYERS',
    category: null,
    prayerSlug: null,
    lang: 'fr',
  });
  assert.deepEqual(parseAppPathname('/kinh-nguyen/kinh-hang-ngay'), {
    main: 'PRAYERS',
    category: 'DAILY_PRAYER',
    prayerSlug: null,
    lang: null,
  });
  assert.deepEqual(
    parseAppPathname('/en/kinh-nguyen/tuan-cuu-nhat/tuan-cuu-nhat-anh-phep-la'),
    {
      main: 'PRAYERS',
      category: 'MIRACULOUS_MEDAL_NOVENA',
      prayerSlug: 'tuan-cuu-nhat-anh-phep-la',
      lang: 'en',
    }
  );
  assert.deepEqual(parseAppPathname('/kinh-nguyen/kinh-dang-ngay-cua-gia-dinh-vinh-son'), {
    main: 'PRAYERS',
    category: null,
    prayerSlug: 'kinh-dang-ngay-cua-gia-dinh-vinh-son',
    lang: null,
  });

  assert.equal(
    buildPrayersPath({
      category: 'MIRACULOUS_MEDAL_NOVENA',
      prayerSlug: 'Tuần Cửu Nhật Ảnh Phép Lạ',
    }),
    '/kinh-nguyen/tuan-cuu-nhat/tuan-cuu-nhat-anh-phep-la'
  );
  assert.equal(
    buildPrayersPath({
      category: 'MIRACULOUS_MEDAL_NOVENA',
      prayerSlug: 'Tuần Cửu Nhật Ảnh Phép Lạ',
      lang: 'fr',
    }),
    '/fr/kinh-nguyen/tuan-cuu-nhat/tuan-cuu-nhat-anh-phep-la'
  );
  assert.equal(buildPrayersPath({ category: 'ALL', prayerSlug: null, lang: 'en' }), '/en/kinh-nguyen');
});

test('parseAppPathname and buildAdminPath map all Admin sub-tabs with and without language prefixes', () => {
  const expected: [string, string][] = [
    ['/admin/phung-vu', 'LITURGY_EDITOR'],
    ['/admin/di-san', 'HERITAGE_CRUD'],
    ['/admin/kinh-nguyen', 'PRAYER_EDITOR'],
    ['/admin/gia-lap', 'SIMULATOR'],
    ['/admin/cai-dat', 'SYSTEM_CLOUD'],
    ['/admin/phan-quyen', 'ADMIN_TEAM'],
    ['/admin/thong-ke', 'ANALYTICS'],
  ];

  for (const [path, tabId] of expected) {
    assert.deepEqual(parseAppPathname(path), {
      main: 'ADMIN',
      adminTab: tabId,
      lang: null,
    });
    assert.equal(buildAdminPath(tabId as Parameters<typeof buildAdminPath>[0]), path);
    assert.equal(
      buildAdminPath(tabId as Parameters<typeof buildAdminPath>[0], 'en'),
      `/en${path}`
    );
    assert.deepEqual(parseAppPathname(`/en${path}`), {
      main: 'ADMIN',
      adminTab: tabId,
      lang: 'en',
    });
  }

  assert.deepEqual(parseAppPathname('/admin'), {
    main: 'ADMIN',
    adminTab: null,
    lang: null,
  });
});

test('i18n path helpers localize in place, keep Vietnamese prefix-free, and build home paths', () => {
  assert.equal(buildHomePath('vi'), '/');
  assert.equal(buildHomePath(), '/');
  assert.equal(buildHomePath('en'), '/en');
  assert.equal(buildHomePath('fr'), '/fr');

  // Switch language in place without losing route context
  assert.equal(
    localizeAppPath('/di-san/thanh-vinh-son-phaolo', 'en'),
    '/en/di-san/thanh-vinh-son-phaolo'
  );
  assert.equal(
    localizeAppPath('/en/di-san/thanh-vinh-son-phaolo', 'fr'),
    '/fr/di-san/thanh-vinh-son-phaolo'
  );
  assert.equal(
    localizeAppPath('/fr/di-san/thanh-vinh-son-phaolo', 'vi'),
    '/di-san/thanh-vinh-son-phaolo'
  );
  assert.equal(localizeAppPath('/en', 'vi'), '/');
  assert.equal(localizeAppPath('/', 'es'), '/es');

  assert.deepEqual(extractLangFromPathname('/en/phung-vu/2026-12-10/kinh-chieu'), {
    lang: 'en',
    strippedPathname: '/phung-vu/2026-12-10/kinh-chieu',
    hasExplicitPrefix: true,
  });
  assert.deepEqual(extractLangFromPathname('/en'), {
    lang: 'en',
    strippedPathname: '/',
    hasExplicitPrefix: true,
  });
  assert.deepEqual(extractLangFromPathname('/kinh-nguyen'), {
    lang: null,
    strippedPathname: '/kinh-nguyen',
    hasExplicitPrefix: false,
  });

  assert.equal(stripLangQueryParam('?lang=en&psalm=99'), '?psalm=99');
  assert.equal(stripLangQueryParam('?lang=en'), '');
  assert.equal(stripLangQueryParam('?mode=SEASONAL'), '?mode=SEASONAL');
});

test('resolveInitialBootRoute distinguishes direct deep links, reload on listing pages, reload on detail pages, and 404 recovery', () => {
  // 1. Direct external visit to deep link or localized listing -> render exact page
  const directSaint = resolveInitialBootRoute({
    pathname: '/di-san/thanh-vinh-son-phaolo',
    search: '',
    navigationType: 'navigate',
  });
  assert.equal(directSaint.effectiveLang, 'vi');
  assert.equal(directSaint.parsed.main, 'HERITAGE');
  assert.equal(
    directSaint.parsed.main === 'HERITAGE' ? directSaint.parsed.saintSlug : null,
    'thanh-vinh-son-phaolo'
  );
  assert.equal(directSaint.shouldReplaceUrl, null);
  assert.equal(directSaint.redirectedFromReload, false);

  const directEnPrayers = resolveInitialBootRoute({
    pathname: '/en/kinh-nguyen',
    search: '',
    navigationType: 'navigate',
  });
  assert.equal(directEnPrayers.effectiveLang, 'en');
  assert.equal(directEnPrayers.parsed.main, 'PRAYERS');
  assert.equal(directEnPrayers.shouldReplaceUrl, null);
  assert.equal(directEnPrayers.redirectedFromReload, false);

  // 2. Browser Reload (F5) on main listing page -> smoothly return to language home
  const reloadViHeritageList = resolveInitialBootRoute({
    pathname: '/di-san',
    search: '',
    navigationType: 'reload',
  });
  assert.equal(reloadViHeritageList.effectiveLang, 'vi');
  assert.equal(reloadViHeritageList.parsed.main, 'LITURGY');
  assert.equal(reloadViHeritageList.shouldReplaceUrl, '/');
  assert.equal(reloadViHeritageList.redirectedFromReload, true);

  const reloadEnPrayersList = resolveInitialBootRoute({
    pathname: '/en/kinh-nguyen',
    search: '',
    navigationType: 'reload',
  });
  assert.equal(reloadEnPrayersList.effectiveLang, 'en');
  assert.equal(reloadEnPrayersList.parsed.main, 'LITURGY');
  assert.equal(reloadEnPrayersList.shouldReplaceUrl, '/en');
  assert.equal(reloadEnPrayersList.redirectedFromReload, true);

  // 3. Browser Reload (F5) on a shared detail deep link or Admin tab -> preserve exact view
  const reloadEnSaintDetail = resolveInitialBootRoute({
    pathname: '/en/di-san/thanh-vinh-son-phaolo',
    search: '',
    navigationType: 'reload',
  });
  assert.equal(reloadEnSaintDetail.effectiveLang, 'en');
  assert.equal(reloadEnSaintDetail.parsed.main, 'HERITAGE');
  assert.equal(
    reloadEnSaintDetail.parsed.main === 'HERITAGE'
      ? reloadEnSaintDetail.parsed.saintSlug
      : null,
    'thanh-vinh-son-phaolo'
  );
  assert.equal(reloadEnSaintDetail.shouldReplaceUrl, null);
  assert.equal(reloadEnSaintDetail.redirectedFromReload, false);

  const reloadLiturgyHour = resolveInitialBootRoute({
    pathname: '/phung-vu/2026-12-10/kinh-chieu',
    search: '',
    navigationType: 'reload',
  });
  assert.equal(reloadLiturgyHour.parsed.main, 'LITURGY');
  assert.equal(
    reloadLiturgyHour.parsed.main === 'LITURGY' ? reloadLiturgyHour.parsed.hour : null,
    'EVENING_PRAYER_2'
  );
  assert.equal(reloadLiturgyHour.shouldReplaceUrl, null);
  assert.equal(reloadLiturgyHour.redirectedFromReload, false);

  const reloadAdminTab = resolveInitialBootRoute({
    pathname: '/en/admin/di-san',
    search: '',
    navigationType: 'reload',
  });
  assert.equal(reloadAdminTab.parsed.main, 'ADMIN');
  assert.equal(reloadAdminTab.shouldReplaceUrl, null);

  // 4. Redundant /vi prefix & legacy ?lang=en normalization
  const redundantVi = resolveInitialBootRoute({
    pathname: '/vi/di-san/thanh-vinh-son-phaolo',
    search: '',
    navigationType: 'navigate',
  });
  assert.equal(redundantVi.effectiveLang, 'vi');
  assert.equal(redundantVi.shouldReplaceUrl, '/di-san/thanh-vinh-son-phaolo');

  const legacyQueryLang = resolveInitialBootRoute({
    pathname: '/phung-vu/2026-09-27/bai-doc',
    search: '?mode=SEASONAL&lang=en',
    navigationType: 'navigate',
  });
  assert.equal(legacyQueryLang.effectiveLang, 'en');
  assert.equal(legacyQueryLang.shouldReplaceUrl, '/en/phung-vu/2026-09-27/bai-doc?mode=SEASONAL');

  // 5. Unknown 404 route -> recover cleanly to language home without blank page
  const unknownEn = resolveInitialBootRoute({
    pathname: '/en/khong-ton-tai/abc',
    search: '',
    navigationType: 'navigate',
  });
  assert.equal(unknownEn.isUnknownRoute, true);
  assert.equal(unknownEn.effectiveLang, 'en');
  assert.equal(unknownEn.parsed.main, 'LITURGY');
  assert.equal(unknownEn.shouldReplaceUrl, '/en');

  assert.equal(isKnownAppPathname('/en/di-san/thanh-vinh-son-phaolo'), true);
  assert.equal(isKnownAppPathname('/en/khong-ton-tai'), false);
  assert.equal(isDetailDeepLinkRoute(parseAppPathname('/di-san')), false);
  assert.equal(isDetailDeepLinkRoute(parseAppPathname('/di-san/thanh-vinh-son-phaolo')), true);
});
