import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { resolveLiturgicalDay } from './precedence-engine';
import {
  INITIAL_CELEBRATIONS,
  INITIAL_OVERRIDES,
  INITIAL_RANKS,
} from '../data/liturgy-seed';
import {
  resolveComplineDayKey,
  resolveVerbatimPdfHourSections,
} from '../lib/kpv-book-loader';
import {
  areBilingualBlocksIdentical,
  getBilingualUnavailableNotice,
  getStandardBilingualBlocks,
  localizeLiturgySectionTitle,
} from '../lib/liturgy-localization';
import {
  getBranchDisplayName,
  getHourLabel,
  uiLabel,
} from '../lib/i18n';
import { mergeUiTranslationsWithBrandMigration } from '../lib/brand-title';
import {
  cleanVietnameseOcrText,
  normalizePublicAssetUrl,
} from '../services/cms-persistence';
import {
  resolveLectionaryEntryFromDataset,
  type LectionaryDataset,
} from '../lib/lectionary-loader';

function withPublicJsonFetch<T>(fn: () => Promise<T>): Promise<T> {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input: string | URL | Request) => {
    const rawUrl = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
    const rel = rawUrl.replace(/^\/+/, '');
    const full = path.join(process.cwd(), 'public', rel);
    const body = readFileSync(full, 'utf8');
    return {
      ok: true,
      status: 200,
      json: async () => JSON.parse(body),
      text: async () => body,
    } as unknown as Response;
  }) as typeof fetch;

  return fn().finally(() => {
    globalThis.fetch = originalFetch;
  });
}

function resolveDay(dateISO: string, time = '21:00:00', branchCode = 'CM') {
  return resolveLiturgicalDay({
    instant: new Date(`${dateISO}T${time}+07:00`),
    ianaTimezone: 'Asia/Ho_Chi_Minh',
    branchCode,
    languageCode: 'vi',
    celebrations: INITIAL_CELEBRATIONS,
    branchOverrides: INITIAL_OVERRIDES,
    ranks: INITIAL_RANKS,
  });
}

function flattenSectionsText(sections: Array<{ titleByLang?: Record<string, string>; citation?: string; blocksByLang?: Record<string, Array<{ text?: string; lines?: string[]; leader?: string; people?: string }>> }>): string {
  return sections
    .map((s) => {
      const blocks = s.blocksByLang?.vi ?? [];
      const bText = blocks
        .map((b) => [b.text ?? '', b.leader ?? '', b.people ?? '', ...(b.lines ?? [])].join(' '))
        .join(' ');
      return `${s.titleByLang?.vi ?? ''} ${s.citation ?? ''} ${bText}`;
    })
    .join('\n');
}

