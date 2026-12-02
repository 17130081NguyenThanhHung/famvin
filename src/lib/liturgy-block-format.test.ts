import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatAntiphonLabel,
  isLiturgicalRedHeading,
  normalizeDisplayBlocks,
} from './liturgy-block-format';
import type { HourSectionItem, StructuredLiturgyBlock } from '../types/liturgy';
import {
  applyInvitatoryPsalmSelectionToHourItems,
  applyInvitatoryPsalmSelectionToPdfSections,
  INVITATORY_PSALM_ORDER,
} from '../data/invitatory-psalms';

test('Giáo đầu splits embedded ĐC: off Cộng đoàn onto its own antiphon block with ĐC: label', () => {
  const raw: StructuredLiturgyBlock[] = [
    {
      type: 'response',
      role: 'PRESIDER',
      leader: 'Lạy Chúa Trời xin mở miệng con',
      people:
        'Cho con cất tiếng ngợi khen Ngài. ĐC: Chúa là Vua cao cả, nào ta hãy đến bái thờ Người.',
    },
  ];

  const out = normalizeDisplayBlocks(raw);
  assert.equal(out.length, 2);
  assert.equal(out[0].type, 'response');
  assert.equal(out[0].leader, 'Lạy Chúa Trời xin mở miệng con');
  assert.equal(out[0].people, 'Cho con cất tiếng ngợi khen Ngài.');
  assert.equal(out[1].type, 'antiphon');
  assert.equal(out[1].label, 'ĐC:');
  assert.equal(out[1].text, 'Chúa là Vua cao cả, nào ta hãy đến bái thờ Người.');
});

test('Ca vịnhTv 23 and ĐC embedded in verse stanza are extracted into red heading + antiphon blocks', () => {
  const raw: StructuredLiturgyBlock[] = [
    {
      type: 'verse',
      role: 'CHOIR_1',
      stanza: 7,
      lines: [
        'Ca vịnhTv 23',
        'ĐC: Kẻ tay sạch lòng thanh',
        'sẽ được lên núi Chúa.',
      ],
    },
  ];

  const out = normalizeDisplayBlocks(raw);
  assert.equal(out.length, 2);
  assert.equal(out[0].type, 'rubric');
  assert.equal(out[0].label, 'HEADING');
  assert.equal(out[0].text, 'Ca vịnh · Tv 23');
  assert.equal(out[1].type, 'antiphon');
  assert.equal(out[1].label, 'ĐC:');
  assert.equal(out[1].text, 'Kẻ tay sạch lòng thanh sẽ được lên núi Chúa.');
});

test('Red heading detection recognizes Ca vịnh, Ca vinh, TV 23, Tv 94, Tc Tb 13,2-8, and Thánh vịnh', () => {
  assert.equal(isLiturgicalRedHeading('Ca vịnh'), true);
  assert.equal(isLiturgicalRedHeading('Ca vinh'), true);
  assert.equal(isLiturgicalRedHeading('Ca vịnh · Tv 23'), true);
  assert.equal(isLiturgicalRedHeading('TV 23'), true);
  assert.equal(isLiturgicalRedHeading('Tv 94'), true);
  assert.equal(isLiturgicalRedHeading('Thánh vịnh 23'), true);
  assert.equal(isLiturgicalRedHeading('Tc Tb 13,2-8'), true);
  assert.equal(isLiturgicalRedHeading('Chúa làm chủ trái đất cùng muôn vật muôn loài,'), false);
});

test('formatAntiphonLabel ensures ĐC: always ends with colon', () => {
  assert.equal(formatAntiphonLabel('ĐC'), 'ĐC:');
  assert.equal(formatAntiphonLabel('ĐC:'), 'ĐC:');
  assert.equal(formatAntiphonLabel('ĐC 1'), 'ĐC 1:');
  assert.equal(formatAntiphonLabel('I. ĐC'), 'I. ĐC:');
});

test('Verse blocks preserve every poetic line break', () => {
  const raw: StructuredLiturgyBlock[] = [
    {
      type: 'verse',
      role: 'CHOIR_1',
      stanza: 1,
      lines: [
        'Lúc này đây, lạy Thần Linh cực thánh,',
        'Dủ tình thương, xin ngự đến tâm hồn,',
        'Cùng Chúa Cha và hợp với Chúa Con',
        'Tỏa bao la rạng ngời muôn ánh sáng.',
      ],
    },
  ];

  const out = normalizeDisplayBlocks(raw);
  assert.equal(out.length, 1);
  assert.equal(out[0].type, 'verse');
  assert.equal(out[0].lines?.length, 4);
});

