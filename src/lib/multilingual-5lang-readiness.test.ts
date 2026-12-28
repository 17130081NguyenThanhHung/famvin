import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { UI_LABELS, getPrayerCategoryLabel, uiLabel, type SupportedLang } from './i18n';
import { getInvitatoryToggleLabels } from '../data/invitatory-psalms';
import {
  getClosingRiteContent,
  getOurFatherContent,
} from '../data/morning-evening-fixed-rites';
import {
  AVAILABLE_LOH_BOOK_LANGS,
  LOH_STATIC_BOOK_BASE_URLS,
  hasStaticLohBookForLang,
  resolveLohBookFallbackChain,
  selectLohHourSectionsForLanguage,
  shouldLoadEnglishKpvForLang,
} from './kpv-book-loader';
import {
  DEFAULT_BRANDING_SETTINGS,
  DEFAULT_HERO_QUOTE,
  resolveHeroQuote,
  sanitizeBrandingSettings,
} from '../services/branding';
import {
  resolveLocalizedRomanSaintBio,
  resolveRomanSaintBiography,
} from '../data/roman-saints-biographies';
import type { HourSectionItem } from '../types/liturgy';

const FIVE_LANGS: readonly SupportedLang[] = ['vi', 'en', 'fr', 'es', 'it'];

function makeMockSection(id: string, langKey: string, text: string): HourSectionItem {
  return {
    id,
    titleByLang: { [langKey]: `Title ${id} (${langKey})` },
    blocksByLang: {
      [langKey]: [{ type: 'paragraph', text }],
    },
  };
}

