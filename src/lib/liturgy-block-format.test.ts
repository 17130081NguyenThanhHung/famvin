import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cleanGospelCanticleAntiphonText,
  enrichPsalmCanticleClosingBlocks,
  formatAntiphonLabel,
  isDanielThreeYoungMenCanticle,
  isLiturgicalRedHeading,
  normalizeDisplayBlocks,
  realignPdfHourSectionAntiphons,
  resolveClosingAntiphonForSection,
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

test('formatAntiphonLabel ensures ĐC: always ends with colon and strips Roman numeral prefixes', () => {
  assert.equal(formatAntiphonLabel('ĐC'), 'ĐC:');
  assert.equal(formatAntiphonLabel('ĐC:'), 'ĐC:');
  assert.equal(formatAntiphonLabel('ĐC 1'), 'ĐC 1:');
  assert.equal(formatAntiphonLabel('I. ĐC'), 'ĐC:');
  assert.equal(formatAntiphonLabel('II. ĐC:'), 'ĐC:');
  assert.equal(formatAntiphonLabel('III. ĐC:'), 'ĐC:');
});

test('Roman numeral psalm divisions (I, II, III) are separated above ĐC: and never glued onto antiphon labels or repeated closing antiphons', () => {
  const raw: StructuredLiturgyBlock[] = [
    {
      type: 'antiphon',
      label: 'I. ĐC:',
      text: 'Chúa xử tốt dường nào với nhà Ítraen, với những kẻ có lòng trong sạch.',
    },
    {
      type: 'verse',
      role: 'CHOIR_1',
      stanza: 1,
      lines: ['Thật Thiên Chúa rất nhân hậu với Ítraen,', 'với những ai có tâm hồn thanh khiết.'],
    },
    {
      type: 'antiphon',
      label: 'II. ĐC:',
      text: 'Chúng nay cười rồi mai sẽ khóc, nay chúng vui mai sẽ phải buồn.',
    },
    {
      type: 'verse',
      role: 'CHOIR_1',
      stanza: 2,
      lines: ['Phải chăng tôi đã giữ lòng thanh sạch uổng công,', 'rửa tay sạch tội mà chẳng ích gì?'],
    },
    {
      type: 'paragraph',
      text: 'III.',
    },
    {
      type: 'antiphon',
      label: 'ĐC:',
      text: 'Nhưng con hằng ở bên Ngài, Ngài nắm giữ tay phải con.',
    },
    {
      type: 'verse',
      role: 'CHOIR_1',
      stanza: 3,
      lines: ['Lúc tâm hồn con cay đắng,', 'lòng dạ con quặn đau.'],
    },
  ];

  const normalized = normalizeDisplayBlocks(raw, 'Ca vịnh · Tv 72 (73)');
  const closed = enrichPsalmCanticleClosingBlocks(normalized, {
    sectionTitle: 'Ca vịnh · Tv 72 (73)',
    lang: 'vi',
  });

  // Verify no antiphon block ever retains "I. ĐC:" / "II. ĐC:" / "III. ĐC:"
  const antiphons = closed.filter((b) => b.type === 'antiphon');
  assert.equal(antiphons.length, 6, '3 divisions × (opening ĐC + closing ĐC) = 6 antiphons');
  for (const ant of antiphons) {
    assert.equal(ant.label, 'ĐC:');
    assert.equal(/^(?:I{1,3}|IV|V)\.\s*ĐC/i.test(ant.text ?? ''), false);
  }

  // Verify standalone ROMAN_DIVISION blocks appear immediately before each opening ĐC:
  const romanIndices = closed
    .map((b, idx) => (b.type === 'rubric' && b.label === 'ROMAN_DIVISION' ? { idx, text: b.text } : null))
    .filter((x): x is { idx: number; text: string | undefined } => Boolean(x));
  assert.deepEqual(
    romanIndices.map((r) => r.text),
    ['I', 'II', 'III']
  );

  for (const r of romanIndices) {
    assert.equal(closed[r.idx + 1]?.type, 'antiphon');
    assert.equal(closed[r.idx + 1]?.label, 'ĐC:');
  }

  // Verify Unit 1 closes with Doxology + repeated ĐC: BEFORE Division II starts
  assert.equal(closed[romanIndices[1].idx - 1]?.type, 'antiphon');
  assert.equal(closed[romanIndices[1].idx - 2]?.type, 'doxology');
  assert.equal(closed[romanIndices[2].idx - 1]?.type, 'antiphon');
  assert.equal(closed[romanIndices[2].idx - 2]?.type, 'doxology');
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
  assert.equal(out[2].people, 'Chúa là Đấng cứu độ chúng con!');
  assert.equal(out[3].type, 'verse');
  assert.equal(out[3].label, 'PETITION');
  assert.equal(out[3].lines?.length, 2);
  assert.ok(out[3].lines?.[1].startsWith('– để được kết hiệp'));
  assert.equal(out[3].people, 'Chúa là Đấng cứu độ chúng con!');
  assert.equal(out[4].type, 'verse');
  assert.equal(out[4].label, 'PETITION');
  assert.deepEqual(out[4].lines, ['Xin đừng để chúng con làm phiền lòng ai.']);
  assert.equal(out[4].people, 'Chúa là Đấng cứu độ chúng con!');
});

