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
import {
  SingleBlockView,
  StructuredLiturgyRenderer,
} from '../components/liturgy/StructuredLiturgyRenderer';
import { CANONICAL_TE_DEUM_SECTION } from './liturgical-slot-inheritance';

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

  it('renders full CANONICAL_TE_DEUM_SECTION with ONE continuous border-l-2 poetic-group, multi-line stanza <p> tags, clean punctuation, and --v-rubric pause markers', () => {
    for (const layout of ['CHOIR', 'FOCUS'] as const) {
      const html = renderToStaticMarkup(
        React.createElement(StructuredLiturgyRenderer, {
          primaryBlocks: CANONICAL_TE_DEUM_SECTION.blocksByLang.vi,
          sectionTitle: CANONICAL_TE_DEUM_SECTION.titleByLang.vi,
          overrideLang: 'vi',
          overrideShowRubrics: true,
          overrideReadingLayout: layout,
        })
      );

      // 1. Exactly ONE poetic-group wrapper with border-l-2 and --v-rubric-border wrapping all 14 stanzas
      const poeticGroups = html.match(/data-liturgy-block="poetic-group"/g) ?? [];
      assert.equal(
        poeticGroups.length,
        1,
        `[${layout}] Expected exactly 1 poetic-group wrapper for Te Deum`
      );

      const borderLeftMatches = html.match(/\bborder-l-2\b/g) ?? [];
      assert.equal(
        borderLeftMatches.length,
        1,
        `[${layout}] Expected border-l-2 ONLY on outer poetic-group (0 inside individual stanzas)`
      );

      const poeticGroupTagMatch = html.match(/<div[^>]*data-liturgy-block="poetic-group"[^>]*>/);
      assert.ok(poeticGroupTagMatch, `[${layout}] Expected poetic-group opening tag`);
      assert.ok(poeticGroupTagMatch[0].includes('border-l-2'));
      assert.ok(poeticGroupTagMatch[0].includes('var(--v-rubric-border)'));

      const stanzaMatches = html.match(/<div[^>]*data-liturgy-block="stanza"[^>]*>/g) ?? [];
      assert.equal(stanzaMatches.length, 14, `[${layout}] Expected all 14 Te Deum stanzas`);
      for (const stanzaTag of stanzaMatches) {
        assert.equal(
          stanzaTag.includes('border-l-2'),
          false,
          `[${layout}] Individual stanza inside poetic-group must NOT have border-l-2: ${stanzaTag}`
        );
        assert.equal(
          stanzaTag.includes('my-3'),
          false,
          `[${layout}] Individual stanza inside poetic-group must NOT have my-3: ${stanzaTag}`
        );
        assert.equal(
          /\bpl-(?:3\.5|5)\b/.test(stanzaTag),
          false,
          `[${layout}] Individual stanza inside poetic-group must NOT have pl-3.5/pl-5: ${stanzaTag}`
        );
      }

      // 2. Each stanza splits into distinct <p> lines with clean Vietnamese punctuation
      const stanzaContents = [
        ...html.matchAll(/data-liturgy-block="stanza"[\s\S]*?<div class="font-reader space-y-1">([\s\S]*?)<\/div><\/div>/g),
      ].map((m) => m[1]);
      assert.equal(stanzaContents.length, 14);

      const stanza1Lines = stanzaContents[0].match(/<p\b[^>]*>[\s\S]*?<\/p>/g) ?? [];
      assert.equal(stanza1Lines.length, 3, 'Stanza 1 must render 3 poetic <p> lines');
      assert.ok(stanza1Lines[0].includes('Lạy Thiên Chúa,'));
      assert.ok(stanza1Lines[1].includes('Chúng con xin ca ngợi hát mừng,'));
      assert.ok(stanza1Lines[2].includes('Tuyên xưng Ngài là Đức Chúa.'));

      const stanza3Lines = stanzaContents[2].match(/<p\b[^>]*>[\s\S]*?<\/p>/g) ?? [];
      assert.equal(stanza3Lines.length, 4, 'Stanza 3 must render 4 poetic <p> lines');
      assert.ok(
        stanza3Lines[3].includes('Chẳng khi ngừng vang dậy tiếng tung hô:'),
        'Stanza 3 line 4 must end with "tung hô:" without extra space before colon'
      );

      const stanza4Lines = stanzaContents[3].match(/<p\b[^>]*>[\s\S]*?<\/p>/g) ?? [];
      assert.equal(stanza4Lines.length, 3, 'Stanza 4 must render 3 poetic <p> lines');
      assert.ok(stanza4Lines[0].includes('Thánh! Thánh! Chí Thánh!'));

      assert.equal(html.includes(' :'), false, 'Te Deum must not contain stray space before ":"');
      assert.equal(html.includes(' !'), false, 'Te Deum must not contain stray space before "!"');

      // 3. Pause markers (*) render with data-liturgy-pause-marker="true" and var(--v-rubric), zero hardcoded hex
      const pauseMarkers = html.match(/<span[^>]*data-liturgy-pause-marker="true"[^>]*>\*<\/span>/g) ?? [];
      assert.equal(pauseMarkers.length, 2, 'Expected 2 liturgical "*" pause markers in Vietnamese Te Deum');
      for (const marker of pauseMarkers) {
        assert.ok(marker.includes('var(--v-rubric)'));
      }
      for (const { label, regex } of FORBIDDEN_COLOR_PATTERNS) {
        assert.equal(
          regex.test(html),
          false,
          `[${layout}] Rendered Te Deum HTML must not contain forbidden hardcoded color "${label}"`
        );
      }
    }

    // Also verify non-stanza blocks (rubric note + responsories in EN Te Deum) render OUTSIDE poetic-group
    const enHtml = renderToStaticMarkup(
      React.createElement(StructuredLiturgyRenderer, {
        primaryBlocks: CANONICAL_TE_DEUM_SECTION.blocksByLang.en,
        sectionTitle: CANONICAL_TE_DEUM_SECTION.titleByLang.en,
        overrideLang: 'en',
        overrideShowRubrics: true,
        overrideReadingLayout: 'CHOIR',
      })
    );
    const enPoeticGroups = enHtml.match(/data-liturgy-block="poetic-group"/g) ?? [];
    assert.equal(enPoeticGroups.length, 1);
    const enGroupEndIdx = enHtml.indexOf('The concluding part of the hymn may be omitted.');
    assert.ok(enGroupEndIdx > 0);
    // The 9 stanzas are inside the poetic-group and the note/responses follow outside it
    const enBorderLefts = enHtml.match(/\bborder-l-2\b/g) ?? [];
    assert.equal(enBorderLefts.length, 1);
  });

  it('uses universal text-justify on reading prose paragraphs across all viewports and strict text-left on poetry/psalm blocks with zero hardcoded red colors', () => {
    // 1. ScriptureReadingParagraphs inside StructuredLiturgyRenderer (isReadingSection)
    const readingHtml = renderToStaticMarkup(
      React.createElement(StructuredLiturgyRenderer, {
        primaryBlocks: [
          { type: 'rubric', label: 'READING_HEADING', text: 'Anointed to bring good news' },
          { type: 'rubric', label: 'READING_SOURCE', text: 'From the book of the prophet Isaiah' },
          {
            type: 'paragraph',
            text: '1 The Spirit of the Lord is on me, because he has anointed me to preach good news to the humble.',
          },
          {
            type: 'paragraph',
            text: '2 He has sent me to bind up the brokenhearted and to proclaim liberty to the captives.',
          },
        ],
        sectionTitle: 'First Reading',
        isReadingSection: true,
        overrideLang: 'en',
        overrideShowRubrics: true,
        overrideReadingLayout: 'CHOIR',
      })
    );
    assert.ok(/(?<!md:)text-justify\b/.test(readingHtml), 'ScriptureReadingParagraphs must use bare text-justify across all viewports');
    assert.equal(readingHtml.includes('md:text-justify'), false, 'Reading prose must NOT restrict text-justify with md: prefix');

    // 2. Plain reading body paragraph rendered directly via SingleBlockView (isReadingSection)
    const singleReadingParaHtml = renderToStaticMarkup(
      React.createElement(SingleBlockView, {
        block: {
          type: 'paragraph',
          text: 'Our daily work is to do the will of God with a cheerful and peaceful heart.',
        },
        lang: 'en',
        showRubrics: true,
        readingLayout: 'CHOIR',
        isReadingSection: true,
      })
    );
    assert.ok(/(?<!md:)text-justify\b/.test(singleReadingParaHtml), 'SingleBlockView reading paragraph must use bare text-justify across all viewports');
    assert.equal(singleReadingParaHtml.includes('md:text-justify'), false, 'SingleBlockView reading paragraph must NOT use md:text-justify');

    // 3. Poetic blocks (Hymn poetic-group, Psalm stanzas, Antiphons, Te Deum) remain strictly text-left (never text-justify) and 0 hardcoded red colors
    const hymnHtml = renderToStaticMarkup(
      React.createElement(StructuredLiturgyRenderer, {
        primaryBlocks: [
          {
            type: 'verse',
            role: 'CHOIR_1',
            lines: ['Bethlehem, of noblest cities', 'none can once with thee compare;'],
          },
          {
            type: 'verse',
            role: 'CHOIR_2',
            lines: ['thou alone the Lord from heaven', 'didst for us incarnate bear.'],
          },
        ],
        sectionTitle: 'Hymn',
        overrideLang: 'en',
        overrideShowRubrics: true,
        overrideReadingLayout: 'CHOIR',
      })
    );
    assert.ok(hymnHtml.includes('data-liturgy-block="poetic-group"'));
    assert.ok(hymnHtml.includes('text-left'));
    assert.equal(hymnHtml.includes('text-justify'), false, 'Hymn poetic blocks must never use text-justify');

    const psalmHtml = renderToStaticMarkup(
      React.createElement(StructuredLiturgyRenderer, {
        primaryBlocks: [
          { type: 'antiphon', label: 'Ant. 1', text: 'Lift up your gates, O ancient doors.' },
          {
            type: 'verse',
            role: 'CHOIR_1',
            lines: ['The Lord’s is the earth and its fullness, *', 'the world and all its peoples.'],
          },
          {
            type: 'verse',
            role: 'CHOIR_2',
            lines: ['It is he who set it on the seas; *', 'on the waters he made it firm.'],
          },
        ],
        sectionTitle: 'Psalmody · Psalm 24',
        overrideLang: 'en',
        overrideShowRubrics: true,
        overrideReadingLayout: 'CHOIR',
      })
    );
    assert.ok(psalmHtml.includes('data-liturgy-block="stanza"'));
    assert.ok(psalmHtml.includes('text-left'));
    assert.equal(psalmHtml.includes('text-justify'), false, 'Psalm stanzas must never use text-justify');

    const combinedHtml = `${readingHtml}\n${singleReadingParaHtml}\n${hymnHtml}\n${psalmHtml}`;
    for (const { label, regex } of FORBIDDEN_COLOR_PATTERNS) {
      assert.equal(
        regex.test(combinedHtml),
        false,
        `Rendered reading/poetry HTML must not contain forbidden hardcoded color "${label}"`
      );
    }
  });

  it('hides kpvSourcePrefix and missalSourcePrefix from LiturgyWorkspace prayer reading screens while keeping sourceLabel metadata and modal/drawer credits intact', () => {
    const workspaceSrc = fs.readFileSync(
      path.resolve(ROOT_DIR, 'src/components/liturgy/LiturgyWorkspace.tsx'),
      'utf8'
    );
    assert.equal(
      workspaceSrc.includes('kpvSourcePrefix'),
      false,
      'LiturgyWorkspace.tsx must not render kpvSourcePrefix on the Hours reading screen'
    );
    assert.equal(
      workspaceSrc.includes('missalSourcePrefix'),
      false,
      'LiturgyWorkspace.tsx must not render missalSourcePrefix on the Mass Readings screen'
    );
    assert.equal(
      workspaceSrc.includes('lectionaryResult.sourceLabel'),
      false,
      'LiturgyWorkspace.tsx must not render lectionaryResult.sourceLabel on the Mass Readings screen'
    );

    // Data layer & credits modal/drawer remain intact
    const kpvLoaderSrc = fs.readFileSync(
      path.resolve(ROOT_DIR, 'src/lib/kpv-book-loader.ts'),
      'utf8'
    );
    assert.ok(kpvLoaderSrc.includes('sourceLabel'), 'kpv-book-loader.ts must retain sourceLabel metadata');

    const lectionaryLoaderSrc = fs.readFileSync(
      path.resolve(ROOT_DIR, 'src/lib/lectionary-loader.ts'),
      'utf8'
    );
    assert.ok(
      lectionaryLoaderSrc.includes('sourceLabel'),
      'lectionary-loader.ts must retain sourceLabel metadata'
    );
  });
});

