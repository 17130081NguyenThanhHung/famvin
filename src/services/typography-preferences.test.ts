import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  DEFAULT_LIGHT_RUBRIC_COLOR,
  DEFAULT_LIGHT_TEXT_PRIMARY,
  DEFAULT_MOBILE_PRAYER_FONT_SIZE_PX,
  DEFAULT_PRAYER_FONT_FAMILY,
  DEFAULT_PRAYER_FONT_SIZE_PX,
  DEFAULT_PRAYER_FONT_SLUG,
  DEFAULT_PRAYER_LINE_HEIGHT,
  MAX_PRAYER_FONT_SIZE_PX,
  MIN_PRAYER_FONT_SIZE_PX,
  clampPrayerFontSizePx,
  clampPrayerLineHeight,
  computeProportionalPrayerSizes,
  formatPrayerFontSizePx,
  getDefaultTypographyPatch,
  resolveMigratedFontSlug,
} from './typography-preferences';
import { INITIAL_CUSTOM_FONTS } from '../data/liturgy-seed';
import { THEME_PALETTES } from '../context/StudioContext';
import {
  BRANCH_MIGRATION_SCHEMA_VERSION,
  DATA_SCHEMA_VERSION,
} from './data-schema-version';
import { SingleBlockView } from '../components/liturgy/StructuredLiturgyRenderer';

