import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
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
  resolveLiturgyPopState,
  stripLangQueryParam,
  syncBrowserUrl,
  translateAppPathname,
} from './app-router';
import { INITIAL_SAINTS } from '../data/saints-seed';
import { INITIAL_PRAYERS } from '../data/heritage-seed';

test('Localized Route Dictionary emits and parses Liturgy, Mass readings, and Hours across vi, en, fr, es, it, la', () => {
  assert.deepEqual(parseAppPathname('/'), {
    main: 'LITURGY',
    subModule: 'HOURS',
    dateISO: null,
    hour: null,
    lang: null,
  });

  // Vietnamese (default, no prefix)
  assert.equal(buildLiturgyPath(), '/phung-vu');
  assert.equal(buildLiturgyPath({ lang: 'vi' }), '/phung-vu');
  assert.equal(
    buildLiturgyPath({ dateISO: '2026-12-10', subModule: 'HOURS', hour: 'MORNING_PRAYER', lang: 'vi' }),
    '/phung-vu/2026-12-10/kinh-sang'
  );
  assert.equal(
    buildLiturgyPath({ dateISO: '2026-12-10', subModule: 'MASS', lang: 'vi' }),
    '/phung-vu/2026-12-10/bai-doc'
  );

  // English
  assert.equal(buildLiturgyPath({ lang: 'en' }), '/en/liturgy');
  assert.equal(
    buildLiturgyPath({ dateISO: '2026-12-10', subModule: 'HOURS', hour: 'MORNING_PRAYER', lang: 'en' }),
    '/en/liturgy/2026-12-10/morning-prayer'
  );
  assert.equal(
    buildLiturgyPath({ dateISO: '2026-12-10', subModule: 'HOURS', hour: 'EVENING_PRAYER_2', lang: 'en' }),
    '/en/liturgy/2026-12-10/evening-prayer'
  );
  assert.equal(
    buildLiturgyPath({ dateISO: '2026-12-10', subModule: 'MASS', lang: 'en' }),
    '/en/liturgy/2026-12-10/readings'
  );

  // French
  assert.equal(buildLiturgyPath({ lang: 'fr' }), '/fr/liturgie');
  assert.equal(
    buildLiturgyPath({ dateISO: '2026-12-10', subModule: 'HOURS', hour: 'MORNING_PRAYER', lang: 'fr' }),
    '/fr/liturgie/2026-12-10/laudes'
  );
  assert.equal(
    buildLiturgyPath({ dateISO: '2026-12-10', subModule: 'HOURS', hour: 'EVENING_PRAYER_2', lang: 'fr' }),
    '/fr/liturgie/2026-12-10/vepres'
  );
  assert.equal(
    buildLiturgyPath({ dateISO: '2026-12-10', subModule: 'MASS', lang: 'fr' }),
    '/fr/liturgie/2026-12-10/lectures'
  );

  // Spanish, Italian, Latin
  assert.equal(buildLiturgyPath({ lang: 'es' }), '/es/liturgia');
  assert.equal(
    buildLiturgyPath({ dateISO: '2026-12-10', subModule: 'MASS', lang: 'es' }),
    '/es/liturgia/2026-12-10/lecturas'
  );
  assert.equal(
    buildLiturgyPath({ dateISO: '2026-12-10', subModule: 'MASS', lang: 'it' }),
    '/it/liturgia/2026-12-10/letture'
  );
  assert.equal(
    buildLiturgyPath({ dateISO: '2026-12-10', subModule: 'MASS', lang: 'la' }),
    '/la/liturgia/2026-12-10/lectiones'
  );
  assert.equal(
    buildLiturgyPath({ dateISO: '2026-12-10', subModule: 'HOURS', hour: 'EVENING_PRAYER_2', lang: 'la' }),
    '/la/liturgia/2026-12-10/vesperae'
  );

  // Reverse parse across languages
  assert.deepEqual(parseAppPathname('/en/liturgy/2026-12-10/morning-prayer'), {
    main: 'LITURGY',
    subModule: 'HOURS',
    dateISO: '2026-12-10',
    hour: 'MORNING_PRAYER',
    lang: 'en',
  });
  assert.deepEqual(parseAppPathname('/fr/liturgie/2026-12-10/lectures'), {
    main: 'LITURGY',
    subModule: 'MASS',
    dateISO: '2026-12-10',
    hour: null,
    lang: 'fr',
  });
  assert.deepEqual(parseAppPathname('/la/liturgia/2026-12-10/lectiones'), {
    main: 'LITURGY',
    subModule: 'MASS',
    dateISO: '2026-12-10',
    hour: null,
    lang: 'la',
  });
  // Legacy cross-language path still parses cleanly
  assert.deepEqual(parseAppPathname('/en/phung-vu/2026-12-10/kinh-sang'), {
    main: 'LITURGY',
    subModule: 'HOURS',
    dateISO: '2026-12-10',
    hour: 'MORNING_PRAYER',
    lang: 'en',
  });
  // Invalid date falls back cleanly
  assert.deepEqual(parseAppPathname('/en/liturgy/2026-02-31/morning-prayer'), {
    main: 'LITURGY',
    subModule: 'HOURS',
    dateISO: null,
    hour: null,
    lang: 'en',
  });
});

