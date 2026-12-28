/**
 * Centralized application branding configuration, Homepage Hero Banner settings,
 * legacy logo migration, and client-side hero image compression helpers.
 *
 * Ensures:
 * - The Vincentian Cross logo (`/logo-sv.png`) remains the canonical default while
 *   migrating legacy `/assets/aistudio/Logo_CM_081c2e08.png` references safely.
 * - The Homepage Hero Banner (`heroImageUrl`, `heroQuote`, `showHeroOverlay`) defaults
 *   to `/images/vincentian_liturgy_hero_1795740437486.jpg`, `"Evangelizare pauperibus misit me"`,
 *   and `showHeroOverlay: true`, while sanitizing dangerous URL schemes and enforcing
 *   a strict `<= 300KB` ceiling for embedded `data:image/...` payloads (Firestore Spark safe).
 */

export const DEFAULT_LOGO_URL = '/logo-sv.png';

export const LEGACY_DEFAULT_LOGO_URLS = [
  '/assets/aistudio/Logo_CM_081c2e08.png',
] as const;

export const DEFAULT_HERO_IMAGE_URL = '/images/vincentian_liturgy_hero_1795740437486.jpg';

export const LEGACY_DEFAULT_HERO_IMAGE_URLS = [
  '/src/assets/images/vincentian_liturgy_hero_1795740437486.jpg',
] as const;

export const DEFAULT_HERO_QUOTE = 'Evangelizare pauperibus misit me';
export const DEFAULT_SHOW_HERO_OVERLAY = true;

export const MAX_HERO_IMAGE_WIDTH = 1200;
export const MAX_HERO_IMAGE_BYTES = 300 * 1024; // 300 KB strict ceiling for Firestore Spark free tier
export const MAX_HERO_QUOTE_LENGTH = 280;

export const BRANDING_STORAGE_KEY = 'vincentian_branding_settings_v1';

export const HERO_QUOTE_LOCALES = ['vi', 'en', 'fr', 'es', 'it'] as const;
export type HeroQuoteLocale = (typeof HERO_QUOTE_LOCALES)[number];
export type HeroQuoteByLang = Partial<Record<HeroQuoteLocale, string>>;

export interface BrandingSettings {
  logoUrl: string;
  heroImageUrl: string;
  heroQuote: string;
  heroQuoteByLang?: HeroQuoteByLang;
  showHeroOverlay: boolean;
}

export const DEFAULT_BRANDING_SETTINGS: BrandingSettings = {
  logoUrl: DEFAULT_LOGO_URL,
  heroImageUrl: DEFAULT_HERO_IMAGE_URL,
  heroQuote: DEFAULT_HERO_QUOTE,
  showHeroOverlay: DEFAULT_SHOW_HERO_OVERLAY,
};

export interface HeroImageUrlValidationResult {
  valid: boolean;
  normalized: string;
  reason?: string;
}

export interface CompressedHeroImageResult {
  dataUrl: string;
  width: number;
  height: number;
  bytes: number;
  sizeKB: number;
  mimeType: string;
}

