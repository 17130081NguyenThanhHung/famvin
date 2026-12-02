import test from 'node:test';
import assert from 'node:assert/strict';
import { parseLiturgicalHtml } from './liturgy-html-parser.ts';
import {
  canonicalizeCitation,
  formatCitationForLanguage,
  isVoiceRoleLabelOnly,
  normalizeScrapedContent,
  normalizeScrapedSection,
  resolvePsalmCitation,
  sanitizeLiturgyBlock,
  stripVoiceRoleLabels,
  transformMultilingualLiturgyEntries,
  transformToLiturgySectionTranslations,
} from './liturgy-transformer.ts';

const SAMPLE_KPV_HTML_VI = `
<!doctype html>
<html lang="vi">
  <body>
    <main class="liturgy-content">
      <h1>Kinh Chiều · Thứ Sáu Tuần II</h1>
      <h2>Mở đầu Giờ Kinh</h2>
      <p class="rubric">Mọi người đứng, làm dấu Thánh Giá.</p>
      <p>X. Lạy Chúa Trời, xin mở lòng trợ giúp con. Đ. Muôn lạy Chúa, xin mau mau phù trợ.</p>
      <h2>Thánh Vịnh 115 (Tv 115, 10-19) [Bè I / Bè II]</h2>
      <p>ĐC: Tôi đã tin, cả khi tôi nói rằng: thật tôi quá khổ đau.</p>
      <p>Bè I · 1: Tôi đã tin, cả khi tôi nói rằng:<br/>thật tôi quá khổ đau.</p>
      <p>(Bè II) Tôi sẽ nâng chén mừng ơn cứu độ,<br/>và kêu cầu thánh danh Đức Chúa.</p>
      <p>Vinh danh Chúa Cha và Chúa Con, cùng vinh danh Thánh Thần Thiên Chúa.</p>
      <h2>Thánh Ca Đức Mẹ · Magnificat</h2>
      <p class="rubric">Mọi người đứng, làm dấu Thánh Giá đọc Thánh Ca Lc 1, 46-55.</p>
      <p>Bè 1: Linh hồn tôi ngợi khen Đức Chúa,<br/>thần trí tôi hớn hở vui mừng.</p>
    </main>
  </body>
</html>
`;

const SAMPLE_HTML_EN_WITHOUT_CITATIONS = `
<!doctype html>
<html lang="en">
  <body>
    <main class="liturgy-content">
      <h1>Evening Prayer · Friday Week II</h1>
      <h2>Invitatory</h2>
      <p class="rubric">All stand and make the Sign of the Cross.</p>
      <p>V. God, come to my assistance. R. Lord, make haste to help me.</p>
      <h2>Psalm 115</h2>
      <p>Ant: I trusted, even when I said: I am sorely afflicted.</p>
      <p>Choir I: I trusted, even when I said:<br/>I am sorely afflicted.</p>
      <p>[Choir II · 2] The cup of salvation I will raise;<br/>I will call on the name of the Lord.</p>
      <p>Glory to the Father, and to the Son, and to the Holy Spirit.</p>
      <h2>Canticle of Mary · Magnificat</h2>
      <p class="rubric">All stand for the Gospel Canticle.</p>
      <p>Choir 1 - My soul proclaims the greatness of the Lord,<br/>my spirit rejoices in God my Savior.</p>
    </main>
  </body>
</html>
`;

const SAMPLE_HTML_FR = `
<!doctype html>
<html lang="fr">
  <body>
    <main class="liturgy-content">
      <h1>Vêpres · Vendredi Semaine II</h1>
      <h2>Introduction</h2>
      <p class="rubric">Tous se lèvent et font le signe de la croix.</p>
      <p>V. Dieu, viens à mon aide. R. Seigneur, à notre secours.</p>
      <h2>Psaume 115</h2>
      <p>Ant: Je crois, et je parlerai, moi qui ai beaucoup souffert.</p>
      <p>Chœur I : Je crois, et je parlerai,<br/>moi qui ai beaucoup souffert.</p>
      <p>(Chœur II) J’élèverai la coupe du salut,<br/>j’invoquerai le nom du Seigneur.</p>
      <p>Gloire au Père, et au Fils, et au Saint-Esprit.</p>
      <h2>Cantique de Marie · Magnificat</h2>
      <p class="rubric">Tous se lèvent pour le Cantique évangélique.</p>
      <p>Mon âme exalte le Seigneur,<br/>exulte mon esprit en Dieu, mon Sauveur.</p>
    </main>
  </body>
</html>
`;

