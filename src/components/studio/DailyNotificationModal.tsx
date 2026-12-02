import React, { useEffect, useMemo, useState } from 'react';
import { Bell, BellOff, BellRing, BookOpen, Check, Clock, Send, Sparkles, X } from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import { uiLabel } from '../../lib/i18n';
import { detectDeviceTimezone } from '../../engine/timezone-clock';
import {
  formatReminderCountdown,
  getNextScheduledOccurrence,
  parseTimeHHMM,
  type DailyNotificationSchedule,
  type NotificationMode,
} from '../../services/daily-notification-scheduler';
import {
  dailyPushNotificationService,
  getNotificationPermissionState,
  requestNotificationPermission,
  type NotificationPermissionState,
} from '../../services/push-notification-service';

const QUICK_TIMES = ['05:30', '06:00', '06:30', '07:00', '08:00'];

export function DailyNotificationModal() {
  const { prefs, isNotificationModalOpen, setNotificationModalOpen } = useStudio();
  const lang = prefs.primaryLanguage;

  const [draft, setDraft] = useState<DailyNotificationSchedule>(() =>
    dailyPushNotificationService.getSchedule()
  );
  const [permission, setPermission] = useState<NotificationPermissionState>(() =>
    getNotificationPermissionState()
  );
  const [validationError, setValidationError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    if (!isNotificationModalOpen) return;
    setDraft(dailyPushNotificationService.getSchedule());
    setPermission(getNotificationPermissionState());
    setValidationError(null);
    setFeedback(null);
  }, [isNotificationModalOpen]);

  const nextOccurrence = useMemo(() => {
    return getNextScheduledOccurrence(draft, new Date());
  }, [draft]);

  if (!isNotificationModalOpen) return null;

  const showMorningInput = draft.mode === 'MORNING_PRAYER' || draft.mode === 'BOTH';
  const showMassInput = draft.mode === 'MASS_READINGS' || draft.mode === 'BOTH';

  const handleRequestPermission = async () => {
    const nextPerm = await requestNotificationPermission();
    setPermission(nextPerm);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);
    setFeedback(null);

    if (showMorningInput && !parseTimeHHMM(draft.morningPrayerTime)) {
      setValidationError(uiLabel(lang, 'notifInvalidTime'));
      return;
    }
    if (showMassInput && !parseTimeHHMM(draft.massReadingsTime)) {
      setValidationError(uiLabel(lang, 'notifInvalidTime'));
      return;
    }

    if (draft.enabled && permission === 'default') {
      const nextPerm = await requestNotificationPermission();
      setPermission(nextPerm);
    }

    const updated: DailyNotificationSchedule = {
      ...draft,
      timezone: detectDeviceTimezone(),
    };
    dailyPushNotificationService.updateSchedule(updated);
    setNotificationModalOpen(false);
  };

  const handleSendTest = async () => {
    setTesting(true);
    setFeedback(null);
    try {
      if (permission === 'default') {
        const nextPerm = await requestNotificationPermission();
        setPermission(nextPerm);
      }
      const testTarget =
        draft.mode === 'MASS_READINGS' ? 'MASS_READINGS' : 'MORNING_PRAYER';
      const result = await dailyPushNotificationService.sendTestNotification(testTarget);
      setFeedback(
        result.deliveredVia === 'in-app-preview'
          ? uiLabel(lang, 'notifTestSentPreview')
          : uiLabel(lang, 'notifTestSentBrowser')
      );
    } finally {
      setTesting(false);
    }
  };

  const permissionLabel =
    permission === 'granted'
      ? uiLabel(lang, 'notifPermGranted')
      : permission === 'denied'
        ? uiLabel(lang, 'notifPermDenied')
        : permission === 'default'
          ? uiLabel(lang, 'notifPermDefault')
          : uiLabel(lang, 'notifPermUnsupported');

  const modeOptions: { id: NotificationMode; label: string; desc: string }[] = [
    {
      id: 'MORNING_PRAYER',
      label: uiLabel(lang, 'notifTargetMorning'),
      desc: uiLabel(lang, 'notifTargetMorningDesc'),
    },
    {
      id: 'MASS_READINGS',
      label: uiLabel(lang, 'notifTargetMass'),
      desc: uiLabel(lang, 'notifTargetMassDesc'),
    },
    {
      id: 'BOTH',
      label: uiLabel(lang, 'notifTargetBoth'),
      desc: uiLabel(lang, 'notifTargetBothDesc'),
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="daily-notif-modal-title"
    >
      <div
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border shadow-2xl"
        style={{
          backgroundColor: 'var(--v-bg-elevated)',
          borderColor: 'var(--v-border)',
          color: 'var(--v-text-primary)',
        }}
      >
        {/* Header */}
        <div
          className="px-6 py-4 border-b flex items-center justify-between gap-4 sticky top-0 z-10"
          style={{
            backgroundColor: 'var(--v-bg-elevated)',
            borderColor: 'var(--v-border)',
          }}
        >
          <div className="flex items-center gap-2.5">
            <BellRing className="w-5 h-5 shrink-0" style={{ color: 'var(--v-accent)' }} aria-hidden="true" />
            <h2 id="daily-notif-modal-title" className="text-lg font-semibold">
              {uiLabel(lang, 'notifModalTitle')}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setNotificationModalOpen(false)}
            aria-label={uiLabel(lang, 'close')}
            className="p-2 rounded-lg hover:opacity-75 min-h-[40px] min-w-[40px] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-6 space-y-5 text-sm">
          <p className="text-xs sm:text-sm leading-relaxed" style={{ color: 'var(--v-text-muted)' }}>
            {uiLabel(lang, 'notifModalSubtitle')}
          </p>

          {/* Browser Notification Permission Bar */}
          <div
            className="rounded-xl border p-3.5 flex flex-wrap items-center justify-between gap-3"
            style={{
              backgroundColor: 'var(--v-bg-secondary)',
              borderColor: 'var(--v-border)',
            }}
          >
            <div className="flex items-center gap-2 text-xs">
              {permission === 'granted' ? (
                <Check className="w-4 h-4 shrink-0" style={{ color: 'var(--v-accent)' }} aria-hidden="true" />
              ) : (
                <Bell className="w-4 h-4 shrink-0" style={{ color: 'var(--v-text-muted)' }} aria-hidden="true" />
              )}
              <span className="font-medium">{permissionLabel}</span>
            </div>
            {permission === 'default' && (
              <button
                type="button"
                onClick={handleRequestPermission}
                className="px-3 py-1.5 rounded-lg border text-xs font-semibold min-h-[34px]"
                style={{
                  borderColor: 'var(--v-accent)',
                  backgroundColor: 'var(--v-accent-soft)',
                  color: 'var(--v-accent)',
                }}
              >
                {uiLabel(lang, 'notifGrantPermission')}
              </button>
            )}
          </div>

          {/* Master Enable Toggle */}
          <label
            className="flex items-center justify-between gap-4 p-4 rounded-xl border cursor-pointer"
            style={{
              borderColor: draft.enabled ? 'var(--v-accent)' : 'var(--v-border)',
              backgroundColor: draft.enabled ? 'var(--v-accent-soft)' : 'var(--v-bg-primary)',
            }}
          >
            <div className="flex items-center gap-2.5">
              {draft.enabled ? (
                <BellRing className="w-4 h-4 shrink-0" style={{ color: 'var(--v-accent)' }} aria-hidden="true" />
              ) : (
                <BellOff className="w-4 h-4 shrink-0" style={{ color: 'var(--v-text-muted)' }} aria-hidden="true" />
              )}
              <div>
                <div className="font-semibold">{uiLabel(lang, 'notifEnableLabel')}</div>
                <div className="text-xs" style={{ color: 'var(--v-text-muted)' }}>
                  {draft.timezone || detectDeviceTimezone()}
                </div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={draft.enabled}
              onChange={(e) => setDraft((prev) => ({ ...prev, enabled: e.target.checked }))}
              className="w-5 h-5 accent-current"
              style={{ color: 'var(--v-accent)' }}
            />
          </label>

          {/* Content Target Choice: Morning Prayer / Mass Readings / Both */}
          <fieldset className="space-y-2.5">
            <legend className="font-semibold text-xs uppercase tracking-wider" style={{ color: 'var(--v-text-muted)' }}>
              {uiLabel(lang, 'notifChooseContent')}
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {modeOptions.map((opt) => {
                const active = draft.mode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      setDraft((prev) => ({
                        ...prev,
                        mode: opt.id,
                        enabled: true,
                      }))
                    }
                    className="p-3 rounded-xl border text-left transition-colors flex flex-col gap-1 min-h-[72px]"
                    style={{
                      borderColor: active ? 'var(--v-accent)' : 'var(--v-border)',
                      backgroundColor: active ? 'var(--v-accent-soft)' : 'var(--v-bg-primary)',
                    }}
                  >
                    <span
                      className="text-xs font-semibold flex items-center gap-1.5"
                      style={{ color: active ? 'var(--v-accent)' : 'var(--v-text-primary)' }}
                    >
                      {opt.id === 'MASS_READINGS' ? (
                        <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      )}
                      <span>{opt.label}</span>
                    </span>
                    <span className="text-[11px] leading-snug" style={{ color: 'var(--v-text-muted)' }}>
                      {opt.desc}
                    </span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          {/* Preferred Time Input(s) */}
          <div className="space-y-4">
            {showMorningInput && (
              <div className="space-y-2">
                <label
                  htmlFor="notif-morning-time"
                  className="flex items-center gap-1.5 text-xs font-semibold"
                >
                  <Clock className="w-3.5 h-3.5" style={{ color: 'var(--v-accent)' }} aria-hidden="true" />
                  <span>{uiLabel(lang, 'notifMorningTimeLabel')}</span>
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    id="notif-morning-time"
                    type="time"
                    value={draft.morningPrayerTime}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        morningPrayerTime: e.target.value,
                        enabled: true,
                      }))
                    }
                    className="px-3 py-2 rounded-lg border text-sm font-semibold tabular-nums min-h-[42px]"
                    style={{
                      borderColor: 'var(--v-border)',
                      backgroundColor: 'var(--v-bg-primary)',
                      color: 'var(--v-text-primary)',
                    }}
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_TIMES.map((preset) => {
                      const active = draft.morningPrayerTime === preset;
                      return (
                        <button
                          key={`m-${preset}`}
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              morningPrayerTime: preset,
                              enabled: true,
                            }))
                          }
                          className="px-2.5 py-1.5 rounded-lg border text-xs tabular-nums min-h-[34px]"
                          style={{
                            borderColor: active ? 'var(--v-accent)' : 'var(--v-border)',
                            backgroundColor: active ? 'var(--v-accent-soft)' : 'transparent',
                            color: active ? 'var(--v-accent)' : 'var(--v-text-muted)',
                          }}
                        >
                          {preset}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {showMassInput && (
              <div className="space-y-2">
                <label
                  htmlFor="notif-mass-time"
                  className="flex items-center gap-1.5 text-xs font-semibold"
                >
                  <Clock className="w-3.5 h-3.5" style={{ color: 'var(--v-accent)' }} aria-hidden="true" />
                  <span>{uiLabel(lang, 'notifMassTimeLabel')}</span>
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    id="notif-mass-time"
                    type="time"
                    value={draft.massReadingsTime}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        massReadingsTime: e.target.value,
                        enabled: true,
                      }))
                    }
                    className="px-3 py-2 rounded-lg border text-sm font-semibold tabular-nums min-h-[42px]"
                    style={{
                      borderColor: 'var(--v-border)',
                      backgroundColor: 'var(--v-bg-primary)',
                      color: 'var(--v-text-primary)',
                    }}
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_TIMES.map((preset) => {
                      const active = draft.massReadingsTime === preset;
                      return (
                        <button
                          key={`r-${preset}`}
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              massReadingsTime: preset,
                              enabled: true,
                            }))
                          }
                          className="px-2.5 py-1.5 rounded-lg border text-xs tabular-nums min-h-[34px]"
                          style={{
                            borderColor: active ? 'var(--v-accent)' : 'var(--v-border)',
                            backgroundColor: active ? 'var(--v-accent-soft)' : 'transparent',
                            color: active ? 'var(--v-accent)' : 'var(--v-text-muted)',
                          }}
                        >
                          {preset}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Next Scheduled Delivery Preview */}
          {draft.enabled && nextOccurrence && (
            <div
              className="rounded-xl border p-3.5 space-y-1 text-xs"
              style={{
                borderColor: 'var(--v-border)',
                backgroundColor: 'var(--v-bg-secondary)',
              }}
            >
              <div className="font-semibold" style={{ color: 'var(--v-accent)' }}>
                {uiLabel(lang, 'notifNextScheduled')}
              </div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
                <span className="font-semibold">
                  {nextOccurrence.target === 'MORNING_PRAYER'
                    ? uiLabel(lang, 'notifTargetMorning')
                    : uiLabel(lang, 'notifTargetMass')}
                </span>
                <span>·</span>
                <span>
                  {nextOccurrence.localDateISO} {nextOccurrence.timeHHMM}
                </span>
                <span style={{ color: 'var(--v-text-muted)' }}>
                  ({formatReminderCountdown(nextOccurrence.delayMs, lang)})
                </span>
              </div>
            </div>
          )}

          {validationError && (
            <p className="text-xs font-medium" style={{ color: 'var(--v-rubric)' }} role="alert">
              {validationError}
            </p>
          )}

          {feedback && (
            <p
              className="text-xs font-medium rounded-lg px-3 py-2 border"
              style={{
                color: 'var(--v-accent)',
                backgroundColor: 'var(--v-accent-soft)',
                borderColor: 'var(--v-accent)',
              }}
              role="status"
            >
              {feedback}
            </p>
          )}

          {/* Footer Actions */}
          <div
            className="pt-4 border-t flex flex-wrap items-center justify-between gap-3"
            style={{ borderColor: 'var(--v-border)' }}
          >
            <button
              type="button"
              onClick={handleSendTest}
              disabled={testing}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-semibold min-h-[40px] disabled:opacity-60"
              style={{
                borderColor: 'var(--v-border)',
                backgroundColor: 'var(--v-bg-secondary)',
                color: 'var(--v-text-primary)',
              }}
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{uiLabel(lang, 'notifSendTest')}</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setNotificationModalOpen(false)}
                className="px-4 py-2 rounded-lg border text-xs font-medium min-h-[40px]"
                style={{
                  borderColor: 'var(--v-border)',
                  color: 'var(--v-text-muted)',
                }}
              >
                {uiLabel(lang, 'close')}
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg text-xs font-semibold min-h-[40px]"
                style={{
                  backgroundColor: 'var(--v-accent)',
                  color: 'var(--v-accent-contrast)',
                }}
              >
                {uiLabel(lang, 'notifSaveSchedule')}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
