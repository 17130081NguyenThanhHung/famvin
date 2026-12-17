import test from 'node:test';
import assert from 'node:assert/strict';
import {
  composePsalmodySectionsWithAntiphons,
  extractAntiphonsFromSections,
  extractPsalmContentBlocks,
  findPsalmodySectionIndices,
  isPsalmodyHour,
  isPsalmodySectionTitle,
  resolvePsalmodyAntiphonsByPriority,
  type PsalmodySectionLike,
} from './psalmody-antiphon-composer';

test('isPsalmodyHour, isPsalmodySectionTitle, and findPsalmodySectionIndices separate Invitatory by position while keeping Tv 99 in Psalmody', () => {
  assert.equal(isPsalmodyHour('OFFICE_OF_READINGS'), true);
  assert.equal(isPsalmodyHour('MORNING_PRAYER'), true);
  assert.equal(isPsalmodyHour('EVENING_PRAYER_1'), true);
  assert.equal(isPsalmodyHour('EVENING_PRAYER_2'), true);
  assert.equal(isPsalmodyHour('MIDDAY_TERCE'), false);
  assert.equal(isPsalmodyHour('NIGHT_PRAYER'), false);

  assert.equal(isPsalmodySectionTitle('Tv 92 (93)'), true);
  assert.equal(isPsalmodySectionTitle('Tc Đn 3, 57-88.56'), true);
  assert.equal(isPsalmodySectionTitle('Tv 148'), true);
  assert.equal(isPsalmodySectionTitle('Tv 99'), true);
  assert.equal(isPsalmodySectionTitle('Ca vịnh · Tv 109 (110)'), true);
  assert.equal(isPsalmodySectionTitle('Giáo đầu'), false);
  assert.equal(isPsalmodySectionTitle('Tc Tin Mừng'), false);
  assert.equal(isPsalmodySectionTitle('Thánh ca Tin Mừng "Chúc tụng Đức Chúa"'), false);
  assert.equal(isPsalmodySectionTitle('Thánh thi'), false);

  // Position-aware check: Tv 94 before Thánh thi is Invitatory (excluded), while Tv 99 after Thánh thi is Psalm 3 (included)
  const fridayMorningSections: PsalmodySectionLike[] = [
    { id: 'gd', title: 'Giáo đầu', blocks: [] },
    { id: 'inv', title: 'Tv 94', blocks: [{ type: 'verse', lines: ['Hãy đến đây ta reo hò mừng Chúa'] }] },
    { id: 'hymn', title: 'Thánh thi', blocks: [{ type: 'verse', lines: ['Đã vang dội'] }] },
    { id: 'p1', title: 'Tv 50', blocks: [{ type: 'antiphon', text: 'OT 1' }, { type: 'verse', lines: ['Lạy Thiên Chúa'] }] },
    { id: 'p2', title: 'Tc Kb 3,2-4', blocks: [{ type: 'antiphon', text: 'OT 2' }, { type: 'verse', lines: ['Lạy Đức Chúa'] }] },
    { id: 'p3', title: 'Tv 99', blocks: [{ type: 'antiphon', text: 'Chính Chúa là Thượng Đế' }, { type: 'verse', lines: ['Tung hô Chúa'] }] },
    { id: 'gospel', title: 'Tc Tin Mừng', blocks: [{ type: 'antiphon', text: 'Benedictus' }] },
  ];
  assert.deepEqual(findPsalmodySectionIndices(fridayMorningSections), [3, 4, 5]);
});