test('Lines after Tv ... and before ĐC: become thin-italic EPIGRAPH blocks', () => {
  const raw: StructuredLiturgyBlock[] = [
    {
      type: 'verse',
      role: 'CHOIR_1',
      stanza: 1,
      lines: [
        'Ca ngợi Chúa quan phòng',
        'Nhờ Ngôi Lời, vạn vật được tạo thành (Ga 1,3).',
      ],
    },
    {
      type: 'antiphon',
      label: 'ĐC:',
      text: 'Kẻ ngay lành, nào cất tiếng ngợi khen.',
    },
    {
      type: 'verse',
      role: 'CHOIR_2',
      stanza: 2,
      lines: [
        'Người công chính, hãy reo hò mừng Chúa,',
        'kẻ ngay lành, nào cất tiếng ngợi khen.',
      ],
    },
  ];

  const out = normalizeDisplayBlocks(raw, 'Tv 32');
  assert.equal(out.length, 3);
  assert.equal(out[0].type, 'rubric');
  assert.equal(out[0].label, 'EPIGRAPH');
  assert.deepEqual(out[0].lines, [
    'Ca ngợi Chúa quan phòng',
    'Nhờ Ngôi Lời, vạn vật được tạo thành (Ga 1,3).',
  ]);
  assert.equal(out[1].type, 'antiphon');
  assert.equal(out[2].type, 'verse');
});

test('Lời cầu splits invitation, congregational response, and individual petitions onto distinct lines', () => {
  const raw: StructuredLiturgyBlock[] = [
    {
      type: 'paragraph',
      text: 'Chúa Kitô là Vị Thượng Tế cao cả, chính nhờ Người mà chúng ta tin vào Thiên Chúa. Nào ta hoan hỷ tung hô Người: Chúa là Đấng cứu độ chúng con! Nhờ bí tích thánh tẩy, Chúa cho chúng con tham dự vào chức vụ tư tế của Chúa, - xin cho cuộc đời chúng con thành lễ tế không ngừng tiến dâng để ca ngợi Chúa. Xin giúp chúng con tuân giữ điều răn Chúa, -để được kết hiệp mật thiết với Chúa. Xin đừng để chúng con làm phiền lòng ai.',
    },
  ];

  const out = normalizeDisplayBlocks(raw, 'Lời cầu');
  assert.equal(out.length, 5);
  assert.equal(out[0].type, 'paragraph');
  assert.ok(out[0].text?.endsWith(':'));
  assert.equal(out[1].type, 'rubric');
  assert.equal(out[1].label, 'INTERCESSION_RESPONSE');
  assert.equal(out[1].text, 'Chúa là Đấng cứu độ chúng con!');
  assert.equal(out[2].type, 'verse');
  assert.equal(out[2].label, 'PETITION');
  assert.equal(out[2].lines?.length, 2);
  assert.ok(out[2].lines?.[1].startsWith('– xin cho cuộc đời'));
  assert.equal(out[3].type, 'verse');
  assert.equal(out[3].label, 'PETITION');
  assert.equal(out[3].lines?.length, 2);
  assert.ok(out[3].lines?.[1].startsWith('– để được kết hiệp'));
  assert.equal(out[4].type, 'verse');
  assert.equal(out[4].label, 'PETITION');
  assert.deepEqual(out[4].lines, ['Xin đừng để chúng con làm phiền lòng ai.']);
});