test('GILH Compline rules: Solemnities use Sunday Compline (Tv 90, Kh 22,4-5) and Eves use Saturday Eve Compline (Tv 4, Tv 133, Đnl 6,4-7)', async () => {
  await withPublicJsonFetch(async () => {
    // 1. 2026-12-24 (Thursday, Eve of Christmas Solemnity) -> Saturday Evening Compline ('6')
    const dec24 = resolveDay('2026-12-24', '21:30:00', 'CM');
    assert.equal(resolveComplineDayKey(dec24, 4), '6');
    const dec24Night = await resolveVerbatimPdfHourSections({
      resolvedDay: dec24,
      activeHour: 'NIGHT_PRAYER',
    });
    assert.ok(dec24Night);
    const dec24Text = flattenSectionsText(dec24Night.sections);
    assert.match(dec24Text, /Tv 4\b/i, '2026-12-24 Night Prayer must include Tv 4');
    assert.match(dec24Text, /Tv 133/i, '2026-12-24 Night Prayer must include Tv 133 (134)');
    assert.match(dec24Text, /Đnl 6,4-7/i, '2026-12-24 Night Prayer must include Đnl 6,4-7');

    // 2. 2026-12-25 (Friday, Nativity Solemnity) -> Sunday Compline ('0'), NOT Friday (Tv 87, Gr 14,9)
    const dec25 = resolveDay('2026-12-25', '21:30:00', 'CM');
    assert.equal(resolveComplineDayKey(dec25, 5), '0');
    const dec25Night = await resolveVerbatimPdfHourSections({
      resolvedDay: dec25,
      activeHour: 'NIGHT_PRAYER',
    });
    assert.ok(dec25Night);
    const dec25Text = flattenSectionsText(dec25Night.sections);
    assert.match(dec25Text, /Tv 90/i, '2026-12-25 Night Prayer must use Sunday Compline Tv 90 (91)');
    assert.match(dec25Text, /Kh 22,4-5/i, '2026-12-25 Night Prayer must use Sunday Compline Kh 22,4-5');
    assert.doesNotMatch(dec25Text, /Tv 87/i, '2026-12-25 Night Prayer must NOT use Friday Tv 87');

    // 3. 2026-12-31 (Thursday, Eve of Mary Mother of God Solemnity) -> Saturday Evening Compline ('6')
    const dec31 = resolveDay('2026-12-31', '21:30:00', 'CM');
    assert.equal(resolveComplineDayKey(dec31, 4), '6');
    const dec31Night = await resolveVerbatimPdfHourSections({
      resolvedDay: dec31,
      activeHour: 'NIGHT_PRAYER',
    });
    assert.ok(dec31Night);
    const dec31Text = flattenSectionsText(dec31Night.sections);
    assert.match(dec31Text, /Tv 4\b/i);
    assert.match(dec31Text, /Tv 133/i);
    assert.match(dec31Text, /Đnl 6,4-7/i);

    // 4. 2027-01-01 (Friday, Mary Mother of God Solemnity) -> Sunday Compline ('0')
    const jan1 = resolveDay('2027-01-01', '21:30:00', 'CM');
    assert.equal(resolveComplineDayKey(jan1, 5), '0');
    const jan1Night = await resolveVerbatimPdfHourSections({
      resolvedDay: jan1,
      activeHour: 'NIGHT_PRAYER',
    });
    assert.ok(jan1Night);
    const jan1Text = flattenSectionsText(jan1Night.sections);
    assert.match(jan1Text, /Tv 90/i);
    assert.match(jan1Text, /Kh 22,4-5/i);
    assert.doesNotMatch(jan1Text, /Tv 87/i);

    // 5. 2026-03-19 (Thursday, St. Joseph Solemnity) -> Sunday Compline ('0')
    const mar19 = resolveDay('2026-03-19', '21:30:00', 'CM');
    assert.equal(resolveComplineDayKey(mar19, 4), '0');

    // 6. 2026-09-26 & 2026-09-27 (St. Vincent de Paul Solemnity in CM)
    const sep26Cm = resolveDay('2026-09-26', '21:30:00', 'CM');
    assert.equal(resolveComplineDayKey(sep26Cm, 6), '6');
    const sep27Cm = resolveDay('2026-09-27', '21:30:00', 'CM');
    assert.equal(resolveComplineDayKey(sep27Cm, 0), '0');

    // 7. Regular Friday (2026-12-18) -> exact Friday Compline ('5': Tv 87, Gr 14,9)
    const dec18 = resolveDay('2026-12-18', '21:30:00', 'CM');
    assert.equal(resolveComplineDayKey(dec18, 5), '5');
    const dec18Night = await resolveVerbatimPdfHourSections({
      resolvedDay: dec18,
      activeHour: 'NIGHT_PRAYER',
    });
    assert.ok(dec18Night);
    const dec18Text = flattenSectionsText(dec18Night.sections);
    assert.match(dec18Text, /Tv 87/i);
    assert.match(dec18Text, /Gr 14,9/i);
  });
});

