import React, { useEffect, useState } from 'react';

export const COPY_LINK_TOAST_EVENT = 'vincentian-copy-link-toast';

export interface CopyToastDetail {
  message: string;
  url?: string;
}

export function emitCopyLinkToast(lang: string, url?: string): void {
  if (typeof window === 'undefined') return;
  const message =
    lang === 'vi'
      ? 'Đã sao chép đường dẫn'
      : 'Link copied to clipboard';
  window.dispatchEvent(
    new CustomEvent<CopyToastDetail>(COPY_LINK_TOAST_EVENT, {
      detail: { message, url },
    })
  );
}

/**
 * Global floating toast banner shown whenever the user copies a shareable deep link.
 * Positioned above the mobile bottom tab bar and auto-dismissed cleanly.
 */
export function CopyLinkToast() {
  const [toast, setToast] = useState<{ message: string; id: number } | null>(null);

  useEffect(() => {
    let timer: number | null = null;
    const handleEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<CopyToastDetail>).detail;
      if (!detail?.message) return;
      const cleaned = detail.message.replace(/^✓\s*/, '');
      setToast({ message: cleaned, id: Date.now() });
      if (timer !== null) {
        window.clearTimeout(timer);
      }
      timer = window.setTimeout(() => {
        setToast(null);
      }, 2800);
    };

    window.addEventListener(COPY_LINK_TOAST_EVENT, handleEvent);
    return () => {
      window.removeEventListener(COPY_LINK_TOAST_EVENT, handleEvent);
      if (timer !== null) {
        window.clearTimeout(timer);
      }
    };
  }, []);

  if (!toast) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="copy-link-toast"
      className="fixed left-1/2 -translate-x-1/2 bottom-20 lg:bottom-6 z-50 pointer-events-none px-4"
    >
      <div
        className="pointer-events-auto inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 shadow-lg text-xs sm:text-sm font-semibold whitespace-nowrap"
        style={{
          backgroundColor: 'var(--v-bg-elevated)',
          borderColor: 'var(--v-accent)',
          color: 'var(--v-text-primary)',
        }}
      >
        <span
          className="w-5 h-5 rounded-md flex items-center justify-center shrink-0 text-xs font-bold leading-none"
          style={{
            backgroundColor: 'var(--v-accent-soft)',
            color: 'var(--v-accent)',
          }}
        >
          ✓
        </span>
        <span>{toast.message}</span>
      </div>
    </div>
  );
}
