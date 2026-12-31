export type CloudBundleServerResult<T> =
  | {
      status: 'ok';
      payload: T;
      version: number;
      updatedAtIso: string | null;
    }
  | {
      status: 'not_modified';
      version: number;
      updatedAtIso: string | null;
    }
  | {
      status: 'empty';
    }
  | {
      status: 'offline';
    }
  | {
      status: 'error';
      errorMessage: string;
    };

export type UserDataSyncStatus =
  | 'idle'
  | 'syncing'
  | 'updated'
  | 'up_to_date'
  | 'offline'
  | 'error';

export interface UserDataSyncResult {
  status: Exclude<UserDataSyncStatus, 'idle' | 'syncing'>;
  previousVersion: number;
  currentVersion: number;
  cloudUpdatedAtIso: string | null;
  syncedAtIso: string;
  cachedDays: number;
  appUpdateReady: boolean;
  staticVersion?: string | null;
  errorMessage?: string;
}

export interface StoredSyncMeta {
  lastSyncedAtIso: string | null;
  lastCloudUpdatedAtIso: string | null;
  lastSyncedVersion: number | null;
}

export interface CloudSyncDecisionInput {
  serverResult: CloudBundleServerResult<unknown>;
  localVersion: number;
  lastCloudUpdatedAtIso: string | null;
  forceRefresh?: boolean;
}

export interface CloudSyncDecision {
  status: Exclude<UserDataSyncStatus, 'idle' | 'syncing'>;
  shouldApply: boolean;
  nextVersion: number;
  cloudUpdatedAtIso: string | null;
  errorMessage?: string;
}

const SYNC_META_STORAGE_KEY = 'vincentian_user_data_sync_meta_v1';
export const RUNTIME_LITURGY_CACHE_PREFIXES = [
  'vincentian-version-manifest',
  'mass-readings-json-cache',
  'liturgy-hours-json-cache',
  'global-presence-json-cache',
  'kpv-book-json-cache',
  'kpv-book-en-json-cache',
  'vincentian-missal-json-cache',
  'lectionary-json-cache',
  'app-bundles-network-first',
  'vincentian-html-network-first',
] as const;

export function isRuntimeLiturgicalCacheName(cacheName: string): boolean {
  return RUNTIME_LITURGY_CACHE_PREFIXES.some(
    (prefix) => cacheName === prefix || cacheName.startsWith(`${prefix}-`)
  );
}

/**
 * Pure decision function determining whether a freshly fetched Cloud CMS bundle
 * should be applied locally and what user-facing sync status to report.
 */
export function evaluateCloudSyncDecision(
  input: CloudSyncDecisionInput
): CloudSyncDecision {
  const {
    serverResult,
    localVersion,
    lastCloudUpdatedAtIso,
    forceRefresh = true,
  } = input;

  if (serverResult.status === 'offline') {
    return {
      status: 'offline',
      shouldApply: false,
      nextVersion: localVersion,
      cloudUpdatedAtIso: lastCloudUpdatedAtIso,
    };
  }

  if (serverResult.status === 'error') {
    return {
      status: 'error',
      shouldApply: false,
      nextVersion: localVersion,
      cloudUpdatedAtIso: lastCloudUpdatedAtIso,
      errorMessage: serverResult.errorMessage,
    };
  }

  if (serverResult.status === 'not_modified') {
    return {
      status: 'up_to_date',
      shouldApply: false,
      nextVersion: localVersion,
      cloudUpdatedAtIso: serverResult.updatedAtIso ?? lastCloudUpdatedAtIso,
    };
  }

  if (serverResult.status === 'empty') {
    return {
      status: 'up_to_date',
      shouldApply: false,
      nextVersion: localVersion,
      cloudUpdatedAtIso: lastCloudUpdatedAtIso,
    };
  }

  const cloudVersion = Math.max(1, Math.floor(Number(serverResult.version) || 1));
  const cloudUpdatedAtIso = serverResult.updatedAtIso ?? null;

  const hasNewerVersion = cloudVersion > localVersion;
  const hasDifferentVersionOnManualSync = forceRefresh && cloudVersion !== localVersion;
  const hasNewerTimestamp =
    Boolean(cloudUpdatedAtIso) && cloudUpdatedAtIso !== lastCloudUpdatedAtIso;

  const isUpdated =
    hasNewerVersion || hasDifferentVersionOnManualSync || hasNewerTimestamp;

  const shouldApply = isUpdated || forceRefresh;

  return {
    status: isUpdated ? 'updated' : 'up_to_date',
    shouldApply,
    nextVersion: shouldApply ? cloudVersion : localVersion,
    cloudUpdatedAtIso: cloudUpdatedAtIso ?? lastCloudUpdatedAtIso,
  };
}