describe('5-Language Multilingual Upgrade Readiness (vi | en | fr | es | it)', () => {
  it('maintains 100% key parity across UI_LABELS.vi, en, fr, es, it with 0 missing keys', () => {
    const viKeys = Object.keys(UI_LABELS.vi).sort();
    assert.ok(viKeys.length > 100, 'Expected substantial UI_LABELS dictionary');

    for (const lang of FIVE_LANGS) {
      const langKeys = Object.keys(UI_LABELS[lang]).sort();
      const missingFromLang = viKeys.filter((k) => !(k in UI_LABELS[lang]));
      const extraInLang = langKeys.filter((k) => !(k in UI_LABELS.vi));
      assert.deepEqual(
        missingFromLang,
        [],
        `Missing keys in UI_LABELS.${lang}: ${missingFromLang.join(', ')}`
      );
      assert.deepEqual(
        extraInLang,
        [],
        `Unexpected extra keys in UI_LABELS.${lang}: ${extraInLang.join(', ')}`
      );

      for (const key of viKeys) {
        const val = UI_LABELS[lang][key];
        assert.equal(typeof val, 'string', `UI_LABELS.${lang}.${key} must be a string`);
        assert.ok(val.trim().length > 0, `UI_LABELS.${lang}.${key} must not be empty`);
      }
    }
  });

  it('localizes getPrayerCategoryLabel(null, lang) across all 5 languages', () => {
    assert.equal(getPrayerCategoryLabel(null, 'vi'), 'Các kinh nguyện khác');
    assert.equal(getPrayerCategoryLabel(null, 'en'), 'Other Prayers');
    assert.equal(getPrayerCategoryLabel(null, 'fr'), 'Autres prières');
    assert.equal(getPrayerCategoryLabel(null, 'es'), 'Otras oraciones');
    assert.equal(getPrayerCategoryLabel(null, 'it'), 'Altre preghiere');
  });

  it('returns distinct native Invitatory toggle labels for all 5 languages while preserving VI & EN', () => {
    const vi = getInvitatoryToggleLabels('vi');
    assert.equal(vi.restoreLabel, 'Mở lại Thánh vịnh giáo đầu');
    assert.equal(vi.skipLabel, 'Thu gọn / Bỏ qua nếu đã đọc');

    const en = getInvitatoryToggleLabels('en');
    assert.equal(en.restoreLabel, 'Show Invitatory');
    assert.equal(en.skipLabel, 'Skip if already prayed');

    const fr = getInvitatoryToggleLabels('fr');
    assert.equal(fr.restoreLabel, "Afficher l'Invitatoire");
    assert.ok(fr.skipLabel.length > 0 && fr.skipLabel !== en.skipLabel);

    const es = getInvitatoryToggleLabels('es');
    assert.ok(es.restoreLabel.includes('Invitatorio'));
    assert.notEqual(es.restoreLabel, fr.restoreLabel);

    const itLabels = getInvitatoryToggleLabels('it');
    assert.ok(itLabels.restoreLabel.includes('Invitatorio'));
    assert.notEqual(itLabels.restoreLabel, es.restoreLabel);

    const restoreSet = new Set(FIVE_LANGS.map((l) => getInvitatoryToggleLabels(l).restoreLabel));
    const skipSet = new Set(FIVE_LANGS.map((l) => getInvitatoryToggleLabels(l).skipLabel));
    assert.equal(restoreSet.size, 5);
    assert.equal(skipSet.size, 5);

    // Unknown codes fall back to EN
    assert.deepEqual(getInvitatoryToggleLabels('de'), en);
  });

  it('falls back getOurFatherContent and getClosingRiteContent to English (.en) for unknown codes', () => {
    const enOurFather = getOurFatherContent('en');
    const enClosing = getClosingRiteContent('en');
    assert.deepEqual(getOurFatherContent('de'), enOurFather);
    assert.deepEqual(getClosingRiteContent('pt'), enClosing);
    assert.notEqual(getOurFatherContent('de').heading, getOurFatherContent('vi').heading);
    assert.notEqual(getClosingRiteContent('pt').heading, getClosingRiteContent('vi').heading);
  });

  it('routes fr/es/it Liturgy of the Hours fallback to English (kpv-book-en) while keeping vi on kpv-book and en on kpv-book-en', () => {
    assert.deepEqual([...AVAILABLE_LOH_BOOK_LANGS], ['vi', 'en']);
    assert.equal(LOH_STATIC_BOOK_BASE_URLS.vi, '/data/kpv-book');
    assert.equal(LOH_STATIC_BOOK_BASE_URLS.en, '/data/kpv-book-en');
    assert.equal(hasStaticLohBookForLang('vi'), true);
    assert.equal(hasStaticLohBookForLang('en'), true);
    assert.equal(hasStaticLohBookForLang('fr'), false);

    assert.deepEqual([...resolveLohBookFallbackChain('vi')], ['vi']);
    assert.deepEqual([...resolveLohBookFallbackChain('en')], ['en', 'vi']);
    assert.deepEqual([...resolveLohBookFallbackChain('fr')], ['fr', 'en', 'vi']);
    assert.deepEqual([...resolveLohBookFallbackChain('es')], ['es', 'en', 'vi']);
    assert.deepEqual([...resolveLohBookFallbackChain('it')], ['it', 'en', 'vi']);

    assert.equal(shouldLoadEnglishKpvForLang('vi', false), false);
    assert.equal(shouldLoadEnglishKpvForLang('en', false), true);
    assert.equal(shouldLoadEnglishKpvForLang('fr', false), true);
    assert.equal(shouldLoadEnglishKpvForLang('es', false), true);
    assert.equal(shouldLoadEnglishKpvForLang('it', false), true);

    const viSections = [makeMockSection('s1', 'vi', 'Kinh Tiếng Việt')];
    const enSections = [makeMockSection('s1', 'en', 'English Liturgy of the Hours')];

    // VI stays strictly on kpv-book
    const viRes = selectLohHourSectionsForLanguage({
      lang: 'vi',
      bilingualEnabled: false,
      hasFullLocalizedCmsProperOverride: false,
      verbatimViSections: viSections,
      englishSections: enSections,
    });
    assert.equal(viRes.sourceLang, 'vi');
    assert.equal(viRes.isEnglishFallbackForOtherLang, false);
    assert.equal(viRes.isVietnameseFallbackForNonVi, false);
    assert.equal(viRes.sections[0].blocksByLang.vi?.[0]?.text, 'Kinh Tiếng Việt');

    // EN stays on kpv-book-en
    const enRes = selectLohHourSectionsForLanguage({
      lang: 'en',
      bilingualEnabled: false,
      hasFullLocalizedCmsProperOverride: false,
      verbatimViSections: viSections,
      englishSections: enSections,
    });
    assert.equal(enRes.sourceLang, 'en');
    assert.equal(enRes.isEnglishFallbackForOtherLang, false);
    assert.equal(enRes.isVietnameseFallbackForNonVi, false);
    assert.equal(enRes.sections[0].blocksByLang.en?.[0]?.text, 'English Liturgy of the Hours');

    // FR / ES / IT fall back to English (kpv-book-en) instead of Vietnamese
    for (const otherLang of ['fr', 'es', 'it'] as const) {
      const res = selectLohHourSectionsForLanguage({
        lang: otherLang,
        bilingualEnabled: false,
        hasFullLocalizedCmsProperOverride: false,
        verbatimViSections: viSections,
        englishSections: enSections,
      });
      assert.equal(res.sourceLang, 'en', `${otherLang} should fall back to EN`);
      assert.equal(res.isEnglishFallbackForOtherLang, true);
      assert.equal(res.isVietnameseFallbackForNonVi, false);
      assert.equal(res.sections[0].blocksByLang.en?.[0]?.text, 'English Liturgy of the Hours');

      // Native localized English-fallback banner exists for each language
      const notice = uiLabel(otherLang, 'lohEnglishFallbackNotice');
      assert.ok(notice.length > 20);
      assert.notEqual(notice, uiLabel('en', 'lohEnglishFallbackNotice'));

      // CMS override in native language takes priority over EN fallback
      const cmsFrSections = [
        makeMockSection('c1', otherLang, `Native ${otherLang} CMS 1`),
        makeMockSection('c2', otherLang, `Native ${otherLang} CMS 2`),
        makeMockSection('c3', otherLang, `Native ${otherLang} CMS 3`),
        makeMockSection('c4', otherLang, `Native ${otherLang} CMS 4`),
      ];
      const cmsRes = selectLohHourSectionsForLanguage({
        lang: otherLang,
        bilingualEnabled: false,
        hasFullLocalizedCmsProperOverride: true,
        cmsProperOverrideSections: cmsFrSections,
        verbatimViSections: viSections,
        englishSections: enSections,
      });
      assert.equal(cmsRes.sourceLang, otherLang);
      assert.equal(cmsRes.isEnglishFallbackForOtherLang, false);
      assert.equal(cmsRes.sections[0].blocksByLang[otherLang]?.[0]?.text, `Native ${otherLang} CMS 1`);

      // Only falls back to VI when English hour is unavailable
      const viFallbackRes = selectLohHourSectionsForLanguage({
        lang: otherLang,
        bilingualEnabled: false,
        hasFullLocalizedCmsProperOverride: false,
        verbatimViSections: viSections,
        englishSections: null,
        isEnglishHourLoading: false,
      });
      assert.equal(viFallbackRes.sourceLang, 'vi');
      assert.equal(viFallbackRes.isEnglishFallbackForOtherLang, false);
      assert.equal(viFallbackRes.isVietnameseFallbackForNonVi, true);
    }
  });

  it('resolves hero quotes with default Evangelizare pauperibus misit me and supports heroQuoteByLang', () => {
    assert.equal(DEFAULT_HERO_QUOTE, 'Evangelizare pauperibus misit me');
    for (const lang of FIVE_LANGS) {
      assert.equal(resolveHeroQuote(DEFAULT_BRANDING_SETTINGS, lang), DEFAULT_HERO_QUOTE);
      assert.equal(resolveHeroQuote(undefined, lang), DEFAULT_HERO_QUOTE);
    }

    const custom = sanitizeBrandingSettings({
      heroQuote: 'Evangelizare pauperibus misit me',
      heroQuoteByLang: {
        vi: 'Người đã sai tôi đi loan báo Tin Mừng cho người nghèo',
        fr: 'Il m’a envoyé porter la Bonne Nouvelle aux pauvres',
        es: 'Me ha enviado a evangelizar a los pobres',
      },
    });

    assert.equal(
      resolveHeroQuote(custom, 'vi'),
      'Người đã sai tôi đi loan báo Tin Mừng cho người nghèo'
    );
    assert.equal(
      resolveHeroQuote(custom, 'fr'),
      'Il m’a envoyé porter la Bonne Nouvelle aux pauvres'
    );
    assert.equal(resolveHeroQuote(custom, 'es'), 'Me ha enviado a evangelizar a los pobres');
    // Unspecified locales fall back cleanly to heroQuote / DEFAULT_HERO_QUOTE
    assert.equal(resolveHeroQuote(custom, 'en'), DEFAULT_HERO_QUOTE);
    assert.equal(resolveHeroQuote(custom, 'it'), DEFAULT_HERO_QUOTE);
  });

  it('provides natural 5-language Tier 3 fallback biographies for General Roman Saints', () => {
    const fallbackBio = resolveRomanSaintBiography({
      slug: 'st-sample-martyr',
      title: 'Saint Sample',
      sourceMonth: 5,
      sourceDay: 12,
    });
    assert.ok(fallbackBio);
    assert.ok(resolveLocalizedRomanSaintBio(fallbackBio, 'fr').shortBio.includes('l’Église célèbre'));
    assert.ok(resolveLocalizedRomanSaintBio(fallbackBio, 'es').shortBio.includes('la Iglesia celebra'));
    assert.ok(resolveLocalizedRomanSaintBio(fallbackBio, 'it').shortBio.includes('la Chiesa celebra'));
  });
});