test('kpv.vn accuracy: Dec 25 Sext Collect + no stray Giờ Ba, Dt 1,1-2, Tv 109 (110), 1-5.7, Dec 20 Tc Đn 3,52-57, Jan 1 Octave Day, Dec 19 DIOCESAN First Vespers', async () => {
  await withPublicJsonFetch(async () => {
    const dec25 = resolveDay('2026-12-25', '12:00:00', 'CM');

    // Dec 25 MIDDAY_SEXT
    const dec25Sext = await resolveVerbatimPdfHourSections({
      resolvedDay: dec25,
      activeHour: 'MIDDAY_SEXT',
    });
    assert.ok(dec25Sext);
    const sextText = flattenSectionsText(dec25Sext.sections);
    assert.match(sextText, /sáng tạo con người cách kỳ diệu/i, 'Dec 25 Sext must use Christmas Sext/Evening Collect');
    const hasStrayGioBaBlock = dec25Sext.sections.some((sec) =>
      (sec.blocksByLang?.vi ?? []).some((b) => (b.text ?? '').trim() === 'Giờ Ba')
    );
    assert.equal(hasStrayGioBaBlock, false, 'Dec 25 Sext must not contain stray "Giờ Ba" block');

    // Dec 25 MORNING_PRAYER citation Dt 1,1-2
    const dec25Mp = await resolveVerbatimPdfHourSections({
      resolvedDay: dec25,
      activeHour: 'MORNING_PRAYER',
    });
    assert.ok(dec25Mp);
    const mpText = flattenSectionsText(dec25Mp.sections);
    assert.match(mpText, /Dt 1,1-2/);
    assert.doesNotMatch(mpText, /Dt 1,12\b/);

    // Dec 25 EVENING_PRAYER_2 psalm citation Tv 109 (110), 1-5.7
    const dec25Ep2 = await resolveVerbatimPdfHourSections({
      resolvedDay: dec25,
      activeHour: 'EVENING_PRAYER_2',
    });
    assert.ok(dec25Ep2);
    const ep2Text = flattenSectionsText(dec25Ep2.sections);
    assert.match(ep2Text, /Tv 109 \(110\), 1-5\.7/);
    assert.doesNotMatch(ep2Text, /Tv 109, 15\.7/);

    // Dec 20 (4th Sunday of Advent) MORNING_PRAYER: Tc Đn 3,52-57 (Daniel, not Deuteronomy)
    const dec20 = resolveDay('2026-12-20', '08:00:00', 'CM');
    const dec20Mp = await resolveVerbatimPdfHourSections({
      resolvedDay: dec20,
      activeHour: 'MORNING_PRAYER',
    });
    assert.ok(dec20Mp);
    const dec20Text = flattenSectionsText(dec20Mp.sections);
    assert.match(dec20Text, /Tc Đn 3,52-57/);
    assert.doesNotMatch(dec20Text, /Tc Đnl 3,52-57/);

    // Jan 1, 2027: Octave Day of Christmas, NOT "Thứ Sáu Tuần II Mùa Giáng Sinh"
    const jan1 = resolveDay('2027-01-01', '09:00:00', 'CM');
    assert.equal(jan1.seasonalContextTitle, 'Ngày Bát Nhật Giáng Sinh');
    assert.doesNotMatch(jan1.seasonalContextTitle, /Tuần II Mùa Giáng Sinh/i);

    // Dec 19, 2026 DIOCESAN & CM: unified First Vespers label "Kinh Chiều I"
    for (const branch of ['CM', 'DIOCESAN']) {
      const dec19Eve = resolveDay('2026-12-19', '17:00:00', branch);
      assert.equal(dec19Eve.hasFirstVespersEve, true);
      assert.equal(dec19Eve.isFirstVespersActive, true);
      assert.equal(dec19Eve.activeHour, 'EVENING_PRAYER_1');
      assert.equal(getHourLabel('EVENING_PRAYER_1', 'vi'), 'Kinh Chiều I');
      const ep1 = await resolveVerbatimPdfHourSections({
        resolvedDay: dec19Eve,
        activeHour: 'EVENING_PRAYER_1',
      });
      assert.ok(ep1);
      assert.match(ep1.sourceLabel, /Kinh Chiều I/);
    }
  });
});

