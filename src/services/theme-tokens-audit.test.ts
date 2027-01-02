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
import { UI_LABELS, type SupportedLang } from '../lib/i18n';
import {
  formatCompactHeroOptionLabel,
  InDayOptionTabs,
} from '../components/liturgy/InDayOptionTabs';
import { formatCompactHeroOptionLabel as reExportedFormatCompactHeroOptionLabel } from '../components/liturgy/LiturgicalDayHeroCard';
import { CompactEditorialBanner } from '../components/common/CompactEditorialBanner';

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

  it('renders the 7-hour selector bar in LiturgyWorkspace.tsx as a unified Segmented Control with borderless inactive tabs, clean time hints, suggested-hour dot, and zero hardcoded colors', () => {
    const workspaceSrc = fs.readFileSync(
      path.resolve(ROOT_DIR, 'src/components/liturgy/LiturgyWorkspace.tsx'),
      'utf8'
    );

    const barStart = workspaceSrc.indexOf('data-testid="liturgy-hour-sticky-bar"');
    const barEnd = workspaceSrc.indexOf('{/* Main Sacred Reading Canvas');
    assert.ok(barStart > 0 && barEnd > barStart, 'Expected liturgy-hour-sticky-bar section in LiturgyWorkspace.tsx');
    const stickyBarBlock = workspaceSrc.slice(barStart, barEnd);

    // 1. Outer sticky wrapper has no double-border box classes
    assert.equal(stickyBarBlock.includes('border-y'), false, 'Outer sticky wrapper must not use border-y');
    assert.equal(stickyBarBlock.includes('lg:border'), false, 'Outer sticky wrapper must not use lg:border');
    assert.equal(stickyBarBlock.includes('lg:rounded-xl'), false, 'Outer sticky wrapper must not use lg:rounded-xl');
    assert.ok(
      stickyBarBlock.includes("color-mix(in srgb, var(--v-bg-primary) 88%, transparent)"),
      'Outer sticky wrapper must use 88% --v-bg-primary backdrop tint'
    );

    // 2. Single unified Segmented Control track + tablist with gap-1
    assert.ok(
      stickyBarBlock.includes('rounded-2xl p-1 border'),
      'Segmented Control track must use rounded-2xl p-1 border'
    );
    assert.ok(
      stickyBarBlock.includes("backgroundColor: 'var(--v-bg-secondary)'"),
      'Segmented Control track must use --v-bg-secondary'
    );
    assert.ok(
      stickyBarBlock.includes('role="tablist"'),
      'Segmented Control must preserve role="tablist"'
    );
    assert.ok(
      /\bgap-1\b/.test(stickyBarBlock) && !stickyBarBlock.includes('gap-1.5'),
      'Segmented Control tablist must use gap-1'
    );

    // 3. Individual hour tab buttons: borderless inactive, elevated active, accessible & 44px touch target
    const btnStart = stickyBarBlock.indexOf('<button');
    const btnEnd = stickyBarBlock.indexOf('</button>');
    assert.ok(btnStart > 0 && btnEnd > btnStart, 'Expected hour tab <button> inside sticky bar');
    const buttonBlock = stickyBarBlock.slice(btnStart, btnEnd);

    assert.ok(buttonBlock.includes('role="tab"'), 'Hour tab button must preserve role="tab"');
    assert.ok(buttonBlock.includes('aria-selected={isSelected}'), 'Hour tab button must preserve aria-selected');
    assert.ok(buttonBlock.includes('data-testid={`hour-tab-${tab.id}`}'), 'Hour tab button must preserve hour-tab testid');
    assert.ok(buttonBlock.includes('data-auto-current={isAutoCurrent'), 'Hour tab button must preserve data-auto-current');
    assert.ok(buttonBlock.includes('min-h-[44px]'), 'Hour tab button must preserve min-h-[44px] touch target');
    assert.ok(buttonBlock.includes('border-0'), 'Hour tab button must be borderless (border-0)');
    assert.equal(
      buttonBlock.includes('borderColor:'),
      false,
      'Individual hour tab buttons must NOT declare borderColor'
    );
    assert.ok(buttonBlock.includes('shadow-sm'), 'Active hour tab must use shadow-sm');
    assert.ok(
      buttonBlock.includes('hover:bg-[color-mix(in_srgb,var(--v-text-primary)_5%,transparent)]'),
      'Inactive hour tab must use subtle theme-variable hover tint'
    );

    // 4. Clean time hint without parentheses + suggested-hour dot
    assert.equal(
      buttonBlock.includes('({tab.timeHint})'),
      false,
      'Hour tab timeHint must NOT be wrapped in parentheses'
    );
    assert.ok(buttonBlock.includes('{tab.timeHint}'), 'Hour tab must render {tab.timeHint}');
    assert.ok(
      buttonBlock.includes('data-testid="hour-tab-suggested-dot"'),
      'Suggested hour must render hour-tab-suggested-dot indicator'
    );

    // 5. Seamless mobile scroll-edge fade
    assert.ok(
      stickyBarBlock.includes('rounded-r-2xl') &&
        stickyBarBlock.includes('linear-gradient(to left, var(--v-bg-secondary), transparent)'),
      'Mobile scroll fade must use rounded-r-2xl and --v-bg-secondary gradient'
    );

    // 6. Zero hardcoded hex or Tailwind red/gray color classes
    assert.equal(
      /#[0-9a-fA-F]{3,8}\b/.test(stickyBarBlock),
      false,
      '7-hour Segmented Control must contain ZERO hardcoded hex colors'
    );
    assert.equal(
      /\b(?:bg|text|border|ring)-(?:red|gray|slate|zinc|neutral|stone|white|black)(?:-\d{2,3})?\b/.test(
        stickyBarBlock
      ),
      false,
      '7-hour Segmented Control must contain ZERO hardcoded Tailwind color classes'
    );
  });

  it('renders Top Sub-Module Navigation Bar above LiturgicalDayHeroCard with 3 distinct tab icons, standalone Bookmarks action, 5-locale short labels, and zero hardcoded colors', () => {
    const workspaceSrc = fs.readFileSync(
      path.resolve(ROOT_DIR, 'src/components/liturgy/LiturgyWorkspace.tsx'),
      'utf8'
    );

    // 1. liturgy-submodule-nav-bar appears BEFORE <LiturgicalDayHeroCard in source order
    const navBarStart = workspaceSrc.indexOf('data-testid="liturgy-submodule-nav-bar"');
    const heroCardStart = workspaceSrc.indexOf('<LiturgicalDayHeroCard');
    assert.ok(navBarStart > 0, 'Expected data-testid="liturgy-submodule-nav-bar" in LiturgyWorkspace.tsx');
    assert.ok(heroCardStart > 0, 'Expected <LiturgicalDayHeroCard in LiturgyWorkspace.tsx');
    assert.ok(
      navBarStart < heroCardStart,
      'liturgy-submodule-nav-bar must be rendered BEFORE <LiturgicalDayHeroCard'
    );

    const navBarBlock = workspaceSrc.slice(navBarStart, heroCardStart);

    // Ensure old 4-button tablist below Hero Card was removed (only 1 liturgy-tab-hours/missal/mass occurrence)
    assert.equal(
      (workspaceSrc.match(/data-testid="liturgy-tab-hours"/g) ?? []).length,
      1,
      'Expected exactly 1 liturgy-tab-hours button in LiturgyWorkspace.tsx'
    );
    assert.equal(
      (workspaceSrc.match(/data-testid="liturgy-tab-missal"/g) ?? []).length,
      1,
      'Expected exactly 1 liturgy-tab-missal button in LiturgyWorkspace.tsx'
    );
    assert.equal(
      (workspaceSrc.match(/data-testid="liturgy-tab-mass"/g) ?? []).length,
      1,
      'Expected exactly 1 liturgy-tab-mass button in LiturgyWorkspace.tsx'
    );

    // 2. Segmented control renders the 3 content tabs using 3 DISTINCT icons (ScrollText, BookMarked, BookOpen)
    const segStart = navBarBlock.indexOf('data-testid="liturgy-submodule-segmented-control"');
    const bookmarksCommentIdx = navBarBlock.indexOf('data-testid="liturgy-tab-bookmarks"');
    assert.ok(segStart > 0 && bookmarksCommentIdx > segStart, 'Expected segmented control followed by standalone bookmarks button');

    const segmentedBlock = navBarBlock.slice(segStart, bookmarksCommentIdx);
    assert.ok(segmentedBlock.includes('role="tablist"'), 'Segmented control must have role="tablist"');

    const hoursIdx = segmentedBlock.indexOf('data-testid="liturgy-tab-hours"');
    const missalIdx = segmentedBlock.indexOf('data-testid="liturgy-tab-missal"');
    const massIdx = segmentedBlock.indexOf('data-testid="liturgy-tab-mass"');
    assert.ok(hoursIdx > 0 && missalIdx > hoursIdx && massIdx > missalIdx, 'Expected 3 content tabs in order: hours, missal, mass');

    const hoursTabBlock = segmentedBlock.slice(hoursIdx, missalIdx);
    const missalTabBlock = segmentedBlock.slice(missalIdx, massIdx);
    const massTabBlock = segmentedBlock.slice(massIdx);

    assert.ok(hoursTabBlock.includes('<ScrollText'), 'HOURS tab must use <ScrollText /> icon');
    assert.ok(missalTabBlock.includes('<BookMarked'), 'MISSAL tab must use <BookMarked /> icon');
    assert.ok(massTabBlock.includes('<BookOpen'), 'MASS tab must use <BookOpen /> icon');

    const iconMatches = segmentedBlock.match(/<(ScrollText|BookMarked|BookOpen)\b/g) ?? [];
    assert.equal(iconMatches.length, 3, 'Expected exactly 3 tab icon usages inside segmented control');
    assert.equal(new Set(iconMatches).size, 3, 'All 3 content tabs must use DISTINCT icons with no duplicates');

    // 3. Standalone Bookmarks button separated from role="tablist" with aria-label, title, and hidden sm:inline label
    const bookmarksBtnStart = navBarBlock.lastIndexOf('<button', bookmarksCommentIdx);
    const bookmarksBtnEnd = navBarBlock.indexOf('</button>', bookmarksCommentIdx);
    assert.ok(bookmarksBtnStart > 0 && bookmarksBtnEnd > bookmarksBtnStart, 'Expected standalone Bookmarks <button>');
    const bookmarksBtnBlock = navBarBlock.slice(bookmarksBtnStart, bookmarksBtnEnd);

    // Ensure the tablist container closed before the standalone Bookmarks button
    const segBlockBetween = navBarBlock.slice(segStart, bookmarksBtnStart);
    assert.ok(
      segBlockBetween.includes('</div>'),
      '3-tab role="tablist" container must close before standalone Bookmarks button'
    );
    assert.equal(
      bookmarksBtnBlock.includes('role="tab"'),
      false,
      'Standalone Bookmarks button must NOT have role="tab"'
    );
    assert.ok(bookmarksBtnBlock.includes('aria-pressed={activeSubModule === \'BOOKMARKS\'}'));
    assert.ok(bookmarksBtnBlock.includes('aria-label={'), 'Bookmarks button must define aria-label');
    assert.ok(bookmarksBtnBlock.includes('title={'), 'Bookmarks button must define title');
    assert.ok(
      bookmarksBtnBlock.includes('<Bookmark'),
      'Bookmarks button must render <Bookmark /> icon'
    );
    assert.ok(
      bookmarksBtnBlock.includes('<span className="hidden sm:inline">{uiLabel(lang, \'tabBookmarks\')}</span>'),
      'Bookmarks button must hide text label on mobile with hidden sm:inline'
    );

    // 4. UI_LABELS defines tabHoursShort, tabMissalShort, tabMassShort across all 5 locales with key parity
    const fiveLocales: SupportedLang[] = ['vi', 'en', 'fr', 'es', 'it'];
    const expectedShortLabels: Record<SupportedLang, { tabHoursShort: string; tabMissalShort: string; tabMassShort: string }> = {
      vi: { tabHoursShort: 'Giờ Kinh', tabMissalShort: 'Sách Lễ', tabMassShort: 'Bài Đọc' },
      en: { tabHoursShort: 'Hours', tabMissalShort: 'Missal', tabMassShort: 'Readings' },
      fr: { tabHoursShort: 'Heures', tabMissalShort: 'Missel', tabMassShort: 'Lectures' },
      es: { tabHoursShort: 'Horas', tabMissalShort: 'Misal', tabMassShort: 'Lecturas' },
      it: { tabHoursShort: 'Ore', tabMissalShort: 'Messale', tabMassShort: 'Letture' },
    };
    const viKeys = Object.keys(UI_LABELS.vi).sort();
    for (const locale of fiveLocales) {
      assert.equal(UI_LABELS[locale].tabHoursShort, expectedShortLabels[locale].tabHoursShort);
      assert.equal(UI_LABELS[locale].tabMissalShort, expectedShortLabels[locale].tabMissalShort);
      assert.equal(UI_LABELS[locale].tabMassShort, expectedShortLabels[locale].tabMassShort);
      assert.deepEqual(
        Object.keys(UI_LABELS[locale]).sort(),
        viKeys,
        `UI_LABELS[${locale}] must maintain 100% key parity with UI_LABELS.vi`
      );
    }

    // 5. Zero hardcoded hex colors or Tailwind text-red-*/border-red-*/bg-red-* classes in the new bar
    assert.equal(
      /#[0-9a-fA-F]{3,8}\b/.test(navBarBlock),
      false,
      'Top Sub-Module Navigation Bar must contain ZERO hardcoded hex colors'
    );
    assert.equal(
      /\b(?:text|border|bg)-red-\d{2,3}\b/.test(navBarBlock),
      false,
      'Top Sub-Module Navigation Bar must contain ZERO Tailwind red-* classes'
    );
  });

  it('implements all 5 Mobile UI/UX Polish Upgrades cleanly with 5-locale parity and zero hardcoded red colors', () => {
    // 1. App.tsx hides header open-studio-btn on mobile (< md) while keeping md+ desktop/tablet intact
    const appSrc = fs.readFileSync(path.resolve(ROOT_DIR, 'src/App.tsx'), 'utf8');
    const studioBtnIdx = appSrc.indexOf('data-testid="open-studio-btn"');
    assert.ok(studioBtnIdx > 0, 'Expected open-studio-btn in src/App.tsx');
    const studioBtnEnd = appSrc.indexOf('</button>', studioBtnIdx);
    const studioBtnBlock = appSrc.slice(studioBtnIdx, studioBtnEnd);
    assert.ok(
      studioBtnBlock.includes('hidden md:inline-flex'),
      'open-studio-btn must use hidden md:inline-flex to hide on mobile (< md)'
    );

    // 2A. InDayOptionTabs uses justify-start + overflow-x-auto (never justify-center) and formatCompactHeroOptionLabel strips verbose prefixes
    const inDayTabsSrc = fs.readFileSync(
      path.resolve(ROOT_DIR, 'src/components/liturgy/InDayOptionTabs.tsx'),
      'utf8'
    );
    const tabsGroupIdx = inDayTabsSrc.indexOf('data-testid="in-day-option-tabs"');
    assert.ok(tabsGroupIdx > 0, 'Expected data-testid="in-day-option-tabs" in InDayOptionTabs.tsx');
    const tabsGroupTagEnd = inDayTabsSrc.indexOf('>', tabsGroupIdx);
    const tabsGroupTag = inDayTabsSrc.slice(tabsGroupIdx, tabsGroupTagEnd);
    assert.ok(tabsGroupTag.includes('flex-nowrap sm:flex-wrap'));
    assert.ok(tabsGroupTag.includes('justify-start'));
    assert.ok(tabsGroupTag.includes('overflow-x-auto'));
    assert.ok(tabsGroupTag.includes('scrollbar-none'));
    assert.ok(tabsGroupTag.includes('w-full max-w-full'));
    assert.equal(
      tabsGroupTag.includes('justify-center'),
      false,
      'in-day-option-tabs must NEVER use justify-center on an overflow-x-auto container'
    );

    assert.equal(
      reExportedFormatCompactHeroOptionLabel,
      formatCompactHeroOptionLabel,
      'LiturgicalDayHeroCard.tsx must re-export formatCompactHeroOptionLabel'
    );
    assert.equal(
      formatCompactHeroOptionLabel(
        'Ngày thường trong mùa (Ngày thứ 7 trong Tuần Bát Nhật Giáng Sinh)'
      ),
      'Ngày thứ 7 trong Tuần Bát Nhật Giáng Sinh'
    );
    assert.equal(
      formatCompactHeroOptionLabel('Lịch chung: Thánh Silvestrô I, giáo hoàng'),
      'Thánh Silvestrô I, giáo hoàng'
    );
    assert.equal(
      formatCompactHeroOptionLabel('General Calendar: Saint Sylvester I, Pope'),
      'Saint Sylvester I, Pope'
    );
    assert.equal(
      formatCompactHeroOptionLabel('Calendrier général : Saint Sylvestre Ier'),
      'Saint Sylvestre Ier'
    );
    assert.equal(
      formatCompactHeroOptionLabel('Calendario general: San Silvestre I, papa'),
      'San Silvestre I, papa'
    );
    assert.equal(
      formatCompactHeroOptionLabel('Calendario generale: San Silvestro I, papa'),
      'San Silvestro I, papa'
    );
    assert.equal(
      formatCompactHeroOptionLabel('Thánh Vinh Sơn Phaolô'),
      'Thánh Vinh Sơn Phaolô'
    );

    const renderedTabsHtml = renderToStaticMarkup(
      React.createElement(InDayOptionTabs, {
        lang: 'vi',
        selectedOptionId: 'opt-1',
        onSelect: () => {},
        options: [
          {
            optionId: 'opt-1',
            label: 'Ngày thường trong mùa (Ngày thứ 7 trong Tuần Bát Nhật Giáng Sinh)',
            optionType: 'SEASONAL_WEEKDAY',
            celebrationId: 'c1',
            celebrationSlug: 'christmas-octave-d7',
            title: 'Ngày thứ 7 trong Tuần Bát Nhật Giáng Sinh',
            rankCode: 'SEASONAL_WEEKDAY',
            rankLabel: 'Trong Tuần Bát Nhật',
            liturgicalColor: 'WHITE',
            linkedSaintIds: [],
          },
          {
            optionId: 'opt-2',
            label: 'Lịch chung: Thánh Silvestrô I, giáo hoàng',
            optionType: 'GENERAL_MEMORIAL',
            celebrationId: 'c2',
            celebrationSlug: 'st-sylvester-i',
            title: 'Thánh Silvestrô I, giáo hoàng',
            rankCode: 'OPTIONAL_MEMORIAL',
            rankLabel: 'Lễ nhớ tùy chọn',
            liturgicalColor: 'WHITE',
            linkedSaintIds: [],
          },
        ],
      })
    );
    assert.ok(
      renderedTabsHtml.includes(
        'max-w-[230px] sm:max-w-[320px] truncate">Ngày thứ 7 trong Tuần Bát Nhật Giáng Sinh</span>'
      ),
      'Chip must display compact label'
    );
    assert.ok(
      renderedTabsHtml.includes(
        'title="Ngày thường trong mùa (Ngày thứ 7 trong Tuần Bát Nhật Giáng Sinh) · Trong Tuần Bát Nhật"'
      ),
      'Chip title must retain original full opt.label'
    );
    assert.ok(
      renderedTabsHtml.includes(
        'aria-label="Lịch chung: Thánh Silvestrô I, giáo hoàng · Lễ nhớ tùy chọn'
      ),
      'Chip aria-label must retain original full opt.label'
    );

    // 2B. LiturgyWorkspace.tsx has snap-x + snap-mandatory + scroll-smooth + snap-center + horizontal centering scrollTo
    const workspaceSrc = fs.readFileSync(
      path.resolve(ROOT_DIR, 'src/components/liturgy/LiturgyWorkspace.tsx'),
      'utf8'
    );
    const barStart = workspaceSrc.indexOf('data-testid="liturgy-hour-sticky-bar"');
    const barEnd = workspaceSrc.indexOf('{/* Main Sacred Reading Canvas');
    const stickyBarBlock = workspaceSrc.slice(barStart, barEnd);
    assert.ok(stickyBarBlock.includes('ref={hourTrackRef}'), 'role="tablist" must attach ref={hourTrackRef}');
    assert.ok(
      stickyBarBlock.includes('snap-x snap-mandatory scroll-smooth'),
      '7-hour tablist must include snap-x snap-mandatory scroll-smooth'
    );
    assert.ok(stickyBarBlock.includes('snap-center'), 'Each hour tab button must use snap-center');
    assert.ok(stickyBarBlock.includes('data-hour={tab.id}'), 'Each hour tab button must include data-hour={tab.id}');
    assert.ok(
      workspaceSrc.includes('const hourTrackRef = useRef<HTMLDivElement | null>(null);'),
      'LiturgyWorkspace.tsx must declare hourTrackRef'
    );
    assert.ok(
      workspaceSrc.includes('track.scrollTo({') &&
        workspaceSrc.includes('activeBtn.offsetLeft - (track.clientWidth - activeBtn.clientWidth) / 2'),
      'LiturgyWorkspace.tsx must horizontally center active hour tab via track.scrollTo without scrolling vertical page'
    );

    // 3. VincentianMissalWorkspace.tsx uses single-row horizontal scroll on missal-month-filter-bar
    const missalSrc = fs.readFileSync(
      path.resolve(ROOT_DIR, 'src/components/liturgy/VincentianMissalWorkspace.tsx'),
      'utf8'
    );
    const monthBarIdx = missalSrc.indexOf('data-testid="missal-month-filter-bar"');
    assert.ok(monthBarIdx > 0, 'Expected data-testid="missal-month-filter-bar" in VincentianMissalWorkspace.tsx');
    const monthBarBlock = missalSrc.slice(monthBarIdx, monthBarIdx + 1200);
    assert.ok(monthBarBlock.includes('flex-nowrap'));
    assert.ok(monthBarBlock.includes('overflow-x-auto'));
    assert.ok(monthBarBlock.includes('scrollbar-none'));
    assert.ok(monthBarBlock.includes('whitespace-nowrap'));
    assert.ok(monthBarBlock.includes('snap-x'));
    assert.ok(monthBarBlock.includes('snap-start shrink-0 px-2 py-1'));

    // 4A. HeritageWorkspace.tsx renders short mobile labels on heritage-subtab-bar
    const heritageSrc = fs.readFileSync(
      path.resolve(ROOT_DIR, 'src/components/heritage/HeritageWorkspace.tsx'),
      'utf8'
    );
    assert.ok(heritageSrc.includes('data-testid="heritage-subtab-bar"'));
    assert.ok(heritageSrc.includes("uiLabel(lang, 'heritageTabLibraryShort')"));
    assert.ok(heritageSrc.includes("uiLabel(lang, 'heritageTabSaintsShort')"));
    assert.ok(heritageSrc.includes("uiLabel(lang, 'heritageTabSuperiorsShort')"));
    assert.ok(heritageSrc.includes("uiLabel(lang, 'heritageTabProvincesShort')"));
    assert.ok(heritageSrc.includes('<span className="sm:hidden">{tab.mobileLabel}</span>'));
    assert.ok(heritageSrc.includes('<span className="hidden sm:inline">{tab.label}</span>'));
    assert.ok(heritageSrc.includes('space-y-4 sm:space-y-6 pb-10'));

    // 4B. CompactEditorialBanner.tsx keeps min-h-0 md:min-h-[180px] and hidden md:block on right-column artwork
    const bannerSrc = fs.readFileSync(
      path.resolve(ROOT_DIR, 'src/components/common/CompactEditorialBanner.tsx'),
      'utf8'
    );
    assert.ok(bannerSrc.includes('min-h-0 md:min-h-[180px]'));
    assert.ok(bannerSrc.includes('hidden md:block md:col-span-4 relative md:min-h-[180px]'));
    assert.ok(bannerSrc.includes('w-12 h-12 sm:w-14 sm:h-14 rounded-xl object-cover shrink-0 md:hidden'));
    assert.equal(bannerSrc.includes('h-24 sm:h-28'), false, 'Stacked mobile image strip must be removed');
    assert.equal(/#[0-9a-fA-F]{3,8}\b/.test(bannerSrc), false, 'CompactEditorialBanner must have 0 hardcoded hex colors');
    assert.equal(/\b(?:text|border|bg)-red-\d{2,3}\b/.test(bannerSrc), false, 'CompactEditorialBanner must have 0 Tailwind red-* classes');

    const bannerWithImageHtml = renderToStaticMarkup(
      React.createElement(CompactEditorialBanner, {
        eyebrow: 'Di Sản Vinh Sơn',
        title: 'Các Thánh & Chân Phước',
        description: 'Kho tư liệu lịch sử và tiểu sử.',
        imageUrl: '/logo-sv.png',
        imageAlt: 'Biểu tượng Vinh Sơn',
      })
    );
    assert.ok(bannerWithImageHtml.includes('min-h-0 md:min-h-[180px]'));
    assert.ok(bannerWithImageHtml.includes('hidden md:block md:col-span-4 relative md:min-h-[180px]'));
    assert.ok(bannerWithImageHtml.includes('w-12 h-12 sm:w-14 sm:h-14 rounded-xl object-cover shrink-0 md:hidden'));

    const bannerFallbackHtml = renderToStaticMarkup(
      React.createElement(CompactEditorialBanner, {
        eyebrow: 'Di Sản Vinh Sơn',
        title: 'Các Thánh & Chân Phước',
        description: 'Kho tư liệu lịch sử và tiểu sử.',
        imageUrl: '',
        imageAlt: 'Biểu tượng Vinh Sơn',
      })
    );
    assert.ok(bannerFallbackHtml.includes('w-12 h-12 sm:w-14 sm:h-14 rounded-xl shrink-0 md:hidden'));

    // 5. i18n.ts 100% 5-language key parity and exact placeholders & short Heritage sub-tab labels
    const fiveLocales: SupportedLang[] = ['vi', 'en', 'fr', 'es', 'it'];
    const viKeys = Object.keys(UI_LABELS.vi).sort();
    for (const locale of fiveLocales) {
      assert.deepEqual(
        Object.keys(UI_LABELS[locale]).sort(),
        viKeys,
        `UI_LABELS[${locale}] must have 100% key parity with UI_LABELS.vi`
      );
      assert.ok(UI_LABELS[locale].heritageTabLibraryShort);
      assert.ok(UI_LABELS[locale].heritageTabSaintsShort);
      assert.ok(UI_LABELS[locale].heritageTabSuperiorsShort);
      assert.ok(UI_LABELS[locale].heritageTabProvincesShort);
    }

    assert.equal(UI_LABELS.vi.missalSearchPlaceholder, 'Tìm tên Thánh hoặc ngày lễ...');
    assert.equal(UI_LABELS.en.missalSearchPlaceholder, 'Search saint or feast date...');
    assert.equal(UI_LABELS.fr.missalSearchPlaceholder, 'Rechercher un saint ou une fête...');
    assert.equal(UI_LABELS.es.missalSearchPlaceholder, 'Buscar santo o fiesta...');
    assert.equal(UI_LABELS.it.missalSearchPlaceholder, 'Cerca santo o festa...');

    assert.equal(UI_LABELS.vi.prayersSearchPlaceholder, 'Tìm bài kinh, lời cầu...');
    assert.equal(UI_LABELS.en.prayersSearchPlaceholder, 'Search prayers, devotions...');
    assert.equal(UI_LABELS.fr.prayersSearchPlaceholder, 'Rechercher une prière...');
    assert.equal(UI_LABELS.es.prayersSearchPlaceholder, 'Buscar oración, plegaria...');
    assert.equal(UI_LABELS.it.prayersSearchPlaceholder, 'Cerca preghiera, invocazione...');
  });

  it('uses Mobile Inline Accordion (< md) in HeritagePrayersView.tsx while preserving Desktop 2-Column Split View (md+) and 100% 4-theme CSS variables', () => {
    const prayersSrc = fs.readFileSync(
      path.resolve(ROOT_DIR, 'src/components/heritage/HeritagePrayersView.tsx'),
      'utf8'
    );

    // 1. Inline mobile accordion elements & accessibility
    assert.ok(
      prayersSrc.includes('data-testid={`prayer-accordion-item-${prayer.slug}`}'),
      'HeritagePrayersView.tsx must wrap each prayer card with prayer-accordion-item-*'
    );
    assert.ok(
      prayersSrc.includes('data-testid={`prayer-accordion-content-${prayer.slug}`}'),
      'HeritagePrayersView.tsx must render inline mobile body with prayer-accordion-content-*'
    );
    assert.ok(
      prayersSrc.includes('aria-expanded={isMobileExpanded}'),
      'Prayer accordion header button must expose aria-expanded={isMobileExpanded}'
    );
    assert.ok(
      prayersSrc.includes('ChevronDown') && prayersSrc.includes('<ChevronDown'),
      'Prayer accordion header must render ChevronDown indicator'
    );
    assert.equal(
      prayersSrc.includes('ArrowLeft') || prayersSrc.includes('ChevronRight'),
      false,
      'HeritagePrayersView.tsx must replace ArrowLeft/ChevronRight with ChevronDown'
    );

    // 2. Old mobile master-detail sticky bar completely removed
    assert.equal(
      prayersSrc.includes('mobile-prayers-back-btn'),
      false,
      'HeritagePrayersView.tsx must remove mobile-prayers-back-btn'
    );
    assert.equal(
      prayersSrc.includes('mobile-prayer-quick-select'),
      false,
      'HeritagePrayersView.tsx must remove mobile-prayer-quick-select'
    );
    assert.equal(
      prayersSrc.includes('mobile-prayer-sticky-bar'),
      false,
      'HeritagePrayersView.tsx must remove mobile-prayer-sticky-bar'
    );
    assert.ok(
      prayersSrc.includes('hiddenOnMobile={false}'),
      'CompactEditorialBanner must remain visible on both mobile and desktop'
    );

    // 3. Desktop 2-column split view 100% preserved + compact CopyLinkButton inside expanded mobile body
    assert.ok(
      prayersSrc.includes('md:col-span-4'),
      'Left prayer list pane must preserve md:col-span-4'
    );
    assert.ok(
      prayersSrc.includes('hidden md:block md:col-span-8'),
      'Desktop right reader pane must preserve hidden md:block md:col-span-8'
    );
    const mobileContentStart = prayersSrc.indexOf(
      'data-testid={`prayer-accordion-content-${prayer.slug}`}'
    );
    const desktopArticleStart = prayersSrc.indexOf('data-testid="prayer-reader-pane"');
    assert.ok(
      mobileContentStart > 0 && desktopArticleStart > mobileContentStart,
      'Expanded mobile accordion content must appear inside left list pane before desktop reader pane'
    );
    const mobileContentBlock = prayersSrc.slice(mobileContentStart, desktopArticleStart);
    assert.ok(
      mobileContentBlock.includes('<CopyLinkButton') &&
        mobileContentBlock.includes('compact') &&
        mobileContentBlock.includes('testId={`prayer-copy-link-mobile-${prayer.slug}`}'),
      'Expanded mobile body must include compact CopyLinkButton with prayer-copy-link-mobile-* testId'
    );
    assert.ok(
      mobileContentBlock.includes('<StructuredLiturgyRenderer') &&
        mobileContentBlock.includes('enablePsalmodyClosure={false}'),
      'Expanded mobile body must render StructuredLiturgyRenderer with enablePsalmodyClosure={false}'
    );

    // 4. 100% 4-theme CSS variables (zero hardcoded hex or Tailwind red/gray color classes)
    assert.equal(
      /#[0-9a-fA-F]{3,8}\b/.test(prayersSrc),
      false,
      'HeritagePrayersView.tsx must contain ZERO hardcoded hex colors'
    );
    assert.equal(
      /\b(?:bg|text|border|ring|divide)-(?:red|gray|slate|zinc|neutral|stone|white|black)(?:-\d{2,3})?\b/.test(
        prayersSrc
      ),
      false,
      'HeritagePrayersView.tsx must contain ZERO hardcoded Tailwind red/gray color classes'
    );
  });
});



