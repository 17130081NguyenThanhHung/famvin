import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyFormattingAction,
  blocksToEditorText,
  cleanRawPdfText,
  hourSectionsToEditorText,
  parseEditorTextToBlocks,
  parseSafeLiturgicalInline,
  smartFormatLiturgicalHour,
} from './liturgical-smart-formatter';

test('cleanRawPdfText joins broken mid-sentence PDF line breaks while preserving cues and stanzas', () => {
  const raw = [
    'Mở đầu',
    'Chủ sự: Lạy Chúa Trời, xin tới giúp',
    'con.',
    'Cộng đoàn: Muôn lạy Chúa xin mau phù',
    'trợ.',
    '',
    'Thinh lặng giây lát để xét mình.',
    '',
    'Đêm tối xuống dần trên cõi thế,',
    'Đoàn con chạy đến Chúa càn khôn,',
    'Ngàn muôn ơn thánh xin đổ xuống,',
    'Giữ gìn chúng con cả xác hồn.',
  ].join('\n');

  const cleaned = cleanRawPdfText(raw);
  assert.ok(cleaned.includes('Chủ sự: Lạy Chúa Trời, xin tới giúp con.'));
  assert.ok(cleaned.includes('Cộng đoàn: Muôn lạy Chúa xin mau phù trợ.'));
  assert.ok(
    cleaned.includes(
      'Đêm tối xuống dần trên cõi thế,\nĐoàn con chạy đến Chúa càn khôn,\nNgàn muôn ơn thánh xin đổ xuống,\nGiữ gìn chúng con cả xác hồn.'
    )
  );
});

test('smartFormatLiturgicalHour splits canonical Liturgy of the Hours sections and tags rubrics', () => {
  const raw = [
    'Mở đầu',
    'Chủ sự: ✠ Lạy Chúa, xin mở miệng con.',
    'Cộng đoàn: Cho con cất tiếng ngợi khen Ngài.',
    '(Đứng)',
    '',
    'Thánh thi',
    'Ánh dương rực rỡ ban mai,',
    'Soi đường dẫn lối trần ai đêm trường.',
    '',
    'Thánh vịnh 1',
    'ĐC 1: Lạy Chúa, Ngài là Thiên Chúa con thờ.',
    '',
    'Ngay từ rạng đông con tìm kiếm Chúa,',
    'Linh hồn con đã khát khao Ngài.',
    '',
    'Xướng đáp',
    '℣. Lạy Chúa, trong tay Ngài con xin phó thác hồn con.',
    '℟. Chúa là Thiên Chúa trung tín đã cứu chuộc con.',
    '',
    'Lời nguyện kết',
    'Lạy Chúa, xin thương ban bình an cho chúng con. Amen.',
  ].join('\n');

  const res = smartFormatLiturgicalHour(raw, 'vi');
  assert.equal(res.sections.length, 5);
  assert.equal(res.sections[0].id, 'opening');
  assert.equal(res.sections[1].id, 'hymn');
  assert.equal(res.sections[2].id, 'psalm');
  assert.equal(res.sections[3].id, 'responsory');
  assert.equal(res.sections[4].id, 'concluding-prayer');

  const openingBlocks = res.sections[0].blocksByLang.vi;
  assert.equal(openingBlocks[0].type, 'response');
  assert.equal(openingBlocks[0].leader, '✠ Lạy Chúa, xin mở miệng con.');
  assert.equal(openingBlocks[0].people, 'Cho con cất tiếng ngợi khen Ngài.');
  assert.equal(openingBlocks[1].type, 'rubric');
  assert.equal(openingBlocks[1].text, '(Đứng)');

  const psalmBlocks = res.sections[2].blocksByLang.vi;
  assert.equal(psalmBlocks[0].type, 'antiphon');
  assert.equal(psalmBlocks[0].label, 'ĐC 1');
  assert.equal(psalmBlocks[1].type, 'verse');
  assert.equal(psalmBlocks[1].lines?.length, 2);

  const respBlocks = res.sections[3].blocksByLang.vi;
  assert.equal(respBlocks[0].type, 'response');
  assert.equal(respBlocks[0].label, 'RESPONSORY');
});

test('applyFormattingAction supports all 6 one-tap liturgical toolbar controls', () => {
  const red = applyFormattingAction('Đứng lên đọc kinh', 0, 8, 'RUBRIC');
  assert.equal(red.nextValue, '[red]Đứng lên[/red] đọc kinh');

  const bold = applyFormattingAction('Amen', 0, 4, 'BOLD');
  assert.equal(bold.nextValue, '**Amen**');

  const italic = applyFormattingAction('Halêluia', 0, 8, 'ITALIC');
  assert.equal(italic.nextValue, '*Halêluia*');

  const cross = applyFormattingAction('Nhân danh Cha', 0, 0, 'CROSS_SYMBOL');
  assert.equal(cross.nextValue, '✠ Nhân danh Cha');

  const vr = applyFormattingAction('Lạy Chúa', 8, 8, 'VERSICLE_RESPONSE');
  assert.equal(vr.nextValue, 'Lạy Chúa\n℣. \n℟. ');

  const stanza = applyFormattingAction('Câu 1', 5, 5, 'STANZA_BREAK');
  assert.equal(stanza.nextValue, 'Câu 1\n\n');
});

test('parseSafeLiturgicalInline safely parses [red], **, and * runs without HTML injection', () => {
  const runs = parseSafeLiturgicalInline(
    '[red]Chủ sự:[/red] **Lạy Chúa** xin *thương xót* <script>alert(1)</script>'
  );
  assert.equal(runs[0].rubric, true);
  assert.equal(runs[0].text, 'Chủ sự:');
  assert.equal(runs[2].bold, true);
  assert.equal(runs[2].text, 'Lạy Chúa');
  assert.equal(runs[4].italic, true);
  assert.equal(runs[4].text, 'thương xót');
  assert.equal(runs[5].text, ' <script>alert(1)</script>');
});

test('blocksToEditorText and hourSectionsToEditorText round-trip cleanly', () => {
  const blocks = parseEditorTextToBlocks(
    'Chủ sự: Lạy Chúa\nCộng đoàn: Amen\n\n[red]Thinh lặng[/red]'
  );
  const serialized = blocksToEditorText(blocks);
  assert.ok(serialized.includes('Chủ sự: Lạy Chúa'));
  assert.ok(serialized.includes('Cộng đoàn: Amen'));
  assert.ok(serialized.includes('[red]Thinh lặng[/red]'));

  const hourText = hourSectionsToEditorText(
    [{ id: 'opening', titleByLang: { vi: 'Mở đầu' }, blocksByLang: { vi: blocks } }],
    'vi'
  );
  assert.ok(hourText.startsWith('Mở đầu\nChủ sự: Lạy Chúa'));
});