test('resolvePsalmodyAntiphonsByPriority enforces strict 3-tier GILH precedence (Solemnity/Feast > Seasonal Proper > Psalter Default)', () => {
  const feastAnts = ['ĐC Lễ Trọng 1', 'ĐC Lễ Trọng 2', 'ĐC Lễ Trọng 3'];
  const seasonalAnts = ['ĐC Mùa Vọng 1', 'ĐC Mùa Vọng 2', 'ĐC Mùa Vọng 3'];

  const tier1 = resolvePsalmodyAntiphonsByPriority({
    solemnityOrFeastAntiphons: feastAnts,
    seasonalProperAntiphons: seasonalAnts,
    solemnityLabel: 'Lễ Trọng',
    seasonalLabel: 'Chúa Nhật III Mùa Vọng',
  });
  assert.equal(tier1.tier, 'SOLEMNITY_OR_FEAST');
  assert.deepEqual(tier1.antiphons, feastAnts);

  const tier2 = resolvePsalmodyAntiphonsByPriority({
    solemnityOrFeastAntiphons: null,
    seasonalProperAntiphons: seasonalAnts,
    seasonalLabel: 'Chúa Nhật III Mùa Vọng',
  });
  assert.equal(tier2.tier, 'SEASONAL_PROPER');
  assert.deepEqual(tier2.antiphons, seasonalAnts);

  const tier3 = resolvePsalmodyAntiphonsByPriority({
    solemnityOrFeastAntiphons: undefined,
    seasonalProperAntiphons: undefined,
  });
  assert.equal(tier3.tier, 'PSALTER_DEFAULT');
  assert.equal(tier3.antiphons, null);
});

test('composePsalmodySectionsWithAntiphons completely strips baked-in Ordinary Time antiphons while preserving 100% of psalm verses', () => {
  const psalterMorning: PsalmodySectionLike[] = [
    {
      id: 'hymn',
      title: 'Thánh thi',
      blocks: [{ type: 'verse', lines: ['Đã vang rền một thanh âm trong trẻo'] }],
    },
    {
      id: 'p1',
      title: 'Tv 92 (93)',
      blocks: [
        { type: 'antiphon', label: 'ĐC:', text: 'Chúa oai hùng ngự trị chốn cao xanh. Halêluia.' },
        { type: 'antiphon', label: 'ĐC Mùa Chay:', text: 'Điệp ca dự phòng cần được gỡ sạch.' },
        { type: 'verse', lines: ['Chúa là Vua hiển trị, Người mặc uy phong,'] },
        { type: 'verse', lines: ['Chúa mặc dũng lực làm đai thắt lưng.'] },
      ],
    },
    {
      id: 'p2',
      title: 'Tc Đn 3, 57-88.56',
      blocks: [
        { type: 'paragraph', text: '2 Toàn thể công trình của Chúa, hãy chúc tụng Chúa.' },
        { type: 'verse', lines: ['Toàn thể công trình của Chúa, hãy chúc tụng Chúa đi,'] },
      ],
    },
    {
      id: 'p3',
      title: 'Tv 148',
      blocks: [
        { type: 'antiphon', label: 'ĐC:', text: 'Từ trời cao, hãy ca ngợi Chúa. Halêluia.' },
        { type: 'verse', lines: ['Hãy ca ngợi Chúa tự chốn trời cao,'] },
      ],
    },
    {
      id: 'gospel',
      title: 'Tc Tin Mừng',
      blocks: [{ type: 'antiphon', label: 'ĐC:', text: 'Điệp ca Benedictus phải giữ nguyên.' }],
    },
  ];

  const properAdventSunday3: [string, string, string] = [
    'Chúa sẽ đến và không trì hoãn, sẽ phơi bày ra ánh sáng những gì bí ẩn nơi tối tăm, và thiên hạ sẽ thấy Chúa tỏ tường. Ha-lê-lui-a.',
    'Giê-ru-sa-lem hỡi, hãy vui mừng hớn hở, vì Đấng Cứu Độ sắp đến thăm ngươi. Ha-lê-lui-a.',
    'Ta sẽ đặt ơn cứu độ tại Xi-on, và ban vinh quang Ta cho Ít-ra-en. Ha-lê-lui-a.',
  ];

  const resolved = resolvePsalmodyAntiphonsByPriority({
    seasonalProperAntiphons: properAdventSunday3,
  });
  const composed = composePsalmodySectionsWithAntiphons(psalterMorning, resolved);

  // Verify Tv 92 (93)
  const p1 = composed[1];
  const p1Ants = p1.blocks.filter((b) => b.type === 'antiphon');
  assert.equal(p1Ants.length, 1, 'Must have exactly 1 antiphon (no duplicate Ordinary/Lent antiphons)');
  assert.equal(p1Ants[0].text, properAdventSunday3[0]);
  assert.equal(p1.blocks.filter((b) => b.type === 'verse').length, 2, 'All Tv 92 verses preserved');

  // Verify Tc Đn 3 (PDF numbered "2 ..." antiphon stripped!)
  const p2 = composed[2];
  const p2Ants = p2.blocks.filter((b) => b.type === 'antiphon');
  assert.equal(p2Ants.length, 1);
  assert.equal(p2Ants[0].text, properAdventSunday3[1]);
  assert.equal(
    p2.blocks.some((b) => (b.text ?? '').startsWith('2 ')),
    false,
    'PDF numbered lead-in antiphon must be stripped'
  );
  assert.equal(p2.blocks.filter((b) => b.type === 'verse').length, 1);

  // Verify Tv 148
  const p3 = composed[3];
  const p3Ants = p3.blocks.filter((b) => b.type === 'antiphon');
  assert.equal(p3Ants.length, 1);
  assert.equal(p3Ants[0].text, properAdventSunday3[2]);
  assert.equal(p3.blocks.filter((b) => b.type === 'verse').length, 1);

  // Verify Gospel Canticle untouched
  assert.equal(composed[4].blocks[0].text, 'Điệp ca Benedictus phải giữ nguyên.');
});