const FORBIDDEN_VOICE_LABEL_REGEX = /\b(?:Bè\s*(?:I{1,2}|1|2)|Choir\s*(?:I{1,2}|1|2)|Chœur\s*(?:I{1,2}|1|2)|Coro\s*(?:I{1,2}|1|2))\b/i;

test('stripVoiceRoleLabels and sanitizeLiturgyBlock remove all Bè I / Bè II / Choir I / Choir II variants', () => {
  assert.equal(stripVoiceRoleLabels('Bè I · 1'), '');
  assert.equal(stripVoiceRoleLabels('Bè II · 2'), '');
  assert.equal(stripVoiceRoleLabels('Bè I: Chúa là mục tử chăn dắt tôi'), 'Chúa là mục tử chăn dắt tôi');
  assert.equal(stripVoiceRoleLabels('(Bè II) Người đưa tôi tới dòng suối'), 'Người đưa tôi tới dòng suối');
  assert.equal(stripVoiceRoleLabels('[Choir I · 1] The Lord is my shepherd'), 'The Lord is my shepherd');
  assert.equal(stripVoiceRoleLabels('Choir II - He leads me beside still waters'), 'He leads me beside still waters');
  assert.equal(stripVoiceRoleLabels('Thánh Vịnh 115 [Bè I / Bè II]'), 'Thánh Vịnh 115');
  assert.equal(isVoiceRoleLabelOnly('Bè I'), true);
  assert.equal(isVoiceRoleLabelOnly('Choir II · 2'), true);
  assert.equal(isVoiceRoleLabelOnly('ĐC (Tv 115, 10-19)'), false);

  const sanitizedVerse = sanitizeLiturgyBlock({
    type: 'verse',
    role: 'CHOIR_1',
    label: 'Bè I · 1',
    stanza: 1,
    lines: ['Bè I', 'Bè I: Lạy Chúa, Ngài là Thiên Chúa con thờ', 'ngay từ rạng đông con tìm kiếm Chúa.'],
  });
  assert.ok(sanitizedVerse);
  assert.equal(sanitizedVerse.label, undefined);
  assert.deepEqual(sanitizedVerse.lines, [
    'Lạy Chúa, Ngài là Thiên Chúa con thờ',
    'ngay từ rạng đông con tìm kiếm Chúa.',
  ]);
});

test('transformToLiturgySectionTranslations strips voice/choir labels and normalizes JSONB structure', () => {
  const parsed = parseLiturgicalHtml(SAMPLE_KPV_HTML_VI, {
    celebrationSlug: 'DEFAULT_PSALTER',
    hourType: 'EVENING_PRAYER_2',
    languageCode: 'vi',
    liturgicalDate: '2026-11-27',
    sourceUrl: 'https://kpv.vn/kinh-chieu',
    psalterWeek: 2,
  });

  const translations = transformToLiturgySectionTranslations(parsed);
  assert.equal(translations.length, 3);

  const serialized = JSON.stringify(translations);
  assert.equal(FORBIDDEN_VOICE_LABEL_REGEX.test(serialized), false);
  assert.equal(serialized.includes('undefined'), false);

  const [intro, psalm, magnificat] = translations;

  // Section 1: Intro
  assert.equal(intro.id, `${parsed.liturgy_hour_sections[0].id}__vi`);
  assert.equal(intro.section_id, parsed.liturgy_hour_sections[0].id);
  assert.equal(intro.section_order, 1);
  assert.equal(intro.language_code, 'vi');
  assert.equal(intro.source_attribution, 'Nhóm Phiên Dịch Các Giờ Kinh Phụng Vụ (kpv.vn)');
  assert.equal(intro.rubric_label, 'Mở đầu Giờ Kinh · Chủ sự & Cộng đoàn');
  assert.equal(intro.structured_content.blocks[0].type, 'rubric');
  assert.equal(intro.structured_content.blocks[0].label, 'Chỉ dẫn phụng vụ');
  assert.equal(intro.structured_content.blocks[1].type, 'response');
  assert.equal(intro.structured_content.blocks[1].label, 'Xướng / Đáp');

  // Section 2: Psalm sanitized of Bè I / Bè II in title, rubric, and verse blocks
  assert.equal(psalm.title, 'Thánh Vịnh 115');
  assert.equal(psalm.psalm_citation, 'Tv 115, 10-19');
  assert.equal(psalm.canonical_citation, 'Ps 115, 10-19');
  assert.equal(psalm.structured_content.citation, 'Tv 115, 10-19');
  assert.equal(psalm.structured_content.canonical_citation, 'Ps 115, 10-19');
  assert.equal(psalm.rubric_label, 'Thánh Vịnh · Đọc luân phiên');
  assert.equal(psalm.structured_content.blocks[0].type, 'antiphon');
  assert.equal(psalm.structured_content.blocks[0].label, 'ĐC (Tv 115, 10-19)');

  // Verse blocks preserve alternating structural role & stanza without voice labels
  assert.equal(psalm.structured_content.blocks[1].type, 'verse');
  assert.equal(psalm.structured_content.blocks[1].label, undefined);
  assert.equal(psalm.structured_content.blocks[1].stanza, 1);
  assert.deepEqual(psalm.structured_content.blocks[1].lines, [
    'Tôi đã tin, cả khi tôi nói rằng:',
    'thật tôi quá khổ đau.',
  ]);
  assert.equal(psalm.structured_content.blocks[2].label, undefined);
  assert.equal(psalm.structured_content.blocks[2].stanza, 2);
  assert.deepEqual(psalm.structured_content.blocks[2].lines, [
    'Tôi sẽ nâng chén mừng ơn cứu độ,',
    'và kêu cầu thánh danh Đức Chúa.',
  ]);
  assert.equal(psalm.structured_content.blocks[3].type, 'doxology');
  assert.equal(psalm.structured_content.blocks[3].label, 'Vinh danh');

  // Section 3: Canticle extracts inline citation from opening rubric block
  assert.equal(magnificat.psalm_citation, 'Lc 1, 46-55');
  assert.equal(magnificat.canonical_citation, 'Lk 1, 46-55');
  assert.equal(magnificat.structured_content.blocks[1].lines?.[0], 'Linh hồn tôi ngợi khen Đức Chúa,');
});

