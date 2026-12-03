import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getLocalizedBrandTitle,
  mergeUiTranslationsWithBrandMigration,
} from './brand-title';
import { INITIAL_UI_TRANSLATIONS } from '../data/liturgy-seed';

test('getLocalizedBrandTitle resolves proper localized app names for all supported languages', () => {
  assert.equal(getLocalizedBrandTitle('vi'), 'Phụng Vụ Vinh Sơn');
  assert.equal(getLocalizedBrandTitle('en'), 'Vincentian Liturgy');
  assert.equal(getLocalizedBrandTitle('en-US'), 'Vincentian Liturgy');
  assert.equal(getLocalizedBrandTitle('fr'), 'Liturgie Vincentienne');
  assert.equal(getLocalizedBrandTitle('es'), 'Liturgia Vicenciana');
  assert.equal(getLocalizedBrandTitle('it'), 'Liturgia Vincenziana');
  assert.equal(getLocalizedBrandTitle('la'), 'Liturgia Vincentiana');
  assert.equal(getLocalizedBrandTitle('de'), 'Vincentian Liturgy');
});

test('INITIAL_UI_TRANSLATIONS uses the new multilingual brand title across all languages', () => {
  assert.equal(INITIAL_UI_TRANSLATIONS.vi.brandTitle, 'Phụng Vụ Vinh Sơn');
  assert.equal(INITIAL_UI_TRANSLATIONS.en.brandTitle, 'Vincentian Liturgy');
  assert.equal(INITIAL_UI_TRANSLATIONS.fr.brandTitle, 'Liturgie Vincentienne');
  assert.equal(INITIAL_UI_TRANSLATIONS.es.brandTitle, 'Liturgia Vicenciana');
  assert.equal(INITIAL_UI_TRANSLATIONS.it.brandTitle, 'Liturgia Vincenziana');
});

test('mergeUiTranslationsWithBrandMigration upgrades legacy Cloud/IndexedDB brand titles while preserving custom edits', () => {
  const legacyCloud = {
    vi: { brandTitle: 'Gia Đình Vinh Sơn', navLiturgy: 'Phụng Vụ' },
    en: { brandTitle: 'Vincentian Family', navLiturgy: 'Liturgy' },
    fr: { brandTitle: 'Famille Vincentienne' },
    es: { brandTitle: 'Familia Vicenciana' },
    it: { brandTitle: 'Famiglia Vincenziana' },
    custom: { brandTitle: 'Custom Local Name' },
  };

  const merged = mergeUiTranslationsWithBrandMigration(INITIAL_UI_TRANSLATIONS, legacyCloud);
  assert.equal(merged.vi.brandTitle, 'Phụng Vụ Vinh Sơn');
  assert.equal(merged.en.brandTitle, 'Vincentian Liturgy');
  assert.equal(merged.fr.brandTitle, 'Liturgie Vincentienne');
  assert.equal(merged.es.brandTitle, 'Liturgia Vicenciana');
  assert.equal(merged.it.brandTitle, 'Liturgia Vincenziana');
  assert.equal(merged.custom.brandTitle, 'Custom Local Name');
});
