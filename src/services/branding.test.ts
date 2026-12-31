import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  BRANDING_STORAGE_KEY,
  DEFAULT_BRANDING_SETTINGS,
  DEFAULT_HERO_IMAGE_URL,
  DEFAULT_HERO_QUOTE,
  DEFAULT_LOGO_URL,
  DEFAULT_SHOW_HERO_OVERLAY,
  MAX_HERO_IMAGE_BYTES,
  MAX_HERO_IMAGE_WIDTH,
  computeHeroResizeDimensions,
  formatHeroQuoteDisplay,
  isCustomBrandingLogo,
  isCustomHeroBanner,
  isLegacyDefaultLogoUrl,
  loadStoredBrandingSettings,
  migrateLegacyLogoInStorage,
  normalizeBrandingHeroImageUrl,
  normalizeBrandingHeroQuote,
  normalizeBrandingLogoUrl,
  resetBrandingSettings,
  resetHeroBannerSettings,
  resetLogoBrandingSettings,
  sanitizeBrandingSettings,
  saveStoredBrandingSettings,
  validateHeroImageUrl,
} from './branding';
import { hydrateCmsSnapshot, serializeCmsPayload, type PersistentCmsState } from './cms-persistence';
import { CM_LOGO_ICON_PATH } from './daily-notification-scheduler';
import {
  BRANCH_MIGRATION_SCHEMA_VERSION,
  DATA_SCHEMA_VERSION,
} from './data-schema-version';

const ROOT_DIR = process.cwd();

function createMemoryStorage(initial: Record<string, string> = {}): Storage {
  const map = new Map<string, string>(Object.entries(initial));
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? (map.get(key) as string) : null;
    },
    key(index: number) {
      return Array.from(map.keys())[index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
  };
}

function createMinimalCmsDefaults(): PersistentCmsState {
  return {
    version: 1,
    dataSchemaVersion: DATA_SCHEMA_VERSION,
    isInitialized: false,
    deletedIds: [],
    languages: [{ code: 'vi', name: 'Vietnamese', nativeName: 'Tiếng Việt', isActive: true }],
    uiTranslations: { vi: {} },
    customFonts: [],
    moduleVisibility: {
      liturgyHours: true,
      massReadings: true,
      heritageLibrary: true,
      heritageSaints: true,
      heritageSuperiors: true,
      heritageProvinces: true,
      vincentianPrayers: true,
    },
    branches: [],
    ranks: {},
    celebrations: [],
    overrides: [],
    hoursContent: {},
    massContent: {},
    saints: [],
    books: [],
    superiors: [],
    provinces: [],
    prayers: [],
    prayerCategories: [],
    pageBanners: {},
    branding: { ...DEFAULT_BRANDING_SETTINGS },
  };
}

test('DEFAULT_LOGO_URL, Hero Banner defaults, and notification icon are canonical', () => {
  assert.equal(DEFAULT_LOGO_URL, '/logo-sv.png');
  assert.equal(DEFAULT_HERO_IMAGE_URL, '/images/vincentian_liturgy_hero_1795740437486.jpg');
  assert.equal(DEFAULT_HERO_QUOTE, 'Evangelizare pauperibus misit me');
  assert.equal(DEFAULT_SHOW_HERO_OVERLAY, true);

  assert.deepEqual(DEFAULT_BRANDING_SETTINGS, {
    logoUrl: '/logo-sv.png',
    heroImageUrl: '/images/vincentian_liturgy_hero_1795740437486.jpg',
    heroQuote: 'Evangelizare pauperibus misit me',
    showHeroOverlay: true,
  });
  assert.deepEqual(resetBrandingSettings(), DEFAULT_BRANDING_SETTINGS);
  assert.equal(CM_LOGO_ICON_PATH, '/logo-sv.png');

  const publicHeroPath = path.join(
    ROOT_DIR,
    'public',
    'images',
    'vincentian_liturgy_hero_1795740437486.jpg'
  );
  assert.equal(fs.existsSync(publicHeroPath), true, 'Default homepage hero image must exist in public/images/');
});

