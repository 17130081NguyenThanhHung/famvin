import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildShareDeepLink,
  buildSharePayload,
  parseShareDeepLink,
  shareLiturgicalContent,
} from './liturgical-share';

test('buildShareDeepLink and parseShareDeepLink round-trip Liturgy of the Hours as clean nested URL', () => {
  const url = buildShareDeepLink(
    {
      kind: 'HOUR',
      dateISO: '2026-09-27',
      hour: 'MORNING_PRAYER',
      branchCode: 'CM',
      lang: 'vi',
      invitatoryPsalm: '99',
    },
    'https://vinhson.app'
  );
  assert.equal(
    url,
    'https://vinhson.app/phung-vu/2026-09-27/kinh-sang?psalm=99'
  );

  const parsedUrl = new URL(url);
  const parsed = parseShareDeepLink(parsedUrl.search, parsedUrl.pathname);
  assert.deepEqual(parsed, {
    kind: 'HOUR',
    dateISO: '2026-09-27',
    hour: 'MORNING_PRAYER',
    branchCode: undefined,
    lang: undefined,
    invitatoryPsalm: '99',
    complineHymn: undefined,
    sectionId: undefined,
  });
});

test('buildShareDeepLink and parseShareDeepLink round-trip Mass Readings with /:lang prefix and readingId', () => {
  const url = buildShareDeepLink(
    {
      kind: 'MASS',
      dateISO: '2026-09-27',
      mode: 'SEASONAL',
      branchCode: 'DC',
      lang: 'en',
      readingId: 'gospel-vincent',
    },
    'https://vinhson.app'
  );
  assert.equal(
    url,
    'https://vinhson.app/en/liturgy/2026-09-27/readings?mode=SEASONAL&reading=gospel-vincent&branch=DC'
  );

  const parsedUrl = new URL(url);
  const parsed = parseShareDeepLink(parsedUrl.search, parsedUrl.pathname);
  assert.deepEqual(parsed, {
    kind: 'MASS',
    dateISO: '2026-09-27',
    mode: 'SEASONAL',
    branchCode: 'DC',
    lang: 'en',
    readingId: 'gospel-vincent',
  });

  // Legacy ?lang=en links continue to parse cleanly
  const legacyParsed = parseShareDeepLink(
    '?mode=SEASONAL&reading=gospel-vincent&branch=DC&lang=en',
    '/phung-vu/2026-09-27/bai-doc'
  );
  assert.deepEqual(legacyParsed, parsed);
});

test('buildShareDeepLink and parseShareDeepLink round-trip Vincentian Prayers and Saints as clean nested URLs', () => {
  const prayerUrl = buildShareDeepLink(
    {
      kind: 'PRAYER',
      category: 'DAILY_PRAYER',
      prayerSlug: 'kinh-thanh-giuse-vinh-son',
      lang: 'vi',
    },
    'https://vinhson.app'
  );
  assert.equal(
    prayerUrl,
    'https://vinhson.app/kinh-nguyen/kinh-hang-ngay/kinh-thanh-giuse-vinh-son'
  );
  const parsedPrayerUrl = new URL(prayerUrl);
  assert.deepEqual(
    parseShareDeepLink(parsedPrayerUrl.search, parsedPrayerUrl.pathname),
    {
      kind: 'PRAYER',
      category: 'DAILY_PRAYER',
      prayerSlug: 'kinh-thanh-giuse-vinh-son',
      lang: undefined,
    }
  );

  const saintUrl = buildShareDeepLink(
    {
      kind: 'SAINT',
      saintSlug: 'thanh-vinh-son-phaolo',
      lang: 'vi',
    },
    'https://vinhson.app'
  );
  assert.equal(saintUrl, 'https://vinhson.app/di-san/thanh-vinh-son-phaolo');
  const parsedSaintUrl = new URL(saintUrl);
  assert.deepEqual(
    parseShareDeepLink(parsedSaintUrl.search, parsedSaintUrl.pathname),
    {
      kind: 'SAINT',
      saintSlug: 'thanh-vinh-son-phaolo',
      lang: undefined,
    }
  );
});

test('parseShareDeepLink supports legacy ?view= and ?open= notification links and rejects invalid params', () => {
  assert.deepEqual(parseShareDeepLink('?open=morning-prayer'), {
    kind: 'HOUR',
    dateISO: '',
    hour: 'MORNING_PRAYER',
  });
  assert.deepEqual(parseShareDeepLink('?open=mass-readings'), {
    kind: 'MASS',
    dateISO: '',
  });
  assert.deepEqual(
    parseShareDeepLink('?view=prayers&prayer=kinh-thanh-giuse-vinh-son&lang=vi'),
    {
      kind: 'PRAYER',
      prayerSlug: 'kinh-thanh-giuse-vinh-son',
      lang: 'vi',
    }
  );
  assert.equal(parseShareDeepLink('?view=liturgy&tab=hours&hour=INVALID'), null);
  assert.equal(parseShareDeepLink('?view=prayers'), null);
});

test('shareLiturgicalContent invokes navigator.share when available and handles AbortError cleanly', async () => {
  const payload = buildSharePayload({
    target: { kind: 'PRAYER', prayerSlug: 'kinh-dang-ngay-vinh-son', lang: 'vi' },
    title: 'Kinh Dâng Ngày',
    subtitle: 'Gia Đình Vinh Sơn',
    excerpt: 'Lạy Chúa là Thiên Chúa Toàn Năng...',
    origin: 'https://vinhson.app',
  });

  let sharedData: ShareData | null = null;
  const okResult = await shareLiturgicalContent(payload, {
    share: async (data) => {
      sharedData = data ?? null;
    },
    clipboard: {} as Clipboard,
  });
  assert.equal(okResult.outcome, 'shared');
  assert.deepEqual(sharedData, {
    title: 'Kinh Dâng Ngày',
    text: 'Gia Đình Vinh Sơn — Lạy Chúa là Thiên Chúa Toàn Năng...',
    url: 'https://vinhson.app/kinh-nguyen/kinh-dang-ngay-vinh-son',
  });

  const abortErr = new Error('User cancelled');
  abortErr.name = 'AbortError';
  const cancelResult = await shareLiturgicalContent(payload, {
    share: async () => {
      throw abortErr;
    },
    clipboard: {} as Clipboard,
  });
  assert.equal(cancelResult.outcome, 'cancelled');
});
