import test from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveLiturgicalHeroTheme,
  shouldShowHeroTodayButton,
  shouldShowVietnameseLunar,
} from './liturgical-hero-theme';
import { UI_LABELS, type SupportedLang } from '../lib/i18n';

test('resolveLiturgicalHeroTheme maps all 5 liturgical colors (plus GOLD, PURPLE & BLACK) to exact high-contrast gradients', () => {
  const white = resolveLiturgicalHeroTheme('WHITE');
  const gold = resolveLiturgicalHeroTheme('GOLD');
  assert.equal(white.colorKey, 'WHITE');
  assert.equal(white.gradient, 'linear-gradient(135deg, #8D6924 0%, #6B4D18 52%, #4C360F 100%)');
  assert.deepEqual(gold, white);

  const violet = resolveLiturgicalHeroTheme('VIOLET');
  const purple = resolveLiturgicalHeroTheme('PURPLE');
  assert.equal(violet.colorKey, 'VIOLET');
  assert.equal(violet.gradient, 'linear-gradient(135deg, #5C347A 0%, #44235E 52%, #2E1543 100%)');
  assert.deepEqual(purple, violet);

  const green = resolveLiturgicalHeroTheme('GREEN');
  assert.equal(green.colorKey, 'GREEN');
  assert.equal(green.gradient, 'linear-gradient(135deg, #245C42 0%, #1B4833 52%, #123424 100%)');

  const red = resolveLiturgicalHeroTheme('RED');
  assert.equal(red.colorKey, 'RED');
  assert.equal(red.gradient, 'linear-gradient(135deg, #8B1E24 0%, #6C161B 52%, #4C0E12 100%)');

  const rose = resolveLiturgicalHeroTheme('ROSE');
  assert.equal(rose.colorKey, 'ROSE');
  assert.equal(rose.gradient, 'linear-gradient(135deg, #9F476B 0%, #803453 52%, #5E233B 100%)');

  const black = resolveLiturgicalHeroTheme('BLACK');
  assert.equal(black.colorKey, 'BLACK');
  assert.ok(black.gradient.startsWith('linear-gradient(135deg,'));
  assert.ok(black.textPrimary.startsWith('#F'));

  // Safe fallback for unknown or empty color
  assert.deepEqual(resolveLiturgicalHeroTheme(undefined), green);
  assert.deepEqual(resolveLiturgicalHeroTheme(null), green);
});

test('shouldShowHeroTodayButton displays Today button strictly when viewedDateISO !== todayISO', () => {
  assert.equal(shouldShowHeroTodayButton('2026-12-29', '2026-12-29'), false);
  assert.equal(shouldShowHeroTodayButton('2026-12-30', '2026-12-29'), true);
  assert.equal(shouldShowHeroTodayButton('2026-02-17', '2026-12-29'), true);
  assert.equal(shouldShowHeroTodayButton('', '2026-12-29'), false);
  assert.equal(shouldShowHeroTodayButton('2026-12-29', ''), false);
});

test('shouldShowVietnameseLunar strictly enables Vietnamese lunar block ONLY for lang === vi', () => {
  assert.equal(shouldShowVietnameseLunar('vi'), true);
  assert.equal(shouldShowVietnameseLunar('en'), false);
  assert.equal(shouldShowVietnameseLunar('fr'), false);
  assert.equal(shouldShowVietnameseLunar('es'), false);
  assert.equal(shouldShowVietnameseLunar('it'), false);
  assert.equal(shouldShowVietnameseLunar(''), false);
});

test('new Hero & QuickDatePicker UI_LABELS exist across all 5 languages with 100% parity', () => {
  const requiredKeys = [
    'heroOpenDatePickerAria',
    'heroLunarCalendarLabel',
    'quickDatePickerTitle',
    'quickDatePickerPrevMonth',
    'quickDatePickerNextMonth',
    'quickDatePickerYearSelect',
    'quickDatePickerJumpToday',
    'quickDatePickerTodayTag',
    'quickDatePickerSelectedTag',
    'quickDatePickerWeekdays',
  ];
  const langs: SupportedLang[] = ['vi', 'en', 'fr', 'es', 'it'];

  for (const lang of langs) {
    for (const key of requiredKeys) {
      assert.equal(
        typeof UI_LABELS[lang][key],
        'string',
        `Missing UI_LABELS.${lang}.${key}`
      );
      assert.ok(
        UI_LABELS[lang][key].trim().length > 0,
        `Empty UI_LABELS.${lang}.${key}`
      );
    }
    const weekdays = UI_LABELS[lang].quickDatePickerWeekdays.split(',');
    assert.equal(weekdays.length, 7, `Expected 7 weekdays for ${lang}`);
  }
});
