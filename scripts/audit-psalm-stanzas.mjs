#!/usr/bin/env node
/**
 * Psalm & Canticle Stanza Integrity Audit & Cleanup Script
 *
 * Scans EVERY JSON file and EVERY Psalm/Canticle (plus Melody: rubrics & alleuia typos)
 * across BOTH:
 *   - public/data/kpv-book-en/*.json (EN)
 *   - public/data/kpv-book/*.json    (VI)
 *
 * Detects (and with `--fix`, repairs in-place while preserving 100% verbatim wording):
 *   1. Orphan 1-line `verse` blocks inside Psalm/Canticle sections
 *      (e.g. Psalm 63 in season-advent-christmas.json, Psalm 86 in compline.json, etc.).
 *   2. Misclassified 1-line `verse` blocks:
 *      - Psalm 119 Hebrew letter headings (`II (Beth)`, `VI (Vau)`, `XVIII (Sade)`, ...) -> `PSALM_HEADER`
 *      - Standalone Latin incipits (`Laudate, pueri`, `Lauda, Jerusalem`, ...) -> `PSALM_HEADER`
 *      - Rubric instructions (`Melody:...`, `If this feast...`, `see p. ...`) -> `rubric`
 *      - Antiphon lines (`Antiphon:...`, `Antiphon on Psalms:...`, `Antiphon ...`) -> `antiphon`
 *   3. Glued trailing `"Glory..."` / `"Glory Be..."` suffixes on verse/paragraph/antiphon lines.
 *   4. Misspelling `"alleuia"` -> `"alleluia"`.
 *
 * Usage:
 *   npx tsx scripts/audit-psalm-stanzas.mjs          # audit only (exit 1 if any issue found)
 *   npx tsx scripts/audit-psalm-stanzas.mjs --fix    # repair JSON files in-place & report counts
 */

import fs from 'node:fs';
import path from 'node:path';
import {
  isPsalmLatinIncipitLine,
  isPsalmOrCanticleTitle,
  isIntercessionsTitle,
  isResponsoryTitle,
  reclassifyAndMergeOrphanPsalmVerses,
} from '../src/lib/liturgy-block-format';

const ROOT_DIR = process.cwd();
const EN_DIR = path.resolve(ROOT_DIR, 'public/data/kpv-book-en');
const VI_DIR = path.resolve(ROOT_DIR, 'public/data/kpv-book');

const GOSPEL_CANTICLE_ANTIPHON_SECTION_RE =
  /^(?:Tc\s+Tin\s+Mừng(?:\s+ĐC\b.*|\s*$)|Điệp\s+ca\s+Thánh\s+ca\s+Tin\s+Mừng|Gospel\s+Canticle\s+Antiphon)/i;

