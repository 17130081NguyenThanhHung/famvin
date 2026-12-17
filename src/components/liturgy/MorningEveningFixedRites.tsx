import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import {
  getClosingRiteContent,
  getOurFatherContent,
  type PresiderRoleOption,
} from '../../data/morning-evening-fixed-rites';

/**
 * Renders text with subtle liturgical red cadence slashes (` / `) matching printed breviaries.
 */
function CadenceText({ text }: { text: string }) {
  const parts = text.split(/(\s*\/\s*)/);
  return (
    <>
      {parts.map((part, idx) =>
        /^\s*\/\s*$/.test(part) ? (
          <span
            key={idx}
            className="mx-1 font-normal select-none"
            style={{ color: 'var(--v-rubric)' }}
          >
            /
          </span>
        ) : (
          <React.Fragment key={idx}>{part}</React.Fragment>
        )
      )}
    </>
  );
}

/**
 * Canonical KINH LẠY CHA (Our Father) block between Lời cầu and Lời nguyện
 * in Morning Prayer (Kinh Sáng) and Evening Prayer (Kinh Chiều).
 * Collapsed by default like a printed breviary, with a clean "Xem toàn văn" toggle.
 */
export function OurFatherSectionBlock({
  lang,
  secondaryLang,
}: {
  lang: string;
  secondaryLang?: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const content = getOurFatherContent(lang);
  const secondaryContent =
    secondaryLang && secondaryLang !== lang ? getOurFatherContent(secondaryLang) : null;

  return (
    <div
      data-testid="our-father-section"
      className="py-1 space-y-3"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2.5">
        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
          <h3
            className="font-reader-subheading font-semibold uppercase tracking-wide"
            style={{ color: 'var(--v-rubric)' }}
          >
            {content.heading}
          </h3>
          <span
            className="font-reader-rubric italic font-medium"
            style={{ color: 'var(--v-rubric)' }}
          >
            {content.rubric}
          </span>
        </div>

        <button
          type="button"
          data-testid="our-father-toggle-btn"
          aria-expanded={expanded}
          onClick={() => setExpanded((prev) => !prev)}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium transition-colors hover:opacity-90 cursor-pointer shrink-0"
          style={{
            borderColor: 'var(--v-border)',
            backgroundColor: expanded ? 'var(--v-bg-secondary)' : 'transparent',
            color: 'var(--v-rubric)',
          }}
        >
          <span>{expanded ? content.collapseLabel : content.expandLabel}</span>
          {expanded ? (
            <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
          )}
        </button>
      </div>

      {expanded && (
        <div
          data-testid="our-father-full-text"
          className={`px-4 py-3.5 rounded-lg border border-l-[3px] ${
            secondaryContent ? 'grid grid-cols-1 md:grid-cols-2 gap-5' : 'space-y-3'
          }`}
          style={{
            backgroundColor: 'var(--v-bg-secondary)',
            borderTopColor: 'var(--v-border)',
            borderRightColor: 'var(--v-border)',
            borderBottomColor: 'var(--v-border)',
            borderLeftColor: 'var(--v-rubric)',
          }}
        >
          <div className="space-y-3">
            {content.stanzas.map((lines, stanzaIdx) => (
              <div
                key={stanzaIdx}
                className="font-reader leading-relaxed space-y-0.5"
                style={{ color: 'var(--v-text-primary)' }}
              >
                {lines.map((line, lineIdx) => (
                  <p key={lineIdx} className="m-0">
                    {line}
                  </p>
                ))}
              </div>
            ))}
          </div>
          {secondaryContent && (
            <div
              className="space-y-3 md:pl-5 md:border-l"
              style={{ borderColor: 'var(--v-border)' }}
            >
              {secondaryContent.stanzas.map((lines, stanzaIdx) => (
                <div
                  key={stanzaIdx}
                  className="font-reader leading-relaxed space-y-0.5"
                  style={{ color: 'var(--v-text-primary)' }}
                >
                  {lines.map((line, lineIdx) => (
                    <p key={lineIdx} className="m-0">
                      {line}
                    </p>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Canonical KẾT THÚC (Concluding Rite) block at the end of Morning Prayer (Kinh Sáng)
 * and Evening Prayer (Kinh Chiều) with 1-tap switching between:
 * - Ordained presider (Chủ sự là linh mục hoặc phó tế — default)
 * - Lay presider / individual (Chủ sự không phải là linh mục hoặc phó tế)
 */
export function ClosingRiteSectionBlock({
  lang,
  secondaryLang,
  presiderRole,
  onSelectRole,
}: {
  lang: string;
  secondaryLang?: string;
  presiderRole: PresiderRoleOption;
  onSelectRole: (role: PresiderRoleOption) => void;
}) {
  const content = getClosingRiteContent(lang);
  const secondaryContent =
    secondaryLang && secondaryLang !== lang ? getClosingRiteContent(secondaryLang) : null;
  const activeLines = content.linesByRole[presiderRole] ?? content.linesByRole.ordained;
  const secondaryLines = secondaryContent
    ? secondaryContent.linesByRole[presiderRole] ?? secondaryContent.linesByRole.ordained
    : null;
  const roles: PresiderRoleOption[] = ['ordained', 'lay'];

  return (
    <div
      data-testid="closing-rite-section"
      className="pt-5 border-t space-y-4"
      style={{ borderColor: 'var(--v-border)' }}
    >
      <h3
        className="font-reader-subheading font-semibold uppercase tracking-wide"
        style={{ color: 'var(--v-rubric)' }}
      >
        {content.heading}
      </h3>

      {/* Compact 2-tab selector (Mẫu 1 · HOẶC · Mẫu 2) with liturgical red underline */}
      <div className="space-y-2">
        <div
          role="tablist"
          aria-label={content.heading}
          className="flex flex-wrap items-center gap-x-3.5 gap-y-2 border-b"
          style={{ borderColor: 'var(--v-border)' }}
        >
          {roles.map((role, idx) => {
            const isActive = presiderRole === role;
            return (
              <React.Fragment key={role}>
                {idx > 0 && (
                  <span
                    aria-hidden="true"
                    data-testid="closing-rite-or-separator"
                    className="pb-2 text-[11px] font-semibold uppercase tracking-[0.14em] select-none"
                    style={{ color: 'var(--v-text-muted)' }}
                  >
                    {content.orSeparator}
                  </span>
                )}
                <button
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-describedby="closing-rite-role-caption"
                  data-testid={`closing-rite-tab-${role}`}
                  title={content.tabDescriptions[role]}
                  onClick={() => onSelectRole(role)}
                  className="relative pb-2 px-1 text-left font-reader-rubric transition-colors cursor-pointer -mb-px border-b-2"
                  style={{
                    borderBottomColor: isActive ? 'var(--v-rubric)' : 'transparent',
                    color: isActive ? 'var(--v-rubric)' : 'var(--v-text-muted)',
                    fontWeight: isActive ? 600 : 500,
                  }}
                >
                  {content.tabLabels[role]}
                </button>
              </React.Fragment>
            );
          })}
        </div>

        <p
          id="closing-rite-role-caption"
          data-testid="closing-rite-role-caption"
          className="m-0 text-xs sm:text-[13px] italic leading-snug"
          style={{ color: 'var(--v-text-muted)' }}
        >
          ({content.tabDescriptions[presiderRole]})
        </p>
      </div>

      {/* Aligned 2-column rubric dialogue: left red speaker label, right crisp serif text */}
      <div
        role="tabpanel"
        data-testid="closing-rite-dialogue"
        data-presider-role={presiderRole}
        className={secondaryLines ? 'grid grid-cols-1 md:grid-cols-2 gap-6 pt-0.5' : 'space-y-2.5 pt-0.5'}
      >
        <div className="space-y-2.5">
          {activeLines.map((line, idx) => (
            <div
              key={`${presiderRole}-${idx}`}
              className="grid grid-cols-[5.75rem_1fr] sm:grid-cols-[6.75rem_1fr] gap-x-3.5 items-baseline"
            >
              <span
                className="font-reader-rubric font-semibold select-none"
                style={{ color: 'var(--v-rubric)' }}
              >
                {line.speakerLabel}
              </span>
              <p
                className="font-reader m-0 leading-relaxed"
                style={{ color: 'var(--v-text-primary)' }}
              >
                <CadenceText text={line.text} />
              </p>
            </div>
          ))}
        </div>
        {secondaryLines && (
          <div
            className="space-y-2.5 md:pl-6 md:border-l"
            style={{ borderColor: 'var(--v-border)' }}
          >
            {secondaryLines.map((line, idx) => (
              <div
                key={`sec-${presiderRole}-${idx}`}
                className="grid grid-cols-[5.75rem_1fr] sm:grid-cols-[6.75rem_1fr] gap-x-3.5 items-baseline"
              >
                <span
                  className="font-reader-rubric font-semibold select-none"
                  style={{ color: 'var(--v-rubric)' }}
                >
                  {line.speakerLabel}
                </span>
                <p
                  className="font-reader m-0 leading-relaxed"
                  style={{ color: 'var(--v-text-primary)' }}
                >
                  <CadenceText text={line.text} />
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