test('Localized Route Dictionary handles Heritage and Prayers routes across languages', () => {
  assert.equal(buildHeritagePath({ lang: 'vi' }), '/di-san');
  assert.equal(buildHeritagePath({ lang: 'en' }), '/en/heritage');
  assert.equal(buildHeritagePath({ lang: 'fr' }), '/fr/heritage');
  assert.equal(buildHeritagePath({ lang: 'es' }), '/es/patrimonio');
  assert.equal(buildHeritagePath({ lang: 'it' }), '/it/patrimonio');
  assert.equal(buildHeritagePath({ lang: 'la' }), '/la/hereditas');

  assert.equal(
    buildHeritagePath({ subTab: 'SAINTS', saintSlug: 'st-vincent-de-paul', lang: 'en' }),
    '/en/heritage/st-vincent-de-paul'
  );
  assert.equal(
    buildHeritagePath({ subTab: 'SAINTS', saintSlug: 'saint-vincent-de-paul', lang: 'fr' }),
    '/fr/heritage/saint-vincent-de-paul'
  );
  assert.equal(
    buildHeritagePath({ subTab: 'SUPERIORS', lang: 'en' }),
    '/en/heritage/superiors-general'
  );
  assert.equal(
    buildHeritagePath({ subTab: 'LIBRARY', lang: 'la' }),
    '/la/hereditas/bibliotheca'
  );

  assert.deepEqual(parseAppPathname('/en/heritage/st-vincent-de-paul'), {
    main: 'HERITAGE',
    subTab: 'SAINTS',
    saintSlug: 'st-vincent-de-paul',
    lang: 'en',
  });
  assert.deepEqual(parseAppPathname('/fr/heritage/bibliotheque'), {
    main: 'HERITAGE',
    subTab: 'LIBRARY',
    saintSlug: null,
    lang: 'fr',
  });
  assert.deepEqual(parseAppPathname('/la/hereditas/superiores-generales'), {
    main: 'HERITAGE',
    subTab: 'SUPERIORS',
    saintSlug: null,
    lang: 'la',
  });

  // Prayers
  assert.equal(buildPrayersPath({ lang: 'vi' }), '/kinh-nguyen');
  assert.equal(buildPrayersPath({ lang: 'en' }), '/en/prayers');
  assert.equal(buildPrayersPath({ lang: 'fr' }), '/fr/prieres');
  assert.equal(buildPrayersPath({ lang: 'es' }), '/es/oraciones');
  assert.equal(buildPrayersPath({ lang: 'it' }), '/it/preghiere');
  assert.equal(buildPrayersPath({ lang: 'la' }), '/la/preces');

  assert.equal(
    buildPrayersPath({
      category: 'MIRACULOUS_MEDAL_NOVENA',
      prayerSlug: 'novena-to-our-lady-of-the-miraculous-medal',
      lang: 'en',
    }),
    '/en/prayers/miraculous-medal-novena/novena-to-our-lady-of-the-miraculous-medal'
  );
  assert.equal(
    buildPrayersPath({
      category: 'MIRACULOUS_MEDAL_NOVENA',
      prayerSlug: 'neuvaine-medaille-miraculeuse',
      lang: 'fr',
    }),
    '/fr/prieres/neuvaine/neuvaine-medaille-miraculeuse'
  );
  assert.deepEqual(
    parseAppPathname('/fr/prieres/neuvaine/neuvaine-medaille-miraculeuse'),
    {
      main: 'PRAYERS',
      category: 'MIRACULOUS_MEDAL_NOVENA',
      prayerSlug: 'neuvaine-medaille-miraculeuse',
      lang: 'fr',
    }
  );
  assert.deepEqual(parseAppPathname('/la/preces/litaniae'), {
    main: 'PRAYERS',
    category: 'LITANY',
    prayerSlug: null,
    lang: 'la',
  });
});

