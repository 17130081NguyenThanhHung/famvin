import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { HourSectionItem, StructuredLiturgyBlock } from '../types/liturgy';
import {
  enforceStrictHourSlotUniqueness,
  isHymnSectionTitle,
  sanitizeHymnBlocks,
} from './hour-slot-integrity';
import { composeAdventHourWithPsalter } from './advent-liturgy-proper';
import {
  enrichPsalmCanticleClosingBlocks,
  isPsalmOrCanticleUnitForClosure,
  normalizeDisplayBlocks,
} from '../lib/liturgy-block-format';

test('Rule 1 — Friday Week II Advent (2026-12-11) Evening Prayer has ONLY 1 Advent Hymn and ZERO Ordinary Time hymn leak', () => {
  const w2 = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'public/data/kpv-book/psalter-w2.json'), 'utf8')
  );
  const w2d5Vespers = w2.days['5'].hours.EVENING_PRAYER_2;

  // Verify repaired W2 d5 Psalter Evening Prayer itself has 1 complete 4-stanza hymn & zero broken 'Thánh vịnh đàn ca' section
  assert.equal(
    w2d5Vespers.filter((s: any) => /^Thánh\s+thi/i.test(s.title ?? '')).length,
    1
  );
  assert.equal(
    w2d5Vespers.some((s: any) => /Thánh vịnh đàn ca/i.test(s.title ?? '')),
    false,
    'Broken split hymn section must be merged back into Thánh thi'
  );
  const otHymn = w2d5Vespers.find((s: any) => /^Thánh\s+thi/i.test(s.title ?? ''));
  assert.equal(otHymn.blocks.length, 4, 'Repaired Ordinary Time Friday Evening Hymn has 4 stanzas');
  assert.ok(
    otHymn.blocks[0].lines.includes('Thánh vịnh đàn ca vút thinh không.'),
    'Line 4 restored to Stanza 1 of Ordinary Time Hymn'
  );

  // Compose Friday Week II Advent Evening Prayer (2026-12-11)
  const composed = composeAdventHourWithPsalter({
    psalterSections: w2d5Vespers,
    activeHour: 'EVENING_PRAYER_2',
    dayKey: 'advent_week_2_friday',
    effectiveMonth: 12,
    effectiveDay: 11,
    calendarMonth: 12,
    calendarDay: 11,
  });

  const hymns = composed.filter((s) => isHymnSectionTitle(s.title));
  assert.equal(hymns.length, 1, 'Advent Evening Prayer must contain ONLY 1 Hymn');

  const fullText = composed
    .flatMap((s) => [s.title, ...(s.blocks ?? []).flatMap((b) => b.lines ?? [b.text ?? ''])])
    .join('\n');
  assert.ok(fullText.includes('Bệ rồng khấn nguyện Hóa Công'), 'Advent Evening Hymn must be present');
  assert.ok(
    !fullText.includes('Lạy Chúa Kitô, đám thợ này'),
    'Ordinary Time Friday Evening Hymn must NEVER appear beneath Advent Hymn'
  );
  assert.ok(
    !fullText.includes('Thánh vịnh đàn ca vút thinh không'),
    'Ordinary Time Friday Evening Hymn line must NEVER leak into Advent'
  );
});

test('Rule 1 — Both W2 d5 and W4 d5 Psalter Evening Prayer have clean single 4-stanza hymns', () => {
  for (const week of [1, 2, 3, 4] as const) {
    const data = JSON.parse(
      fs.readFileSync(
        path.resolve(process.cwd(), `public/data/kpv-book/psalter-w${week}.json`),
        'utf8'
      )
    );
    for (let d = 0; d <= 6; d++) {
      for (const [hourKey, secs] of Object.entries<any[]>(data.days[String(d)].hours ?? {})) {
        const hymns = secs.filter((s) => /^Thánh\s+thi/i.test((s.title ?? '').trim()));
        assert.ok(
          hymns.length <= 1,
          `psalter-w${week} d${d} ${hourKey} must have at most 1 Hymn, found ${hymns.length}`
        );
        const misparsed = secs.filter((s) => /^Thánh\s+[Vv]ịnh(?!\s*\d)/i.test((s.title ?? '').trim()));
        assert.equal(
          misparsed.length,
          0,
          `psalter-w${week} d${d} ${hourKey} must have zero misparsed non-numeric Thánh vịnh sections`
        );
      }
    }
  }
});

