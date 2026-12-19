import assert from 'node:assert/strict';
import test from 'node:test';
import {
  cleanSaintBioHtml,
  cleanSaintBioPlainText,
  clearHtmlFormatting,
  isRichHtmlContent,
  parseSanitizedHtmlToAst,
  plainTextToRichHtml,
  richHtmlToPlainText,
  sanitizeCssColor,
  sanitizeRichTextHtml,
  sanitizeTextAlign,
} from './rich-text-sanitizer';
import { INITIAL_SAINTS } from '../data/saints-seed';

test('sanitizeRichTextHtml strips dangerous XSS payloads completely', () => {
  const malicious =
    '<p>Lạy Chúa <script>alert("xss")</script><img src=x onerror="fetch(1)">' +
    '<iframe src="javascript:alert(1)"></iframe>' +
    '<svg onload="evil()"><path d="M0 0"/></svg>' +
    '<a href="javascript:alert(2)" onclick="steal()">Xin thương xót</a>' +
    '<span style="color:#991B1B; background:url(javascript:alert(3)); position:fixed" onmouseover="x()">℣.</span></p>';

  const safe = sanitizeRichTextHtml(malicious);

  assert.ok(!safe.includes('<script'), 'script must be removed');
  assert.ok(!safe.includes('alert('), 'script contents must be removed');
  assert.ok(!safe.includes('<img'), 'img must be removed');
  assert.ok(!safe.includes('onerror'), 'event handler must be removed');
  assert.ok(!safe.includes('<iframe'), 'iframe must be removed');
  assert.ok(!safe.includes('<svg'), 'svg must be removed');
  assert.ok(!safe.includes('javascript:'), 'javascript URL must be removed');
  assert.ok(!safe.includes('onclick'), 'onclick must be removed');
  assert.ok(!safe.includes('onmouseover'), 'onmouseover must be removed');
  assert.ok(!safe.includes('position:fixed'), 'disallowed CSS must be removed');
  assert.ok(!safe.includes('background'), 'background URL must be removed');

  // Safe content & liturgical red preserved
  assert.ok(safe.includes('Lạy Chúa'));
  assert.ok(safe.includes('Xin thương xót'));
  assert.ok(safe.includes('<span style="color: #991B1B">℣.</span>'));
});

test('sanitizeRichTextHtml preserves allowed rich formatting tags, colors, alignment, lists, and blockquote', () => {
  const input =
    '<p style="text-align: center"><strong>Kinh Sáng</strong></p>' +
    '<p style="text-align: justify"><u>Chú ý:</u> <em>Ngợi khen</em> ' +
    '<font color="#92400e">Thánh Vinh Sơn</font> và <span style="color: rgb(153, 27, 27)">ĐC:</span></p>' +
    '<ul><li>Mục một</li><li>Mục hai</li></ul>' +
    '<ol><li>Bước một</li></ol>' +
    '<blockquote>Người nghèo là chủ nhân của chúng ta.</blockquote>';

  const safe = sanitizeRichTextHtml(input);
  assert.ok(safe.includes('<p style="text-align: center"><strong>Kinh Sáng</strong></p>'));
  assert.ok(safe.includes('<p style="text-align: justify">'));
  assert.ok(safe.includes('<u>Chú ý:</u>'));
  assert.ok(safe.includes('<em>Ngợi khen</em>'));
  assert.ok(safe.includes('<span style="color: #92400E">Thánh Vinh Sơn</span>'));
  assert.ok(safe.includes('<span style="color: #991B1B">ĐC:</span>'));
  assert.ok(safe.includes('<ul><li>Mục một</li><li>Mục hai</li></ul>'));
  assert.ok(safe.includes('<ol><li>Bước một</li></ol>'));
  assert.ok(safe.includes('<blockquote>Người nghèo là chủ nhân của chúng ta.</blockquote>'));
});

test('sanitizeRichTextHtml cleans MS Word pasted HTML clutter cleanly', () => {
  const wordPaste =
    '<!--[if gte mso 9]><xml><w:WordDocument></w:WordDocument></xml><![endif]-->' +
    '<p class="MsoNormal" style="mso-margin-top-alt:auto; font-family:Calibri; color:#991B1B">' +
    '<span lang="VI" style="font-weight:bold">Đức ái</span><o:p></o:p></p>';

  const safe = sanitizeRichTextHtml(wordPaste);
  assert.ok(!safe.includes('MsoNormal'));
  assert.ok(!safe.includes('mso-margin'));
  assert.ok(!safe.includes('Calibri'));
  assert.ok(!safe.includes('WordDocument'));
  assert.ok(!safe.includes('o:p'));
  assert.ok(safe.includes('<strong>Đức ái</strong>'));
  assert.ok(safe.includes('#991B1B'));
});