export function formatUserSyncMessage(
  result: UserDataSyncResult,
  lang: string
): string {
  const days = result.cachedDays || 7;
  const ver = result.currentVersion;
  const hasAppUpdate = result.appUpdateReady;
  const isStaticSync = Boolean(result.staticVersion);

  switch (lang) {
    case 'en': {
      if (result.status === 'offline') {
        return 'You are offline or cannot reach the server. Your saved offline data remains available.';
      }
      if (result.status === 'error') {
        return result.errorMessage
          ? `Could not sync latest data: ${result.errorMessage}`
          : 'Could not sync latest data right now. Please try again shortly.';
      }
      if (isStaticSync) {
        const base =
          result.status === 'updated'
            ? 'Updated to the latest data.'
            : 'Your data is already up to date.';
        return hasAppUpdate ? `${base} A newer app version is ready.` : base;
      }
      const base =
        result.status === 'updated'
          ? `Updated to the latest liturgical data (v${ver}) and refreshed ${days}-day offline cache.`
          : `You already have the latest data (v${ver}). ${days}-day offline cache refreshed.`;
      return hasAppUpdate ? `${base} A newer app version is ready.` : base;
    }
    case 'fr': {
      if (result.status === 'offline') {
        return 'Vous êtes hors ligne. Les données enregistrées sur votre appareil restent disponibles.';
      }
      if (result.status === 'error') {
        return 'Impossible de synchroniser les nouvelles données pour le moment.';
      }
      if (isStaticSync) {
        const base =
          result.status === 'updated'
            ? 'Nouvelles données mises à jour.'
            : 'Vos données sont déjà à la dernière version.';
        return hasAppUpdate ? `${base} Une nouvelle version de l’application est prête.` : base;
      }
      const base =
        result.status === 'updated'
          ? `Données liturgiques mises à jour (v${ver}) et cache hors ligne (${days} j.) actualisé.`
          : `Vos données sont déjà à jour (v${ver}). Cache hors ligne (${days} j.) actualisé.`;
      return hasAppUpdate ? `${base} Une nouvelle version de l’application est prête.` : base;
    }
    case 'es': {
      if (result.status === 'offline') {
        return 'Sin conexión al servidor. Los datos guardados sin conexión siguen disponibles.';
      }
      if (result.status === 'error') {
        return 'No se pudieron sincronizar los datos nuevos en este momento.';
      }
      if (isStaticSync) {
        const base =
          result.status === 'updated'
            ? 'Datos actualizados a la última versión.'
            : 'Los datos ya están en la última versión.';
        return hasAppUpdate ? `${base} Hay una nueva versión de la app lista.` : base;
      }
      const base =
        result.status === 'updated'
          ? `Datos litúrgicos actualizados (v${ver}) y caché sin conexión (${days} d.) renovada.`
          : `Ya tienes la versión más reciente (v${ver}). Caché sin conexión (${days} d.) renovada.`;
      return hasAppUpdate ? `${base} Hay una nueva versión de la app lista.` : base;
    }
    case 'it': {
      if (result.status === 'offline') {
        return 'Dispositivo offline. I dati salvati in locale restano disponibili.';
      }
      if (result.status === 'error') {
        return 'Impossibile sincronizzare i nuovi dati in questo momento.';
      }
      if (isStaticSync) {
        const base =
          result.status === 'updated'
            ? 'Nuovi dati aggiornati.'
            : 'I dati sono già all’ultima versione.';
        return hasAppUpdate ? `${base} È pronta una nuova versione dell’app.` : base;
      }
      const base =
        result.status === 'updated'
          ? `Dati liturgici aggiornati (v${ver}) e cache offline (${days} gg) rinnovata.`
          : `Hai già i dati più recenti (v${ver}). Cache offline (${days} gg) rinnovata.`;
      return hasAppUpdate ? `${base} È pronta una nuova versione dell’app.` : base;
    }
    default: {
      if (result.status === 'offline') {
        return 'Thiết bị đang ngoại tuyến hoặc không kết nối được máy chủ. Dữ liệu đã lưu trên máy vẫn hoạt động bình thường.';
      }
      if (result.status === 'error') {
        return result.errorMessage
          ? `Chưa thể đồng bộ dữ liệu mới: ${result.errorMessage}`
          : 'Chưa thể đồng bộ dữ liệu mới lúc này. Vui lòng thử lại sau ít phút.';
      }
      if (isStaticSync) {
        const base =
          result.status === 'updated'
            ? 'Đã cập nhật dữ liệu mới.'
            : 'Dữ liệu đã ở phiên bản mới nhất.';
        return hasAppUpdate ? `${base} Có phiên bản giao diện mới sẵn sàng.` : base;
      }
      const base =
        result.status === 'updated'
          ? `Đã cập nhật dữ liệu mới nhất (v${ver}) và làm mới bộ nhớ ngoại tuyến ${days} ngày.`
          : `Dữ liệu trên máy đã là bản mới nhất (v${ver}). Đã làm mới bộ nhớ ngoại tuyến ${days} ngày.`;
      return hasAppUpdate ? `${base} Có phiên bản ứng dụng mới sẵn sàng.` : base;
    }
  }
}

