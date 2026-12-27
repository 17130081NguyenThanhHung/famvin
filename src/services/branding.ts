/**
 * Centralized application branding configuration and legacy logo migration helpers.
 *
 * Ensures the Vincentian Cross logo (`/logo-sv.png`) is always used as the canonical
 * default across Header, Footer, Notifications, Admin Branding settings, and Firestore
 * defaults, while seamlessly migrating legacy default `/assets/aistudio/Logo_CM_081c2e08.png`
 * references without overriding custom Admin-configured logo URLs.
 */

export const DEFAULT_LOGO_URL = '/logo-sv.png';

export const LEGACY_DEFAULT_LOGO_URLS = [
  '/assets/aistudio/Logo_CM_081c2e08.png',
] as const;

export const BRANDING_STORAGE_KEY = 'vincentian_branding_settings_v1';

export interface BrandingSettings {
  logoUrl: string;
}

export const DEFAULT_BRANDING_SETTINGS: BrandingSettings = {
  logoUrl: DEFAULT_LOGO_URL,
};

const LEGACY_LOGO_FILENAME_RE = /(?:^|\/)Logo_CM_081c2e08\.png(?:[?#].*)?$/i;

/**
 * Returns true if the supplied URL points to the retired default CM logo asset.
 */
export function isLegacyDefaultLogoUrl(url?: string | null): boolean {
  if (typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (
    LEGACY_DEFAULT_LOGO_URLS.some(
      (legacy) => legacy.toLowerCase() === trimmed.toLowerCase()
    )
  ) {
    return true;
  }
  return LEGACY_LOGO_FILENAME_RE.test(trimmed);
}

/**
 * Normalizes a logo URL:
 * - Empty/missing values -> `DEFAULT_LOGO_URL` (`/logo-sv.png`)
 * - Legacy default `/assets/aistudio/Logo_CM_081c2e08.png` -> `DEFAULT_LOGO_URL` (`/logo-sv.png`)
 * - Any other custom URL configured by an Admin -> preserved intact (trimmed)
 */
export function normalizeBrandingLogoUrl(rawUrl?: string | null): string {
  if (typeof rawUrl !== 'string') return DEFAULT_LOGO_URL;
  const trimmed = rawUrl.trim();
  if (!trimmed || isLegacyDefaultLogoUrl(trimmed)) {
    return DEFAULT_LOGO_URL;
  }
  return trimmed;
}

/**
 * Sanitizes incoming branding settings from Firestore, IndexedDB, or localStorage.
 */
export function sanitizeBrandingSettings(raw: unknown): BrandingSettings {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...DEFAULT_BRANDING_SETTINGS };
  }
  const candidate = raw as { logoUrl?: unknown };
  const logoUrl = normalizeBrandingLogoUrl(
    typeof candidate.logoUrl === 'string' ? candidate.logoUrl : undefined
  );
  return { logoUrl };
}

/**
 * Returns a fresh copy of the default branding settings (`/logo-sv.png`).
 */
export function resetBrandingSettings(): BrandingSettings {
  return { ...DEFAULT_BRANDING_SETTINGS };
}

/**
 * Checks whether branding currently uses a custom logo URL distinct from `/logo-sv.png`.
 */
export function isCustomBrandingLogo(branding?: Partial<BrandingSettings> | null): boolean {
  const normalized = normalizeBrandingLogoUrl(branding?.logoUrl);
  return normalized !== DEFAULT_LOGO_URL;
}

/**
 * Loads cached branding settings from localStorage and auto-migrates legacy logo URLs.
 */
export function loadStoredBrandingSettings(
  storage?: Pick<Storage, 'getItem' | 'setItem'> | null
): BrandingSettings {
  const target =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;
  if (!target) return { ...DEFAULT_BRANDING_SETTINGS };

  try {
    const raw = target.getItem(BRANDING_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_BRANDING_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<BrandingSettings> | null;
    const sanitized = sanitizeBrandingSettings(parsed);
    if (!parsed || parsed.logoUrl !== sanitized.logoUrl) {
      target.setItem(BRANDING_STORAGE_KEY, JSON.stringify(sanitized));
    }
    return sanitized;
  } catch {
    return { ...DEFAULT_BRANDING_SETTINGS };
  }
}

/**
 * Persists normalized branding settings to localStorage safely.
 */
export function saveStoredBrandingSettings(
  branding: Partial<BrandingSettings> | null | undefined,
  storage?: Pick<Storage, 'setItem'> | null
): BrandingSettings {
  const sanitized = sanitizeBrandingSettings(branding);
  const target =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;
  if (!target) return sanitized;
  try {
    target.setItem(BRANDING_STORAGE_KEY, JSON.stringify(sanitized));
  } catch {
    // Ignore private mode / quota errors
  }
  return sanitized;
}

/**
 * Scans localStorage branding/settings entries for legacy `Logo_CM_081c2e08.png` values
 * and migrates them in-place to `/logo-sv.png` without altering custom Admin logos or
 * unrelated user preferences.
 */
export function migrateLegacyLogoInStorage(storage?: Storage | null): number {
  const target =
    storage !== undefined
      ? storage
      : typeof window !== 'undefined'
        ? window.localStorage
        : null;
  if (!target) return 0;

  let migratedCount = 0;
  try {
    for (let i = 0; i < target.length; i += 1) {
      const key = target.key(i);
      if (!key) continue;
      if (!/branding|logo|settings/i.test(key)) continue;
      const raw = target.getItem(key);
      if (!raw || !/Logo_CM_081c2e08\.png/i.test(raw)) continue;

      try {
        const parsed = JSON.parse(raw) as unknown;
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          const rec = parsed as Record<string, unknown>;
          let changed = false;
          if (typeof rec.logoUrl === 'string' && isLegacyDefaultLogoUrl(rec.logoUrl)) {
            rec.logoUrl = DEFAULT_LOGO_URL;
            changed = true;
          }
          if (
            rec.branding &&
            typeof rec.branding === 'object' &&
            !Array.isArray(rec.branding)
          ) {
            const nested = rec.branding as Record<string, unknown>;
            if (typeof nested.logoUrl === 'string' && isLegacyDefaultLogoUrl(nested.logoUrl)) {
              nested.logoUrl = DEFAULT_LOGO_URL;
              changed = true;
            }
          }
          if (changed) {
            target.setItem(key, JSON.stringify(rec));
            migratedCount += 1;
          }
        } else if (typeof parsed === 'string' && isLegacyDefaultLogoUrl(parsed)) {
          target.setItem(key, JSON.stringify(DEFAULT_LOGO_URL));
          migratedCount += 1;
        }
      } catch {
        if (isLegacyDefaultLogoUrl(raw)) {
          target.setItem(key, DEFAULT_LOGO_URL);
          migratedCount += 1;
        }
      }
    }
  } catch {
    // Ignore storage access errors in restricted environments
  }

  return migratedCount;
}
