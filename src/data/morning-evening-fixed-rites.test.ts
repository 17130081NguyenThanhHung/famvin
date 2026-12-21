import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  CLOSING_RITE_CONTENT_BY_LANG,
  CLOSING_RITE_SECTION_ID,
  DEFAULT_PRESIDER_ROLE,
  OUR_FATHER_CONTENT_BY_LANG,
  OUR_FATHER_SECTION_ID,
  applyMorningEveningFixedRitesToHourItems,
  isMorningOrEveningHour,
  loadPresiderRole,
  savePresiderRole,
} from './morning-evening-fixed-rites';
import type { HourSectionItem } from '../types/liturgy';

function createMemoryStorage(): Pick<Storage, 'getItem' | 'setItem'> {
  const map = new Map<string, string>();
  return {
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
  };
}

function makeSection(id: string, titleVi: string, textVi = 'Nội dung'): HourSectionItem {
  return {
    id,
    titleByLang: { vi: titleVi, en: titleVi },
    blocksByLang: { vi: [{ type: 'paragraph', text: textVi }] },
  };
}

test('isMorningOrEveningHour matches only Morning Prayer and Evening Prayer I/II', () => {
  assert.equal(isMorningOrEveningHour('MORNING_PRAYER'), true);
  assert.equal(isMorningOrEveningHour('EVENING_PRAYER_1'), true);
  assert.equal(isMorningOrEveningHour('EVENING_PRAYER_2'), true);

  assert.equal(isMorningOrEveningHour('OFFICE_OF_READINGS'), false);
  assert.equal(isMorningOrEveningHour('MIDDAY_TERCE'), false);
  assert.equal(isMorningOrEveningHour('MIDDAY_SEXT'), false);
  assert.equal(isMorningOrEveningHour('MIDDAY_NONE'), false);
  assert.equal(isMorningOrEveningHour('NIGHT_PRAYER'), false);
});

test('loadPresiderRole and savePresiderRole default to ordained and persist lay selection cleanly', () => {
  const storage = createMemoryStorage();
  assert.equal(loadPresiderRole(storage), DEFAULT_PRESIDER_ROLE);
  assert.equal(DEFAULT_PRESIDER_ROLE, 'ordained');

  savePresiderRole('lay', storage);
  assert.equal(loadPresiderRole(storage), 'lay');

  savePresiderRole('ordained', storage);
  assert.equal(loadPresiderRole(storage), 'ordained');
});

test('applyMorningEveningFixedRitesToHourItems places KINH LẠY CHA between Lời cầu and Lời nguyện, and KẾT THÚC at the end', () => {
  const baseMorning: HourSectionItem[] = [
    makeSection('s-gd', 'Giáo đầu'),
    makeSection('s-hymn', 'Thánh thi'),
    makeSection('s-ps1', 'Ca vịnh · Tv 50'),
    makeSection('s-inter', 'Lời cầu'),
    makeSection('s-collect', 'Lời nguyện', 'Lạy Thiên Chúa toàn năng...'),
  ];

  const res = applyMorningEveningFixedRitesToHourItems(baseMorning, 'MORNING_PRAYER');
  assert.equal(res.ourFatherSectionId, OUR_FATHER_SECTION_ID);
  assert.equal(res.closingRiteSectionId, CLOSING_RITE_SECTION_ID);

  const titles = res.sections.map((s) => s.titleByLang.vi);
  assert.deepEqual(titles, [
    'Giáo đầu',
    'Thánh thi',
    'Ca vịnh · Tv 50',
    'Lời cầu',
    'KINH LẠY CHA',
    'Lời nguyện',
    'KẾT THÚC',
  ]);
});