export function formatLastSyncedTime(
  isoString: string | null,
  lang: string
): string {
  if (!isoString) {
    switch (lang) {
      case 'en':
        return 'Not synced manually yet';
      case 'fr':
        return 'Pas encore synchronisé';
      case 'es':
        return 'Aún no sincronizado';
      case 'it':
        return 'Non ancora sincronizzato';
      default:
        return 'Chưa đồng bộ thủ công';
    }
  }

  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) return isoString;

  const localeMap: Record<string, string> = {
    vi: 'vi-VN',
    en: 'en-US',
    fr: 'fr-FR',
    es: 'es-ES',
    it: 'it-IT',
  };
  const locale = localeMap[lang] ?? 'en-US';
  try {
    return new Intl.DateTimeFormat(locale, {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: '2-digit',
    }).format(parsed);
  } catch {
    return parsed.toISOString().slice(0, 16).replace('T', ' ');
  }
}

export function loadStoredSyncMeta(
  storage?: Pick<Storage, 'getItem'> | null
): StoredSyncMeta {
  const target =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;
  if (!target) {
    return {
      lastSyncedAtIso: null,
      lastCloudUpdatedAtIso: null,
      lastSyncedVersion: null,
    };
  }
  try {
    const raw = target.getItem(SYNC_META_STORAGE_KEY);
    if (!raw) {
      return {
        lastSyncedAtIso: null,
        lastCloudUpdatedAtIso: null,
        lastSyncedVersion: null,
      };
    }
    const parsed = JSON.parse(raw) as Partial<StoredSyncMeta>;
    return {
      lastSyncedAtIso:
        typeof parsed.lastSyncedAtIso === 'string' ? parsed.lastSyncedAtIso : null,
      lastCloudUpdatedAtIso:
        typeof parsed.lastCloudUpdatedAtIso === 'string'
          ? parsed.lastCloudUpdatedAtIso
          : null,
      lastSyncedVersion:
        typeof parsed.lastSyncedVersion === 'number' &&
        Number.isFinite(parsed.lastSyncedVersion)
          ? parsed.lastSyncedVersion
          : null,
    };
  } catch {
    return {
      lastSyncedAtIso: null,
      lastCloudUpdatedAtIso: null,
      lastSyncedVersion: null,
    };
  }
}

export function saveStoredSyncMeta(
  meta: StoredSyncMeta,
  storage?: Pick<Storage, 'setItem'> | null
): void {
  const target =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;
  if (!target) return;
  try {
    target.setItem(SYNC_META_STORAGE_KEY, JSON.stringify(meta));
  } catch {
    // Ignore restricted storage quota errors
  }
}

/**
 * Clears cached static liturgical JSON responses in Workbox runtime caches
 * so an installed PWA fetches any updated book/missal JSON files from the server.
 * Only clears when the device is online so offline data is never wiped.
 */
export async function clearRuntimeLiturgicalCaches(): Promise<boolean> {
  if (typeof window === 'undefined' || typeof caches === 'undefined') {
    return false;
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return false;
  }
  try {
    const keys = await caches.keys();
    const targets = keys.filter(isRuntimeLiturgicalCacheName);
    await Promise.all(targets.map((cacheName) => caches.delete(cacheName)));
    return true;
  } catch {
    return false;
  }
}

/**
 * Checks registered PWA Service Workers for a newer application build.
 * Returns true if a new waiting Service Worker is ready to activate.
 */
export async function checkPwaServiceWorkerUpdate(): Promise<boolean> {
  if (
    typeof navigator === 'undefined' ||
    !('serviceWorker' in navigator) ||
    navigator.onLine === false
  ) {
    return false;
  }
  try {
    const registrations = await navigator.serviceWorker.getRegistrations();
    let updateReady = false;
    for (const reg of registrations) {
      try {
        await reg.update();
      } catch {
        // Ignore transient SW update errors in preview sandboxes
      }
      if (reg.waiting) {
        updateReady = true;
      }
    }
    return updateReady;
  } catch {
    return false;
  }
}

/**
 * Activates any waiting PWA Service Worker and reloads the window cleanly.
 */
export async function applyPendingPwaAppUpdate(): Promise<void> {
  if (typeof window === 'undefined') return;
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    try {
      const registrations = await navigator.serviceWorker.getRegistrations();
      for (const reg of registrations) {
        if (reg.waiting) {
          reg.waiting.postMessage({ type: 'SKIP_WAITING' });
        }
      }
    } catch {
      // Fall through to reload
    }
  }
  window.location.reload();
}