test('Lời cầu with multi-colon invitation preserves full invitation and attaches repeated response under every petition', () => {
  const raw: StructuredLiturgyBlock[] = [
    {
      type: 'paragraph',
      text: [
        'Chúng ta hãy dâng lời cầu nguyện lên Chúa Cha: Người đã ban cho ta biết mong đợi ngày Chúa Giê-su Ki-tô xuất hiện. Ta hãy thưa Người rằng:',
        'Lạy Cha, xin tỏ lòng nhân hậu với chúng con.',
        'Lạy Cha nhân từ, Cha luôn chăm sóc chúng con, – xin cho chúng con biết tỉnh thức mà trông đợi Con Cha là Chúa Giê-su Ki-tô ngự đến.',
        'Xin ban Thánh Thần làm cho Hội Thánh luôn đổi mới, – để mọi người nhận ra gương mặt nhân hậu của Cha.',
        'Xin nâng đỡ những người nghèo khổ và ưu phiền, – để họ tìm thấy niềm vui trong ơn cứu độ của Cha.',
        'Xin tha thứ mọi lỗi lầm cho các tín hữu đã qua đời, – và dẫn đưa họ vào hưởng ánh sáng vĩnh cửu.',
      ].join('\n'),
    },
  ];

  const out = normalizeDisplayBlocks(raw, 'Lời cầu');
  assert.equal(out.length, 6);
  assert.equal(out[0].type, 'paragraph');
  assert.equal(
    out[0].text,
    'Chúng ta hãy dâng lời cầu nguyện lên Chúa Cha: Người đã ban cho ta biết mong đợi ngày Chúa Giê-su Ki-tô xuất hiện. Ta hãy thưa Người rằng:'
  );
  assert.equal(out[1].type, 'rubric');
  assert.equal(out[1].label, 'INTERCESSION_RESPONSE');
  assert.equal(out[1].text, 'Lạy Cha, xin tỏ lòng nhân hậu với chúng con.');
  for (let i = 2; i < out.length; i += 1) {
    assert.equal(out[i].type, 'verse');
    assert.equal(out[i].label, 'PETITION');
    assert.equal(out[i].people, 'Lạy Cha, xin tỏ lòng nhân hậu với chúng con.');
    assert.equal(out[i].lines?.length, 2);
  }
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

test('Xướng đáp normalizer expands inline XĐ Shape A into 6 alternating turns while preserving 2-line X / Đ versicles', () => {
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

  const out = normalizeDisplayBlocks(rawCommons, 'Xướng đáp', { lang: 'vi' });
  assert.equal(out.length, 8);
  assert.deepEqual(
    out.slice(0, 6).map((b) => b.label),
    [
      'RESPONSORY_X',
      'RESPONSORY_D',
      'RESPONSORY_X',
      'RESPONSORY_D',
      'RESPONSORY_X',
      'RESPONSORY_D',
    ]
  );
  assert.equal(out[0].text, 'Giữa muôn ngàn phụ nữ, Chúa đã tuyển chọn Người,');
  assert.equal(out[1].text, 'Giữa muôn ngàn phụ nữ, Chúa đã tuyển chọn Người,');
  assert.equal(out[2].text, 'và cho Người ở trong nhà Chúa.');
  assert.equal(out[3].text, 'Chúa đã tuyển chọn Người,');
  assert.equal(
    out[4].text,
    'Vinh danh Chúa Cha và Chúa Con, cùng vinh danh Thánh Thần Thiên Chúa,'
  );
  assert.equal(out[5].text, 'Giữa muôn ngàn phụ nữ, Chúa đã tuyển chọn Người,');
  // Second block (2-line X / Đ versicle) remains untouched as 2 turns
  assert.equal(out[6].label, 'RESPONSORY_X');
  assert.equal(out[6].text, 'Tất cả những điều ấy, Đức Maria hằng ghi nhớ, (H)');
  assert.equal(out[7].label, 'RESPONSORY_D');
  assert.equal(out[7].text, 'và suy niệm trong lòng. (H)');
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

test('Standard Psalm automatically appends canonical 2-stanza Vietnamese Doxology and repeats opening ĐC:', () => {
  const raw: StructuredLiturgyBlock[] = [
    { type: 'antiphon', label: 'ĐC:', text: 'Con cái Xion, hãy nhảy mừng, vì được Chúa làm Vua hiển trị.' },
    {
      type: 'verse',
      role: 'CHOIR_1',
      lines: ['Hát lên mừng Chúa một bài ca mới,', 'ngợi khen Người trong cộng đoàn những kẻ hiếu trung.'],
    },
  ];
  const normalized = normalizeDisplayBlocks(raw, 'Tv 149');
  const enriched = enrichPsalmCanticleClosingBlocks(normalized, {
    sectionTitle: 'Tv 149',
    sectionCitation: 'Tv 149',
    lang: 'vi',
  });

  assert.equal(enriched.length, 4);
  const dox = enriched[2];
  const closingAnt = enriched[3];
  assert.equal(dox.type, 'doxology');
  assert.deepEqual(dox.lines, [
    'Vinh danh Chúa Cha và Chúa Con,',
    'cùng vinh danh Thánh Thần Thiên Chúa,',
    '',
    'tự muôn đời và chính hiện nay',
    'luôn mãi đến thiên thu vạn đại. A-men.',
  ]);
  assert.equal(closingAnt.type, 'antiphon');
  assert.equal(closingAnt.label, 'ĐC:');
  assert.equal(closingAnt.text, 'Con cái Xion, hãy nhảy mừng, vì được Chúa làm Vua hiển trị.');
});

test('Canticle of the Three Young Men (Đn 3, 57-88.56) omits Doxology, separates red rubric from final stanza, and repeats closing ĐC:', () => {
  const raw: StructuredLiturgyBlock[] = [
    {
      type: 'antiphon',
      label: 'ĐC:',
      text: 'Trong lò lửa, ba người đã đồng thanh lớn tiếng ngợi khen Thiên Chúa.',
    },
    {
      type: 'verse',
      role: 'CHOIR_1',
      lines: ['Chúc tụng Chúa đi, mọi công trình của Chúa,', 'muôn ngàn đời hãy ca tụng suy tôn.'],
    },
    {
      type: 'verse',
      role: 'CHOIR_2',
      lines: [
        'Nào chúc tụng Chúa Cha,',
        'Chúa Con, và Chúa Thánh Thần,',
        'muôn ngàn đời, xin ca tụng suy tôn.',
        '(Chú ý: không đọc kinh "Vinh Danh" cuối thánh ca',
        'này.)',
      ],
    },
  ];
  const normalized = normalizeDisplayBlocks(raw, 'Tc Đn 3,57-88.56');
  assert.equal(isDanielThreeYoungMenCanticle('Tc Đn 3,57-88.56', 'Đn 3,57-88.56', normalized), true);

  const enriched = enrichPsalmCanticleClosingBlocks(normalized, {
    sectionTitle: 'Tc Đn 3,57-88.56',
    sectionCitation: 'Đn 3,57-88.56',
    lang: 'vi',
  });

  assert.equal(enriched.some((b) => b.type === 'doxology'), false, 'Đn 3,57-88.56 must NOT include Sáng Danh');

  // Final verse stanza must NOT contain the wrapped "(Chú ý: không đọc kinh...)" lines
  const lastVerse = [...enriched].reverse().find((b) => b.type === 'verse');
  assert.ok(lastVerse && Array.isArray(lastVerse.lines));
  assert.equal(
    lastVerse.lines.some((ln) => /Chú ý|không đọc kinh|này\.\)/i.test(ln)),
    false,
    'Wrapped no-doxology rubric must be stripped from the final verse stanza'
  );

  // Dedicated NO_DOXOLOGY_RUBRIC must sit immediately before the repeated closing ĐC:
  const rubricBlock = enriched[enriched.length - 2];
  assert.equal(rubricBlock.type, 'rubric');
  assert.equal(rubricBlock.label, 'NO_DOXOLOGY_RUBRIC');
  assert.equal(rubricBlock.text, '(Chú ý: không đọc kinh "Vinh Danh" cuối thánh ca này.)');

  const closing = enriched[enriched.length - 1];
  assert.equal(closing.type, 'antiphon');
  assert.equal(
    closing.text,
    'Trong lò lửa, ba người đã đồng thanh lớn tiếng ngợi khen Thiên Chúa.'
  );
});

test('Daniel 3, 52-57 (weekday canticle) is NOT excluded and retains both Doxology and repeated ĐC:', () => {
  const raw: StructuredLiturgyBlock[] = [
    { type: 'antiphon', label: 'ĐC:', text: 'Chúc tụng Chúa là Thiên Chúa tổ phụ chúng con.' },
    {
      type: 'verse',
      role: 'CHOIR_1',
      lines: ['Chúc tụng Chúa là Thiên Chúa tổ phụ chúng con,', 'muôn ngàn đời Chúa đáng ca tụng suy tôn.'],
    },
  ];
  const normalized = normalizeDisplayBlocks(raw, 'Tc Đn 3, 52-57');
  assert.equal(isDanielThreeYoungMenCanticle('Tc Đn 3, 52-57', 'Đn 3, 52-57', normalized), false);

  const enriched = enrichPsalmCanticleClosingBlocks(normalized, {
    sectionTitle: 'Tc Đn 3, 52-57',
    sectionCitation: 'Đn 3, 52-57',
    lang: 'vi',
  });

  assert.equal(enriched[enriched.length - 2].type, 'doxology');
  assert.equal(enriched[enriched.length - 1].type, 'antiphon');
});

test('Invitatory Psalm (Tv 94/99/66/23) resolves opening ĐC: from Giáo đầu and closes with Doxology + repeated ĐC:', () => {
  const sections = [
    {
      id: 'gd',
      title: 'Giáo đầu',
      blocks: [
        { type: 'response', leader: 'Lạy Chúa Trời xin mở miệng con', people: 'Cho con cất tiếng ngợi khen Ngài.' },
        { type: 'antiphon', label: 'ĐC:', text: 'Chúa là Vua cao cả, nào ta hãy đến bái thờ Người.' },
      ] as StructuredLiturgyBlock[],
    },
    {
      id: 'inv-94',
      title: 'Thánh vịnh 94 (95)',
      citation: 'Tv 94 (95)',
      blocks: [
        { type: 'rubric', label: 'EPIGRAPH', lines: ['Lời mời gọi chúc tụng Chúa'] },
        { type: 'verse', role: 'CHOIR_1', lines: ['Hãy đến đây ta reo hò mừng Chúa,'] },
      ] as StructuredLiturgyBlock[],
    },
  ];

  const fallbackAntiphon = resolveClosingAntiphonForSection(
    sections,
    1,
    (s) => s.title,
    (s) => s.blocks,
    (s) => s.citation
  );
  assert.deepEqual(fallbackAntiphon, {
    label: 'ĐC:',
    text: 'Chúa là Vua cao cả, nào ta hãy đến bái thờ Người.',
  });

  const normalized = normalizeDisplayBlocks(sections[1].blocks, sections[1].title);
  const enriched = enrichPsalmCanticleClosingBlocks(normalized, {
    sectionTitle: sections[1].title,
    sectionCitation: sections[1].citation,
    lang: 'vi',
    fallbackAntiphon,
  });

  assert.equal(enriched[enriched.length - 2].type, 'doxology');
  assert.equal(enriched[enriched.length - 1].type, 'antiphon');
  assert.equal(
    enriched[enriched.length - 1].text,
    'Chúa là Vua cao cả, nào ta hãy đến bái thờ Người.'
  );
});

test('Gospel Canticles (Benedictus / Magnificat / Nunc Dimittis) close with Doxology + repeated ĐC:', () => {
  const sections = [
    {
      id: 'ant-ben',
      title: 'Điệp ca Thánh ca Tin Mừng',
      blocks: [
        {
          type: 'antiphon',
          label: 'ĐC:',
          text: 'Chúa đã cho xuất hiện Vị Cứu Tinh quyền thế để giúp ta.',
        },
      ] as StructuredLiturgyBlock[],
    },
    {
      id: 'ben',
      title: 'Thánh ca Tin Mừng "Chúc tụng Đức Chúa"',
      blocks: [
        { type: 'rubric', text: 'Benedictus' },
        { type: 'verse', role: 'CHOIR_1', lines: ['Chúc tụng Đức Chúa là Thiên Chúa Ítraen,'] },
      ] as StructuredLiturgyBlock[],
    },
  ];

  const fallbackAnt = resolveClosingAntiphonForSection(
    sections,
    1,
    (s) => s.title,
    (s) => s.blocks
  );
  assert.equal(fallbackAnt?.text, 'Chúa đã cho xuất hiện Vị Cứu Tinh quyền thế để giúp ta.');

  const benEnriched = enrichPsalmCanticleClosingBlocks(
    normalizeDisplayBlocks(sections[1].blocks, sections[1].title),
    {
      sectionTitle: sections[1].title,
      lang: 'vi',
      fallbackAntiphon: fallbackAnt,
    }
  );
  assert.equal(benEnriched[benEnriched.length - 2].type, 'doxology');
  assert.equal(benEnriched[benEnriched.length - 1].type, 'antiphon');
  assert.equal(
    benEnriched[benEnriched.length - 1].text,
    'Chúa đã cho xuất hiện Vị Cứu Tinh quyền thế để giúp ta.'
  );

  // Nunc Dimittis with inline opening antiphon
  const nuncRaw: StructuredLiturgyBlock[] = [
    { type: 'antiphon', label: 'ĐC:', text: 'Lạy Chúa, lúc chúng con còn thức, xin Ngài cứu vớt cho.' },
    { type: 'verse', role: 'CHOIR_1', lines: ['Muôn lạy Chúa, giờ đây theo lời Ngài đã hứa,'] },
  ];
  const nuncEnriched = enrichPsalmCanticleClosingBlocks(
    normalizeDisplayBlocks(nuncRaw, 'Tc Tin Mừng "Muôn lạy Chúa" (Nunc dimittis)'),
    { sectionTitle: 'Tc Tin Mừng "Muôn lạy Chúa" (Nunc dimittis)', lang: 'vi' }
  );
  assert.equal(nuncEnriched[nuncEnriched.length - 2].type, 'doxology');
  assert.equal(nuncEnriched[nuncEnriched.length - 1].type, 'antiphon');
  assert.equal(
    nuncEnriched[nuncEnriched.length - 1].text,
    'Lạy Chúa, lúc chúng con còn thức, xin Ngài cứu vớt cho.'
  );
});

test('Deduplication guard prevents double Doxology or double closing Antiphon on legacy data', () => {
  const legacy: StructuredLiturgyBlock[] = [
    { type: 'antiphon', label: 'ĐC:', text: 'Hãy ngợi khen Chúa.' },
    { type: 'verse', role: 'CHOIR_1', lines: ['Muôn dân ơi, hãy ca ngợi Chúa.'] },
    { type: 'doxology', text: 'Vinh danh Chúa Cha và Chúa Con, cùng vinh danh Thánh Thần Thiên Chúa.' },
    { type: 'antiphon', label: 'ĐC:', text: 'Hãy ngợi khen Chúa.' },
  ];

  const enriched = enrichPsalmCanticleClosingBlocks(normalizeDisplayBlocks(legacy, 'Tv 116'), {
    sectionTitle: 'Tv 116',
    lang: 'vi',
  });

  const doxCount = enriched.filter((b) => b.type === 'doxology').length;
  const antCount = enriched.filter((b) => b.type === 'antiphon').length;
  assert.equal(doxCount, 1, 'Must never duplicate existing Doxology');
  assert.equal(antCount, 2, 'Must keep exactly 1 opening and 1 closing Antiphon');
  assert.equal(
    enriched.find((b) => b.type === 'doxology')?.lines?.length,
    5,
    'Single-line legacy Vietnamese doxology is cleanly upgraded to 2-stanza format'
  );
});

test('Non-psalm sections (Thánh thi, Te Deum, Lời Chúa, Xướng đáp, Lời cầu, Lời nguyện, Ca vãn) are never modified', () => {
  const excludedTitles = [
    'Thánh thi',
    'Te Deum',
    'Lời Chúa (Kh 7,10.12)',
    'Xướng đáp',
    'Lời cầu',
    'Lời nguyện',
    'Kết thúc',
    'Ca vãn kính Đức Mẹ',
    'Giáo đầu',
  ];

  for (const title of excludedTitles) {
    const blocks: StructuredLiturgyBlock[] = [
      { type: 'verse', lines: ['Nội dung kinh không phải Thánh vịnh.'] },
    ];
    const enriched = enrichPsalmCanticleClosingBlocks(blocks, {
      sectionTitle: title,
      lang: 'vi',
    });
    assert.equal(
      enriched.some((b) => b.type === 'doxology'),
      false,
      `"${title}" must NOT receive Doxology`
    );
    assert.equal(enriched.length, 1, `"${title}" blocks must remain untouched`);
  }
});

test('Real KPV Sunday Week 1 Morning Prayer recovers Tv 62 C: antiphon and omits Sáng Danh on Đn 3,57-88.56', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const p1Path = path.resolve(process.cwd(), 'public/data/kpv-book/psalter-w1.json');
  const p1 = JSON.parse(fs.readFileSync(p1Path, 'utf8')) as {
    days: Array<{
      hours: Record<
        string,
        Array<{ id: string; title: string; citation?: string; blocks: StructuredLiturgyBlock[] }>
      >;
    }>;
  };

  const sunMorning = p1.days[0].hours.MORNING_PRAYER;

  // Tv 62 (dropped-cap C: recovery + Doxology + repeated ĐC:)
  const tv62 = sunMorning.find((s) => /Tv\s*62/i.test(s.title));
  assert.ok(tv62, 'Sunday Morning Prayer must have Tv 62');
  const tv62Enriched = enrichPsalmCanticleClosingBlocks(
    normalizeDisplayBlocks(tv62.blocks, tv62.title),
    { sectionTitle: tv62.title, sectionCitation: tv62.citation, lang: 'vi' }
  );
  assert.equal(tv62Enriched[0].type, 'antiphon', 'Tv 62 opening C: must recover as ĐC: antiphon');
  assert.equal(tv62Enriched[tv62Enriched.length - 2].type, 'doxology');
  assert.equal(tv62Enriched[tv62Enriched.length - 1].type, 'antiphon');
  assert.equal(tv62Enriched[tv62Enriched.length - 1].text, tv62Enriched[0].text);

  // Tc Đn 3,57-88.56 (NO Doxology, YES repeated ĐC:)
  const dn3 = sunMorning.find((s) => /Đn\s*3,57-88/i.test(s.title));
  assert.ok(dn3, 'Sunday Morning Prayer must have Tc Đn 3,57-88.56');
  const dn3Enriched = enrichPsalmCanticleClosingBlocks(
    normalizeDisplayBlocks(dn3.blocks, dn3.title),
    { sectionTitle: dn3.title, sectionCitation: dn3.citation, lang: 'vi' }
  );
  assert.equal(dn3Enriched.some((b) => b.type === 'doxology'), false);
  assert.equal(dn3Enriched[dn3Enriched.length - 1].type, 'antiphon');
  assert.equal(dn3Enriched[dn3Enriched.length - 1].text, dn3Enriched[0].text);

  // Tv 149 (YES Doxology + YES repeated ĐC:)
  const tv149 = sunMorning.find((s) => /Tv\s*149/i.test(s.title));
  assert.ok(tv149, 'Sunday Morning Prayer must have Tv 149');
  const tv149Enriched = enrichPsalmCanticleClosingBlocks(
    normalizeDisplayBlocks(tv149.blocks, tv149.title),
    { sectionTitle: tv149.title, sectionCitation: tv149.citation, lang: 'vi' }
  );
  assert.equal(tv149Enriched[tv149Enriched.length - 2].type, 'doxology');
  assert.equal(tv149Enriched[tv149Enriched.length - 1].type, 'antiphon');
});

test('Seasonal numbered antiphons (1/2/3), bare Tc Tin Mừng exclusion, and Sunday A/B/C Benedictus antiphon resolution work cleanly', () => {
  // 1. Seasonal numbered psalm antiphon ("1 Xi-on...") promotes to ĐC 1: and repeats at end
  const tv117Raw: StructuredLiturgyBlock[] = [
    {
      type: 'verse',
      role: 'CHOIR_1',
      lines: ['1 Xi-on là thành trì vững chắc của ta', 'có Đấng Cứu Độ làm tường trong luỹ ngoài. Ha-', 'lê-lui-a.'],
    },
    {
      type: 'verse',
      role: 'CHOIR_2',
      lines: ['Hãy tạ ơn Chúa vì Chúa nhân từ,', 'muôn ngàn đời Chúa vẫn trọn tình thương.'],
    },
  ];
  const tv117Enriched = enrichPsalmCanticleClosingBlocks(
    normalizeDisplayBlocks(tv117Raw, 'Ca vịnh · Tv 117'),
    { sectionTitle: 'Ca vịnh · Tv 117', lang: 'vi' }
  );
  assert.equal(tv117Enriched[0].type, 'antiphon');
  assert.equal(tv117Enriched[0].label, 'ĐC 1:');
  assert.ok(tv117Enriched[0].text?.includes('Ha-lê-lui-a.'));
  assert.equal(tv117Enriched[tv117Enriched.length - 2].type, 'doxology');
  assert.equal(tv117Enriched[tv117Enriched.length - 1].type, 'antiphon');
  assert.equal(tv117Enriched[tv117Enriched.length - 1].text, tv117Enriched[0].text);

  // 2. Bare "Tc Tin Mừng" antiphon section NEVER receives Doxology, and Benedictus repeats exact Year B antiphon
  const seasonalSections = [
    {
      id: 'tc-ant',
      title: 'Tc Tin Mừng',
      blocks: [
        {
          type: 'verse',
          lines: [
            'A Có tiếng người hô trong hoang địa : Hãy dọn sẵn con đường cho Chúa.',
            'B Ông Gio-an xuất hiện trong hoang địa vừa làm phép rửa vừa rao giảng.',
          ],
        },
        {
          type: 'verse',
          lines: ['C Có lời Thiên Chúa phán cùng con ông Da-ca-ri-a.'],
        },
      ] as StructuredLiturgyBlock[],
    },
    {
      id: 'ben',
      title: 'Thánh ca Tin Mừng "Chúc tụng Đức Chúa"',
      blocks: [
        { type: 'rubric', text: 'Benedictus' },
        { type: 'verse', lines: ['Chúc tụng Đức Chúa là Thiên Chúa Ítraen,'] },
      ] as StructuredLiturgyBlock[],
    },
  ];

  const antOnlyEnriched = enrichPsalmCanticleClosingBlocks(
    normalizeDisplayBlocks(seasonalSections[0].blocks, seasonalSections[0].title),
    { sectionTitle: seasonalSections[0].title, lang: 'vi' }
  );
  assert.equal(
    antOnlyEnriched.some((b) => b.type === 'doxology'),
    false,
    'Bare Tc Tin Mừng antiphon section must NOT receive Doxology'
  );

  const cycleBAnt = resolveClosingAntiphonForSection(
    seasonalSections,
    1,
    (s) => s.title,
    (s) => s.blocks,
    undefined,
    'B'
  );
  assert.equal(cycleBAnt?.label, 'ĐC (Năm B):');
  assert.ok(cycleBAnt?.text.includes('Ông Gio-an xuất hiện trong hoang địa'));

  const benEnriched = enrichPsalmCanticleClosingBlocks(
    normalizeDisplayBlocks(seasonalSections[1].blocks, seasonalSections[1].title),
    { sectionTitle: seasonalSections[1].title, lang: 'vi', fallbackAntiphon: cycleBAnt }
  );
  assert.equal(benEnriched[benEnriched.length - 2].type, 'doxology');
  assert.equal(benEnriched[benEnriched.length - 1].type, 'antiphon');
  assert.equal(benEnriched[benEnriched.length - 1].label, 'ĐC (Năm B):');
});

test('Real 08/12 (Immaculate Conception) Evening Prayer II eliminates phantom Ca vịnh and pairs ĐC 1/2/3 with Tv 121, Tv 126, and Tc Ep 1,3-10', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const s12Path = path.resolve(process.cwd(), 'public/data/kpv-book/sanctorale-12.json');
  const s12 = JSON.parse(fs.readFileSync(s12Path, 'utf8')) as {
    entriesByDate: Record<
      string,
      Array<{
        hours: Record<
          string,
          Array<{ id: string; title: string; citation?: string; blocks: StructuredLiturgyBlock[] }>
        >;
      }>
    >;
  };

  const rawEp2 = s12.entriesByDate['12-08'][0].hours.EVENING_PRAYER_2;
  const aligned = realignPdfHourSectionAntiphons(rawEp2);

  // Must NEVER leave a phantom bare "Ca vịnh" section
  assert.equal(
    aligned.some((s) => /^Ca\s+[Vv][iị]nh$/i.test(s.title.trim())),
    false,
    'Phantom standalone "Ca vịnh" section must be removed'
  );

  // Idempotency check
  const alignedTwice = realignPdfHourSectionAntiphons(aligned);
  assert.deepEqual(alignedTwice, aligned, 'realignPdfHourSectionAntiphons must be idempotent');

  const expectedPairs = [
    {
      titleRe: /Tv\s*121/i,
      label: 'ĐC 1:',
      startsWith: 'Lạy Đức Maria, Mẹ xinh đẹp tuyệt vời',
      mustNotContain: 'Mẹ là vinh hiển',
    },
    {
      titleRe: /Tv\s*126/i,
      label: 'ĐC 2:',
      startsWith: 'Mẹ là vinh hiển của Giêrusalem',
      mustNotContain: 'Áo Mẹ trắng như tuyết',
    },
    {
      titleRe: /Tc\s*Ep\s*1,3-10/i,
      label: 'ĐC 3:',
      startsWith: 'Áo Mẹ trắng như tuyết',
      mustNotContain: '',
    },
  ];

  for (const exp of expectedPairs) {
    const idx = aligned.findIndex((s) => exp.titleRe.test(s.title));
    assert.ok(idx >= 0, `Must contain section matching ${exp.titleRe}`);
    const sec = aligned[idx];
    const norm = normalizeDisplayBlocks(sec.blocks, sec.title);
    const fallback = resolveClosingAntiphonForSection(
      aligned,
      idx,
      (s) => s.title,
      (s) => s.blocks,
      (s) => s.citation
    );
    const enriched = enrichPsalmCanticleClosingBlocks(norm, {
      sectionTitle: sec.title,
      sectionCitation: sec.citation,
      lang: 'vi',
      fallbackAntiphon: fallback,
    });

    assert.equal(enriched[0].type, 'antiphon', `${sec.title} must open with an antiphon`);
    assert.equal(enriched[0].label, exp.label);
    assert.ok(
      enriched[0].text?.startsWith(exp.startsWith),
      `${sec.title} opening antiphon must be stripped of raw leading number and start with "${exp.startsWith}"`
    );

    // Must end with Doxology + repeated identical Antiphon
    assert.equal(enriched[enriched.length - 2].type, 'doxology', `${sec.title} must end with Doxology`);
    assert.equal(enriched[enriched.length - 1].type, 'antiphon', `${sec.title} must repeat closing ĐC`);
    assert.equal(enriched[enriched.length - 1].label, exp.label);
    assert.equal(enriched[enriched.length - 1].text, enriched[0].text);

    if (exp.mustNotContain) {
      const bodyText = enriched
        .slice(1, -2)
        .flatMap((b) => b.lines ?? (b.text ? [b.text] : []))
        .join(' ');
      assert.equal(
        bodyText.includes(exp.mustNotContain),
        false,
        `${sec.title} body must NOT contain leaked next antiphon "${exp.mustNotContain}"`
      );
    }
  }
});

test('Real 08/12 Morning Prayer extracts ĐC 1 from Thánh thi, pairs ĐC 1/2/3 cleanly, and omits Doxology only on Tc Đn 3,57-88.56', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const s12Path = path.resolve(process.cwd(), 'public/data/kpv-book/sanctorale-12.json');
  const s12 = JSON.parse(fs.readFileSync(s12Path, 'utf8')) as {
    entriesByDate: Record<
      string,
      Array<{
        hours: Record<
          string,
          Array<{ id: string; title: string; citation?: string; blocks: StructuredLiturgyBlock[] }>
        >;
      }>
    >;
  };

  const aligned = realignPdfHourSectionAntiphons(s12.entriesByDate['12-08'][0].hours.MORNING_PRAYER);

  // Thánh thi must NOT keep leaked "1 Mẹ trong trắng biết bao..."
  const hymn = aligned.find((s) => /^Thánh\s+thi$/i.test(s.title));
  assert.ok(hymn, 'Must have Thánh thi');
  const hymnText = hymn.blocks.flatMap((b) => b.lines ?? (b.text ? [b.text] : [])).join(' ');
  assert.equal(hymnText.includes('Mẹ trong trắng biết bao'), false, 'Thánh thi must not keep ĐC 1');

  // Tv 62: ĐC 1 + Doxology + ĐC 1
  const tv62 = aligned.find((s) => /Tv\s*62/i.test(s.title))!;
  const tv62Enr = enrichPsalmCanticleClosingBlocks(normalizeDisplayBlocks(tv62.blocks, tv62.title), {
    sectionTitle: tv62.title,
    sectionCitation: tv62.citation,
    lang: 'vi',
  });
  assert.equal(tv62Enr[0].type, 'antiphon');
  assert.equal(tv62Enr[0].label, 'ĐC 1:');
  assert.ok(tv62Enr[0].text?.startsWith('Mẹ trong trắng biết bao'));
  assert.equal(tv62Enr[tv62Enr.length - 2].type, 'doxology');
  assert.equal(tv62Enr[tv62Enr.length - 1].text, tv62Enr[0].text);

  // Tc Đn 3,57-88.56: ĐC 2 + NO Doxology + ĐC 2
  const dn3 = aligned.find((s) => /Đn\s*3,57-88/i.test(s.title))!;
  const dn3Enr = enrichPsalmCanticleClosingBlocks(normalizeDisplayBlocks(dn3.blocks, dn3.title), {
    sectionTitle: dn3.title,
    sectionCitation: dn3.citation,
    lang: 'vi',
  });
  assert.equal(dn3Enr[0].type, 'antiphon');
  assert.equal(dn3Enr[0].label, 'ĐC 2:');
  assert.ok(dn3Enr[0].text?.startsWith('Lạy Đức Trinh Nữ Maria'));
  assert.equal(dn3Enr.some((b) => b.type === 'doxology'), false, 'Đn 3,57-88.56 must omit Doxology');
  assert.equal(dn3Enr[dn3Enr.length - 1].type, 'antiphon');
  assert.equal(dn3Enr[dn3Enr.length - 1].text, dn3Enr[0].text);

  // Tv 149: ĐC 3 + Doxology + ĐC 3
  const tv149 = aligned.find((s) => /Tv\s*149/i.test(s.title))!;
  const tv149Enr = enrichPsalmCanticleClosingBlocks(normalizeDisplayBlocks(tv149.blocks, tv149.title), {
    sectionTitle: tv149.title,
    sectionCitation: tv149.citation,
    lang: 'vi',
  });
  assert.equal(tv149Enr[0].type, 'antiphon');
  assert.equal(tv149Enr[0].label, 'ĐC 3:');
  assert.ok(tv149Enr[0].text?.startsWith('Lạy Trinh Nữ chẳng mắc tội truyền'));
  assert.equal(tv149Enr[tv149Enr.length - 2].type, 'doxology');
  assert.equal(tv149Enr[tv149Enr.length - 1].text, tv149Enr[0].text);
});

