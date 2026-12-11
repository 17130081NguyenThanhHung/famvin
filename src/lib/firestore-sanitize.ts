export interface CleanForFirestoreOptions {
  /**
   * When true, replaces `undefined` values in plain objects with `null` instead of omitting the key.
   * Default: `false` (omits `undefined` keys so Firestore security rules `hasOnly` checks stay valid).
   */
  undefinedAsNull?: boolean;
}

/**
 * Recursively cleans any object/array for Cloud Firestore writes:
 * - Removes (or converts to `null` when configured) all `undefined` object fields
 * - Removes `undefined` entries in arrays (or converts to `null` when configured)
 * - Normalizes `NaN` / `Infinity` numbers to `0`
 * - Drops functions and symbols
 * - Preserves `Date` instances and Firestore `FieldValue` sentinels (e.g. `serverTimestamp()`)
 */
export function cleanForFirestore<T>(value: T, options?: CleanForFirestoreOptions): T {
  const undefinedAsNull = options?.undefinedAsNull === true;

  if (value === undefined) {
    return (undefinedAsNull ? null : undefined) as unknown as T;
  }

  if (value === null) {
    return value;
  }

  if (typeof value === 'number') {
    return (Number.isFinite(value) ? value : 0) as unknown as T;
  }

  if (typeof value === 'function' || typeof value === 'symbol') {
    return (undefinedAsNull ? null : undefined) as unknown as T;
  }

  if (typeof value !== 'object') {
    return value;
  }

  if (value instanceof Date) {
    return (Number.isFinite(value.getTime()) ? value : null) as unknown as T;
  }

  if (Array.isArray(value)) {
    const cleaned: unknown[] = [];
    for (const item of value) {
      if (item === undefined || typeof item === 'function' || typeof item === 'symbol') {
        if (undefinedAsNull) cleaned.push(null);
        continue;
      }
      const normalizedItem = cleanForFirestore(item, options);
      if (normalizedItem === undefined) {
        if (undefinedAsNull) cleaned.push(null);
        continue;
      }
      cleaned.push(normalizedItem);
    }
    return cleaned as unknown as T;
  }

  // Preserve non-plain objects (e.g., Firestore FieldValue sentinels like serverTimestamp())
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) {
    return value;
  }

  const result: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    if (entry === undefined || typeof entry === 'function' || typeof entry === 'symbol') {
      if (undefinedAsNull) {
        result[key] = null;
      }
      continue;
    }
    const normalizedEntry = cleanForFirestore(entry, options);
    if (normalizedEntry === undefined) {
      if (undefinedAsNull) {
        result[key] = null;
      }
      continue;
    }
    result[key] = normalizedEntry;
  }
  return result as T;
}

/**
 * Backward-compatible alias for `cleanForFirestore`.
 */
export function sanitizeForFirestore<T>(value: T): T {
  return cleanForFirestore(value);
}

/**
 * Recursively asserts whether any `undefined` values remain anywhere in a payload.
 */
export function containsUndefinedDeep(value: unknown): boolean {
  if (value === undefined) return true;
  if (value === null || typeof value !== 'object') return false;
  if (Array.isArray(value)) {
    return value.some((item) => containsUndefinedDeep(item));
  }
  const proto = Object.getPrototypeOf(value);
  if (proto !== Object.prototype && proto !== null) return false;
  return Object.values(value as Record<string, unknown>).some((v) => containsUndefinedDeep(v));
}

/**
 * Estimates UTF-8 byte size of a JSON-serializable Firestore document payload
 * (used to verify chunk sizes stay safely beneath Firestore's 1 MiB = 1,048,576 byte ceiling).
 */
export function estimateFirestoreDocumentBytes(value: unknown): number {
  try {
    const json = JSON.stringify(cleanForFirestore(value));
    if (!json) return 0;
    if (typeof TextEncoder !== 'undefined') {
      return new TextEncoder().encode(json).length;
    }
    return json.length * 2;
  } catch {
    return 0;
  }
}

export class PublishTimeoutError extends Error {
  readonly code = 'deadline-exceeded';
  constructor(message: string) {
    super(message);
    this.name = 'PublishTimeoutError';
  }
}

/**
 * Races an async operation against a strict timeout, always clearing the timer
 * when the underlying promise settles so no orphaned timers remain.
 */
export async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  timeoutMessage = 'Quá thời gian kết nối Firestore Cloud (15 giây). Vui lòng kiểm tra kết nối mạng và thử lại.'
): Promise<T> {
  const safeTimeout = Math.max(50, Math.floor(timeoutMs));
  let timerId: ReturnType<typeof setTimeout> | null = null;
  const timeoutPromise = new Promise<never>((_resolve, reject) => {
    timerId = setTimeout(() => {
      reject(new PublishTimeoutError(timeoutMessage));
    }, safeTimeout);
  });

  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timerId !== null) {
      clearTimeout(timerId);
    }
  }
}