test('normalizeBrandingLogoUrl auto-migrates legacy Logo_CM_081c2e08.png while preserving custom Admin URLs', () => {
  assert.equal(normalizeBrandingLogoUrl(undefined), '/logo-sv.png');
  assert.equal(normalizeBrandingLogoUrl(null), '/logo-sv.png');
  assert.equal(normalizeBrandingLogoUrl(''), '/logo-sv.png');
  assert.equal(normalizeBrandingLogoUrl('   '), '/logo-sv.png');
  assert.equal(
    normalizeBrandingLogoUrl('/assets/aistudio/Logo_CM_081c2e08.png'),
    '/logo-sv.png'
  );
  assert.equal(
    normalizeBrandingLogoUrl('  /assets/aistudio/Logo_CM_081c2e08.png?v=1  '),
    '/logo-sv.png'
  );
  assert.equal(isLegacyDefaultLogoUrl('/assets/aistudio/Logo_CM_081c2e08.png'), true);
  assert.equal(isLegacyDefaultLogoUrl('/logo-sv.png'), false);

  const customUrl = 'https://cdn.vincentian.org/custom-province-crest.png';
  assert.equal(normalizeBrandingLogoUrl(customUrl), customUrl);
  assert.equal(isCustomBrandingLogo({ logoUrl: customUrl }), true);
  assert.equal(isCustomBrandingLogo({ logoUrl: '/logo-sv.png' }), false);
  assert.equal(
    isCustomBrandingLogo({ logoUrl: '/assets/aistudio/Logo_CM_081c2e08.png' }),
    false
  );
});

test('sanitizeBrandingSettings blocks dangerous schemes and oversized data URLs while preserving valid Hero Banner URLs and <= 300KB data URLs', () => {
  // Null/invalid input falls back to complete defaults
  assert.deepEqual(sanitizeBrandingSettings(null), DEFAULT_BRANDING_SETTINGS);

  // Empty & legacy dev Vite path normalize cleanly to DEFAULT_HERO_IMAGE_URL
  assert.equal(normalizeBrandingHeroImageUrl(''), DEFAULT_HERO_IMAGE_URL);
  assert.equal(normalizeBrandingHeroImageUrl('   '), DEFAULT_HERO_IMAGE_URL);
  assert.equal(
    normalizeBrandingHeroImageUrl('/src/assets/images/vincentian_liturgy_hero_1795740437486.jpg'),
    DEFAULT_HERO_IMAGE_URL
  );
  assert.equal(
    normalizeBrandingHeroImageUrl('/src/assets/images/custom_chapel.jpg'),
    '/images/custom_chapel.jpg'
  );

  // Block dangerous schemes strictly
  const dangerousInputs = [
    'javascript:alert(1)',
    'JAVASCRIPT:alert(document.cookie)',
    '  vbscript:msgbox(1) ',
    'data:text/html,<script>alert(1)</script>',
    'data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==',
    'data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9YWxlcnQoMSk+PC9zdmc+',
    'file:///etc/passwd',
  ];
  for (const bad of dangerousInputs) {
    assert.equal(validateHeroImageUrl(bad).valid, false, `Must reject dangerous URL: ${bad}`);
    assert.equal(
      sanitizeBrandingSettings({ heroImageUrl: bad }).heroImageUrl,
      DEFAULT_HERO_IMAGE_URL,
      `Must sanitize dangerous URL back to default: ${bad}`
    );
  }

  // Block data:image/... exceeding 300KB (Firestore Spark safety limit)
  const oversizedDataUrl = `data:image/jpeg;base64,${'A'.repeat(MAX_HERO_IMAGE_BYTES + 128)}`;
  assert.equal(validateHeroImageUrl(oversizedDataUrl).valid, false);
  assert.equal(
    sanitizeBrandingSettings({ heroImageUrl: oversizedDataUrl }).heroImageUrl,
    DEFAULT_HERO_IMAGE_URL
  );

  // Preserve valid <= 300KB data:image/... URL
  const validDataUrl = `data:image/webp;base64,${'A'.repeat(2048)}`;
  assert.equal(validateHeroImageUrl(validDataUrl).valid, true);
  assert.equal(
    sanitizeBrandingSettings({ heroImageUrl: validDataUrl }).heroImageUrl,
    validDataUrl
  );

  // Preserve valid https://, http://, and /... URLs
  for (const goodUrl of [
    'https://cdn.vincentian.org/chapel-hero.jpg',
    'http://example.org/banner.webp',
    '/images/miraculous_medal_chapel_1795740438672.jpg',
  ]) {
    assert.equal(validateHeroImageUrl(goodUrl).valid, true);
    assert.equal(
      sanitizeBrandingSettings({ heroImageUrl: goodUrl }).heroImageUrl,
      goodUrl
    );
  }

  // Quote & overlay handling (explicit empty quote hides quote; omitted quote uses default)
  assert.equal(sanitizeBrandingSettings({}).heroQuote, DEFAULT_HERO_QUOTE);
  assert.equal(sanitizeBrandingSettings({ heroQuote: '' }).heroQuote, '');
  assert.equal(sanitizeBrandingSettings({ heroQuote: '   ' }).heroQuote, '');
  assert.equal(
    normalizeBrandingHeroQuote('  Caritas Christi   urget nos  '),
    'Caritas Christi urget nos'
  );
  assert.equal(sanitizeBrandingSettings({ showHeroOverlay: false }).showHeroOverlay, false);
  assert.equal(sanitizeBrandingSettings({ showHeroOverlay: 'no' }).showHeroOverlay, true);

  // Quote display formatting helper
  assert.equal(formatHeroQuoteDisplay(DEFAULT_HERO_QUOTE), '“Evangelizare pauperibus misit me”');
  assert.equal(formatHeroQuoteDisplay('“Đã có ngoặc kép”'), '“Đã có ngoặc kép”');
  assert.equal(formatHeroQuoteDisplay('"Already quoted"'), '"Already quoted"');
  assert.equal(formatHeroQuoteDisplay('   '), '');
});

