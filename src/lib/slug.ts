import type { SaintProfile, VincentianPrayerItem } from '../types/heritage';

const KNOWN_SLUG_LANGS = ['vi', 'en', 'fr', 'es', 'it', 'la'] as const;

/**
 * Converts a Vietnamese (or international Latin-script) title into a clean,
 * URL-safe lowercase ASCII kebab-case slug.
 *
 * Examples:
 * - "Thánh Vinh Sơn Phaolô" -> "thanh-vinh-son-phaolo"
 * - "Tuần Cửu Nhật Ảnh Phép Lạ" -> "tuan-cuu-nhat-anh-phep-la"
 * - "Chân phước Ján Havlík" -> "chan-phuoc-jan-havlik"
 */
export function toSlug(input: string): string {
  if (!input) return '';
  return input
    .trim()
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-');
}

function normalizeLangCode(lang?: string | null): string {
  const cleaned = (lang ?? 'vi').trim().toLowerCase();
  return cleaned || 'vi';
}

const SAINT_HONORIFIC_RE =
  /^(?:saint|st|sainte|ste|san|santa|santo|sanctus|sancta|blessed|bl|bienheureux|bienheureuse|beato|beata|beatus|venerable|venerabilis|servant-of-god|serviteur-de-dieu|siervo-de-dios|servo-di-dio|servus-dei|thanh-nu|thanh|chan-phuoc|dang-dang-kinh|toi-to-chua)-+/;

function stripSaintHonorificSlug(slug: string): string {
  return slug.replace(SAINT_HONORIFIC_RE, '').trim();
}

function buildLocalizedSaintSlugFromEnglish(
  saint: SaintProfile,
  lang: string
): string {
  const enFull = saint.translations?.en?.fullName?.trim();
  const baseSlug = toSlug(enFull || saint.slug || saint.id);
  const coreName = stripSaintHonorificSlug(baseSlug);
  if (!coreName) return baseSlug;

  if (lang === 'fr') {
    if (saint.canonizationRank === 'SAINT') return `saint-${coreName}`;
    if (saint.canonizationRank === 'BLESSED') return `bienheureux-${coreName}`;
    if (saint.canonizationRank === 'VENERABLE') return `venerable-${coreName}`;
    return `serviteur-de-dieu-${coreName}`;
  }
  if (lang === 'es') {
    if (saint.canonizationRank === 'SAINT') return `san-${coreName}`;
    if (saint.canonizationRank === 'BLESSED') return `beato-${coreName}`;
    if (saint.canonizationRank === 'VENERABLE') return `venerable-${coreName}`;
    return `siervo-de-dios-${coreName}`;
  }
  if (lang === 'it') {
    if (saint.canonizationRank === 'SAINT') return `san-${coreName}`;
    if (saint.canonizationRank === 'BLESSED') return `beato-${coreName}`;
    if (saint.canonizationRank === 'VENERABLE') return `venerabile-${coreName}`;
    return `servo-di-dio-${coreName}`;
  }
  if (lang === 'la') {
    if (saint.canonizationRank === 'SAINT') return `sanctus-${coreName}`;
    if (saint.canonizationRank === 'BLESSED') return `beatus-${coreName}`;
    if (saint.canonizationRank === 'VENERABLE') return `venerabilis-${coreName}`;
    return `servus-dei-${coreName}`;
  }

  return baseSlug;
}

/**
 * Computes the canonical localized URL slug for a SaintProfile:
 * - `vi` (default): `thanh-vinh-son-phaolo`
 * - `en`: `st-vincent-de-paul` (prefers canonical English seed slug, then English fullName)
 * - `fr`: `saint-vincent-de-paul` (uses `translations.fr.fullName` if present, otherwise natural French form)
 * - `es` / `it` / `la`: uses language translation if present, otherwise localized title form
 */
export function getSaintRouteSlug(
  saint: SaintProfile,
  lang: string | null = 'vi'
): string {
  const normLang = normalizeLangCode(lang);

  // 1. Explicit per-language slug override
  const explicit = saint.slugsByLang?.[normLang]?.trim();
  if (explicit) {
    const slug = toSlug(explicit);
    if (slug) return slug;
  }

  // 2. Vietnamese canonical slug
  if (normLang === 'vi') {
    const viName = saint.translations?.vi?.fullName?.trim();
    if (viName) {
      const slug = toSlug(viName);
      if (slug) return slug;
    }
    const enName = saint.translations?.en?.fullName?.trim();
    if (enName) {
      const slug = toSlug(enName);
      if (slug) return slug;
    }
    return toSlug(saint.slug || saint.id);
  }

  // 3. English canonical slug (uses seed slug like "st-vincent-de-paul" when available)
  if (normLang === 'en') {
    const seedSlug = toSlug(saint.slug || '');
    if (seedSlug) return seedSlug;
    const enName = saint.translations?.en?.fullName?.trim();
    if (enName) {
      const slug = toSlug(enName);
      if (slug) return slug;
    }
    return toSlug(saint.id);
  }

  // 4. Direct localized translation fullName (fr, es, it, la, custom CMS languages)
  const localizedName = saint.translations?.[normLang]?.fullName?.trim();
  if (localizedName) {
    const slug = toSlug(localizedName);
    if (slug) return slug;
  }

  // 5. Natural localized derivation for fr/es/it/la when translation is absent
  if (normLang === 'fr' || normLang === 'es' || normLang === 'it' || normLang === 'la') {
    return buildLocalizedSaintSlugFromEnglish(saint, normLang);
  }

  // 6. Fallback to English seed slug / English name for other languages
  const fallbackSeed = toSlug(saint.slug || '');
  if (fallbackSeed) return fallbackSeed;
  const enName = saint.translations?.en?.fullName?.trim();
  if (enName) {
    const slug = toSlug(enName);
    if (slug) return slug;
  }
  return toSlug(saint.id);
}

