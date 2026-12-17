import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  cleanKpvOcrText,
  extractCleanCommonCollect,
  parseCommonCollectVariants,
} from './liturgical-hour-assembler';
import {
  inferCommonSlugForCelebration,
  resolveCommonSlugFromRef,
  type KpvCollectionData,
  type KpvSanctoraleMonthData,
} from '../lib/kpv-book-loader';
import { enforceStrictHourSlotUniqueness } from '../data/hour-slot-integrity';
import { resolveLiturgicalDay } from './precedence-engine';
import { buildInstantForLocalDateTime } from './timezone-clock';
import { INITIAL_CELEBRATIONS, INITIAL_OVERRIDES, INITIAL_RANKS } from '../data/liturgy-seed';
import { hydrateCmsSnapshot, type PersistentCmsState } from '../services/cms-persistence';
import { INITIAL_SAINTS } from '../data/saints-seed';
import type { HourSectionItem } from '../types/liturgy';

const DATA_DIR = path.resolve(process.cwd(), 'public/data/kpv-book');

test('Fix #1: St. Joseph (19/03 "Bạn Trăm Năm Đức Trinh Nữ Maria") never matches DUC_MARIA common', () => {
  assert.equal(
    inferCommonSlugForCelebration({
      title: 'Thánh Giuse, Bạn Trăm Năm Đức Trinh Nữ Maria',
      slug: 'st-joseph',
      color: 'WHITE',
    }),
    'THANH_NAM'
  );
  assert.equal(
    resolveCommonSlugFromRef('Thánh Giuse, Bạn Trăm Năm Đức Trinh Nữ Maria'),
    'THANH_NAM'
  );
  assert.equal(
    inferCommonSlugForCelebration({
      title: 'Đức Mẹ Lôrêtô',
      slug: 'our-lady-of-loreto',
      color: 'WHITE',
    }),
    'DUC_MARIA'
  );
  assert.equal(
    inferCommonSlugForCelebration({
      title: 'Đức Trinh Nữ Maria, Mẹ Hội Thánh',
      slug: 'mary-mother-of-the-church',
      color: 'WHITE',
    }),
    'DUC_MARIA'
  );

  // Also verify sanctorale-03.json 03-19 directly resolves to full St. Joseph Solemnity
  const marData = JSON.parse(
    fs.readFileSync(path.join(DATA_DIR, 'sanctorale-03.json'), 'utf8')
  ) as KpvSanctoraleMonthData;
  const josephEntries = marData.entriesByDate['03-19'] ?? [];
  assert.equal(josephEntries.length, 1);
  assert.ok(Object.keys(josephEntries[0].hours).length >= 3);
  assert.match(josephEntries[0].title, /Thánh Giuse/i);
});

test('Fix #2: Multi-collect commons (e.g. DUC_MARIA on 10/12 Advent) splits into single default + Mẫu 1/2 variants', () => {
  const commons = JSON.parse(
    fs.readFileSync(path.join(DATA_DIR, 'commons.json'), 'utf8')
  ) as KpvCollectionData;
  const bvmMorning = commons.items.DUC_MARIA?.hours?.MORNING_PRAYER ?? [];
  const collect = extractCleanCommonCollect(bvmMorning, 'Đức Mẹ Lôrêtô', 'test-loreto', 'ADVENT');
  assert.ok(collect, 'DUC_MARIA collect must resolve');
  assert.ok(
    Array.isArray(collect.alternativeBlocks) && collect.alternativeBlocks.length >= 2,
    'DUC_MARIA must expose multiple Mẫu variants'
  );
  // Default collect in Advent must be the single Advent Marian collect, NOT concatenated Mẫu A..E
  const defaultText = collect.blocks.map((b) => b.text ?? '').join(' ');
  assert.match(defaultText, /thiên sứ truyền tin/i);
  assert.equal(/Mẫu\s+B/i.test(defaultText), false, 'Default collect must NOT concatenate Mẫu B');
  assert.equal(/Mẫu\s+C/i.test(defaultText), false, 'Default collect must NOT concatenate Mẫu C');
  assert.equal(/cầu xinĐức/i.test(defaultText), false, 'Concluding "Chúng con cầu xin..." must NOT be corrupted');
  for (const variant of collect.alternativeBlocks ?? []) {
    const vText = variant.blocks.map((b) => b.text ?? '').join(' ');
    assert.equal(/cầu xin[^\s.…]/i.test(vText), false, 'Variant collect must preserve clean "Chúng con cầu xin..."');
  }

  // Verify parseCommonCollectVariants also cleanly separates THANH_NAM
  const namMorning = commons.items.THANH_NAM?.hours?.MORNING_PRAYER ?? [];
  const namCollect = extractCleanCommonCollect(namMorning, 'Thánh Giuse', 'test-nam', 'LENT');
  assert.ok(namCollect && (namCollect.alternativeBlocks?.length ?? 0) >= 2);
  const namDefaultText = namCollect.blocks.map((b) => b.text ?? '').join(' ');
  assert.equal(/Mẫu\s+B/i.test(namDefaultText), false);
});