test('Rule 2 — Hymns NEVER receive Doxology (Sáng Danh) or repeated Antiphon, even if text mentions Thánh vịnh', () => {
  const hymnBlocks: StructuredLiturgyBlock[] = [
    {
      type: 'verse',
      role: 'CHOIR_1',
      stanza: 1,
      lines: [
        'Lúc giờ mười một điểm vừa xong,',
        'Chiều đã nghiêng nghiêng nhạt nắng hồng,',
        'Hãy thả hồn bay miền thanh khí,',
        'Thánh vịnh đàn ca vút thinh không.',
      ],
    },
    {
      type: 'doxology',
      role: 'ALL',
      text: 'Vinh danh Chúa Cha và Chúa Con...',
    },
  ];

  // 1. Direct closure check on a Hymn title
  assert.equal(isPsalmOrCanticleUnitForClosure('Thánh thi', undefined, hymnBlocks), false);
  assert.equal(isPsalmOrCanticleUnitForClosure('Thánh Thi · Giờ Sáu', undefined, hymnBlocks), false);
  assert.equal(
    isPsalmOrCanticleUnitForClosure('Thánh vịnh đàn ca vút thinh không.', undefined, hymnBlocks),
    false,
    'Non-numbered poetic line starting with Thánh vịnh must NOT trigger Psalm Doxology'
  );

  // 2. normalizeDisplayBlocks must keep poetic line "Thánh vịnh đàn ca vút thinh không." inside Stanza 1 (never a red HEADING)
  const normalizedHymn = normalizeDisplayBlocks(hymnBlocks, 'Thánh thi');
  assert.equal(
    normalizedHymn.some((b) => b.type === 'rubric' && b.label === 'HEADING'),
    false,
    'Poetic line starting with "Thánh vịnh" inside a Hymn must NEVER be promoted to a red HEADING rubric'
  );
  assert.deepEqual(normalizedHymn[0].lines, [
    'Lúc giờ mười một điểm vừa xong,',
    'Chiều đã nghiêng nghiêng nhạt nắng hồng,',
    'Hãy thả hồn bay miền thanh khí,',
    'Thánh vịnh đàn ca vút thinh không.',
  ]);

  // 3. enrichPsalmCanticleClosingBlocks must NEVER append Doxology or Antiphon to a Hymn and must strip accidental doxology
  const enriched = enrichPsalmCanticleClosingBlocks(
    normalizedHymn,
    { sectionTitle: 'Thánh thi', lang: 'vi' }
  );
  assert.equal(enriched.some((b) => b.type === 'doxology'), false);
  assert.equal(enriched.some((b) => b.type === 'antiphon'), false);

  // 4. sanitizeHymnBlocks removes both antiphons and doxologies
  const sanitized = sanitizeHymnBlocks([
    { type: 'antiphon', label: 'ĐC:', text: 'Accidental antiphon' },
    ...hymnBlocks,
  ]);
  assert.equal(sanitized.length, 1);
  assert.equal(sanitized[0].type, 'verse');
});

