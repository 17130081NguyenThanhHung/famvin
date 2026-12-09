import assert from 'node:assert/strict';
import test from 'node:test';
import {
  clearHtmlFormatting,
  isRichHtmlContent,
  parseSanitizedHtmlToAst,
  plainTextToRichHtml,
  richHtmlToPlainText,
  sanitizeCssColor,
  sanitizeRichTextHtml,
  sanitizeTextAlign,
} from './rich-text-sanitizer';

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
  assert.ok(safeWrapper.includes('Chỉ một đoạn'));
});