test('transformMultilingualLiturgyEntries enforces identical structure and preserves psalm citations across vi, en, and fr', () => {
  const parsedVi = parseLiturgicalHtml(SAMPLE_KPV_HTML_VI, {
    celebrationSlug: 'DEFAULT_PSALTER',
    hourType: 'EVENING_PRAYER_2',
    languageCode: 'vi',
    liturgicalDate: '2026-11-27',
    sourceUrl: 'https://kpv.vn/kinh-chieu',
    psalterWeek: 2,
  });

  const parsedEn = parseLiturgicalHtml(SAMPLE_HTML_EN_WITHOUT_CITATIONS, {
    celebrationSlug: 'DEFAULT_PSALTER',
    hourType: 'EVENING_PRAYER_2',
    languageCode: 'en',
    liturgicalDate: '2026-11-27',
    psalterWeek: 2,
  });

  const parsedFr = parseLiturgicalHtml(SAMPLE_HTML_FR, {
    celebrationSlug: 'DEFAULT_PSALTER',
    hourType: 'EVENING_PRAYER_2',
    languageCode: 'fr',
    liturgicalDate: '2026-11-27',
    psalterWeek: 2,
  });

  const multi = transformMultilingualLiturgyEntries({
    vi: parsedVi,
    en: parsedEn,
    fr: parsedFr,
  });

  // Zero voice/choir labels anywhere across all 3 languages
  const serialized = JSON.stringify(multi);
  assert.equal(FORBIDDEN_VOICE_LABEL_REGEX.test(serialized), false);
  assert.equal(serialized.includes('undefined'), false);

  assert.equal(multi.translations_by_lang.vi.length, 3);
  assert.equal(multi.translations_by_lang.en.length, 3);
  assert.equal(multi.translations_by_lang.fr.length, 3);

  // Every section shares identical section_id, section_order, section_type, and canonical_citation
  for (let i = 0; i < 3; i++) {
    const viSec = multi.translations_by_lang.vi[i];
    const enSec = multi.translations_by_lang.en[i];
    const frSec = multi.translations_by_lang.fr[i];

    assert.equal(enSec.section_id, viSec.section_id);
    assert.equal(frSec.section_id, viSec.section_id);
    assert.equal(enSec.section_order, viSec.section_order);
    assert.equal(frSec.section_order, viSec.section_order);
    assert.equal(enSec.section_type, viSec.section_type);
    assert.equal(frSec.section_type, viSec.section_type);
    assert.equal(enSec.canonical_citation, viSec.canonical_citation);
    assert.equal(frSec.canonical_citation, viSec.canonical_citation);

    // Same top-level JSONB keys across all languages
    assert.deepEqual(
      Object.keys(enSec.structured_content).sort(),
      Object.keys(viSec.structured_content).sort()
    );
    assert.deepEqual(
      Object.keys(frSec.structured_content).sort(),
      Object.keys(viSec.structured_content).sort()
    );
  }

  // English & French inherited citations from Vietnamese source and localized abbreviations properly
  const enPsalm = multi.translations_by_lang.en[1];
  const frPsalm = multi.translations_by_lang.fr[1];
  assert.equal(enPsalm.canonical_citation, 'Ps 115, 10-19');
  assert.equal(enPsalm.psalm_citation, 'Ps 115, 10-19');
  assert.equal(enPsalm.structured_content.blocks[0].label, 'Ant. (Ps 115, 10-19)');
  assert.equal(enPsalm.rubric_label, 'Psalmody · Alternating Stanzas');
  assert.equal(enPsalm.structured_content.blocks[1].lines?.[0], 'I trusted, even when I said:');
  assert.equal(enPsalm.structured_content.blocks[2].lines?.[0], 'The cup of salvation I will raise;');

  assert.equal(frPsalm.canonical_citation, 'Ps 115, 10-19');
  assert.equal(frPsalm.psalm_citation, 'Ps 115, 10-19');
  assert.equal(frPsalm.rubric_label, 'Psalmodie · Strophes alternées');
  assert.equal(frPsalm.structured_content.blocks[1].lines?.[0], 'Je crois, et je parlerai,');

  const enCanticle = multi.translations_by_lang.en[2];
  const frCanticle = multi.translations_by_lang.fr[2];
  assert.equal(enCanticle.psalm_citation, 'Lk 1, 46-55');
  assert.equal(frCanticle.psalm_citation, 'Lc 1, 46-55');

  // Unified app_hour_sections combines all 3 languages with consistent citation
  assert.equal(multi.app_hour_sections.length, 3);
  assert.equal(multi.app_hour_sections[1].citation, 'Ps 115, 10-19');
  assert.equal(multi.app_hour_sections[1].titleByLang.vi, 'Thánh Vịnh 115');
  assert.equal(multi.app_hour_sections[1].titleByLang.en, 'Psalm 115');
  assert.equal(multi.app_hour_sections[1].titleByLang.fr, 'Psaume 115');
});