test('Fix #3: enforceStrictHourSlotUniqueness preserves Lời nguyện Kỷ niệm alongside seasonal Lời nguyện', () => {
  const sections: HourSectionItem[] = [
    {
      id: 'seasonal-collect',
      titleByLang: { vi: 'Lời nguyện' },
      blocksByLang: { vi: [{ type: 'paragraph', text: 'Lời nguyện ngày 18/12 Mùa Vọng.' }] },
    },
    {
      id: 'comm-collect-bl-giulia-nemesia-valle',
      titleByLang: { vi: 'Lời nguyện Kỷ niệm · Chân phước Giulia Nemesia Valle, Trinh nữ' },
      blocksByLang: {
        vi: [
          { type: 'rubric', label: 'NOTE', text: '(Chế độ Kỷ niệm)' },
          { type: 'paragraph', text: 'Lạy Chúa, xin nhận lời Chân phước Giulia Nemesia Valle chuyển cầu...' },
        ],
      },
    },
  ];

  const enforced = enforceStrictHourSlotUniqueness(sections, 'MORNING_PRAYER');
  assert.equal(enforced.length, 2, 'Commemoration Collect MUST NOT be dropped');
  assert.ok(
    enforced.some((s) => s.titleByLang.vi.includes('Lời nguyện Kỷ niệm')),
    'Lời nguyện Kỷ niệm must remain in final sections'
  );
});

test('Fix #4: Mary Mother of the Church (2026-05-25) is always WHITE even if legacy CMS had GREEN', () => {
  const pollutedCelebrations = INITIAL_CELEBRATIONS.map((c) =>
    c.slug === 'mary-mother-of-the-church' ? { ...c, liturgicalColor: 'GREEN' as const } : c
  );
  const day = resolveLiturgicalDay({
    instant: buildInstantForLocalDateTime('2026-05-25', '07:00', 'Asia/Ho_Chi_Minh'),
    ianaTimezone: 'Asia/Ho_Chi_Minh',
    branchCode: 'CM',
    languageCode: 'vi',
    celebrations: pollutedCelebrations,
    branchOverrides: INITIAL_OVERRIDES,
    ranks: INITIAL_RANKS,
  });
  assert.equal(day.primaryCelebration.slug, 'mary-mother-of-the-church');
  assert.equal(day.primaryCelebration.color, 'WHITE');
});