test('Bilingual non-duplication, English liturgical headings, footer subtitle, and Prayers heading accuracy', () => {
  assert.equal(localizeLiturgySectionTitle('Giáo đầu', 'en'), 'Introduction');
  assert.equal(localizeLiturgySectionTitle('Thánh thi', 'en'), 'Hymn');
  assert.equal(localizeLiturgySectionTitle('Lời Chúa (Dt 1,1-2)', 'en'), 'Short Reading (Dt 1,1-2)');
  assert.equal(localizeLiturgySectionTitle('Xướng đáp', 'en'), 'Responsory');
  assert.equal(localizeLiturgySectionTitle('Tc Tin Mừng', 'en'), 'Gospel Canticle Antiphon');
  assert.equal(localizeLiturgySectionTitle('Lời cầu', 'en'), 'Intercessions');
  assert.equal(localizeLiturgySectionTitle('Lời nguyện', 'en'), 'Concluding Prayer');

  // Invariant intro produces real English; proper psalm returns null (never duplicating Vietnamese)
  const enIntro = getStandardBilingualBlocks('Giáo đầu', 'en', [
    { type: 'response', leader: 'Lạy Chúa, xin mở miệng con', people: 'cho con cất tiếng ngợi khen Ngài.' },
  ]);
  assert.ok(enIntro && enIntro.length > 0);
  assert.match(enIntro[0].leader ?? '', /Lord, open my lips/i);

  const enProperPsalm = getStandardBilingualBlocks('Tv 62 (63), 2-9', 'en', [
    { type: 'paragraph', text: 'Lạy Thiên Chúa, Ngài là Chúa con thờ.' },
  ]);
  assert.equal(enProperPsalm, null);

  assert.equal(
    areBilingualBlocksIdentical(
      [{ type: 'paragraph', text: 'Lạy Thiên Chúa, Ngài là Chúa con thờ.' }],
      [{ type: 'paragraph', text: 'Lạy Thiên Chúa, Ngài là Chúa con thờ.' }]
    ),
    true
  );
  assert.match(getBilingualUnavailableNotice('en', 'vi'), /not yet available/i);

  // Footer & Prayers labels
  assert.equal(uiLabel('en', 'footerSubtitle'), 'Vincentian Communications');
  assert.equal(uiLabel('vi', 'footerSubtitle'), 'Ban Truyền Thông Gia Đình Vinh Sơn');
  assert.doesNotMatch(uiLabel('vi', 'prayersHeading'), /Cửu Nhật/i);
  assert.doesNotMatch(uiLabel('en', 'prayersHeading'), /Novena/i);

  // Brand migration guards stale Firestore overrides
  const migrated = mergeUiTranslationsWithBrandMigration(
    {
      vi: { brandTitle: 'Phụng Vụ Vinh Sơn', footerSubtitle: 'Ban Truyền Thông Gia Đình Vinh Sơn' },
      en: { brandTitle: 'Vincentian Liturgy', footerSubtitle: 'Vincentian Communications' },
    },
    {
      vi: {
        footerSubtitle: 'Vinh Son Communications Department',
        'hour.EVENING_PRAYER_1': 'Kinh Chiều',
        prayersHeading: 'Kinh Hằng Ngày, Tuần Cửu Nhật Ảnh Phép Lạ & Nghi Thức Cộng Đoàn',
      },
      en: {
        footerSubtitle:
          'Copyright © Vinh Son Communications Department · Vietnam. All rights reserved.',
        'hour.EVENING_PRAYER_1': 'Evening Prayer',
      },
    }
  );
  assert.equal(migrated.en.footerSubtitle, 'Vincentian Communications');
  assert.equal(migrated.vi.footerSubtitle, 'Ban Truyền Thông Gia Đình Vinh Sơn');
  assert.equal(migrated.vi['hour.EVENING_PRAYER_1'], undefined);
  assert.equal(migrated.en['hour.EVENING_PRAYER_1'], undefined);
  assert.equal(migrated.vi.prayersHeading, undefined);
});