test('applyInvitatoryPsalmSelectionToHourItems switches among Tv 94, 99, 66, 23 on standard days without touching Giáo đầu ĐC:', () => {
  const sections: HourSectionItem[] = [
    {
      id: 'sec-gd',
      titleByLang: { vi: 'Giáo đầu' },
      blocksByLang: {
        vi: [
          { type: 'response', leader: 'Lạy Chúa Trời xin mở miệng con', people: 'Cho con cất tiếng ngợi khen Ngài.' },
          { type: 'antiphon', label: 'ĐC:', text: 'Ta hãy đến thờ lạy Chúa.' },
        ],
      },
    },
    {
      id: 'sec-tv94',
      titleByLang: { vi: 'Tv 94' },
      blocksByLang: { vi: [{ type: 'paragraph', text: 'placeholder' }] },
    },
    {
      id: 'sec-hymn',
      titleByLang: { vi: 'Thánh thi' },
      blocksByLang: { vi: [] },
    },
    {
      id: 'sec-psalm1',
      titleByLang: { vi: 'Ca vịnh · Tv 23' },
      blocksByLang: { vi: [{ type: 'paragraph', text: 'Keep post-hymn Tv 23 intact' }] },
    },
  ];

  for (const id of INVITATORY_PSALM_ORDER) {
    const { sections: next, invitatoryPsalmSectionId } =
      applyInvitatoryPsalmSelectionToHourItems(sections, id, true);
    assert.equal(invitatoryPsalmSectionId, 'sec-tv94');
    assert.equal(next.length, 4);
    assert.ok(next[1].titleByLang.vi.includes(id));
    assert.equal(next[0].blocksByLang.vi[1].text, 'Ta hãy đến thờ lạy Chúa.');
    assert.equal(next[3].titleByLang.vi, 'Ca vịnh · Tv 23');
    assert.equal(next[3].blocksByLang.vi[0].text, 'Keep post-hymn Tv 23 intact');
  }
});

test('applyInvitatoryPsalmSelectionToPdfSections cleans inline Sunday Week 1 Tv 94 and inserts chosen psalm before Thánh thi', () => {
  const w1d0 = [
    {
      id: 'w1-d0-gd',
      title: 'Giáo đầu',
      blocks: [
        { type: 'response' as const, leader: 'Lạy Chúa Trời xin mở miệng con', people: 'Cho con cất tiếng ngợi khen Ngài.' },
        {
          type: 'antiphon' as const,
          label: 'ĐC:',
          text: 'Hãy đến đây ta reo hò mừng Chúa, tung hô Người là núi đá độ trì ta. Halêluia. Hãy đến đây ta reo hò mừng Chúa, tung hô Người là núi đá độ trì ta. * Vào trước Thánh Nhan...',
        },
        { type: 'paragraph' as const, text: 'Bởi Đức Chúa là Chúa Trời cao cả, là đại vương trổi vượt chư thần...' },
      ],
    },
    {
      id: 'w1-d0-hymn',
      title: 'Thánh thi',
      blocks: [],
    },
    {
      id: 'w1-d0-ps1',
      title: 'Ca vịnh · Tv 23',
      blocks: [],
    },
  ];

  const { sections: next, invitatoryPsalmSectionId } =
    applyInvitatoryPsalmSelectionToPdfSections(w1d0, '66', true);
  assert.equal(next.length, 4);
  assert.equal(invitatoryPsalmSectionId, 'w1-d0-gd-invitatory-tv-66');
  assert.equal(next[0].blocks.length, 2);
  assert.equal(
    next[0].blocks[1].text,
    'Hãy đến đây ta reo hò mừng Chúa, tung hô Người là núi đá độ trì ta. Halêluia.'
  );
  assert.equal(next[1].title, 'Thánh vịnh 66 (67)');
  assert.equal(next[2].title, 'Thánh thi');
  assert.equal(next[3].title, 'Ca vịnh · Tv 23');
});

test('Giáo đầu splits Cộng đoàn clauses onto separate lines and extracts parenthetical rubrics as italic NOTE blocks', () => {
  const raw: StructuredLiturgyBlock[] = [
    {
      type: 'response',
      role: 'PRESIDER',
      leader: 'Lạy Chúa Trời, xin tới giúp con.',
      people:
        'Muôn lạy Chúa xin mau phù trợ. Vinh danh Chúa Cha và Chúa Con cùng vinh danh Thánh Thần Thiên Chúa. Tự muôn đời và chính hiện nay, luôn mãi đến thiên thu vạn đại. Amen. Halêluia. (Mùa Chay: bỏ "Halêluia"). (Sau đó, nên thinh lặng giây lát để xét mình. Có thể dùng một công thức thống hối như trong thánh lễ).',
    },
  ];

  const out = normalizeDisplayBlocks(raw, 'Giáo đầu');
  assert.equal(out.length, 3);
  assert.equal(out[0].type, 'response');
  assert.equal(out[0].leader, 'Lạy Chúa Trời, xin tới giúp con.');
  const peopleLines = (out[0].people ?? '').split('\n');
  assert.equal(peopleLines.length, 3);
  assert.equal(peopleLines[0], 'Muôn lạy Chúa xin mau phù trợ.');
  assert.equal(peopleLines[1], 'Vinh danh Chúa Cha và Chúa Con cùng vinh danh Thánh Thần Thiên Chúa.');
  assert.equal(peopleLines[2], 'Tự muôn đời và chính hiện nay, luôn mãi đến thiên thu vạn đại. Amen. Halêluia.');
  assert.equal(out[1].type, 'rubric');
  assert.equal(out[1].label, 'NOTE');
  assert.equal(out[1].text, '(Mùa Chay: bỏ "Halêluia")');
  assert.equal(out[2].type, 'rubric');
  assert.equal(out[2].label, 'NOTE');
  assert.equal(
    out[2].text,
    '(Sau đó, nên thinh lặng giây lát để xét mình. Có thể dùng một công thức thống hối như trong thánh lễ)'
  );
});

