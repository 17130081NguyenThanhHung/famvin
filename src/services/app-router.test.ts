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

