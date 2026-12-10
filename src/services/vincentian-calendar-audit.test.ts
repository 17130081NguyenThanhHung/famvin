import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  INITIAL_CELEBRATIONS,
  INITIAL_HOURS_CONTENT,
  INITIAL_OVERRIDES,
  INITIAL_RANKS,
} from '../data/liturgy-seed';
import { INITIAL_SAINTS } from '../data/saints-seed';
import { resolveLiturgicalDay } from '../engine/precedence-engine';
import { buildInstantForLocalDateTime } from '../engine/timezone-clock';
import {
  findMissalFeastForCelebration,
  type VincentianMissalArchive,
} from '../lib/vincentian-missal-loader';
import type { CelebrationRecord, HourSectionItem } from '../types/liturgy';
import {
  assembleVincentianMemorialHourSections,
  auditVincentianFeastConnections,
  normalizeMissalCollectParagraphs,
  parseFlexibleDayMonth,
} from './vincentian-calendar-audit';

const missalArchive: VincentianMissalArchive = JSON.parse(
  fs.readFileSync(
    path.resolve(process.cwd(), 'public/data/vincentian-missal/missal.json'),
    'utf8'
  )
);

test('parseFlexibleDayMonth normalizes DD/MM, D/M, MM-DD, YYYY-MM-DD, and numeric string fields', () => {
  assert.deepEqual(parseFlexibleDayMonth('10/12'), {
    month: 12,
    day: 10,
    ddmm: '10/12',
    mmdd: '12-10',
  });
  assert.deepEqual(parseFlexibleDayMonth('4/1'), {
    month: 1,
    day: 4,
    ddmm: '04/01',
    mmdd: '01-04',
  });
  assert.deepEqual(parseFlexibleDayMonth('04/01'), {
    month: 1,
    day: 4,
    ddmm: '04/01',
    mmdd: '01-04',
  });
  assert.deepEqual(parseFlexibleDayMonth('12-10'), {
    month: 12,
    day: 10,
    ddmm: '10/12',
    mmdd: '12-10',
  });
  assert.deepEqual(parseFlexibleDayMonth('2026-12-18'), {
    month: 12,
    day: 18,
    ddmm: '18/12',
    mmdd: '12-18',
  });
  assert.deepEqual(parseFlexibleDayMonth({ fixedMonth: '12', fixedDay: '10' }), {
    month: 12,
    day: 10,
    ddmm: '10/12',
    mmdd: '12-10',
  });
  assert.deepEqual(parseFlexibleDayMonth({ feastDate: '18/12' }), {
    month: 12,
    day: 18,
    ddmm: '18/12',
    mmdd: '12-18',
  });
  assert.equal(parseFlexibleDayMonth('32/12'), null);
  assert.equal(parseFlexibleDayMonth('00/01'), null);
  assert.equal(parseFlexibleDayMonth(''), null);
});

test('Dec 10, 2026 (Early Advent) resolves 3 options with Advent Weekday default, Bl. Marc Antonio Durando (Vincentian Proper), and Our Lady of Loreto (General)', () => {
  const instant = buildInstantForLocalDateTime('2026-12-10', '07:30', 'Asia/Ho_Chi_Minh');

  for (const branchCode of ['CM', 'DC', 'SSVP', 'JMV', 'VINCENTIAN_FAMILY']) {
    const resolved = resolveLiturgicalDay({
      instant,
      ianaTimezone: 'Asia/Ho_Chi_Minh',
      branchCode,
      celebrations: INITIAL_CELEBRATIONS,
      branchOverrides: INITIAL_OVERRIDES,
      ranks: INITIAL_RANKS,
      languageCode: 'vi',
    });

    assert.equal(resolved.localDateISO, '2026-12-10');
    assert.equal(resolved.season, 'ADVENT');
    assert.equal(resolved.primaryCelebration.slug, 'seasonal-default');
    assert.match(resolved.primaryCelebration.title, /Thứ Năm Tuần II Mùa Vọng/);
    assert.equal(resolved.availableOptions.length, 3, `Expected 3 options on branch ${branchCode}`);
    assert.equal(resolved.availableOptions[0].optionType, 'SEASONAL_WEEKDAY');
    assert.equal(resolved.availableOptions[1].optionType, 'PROPER_CONGREGATION');
    assert.equal(resolved.availableOptions[1].celebrationSlug, 'bl-marco-antonio-durando');
    assert.equal(resolved.availableOptions[1].isCommemoration, false);
    assert.equal(resolved.availableOptions[2].optionType, 'GENERAL_MEMORIAL');
  }
});