test('parseAppPathname and buildAdminPath localize Admin sub-tabs across languages', () => {
  assert.equal(buildAdminPath('HERITAGE_CRUD', 'vi'), '/admin/di-san');
  assert.equal(buildAdminPath('HERITAGE_CRUD', 'en'), '/en/admin/heritage');
  assert.equal(buildAdminPath('LITURGY_EDITOR', 'fr'), '/fr/admin/liturgie');
  assert.equal(buildAdminPath('PRAYER_EDITOR', 'la'), '/la/admin/preces');

  assert.deepEqual(parseAppPathname('/en/admin/heritage'), {
    main: 'ADMIN',
    adminTab: 'HERITAGE_CRUD',
    lang: 'en',
  });
  assert.deepEqual(parseAppPathname('/fr/admin/liturgie'), {
    main: 'ADMIN',
    adminTab: 'LITURGY_EDITOR',
    lang: 'fr',
  });
  // Legacy Vietnamese slug with English prefix still parses
  assert.deepEqual(parseAppPathname('/en/admin/di-san'), {
    main: 'ADMIN',
    adminTab: 'HERITAGE_CRUD',
    lang: 'en',
  });

  // General Calendar Saint Bios (CHURCH_SAINT_BIOS) localized Admin slugs
  assert.equal(buildAdminPath('CHURCH_SAINT_BIOS', 'vi'), '/admin/tieu-su-lich-chung');
  assert.equal(buildAdminPath('CHURCH_SAINT_BIOS', 'en'), '/en/admin/general-calendar-bios');
  assert.deepEqual(parseAppPathname('/admin/tieu-su-lich-chung'), {
    main: 'ADMIN',
    adminTab: 'CHURCH_SAINT_BIOS',
    lang: null,
  });
  assert.deepEqual(parseAppPathname('/en/admin/general-calendar-bios'), {
    main: 'ADMIN',
    adminTab: 'CHURCH_SAINT_BIOS',
    lang: 'en',
  });
});

