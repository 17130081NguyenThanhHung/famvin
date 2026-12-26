/**
 * Pure TypeScript Rich Text HTML Sanitizer & AST Parser.
 *
 * Security model (Defense-in-Depth):
 * - Strict allowlist of formatting tags only:
 *   p, div, br, strong, em, u, span, ul, ol, li, blockquote
 * - Strict allowlist of 2 CSS properties only:
 *   - color: validated hex (#rgb / #rrggbb), rgb(r, g, b), or safe liturgical CSS tokens
 *   - text-align: left | center | right | justify
 * - Strips all dangerous tags + their content (script, style, iframe, object, svg, img, etc.)
 * - Strips all event handlers (on*), href/src/javascript:/data: URLs, and arbitrary styles/classes
 * - Produces a typed AST so React renders pure JSX nodes without dangerouslySetInnerHTML.
 */

export type AllowedRichTag =
  | 'p'
  | 'div'
  | 'br'
  | 'strong'
  | 'em'
  | 'u'
  | 'span'
  | 'ul'
  | 'ol'
  | 'li'
  | 'blockquote';

export type AllowedTextAlign = 'left' | 'center' | 'right' | 'justify';

export interface SafeRichStyle {
  color?: string;
  textAlign?: AllowedTextAlign;
}

export type RichTextAstNode =
  | {
      type: 'text';
      value: string;
    }
  | {
      type: 'element';
      tag: AllowedRichTag;
      style?: SafeRichStyle;
      children: RichTextAstNode[];
    };

const RICH_HTML_DETECT_RE =
  /<\/?(?:p|div|br|strong|b|em|i|u|span|ul|ol|li|blockquote|font)\b[^>]*>/i;

const DROP_CONTENT_TAGS = new Set([
  'script',
  'style',
  'iframe',
  'object',
  'embed',
  'applet',
  'svg',
  'math',
  'template',
  'noscript',
  'head',
  'title',
  'meta',
  'link',
  'form',
  'input',
  'button',
  'textarea',
  'select',
  'option',
  'audio',
  'video',
  'source',
  'canvas',
  'img',
  'xml',
]);

const VOID_TAGS = new Set([
  'br',
  'hr',
  'img',
  'input',
  'meta',
  'link',
  'source',
  'area',
  'base',
  'col',
  'embed',
  'param',
  'track',
  'wbr',
]);

const TAG_NORMALIZATION: Record<string, AllowedRichTag> = {
  p: 'p',
  div: 'div',
  br: 'br',
  strong: 'strong',
  b: 'strong',
  em: 'em',
  i: 'em',
  u: 'u',
  ins: 'u',
  span: 'span',
  font: 'span',
  ul: 'ul',
  ol: 'ol',
  li: 'li',
  blockquote: 'blockquote',
  h1: 'p',
  h2: 'p',
  h3: 'p',
  h4: 'p',
  h5: 'p',
  h6: 'p',
};

const BLOCK_TAGS = new Set<AllowedRichTag>(['p', 'div', 'ul', 'ol', 'li', 'blockquote']);

const SAFE_NAMED_COLORS: Record<string, string> = {
  black: '#1C1917',
  red: '#991B1B',
  darkred: '#991B1B',
  crimson: '#991B1B',
  maroon: '#7F1D1D',
  brown: '#92400E',
  goldenrod: '#92400E',
  gold: '#92400E',
  gray: '#57534E',
  grey: '#57534E',
};

/**
 * Returns true if the string appears to contain rich HTML markup.
 */
export function isRichHtmlContent(input?: string | null): boolean {
  if (!input) return false;
  return RICH_HTML_DETECT_RE.test(input);
}

/**
 * Validates and normalizes a CSS color value strictly.
 * Returns undefined if unsafe or unrecognized.
 */