test('Heritage branch display names, OCR sanitizer, public image normalization, and cleaned missal.json', () => {
  assert.equal(getBranchDisplayName('OTHER_VINCENTIAN', 'vi'), 'Các nhánh Vinh Sơn khác');
  assert.equal(getBranchDisplayName('OTHER_VINCENTIAN', 'en'), 'Other Vincentian Branches');
  assert.equal(getBranchDisplayName('VINCENTIAN_FAMILY', 'vi'), 'Gia đình Vinh Sơn');
  assert.equal(getBranchDisplayName('CM', 'vi', { shortCode: true }), 'CM');

  assert.equal(
    cleanVietnameseOcrText('Noi g ươ ng thánh nữ, sống yêu th ươ ng và phục vụ chúng ta,và cầu nguyện.'),
    'Noi gương thánh nữ, sống yêu thương và phục vụ chúng ta, và cầu nguyện.'
  );
  assert.equal(
    cleanVietnameseOcrText(
      'Vào ngày L ễ Hi ệ n Xu ố ng, trong lúc ch ầ u Thánh Th ể hay khi đang c ầ u nguy ệ n trong nhà th ờ, tâm hồn tôi bỗng sáng ra.'
    ),
    'Vào ngày Lễ Hiện Xuống, trong lúc chầu Thánh Thể hay khi đang cầu nguyện trong nhà thờ, tâm hồn tôi bỗng sáng ra.'
  );
  // Ensure legitimate Vietnamese phrases are never altered
  assert.equal(
    cleanVietnameseOcrText('Chị ấy đi ở nhà thờ cùng người ấy trong ngày lễ.'),
    'Chị ấy đi ở nhà thờ cùng người ấy trong ngày lễ.'
  );
  assert.equal(
    normalizePublicAssetUrl('/src/assets/images/st_vincent_heritage_1795740438995.jpg'),
    '/images/st_vincent_heritage_1795740438995.jpg'
  );

  // Verify cleaned missal.json
  const missalRaw = readFileSync(
    path.join(process.cwd(), 'public/data/vincentian-missal/missal.json'),
    'utf8'
  );
  assert.doesNotMatch(missalRaw, /chúng ta,và/);
  assert.doesNotMatch(missalRaw, /của Thiên Chúa chúng ta Người sai tôi đi yên ủi/);
  assert.match(missalRaw, /của Thiên Chúa chúng ta\. Người sai tôi đi yên ủi/);
  const missal = JSON.parse(missalRaw);
  const sep27 = missal.feasts.find((f: { id: string }) => f.id === 'vm-09-27');
  assert.ok(sep27);
  const collect = sep27.massParts.find((p: { partType: string }) => p.partType === 'COLLECT');
  assert.ok(collect);
  assert.match(collect.paragraphs[0], /thánh Vinh Sơn Phaolô mọi đức tính/);
});