test('translateAppPathname performs full bi-directional URL translation across prefix, root, sub-route, and item slugs', () => {
  // Saint profile: vi <-> en <-> fr <-> vi
  assert.equal(
    translateAppPathname({
      pathname: '/di-san/thanh-vinh-son-phaolo',
      targetLang: 'en',
      saints: INITIAL_SAINTS,
    }),
    '/en/heritage/st-vincent-de-paul'
  );
  assert.equal(
    translateAppPathname({
      pathname: '/en/heritage/st-vincent-de-paul',
      targetLang: 'fr',
      saints: INITIAL_SAINTS,
    }),
    '/fr/heritage/saint-vincent-de-paul'
  );
  assert.equal(
    translateAppPathname({
      pathname: '/fr/heritage/saint-vincent-de-paul',
      targetLang: 'vi',
      saints: INITIAL_SAINTS,
    }),
    '/di-san/thanh-vinh-son-phaolo'
  );

  // Liturgy Hour & Mass Readings: vi <-> en <-> fr <-> la
  assert.equal(
    translateAppPathname({
      pathname: '/phung-vu/2026-12-10/kinh-sang',
      targetLang: 'en',
    }),
    '/en/liturgy/2026-12-10/morning-prayer'
  );
  assert.equal(
    translateAppPathname({
      pathname: '/en/liturgy/2026-12-10/morning-prayer',
      targetLang: 'fr',
    }),
    '/fr/liturgie/2026-12-10/laudes'
  );
  assert.equal(
    translateAppPathname({
      pathname: '/fr/liturgie/2026-12-10/lectures',
      targetLang: 'la',
    }),
    '/la/liturgia/2026-12-10/lectiones'
  );
  assert.equal(
    translateAppPathname({
      pathname: '/la/liturgia/2026-12-10/lectiones',
      targetLang: 'vi',
    }),
    '/phung-vu/2026-12-10/bai-doc'
  );

  // Prayer detail: vi <-> en <-> vi
  const firstPrayer = INITIAL_PRAYERS[0];
  const viPrayerPath = translateAppPathname({
    pathname: `/kinh-nguyen/${firstPrayer.slug}`,
    targetLang: 'vi',
    prayers: INITIAL_PRAYERS,
  });
  const enPrayerPath = translateAppPathname({
    pathname: viPrayerPath,
    targetLang: 'en',
    prayers: INITIAL_PRAYERS,
  });
  assert.ok(enPrayerPath.startsWith('/en/prayers/'));
  const backToViPrayerPath = translateAppPathname({
    pathname: enPrayerPath,
    targetLang: 'vi',
    prayers: INITIAL_PRAYERS,
  });
  assert.equal(backToViPrayerPath, viPrayerPath);

  // Bare homepage translation
  assert.equal(translateAppPathname({ pathname: '/', targetLang: 'en' }), '/en');
  assert.equal(translateAppPathname({ pathname: '/en', targetLang: 'fr' }), '/fr');
  assert.equal(translateAppPathname({ pathname: '/fr', targetLang: 'vi' }), '/');
});

test('i18n path helpers preserve prefix rules and query stripping', () => {
  assert.equal(buildHomePath('vi'), '/');
  assert.equal(buildHomePath(), '/');
  assert.equal(buildHomePath('en'), '/en');
  assert.equal(buildHomePath('la'), '/la');

  assert.equal(localizeAppPath('/en', 'vi'), '/');
  assert.equal(localizeAppPath('/', 'es'), '/es');

  assert.deepEqual(extractLangFromPathname('/en/liturgy/2026-12-10/evening-prayer'), {
    lang: 'en',
    strippedPathname: '/liturgy/2026-12-10/evening-prayer',
    hasExplicitPrefix: true,
  });
  assert.equal(stripLangQueryParam('?lang=en&psalm=99'), '?psalm=99');
  assert.equal(stripLangQueryParam('?lang=en'), '');
});

