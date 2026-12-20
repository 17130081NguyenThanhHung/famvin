import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { resolveLiturgicalDay } from '../engine/precedence-engine';
import {
  INITIAL_CELEBRATIONS,
  INITIAL_OVERRIDES,
  INITIAL_RANKS,
} from '../data/liturgy-seed';
import {
  ADVENT_MIDDAY_HYMN_STANZAS,
  CHRISTMAS_MIDDAY_HYMN_STANZAS,
  applyMiddaySupplementsToHourItems,
} from '../data/hour-supplements';
import {
  resolveEnglishKpvHourSections,
  resolveVerbatimPdfHourSections,
} from './kpv-book-loader';
import {
  cleanReadingCitationString,
  normalizeReadingTitleAndCitation,
} from './liturgy-block-format';
import { localizeCitation } from './i18n';
import { cleanVietnameseOcrText } from '../services/cms-persistence';
import type { HourSectionItem } from '../types/liturgy';

function installLocalKpvAllFetchMock(): () => void {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const rawUrl = typeof input === 'string' ? input : input.toString();
    const cleaned = rawUrl.replace(/^https?:\/\/[^/]+/, '').split('?')[0];
    if (cleaned.startsWith('/data/kpv-book/') || cleaned.startsWith('/data/kpv-book-en/')) {
      const filePath = path.resolve(process.cwd(), 'public', cleaned.slice(1));
      if (fs.existsSync(filePath)) {
        const content = fs.readFileSync(filePath, 'utf8');
        return new Response(content, {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        });
      }
      return new Response('Not found', { status: 404 });
    }
    return new Response('Not found', { status: 404 });
  }) as typeof fetch;

  return () => {
    globalThis.fetch = originalFetch;
  };
}

function collectText(sections: HourSectionItem[], lang: 'vi' | 'en'): string {
  return sections
    .flatMap((s) =>
      (s.blocksByLang?.[lang] ?? []).flatMap((b) => [
        b.text ?? '',
        b.leader ?? '',
        b.people ?? '',
        ...(b.lines ?? []),
      ])
    )
    .join('\n');
}

test('QA Fix 1: 2026-12-25 Christmas Midday uses standard KPV Midday Hymns and NEVER Advent Hymn', async () => {
  const restore = installLocalKpvAllFetchMock();
  try {
    const christmasDay = resolveLiturgicalDay({
      instant: new Date('2026-12-25T12:00:00+07:00'),
      ianaTimezone: 'Asia/Ho_Chi_Minh',
      branchCode: 'CM',
      celebrations: INITIAL_CELEBRATIONS,
      branchOverrides: INITIAL_OVERRIDES,
      ranks: INITIAL_RANKS,
      languageCode: 'vi',
    });
    assert.equal(christmasDay.season, 'CHRISTMAS');

    const expectedByHour = {
      MIDDAY_TERCE: 'Lúc này đây, lạy Thần Linh cực thánh,',
      MIDDAY_SEXT: 'Ngày tới lúc thật huy hoàng rực rỡ,',
      MIDDAY_NONE: 'Lạy Thiên Chúa, Đấng thường hằng bất biến,',
    } as const;

    for (const hour of ['MIDDAY_TERCE', 'MIDDAY_SEXT', 'MIDDAY_NONE'] as const) {
      const resolved = await resolveVerbatimPdfHourSections({
        resolvedDay: christmasDay,
        activeHour: hour,
        isSeasonalOption: true,
      });
      assert.ok(resolved && resolved.sections.length > 0);
      const supplemented = applyMiddaySupplementsToHourItems(
        resolved.sections,
        hour,
        christmasDay.season,
        '2026-12-25'
      );
      const hymnSec = supplemented.find((s) => /^thánh thi/i.test(s.titleByLang?.vi ?? ''));
      assert.ok(hymnSec, `Christmas ${hour} must have a Thánh thi section`);
      const text = collectText([hymnSec], 'vi');
      assert.ok(
        text.includes(expectedByHour[hour]),
        `Christmas ${hour} must use standard KPV Midday Hymn "${expectedByHour[hour]}"`
      );
      assert.equal(
        text.includes(ADVENT_MIDDAY_HYMN_STANZAS[0][0]),
        false,
        `Christmas ${hour} must NEVER display Advent Midday Hymn`
      );
      assert.equal(
        text.includes(CHRISTMAS_MIDDAY_HYMN_STANZAS[0][0]),
        false,
        `Christmas ${hour} must NEVER display non-KPV "Đông đoài nam bắc" hymn`
      );
    }
  } finally {
    restore();
  }
});