test('Midday supplements add Giáo đầu + hourly Thánh thi and strip Giờ Ba/Sáu/Chín from Lời nguyện', async () => {
  const {
    applyMiddaySupplementsToHourItems,
    stripMiddayHourFromPrayerTitle,
  } = await import('../data/hour-supplements');

  assert.equal(stripMiddayHourFromPrayerTitle('Lời nguyện · Giờ Ba'), 'Lời nguyện');
  assert.equal(stripMiddayHourFromPrayerTitle('Lời nguyện · Giờ Sáu'), 'Lời nguyện');
  assert.equal(stripMiddayHourFromPrayerTitle('Lời nguyện · Giờ Chín'), 'Lời nguyện');

  const rawMidday: HourSectionItem[] = [
    {
      id: 'sec-ps',
      titleByLang: { vi: 'Ca vịnh · Tv 118, 1-8' },
      blocksByLang: { vi: [{ type: 'paragraph', text: 'Tv 118' }] },
    },
    {
      id: 'sec-ln',
      titleByLang: { vi: 'Lời nguyện · Giờ Sáu' },
      blocksByLang: {
        vi: [
          { type: 'rubric', text: 'Giờ Sáu' },
          {
            type: 'paragraph',
            text: 'Lạy Chúa, Chúa đã tỏ cho thánh Phê-rô biết ý định của Chúa là cứu độ tất cả mọi người.',
          },
        ],
      },
    },
  ];

  const out = applyMiddaySupplementsToHourItems(rawMidday, 'MIDDAY_SEXT');
  assert.equal(out[0].titleByLang.vi, 'Giáo đầu');
  assert.equal(out[1].titleByLang.vi, 'Thánh thi · Giờ Sáu');
  assert.equal(out[1].blocksByLang.vi.length, 3);
  assert.ok(out[1].blocksByLang.vi[0].lines?.[0].includes('Ngày tới lúc thật huy hoàng rực rỡ'));
  const prayerSec = out.find((s) => s.id === 'sec-ln');
  assert.equal(prayerSec?.titleByLang.vi, 'Lời nguyện');
  assert.equal(prayerSec?.blocksByLang.vi.length, 1);
  assert.ok(prayerSec?.blocksByLang.vi[0].text?.startsWith('Lạy Chúa, Chúa đã tỏ'));
});

test('Compline hymn switcher selects only 1 chosen hymn (Bài 1, Bài 2, or Mùa Phục Sinh) with trailing NOTE rubric', async () => {
  const { applyComplineHymnSelectionToHourItems } = await import('../data/hour-supplements');

  const rawCompline: HourSectionItem[] = [
    {
      id: 'c-gd',
      titleByLang: { vi: 'Giáo đầu' },
      blocksByLang: { vi: [] },
    },
    {
      id: 'c-tt',
      titleByLang: { vi: 'Thánh thi' },
      blocksByLang: { vi: [{ type: 'paragraph', text: 'all 14 stanzas combined' }] },
    },
  ];

  const res1 = applyComplineHymnSelectionToHourItems(rawCompline, '1', true);
  assert.equal(res1.complineHymnSectionId, 'c-tt');
  assert.ok(
    res1.sections[1].blocksByLang.vi.some((b) =>
      b.lines?.some((ln) => ln.includes('Đêm tối xuống dần trên cõi thế'))
    )
  );
  assert.ok(
    !res1.sections[1].blocksByLang.vi.some((b) =>
      b.lines?.some((ln) => ln.includes('Muôn lạy Chúa Kitô Ánh Sáng'))
    )
  );

  const res2 = applyComplineHymnSelectionToHourItems(rawCompline, '2', true);
  assert.ok(
    res2.sections[1].blocksByLang.vi.some((b) =>
      b.lines?.some((ln) => ln.includes('Muôn lạy Chúa Kitô Ánh Sáng'))
    )
  );
  assert.equal(
    res2.sections[1].blocksByLang.vi[res2.sections[1].blocksByLang.vi.length - 1].label,
    'NOTE'
  );
});