test('Lectionary-ready architecture resolves all 6 canonical Mass parts for Sunday Cycle A/B/C and Weekday Cycle I/II', () => {
  const sampleSundayPack: LectionaryDataset = {
    packId: 'sunday-b',
    schemaVersion: '1.0.0',
    cycle: 'B',
    language: 'vi',
    sourceAttribution: 'Sách Bài Đọc Thánh Lễ (Năm B)',
    entries: {
      'ADVENT-W4-SUN-B': {
        title: 'Chúa Nhật IV Mùa Vọng (Năm B)',
        sundayCycle: 'B',
        parts: {
          ENTRANCE_ANTIPHON: { citation: 'Is 45,8', paragraphs: ['Trời cao hãy đổ sương xuống...'] },
          FIRST_READING: { citation: '2 Sm 7,1-5.8b-12.14a.16', paragraphs: ['Khi vua Đa-vít đã an cư lạc nghiệp...'] },
          RESPONSORIAL_PSALM: { citation: 'Tv 88', psalmResponse: 'Tình thương Chúa, đời đời con ca tụng.', paragraphs: ['Tình thương Chúa, đời đời con ca tụng...'] },
          SECOND_READING: { citation: 'Rm 16,25-27', paragraphs: ['Chúc tụng Thiên Chúa, Đấng có quyền năng...'] },
          GOSPEL_ACCLAMATION: { citation: 'Lc 1,38', acclamationVerse: 'Này tôi là tôi tớ Chúa...', paragraphs: ['Ha-lê-lui-a.'] },
          GOSPEL: { citation: 'Lc 1,26-38', paragraphs: ['Khi ấy, sứ thần Gáp-ri-en được Thiên Chúa sai đến...'] },
          COMMUNION_ANTIPHON: { citation: 'Is 7,14', paragraphs: ['Này đây Trinh Nữ sẽ thụ thai và sinh hạ một con trai...'] },
        },
      },
    },
  };

  const resolvedSunday = resolveLectionaryEntryFromDataset(sampleSundayPack, {
    dateISO: '2026-12-20',
    season: 'ADVENT',
    seasonWeek: 4,
    dayOfWeek: 0,
    sundayCycle: 'B',
    weekdayCycle: 'ODD',
    includeSecondReading: true,
  });

  assert.ok(resolvedSunday);
  assert.deepEqual(
    resolvedSunday.readings.map((r) => r.partType),
    [
      'ENTRANCE_ANTIPHON',
      'FIRST_READING',
      'RESPONSORIAL_PSALM',
      'SECOND_READING',
      'GOSPEL_ACCLAMATION',
      'GOSPEL',
      'COMMUNION_ANTIPHON',
    ]
  );

  // Weekday Cycle I pack (6 parts, no Second Reading)
  const sampleWeekdayPack: LectionaryDataset = {
    packId: 'weekday-1',
    schemaVersion: '1.0.0',
    cycle: 'I',
    language: 'vi',
    entries: {
      'ORDINARY-W10-D2-I': {
        title: 'Thứ Ba Tuần X Thường Niên (Năm Lẻ)',
        weekdayCycle: 'I',
        parts: {
          ENTRANCE_ANTIPHON: { paragraphs: ['Đức Chúa là ánh sáng và ơn cứu độ của tôi.'] },
          FIRST_READING: { citation: '2 Cr 1,18-22', paragraphs: ['Có Thiên Chúa làm chứng...'] },
          RESPONSORIAL_PSALM: { citation: 'Tv 118', psalmResponse: 'Lạy Chúa, xin tỏ nhan thánh cho tôi tớ Ngài.', paragraphs: ['Thánh ý Ngài thật diệu kỳ...'] },
          GOSPEL_ACCLAMATION: { acclamationVerse: 'Ánh sáng anh em phải chiếu giãi trước mặt thiên hạ.', paragraphs: ['Ha-lê-lui-a.'] },
          GOSPEL: { citation: 'Mt 5,13-16', paragraphs: ['Chính anh em là muối cho đời...'] },
          COMMUNION_ANTIPHON: { paragraphs: ['Đức Chúa là núi đá, là thành luỹ bảo vệ tôi.'] },
        },
      },
    },
  };

  const resolvedWeekday = resolveLectionaryEntryFromDataset(sampleWeekdayPack, {
    dateISO: '2027-06-08',
    season: 'ORDINARY_2',
    seasonWeek: 10,
    dayOfWeek: 2,
    sundayCycle: 'B',
    weekdayCycle: 'ODD',
    includeSecondReading: false,
  });

  assert.ok(resolvedWeekday);
  assert.deepEqual(
    resolvedWeekday.readings.map((r) => r.partType),
    [
      'ENTRANCE_ANTIPHON',
      'FIRST_READING',
      'RESPONSORIAL_PSALM',
      'GOSPEL_ACCLAMATION',
      'GOSPEL',
      'COMMUNION_ANTIPHON',
    ]
  );
});

