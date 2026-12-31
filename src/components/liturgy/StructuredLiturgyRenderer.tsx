import React, { useMemo } from 'react';
import type {
  PsalmMetadataHeader,
  PsalmodyClosingMeta,
  StructuredLiturgyBlock,
} from '../../types/liturgy';
import {
  DEFAULT_STUDIO_PREFERENCES,
  useOptionalStudio,
} from '../../context/StudioContext';
import {
  type AntiphonRef,
  enrichPsalmCanticleClosingBlocks,
  isLiturgicalRedHeading,
  isScriptureReadingTitle,
  normalizeDisplayBlocks,
  parsePsalmMetadataLines,
  parseRomanDivisionFromAntiphon,
  stripLeadingResponsoryDash,
} from '../../lib/liturgy-block-format';
import { parseSafeLiturgicalInline } from '../../services/liturgical-smart-formatter';
import {
  extractLeadingReadingSummary,
  formatScriptureVerses,
  isClosingReadingAcclamation,
  PoeticVerseLine,
  ScriptureReadingParagraphs,
  ScriptureVerseText,
  type ScriptureVerseToken,
} from '../../services/scripture-verse-formatter';
import { SafeRichTextRenderer } from '../common/SafeRichTextRenderer';
import { uiLabel } from '../../lib/i18n';

interface StructuredLiturgyRendererProps {
  primaryBlocks: StructuredLiturgyBlock[];
  secondaryBlocks?: StructuredLiturgyBlock[];
  primaryLangLabel?: string;
  secondaryLangLabel?: string;
  sectionTitle?: string;
  sectionCitation?: string;
  isReadingSection?: boolean;
  closingAntiphon?: AntiphonRef | null;
  secondaryClosingAntiphon?: AntiphonRef | null;
  psalmodyClosing?: PsalmodyClosingMeta;
  psalmMeta?: PsalmMetadataHeader;
  secondaryPsalmMeta?: PsalmMetadataHeader;
  sectionPsalmPrayer?: string;
  secondarySectionPsalmPrayer?: string;
  sundayCycle?: 'A' | 'B' | 'C';
  enablePsalmodyClosure?: boolean;
  enableVerseSuperscript?: boolean;
  overrideLang?: string;
  overrideShowRubrics?: boolean;
  overrideReadingLayout?: 'FOCUS' | 'CHOIR' | 'STUDY';
  secondaryUnavailableNotice?: string;
}

function isPoeticStanzaBlock(block?: StructuredLiturgyBlock): boolean {
  if (!block || block.html) return false;
  if (block.type === 'verse' && block.label !== 'PETITION') return true;
  if (block.type === 'paragraph' && !block.label) return true;
  return false;
}

function getResponsoryTurnLabels(lang: string): {
  leader: string;
  reply: string;
  both: string;
} {
  const code = (lang || 'vi').trim().toLowerCase().slice(0, 2);
  if (code === 'vi') {
    return { leader: 'X', reply: 'Đ', both: 'XĐ' };
  }
  if (code === 'fr') {
    return { leader: 'V/', reply: 'R/', both: 'V/R/' };
  }
  return { leader: 'V.', reply: 'R.', both: 'V./R.' };
}