test('Compline Marian Antiphon selector strips dumped 5 antiphons from Kết thúc and renders only 1 chosen antiphon', async () => {
  const {
    applyComplineMarianAndResponsoryToHourItems,
    COMPLINE_MARIAN_ORDER,
    getDefaultComplineMarianId,
  } = await import('../data/hour-supplements');

  assert.equal(getDefaultComplineMarianId('ADVENT'), 'alma');
  assert.equal(getDefaultComplineMarianId('CHRISTMAS'), 'alma');
  assert.equal(getDefaultComplineMarianId('LENT'), 'ave');
  assert.equal(getDefaultComplineMarianId('EASTER'), 'regina');
  assert.equal(getDefaultComplineMarianId('ORDINARY_1'), 'salve');
  assert.equal(getDefaultComplineMarianId('ORDINARY_2'), 'salve');

  const rawCompline: HourSectionItem[] = [
    {
      id: 'c-xd',
      titleByLang: { vi: 'Xướng đáp' },
      blocksByLang: {
        vi: [
          {
            type: 'paragraph',
            text: 'Trong tay Ngài, lạy Chúa, * con xin phó thác hồn con. Trong tay Ngài... Tam nhật Thánh: Chúa Kitô đã vâng lời cho đến chết.',
          },
        ],
      },
    },
    {
      id: 'c-kt',
      titleByLang: { vi: 'Kết thúc' },
      blocksByLang: {
        vi: [
          {
            type: 'response',
            leader: 'Xin Thiên Chúa toàn năng ban cho chúng ta một đêm an lành và một cái chết bình an.',
            people: 'Amen.',
          },
          {
            type: 'paragraph',
            text: 'Ca vãn kính Đức Mẹ 1. Kính chào Đức Nữ Vương (Salve Regina)... 2. Lạy Mẫu Nghi cao cả...',
          },
          {
            type: 'paragraph',
            text: '5. Mừng vui lên, lạy Nữ Hoàng Thiên Quốc (Regina caeli)...',
          },
        ],
      },
    },
  ];

  // Test switching across all 5 Marian antiphons
  for (const id of COMPLINE_MARIAN_ORDER) {
    const res = applyComplineMarianAndResponsoryToHourItems(
      rawCompline,
      id,
      true,
      id === 'regina'
    );
    assert.equal(res.complineMarianSectionId, 'c-kt-marian');
    assert.equal(res.sections.length, 3);

    // Kết thúc keeps ONLY the blessing, with dumped Marian antiphons stripped
    const ketThuc = res.sections[1];
    assert.equal(ketThuc.titleByLang.vi, 'Kết thúc');
    assert.equal(ketThuc.blocksByLang.vi.length, 1);
    assert.equal(ketThuc.blocksByLang.vi[0].type, 'response');

    // Dedicated Ca vãn kính Đức Mẹ section shows ONLY the chosen antiphon in verse stanzas
    const marianSec = res.sections[2];
    assert.equal(marianSec.titleByLang.vi, 'Ca vãn kính Đức Mẹ');
    const allLines = marianSec.blocksByLang.vi
      .flatMap((b) => b.lines ?? (b.text ? [b.text] : []))
      .join('\n');
    if (id === 'salve') {
      assert.ok(allLines.includes('Kính chào Đức Nữ Vương'));
      assert.ok(!allLines.includes('Lạy Mẫu Nghi cao cả'));
      assert.ok(!allLines.includes('Mừng vui lên, lạy Nữ Hoàng'));
    } else if (id === 'alma') {
      assert.ok(allLines.includes('Lạy Mẫu Nghi cao cả'));
      assert.ok(!allLines.includes('Kính chào Đức Nữ Vương'));
    } else if (id === 'regina') {
      assert.ok(allLines.includes('Mừng vui lên, lạy Nữ Hoàng'));
      assert.ok(!allLines.includes('Kính chào Đức Nữ Vương'));
    }

    // Compline Xướng đáp has clean line-by-line RESPONSORY blocks + preserved Tam nhật Thánh note
    const xdBlocks = res.sections[0].blocksByLang.vi;
    const responseBlocks = xdBlocks.filter((b) => b.type === 'response' && b.label === 'RESPONSORY');
    assert.equal(responseBlocks.length, 3);
    assert.ok(xdBlocks.some((b) => b.label === 'NOTE' && b.text?.includes('Tam nhật Thánh')));
    if (id === 'regina') {
      assert.ok(responseBlocks[0].leader?.includes('Halêluia'));
    } else {
      assert.ok(!responseBlocks[0].leader?.includes('Halêluia'));
    }
  }
});

