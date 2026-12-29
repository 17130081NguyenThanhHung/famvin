#!/usr/bin/env node
/**
 * Reusable Intercessions ("Lời cầu" / "Intercessions") Audit Script
 *
 * Scans EVERY JSON file and EVERY Intercessions section in both:
 *   - public/data/kpv-book-en/*.json (EN)
 *   - public/data/kpv-book/*.json    (VI)
 *
 * Audits BOTH raw JSON blocks AND runtime output from `formatIntercessionsBlocks(...)`:
 *   1. Raw orphan `paragraph` blocks before `response` blocks, split multi-line petition
 *      openings, detached `– ...` / lowercase continuation fragments, and leaked non-petition lines.
 *   2. Any `R.` / `Đ:` appearing immediately after a line ending with `,`, `;`, or a dangling
 *      EN/VI connector word (`was`, `that`, `which`, `to`, `in`, `of`, `by`, `and`, `or`,
 *      `của`, `là`, `mà`, `để`, `cho`, etc.).
 *   3. Any Intercessions section where `R.` / `Đ:` repeats consecutively, duplicates a petition's
 *      own text, attaches to "Or:" / "Hoặc:", or exceeds the actual petition count.
 *   4. Spelling typo `forseen` -> `foreseen` across the entire `public/data/kpv-book-en/*.json`.
 *
 * Usage:
 *   npx tsx scripts/audit-intercessions.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import {
  formatIntercessionsBlocks,
  isIntercessionsTitle,
  mergeSplitIntercessionBlocks,
} from '../src/lib/liturgy-block-format';

const ROOT_DIR = process.cwd();
const EN_DIR = path.resolve(ROOT_DIR, 'public/data/kpv-book-en');
const VI_DIR = path.resolve(ROOT_DIR, 'public/data/kpv-book');

const OR_DIVIDER_RE = /^(?:Or|Hoặc)\s*:?$/i;
const PETITION_DASH_RE = /\s[-–—]\s?|,\s*[-–—]\s*/;
const DANGLING_CONNECTOR_OR_COMMA_RE =
  /(?:[,;]|\b(?:was|is|are|were|that|which|who|whom|whose|to|in|of|for|by|with|from|and|or|the|a|an|your|our|his|her|their|của|là|mà|để|cho|và|với|trong|trên|bởi|từ|về|khi|như|vì))$/i;
