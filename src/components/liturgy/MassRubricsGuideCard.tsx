import React, { useMemo, useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp } from 'lucide-react';
import {
  evaluateMassRubricsIM372,
  type MassRubricItem,
  type RubricPermission,
} from '../../engine/mass-rubrics-im372';
import type { ResolvedLiturgicalDay } from '../../types/liturgy';

interface MassRubricsGuideCardProps {
  resolvedDay: ResolvedLiturgicalDay;
  activeCelebration?: {
    slug: string;
    rankCode: string;
  };
  lang: string;
}

const STATUS_STYLE: Record<
  RubricPermission,
  { symbol: string; labelVi: string; labelEn: string; textColor: string; borderColor: string }
> = {
  ALLOWED: {
    symbol: '✓',
    labelVi: 'Được phép',
    labelEn: 'Allowed',
    textColor: '#15803D',
    borderColor: 'rgba(21, 128, 61, 0.35)',
  },
  RESTRICTED: {
    symbol: '△',
    labelVi: 'Tùy nhu cầu / ĐBQ',
    labelEn: 'Restricted',
    textColor: '#B45309',
    borderColor: 'rgba(180, 83, 9, 0.35)',
  },
  FORBIDDEN: {
    symbol: '✗',
    labelVi: 'Không được',
    labelEn: 'Forbidden',
    textColor: 'var(--v-rubric)',
    borderColor: 'var(--v-border)',
  },
};

export const MassRubricsGuideCard: React.FC<MassRubricsGuideCardProps> = ({
  resolvedDay,
  activeCelebration,
  lang,
}) => {
  const [expanded, setExpanded] = useState(false);
  const rubrics = useMemo(
    () =>
      evaluateMassRubricsIM372({
        season: resolvedDay.season,
        localDateISO: resolvedDay.localDateISO,
        primaryCelebration: activeCelebration
          ? {
              ...resolvedDay.primaryCelebration,
              slug: activeCelebration.slug,
              rankCode: activeCelebration.rankCode,
            }
          : resolvedDay.primaryCelebration,
      }),
    [resolvedDay, activeCelebration]
  );
  const isVi = lang === 'vi';

  const renderCodeCell = (item: MassRubricItem) => {
    const style = STATUS_STYLE[item.status];
    const statusLabel = isVi ? style.labelVi : style.labelEn;
    const shortLabel = isVi ? item.shortLabelVi : item.shortLabelEn;
    return (
      <div
        key={item.code}
        data-testid={`rubric-code-${item.code}`}
        data-status={item.status}
        title={`${item.code} (${item.imRef}): ${isVi ? item.descriptionVi : item.descriptionEn} — ${statusLabel}`}
        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border text-xs"
        style={{
          borderColor: style.borderColor,
          backgroundColor: 'var(--v-bg-secondary)',
        }}
      >
        <div className="flex items-baseline gap-1.5 min-w-0">
          <span className="font-bold tracking-tight" style={{ color: 'var(--v-text-primary)' }}>
            {item.code}
          </span>
          <span className="truncate text-[11px]" style={{ color: 'var(--v-text-muted)' }}>
            {shortLabel}
          </span>
        </div>
        <span
          className="font-bold text-xs shrink-0"
          style={{ color: style.textColor }}
          aria-label={`${item.code}: ${statusLabel}`}
        >
          {style.symbol}
        </span>
      </div>
    );
  };

  return (
    <aside
      data-testid="missal-im372-rubrics"
      aria-label={
        isVi
          ? 'Chỉ dẫn cử hành Thánh lễ có nghi thức riêng, tùy nhu cầu và cầu hồn (IM 372–381)'
          : 'GIRM / IM 372–381 Ritual, Votive & Funeral Mass Rubrics'
      }
      className="mb-5 rounded-xl border p-3.5 sm:p-4 space-y-3"
      style={{
        borderColor: 'var(--v-border)',
        backgroundColor: 'var(--v-bg-elevated)',
      }}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-0.5 min-w-0">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
            <BookOpen
              className="w-3.5 h-3.5 shrink-0"
              style={{ color: 'var(--v-rubric)' }}
              aria-hidden="true"
            />
            <span
              className="text-[11px] font-semibold uppercase tracking-wider"
              style={{ color: 'var(--v-rubric)' }}
            >
              {isVi
                ? 'Chỉ dẫn cử hành Thánh Lễ (IM 372–381)'
                : 'Mass Celebration Rubrics (GIRM 372–381)'}
            </span>
            <span aria-hidden="true" style={{ color: 'var(--v-text-muted)' }}>
              ·
            </span>
            <span className="text-xs font-medium" style={{ color: 'var(--v-text-primary)' }}>
              {isVi ? rubrics.tierLabelVi : rubrics.tierLabelEn}
            </span>
          </div>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--v-text-muted)' }}>
            {isVi ? rubrics.summaryVi : rubrics.summaryEn}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-opacity hover:opacity-80 shrink-0"
          style={{
            borderColor: 'var(--v-border)',
            backgroundColor: 'var(--v-bg-secondary)',
            color: 'var(--v-text-primary)',
          }}
        >
          <span>{isVi ? (expanded ? 'Thu gọn chú giải' : 'Xem chú giải V1–D3') : expanded ? 'Hide details' : 'Legend V1–D3'}</span>
          {expanded ? (
            <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
          )}
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
        {rubrics.items.map(renderCodeCell)}
      </div>

      {expanded && (
        <div
          className="pt-3 border-t grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs"
          style={{ borderColor: 'var(--v-border)' }}
        >
          {rubrics.items.map((item) => {
            const style = STATUS_STYLE[item.status];
            return (
              <div key={`detail-${item.code}`} className="flex items-start gap-2 leading-relaxed">
                <span
                  className="font-bold shrink-0 w-7"
                  style={{ color: style.textColor }}
                >
                  {item.code} {style.symbol}
                </span>
                <p style={{ color: 'var(--v-text-muted)' }}>
                  <strong style={{ color: 'var(--v-text-primary)' }}>
                    {isVi ? item.shortLabelVi : item.shortLabelEn} ({item.imRef}):
                  </strong>{' '}
                  {isVi ? item.descriptionVi : item.descriptionEn} —{' '}
                  <span style={{ color: style.textColor, fontWeight: 600 }}>
                    {isVi ? style.labelVi : style.labelEn}
                  </span>
                  .
                </p>
              </div>
            );
          })}
        </div>
      )}
    </aside>
  );
};