const HEBREW_TITLE_RE = /^[IVX]{1,5}\s*\([A-Za-zÀ-ỹ'’-]{2,18}\)$/i;
const MISCLASSIFIED_RUBRIC_RE =
  /^(?:Melody\s*:|If\s+this\s+feast\b|See\s+(?:p\.|page|Psalm)\b|Psalms?\s+and\s+canticle\s+see\b)|\bsee\s+p\.\s*\d+/i;
const MISCLASSIFIED_ANTIPHON_RE =
  /^(?:Antiphon(?:\s+on\s+Psalms?)?|Antienne|Antífona|Antifona|Điệp\s+ca)\s*(?::\s*|\s+(?=[A-ZÀ-ỸĐ"“«]))(.+)$/i;
const TRAILING_GLORY_RE = /\s*Glory(?:\s+Be)?\.\.\.\s*$/i;
const ALLEUIA_TYPO_RE = /\balleuia\b/gi;

function isTargetPsalmOrCanticleSection(title) {
  if (typeof title !== 'string') return false;
  const trimmed = title.trim();
  if (!trimmed) return false;
  if (!isPsalmOrCanticleTitle(trimmed)) return false;
  if (isIntercessionsTitle(trimmed) || isResponsoryTitle(trimmed)) return false;
  if (GOSPEL_CANTICLE_ANTIPHON_SECTION_RE.test(trimmed)) return false;
  return true;
}

function fixAlleuia(str) {
  if (typeof str !== 'string' || !ALLEUIA_TYPO_RE.test(str)) return str;
  ALLEUIA_TYPO_RE.lastIndex = 0;
  return str.replace(ALLEUIA_TYPO_RE, (m) => (m[0] === 'A' ? 'Alleluia' : 'alleluia'));
}

function getVerseLines(block) {
  if (Array.isArray(block.lines) && block.lines.length > 0) {
    return block.lines.map((l) => String(l).trim()).filter(Boolean);
  }
  if (typeof block.text === 'string' && block.text.trim()) {
    return block.text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
  }
  return [];
}

/**
 * Audits (and optionally repairs) a single corpus directory (`en` or `vi`).
 */
export function runPsalmStanzaAudit(dir, lang, { fix = false } = {}) {
  const files = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.json') && f !== 'index.json')
    .sort();

  const stats = {
    lang,
    filesScanned: files.length,
    psalmSectionsScanned: 0,
    filesModified: 0,
    sectionsModified: 0,
    blocksModified: 0,
    breakdown: {
      orphanSingleLineVerse: 0,
      misclassifiedHebrewTitle: 0,
      misclassifiedLatinIncipit: 0,
      misclassifiedRubric: 0,
      misclassifiedAntiphon: 0,
      gluedGlorySuffix: 0,
      alleuiaTypo: 0,
    },
    issues: [],
  };

  for (const file of files) {
    const fullPath = path.join(dir, file);
    const rawStr = fs.readFileSync(fullPath, 'utf8');
    const json = JSON.parse(rawStr);
    let fileModified = false;

    const walk = (node, loc) => {
      if (!node || typeof node !== 'object') return;
      if (Array.isArray(node)) {
        node.forEach((item, idx) => walk(item, `${loc}[${idx}]`));
        return;
      }

      if (typeof node.title === 'string' && Array.isArray(node.blocks)) {
        const isPsalm = isTargetPsalmOrCanticleSection(node.title);
        if (isPsalm) stats.psalmSectionsScanned += 1;

        let sectionDirty = false;
        let sectionBlocksTouched = 0;

        // 1. Check & fix `alleuia` typo across EVERY section block
        for (let bi = 0; bi < node.blocks.length; bi += 1) {
          const blk = node.blocks[bi];
          let blkTypo = false;

          for (const field of ['text', 'leader', 'people']) {
            if (typeof blk[field] === 'string' && ALLEUIA_TYPO_RE.test(blk[field])) {
              ALLEUIA_TYPO_RE.lastIndex = 0;
              blkTypo = true;
              stats.breakdown.alleuiaTypo += 1;
              stats.issues.push({
                lang,
                file,
                loc,
                title: node.title,
                code: 'TYPO_ALLEUIA',
                detail: `Block [${bi}].${field} contains misspelled "alleuia"`,
              });
              if (fix) {
                blk[field] = fixAlleuia(blk[field]);
              }
            }
          }

          if (Array.isArray(blk.lines)) {
            for (let li = 0; li < blk.lines.length; li += 1) {
              if (typeof blk.lines[li] === 'string' && ALLEUIA_TYPO_RE.test(blk.lines[li])) {
                ALLEUIA_TYPO_RE.lastIndex = 0;
                blkTypo = true;
                stats.breakdown.alleuiaTypo += 1;
                stats.issues.push({
                  lang,
                  file,
                  loc,
                  title: node.title,
                  code: 'TYPO_ALLEUIA',
                  detail: `Block [${bi}].lines[${li}] contains misspelled "alleuia"`,
                });
                if (fix) {
                  blk.lines[li] = fixAlleuia(blk.lines[li]);
                }
              }
            }
          }

          if (blkTypo) {
            sectionDirty = true;
            sectionBlocksTouched += 1;
          }
        }

        // 2. Check & fix `Melody:` misclassified as 1-line `verse` in non-psalm sections (e.g. Hymns)
        if (!isPsalm) {
          for (let bi = 0; bi < node.blocks.length; bi += 1) {
            const blk = node.blocks[bi];
            if (blk.type === 'verse' && blk.label !== 'PETITION') {
              const lines = getVerseLines(blk);
              if (lines.length === 1 && /^Melody\s*:/i.test(lines[0])) {
                stats.breakdown.misclassifiedRubric += 1;
                stats.issues.push({
                  lang,
                  file,
                  loc,
                  title: node.title,
                  code: 'MISCLASSIFIED_RUBRIC',
                  detail: `Block [${bi}] Melody rubric stored as 1-line verse: "${lines[0]}"`,
                });
                if (fix) {
                  node.blocks[bi] = { type: 'rubric', text: lines[0] };
                }
                sectionDirty = true;
                sectionBlocksTouched += 1;
              }
            }
          }
        }

        // 3. Full Psalm / Canticle stanza audit & repair
        if (isPsalm) {
          let needsPsalmBlockFix = false;

          for (let bi = 0; bi < node.blocks.length; bi += 1) {
            const blk = node.blocks[bi];

            // 3a. Glued trailing "Glory..." / "Glory Be..." on paragraph or antiphon blocks
            if (
              (blk.type === 'paragraph' || blk.type === 'antiphon') &&
              typeof blk.text === 'string' &&
              TRAILING_GLORY_RE.test(blk.text)
            ) {
              stats.breakdown.gluedGlorySuffix += 1;
              stats.issues.push({
                lang,
                file,
                loc,
                title: node.title,
                code: 'GLUED_GLORY_SUFFIX',
                detail: `Block [${bi}] (${blk.type}) ends with glued "Glory...": "${blk.text.slice(-60)}"`,
              });
              if (fix) {
                blk.text = blk.text.replace(TRAILING_GLORY_RE, '').trimEnd();
              }
              sectionDirty = true;
              sectionBlocksTouched += 1;
            }

            // 3b. Inspect `verse` blocks
            if (blk.type === 'verse' && blk.label !== 'PETITION') {
              const lines = getVerseLines(blk);
              let verseBlockFlagged = false;

              for (const ln of lines) {
                if (TRAILING_GLORY_RE.test(ln)) {
                  stats.breakdown.gluedGlorySuffix += 1;
                  stats.issues.push({
                    lang,
                    file,
                    loc,
                    title: node.title,
                    code: 'GLUED_GLORY_SUFFIX',
                    detail: `Block [${bi}] verse line ends with glued "Glory...": "${ln.slice(-60)}"`,
                  });
                  needsPsalmBlockFix = true;
                  verseBlockFlagged = true;
                }
              }

              if (lines.length === 1) {
                const only = lines[0].replace(TRAILING_GLORY_RE, '').trimEnd();
                if (HEBREW_TITLE_RE.test(only)) {
                  stats.breakdown.misclassifiedHebrewTitle += 1;
                  stats.issues.push({
                    lang,
                    file,
                    loc,
                    title: node.title,
                    code: 'MISCLASSIFIED_HEBREW_TITLE',
                    detail: `Block [${bi}] Hebrew heading stored as 1-line verse: "${only}"`,
                  });
                } else if (isPsalmLatinIncipitLine(only)) {
                  stats.breakdown.misclassifiedLatinIncipit += 1;
                  stats.issues.push({
                    lang,
                    file,
                    loc,
                    title: node.title,
                    code: 'MISCLASSIFIED_LATIN_INCIPIT',
                    detail: `Block [${bi}] Latin incipit stored as 1-line verse: "${only}"`,
                  });
                } else if (MISCLASSIFIED_RUBRIC_RE.test(only)) {
                  stats.breakdown.misclassifiedRubric += 1;
                  stats.issues.push({
                    lang,
                    file,
                    loc,
                    title: node.title,
                    code: 'MISCLASSIFIED_RUBRIC',
                    detail: `Block [${bi}] rubric stored as 1-line verse: "${only}"`,
                  });
                } else if (MISCLASSIFIED_ANTIPHON_RE.test(only)) {
                  stats.breakdown.misclassifiedAntiphon += 1;
                  stats.issues.push({
                    lang,
                    file,
                    loc,
                    title: node.title,
                    code: 'MISCLASSIFIED_ANTIPHON',
                    detail: `Block [${bi}] antiphon stored as 1-line verse: "${only}"`,
                  });
                } else {
                  stats.breakdown.orphanSingleLineVerse += 1;
                  stats.issues.push({
                    lang,
                    file,
                    loc,
                    title: node.title,
                    code: 'ORPHAN_SINGLE_LINE_VERSE',
                    detail: `Block [${bi}] orphan 1-line verse: "${only}"`,
                  });
                }
                needsPsalmBlockFix = true;
                verseBlockFlagged = true;
              }

              if (verseBlockFlagged) {
                sectionDirty = true;
                sectionBlocksTouched += 1;
              }
            }
          }

          if (fix && needsPsalmBlockFix) {
            const { blocks: repaired } = reclassifyAndMergeOrphanPsalmVerses(node.blocks);
            // Renumber sequential `stanza` counters cleanly on verse blocks inside this section
            let stanzaIdx = 0;
            for (const b of repaired) {
              if (b.type === 'verse' && b.label !== 'PETITION') {
                stanzaIdx += 1;
                if (typeof b.stanza === 'number') {
                  b.stanza = stanzaIdx;
                }
              }
            }
            node.blocks = repaired;
          }
        }

        if (sectionDirty) {
          fileModified = true;
          stats.sectionsModified += 1;
          stats.blocksModified += sectionBlocksTouched;
        }
      }

      for (const [k, v] of Object.entries(node)) {
        if (k !== 'blocks') {
          walk(v, loc ? `${loc}.${k}` : k);
        }
      }
    };

    walk(json, '');

    if (fileModified) {
      stats.filesModified += 1;
      if (fix) {
        fs.writeFileSync(fullPath, `${JSON.stringify(json, null, 2)}\n`, 'utf8');
      }
    }
  }

  return stats;
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname);

if (isMain) {
  const fix = process.argv.includes('--fix');
  const enStats = runPsalmStanzaAudit(EN_DIR, 'en', { fix });
  const viStats = runPsalmStanzaAudit(VI_DIR, 'vi', { fix });

  for (const st of [enStats, viStats]) {
    console.log(
      `\n=== [${st.lang.toUpperCase()}] mode=${fix ? 'FIX' : 'AUDIT'} | Files scanned: ${st.filesScanned} | Psalm/Canticle sections: ${st.psalmSectionsScanned} | Files affected: ${st.filesModified} | Sections affected: ${st.sectionsModified} | Blocks affected: ${st.blocksModified} | Total issues: ${st.issues.length} ===`
    );
    console.log('  Breakdown:', JSON.stringify(st.breakdown));
    if (!fix && st.issues.length > 0) {
      for (const iss of st.issues.slice(0, 30)) {
        console.log(`  [${iss.code}] ${iss.file} :: ${iss.loc} (${iss.title}) -> ${iss.detail}`);
      }
      if (st.issues.length > 30) {
        console.log(`  ... and ${st.issues.length - 30} more issue(s)`);
      }
    }
  }

  const totalIssues = enStats.issues.length + viStats.issues.length;
  console.log(`\nTOTAL ISSUES (EN + VI): ${totalIssues}`);
  if (!fix && totalIssues > 0) {
    process.exit(1);
  }
}