test('plainTextToRichHtml converts legacy [red], **bold**, *italic* and paragraphs cleanly', () => {
  const legacy = '[red]Đứng lên đọc[/red]\n\nLạy **Chúa**, xin *thương xót* chúng con.\nAmen.';
  assert.equal(isRichHtmlContent(legacy), false);

  const html = plainTextToRichHtml(legacy);
  assert.equal(isRichHtmlContent(html), true);
  assert.ok(html.includes('<span style="color: #991B1B">Đứng lên đọc</span>'));
  assert.ok(html.includes('<strong>Chúa</strong>'));
  assert.ok(html.includes('<em>thương xót</em>'));
  assert.ok(html.includes('<br>Amen.'));
});

test('richHtmlToPlainText and clearHtmlFormatting preserve paragraphs cleanly', () => {
  const html =
    '<p style="text-align: center"><span style="color: #991B1B"><strong>Đoạn 1</strong></span></p>' +
    '<ul><li>Ý thứ nhất</li><li>Ý thứ hai</li></ul>' +
    '<blockquote>Trích dẫn nổi tiếng</blockquote>';

  const plain = richHtmlToPlainText(html);
  assert.ok(plain.includes('Đoạn 1'));
  assert.ok(plain.includes('• Ý thứ nhất'));
  assert.ok(plain.includes('• Ý thứ hai'));
  assert.ok(plain.includes('Trích dẫn nổi tiếng'));

  const cleared = clearHtmlFormatting(html);
  assert.ok(!cleared.includes('style='));
  assert.ok(!cleared.includes('<strong>'));
  assert.ok(!cleared.includes('<ul'));
  assert.ok(cleared.includes('<p>Đoạn 1</p>'));
});

test('sanitizeCssColor and sanitizeTextAlign reject unsafe values', () => {
  assert.equal(sanitizeCssColor('#991b1b'), '#991B1B');
  assert.equal(sanitizeCssColor('rgb(146, 64, 14)'), '#92400E');
  assert.equal(sanitizeCssColor('var(--v-rubric)'), 'var(--v-rubric)');
  assert.equal(sanitizeCssColor('url(https://evil.test)'), undefined);
  assert.equal(sanitizeCssColor('#991B1B; position:fixed'), undefined);
  assert.equal(sanitizeTextAlign('justify'), 'justify');
  assert.equal(sanitizeTextAlign('center !important'), 'center');
  assert.equal(sanitizeTextAlign('expression(alert(1))'), undefined);

  const ast = parseSanitizedHtmlToAst('<p align="center">Thánh thi</p>');
  assert.equal(ast.length, 1);
  assert.equal(ast[0].type, 'element');
  if (ast[0].type === 'element') {
    assert.equal(ast[0].style?.textAlign, 'center');
  }
});

test('parseSanitizedHtmlToAst auto-closes nested <p> inside <p> so valid HTML is always emitted', () => {
  const nested = '<p>Đoạn 1<p style="text-align: justify">Đoạn 2</p></p>';
  const safe = sanitizeRichTextHtml(nested);
  assert.equal(safe, '<p>Đoạn 1</p><p style="text-align: justify">Đoạn 2</p>');

  const wrapperNested = '<p><p style="text-align: justify">Chỉ một đoạn</p></p>';
  const safeWrapper = sanitizeRichTextHtml(wrapperNested);
  assert.ok(!/<p[^>]*>\s*<p\b/.test(safeWrapper), `must not emit nested <p>: ${safeWrapper}`);
  assert.equal(safeWrapper, '<p style="text-align: justify">Chỉ một đoạn</p>');
});