test('canonicalizeCitation and formatCitationForLanguage keep Scripture references consistent across languages', () => {
  assert.equal(canonicalizeCitation('Tv 62 (63), 2-9'), 'Ps 62 (63), 2-9');
  assert.equal(canonicalizeCitation('Sal 62 (63), 2-9'), 'Ps 62 (63), 2-9');
  assert.equal(formatCitationForLanguage('Tv 62 (63), 2-9', 'vi'), 'Tv 62 (63), 2-9');
  assert.equal(formatCitationForLanguage('Tv 62 (63), 2-9', 'en'), 'Ps 62 (63), 2-9');
  assert.equal(formatCitationForLanguage('Tv 62 (63), 2-9', 'es'), 'Sal 62 (63), 2-9');
  assert.equal(formatCitationForLanguage('Ps 62 (63), 2-9', 'vi'), 'Tv 62 (63), 2-9');
  assert.equal(formatCitationForLanguage('Lc 1, 46-55', 'en'), 'Lk 1, 46-55');
  assert.equal(formatCitationForLanguage('Lk 1, 46-55', 'vi'), 'Lc 1, 46-55');
});

test('resolvePsalmCitation and normalizeScrapedSection work cleanly on raw scraped sections', () => {
  const normalized = normalizeScrapedSection({
    id: 's1',
    entry_id: 'e1',
    section_order: 1,
    section_type: 'PSALMODY',
    title: 'Thánh Vịnh 62 (Bè I / Bè II)',
    citation: 'Tv 62 (63), 2-9',
    content_blocks: [
      { type: 'verse', role: 'CHOIR_1', label: 'Bè I', text: 'Bè I: Lạy Chúa, Ngài là Thiên Chúa con thờ.' },
    ],
  });
  assert.equal(normalized.title, 'Thánh Vịnh 62');
  assert.equal(resolvePsalmCitation(normalized), 'Tv 62 (63), 2-9');
  assert.equal(normalized.content_blocks[0].label, undefined);
  assert.deepEqual(normalized.content_blocks[0].lines, ['Lạy Chúa, Ngài là Thiên Chúa con thờ.']);
});

