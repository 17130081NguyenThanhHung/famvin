import {
  buildNotificationPayload,
  getDueReminders,
  getNextScheduledOccurrence,
  loadNotificationSchedule,
  markReminderSent,
  saveNotificationSchedule,
  type DailyNotificationSchedule,
  type LiturgicalNotificationPayload,
  type NotificationTargetKind,
} from './daily-notification-scheduler';

export type NotificationPermissionState = 'granted' | 'denied' | 'default' | 'unsupported';

export interface NotificationContextProvider {
  getLanguage: () => string;
  getTodayCelebration: () => { title: string; rankLabel?: string };
}

export interface NotificationDeliveryResult {
  deliveredVia: 'service-worker' | 'window-notification' | 'in-app-preview';
  payload: LiturgicalNotificationPayload;
}

type ScheduleChangeListener = (schedule: DailyNotificationSchedule) => void;
type InAppNotificationListener = (result: NotificationDeliveryResult) => void;

const MAX_TIMEOUT_MS = 2147483000; // ~24.8 days (safe 32-bit timer cap)

export function getNotificationPermissionState(): NotificationPermissionState {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestNotificationPermission(): Promise<NotificationPermissionState> {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  try {
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return Notification.permission;
  }
}

/**
 * Dispatches a notification through the active PWA Service Worker whenever possible
 * (required on Android/iOS PWAs and supports click deep-linking), falling back to
 * window.Notification or an in-app preview banner when browser permissions are restricted.
 */
export async function dispatchLiturgicalNotification(
  payload: LiturgicalNotificationPayload
): Promise<NotificationDeliveryResult> {
  const permission = getNotificationPermissionState();

  if (permission === 'granted') {
    if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
      try {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg && typeof reg.showNotification === 'function') {
          await reg.showNotification(payload.title, {
            body: payload.body,
            icon: payload.icon,
            badge: payload.badge,
            tag: payload.tag,
            data: payload.data,
          });
          return { deliveredVia: 'service-worker', payload };
        }
        if (reg?.active) {
          reg.active.postMessage({
            type: 'SHOW_LITURGICAL_NOTIFICATION',
            payload,
          });
          return { deliveredVia: 'service-worker', payload };
        }
      } catch {
        // Fall through to window Notification
      }
    }

    try {
      const notif = new Notification(payload.title, {
        body: payload.body,
        icon: payload.icon,
        tag: payload.tag,
      });
      notif.onclick = () => {
        window.focus();
        window.dispatchEvent(
          new CustomEvent('vincentian-open-liturgy-target', {
            detail: { target: payload.data.target },
          })
        );
      };
      return { deliveredVia: 'window-notification', payload };
    } catch {
      // Fall through to in-app preview
    }
  }

  return { deliveredVia: 'in-app-preview', payload };
}

class DailyPushNotificationService {
  private schedule: DailyNotificationSchedule = loadNotificationSchedule();
  private contextProvider: NotificationContextProvider | null = null;
  private nextTimerId: number | null = null;
  private heartbeatId: number | null = null;
  private scheduleListeners = new Set<ScheduleChangeListener>();
  private deliveryListeners = new Set<InAppNotificationListener>();
  private running = false;

  getSchedule(): DailyNotificationSchedule {
    return this.schedule;
  }

  subscribeSchedule(listener: ScheduleChangeListener): () => void {
    this.scheduleListeners.add(listener);
    return () => {
      this.scheduleListeners.delete(listener);
    };
  }

  subscribeDelivery(listener: InAppNotificationListener): () => void {
    this.deliveryListeners.add(listener);
    return () => {
      this.deliveryListeners.delete(listener);
    };
  }

  private emitSchedule(): void {
    for (const listener of this.scheduleListeners) {
      listener(this.schedule);
    }
  }

  private emitDelivery(result: NotificationDeliveryResult): void {
    for (const listener of this.deliveryListeners) {
      listener(result);
    }
  }