test('computeHeroResizeDimensions caps width at 1200px preserving aspect ratio without upscaling', () => {
  assert.deepEqual(computeHeroResizeDimensions(2400, 1600, MAX_HERO_IMAGE_WIDTH), {
    width: 1200,
    height: 800,
  });
  assert.deepEqual(computeHeroResizeDimensions(800, 500, MAX_HERO_IMAGE_WIDTH), {
    width: 800,
    height: 500,
  });
});

test('resetHeroBannerSettings restores only the 3 Hero Banner fields while preserving custom logoUrl', () => {
  const customLogo = 'https://cdn.vincentian.org/province-logo.png';
  const customHero = 'https://cdn.vincentian.org/custom-hero.jpg';
  const current = sanitizeBrandingSettings({
    logoUrl: customLogo,
    heroImageUrl: customHero,
    heroQuote: 'Caritas Christi urget nos',
    showHeroOverlay: false,
  });
  assert.equal(isCustomHeroBanner(current), true);

  const afterHeroReset = resetHeroBannerSettings(current);
  assert.equal(afterHeroReset.logoUrl, customLogo, 'Custom logoUrl MUST be preserved');
  assert.equal(afterHeroReset.heroImageUrl, DEFAULT_HERO_IMAGE_URL);
  assert.equal(afterHeroReset.heroQuote, DEFAULT_HERO_QUOTE);
  assert.equal(afterHeroReset.showHeroOverlay, DEFAULT_SHOW_HERO_OVERLAY);
  assert.equal(isCustomHeroBanner(afterHeroReset), false);

  // Conversely, resetting only the logo preserves custom Hero Banner fields
  const afterLogoReset = resetLogoBrandingSettings(current);
  assert.equal(afterLogoReset.logoUrl, DEFAULT_LOGO_URL);
  assert.equal(afterLogoReset.heroImageUrl, customHero);
  assert.equal(afterLogoReset.heroQuote, 'Caritas Christi urget nos');
  assert.equal(afterLogoReset.showHeroOverlay, false);
});