test('resolveInitialBootRoute handles direct localized links, legacy cross-language upgrades, reload recovery, and 404s', () => {
  // 1. Direct canonical localized link -> no URL replacement needed
  const directEnSaint = resolveInitialBootRoute({
    pathname: '/en/heritage/st-vincent-de-paul',
    search: '',
    navigationType: 'navigate',
    saints: INITIAL_SAINTS,
  });
  assert.equal(directEnSaint.effectiveLang, 'en');
  assert.equal(directEnSaint.parsed.main, 'HERITAGE');
  assert.equal(
    directEnSaint.parsed.main === 'HERITAGE' ? directEnSaint.parsed.saintSlug : null,
    'st-vincent-de-paul'
  );
  assert.equal(directEnSaint.shouldReplaceUrl, null);
  assert.equal(directEnSaint.redirectedFromReload, false);

  // 2. Direct visit to legacy cross-language link -> resolves cleanly & canonicalizes URL in place
  const legacyCrossLang = resolveInitialBootRoute({
    pathname: '/en/di-san/thanh-vinh-son-phaolo',
    search: '',
    navigationType: 'navigate',
    saints: INITIAL_SAINTS,
  });
  assert.equal(legacyCrossLang.effectiveLang, 'en');
  assert.equal(legacyCrossLang.parsed.main, 'HERITAGE');
  assert.equal(legacyCrossLang.shouldReplaceUrl, '/en/heritage/st-vincent-de-paul');
  assert.equal(legacyCrossLang.isUnknownRoute, false);

  // 3. Browser Reload (F5) on listing page -> return to language home
  const reloadEnPrayersList = resolveInitialBootRoute({
    pathname: '/en/prayers',
    search: '',
    navigationType: 'reload',
  });
  assert.equal(reloadEnPrayersList.effectiveLang, 'en');
  assert.equal(reloadEnPrayersList.parsed.main, 'LITURGY');
  assert.equal(reloadEnPrayersList.shouldReplaceUrl, '/en');
  assert.equal(reloadEnPrayersList.redirectedFromReload, true);

  // 4. Browser Reload (F5) on detail deep link -> preserve exact localized view
  const reloadFrMass = resolveInitialBootRoute({
    pathname: '/fr/liturgie/2026-12-10/lectures',
    search: '',
    navigationType: 'reload',
  });
  assert.equal(reloadFrMass.effectiveLang, 'fr');
  assert.equal(reloadFrMass.parsed.main, 'LITURGY');
  assert.equal(
    reloadFrMass.parsed.main === 'LITURGY' ? reloadFrMass.parsed.subModule : null,
    'MASS'
  );
  assert.equal(reloadFrMass.shouldReplaceUrl, null);
  assert.equal(reloadFrMass.redirectedFromReload, false);

  // 5. Legacy ?lang=en on Vietnamese Mass route -> canonicalized to English Mass URL
  const legacyQueryLang = resolveInitialBootRoute({
    pathname: '/phung-vu/2026-09-27/bai-doc',
    search: '?mode=SEASONAL&lang=en',
    navigationType: 'navigate',
  });
  assert.equal(legacyQueryLang.effectiveLang, 'en');
  assert.equal(
    legacyQueryLang.shouldReplaceUrl,
    '/en/liturgy/2026-09-27/readings?mode=SEASONAL'
  );

  // 6. Unknown 404 route -> recover cleanly to language home
  const unknownFr = resolveInitialBootRoute({
    pathname: '/fr/route-inconnue/xyz',
    search: '',
    navigationType: 'navigate',
  });
  assert.equal(unknownFr.isUnknownRoute, true);
  assert.equal(unknownFr.effectiveLang, 'fr');
  assert.equal(unknownFr.shouldReplaceUrl, '/fr');

  assert.equal(isKnownAppPathname('/en/heritage/st-vincent-de-paul'), true);
  assert.equal(isKnownAppPathname('/fr/liturgie/2026-12-10/laudes'), true);
  assert.equal(isKnownAppPathname('/la/liturgia/2026-12-10/lectiones'), true);
  assert.equal(isKnownAppPathname('/en/unknown-route'), false);
  assert.equal(isDetailDeepLinkRoute(parseAppPathname('/en/heritage')), false);
  assert.equal(isDetailDeepLinkRoute(parseAppPathname('/en/heritage/st-vincent-de-paul')), true);
});