test('Inline trailing numbered antiphons glued to previous psalm verses (09/08) and Common of Pastors (27/09) realign cleanly', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');

  // 1. 09-08 Birth of Mary (inline trailing "2 ..." / "3 ..." glued onto bottom of previous psalm stanza)
  const s09 = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'public/data/kpv-book/sanctorale-09.json'), 'utf8')
  ) as {
    entriesByDate: Record<
      string,
      Array<{
        hours: Record<
          string,
          Array<{ id: string; title: string; citation?: string; blocks: StructuredLiturgyBlock[] }>
        >;
      }>
    >;
  };
  const ep0908 = realignPdfHourSectionAntiphons(s09.entriesByDate['09-08'][0].hours.EVENING_PRAYER_2);
  const psalms0908 = ep0908.filter(
    (s) => /^(?:Ca\s+vịnh\s*·\s*Tv|Tv|Tc)\s/i.test(s.title) && !/Tin\s+Mừng/i.test(s.title)
  );
  assert.equal(psalms0908.length, 3);
  for (const sec of psalms0908) {
    const enr = enrichPsalmCanticleClosingBlocks(normalizeDisplayBlocks(sec.blocks, sec.title), {
      sectionTitle: sec.title,
      sectionCitation: sec.citation,
      lang: 'vi',
    });
    assert.equal(enr[0].type, 'antiphon', `09-08 psalm ${sec.title} must start with antiphon`);
    assert.equal(enr[enr.length - 2].type, 'doxology', `09-08 psalm ${sec.title} must have Doxology`);
    assert.equal(enr[enr.length - 1].type, 'antiphon', `09-08 psalm ${sec.title} must repeat closing ĐC`);
    assert.equal(enr[enr.length - 1].text, enr[0].text);
  }

  // Synthetic check: inline numbered antiphon "2 ..." glued onto the bottom of previous psalm's last verse
  const inlineGlued = realignPdfHourSectionAntiphons([
    {
      id: 'ps1',
      title: 'Tv 121',
      blocks: [
        { type: 'antiphon', label: 'ĐC 1:', text: 'Điệp ca một.' },
        {
          type: 'verse',
          role: 'CHOIR_1',
          lines: [
            'Vì đền thờ Đức Chúa, Thiên Chúa chúng ta,',
            'tôi chúc cho thành đạt mọi điều tốt lành.',
            '2 Mẹ là vinh hiển của Giêrusalem,',
            'là niềm vui của Ítraen.',
          ],
        },
      ],
    },
    {
      id: 'ps2',
      title: 'Tv 126',
      blocks: [
        {
          type: 'verse',
          role: 'CHOIR_1',
          lines: ['Ví như Chúa chẳng xây nhà,', 'thợ nề vất vả cũng là uổng công.'],
        },
      ],
    },
  ]);
  assert.equal(inlineGlued[0].blocks[1].lines?.length, 2, 'Glued ĐC 2 lines must be stripped from Tv 121');
  assert.equal(inlineGlued[1].blocks[0].type, 'antiphon');
  assert.equal(inlineGlued[1].blocks[0].label, 'ĐC 2:');
  assert.equal(
    inlineGlued[1].blocks[0].text,
    'Mẹ là vinh hiển của Giêrusalem, là niềm vui của Ítraen.'
  );

  // 2. Common of Pastors (THANH_MUC_TU, used for 27/09 St. Vincent de Paul)
  const commons = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'public/data/kpv-book/commons.json'), 'utf8')
  ) as {
    items: Record<
      string,
      {
        hours: Record<
          string,
          Array<{ id: string; title: string; citation?: string; blocks: StructuredLiturgyBlock[] }>
        >;
      }
    >;
  };
  const pastorsEp2 = realignPdfHourSectionAntiphons(commons.items.THANH_MUC_TU.hours.EVENING_PRAYER_2);
  const tcKh = pastorsEp2.find((s) => /Tc\s*Kh\s*15/i.test(s.title));
  assert.ok(tcKh, 'Common of Pastors Evening Prayer II must include Tc Kh 15,3-4');
  const tcKhEnr = enrichPsalmCanticleClosingBlocks(normalizeDisplayBlocks(tcKh.blocks, tcKh.title), {
    sectionTitle: tcKh.title,
    sectionCitation: tcKh.citation,
    lang: 'vi',
  });
  assert.equal(tcKhEnr[0].type, 'antiphon');
  assert.equal(tcKhEnr[tcKhEnr.length - 2].type, 'doxology', 'Tc Kh 15,3-4 must receive Doxology');
  assert.equal(tcKhEnr[tcKhEnr.length - 1].type, 'antiphon', 'Tc Kh 15,3-4 must repeat closing ĐC');
  assert.equal(tcKhEnr[tcKhEnr.length - 1].text, tcKhEnr[0].text);
});