test('normalizeScrapedContent removes Bè I, Bè II, and reading voice cues from raw kpv.vn content', () => {
  const rawKpvContent = `
    <p>ĐC: (Hát đối đáp) Chúa sẽ lấy cánh Người che chở bạn (Tv 90, 4).</p>
    <p>Bè I · 1 (Bè I đọc): Bạn là người ở dưới sự che chở của Đấng Tối Cao,<br/>và sống dưới bóng Đấng Toàn Năng.</p>
    <p>[Giọng đọc: Bè II] (Bè II thưa)<br/>Bạn sẽ chẳng sợ hãi kinh hoàng ban đêm,<br/>chẳng sợ mũi tên bay lúc ban ngày.</p>
    <p>(Cả cộng đoàn đọc) Vinh danh Chúa Cha và Chúa Con, cùng vinh danh Thánh Thần Thiên Chúa.</p>
  `;

  const resultVi = normalizeScrapedContent(rawKpvContent);
  const serializedVi = JSON.stringify(resultVi);

  assert.equal(resultVi.schema_version, '1.0');
  assert.equal(resultVi.section_type, 'PSALMODY');
  assert.equal(resultVi.citation, 'Tv 90, 4');
  assert.equal(resultVi.canonical_citation, 'Ps 90, 4');
  assert.equal(FORBIDDEN_VOICE_LABEL_REGEX.test(serializedVi), false);
  assert.equal(/Hát đối đáp|Giọng đọc|Bè I đọc|Bè II thưa|Cả cộng đoàn đọc/i.test(serializedVi), false);
  assert.equal(serializedVi.includes('undefined'), false);

  assert.equal(resultVi.blocks.length, 4);
  assert.equal(resultVi.blocks[0].type, 'antiphon');
  assert.equal(resultVi.blocks[0].text, 'Chúa sẽ lấy cánh Người che chở bạn (Tv 90, 4).');
  assert.equal(resultVi.blocks[1].type, 'verse');
  assert.equal(resultVi.blocks[1].label, undefined);
  assert.deepEqual(resultVi.blocks[1].lines, [
    'Bạn là người ở dưới sự che chở của Đấng Tối Cao,',
    'và sống dưới bóng Đấng Toàn Năng.',
  ]);
  assert.equal(resultVi.blocks[2].type, 'verse');
  assert.equal(resultVi.blocks[2].label, undefined);
  assert.deepEqual(resultVi.blocks[2].lines, [
    'Bạn sẽ chẳng sợ hãi kinh hoàng ban đêm,',
    'chẳng sợ mũi tên bay lúc ban ngày.',
  ]);
  assert.equal(resultVi.blocks[3].type, 'doxology');
  assert.equal(resultVi.blocks[3].text, 'Vinh danh Chúa Cha và Chúa Con, cùng vinh danh Thánh Thần Thiên Chúa.');
});

test('normalizeScrapedContent returns identical JSONB schema across Vietnamese, English, French, Spanish, and Italian', () => {
  const enRaw = `
Ant: He will conceal you with his pinions (Ps 90, 4).

Choir I: He who dwells in the shelter of the Most High
and abides in the shade of the Almighty.

(Choir II) You will not fear the terror of the night
nor the arrow that flies by day.

(All together) Glory to the Father, and to the Son, and to the Holy Spirit.
  `;

  const viJsonb = normalizeScrapedContent(
    'ĐC: Chúa che chở bạn (Tv 90, 4).\n\nBè I: Bạn ở dưới sự che chở Đấng Tối Cao,\nvà sống dưới bóng Đấng Toàn Năng.',
    { languageCode: 'vi' }
  );
  const enJsonb = normalizeScrapedContent(enRaw, { languageCode: 'en' });
  const frJsonb = normalizeScrapedContent(enRaw, { languageCode: 'fr', citation: 'Ps 90, 4' });
  const esJsonb = normalizeScrapedContent(enRaw, { languageCode: 'es', citation: 'Ps 90, 4' });
  const itJsonb = normalizeScrapedContent(enRaw, { languageCode: 'it', citation: 'Ps 90, 4' });

  const expectedKeys = Object.keys(viJsonb).sort();
  for (const [lang, obj] of [
    ['en', enJsonb],
    ['fr', frJsonb],
    ['es', esJsonb],
    ['it', itJsonb],
  ] as const) {
    assert.deepEqual(Object.keys(obj).sort(), expectedKeys, `Schema keys mismatch for ${lang}`);
    assert.equal(obj.canonical_citation, 'Ps 90, 4');
    assert.equal(FORBIDDEN_VOICE_LABEL_REGEX.test(JSON.stringify(obj)), false);
  }

  assert.equal(viJsonb.citation, 'Tv 90, 4');
  assert.equal(enJsonb.citation, 'Ps 90, 4');
  assert.equal(frJsonb.citation, 'Ps 90, 4');
  assert.equal(esJsonb.citation, 'Sal 90, 4');
  assert.equal(itJsonb.citation, 'Sal 90, 4');
});
