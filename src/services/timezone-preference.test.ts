import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_LITURGICAL_TIMEZONE,
  getLocalClockSnapshot,
} from '../engine/timezone-clock';
import { UI_LABELS, type SupportedLang } from '../lib/i18n';
import {
  CURATED_TIMEZONE_PRESETS,
  TIMEZONE_PREF_STORAGE_KEY,
  formatTimezoneOffsetLabel,
  getAllSearchableTimezones,
  loadTimezonePreference,
  resetTimezonePreference,
  resolveEffectiveTimezone,
  saveTimezonePreference,
  searchTimezoneOptions,
  type TimezoneStorageLike,
} from './timezone-preference';

function createMemoryStorage(initial: Record<string, string> = {}): TimezoneStorageLike {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    getItem(key: string) {
      return map.has(key) ? (map.get(key) ?? null) : null;
    },
    setItem(key: string, value: string) {
      map.set(key, value);
    },
    removeItem(key: string) {
      map.delete(key);
    },
  };
}

test('default preference is auto and resolves dynamically from device timezone with safe fallback to Asia/Ho_Chi_Minh', () => {
  const storage = createMemoryStorage();
  const initial = loadTimezonePreference(storage);
  assert.deepEqual(initial, { mode: 'auto' });

  // Valid non-UTC device timezone is honored dynamically
  const parisResolved = resolveEffectiveTimezone(initial, 'Europe/Paris');
  assert.equal(parisResolved.mode, 'auto');
  assert.equal(parisResolved.isAuto, true);
  assert.equal(parisResolved.deviceTimeZone, 'Europe/Paris');
  assert.equal(parisResolved.timeZone, 'Europe/Paris');

  // Empty, UTC, GMT, or invalid device timezone falls back cleanly to DEFAULT_LITURGICAL_TIMEZONE
  for (const badDeviceTz of ['', 'UTC', 'Etc/UTC', 'GMT', 'Etc/GMT', 'Invalid/Zone']) {
    const fallbackResolved = resolveEffectiveTimezone({ mode: 'auto' }, badDeviceTz);
    assert.equal(fallbackResolved.mode, 'auto');
    assert.equal(fallbackResolved.isAuto, true);
    assert.equal(fallbackResolved.deviceTimeZone, DEFAULT_LITURGICAL_TIMEZONE);
    assert.equal(fallbackResolved.timeZone, DEFAULT_LITURGICAL_TIMEZONE);
  }
});

test('save/load/reset manual timezone in localStorage and fall back cleanly on corrupted or invalid values', () => {
  const storage = createMemoryStorage();

  const saved = saveTimezonePreference(
    { mode: 'manual', timeZone: 'Europe/Rome' },
    storage
  );
  assert.deepEqual(saved, { mode: 'manual', timeZone: 'Europe/Rome' });
  assert.ok(storage.getItem(TIMEZONE_PREF_STORAGE_KEY));

  const loaded = loadTimezonePreference(storage);
  assert.deepEqual(loaded, { mode: 'manual', timeZone: 'Europe/Rome' });

  const resolved = resolveEffectiveTimezone(loaded, 'Asia/Ho_Chi_Minh');
  assert.equal(resolved.mode, 'manual');
  assert.equal(resolved.isAuto, false);
  assert.equal(resolved.timeZone, 'Europe/Rome');
  assert.equal(resolved.deviceTimeZone, 'Asia/Ho_Chi_Minh');

  // Reset restores auto mode
  const reset = resetTimezonePreference(storage);
  assert.deepEqual(reset, { mode: 'auto' });
  assert.equal(storage.getItem(TIMEZONE_PREF_STORAGE_KEY), null);
  assert.deepEqual(loadTimezonePreference(storage), { mode: 'auto' });

  // Corrupted JSON falls back cleanly to auto
  const corruptedStorage = createMemoryStorage({
    [TIMEZONE_PREF_STORAGE_KEY]: '{not-valid-json',
  });
  assert.deepEqual(loadTimezonePreference(corruptedStorage), { mode: 'auto' });

  // Invalid IANA timezone string stored as manual falls back cleanly to auto
  const invalidTzStorage = createMemoryStorage({
    [TIMEZONE_PREF_STORAGE_KEY]: JSON.stringify({
      mode: 'manual',
      timeZone: 'Mars/Olympus_Mons',
    }),
  });
  assert.deepEqual(loadTimezonePreference(invalidTzStorage), { mode: 'auto' });

  // Resolving an invalid manual pref also falls back cleanly to auto
  const invalidResolved = resolveEffectiveTimezone(
    { mode: 'manual', timeZone: 'Not/A_Timezone' },
    'America/Toronto'
  );
  assert.equal(invalidResolved.mode, 'auto');
  assert.equal(invalidResolved.isAuto, true);
  assert.equal(invalidResolved.timeZone, 'America/Toronto');
});

