/**
 * Recursively removes `undefined` properties and array entries so objects
 * strictly satisfy Cloud Firestore's document serialization rules
 * (Firestore rejects any `undefined` field value inside `setDoc`/`updateDoc`).
 */
export function sanitizeForFirestore<T>(value: T): T {
  if (value === null || value === undefined) {
    return value;
  }

  if (typeof value === 'number') {
    return (Number.isFinite(value) ? value : 0) as unknown as T;
  }

  if (typeof value !== 'object') {
    return value;
  }

  if (value instanceof Date) {
    return value;
  }

  if (Array.isArray(value)) {
    const cleaned: unknown[] = [];
    for (const item of value) {
      if (item === undefined) continue;
      cleaned.push(sanitizeForFirestore(item));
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
    if (entry === undefined) continue;
    result[key] = sanitizeForFirestore(entry);
  }
  return result as T;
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