test('Rule 3 — enforceStrictHourSlotUniqueness removes duplicate single-value slots across hours while preserving Office of Readings I/II and Commemorations', () => {
  const duplicateEvening: HourSectionItem[] = [
    {
      id: 'hymn-advent',
      titleByLang: { vi: 'Thánh thi' },
      blocksByLang: {
        vi: [
          { type: 'verse', lines: ['Bệ rồng khấn nguyện Hoá Công,'] },
          { type: 'doxology', text: 'Vinh danh Chúa Cha và Chúa Con...' },
        ],
      },
    },
    {
      id: 'hymn-ot-leak',
      titleByLang: { vi: 'Thánh thi' },
      blocksByLang: { vi: [{ type: 'verse', lines: ['Lạy Chúa Kitô, đám thợ này,'] }] },
    },
    {
      id: 'reading-proper',
      titleByLang: { vi: 'Lời Chúa (Rm 13,11-12)' },
      blocksByLang: { vi: [{ type: 'paragraph', text: 'Đã đến lúc anh em phải thức dậy.' }] },
    },
    {
      id: 'reading-base-dup',
      titleByLang: { vi: 'Lời Chúa (1Cr 2,7-10a)' },
      blocksByLang: { vi: [{ type: 'paragraph', text: 'Bài đọc thừa của ngày thường.' }] },
    },
    {
      id: 'resp-proper',
      titleByLang: { vi: 'Xướng đáp' },
      blocksByLang: { vi: [{ type: 'response', leader: 'Lạy Chúa', people: 'Xin tỏ lòng từ bi.' }] },
    },
    {
      id: 'resp-dup',
      titleByLang: { vi: 'Xướng đáp' },
      blocksByLang: { vi: [{ type: 'response', leader: 'Duplicate', people: 'Duplicate' }] },
    },
    {
      id: 'gc-ant-proper',
      titleByLang: { vi: 'Điệp ca Thánh ca Tin Mừng' },
      blocksByLang: { vi: [{ type: 'antiphon', label: 'ĐC:', text: 'Điệp ca Mùa Vọng.' }] },
    },
    {
      id: 'gc-ant-dup',
      titleByLang: { vi: 'Tc Tin Mừng' },
      blocksByLang: { vi: [{ type: 'antiphon', label: 'ĐC:', text: 'Điệp ca thừa.' }] },
    },
    {
      id: 'collect-proper',
      titleByLang: { vi: 'Lời nguyện' },
      blocksByLang: { vi: [{ type: 'paragraph', text: 'Lời nguyện Mùa Vọng.' }] },
    },
    {
      id: 'collect-dup',
      titleByLang: { vi: 'Lời nguyện' },
      blocksByLang: { vi: [{ type: 'paragraph', text: 'Lời nguyện thừa.' }] },
    },
    {
      id: 'collect-commem',
      titleByLang: { vi: 'Lời nguyện Kính nhớ Chân phước Giulia Nemesia Valle' },
      blocksByLang: { vi: [{ type: 'paragraph', text: 'Lời nguyện Kính nhớ.' }] },
    },
  ];

  const cleanedEvening = enforceStrictHourSlotUniqueness(duplicateEvening, 'EVENING_PRAYER_2');
  assert.deepEqual(
    cleanedEvening.map((s) => s.id),
    [
      'hymn-advent',
      'reading-proper',
      'resp-proper',
      'gc-ant-proper',
      'collect-proper',
      'collect-commem',
    ]
  );
  assert.equal(
    cleanedEvening[0].blocksByLang.vi.some((b) => b.type === 'doxology'),
    false,
    'Accidental doxology stripped from surviving Hymn'
  );

  // Office of Readings must preserve BOTH Reading I & II and Responsory I & II
  const oorSections: HourSectionItem[] = [
    { id: 'oor-hymn-1', titleByLang: { vi: 'Thánh thi' }, blocksByLang: { vi: [{ type: 'verse', lines: ['Hymn 1'] }] } },
    { id: 'oor-hymn-2', titleByLang: { vi: 'Thánh thi' }, blocksByLang: { vi: [{ type: 'verse', lines: ['Hymn 2'] }] } },
    { id: 'oor-r1', titleByLang: { vi: 'Lời Chúa · Bài đọc I' }, blocksByLang: { vi: [{ type: 'paragraph', text: 'R1' }] } },
    { id: 'oor-resp1', titleByLang: { vi: 'Xướng đáp I' }, blocksByLang: { vi: [{ type: 'response', leader: 'A', people: 'B' }] } },
    { id: 'oor-r2', titleByLang: { vi: 'Lời Chúa · Bài đọc II' }, blocksByLang: { vi: [{ type: 'paragraph', text: 'R2' }] } },
    { id: 'oor-resp2', titleByLang: { vi: 'Xướng đáp II' }, blocksByLang: { vi: [{ type: 'response', leader: 'C', people: 'D' }] } },
  ];
  const cleanedOor = enforceStrictHourSlotUniqueness(oorSections, 'OFFICE_OF_READINGS');
  assert.deepEqual(
    cleanedOor.map((s) => s.id),
    ['oor-hymn-1', 'oor-r1', 'oor-resp1', 'oor-r2', 'oor-resp2']
  );
});