const LEGACY_LOGO_FILENAME_RE = /(?:^|\/)Logo_CM_081c2e08\.png(?:[?#].*)?$/i;
const LEGACY_HERO_ASSET_RE =
  /^\/src\/assets\/images\/vincentian_liturgy_hero_1795740437486\.jpg(?:[?#].*)?$/i;
const SAFE_DATA_IMAGE_RE =
  /^data:image\/(?:jpeg|jpg|png|webp|gif|avif);base64,[A-Za-z0-9+/=\s]+$/i;
const DANGEROUS_SCHEME_RE = /^(?:javascript|vbscript|file|blob):/i;
const CONTROL_CHAR_RE = /[\u0000-\u001F\u007F]/;

/**
 * Returns the UTF-8 byte length of a string (used to enforce Firestore & localStorage
 * limits on embedded `data:image/...` base64 strings).
 */
export function getDataUrlByteLength(value: string): number {
  if (!value) return 0;
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(value).length;
  }
  return value.length;
}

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
 * Validates and normalizes a Homepage Hero Banner image URL or compressed `data:image/...` string.
 *
 * - Empty/missing -> `DEFAULT_HERO_IMAGE_URL`
 * - Legacy dev Vite path `/src/assets/images/vincentian_liturgy_hero_1795740437486.jpg` -> `DEFAULT_HERO_IMAGE_URL`
 * - Other `/src/assets/images/...` -> `/images/...`
 * - Standard `https://...`, `http://...`, or root-relative `/...` paths -> allowed
 * - Raster `data:image/(jpeg|jpg|png|webp|gif|avif);base64,...` -> allowed strictly when `<= 300KB`
 * - Dangerous schemes (`javascript:`, `vbscript:`, `data:text/html`, `data:image/svg+xml`, etc.) -> rejected
 */
export function validateHeroImageUrl(
  rawUrl?: string | null
): HeroImageUrlValidationResult {
  if (typeof rawUrl !== 'string') {
    return { valid: true, normalized: DEFAULT_HERO_IMAGE_URL };
  }
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: true, normalized: DEFAULT_HERO_IMAGE_URL };
  }
  if (CONTROL_CHAR_RE.test(trimmed)) {
    return {
      valid: false,
      normalized: DEFAULT_HERO_IMAGE_URL,
      reason: 'Đường dẫn ảnh chứa ký tự không hợp lệ.',
    };
  }

  if (
    LEGACY_DEFAULT_HERO_IMAGE_URLS.some(
      (legacy) => legacy.toLowerCase() === trimmed.toLowerCase()
    ) ||
    LEGACY_HERO_ASSET_RE.test(trimmed)
  ) {
    return { valid: true, normalized: DEFAULT_HERO_IMAGE_URL };
  }

  if (trimmed.startsWith('/src/assets/images/')) {
    return {
      valid: true,
      normalized: `/images/${trimmed.slice('/src/assets/images/'.length)}`,
    };
  }

  // Strip whitespace inside protocol prefix to prevent obfuscated scheme bypasses
  const schemeProbe = trimmed.replace(/\s+/g, '');
  if (DANGEROUS_SCHEME_RE.test(schemeProbe)) {
    return {
      valid: false,
      normalized: DEFAULT_HERO_IMAGE_URL,
      reason: 'Đường dẫn không an toàn (chặn javascript:, vbscript: và các scheme nguy hiểm).',
    };
  }

  if (/^data:/i.test(schemeProbe)) {
    if (!SAFE_DATA_IMAGE_RE.test(trimmed)) {
      return {
        valid: false,
        normalized: DEFAULT_HERO_IMAGE_URL,
        reason:
          'Chỉ hỗ trợ ảnh base64 an toàn (JPEG, PNG, WebP, GIF, AVIF). Đã chặn định dạng không an toàn như data:text/html hoặc SVG.',
      };
    }
    const bytes = getDataUrlByteLength(trimmed);
    if (bytes > MAX_HERO_IMAGE_BYTES) {
      const sizeKB = Math.round(bytes / 1024);
      return {
        valid: false,
        normalized: DEFAULT_HERO_IMAGE_URL,
        reason: `Ảnh nhúng (${sizeKB} KB) vượt quá giới hạn an toàn 300 KB cho Firestore. Hãy dùng nút "Tải ảnh từ máy" để hệ thống tự nén.`,
      };
    }
    return { valid: true, normalized: trimmed };
  }

  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return { valid: true, normalized: trimmed };
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return { valid: true, normalized: trimmed };
    }
    return {
      valid: false,
      normalized: DEFAULT_HERO_IMAGE_URL,
      reason: 'URL ảnh phải bắt đầu bằng https://, http://, đường dẫn nội bộ /... hoặc ảnh nén tải từ máy.',
    };
  } catch {
    return {
      valid: false,
      normalized: DEFAULT_HERO_IMAGE_URL,
      reason: 'Đường dẫn URL ảnh bìa không hợp lệ.',
    };
  }
}

/**
 * Normalizes a hero banner image URL, falling back to `DEFAULT_HERO_IMAGE_URL`
 * if empty, legacy dev path, unsafe scheme, or oversized embedded data URL.
 */
export function normalizeBrandingHeroImageUrl(rawUrl?: string | null): string {
  const result = validateHeroImageUrl(rawUrl);
  return result.valid ? result.normalized : DEFAULT_HERO_IMAGE_URL;
}