export function sanitizeCssColor(raw?: string | null): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim().replace(/!important$/i, '').trim();
  if (!trimmed || trimmed.length > 48) return undefined;
  // Block any injection characters or URLs
  if (/[;{}()'"\\]/.test(trimmed) && !/^rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)$/i.test(trimmed) && !/^var\(--v-(?:rubric|accent)\)$/i.test(trimmed)) {
    return undefined;
  }

  // Hex #RGB or #RRGGBB
  if (/^#[0-9a-f]{3}$/i.test(trimmed)) {
    const r = trimmed[1];
    const g = trimmed[2];
    const b = trimmed[3];
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  if (/^#[0-9a-f]{6}$/i.test(trimmed)) {
    return trimmed.toUpperCase();
  }

  // rgb(r, g, b)
  const rgbMatch = trimmed.match(/^rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/i);
  if (rgbMatch) {
    const r = Number(rgbMatch[1]);
    const g = Number(rgbMatch[2]);
    const b = Number(rgbMatch[3]);
    if (r <= 255 && g <= 255 && b <= 255) {
      const hex = (n: number) => n.toString(16).padStart(2, '0').toUpperCase();
      return `#${hex(r)}${hex(g)}${hex(b)}`;
    }
    return undefined;
  }

  // Safe liturgical CSS custom properties
  if (/^var\(--v-(?:rubric|accent)\)$/i.test(trimmed)) {
    return trimmed.toLowerCase();
  }

  // Safe named colors
  const lower = trimmed.toLowerCase();
  if (SAFE_NAMED_COLORS[lower]) {
    return SAFE_NAMED_COLORS[lower];
  }

  return undefined;
}

/**
 * Validates text-align strictly.
 */
export function sanitizeTextAlign(raw?: string | null): AllowedTextAlign | undefined {
  if (!raw) return undefined;
  const lower = raw.trim().replace(/!important$/i, '').trim().toLowerCase();
  if (lower === 'left' || lower === 'center' || lower === 'right' || lower === 'justify') {
    return lower;
  }
  if (lower === 'start') return 'left';
  if (lower === 'end') return 'right';
  return undefined;
}

/**
 * Extracts only allowlisted CSS declarations (color, text-align) from a style attribute string.
 */
function parseSafeStyleAttribute(
  styleAttr: string | undefined,
  tag: AllowedRichTag,
  fallbackColor?: string,
  fallbackAlign?: string
): SafeRichStyle | undefined {
  const result: SafeRichStyle = {};

  if (fallbackColor) {
    const c = sanitizeCssColor(fallbackColor);
    if (c) result.color = c;
  }
  if (fallbackAlign && BLOCK_TAGS.has(tag)) {
    const a = sanitizeTextAlign(fallbackAlign);
    if (a) result.textAlign = a;
  }

  if (styleAttr) {
    const declarations = styleAttr.split(';');
    for (const decl of declarations) {
      const colonIdx = decl.indexOf(':');
      if (colonIdx === -1) continue;
      const prop = decl.slice(0, colonIdx).trim().toLowerCase();
      const val = decl.slice(colonIdx + 1).trim();
      if (prop === 'color') {
        const c = sanitizeCssColor(val);
        if (c) result.color = c;
      } else if (prop === 'text-align' && BLOCK_TAGS.has(tag)) {
        const a = sanitizeTextAlign(val);
        if (a) result.textAlign = a;
      }
    }
  }

  if (!result.color && !result.textAlign) return undefined;
  return result;
}

/**
 * Decodes standard HTML entities into plain Unicode text.
 */
export function decodeHtmlEntities(input: string): string {
  if (!input.includes('&')) return input;
  return input.replace(/&(?:#x([0-9a-f]+)|#(\d+)|([a-z]+));/gi, (match, hex, dec, named) => {
    if (hex) {
      const code = parseInt(hex, 16);
      if (Number.isFinite(code) && code > 0 && code <= 0x10ffff) {
        return String.fromCodePoint(code);
      }
      return '';
    }
    if (dec) {
      const code = parseInt(dec, 10);
      if (Number.isFinite(code) && code > 0 && code <= 0x10ffff) {
        return String.fromCodePoint(code);
      }
      return '';
    }
    switch ((named as string).toLowerCase()) {
      case 'nbsp':
        return ' ';
      case 'amp':
        return '&';
      case 'lt':
        return '<';
      case 'gt':
        return '>';
      case 'quot':
        return '"';
      case 'apos':
        return "'";
      case 'ndash':
        return '–';
      case 'mdash':
        return '—';
      case 'lsquo':
        return '‘';
      case 'rsquo':
        return '’';
      case 'ldquo':
        return '“';
      case 'rdquo':
        return '”';
      case 'hellip':
        return '…';
      default:
        return match;
    }
  });
}

export function escapeHtmlText(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function parseAttributes(attrString: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRe = /([a-zA-Z0-9:_-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  let m: RegExpExecArray | null;
  while ((m = attrRe.exec(attrString)) !== null) {
    const name = m[1].toLowerCase();
    const val = m[2] ?? m[3] ?? m[4] ?? '';
    attrs[name] = decodeHtmlEntities(val);
  }
  return attrs;
}

interface StackFrame {
  rawTag: string;
  allowedTag: AllowedRichTag | null;
  style?: SafeRichStyle;
  children: RichTextAstNode[];
  isHeading?: boolean;
}

/**
 * Parses arbitrary (potentially untrusted or Word-pasted) HTML into a strictly sanitized AST.
 */
export function parseSanitizedHtmlToAst(rawHtml: string): RichTextAstNode[] {
  if (!rawHtml || typeof rawHtml !== 'string') return [];

  // Strip HTML comments (including MS Word <!--[if gte mso 9]>...<![endif]-->) and XML PIs
  const withoutComments = rawHtml
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<\?[\s\S]*?\?>/g, '')
    .replace(/<!DOCTYPE[^>]*>/gi, '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n');

  const root: StackFrame = {
    rawTag: '#root',
    allowedTag: null,
    children: [],
  };
  const stack: StackFrame[] = [root];

  let dropDepth = 0;
  let dropTagName = '';

  const tokenRe = /<(\/?)([a-zA-Z][a-zA-Z0-9:_-]*)((?:\s+[^<>]*?)?)(\/?)>/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  const pushText = (rawChunk: string) => {
    if (dropDepth > 0 || !rawChunk) return;
    const decoded = decodeHtmlEntities(rawChunk);
    if (!decoded) return;
    const current = stack[stack.length - 1];
    const prev = current.children[current.children.length - 1];
    if (prev && prev.type === 'text') {
      prev.value += decoded;
    } else {
      current.children.push({ type: 'text', value: decoded });
    }
  };

  while ((match = tokenRe.exec(withoutComments)) !== null) {
    if (match.index > lastIndex) {
      pushText(withoutComments.slice(lastIndex, match.index));
    }
    lastIndex = tokenRe.lastIndex;

    const isClosing = match[1] === '/';
    const rawTag = match[2].toLowerCase();
    const attrStr = match[3] ?? '';
    const isSelfClosing = match[4] === '/' || VOID_TAGS.has(rawTag);

    // Handle dropped dangerous subtrees (e.g. <script>...</script>)
    if (dropDepth > 0) {
      if (!isClosing && rawTag === dropTagName && !isSelfClosing) {
        dropDepth += 1;
      } else if (isClosing && rawTag === dropTagName) {
        dropDepth -= 1;
        if (dropDepth === 0) dropTagName = '';
      }
      continue;
    }

    if (DROP_CONTENT_TAGS.has(rawTag)) {
      if (!isClosing && !isSelfClosing) {
        dropDepth = 1;
        dropTagName = rawTag;
      }
      continue;
    }

    // Ignore namespace tags like o:p (Word) — unwrap children cleanly
    const baseTag = rawTag.includes(':') ? rawTag.split(':').pop() ?? rawTag : rawTag;

    if (isClosing) {
      // Find matching frame in stack
      let foundIdx = -1;
      for (let i = stack.length - 1; i >= 1; i--) {
        if (stack[i].rawTag === rawTag) {
          foundIdx = i;
          break;
        }
      }
      if (foundIdx === -1) continue;

      while (stack.length - 1 >= foundIdx) {
        const frame = stack.pop()!;
        const parent = stack[stack.length - 1];
        appendFrameToParent(parent, frame);
      }
      continue;
    }

    const mappedTag = rawTag.includes(':') ? null : (TAG_NORMALIZATION[baseTag] ?? null);

    if (mappedTag === 'br') {
      stack[stack.length - 1].children.push({
        type: 'element',
        tag: 'br',
        children: [],
      });
      continue;
    }

    if (isSelfClosing) {
      continue;
    }

    // HTML5 spec: <p> cannot contain block-level elements (p, div, ul, ol, blockquote); auto-close open <p>
    if (mappedTag && BLOCK_TAGS.has(mappedTag) && mappedTag !== 'li') {
      const top = stack[stack.length - 1];
      if (top && top.allowedTag === 'p') {
        const closedP = stack.pop()!;
        appendFrameToParent(stack[stack.length - 1], closedP);
      }
    }

    const attrs = parseAttributes(attrStr);
    const style = mappedTag
      ? parseSafeStyleAttribute(attrs.style, mappedTag, attrs.color, attrs.align)
      : undefined;

    // Also preserve inline font-weight: bold / font-style: italic / text-decoration: underline from Word/Google Docs spans
    let effectiveTag: AllowedRichTag | null = mappedTag;
    let extraWrapper: AllowedRichTag | null = null;
    if (attrs.style && (!effectiveTag || effectiveTag === 'span')) {
      const lowerStyle = attrs.style.toLowerCase();
      if (/font-weight\s*:\s*(?:bold|[6-9]00)\b/.test(lowerStyle)) {
        if (!style?.color) {
          effectiveTag = 'strong';
        } else {
          extraWrapper = 'strong';
        }
      } else if (/font-style\s*:\s*italic\b/.test(lowerStyle)) {
        if (!style?.color) {
          effectiveTag = 'em';
        } else {
          extraWrapper = 'em';
        }
      } else if (/text-decoration(?:-line)?\s*:\s*[^;]*underline\b/.test(lowerStyle)) {
        if (!style?.color) {
          effectiveTag = 'u';
        } else {
          extraWrapper = 'u';
        }
      }
    }

    const isHeading = /^h[1-6]$/.test(baseTag);

    if (extraWrapper) {
      stack.push({
        rawTag,
        allowedTag: extraWrapper,
        children: [],
      });
      stack.push({
        rawTag: `${rawTag}__color`,
        allowedTag: 'span',
        style,
        children: [],
      });
    } else {
      stack.push({
        rawTag,
        allowedTag: effectiveTag,
        style,
        children: [],
        isHeading,
      });
    }
  }

  if (lastIndex < withoutComments.length) {
    pushText(withoutComments.slice(lastIndex));
  }

  while (stack.length > 1) {
    const frame = stack.pop()!;
    appendFrameToParent(stack[stack.length - 1], frame);
  }

  return pruneAstNodes(root.children);
}

function appendFrameToParent(parent: StackFrame, frame: StackFrame) {
  if (!frame.allowedTag) {
    // Unwrap unknown tag's children directly into parent
    for (const child of frame.children) {
      parent.children.push(child);
    }
    return;
  }

  // Unwrap bare <span> with no style
  if (frame.allowedTag === 'span' && !frame.style) {
    for (const child of frame.children) {
      parent.children.push(child);
    }
    return;
  }

  // Convert headings to bold paragraphs
  if (frame.isHeading) {
    parent.children.push({
      type: 'element',
      tag: 'p',
      style: frame.style,
      children: [
        {
          type: 'element',
          tag: 'strong',
          children: frame.children,
        },
      ],
    });
    return;
  }

  // Normalize <div> that contains only inline content into <p> for clean semantics
  const normalizedTag: AllowedRichTag =
    frame.allowedTag === 'div' &&
    !frame.children.some((c) => c.type === 'element' && BLOCK_TAGS.has(c.tag))
      ? 'p'
      : frame.allowedTag;

  parent.children.push({
    type: 'element',
    tag: normalizedTag,
    ...(frame.style ? { style: frame.style } : {}),
    children: frame.children,
  });
}

function pruneAstNodes(nodes: RichTextAstNode[]): RichTextAstNode[] {
  const out: RichTextAstNode[] = [];
  for (const node of nodes) {
    if (node.type === 'text') {
      if (!node.value) continue;
      const prev = out[out.length - 1];
      if (prev && prev.type === 'text') {
        prev.value += node.value;
      } else {
        out.push(node);
      }
      continue;
    }

    if (node.tag === 'br') {
      out.push(node);
      continue;
    }

    const prunedChildren = pruneAstNodes(node.children);
    // Drop empty inline wrappers
    if (!BLOCK_TAGS.has(node.tag) && prunedChildren.length === 0) {
      continue;
    }
    // Unwrap nested identical bare wrappers (e.g. <strong><strong>x</strong></strong>)
    if (
      (node.tag === 'strong' || node.tag === 'em' || node.tag === 'u') &&
      prunedChildren.length === 1 &&
      prunedChildren[0].type === 'element' &&
      prunedChildren[0].tag === node.tag &&
      !node.style
    ) {
      out.push(prunedChildren[0]);
      continue;
    }
    // Flatten any block-level element erroneously nested inside <p>
    if (
      node.tag === 'p' &&
      prunedChildren.some((c) => c.type === 'element' && BLOCK_TAGS.has(c.tag))
    ) {
      out.push({
        ...node,
        tag: 'div',
        children: prunedChildren,
      });
      continue;
    }
    // Drop empty block wrappers (e.g. empty <p></p>, <div></div>, <ul></ul>, <ol></ol>, <li></li>, <blockquote></blockquote>)
    if (BLOCK_TAGS.has(node.tag) && prunedChildren.length === 0) {
      continue;
    }
    out.push({
      ...node,
      children: prunedChildren,
    });
  }
  return out;
}

/**
 * Serializes a sanitized AST back into canonical safe HTML.
 */
export function serializeRichTextAst(nodes: RichTextAstNode[]): string {
  return nodes
    .map((node) => {
      if (node.type === 'text') {
        return escapeHtmlText(node.value);
      }
      if (node.tag === 'br') {
        return '<br>';
      }
      const styleParts: string[] = [];
      if (node.style?.color) styleParts.push(`color: ${node.style.color}`);
      if (node.style?.textAlign) styleParts.push(`text-align: ${node.style.textAlign}`);
      const styleAttr = styleParts.length > 0 ? ` style="${styleParts.join('; ')}"` : '';
      const inner = serializeRichTextAst(node.children);
      return `<${node.tag}${styleAttr}>${inner}</${node.tag}>`;
    })
    .join('');
}

/**
 * Sanitizes any HTML string strictly against the allowlist and returns canonical safe HTML.
 */
export function sanitizeRichTextHtml(rawHtml: string): string {
  if (!rawHtml || typeof rawHtml !== 'string') return '';
  const ast = parseSanitizedHtmlToAst(rawHtml);
  return serializeRichTextAst(ast).trim();
}

/**
 * Converts legacy plain text (supporting [red]...[/red], **bold**, *italic*, and paragraph breaks)
 * into clean, safe HTML ready for the WYSIWYG editor.
 * If the input is already rich HTML, returns sanitized HTML directly.
 */
export function plainTextToRichHtml(input: string): string {
  if (!input || !input.trim()) return '';
  if (isRichHtmlContent(input)) {
    return sanitizeRichTextHtml(input);
  }

  const normalized = input.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  const paragraphs = normalized.split(/\n{2,}/);

  const convertInline = (line: string): string => {
    const tokenRe =
      /(\[red\][\s\S]*?\[\/red\]|\*\*[^*\n]+\*\*|(?<!\w)\*(?!\s)[^*\n]*?[^\s*]\*(?!\w))/gi;
    let out = '';
    let last = 0;
    let m: RegExpExecArray | null;
    while ((m = tokenRe.exec(line)) !== null) {
      if (m.index > last) {
        out += escapeHtmlText(line.slice(last, m.index));
      }
      const tok = m[0];
      if (/^\[red\]/i.test(tok)) {
        const inner = tok.slice(5, tok.length - 6);
        out += `<span style="color: #991B1B">${escapeHtmlText(inner)}</span>`;
      } else if (tok.startsWith('**') && tok.endsWith('**')) {
        out += `<strong>${escapeHtmlText(tok.slice(2, -2))}</strong>`;
      } else if (tok.startsWith('*') && tok.endsWith('*')) {
        out += `<em>${escapeHtmlText(tok.slice(1, -1))}</em>`;
      } else {
        out += escapeHtmlText(tok);
      }
      last = tokenRe.lastIndex;
    }
    if (last < line.length) {
      out += escapeHtmlText(line.slice(last));
    }
    return out;
  };

  return paragraphs
    .map((para) => {
      const lines = para
        .split('\n')
        .map((l) => l.trimEnd())
        .filter((l, idx, arr) => l.length > 0 || (idx > 0 && idx < arr.length - 1));
      if (lines.length === 0) return '';
      return `<p>${lines.map(convertInline).join('<br>')}</p>`;
    })
    .filter(Boolean)
    .join('');
}

/**
 * Extracts clean plain text from rich HTML (or returns plain text unchanged).
 * Useful for search indexing, passage bookmarking, and excerpt previews.
 */
export function richHtmlToPlainText(input?: string | null): string {
  if (!input) return '';
  if (!isRichHtmlContent(input)) {
    return input
      .replace(/\[\/?red\]/gi, '')
      .replace(/\*\*([^*\n]+)\*\*/g, '$1')
      .replace(/(?<!\w)\*(?!\s)([^*\n]*?[^\s*])\*(?!\w)/g, '$1')
      .trim();
  }
  const ast = parseSanitizedHtmlToAst(input);
  return astNodesToPlainText(ast).replace(/\n{3,}/g, '\n\n').trim();
}

export function astNodesToPlainText(nodes: RichTextAstNode[], listType?: 'ul' | 'ol'): string {
  const parts: string[] = [];
  let itemIdx = 0;

  for (const node of nodes) {
    if (node.type === 'text') {
      parts.push(node.value);
      continue;
    }
    if (node.tag === 'br') {
      parts.push('\n');
      continue;
    }
    if (node.tag === 'ul' || node.tag === 'ol') {
      const inner = astNodesToPlainText(node.children, node.tag).trim();
      if (inner) parts.push(`\n${inner}\n\n`);
      continue;
    }
    if (node.tag === 'li') {
      itemIdx += 1;
      const prefix = listType === 'ol' ? `${itemIdx}. ` : '• ';
      const inner = astNodesToPlainText(node.children).trim();
      if (inner) parts.push(`${prefix}${inner}\n`);
      continue;
    }
    if (node.tag === 'p' || node.tag === 'div' || node.tag === 'blockquote') {
      const inner = astNodesToPlainText(node.children).trim();
      if (inner) parts.push(`${inner}\n\n`);
      continue;
    }
    parts.push(astNodesToPlainText(node.children));
  }

  return parts.join('');
}

/**
 * Strips all inline formatting, colors, alignments, lists, and pasted styles,
 * preserving only clean plain paragraphs.
 */
export function clearHtmlFormatting(rawHtml: string): string {
  const plain = richHtmlToPlainText(rawHtml);
  if (!plain) return '';
  return plain
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${escapeHtmlText(p).replace(/\n/g, '<br>')}</p>`)
    .join('');
}

const BIO_STRUCTURED_LINE_START_RE =
  /^\s*(?:[-•*−–—]\s|\d+[.)]\s|[IVX]+\.\s|From\s+the\s+|Martyred\b|Lời\s+nguyện:|Prayer:)/;

function astNodeHasVisibleText(node: RichTextAstNode): boolean {
  if (node.type === 'text') {
    return node.value.replace(/[\s\u00a0]+/g, '').length > 0;
  }
  if (node.tag === 'br') {
    return false;
  }
  return node.children.some(astNodeHasVisibleText);
}

function getAstNodeTextPreview(node: RichTextAstNode): string {
  if (node.type === 'text') return node.value;
  if (node.tag === 'br') return '\n';
  return node.children.map(getAstNodeTextPreview).join('');
}

function trimEdgeWhitespaceInAst(nodes: RichTextAstNode[], edge: 'start' | 'end'): RichTextAstNode[] {
  const copy = [...nodes];
  if (edge === 'start') {
    while (copy.length > 0) {
      const first = copy[0];
      if (first.type === 'element' && first.tag === 'br') {
        copy.shift();
        continue;
      }
      if (first.type === 'text') {
        const trimmed = first.value.replace(/^[\s\u00a0]+/, '');
        if (!trimmed) {
          copy.shift();
          continue;
        }
        copy[0] = { type: 'text', value: trimmed };
        break;
      }
      const trimmedChildren = trimEdgeWhitespaceInAst(first.children, 'start');
      if (trimmedChildren.length === 0) {
        copy.shift();
        continue;
      }
      copy[0] = { ...first, children: trimmedChildren };
      break;
    }
  } else {
    while (copy.length > 0) {
      const lastIdx = copy.length - 1;
      const last = copy[lastIdx];
      if (last.type === 'element' && last.tag === 'br') {
        copy.pop();
        continue;
      }
      if (last.type === 'text') {
        const trimmed = last.value.replace(/[\s\u00a0]+$/, '');
        if (!trimmed) {
          copy.pop();
          continue;
        }
        copy[lastIdx] = { type: 'text', value: trimmed };
        break;
      }
      const trimmedChildren = trimEdgeWhitespaceInAst(last.children, 'end');
      if (trimmedChildren.length === 0) {
        copy.pop();
        continue;
      }
      copy[lastIdx] = { ...last, children: trimmedChildren };
      break;
    }
  }
  return copy;
}

function cleanBiographyAstNodes(nodes: RichTextAstNode[], inBlock = false): RichTextAstNode[] {
  const mapped: RichTextAstNode[] = [];

  for (let i = 0; i < nodes.length; i += 1) {
    const node = nodes[i];
    if (node.type === 'text') {
      // Collapse stray newlines, tabs, NBSPs, and multi-spaces inside paragraphs into single spaces
      const normalizedText = node.value.replace(/[\r\n\t\u00a0 ]+/g, ' ');
      if (!normalizedText) continue;
      const prev = mapped[mapped.length - 1];
      if (prev && prev.type === 'text') {
        prev.value = `${prev.value}${normalizedText}`.replace(/ {2,}/g, ' ');
      } else {
        mapped.push({ type: 'text', value: normalizedText });
      }
      continue;
    }

    if (node.tag === 'br') {
      if (!inBlock) continue;
      // Convert mid-sentence hard <br> wraps into single spaces while preserving bullet/structured breaks
      const nextNode = nodes[i + 1];
      const nextText = nextNode ? getAstNodeTextPreview(nextNode).trimStart() : '';
      const isStructuredNext = BIO_STRUCTURED_LINE_START_RE.test(nextText);
      if (isStructuredNext) {
        const prev = mapped[mapped.length - 1];
        if (!(prev && prev.type === 'element' && prev.tag === 'br')) {
          mapped.push(node);
        }
      } else {
        const prev = mapped[mapped.length - 1];
        if (prev && prev.type === 'text') {
          if (!prev.value.endsWith(' ')) prev.value += ' ';
        } else if (mapped.length > 0) {
          mapped.push({ type: 'text', value: ' ' });
        }
      }
      continue;
    }

    const isBlock = BLOCK_TAGS.has(node.tag);
    let cleanedChildren = cleanBiographyAstNodes(node.children, isBlock || inBlock);

    if (isBlock) {
      cleanedChildren = trimEdgeWhitespaceInAst(cleanedChildren, 'start');
      cleanedChildren = trimEdgeWhitespaceInAst(cleanedChildren, 'end');
    }

    // Drop completely empty or whitespace-only blocks (<p></p>, <p>&nbsp;</p>, <p><br></p>, <p><em> </em></p>)
    if (isBlock && !cleanedChildren.some(astNodeHasVisibleText)) {
      continue;
    }

    // Unwrap whitespace-only inline tags (e.g. <em> </em>) to a single space so adjacent words don't merge
    if (!isBlock && !cleanedChildren.some(astNodeHasVisibleText)) {
      const hasSpace = cleanedChildren.some((c) => c.type === 'text' && c.value.length > 0);
      if (hasSpace) {
        const prev = mapped[mapped.length - 1];
        if (prev && prev.type === 'text') {
          if (!prev.value.endsWith(' ')) prev.value += ' ';
        } else {
          mapped.push({ type: 'text', value: ' ' });
        }
      }
      continue;
    }

    mapped.push({
      ...node,
      children: cleanedChildren,
    });
  }

  // Merge adjacent text nodes cleanly and strip stray whitespace-only text nodes between top-level blocks
  const merged: RichTextAstNode[] = [];
  for (const node of mapped) {
    if (node.type === 'text') {
      if (!inBlock && !node.value.trim()) {
        continue;
      }
      const prev = merged[merged.length - 1];
      if (prev && prev.type === 'text') {
        prev.value = `${prev.value}${node.value}`.replace(/ {2,}/g, ' ');
      } else {
        merged.push(node);
      }
    } else {
      merged.push(node);
    }
  }

  return merged;
}

/**
 * Cleans and normalizes a Saint biography (either HTML saved from Admin CMS / Word or plain text)
 * for safe, fluid reading:
 * - Removes empty <p></p>, <p>&nbsp;</p>, <p><br></p> tags at start, middle, and end.
 * - Collapses stray line breaks (\r\n / \n) and mid-sentence <br> inside paragraphs into single spaces
 *   so text flows naturally across the full container width without choppy 2-3 word line wraps.
 * - Enforces the strict sanitizer allowlist (strips scripts, event handlers, junk inline styles).
 * - Preserves legitimate formatting (<em>, <strong>, <ul>/<li>, text-align: justify) and plain-text paragraphs.
 */
export function cleanSaintBioHtml(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  const normalized = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!normalized) return '';

  if (isRichHtmlContent(normalized)) {
    const ast = parseSanitizedHtmlToAst(normalized);
    const cleanedAst = cleanBiographyAstNodes(ast, false);
    if (cleanedAst.length === 0) return '';
    return serializeRichTextAst(cleanedAst).trim();
  }

  // Plain-text biography: preserve blank-line paragraphs and structured list lines,
  // while joining accidental mid-sentence single newlines into smooth flowing prose.
  const paragraphs = normalized.split(/\n{2,}/);
  const cleanedParagraphs = paragraphs
    .map((para) => {
      const rawLines = para
        .split('\n')
        .map((line) => line.replace(/[\t\u00a0 ]+/g, ' ').trim())
        .filter(Boolean);
      if (rawLines.length === 0) return '';

      const outLines: string[] = [rawLines[0]];
      for (let i = 1; i < rawLines.length; i += 1) {
        const line = rawLines[i];
        const prev = outLines[outLines.length - 1];
        if (
          BIO_STRUCTURED_LINE_START_RE.test(line) ||
          BIO_STRUCTURED_LINE_START_RE.test(prev) ||
          prev.endsWith(':')
        ) {
          outLines.push(line);
        } else {
          outLines[outLines.length - 1] = `${prev} ${line}`.replace(/ {2,}/g, ' ');
        }
      }
      return outLines.join('\n');
    })
    .filter(Boolean);

  return cleanedParagraphs.join('\n\n');
}

/**
 * Extracts crisp, single-flow plain text for compact Saint biography previews (e.g. shortBio cards),
 * stripping any stray HTML tags and collapsing broken line breaks.
 */
export function cleanSaintBioPlainText(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  const cleaned = cleanSaintBioHtml(raw);
  if (!cleaned) return '';
  const plain = isRichHtmlContent(cleaned) ? richHtmlToPlainText(cleaned) : cleaned;
  return plain.replace(/[\r\n\t\u00a0 ]+/g, ' ').trim();
}
