import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildNotificationPayload,
  computeNextOccurrence,
  createDefaultNotificationSchedule,
  formatReminderCountdown,
  getActiveScheduleEntries,
  getDueReminders,
  getNextScheduledOccurrence,
  markReminderSent,
  parseDeepLinkNotificationTarget,
  parseTimeHHMM,
} from './daily-notification-scheduler';

test('parseTimeHHMM validates strict 24-hour HH:MM strings', () => {
  assert.deepEqual(parseTimeHHMM('06:00'), { hour: 6, minute: 0 });
  assert.deepEqual(parseTimeHHMM('23:59'), { hour: 23, minute: 59 });
  assert.equal(parseTimeHHMM('24:00'), null);
  assert.equal(parseTimeHHMM('6:00'), null);
  assert.equal(parseTimeHHMM('12:60'), null);
  assert.equal(parseTimeHHMM('invalid'), null);
});

test('computeNextOccurrence returns today when scheduled time is still ahead, and tomorrow when passed', () => {
  // 2026-09-27 05:00 Asia/Ho_Chi_Minh = 2026-09-26T22:00:00Z
  const beforeSixAM = new Date('2026-09-26T22:00:00Z');
  const nextSameDay = computeNextOccurrence(
    beforeSixAM,
    'MORNING_PRAYER',
    '06:00',
    'Asia/Ho_Chi_Minh'
  );
  assert.ok(nextSameDay);
  assert.equal(nextSameDay.localDateISO, '2026-09-27');
  assert.equal(nextSameDay.delayMs, 60 * 60 * 1000);
  assert.equal(nextSameDay.dedupeKey, '2026-09-27:MORNING_PRAYER');

  // 2026-09-27 08:30 Asia/Ho_Chi_Minh = 2026-09-27T01:30:00Z
  const afterSixAM = new Date('2026-09-27T01:30:00Z');
  const nextTomorrow = computeNextOccurrence(
    afterSixAM,
    'MORNING_PRAYER',
    '06:00',
    'Asia/Ho_Chi_Minh'
  );
  assert.ok(nextTomorrow);
  assert.equal(nextTomorrow.localDateISO, '2026-09-28');
  assert.equal(nextTomorrow.delayMs, 21.5 * 60 * 60 * 1000);
});

test('getNextScheduledOccurrence picks the earliest target when BOTH Morning Prayer and Mass Readings are enabled', () => {
  const schedule = {
    ...createDefaultNotificationSchedule('UTC'),
    enabled: true,
    mode: 'BOTH' as const,
    morningPrayerTime: '06:30',
    massReadingsTime: '07:15',
  };

  // At 06:45 UTC, Morning Prayer has passed for today, so Mass Readings at 07:15 is next!
  const now = new Date('2026-09-27T06:45:00Z');
  const next = getNextScheduledOccurrence(schedule, now);
  assert.ok(next);
  assert.equal(next.target, 'MASS_READINGS');
  assert.equal(next.timeHHMM, '07:15');
  assert.equal(next.localDateISO, '2026-09-27');
});

test('getDueReminders fires within the due window and deduplicates after markReminderSent', () => {
  const baseSchedule = {
    ...createDefaultNotificationSchedule('UTC'),
    enabled: true,
    mode: 'MASS_READINGS' as const,
    massReadingsTime: '07:00',
  };

  // 5 minutes after 07:00 -> due!
  const at0705 = new Date('2026-09-27T07:05:00Z');
  const due = getDueReminders(baseSchedule, at0705);
  assert.equal(due.length, 1);
  assert.equal(due[0].target, 'MASS_READINGS');
  assert.equal(due[0].dedupeKey, '2026-09-27:MASS_READINGS');

  // After marking sent -> no longer due!
  const updated = markReminderSent(baseSchedule, due[0].dedupeKey, at0705);
  assert.equal(getDueReminders(updated, at0705).length, 0);

  // 25 minutes after 07:00 (past 15-minute window) -> not due
  const at0725 = new Date('2026-09-27T07:25:00Z');
  assert.equal(getDueReminders(baseSchedule, at0725).length, 0);
});

test('buildNotificationPayload produces localized Morning Prayer and Mass Readings payloads with deep-link URLs', () => {
  const morningVi = buildNotificationPayload({
    target: 'MORNING_PRAYER',
    lang: 'vi',
    celebrationTitle: 'Thánh Vinh Sơn Phaolô',
    liturgicalRankLabel: 'Lễ Trọng',
  });
  assert.match(morningVi.title, /Kinh Sáng/);
  assert.match(morningVi.body, /Thánh Vinh Sơn Phaolô/);
  assert.equal(morningVi.data.url, '/?open=morning-prayer');
  assert.equal(morningVi.icon, '/logo-sv.png');
  assert.equal(morningVi.badge, '/logo-sv.png');

  const massEn = buildNotificationPayload({
    target: 'MASS_READINGS',
    lang: 'en',
    celebrationTitle: 'Saint Vincent de Paul',
  });
  assert.match(massEn.title, /Mass Readings/);
  assert.match(massEn.body, /Saint Vincent de Paul/);
  assert.equal(massEn.data.url, '/?open=mass-readings');
  assert.equal(massEn.icon, '/logo-sv.png');
  assert.equal(massEn.badge, '/logo-sv.png');
});

test('parseDeepLinkNotificationTarget and formatReminderCountdown work accurately', () => {
  assert.equal(parseDeepLinkNotificationTarget('?open=morning-prayer'), 'MORNING_PRAYER');
  assert.equal(parseDeepLinkNotificationTarget('?open=mass-readings'), 'MASS_READINGS');
  assert.equal(parseDeepLinkNotificationTarget('?foo=bar'), null);

  assert.equal(formatReminderCountdown(90 * 60 * 1000, 'vi'), 'sau 1 giờ 30 phút');
  assert.equal(formatReminderCountdown(45 * 60 * 1000, 'en'), 'in 45m');

  const disabled = createDefaultNotificationSchedule('UTC');
  assert.equal(getActiveScheduleEntries(disabled).length, 0);
});