/**
 * Normalizes the homepage hero banner quote:
 * - Missing / non-string (e.g. legacy snapshots) -> `DEFAULT_HERO_QUOTE`
 * - Explicit empty string (`""` or whitespace) -> `""` (hides quote on homepage)
 * - Custom string -> collapsed single-line trimmed string (capped at 280 chars)
 */
export function normalizeBrandingHeroQuote(rawQuote?: unknown): string {
  if (typeof rawQuote !== 'string') {
    return DEFAULT_HERO_QUOTE;
  }
  return rawQuote
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .slice(0, MAX_HERO_QUOTE_LENGTH);
}

/**
 * Formats a hero quote for display on the Homepage Hero Banner:
 * - Empty -> returns `""` so the UI hides the quote line
 * - Already wrapped in quotation marks (`“...”`, `"..."`, `«...»`, `‘...’`, `'...'`) -> kept intact
 * - Otherwise -> wraps cleanly in `“...”`
 */
export function formatHeroQuoteDisplay(quote?: string | null): string {
  const trimmed = typeof quote === 'string' ? quote.trim() : '';
  if (!trimmed) return '';
  const hasOpeningAndClosingQuotes =
    (trimmed.startsWith('“') && trimmed.endsWith('”')) ||
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith('«') && trimmed.endsWith('»')) ||
    (trimmed.startsWith('‘') && trimmed.endsWith('’')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"));
  if (hasOpeningAndClosingQuotes && trimmed.length >= 2) {
    return trimmed;
  }
  return `“${trimmed}”`;
}

/**
 * Normalizes the optional 5-language hero quote map (`heroQuoteByLang`),
 * keeping only valid supported locale codes with non-empty sanitized strings.
 * Returns `undefined` when empty to keep default BrandingSettings objects backward-compatible.
 */
export function normalizeHeroQuoteByLang(raw?: unknown): HeroQuoteByLang | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return undefined;
  }
  const source = raw as Record<string, unknown>;
  const normalized: HeroQuoteByLang = {};
  for (const locale of HERO_QUOTE_LOCALES) {
    if (typeof source[locale] === 'string') {
      const cleaned = normalizeBrandingHeroQuote(source[locale]);
      if (cleaned) {
        normalized[locale] = cleaned;
      }
    }
  }
  return Object.keys(normalized).length > 0 ? normalized : undefined;
}

/**
 * Resolves the active Homepage Hero Banner quote for a given language code (`vi | en | fr | es | it`),
 * preferring `branding.heroQuoteByLang[lang]` when present and falling back to
 * `branding.heroQuote || DEFAULT_HERO_QUOTE` (`'Evangelizare pauperibus misit me'`).
 */
export function resolveHeroQuote(
  branding?: Partial<BrandingSettings> | null,
  lang: string = 'vi'
): string {
  const baseLang = (lang || 'vi').toLowerCase().split('-')[0] as HeroQuoteLocale;
  const localizedRaw =
    HERO_QUOTE_LOCALES.includes(baseLang) ? branding?.heroQuoteByLang?.[baseLang] : undefined;
  if (typeof localizedRaw === 'string') {
    const cleanedLocalized = normalizeBrandingHeroQuote(localizedRaw);
    if (cleanedLocalized) {
      return cleanedLocalized;
    }
  }
  const baseQuote =
    typeof branding?.heroQuote === 'string'
      ? normalizeBrandingHeroQuote(branding.heroQuote)
      : '';
  return baseQuote || DEFAULT_HERO_QUOTE;
}

/**
 * Normalizes the dark gradient overlay toggle flag (`true` by default).
 */
export function normalizeShowHeroOverlay(raw?: unknown): boolean {
  return typeof raw === 'boolean' ? raw : DEFAULT_SHOW_HERO_OVERLAY;
}

/**
 * Sanitizes incoming branding settings from Firestore, IndexedDB, or localStorage.
 */
