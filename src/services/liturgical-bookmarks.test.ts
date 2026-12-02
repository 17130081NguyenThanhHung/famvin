import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPassageBookmarkId,
  extractPassageText,
  filterLiturgicalBookmarks,
  loadLiturgicalBookmarks,
  removeLiturgicalBookmark,
  saveLiturgicalBookmarks,
  toggleLiturgicalBookmark,
  updateBookmarkNote,
  type LiturgicalBookmarkDraft,
  type StorageLike,
} from './liturgical-bookmarks';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem(key) {
      return map.has(key) ? map.get(key)! : null;
    },
    setItem(key, value) {
      map.set(key, value);
    },
  };
}

test('buildPassageBookmarkId produces distinct deterministic keys for Hour and Mass passages', () => {
  const ps94 = buildPassageBookmarkId({
    kind: 'HOUR',
    dateISO: '2026-12-02',
    hour: 'MORNING_PRAYER',
    sectionId: 'invitatory-psalm',
    invitatoryPsalm: '94',
  });
  const ps99 = buildPassageBookmarkId({
    kind: 'HOUR',
    dateISO: '2026-12-02',
    hour: 'MORNING_PRAYER',
    sectionId: 'invitatory-psalm',
    invitatoryPsalm: '99',
  });
  const gospel = buildPassageBookmarkId({
    kind: 'MASS',
    dateISO: '2026-12-02',
    massMode: 'PROPER',
    readingId: 'mass-gospel',
  });

  assert.equal(ps94, 'HOUR|2026-12-02|MORNING_PRAYER|invitatory-psalm|psalm-94');
  assert.notEqual(ps94, ps99);
  assert.equal(gospel, 'MASS|2026-12-02|PROPER|mass-gospel');
});

test('extractPassageText flattens antiphons, responses, and verse lines[] with word-boundary truncation', () => {
  const { excerpt, fullText } = extractPassageText([
    { type: 'antiphon', label: 'ĐC:', text: 'Ta hãy thờ lạy Chúa.' },
    { type: 'response', leader: 'Lạy Chúa Trời xin mở miệng con', people: 'Cho con cất tiếng ngợi khen Ngài.' },
    {
      type: 'verse',
      lines: [
        'Hãy tung hô Chúa, hỡi toàn thể địa cầu,',
        'phụng thờ Chúa với niềm hoan hỷ,',
        'vào trước thánh nhan Người giữa tiếng hò reo.',
        'Hãy nhìn nhận Chúa là Thượng Đế, chính Người dựng nên ta, ta thuộc về Người, ta là dân Người, là đoàn chiên Người dẫn dắt. Hãy vào cửa thánh điện cất tiếng tạ ơn.',
      ],
    },
  ]);

  assert.ok(fullText.includes('ĐC: Ta hãy thờ lạy Chúa.'));
  assert.ok(fullText.includes('Lạy Chúa Trời xin mở miệng con / Cho con cất tiếng ngợi khen Ngài.'));
  assert.ok(fullText.includes('Hãy tung hô Chúa, hỡi toàn thể địa cầu,\nphụng thờ Chúa với niềm hoan hỷ,'));
  assert.ok(excerpt.length <= 240);
  assert.ok(excerpt.endsWith('…'));
  assert.ok(!excerpt.endsWith(' …'));
});