test('searchTimezoneOptions matches aliases (Saigon, Vatican, New York), IANA codes, and UTC offsets', () => {
  const winterInstant = new Date('2026-12-28T12:00:00Z');

  // Curated presets include all 15 expected hubs with 5-language labels
  assert.equal(CURATED_TIMEZONE_PRESETS.length, 15);
  const allLangs: SupportedLang[] = ['vi', 'en', 'fr', 'es', 'it'];
  for (const preset of CURATED_TIMEZONE_PRESETS) {
    for (const lang of allLangs) {
      assert.ok(preset.labels[lang].trim().length > 0);
      assert.ok(preset.regionLabels[lang].trim().length > 0);
    }
  }

  const allOptions = getAllSearchableTimezones('vi', winterInstant);
  assert.ok(allOptions.length >= CURATED_TIMEZONE_PRESETS.length);

  // Alias: Saigon -> Asia/Ho_Chi_Minh first
  const saigonResults = searchTimezoneOptions('Saigon', 'vi', winterInstant);
  assert.ok(saigonResults.length > 0);
  assert.equal(saigonResults[0].timeZone, 'Asia/Ho_Chi_Minh');

  // Alias: Vatican -> Europe/Rome first
  const vaticanResults = searchTimezoneOptions('Vatican', 'en', winterInstant);
  assert.ok(vaticanResults.length > 0);
  assert.equal(vaticanResults[0].timeZone, 'Europe/Rome');

  // City name: New York -> America/New_York first
  const nyResults = searchTimezoneOptions('New York', 'en', winterInstant);
  assert.ok(nyResults.length > 0);
  assert.equal(nyResults[0].timeZone, 'America/New_York');

  // IANA ID match
  const parisResults = searchTimezoneOptions('Europe/Paris', 'fr', winterInstant);
  assert.ok(parisResults.some((opt) => opt.timeZone === 'Europe/Paris'));

  // UTC offset match
  assert.equal(formatTimezoneOffsetLabel('Asia/Ho_Chi_Minh', winterInstant), 'UTC+07:00');
  assert.equal(formatTimezoneOffsetLabel('America/New_York', winterInstant), 'UTC-05:00');
  const utcPlus7 = searchTimezoneOptions('UTC+7', 'vi', winterInstant);
  assert.ok(utcPlus7.some((opt) => opt.timeZone === 'Asia/Ho_Chi_Minh'));
  const utcMinus5 = searchTimezoneOptions('UTC-05:00', 'en', winterInstant);
  assert.ok(utcMinus5.some((opt) => opt.timeZone === 'America/New_York'));
});

test('same UTC instant (2026-12-28T23:30:00Z) yields distinct local time, date across midnight, and active liturgical hour across timezones', () => {
  const utcInstant = new Date('2026-12-28T23:30:00Z');

  // New York (UTC-05:00 in Dec): 2026-12-28 18:30 -> Evening Prayer (16:30..18:59)
  const ny = getLocalClockSnapshot(utcInstant, 'America/New_York');
  assert.equal(ny.localDateISO, '2026-12-28');
  assert.equal(ny.localTimeDisplay, '18:30');
  assert.equal(ny.detectedHour, 'EVENING_PRAYER_2');

  // Rome (UTC+01:00 in Dec): 2026-12-29 00:30 -> Office of Readings (00:00..04:59)
  const rome = getLocalClockSnapshot(utcInstant, 'Europe/Rome');
  assert.equal(rome.localDateISO, '2026-12-29');
  assert.equal(rome.localTimeDisplay, '00:30');
  assert.equal(rome.detectedHour, 'OFFICE_OF_READINGS');

  // Ho Chi Minh City (UTC+07:00): 2026-12-29 06:30 -> Morning Prayer (05:00..08:29)
  const vn = getLocalClockSnapshot(utcInstant, 'Asia/Ho_Chi_Minh');
  assert.equal(vn.localDateISO, '2026-12-29');
  assert.equal(vn.localTimeDisplay, '06:30');
  assert.equal(vn.detectedHour, 'MORNING_PRAYER');

  // Confirm dates crossed midnight and detected hours differ cleanly
  assert.notEqual(ny.localDateISO, rome.localDateISO);
  assert.notEqual(ny.detectedHour, rome.detectedHour);
  assert.notEqual(rome.detectedHour, vn.detectedHour);
});

test('UI_LABELS maintains 100% key parity across vi, en, fr, es, it (0 missing keys)', () => {
  const langs: SupportedLang[] = ['vi', 'en', 'fr', 'es', 'it'];
  const baseKeys = Object.keys(UI_LABELS.vi).sort();

  for (const lang of langs) {
    const langKeys = Object.keys(UI_LABELS[lang]).sort();
    assert.deepEqual(
      langKeys,
      baseKeys,
      `UI_LABELS.${lang} key set does not match UI_LABELS.vi`
    );
  }
});