export function sanitizeBrandingSettings(raw: unknown): BrandingSettings {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...DEFAULT_BRANDING_SETTINGS };
  }
  const candidate = raw as {
    logoUrl?: unknown;
    heroImageUrl?: unknown;
    heroQuote?: unknown;
    heroQuoteByLang?: unknown;
    showHeroOverlay?: unknown;
  };
  const logoUrl = normalizeBrandingLogoUrl(
    typeof candidate.logoUrl === 'string' ? candidate.logoUrl : undefined
  );
  const heroImageUrl = normalizeBrandingHeroImageUrl(
    typeof candidate.heroImageUrl === 'string' ? candidate.heroImageUrl : undefined
  );
  const heroQuote = normalizeBrandingHeroQuote(candidate.heroQuote);
  const heroQuoteByLang = normalizeHeroQuoteByLang(candidate.heroQuoteByLang);
  const showHeroOverlay = normalizeShowHeroOverlay(candidate.showHeroOverlay);
  const sanitized: BrandingSettings = {
    logoUrl,
    heroImageUrl,
    heroQuote,
    showHeroOverlay,
  };
  if (heroQuoteByLang) {
    sanitized.heroQuoteByLang = heroQuoteByLang;
  }
  return sanitized;
}

/**
 * Returns a fresh copy of all default branding settings (`/logo-sv.png` + default Hero Banner).
 */
export function resetBrandingSettings(): BrandingSettings {
  return { ...DEFAULT_BRANDING_SETTINGS };
}

/**
 * Resets only the brand logo URL back to `/logo-sv.png` while preserving Hero Banner customizations.
 */
export function resetLogoBrandingSettings(
  current?: Partial<BrandingSettings> | null
): BrandingSettings {
  const sanitized = sanitizeBrandingSettings(current);
  return {
    ...sanitized,
    logoUrl: DEFAULT_LOGO_URL,
  };
}

/**
 * Resets only the Homepage Hero Banner fields (`heroImageUrl`, `heroQuote`, `heroQuoteByLang`, `showHeroOverlay`)
 * back to defaults while preserving any custom `logoUrl`.
 */
export function resetHeroBannerSettings(
  current?: Partial<BrandingSettings> | null
): BrandingSettings {
  const sanitized = sanitizeBrandingSettings(current);
  return {
    logoUrl: sanitized.logoUrl,
    heroImageUrl: DEFAULT_HERO_IMAGE_URL,
    heroQuote: DEFAULT_HERO_QUOTE,
    showHeroOverlay: DEFAULT_SHOW_HERO_OVERLAY,
  };
}

/**
 * Checks whether branding currently uses a custom logo URL distinct from `/logo-sv.png`.
 */
export function isCustomBrandingLogo(branding?: Partial<BrandingSettings> | null): boolean {
  const normalized = normalizeBrandingLogoUrl(branding?.logoUrl);
  return normalized !== DEFAULT_LOGO_URL;
}

/**
 * Checks whether any Homepage Hero Banner setting differs from built-in defaults.
 */
export function isCustomHeroBanner(branding?: Partial<BrandingSettings> | null): boolean {
  const sanitized = sanitizeBrandingSettings(branding);
  return (
    sanitized.heroImageUrl !== DEFAULT_HERO_IMAGE_URL ||
    sanitized.heroQuote !== DEFAULT_HERO_QUOTE ||
    Boolean(sanitized.heroQuoteByLang && Object.keys(sanitized.heroQuoteByLang).length > 0) ||
    sanitized.showHeroOverlay !== DEFAULT_SHOW_HERO_OVERLAY
  );
}

/**
 * Pure aspect-ratio-preserving downscale calculator for Hero Banner images
 * (caps width to `maxWidth`, never upscales smaller images).
 */
export function computeHeroResizeDimensions(
  srcWidth: number,
  srcHeight: number,
  maxWidth: number = MAX_HERO_IMAGE_WIDTH
): { width: number; height: number } {
  const safeW = Math.max(1, Math.floor(srcWidth));
  const safeH = Math.max(1, Math.floor(srcHeight));
  const scale = safeW > maxWidth ? maxWidth / safeW : 1;
  return {
    width: Math.max(1, Math.round(safeW * scale)),
    height: Math.max(1, Math.round(safeH * scale)),
  };
}

