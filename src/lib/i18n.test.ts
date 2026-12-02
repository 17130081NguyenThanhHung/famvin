import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  pickLocalized,
  getIntlLocale,
  uiLabel,
  localizeCitation,
  localizeSuperiorName,
  localizeLocationText,
  HOUR_LABELS,
  LITURGICAL_COLOR_NAMES,
  CANONIZATION_RANK_NAMES,
  BOOK_CATEGORY_NAMES,
  CONFERENCE_REGIONS,
  PROVINCE_TYPE_NAMES,
  PRAYER_CATEGORY_NAMES,
  UI_LABELS,
  type SupportedLang,
} from './i18n.ts';

const ALL_LANGS: SupportedLang[] = ['vi', 'en', 'fr', 'es', 'it'];

describe('i18n utilities', () => {
  it('pickLocalized returns exact match when present', () => {
    const map = { vi: 'Xin chào', en: 'Hello', fr: 'Bonjour' };
    assert.equal(pickLocalized(map, 'vi'), 'Xin chào');
    assert.equal(pickLocalized(map, 'en'), 'Hello');
    assert.equal(pickLocalized(map, 'fr'), 'Bonjour');
  });

  it('pickLocalized falls back to English (never leaking Vietnamese) for non-Vietnamese languages', () => {
    const map = { vi: 'Thánh Vinh Sơn Phaolô', en: 'Saint Vincent de Paul' };
    assert.equal(pickLocalized(map, 'fr'), 'Saint Vincent de Paul');
    assert.equal(pickLocalized(map, 'es'), 'Saint Vincent de Paul');
    assert.equal(pickLocalized(map, 'it'), 'Saint Vincent de Paul');
    assert.equal(pickLocalized(map, 'de'), 'Saint Vincent de Paul');
  });

  it('getIntlLocale returns proper BCP-47 locale tags', () => {
    assert.equal(getIntlLocale('vi'), 'vi-VN');
    assert.equal(getIntlLocale('en'), 'en-US');
    assert.equal(getIntlLocale('fr'), 'fr-FR');
    assert.equal(getIntlLocale('es'), 'es-ES');
    assert.equal(getIntlLocale('it'), 'it-IT');
    assert.equal(getIntlLocale('unknown'), 'en-US');
  });

  it('uiLabel interpolates template variables across all languages', () => {
    assert.equal(uiLabel('vi', 'offlineDays', { n: 7 }), 'Ngoại tuyến 7 ngày');
    assert.equal(uiLabel('en', 'offlineDays', { n: 7 }), '7-day Offline');
    assert.equal(uiLabel('fr', 'offlineDays', { n: 7 }), 'Hors-ligne 7 j.');
    assert.equal(uiLabel('es', 'offlineDays', { n: 7 }), 'Sin conexión 7 d.');
    assert.equal(uiLabel('it', 'offlineDays', { n: 7 }), 'Offline 7 gg');
  });

  it('uiLabel never contains Choir/Bè I/Bè II labels', () => {
    for (const lang of ALL_LANGS) {
      for (const [key, value] of Object.entries(UI_LABELS[lang])) {
        assert.doesNotMatch(
          value,
          /Bè I|Bè II|Choir I|Choir II/,
          `Found forbidden stanza label in ${lang}.${key}: ${value}`
        );
      }
    }
  });

  it('localizeCitation converts Vietnamese scripture abbreviations for EN/FR/ES/IT', () => {
    assert.equal(localizeCitation('Tv 90 (91) · Lc 2, 29-32', 'vi'), 'Tv 90 (91) · Lc 2, 29-32');
    assert.equal(localizeCitation('Tv 90 (91) · Lc 2, 29-32', 'en'), 'Ps 90 (91) · Lk 2, 29-32');
    assert.equal(localizeCitation('Tv 90 (91) · Lc 2, 29-32', 'fr'), 'Ps 90 (91) · Lc 2, 29-32');
    assert.equal(localizeCitation('Tv 90 (91) · Lc 2, 29-32', 'es'), 'Sal 90 (91) · Lc 2, 29-32');
    assert.equal(localizeCitation('Tv 90 (91) · Lc 2, 29-32', 'it'), 'Sal 90 (91) · Lc 2, 29-32');
  });

  it('localizeSuperiorName and localizeLocationText remove Vietnamese prefixes for non-VI', () => {
    assert.equal(
      localizeSuperiorName('Thánh Vinh Sơn Phaolô (St. Vincent de Paul)', 'en'),
      'St. Vincent de Paul'
    );
    assert.equal(
      localizeSuperiorName('Cha Tomaž Mavrič, CM (Đương kim Bề Trên Tổng Quyền)', 'en'),
      'Fr. Tomaž Mavrič, CM (Current Superior General)'
    );
    assert.equal(
      localizeLocationText('Đà Lạt & TP. Hồ Chí Minh, Việt Nam', 'en'),
      'Da Lat & Ho Chi Minh City, Vietnam'
    );
  });

  it('all lookup maps provide complete translations across vi, en, fr, es, it', () => {
    const maps = [
      HOUR_LABELS,
      LITURGICAL_COLOR_NAMES,
      CANONIZATION_RANK_NAMES,
      BOOK_CATEGORY_NAMES,
      CONFERENCE_REGIONS,
      PROVINCE_TYPE_NAMES,
      PRAYER_CATEGORY_NAMES,
    ];
    for (const m of maps) {
      for (const [entryKey, langObj] of Object.entries(m)) {
        for (const lang of ALL_LANGS) {
          assert.ok(
            typeof langObj[lang] === 'string' && langObj[lang].trim().length > 0,
            `Missing ${lang} translation for ${entryKey}`
          );
        }
      }
    }
  });
});