  updateSchedule(next: DailyNotificationSchedule): void {
    this.schedule = next;
    saveNotificationSchedule(next);
    this.emitSchedule();
    this.armNextTimer();
  }

  start(provider: NotificationContextProvider): () => void {
    this.contextProvider = provider;
    if (this.running) {
      this.armNextTimer();
      return () => undefined;
    }
    this.running = true;

    const handleWakeCheck = () => {
      void this.checkAndFireDueReminders();
    };

    const handleSwMessage = (event: MessageEvent) => {
      if (event.data && event.data.type === 'OPEN_LITURGY_TARGET' && event.data.target) {
        window.dispatchEvent(
          new CustomEvent('vincentian-open-liturgy-target', {
            detail: { target: event.data.target as NotificationTargetKind },
          })
        );
      }
    };

    window.addEventListener('focus', handleWakeCheck);
    document.addEventListener('visibilitychange', handleWakeCheck);
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('message', handleSwMessage);
    }

    // 30-second resilient heartbeat to catch scheduled minute transitions
    this.heartbeatId = window.setInterval(handleWakeCheck, 30000);
    this.armNextTimer();
    void this.checkAndFireDueReminders();

    return () => {
      this.running = false;
      this.clearNextTimer();
      if (this.heartbeatId !== null) {
        window.clearInterval(this.heartbeatId);
        this.heartbeatId = null;
      }
      window.removeEventListener('focus', handleWakeCheck);
      document.removeEventListener('visibilitychange', handleWakeCheck);
      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.removeEventListener('message', handleSwMessage);
      }
    };
  }

  private clearNextTimer(): void {
    if (this.nextTimerId !== null) {
      window.clearTimeout(this.nextTimerId);
      this.nextTimerId = null;
    }
  }

  private armNextTimer(): void {
    this.clearNextTimer();
    if (!this.running || !this.schedule.enabled) return;
    const next = getNextScheduledOccurrence(this.schedule, new Date());
    if (!next) return;
    const delay = Math.min(Math.max(1000, next.delayMs + 500), MAX_TIMEOUT_MS);
    this.nextTimerId = window.setTimeout(() => {
      void this.checkAndFireDueReminders();
    }, delay);
  }

  async checkAndFireDueReminders(): Promise<void> {
    if (!this.schedule.enabled || !this.contextProvider) return;
    const now = new Date();
    const dueList = getDueReminders(this.schedule, now);
    if (dueList.length === 0) {
      this.armNextTimer();
      return;
    }

    const lang = this.contextProvider.getLanguage();
    const celebration = this.contextProvider.getTodayCelebration();

    let updated = this.schedule;
    for (const item of dueList) {
      const payload = buildNotificationPayload({
        target: item.target,
        lang,
        celebrationTitle: celebration.title,
        liturgicalRankLabel: celebration.rankLabel,
      });
      updated = markReminderSent(updated, item.dedupeKey, now);
      const delivery = await dispatchLiturgicalNotification(payload);
      this.emitDelivery(delivery);
    }

    this.schedule = updated;
    saveNotificationSchedule(updated);
    this.emitSchedule();
    this.armNextTimer();
  }

  async sendTestNotification(
    target: NotificationTargetKind
  ): Promise<NotificationDeliveryResult> {
    const lang = this.contextProvider?.getLanguage() ?? 'vi';
    const celebration = this.contextProvider?.getTodayCelebration() ?? {
      title: lang === 'vi' ? 'Phụng vụ hôm nay' : 'Today’s Liturgy',
    };

    const payload = buildNotificationPayload({
      target,
      lang,
      celebrationTitle: celebration.title,
      liturgicalRankLabel: celebration.rankLabel,
    });
    const result = await dispatchLiturgicalNotification(payload);
    this.emitDelivery(result);
    return result;
  }
}

export const dailyPushNotificationService = new DailyPushNotificationService();
