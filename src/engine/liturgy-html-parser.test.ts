import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseLiturgicalHtml,
  validateAllowedLiturgyUrl,
} from './liturgy-html-parser.ts';

const SAMPLE_LITURGY_HTML = `
<!doctype html>
<html lang="vi">
  <head><title>Kinh Sáng — Thứ Sáu Tuần II</title></head>
  <body>
    <script>alert('xss')</script>
    <main class="liturgy-content">
      <h1>Kinh Sáng Thứ Sáu Tuần II</h1>
      <h2>Mở đầu Giờ Kinh</h2>
      <p class="rubric">Mọi người đứng, làm dấu Thánh Giá trên môi.</p>
      <p>X. Lạy Chúa, xin mở miệng con. Đ. Cho con cất tiếng ngợi khen Ngài.</p>
      <h2>Thánh Vịnh 50 (Tv 50, 3-6)</h2>
      <p>ĐC 1: Lạy Thiên Chúa, xin lấy lòng nhân hậu xót thương con.</p>
      <p>Lạy Thiên Chúa, xin lấy lòng nhân hậu xót thương con,<br/>mở lượng hải hà xoá tội con đã phạm.</p>
      <p>Xin rửa con sạch hết lỗi lầm,<br/>tội lỗi con, xin Ngài thanh tẩy.</p>
      <p>Vinh danh Chúa Cha và Chúa Con, cùng vinh danh Thánh Thần Thiên Chúa.</p>
      <h2>Lời Nguyện Kết Thúc</h2>
      <p>Lạy Chúa, xin cho chúng con bước đi trong ánh sáng Tin Mừng của Chúa hôm nay. Amen.</p>
    </main>
  </body>
</html>
`;

test('parseLiturgicalHtml maps HTML into liturgy_hours_entries, liturgy_hour_sections, and HourSectionItem safely', () => {
  const result = parseLiturgicalHtml(SAMPLE_LITURGY_HTML, {
    celebrationSlug: 'DEFAULT_PSALTER',
    hourType: 'MORNING_PRAYER',
    languageCode: 'vi',
    liturgicalDate: '2026-11-27',
    sourceUrl: 'https://kpv.vn/',
    psalterWeek: 2,
  });

  assert.equal(result.liturgy_hours_entries.length, 1);
  const entry = result.liturgy_hours_entries[0];
  assert.equal(entry.celebration_slug, 'DEFAULT_PSALTER');
  assert.equal(entry.hour_type, 'MORNING_PRAYER');
  assert.equal(entry.psalter_week, 2);
  assert.equal(entry.title, 'Kinh Sáng Thứ Sáu Tuần II');

  assert.equal(result.liturgy_hour_sections.length, 3);
  const [intro, psalm, prayer] = result.liturgy_hour_sections;

  assert.equal(intro.section_type, 'INVITATORY');
  assert.equal(intro.content_blocks[0].type, 'rubric');
  assert.equal(intro.content_blocks[1].type, 'response');
  assert.equal(intro.content_blocks[1].leader, 'Lạy Chúa, xin mở miệng con.');
  assert.equal(intro.content_blocks[1].people, 'Cho con cất tiếng ngợi khen Ngài.');

  assert.equal(psalm.section_type, 'PSALMODY');
  assert.equal(psalm.citation, 'Tv 50, 3-6');
  assert.equal(psalm.content_blocks[0].type, 'antiphon');
  assert.equal(psalm.content_blocks[1].type, 'verse');
  assert.equal(psalm.content_blocks[1].role, 'CHOIR_1');
  assert.equal(psalm.content_blocks[2].type, 'verse');
  assert.equal(psalm.content_blocks[2].role, 'CHOIR_2');
  assert.equal(psalm.content_blocks[3].type, 'doxology');

  assert.equal(prayer.section_type, 'CONCLUDING_PRAYER');
  assert.equal(result.app_hour_sections.length, 3);
  // Script tag stripped cleanly
  assert.equal(JSON.stringify(result).includes('alert('), false);
});

test('validateAllowedLiturgyUrl allows kpv.vn HTTPS and blocks SSRF targets and non-HTTPS schemes', () => {
  assert.equal(validateAllowedLiturgyUrl('https://kpv.vn/kinh-sang').hostname, 'kpv.vn');
  assert.equal(validateAllowedLiturgyUrl('https://ktcgkpv.org/').hostname, 'ktcgkpv.org');
  assert.throws(() => validateAllowedLiturgyUrl('http://kpv.vn/'));
  assert.throws(() => validateAllowedLiturgyUrl('https://127.0.0.1/admin'));
  assert.throws(() => validateAllowedLiturgyUrl('https://169.254.169.254/latest/meta-data/'));
  assert.throws(() => validateAllowedLiturgyUrl('https://evil.example.com/'));
});