test('applyMorningEveningFixedRitesToHourItems strips legacy raw Kết thúc footers, preserves Commemoration Collect before KẾT THÚC, and salvages mislabeled Kinh Lạy Cha Collects', () => {
  const withLegacyAndCommemoration: HourSectionItem[] = [
    makeSection('s-inter', 'Lời cầu'),
    makeSection(
      's-bad-collect',
      'Kinh Lạy Cha',
      'Lời nguyện chung: Lạy Chúa, xin nghe lời chúng con cầu khẩn...'
    ),
    makeSection('s-comm', 'Lời nguyện Kỷ niệm · Chân phước Giulia Nemesia Valle'),
    makeSection('s-legacy-end', 'Kết thúc', 'Tuần II'),
  ];

  const res = applyMorningEveningFixedRitesToHourItems(
    withLegacyAndCommemoration,
    'EVENING_PRAYER_2'
  );

  const titles = res.sections.map((s) => s.titleByLang.vi);
  assert.deepEqual(titles, [
    'Lời cầu',
    'KINH LẠY CHA',
    'Lời nguyện',
    'Lời nguyện Kỷ niệm · Chân phước Giulia Nemesia Valle',
    'KẾT THÚC',
  ]);
  // Verify salvaged Collect prayer text is preserved intact
  assert.match(res.sections[2].blocksByLang.vi[0]?.text ?? '', /xin nghe lời chúng con cầu khẩn/);
  // Verify stray "Tuần II" footer was stripped
  assert.equal(
    res.sections.some((s) => s.blocksByLang.vi.some((b) => b.text === 'Tuần II')),
    false
  );
});

test('applyMorningEveningFixedRitesToHourItems leaves Office of Readings, Midday, and Compline untouched', () => {
  const baseMidday: HourSectionItem[] = [
    makeSection('s-gd', 'Giáo đầu'),
    makeSection('s-collect', 'Lời nguyện'),
    makeSection('s-end', 'Kết thúc', 'Nào ta chúc tụng Chúa.'),
  ];

  for (const hour of ['OFFICE_OF_READINGS', 'MIDDAY_TERCE', 'MIDDAY_SEXT', 'MIDDAY_NONE', 'NIGHT_PRAYER'] as const) {
    const res = applyMorningEveningFixedRitesToHourItems(baseMidday, hour);
    assert.equal(res.ourFatherSectionId, null);
    assert.equal(res.closingRiteSectionId, null);
    assert.deepEqual(res.sections, baseMidday);
  }
});

test('Vietnamese KINH LẠY CHA and KẾT THÚC texts match exact official Các Giờ Kinh Phụng Vụ wording', () => {
  const viOurFather = OUR_FATHER_CONTENT_BY_LANG.vi;
  assert.equal(viOurFather.heading, 'KINH LẠY CHA');
  assert.equal(viOurFather.rubric, 'mọi người cùng đọc.');
  assert.equal(viOurFather.expandLabel, 'Xem toàn văn');
  const fullText = viOurFather.stanzas.flat().join(' ');
  assert.match(fullText, /Lạy Cha chúng con ở trên trời/);
  assert.match(fullText, /nhưng cứu chúng con cho khỏi sự dữ\.$/);
  assert.doesNotMatch(fullText, /A-men|Amen/i);

  for (const [lang, content] of Object.entries(OUR_FATHER_CONTENT_BY_LANG)) {
    const joined = content.stanzas.flat().join(' ').trim();
    assert.doesNotMatch(
      joined,
      /(?:A-men|Amen|Amén)\.?\s*$/i,
      `OUR_FATHER_CONTENT_BY_LANG.${lang} must not end with Amen/A-men in Liturgy of the Hours`
    );
  }

  const viClosing = CLOSING_RITE_CONTENT_BY_LANG.vi;
  assert.equal(viClosing.heading, 'KẾT THÚC');
  assert.equal(viClosing.orSeparator, 'HOẶC');
  assert.equal(viClosing.tabLabels.ordained, 'Mẫu 1');
  assert.equal(viClosing.tabLabels.lay, 'Mẫu 2');
  assert.equal(viClosing.tabDescriptions.ordained, 'Chủ sự là linh mục hoặc phó tế');
  assert.equal(viClosing.tabDescriptions.lay, 'Chủ sự không phải là linh mục hoặc phó tế');

  assert.equal(viClosing.linesByRole.ordained.length, 6);
  assert.equal(viClosing.linesByRole.ordained[0].text, 'Chúa ở cùng anh (chị) em.');
  assert.equal(viClosing.linesByRole.ordained[1].text, 'Và ở cùng cha.');
  assert.equal(
    viClosing.linesByRole.ordained[2].text,
    'Xin Thiên Chúa toàn năng / là Chúa Cha và Chúa Con, / và Chúa Thánh Thần / ban phúc lành cho anh (chị) em.'
  );
  assert.equal(viClosing.linesByRole.ordained[4].text, 'Chúc anh (chị) em ra về bình an.');
  assert.equal(viClosing.linesByRole.ordained[5].text, 'Tạ ơn Chúa.');

  assert.equal(viClosing.linesByRole.lay.length, 4);
  assert.equal(
    viClosing.linesByRole.lay[0].text,
    'Xin Thiên Chúa toàn năng / ban phúc lành cho tất cả chúng ta, / xin Người che chở chúng ta khỏi mọi sự dữ, / và dẫn đưa chúng ta đến cuộc sống muôn đời.'
  );
  assert.equal(viClosing.linesByRole.lay[1].text, 'A-men.');
  assert.equal(viClosing.linesByRole.lay[2].text, 'Chúc anh (chị) em ra về bình an.');
  assert.equal(viClosing.linesByRole.lay[3].text, 'Tạ ơn Chúa.');
});

