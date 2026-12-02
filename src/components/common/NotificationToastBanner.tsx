import React, { useEffect, useState } from 'react';
import { BellRing, X } from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import { uiLabel } from '../../lib/i18n';
import {
  dailyPushNotificationService,
  type NotificationDeliveryResult,
} from '../../services/push-notification-service';
import type { NotificationTargetKind } from '../../services/daily-notification-scheduler';

interface NotificationToastBannerProps {
  onOpenTarget: (target: NotificationTargetKind) => void;
}

export function NotificationToastBanner({ onOpenTarget }: NotificationToastBannerProps) {
  const { prefs } = useStudio();
  const lang = prefs.primaryLanguage;
  const [activeNotice, setActiveNotice] = useState<NotificationDeliveryResult | null>(null);

  useEffect(() => {
    const unsub = dailyPushNotificationService.subscribeDelivery((result) => {
      setActiveNotice(result);
    });
    return unsub;
  }, []);

  useEffect(() => {
    if (!activeNotice) return;
    const timer = window.setTimeout(() => setActiveNotice(null), 12000);
    return () => window.clearTimeout(timer);
  }, [activeNotice]);

  if (!activeNotice) return null;

  const { payload } = activeNotice;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-16 md:bottom-5 right-4 z-50 w-[min(92vw,380px)] rounded-2xl border shadow-2xl p-4 flex items-start gap-3"
      style={{
        backgroundColor: 'var(--v-bg-elevated)',
        borderColor: 'var(--v-accent)',
        color: 'var(--v-text-primary)',
      }}
    >
      <span className="w-10 h-11 overflow-hidden flex items-center justify-center shrink-0">
        <img
          src={payload.icon}
          alt=""
          aria-hidden="true"
          className="w-full h-full object-contain scale-[1.45]"
        />
      </span>
      <div className="flex-1 min-w-0 space-y-1.5">
        <div className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--v-accent)' }}>
          <BellRing className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">{payload.title}</span>
        </div>
        <p className="text-xs leading-relaxed" style={{ color: 'var(--v-text-primary)' }}>
          {payload.body}
        </p>
        <div className="pt-1">
          <button
            type="button"
            onClick={() => {
              onOpenTarget(payload.data.target);
              setActiveNotice(null);
            }}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold min-h-[32px]"
            style={{
              backgroundColor: 'var(--v-accent)',
              color: 'var(--v-accent-contrast)',
            }}
          >
            {uiLabel(lang, 'notifOpenNow')}
          </button>
        </div>
      </div>
      <button
        type="button"
        onClick={() => setActiveNotice(null)}
        aria-label={uiLabel(lang, 'close')}
        className="p-1 rounded-lg hover:opacity-75 shrink-0"
        style={{ color: 'var(--v-text-muted)' }}
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}
