import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  BRANDING_STORAGE_KEY,
  DEFAULT_BRANDING_SETTINGS,
  DEFAULT_LOGO_URL,
  isCustomBrandingLogo,
  isLegacyDefaultLogoUrl,
  loadStoredBrandingSettings,
  migrateLegacyLogoInStorage,
  normalizeBrandingLogoUrl,
  resetBrandingSettings,
  sanitizeBrandingSettings,
  saveStoredBrandingSettings,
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

test('DEFAULT_LOGO_URL and notification icon point to /logo-sv.png', () => {
  assert.equal(DEFAULT_LOGO_URL, '/logo-sv.png');
  assert.equal(DEFAULT_BRANDING_SETTINGS.logoUrl, '/logo-sv.png');
  assert.equal(resetBrandingSettings().logoUrl, '/logo-sv.png');
  assert.equal(CM_LOGO_ICON_PATH, '/logo-sv.png');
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

test('localStorage branding helpers auto-migrate legacy CM logo and preserve custom URLs', () => {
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

  // Loading normalized settings returns /logo-sv.png
  assert.equal(loadStoredBrandingSettings(storage).logoUrl, '/logo-sv.png');

  // Saving and loading a custom URL preserves it untouched
  const custom = 'https://example.org/my-brand-logo.png';
  saveStoredBrandingSettings({ logoUrl: custom }, storage);
  assert.equal(loadStoredBrandingSettings(storage).logoUrl, custom);
});

test('CMS hydration and serialization default branding to /logo-sv.png, migrate legacy CM logo, and preserve custom URLs', () => {
  const defaults = createMinimalCmsDefaults();

  // 1. Firestore snapshot without branding -> defaults to /logo-sv.png
  const hydratedEmpty = hydrateCmsSnapshot(defaults, { version: 2, isInitialized: true });
  assert.equal(hydratedEmpty.branding?.logoUrl, '/logo-sv.png');

  // 2. Legacy Firestore snapshot with Logo_CM_081c2e08.png -> auto-migrated to /logo-sv.png
  const hydratedLegacy = hydrateCmsSnapshot(defaults, {
    version: 3,
    isInitialized: true,
    branding: { logoUrl: '/assets/aistudio/Logo_CM_081c2e08.png' },
  });
  assert.equal(hydratedLegacy.branding?.logoUrl, '/logo-sv.png');

  // 3. Custom Admin branding URL -> preserved across hydrate & serialize
  const customUrl = 'https://vincentian.example.com/crest.png';
  const hydratedCustom = hydrateCmsSnapshot(defaults, {
    version: 4,
    isInitialized: true,
    branding: { logoUrl: customUrl },
  });
  assert.equal(hydratedCustom.branding?.logoUrl, customUrl);

  const serialized = serializeCmsPayload(hydratedCustom) as { branding?: { logoUrl: string } };
  assert.equal(serialized.branding?.logoUrl, customUrl);

  // 4. Sanitizer fallback
  assert.deepEqual(sanitizeBrandingSettings(null), { logoUrl: '/logo-sv.png' });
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
  assert.equal(DATA_SCHEMA_VERSION, '2026.12.27.3');
});