test('Compline concluding prayers omit "Chúng ta dâng lời cầu nguyện." / "Let us pray." and EN Our Father omits trailing "Amen."', () => {
  const viCompline = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'public/data/kpv-book/compline.json'), 'utf8')
  );
  for (let d = 0; d <= 6; d++) {
    const dayEntry = viCompline.days[String(d)];
    assert.ok(dayEntry, `compline.json must include day ${d}`);
    const prayerSec = dayEntry.sections.find((s: any) => /^Lời nguyện$/i.test(s.title ?? ''));
    assert.ok(prayerSec, `compline.json day ${d} must include Lời nguyện`);
    for (const block of prayerSec.blocks ?? []) {
      const combined = `${block.leader ?? ''} ${block.text ?? ''}`;
      assert.doesNotMatch(
        combined,
        /Chúng ta dâng lời cầu nguyện\.?/i,
        `compline.json day ${d} concluding prayer must not include "Chúng ta dâng lời cầu nguyện."`
      );
    }
  }
  const day2Prayer = viCompline.days['2'].sections.find((s: any) => s.title === 'Lời nguyện');
  assert.match(
    day2Prayer.blocks[0].leader,
    /^Lạy Chúa, xin thương chiếu giãi ánh sáng Chúa vào bóng tối đêm nay/,
    'Tuesday Compline concluding prayer must start directly with "Lạy Chúa, xin thương chiếu giãi..."'
  );

  const enCompline = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'public/data/kpv-book-en/compline.json'), 'utf8')
  );
  for (let d = 0; d <= 6; d++) {
    const dayEntry = enCompline.days[String(d)];
    const prayerSec = dayEntry.sections.find((s: any) => /^Concluding Prayer$/i.test(s.title ?? ''));
    assert.ok(prayerSec, `en compline.json day ${d} must include Concluding Prayer`);
    for (const block of prayerSec.blocks ?? []) {
      const combined = `${block.leader ?? ''} ${block.text ?? ''}`;
      assert.doesNotMatch(
        combined,
        /Let us pray\.?/i,
        `en compline.json day ${d} concluding prayer must not include "Let us pray."`
      );
    }
  }

  const enOrdinary = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'public/data/kpv-book-en/ordinary-rites.json'), 'utf8')
  );
  assert.match(enOrdinary.ourFather, /but deliver us from evil\.$/);
  assert.doesNotMatch(enOrdinary.ourFather, /Amen\.?\s*$/i);
});

