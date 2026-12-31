/**
 * Pure Static JSON Public Data Sync Service — zero cloud database SDK imports.
 *
 * Public visitors check `/data/version.json?t=<now>` with `cache: 'no-store'` and an
 * 8-second AbortController timeout. When a newer static version or timestamp is found,
 * the app prefetches the updated `/data/.../*.json` files and persists them locally in
 * IndexedDB & localStorage so reading remains instant and 100% offline-resilient.
 */

export const STATIC_VERSION_MANIFEST_PATH = '/data/version.json';
export const STATIC_VERSION_STORAGE_KEY = 'vincentian_static_data_version_v1';
export const DEFAULT_STATIC_SYNC_TIMEOUT_MS = 8_000;

export interface StaticDataVersionManifest {
  version: string;
  updatedAt: string;
  files: {
    massReadings?: Record<string, string>;
    liturgyHours?: Record<string, string>;
    globalPresence?: string;
  };
}

export interface StoredStaticVersionMeta {
  version: string | null;
  updatedAt: string | null;
  syncedAtIso: string | null;
}

export type StaticManifestFetchResult =
  | { status: 'ok'; manifest: StaticDataVersionManifest }
  | { status: 'offline' }
  | { status: 'error'; errorMessage: string };

/**
 * Appends a cache-busting `?t=<nowMs>` (or `&t=<nowMs>` when a query string already exists)
 * to bypass stale browser HTTP and Service Worker caches.
 */
export function buildCacheBustedUrl(path: string, nowMs: number = Date.now()): string {
  const separator = path.includes('?') ? '&' : '?';
  return `${path}${separator}t=${nowMs}`;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isBrowserOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

function isAbortError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const name = (err as { name?: unknown }).name;
  return name === 'AbortError';
}

/**
 * Fetches JSON with an AbortController timeout (default 8s), `cache: 'no-store'`,
 * and `Cache-Control: no-cache`. Throws a clean Error on non-OK HTTP status, HTML
 * fallback responses, timeout, or malformed JSON.
 */
