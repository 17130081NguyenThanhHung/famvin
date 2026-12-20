import type { FirestoreSettings } from 'firebase/firestore';

export const FIRESTORE_LONG_POLLING_TIMEOUT_SECONDS = 20;
export const FIRESTORE_SHARD_FETCH_CONCURRENCY = 4;

/**
 * Builds browser-safe Firestore initialization settings that prevent 10-second
 * WebChannel streaming stalls behind proxies, corporate firewalls, mobile NATs,
 * and preview iframes.
 *
 * Note: `experimentalForceLongPolling` is only valid in browser runtimes (not Node.js).
 */
export function buildFirestoreInitSettings(isBrowserRuntime: boolean): FirestoreSettings {
  if (!isBrowserRuntime) {
    return {};
  }
  return {
    experimentalForceLongPolling: true,
    experimentalLongPollingOptions: {
      timeoutSeconds: FIRESTORE_LONG_POLLING_TIMEOUT_SECONDS,
    },
  };
}

/**
 * Detects whether a Firestore error represents an offline, network-unavailable,
 * or request-timeout condition so the app can seamlessly rely on its local IndexedDB
 * cache without surfacing spurious runtime errors or firing follow-up telemetry writes.
 */
export function isFirestoreOfflineOrUnavailableError(error: unknown): boolean {
  if (!error) return false;
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code ?? '').toLowerCase()
      : '';
  const name =
    typeof error === 'object' && error !== null && 'name' in error
      ? String((error as { name?: unknown }).name ?? '')
      : '';
  const message = error instanceof Error ? error.message : String(error);

  return (
    code === 'unavailable' ||
    code === 'deadline-exceeded' ||
    name === 'PublishTimeoutError' ||
    /client is offline|could not reach cloud firestore|backend didn't respond|unavailable|deadline-exceeded|network|failed to fetch|timeout|timed out|quá thời gian/i.test(
      message
    )
  );
}

/**
 * Decides whether initial background visitor/presence telemetry should fire
 * after the boot CMS sync probe. Only fires when Firestore actually responded.
 */
export function shouldStartCloudTelemetryAfterBoot(
  bootStatus: 'ok' | 'not_modified' | 'empty' | 'offline' | 'error'
): boolean {
  return bootStatus === 'ok' || bootStatus === 'not_modified' || bootStatus === 'empty';
}

/**
 * Executes async tasks with a strict upper bound on in-flight concurrency while
 * preserving original item ordering in the returned results array.
 */
export async function runWithConcurrencyLimit<T, R>(
  items: readonly T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  if (items.length === 0) return [];
  const limit = Math.max(1, Math.min(items.length, Math.floor(concurrency) || 1));
  const results = new Array<R>(items.length);
  let nextIndex = 0;

  const runners = Array.from({ length: limit }, async () => {
    while (nextIndex < items.length) {
      const current = nextIndex;
      nextIndex += 1;
      results[current] = await worker(items[current], current);
    }
  });

  await Promise.all(runners);
  return results;
}
