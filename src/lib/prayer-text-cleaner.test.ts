import test from 'node:test';
import assert from 'node:assert/strict';
import {
  sanitizePrayersForWebReader,
  stripLegacyPageAndPdfNotes,
} from './prayer-text-cleaner';
import type { VincentianPrayerItem } from '../types/heritage';

test('stripLegacyPageAndPdfNotes removes page numbers and PDF prompts cleanly', () => {
  assert.equal(
    stripLegacyPageAndPdfNotes('Sổ tay Kinh Hằng Ngày Gia đình Vinh Sơn (tr. 4–5 & tr. 21).'),
    'Sổ tay Kinh Hằng Ngày Gia đình Vinh Sơn.'
  );
  assert.equal(
    stripLegacyPageAndPdfNotes('Các lời cầu tắt tiếp theo (tr. 4–5):'),
    'Các lời cầu tắt tiếp theo:'
  );
  assert.equal(
    stripLegacyPageAndPdfNotes('Các Bài Hát Trong Giờ Kinh (Danh Mục Bản Nhạc — tr. 22–38)'),
    'Các Bài Hát Trong Giờ Kinh'
  );
  assert.equal(
    stripLegacyPageAndPdfNotes(
      'Mở tệp "Sổ Tay Kinh Hằng Ngày (PDF gốc)" ở phía trên để xem đầy đủ khuông nhạc trang 22–38.'
    ),
    'Danh mục các bài hát và thánh ca thường dùng trong Giờ Kinh cộng đoàn Gia đình Vinh Sơn.'
  );
  assert.equal(
    stripLegacyPageAndPdfNotes(
      '• Thánh Vịnh 94 (Lm. Thái Nguyên) — tr. 22\n• Salve Regina 1 — tr. 31–32\n• Da Pacem — tr. 37'
    ),
    '• Thánh Vịnh 94 (Lm. Thái Nguyên)\n• Salve Regina 1\n• Da Pacem'
  );
  assert.equal(
    stripLegacyPageAndPdfNotes('AVE MARIS STELLA (tr. 7 & tr. 23)'),
    'AVE MARIS STELLA'
  );
  assert.equal(
    stripLegacyPageAndPdfNotes('Vincentian Daily Prayers Booklet (pp. 15–18).'),
    'Vincentian Daily Prayers Booklet.'
  );
  assert.equal(
    stripLegacyPageAndPdfNotes('1. “Tình yêu sáng tạo đến vô tận” (SV XI, 145-146)'),
    '1. “Tình yêu sáng tạo đến vô tận” (SV XI, 145-146)'
  );
});

test('sanitizePrayersForWebReader cleans hydrated legacy Cloud prayer snapshots', () => {
  const legacyCloudPrayers: VincentianPrayerItem[] = [
    {
      id: 'prayer-booklet-office-chants',
      slug: 'cac-bai-hat-trong-gio-kinh',
      category: 'COMMUNITY_RITE',
      branchCode: 'CM',
      translations: {
        vi: {
          title: 'Các Bài Hát Trong Giờ Kinh (Danh Mục Bản Nhạc — tr. 22–38)',
          rubricInstruction:
            'Mở tệp "Sổ Tay Kinh Hằng Ngày (PDF gốc)" ở phía trên để xem đầy đủ khuông nhạc trang 22–38.',
          blocks: [
            {
              type: 'rubric',
              text: 'Mục lục các bài hát có khuông nhạc trong Sổ tay Kinh Hằng Ngày:',
            },
            {
              type: 'verse',
              text: '• Thánh Vịnh 94 (Lm. Thái Nguyên) — tr. 22\n• Salve Regina 1 — tr. 31–32',
            },
          ],
        },
      },
    },
  ];

  const cleaned = sanitizePrayersForWebReader(legacyCloudPrayers);
  const serialized = JSON.stringify(cleaned);
  assert.doesNotMatch(serialized, /\btr\.\s*\d|\bpp?\.\s*\d|\btrang\s*\d|\bPDF\b/i);
  assert.equal(cleaned[0].translations.vi.title, 'Các Bài Hát Trong Giờ Kinh');
  assert.equal(
    cleaned[0].translations.vi.blocks[1].text,
    '• Thánh Vịnh 94 (Lm. Thái Nguyên)\n• Salve Regina 1'
  );
});
