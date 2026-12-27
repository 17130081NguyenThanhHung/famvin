import React, { useMemo } from 'react';
import {
  parseSanitizedHtmlToAst,
  type RichTextAstNode,
} from '../../lib/rich-text-sanitizer';

interface SafeRichTextRendererProps {
  html: string;
  className?: string;
  /** When true, hides elements explicitly styled in liturgical red (#991B1B / var(--v-rubric)) if rubrics are toggled off */
  hideRubrics?: boolean;
}

function isLiturgicalRedColor(color?: string): boolean {
  if (!color) return false;
  const norm = color.trim().toLowerCase();
  return (
    norm === '#991b1b' ||
    norm === '#8b1e1e' ||
    norm === '#8b1e24' ||
    norm === '#b91c1c' ||
    norm === '#dc2626' ||
    norm === 'var(--v-rubric)'
  );
}

function renderAstNode(
  node: RichTextAstNode,
  key: string,
  hideRubrics: boolean
): React.ReactNode {
  if (node.type === 'text') {
    return node.value;
  }

  if (node.tag === 'br') {
    return <br key={key} />;
  }

  if (hideRubrics && isLiturgicalRedColor(node.style?.color)) {
    return null;
  }

  const inlineStyle: React.CSSProperties | undefined = node.style
    ? {
        ...(node.style.color ? { color: node.style.color } : {}),
        ...(node.style.textAlign ? { textAlign: node.style.textAlign } : {}),
      }
    : undefined;

  const children = node.children
    .map((child, idx) => renderAstNode(child, `${key}-${idx}`, hideRubrics))
    .filter((child) => child !== null && child !== undefined && child !== '');

  if (
    (node.tag === 'p' || node.tag === 'div' || node.tag === 'blockquote' || node.tag === 'li') &&
    children.length === 0
  ) {
    return null;
  }

  switch (node.tag) {
    case 'strong':
      return (
        <strong key={key} className="font-semibold" style={inlineStyle}>
          {children}
        </strong>
      );
    case 'em':
      return (
        <em key={key} className="italic font-normal" style={inlineStyle}>
          {children}
        </em>
      );
    case 'u':
      return (
        <u key={key} className="underline underline-offset-2" style={inlineStyle}>
          {children}
        </u>
      );
    case 'span':
      return (
        <span key={key} style={inlineStyle}>
          {children}
        </span>
      );
    case 'ul':
      return (
        <ul
          key={key}
          className="list-disc pl-6 my-2 space-y-1.5"
          style={inlineStyle}
        >
          {children}
        </ul>
      );
    case 'ol':
      return (
        <ol
          key={key}
          className="list-decimal pl-6 my-2 space-y-1.5"
          style={inlineStyle}
        >
          {children}
        </ol>
      );
    case 'li':
      return (
        <li key={key} className="leading-[var(--v-reader-lh)]" style={inlineStyle}>
          {children}
        </li>
      );
    case 'blockquote':
      return (
        <blockquote
          key={key}
          className="my-3 rounded-r-xl border-l-4 px-4 py-3 italic font-normal leading-[var(--v-reader-lh)]"
          style={{
            borderLeftColor: 'var(--v-accent)',
            backgroundColor: 'var(--v-bg-secondary)',
            ...inlineStyle,
          }}
        >
          {children}
        </blockquote>
      );
    case 'div':
      return (
        <div key={key} className="leading-[var(--v-reader-lh)]" style={inlineStyle}>
          {children}
        </div>
      );
    case 'p':
    default:
      return (
        <p key={key} className="leading-[var(--v-reader-lh)]" style={inlineStyle}>
          {children}
        </p>
      );
  }
}

/**
 * Renders rich formatted text safely via pure React JSX elements from a strictly sanitized AST.
 * Never uses dangerouslySetInnerHTML.
 */
export function SafeRichTextRenderer({
  html,
  className = 'space-y-3',
  hideRubrics = false,
}: SafeRichTextRendererProps) {
  const ast = useMemo(() => parseSanitizedHtmlToAst(html), [html]);

  if (ast.length === 0) return null;

  return (
    <div className={className}>
      {ast.map((node, idx) => renderAstNode(node, `rt-${idx}`, hideRubrics))}
    </div>
  );
}