const SENTENCE_END_RE = /[.!?…”"’):]$/;
const FORSEEN_TYPO_RE = /\bforseen\b/gi;
const LEAKED_NON_PETITION_RE = /^DAYTIME\s+PRAYER$/i;

function normText(s) {
  return String(s ?? '')
    .trim()
    .replace(/^(?:℟\.?|R\.\/?|Đ:?)\s*/i, '')
    .replace(/[.!?:;,\s]+$/g, '')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

/**
 * Audits a single Intercessions section (both raw JSON blocks and formatted runtime blocks).
 */
export function auditIntercessionsSection(lang, file, loc, section) {
  const issues = [];
  const rawBlocks = Array.isArray(section.blocks) ? section.blocks : [];
  if (rawBlocks.length === 0) return issues;

  // -------------------------------------------------------------------------
  // A. RAW JSON STRUCTURAL CHECKS
  // -------------------------------------------------------------------------
  // 1. Detect if mergeSplitIntercessionBlocks would have to repair raw split/orphan blocks
  const mergedRaw = mergeSplitIntercessionBlocks(rawBlocks);
  if (mergedRaw.length !== rawBlocks.length) {
    issues.push({
      lang,
      file,
      loc,
      id: section.id ?? section.title,
      code: 'RAW_ORPHAN_OR_SPLIT_BLOCKS',
      detail: `Raw JSON has ${rawBlocks.length} blocks that collapse to ${mergedRaw.length} after merging orphan/split petition fragments`,
    });
  }

  // 2. Explicitly detect any raw paragraph after Intro/Refrain immediately preceding a response,
  //    or detached leading-dash / lowercase fragment, or leaked header block.
  let rawState = 'EXPECT_INTRO';
  for (let i = 0; i < rawBlocks.length; i += 1) {
    const blk = rawBlocks[i];
    const next = rawBlocks[i + 1];
    const txt = (blk.text ?? '').trim();

    if ((blk.type === 'paragraph' || blk.type === 'rubric') && OR_DIVIDER_RE.test(txt)) {
      rawState = 'EXPECT_INTRO';
      continue;
    }
    if (blk.type === 'rubric') continue;

    if (rawState === 'EXPECT_INTRO') {
      if (blk.type === 'response' && blk.leader && blk.people) {
        rawState = 'PETITIONS';
      } else if (blk.type === 'paragraph') {
        rawState = rawBlocks.length === 1 ? 'PETITIONS' : 'EXPECT_RESPONSE';
      }
      continue;
    }

    if (rawState === 'EXPECT_RESPONSE') {
      if (blk.type === 'antiphon') {
        const cleaned = txt.replace(/^(?:℟\.?|R\.\/?|Đ:?)\s*/i, '').trim();
        const isIntroCont =
          Boolean(next) &&
          next.type === 'paragraph' &&
          Boolean(next.text) &&
          !PETITION_DASH_RE.test(next.text) &&
          next.text.trim().length <= 140 &&
          (cleaned.endsWith(':') || /^(?:Let\s+us|Now\s+let\s+us|We\s+worship\s+him)/i.test(cleaned)) &&
          i + 2 < rawBlocks.length;
        if (!isIntroCont) rawState = 'PETITIONS';
        continue;
      }
      if (blk.type === 'paragraph') {
        const looksLikePetition =
          txt.includes('\n') || PETITION_DASH_RE.test(txt) || /^[^:\n]{12,}:\s+.+/.test(txt);
        if (!looksLikePetition && txt.length > 0 && txt.length <= 160 && i + 1 < rawBlocks.length) {
          rawState = 'PETITIONS';
          continue;
        }
        rawState = 'PETITIONS';
      } else {
        rawState = 'PETITIONS';
      }
    }

    // rawState === 'PETITIONS'
    if (blk.type === 'paragraph') {
      if (LEAKED_NON_PETITION_RE.test(txt)) {
        issues.push({
          lang,
          file,
          loc,
          id: section.id ?? section.title,
          code: 'RAW_LEAKED_NON_PETITION',
          detail: `Block [${i}] contains leaked non-petition text: "${txt}"`,
        });
      }
      if (next && next.type === 'response' && !PETITION_DASH_RE.test(txt)) {
        issues.push({
          lang,
          file,
          loc,
          id: section.id ?? section.title,
          code: 'RAW_ORPHAN_PARA_BEFORE_RESPONSE',
          detail: `Block [${i}] paragraph ("${txt.slice(0, 75)}") precedes response block [${i + 1}]`,
        });
      }
      if (/^[-–—]\s*/.test(txt)) {
        issues.push({
          lang,
          file,
          loc,
          id: section.id ?? section.title,
          code: 'RAW_DETACHED_DASH_CLAUSE',
          detail: `Block [${i}] starts with detached dash clause: "${txt.slice(0, 75)}"`,
        });
      }
      if (DANGLING_CONNECTOR_OR_COMMA_RE.test(txt)) {
        issues.push({
          lang,
          file,
          loc,
          id: section.id ?? section.title,
          code: 'RAW_DANGLING_PARA_END',
          detail: `Block [${i}] ends with dangling comma/connector: "${txt.slice(-60)}"`,
        });
      }
    } else if (blk.type === 'response') {
      const people = (blk.people ?? '').trim();
      if (people && DANGLING_CONNECTOR_OR_COMMA_RE.test(people)) {
        issues.push({
          lang,
          file,
          loc,
          id: section.id ?? section.title,
          code: 'RAW_DANGLING_RESPONSE_END',
          detail: `Block [${i}] response.people ends with dangling comma/connector: "${people.slice(-60)}"`,
        });
      }
    }
  }

  // -------------------------------------------------------------------------
  // B. RUNTIME FORMATTED OUTPUT CHECKS (`formatIntercessionsBlocks`)
  // -------------------------------------------------------------------------
  const formatted = formatIntercessionsBlocks(rawBlocks);
  const petitions = formatted.filter((b) => b.type === 'verse' && b.label === 'PETITION');
  const petitionsWithResp = petitions.filter((p) => Boolean(p.people && p.people.trim()));

  if (petitionsWithResp.length > petitions.length) {
    issues.push({
      lang,
      file,
      loc,
      id: section.id ?? section.title,
      code: 'FMT_EXCESS_RESPONSES',
      detail: `Responses (${petitionsWithResp.length}) exceed petitions (${petitions.length})`,
    });
  }

  for (let fi = 0; fi < formatted.length; fi += 1) {
    const cur = formatted[fi];
    const prev = fi > 0 ? formatted[fi - 1] : null;

    if (
      cur.type === 'rubric' &&
      cur.label === 'INTERCESSION_RESPONSE' &&
      prev &&
      prev.type === 'rubric' &&
      prev.label === 'INTERCESSION_RESPONSE'
    ) {
      issues.push({
        lang,
        file,
        loc,
        id: section.id ?? section.title,
        code: 'FMT_CONSECUTIVE_DUPLICATE_RESPONSE',
        detail: `Consecutive INTERCESSION_RESPONSE blocks at [${fi - 1}] and [${fi}]`,
      });
    }

    if (cur.type === 'verse' && cur.label === 'PETITION') {
      const lines = cur.lines && cur.lines.length > 0 ? cur.lines : cur.text ? [cur.text] : [];
      const firstLine = (lines[0] ?? '').trim();
      const lastLine = (lines[lines.length - 1] ?? '').trim();
      const hasResp = Boolean(cur.people && cur.people.trim());

      if (OR_DIVIDER_RE.test(firstLine) || OR_DIVIDER_RE.test(lastLine)) {
        issues.push({
          lang,
          file,
          loc,
          id: section.id ?? section.title,
          code: 'FMT_OR_DIVIDER_AS_PETITION',
          detail: `"Or:" / "Hoặc:" divider became a PETITION at [${fi}]`,
        });
      }

      if (hasResp && normText(lastLine) === normText(cur.people)) {
        issues.push({
          lang,
          file,
          loc,
          id: section.id ?? section.title,
          code: 'FMT_DUPLICATE_RESPONSE_TEXT',
          detail: `Petition [${fi}] last line duplicates its own R./Đ: "${cur.people}"`,
        });
      }

      if (hasResp && DANGLING_CONNECTOR_OR_COMMA_RE.test(lastLine)) {
        issues.push({
          lang,
          file,
          loc,
          id: section.id ?? section.title,
          code: 'FMT_MID_SENTENCE_RESPONSE',
          detail: `R./Đ: inserted after dangling line at [${fi}]: "${lastLine.slice(-70)}"`,
        });
      }

      if (/^\p{Ll}/u.test(firstLine) && !/^[-–—]/.test(firstLine)) {
        issues.push({
          lang,
          file,
          loc,
          id: section.id ?? section.title,
          code: 'FMT_LOWERCASE_PETITION_START',
          detail: `Petition [${fi}] starts lowercase (possible split fragment): "${firstLine.slice(0, 70)}"`,
        });
      }

      if (lang === 'en' && !SENTENCE_END_RE.test(lastLine) && !DANGLING_CONNECTOR_OR_COMMA_RE.test(lastLine)) {
        // Only flag missing terminal punctuation when it looks like a real cut-off fragment
        if (lastLine.split(/\s+/).length <= 4 && !/^(?:Kyrie\s+Eleison|Amen)$/i.test(lastLine)) {
          issues.push({
            lang,
            file,
            loc,
            id: section.id ?? section.title,
            code: 'FMT_SHORT_UNPUNCTUATED_FRAGMENT',
            detail: `Petition [${fi}] ends without punctuation on short text: "${lastLine}"`,
          });
        }
      }
    }
  }

  return issues;
}

export function auditCorpusDir(dir, lang) {
  const files = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.json') && f !== 'index.json')
    .sort();

  const stats = {
    lang,
    filesScanned: files.length,
    sectionsScanned: 0,
    petitionsScanned: 0,
    issues: [],
  };

  for (const file of files) {
    const fullPath = path.join(dir, file);
    const rawStr = fs.readFileSync(fullPath, 'utf8');

    if (lang === 'en') {
      const typoMatches = rawStr.match(FORSEEN_TYPO_RE);
      if (typoMatches && typoMatches.length > 0) {
        stats.issues.push({
          lang,
          file,
          loc: '<file>',
          id: file,
          code: 'SPELLING_FORSEEN',
          detail: `Found ${typoMatches.length} occurrence(s) of misspelled "forseen" (should be "foreseen")`,
        });
      }
    }

    const json = JSON.parse(rawStr);
    const walk = (node, loc) => {
      if (!node || typeof node !== 'object') return;
      if (Array.isArray(node)) {
        node.forEach((item, idx) => walk(item, `${loc}[${idx}]`));
        return;
      }
      if (
        typeof node.title === 'string' &&
        Array.isArray(node.blocks) &&
        isIntercessionsTitle(node.title)
      ) {
        stats.sectionsScanned += 1;
        const formatted = formatIntercessionsBlocks(node.blocks);
        stats.petitionsScanned += formatted.filter(
          (b) => b.type === 'verse' && b.label === 'PETITION'
        ).length;
        const secIssues = auditIntercessionsSection(lang, file, loc, node);
        stats.issues.push(...secIssues);
      }
      for (const [k, v] of Object.entries(node)) {
        if (k !== 'blocks') {
          walk(v, loc ? `${loc}.${k}` : k);
        }
      }
    };

    walk(json, '');
  }

  return stats;
}

const isMain =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname);

if (isMain) {
  const enStats = auditCorpusDir(EN_DIR, 'en');
  const viStats = auditCorpusDir(VI_DIR, 'vi');

  for (const st of [enStats, viStats]) {
    console.log(
      `\n=== [${st.lang.toUpperCase()}] Files: ${st.filesScanned} | Intercessions sections: ${st.sectionsScanned} | Petitions: ${st.petitionsScanned} | Issues: ${st.issues.length} ===`
    );
    const byCode = {};
    for (const iss of st.issues) {
      byCode[iss.code] = (byCode[iss.code] ?? 0) + 1;
    }
    if (Object.keys(byCode).length > 0) {
      console.log('  Breakdown:', JSON.stringify(byCode));
    }
    for (const iss of st.issues) {
      console.log(`  [${iss.code}] ${iss.file} :: ${iss.loc} (${iss.id}) -> ${iss.detail}`);
    }
  }

  const totalIssues = enStats.issues.length + viStats.issues.length;
  console.log(`\nTOTAL ISSUES (EN + VI): ${totalIssues}`);
  process.exit(totalIssues > 0 ? 1 : 0);
}