test('localStorage branding helpers auto-migrate legacy CM logo and persist Hero Banner settings synchronously', () => {
  const storage = createMemoryStorage({
    [BRANDING_STORAGE_KEY]: JSON.stringify({
      logoUrl: '/assets/aistudio/Logo_CM_081c2e08.png',
    }),
    custom_settings_branding: JSON.stringify({
      branding: { logoUrl: '/assets/aistudio/Logo_CM_081c2e08.png' },
    }),
    unrelated_user_pref: JSON.stringify({
      logoUrl: '/assets/aistudio/Logo_CM_081c2e08.png',
    }),
  });

  const migratedCount = migrateLegacyLogoInStorage(storage);
  assert.equal(migratedCount, 2);
  assert.equal(
    JSON.parse(storage.getItem(BRANDING_STORAGE_KEY) || '{}').logoUrl,
    '/logo-sv.png'
  );
  assert.equal(
    JSON.parse(storage.getItem('custom_settings_branding') || '{}').branding.logoUrl,
    '/logo-sv.png'
  );

  // Loading legacy logo-only entry backfills Hero Banner defaults cleanly
  const loadedDefaults = loadStoredBrandingSettings(storage);
  assert.deepEqual(loadedDefaults, DEFAULT_BRANDING_SETTINGS);

  // Saving and loading custom logo + custom Hero Banner (including compressed data URL) preserves all 4 fields
  const custom = {
    logoUrl: 'https://example.org/my-brand-logo.png',
    heroImageUrl: `data:image/jpeg;base64,${'B'.repeat(512)}`,
    heroQuote: 'Người nghèo là chủ nhân của chúng ta',
    showHeroOverlay: false,
  };
  saveStoredBrandingSettings(custom, storage);
  assert.deepEqual(loadStoredBrandingSettings(storage), custom);

  // Loading corrupted/dangerous localStorage payload sanitizes and repairs it in storage
  storage.setItem(
    BRANDING_STORAGE_KEY,
    JSON.stringify({
      logoUrl: custom.logoUrl,
      heroImageUrl: 'javascript:alert(1)',
      heroQuote: 'Valid quote',
      showHeroOverlay: true,
    })
  );
  const repaired = loadStoredBrandingSettings(storage);
  assert.equal(repaired.logoUrl, custom.logoUrl);
  assert.equal(repaired.heroImageUrl, DEFAULT_HERO_IMAGE_URL);
  assert.equal(repaired.heroQuote, 'Valid quote');
  assert.equal(repaired.showHeroOverlay, true);
  assert.equal(
    JSON.parse(storage.getItem(BRANDING_STORAGE_KEY) || '{}').heroImageUrl,
    DEFAULT_HERO_IMAGE_URL
  );
});

test('CMS hydration and serialization default branding cleanly, migrate legacy CM logo, and preserve Hero Banner settings', () => {
  const defaults = createMinimalCmsDefaults();

  // 1. Firestore snapshot without branding -> full defaults
  const hydratedEmpty = hydrateCmsSnapshot(defaults, { version: 2, isInitialized: true });
  assert.deepEqual(hydratedEmpty.branding, DEFAULT_BRANDING_SETTINGS);

  // 2. Legacy Firestore snapshot with Logo_CM_081c2e08.png only -> auto-migrated logo + default Hero Banner
  const hydratedLegacy = hydrateCmsSnapshot(defaults, {
    version: 3,
    isInitialized: true,
    branding: {
      logoUrl: '/assets/aistudio/Logo_CM_081c2e08.png',
    } as unknown as PersistentCmsState['branding'],
  });
  assert.deepEqual(hydratedLegacy.branding, DEFAULT_BRANDING_SETTINGS);

  // 3. Custom Admin branding (logo + Hero Banner) -> preserved across hydrate & serialize
  const customBranding = {
    logoUrl: 'https://vincentian.example.com/crest.png',
    heroImageUrl: 'https://vincentian.example.com/hero-chapel.jpg',
    heroQuote: 'Yêu thương là sáng tạo đến vô cùng',
    showHeroOverlay: false,
  };
  const hydratedCustom = hydrateCmsSnapshot(defaults, {
    version: 4,
    isInitialized: true,
    branding: customBranding,
  });
  assert.deepEqual(hydratedCustom.branding, customBranding);

  const serialized = serializeCmsPayload(hydratedCustom) as {
    branding?: typeof customBranding;
  };
  assert.deepEqual(serialized.branding, customBranding);
});