test('Xướng đáp normalizer splits inline XĐ / X / Đ paragraphs onto distinct lines without breaking normal Vietnamese words', () => {
  const rawCommons: StructuredLiturgyBlock[] = [
    {
      type: 'paragraph',
      text: 'XĐ Giữa muôn ngàn phụ nữ, * Chúa đã tuyển chọn Người, X và cho Người ở trong nhà Chúa. *',
    },
    {
      type: 'paragraph',
      text: 'X Tất cả những điều ấy, Đức Maria hằng ghi nhớ, (H) Đ và suy niệm trong lòng. (H)',
    },
  ];

  const out = normalizeDisplayBlocks(rawCommons, 'Xướng đáp');
  assert.equal(out.length, 4);
  assert.equal(out[0].label, 'RESPONSORY_XD');
  assert.equal(out[0].text, 'Giữa muôn ngàn phụ nữ, * Chúa đã tuyển chọn Người,');
  assert.equal(out[1].label, 'RESPONSORY_X');
  assert.equal(out[1].text, 'và cho Người ở trong nhà Chúa. *');
  assert.equal(out[2].label, 'RESPONSORY_X');
  assert.equal(out[2].text, 'Tất cả những điều ấy, Đức Maria hằng ghi nhớ, (H)');
  assert.equal(out[3].label, 'RESPONSORY_D');
  assert.equal(out[3].text, 'và suy niệm trong lòng. (H)');
});

test('All 7 real days of compline.json cleanly strip Marian dump from Kết thúc and format Xướng đáp', async () => {
  const fs = await import('node:fs');
  const { applyComplineMarianAndResponsoryToPdfSections } = await import(
    '../data/hour-supplements'
  );
  const raw = JSON.parse(
    fs.readFileSync('public/data/kpv-book/compline.json', 'utf8')
  ) as {
    days: Record<
      string,
      {
        dayName: string;
        sections: Array<{ id: string; title: string; blocks: StructuredLiturgyBlock[] }>;
      }
    >;
  };

  for (const [dayKey, day] of Object.entries(raw.days)) {
    const res = applyComplineMarianAndResponsoryToPdfSections(
      day.sections,
      'alma',
      true,
      false
    );
    assert.ok(res.complineMarianSectionId, `Day ${dayKey} must expose complineMarianSectionId`);

    const kt = res.sections.find((s) => /^kết\s+thúc/i.test(s.title));
    assert.ok(kt, `Day ${dayKey} must have Kết thúc`);
    assert.equal(kt.blocks.length, 1, `Day ${dayKey} Kết thúc must contain only the blessing`);
    assert.equal(kt.blocks[0].people, 'Amen.', `Day ${dayKey} Kết thúc people must be clean "Amen."`);

    const marian = res.sections.find((s) => s.id === res.complineMarianSectionId);
    assert.ok(marian, `Day ${dayKey} must have dedicated Ca vãn kính Đức Mẹ section`);
    const marianText = marian.blocks
      .flatMap((b) => b.lines ?? (b.text ? [b.text] : []))
      .join('\n');
    assert.ok(marianText.includes('Lạy Mẫu Nghi cao cả'), `Day ${dayKey} must render selected antiphon`);
    assert.ok(!marianText.includes('Kính chào Đức Nữ Vương'), `Day ${dayKey} must NOT dump other antiphons`);

    const xd = res.sections.find((s) => /^xướng\s+đáp/i.test(s.title));
    assert.ok(xd, `Day ${dayKey} must have Xướng đáp`);
    const respBlocks = xd.blocks.filter((b) => b.type === 'response' && b.label === 'RESPONSORY');
    assert.equal(respBlocks.length, 3, `Day ${dayKey} Xướng đáp must have 3 clean X/Đ pairs`);
  }
});