const READING_SOURCE_NOTE_RE =
  /^(?:✠\s*)?(?:Trích\s+|Bài\s+trích\s+|Tin\s+Mừng\s+|A\s+reading\s+from\s+|From\s+|Reading\s+from\s+|Lecture\s+|De\s+la\s+|Du\s+|Lectura\s+|Del\s+|Lettura\s+|Dal(?:la|lo|l['’])?\s+)/i;

function isPlainScriptureParagraphBlock(block?: StructuredLiturgyBlock): boolean {
  return Boolean(
    block &&
      block.type === 'paragraph' &&
      !block.html &&
      !block.label &&
      block.text &&
      !block.text.includes('[red]')
  );
}

/**
 * Ensures reading sections conform to the 4-part header ordering:
 * READING_HEADING -> optional READING_SUMMARY (above source) -> READING_SOURCE -> body paragraphs.
 * Handles both newly tagged OOR blocks and legacy reading blocks where `NOTE` (source) preceded a
 * leading thematic summary paragraph.
 */
function prepareReadingDisplayBlocks(
  blocks: StructuredLiturgyBlock[],
  isReadingSection: boolean
): StructuredLiturgyBlock[] {
  if (!isReadingSection || blocks.length === 0) return blocks;

  const hasExplicitSummary = blocks.some(
    (b) => b.type === 'rubric' && b.label === 'READING_SUMMARY'
  );
  const firstPlainParaIdx = blocks.findIndex((b) => isPlainScriptureParagraphBlock(b));

  const out: StructuredLiturgyBlock[] = blocks.map((b, idx) => {
    if (
      b.type === 'rubric' &&
      b.label === 'NOTE' &&
      b.text &&
      (firstPlainParaIdx === -1 || idx < firstPlainParaIdx) &&
      READING_SOURCE_NOTE_RE.test(b.text.trim())
    ) {
      return { ...b, label: 'READING_SOURCE' };
    }
    return b;
  });

  const ensureHeadingFirst = (list: StructuredLiturgyBlock[]): StructuredLiturgyBlock[] => {
    const headingIdx = list.findIndex(
      (b) => b.type === 'rubric' && (b.label === 'READING_HEADING' || b.label === 'HEADING')
    );
    if (headingIdx > 0) {
      const headingBlock = list[headingIdx];
      return [headingBlock, ...list.slice(0, headingIdx), ...list.slice(headingIdx + 1)];
    }
    return list;
  };

  if (hasExplicitSummary || firstPlainParaIdx === -1) {
    return ensureHeadingFirst(out);
  }

  // Gather contiguous leading plain paragraphs to check if paragraphs[0] is a thematic summary
  const trailingParagraphs: string[] = [];
  for (let i = firstPlainParaIdx; i < out.length; i += 1) {
    const blk = out[i];
    if (!isPlainScriptureParagraphBlock(blk)) break;
    trailingParagraphs.push(blk.text!.trim());
  }

  const { summary } = extractLeadingReadingSummary(trailingParagraphs);
  if (!summary) {
    return ensureHeadingFirst(out);
  }

  // Remove the summary paragraph from its old position and insert it ABOVE READING_SOURCE
  const withoutSummary = [
    ...out.slice(0, firstPlainParaIdx),
    ...out.slice(firstPlainParaIdx + 1),
  ];
  const sourceIdx = withoutSummary.findIndex(
    (b) => b.type === 'rubric' && b.label === 'READING_SOURCE'
  );
  const summaryBlock: StructuredLiturgyBlock = {
    type: 'rubric',
    label: 'READING_SUMMARY',
    text: summary,
  };
  const resultWithSummary =
    sourceIdx >= 0
      ? [
          ...withoutSummary.slice(0, sourceIdx),
          summaryBlock,
          ...withoutSummary.slice(sourceIdx),
        ]
      : [
          ...withoutSummary.slice(0, firstPlainParaIdx),
          summaryBlock,
          ...withoutSummary.slice(firstPlainParaIdx),
        ];

  return ensureHeadingFirst(resultWithSummary);
}

function SafeInlineText({
  text,
  showRubrics,
  preserveLiturgicalPause = false,
}: {
  text?: string;
  showRubrics: boolean;
  preserveLiturgicalPause?: boolean;
}) {
  if (!text) return null;
  if (!text.includes('[red]') && !text.includes('*') && !text.includes('†')) {
    return <>{text}</>;
  }
  const runs = parseSafeLiturgicalInline(text, {
    preserveLiturgicalAsterisk: preserveLiturgicalPause,
  });
  return (
    <>
      {runs.map((run, idx) => {
        if (run.pauseMarker) {
          return (
            <span
              key={idx}
              data-liturgy-pause-marker="true"
              className="not-italic font-normal opacity-75"
              style={{ color: 'var(--v-rubric)' }}
            >
              {run.text}
            </span>
          );
        }
        if (run.rubric) {
          if (!showRubrics) return null;
          return (
            <span
              key={idx}
              className="italic font-medium"
              style={{ color: 'var(--v-rubric)' }}
            >
              {run.text}
            </span>
          );
        }
        if (run.bold) {
          return (
            <strong key={idx} className="font-semibold">
              {run.text}
            </strong>
          );
        }
        if (run.italic) {
          return (
            <em key={idx} className="italic font-normal">
              {run.text}
            </em>
          );
        }
        return <React.Fragment key={idx}>{run.text}</React.Fragment>;
      })}
    </>
  );
}

/**
 * Centered Psalm / Canticle Metadata Header rendered cleanly below opening `Ant.` / `ĐC:` boxes:
 * - `psalmTitle`: centered, bold (`font-semibold`), liturgical rubric (`var(--v-rubric)`).
 * - `psalmSubtitle`: centered, soft liturgical rubric (`var(--v-rubric-soft)`), smaller than `psalmTitle`.
 * - `psalmEpigraph`: centered, italic, muted (`var(--v-text-muted)`), small (`text-sm`), generous bottom spacing before Stanza 1.
 * Any missing/empty field is omitted cleanly.
 */
export function PsalmMetadataHeaderView({
  psalmTitle,
  psalmSubtitle,
  psalmEpigraph,
}: PsalmMetadataHeader) {
  const title = psalmTitle?.trim();
  const subtitle = psalmSubtitle?.trim();
  const epigraph = psalmEpigraph?.trim();
  if (!title && !subtitle && !epigraph) return null;

  return (
    <div
      data-liturgy-block="psalm-header"
      className="mt-3 mb-4 pb-1 text-center space-y-1 max-w-2xl mx-auto"
    >
      {title && (
        <p
          data-liturgy-field="psalm-title"
          className="m-0 text-center font-reader-subheading font-semibold text-[var(--v-rubric)] leading-snug"
        >
          {title}
        </p>
      )}
      {subtitle && (
        <p
          data-liturgy-field="psalm-subtitle"
          className="m-0 text-center font-reader text-[0.94em] font-normal text-[var(--v-rubric-soft)] leading-snug"
        >
          {subtitle}
        </p>
      )}
      {epigraph && (
        <p
          data-liturgy-field="psalm-epigraph"
          className="m-0 pt-0.5 text-center italic font-normal text-sm text-[var(--v-text-muted)] leading-[var(--v-reader-lh)]"
        >
          {epigraph}
        </p>
      )}
    </div>
  );
}

/**
 * Centered bold liturgical rubric (`var(--v-rubric)`) Roman numeral psalm division header
 * (`I`, `II`, `III`, etc.) displayed on its own line immediately above each division's `ĐC:` box.
 */
function RomanDivisionHeading({
  numeral,
  withUnitDividerTop = false,
}: {
  numeral: string;
  withUnitDividerTop?: boolean;
}) {
  return (
    <div
      data-liturgy-block="roman-division"
      data-liturgy-unit-divider={withUnitDividerTop ? 'true' : undefined}
      className={
        withUnitDividerTop
          ? 'mt-7 pt-6 border-t border-[var(--v-border)]/70 mb-1.5 text-center font-reader-subheading font-bold tracking-widest text-[var(--v-rubric)]'
          : 'mt-5 mb-1.5 text-center font-reader-subheading font-bold tracking-widest text-[var(--v-rubric)]'
      }
    >
      {numeral}
    </div>
  );
}

/**
 * Returns true when `blocks[idx]` begins a new Psalm division (`RomanDivisionHeading`) or
 * subsequent Psalm/Canticle heading immediately after a closing repeated `AntiphonBox`
 * within the same renderer.
 */
export function shouldRenderUnitDividerBefore(
  blocks: StructuredLiturgyBlock[],
  idx: number
): boolean {
  if (idx <= 0 || idx >= blocks.length) return false;
  const prev = blocks[idx - 1];
  const curr = blocks[idx];
  if (!prev || !curr) return false;

  // Must follow a closing antiphon (i.e. an antiphon preceded earlier by spoken verses/doxology)
  if (prev.type !== 'antiphon') return false;
  const hadSpokenBodyBeforePrev = blocks
    .slice(0, idx - 1)
    .some(
      (b) =>
        (b.type === 'verse' && b.label !== 'PETITION') ||
        b.type === 'doxology' ||
        (b.type === 'rubric' && b.label === 'NO_DOXOLOGY_RUBRIC')
    );
  if (!hadSpokenBodyBeforePrev) return false;

  if (curr.type === 'rubric') {
    if (curr.label === 'ROMAN_DIVISION' && Boolean(curr.text)) return true;
    if (curr.label === 'HEADING' || isLiturgicalRedHeading(curr.text)) return true;
  }
  if (curr.type === 'antiphon') {
    const parsed = parseRomanDivisionFromAntiphon(curr.label, curr.text);
    if (parsed.romanNumeral) return true;
  }
  return false;
}

/**
 * Unified styled antiphon card (`ĐC:` bold liturgical red label + italic body,
 * subtle cream surface + 3px liturgical red left accent bar).
 * Shared identically by opening antiphons and closing repeated antiphons across
 * Psalms, Invitatory, and Gospel Canticles (Benedictus / Magnificat / Nunc Dimittis).
 * Automatically separates any leading Roman numeral division prefix (e.g. "I. ĐC:", "II. ĐC:")
 * onto its own centered bold crimson line above the antiphon box.
 */
export function AntiphonBox({
  label,
  text,
  html,
  showRubrics,
  withUnitDividerTop = false,
  enableVerseSuperscript = false,
}: {
  label?: string;
  text?: string;
  html?: string;
  showRubrics: boolean;
  withUnitDividerTop?: boolean;
  enableVerseSuperscript?: boolean;
}) {
  const { romanNumeral, antiphonLabel, antiphonText } = parseRomanDivisionFromAntiphon(label, text);
  return (
    <>
      {romanNumeral && (
        <RomanDivisionHeading
          numeral={romanNumeral}
          withUnitDividerTop={withUnitDividerTop}
        />
      )}
      <div
        data-liturgy-block="antiphon"
        className="my-3.5 px-4 py-3 rounded-lg border border-l-[3px] text-left"
        style={{
          backgroundColor: 'var(--v-bg-secondary)',
          borderTopColor: 'var(--v-border)',
          borderRightColor: 'var(--v-border)',
          borderBottomColor: 'var(--v-border)',
          borderLeftColor: 'var(--v-rubric)',
          color: 'var(--v-text-primary)',
        }}
      >
        {html ? (
          <SafeRichTextRenderer
            html={html}
            className="font-reader font-normal space-y-1.5 leading-[var(--v-reader-lh)] text-left"
            hideRubrics={!showRubrics}
          />
        ) : (
          <p
            className="font-reader m-0 leading-[var(--v-reader-lh)] text-left"
            style={{ color: 'var(--v-text-primary)' }}
          >
            <span
              className="font-semibold tracking-wide mr-2 not-italic"
              style={{ color: 'var(--v-rubric)' }}
            >
              {antiphonLabel}
            </span>
            <span className="italic font-normal" style={{ color: 'var(--v-text-primary)' }}>
              {enableVerseSuperscript && antiphonText ? (
                <PoeticVerseLine
                  text={antiphonText}
                  renderText={(chunk) => (
                    <SafeInlineText
                      text={chunk}
                      showRubrics={showRubrics}
                      preserveLiturgicalPause
                    />
                  )}
                />
              ) : (
                <SafeInlineText
                  text={antiphonText}
                  showRubrics={showRubrics}
                  preserveLiturgicalPause
                />
              )}
            </span>
          </p>
        )}
      </div>
    </>
  );
}

export function SingleBlockView({
  block,
  lang,
  showRubrics,
  readingLayout,
  fallbackIntercessionResponse,
  withUnitDividerTop = false,
  isReadingSection = false,
  isPoeticHymnSection = false,
  suppressPoeticBorderLeft = false,
  enableVerseSuperscript = false,
  precomputedVerseTokens,
}: {
  block: StructuredLiturgyBlock;
  lang: string;
  showRubrics: boolean;
  readingLayout: 'FOCUS' | 'CHOIR' | 'STUDY';
  fallbackIntercessionResponse?: string;
  withUnitDividerTop?: boolean;
  isReadingSection?: boolean;
  isPoeticHymnSection?: boolean;
  suppressPoeticBorderLeft?: boolean;
  enableVerseSuperscript?: boolean;
  precomputedVerseTokens?: ScriptureVerseToken[];
}) {
  if (block.html) {
    if (block.type === 'antiphon') {
      return (
        <AntiphonBox
          label={block.label}
          html={block.html}
          showRubrics={showRubrics}
          withUnitDividerTop={withUnitDividerTop}
        />
      );
    }

    if (block.type === 'doxology') {
      return (
        <div
          data-liturgy-block="doxology"
          className="mt-4 mb-3 pt-3 border-t font-reader italic font-normal leading-[var(--v-reader-lh)] space-y-2"
          style={{ borderColor: 'var(--v-border)', color: 'var(--v-text-primary)' }}
        >
          <SafeRichTextRenderer
            html={block.html}
            className="space-y-1.5 leading-[var(--v-reader-lh)]"
            hideRubrics={!showRubrics}
          />
        </div>
      );
    }

    return (
      <SafeRichTextRenderer
        html={block.html}
        className="font-reader my-2.5 space-y-2 leading-[var(--v-reader-lh)]"
        hideRubrics={!showRubrics}
      />
    );
  }

  if (block.type === 'rubric') {
    if (block.label === 'PSALM_HEADER' || block.label === 'EPIGRAPH') {
      const hasStructuredFields = Boolean(
        block.psalmTitle?.trim() || block.psalmSubtitle?.trim() || block.psalmEpigraph?.trim()
      );
      if (hasStructuredFields) {
        return (
          <PsalmMetadataHeaderView
            psalmTitle={block.psalmTitle}
            psalmSubtitle={block.psalmSubtitle}
            psalmEpigraph={block.psalmEpigraph}
          />
        );
      }
      const epigraphLines =
        block.lines && block.lines.length > 0
          ? block.lines
          : block.text
            ? [block.text]
            : [];
      if (epigraphLines.length === 0) return null;
      const parsed = parsePsalmMetadataLines(epigraphLines, {
        preferEpigraphForSingleSentence: true,
      });
      return (
        <PsalmMetadataHeaderView
          psalmTitle={parsed.psalmTitle}
          psalmSubtitle={parsed.psalmSubtitle}
          psalmEpigraph={parsed.psalmEpigraph}
        />
      );
    }

    if (block.label === 'NO_DOXOLOGY_RUBRIC') {
      if (!block.text) return null;
      return (
        <p
          data-liturgy-block="no-doxology-rubric"
          className="text-[var(--v-rubric)] italic font-normal text-sm my-2.5 leading-[var(--v-reader-lh)]"
        >
          {block.text}
        </p>
      );
    }

    if (block.label === 'NOTE') {
      if (!block.text) return null;
      return (
        <p
          className="font-reader-rubric font-normal italic my-2"
          style={{ color: 'var(--v-text-muted)' }}
        >
          {block.text}
        </p>
      );
    }

    if (block.label === 'INTERCESSION_RESPONSE') {
      const respTag = lang === 'vi' ? 'Đ:' : '℟.';
      return (
        <div
          data-liturgy-block="intercession-response"
          className="my-2.5 px-3.5 py-2 rounded-lg border font-reader italic font-normal"
          style={{
            backgroundColor: 'var(--v-bg-secondary)',
            borderColor: 'var(--v-border)',
            color: 'var(--v-text-primary)',
          }}
        >
          <p className="m-0 leading-[var(--v-reader-lh)]">
            <span
              data-liturgy-tag="intercession-response-label"
              className="font-semibold not-italic mr-2 text-[var(--v-rubric)]"
              style={{ color: 'var(--v-rubric)' }}
            >
              {respTag}
            </span>
            <span className="italic font-normal" style={{ color: 'var(--v-text-primary)' }}>
              <SafeInlineText
                text={block.text}
                showRubrics={showRubrics}
                preserveLiturgicalPause
              />
            </span>
          </p>
        </div>
      );
    }

    if (
      block.label === 'RESPONSORY_XD' ||
      block.label === 'RESPONSORY_X' ||
      block.label === 'RESPONSORY_D'
    ) {
      const cleanedTurnText = stripLeadingResponsoryDash(block.text);
      if (!cleanedTurnText) return null;
      const isReply = block.label === 'RESPONSORY_D';
      const labels = getResponsoryTurnLabels(lang);
      const tag =
        block.label === 'RESPONSORY_XD'
          ? labels.both
          : isReply
            ? labels.reply
            : labels.leader;
      return (
        <div
          data-liturgy-block="responsory-turn"
          data-responsory-role={isReply ? 'reply' : 'leader'}
          className="font-reader leading-[var(--v-reader-lh)] my-1.5 flex items-baseline gap-2.5 text-left"
        >
          <span
            data-liturgy-tag="responsory-label"
            className="w-6 shrink-0 font-semibold select-none"
            style={{ color: isReply ? 'var(--v-accent)' : 'var(--v-rubric)' }}
          >
            {tag}
          </span>
          <span
            className="flex-1 min-w-0"
            style={{ color: 'var(--v-text-primary)' }}
          >
            <SafeInlineText
              text={cleanedTurnText}
              showRubrics={showRubrics}
              preserveLiturgicalPause
            />
          </span>
        </div>
      );
    }

    if (block.label === 'ROMAN_DIVISION' && block.text) {
      return (
        <RomanDivisionHeading
          numeral={block.text}
          withUnitDividerTop={withUnitDividerTop}
        />
      );
    }

    if (block.label === 'READING_HEADING' || (isReadingSection && block.label === 'HEADING')) {
      if (!block.text) return null;
      return (
        <h4
          data-liturgy-block="reading-heading"
          className="font-editorial font-semibold text-[1.08em] sm:text-[1.15em] leading-snug text-[var(--v-rubric)] mt-1 mb-1.5"
        >
          {block.text}
        </h4>
      );
    }

    if (block.label === 'READING_SUMMARY') {
      if (!block.text) return null;
      return (
        <p
          data-liturgy-block="reading-summary"
          className="italic text-[var(--v-text-muted)] text-sm sm:text-[15px] leading-relaxed my-1.5"
        >
          {block.text}
        </p>
      );
    }

    if (block.label === 'READING_SOURCE') {
      if (!block.text) return null;
      return (
        <p
          data-liturgy-block="reading-source"
          className="font-reader font-semibold not-italic my-2.5 leading-[var(--v-reader-lh)]"
          style={{ color: 'var(--v-text-primary)' }}
        >
          {block.text}
        </p>
      );
    }

    const isHeading =
      block.label === 'HEADING' || isLiturgicalRedHeading(block.text);
    if (isHeading) {
      return (
        <h4
          data-liturgy-unit-divider={withUnitDividerTop ? 'true' : undefined}
          className={
            withUnitDividerTop
              ? 'font-reader-subheading mt-7 pt-6 border-t border-[var(--v-border)]/70 mb-2'
              : 'font-reader-subheading mt-5 mb-2'
          }
          style={{ color: 'var(--v-rubric)' }}
        >
          {block.text}
        </h4>
      );
    }
    if (!showRubrics) return null;
    return (
      <p
        className="font-reader-rubric italic my-2"
        style={{ color: 'var(--v-rubric)' }}
      >
        {block.text}
      </p>
    );
  }

  if (block.type === 'antiphon') {
    return (
      <AntiphonBox
        label={block.label}
        text={block.text}
        showRubrics={showRubrics}
        withUnitDividerTop={withUnitDividerTop}
        enableVerseSuperscript={enableVerseSuperscript}
      />
    );
  }

  if (block.type === 'response') {
    const isResponsory = block.label === 'RESPONSORY';
    if (isResponsory) {
      const labels = getResponsoryTurnLabels(lang);
      const cleanedLeader = stripLeadingResponsoryDash(block.leader);
      const peopleLines = block.people
        ? block.people
            .split(/\r?\n/)
            .map((ln) => stripLeadingResponsoryDash(ln) ?? '')
            .filter(Boolean)
        : [];
      return (
        <div
          data-liturgy-block="responsory-pair"
          className="my-2 space-y-2 font-reader leading-[var(--v-reader-lh)] text-left"
        >
          {cleanedLeader && (
            <div
              data-liturgy-block="responsory-turn"
              data-responsory-role="leader"
              className="flex items-baseline gap-2.5 text-left"
            >
              <span
                data-liturgy-tag="responsory-label"
                className="w-6 shrink-0 font-semibold select-none"
                style={{ color: 'var(--v-rubric)' }}
              >
                {labels.leader}
              </span>
              <span
                className="flex-1 min-w-0"
                style={{ color: 'var(--v-text-primary)' }}
              >
                <SafeInlineText
                  text={cleanedLeader}
                  showRubrics={showRubrics}
                  preserveLiturgicalPause
                />
              </span>
            </div>
          )}
          {peopleLines.length > 0 && (
            <div
              data-liturgy-block="responsory-turn"
              data-responsory-role="reply"
              className="flex items-baseline gap-2.5 text-left"
            >
              <span
                data-liturgy-tag="responsory-label"
                className="w-6 shrink-0 font-semibold select-none"
                style={{ color: 'var(--v-accent)' }}
              >
                {labels.reply}
              </span>
              <div
                className="flex-1 min-w-0 space-y-1"
                style={{ color: 'var(--v-text-primary)' }}
              >
                {peopleLines.map((line, idx) => (
                  <p key={idx} className="m-0 leading-[var(--v-reader-lh)]">
                    <SafeInlineText
                      text={line}
                      showRubrics={showRubrics}
                      preserveLiturgicalPause
                    />
                  </p>
                ))}
              </div>
            </div>
          )}
        </div>
      );
    }

    const presiderTag = lang === 'vi' ? 'Chủ sự:' : 'V./';
    const peopleTag = lang === 'vi' ? 'Cộng đoàn:' : 'R./';
    return (
      <div className="my-3 space-y-2 font-reader">
        {block.leader && (
          <p className="m-0">
            <span
              className="font-reader-tag font-semibold uppercase tracking-wider mr-2"
              style={{ color: 'var(--v-rubric)' }}
            >
              {presiderTag}
            </span>
            <span>
              <SafeInlineText text={block.leader} showRubrics={showRubrics} />
            </span>
          </p>
        )}
        {block.people && (() => {
          const peopleLines = block.people
            .split(/\r?\n/)
            .map((ln) => ln.trim())
            .filter(Boolean);
          return (
            <div className="pl-4 font-medium space-y-1.5">
              {peopleLines.map((line, idx) => (
                <p key={idx} className="m-0">
                  {idx === 0 && (
                    <span
                      className="font-reader-tag font-semibold uppercase tracking-wider mr-2"
                      style={{ color: 'var(--v-accent)' }}
                    >
                      {peopleTag}
                    </span>
                  )}
                  <span>
                    <SafeInlineText text={line} showRubrics={showRubrics} />
                  </span>
                </p>
              ))}
            </div>
          );
        })()}
      </div>
    );
  }

  if (block.type === 'verse') {
    if (block.label === 'PETITION') {
      const pLines =
        block.lines && block.lines.length > 0
          ? block.lines
          : block.text
            ? [block.text]
            : [];
      const firstPart = pLines[0] ?? '';
      const secondParts = pLines.slice(1);
      const lastLine = (pLines[pLines.length - 1] ?? '').trim();
      const rawRepeated = (block.people || fallbackIntercessionResponse || '').trim();
      const normCompare = (s: string) =>
        s.trim().replace(/^(?:℟\.?|R\.\/?|Đ:?)\s*/i, '').replace(/[.!?:;,\s]+$/g, '').replace(/\s+/g, ' ').toLowerCase();
      const isDuplicateOfLastLine =
        Boolean(rawRepeated) &&
        Boolean(lastLine) &&
        normCompare(lastLine) === normCompare(rawRepeated);
      const repeatedResponse = isDuplicateOfLastLine ? '' : rawRepeated;
      const respTag = lang === 'vi' ? 'Đ:' : '℟.';
      return (
        <div
          data-liturgy-block="petition"
          className="my-3.5 font-reader space-y-1.5"
        >
          {firstPart && (
            <p
              data-liturgy-block="petition-part-1"
              className="m-0 leading-[var(--v-reader-lh)] not-italic"
            >
              <SafeInlineText
                text={firstPart}
                showRubrics={showRubrics}
                preserveLiturgicalPause
              />
            </p>
          )}
          {secondParts.length > 0 && (
            <div
              data-liturgy-block="petition-part-2"
              className="ml-2 pl-3.5 border-l-2 border-[var(--v-rubric-border)] italic font-normal space-y-1"
              style={{ borderLeftColor: 'var(--v-rubric-border)', color: 'var(--v-text-primary)' }}
            >
              {secondParts.map((line, idx) => (
                <p key={idx} className="m-0 leading-[var(--v-reader-lh)] italic font-normal">
                  <SafeInlineText
                    text={line}
                    showRubrics={showRubrics}
                    preserveLiturgicalPause
                  />
                </p>
              ))}
            </div>
          )}
          {repeatedResponse && (
            <p
              data-liturgy-block="petition-response"
              className="m-0 pt-0.5 pl-2 italic font-normal leading-[var(--v-reader-lh)]"
              style={{ color: 'var(--v-text-primary)' }}
            >
              <span
                className="font-semibold not-italic mr-1.5 text-[var(--v-rubric)]"
                style={{ color: 'var(--v-rubric)' }}
              >
                {respTag}
              </span>
              <span className="italic font-normal">{repeatedResponse}</span>
            </p>
          )}
        </div>
      );
    }

    // Safety guard: only `type === 'antiphon'` ever renders as an AntiphonBox card,
    // and an orphan single-line `verse` block must NEVER receive isolated CHOIR_2 gray box shading.
    const effectiveVerseLines =
      block.lines && block.lines.length > 0
        ? block.lines.filter((ln) => ln.trim().length > 0)
        : block.text
          ? block.text
              .split(/\r?\n/)
              .map((ln) => ln.trim())
              .filter(Boolean)
          : [];
    const isOrphanSingleLineVerse = effectiveVerseLines.length === 1;
    const isChoir2 = block.role === 'CHOIR_2' && !isOrphanSingleLineVerse;
    const isChoirMode = readingLayout === 'CHOIR';
    const hasRubricBorderLeft =
      !suppressPoeticBorderLeft && ((isChoirMode && isChoir2) || isPoeticHymnSection);

    const stanzaClassName = suppressPoeticBorderLeft
      ? isChoirMode && isChoir2
        ? 'text-left px-3 py-2 rounded-lg transition-colors'
        : 'text-left py-0.5 transition-colors'
      : `text-left my-3 rounded-lg transition-colors ${
          isChoirMode
            ? isChoir2
              ? 'pl-5 sm:pl-8 pr-3 py-2.5 border-l-2 border-[var(--v-rubric-border)]'
              : isPoeticHymnSection
                ? 'pl-3.5 pr-3 py-2.5 border-l-2 border-[var(--v-rubric-border)]'
                : 'px-3 py-2.5'
            : isPoeticHymnSection
              ? 'pl-3.5 py-1 border-l-2 border-[var(--v-rubric-border)]'
              : 'py-1'
        }`;

    const stanzaStyle: React.CSSProperties | undefined = suppressPoeticBorderLeft
      ? isChoirMode && isChoir2
        ? { backgroundColor: 'var(--v-bg-secondary)' }
        : undefined
      : hasRubricBorderLeft
        ? {
            ...(isChoirMode && isChoir2 ? { backgroundColor: 'var(--v-bg-secondary)' } : {}),
            borderLeftColor: 'var(--v-rubric-border)',
          }
        : undefined;

    return (
      <div
        data-liturgy-block="stanza"
        data-choir-role={isOrphanSingleLineVerse ? 'CHOIR_1' : block.role || 'CHOIR_1'}
        className={stanzaClassName}
        style={stanzaStyle}
      >
        <div className="font-reader space-y-1">
          {effectiveVerseLines.map((line, idx) => (
            <p key={idx} className="m-0 leading-[var(--v-reader-lh)] text-left">
              {enableVerseSuperscript ? (
                <PoeticVerseLine
                  text={line}
                  renderText={(chunk) => (
                    <SafeInlineText
                      text={chunk}
                      showRubrics={showRubrics}
                      preserveLiturgicalPause
                    />
                  )}
                />
              ) : (
                <SafeInlineText
                  text={line}
                  showRubrics={showRubrics}
                  preserveLiturgicalPause
                />
              )}
            </p>
          ))}
        </div>
      </div>
    );
  }

  if (block.type === 'doxology') {
    const rawLines =
      block.lines && block.lines.length > 0
        ? block.lines
        : (block.text ?? '').split(/\r?\n/);
    const stanzas: string[][] = [];
    let currentStanza: string[] = [];
    for (const rawLine of rawLines) {
      const trimmed = rawLine.trim();
      if (!trimmed) {
        if (currentStanza.length > 0) {
          stanzas.push(currentStanza);
          currentStanza = [];
        }
      } else {
        currentStanza.push(trimmed);
      }
    }
    if (currentStanza.length > 0) {
      stanzas.push(currentStanza);
    }

    return (
      <div
        data-liturgy-block="doxology"
        className="mt-4 mb-3 pt-3 border-t font-reader italic font-normal leading-[var(--v-reader-lh)] space-y-2.5"
        style={{ borderColor: 'var(--v-border)', color: 'var(--v-text-primary)' }}
      >
        {stanzas.length > 0 ? (
          stanzas.map((stanzaLines, sIdx) => (
            <div key={sIdx} className="space-y-0.5">
              {stanzaLines.map((line, lIdx) => (
                <p key={lIdx} className="m-0 leading-[var(--v-reader-lh)]">
                  <SafeInlineText
                    text={line}
                    showRubrics={showRubrics}
                    preserveLiturgicalPause
                  />
                </p>
              ))}
            </div>
          ))
        ) : (
          <p className="m-0 leading-[var(--v-reader-lh)]">
            <SafeInlineText
              text={block.text}
              showRubrics={showRubrics}
              preserveLiturgicalPause
            />
          </p>
        )}
      </div>
    );
  }

  if (block.label === 'PSALM_PRAYER') {
    const prayerText = block.text?.trim();
    if (!prayerText) return null;
    return (
      <div
        data-liturgy-block="psalm-prayer"
        className="mt-3.5 mb-2 space-y-1 font-reader"
      >
        <p
          data-liturgy-field="psalm-prayer-label"
          className="font-reader-tag font-semibold uppercase tracking-wider m-0"
          style={{ color: 'var(--v-rubric)' }}
        >
          {uiLabel(lang, 'psalmPrayerLabel')}
        </p>
        <p
          data-liturgy-field="psalm-prayer-text"
          className="m-0 leading-[var(--v-reader-lh)]"
          style={{ color: 'var(--v-text-primary)' }}
        >
          <SafeInlineText text={prayerText} showRubrics={showRubrics} />
        </p>
      </div>
    );
  }

  // Default: paragraph
  if (isReadingSection && !block.label && block.text && isClosingReadingAcclamation(block.text)) {
    return (
      <p
        data-liturgy-block="reading-acclamation"
        className="font-reader my-3 italic font-medium leading-[var(--v-reader-lh)]"
        style={{ color: 'var(--v-rubric)' }}
      >
        {block.text.trim()}
      </p>
    );
  }

  return (
    <p
      className={`font-reader ${
        suppressPoeticBorderLeft ? 'm-0 py-0.5' : 'my-3'
      } leading-[var(--v-reader-lh)]${isReadingSection && !block.label ? ' text-justify' : ''}`}
    >
      {block.label && (
        <span
          className="font-reader-tag font-semibold uppercase tracking-wider mr-2"
          style={{ color: 'var(--v-rubric)' }}
        >
          {block.label}
        </span>
      )}
      {precomputedVerseTokens ? (
        <ScriptureVerseText tokens={precomputedVerseTokens} />
      ) : enableVerseSuperscript && block.text ? (
        <PoeticVerseLine
          text={block.text}
          renderText={(chunk) => (
            <SafeInlineText
              text={chunk}
              showRubrics={showRubrics}
              preserveLiturgicalPause={isPoeticHymnSection}
            />
          )}
        />
      ) : (
        <SafeInlineText
          text={block.text}
          showRubrics={showRubrics}
          preserveLiturgicalPause={isPoeticHymnSection}
        />
      )}
    </p>
  );
}

function buildPrecomputedVerseTokenMap(
  blocks: StructuredLiturgyBlock[],
  isReadingSection: boolean
): Map<number, ScriptureVerseToken[]> {
  const map = new Map<number, ScriptureVerseToken[]>();
  if (!isReadingSection || blocks.length === 0) return map;
  const indices: number[] = [];
  const texts: string[] = [];
  blocks.forEach((b, idx) => {
    if (isPlainScriptureParagraphBlock(b)) {
      indices.push(idx);
      texts.push(b.text!.trim());
    }
  });
  if (texts.length === 0) return map;
  const tokenized = formatScriptureVerses(texts);
  indices.forEach((blockIdx, listIdx) => {
    if (tokenized[listIdx]) {
      map.set(blockIdx, tokenized[listIdx]);
    }
  });
  return map;
}

export function StructuredLiturgyRenderer({
  primaryBlocks,
  secondaryBlocks,
  primaryLangLabel,
  secondaryLangLabel,
  sectionTitle,
  sectionCitation,
  isReadingSection,
  closingAntiphon,
  secondaryClosingAntiphon,
  psalmodyClosing,
  psalmMeta,
  secondaryPsalmMeta,
  sectionPsalmPrayer,
  secondarySectionPsalmPrayer,
  sundayCycle,
  enablePsalmodyClosure = true,
  enableVerseSuperscript = false,
  overrideLang,
  overrideShowRubrics,
  overrideReadingLayout,
  secondaryUnavailableNotice,
}: StructuredLiturgyRendererProps) {
  const studio = useOptionalStudio();
  const prefs = studio?.prefs ?? DEFAULT_STUDIO_PREFERENCES;
  const effectiveLang = overrideLang ?? prefs.primaryLanguage;
  const effectiveShowRubrics = overrideShowRubrics ?? prefs.showRubrics;
  const effectiveReadingLayout = overrideReadingLayout ?? prefs.readingLayout;

  const effectiveIsReadingSection =
    isReadingSection ?? isScriptureReadingTitle(sectionTitle);
  const isPoeticHymnSection = Boolean(
    sectionTitle &&
      /te\s*deum|thánh\s*thi|hymn|hymne|himno|inno/i.test(sectionTitle)
  );

  const normalizedPrimary = useMemo(() => {
    const normalized = normalizeDisplayBlocks(primaryBlocks, sectionTitle, {
      sundayCycle,
      psalmMeta,
      lang: effectiveLang,
    });
    const preparedBase = prepareReadingDisplayBlocks(normalized, effectiveIsReadingSection);
    const trimmedSectionPrayer = sectionPsalmPrayer?.trim();
    const hasPsalmPrayerBlock = preparedBase.some(
      (b) => b.label === 'PSALM_PRAYER' && Boolean(b.text?.trim())
    );
    const prepared =
      trimmedSectionPrayer && !hasPsalmPrayerBlock
        ? [
            ...preparedBase,
            {
              type: 'paragraph' as const,
              label: 'PSALM_PRAYER',
              text: trimmedSectionPrayer,
            },
          ]
        : preparedBase;
    if (!enablePsalmodyClosure) return prepared;
    const explicitClosing =
      psalmodyClosing?.explicitClosingAntiphonByLang?.[effectiveLang] ??
      psalmodyClosing?.explicitClosingAntiphonByLang?.vi ??
      psalmodyClosing?.explicitClosingAntiphonByLang?.en ??
      null;
    return enrichPsalmCanticleClosingBlocks(prepared, {
      sectionTitle,
      sectionCitation,
      lang: effectiveLang,
      fallbackAntiphon: closingAntiphon,
      suppressClosingAntiphon: psalmodyClosing?.suppressClosingAntiphon,
      explicitClosingAntiphon: explicitClosing,
      keepAsSingleUnit: psalmodyClosing?.keepAsSingleUnit,
      singleAntiphonAcrossSubUnits: psalmodyClosing?.singleAntiphonAcrossSubUnits,
    });
  }, [
    primaryBlocks,
    sectionTitle,
    sectionCitation,
    effectiveLang,
    effectiveIsReadingSection,
    closingAntiphon,
    psalmodyClosing,
    psalmMeta,
    sectionPsalmPrayer,
    sundayCycle,
    enablePsalmodyClosure,
  ]);

  const normalizedSecondary = useMemo(() => {
    if (!secondaryBlocks) return undefined;
    const normalized = normalizeDisplayBlocks(secondaryBlocks, sectionTitle, {
      sundayCycle,
      psalmMeta: secondaryPsalmMeta,
      lang: prefs.secondaryLanguage,
    });
    const preparedBase = prepareReadingDisplayBlocks(normalized, effectiveIsReadingSection);
    const trimmedSecPrayer = secondarySectionPsalmPrayer?.trim();
    const hasPsalmPrayerBlock = preparedBase.some(
      (b) => b.label === 'PSALM_PRAYER' && Boolean(b.text?.trim())
    );
    const prepared =
      trimmedSecPrayer && !hasPsalmPrayerBlock
        ? [
            ...preparedBase,
            {
              type: 'paragraph' as const,
              label: 'PSALM_PRAYER',
              text: trimmedSecPrayer,
            },
          ]
        : preparedBase;
    if (!enablePsalmodyClosure) return prepared;
    const explicitClosing =
      psalmodyClosing?.explicitClosingAntiphonByLang?.[prefs.secondaryLanguage] ??
      psalmodyClosing?.explicitClosingAntiphonByLang?.en ??
      psalmodyClosing?.explicitClosingAntiphonByLang?.vi ??
      null;
    return enrichPsalmCanticleClosingBlocks(prepared, {
      sectionTitle,
      sectionCitation,
      lang: prefs.secondaryLanguage,
      fallbackAntiphon: secondaryClosingAntiphon ?? closingAntiphon,
      suppressClosingAntiphon: psalmodyClosing?.suppressClosingAntiphon,
      explicitClosingAntiphon: explicitClosing,
      keepAsSingleUnit: psalmodyClosing?.keepAsSingleUnit,
      singleAntiphonAcrossSubUnits: psalmodyClosing?.singleAntiphonAcrossSubUnits,
    });
  }, [
    secondaryBlocks,
    sectionTitle,
    sectionCitation,
    prefs.secondaryLanguage,
    effectiveIsReadingSection,
    secondaryClosingAntiphon,
    closingAntiphon,
    psalmodyClosing,
    secondaryPsalmMeta,
    secondarySectionPsalmPrayer,
    sundayCycle,
    enablePsalmodyClosure,
  ]);

  const primaryVerseTokensMap = useMemo(
    () => buildPrecomputedVerseTokenMap(normalizedPrimary, effectiveIsReadingSection),
    [normalizedPrimary, effectiveIsReadingSection]
  );

  const secondaryVerseTokensMap = useMemo(
    () =>
      buildPrecomputedVerseTokenMap(
        normalizedSecondary ?? [],
        effectiveIsReadingSection
      ),
    [normalizedSecondary, effectiveIsReadingSection]
  );

  const resolveScopedIntercessionResponse = (
    blocks: StructuredLiturgyBlock[],
    idx: number
  ): string | undefined => {
    for (let j = idx - 1; j >= 0; j -= 1) {
      const candidate = blocks[j];
      if (!candidate) continue;
      if (candidate.type === 'rubric' && candidate.label === 'INTERCESSION_RESPONSE' && candidate.text) {
        return candidate.text.trim();
      }
      if (
        (candidate.type === 'rubric' || candidate.type === 'paragraph') &&
        candidate.text &&
        /^(?:Or|Hoặc)\s*:?$/i.test(candidate.text.trim())
      ) {
        return undefined;
      }
    }
    return undefined;
  };

  const renderBlockList = (
    blocks: StructuredLiturgyBlock[],
    listLang: string,
    listShowRubrics: boolean
  ) => {
    if (!effectiveIsReadingSection && isPoeticHymnSection) {
      const nodes: React.ReactNode[] = [];
      let i = 0;
      while (i < blocks.length) {
        if (isPoeticStanzaBlock(blocks[i])) {
          const startIdx = i;
          const runBlocks: StructuredLiturgyBlock[] = [];
          while (i < blocks.length && isPoeticStanzaBlock(blocks[i])) {
            runBlocks.push(blocks[i]);
            i += 1;
          }
          nodes.push(
            <div
              key={`poetic-group-${startIdx}`}
              data-liturgy-block="poetic-group"
              className="text-left my-3 pl-4 border-l-2 border-[var(--v-rubric-border)] space-y-3"
              style={{ borderLeftColor: 'var(--v-rubric-border)' }}
            >
              {runBlocks.map((b, offset) => (
                <SingleBlockView
                  key={startIdx + offset}
                  block={b}
                  lang={listLang}
                  showRubrics={listShowRubrics}
                  readingLayout={effectiveReadingLayout}
                  fallbackIntercessionResponse={resolveScopedIntercessionResponse(
                    blocks,
                    startIdx + offset
                  )}
                  withUnitDividerTop={false}
                  isPoeticHymnSection={true}
                  suppressPoeticBorderLeft={true}
                  enableVerseSuperscript={enableVerseSuperscript}
                />
              ))}
            </div>
          );
        } else {
          const block = blocks[i];
          const idx = i;
          nodes.push(
            <SingleBlockView
              key={idx}
              block={block}
              lang={listLang}
              showRubrics={listShowRubrics}
              readingLayout={effectiveReadingLayout}
              fallbackIntercessionResponse={resolveScopedIntercessionResponse(blocks, idx)}
              withUnitDividerTop={shouldRenderUnitDividerBefore(blocks, idx)}
              isPoeticHymnSection={true}
              enableVerseSuperscript={enableVerseSuperscript}
            />
          );
          i += 1;
        }
      }
      return <div className="space-y-1">{nodes}</div>;
    }

    if (!effectiveIsReadingSection) {
      return (
        <div className="space-y-1">
          {blocks.map((block, idx) => (
            <SingleBlockView
              key={idx}
              block={block}
              lang={listLang}
              showRubrics={listShowRubrics}
              readingLayout={effectiveReadingLayout}
              fallbackIntercessionResponse={resolveScopedIntercessionResponse(blocks, idx)}
              withUnitDividerTop={shouldRenderUnitDividerBefore(blocks, idx)}
              isPoeticHymnSection={isPoeticHymnSection}
              enableVerseSuperscript={enableVerseSuperscript}
            />
          ))}
        </div>
      );
    }

    const nodes: React.ReactNode[] = [];
    let i = 0;
    while (i < blocks.length) {
      if (isPlainScriptureParagraphBlock(blocks[i])) {
        const startIdx = i;
        const run: string[] = [];
        while (i < blocks.length && isPlainScriptureParagraphBlock(blocks[i])) {
          run.push(blocks[i].text!.trim());
          i += 1;
        }
        nodes.push(
          <ScriptureReadingParagraphs
            key={`scripture-run-${startIdx}`}
            paragraphs={run}
            className="space-y-3 my-3"
            paragraphClassName="font-reader m-0 leading-[var(--v-reader-lh)] text-justify"
          />
        );
      } else {
        const block = blocks[i];
        const idx = i;
        nodes.push(
          <SingleBlockView
            key={idx}
            block={block}
            lang={listLang}
            showRubrics={listShowRubrics}
            readingLayout={effectiveReadingLayout}
            fallbackIntercessionResponse={resolveScopedIntercessionResponse(blocks, idx)}
            withUnitDividerTop={shouldRenderUnitDividerBefore(blocks, idx)}
            isReadingSection
            isPoeticHymnSection={isPoeticHymnSection}
            enableVerseSuperscript={enableVerseSuperscript}
          />
        );
        i += 1;
      }
    }
    return <div className="space-y-1">{nodes}</div>;
  };

  const hasSecondaryContent = Boolean(normalizedSecondary && normalizedSecondary.length > 0);
  const isBilingual =
    !overrideLang &&
    prefs.bilingualEnabled &&
    prefs.secondaryLanguage !== prefs.primaryLanguage &&
    (hasSecondaryContent || Boolean(secondaryUnavailableNotice));

  if (!isBilingual) {
    return renderBlockList(normalizedPrimary, effectiveLang, effectiveShowRubrics);
  }

  if (prefs.bilingualLayout === 'SPLIT') {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8">
        <div>
          {primaryLangLabel && (
            <div
              className="text-xs font-semibold uppercase tracking-wider pb-2 mb-3 border-b"
              style={{ color: 'var(--v-text-muted)', borderColor: 'var(--v-border)' }}
            >
              {primaryLangLabel}
            </div>
          )}
          {renderBlockList(normalizedPrimary, prefs.primaryLanguage, prefs.showRubrics)}
        </div>

        <div
          className="md:pl-6 md:border-l"
          style={{ borderColor: 'var(--v-border)' }}
        >
          {secondaryLangLabel && (
            <div
              className="text-xs font-semibold uppercase tracking-wider pb-2 mb-3 border-b"
              style={{ color: 'var(--v-text-muted)', borderColor: 'var(--v-border)' }}
            >
              {secondaryLangLabel}
            </div>
          )}
          {hasSecondaryContent ? (
            renderBlockList(
              normalizedSecondary ?? [],
              prefs.secondaryLanguage,
              prefs.showRubrics
            )
          ) : (
            <p
              data-testid="bilingual-secondary-unavailable"
              className="text-xs sm:text-sm italic leading-relaxed py-2"
              style={{ color: 'var(--v-text-muted)' }}
            >
              {secondaryUnavailableNotice}
            </p>
          )}
        </div>
      </div>
    );
  }

  // INTERLEAVED bilingual mode: pair block-by-block (or show single concise notice if translation unavailable)
  if (!hasSecondaryContent && secondaryUnavailableNotice) {
    return (
      <div className="space-y-2">
        {renderBlockList(normalizedPrimary, prefs.primaryLanguage, prefs.showRubrics)}
        <p
          data-testid="bilingual-secondary-unavailable"
          className="text-xs italic leading-relaxed pt-1"
          style={{ color: 'var(--v-text-muted)' }}
        >
          {secondaryUnavailableNotice}
        </p>
      </div>
    );
  }

  const maxLen = Math.max(normalizedPrimary.length, normalizedSecondary?.length ?? 0);
  return (
    <div className="space-y-4">
      {Array.from({ length: maxLen }).map((_, idx) => {
        const pBlock = normalizedPrimary[idx];
        const sBlock = normalizedSecondary?.[idx];
        return (
          <div
            key={idx}
            className="pb-3 border-b last:border-b-0"
            style={{ borderColor: 'var(--v-border)' }}
          >
            {pBlock && (
              <SingleBlockView
                block={pBlock}
                lang={prefs.primaryLanguage}
                showRubrics={prefs.showRubrics}
                readingLayout={effectiveReadingLayout}
                fallbackIntercessionResponse={resolveScopedIntercessionResponse(normalizedPrimary, idx)}
                isReadingSection={effectiveIsReadingSection}
                isPoeticHymnSection={isPoeticHymnSection}
                enableVerseSuperscript={enableVerseSuperscript}
                precomputedVerseTokens={primaryVerseTokensMap.get(idx)}
              />
            )}
            {sBlock && (
              <div className="mt-1.5 opacity-80">
                <SingleBlockView
                  block={sBlock}
                  lang={prefs.secondaryLanguage}
                  showRubrics={prefs.showRubrics}
                  readingLayout={effectiveReadingLayout}
                  fallbackIntercessionResponse={resolveScopedIntercessionResponse(
                    normalizedSecondary ?? [],
                    idx
                  )}
                  isReadingSection={effectiveIsReadingSection}
                  isPoeticHymnSection={isPoeticHymnSection}
                  enableVerseSuperscript={enableVerseSuperscript}
                  precomputedVerseTokens={secondaryVerseTokensMap.get(idx)}
                />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