test('toggle, persist, reload, update note, and remove bookmarks in storage', () => {
  const storage = createMemoryStorage();
  const draft1: LiturgicalBookmarkDraft = {
    id: buildPassageBookmarkId({
      kind: 'HOUR',
      dateISO: '2026-12-02',
      hour: 'MORNING_PRAYER',
      sectionId: 'psalm-1',
    }),
    kind: 'HOUR',
    dateISO: '2026-12-02',
    formattedDate: 'Thứ Tư, 2 tháng 12, 2026',
    celebrationTitle: 'Thứ Tư Tuần 1 Mùa Vọng',
    contextLabel: 'Kinh Sáng',
    title: 'Thánh vịnh 99 (100)',
    citation: 'Tv 99 (100)',
    excerpt: 'Hãy tung hô Chúa, hỡi toàn thể địa cầu.',
    fullText: 'Hãy tung hô Chúa, hỡi toàn thể địa cầu.',
    branchCode: 'CM',
    lang: 'vi',
    hour: 'MORNING_PRAYER',
    sectionId: 'psalm-1',
  };
  const draft2: LiturgicalBookmarkDraft = {
    id: buildPassageBookmarkId({
      kind: 'MASS',
      dateISO: '2026-12-02',
      massMode: 'PROPER',
      readingId: 'mass-gospel',
    }),
    kind: 'MASS',
    dateISO: '2026-12-02',
    formattedDate: 'Thứ Tư, 2 tháng 12, 2026',
    celebrationTitle: 'Thứ Tư Tuần 1 Mùa Vọng',
    contextLabel: 'Bài Đọc Thánh Lễ',
    title: 'Tin Mừng',
    citation: 'Mt 15, 29-37',
    excerpt: 'Khi ấy, Đức Giêsu đến ven biển hồ Galilê.',
    fullText: 'Khi ấy, Đức Giêsu đến ven biển hồ Galilê.',
    branchCode: 'CM',
    lang: 'vi',
    massMode: 'PROPER',
    readingId: 'mass-gospel',
  };

  const step1 = toggleLiturgicalBookmark([], draft1, new Date('2026-12-02T06:00:00.000Z'));
  assert.equal(step1.added, true);
  assert.equal(step1.bookmarks.length, 1);

  const step2 = toggleLiturgicalBookmark(
    step1.bookmarks,
    draft2,
    new Date('2026-12-02T07:00:00.000Z')
  );
  assert.equal(step2.added, true);
  assert.equal(step2.bookmarks.length, 2);

  const withNote = updateBookmarkNote(step2.bookmarks, draft2.id, '  Suy niệm về lòng thương xót  ');
  assert.equal(saveLiturgicalBookmarks(withNote, storage), true);

  const reloaded = loadLiturgicalBookmarks(storage);
  assert.equal(reloaded.length, 2);
  assert.equal(reloaded[0].id, draft2.id); // newest first
  assert.equal(reloaded[0].note, 'Suy niệm về lòng thương xót');

  // Toggle existing removes it
  const toggledOff = toggleLiturgicalBookmark(reloaded, draft1);
  assert.equal(toggledOff.added, false);
  assert.equal(toggledOff.bookmarks.length, 1);

  // Remove remaining
  const empty = removeLiturgicalBookmark(toggledOff.bookmarks, draft2.id);
  assert.equal(empty.length, 0);
});

test('filterLiturgicalBookmarks filters by kind and diacritic-insensitive query', () => {
  const list = [
    {
      id: 'HOUR|2026-12-02|MORNING_PRAYER|psalm-99',
      kind: 'HOUR' as const,
      dateISO: '2026-12-02',
      formattedDate: 'Thứ Tư, 2 tháng 12, 2026',
      celebrationTitle: 'Thánh Vinh Sơn Phaolô',
      contextLabel: 'Kinh Sáng',
      title: 'Thánh vịnh 99',
      citation: 'Tv 99',
      excerpt: 'Hãy tung hô Chúa',
      fullText: 'Hãy tung hô Chúa',
      branchCode: 'CM',
      lang: 'vi',
      savedAtISO: '2026-12-02T06:00:00.000Z',
    },
    {
      id: 'MASS|2026-12-02|PROPER|mass-gospel',
      kind: 'MASS' as const,
      dateISO: '2026-12-02',
      formattedDate: 'Thứ Tư, 2 tháng 12, 2026',
      celebrationTitle: 'Thánh Vinh Sơn Phaolô',
      contextLabel: 'Bài Đọc Thánh Lễ',
      title: 'Tin Mừng',
      citation: 'Lc 4, 18',
      excerpt: 'Thần Khí Chúa ngự trên tôi',
      fullText: 'Thần Khí Chúa ngự trên tôi',
      note: 'Sứ mạng loan báo Tin Mừng cho người nghèo',
      branchCode: 'CM',
      lang: 'vi',
      savedAtISO: '2026-12-02T07:00:00.000Z',
    },
  ];

  assert.equal(filterLiturgicalBookmarks(list, { kind: 'HOUR' }).length, 1);
  assert.equal(filterLiturgicalBookmarks(list, { kind: 'MASS' }).length, 1);
  assert.equal(filterLiturgicalBookmarks(list, { query: 'thanh vinh 99' }).length, 1);
  assert.equal(filterLiturgicalBookmarks(list, { query: 'thanh vinh son' }).length, 2);
  assert.equal(filterLiturgicalBookmarks(list, { query: 'nguoi ngheo' }).length, 1);
  assert.equal(filterLiturgicalBookmarks(list, { query: 'nonexistent' }).length, 0);
});

test('loadLiturgicalBookmarks recovers cleanly from corrupted storage payloads', () => {
  const storage = createMemoryStorage();
  storage.setItem('vincentian_liturgy_bookmarks_v1', '{not-valid-json');
  assert.deepEqual(loadLiturgicalBookmarks(storage), []);
});
