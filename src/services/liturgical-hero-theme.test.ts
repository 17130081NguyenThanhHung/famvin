import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  resolveLiturgicalHeroTheme,
  shouldShowHeroTodayButton,
  shouldShowVietnameseLunar,
} from './liturgical-hero-theme';
import { UI_LABELS, type SupportedLang } from '../lib/i18n';
import { LiturgicalDayHeroCard } from '../components/liturgy/LiturgicalDayHeroCard';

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

test('Streamlined LiturgicalDayHeroCard renders full-width single block with motto & 3 frosted-glass chips (no right hero image column, no utility toolbar)', () => {
  const noop = () => {};
  const viHtml = renderToStaticMarkup(
    React.createElement(LiturgicalDayHeroCard, {
      localDateISO: '2026-09-27',
      todayISO: '2026-09-26',
      lang: 'vi',
      color: 'WHITE',
      rankLabel: 'Lễ Trọng',
      title: 'Thánh Vinh Sơn Phaolô, linh mục',
      seasonalContextTitle: 'Chúa Nhật XXVI Thường Niên',
      calendarSourceLabel: 'Lịch Riêng Tu Hội Truyền Giáo',
      psalterWeekLabel: 'Tuần Thánh Vịnh II',
      liturgicalCycleShortLabel: 'Năm A · Năm II',
      formattedHeroQuote: '“Evangelizare pauperibus misit me”',
      canChangeDate: true,
      onPrevDay: noop,
      onNextDay: noop,
      onJumpToToday: noop,
      onOpenDatePicker: noop,
      branchCode: 'CM',
      branchName: 'Tu Hội Truyền Giáo (CM)',
      onOpenBranchModal: noop,
      notificationEnabled: true,
      notificationTimeLabel: '06:00',
      onOpenNotificationModal: noop,
      localTimeDisplay: '08:30',
      ianaTimezone: 'Asia/Saigon',
      isAutoTimezone: true,
      isSimulationEnabled: false,
      onOpenTimezoneModal: noop,
    })
  );

  // Removed horizontal photo column
  assert.equal(viHtml.includes('homepage-hero-banner'), false);
  assert.equal(viHtml.includes('<img'), false);

  // Refined motto quote inside hero card
  assert.ok(viHtml.includes('data-testid="homepage-hero-quote"'));
  assert.ok(viHtml.includes('Evangelizare pauperibus misit me'));

  // 3 frosted-glass chips inside bottom row
  assert.ok(viHtml.includes('data-testid="hero-branch-chip"'));
  assert.ok(viHtml.includes('Nhánh:'));
  assert.ok(viHtml.includes('CM'));
  assert.ok(viHtml.includes('data-testid="hero-notif-chip"'));
  assert.ok(viHtml.includes('06:00'));
  assert.ok(viHtml.includes('data-testid="timezone-selector-btn"'));
  assert.ok(viHtml.includes('08:30'));
  assert.ok(viHtml.includes('Asia/Saigon'));

  // Today button & Vietnamese Lunar calendar visible on vi when different day
  assert.ok(viHtml.includes('data-testid="liturgy-today-btn"'));
  assert.ok(viHtml.includes('data-testid="hero-lunar-calendar"'));

  // Non-Vietnamese locale hides Vietnamese Lunar calendar & same day hides Today pill
  const enHtml = renderToStaticMarkup(
    React.createElement(LiturgicalDayHeroCard, {
      localDateISO: '2026-09-27',
      todayISO: '2026-09-27',
      lang: 'en',
      color: 'GREEN',
      rankLabel: 'Solemnity',
      title: 'Saint Vincent de Paul, Priest',
      psalterWeekLabel: 'Psalter Week II',
      liturgicalCycleShortLabel: 'Year A · Year II',
      formattedHeroQuote: '“Evangelizare pauperibus misit me”',
      canChangeDate: true,
      onPrevDay: noop,
      onNextDay: noop,
      onJumpToToday: noop,
      onOpenDatePicker: noop,
      branchCode: 'DC',
      branchName: 'Daughters of Charity (DC)',
      onOpenBranchModal: noop,
      notificationEnabled: false,
      onOpenNotificationModal: noop,
      localTimeDisplay: '08:30',
      ianaTimezone: 'Europe/Paris',
      isAutoTimezone: false,
      isSimulationEnabled: false,
      onOpenTimezoneModal: noop,
    })
  );
  assert.equal(enHtml.includes('hero-lunar-calendar'), false);
  assert.equal(enHtml.includes('liturgy-today-btn'), false);
  assert.ok(enHtml.includes('Branch:'));
  assert.ok(enHtml.includes('DC'));

  // LiturgyWorkspace must no longer render the old white liturgy-utility-toolbar box
  const workspaceSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/liturgy/LiturgyWorkspace.tsx'),
    'utf8'
  );
  assert.equal(
    workspaceSrc.includes('data-testid="liturgy-utility-toolbar"'),
    false,
    'Old white liturgy-utility-toolbar box must be completely removed from LiturgyWorkspace.tsx'
  );
  assert.equal(
    workspaceSrc.includes('<InDayOptionTabs'),
    false,
    'Standalone white/beige <InDayOptionTabs /> box below Hero must be completely removed from LiturgyWorkspace.tsx'
  );
});