export async function fetchJsonWithTimeout<T>(
  url: string,
  options?: { timeoutMs?: number; fetchImpl?: typeof fetch }
): Promise<T> {
  const timeoutMs =
    typeof options?.timeoutMs === 'number' && options.timeoutMs > 0
      ? options.timeoutMs
      : DEFAULT_STATIC_SYNC_TIMEOUT_MS;
  const fetchFn = options?.fetchImpl ?? globalThis.fetch;
  if (typeof fetchFn !== 'function') {
    throw new Error('Fetch API is not available in this environment.');
  }

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);

  try {
    const res = await fetchFn(url, {
      cache: 'no-store',
      headers: { 'Cache-Control': 'no-cache' },
      signal: controller.signal,
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status} while loading static data.`);
    }

    const contentType = res.headers?.get?.('content-type') ?? '';
    if (contentType && /text\/html/i.test(contentType)) {
      throw new Error('Received unexpected HTML response instead of JSON.');
    }

    let parsed: unknown;
    try {
      parsed = await res.json();
    } catch {
      throw new Error('Invalid JSON payload received from static data endpoint.');
    }

    return parsed as T;
  } catch (err) {
    if (timedOut || isAbortError(err)) {
      const timeoutErr = new Error('Timed out while checking for updated data.');
      timeoutErr.name = 'AbortError';
      throw timeoutErr;
    }
    throw err instanceof Error ? err : new Error(String(err));
  } finally {
    clearTimeout(timer);
  }
}

function isValidStaticVersionManifest(raw: unknown): raw is StaticDataVersionManifest {
  if (!isPlainRecord(raw)) return false;
  if (typeof raw.version !== 'string' || !raw.version.trim()) return false;
  if (typeof raw.updatedAt !== 'string' || !raw.updatedAt.trim()) return false;
  if (!isPlainRecord(raw.files)) return false;
  return true;
}

/**
 * Fetches and validates `/data/version.json?t=<now>` with `cache: 'no-store'` and an 8s timeout.
 * Returns `{ status: 'offline' }` when offline, `{ status: 'ok', manifest }` on success,
 * or `{ status: 'error', errorMessage }` with a clean user-friendly error message.
 */
export async function fetchStaticVersionManifest(options?: {
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}): Promise<StaticManifestFetchResult> {
  if (isBrowserOffline()) {
    return { status: 'offline' };
  }

  try {
    const url = buildCacheBustedUrl(STATIC_VERSION_MANIFEST_PATH);
    const raw = await fetchJsonWithTimeout<unknown>(url, options);
    if (!isValidStaticVersionManifest(raw)) {
      return {
        status: 'error',
        errorMessage: 'Static version manifest is missing required fields.',
      };
    }

    return {
      status: 'ok',
      manifest: {
        version: raw.version.trim(),
        updatedAt: raw.updatedAt.trim(),
        files: raw.files,
      },
    };
  } catch (err) {
    if (isBrowserOffline()) {
      return { status: 'offline' };
    }
    if (isAbortError(err)) {
      return {
        status: 'error',
        errorMessage: 'Request timed out while checking for updated data.',
      };
    }
    const rawMsg = err instanceof Error ? err.message : 'Unable to reach static data server.';
    return {
      status: 'error',
      errorMessage: rawMsg || 'Unable to reach static data server.',
    };
  }
}

/**
 * Compares the locally stored static version metadata against the remote `/data/version.json`.
 */
export function compareStaticVersionManifest(
  stored: StoredStaticVersionMeta | null,
  remote: StaticDataVersionManifest
): { hasUpdate: boolean; isInitial: boolean } {
  const isInitial = !stored?.version;
  const hasUpdate =
    isInitial ||
    stored.version !== remote.version ||
    (Boolean(remote.updatedAt) && stored.updatedAt !== remote.updatedAt);

  return { hasUpdate, isInitial };
}

const EMPTY_STORED_STATIC_META: StoredStaticVersionMeta = {
  version: null,
  updatedAt: null,
  syncedAtIso: null,
};

export function loadStoredStaticVersionMeta(
  storage?: Pick<Storage, 'getItem'> | null
): StoredStaticVersionMeta {
  const target =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;
  if (!target) return { ...EMPTY_STORED_STATIC_META };

  try {
    const raw = target.getItem(STATIC_VERSION_STORAGE_KEY);
    if (!raw) return { ...EMPTY_STORED_STATIC_META };
    const parsed = JSON.parse(raw) as Partial<StoredStaticVersionMeta>;
    return {
      version: typeof parsed.version === 'string' && parsed.version.trim() ? parsed.version.trim() : null,
      updatedAt:
        typeof parsed.updatedAt === 'string' && parsed.updatedAt.trim() ? parsed.updatedAt.trim() : null,
      syncedAtIso:
        typeof parsed.syncedAtIso === 'string' && parsed.syncedAtIso.trim()
          ? parsed.syncedAtIso.trim()
          : null,
    };
  } catch {
    return { ...EMPTY_STORED_STATIC_META };
  }
}

export function saveStoredStaticVersionMeta(
  meta: StoredStaticVersionMeta,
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
    target.setItem(STATIC_VERSION_STORAGE_KEY, JSON.stringify(meta));
  } catch {
    // Ignore storage quota or private-mode errors cleanly
  }
}

/**
 * Returns a deduplicated list of `/data/...` static JSON URLs to prefetch for the active
 * language, always including Vietnamese (`vi`), English (`en`), and `globalPresence`.
 */
export function collectStaticFilesToPrefetch(
  manifest: StaticDataVersionManifest,
  languageCode: string
): string[] {
  const normalizedLang = (languageCode || 'vi').trim().toLowerCase();
  const langs = Array.from(new Set([normalizedLang, 'vi', 'en'].filter(Boolean)));
  const urls: string[] = [];

  const pushIfValid = (candidate: unknown) => {
    if (typeof candidate !== 'string') return;
    const trimmed = candidate.trim();
    if (trimmed.startsWith('/data/')) {
      urls.push(trimmed);
    }
  };

  for (const lang of langs) {
    pushIfValid(manifest.files?.massReadings?.[lang]);
    pushIfValid(manifest.files?.liturgyHours?.[lang]);
  }
  pushIfValid(manifest.files?.globalPresence);

  return Array.from(new Set(urls));
}

/**
 * Prefetches the relevant static JSON files with cache-busting `?t=`, `cache: 'no-store'`,
 * and an 8-second timeout per request. Tolerates partial optional file failures cleanly.
 */
export async function prefetchStaticJsonBundle(
  manifest: StaticDataVersionManifest,
  languageCode: string,
  options?: { timeoutMs?: number; fetchImpl?: typeof fetch }
): Promise<{
  payloads: Record<string, unknown>;
  fetchedCount: number;
  failedPaths: string[];
}> {
  const paths = collectStaticFilesToPrefetch(manifest, languageCode);
  const payloads: Record<string, unknown> = {};
  const failedPaths: string[] = [];
  let fetchedCount = 0;

  await Promise.all(
    paths.map(async (filePath) => {
      try {
        const data = await fetchJsonWithTimeout<unknown>(buildCacheBustedUrl(filePath), options);
        payloads[filePath] = data;
        fetchedCount += 1;
      } catch {
        failedPaths.push(filePath);
      }
    })
  );

  return { payloads, fetchedCount, failedPaths };
}
