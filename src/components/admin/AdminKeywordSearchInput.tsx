import React from 'react';
import { RotateCcw, Search, X } from 'lucide-react';

interface AdminKeywordSearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  ariaLabel: string;
  id?: string;
  testId?: string;
  compact?: boolean;
  className?: string;
}

/**
 * Clean, single-elevation keyword search input for Admin management lists.
 * Supports one-click clear (×), Escape-to-clear, and subtle active-query border highlight.
 */
export function AdminKeywordSearchInput({
  value,
  onChange,
  placeholder,
  ariaLabel,
  id,
  testId,
  compact = false,
  className = '',
}: AdminKeywordSearchInputProps) {
  const hasValue = value.trim().length > 0;

  return (
    <div className={`relative ${className}`}>
      <Search
        className={`absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none ${
          compact ? 'w-3.5 h-3.5' : 'w-4 h-4'
        }`}
        style={{ color: hasValue ? 'var(--v-accent)' : 'var(--v-text-muted)' }}
        aria-hidden="true"
      />
      <input
        id={id}
        data-testid={testId}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && value) {
            e.preventDefault();
            onChange('');
          }
        }}
        placeholder={placeholder}
        aria-label={ariaLabel}
        className={`w-full rounded-lg border transition-colors ${
          compact
            ? 'pl-8 pr-8 py-1.5 text-xs min-h-[38px]'
            : 'pl-9 pr-9 py-2 text-sm min-h-[40px]'
        }`}
        style={{
          backgroundColor: 'var(--v-bg-secondary)',
          borderColor: hasValue ? 'var(--v-accent)' : 'var(--v-border)',
          color: 'var(--v-text-primary)',
        }}
      />
      {value.length > 0 && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="Xóa từ khóa tìm kiếm"
          title="Xóa từ khóa (Esc)"
          className="absolute right-1.5 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-7 h-7 rounded-md transition-opacity hover:opacity-80"
          style={{ color: 'var(--v-text-muted)' }}
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

interface AdminFilterStatusStripProps {
  shownCount: number;
  totalCount: number;
  unitLabel: string;
  activeSummaryParts?: string[];
  hasActiveFilters: boolean;
  onReset: () => void;
  resetLabel?: string;
}

/**
 * Quiet, unboxed filter status line (zero pill clutter) with tabular numerals and 1-click reset.
 */
export function AdminFilterStatusStrip({
  shownCount,
  totalCount,
  unitLabel,
  activeSummaryParts = [],
  hasActiveFilters,
  onReset,
  resetLabel = 'Xóa bộ lọc',
}: AdminFilterStatusStripProps) {
  return (
    <div
      className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1"
      style={{ color: 'var(--v-text-muted)' }}
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
        <span className="font-mono tabular-nums">
          Hiển thị{' '}
          <strong style={{ color: 'var(--v-text-primary)' }}>{shownCount}</strong> / {totalCount}{' '}
          {unitLabel}
        </span>
        {activeSummaryParts.length > 0 && (
          <span className="truncate">· {activeSummaryParts.join(' · ')}</span>
        )}
      </div>

      {hasActiveFilters && (
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1 text-xs font-semibold underline underline-offset-2 whitespace-nowrap shrink-0 min-h-[30px]"
          style={{ color: 'var(--v-accent)' }}
        >
          <RotateCcw className="w-3 h-3" aria-hidden="true" />
          <span>{resetLabel}</span>
        </button>
      )}
    </div>
  );
}