test('LiturgicalDayHeroCard renders compact frosted-glass in-day-option-tabs inside Hero ONLY when inDayOptions.length > 1', () => {
  const noop = () => {};
  const baseProps = {
    localDateISO: '2026-12-31',
    todayISO: '2026-12-31',
    lang: 'en',
    color: 'WHITE' as const,
    rankLabel: 'Optional Memorial',
    title: 'Saint Sylvester I, Pope',
    psalterWeekLabel: 'Psalter Week I',
    liturgicalCycleShortLabel: 'Year A · Year II',
    canChangeDate: true,
    onPrevDay: noop,
    onNextDay: noop,
    onJumpToToday: noop,
    onOpenDatePicker: noop,
    branchCode: 'CM',
    branchName: 'Congregation of the Mission (CM)',
    onOpenBranchModal: noop,
    notificationEnabled: false,
    onOpenNotificationModal: noop,
    localTimeDisplay: '08:30',
    ianaTimezone: 'UTC',
    isAutoTimezone: true,
    isSimulationEnabled: false,
    onOpenTimezoneModal: noop,
  };

  const singleOption = [
    {
      optionId: 'opt-1',
      label: 'Seventh Day in the Octave of Christmas',
      optionType: 'SEASONAL_WEEKDAY' as const,
      celebrationId: 'cel-1',
      celebrationSlug: 'christmas-octave-d7',
      title: 'Seventh Day in the Octave of Christmas',
      rankCode: 'SEASONAL_WEEKDAY',
      rankLabel: 'Octave Day',
      liturgicalColor: 'WHITE' as const,
      linkedSaintIds: [],
    },
  ];

  // Single option: chip bar must NOT render
  const singleHtml = renderToStaticMarkup(
    React.createElement(LiturgicalDayHeroCard, {
      ...baseProps,
      inDayOptions: singleOption,
      selectedOptionId: 'opt-1',
      onSelectInDayOption: noop,
    })
  );
  assert.equal(singleHtml.includes('data-testid="in-day-option-tabs"'), false);

  // Multiple options: compact frosted-glass chip bar renders INSIDE hero card right above hero-quick-chips
  const multiOptions = [
    ...singleOption,
    {
      optionId: 'opt-2',
      label: 'St. Sylvester I',
      optionType: 'GENERAL_MEMORIAL' as const,
      celebrationId: 'cel-2',
      celebrationSlug: 'st-sylvester-i',
      title: 'Saint Sylvester I, Pope',
      rankCode: 'OPTIONAL_MEMORIAL',
      rankLabel: 'Optional Memorial',
      liturgicalColor: 'WHITE' as const,
      linkedSaintIds: [],
      isCommemoration: true,
    },
  ];

  const multiHtml = renderToStaticMarkup(
    React.createElement(LiturgicalDayHeroCard, {
      ...baseProps,
      inDayOptions: multiOptions,
      selectedOptionId: 'opt-2',
      onSelectInDayOption: noop,
      inDayOptionsTitle: 'In-Day Liturgical Options',
    })
  );

  const tabsIdx = multiHtml.indexOf('data-testid="in-day-option-tabs"');
  const quickChipsIdx = multiHtml.indexOf('data-testid="hero-quick-chips"');
  assert.ok(tabsIdx > 0, 'in-day-option-tabs must render inside LiturgicalDayHeroCard');
  assert.ok(quickChipsIdx > tabsIdx, 'in-day-option-tabs must render immediately above hero-quick-chips');
  assert.ok(
    multiHtml.includes(
      'flex flex-nowrap sm:flex-wrap items-center justify-start gap-1.5 overflow-x-auto scrollbar-none w-full max-w-full'
    )
  );
  assert.ok(multiHtml.includes('data-testid="option-btn-christmas-octave-d7"'));
  assert.ok(multiHtml.includes('data-testid="option-btn-st-sylvester-i"'));
  assert.ok(multiHtml.includes('aria-pressed="true"'));
  assert.ok(multiHtml.includes('aria-pressed="false"'));
  assert.ok(multiHtml.includes('data-option-type="SEASONAL_WEEKDAY"'));
  assert.ok(multiHtml.includes('data-option-type="GENERAL_MEMORIAL"'));
  assert.ok(multiHtml.includes('data-commemoration="true"'));
  assert.ok(multiHtml.includes('bg-white/25 border-white/50 font-semibold shadow-sm'));
  assert.ok(multiHtml.includes('bg-white/10 hover:bg-white/18 border-white/15 opacity-85'));
  assert.ok(multiHtml.includes('w-2 h-2 rounded-full shrink-0'));
  assert.equal(/\btext-red-\d{2,3}\b/.test(multiHtml), false);
});