describe('typography-preferences (10px–28px proportional prayer scaling & Vietnamese liturgical aesthetics)', () => {
  it('supports minimum 10px and maximum 28px bounds with 0.5px precision', () => {
    assert.equal(MIN_PRAYER_FONT_SIZE_PX, 10);
    assert.equal(MAX_PRAYER_FONT_SIZE_PX, 28);
    assert.equal(clampPrayerFontSizePx(10), 10);
    assert.equal(clampPrayerFontSizePx(10.5), 10.5);
    assert.equal(clampPrayerFontSizePx(11), 11);
    assert.equal(clampPrayerFontSizePx(12), 12);
    assert.equal(clampPrayerFontSizePx(8), 10);
    assert.equal(clampPrayerFontSizePx(35), 28);
    assert.equal(clampPrayerFontSizePx(Number.NaN), DEFAULT_PRAYER_FONT_SIZE_PX);
  });

  it('scales rubrics, tags, notes, and subheadings proportionally down to 10px', () => {
    const at10 = computeProportionalPrayerSizes(10);
    assert.equal(at10.bodyPx, 10);
    assert.equal(at10.rubricPx, 8.8);
    assert.equal(at10.tagPx, 7.8);
    assert.equal(at10.notePx, 8.2);
    assert.equal(at10.subheadingPx, 11.2);
    assert.equal(at10.titlePx, 13.5);

    const at28 = computeProportionalPrayerSizes(28);
    assert.equal(at28.bodyPx, 28);
    assert.ok(at28.rubricPx > at10.rubricPx);
    assert.ok(at28.subheadingPx > at28.bodyPx);
    assert.ok(at28.rubricPx < at28.bodyPx);
  });

  it('formats font sizes cleanly and clamps line height', () => {
    assert.equal(formatPrayerFontSizePx(10), '10px');
    assert.equal(formatPrayerFontSizePx(10.5), '10.5px');
    assert.equal(clampPrayerLineHeight(1.2), 1.4);
    assert.equal(clampPrayerLineHeight(2.5), 2.2);
    assert.equal(clampPrayerLineHeight(1.75), 1.75);
  });

  it('sets Lora, 18px desktop / 17px mobile, 1.75 line height, and crisp light palette (#1f1d1a / #8b1e24) as defaults', () => {
    assert.equal(DEFAULT_PRAYER_FONT_SLUG, 'lora');
    assert.equal(DEFAULT_PRAYER_FONT_FAMILY, '"Lora", Georgia, serif');
    assert.equal(DEFAULT_PRAYER_FONT_SIZE_PX, 18);
    assert.equal(DEFAULT_MOBILE_PRAYER_FONT_SIZE_PX, 17);
    assert.equal(DEFAULT_PRAYER_LINE_HEIGHT, 1.75);
    assert.equal(DEFAULT_LIGHT_TEXT_PRIMARY, '#1f1d1a');
    assert.equal(DEFAULT_LIGHT_RUBRIC_COLOR, '#8b1e24');

    const defaults = getDefaultTypographyPatch();
    assert.equal(defaults.fontSlug, 'lora');
    assert.equal(defaults.fontSizePx, 18);
    assert.equal(defaults.lineHeight, 1.75);
    assert.equal(defaults.showRubrics, true);

    assert.equal(INITIAL_CUSTOM_FONTS[0].slug, 'lora');
    assert.equal(INITIAL_CUSTOM_FONTS[0].displayName, 'Lora (Serif Sách lễ)');
    assert.equal(INITIAL_CUSTOM_FONTS[0].fontFamily, '"Lora", Georgia, serif');
    assert.ok(
      INITIAL_CUSTOM_FONTS.some((f) => f.slug === 'eb-garamond'),
      'EB Garamond remains selectable in custom fonts'
    );

    assert.equal(THEME_PALETTES['warm-sepia'].textPrimary, '#1f1d1a');
    assert.equal(THEME_PALETTES['warm-sepia'].rubric, '#8b1e24');
    assert.equal(THEME_PALETTES['pure-light'].textPrimary, '#1f1d1a');
    assert.equal(THEME_PALETTES['pure-light'].rubric, '#8b1e24');
    assert.equal(THEME_PALETTES['soft-dark'].textPrimary, '#F3EFEA');
    assert.equal(THEME_PALETTES['oled-black'].textPrimary, '#F5F2EE');
  });

  it('migrates legacy eb-garamond to lora once on schema upgrade while preserving manual selection on current version', () => {
    assert.equal(DATA_SCHEMA_VERSION, '2026.12.27.3');
    assert.equal(BRANCH_MIGRATION_SCHEMA_VERSION, '2026.12.17.1');

    const upgraded = resolveMigratedFontSlug({
      savedFontSlug: 'eb-garamond',
      savedSchemaVersion: '2026.12.27.2',
    });
    assert.equal(upgraded.fontSlug, 'lora');
    assert.equal(upgraded.migratedToLora, true);

    const unversionedUpgraded = resolveMigratedFontSlug({
      savedFontSlug: 'eb-garamond',
      savedSchemaVersion: null,
    });
    assert.equal(unversionedUpgraded.fontSlug, 'lora');
    assert.equal(unversionedUpgraded.migratedToLora, true);

    const manualOnCurrent = resolveMigratedFontSlug({
      savedFontSlug: 'eb-garamond',
      savedSchemaVersion: DATA_SCHEMA_VERSION,
    });
    assert.equal(manualOnCurrent.fontSlug, 'eb-garamond');
    assert.equal(manualOnCurrent.migratedToLora, false);

    const otherCustomFont = resolveMigratedFontSlug({
      savedFontSlug: 'be-vietnam-pro',
      savedSchemaVersion: '2026.12.27.2',
    });
    assert.equal(otherCustomFont.fontSlug, 'be-vietnam-pro');
    assert.equal(otherCustomFont.migratedToLora, false);
  });

  it('loads full Lora & Inter Google Fonts in index.html and defines kpv.vn CSS tokens in src/index.css', () => {
    const indexHtml = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');
    assert.ok(
      indexHtml.includes('Lora:ital,wght@0,400;0,500;0,600;0,700;1,400;1,500;1,600;1,700'),
      'index.html must load full regular & italic Lora weights'
    );
    assert.ok(
      indexHtml.includes('Inter:wght@400;500;600;700'),
      'index.html must load Inter 400–700'
    );

    const indexCss = fs.readFileSync(path.resolve(process.cwd(), 'src/index.css'), 'utf8');
    assert.ok(indexCss.includes('--v-text-primary: #1f1d1a;'));
    assert.ok(indexCss.includes('--v-rubric: #8b1e24;'));
    assert.ok(indexCss.includes('--v-reader-font: "Lora", Georgia, serif;'));
    assert.ok(indexCss.includes('--v-display-font: "Lora", Georgia, serif;'));
    assert.ok(indexCss.includes('--v-ui-font: "Inter", "Be Vietnam Pro", system-ui, sans-serif;'));
    assert.ok(indexCss.includes('--v-reader-size: calc(var(--prayer-font-size) - 1px);'));
    assert.ok(indexCss.includes('--v-reader-lh: 1.75;'));
    assert.ok(indexCss.includes('letter-spacing: 0.06em;'));
    assert.ok(indexCss.includes('text-transform: uppercase;'));
  });

  it('renders AntiphonBox, doxology, stanza, and notes with var(--v-reader-lh), crisp var(--v-text-primary) italic, and zero font-light', () => {
    const antiphonHtml = renderToStaticMarkup(
      React.createElement(SingleBlockView, {
        block: {
          type: 'antiphon',
          label: 'ĐC 1:',
          text: 'Hồn tôi hỡi, hãy ca tụng Chúa đi.',
        },
        lang: 'vi',
        showRubrics: true,
        readingLayout: 'CHOIR',
      })
    );
    assert.ok(antiphonHtml.includes('leading-[var(--v-reader-lh)]'));
    assert.ok(antiphonHtml.includes('color:var(--v-text-primary)'));
    assert.ok(antiphonHtml.includes('italic font-normal'));
    assert.equal(antiphonHtml.includes('leading-relaxed'), false);

    const doxologyHtml = renderToStaticMarkup(
      React.createElement(SingleBlockView, {
        block: {
          type: 'doxology',
          text: 'Vinh danh Chúa Cha và Chúa Con,\ncùng vinh danh Thánh Thần Thiên Chúa.',
        },
        lang: 'vi',
        showRubrics: true,
        readingLayout: 'CHOIR',
      })
    );
    assert.ok(doxologyHtml.includes('leading-[var(--v-reader-lh)]'));
    assert.ok(doxologyHtml.includes('color:var(--v-text-primary)'));
    assert.equal(doxologyHtml.includes('var(--v-text-muted)'), false);
    assert.ok(doxologyHtml.includes('italic font-normal'));
    assert.equal(doxologyHtml.includes('leading-relaxed'), false);

    const stanzaHtml = renderToStaticMarkup(
      React.createElement(SingleBlockView, {
        block: {
          type: 'verse',
          role: 'CHOIR_1',
          lines: ['Chúa là mục tử chăn dắt tôi,', 'tôi chẳng thiếu thốn gì.'],
        },
        lang: 'vi',
        showRubrics: true,
        readingLayout: 'CHOIR',
      })
    );
    assert.ok(stanzaHtml.includes('leading-[var(--v-reader-lh)]'));
    assert.equal(stanzaHtml.includes('leading-relaxed'), false);

    const epigraphHtml = renderToStaticMarkup(
      React.createElement(SingleBlockView, {
        block: {
          type: 'rubric',
          label: 'EPIGRAPH',
          text: 'Chúa là ánh sáng và ơn cứu độ của tôi.',
        },
        lang: 'vi',
        showRubrics: true,
        readingLayout: 'CHOIR',
      })
    );
    assert.equal(epigraphHtml.includes('font-light'), false);
    assert.ok(epigraphHtml.includes('font-normal'));
  });
});