/**
 * Resolves a saint from ANY localized URL slug (Vietnamese, English, French,
 * Spanish, Italian, Latin, custom `slugsByLang`, seed slug, or id).
 */
export function findSaintBySlug(
  saints: readonly SaintProfile[],
  rawSlug: string | null | undefined
): SaintProfile | undefined {
  const normalized = toSlug(decodeSafe(rawSlug ?? ''));
  if (!normalized) return undefined;

  // 1. Exact canonical slug across built-in languages + explicit slugsByLang
  for (const saint of saints) {
    if (
      toSlug(saint.slug) === normalized ||
      toSlug(saint.id) === normalized
    ) {
      return saint;
    }
    if (saint.slugsByLang) {
      for (const s of Object.values(saint.slugsByLang)) {
        if (toSlug(s) === normalized) return saint;
      }
    }
    for (const code of KNOWN_SLUG_LANGS) {
      if (getSaintRouteSlug(saint, code) === normalized) {
        return saint;
      }
    }
  }

  // 2. Any localized translation fullName slug (including custom CMS languages)
  const byAnyLang = saints.find((s) =>
    Object.values(s.translations ?? {}).some(
      (tr) => toSlug(tr?.fullName ?? '') === normalized
    )
  );
  if (byAnyLang) return byAnyLang;

  // 3. Honorific-stripped core name match (e.g. "saint-vincent-de-paul" <-> "st-vincent-de-paul")
  const strippedTarget = stripSaintHonorificSlug(normalized);
  if (strippedTarget) {
    const byCore = saints.find((s) => {
      const seedCore = stripSaintHonorificSlug(toSlug(s.slug));
      if (seedCore && seedCore === strippedTarget) return true;
      return Object.values(s.translations ?? {}).some((tr) => {
        const core = stripSaintHonorificSlug(toSlug(tr?.fullName ?? ''));
        return Boolean(core) && core === strippedTarget;
      });
    });
    if (byCore) return byCore;
  }

  // 4. Compact fallback ignoring hyphen boundaries (e.g. "phao-lo" vs "phaolo")
  const compact = normalized.replace(/-/g, '');
  return saints.find(
    (s) =>
      getSaintRouteSlug(s, 'vi').replace(/-/g, '') === compact ||
      getSaintRouteSlug(s, 'en').replace(/-/g, '') === compact ||
      toSlug(s.slug).replace(/-/g, '') === compact
  );
}

/**
 * Computes the canonical localized URL slug for a VincentianPrayerItem:
 * - Uses explicit `slugsByLang[lang]` if configured
 * - Uses `translations[lang].title` slug when available
 * - For non-Vietnamese languages without a dedicated translation, prefers English title / seed slug
 */
export function getPrayerRouteSlug(
  prayer: VincentianPrayerItem,
  lang: string | null = 'vi'
): string {
  const normLang = normalizeLangCode(lang);

  const explicit = prayer.slugsByLang?.[normLang]?.trim();
  if (explicit) {
    const slug = toSlug(explicit);
    if (slug) return slug;
  }

  const directTitle = prayer.translations?.[normLang]?.title?.trim();
  if (directTitle) {
    const slug = toSlug(directTitle);
    if (slug) return slug;
  }

  if (normLang !== 'vi') {
    const enTitle = prayer.translations?.en?.title?.trim();
    if (enTitle) {
      const slug = toSlug(enTitle);
      if (slug) return slug;
    }
    const seedSlug = toSlug(prayer.slug || '');
    if (seedSlug) return seedSlug;
  }

  const viTitle = prayer.translations?.vi?.title?.trim();
  if (viTitle) {
    const slug = toSlug(viTitle);
    if (slug) return slug;
  }
  return toSlug(prayer.slug || prayer.id);
}

/**
 * Resolves a prayer from ANY localized URL slug (Vietnamese, English, French,
 * Spanish, Italian, Latin, custom `slugsByLang`, legacy seed slug, or id).
 */
export function findPrayerBySlug(
  prayers: readonly VincentianPrayerItem[],
  rawSlug: string | null | undefined
): VincentianPrayerItem | undefined {
  const normalized = toSlug(decodeSafe(rawSlug ?? ''));
  if (!normalized) return undefined;

  for (const prayer of prayers) {
    if (
      toSlug(prayer.slug) === normalized ||
      toSlug(prayer.id) === normalized
    ) {
      return prayer;
    }
    if (prayer.slugsByLang) {
      for (const s of Object.values(prayer.slugsByLang)) {
        if (toSlug(s) === normalized) return prayer;
      }
    }
    for (const code of KNOWN_SLUG_LANGS) {
      if (getPrayerRouteSlug(prayer, code) === normalized) {
        return prayer;
      }
    }
  }

  const byAnyLang = prayers.find((p) =>
    Object.values(p.translations ?? {}).some(
      (tr) => toSlug(tr?.title ?? '') === normalized
    )
  );
  if (byAnyLang) return byAnyLang;

  const compact = normalized.replace(/-/g, '');
  return prayers.find(
    (p) =>
      getPrayerRouteSlug(p, 'vi').replace(/-/g, '') === compact ||
      getPrayerRouteSlug(p, 'en').replace(/-/g, '') === compact ||
      toSlug(p.slug).replace(/-/g, '') === compact
  );
}

function decodeSafe(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}