test('composePsalmodySectionsWithAntiphons handles combined multi-division Office of Readings psalms (Tv 144 I/II/III)', () => {
  const combinedOor: PsalmodySectionLike[] = [
    {
      id: 'oor-p',
      title: 'Tv 144 (145)',
      blocks: [
        { type: 'antiphon', label: 'ĐC:', text: 'Điệp ca Thường Niên 1.' },
        { type: 'verse', lines: ['Lạy Thiên Chúa con thờ là Đức Vua,'] },
        { type: 'antiphon', label: 'ĐC:', text: 'Điệp ca Thường Niên 2.' },
        { type: 'verse', lines: ['Chúa là Đấng từ bi nhân hậu,'] },
        { type: 'antiphon', label: 'ĐC:', text: 'Điệp ca Thường Niên 3.' },
        { type: 'verse', lines: ['Chúa công minh trong mọi đường lối Chúa,'] },
      ],
    },
  ];

  const properOor = ['ĐC Lễ Trọng KS 1.', 'ĐC Lễ Trọng KS 2.', 'ĐC Lễ Trọng KS 3.'];
  const composed = composePsalmodySectionsWithAntiphons(
    combinedOor,
    resolvePsalmodyAntiphonsByPriority({ solemnityOrFeastAntiphons: properOor })
  );

  const ants = composed[0].blocks.filter((b) => b.type === 'antiphon').map((b) => b.text);
  assert.deepEqual(ants, properOor);
  assert.equal(composed[0].blocks.filter((b) => b.type === 'verse').length, 3);
});

test('extractAntiphonsFromSections extracts 3 antiphons from typed or PDF-numbered psalm sections', () => {
  const sections: PsalmodySectionLike[] = [
    { id: 's1', title: 'Tv 62', blocks: [{ type: 'paragraph', text: '1 Trong ngày đó, rượu ngon sẽ tuôn ra.' }] },
    { id: 's2', title: 'Tc Đn 3', blocks: [{ type: 'antiphon', text: 'ĐC 2: Thiếu nữ Xi-on hỡi, hãy vui mừng.' }] },
    { id: 's3', title: 'Tv 149', blocks: [{ type: 'antiphon', text: 'Này đây Chúa sẽ ngự đến.' }] },
  ];
  const extracted = extractAntiphonsFromSections(sections);
  assert.deepEqual(extracted, [
    'Trong ngày đó, rượu ngon sẽ tuôn ra.',
    'Thiếu nữ Xi-on hỡi, hãy vui mừng.',
    'Này đây Chúa sẽ ngự đến.',
  ]);
  assert.deepEqual(extractPsalmContentBlocks(sections[0].blocks).length, 1);
});
