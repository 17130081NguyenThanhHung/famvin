import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Cross,
  Eraser,
  Italic,
  List,
  ListOrdered,
  Palette,
  Quote,
  Underline,
} from 'lucide-react';
import {
  clearHtmlFormatting,
  parseSanitizedHtmlToAst,
  plainTextToRichHtml,
  sanitizeCssColor,
  sanitizeRichTextHtml,
  type RichTextAstNode,
} from '../../lib/rich-text-sanitizer';

export interface LiturgicalRichTextEditorProps {
  value: string;
  onChange: (sanitizedHtml: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  minHeightClass?: string;
  /** Show quick liturgical helpers (✠, ℣. / ℟., ĐC:) for Hours & Prayers editing */
  showLiturgicalHelpers?: boolean;
  /** Compact toolbar spacing for nested slot cards */
  compact?: boolean;
  /** Interface language for tooltips ('vi' | 'en' | string) */
  lang?: string;
}

const LITURGICAL_RUBRIC_RED = '#991B1B';
const LITURGICAL_BRONZE_GOLD = '#92400E';

interface ActiveFormatState {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  alignLeft: boolean;
  alignCenter: boolean;
  alignRight: boolean;
  alignJustify: boolean;
  ul: boolean;
  ol: boolean;
  blockquote: boolean;
}

const INITIAL_FORMAT_STATE: ActiveFormatState = {
  bold: false,
  italic: false,
  underline: false,
  alignLeft: false,
  alignCenter: false,
  alignRight: false,
  alignJustify: false,
  ul: false,
  ol: false,
  blockquote: false,
};

/**
 * Safely populates a DOM container from a strictly sanitized AST using document.createElement / createTextNode
 * (zero innerHTML write sink).
 */
function buildDomNodeFromAst(doc: Document, node: RichTextAstNode): Node {
  if (node.type === 'text') {
    return doc.createTextNode(node.value);
  }
  const el = doc.createElement(node.tag);
  if (node.style?.color) {
    el.style.color = node.style.color;
  }
  if (node.style?.textAlign) {
    el.style.textAlign = node.style.textAlign;
  }
  for (const child of node.children) {
    el.appendChild(buildDomNodeFromAst(doc, child));
  }
  return el;
}

function hydrateElementFromSafeHtml(container: HTMLElement, rawValue: string) {
  const safeHtml = plainTextToRichHtml(rawValue);
  const ast = parseSanitizedHtmlToAst(safeHtml);
  const frag = container.ownerDocument.createDocumentFragment();
  for (const node of ast) {
    frag.appendChild(buildDomNodeFromAst(container.ownerDocument, node));
  }
  container.replaceChildren(frag);
}

function serializeEditableContainer(container: HTMLElement): string {
  // Read container HTML and pass through strict allowlist sanitizer
  const sanitized = sanitizeRichTextHtml(container.innerHTML);
  // Treat empty single <p><br></p> or <br> as empty string
  if (
    sanitized === '<br>' ||
    sanitized === '<p></p>' ||
    sanitized === '<p><br></p>' ||
    sanitized === '<div><br></div>'
  ) {
    return '';
  }
  return sanitized;
}

function isSelectionInsideBlockquote(editor: HTMLElement | null): boolean {
  if (!editor) return false;
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return false;
  let curr: Node | null = sel.anchorNode;
  while (curr && curr !== editor) {
    if (curr.nodeType === Node.ELEMENT_NODE && (curr as HTMLElement).tagName === 'BLOCKQUOTE') {
      return true;
    }
    curr = curr.parentNode;
  }
  return false;
}

/**
 * Word-like WYSIWYG Liturgical Rich Text Editor.
 * Supports Bold, Italic, Underline, 1-tap Liturgical Colors (#991B1B Red, #92400E Bronze Gold, Default, Custom Color),
 * Align Left/Center/Right/Justify, Bullet & Numbered Lists, Blockquote, Clear Formatting, and optional Liturgical Symbols.
 */
export function LiturgicalRichTextEditor({
  value,
  onChange,
  placeholder,
  ariaLabel,
  minHeightClass = 'min-h-[220px]',
  showLiturgicalHelpers = false,
  compact = false,
  lang = 'vi',
}: LiturgicalRichTextEditorProps) {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const lastEmittedRef = useRef<string | null>(null);
  const colorInputRef = useRef<HTMLInputElement | null>(null);
  const [customColor, setCustomColor] = useState<string>('#991B1B');
  const [isEmpty, setIsEmpty] = useState<boolean>(() => !value.trim());
  const [activeState, setActiveState] = useState<ActiveFormatState>(INITIAL_FORMAT_STATE);

  const bi = useCallback(
    (vi: string, en: string) => (lang === 'vi' ? vi : en),
    [lang]
  );

  // Sync external `value` changes (e.g., switching saints, languages, slots, or Smart Paste)
  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;

    const normalizedIncoming = value.trim() ? plainTextToRichHtml(value) : '';
    if (lastEmittedRef.current !== null && normalizedIncoming === lastEmittedRef.current) {
      setIsEmpty(!normalizedIncoming);
      return;
    }

    hydrateElementFromSafeHtml(el, value);
    lastEmittedRef.current = normalizedIncoming;
    setIsEmpty(!normalizedIncoming);
  }, [value]);

  const refreshActiveFormatting = useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || !el.contains(sel.anchorNode)) {
      return;
    }
    try {
      setActiveState({
        bold: document.queryCommandState('bold'),
        italic: document.queryCommandState('italic'),
        underline: document.queryCommandState('underline'),
        alignLeft: document.queryCommandState('justifyLeft'),
        alignCenter: document.queryCommandState('justifyCenter'),
        alignRight: document.queryCommandState('justifyRight'),
        alignJustify: document.queryCommandState('justifyFull'),
        ul: document.queryCommandState('insertUnorderedList'),
        ol: document.queryCommandState('insertOrderedList'),
        blockquote: isSelectionInsideBlockquote(el),
      });
    } catch {
      // Some browsers restrict queryCommandState when detached
    }
  }, []);

  useEffect(() => {
    const handleSelectionChange = () => refreshActiveFormatting();
    document.addEventListener('selectionchange', handleSelectionChange);
    return () => document.removeEventListener('selectionchange', handleSelectionChange);
  }, [refreshActiveFormatting]);

  const emitChange = useCallback(() => {
    const el = editorRef.current;
    if (!el) return;
    const sanitized = serializeEditableContainer(el);
    lastEmittedRef.current = sanitized;
    setIsEmpty(!sanitized);
    onChange(sanitized);
    refreshActiveFormatting();
  }, [onChange, refreshActiveFormatting]);

  const ensureEditorFocused = useCallback(() => {
    const el = editorRef.current;
    if (!el) return null;
    if (document.activeElement !== el) {
      el.focus();
    }
    return el;
  }, []);

  const execFormatCommand = useCallback(
    (command: string, commandValue?: string) => {
      const el = ensureEditorFocused();
      if (!el) return;
      try {
        document.execCommand('styleWithCSS', false, 'true');
      } catch {
        // Ignore unsupported styleWithCSS
      }
      document.execCommand(command, false, commandValue);
      emitChange();
    },
    [ensureEditorFocused, emitChange]
  );

  const handleToggleBlockquote = useCallback(() => {
    const el = ensureEditorFocused();
    if (!el) return;
    const inQuote = isSelectionInsideBlockquote(el);
    document.execCommand('formatBlock', false, inQuote ? 'p' : 'blockquote');
    emitChange();
  }, [ensureEditorFocused, emitChange]);

  const handleApplyColor = useCallback(
    (hex: string) => {
      const safe = sanitizeCssColor(hex);
      if (!safe) return;
      execFormatCommand('foreColor', safe);
    },
    [execFormatCommand]
  );

  const handleResetColor = useCallback(() => {
    const el = ensureEditorFocused();
    if (!el) return;
    const sel = window.getSelection();
    if (sel && !sel.isCollapsed) {
      // Remove color style cleanly while keeping bold/italic/structure intact if possible
      const range = sel.getRangeAt(0);
      const fragment = range.extractContents();
      const stripColors = (node: Node) => {
        if (node.nodeType === Node.ELEMENT_NODE) {
          const elem = node as HTMLElement;
          elem.style.removeProperty('color');
          elem.removeAttribute('color');
          if (elem.tagName === 'FONT') {
            elem.removeAttribute('color');
          }
        }
        node.childNodes.forEach(stripColors);
      };
      stripColors(fragment);
      range.insertNode(fragment);
      sel.collapseToEnd();
    } else {
      document.execCommand('removeFormat');
    }
    emitChange();
  }, [ensureEditorFocused, emitChange]);

  const handleClearFormatting = useCallback(() => {
    const el = ensureEditorFocused();
    if (!el) return;
    const sel = window.getSelection();
    if (sel && !sel.isCollapsed) {
      const selectedText = sel.toString();
      document.execCommand('removeFormat');
      if (isSelectionInsideBlockquote(el)) {
        document.execCommand('formatBlock', false, 'p');
      }
      // Also reset alignment & nested inline styles in the selection if removeFormat missed span colors
      const range = sel.getRangeAt(0);
      if (selectedText && range.toString() === selectedText) {
        const plainNode = el.ownerDocument.createTextNode(selectedText);
        range.deleteContents();
        range.insertNode(plainNode);
        range.setStartAfter(plainNode);
        range.collapse(true);
        sel.removeAllRanges();
        sel.addRange(range);
      }
      emitChange();
      return;
    }

    // No active selection: cleanly strip all formatting across the whole editor while preserving paragraphs
    const currentSanitized = serializeEditableContainer(el);
    const cleaned = clearHtmlFormatting(currentSanitized);
    hydrateElementFromSafeHtml(el, cleaned);
    lastEmittedRef.current = cleaned;
    setIsEmpty(!cleaned);
    onChange(cleaned);
    refreshActiveFormatting();
  }, [ensureEditorFocused, emitChange, onChange, refreshActiveFormatting]);

  const insertSafeNodesAtCursor = useCallback(
    (safeHtmlSnippet: string) => {
      const el = ensureEditorFocused();
      if (!el) return;
      const ast = parseSanitizedHtmlToAst(safeHtmlSnippet);
      if (ast.length === 0) return;

      const frag = el.ownerDocument.createDocumentFragment();
      let lastInserted: Node | null = null;
      for (const node of ast) {
        const domNode = buildDomNodeFromAst(el.ownerDocument, node);
        lastInserted = domNode;
        frag.appendChild(domNode);
      }

      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0 && el.contains(sel.anchorNode)) {
        const range = sel.getRangeAt(0);
        range.deleteContents();
        range.insertNode(frag);
        if (lastInserted) {
          const nextRange = el.ownerDocument.createRange();
          nextRange.setStartAfter(lastInserted);
          nextRange.collapse(true);
          sel.removeAllRanges();
          sel.addRange(nextRange);
        }
      } else {
        el.appendChild(frag);
      }
      emitChange();
    },
    [ensureEditorFocused, emitChange]
  );

  const handlePaste = useCallback(
    (e: React.ClipboardEvent<HTMLDivElement>) => {
      e.preventDefault();
      const rawHtml = e.clipboardData.getData('text/html');
      const rawText = e.clipboardData.getData('text/plain');

      if (rawHtml && rawHtml.trim()) {
        const safe = sanitizeRichTextHtml(rawHtml);
        if (safe) {
          insertSafeNodesAtCursor(safe);
          return;
        }
      }
      if (rawText) {
        const safeFromPlain = plainTextToRichHtml(rawText);
        if (safeFromPlain) {
          insertSafeNodesAtCursor(safeFromPlain);
        }
      }
    },
    [insertSafeNodesAtCursor]
  );

  const handleInsertLiturgicalHelper = useCallback(
    (kind: 'CROSS' | 'VERSICLE' | 'ANTIPHON') => {
      if (kind === 'CROSS') {
        insertSafeNodesAtCursor(
          `<span style="color: ${LITURGICAL_RUBRIC_RED}">✠</span> `
        );
      } else if (kind === 'VERSICLE') {
        insertSafeNodesAtCursor(
          `<p><span style="color: ${LITURGICAL_RUBRIC_RED}"><strong>℣.</strong></span> </p><p><span style="color: ${LITURGICAL_RUBRIC_RED}"><strong>℟.</strong></span> </p>`
        );
      } else {
        insertSafeNodesAtCursor(
          `<span style="color: ${LITURGICAL_RUBRIC_RED}"><strong>ĐC:</strong></span> `
        );
      }
    },
    [insertSafeNodesAtCursor]
  );

  const btnBase = compact
    ? 'inline-flex items-center justify-center gap-1 px-2 py-1 rounded-md border text-xs min-h-[30px] min-w-[30px] transition-colors cursor-pointer select-none'
    : 'inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs min-h-[34px] min-w-[34px] transition-colors cursor-pointer select-none';

  const getBtnStyle = (active = false): React.CSSProperties =>
    active
      ? {
          backgroundColor: 'var(--v-accent-soft)',
          borderColor: 'var(--v-accent)',
          color: 'var(--v-accent)',
        }
      : {
          backgroundColor: 'var(--v-bg-elevated)',
          borderColor: 'var(--v-border)',
          color: 'var(--v-text-primary)',
        };

  return (
    <div
      className="rounded-xl border overflow-hidden"
      style={{
        borderColor: 'var(--v-border)',
        backgroundColor: 'var(--v-bg-secondary)',
      }}
    >
      {/* Word-like Rich Text Toolbar */}
      <div
        role="toolbar"
        aria-label={bi('Thanh công cụ định dạng văn bản', 'Rich text formatting toolbar')}
        className={`flex flex-wrap items-center ${compact ? 'gap-1 p-1.5' : 'gap-1.5 p-2'} border-b`}
        style={{
          borderColor: 'var(--v-border)',
          backgroundColor: 'var(--v-bg-elevated)',
        }}
      >
        {/* Group 1: Text Format (B / I / U) */}
        <div className="inline-flex items-center gap-1 pr-1.5 border-r" style={{ borderColor: 'var(--v-border)' }}>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execFormatCommand('bold')}
            title={bi('In đậm (Ctrl+B)', 'Bold (Ctrl+B)')}
            aria-label={bi('In đậm', 'Bold')}
            aria-pressed={activeState.bold}
            className={btnBase}
            style={getBtnStyle(activeState.bold)}
          >
            <Bold className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execFormatCommand('italic')}
            title={bi('In nghiêng (Ctrl+I)', 'Italic (Ctrl+I)')}
            aria-label={bi('In nghiêng', 'Italic')}
            aria-pressed={activeState.italic}
            className={btnBase}
            style={getBtnStyle(activeState.italic)}
          >
            <Italic className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execFormatCommand('underline')}
            title={bi('Gạch chân (Ctrl+U)', 'Underline (Ctrl+U)')}
            aria-label={bi('Gạch chân', 'Underline')}
            aria-pressed={activeState.underline}
            className={btnBase}
            style={getBtnStyle(activeState.underline)}
          >
            <Underline className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        {/* Group 2: Liturgical Quick Colors + Custom Color Picker */}
        <div className="inline-flex items-center gap-1 pr-1.5 border-r" style={{ borderColor: 'var(--v-border)' }}>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleApplyColor(LITURGICAL_RUBRIC_RED)}
            title={bi('Đỏ phụng vụ (#991B1B) — Chữ chỉ dẫn, ℣. ℟., ĐC:', 'Liturgical Rubric Red (#991B1B)')}
            aria-label={bi('Màu đỏ phụng vụ', 'Liturgical Red')}
            className={`${btnBase} font-semibold`}
            style={{
              backgroundColor: 'var(--v-bg-elevated)',
              borderColor: 'color-mix(in srgb, #991B1B 45%, var(--v-border))',
              color: LITURGICAL_RUBRIC_RED,
            }}
          >
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: LITURGICAL_RUBRIC_RED }}
              aria-hidden="true"
            />
            <span>{bi('Đỏ', 'Red')}</span>
          </button>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => handleApplyColor(LITURGICAL_BRONZE_GOLD)}
            title={bi('Vàng đồng (#92400E)', 'Bronze Gold (#92400E)')}
            aria-label={bi('Màu vàng đồng', 'Bronze Gold')}
            className={`${btnBase} font-semibold`}
            style={{
              backgroundColor: 'var(--v-bg-elevated)',
              borderColor: 'color-mix(in srgb, #92400E 45%, var(--v-border))',
              color: LITURGICAL_BRONZE_GOLD,
            }}
          >
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: LITURGICAL_BRONZE_GOLD }}
              aria-hidden="true"
            />
            <span>{bi('Vàng đồng', 'Gold')}</span>
          </button>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleResetColor}
            title={bi('Màu chữ mặc định (Đen/Xám chuẩn)', 'Default text color')}
            aria-label={bi('Màu chữ mặc định', 'Default color')}
            className={btnBase}
            style={getBtnStyle(false)}
          >
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0 border"
              style={{
                backgroundColor: 'var(--v-text-primary)',
                borderColor: 'var(--v-border)',
              }}
              aria-hidden="true"
            />
            <span className="hidden sm:inline">{bi('Mặc định', 'Default')}</span>
          </button>

          <label
            className={`${btnBase} relative`}
            style={getBtnStyle(false)}
            title={bi('Chọn màu chữ tùy chỉnh', 'Custom text color')}
          >
            <Palette className="w-3.5 h-3.5 shrink-0" style={{ color: customColor }} aria-hidden="true" />
            <input
              ref={colorInputRef}
              type="color"
              value={customColor}
              aria-label={bi('Bảng chọn màu tùy chỉnh', 'Custom color picker')}
              onChange={(e) => {
                const next = e.target.value;
                setCustomColor(next);
                handleApplyColor(next);
              }}
              className="sr-only"
            />
          </label>
        </div>

        {/* Group 3: Alignment */}
        <div className="inline-flex items-center gap-1 pr-1.5 border-r" style={{ borderColor: 'var(--v-border)' }}>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execFormatCommand('justifyLeft')}
            title={bi('Căn trái', 'Align left')}
            aria-label={bi('Căn trái', 'Align left')}
            aria-pressed={activeState.alignLeft}
            className={btnBase}
            style={getBtnStyle(activeState.alignLeft)}
          >
            <AlignLeft className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execFormatCommand('justifyCenter')}
            title={bi('Căn giữa (Thánh thi, tiêu đề, lời kinh)', 'Align center')}
            aria-label={bi('Căn giữa', 'Align center')}
            aria-pressed={activeState.alignCenter}
            className={btnBase}
            style={getBtnStyle(activeState.alignCenter)}
          >
            <AlignCenter className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execFormatCommand('justifyRight')}
            title={bi('Căn phải', 'Align right')}
            aria-label={bi('Căn phải', 'Align right')}
            aria-pressed={activeState.alignRight}
            className={btnBase}
            style={getBtnStyle(activeState.alignRight)}
          >
            <AlignRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execFormatCommand('justifyFull')}
            title={bi('Căn đều 2 bên (Tiểu sử dài)', 'Justify')}
            aria-label={bi('Căn đều 2 bên', 'Justify')}
            aria-pressed={activeState.alignJustify}
            className={btnBase}
            style={getBtnStyle(activeState.alignJustify)}
          >
            <AlignJustify className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        {/* Group 4: Lists, Blockquote & Clear Formatting */}
        <div className="inline-flex items-center gap-1 pr-1.5 border-r last:border-r-0 last:pr-0" style={{ borderColor: 'var(--v-border)' }}>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execFormatCommand('insertUnorderedList')}
            title={bi('Danh sách dấu chấm', 'Bulleted list')}
            aria-label={bi('Danh sách dấu chấm', 'Bulleted list')}
            aria-pressed={activeState.ul}
            className={btnBase}
            style={getBtnStyle(activeState.ul)}
          >
            <List className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => execFormatCommand('insertOrderedList')}
            title={bi('Danh sách đánh số', 'Numbered list')}
            aria-label={bi('Danh sách đánh số', 'Numbered list')}
            aria-pressed={activeState.ol}
            className={btnBase}
            style={getBtnStyle(activeState.ol)}
          >
            <ListOrdered className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleToggleBlockquote}
            title={bi('Trích dẫn nổi bật (Blockquote)', 'Blockquote')}
            aria-label={bi('Trích dẫn nổi bật', 'Blockquote')}
            aria-pressed={activeState.blockquote}
            className={btnBase}
            style={getBtnStyle(activeState.blockquote)}
          >
            <Quote className="w-3.5 h-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleClearFormatting}
            title={bi('Xóa định dạng rác (từ Word/Web) về văn bản sạch', 'Clear formatting')}
            aria-label={bi('Xóa định dạng', 'Clear formatting')}
            className={btnBase}
            style={getBtnStyle(false)}
          >
            <Eraser className="w-3.5 h-3.5" aria-hidden="true" />
            {!compact && <span className="hidden md:inline">{bi('Xóa định dạng', 'Clear')}</span>}
          </button>
        </div>

        {/* Group 5: Optional Liturgical Quick Inserts */}
        {showLiturgicalHelpers && (
          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => handleInsertLiturgicalHelper('CROSS')}
              title={bi('Chèn dấu Thánh Giá ✠', 'Insert Cross ✠')}
              className={`${btnBase} font-semibold`}
              style={getBtnStyle(false)}
            >
              <Cross className="w-3.5 h-3.5" style={{ color: LITURGICAL_RUBRIC_RED }} aria-hidden="true" />
              <span>✠</span>
            </button>

            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => handleInsertLiturgicalHelper('VERSICLE')}
              title={bi('Chèn Xướng ℣. / Đáp ℟.', 'Insert Versicle ℣. / Response ℟.')}
              className={`${btnBase} font-semibold`}
              style={getBtnStyle(false)}
            >
              <span style={{ color: LITURGICAL_RUBRIC_RED }}>℣ / ℟</span>
            </button>

            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => handleInsertLiturgicalHelper('ANTIPHON')}
              title={bi('Chèn nhãn Điệp ca (ĐC:)', 'Insert Antiphon label (ĐC:)')}
              className={`${btnBase} font-semibold`}
              style={getBtnStyle(false)}
            >
              <span style={{ color: LITURGICAL_RUBRIC_RED }}>ĐC:</span>
            </button>
          </div>
        )}
      </div>

      {/* Editable WYSIWYG Canvas */}
      <div className="relative">
        {isEmpty && placeholder && (
          <div
            aria-hidden="true"
            className="pointer-events-none select-none absolute inset-x-3.5 top-3 text-sm leading-relaxed whitespace-pre-line opacity-55"
            style={{ color: 'var(--v-text-muted)' }}
          >
            {placeholder}
          </div>
        )}

        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          role="textbox"
          aria-multiline="true"
          aria-label={ariaLabel ?? bi('Trình soạn thảo văn bản', 'Rich text editor')}
          onInput={emitChange}
          onPaste={handlePaste}
          onKeyUp={refreshActiveFormatting}
          onMouseUp={refreshActiveFormatting}
          onBlur={emitChange}
          className={`w-full px-3.5 sm:px-4 py-3 text-sm leading-relaxed font-sans outline-none focus-visible:ring-2 focus-visible:ring-inset [&_p]:mb-2.5 [&_p:last-child]:mb-0 [&_ul]:list-disc [&_ul]:pl-6 [&_ul]:my-2 [&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:my-2 [&_li]:mb-1 [&_blockquote]:border-l-4 [&_blockquote]:border-amber-700 [&_blockquote]:pl-3.5 [&_blockquote]:py-1.5 [&_blockquote]:my-2.5 [&_blockquote]:italic ${minHeightClass}`}
          style={{
            color: 'var(--v-text-primary)',
            backgroundColor: 'var(--v-bg-secondary)',
          }}
        />
      </div>
    </div>
  );
}
