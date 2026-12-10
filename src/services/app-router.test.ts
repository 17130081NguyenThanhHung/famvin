import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAdminPath,
  buildHeritagePath,
  buildLiturgyPath,
  buildPrayersPath,
  parseAppPathname,
} from './app-router';

test('parseAppPathname and buildLiturgyPath handle root, date, hour, and Mass nested routes', () => {
  assert.deepEqual(parseAppPathname('/'), {
    main: 'LITURGY',
    subModule: 'HOURS',
    dateISO: null,
    hour: null,
  });
  assert.deepEqual(parseAppPathname('/phung-vu'), {
    main: 'LITURGY',
    subModule: 'HOURS',
    dateISO: null,
    hour: null,
  });
  assert.deepEqual(parseAppPathname('/phung-vu/2026-12-10'), {
    main: 'LITURGY',
    subModule: 'HOURS',
    dateISO: '2026-12-10',
    hour: null,
  });
  assert.deepEqual(parseAppPathname('/phung-vu/2026-12-10/kinh-sang'), {
    main: 'LITURGY',
    subModule: 'HOURS',
    dateISO: '2026-12-10',
    hour: 'MORNING_PRAYER',
  });
  assert.deepEqual(parseAppPathname('/phung-vu/2026-12-10/kinh-chieu'), {
    main: 'LITURGY',
    subModule: 'HOURS',
    dateISO: '2026-12-10',
    hour: 'EVENING_PRAYER_2',
  });
  assert.deepEqual(parseAppPathname('/phung-vu/2026-12-10/bai-doc'), {
    main: 'LITURGY',
    subModule: 'MASS',
    dateISO: '2026-12-10',
    hour: null,
  });
  assert.deepEqual(parseAppPathname('/phung-vu/kinh-toi'), {
    main: 'LITURGY',
    subModule: 'HOURS',
    dateISO: null,
    hour: 'NIGHT_PRAYER',
  });

  // Invalid date gracefully falls back to default today liturgy
  assert.deepEqual(parseAppPathname('/phung-vu/2026-02-31/kinh-sang'), {
    main: 'LITURGY',
    subModule: 'HOURS',
    dateISO: null,
    hour: null,
  });

  assert.equal(
    buildLiturgyPath({ dateISO: '2026-12-10', subModule: 'HOURS', hour: 'MORNING_PRAYER' }),
    '/phung-vu/2026-12-10/kinh-sang'
  );
  assert.equal(
    buildLiturgyPath({ dateISO: '2026-12-10', subModule: 'MASS' }),
    '/phung-vu/2026-12-10/bai-doc'
  );
  assert.equal(buildLiturgyPath(), '/phung-vu');
});

test('parseAppPathname and buildHeritagePath handle saints deep links and sub-tabs', () => {
  assert.deepEqual(parseAppPathname('/di-san'), {
    main: 'HERITAGE',
    subTab: 'SAINTS',
    saintSlug: null,
  });
  assert.deepEqual(parseAppPathname('/di-san/thanh-vinh-son-phaolo'), {
    main: 'HERITAGE',
    subTab: 'SAINTS',
    saintSlug: 'thanh-vinh-son-phaolo',
  });
  assert.deepEqual(parseAppPathname('/di-san/chan-phuoc-jan-havlik'), {
    main: 'HERITAGE',
    subTab: 'SAINTS',
    saintSlug: 'chan-phuoc-jan-havlik',
  });
  assert.deepEqual(parseAppPathname('/di-san/thu-vien'), {
    main: 'HERITAGE',
    subTab: 'LIBRARY',
    saintSlug: null,
  });

  assert.equal(
    buildHeritagePath({ subTab: 'SAINTS', saintSlug: 'Thánh Vinh Sơn Phaolô' }),
    '/di-san/thanh-vinh-son-phaolo'
  );
  assert.equal(buildHeritagePath({ subTab: 'SUPERIORS' }), '/di-san/be-tren-tong-quyen');
});

test('parseAppPathname and buildPrayersPath handle categories, nested category+prayer, and direct prayer slugs', () => {
  assert.deepEqual(parseAppPathname('/kinh-nguyen'), {
    main: 'PRAYERS',
    category: null,
    prayerSlug: null,
  });
  assert.deepEqual(parseAppPathname('/kinh-nguyen/kinh-hang-ngay'), {
    main: 'PRAYERS',
    category: 'DAILY_PRAYER',
    prayerSlug: null,
  });
  assert.deepEqual(parseAppPathname('/kinh-nguyen/tuan-cuu-nhat'), {
    main: 'PRAYERS',
    category: 'MIRACULOUS_MEDAL_NOVENA',
    prayerSlug: null,
  });
  assert.deepEqual(
    parseAppPathname('/kinh-nguyen/tuan-cuu-nhat/tuan-cuu-nhat-anh-phep-la'),
    {
      main: 'PRAYERS',
      category: 'MIRACULOUS_MEDAL_NOVENA',
      prayerSlug: 'tuan-cuu-nhat-anh-phep-la',
    }
  );
  assert.deepEqual(parseAppPathname('/kinh-nguyen/kinh-dang-ngay-cua-gia-dinh-vinh-son'), {
    main: 'PRAYERS',
    category: null,
    prayerSlug: 'kinh-dang-ngay-cua-gia-dinh-vinh-son',
  });

  assert.equal(
    buildPrayersPath({
      category: 'MIRACULOUS_MEDAL_NOVENA',
      prayerSlug: 'Tuần Cửu Nhật Ảnh Phép Lạ',
    }),
    '/kinh-nguyen/tuan-cuu-nhat/tuan-cuu-nhat-anh-phep-la'
  );
  assert.equal(buildPrayersPath({ category: 'ALL', prayerSlug: null }), '/kinh-nguyen');
});

test('parseAppPathname and buildAdminPath map all Admin sub-tabs for F5 reload persistence', () => {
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
    });
    assert.equal(buildAdminPath(tabId as Parameters<typeof buildAdminPath>[0]), path);
  }

  assert.deepEqual(parseAppPathname('/admin'), {
    main: 'ADMIN',
    adminTab: null,
  });
});