test('QA Fix 2: 09-27 St. Vincent de Paul DIOCESAN vs CM EN assembly is complete and never leaks Vietnamese CM & DC badge', async () => {
  const restore = installLocalKpvAllFetchMock();
  try {
    // 2026-09-27 is Sunday (26th Sunday in Ordinary Time) in DIOCESAN, Solemnity of St. Vincent in CM
    const diocesan2026 = resolveLiturgicalDay({
      instant: new Date('2026-09-27T07:00:00+07:00'),
      ianaTimezone: 'Asia/Ho_Chi_Minh',
      branchCode: 'DIOCESAN',
      celebrations: INITIAL_CELEBRATIONS,
      branchOverrides: INITIAL_OVERRIDES,
      ranks: INITIAL_RANKS,
      languageCode: 'en',
    });
    assert.equal(diocesan2026.primaryCelebration.slug, 'seasonal-default');

    const diocesanEn2026 = await resolveEnglishKpvHourSections({
      resolvedDay: diocesan2026,
      activeHour: 'MORNING_PRAYER',
      displayedSlug: diocesan2026.primaryCelebration.slug,
      displayedTitle: diocesan2026.primaryCelebration.title,
      displayedRankCode: diocesan2026.primaryCelebration.rankCode,
      isSeasonalOption: true,
    });
    assert.ok(diocesanEn2026 && diocesanEn2026.sections.length >= 9);
    assert.match(diocesanEn2026.sourceLabel, /Week 26 in Ordinary Time/i);

    // 2026-09-27 in CM is Solemnity of St. Vincent de Paul -> full English Morning Prayer (>= 10 sections)
    const cm2026 = resolveLiturgicalDay({
      instant: new Date('2026-09-27T07:00:00+07:00'),
      ianaTimezone: 'Asia/Ho_Chi_Minh',
      branchCode: 'CM',
      celebrations: INITIAL_CELEBRATIONS,
      branchOverrides: INITIAL_OVERRIDES,
      ranks: INITIAL_RANKS,
      languageCode: 'en',
    });
    assert.equal(cm2026.primaryCelebration.slug, 'st-vincent-de-paul');

    const cmEn2026 = await resolveEnglishKpvHourSections({
      resolvedDay: cm2026,
      activeHour: 'MORNING_PRAYER',
      displayedSlug: cm2026.primaryCelebration.slug,
      displayedTitle: cm2026.primaryCelebration.title,
      displayedRankCode: cm2026.primaryCelebration.rankCode,
      isSeasonalOption: false,
    });
    assert.ok(cmEn2026 && cmEn2026.sections.length >= 10, 'CM 09-27 EN Morning Prayer must be complete');
    const cmTitles = cmEn2026.sections.map((s) => s.titleByLang?.en ?? '');
    assert.ok(cmTitles.some((t) => /^Invitatory/i.test(t)), 'Must include Invitatory');
    assert.ok(cmTitles.some((t) => /^Hymn/i.test(t)), 'Must include Hymn');
    assert.ok(cmTitles.some((t) => /Psalm 63/i.test(t)), 'Must hydrate Sunday Week I psalms');
    assert.ok(cmTitles.some((t) => /^Short Reading/i.test(t)), 'Must include Short Reading');
    assert.ok(cmTitles.some((t) => /^Responsory/i.test(t)), 'Must include Responsory');
    assert.ok(cmTitles.some((t) => /Benedictus/i.test(t)), 'Must include Benedictus');
    assert.ok(cmTitles.some((t) => /^Intercessions/i.test(t)), 'Must include Intercessions');
    assert.ok(cmTitles.some((t) => /^Concluding Prayer/i.test(t)), 'Must include Concluding Prayer');

    const cmText = collectText(cmEn2026.sections, 'en');
    assert.match(cmText, /Saint Vincent de Paul/i);
    assert.equal(cmText.includes('Kinh Riêng Tu Hội'), false);

    // Citation badge localization
    assert.equal(localizeCitation('Kinh Riêng Tu Hội CM & DC', 'en'), 'CM & DC Proper Office');
    assert.equal(localizeCitation('Kinh Riêng Tu Hội CM & DC', 'vi'), 'Kinh Riêng Tu Hội CM & DC');
  } finally {
    restore();
  }
});