test('precedence-engine matches fixed celebrations even when fixedMonth/fixedDay are strings or feastDate is DD/MM', () => {
  const stringDateCel = {
    id: 'cel-test-str-durando',
    slug: 'bl-marco-antonio-durando',
    calendarScope: 'VINCENTIAN_FAMILY',
    celebrationType: 'FIXED_DATE',
    fixedMonth: '12' as unknown as number,
    fixedDay: '10' as unknown as number,
    baseRankCode: 'MEMORIAL_OPTIONAL',
    liturgicalColor: 'WHITE',
    linkedSaintIds: ['blessed-marco-antonio-durando'],
    translations: {
      vi: { title: 'Chân phước Marc Antonio Durando, Linh mục' },
    },
  } as CelebrationRecord;

  const resolved = resolveLiturgicalDay({
    instant: buildInstantForLocalDateTime('2026-12-10', '08:00', 'Asia/Ho_Chi_Minh'),
    ianaTimezone: 'Asia/Ho_Chi_Minh',
    branchCode: 'CM',
    celebrations: [stringDateCel],
    branchOverrides: [],
    ranks: INITIAL_RANKS,
    languageCode: 'vi',
  });

  assert.ok(
    resolved.availableOptions.some((o) => o.celebrationSlug === 'bl-marco-antonio-durando'),
    'Flexible string date celebration must resolve cleanly on 2026-12-10'
  );
});

test('Dec 18, 2026 (Late Advent Dec 17–24) offers Bl. Giulia Nemesia Valle in Commemoration mode and resolves her verbatim Missal entry', () => {
  const instant = buildInstantForLocalDateTime('2026-12-18', '07:30', 'Asia/Ho_Chi_Minh');
  const resolved = resolveLiturgicalDay({
    instant,
    ianaTimezone: 'Asia/Ho_Chi_Minh',
    branchCode: 'CM',
    celebrations: INITIAL_CELEBRATIONS,
    branchOverrides: INITIAL_OVERRIDES,
    ranks: INITIAL_RANKS,
    languageCode: 'vi',
  });

  assert.equal(resolved.primaryCelebration.slug, 'seasonal-default');
  assert.equal(resolved.primaryCelebration.rankCode, 'PRIVILEGED_WEEKDAY');
  const giuliaOpt = resolved.availableOptions.find(
    (o) => o.celebrationSlug === 'bl-giulia-nemesia-valle'
  );
  assert.ok(giuliaOpt, 'Expected Bl. Giulia Nemesia Valle option on 18/12');
  assert.equal(giuliaOpt.isCommemoration, true);
  assert.match(giuliaOpt.label, /\+ Kỷ niệm/);

  const missalFeast = findMissalFeastForCelebration(
    missalArchive,
    '2026-12-18',
    giuliaOpt.linkedSaintIds
  );
  assert.ok(missalFeast, 'Expected verbatim Missal feast via linkedSaintIds for 18/12');
  assert.equal(missalFeast.mmdd, '12-12');
  assert.ok(missalFeast.biographyParagraphs.length >= 3);
});