test('Fix #5: Baptism of the Lord (2026-01-11) does NOT emit "Chúa Nhật Tuần II Mùa Giáng Sinh" subtitle', () => {
  const day = resolveLiturgicalDay({
    instant: buildInstantForLocalDateTime('2026-01-11', '07:00', 'Asia/Ho_Chi_Minh'),
    ianaTimezone: 'Asia/Ho_Chi_Minh',
    branchCode: 'CM',
    languageCode: 'vi',
    celebrations: INITIAL_CELEBRATIONS,
    branchOverrides: INITIAL_OVERRIDES,
    ranks: INITIAL_RANKS,
  });
  assert.equal(day.primaryCelebration.slug, 'baptism-of-the-lord');
  assert.equal(day.primaryCelebration.subtitle, 'Kết thúc Mùa Giáng Sinh');
  assert.equal(day.seasonalContextTitle, undefined);
});

test('Fix #6: OCR cleanup joins broken hyphens, fixes Vinhsơ/Vinhsơn, and Sept 27 Morning Prayer has Thánh thi', () => {
  assert.equal(cleanKpvOcrText('Đức Ma-\nri-a và Đức Ki- tô'), 'Đức Ma-ri-a và Đức Ki-tô');
  assert.equal(cleanKpvOcrText('Thánh Vinhsơ và Thánh Vinhsơn Phaolô'), 'Thánh Vinh Sơn và Thánh Vinh Sơn Phaolô');

  const sepData = JSON.parse(
    fs.readFileSync(path.join(DATA_DIR, 'sanctorale-09.json'), 'utf8')
  ) as KpvSanctoraleMonthData;
  const vincent = sepData.entriesByDate['09-27']?.[0];
  assert.ok(vincent);
  assert.equal(vincent.title, 'Thánh Vinh Sơn Phaolô, linh mục');
  const mp = vincent.hours.MORNING_PRAYER ?? [];
  assert.ok(
    mp.some((s) => s.title === 'Thánh thi' && s.blocks.some((b) => b.type === 'verse')),
    'Sept 27 Morning Prayer must include Thánh thi'
  );
  assert.equal(
    mp.some((s) => s.title === 'Giờ Kinh'),
    false,
    'Redundant Giờ Kinh title must be removed'
  );
  const rawSep09 = fs.readFileSync(path.join(DATA_DIR, 'sanctorale-09.json'), 'utf8');
  assert.equal(/Vinhsơ/i.test(rawSep09), false);
});

test('Fix #8: hydrateCmsSnapshot removes untitled placeholder saint drafts while preserving all real Vincentian saints', () => {
  const placeholderSaint = {
    ...INITIAL_SAINTS[0],
    id: 'saint-draft-placeholder',
    slug: 'ho-so-thanh-chan-phuoc-moi',
    feastMonth: 3,
    feastDay: 20,
    countryCode: 'VN',
    translations: {
      vi: {
        ...INITIAL_SAINTS[0].translations.vi,
        fullName: 'Hồ sơ Thánh / Chân phước mới',
      },
    },
  };
  const defaults = {
    version: 1,
    isInitialized: false,
    deletedIds: [],
    languages: [],
    uiTranslations: {},
    customFonts: [],
    moduleVisibility: {
      liturgyHours: true,
      massReadings: true,
      heritageLibrary: true,
      heritageSaints: true,
      heritageSuperiors: true,
      heritageProvinces: true,
      vincentianPrayers: true,
    },
    branches: [],
    ranks: INITIAL_RANKS,
    celebrations: INITIAL_CELEBRATIONS,
    overrides: INITIAL_OVERRIDES,
    hoursContent: {},
    massContent: {},
    saints: INITIAL_SAINTS,
    books: [],
    superiors: [],
    provinces: [],
    prayers: [],
  } as PersistentCmsState;

  const hydrated = hydrateCmsSnapshot(defaults, {
    isInitialized: true,
    saints: [...INITIAL_SAINTS, placeholderSaint],
  });
  assert.equal(
    hydrated.saints.some((s) => s.translations.vi?.fullName === 'Hồ sơ Thánh / Chân phước mới'),
    false,
    'Placeholder draft saint must be filtered out'
  );
  assert.equal(hydrated.saints.length, INITIAL_SAINTS.length, 'All real Vincentian saints must remain intact');
});
