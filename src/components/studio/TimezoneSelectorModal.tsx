import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Clock, Globe2, RotateCcw, Search, Sparkles, X } from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import { getLocalClockSnapshot } from '../../engine/timezone-clock';
import { getHourLabel, uiLabel } from '../../lib/i18n';
import {
  formatTimezoneOffsetLabel,
  getTimezoneDisplayLabel,
  searchTimezoneOptions,
  type TimezoneOption,
} from '../../services/timezone-preference';

function formatShortDateBadge(localDateISO: string, lang: string): string {
  const parts = localDateISO.split('-');
  if (parts.length !== 3) return localDateISO;
  const [, month, day] = parts;
  if (lang === 'en') {
    return `${month}/${day}`;
  }
  return `${day}/${month}`;
}

export function TimezoneSelectorModal() {
  const {
    prefs,
    isTimezoneModalOpen,
    setTimezoneModalOpen,
    deviceTimezone,
    effectiveTimezone,
    isAutoTimezone,
    selectManualTimezone,
    resetTimezoneToAuto,
  } = useStudio();

  const [query, setQuery] = useState('');
  const [modalNow, setModalNow] = useState<Date>(() => new Date());
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isTimezoneModalOpen) return;
    setQuery('');
    setModalNow(new Date());

    const focusTimer = window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 30);

    const interval = window.setInterval(() => {
      setModalNow(new Date());
    }, 15000);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setTimezoneModalOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.clearInterval(interval);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isTimezoneModalOpen, setTimezoneModalOpen]);

  const lang = prefs.primaryLanguage;
  const trimmedQuery = query.trim();

  const deviceSnapshot = useMemo(
    () => getLocalClockSnapshot(modalNow, deviceTimezone),
    [modalNow, deviceTimezone]
  );

  const deviceOffsetLabel = useMemo(
    () => formatTimezoneOffsetLabel(deviceTimezone, modalNow),
    [deviceTimezone, modalNow]
  );

  const filteredOptions = useMemo(() => {
    if (!isTimezoneModalOpen) return [];
    return searchTimezoneOptions(trimmedQuery, lang, modalNow);
  }, [isTimezoneModalOpen, trimmedQuery, lang, modalNow]);

  const { presetOptions, otherIanaOptions } = useMemo(() => {
    if (trimmedQuery.length > 0) {
      return { presetOptions: filteredOptions, otherIanaOptions: [] as TimezoneOption[] };
    }
    const presets: TimezoneOption[] = [];
    const others: TimezoneOption[] = [];
    for (const opt of filteredOptions) {
      if (opt.isPreset) {
        presets.push(opt);
      } else {
        others.push(opt);
      }
    }
    return { presetOptions: presets, otherIanaOptions: others };
  }, [filteredOptions, trimmedQuery]);

  if (!isTimezoneModalOpen) return null;

  const handleSelectManual = (timeZone: string) => {
    selectManualTimezone(timeZone);
    setTimezoneModalOpen(false);
  };

  const handleSelectAuto = () => {
    resetTimezoneToAuto();
    setTimezoneModalOpen(false);
  };

  const renderTimezoneRow = (opt: TimezoneOption) => {
    const snap = getLocalClockSnapshot(modalNow, opt.timeZone);
    const activeHourLabel = getHourLabel(snap.detectedHour, lang);
    const selected = !isAutoTimezone && effectiveTimezone === opt.timeZone;
    const isDifferentDate = snap.localDateISO !== deviceSnapshot.localDateISO;

    return (
      <button
        key={opt.timeZone}
        type="button"
        data-testid={`timezone-option-${opt.timeZone}`}
        onClick={() => handleSelectManual(opt.timeZone)}
        className="w-full px-3.5 py-3 rounded-xl border text-left transition-colors flex items-center justify-between gap-3 cursor-pointer hover:opacity-95 min-h-[60px]"
        style={{
          borderColor: selected ? 'var(--v-accent)' : 'var(--v-border)',
          backgroundColor: selected ? 'var(--v-accent-soft)' : 'var(--v-bg-secondary)',
          color: 'var(--v-text-primary)',
        }}
      >
        <div className="min-w-0 flex-1 space-y-0.5">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-semibold text-sm truncate">{opt.label}</span>
            {selected && (
              <span
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide shrink-0"
                style={{
                  backgroundColor: 'var(--v-accent)',
                  color: 'var(--v-accent-contrast)',
                }}
              >
                <Check className="w-3 h-3" aria-hidden="true" />
                <span>{uiLabel(lang, 'tzActiveBadge')}</span>
              </span>
            )}
          </div>
          <div
            className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs tabular-nums"
            style={{ color: 'var(--v-text-muted)' }}
          >
            <span className="font-mono text-[11px]">{opt.timeZone}</span>
            <span>·</span>
            <span>{opt.offsetLabel}</span>
            {opt.region && opt.region !== opt.label && (
              <>
                <span className="hidden sm:inline">·</span>
                <span className="hidden sm:inline truncate">{opt.region}</span>
              </>
            )}
          </div>
        </div>

        <div className="shrink-0 text-right space-y-0.5 tabular-nums">
          <div className="flex items-center justify-end gap-1.5">
            {isDifferentDate && (
              <span
                className="text-[10px] font-semibold px-1.5 py-0.5 rounded border"
                style={{
                  borderColor: 'var(--v-border)',
                  backgroundColor: 'var(--v-bg-elevated)',
                  color: 'var(--v-text-muted)',
                }}
              >
                {formatShortDateBadge(snap.localDateISO, lang)}
              </span>
            )}
            <span
              className="text-sm sm:text-base font-bold"
              style={{ color: selected ? 'var(--v-accent)' : 'var(--v-text-primary)' }}
            >
              {snap.localTimeDisplay}
            </span>
          </div>
          <div
            className="text-[11px] font-medium truncate max-w-[140px] sm:max-w-[180px]"
            style={{ color: selected ? 'var(--v-accent)' : 'var(--v-text-muted)' }}
          >
            {activeHourLabel}
          </div>
        </div>
      </button>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="timezone-modal-title"
      data-testid="timezone-selector-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          setTimezoneModalOpen(false);
        }
      }}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border shadow-2xl flex flex-col max-h-[88vh] overflow-hidden"
        style={{
          backgroundColor: 'var(--v-bg-primary)',
          borderColor: 'var(--v-border)',
          color: 'var(--v-text-primary)',
        }}
      >
        {/* Header */}
        <div
          className="px-5 sm:px-6 py-4 border-b flex items-start justify-between gap-4 shrink-0"
          style={{
            backgroundColor: 'var(--v-bg-elevated)',
            borderColor: 'var(--v-border)',
          }}
        >
          <div className="space-y-1 min-w-0">
            <h2
              id="timezone-modal-title"
              className="text-lg sm:text-xl font-semibold flex items-center gap-2"
            >
              <Globe2
                className="w-5 h-5 shrink-0"
                style={{ color: 'var(--v-accent)' }}
                aria-hidden="true"
              />
              <span className="truncate">{uiLabel(lang, 'tzModalTitle')}</span>
            </h2>
            <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--v-text-muted)' }}>
              {uiLabel(lang, 'tzModalSubtitle')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setTimezoneModalOpen(false)}
            aria-label={uiLabel(lang, 'close')}
            className="p-2 rounded-lg hover:opacity-75 min-h-[40px] min-w-[40px] flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sticky Search & Auto Option */}
        <div
          className="px-5 sm:px-6 py-4 border-b space-y-3 shrink-0"
          style={{
            backgroundColor: 'var(--v-bg-primary)',
            borderColor: 'var(--v-border)',
          }}
        >
          <div className="relative">
            <Search
              className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              style={{ color: 'var(--v-text-muted)' }}
              aria-hidden="true"
            />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              data-testid="timezone-search-input"
              placeholder={uiLabel(lang, 'tzSearchPlaceholder')}
              aria-label={uiLabel(lang, 'tzSearchPlaceholder')}
              className="w-full pl-10 pr-10 py-2.5 rounded-xl border text-sm min-h-[44px] outline-none transition-colors"
              style={{
                borderColor: 'var(--v-border)',
                backgroundColor: 'var(--v-bg-secondary)',
                color: 'var(--v-text-primary)',
              }}
            />
            {query.length > 0 && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label={uiLabel(lang, 'tzSearchClear')}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-lg hover:opacity-75 cursor-pointer"
                style={{ color: 'var(--v-text-muted)' }}
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Highlighted Auto Device Timezone Card */}
          <button
            type="button"
            data-testid="timezone-auto-option"
            onClick={handleSelectAuto}
            className="w-full px-4 py-3 rounded-xl border text-left transition-colors flex items-center justify-between gap-3 cursor-pointer hover:opacity-95"
            style={{
              borderColor: isAutoTimezone ? 'var(--v-accent)' : 'var(--v-border)',
              backgroundColor: isAutoTimezone ? 'var(--v-accent-soft)' : 'var(--v-bg-elevated)',
              color: 'var(--v-text-primary)',
            }}
          >
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex items-center gap-2">
                <Sparkles
                  className="w-4 h-4 shrink-0"
                  style={{ color: 'var(--v-accent)' }}
                  aria-hidden="true"
                />
                <span className="font-semibold text-sm">
                  {uiLabel(lang, 'tzAutoOptionTitle')}
                </span>
                {isAutoTimezone && (
                  <span
                    className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide shrink-0"
                    style={{
                      backgroundColor: 'var(--v-accent)',
                      color: 'var(--v-accent-contrast)',
                    }}
                  >
                    <Check className="w-3 h-3" aria-hidden="true" />
                    <span>{uiLabel(lang, 'tzActiveBadge')}</span>
                  </span>
                )}
              </div>
              <div className="text-xs truncate" style={{ color: 'var(--v-text-muted)' }}>
                {uiLabel(lang, 'tzAutoOptionDesc', {
                  tz: `${getTimezoneDisplayLabel(deviceTimezone, lang)} · ${deviceTimezone}`,
                  offset: deviceOffsetLabel,
                })}
              </div>
            </div>
            <div className="shrink-0 text-right space-y-0.5 tabular-nums">
              <div
                className="text-sm sm:text-base font-bold flex items-center justify-end gap-1"
                style={{ color: isAutoTimezone ? 'var(--v-accent)' : 'var(--v-text-primary)' }}
              >
                <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{deviceSnapshot.localTimeDisplay}</span>
              </div>
              <div
                className="text-[11px] font-medium"
                style={{ color: isAutoTimezone ? 'var(--v-accent)' : 'var(--v-text-muted)' }}
              >
                {getHourLabel(deviceSnapshot.detectedHour, lang)}
              </div>
            </div>
          </button>
        </div>

        {/* Scrollable Timezone List */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-4 space-y-5">
          {trimmedQuery.length > 0 ? (
            filteredOptions.length > 0 ? (
              <div className="space-y-2.5">
                <div
                  className="text-xs font-semibold uppercase tracking-wider"
                  style={{ color: 'var(--v-text-muted)' }}
                >
                  {uiLabel(lang, 'tzSearchResultsCount', { n: filteredOptions.length })}
                </div>
                <div className="space-y-2">
                  {filteredOptions.map((opt) => renderTimezoneRow(opt))}
                </div>
              </div>
            ) : (
              <div
                className="rounded-xl border p-6 text-center space-y-3"
                style={{
                  borderColor: 'var(--v-border)',
                  backgroundColor: 'var(--v-bg-secondary)',
                }}
              >
                <p className="text-sm" style={{ color: 'var(--v-text-muted)' }}>
                  {uiLabel(lang, 'tzNoResults')}
                </p>
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-semibold cursor-pointer"
                  style={{
                    borderColor: 'var(--v-accent)',
                    color: 'var(--v-accent)',
                    backgroundColor: 'var(--v-bg-elevated)',
                  }}
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{uiLabel(lang, 'tzSearchClear')}</span>
                </button>
              </div>
            )
          ) : (
            <>
              <div className="space-y-2.5">
                <div
                  className="text-xs font-semibold uppercase tracking-wider"
                  style={{ color: 'var(--v-text-muted)' }}
                >
                  {uiLabel(lang, 'tzSectionPopular')}
                </div>
                <div className="space-y-2">
                  {presetOptions.map((opt) => renderTimezoneRow(opt))}
                </div>
              </div>

              {otherIanaOptions.length > 0 && (
                <div className="space-y-2.5 pt-2">
                  <div
                    className="text-xs font-semibold uppercase tracking-wider"
                    style={{ color: 'var(--v-text-muted)' }}
                  >
                    {uiLabel(lang, 'tzSectionAllIana')} ({otherIanaOptions.length})
                  </div>
                  <div className="space-y-2">
                    {otherIanaOptions.map((opt) => renderTimezoneRow(opt))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
