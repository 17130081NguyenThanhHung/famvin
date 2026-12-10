import type { SaintProfile, VincentianPrayerItem } from '../types/heritage';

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

/**
 * Computes the canonical readable Vietnamese URL slug for a SaintProfile.
 */
export function getSaintRouteSlug(saint: SaintProfile): string {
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

/**
 * Resolves a saint from a URL slug, matching canonical Vietnamese slug first,
 * then seed slug (`st-vincent-de-paul`), English name slug, or id.
 */
export function findSaintBySlug(
  saints: readonly SaintProfile[],
  rawSlug: string | null | undefined
): SaintProfile | undefined {
  const normalized = toSlug(decodeSafe(rawSlug ?? ''));
  if (!normalized) return undefined;

  // 1. Exact canonical Vietnamese slug
  const byViSlug = saints.find((s) => getSaintRouteSlug(s) === normalized);
  if (byViSlug) return byViSlug;

  // 2. Exact seed slug or id
  const bySeedSlug = saints.find(
    (s) => toSlug(s.slug) === normalized || toSlug(s.id) === normalized
  );
  if (bySeedSlug) return bySeedSlug;

  // 3. Any localized fullName slug
  const byAnyLang = saints.find((s) =>
    Object.values(s.translations ?? {}).some((tr) => toSlug(tr?.fullName ?? '') === normalized)
  );
  if (byAnyLang) return byAnyLang;

  // 4. Compact fallback ignoring hyphen boundaries (e.g. "phao-lo" vs "phaolo")
  const compact = normalized.replace(/-/g, '');
  return saints.find(
    (s) =>
      getSaintRouteSlug(s).replace(/-/g, '') === compact ||
      toSlug(s.slug).replace(/-/g, '') === compact
  );
}

/**
 * Computes the canonical readable Vietnamese URL slug for a VincentianPrayerItem.
 */
export function getPrayerRouteSlug(prayer: VincentianPrayerItem): string {
  const viTitle = prayer.translations?.vi?.title?.trim();
  if (viTitle) {
    const slug = toSlug(viTitle);
    if (slug) return slug;
  }
  const enTitle = prayer.translations?.en?.title?.trim();
  if (enTitle) {
    const slug = toSlug(enTitle);
    if (slug) return slug;
  }
  return toSlug(prayer.slug || prayer.id);
}

/**
 * Resolves a prayer from a URL slug, matching canonical Vietnamese slug,
 * legacy seed slug (`daily-vincentian-offering`), any localized title slug, or id.
 */
export function findPrayerBySlug(
  prayers: readonly VincentianPrayerItem[],
  rawSlug: string | null | undefined
): VincentianPrayerItem | undefined {
  const normalized = toSlug(decodeSafe(rawSlug ?? ''));
  if (!normalized) return undefined;

  const byViSlug = prayers.find((p) => getPrayerRouteSlug(p) === normalized);
  if (byViSlug) return byViSlug;

  const bySeedSlug = prayers.find(
    (p) => toSlug(p.slug) === normalized || toSlug(p.id) === normalized
  );
  if (bySeedSlug) return bySeedSlug;

  const byAnyLang = prayers.find((p) =>
    Object.values(p.translations ?? {}).some((tr) => toSlug(tr?.title ?? '') === normalized)
  );
  if (byAnyLang) return byAnyLang;

  const compact = normalized.replace(/-/g, '');
  return prayers.find(
    (p) =>
      getPrayerRouteSlug(p).replace(/-/g, '') === compact ||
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
