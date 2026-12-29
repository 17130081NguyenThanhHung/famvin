import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { THEME_PALETTES } from '../context/StudioContext';
import {
  BRANCH_MIGRATION_SCHEMA_VERSION,
  DATA_SCHEMA_VERSION,
} from './data-schema-version';
import {
  ScriptureVerseText,
  VERSE_SUP_CLASS_NAME,
} from './scripture-verse-formatter';
import { SingleBlockView } from '../components/liturgy/StructuredLiturgyRenderer';

const ROOT_DIR = process.cwd();

const FOUR_THEMES = ['pure-light', 'warm-sepia', 'soft-dark', 'oled-black'] as const;

const SEVEN_LITURGY_FILES = [
  'src/services/scripture-verse-formatter.ts',
  'src/components/liturgy/StructuredLiturgyRenderer.tsx',
  'src/components/liturgy/LiturgyWorkspace.tsx',
  'src/components/liturgy/MorningEveningFixedRites.tsx',
  'src/components/liturgy/InvitatoryPsalmSelector.tsx',
  'src/components/liturgy/VincentianMissalWorkspace.tsx',
  'src/components/liturgy/SaintShortBioCard.tsx',
] as const;

const FORBIDDEN_COLOR_PATTERNS: readonly { label: string; regex: RegExp }[] = [
  { label: '#8b1e1e', regex: /#8b1e1e\b/gi },
  { label: '#8b1e24', regex: /#8b1e24\b/gi },
  { label: '#d32f2f', regex: /#d32f2f\b/gi },
  { label: '#a31c24', regex: /#a31c24\b/gi },
  { label: 'text-red-*', regex: /\btext-red-\d{2,3}\b/g },
  { label: 'border-red-*', regex: /\bborder-red-\d{2,3}\b/g },
  { label: 'bg-red-*', regex: /\bbg-red-\d{2,3}\b/g },
];

describe('theme-tokens-audit (100% CSS theme variables across all 4 themes)', () => {
  it('defines --v-rubric, --v-rubric-soft, and --v-rubric-border in src/index.css across :root and all 4 themes, synced with StudioContext THEME_PALETTES', () => {
    const indexCss = fs.readFileSync(path.resolve(ROOT_DIR, 'src/index.css'), 'utf8');
    const studioCtxSrc = fs.readFileSync(
      path.resolve(ROOT_DIR, 'src/context/StudioContext.tsx'),
      'utf8'
    );

    // Base & derived tokens in :root
    assert.ok(indexCss.includes('--v-rubric:'), 'src/index.css must declare --v-rubric');
    assert.ok(
      indexCss.includes('--v-rubric-soft: color-mix(in srgb, var(--v-rubric) 80%, transparent);'),
      'src/index.css must declare --v-rubric-soft derived from --v-rubric (80%)'
    );
    assert.ok(
      indexCss.includes('--v-rubric-border: color-mix(in srgb, var(--v-rubric) 28%, transparent);'),
      'src/index.css must declare --v-rubric-border derived from --v-rubric (28%)'
    );

    // Explicit theme selector blocks in src/index.css AND THEME_PALETTES entries for all 4 themes
    for (const themeSlug of FOUR_THEMES) {
      const palette = THEME_PALETTES[themeSlug];
      assert.ok(palette, `THEME_PALETTES must define "${themeSlug}"`);
      assert.ok(palette.rubric, `THEME_PALETTES["${themeSlug}"] must define rubric`);
      assert.ok(palette.textPrimary, `THEME_PALETTES["${themeSlug}"] must define textPrimary`);
      assert.ok(palette.textMuted, `THEME_PALETTES["${themeSlug}"] must define textMuted`);
      assert.ok(palette.border, `THEME_PALETTES["${themeSlug}"] must define border`);
      assert.ok(palette.bgSecondary, `THEME_PALETTES["${themeSlug}"] must define bgSecondary`);
      assert.ok(palette.bgElevated, `THEME_PALETTES["${themeSlug}"] must define bgElevated`);

      const selectorRegex = new RegExp(
        `:root\\[data-theme="${themeSlug}"\\][\\s\\S]*?\\{[\\s\\S]*?--v-rubric:[\\s\\S]*?--v-rubric-soft:[\\s\\S]*?--v-rubric-border:[\\s\\S]*?\\}`,
        'm'
      );
      assert.match(
        indexCss,
        selectorRegex,
        `src/index.css must include a complete theme block for "${themeSlug}" with --v-rubric, --v-rubric-soft, and --v-rubric-border`
      );
    }

    // StudioContext syncs data-theme and derived tokens onto documentElement
    assert.ok(studioCtxSrc.includes("root.setAttribute('data-theme', prefs.themePresetSlug)"));
    assert.ok(studioCtxSrc.includes("root.style.setProperty('--v-rubric', palette.rubric)"));
    assert.ok(studioCtxSrc.includes("root.style.setProperty('--v-rubric-soft'"));
    assert.ok(studioCtxSrc.includes("root.style.setProperty('--v-rubric-border'"));
  });

  it('contains ZERO hardcoded red/crimson hex or Tailwind classes across all 7 core liturgical display files', () => {
    const violations: string[] = [];

    for (const relPath of SEVEN_LITURGY_FILES) {
      const absPath = path.resolve(ROOT_DIR, relPath);
      const source = fs.readFileSync(absPath, 'utf8');
      for (const { label, regex } of FORBIDDEN_COLOR_PATTERNS) {
        const matches = source.match(regex);
        if (matches && matches.length > 0) {
          violations.push(`${relPath}: found forbidden "${label}" (${matches.join(', ')})`);
        }
      }
    }

    assert.deepEqual(
      violations,
      [],
      `Expected 0 hardcoded red/crimson color tokens in liturgical display files:\n${violations.join('\n')}`
    );
  });

  it('preserves vestment color swatches and strict schema version guards untouched', () => {
    assert.equal(DATA_SCHEMA_VERSION, '2026.12.28.1');
    assert.equal(BRANCH_MIGRATION_SCHEMA_VERSION, '2026.12.17.1');

    const missalSrc = fs.readFileSync(
      path.resolve(ROOT_DIR, 'src/components/liturgy/VincentianMissalWorkspace.tsx'),
      'utf8'
    );
    assert.ok(missalSrc.includes('const VESTMENT_SWATCH'), 'VESTMENT_SWATCH must remain intact');
    assert.ok(missalSrc.includes("RED: { bg: '#B91C1C', border: '#991B1B' }"));
  });

  it('renders liturgical elements via SSR using CSS theme variables (--v-rubric, --v-rubric-soft, --v-rubric-border)', () => {
    // 1. Scripture verse superscript uses --v-rubric-soft
    assert.ok(VERSE_SUP_CLASS_NAME.includes('var(--v-rubric-soft)'));
    const verseHtml = renderToStaticMarkup(
      React.createElement(ScriptureVerseText, {
        text: '1,15 Thánh Tử là hình ảnh Thiên Chúa vô hình.',
      })
    );
    assert.ok(verseHtml.includes('var(--v-rubric-soft)'));
    assert.equal(verseHtml.includes('#8b1e1e'), false);

    // 2. NO_DOXOLOGY_RUBRIC uses --v-rubric (no text-red-*)
    const noDoxHtml = renderToStaticMarkup(
      React.createElement(SingleBlockView, {
        block: {
          type: 'rubric',
          label: 'NO_DOXOLOGY_RUBRIC',
          text: '(Không đọc Vinh danh ở cuối Thánh ca này.)',
        },
        lang: 'vi',
        showRubrics: true,
        readingLayout: 'CHOIR',
      })
    );
    assert.ok(noDoxHtml.includes('text-[var(--v-rubric)]'));
    assert.equal(/text-red-\d+/.test(noDoxHtml), false);

    // 3. Roman numeral division & Reading heading use --v-rubric
    const romanHtml = renderToStaticMarkup(
      React.createElement(SingleBlockView, {
        block: { type: 'rubric', label: 'ROMAN_DIVISION', text: 'II' },
        lang: 'vi',
        showRubrics: true,
        readingLayout: 'CHOIR',
      })
    );
    assert.ok(romanHtml.includes('text-[var(--v-rubric)]'));

    const readingHeadingHtml = renderToStaticMarkup(
      React.createElement(SingleBlockView, {
        block: { type: 'rubric', label: 'READING_HEADING', text: 'Đức Ki-tô là Chủ Tể vũ trụ' },
        lang: 'vi',
        showRubrics: true,
        readingLayout: 'CHOIR',
        isReadingSection: true,
      })
    );
    assert.ok(readingHeadingHtml.includes('text-[var(--v-rubric)]'));

    // 4. Petition part 2 & Poetic Te Deum / Hymn stanzas use --v-rubric-border
    const petitionHtml = renderToStaticMarkup(
      React.createElement(SingleBlockView, {
        block: {
          type: 'verse',
          label: 'PETITION',
          lines: [
            'Lạy Chúa, Chúa là ánh sáng muôn dân,',
            'xin soi đường cho chúng con bước đi.',
          ],
          people: 'Xin Chúa thương nhận lời chúng con.',
        },
        lang: 'vi',
        showRubrics: true,
        readingLayout: 'CHOIR',
      })
    );
    assert.ok(petitionHtml.includes('var(--v-rubric-border)'));
    assert.ok(petitionHtml.includes('var(--v-rubric)'));

    const teDeumStanzaHtml = renderToStaticMarkup(
      React.createElement(SingleBlockView, {
        block: {
          type: 'verse',
          role: 'CHOIR_1',
          lines: ['Trước nhan Chúa, các tổng thần phủ phục, * Mọi thiên thần và đạo binh thiên quốc'],
        },
        lang: 'vi',
        showRubrics: true,
        readingLayout: 'CHOIR',
        isPoeticHymnSection: true,
      })
    );
    assert.ok(teDeumStanzaHtml.includes('var(--v-rubric-border)'));
    assert.ok(teDeumStanzaHtml.includes('data-liturgy-pause-marker="true"'));
    assert.ok(teDeumStanzaHtml.includes('var(--v-rubric)'));
  });
});