test('QA Fix 3: 08-15 Assumption EN hours hydrate Common/Sunday W1 psalms and enrich Intercessions', async () => {
  const restore = installLocalKpvAllFetchMock();
  try {
    const aug15 = resolveLiturgicalDay({
      instant: new Date('2026-08-15T07:00:00+07:00'),
      ianaTimezone: 'Asia/Ho_Chi_Minh',
      branchCode: 'CM',
      celebrations: INITIAL_CELEBRATIONS,
      branchOverrides: INITIAL_OVERRIDES,
      ranks: INITIAL_RANKS,
      languageCode: 'en',
    });

    for (const hour of ['MORNING_PRAYER', 'EVENING_PRAYER_1', 'EVENING_PRAYER_2'] as const) {
      const res = await resolveEnglishKpvHourSections({
        resolvedDay: aug15,
        activeHour: hour,
        displayedSlug: 'assumption',
        displayedTitle: 'The Assumption of the Blessed Virgin Mary',
        displayedRankCode: 'SOLEMNITY_GENERAL',
        isSeasonalOption: false,
        sourceMonth: 8,
        sourceDay: 15,
      });
      assert.ok(res && res.sections.length >= 9, `08-15 ${hour} must be complete`);
      const titles = res.sections.map((s) => s.titleByLang?.en ?? '');
      const psalmBodies = res.sections.filter(
        (s) =>
          /^(?:Psalmody|Psalm\s+\d+|Canticle\s*[–—\-])/i.test(s.titleByLang?.en ?? '') &&
          (s.blocksByLang?.en ?? []).some((b) => b.type === 'verse')
      );
      assert.ok(psalmBodies.length >= 3, `08-15 ${hour} must hydrate 3 full psalm/canticle bodies`);
      assert.ok(
        titles.some((t) => /^Intercessions/i.test(t)),
        `08-15 ${hour} must include enriched Intercessions`
      );
      const hymnSec = res.sections.find((s) => /^Hymn/i.test(s.titleByLang?.en ?? ''));
      assert.ok(
        hymnSec && (hymnSec.blocksByLang?.en ?? []).some((b) => b.type === 'verse'),
        `08-15 ${hour} must have a real Hymn with verses (not a stub rubric)`
      );
    }

    // 08-15 Midday Sext must hydrate real psalm verses instead of 1-line "Antiphon on Psalms:" pseudo-verse
    const aug15Sext = await resolveEnglishKpvHourSections({
      resolvedDay: aug15,
      activeHour: 'MIDDAY_SEXT',
      displayedSlug: 'assumption',
      displayedTitle: 'The Assumption of the Blessed Virgin Mary',
      displayedRankCode: 'SOLEMNITY_GENERAL',
      isSeasonalOption: false,
      sourceMonth: 8,
      sourceDay: 15,
    });
    assert.ok(aug15Sext && aug15Sext.sections.length >= 6);
    const middayPsalms = aug15Sext.sections.filter(
      (s) =>
        /^(?:Psalmody|Psalm\s+\d+)/i.test(s.titleByLang?.en ?? '') &&
        (s.blocksByLang?.en ?? []).filter((b) => b.type === 'verse').length >= 2
    );
    assert.ok(middayPsalms.length >= 3, '08-15 Midday Sext must hydrate 3 full psalm bodies');
  } finally {
    restore();
  }
});