test('Localized Vincentian Missal routes build, parse, and translate across languages with saint slugs', () => {
  assert.equal(buildLiturgyPath({ subModule: 'MISSAL', lang: 'vi' }), '/phung-vu/sach-le');
  assert.equal(
    buildLiturgyPath({ subModule: 'MISSAL', missalSaintSlug: 'thanh-vinh-son-phaolo', lang: 'vi' }),
    '/phung-vu/sach-le/thanh-vinh-son-phaolo'
  );
  assert.equal(buildLiturgyPath({ subModule: 'MISSAL', lang: 'en' }), '/en/liturgy/missal');
  assert.equal(
    buildLiturgyPath({ subModule: 'MISSAL', missalSaintSlug: 'st-vincent-de-paul', lang: 'en' }),
    '/en/liturgy/missal/st-vincent-de-paul'
  );
  assert.equal(
    buildLiturgyPath({ subModule: 'MISSAL', missalSaintSlug: 'saint-vincent-de-paul', lang: 'fr' }),
    '/fr/liturgie/missel/saint-vincent-de-paul'
  );

  assert.deepEqual(parseAppPathname('/phung-vu/sach-le'), {
    main: 'LITURGY',
    subModule: 'MISSAL',
    dateISO: null,
    hour: null,
    missalSaintSlug: null,
    lang: null,
  });
  assert.deepEqual(parseAppPathname('/phung-vu/sach-le/thanh-vinh-son-phaolo'), {
    main: 'LITURGY',
    subModule: 'MISSAL',
    dateISO: null,
    hour: null,
    missalSaintSlug: 'thanh-vinh-son-phaolo',
    lang: null,
  });
  assert.deepEqual(parseAppPathname('/en/liturgy/missal/st-vincent-de-paul'), {
    main: 'LITURGY',
    subModule: 'MISSAL',
    dateISO: null,
    hour: null,
    missalSaintSlug: 'st-vincent-de-paul',
    lang: 'en',
  });

  assert.equal(isKnownAppPathname('/phung-vu/sach-le'), true);
  assert.equal(isKnownAppPathname('/phung-vu/sach-le/thanh-vinh-son-phaolo'), true);
  assert.equal(isKnownAppPathname('/en/liturgy/missal/st-vincent-de-paul'), true);
  assert.equal(isDetailDeepLinkRoute(parseAppPathname('/phung-vu/sach-le/thanh-vinh-son-phaolo')), true);

  assert.equal(
    translateAppPathname({
      pathname: '/phung-vu/sach-le/thanh-vinh-son-phaolo',
      targetLang: 'en',
      saints: INITIAL_SAINTS,
    }),
    '/en/liturgy/missal/st-vincent-de-paul'
  );
  assert.equal(
    translateAppPathname({
      pathname: '/en/liturgy/missal/st-vincent-de-paul',
      targetLang: 'fr',
      saints: INITIAL_SAINTS,
    }),
    '/fr/liturgie/missel/saint-vincent-de-paul'
  );
  assert.equal(
    translateAppPathname({
      pathname: '/fr/liturgie/missel/saint-vincent-de-paul',
      targetLang: 'vi',
      saints: INITIAL_SAINTS,
    }),
    '/phung-vu/sach-le/thanh-vinh-son-phaolo'
  );
});

test('Initial load on /, /phung-vu, /en, and /en/liturgy preserves clean URL without appending date or hour', () => {
  for (const navType of ['navigate', 'reload'] as const) {
    for (const [pathname, expectedLang] of [
      ['/', 'vi'],
      ['/phung-vu', 'vi'],
      ['/en', 'en'],
      ['/en/liturgy', 'en'],
    ] as const) {
      const boot = resolveInitialBootRoute({
        pathname,
        search: '',
        navigationType: navType,
      });
      assert.equal(boot.effectiveLang, expectedLang, `${pathname} (${navType}) lang`);
      assert.equal(boot.shouldReplaceUrl, null, `${pathname} (${navType}) must not rewrite URL`);
      assert.equal(boot.redirectedFromReload, false);
      assert.equal(boot.isUnknownRoute, false);
      assert.deepEqual(boot.parsed, {
        main: 'LITURGY',
        subModule: 'HOURS',
        dateISO: null,
        hour: null,
        lang: expectedLang === 'vi' ? null : expectedLang,
      });
    }
  }
});