test('Compline Marian Antiphon compact labels match exact Vietnamese + Latin specifications', async () => {
  const { COMPLINE_MARIAN_ANTIPHONS, COMPLINE_MARIAN_ORDER } = await import(
    '../data/hour-supplements'
  );
  const rendered = COMPLINE_MARIAN_ORDER.map((id) => {
    const def = COMPLINE_MARIAN_ANTIPHONS[id];
    return `${def.shortLabelByLang.vi} · ${def.latinTitle}`;
  });
  assert.deepEqual(rendered, [
    '1. Kính chào Đức Nữ Vương · Salve Regina',
    '2. Lạy Mẫu Nghi cao cả · Alma Redemptoris',
    '3. Kính lạy Bà, Vị Nữ Hoàng · Ave Regina Caelorum',
    '4. Lạy Đức Mẹ Chúa Trời · Sub tuum praesidium',
    '5. Mừng vui lên (Mùa Phục Sinh) · Regina Caeli',
  ]);
});

test('Scripture Reading normalizer strips weekday prefixes, extracts parenthetical/standalone citations cleanly, and sweeps all KPV JSON archives', async () => {
  const {
    isScriptureReadingTitle,
    normalizeHourSectionItemReadings,
    normalizePdfHourReadingSections,
    normalizeScriptureReadingData,
  } = await import('./liturgy-block-format');

  // 1. Exact seasonal Advent Wednesday example: "Thứ Tư (Is 7,14b-15) Này đây Trinh Nữ sẽ thụ thai..."
  const advWed = normalizeScriptureReadingData({
    title: 'Lời Chúa',
    blocks: [
      {
        type: 'paragraph',
        text: 'Thứ Tư (Is 7,14b-15) Này đây Trinh Nữ sẽ thụ thai và sinh hạ con trai, đặt tên là Em-ma-nu-en.',
      },
    ],
  });
  assert.equal(advWed.title, 'Lời Chúa');
  assert.equal(advWed.citation, 'Is 7,14b-15');
  assert.equal(
    advWed.blocks[0]?.text,
    'Này đây Trinh Nữ sẽ thụ thai và sinh hạ con trai, đặt tên là Em-ma-nu-en.'
  );

  // 2. All weekday prefixes + "x 1Cr 1,7b-9" + NEVER strip genuine scripture "Ngày đó..."
  const advSat = normalizeScriptureReadingData({
    title: 'Lời Chúa',
    blocks: [
      {
        type: 'paragraph',
        text: 'Thứ Bảy (Is 4,2) Ngày đó, chồi non Đức Chúa cho mọc lên sẽ là vinh quang và danh dự.',
      },
    ],
  });
  assert.equal(advSat.citation, 'Is 4,2');
  assert.equal(
    advSat.blocks[0]?.text,
    'Ngày đó, chồi non Đức Chúa cho mọc lên sẽ là vinh quang và danh dự.'
  );

  const advTue = normalizeScriptureReadingData({
    title: 'Lời Chúa',
    blocks: [
      {
        type: 'paragraph',
        text: 'Thứ Ba (x 1Cr 1,7b-9) Chúng ta mong đợi ngày Đức Giê-su Ki-tô, Chúa chúng ta.',
      },
    ],
  });
  assert.equal(advTue.citation, 'x. 1Cr 1,7b-9');
  assert.equal(
    advTue.blocks[0]?.text,
    'Chúng ta mong đợi ngày Đức Giê-su Ki-tô, Chúa chúng ta.'
  );

  // 3. Title-embedded citations & Bài đọc I / Bài đọc II canonicalization + fixing "1 Rm 5,12-21" artifact
  const commonReading = normalizeScriptureReadingData({
    title: 'Lời Chúa (Rm 8,28-30)',
    citation: 'Rm 8,28-30',
    blocks: [{ type: 'paragraph', text: 'Chúng ta biết rằng: Thiên Chúa làm cho mọi sự đều sinh lợi ích.' }],
  });
  assert.equal(commonReading.title, 'Lời Chúa');
  assert.equal(commonReading.citation, 'Rm 8,28-30');

  const oor1 = normalizeScriptureReadingData({
    title: 'Bài đọc 1 Rm 5,12-21',
    citation: '1 Rm 5,12-21',
    blocks: [{ type: 'paragraph', text: 'Ở đâu tội lỗi đã lan tràn, ở đó ân sủng còn chứa chan gấp bội.' }],
  });
  assert.equal(oor1.title, 'Bài đọc I');
  assert.equal(oor1.citation, 'Rm 5,12-21');

  const oor1Dash = normalizeScriptureReadingData({
    title: 'Bài đọc 1 – 1Cr 2,1-16',
    citation: '1Cr 2,1-16',
    blocks: [{ type: 'paragraph', text: 'Mầu nhiệm Thiên Chúa.' }],
  });
  assert.equal(oor1Dash.title, 'Bài đọc I');
  assert.equal(oor1Dash.citation, '1Cr 2,1-16');

  const oor2Patristic = normalizeScriptureReadingData({
    title: 'Bài đọc 2 (Thánh Âu-tinh, Bài giảng 12)',
    blocks: [{ type: 'paragraph', text: 'Anh em thân mến, hãy vui mừng trong Chúa.' }],
  });
  assert.equal(oor2Patristic.title, 'Bài đọc II');
  assert.equal(oor2Patristic.citation, 'Thánh Âu-tinh, Bài giảng 12');

  // 4. Standalone citation-only block + standalone weekday block (Christmas Octave pattern)
  const standaloneBlocks = normalizeScriptureReadingData({
    title: 'Lời Chúa',
    blocks: [
      { type: 'paragraph', text: 'Ngày 2' },
      { type: 'paragraph', text: 'Pl 3,20b-21' },
      { type: 'paragraph', text: 'Quê hương chúng ta ở trên trời.' },
    ],
  });
  assert.equal(standaloneBlocks.citation, 'Pl 3,20b-21');
  assert.equal(standaloneBlocks.blocks.length, 1);
  assert.equal(standaloneBlocks.blocks[0]?.text, 'Quê hương chúng ta ở trên trời.');

  // 5. HourSectionItem idempotency & non-reading sections untouched
  const items = [
    {
      id: 'r1',
      titleByLang: { vi: 'Lời Chúa (1 Pr 5,1-4)' },
      blocksByLang: {
        vi: [{ type: 'paragraph' as const, text: 'Chúa Nhật (1 Pr 5,1-4) Cùng các bậc kỳ mục trong anh em...' }],
      },
    },
    {
      id: 'p1',
      titleByLang: { vi: 'Lời nguyện' },
      blocksByLang: {
        vi: [{ type: 'paragraph' as const, text: 'Lạy Chúa, xin ban ơn cho chúng con.' }],
      },
    },
  ];
  const once = normalizeHourSectionItemReadings(items, 'vi');
  const twice = normalizeHourSectionItemReadings(once, 'vi');
  assert.deepEqual(twice, once, 'normalizeHourSectionItemReadings must be idempotent');
  assert.equal(once[0].titleByLang.vi, 'Lời Chúa');
  assert.equal(once[0].citation, '1 Pr 5,1-4');
  assert.equal(once[0].blocksByLang.vi[0].text, 'Cùng các bậc kỳ mục trong anh em...');
  assert.equal(once[1].titleByLang.vi, 'Lời nguyện');

  // 6. Full sweep over every KPV JSON file in public/data/kpv-book
  const fs = await import('node:fs');
  const path = await import('node:path');
  const kpvDir = path.resolve(process.cwd(), 'public/data/kpv-book');
  let readingCount = 0;
  const checkList = (
    file: string,
    secs: Array<{ id: string; title: string; citation?: string; blocks: StructuredLiturgyBlock[] }>
  ) => {
    const normalized = normalizePdfHourReadingSections(secs);
    for (const sec of normalized) {
      if (!isScriptureReadingTitle(sec.title)) continue;
      readingCount += 1;
      assert.equal(
        /\([^)]*\d[^)]*\)\s*$/.test(sec.title),
        false,
        `${file}: Reading title "${sec.title}" must not retain parenthetical scripture citation`
      );
      if (sec.citation) {
        assert.equal(
          /^[()]|[()]$/.test(sec.citation),
          false,
          `${file}: Citation "${sec.citation}" must not keep wrapping parentheses`
        );
      }
      const firstText = (sec.blocks[0]?.text ?? '').trim();
      assert.equal(
        /^(?:Thứ\s+(?:Hai|Ba|Tư|Năm|Sáu|Bảy|[2-7])|Chúa\s+Nhật)\s*(?:[:.,\-–—(]|\s)/i.test(firstText),
        false,
        `${file}: Reading body must not start with redundant weekday prefix: "${firstText.slice(0, 60)}"`
      );
    }
  };

  for (const file of fs.readdirSync(kpvDir)) {
    if (!file.endsWith('.json') || file === 'index.json') continue;
    const raw = JSON.parse(fs.readFileSync(path.join(kpvDir, file), 'utf8')) as Record<string, any>;
    if (raw.days) {
      for (const dv of Object.values<any>(raw.days)) {
        if (Array.isArray(dv.sections)) checkList(file, dv.sections);
        if (dv.hours) for (const hv of Object.values<any>(dv.hours)) if (Array.isArray(hv)) checkList(file, hv);
      }
    }
    if (raw.items) {
      for (const iv of Object.values<any>(raw.items)) {
        if (iv.hours) for (const hv of Object.values<any>(iv.hours)) if (Array.isArray(hv)) checkList(file, hv);
      }
    }
    if (Array.isArray(raw.entries)) {
      for (const e of raw.entries) {
        if (e.hours) for (const hv of Object.values<any>(e.hours)) if (Array.isArray(hv)) checkList(file, hv);
      }
    }
    if (raw.entriesByDate) {
      for (const list of Object.values<any>(raw.entriesByDate)) {
        for (const e of list) {
          if (e.hours) for (const hv of Object.values<any>(e.hours)) if (Array.isArray(hv)) checkList(file, hv);
        }
      }
    }
  }
  assert.ok(readingCount >= 200, `Expected full KPV archive sweep to validate >=200 readings, checked ${readingCount}`);
});

