import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, PlusSquare, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../../hooks/usePWAInstall';
import {
  hasDeferredNativeInstallPrompt,
  triggerNativePwaInstall,
} from '../../services/pwa-install-store';
import { useAppData } from '../../context/AppDataContext';
import { useStudio } from '../../context/StudioContext';
import { uiLabel } from '../../lib/i18n';

/** Authentic Safari Share icon (box with upward arrow) for crisp iOS / iPadOS guidance. */
function SafariShareIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M12 3v12" />
      <path d="m7 8 5-5 5 5" />
      <path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
    </svg>
  );
}

/**
 * Smart 1-Tap PWA Install control rendered inside the `Tùy chỉnh` (ThemeStudioDrawer)
 * across Mobile, iPad, and Desktop viewports.
 */
export function PWAInstallDrawerSection() {
  const { isInstallable, isInstalled, isIOS } = usePWAInstall();
  const { cms } = useAppData();
  const { prefs } = useStudio();
  void cms.uiTranslations;

  const [showIosGuide, setShowIosGuide] = useState(false);
  const [showFallbackHint, setShowFallbackHint] = useState(false);

  const lang = prefs.primaryLanguage;

  // Automatically dismiss fallback hint the moment the browser fires `beforeinstallprompt`
  useEffect(() => {
    if (isInstallable || isInstalled) {
      setShowFallbackHint(false);
    }
  }, [isInstallable, isInstalled]);

  const handleInstallClick = async () => {
    if (isInstalled) return;

    // 1. Android & Desktop Chrome/Edge: trigger native OS install dialog immediately (1 tap, no text dialog)
    // Check both reactive state AND global window.__deferredInstallPrompt so a prompt captured before mount is never missed.
    if (isInstallable || hasDeferredNativeInstallPrompt()) {
      setShowFallbackHint(false);
      const result = await triggerNativePwaInstall();
      if (result.prompted) {
        return;
      }
    }

    // 2. iPhone & iPad (iOS + iPadOS): show concise 2-step illustrated Safari guide
    if (isIOS) {
      setShowFallbackHint(false);
      setShowIosGuide(true);
      return;
    }

    // 3. Other browsers when native prompt is unavailable: subtle inline 1-line hint
    setShowFallbackHint((prev) => !prev);
  };

  return (
    <>
      <section className="space-y-2.5" data-testid="drawer-pwa-section">
        {isInstalled ? (
          <div
            data-testid="drawer-pwa-installed-state"
            role="status"
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl border text-xs sm:text-sm font-semibold min-h-[44px]"
            style={{
              borderColor: 'var(--v-accent)',
              backgroundColor: 'var(--v-accent-soft)',
              color: 'var(--v-accent)',
            }}
          >
            <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{uiLabel(lang, 'pwaInstalledBadge')}</span>
          </div>
        ) : (
          <button
            type="button"
            data-testid="drawer-pwa-install-btn"
            onClick={() => void handleInstallClick()}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl border text-xs sm:text-sm font-semibold transition-opacity hover:opacity-90 min-h-[44px] text-center"
            style={{
              borderColor: 'var(--v-accent)',
              backgroundColor: 'var(--v-accent-soft)',
              color: 'var(--v-accent)',
            }}
          >
            <Smartphone className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{uiLabel(lang, 'pwaInstallFullBtn')}</span>
          </button>
        )}

        {showFallbackHint && !isInstalled && !isInstallable && !isIOS && (
          <p
            role="status"
            data-testid="drawer-pwa-fallback-hint"
            className="text-xs leading-relaxed px-3 py-2 rounded-lg border"
            style={{
              borderColor: 'var(--v-border)',
              backgroundColor: 'var(--v-bg-secondary)',
              color: 'var(--v-text-muted)',
            }}
          >
            {uiLabel(lang, 'pwaFallbackHint')}
          </p>
        )}
      </section>

      {showIosGuide &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
            role="dialog"
            aria-modal="true"
            aria-label={uiLabel(lang, 'pwaIosGuideTitle')}
            data-testid="ios-pwa-guide-modal"
            onClick={() => setShowIosGuide(false)}
          >
            <div
              className="w-full max-w-sm rounded-2xl border p-5 sm:p-6 shadow-2xl space-y-4"
              style={{
                backgroundColor: 'var(--v-bg-elevated)',
                borderColor: 'var(--v-border)',
                color: 'var(--v-text-primary)',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-base sm:text-lg font-semibold">
                  {uiLabel(lang, 'pwaIosGuideTitle')}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIosGuide(false)}
                  aria-label={uiLabel(lang, 'close')}
                  className="p-2 rounded-lg hover:opacity-75 min-h-[44px] min-w-[44px] flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <ol className="space-y-3 text-sm leading-relaxed">
                <li
                  className="flex items-start gap-3 p-3 rounded-xl border"
                  style={{
                    backgroundColor: 'var(--v-bg-secondary)',
                    borderColor: 'var(--v-border)',
                  }}
                >
                  <span
                    className="w-9 h-9 rounded-lg border flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: 'var(--v-bg-elevated)',
                      borderColor: 'var(--v-border)',
                      color: 'var(--v-accent)',
                    }}
                  >
                    <SafariShareIcon className="w-5 h-5" />
                  </span>
                  <div className="min-w-0">
                    <span
                      className="text-[11px] font-semibold uppercase tracking-wider block mb-0.5"
                      style={{ color: 'var(--v-accent)' }}
                    >
                      {lang === 'vi' ? 'Bước 1' : 'Step 1'}
                    </span>
                    {lang === 'vi' ? (
                      <p>
                        Chạm vào biểu tượng <strong>Chia sẻ (Share)</strong> trên thanh công cụ trình
                        duyệt Safari.
                      </p>
                    ) : (
                      <p>
                        Tap the <strong>Share</strong> icon in Safari&apos;s browser toolbar.
                      </p>
                    )}
                  </div>
                </li>

                <li
                  className="flex items-start gap-3 p-3 rounded-xl border"
                  style={{
                    backgroundColor: 'var(--v-bg-secondary)',
                    borderColor: 'var(--v-border)',
                  }}
                >
                  <span
                    className="w-9 h-9 rounded-lg border flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: 'var(--v-bg-elevated)',
                      borderColor: 'var(--v-border)',
                      color: 'var(--v-accent)',
                    }}
                  >
                    <PlusSquare className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <span
                      className="text-[11px] font-semibold uppercase tracking-wider block mb-0.5"
                      style={{ color: 'var(--v-accent)' }}
                    >
                      {lang === 'vi' ? 'Bước 2' : 'Step 2'}
                    </span>
                    {lang === 'vi' ? (
                      <p>
                        Cuộn xuống chọn <strong>Thêm vào Màn hình chính (Add to Home Screen)</strong>{' '}
                        → bấm <strong>Thêm (Add)</strong>.
                      </p>
                    ) : (
                      <p>
                        Scroll down and tap <strong>Add to Home Screen</strong> → tap{' '}
                        <strong>Add</strong>.
                      </p>
                    )}
                  </div>
                </li>
              </ol>

              <button
                type="button"
                onClick={() => setShowIosGuide(false)}
                className="w-full py-2.5 px-4 rounded-xl text-sm font-semibold min-h-[44px] transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: 'var(--v-accent)',
                  color: 'var(--v-accent-contrast)',
                }}
              >
                {uiLabel(lang, 'pwaGotIt')}
              </button>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}

export function OfflineBanner() {
  const isOnline = useOnlineStatus();
  const { cms } = useAppData();
  const { prefs } = useStudio();
  void cms.uiTranslations;
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-20 md:bottom-5 left-4 z-50 flex items-center gap-2 rounded-lg border px-3.5 py-2 text-xs font-medium shadow-lg"
      style={{
        backgroundColor: 'var(--v-bg-elevated)',
        borderColor: 'var(--v-border)',
        color: 'var(--v-text-primary)',
      }}
    >
      <WifiOff className="w-3.5 h-3.5" style={{ color: 'var(--v-rubric)' }} aria-hidden="true" />
      <span>{uiLabel(prefs.primaryLanguage, 'offlineBanner')}</span>
    </div>
  );
}
