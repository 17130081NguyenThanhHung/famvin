import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  clearKpvBookEnMemoryCache,
  clearKpvBookMemoryCache,
  isEnglishKpvSupportedHour,
  resolveEnglishComplineMarianKey,
  resolveEnglishKpvHourSections,
} from './kpv-book-loader';
import { assembleEnglishLiturgicalHour } from '../engine/liturgical-hour-assembler';
import { resolveLiturgicalDay } from '../engine/precedence-engine';
import { buildInstantForLocalDateTime } from '../engine/timezone-clock';
import {
  INITIAL_CELEBRATIONS,
  INITIAL_OVERRIDES,
  INITIAL_RANKS,
} from '../data/liturgy-seed';
import { applyFirstHourOfDayToHourItems } from '../data/invitatory-psalms';
import { enrichPsalmCanticleClosingBlocks } from './liturgy-block-format';
import {
  applyMorningEveningFixedRitesToHourItems,
  OUR_FATHER_CONTENT_BY_LANG,
  OUR_FATHER_SECTION_ID,
} from '../data/morning-evening-fixed-rites';
import {
  BRANCH_MIGRATION_SCHEMA_VERSION,
  DATA_SCHEMA_VERSION,
} from '../services/data-schema-version';
import type { HourSectionItem } from '../types/liturgy';

