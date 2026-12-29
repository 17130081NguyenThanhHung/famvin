import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, RotateCcw, X } from 'lucide-react';
import { getIntlLocale, uiLabel } from '../../lib/i18n';

export interface QuickDatePickerModalProps {
  open: boolean;
  selectedDateISO: string;
  todayISO: string;
  lang: string;
  onSelectDate: (dateISO: string) => void;
  onJumpToToday: () => void;
  onClose: () => void;
}

const DEFAULT_MIN_YEAR = 2024;
const DEFAULT_MAX_YEAR = 2035;

function parseIsoParts(dateISO: string): { year: number; month: number; day: number } {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateISO.trim());
  if (match) {
    return {
      year: Number(match[1]),
      month: Number(match[2]),
      day: Number(match[3]),
    };
  }
  const now = new Date();
  return {
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    day: now.getDate(),
  };
}

function toIsoDate(year: number, month: number, day: number): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${year}-${pad(month)}-${pad(day)}`;
}

export function QuickDatePickerModal({
  open,
  selectedDateISO,
  todayISO,
  lang,
  onSelectDate,
  onJumpToToday,
  onClose,
}: QuickDatePickerModalProps) {
  const selectedParts = useMemo(() => parseIsoParts(selectedDateISO), [selectedDateISO]);
  const [viewYear, setViewYear] = useState<number>(selectedParts.year);
  const [viewMonth, setViewMonth] = useState<number>(selectedParts.month);

  useEffect(() => {
    if (open) {
      setViewYear(selectedParts.year);
      setViewMonth(selectedParts.month);
    }
  }, [open, selectedParts.year, selectedParts.month]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  const yearOptions = useMemo(() => {
    const years: number[] = [];
    const minY = Math.min(DEFAULT_MIN_YEAR, viewYear);
    const maxY = Math.max(DEFAULT_MAX_YEAR, viewYear);
    for (let y = minY; y <= maxY; y += 1) {
      years.push(y);
    }
    return years;
  }, [viewYear]);

  const monthLabel = useMemo(() => {
    try {
      const dt = new Date(Date.UTC(viewYear, viewMonth - 1, 15, 12, 0, 0));
      const raw = new Intl.DateTimeFormat(getIntlLocale(lang), {
        month: 'long',
        timeZone: 'UTC',
      }).format(dt);
      return raw.charAt(0).toUpperCase() + raw.slice(1);
    } catch {
      return `${viewMonth}`;
    }
  }, [viewYear, viewMonth, lang]);

  const weekdayHeaders = useMemo(() => {
    const raw = uiLabel(lang, 'quickDatePickerWeekdays');
    const items = raw.split(',').map((s) => s.trim()).filter(Boolean);
    if (items.length === 7) return items;
    return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  }, [lang]);

  const calendarCells = useMemo(() => {
    const firstWeekday = new Date(Date.UTC(viewYear, viewMonth - 1, 1)).getUTCDay(); // 0..6 (Sun..Sat)
    const daysInMonth = new Date(Date.UTC(viewYear, viewMonth, 0)).getUTCDate();
    const cells: Array<{ iso: string; day: number } | null> = [];
    for (let i = 0; i < firstWeekday; i += 1) {
      cells.push(null);
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      cells.push({ iso: toIsoDate(viewYear, viewMonth, day), day });
    }
    while (cells.length % 7 !== 0) {
      cells.push(null);
    }
    return cells;
  }, [viewYear, viewMonth]);

  if (!open) return null;

  const handlePrevMonth = () => {
    if (viewMonth === 1) {
      setViewMonth(12);
      setViewYear((y) => Math.max(1900, y - 1));
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 12) {
      setViewMonth(1);
      setViewYear((y) => Math.min(2100, y + 1));
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handlePickDay = (iso: string) => {
    onSelectDate(iso);
    onClose();
  };

  const handleTodayClick = () => {
    onJumpToToday();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/55 backdrop-blur-[2px] md:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={uiLabel(lang, 'quickDatePickerTitle')}
        data-testid="quick-date-picker-modal"
        onClick={(e) => e.stopPropagation()}
        className="w-full md:max-w-sm rounded-t-3xl md:rounded-2xl border shadow-2xl overflow-hidden transition-transform duration-200 pb-[calc(1.25rem+env(safe-area-inset-bottom))] md:pb-4"
        style={{
          backgroundColor: 'var(--v-bg-elevated)',
          borderColor: 'var(--v-border)',
          color: 'var(--v-text-primary)',
        }}
      >
        {/* Mobile bottom-sheet drag handle */}
        <div className="md:hidden pt-3 pb-1 flex justify-center" aria-hidden="true">
          <span
            className="w-10 h-1.5 rounded-full opacity-40"
            style={{ backgroundColor: 'var(--v-text-muted)' }}
          />
        </div>

        {/* Header */}
        <div
          className="px-5 pt-3 pb-3 border-b flex items-center justify-between gap-2"
          style={{ borderColor: 'var(--v-border)' }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <Calendar className="w-4 h-4 shrink-0" style={{ color: 'var(--v-accent)' }} aria-hidden="true" />
            <h2 className="font-editorial text-base font-semibold truncate">
              {uiLabel(lang, 'quickDatePickerTitle')}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={uiLabel(lang, 'close')}
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg border transition-opacity hover:opacity-80 cursor-pointer"
            style={{
              borderColor: 'var(--v-border)',
              backgroundColor: 'var(--v-bg-secondary)',
              color: 'var(--v-text-muted)',
            }}
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Month navigation + Year select */}
        <div className="px-5 pt-4 pb-3 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handlePrevMonth}
            aria-label={uiLabel(lang, 'quickDatePickerPrevMonth')}
            className="inline-flex items-center justify-center w-10 h-10 rounded-xl border transition-opacity hover:opacity-80 cursor-pointer shrink-0"
            style={{
              borderColor: 'var(--v-border)',
              backgroundColor: 'var(--v-bg-secondary)',
              color: 'var(--v-text-primary)',
            }}
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          </button>

          <div className="flex items-center gap-2 min-w-0">
            <span className="font-editorial text-base font-semibold truncate">
              {monthLabel}
            </span>
            <select
              aria-label={uiLabel(lang, 'quickDatePickerYearSelect')}
              data-testid="quick-date-picker-year-select"
              value={viewYear}
              onChange={(e) => setViewYear(Number(e.target.value))}
              className="px-2.5 py-1.5 rounded-lg border text-sm font-semibold tabular-nums cursor-pointer min-h-[36px]"
              style={{
                borderColor: 'var(--v-border)',
                backgroundColor: 'var(--v-bg-secondary)',
                color: 'var(--v-text-primary)',
              }}
            >
              {yearOptions.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={handleNextMonth}
            aria-label={uiLabel(lang, 'quickDatePickerNextMonth')}
            className="inline-flex items-center justify-center w-10 h-10 rounded-xl border transition-opacity hover:opacity-80 cursor-pointer shrink-0"
            style={{
              borderColor: 'var(--v-border)',
              backgroundColor: 'var(--v-bg-secondary)',
              color: 'var(--v-text-primary)',
            }}
          >
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* 7-column weekday header */}
        <div className="px-4 grid grid-cols-7 gap-1 text-center pb-1.5">
          {weekdayHeaders.map((dayLabel, idx) => (
            <div
              key={`${dayLabel}-${idx}`}
              className="text-[11px] font-semibold uppercase tracking-wide py-1"
              style={{
                color: idx === 0 ? 'var(--v-rubric)' : 'var(--v-text-muted)',
              }}
            >
              {dayLabel}
            </div>
          ))}
        </div>

        {/* Calendar day cells */}
        <div className="px-4 grid grid-cols-7 gap-1">
          {calendarCells.map((cell, idx) => {
            if (!cell) {
              return <div key={`empty-${idx}`} className="h-10" aria-hidden="true" />;
            }
            const isSelected = cell.iso === selectedDateISO;
            const isToday = cell.iso === todayISO;
            const isSunday = idx % 7 === 0;

            return (
              <button
                key={cell.iso}
                type="button"
                data-testid={`quick-date-cell-${cell.iso}`}
                aria-pressed={isSelected}
                aria-current={isToday ? 'date' : undefined}
                onClick={() => handlePickDay(cell.iso)}
                className="relative h-10 w-full rounded-xl text-sm font-medium tabular-nums flex items-center justify-center transition-all cursor-pointer hover:opacity-85"
                style={
                  isSelected
                    ? {
                        backgroundColor: 'var(--v-accent)',
                        color: 'var(--v-accent-contrast)',
                        fontWeight: 700,
                      }
                    : isToday
                      ? {
                          backgroundColor: 'var(--v-accent-soft)',
                          color: 'var(--v-accent)',
                          border: '1.5px solid var(--v-accent)',
                          fontWeight: 700,
                        }
                      : {
                          backgroundColor: 'transparent',
                          color: isSunday ? 'var(--v-rubric)' : 'var(--v-text-primary)',
                        }
                }
              >
                <span>{cell.day}</span>
                {isToday && !isSelected && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-1 w-1 h-1 rounded-full"
                    style={{ backgroundColor: 'var(--v-accent)' }}
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Footer: Legend + 1-tap Today button */}
        <div
          className="mt-4 mx-4 pt-3 border-t flex items-center justify-between gap-3"
          style={{ borderColor: 'var(--v-border)' }}
        >
          <div className="flex items-center gap-3 text-xs" style={{ color: 'var(--v-text-muted)' }}>
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="inline-block w-2.5 h-2.5 rounded-full border"
                style={{
                  backgroundColor: 'var(--v-accent-soft)',
                  borderColor: 'var(--v-accent)',
                }}
              />
              <span>{uiLabel(lang, 'quickDatePickerTodayTag')}</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="inline-block w-2.5 h-2.5 rounded-full"
                style={{ backgroundColor: 'var(--v-accent)' }}
              />
              <span>{uiLabel(lang, 'quickDatePickerSelectedTag')}</span>
            </span>
          </div>

          <button
            type="button"
            data-testid="quick-date-picker-today-btn"
            onClick={handleTodayClick}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-opacity hover:opacity-85 min-h-[38px] whitespace-nowrap shrink-0 cursor-pointer"
            style={{
              backgroundColor: 'var(--v-accent-soft)',
              borderColor: 'var(--v-accent)',
              color: 'var(--v-accent)',
            }}
          >
            <RotateCcw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{uiLabel(lang, 'todayLabel')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