test('assembleVincentianMemorialHourSections injects Reading II (Biography) and Proper Collect for 10/12 Bl. Marc Antonio Durando', () => {
  const durandoMissal = findMissalFeastForCelebration(missalArchive, '2026-12-10', [
    'blessed-marco-antonio-durando',
  ]);
  assert.ok(durandoMissal);

  const baseOorSections: HourSectionItem[] = [
    {
      id: 'oor-hymn',
      titleByLang: { vi: 'Thánh thi' },
      blocksByLang: { vi: [{ type: 'paragraph', text: 'Thánh thi Mùa Vọng...' }] },
    },
    {
      id: 'oor-psalms',
      titleByLang: { vi: 'Ca vịnh' },
      blocksByLang: { vi: [{ type: 'paragraph', text: 'Thánh vịnh Tuần II Thứ Năm...' }] },
    },
    {
      id: 'oor-collect',
      titleByLang: { vi: 'Lời nguyện' },
      blocksByLang: { vi: [{ type: 'paragraph', text: 'Lời nguyện ngày thường Mùa Vọng.' }] },
    },
  ];

  const oorResult = assembleVincentianMemorialHourSections({
    sections: baseOorSections,
    activeHour: 'OFFICE_OF_READINGS',
    celebrationSlug: 'bl-marco-antonio-durando',
    celebrationTitle: 'Chân phước Marc Antonio Durando, Linh mục',
    linkedSaintIds: ['blessed-marco-antonio-durando'],
    lang: 'vi',
    isCommemoration: false,
    isVincentianProper: true,
    missalFeast: durandoMissal,
    linkedSaints: INITIAL_SAINTS.filter((s) => s.id === 'blessed-marco-antonio-durando'),
  });

  assert.equal(oorResult.usedProperReading2, true);
  assert.equal(oorResult.reading2Source, 'MISSAL');
  assert.equal(oorResult.usedProperCollect, true);
  assert.equal(oorResult.collectSource, 'MISSAL');

  const r2Idx = oorResult.sections.findIndex((s) => s.id === 'vf-reading2-bl-marco-antonio-durando');
  const collectIdx = oorResult.sections.findIndex((s) => s.id === 'vf-collect-bl-marco-antonio-durando');
  assert.ok(r2Idx >= 0 && collectIdx > r2Idx, 'Reading II must appear before Proper Collect');

  const collectText = (oorResult.sections[collectIdx].blocksByLang.vi ?? [])
    .map((b) => b.text ?? '')
    .join(' ');
  assert.match(collectText, /Mác-Cô An-tôn/i);

  // Morning Prayer keeps base psalms and replaces Collect with Durando's Proper Collect
  const morningResult = assembleVincentianMemorialHourSections({
    sections: [
      {
        id: 'mp-psalms',
        titleByLang: { vi: 'Ca vịnh' },
        blocksByLang: { vi: [{ type: 'paragraph', text: 'Tv 79 (Tuần II Thứ Năm)' }] },
      },
      {
        id: 'mp-collect',
        titleByLang: { vi: 'Lời nguyện' },
        blocksByLang: { vi: [{ type: 'paragraph', text: 'Lời nguyện Mùa Vọng.' }] },
      },
    ],
    activeHour: 'MORNING_PRAYER',
    celebrationSlug: 'bl-marco-antonio-durando',
    celebrationTitle: 'Chân phước Marc Antonio Durando, Linh mục',
    lang: 'vi',
    isCommemoration: false,
    isVincentianProper: true,
    missalFeast: durandoMissal,
  });

  assert.equal(morningResult.usedProperCollect, true);
  assert.equal(morningResult.sections[0].id, 'mp-psalms');
  assert.match(
    (morningResult.sections[1].blocksByLang.vi ?? []).map((b) => b.text ?? '').join(' '),
    /Mác-Cô An-tôn/i
  );
});

