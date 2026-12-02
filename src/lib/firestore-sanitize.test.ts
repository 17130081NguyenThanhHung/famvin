import test from 'node:test';
import assert from 'node:assert/strict';
import { containsUndefinedDeep, sanitizeForFirestore } from './firestore-sanitize.ts';
import {
  INITIAL_BRANCHES,
  INITIAL_CELEBRATIONS,
  INITIAL_CUSTOM_FONTS,
  INITIAL_HOURS_CONTENT,
  INITIAL_LANGUAGES,
  INITIAL_MASS_CONTENT,
  INITIAL_MODULE_VISIBILITY,
  INITIAL_OVERRIDES,
  INITIAL_RANKS,
  INITIAL_UI_TRANSLATIONS,
} from '../data/liturgy-seed.ts';
import { INITIAL_SAINTS } from '../data/saints-seed.ts';
import {
  INITIAL_BOOKS,
  INITIAL_PRAYERS,
  INITIAL_PROVINCES,
  INITIAL_SUPERIORS,
} from '../data/heritage-seed.ts';

test('sanitizeForFirestore strips deeply nested undefined fields and array holes while preserving nulls and primitives', () => {
  const dirty = {
    a: 1,
    b: undefined,
    c: null,
    d: false,
    e: '',
    nested: {
      ok: 'yes',
      bad: undefined,
      arr: [1, undefined, { x: 'keep', y: undefined }],
    },
  };

  assert.equal(containsUndefinedDeep(dirty), true);
  const clean = sanitizeForFirestore(dirty);
  assert.equal(containsUndefinedDeep(clean), false);
  assert.deepEqual(clean, {
    a: 1,
    c: null,
    d: false,
    e: '',
    nested: {
      ok: 'yes',
      arr: [1, { x: 'keep' }],
    },
  });
});

test('full CMS core_state bundle sanitizes cleanly with zero undefined values and stays under Firestore 1 MiB limit', () => {
  const fullPayload = {
    version: 1,
    languages: INITIAL_LANGUAGES,
    uiTranslations: INITIAL_UI_TRANSLATIONS,
    customFonts: [
      ...INITIAL_CUSTOM_FONTS,
      { slug: 'test-font', displayName: 'Test', fontFamily: 'serif', category: 'SERIF', fontUrl: undefined },
    ],
    moduleVisibility: INITIAL_MODULE_VISIBILITY,
    branches: INITIAL_BRANCHES,
    ranks: INITIAL_RANKS,
    celebrations: INITIAL_CELEBRATIONS,
    overrides: INITIAL_OVERRIDES,
    hoursContent: INITIAL_HOURS_CONTENT,
    massContent: INITIAL_MASS_CONTENT,
    saints: INITIAL_SAINTS,
    books: INITIAL_BOOKS,
    superiors: INITIAL_SUPERIORS,
    provinces: INITIAL_PROVINCES,
    prayers: INITIAL_PRAYERS,
  };

  const sanitized = sanitizeForFirestore(fullPayload);
  assert.equal(containsUndefinedDeep(sanitized), false);

  const bytes = Buffer.byteLength(JSON.stringify(sanitized), 'utf8');
  assert.ok(bytes < 950_000, `CMS payload (${bytes} bytes) must stay below Firestore 1 MiB document limit`);
});
