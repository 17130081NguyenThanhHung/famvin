import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildShareDeepLink,
  buildSharePayload,
  parseShareDeepLink,
  shareLiturgicalContent,
} from './liturgical-share';

test('buildShareDeepLink and parseShareDeepLink round-trip Liturgy of the Hours with psalm & hymn', () => {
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
    'https://vinhson.app/?view=liturgy&tab=hours&date=2026-09-27&hour=MORNING_PRAYER&branch=CM&lang=vi&psalm=99'
  );

  const parsed = parseShareDeepLink(new URL(url).search);
  assert.deepEqual(parsed, {
    kind: 'HOUR',
    dateISO: '2026-09-27',
    hour: 'MORNING_PRAYER',
    branchCode: 'CM',
    lang: 'vi',
    invitatoryPsalm: '99',
    complineHymn: undefined,
    sectionId: undefined,
  });
});

test('buildShareDeepLink and parseShareDeepLink round-trip Mass Readings with specific readingId', () => {
  const url = buildShareDeepLink(
    {
      kind: 'MASS',
      dateISO: '2026-09-27',
      mode: 'PROPER',
      branchCode: 'DC',
      lang: 'en',
      readingId: 'gospel-vincent',
    },
    'https://vinhson.app'
  );

  const parsed = parseShareDeepLink(new URL(url).search);
  assert.deepEqual(parsed, {
    kind: 'MASS',
    dateISO: '2026-09-27',
    mode: 'PROPER',
    branchCode: 'DC',
    lang: 'en',
    readingId: 'gospel-vincent',
  });
});

test('buildShareDeepLink and parseShareDeepLink round-trip Vincentian Prayers by slug', () => {
  const url = buildShareDeepLink(
    {
      kind: 'PRAYER',
      prayerSlug: 'kinh-thanh-giuse-vinh-son',
      lang: 'vi',
    },
    'https://vinhson.app'
  );
  assert.equal(
    url,
    'https://vinhson.app/?view=prayers&prayer=kinh-thanh-giuse-vinh-son&lang=vi'
  );

  const parsed = parseShareDeepLink(new URL(url).search);
  assert.deepEqual(parsed, {
    kind: 'PRAYER',
    prayerSlug: 'kinh-thanh-giuse-vinh-son',
    lang: 'vi',
  });
});

test('parseShareDeepLink supports legacy ?open= notification links and rejects invalid params', () => {
  assert.deepEqual(parseShareDeepLink('?open=morning-prayer'), {
    kind: 'HOUR',
    dateISO: '',
    hour: 'MORNING_PRAYER',
  });
  assert.deepEqual(parseShareDeepLink('?open=mass-readings'), {
    kind: 'MASS',
    dateISO: '',
  });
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
    url: 'https://vinhson.app/?view=prayers&prayer=kinh-dang-ngay-vinh-son&lang=vi',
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