test('Gospel Canticle opening antiphons normalize into ĐC: antiphon blocks, strip weekday numbers (1.-7., 1--7-, 2- ĐC:), and match closing ĐC: word-for-word', () => {
  // 1. Exact Thursday Advent case: "5. Tôi đợi chờ Chúa cứu độ tôi..."
  const sections = [
    {
      id: 'tc-ant',
      title: 'Tc Tin Mừng',
      blocks: [
        {
          type: 'verse' as const,
          role: 'CHOIR_1' as const,
          lines: [
            '5. Tôi đợi chờ Chúa cứu độ tôi',
            'và khi Người gần tới, lòng tôi càng hy vọng.',
          ],
        },
      ],
    },
    {
      id: 'ben',
      title: 'Thánh ca Tin Mừng "Chúc tụng Đức Chúa" (Benedictus)',
      blocks: [
        { type: 'rubric' as const, text: 'Benedictus' },
        { type: 'verse' as const, lines: ['Chúc tụng Đức Chúa là Thiên Chúa Ít-ra-en,'] },
      ],
    },
  ];

  const openingBlocks = normalizeDisplayBlocks(sections[0].blocks, sections[0].title);
  assert.equal(openingBlocks.length, 1);
  assert.equal(openingBlocks[0].type, 'antiphon');
  assert.equal(openingBlocks[0].label, 'ĐC:');
  assert.equal(
    openingBlocks[0].text,
    'Tôi đợi chờ Chúa cứu độ tôi và khi Người gần tới, lòng tôi càng hy vọng.'
  );

  const closingRef = resolveClosingAntiphonForSection(
    sections,
    1,
    (s) => s.title,
    (s) => s.blocks
  );
  const benEnriched = enrichPsalmCanticleClosingBlocks(
    normalizeDisplayBlocks(sections[1].blocks, sections[1].title),
    { sectionTitle: sections[1].title, lang: 'vi', fallbackAntiphon: closingRef }
  );
  const closingBlock = benEnriched[benEnriched.length - 1];
  assert.equal(closingBlock.type, 'antiphon');
  assert.equal(closingBlock.label, openingBlocks[0].label);
  assert.equal(
    closingBlock.text,
    openingBlocks[0].text,
    'Opening ĐC: and closing ĐC: must match word-for-word'
  );

  // 2. All weekday prefix variants (1.-7., 4-, 6 -, 7-, 2- ĐC:, 5. ĐC:, unnumbered)
  assert.equal(
    cleanGospelCanticleAntiphonText('1. Hãy ngước đầu lên.'),
    'Hãy ngước đầu lên.'
  );
  assert.equal(
    cleanGospelCanticleAntiphonText('4- Khi ăn chay, anh em chớ làm bộ rầu rĩ.'),
    'Khi ăn chay, anh em chớ làm bộ rầu rĩ.'
  );
  assert.equal(
    cleanGospelCanticleAntiphonText('6 - Này Thiên Chúa làm người. Ha- lê-lui-a.'),
    'Này Thiên Chúa làm người. Ha-lê-lui-a.'
  );
  assert.equal(
    cleanGospelCanticleAntiphonText('7- Chưa hề có ai ăn nói được như ông này.'),
    'Chưa hề có ai ăn nói được như ông này.'
  );
  assert.equal(
    cleanGospelCanticleAntiphonText('2- ĐC: Mau chạy về báo cho môn đệ biết: Chúa đã sống lại rồi.'),
    'Mau chạy về báo cho môn đệ biết: Chúa đã sống lại rồi.'
  );
  assert.equal(
    cleanGospelCanticleAntiphonText('5. ĐC: Chúa Giêsu hiện diện, đứng giữa các môn đệ.'),
    'Chúa Giêsu hiện diện, đứng giữa các môn đệ.'
  );

  // 3. Easter "2- ĐC:" inside bare verse promotes to clean ĐC: antiphon block
  const easterOpening = normalizeDisplayBlocks(
    [
      {
        type: 'verse',
        lines: ['2- ĐC: Mau chạy về báo cho môn đệ biết:', 'Chúa đã sống lại rồi. Haleluia.'],
      },
    ],
    'Tc Tin Mừng'
  );
  assert.equal(easterOpening.length, 1);
  assert.equal(easterOpening[0].type, 'antiphon');
  assert.equal(easterOpening[0].label, 'ĐC:');
  assert.equal(
    easterOpening[0].text,
    'Mau chạy về báo cho môn đệ biết: Chúa đã sống lại rồi. Haleluia.'
  );

  // 4. Multi-cycle Sunday A/B/C: with sundayCycle picks exact cycle; without renders all 3 as antiphon blocks
  const sundayBlocks: StructuredLiturgyBlock[] = [
    {
      type: 'verse',
      lines: [
        'A Nếu chủ nhà biết được vào canh nào kẻ trộm sẽ đến.',
        'B Anh em phải canh thức vì anh em không biết khi nào chủ nhà đến.',
      ],
    },
    {
      type: 'verse',
      lines: ['C Hãy đứng thẳng và ngẩng đầu lên, vì anh em sắp được giải thoát.'],
    },
  ];
  const sundayYearB = normalizeDisplayBlocks(sundayBlocks, 'Tc Tin Mừng', { sundayCycle: 'B' });
  assert.equal(sundayYearB.length, 1);
  assert.equal(sundayYearB[0].type, 'antiphon');
  assert.equal(sundayYearB[0].label, 'ĐC (Năm B):');
  assert.ok(sundayYearB[0].text?.startsWith('Anh em phải canh thức'));

  const sundayAllCycles = normalizeDisplayBlocks(sundayBlocks, 'Tc Tin Mừng');
  assert.equal(sundayAllCycles.length, 3);
  assert.deepEqual(
    sundayAllCycles.map((b) => [b.type, b.label]),
    [
      ['antiphon', 'ĐC (Năm A):'],
      ['antiphon', 'ĐC (Năm B):'],
      ['antiphon', 'ĐC (Năm C):'],
    ]
  );

  // 5. Guards: page-ref placeholder is untouched
  const placeholder = normalizeDisplayBlocks(
    [{ type: 'paragraph', text: '1-10 11-20 21 – 29 30 - 34' }],
    'Tc Tin Mừng'
  );
  assert.equal(placeholder[0].type, 'paragraph');
});