test('public/logo-sv.png is an intact 512x512 PNG and root duplicate is removed', () => {
  const publicLogoPath = path.join(ROOT_DIR, 'public', 'logo-sv.png');
  const rootDuplicatePath = path.join(ROOT_DIR, 'logo-sv.png');

  assert.equal(fs.existsSync(publicLogoPath), true, 'public/logo-sv.png must exist');
  assert.equal(fs.existsSync(rootDuplicatePath), false, 'root duplicate logo-sv.png must be removed');

  const buf = fs.readFileSync(publicLogoPath);
  assert.ok(buf.length > 100_000, `Expected full PNG payload (~141 KB), got ${buf.length} bytes`);
  // Verify PNG signature (89 50 4E 47 0D 0A 1A 0A)
  assert.deepEqual(
    Array.from(buf.subarray(0, 8)),
    [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
  );
  // Verify IHDR width and height (big-endian uint32 at offsets 16 and 20)
  const width = buf.readUInt32BE(16);
  const height = buf.readUInt32BE(20);
  assert.equal(width, 512);
  assert.equal(height, 512);
});

test('index.html, vite.config.ts, sw-notifications.js, and App.tsx wire /logo-sv.png cleanly', () => {
  const indexHtml = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');
  assert.match(indexHtml, /<link\s+rel="icon"\s+type="image\/png"\s+href="\/logo-sv\.png"\s*\/>/);
  assert.match(indexHtml, /<link\s+rel="apple-touch-icon"\s+href="\/logo-sv\.png"\s*\/>/);
  assert.match(indexHtml, /<meta\s+property="og:image"\s+content="\/logo-sv\.png"\s*\/>/);
  assert.match(indexHtml, /<meta\s+name="twitter:image"\s+content="\/logo-sv\.png"\s*\/>/);
  assert.doesNotMatch(indexHtml, /Logo_CM_081c2e08\.png/);

  const viteConfig = fs.readFileSync(path.join(ROOT_DIR, 'vite.config.ts'), 'utf8');
  assert.match(viteConfig, /includeAssets:\s*\[[^\]]*'logo-sv\.png'[^\]]*\]/);
  assert.match(viteConfig, /src:\s*'\/logo-sv\.png'[\s\S]*purpose:\s*'any'/);
  assert.match(viteConfig, /src:\s*'\/logo-sv\.png'[\s\S]*purpose:\s*'maskable'/);
  assert.doesNotMatch(viteConfig, /Logo_CM_081c2e08\.png/);

  const swNotifications = fs.readFileSync(
    path.join(ROOT_DIR, 'public', 'sw-notifications.js'),
    'utf8'
  );
  assert.match(swNotifications, /icon:\s*'\/logo-sv\.png'/);
  assert.match(swNotifications, /badge:\s*'\/logo-sv\.png'/);
  assert.doesNotMatch(swNotifications, /Logo_CM_081c2e08\.png/);

  const appTsx = fs.readFileSync(path.join(ROOT_DIR, 'src', 'App.tsx'), 'utf8');
  assert.doesNotMatch(appTsx, /Logo_CM_081c2e08\.png/);
  assert.match(appTsx, /registerSecretLogoTap/);
  assert.match(appTsx, /h-8 sm:h-9 w-auto object-contain shrink-0/);

  // Preservation guardrails
  assert.equal(BRANCH_MIGRATION_SCHEMA_VERSION, '2026.12.17.1');
  assert.equal(DATA_SCHEMA_VERSION, '2026.12.28.1');
});

test('AdminCmsWorkspace Hero Settings card is simplified into Hero Card Motto without image/overlay/preview controls', () => {
  const adminWorkspacePath = path.join(
    ROOT_DIR,
    'src',
    'components',
    'admin',
    'AdminCmsWorkspace.tsx'
  );
  const source = fs.readFileSync(adminWorkspacePath, 'utf8');

  // Removed legacy hero banner image, overlay, and preview controls
  assert.doesNotMatch(source, /branding-hero-url-input/);
  assert.doesNotMatch(source, /branding-hero-upload-btn/);
  assert.doesNotMatch(source, /branding-hero-overlay-toggle/);
  assert.doesNotMatch(source, /branding-hero-live-preview/);

  // Retained 5-language Hero Card Motto controls and i18n title key
  assert.match(source, /branding-hero-quote-input/);
  assert.match(source, /branding-hero-quote-locale-tabs/);
  assert.match(source, /save-branding-hero-btn/);
  assert.match(source, /reset-branding-hero-btn/);
  assert.match(source, /adminHeroMottoTitle/);
});