test('QA Fix 4: VI Ordinary Time Sunday sanitizes 1-10 page-range stub, appends Midday Dismissal, and strips Solemnity PDF footer artifacts', async () => {
  const restore = installLocalKpvAllFetchMock();
  try {
    // 2026-07-19 = 16th Sunday in Ordinary Time (Week IV Psalter)
    const sunW4 = resolveLiturgicalDay({
      instant: new Date('2026-07-19T07:00:00+07:00'),
      ianaTimezone: 'Asia/Ho_Chi_Minh',
      branchCode: 'DIOCESAN',
      celebrations: INITIAL_CELEBRATIONS,
      branchOverrides: INITIAL_OVERRIDES,
      ranks: INITIAL_RANKS,
      languageCode: 'vi',
    });

    const mpVi = await resolveVerbatimPdfHourSections({
      resolvedDay: sunW4,
      activeHour: 'MORNING_PRAYER',
      isSeasonalOption: true,
    });
    assert.ok(mpVi && mpVi.sections.length > 0);
    const mpText = collectText(mpVi.sections, 'vi');
    assert.equal(mpText.includes('1-10 11-20'), false, 'Must sanitize raw 1-10 11-20 page-range stub');
    assert.match(mpText, /Đọc (?:Điệp ca Thánh ca Tin Mừng|Lời nguyện) theo Chúa Nhật Thường Niên/i);

    // 2026-07-19 Midday Sext must include Kết thúc dismissal after applyMiddaySupplementsToHourItems
    const sextVi = await resolveVerbatimPdfHourSections({
      resolvedDay: sunW4,
      activeHour: 'MIDDAY_SEXT',
      isSeasonalOption: true,
    });
    assert.ok(sextVi && sextVi.sections.length > 0);
    const supplementedSext = applyMiddaySupplementsToHourItems(
      sextVi.sections,
      'MIDDAY_SEXT',
      sunW4.season
    );
    const dismissal = supplementedSext.find((s) => /^Kết thúc/i.test(s.titleByLang?.vi ?? ''));
    assert.ok(dismissal, 'VI W4 Sunday Midday Sext must include Kết thúc dismissal');
    assert.match(collectText([dismissal], 'vi'), /chúc tụng Chúa/i);

    // Christ the King EP2 must strip trailing "Phần Chung Phần Chung" without damaging the prayer
    const christKingDay = resolveLiturgicalDay({
      instant: new Date('2026-11-22T17:00:00+07:00'),
      ianaTimezone: 'Asia/Ho_Chi_Minh',
      branchCode: 'DIOCESAN',
      celebrations: INITIAL_CELEBRATIONS,
      branchOverrides: INITIAL_OVERRIDES,
      ranks: INITIAL_RANKS,
      languageCode: 'vi',
    });
    const ckEp2 = await resolveVerbatimPdfHourSections({
      resolvedDay: christKingDay,
      activeHour: 'EVENING_PRAYER_2',
      displayedSlug: 'christ-the-king',
      displayedTitle: 'Chúa Giêsu Kitô Vua Vũ Trụ',
      displayedRankCode: 'SOLEMNITY_LORD',
      isSeasonalOption: false,
    });
    assert.ok(ckEp2 && ckEp2.sections.length > 0);
    const ckText = collectText(ckEp2.sections, 'vi');
    assert.equal(ckText.includes('Phần Chung Phần Chung'), false, 'Must strip Phần Chung Phần Chung footer');
    assert.match(ckText, /Lạy Thiên Chúa toàn năng hằng hữu/);

    // Corpus Christi EP2 must strip "Thánh Tâm Chúa Giêsu Thánh Tâm Chúa Giêsu K Trưa KChiều II"
    const corpusDay = resolveLiturgicalDay({
      instant: new Date('2026-06-07T17:00:00+07:00'),
      ianaTimezone: 'Asia/Ho_Chi_Minh',
      branchCode: 'DIOCESAN',
      celebrations: INITIAL_CELEBRATIONS,
      branchOverrides: INITIAL_OVERRIDES,
      ranks: INITIAL_RANKS,
      languageCode: 'vi',
    });
    const ccEp2 = await resolveVerbatimPdfHourSections({
      resolvedDay: corpusDay,
      activeHour: 'EVENING_PRAYER_2',
      displayedSlug: 'corpus-christi',
      displayedTitle: 'Mình và Máu Thánh Chúa Kitô',
      displayedRankCode: 'SOLEMNITY_LORD',
      isSeasonalOption: false,
    });
    assert.ok(ccEp2 && ccEp2.sections.length > 0);
    const ccText = collectText(ccEp2.sections, 'vi');
    assert.equal(ccText.includes('Thánh Tâm Chúa Giêsu Thánh Tâm Chúa Giêsu'), false);
    assert.match(ccText, /bí tích Mình và Máu Thánh Chúa/);
  } finally {
    restore();
  }
});

test('QA Fix 5: EN numbered scripture citations preserve leading book numbers and OCR sanitizer fixes Seton prayer spacing', () => {
  assert.equal(cleanReadingCitationString('1 Thessalonians 3:12-13'), '1 Thessalonians 3:12-13');
  assert.equal(cleanReadingCitationString('1 Corinthians 15:22-23'), '1 Corinthians 15:22-23');
  assert.equal(cleanReadingCitationString('1 Peter 5:1-4'), '1 Peter 5:1-4');
  assert.equal(cleanReadingCitationString('2 Timothy 1:9'), '2 Timothy 1:9');
  assert.equal(cleanReadingCitationString('1 John 4:16'), '1 John 4:16');
  // PDF artifact "1 Rm 5,12-21" still strips stray "1"
  assert.equal(cleanReadingCitationString('1 Rm 5,12-21'), 'Rm 5,12-21');

  const norm = normalizeReadingTitleAndCitation(
    'Short Reading (1 Thessalonians 3:12-13)',
    undefined
  );
  assert.equal(norm.title, 'Short Reading');
  assert.equal(norm.citation, '1 Thessalonians 3:12-13');

  // Seton closing prayer OCR spacing inside plain text and rich HTML
  assert.equal(
    cleanVietnameseOcrText('<p>Noi g ươ ng thánh nữ, xin cho m ỗ i ng ườ i biết yêu mến Chúa.</p>'),
    '<p>Noi gương thánh nữ, xin cho mỗi người biết yêu mến Chúa.</p>'
  );
});