test('Full seasonal KPV corpus sweep: every Tc Tin Mừng antiphon section normalizes to antiphon block with zero leading day numbers', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const kpvDir = path.resolve(process.cwd(), 'public/data/kpv-book');
  let checked = 0;

  for (const file of ['season-advent-christmas.json', 'season-lent.json', 'season-easter.json']) {
    const raw = JSON.parse(fs.readFileSync(path.join(kpvDir, file), 'utf8')) as Record<string, any>;
    const walk = (node: any) => {
      if (!node || typeof node !== 'object') return;
      if (Array.isArray(node)) {
        node.forEach(walk);
        return;
      }
      if (
        typeof node.title === 'string' &&
        /^Tc\s+Tin\s+Mừng/i.test(node.title.trim()) &&
        Array.isArray(node.blocks) &&
        node.blocks.length > 0
      ) {
        const normalized = normalizeDisplayBlocks(node.blocks, node.title);
        const hasAntiphon = normalized.some((b) => b.type === 'antiphon');
        assert.ok(hasAntiphon, `${file} (${node.title}) must normalize to antiphon block`);
        for (const b of normalized) {
          if (b.type === 'antiphon' && b.text) {
            assert.equal(
              /^[1-7]\s*[.\-–—]/.test(b.text),
              false,
              `${file}: Opening antiphon must not retain leading day number: "${b.text.slice(0, 60)}"`
            );
            assert.equal(
              /^[1-7]\s*[.\-–—]/.test(b.label ?? ''),
              false,
              `${file}: Opening antiphon label must not retain weekday number: "${b.label}"`
            );
          }
        }
        checked++;
      }
      for (const v of Object.values(node)) walk(v);
    };
    walk(raw);
  }
  assert.ok(checked >= 150, `Expected >=150 seasonal Tc Tin Mừng antiphons checked, got ${checked}`);
});






