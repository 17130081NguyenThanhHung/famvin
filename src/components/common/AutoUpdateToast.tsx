import React, { useEffect, useState } from 'react';
import { CheckCircle2, RefreshCw, X } from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import { useOptionalAppData } from '../../context/AppDataContext';
import {
  AUTO_UPDATE_NOTICE_EVENT,
  consumePendingAutoUpdateNotice,
  formatAutoUpdateToastMessage,
  type AutoUpdateNoticePayload,
} from '../../services/data-schema-version';
import { applyPendingPwaAppUpdate } from '../../services/user-data-sync';

function getPwaReloadCopy(lang: string): { prompt: string; action: string; dismiss: string } {
  switch (lang) {
    case 'en':
      return {
        prompt: 'A newer app version is ready',
        action: 'Reload',
        dismiss: 'Dismiss notice',
      };
    case 'fr':
      return {
        prompt: 'Une nouvelle version est prête',
        action: 'Recharger',
        dismiss: 'Fermer la notification',
      };
    case 'es':
      return {
        prompt: 'Hay una nueva versión disponible',
        action: 'Recargar',
        dismiss: 'Cerrar aviso',
      };
    case 'it':
      return {
        prompt: 'È pronta una nuova versione',
        action: 'Ricarica',
        dismiss: 'Chiudi avviso',
      };
    default:
      return {
        prompt: 'Có phiên bản giao diện mới sẵn sàng',
        action: 'Tải lại',
        dismiss: 'Đóng thông báo',
      };
  }
}

/**
 * Compact corner notification shown when a new PWA build or static liturgical data
 * update has been applied or is ready for a gentle reload.
 */
export function AutoUpdateToast() {
  const { prefs } = useStudio();
  const appData = useOptionalAppData();
  const pwaUpdateReady = Boolean(appData?.pwaUpdateReady);
  const [notice, setNotice] = useState<AutoUpdateNoticePayload | null>(null);
  const [pwaDismissed, setPwaDismissed] = useState(false);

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

  const showPwaReload = pwaUpdateReady && !pwaDismissed;
  if (!notice && !showPwaReload) return null;

  const lang = prefs.primaryLanguage;
  const pwaCopy = getPwaReloadCopy(lang);
  const message = notice
    ? formatAutoUpdateToastMessage(notice.reason, lang)
    : pwaCopy.prompt;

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
        {showPwaReload && (
          <button
            type="button"
            data-testid="auto-update-pwa-reload-btn"
            onClick={() => {
              void applyPendingPwaAppUpdate();
            }}
            className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold shrink-0 transition-opacity hover:opacity-85 cursor-pointer"
            style={{
              backgroundColor: 'var(--v-accent)',
              borderColor: 'var(--v-accent)',
              color: 'var(--v-bg-base)',
            }}
          >
            <RefreshCw className="w-3 h-3" aria-hidden="true" />
            <span>{pwaCopy.action}</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            setNotice(null);
            if (showPwaReload) {
              setPwaDismissed(true);
            }
          }}
          aria-label={pwaCopy.dismiss}
          className="p-1 rounded-md hover:opacity-75 shrink-0 cursor-pointer"
          style={{ color: 'var(--v-text-muted)' }}
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