test('Explicit hour selection and date change push detailed VI/EN URLs, while returning home restores clean URL', () => {
  const originalWindow = (globalThis as { window?: unknown }).window;
  const pushed: string[] = [];
  const replaced: string[] = [];
  let currentPathname = '/';
  let currentSearch = '';

  const mockWindow = {
    location: {
      get pathname() {
        return currentPathname;
      },
      get search() {
        return currentSearch;
      },
    },
    history: {
      pushState(_state: unknown, _title: string, url?: string | URL | null) {
        const next = String(url ?? '/');
        pushed.push(next);
        const [p, q] = next.split('?');
        currentPathname = p || '/';
        currentSearch = q ? `?${q}` : '';
      },
      replaceState(_state: unknown, _title: string, url?: string | URL | null) {
        const next = String(url ?? '/');
        replaced.push(next);
        const [p, q] = next.split('?');
        currentPathname = p || '/';
        currentSearch = q ? `?${q}` : '';
      },
    },
  };

  (globalThis as { window?: unknown }).window = mockWindow;
  try {
    // 1. Initial load on `/` performs zero history mutations
    const bootRoot = resolveInitialBootRoute({
      pathname: currentPathname,
      search: currentSearch,
      navigationType: 'navigate',
    });
    if (bootRoot.shouldReplaceUrl) {
      syncBrowserUrl(bootRoot.shouldReplaceUrl, 'replace');
    }
    assert.equal(currentPathname, '/');
    assert.equal(pushed.length, 0);
    assert.equal(replaced.length, 0);

    // 2. Explicit hour click (VI) -> pushes /phung-vu/2026-12-27/kinh-toi
    syncBrowserUrl(
      buildLiturgyPath({
        dateISO: '2026-12-27',
        subModule: 'HOURS',
        hour: 'NIGHT_PRAYER',
        lang: 'vi',
      }),
      'push'
    );
    assert.equal(currentPathname, '/phung-vu/2026-12-27/kinh-toi');

    // 3. Explicit date change (VI) -> pushes /phung-vu/2026-12-25/kinh-sang
    syncBrowserUrl(
      buildLiturgyPath({
        dateISO: '2026-12-25',
        subModule: 'HOURS',
        hour: 'MORNING_PRAYER',
        lang: 'vi',
      }),
      'push'
    );
    assert.equal(currentPathname, '/phung-vu/2026-12-25/kinh-sang');

    // 4. Returning to Liturgy tab / logo home (VI) -> pushes clean `/`
    syncBrowserUrl(buildHomePath('vi'), 'push');
    assert.equal(currentPathname, '/');

    // 5. Switch to EN home -> `/en`, then explicit hour/date -> `/en/liturgy/2026-12-27/night-prayer`
    syncBrowserUrl(buildHomePath('en'), 'push');
    assert.equal(currentPathname, '/en');
    syncBrowserUrl(
      buildLiturgyPath({
        dateISO: '2026-12-27',
        subModule: 'HOURS',
        hour: 'NIGHT_PRAYER',
        lang: 'en',
      }),
      'push'
    );
    assert.equal(currentPathname, '/en/liturgy/2026-12-27/night-prayer');

    // 6. Returning to Liturgy tab / logo home (EN) -> pushes clean `/en`
    syncBrowserUrl(buildHomePath('en'), 'push');
    assert.equal(currentPathname, '/en');
    assert.equal(replaced.length, 0);
  } finally {
    (globalThis as { window?: unknown }).window = originalWindow;
  }
});

test('Shared deep links, /login, /quan-tri, /di-san, /kinh-nguyen, and /en/* routes parse and preserve accurately', () => {
  // VI deep link
  const viDeep = resolveInitialBootRoute({
    pathname: '/phung-vu/2026-12-25/kinh-sang',
    search: '',
    navigationType: 'navigate',
  });
  assert.equal(viDeep.shouldReplaceUrl, null);
  assert.deepEqual(viDeep.parsed, {
    main: 'LITURGY',
    subModule: 'HOURS',
    dateISO: '2026-12-25',
    hour: 'MORNING_PRAYER',
    lang: null,
  });

  // EN deep link
  const enDeep = resolveInitialBootRoute({
    pathname: '/en/liturgy/2026-12-27/night-prayer',
    search: '',
    navigationType: 'navigate',
  });
  assert.equal(enDeep.effectiveLang, 'en');
  assert.equal(enDeep.shouldReplaceUrl, null);
  assert.deepEqual(enDeep.parsed, {
    main: 'LITURGY',
    subModule: 'HOURS',
    dateISO: '2026-12-27',
    hour: 'NIGHT_PRAYER',
    lang: 'en',
  });

  // /login stays /login (and /en/login stays /en/login)
  const loginBoot = resolveInitialBootRoute({
    pathname: '/login',
    search: '',
    navigationType: 'navigate',
  });
  assert.equal(loginBoot.shouldReplaceUrl, null);
  assert.equal(loginBoot.isUnknownRoute, false);

  const enLoginBoot = resolveInitialBootRoute({
    pathname: '/en/login',
    search: '',
    navigationType: 'navigate',
  });
  assert.equal(enLoginBoot.effectiveLang, 'en');
  assert.equal(enLoginBoot.shouldReplaceUrl, null);
  assert.equal(enLoginBoot.isUnknownRoute, false);

  // /quan-tri is recognized as ADMIN (no 404 recovery)
  assert.equal(isKnownAppPathname('/quan-tri'), true);
  assert.deepEqual(parseAppPathname('/quan-tri'), {
    main: 'ADMIN',
    adminTab: null,
    lang: null,
  });

  // /di-san and /kinh-nguyen direct navigation preserve exact paths
  const heritageBoot = resolveInitialBootRoute({
    pathname: '/di-san',
    search: '',
    navigationType: 'navigate',
  });
  assert.equal(heritageBoot.parsed.main, 'HERITAGE');
  assert.equal(heritageBoot.shouldReplaceUrl, null);

  const prayersBoot = resolveInitialBootRoute({
    pathname: '/kinh-nguyen',
    search: '',
    navigationType: 'navigate',
  });
  assert.equal(prayersBoot.parsed.main, 'PRAYERS');
  assert.equal(prayersBoot.shouldReplaceUrl, null);
});