/**
 * Browser `<canvas>` compressor for Homepage Hero Banner uploads:
 * - Automatically downscales width to `<= 1200px` preserving aspect ratio
 * - Iteratively compresses via WebP / JPEG at descending qualities (and steps down width
 *   if needed) until the base64 `data:image/...` payload is strictly `<= 300KB`
 * - Returns clear size metadata (`bytes`, `sizeKB`, `width`, `height`, `mimeType`), or rejects
 *   with a friendly error message if the image cannot be compressed under 300KB.
 */
export function compressHeroImageFile(
  file: File,
  options?: { maxWidth?: number; maxBytes?: number }
): Promise<CompressedHeroImageResult> {
  const maxWidth = options?.maxWidth ?? MAX_HERO_IMAGE_WIDTH;
  const maxBytes = options?.maxBytes ?? MAX_HERO_IMAGE_BYTES;

  if (!file || (file.type && !file.type.startsWith('image/'))) {
    return Promise.reject(
      new Error('Vui lòng chọn tệp hình ảnh hợp lệ (JPG, PNG, WebP...).')
    );
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh từ thiết bị.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Tệp không phải là hình ảnh hợp lệ hoặc bị hỏng.'));
      img.onload = () => {
        const baseDims = computeHeroResizeDimensions(img.width, img.height, maxWidth);

        const encodeAttempt = (w: number, h: number, mime: string, quality: number): string | null => {
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) return null;
          ctx.fillStyle = '#1c1917';
          ctx.fillRect(0, 0, w, h);
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, w, h);
          return canvas.toDataURL(mime, quality);
        };

        // Detect browser WebP support; try WebP first (best quality/size ratio), then JPEG
        const probeWebp = encodeAttempt(2, 2, 'image/webp', 0.8);
        const mimes: string[] =
          probeWebp && probeWebp.startsWith('data:image/webp')
            ? ['image/webp', 'image/jpeg']
            : ['image/jpeg'];

        const widthScales = [1, 0.85, 0.72, 0.6, 0.48];
        const qualities = [0.86, 0.78, 0.7, 0.62, 0.54, 0.46, 0.38, 0.3];

        let smallestBytes = Number.POSITIVE_INFINITY;

        for (const scale of widthScales) {
          const targetW = Math.max(Math.min(baseDims.width, 480), Math.round(baseDims.width * scale));
          const targetH = Math.max(1, Math.round((targetW / baseDims.width) * baseDims.height));

          for (const mime of mimes) {
            for (const q of qualities) {
              const candidate = encodeAttempt(targetW, targetH, mime, q);
              if (!candidate || !SAFE_DATA_IMAGE_RE.test(candidate)) continue;
              const bytes = getDataUrlByteLength(candidate);
              if (bytes < smallestBytes) {
                smallestBytes = bytes;
              }
              if (bytes <= maxBytes) {
                resolve({
                  dataUrl: candidate,
                  width: targetW,
                  height: targetH,
                  bytes,
                  sizeKB: Math.max(1, Math.round(bytes / 1024)),
                  mimeType: mime,
                });
                return;
              }
            }
          }
        }

        const smallestKB = Number.isFinite(smallestBytes)
          ? Math.round(smallestBytes / 1024)
          : Math.round(file.size / 1024);
        reject(
          new Error(
            `Không thể nén ảnh xuống dưới 300 KB (nhỏ nhất đạt ${smallestKB} KB). Vui lòng chọn ảnh nhẹ hơn hoặc dán URL ảnh trực tiếp.`
          )
        );
      };
      img.src = String(reader.result ?? '');
    };
    reader.readAsDataURL(file);
  });
}

/**
 * Loads cached branding settings from localStorage synchronously and auto-migrates
 * legacy logo or dev asset URLs.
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
    if (
      !parsed ||
      parsed.logoUrl !== sanitized.logoUrl ||
      parsed.heroImageUrl !== sanitized.heroImageUrl ||
      parsed.heroQuote !== sanitized.heroQuote ||
      parsed.showHeroOverlay !== sanitized.showHeroOverlay ||
      JSON.stringify(parsed.heroQuoteByLang ?? null) !==
        JSON.stringify(sanitized.heroQuoteByLang ?? null)
    ) {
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