test('cleanSaintBioHtml removes empty <p> tags, joins choppy mid-sentence newlines/<br>, and preserves safe formatting', () => {
  const dirtyCmsBio =
    '<p></p>' +
    '<p>&nbsp;</p>' +
    '<p style="text-align: justify">Chân phước\nGiulia\nNemesia\r\nValle\n' +
    'sinh ngày 26/06/1847<br>tại Aosta (Ý),<br>đã phục vụ trong tinh thần\n' +
    '<em>khiêm nhu\nvà bác ái</em>.</p>' +
    '<p><br></p>' +
    '<p style="text-align: justify; font-family: Arial; mso-line-height-rule: exactly">' +
    'Ngài đào tạo\nhơn 500 tập sinh\ntại Tortona và Borgaro.</p>' +
    '<p></p>';

  const cleaned = cleanSaintBioHtml(dirtyCmsBio);

  assert.ok(!cleaned.includes('<p></p>'), `must drop empty <p></p>: ${cleaned}`);
  assert.ok(!cleaned.includes('&nbsp;'), `must drop nbsp-only paragraphs: ${cleaned}`);
  assert.ok(!cleaned.includes('\n'), `must collapse stray newlines inside HTML paragraphs: ${cleaned}`);
  assert.ok(!cleaned.includes('<br>'), `must collapse mid-sentence <br> wraps: ${cleaned}`);
  assert.ok(!cleaned.includes('Arial'), `must strip junk inline font styles: ${cleaned}`);
  assert.ok(!cleaned.includes('mso-'), `must strip MS Word styles: ${cleaned}`);
  assert.equal(
    cleaned,
    '<p style="text-align: justify">Chân phước Giulia Nemesia Valle sinh ngày 26/06/1847 tại Aosta (Ý), đã phục vụ trong tinh thần <em>khiêm nhu và bác ái</em>.</p>' +
      '<p style="text-align: justify">Ngài đào tạo hơn 500 tập sinh tại Tortona và Borgaro.</p>'
  );
});

test('cleanSaintBioHtml strips XSS payloads completely while preserving readable biography text', () => {
  const hostile =
    '<p></p><p style="text-align: justify">Tiểu sử ' +
    '<script>window.pwn=1</script>' +
    '<img src="x" onerror="alert(1)">' +
    '<iframe src="javascript:alert(2)"></iframe>' +
    '<a href="javascript:void(0)" onclick="evil()"><strong>Thánh Vinh Sơn</strong></a>' +
    '</p><p></p>';

  const cleaned = cleanSaintBioHtml(hostile);
  assert.ok(!cleaned.includes('<script'));
  assert.ok(!cleaned.includes('window.pwn'));
  assert.ok(!cleaned.includes('<img'));
  assert.ok(!cleaned.includes('onerror'));
  assert.ok(!cleaned.includes('<iframe'));
  assert.ok(!cleaned.includes('javascript:'));
  assert.ok(!cleaned.includes('onclick'));
  assert.equal(cleaned, '<p style="text-align: justify">Tiểu sử <strong>Thánh Vinh Sơn</strong></p>');
});

test('cleanSaintBioHtml normalizes plain-text stray newlines while preserving paragraphs and structured bullet lists', () => {
  const plainWithChoppyLines =
    'Chân phước Giulia\nNemesia Valle sinh\ntại Aosta.\n\n' +
    'I. MARTYRS BEATIFIED 13 OCTOBER 2013\n' +
    'From the Community of Leganés\n' +
    'Martyred, 12 August 1936\n' +
    '- Sister Melchora Adoración Cortés Bueno.\n' +
    '- Sister María Severina Díaz-Pardo Gauna.';

  const cleaned = cleanSaintBioHtml(plainWithChoppyLines);
  assert.equal(isRichHtmlContent(cleaned), false);
  assert.ok(cleaned.startsWith('Chân phước Giulia Nemesia Valle sinh tại Aosta.\n\n'));
  assert.ok(cleaned.includes('I. MARTYRS BEATIFIED 13 OCTOBER 2013\nFrom the Community of Leganés'));
  assert.ok(cleaned.includes('- Sister Melchora Adoración Cortés Bueno.\n- Sister María Severina Díaz-Pardo Gauna.'));
});

test('cleanSaintBioPlainText strips all HTML tags and line breaks for compact shortBio previews', () => {
  const dirtyShort =
    '<p></p><p style="text-align: justify">Giáo viên và\n<em>Giám tập</em>\nDòng Nữ Tử Bác Ái.</p><p></p>';
  assert.equal(
    cleanSaintBioPlainText(dirtyShort),
    'Giáo viên và Giám tập Dòng Nữ Tử Bác Ái.'
  );
});

test('all INITIAL_SAINTS biographies remain clean and leak zero raw HTML tags after cleaning', () => {
  assert.ok(INITIAL_SAINTS.length >= 70);
  for (const saint of INITIAL_SAINTS) {
    for (const [lang, tr] of Object.entries(saint.translations)) {
      const cleanedShort = cleanSaintBioPlainText(tr.shortBio);
      assert.equal(
        /<\/?[a-z][^>]*>/i.test(cleanedShort),
        false,
        `shortBio must not contain raw HTML tags (${saint.id}/${lang})`
      );
      const cleanedFull = cleanSaintBioHtml(tr.fullBiography);
      if (!isRichHtmlContent(cleanedFull)) {
        assert.equal(
          /<\/?[a-z][^>]*>/i.test(cleanedFull),
          false,
          `plain fullBiography must not contain raw HTML tags (${saint.id}/${lang})`
        );
      }
    }
  }
});