const VIETNAMESE_DIACRITICS_RE =
  /[ăâđêôơưĂÂĐÊÔƠƯàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/;

function installFsFetch(): { restore: () => void } {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const urlStr = typeof input === 'string' ? input : input.toString();
    const match = urlStr.match(/\/data\/(kpv-book(?:-en)?)\/(.+)$/);
    if (!match) {
      return new Response('Not found', { status: 404 });
    }
    const filePath = path.resolve(process.cwd(), 'public/data', match[1], match[2]);
    const raw = await fs.readFile(filePath, 'utf8');
    return new Response(raw, {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  }) as typeof fetch;

  return {
    restore: () => {
      globalThis.fetch = originalFetch;
      clearKpvBookMemoryCache();
      clearKpvBookEnMemoryCache();
    },
  };
}

function resolveDay(dateISO: string, timeHHMM = '08:00', branchCode = 'CM') {
  const instant = buildInstantForLocalDateTime(dateISO, timeHHMM, 'Asia/Ho_Chi_Minh');
  return resolveLiturgicalDay({
    instant,
    ianaTimezone: 'Asia/Ho_Chi_Minh',
    branchCode,
    celebrations: INITIAL_CELEBRATIONS,
    branchOverrides: INITIAL_OVERRIDES,
    ranks: INITIAL_RANKS,
    languageCode: 'en',
  });
}

function flattenEn(sections: HourSectionItem[]): string {
  return sections
    .map((sec) => {
      const title = sec.titleByLang?.en ?? '';
      const blocks = (sec.blocksByLang?.en ?? [])
        .map((b) =>
          [b.label, b.text, b.leader, b.people, ...(b.lines ?? [])]
            .filter(Boolean)
            .join('\n')
        )
        .join('\n');
      return `${title}\n${blocks}`;
    })
    .join('\n\n');
}

test('1. English OFFICE_OF_READINGS is enabled and resolves St. Stephen (2026-12-26) and Holy Family (2026-12-27) completely with zero Vietnamese leakage', async () => {
  assert.equal(isEnglishKpvSupportedHour('OFFICE_OF_READINGS'), true);
  const { restore } = installFsFetch();
  try {
    // 2026-12-26: Saint Stephen, First Martyr
    const stephenDay = resolveDay('2026-12-26', '08:00');
    const stephenOor = await assembleEnglishLiturgicalHour(stephenDay, 'OFFICE_OF_READINGS');
    assert.ok(stephenOor && stephenOor.sections.length >= 12);

    const stephenText = flattenEn(stephenOor.sections);
    assert.equal(VIETNAMESE_DIACRITICS_RE.test(stephenText), false, 'EN OOR 12-26 must have zero Vietnamese characters');
    assert.match(stephenText, /Lord, open my lips\./);
    assert.match(stephenText, /crown to Saint Stephen/i);
    assert.match(stephenText, /With honor let us celebrate/);
    assert.match(stephenText, /© 2023 ICEL/);
    assert.match(stephenText, /Psalm 2/);
    assert.match(stephenText, /Why this tumult among nations/);
    assert.match(stephenText, /Psalm 11/);
    assert.match(stephenText, /Psalm 17/);
    assert.match(stephenText, /Affliction and distress surround me\./);
    assert.match(stephenText, /Yet your law is my delight\./);
    assert.match(stephenText, /Acts 6:8–7:2a, 44–59|The martyrdom of Stephen/);
    assert.match(stephenText, /Happy the man to whom the heavens opened\./);
    assert.match(stephenText, /Saint Fulgentius of Ruspe/);
    assert.match(stephenText, /The armament of love/);
    assert.match(stephenText, /You are God: we praise you;/);
    assert.match(stephenText, /Grant, Lord, we pray, that we may imitate what we worship/);
    assert.match(stephenText, /Let us praise the Lord\./);
    assert.match(stephenText, /And give him thanks\./);

    // Verify canonical 5-step order: Opening Ant. -> Verses -> Doxology -> Psalm-prayer -> Closing Ant.
    const ps2Sec = stephenOor.sections.find((s) => /Psalm 2\b/i.test(s.titleByLang?.en ?? ''));
    assert.ok(ps2Sec);
    const closedPs2 = enrichPsalmCanticleClosingBlocks(ps2Sec.blocksByLang?.en ?? [], {
      sectionTitle: ps2Sec.titleByLang?.en,
      lang: 'en',
    });
    const doxIdx = closedPs2.findIndex((b) => b.type === 'doxology');
    const prayerIdx = closedPs2.findIndex((b) => b.label === 'PSALM_PRAYER');
    const lastBlock = closedPs2[closedPs2.length - 1];
    assert.ok(doxIdx >= 0, 'Psalm 2 must include Doxology');
    assert.ok(prayerIdx > doxIdx, 'Psalm-prayer must appear AFTER Doxology');
    assert.equal(lastBlock.type, 'antiphon', 'Closing Antiphon must appear AFTER Psalm-prayer');
    assert.ok(closedPs2.length - 1 > prayerIdx, 'Closing Antiphon must follow Psalm-prayer');
    assert.match(closedPs2[prayerIdx].text ?? '', /Lord God, you gave the peoples of the world/);

    // 2026-12-27: Feast of the Holy Family
    const hfDay = resolveDay('2026-12-27', '08:00');
    const hfOor = await assembleEnglishLiturgicalHour(hfDay, 'OFFICE_OF_READINGS');
    assert.ok(hfOor && hfOor.sections.length >= 12);

    const hfText = flattenEn(hfOor.sections);
    assert.equal(VIETNAMESE_DIACRITICS_RE.test(hfText), false, 'EN OOR Holy Family must have zero Vietnamese characters');
    assert.match(hfText, /Sweet is the mem’ry of the child Christ Jesus/);
    assert.match(hfText, /Psalm 24/);
    assert.match(hfText, /Psalm 46/);
    assert.match(hfText, /Psalm 87/);
    assert.match(hfText, /Ephesians 5:21–6:4|Christian life in the family/);
    assert.match(hfText, /Nazareth, a model/);
    assert.match(hfText, /Saint Paul VI/);
    assert.match(hfText, /You are God: we praise you;/);
    assert.match(hfText, /shining example of the Holy Family/);

    // 2026-12-28: Holy Innocents (not in oor-readings-en.json) -> clean English scaffold, ZERO Vietnamese!
    const innocentsDay = resolveDay('2026-12-28', '08:00');
    const innocentsOor = await assembleEnglishLiturgicalHour(innocentsDay, 'OFFICE_OF_READINGS');
    assert.ok(innocentsOor && innocentsOor.sections.length >= 5);
    const innocentsText = flattenEn(innocentsOor.sections);
    assert.equal(
      VIETNAMESE_DIACRITICS_RE.test(innocentsText),
      false,
      'EN OOR fallback on 2026-12-28 must have ZERO Vietnamese characters'
    );
    assert.match(innocentsText, /Lord, open my lips\./);
    assert.match(innocentsText, /You are God: we praise you;/, 'Holy Innocents is a Feast -> includes EN Te Deum');
    assert.match(innocentsText, /Let us praise the Lord\./);
  } finally {
    restore();
  }
});

test('2. English Invitatory selector (Ps 95/100/67/24) & First hour of the day toggle work on BOTH OFFICE_OF_READINGS and MORNING_PRAYER', async () => {
  const { restore } = installFsFetch();
  try {
    const stephenDay = resolveDay('2026-12-26', '08:00');
    const mp = await assembleEnglishLiturgicalHour(stephenDay, 'MORNING_PRAYER');
    const oor = await assembleEnglishLiturgicalHour(stephenDay, 'OFFICE_OF_READINGS');
    assert.ok(mp && oor);

    // When Morning Prayer IS first hour: selector is active for all 4 psalms (95/100/67/24)
    const expectedMarkers: Record<'94' | '99' | '66' | '23', RegExp> = {
      '94': /Come, let us sing to the Lord/,
      '99': /Cry out with joy to the Lord, all the earth/,
      '66': /O God, be gracious and bless us/,
      '23': /The Lord’s is the earth and its fullness/,
    };

    for (const psalmId of ['94', '99', '66', '23'] as const) {
      const mpFirst = applyFirstHourOfDayToHourItems({
        sections: mp.sections,
        activeHour: 'MORNING_PRAYER',
        firstHourOfDay: 'MORNING_PRAYER',
        selectedPsalmId: psalmId,
        season: 'CHRISTMAS',
        invitatoryAntiphonEn: mp.invitatoryAntiphon,
        hasVietnameseHour: false,
      });
      assert.ok(mpFirst.invitatoryPsalmSectionId, `Expected EN MP Invitatory selector for psalm ${psalmId}`);
      const mpText = flattenEn(mpFirst.sections);
      assert.match(mpText, /Lord, open my lips\./);
      assert.match(mpText, expectedMarkers[psalmId]);
      assert.equal(VIETNAMESE_DIACRITICS_RE.test(mpText), false);
    }

    // When Morning Prayer is NOT first hour (OOR is first): MP switches to God, come to my assistance...
    const mpSecond = applyFirstHourOfDayToHourItems({
      sections: mp.sections,
      activeHour: 'MORNING_PRAYER',
      firstHourOfDay: 'OFFICE_OF_READINGS',
      selectedPsalmId: '94',
      season: 'CHRISTMAS',
      invitatoryAntiphonEn: mp.invitatoryAntiphon,
      hasVietnameseHour: false,
    });
    assert.equal(mpSecond.invitatoryPsalmSectionId, null);
    assert.match(flattenEn(mpSecond.sections), /God, come to my assistance\./);
    assert.equal(/Lord, open my lips\./.test(flattenEn(mpSecond.sections)), false);

    // When OOR IS first hour: OOR shows Invitatory selector (e.g. Psalm 100) + St. Stephen antiphon
    const oorFirst = applyFirstHourOfDayToHourItems({
      sections: oor.sections,
      activeHour: 'OFFICE_OF_READINGS',
      firstHourOfDay: 'OFFICE_OF_READINGS',
      selectedPsalmId: '99',
      season: 'CHRISTMAS',
      invitatoryAntiphonEn: oor.invitatoryAntiphon,
      hasVietnameseHour: false,
    });
    assert.ok(oorFirst.invitatoryPsalmSectionId);
    const oorFirstText = flattenEn(oorFirst.sections);
    assert.match(oorFirstText, /Lord, open my lips\./);
    assert.match(oorFirstText, /Cry out with joy to the Lord, all the earth/);
    assert.match(oorFirstText, /crown to Saint Stephen/i);

    // When OOR is NOT first hour: OOR switches to God, come to my assistance... -> Hymn
    const oorSecond = applyFirstHourOfDayToHourItems({
      sections: oor.sections,
      activeHour: 'OFFICE_OF_READINGS',
      firstHourOfDay: 'MORNING_PRAYER',
      selectedPsalmId: '94',
      season: 'CHRISTMAS',
      invitatoryAntiphonEn: oor.invitatoryAntiphon,
      hasVietnameseHour: false,
    });
    assert.equal(oorSecond.invitatoryPsalmSectionId, null);
    assert.match(flattenEn(oorSecond.sections), /God, come to my assistance\./);
  } finally {
    restore();
  }
});

test('3. St. Stephen (12-26) MP & Daytime Prayer and Holy Innocents (12-28) Daytime Prayer match iBreviary cleanly', async () => {
  const { restore } = installFsFetch();
  try {
    const dec26 = resolveDay('2026-12-26', '08:00');
    const mp26 = await assembleEnglishLiturgicalHour(dec26, 'MORNING_PRAYER');
    assert.ok(mp26);
    const mp26Text = flattenEn(mp26.sections);

    // Official 2023 ICEL Hymn + credit
    assert.match(mp26Text, /Christ, life and goodness, entered his creation/);
    assert.match(mp26Text, /Text: Christus est vita veniens in orbem, 9th c\., © 2023 ICEL/);
    assert.equal(/Stephen, first of Christian martyrs/i.test(mp26Text), false);

    // 2 Psalm Prayers on Ps 63 and Ps 149; NONE on Daniel 3:57-88, 56
    const ps63 = mp26.sections.find((s) => /Psalm 63/i.test(s.titleByLang?.en ?? ''));
    const dan3 = mp26.sections.find((s) => /Daniel 3/i.test(s.titleByLang?.en ?? ''));
    const ps149 = mp26.sections.find((s) => /Psalm 149/i.test(s.titleByLang?.en ?? ''));
    assert.ok(ps63 && dan3 && ps149);
    assert.ok(ps63.blocksByLang?.en?.some((b) => b.label === 'PSALM_PRAYER' && /Father, creator of unfailing light/.test(b.text ?? '')));
    assert.ok(ps149.blocksByLang?.en?.some((b) => b.label === 'PSALM_PRAYER' && /Let Israel rejoice in you, Lord/.test(b.text ?? '')));
    assert.equal(dan3.blocksByLang?.en?.some((b) => b.label === 'PSALM_PRAYER'), false);
    const closedDan3 = enrichPsalmCanticleClosingBlocks(dan3.blocksByLang?.en ?? [], {
      sectionTitle: dan3.titleByLang?.en,
      lang: 'en',
    });
    assert.equal(closedDan3.some((b) => b.type === 'doxology'), false, 'Dan 3:57-88 must NOT have Glory Be');

    // Responsory has clean separate response block for "The Lord is my Savior,"
    const resp26 = mp26.sections.find((s) => /^Responsory$/i.test(s.titleByLang?.en ?? ''));
    assert.ok(resp26);
    assert.ok(
      resp26.blocksByLang?.en?.some(
        (b) => b.type === 'response' && b.leader === 'The Lord is my Savior,'
      )
    );

    // Intercessions typo fixed
    assert.match(mp26Text, /in your footsteps/);
    assert.equal(/\bin your footstep\b/.test(mp26Text), false);

    // Daytime Prayer 12-26 (Terce / Sext / None)
    for (const [hour, expectedLeader, expectedPeople] of [
      ['MIDDAY_TERCE', 'God clothed him in gladness.', 'And placed a crown of glory on his head.'],
      ['MIDDAY_SEXT', 'I have put my hope in God.', 'I have no fear of man.'],
      ['MIDDAY_NONE', 'They come, see, they come singing for joy.', 'Homeward bound, laden with sheaves.'],
    ] as const) {
      const res = await assembleEnglishLiturgicalHour(dec26, hour);
      assert.ok(res);
      const shortReading = res.sections.find((s) => /^Short Reading/i.test(s.titleByLang?.en ?? ''));
      const responsory = res.sections.find((s) => /^Responsory$/i.test(s.titleByLang?.en ?? ''));
      const collect = res.sections.find((s) => /^Concluding Prayer/i.test(s.titleByLang?.en ?? ''));
      assert.ok(shortReading && responsory && collect, `Expected standalone Short Reading, Responsory & Collect for 12-26 ${hour}`);
      assert.equal(shortReading.blocksByLang?.en?.some((b) => b.type === 'response'), false);
      assert.equal(responsory.blocksByLang?.en?.[0]?.leader, expectedLeader);
      assert.equal(responsory.blocksByLang?.en?.[0]?.people, expectedPeople);
      const collectText = collect.blocksByLang?.en?.map((b) => b.text).join(' ') ?? '';
      assert.match(collectText, /Through Christ our Lord\.$/);
      assert.equal(/Through Christ our Lord\.\s*Amen/i.test(collectText), false);
    }

    // Daytime Prayer 12-28 (Holy Innocents): no duplicate Glory Be on Ps 19B / Ps 7 Part I + clean None Responsory
    const dec28 = resolveDay('2026-12-28', '08:00');
    const none28 = await assembleEnglishLiturgicalHour(dec28, 'MIDDAY_NONE');
    assert.ok(none28);
    const resp28None = none28.sections.find((s) => /^Responsory$/i.test(s.titleByLang?.en ?? ''));
    assert.ok(resp28None);
    assert.equal(resp28None.blocksByLang?.en?.[0]?.leader, 'The saints will exult in glory.');
    assert.equal(resp28None.blocksByLang?.en?.[0]?.people, 'They will sing for joy upon their couches.');

    const terce28 = await assembleEnglishLiturgicalHour(dec28, 'MIDDAY_TERCE');
    assert.ok(terce28);
    for (const psSec of terce28.sections.filter((s) => /Psalm (?:19B|7)\b/i.test(s.titleByLang?.en ?? ''))) {
      const closed = enrichPsalmCanticleClosingBlocks(psSec.blocksByLang?.en ?? [], {
        sectionTitle: psSec.titleByLang?.en,
        lang: 'en',
      });
      const gloryCount = closed.filter((b) =>
        /Glory\s+(?:be\s+)?to\s+the\s+Father/i.test(
          [b.text, b.leader, b.people, ...(b.lines ?? [])].filter(Boolean).join(' ')
        )
      ).length;
      assert.equal(gloryCount, 1, `Expected exactly 1 Glory to the Father in ${psSec.titleByLang?.en}, got ${gloryCount}`);
    }
  } finally {
    restore();
  }
});

test('4. Holy Family EP I (2026-12-26) & MP/EP II (2026-12-27) have ICEL hymn, no stray dash lines, full Magnificat Antiphon, "after three days", and updated MP response', async () => {
  const { restore } = installFsFetch();
  try {
    // Check zero stray "-" lines in ANY hymn across season-advent-christmas.json
    const rawSeason = JSON.parse(
      await fs.readFile(path.resolve(process.cwd(), 'public/data/kpv-book-en/season-advent-christmas.json'), 'utf8')
    );
    for (const entry of Object.values(rawSeason.entriesById) as Array<{ hours?: Record<string, Array<{ title?: string; blocks?: Array<{ lines?: string[] }> }>> }>) {
      for (const secs of Object.values(entry.hours ?? {})) {
        for (const s of secs) {
          if (/^Hymn\b/i.test(s.title ?? '')) {
            for (const b of s.blocks ?? []) {
              assert.equal(
                (b.lines ?? []).some((l) => l.trim() === '-'),
                false,
                `Found stray '-' line in hymn ${s.title}`
              );
            }
          }
        }
      }
    }

    const dec26Eve = resolveDay('2026-12-26', '18:00');
    const hfEp1 = await assembleEnglishLiturgicalHour(dec26Eve, 'EVENING_PRAYER_1');
    assert.ok(hfEp1);
    const ep1Text = flattenEn(hfEp1.sections);
    assert.match(ep1Text, /O blessed Light of saints above/);
    assert.match(ep1Text, /Text: O lux beata cælitum, Pope Leo XIII, © 2023 ICEL/);
    assert.match(
      ep1Text,
      /The child Jesus remained in Jerusalem and his parents did not know it\. They thought he was in the group of travelers and looked for him among their relatives and friends\./
    );
    assert.match(ep1Text, /Christ, after three days your anxious parents found you in your Father’s house/);
    assert.equal(/after two days/i.test(ep1Text), false);

    const dec27 = resolveDay('2026-12-27', '08:00');
    const hfMp = await assembleEnglishLiturgicalHour(dec27, 'MORNING_PRAYER');
    const hfEp2 = await assembleEnglishLiturgicalHour(dec27, 'EVENING_PRAYER_2');
    assert.ok(hfMp && hfEp2);
    const hfMpText = flattenEn(hfMp.sections);
    const hfEp2Text = flattenEn(hfEp2.sections);
    assert.match(hfMpText, /Jesus, you became obedient; sanctify us\./);
    assert.equal(/saviour/i.test(hfMpText), false);
    assert.match(hfEp2Text, /O blessed Light of saints above/);
    assert.match(hfEp2Text, /Christ, after three days your anxious parents found you in your Father’s house/);
    assert.equal(/after two days/i.test(hfEp2Text), false);
  } finally {
    restore();
  }
});

test('5. English Night Prayer (Compline) emits single Concluding Prayer, single seasonal Marian Antiphon, single Glory Be in Nunc Dimittis, and clean Ps 91 closing antiphon', async () => {
  const { restore } = installFsFetch();
  try {
    // Seasonal Marian Antiphon mapping across all 4 windows
    assert.equal(resolveEnglishComplineMarianKey('ADVENT', 12, 20), 'ALMA_REDEMPTORIS');
    assert.equal(resolveEnglishComplineMarianKey('CHRISTMAS', 12, 26), 'ALMA_REDEMPTORIS');
    assert.equal(resolveEnglishComplineMarianKey('ORDINARY_1', 2, 2), 'ALMA_REDEMPTORIS');
    assert.equal(resolveEnglishComplineMarianKey('ORDINARY_1', 2, 5), 'AVE_REGINA');
    assert.equal(resolveEnglishComplineMarianKey('LENT', 3, 15), 'AVE_REGINA');
    assert.equal(resolveEnglishComplineMarianKey('EASTER', 4, 20), 'REGINA_CAELI');
    assert.equal(resolveEnglishComplineMarianKey('ORDINARY_2', 7, 19), 'SALVE_REGINA');

    // Saturday Vigil (2026-12-26) -> "Lord, be with us throughout this night..." + Alma Redemptoris Mater ONLY
    const satCompline = await assembleEnglishLiturgicalHour(resolveDay('2026-12-26', '21:00'), 'NIGHT_PRAYER');
    assert.ok(satCompline);
    const satText = flattenEn(satCompline.sections);
    assert.match(satText, /Lord,\s*be with us throughout this night/i);
    assert.equal(/Or, on solemnities that do not occur on Sunday/i.test(satText), false);
    assert.equal(/we beg you to visit this house/i.test(satText), false);
    assert.match(satText, /Loving mother of the Redeemer/i);
    assert.equal(/Hail, holy Queen/i.test(satText), false);
    assert.equal(/Queen of heaven, rejoice/i.test(satText), false);
    assert.equal(/Welcome, O Queen of Heaven/i.test(satText), false);

    // Sunday (2026-12-27) -> "Lord, we have celebrated today..." + Alma Redemptoris Mater + NO "Ant. 2" on Ps 91
    const sunCompline = await assembleEnglishLiturgicalHour(resolveDay('2026-12-27', '21:00'), 'NIGHT_PRAYER');
    assert.ok(sunCompline);
    const sunText = flattenEn(sunCompline.sections);
    assert.match(sunText, /celebrated today the mystery of the rising of Christ/i);
    assert.equal(/Or, on solemnities that do not occur on Sunday/i.test(sunText), false);
    assert.equal(/we beg you to visit this house/i.test(sunText), false);
    const ps91 = sunCompline.sections.find((s) => /Psalm 91/i.test(s.titleByLang?.en ?? ''));
    assert.ok(ps91);
    assert.equal(ps91.blocksByLang?.en?.some((b) => /^Ant\.\s*2$/i.test(b.label ?? '')), false);

    // Non-Sunday Solemnity (2026-12-25 Christmas Day Friday) -> "Lord, we beg you to visit this house..." ONLY
    const christmasCompline = await assembleEnglishLiturgicalHour(resolveDay('2026-12-25', '21:00'), 'NIGHT_PRAYER');
    assert.ok(christmasCompline);
    const christmasText = flattenEn(christmasCompline.sections);
    assert.match(christmasText, /we beg you to visit this house/i);
    assert.equal(/celebrated today the mystery of the rising of Christ/i.test(christmasText), false);
    assert.equal(/Or, on solemnities that do not occur on Sunday/i.test(christmasText), false);

    // Nunc Dimittis has EXACTLY ONE Glory to the Father after closure pass
    const nunc = sunCompline.sections.find((s) => /Simeon|Nunc Dimittis/i.test(s.titleByLang?.en ?? ''));
    assert.ok(nunc);
    const closedNunc = enrichPsalmCanticleClosingBlocks(nunc.blocksByLang?.en ?? [], {
      sectionTitle: nunc.titleByLang?.en,
      lang: 'en',
    });
    const nuncGloryCount = closedNunc.filter((b) =>
      /Glory\s+(?:be\s+)?to\s+the\s+Father/i.test(
        [b.text, b.leader, b.people, ...(b.lines ?? [])].filter(Boolean).join(' ')
      )
    ).length;
    assert.equal(nuncGloryCount, 1, `Expected exactly 1 Glory to the Father in Nunc Dimittis, got ${nuncGloryCount}`);
  } finally {
    restore();
  }
});

test('6. OUR FATHER ends at "but deliver us from evil." (NO Amen) and preservation guardrails stay intact', async () => {
  const enOurFatherText = OUR_FATHER_CONTENT_BY_LANG.en.stanzas
    .flat()
    .join(' ')
    .trim();
  assert.match(enOurFatherText, /but deliver us from evil\.$/);
  assert.equal(/Amen/i.test(enOurFatherText), false);

  const rawRites = JSON.parse(
    await fs.readFile(path.resolve(process.cwd(), 'public/data/kpv-book-en/ordinary-rites.json'), 'utf8')
  );
  assert.match(String(rawRites.ourFather ?? '').trim(), /but deliver us from evil\.$/);
  assert.equal(/Amen/i.test(String(rawRites.ourFather ?? '')), false);

  const { restore } = installFsFetch();
  try {
    const dec26 = resolveDay('2026-12-26', '08:00');
    const mp = await assembleEnglishLiturgicalHour(dec26, 'MORNING_PRAYER');
    assert.ok(mp);
    const withFixed = applyMorningEveningFixedRitesToHourItems(mp.sections, 'MORNING_PRAYER');
    assert.equal(withFixed.ourFatherSectionId, OUR_FATHER_SECTION_ID);
    const ofSec = withFixed.sections.find((s) => s.id === OUR_FATHER_SECTION_ID);
    assert.ok(ofSec);
    assert.equal(ofSec.titleByLang?.en, 'OUR FATHER');
    const ofRubricText = (ofSec.blocksByLang?.en ?? [])
      .map((b) => [b.text, ...(b.lines ?? [])].filter(Boolean).join(' '))
      .join(' ')
      .trim();
    assert.equal(/Amen/i.test(ofRubricText), false);

    // Schema version bumped & branch migration locked
    assert.equal(DATA_SCHEMA_VERSION, '2026.12.28.1');
    assert.equal(BRANCH_MIGRATION_SCHEMA_VERSION, '2026.12.17.1');

    // Vincentian Family EN proper (09-27 St. Vincent de Paul in CM) stays 100% intact
    const vincentRes = await resolveEnglishKpvHourSections({
      resolvedDay: resolveDay('2027-09-27', '08:00', 'CM'),
      activeHour: 'MORNING_PRAYER',
      branchCode: 'CM',
      displayedSlug: 'st-vincent-de-paul',
      displayedTitle: 'Saint Vincent de Paul, Priest',
      displayedRankCode: 'SOLEMNITY_PROPER',
      isSeasonalOption: false,
      sourceMonth: 9,
      sourceDay: 27,
    });
    assert.ok(vincentRes && vincentRes.sections.length >= 8);
    assert.match(vincentRes.sourceLabel, /CM & DC Proper|Vincentian Proper/i);
  } finally {
    restore();
  }
});