test('Late Advent Dec 17-18, 2026: Friday Morning Tv 99 gets Antiphon 3 + Weekday Responsory, Evening gets Weekday Responsory, OOR resolves Responsory by dayOfWeek', async () => {
  await withPublicJsonFetch(async () => {
    // 1. 2026-12-18 (Friday) Morning Prayer
    const dec18Day = resolveDay('2026-12-18', '06:00:00', 'CM');
    const dec18Morning = await resolveVerbatimPdfHourSections({
      resolvedDay: dec18Day,
      activeHour: 'MORNING_PRAYER',
    });
    assert.ok(dec18Morning, '2026-12-18 Morning Prayer must resolve');
    const dec18MorningText = flattenSectionsText(dec18Morning.sections);

    const tv99Section = dec18Morning.sections.find((s) =>
      /^Tv\s*99\b/i.test((s.titleByLang?.vi ?? '').trim())
    );
    assert.ok(tv99Section, '2026-12-18 Morning Prayer (Friday Psalter W3) must include Tv 99');
    const tv99Antiphons = (tv99Section.blocksByLang?.vi ?? [])
      .filter((b) => b.type === 'antiphon')
      .map((b) => b.text ?? '')
      .join(' ');
    assert.match(
      tv99Antiphons,
      /Tôi hằng trông ngóng Chúa, luôn hy vọng vào Thiên Chúa, Đấng cứu độ tôi\./
    );
    assert.doesNotMatch(
      dec18MorningText,
      /Chính Chúa là Thượng Đế/,
      'Tv 99 must NOT retain Ordinary Time antiphon'
    );

    // Morning Responsory on 2026-12-18 (Friday) must be Weekday Advent Responsory, NOT Sunday Responsory
    assert.match(dec18MorningText, /Giê-ru-sa-lem hỡi/);
    assert.match(dec18MorningText, /Chính nơi ngươi sẽ rạng ngời vinh quang của Chúa/);
    assert.doesNotMatch(
      dec18MorningText,
      /Lạy Đức Ki-tô, Con Chúa Trời hằng sống/,
      '2026-12-18 Morning Prayer must NOT use Sunday Advent Responsory'
    );

    // 2. 2026-12-17 (Thursday) & 2026-12-18 (Friday) Evening Prayer
    for (const dateISO of ['2026-12-17', '2026-12-18']) {
      const dayRec = resolveDay(dateISO, '17:30:00', 'CM');
      const vespers = await resolveVerbatimPdfHourSections({
        resolvedDay: dayRec,
        activeHour: 'EVENING_PRAYER_2',
      });
      assert.ok(vespers, `${dateISO} Evening Prayer must resolve`);
      const vespersText = flattenSectionsText(vespers.sections);
      assert.match(
        vespersText,
        /Lạy Chúa là Chúa Tể càn khôn, \* xin đến cùng chúng con và thương giải thoát/,
        `${dateISO} Evening Prayer must use Weekday Advent Evening Responsory`
      );
      assert.doesNotMatch(
        vespersText,
        /Lạy Chúa, \* xin tỏ cho chúng con thấy tình thương/,
        `${dateISO} Evening Prayer must NOT use Sunday Advent Evening Responsory`
      );
    }

    // 3. Office of Readings dynamic OOR_RESP_BY_DOW by actual dayOfWeek (Thu 2026-12-17 & Fri 2026-12-18)
    const dec17Oor = await resolveVerbatimPdfHourSections({
      resolvedDay: resolveDay('2026-12-17', '04:30:00', 'CM'),
      activeHour: 'OFFICE_OF_READINGS',
    });
    assert.ok(dec17Oor);
    const dec17OorText = flattenSectionsText(dec17Oor.sections);
    assert.match(dec17OorText, /Muôn dân hỡi, lắng nghe Lời Chúa/);

    const dec18Oor = await resolveVerbatimPdfHourSections({
      resolvedDay: resolveDay('2026-12-18', '04:30:00', 'CM'),
      activeHour: 'OFFICE_OF_READINGS',
    });
    assert.ok(dec18Oor);
    const dec18OorText = flattenSectionsText(dec18Oor.sections);
    assert.match(dec18OorText, /Lạy Chúa, xin cho chúng con được hưởng tình thương Chúa/);
    assert.doesNotMatch(dec18OorText, /Hãy đứng thẳng và ngẩng đầu lên/);
  });
});