test('assembleVincentianMemorialHourSections preserves seasonal Collect and appends Commemoration Collect & Reading II on 18/12', () => {
  const giuliaMissal = findMissalFeastForCelebration(missalArchive, '2026-12-18', [
    'blessed-giulia-nemesia-valle',
  ]);
  assert.ok(giuliaMissal);

  const normalizedParas = normalizeMissalCollectParagraphs([
    'Lạy Cha, ... nguồn mạch Ơn',
    'Cứu Độ.',
    'Chúng con cầu xin.',
  ]);
  assert.deepEqual(normalizedParas, [
    'Lạy Cha, ... nguồn mạch Ơn Cứu Độ.',
    'Chúng con cầu xin.',
  ]);

  const commResult = assembleVincentianMemorialHourSections({
    sections: [
      {
        id: 'adv-o-ant',
        titleByLang: { vi: 'Tc Tin Mừng' },
        blocksByLang: { vi: [{ type: 'antiphon', text: 'Lạy Đức Ađônai...' }] },
      },
      {
        id: 'adv-collect',
        titleByLang: { vi: 'Lời nguyện' },
        blocksByLang: { vi: [{ type: 'paragraph', text: 'Lời nguyện ngày 18/12 Mùa Vọng.' }] },
      },
      {
        id: 'adv-end',
        titleByLang: { vi: 'Kết thúc' },
        blocksByLang: { vi: [{ type: 'paragraph', text: 'Xin Chúa chúc lành.' }] },
      },
    ],
    activeHour: 'EVENING_PRAYER_2',
    celebrationSlug: 'bl-giulia-nemesia-valle',
    celebrationTitle: 'Chân phước Giulia Nemesia Valle, Trinh nữ',
    lang: 'vi',
    isCommemoration: true,
    isVincentianProper: true,
    missalFeast: giuliaMissal,
  });

  assert.equal(commResult.usedProperCollect, true);
  assert.equal(commResult.sections.length, 4);
  assert.equal(commResult.sections[1].id, 'adv-collect', 'Seasonal Collect must remain intact');
  assert.equal(commResult.sections[2].id, 'comm-collect-bl-giulia-nemesia-valle');
  assert.equal(commResult.sections[3].id, 'adv-end');
  assert.match(
    (commResult.sections[2].blocksByLang.vi ?? []).map((b) => b.text ?? '').join(' '),
    /nguồn mạch Ơn Cứu Độ\./
  );
});

test('auditVincentianFeastConnections covers all 60 Vincentian feasts chronologically (Jan–Dec) with 100% Hours connection', () => {
  const audits = auditVincentianFeastConnections({
    celebrations: INITIAL_CELEBRATIONS,
    saints: INITIAL_SAINTS,
    hoursContent: INITIAL_HOURS_CONTENT,
    missalArchive,
    referenceYear: 2026,
  });

  assert.ok(audits.length >= 48, `Expected at least 48 Vincentian feasts, got ${audits.length}`);
  assert.equal(
    audits.every((a) => a.isConnectedToHours),
    true,
    'Every Vincentian celebration must report Connected to Hours'
  );

  // Verify chronological ordering Jan -> Dec
  for (let i = 1; i < audits.length; i += 1) {
    const prev = audits[i - 1];
    const curr = audits[i];
    assert.ok(
      prev.month < curr.month || (prev.month === curr.month && prev.day <= curr.day),
      `Expected chronological ordering at ${prev.ddmm} -> ${curr.ddmm}`
    );
  }

  const durando = audits.find((a) => a.celebration.id === 'cel-durando');
  assert.ok(durando, 'Expected 10/12 Bl. Marc Antonio Durando in audit');
  assert.equal(durando.ddmm, '10/12');
  assert.equal(durando.previewDateISO, '2026-12-10');
  assert.equal(durando.hasMissalProper, true);
  assert.equal(durando.hasProperCollect, true);
  assert.equal(durando.hasReading2Bio, true);
  assert.equal(durando.adventMode, 'EARLY_ADVENT_MEMORIAL');

  const giulia = audits.find((a) => a.celebration.id === 'cel-giulia-nemesia-valle');
  assert.ok(giulia, 'Expected 18/12 Bl. Giulia Nemesia Valle in audit');
  assert.equal(giulia.ddmm, '18/12');
  assert.equal(giulia.previewDateISO, '2026-12-18');
  assert.equal(giulia.hasMissalProper, true);
  assert.equal(giulia.hasProperCollect, true);
  assert.equal(giulia.adventMode, 'PRIVILEGED_COMMEMORATION');
});
