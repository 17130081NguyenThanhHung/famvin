import React, { useMemo } from 'react';
import type { PsalmodyClosingMeta, StructuredLiturgyBlock } from '../../types/liturgy';
import { useStudio } from '../../context/StudioContext';
import {
  type AntiphonRef,
  enrichPsalmCanticleClosingBlocks,
  isLiturgicalRedHeading,
  normalizeDisplayBlocks,
  parseRomanDivisionFromAntiphon,
} from '../../lib/liturgy-block-format';
import { parseSafeLiturgicalInline } from '../../services/liturgical-smart-formatter';
import { SafeRichTextRenderer } from '../common/SafeRichTextRenderer';

interface StructuredLiturgyRendererProps {
  primaryBlocks: StructuredLiturgyBlock[];
  secondaryBlocks?: StructuredLiturgyBlock[];
  primaryLangLabel?: string;
  secondaryLangLabel?: string;
  sectionTitle?: string;
  sectionCitation?: string;
  closingAntiphon?: AntiphonRef | null;
  secondaryClosingAntiphon?: AntiphonRef | null;
  psalmodyClosing?: PsalmodyClosingMeta;
  sundayCycle?: 'A' | 'B' | 'C';
  enablePsalmodyClosure?: boolean;
  overrideLang?: string;
  overrideShowRubrics?: boolean;
  secondaryUnavailableNotice?: string;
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
 * Centered bold liturgical crimson (#8b1e24) Roman numeral psalm division header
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
          ? 'mt-7 pt-6 border-t border-[var(--v-border)]/70 mb-1.5 text-center font-reader-subheading font-bold tracking-widest text-[#8b1e24] dark:text-[var(--v-rubric)]'
          : 'mt-5 mb-1.5 text-center font-reader-subheading font-bold tracking-widest text-[#8b1e24] dark:text-[var(--v-rubric)]'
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
}: {
  label?: string;
  text?: string;
  html?: string;
  showRubrics: boolean;
  withUnitDividerTop?: boolean;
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
        className="my-3.5 px-4 py-3 rounded-lg border border-l-[3px]"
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
            className="font-reader font-normal space-y-1.5 leading-[var(--v-reader-lh)]"
            hideRubrics={!showRubrics}
          />
        ) : (
          <p
            className="font-reader m-0 leading-[var(--v-reader-lh)]"
            style={{ color: 'var(--v-text-primary)' }}
          >
            <span
              className="font-semibold tracking-wide mr-2 not-italic"
              style={{ color: 'var(--v-rubric)' }}
            >
              {antiphonLabel}
            </span>
            <span className="italic font-normal" style={{ color: 'var(--v-text-primary)' }}>
              <SafeInlineText
                text={antiphonText}
                showRubrics={showRubrics}
                preserveLiturgicalPause
              />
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
}: {
  block: StructuredLiturgyBlock;
  lang: string;
  showRubrics: boolean;
  readingLayout: 'FOCUS' | 'CHOIR' | 'STUDY';
  fallbackIntercessionResponse?: string;
  withUnitDividerTop?: boolean;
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
    if (block.label === 'EPIGRAPH') {
      const epigraphLines =
        block.lines && block.lines.length > 0
          ? block.lines
          : block.text
            ? [block.text]
            : [];
      if (epigraphLines.length === 0) return null;
      return (
        <div
          className="my-2 pl-3 border-l-2 space-y-0.5 font-reader-rubric font-normal italic"
          style={{
            color: 'var(--v-text-muted)',
            borderColor: 'var(--v-border)',
          }}
        >
          {epigraphLines.map((line, idx) => (
            <p key={idx} className="m-0">
              {line}
            </p>
          ))}
        </div>
      );
    }

    if (block.label === 'NO_DOXOLOGY_RUBRIC') {
      if (!block.text) return null;
      return (
        <p
          data-liturgy-block="no-doxology-rubric"
          className="text-red-700 dark:text-red-400 italic font-normal text-sm my-2.5 leading-[var(--v-reader-lh)]"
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
              className="font-semibold not-italic mr-2 text-[#8b1e24] dark:text-[var(--v-rubric)]"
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
      if (!block.text) return null;
      const isReply = block.label === 'RESPONSORY_D';
      const tag =
        block.label === 'RESPONSORY_XD'
          ? lang === 'vi'
            ? 'XĐ:'
            : 'V./R./'
          : isReply
            ? lang === 'vi'
              ? 'Đ:'
              : 'R./'
            : lang === 'vi'
              ? 'X:'
              : 'V./';
      return (
        <p
          className={`font-reader m-0 my-1.5 ${isReply ? 'pl-4 font-medium' : ''}`}
        >
          <span
            className="font-reader-tag font-semibold uppercase tracking-wider mr-2"
            style={{ color: isReply ? 'var(--v-accent)' : 'var(--v-rubric)' }}
          >
            {tag}
          </span>
          <span>
            <SafeInlineText
              text={block.text}
              showRubrics={showRubrics}
              preserveLiturgicalPause
            />
          </span>
        </p>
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
      />
    );
  }

  if (block.type === 'response') {
    const isResponsory = block.label === 'RESPONSORY';
    const presiderTag = isResponsory
      ? lang === 'vi'
        ? 'X:'
        : 'V./'
      : lang === 'vi'
        ? 'Chủ sự:'
        : 'V./';
    const peopleTag = isResponsory
      ? lang === 'vi'
        ? 'Đ:'
        : 'R./'
      : lang === 'vi'
        ? 'Cộng đoàn:'
        : 'R./';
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
      const repeatedResponse = (block.people || fallbackIntercessionResponse || '').trim();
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
              className="ml-2 pl-3.5 border-l-2 italic font-normal space-y-1"
              style={{ borderColor: 'var(--v-border)', color: 'var(--v-text-primary)' }}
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
                className="font-semibold not-italic mr-1.5 text-[#8b1e24] dark:text-[var(--v-rubric)]"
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

    const isChoir2 = block.role === 'CHOIR_2';
    const isChoirMode = readingLayout === 'CHOIR';

    return (
      <div
        data-liturgy-block="stanza"
        data-choir-role={block.role || 'CHOIR_1'}
        className={`my-3 rounded-lg transition-colors ${
          isChoirMode
            ? isChoir2
              ? 'pl-5 sm:pl-8 pr-3 py-2.5'
              : 'px-3 py-2.5'
            : 'py-1'
        }`}
        style={
          isChoirMode && isChoir2
            ? { backgroundColor: 'var(--v-bg-secondary)' }
            : undefined
        }
      >
        <div className="font-reader space-y-1">
          {block.lines && block.lines.length > 0 ? (
            block.lines.map((line, idx) => (
              <p key={idx} className="m-0 leading-[var(--v-reader-lh)]">
                <SafeInlineText
                  text={line}
                  showRubrics={showRubrics}
                  preserveLiturgicalPause
                />
              </p>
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

  if (block.type === 'paragraph' && block.label === 'PSALM_PRAYER' && block.text) {
    return (
      <div
        data-liturgy-block="psalm-prayer"
        className="mt-4 pt-3 border-t space-y-1 font-reader"
        style={{ borderColor: 'var(--v-border)' }}
      >
        <p
          className="font-reader-tag font-semibold uppercase tracking-wider m-0"
          style={{ color: 'var(--v-rubric)' }}
        >
          {lang === 'vi' ? 'Lời nguyện Thánh vịnh' : 'Psalm Prayer'}
        </p>
        <p className="m-0 leading-[var(--v-reader-lh)]">
          <SafeInlineText text={block.text} showRubrics={showRubrics} />
        </p>
      </div>
    );
  }

  // Default: paragraph
  return (
    <p className="font-reader my-3 leading-[var(--v-reader-lh)]">
      {block.label && (
        <span
          className="font-reader-tag font-semibold uppercase tracking-wider mr-2"
          style={{ color: 'var(--v-rubric)' }}
        >
          {block.label}
        </span>
      )}
      <SafeInlineText text={block.text} showRubrics={showRubrics} />
    </p>
  );
}

export function StructuredLiturgyRenderer({
  primaryBlocks,
  secondaryBlocks,
  primaryLangLabel,
  secondaryLangLabel,
  sectionTitle,
  sectionCitation,
  closingAntiphon,
  secondaryClosingAntiphon,
  psalmodyClosing,
  sundayCycle,
  enablePsalmodyClosure = true,
  overrideLang,
  overrideShowRubrics,
  secondaryUnavailableNotice,
}: StructuredLiturgyRendererProps) {
  const { prefs } = useStudio();
  const effectiveLang = overrideLang ?? prefs.primaryLanguage;
  const effectiveShowRubrics = overrideShowRubrics ?? prefs.showRubrics;

  const normalizedPrimary = useMemo(() => {
    const normalized = normalizeDisplayBlocks(primaryBlocks, sectionTitle, { sundayCycle });
    if (!enablePsalmodyClosure) return normalized;
    const explicitClosing =
      psalmodyClosing?.explicitClosingAntiphonByLang?.[effectiveLang] ??
      psalmodyClosing?.explicitClosingAntiphonByLang?.vi ??
      psalmodyClosing?.explicitClosingAntiphonByLang?.en ??
      null;
    return enrichPsalmCanticleClosingBlocks(normalized, {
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
    closingAntiphon,
    psalmodyClosing,
    sundayCycle,
    enablePsalmodyClosure,
  ]);

  const normalizedSecondary = useMemo(() => {
    if (!secondaryBlocks) return undefined;
    const normalized = normalizeDisplayBlocks(secondaryBlocks, sectionTitle, { sundayCycle });
    if (!enablePsalmodyClosure) return normalized;
    const explicitClosing =
      psalmodyClosing?.explicitClosingAntiphonByLang?.[prefs.secondaryLanguage] ??
      psalmodyClosing?.explicitClosingAntiphonByLang?.en ??
      psalmodyClosing?.explicitClosingAntiphonByLang?.vi ??
      null;
    return enrichPsalmCanticleClosingBlocks(normalized, {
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
    secondaryClosingAntiphon,
    closingAntiphon,
    psalmodyClosing,
    sundayCycle,
    enablePsalmodyClosure,
  ]);

  const primaryIntercessionResp = useMemo(
    () =>
      normalizedPrimary
        .find((b) => b.type === 'rubric' && b.label === 'INTERCESSION_RESPONSE' && b.text)
        ?.text?.trim(),
    [normalizedPrimary]
  );

  const secondaryIntercessionResp = useMemo(
    () =>
      (normalizedSecondary ?? [])
        .find((b) => b.type === 'rubric' && b.label === 'INTERCESSION_RESPONSE' && b.text)
        ?.text?.trim(),
    [normalizedSecondary]
  );

  const hasSecondaryContent = Boolean(normalizedSecondary && normalizedSecondary.length > 0);
  const isBilingual =
    !overrideLang &&
    prefs.bilingualEnabled &&
    prefs.secondaryLanguage !== prefs.primaryLanguage &&
    (hasSecondaryContent || Boolean(secondaryUnavailableNotice));

  if (!isBilingual) {
    return (
      <div className="space-y-1">
        {normalizedPrimary.map((block, idx) => (
          <SingleBlockView
            key={idx}
            block={block}
            lang={effectiveLang}
            showRubrics={effectiveShowRubrics}
            readingLayout={prefs.readingLayout}
            fallbackIntercessionResponse={primaryIntercessionResp}
            withUnitDividerTop={shouldRenderUnitDividerBefore(normalizedPrimary, idx)}
          />
        ))}
      </div>
    );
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
          <div className="space-y-1">
            {normalizedPrimary.map((block, idx) => (
              <SingleBlockView
                key={idx}
                block={block}
                lang={prefs.primaryLanguage}
                showRubrics={prefs.showRubrics}
                readingLayout={prefs.readingLayout}
                fallbackIntercessionResponse={primaryIntercessionResp}
                withUnitDividerTop={shouldRenderUnitDividerBefore(normalizedPrimary, idx)}
              />
            ))}
          </div>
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
            <div className="space-y-1">
              {(normalizedSecondary ?? []).map((block, idx) => (
                <SingleBlockView
                  key={idx}
                  block={block}
                  lang={prefs.secondaryLanguage}
                  showRubrics={prefs.showRubrics}
                  readingLayout={prefs.readingLayout}
                  fallbackIntercessionResponse={secondaryIntercessionResp}
                  withUnitDividerTop={shouldRenderUnitDividerBefore(normalizedSecondary ?? [], idx)}
                />
              ))}
            </div>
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
        <div className="space-y-1">
          {normalizedPrimary.map((block, idx) => (
            <SingleBlockView
              key={idx}
              block={block}
              lang={prefs.primaryLanguage}
              showRubrics={prefs.showRubrics}
              readingLayout={prefs.readingLayout}
              fallbackIntercessionResponse={primaryIntercessionResp}
              withUnitDividerTop={shouldRenderUnitDividerBefore(normalizedPrimary, idx)}
            />
          ))}
        </div>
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
                readingLayout={prefs.readingLayout}
                fallbackIntercessionResponse={primaryIntercessionResp}
              />
            )}
            {sBlock && (
              <div className="mt-1.5 opacity-80">
                <SingleBlockView
                  block={sBlock}
                  lang={prefs.secondaryLanguage}
                  showRubrics={prefs.showRubrics}
                  readingLayout={prefs.readingLayout}
                  fallbackIntercessionResponse={secondaryIntercessionResp}
                />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