test('popstate back to /, /phung-vu, /en, or /en/liturgy restores live today + default hour without mutating URL', () => {
  for (const cleanPath of ['/', '/phung-vu', '/en', '/en/liturgy'] as const) {
    const parsed = parseAppPathname(cleanPath);
    assert.equal(parsed.main, 'LITURGY');
    if (parsed.main !== 'LITURGY') continue;

    const pop = resolveLiturgyPopState({
      parsed,
      todayDateISO: '2026-12-27',
    });
    assert.equal(pop.useSimulation, false);
    assert.equal(pop.dateISO, '2026-12-27');
    assert.equal(pop.subModule, 'HOURS');
    assert.equal(pop.hour, null);
    assert.equal(pop.shouldResetToLiveDefault, true);
  }

  // popstate forward/back to a historical deep link restores exact simulated date and hour
  const deepParsed = parseAppPathname('/phung-vu/2026-12-25/kinh-sang');
  assert.equal(deepParsed.main, 'LITURGY');
  if (deepParsed.main === 'LITURGY') {
    const deepPop = resolveLiturgyPopState({
      parsed: deepParsed,
      todayDateISO: '2026-12-27',
    });
    assert.equal(deepPop.useSimulation, true);
    assert.equal(deepPop.dateISO, '2026-12-25');
    assert.equal(deepPop.subModule, 'HOURS');
    assert.equal(deepPop.hour, 'MORNING_PRAYER');
    assert.equal(deepPop.shouldResetToLiveDefault, false);
  }
});

test('Regression guard: LiturgyWorkspace and App never auto-rewrite bare home URL on mount or return-to-home', () => {
  const workspaceSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/liturgy/LiturgyWorkspace.tsx'),
    'utf8'
  );
  const appSource = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');

  // LiturgyWorkspace must NOT contain any auto-sync useEffect that rewrites URL to date/hour with mode: 'replace'
  assert.equal(
    /useEffect\(\(\)\s*=>\s*\{[\s\S]{0,600}onLiturgyUrlSync\(\{[\s\S]{0,200}mode:\s*'replace'/.test(
      workspaceSource
    ),
    false,
    'LiturgyWorkspace must not auto-replace URL in useEffect'
  );

  // Explicit date & hour handlers must still call onLiturgyUrlSync with mode: 'push'
  assert.match(workspaceSource, /handleExplicitDateChange[\s\S]{0,900}onLiturgyUrlSync\?\.\(\{[\s\S]{0,200}mode:\s*'push'/);
  assert.match(workspaceSource, /handleSelectHour[\s\S]{0,300}onLiturgyUrlSync\?\.\(\{[\s\S]{0,200}mode:\s*'push'/);

  // App.tsx must NOT force resolveCanonicalLiveLiturgyPath on navigateRoute / handleLogoResetToHome / handleResetSimulation
  assert.equal(
    appSource.includes('resolveCanonicalLiveLiturgyPath'),
    false,
    'App.tsx must use buildHomePath instead of resolveCanonicalLiveLiturgyPath'
  );
  assert.match(appSource, /handleLogoResetToHome[\s\S]{0,900}syncBrowserUrl\(buildHomePath\(/);
});


