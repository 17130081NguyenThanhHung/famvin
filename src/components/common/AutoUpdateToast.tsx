import React, { useEffect, useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import {
  AUTO_UPDATE_NOTICE_EVENT,
  consumePendingAutoUpdateNotice,
  formatAutoUpdateToastMessage,
  type AutoUpdateNoticePayload,
} from '../../services/data-schema-version';

/**
 * Compact corner notification shown when a new PWA build or liturgical data schema
 * has been automatically applied for a returning session.
 */
export function AutoUpdateToast() {
  const { prefs } = useStudio();
  const [notice, setNotice] = useState<AutoUpdateNoticePayload | null>(null);

  useEffect(() => {
    let dismissTimer: number | null = null;

    const showNotice = (payload: AutoUpdateNoticePayload) => {
      setNotice(payload);
      if (dismissTimer !== null) {
        window.clearTimeout(dismissTimer);
      }
      dismissTimer = window.setTimeout(() => {
        setNotice(null);
      }, 5500);
    };

    const pending = consumePendingAutoUpdateNotice();
    if (pending) {
      showNotice(pending);
    }

    const handleLiveNotice = (ev: Event) => {
      const detail = (ev as CustomEvent<AutoUpdateNoticePayload>).detail;
      if (detail?.reason) {
        showNotice(detail);
      }
    };

    window.addEventListener(AUTO_UPDATE_NOTICE_EVENT, handleLiveNotice);
    return () => {
      window.removeEventListener(AUTO_UPDATE_NOTICE_EVENT, handleLiveNotice);
      if (dismissTimer !== null) {
        window.clearTimeout(dismissTimer);
      }
    };
  }, []);

  if (!notice) return null;

  const message = formatAutoUpdateToastMessage(notice.reason, prefs.primaryLanguage);

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="auto-update-toast"
      className="fixed right-3 sm:right-5 bottom-20 lg:bottom-5 z-50 max-w-[calc(100vw-1.5rem)] sm:max-w-sm pointer-events-none"
    >
      <div
        className="pointer-events-auto flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 shadow-lg text-xs sm:text-sm"
        style={{
          backgroundColor: 'var(--v-bg-elevated)',
          borderColor: 'var(--v-accent)',
          color: 'var(--v-text-primary)',
        }}
      >
        <CheckCircle2
          className="w-4 h-4 shrink-0"
          style={{ color: 'var(--v-accent)' }}
          aria-hidden="true"
        />
        <span className="font-medium leading-snug flex-1">{message}</span>
        <button
          type="button"
          onClick={() => setNotice(null)}
          aria-label={prefs.primaryLanguage === 'vi' ? 'Đóng thông báo' : 'Dismiss notice'}
          className="p-1 rounded-md hover:opacity-75 shrink-0"
          style={{ color: 'var(--v-text-muted)' }}
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
