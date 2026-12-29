import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { uiLabel } from './i18n.ts';
import { resolveGlobalContentText } from '../services/global-content-cms.ts';
import {
  getCreditsSectionOrder,
  loadIcelCopyrightNotice,
  OFFICIAL_ICEL_COPYRIGHT_NOTICE,
} from './liturgical-credits.ts';
import {
  CreditsCopyrightModal,
  createCreditsEscapeKeyHandler,
  handleCreditsBackdropClick,
} from '../components/common/CreditsCopyrightModal.tsx';
import { clearKpvBookMemoryCache } from './kpv-book-loader.ts';

const ROOT = process.cwd();

describe('Footer & CreditsCopyrightModal', () => {
  it('removes the static en-icel-copyright-footer block from LiturgyWorkspace.tsx', () => {
    const workspaceSrc = fs.readFileSync(
      path.join(ROOT, 'src/components/liturgy/LiturgyWorkspace.tsx'),
      'utf8'
    );
    assert.equal(
      workspaceSrc.includes('en-icel-copyright-footer'),
      false,
      'Static en-icel-copyright-footer must be completely removed from LiturgyWorkspace.tsx'
    );
    assert.equal(
      workspaceSrc.includes('enCopyrightNotice'),
      false,
      'Unused enCopyrightNotice state must be removed from LiturgyWorkspace.tsx'
    );
  });

  it('provides exact bilingual labels for the global footer credits link (VI & EN)', () => {
    assert.equal(uiLabel('vi', 'footerCreditsLink'), 'Nguồn bản dịch & Bản quyền');
    assert.equal(uiLabel('en', 'footerCreditsLink'), 'Copyright & Liturgical Credits');
    assert.equal(
      resolveGlobalContentText('footerCreditsLink', 'vi', {}),
      'Nguồn bản dịch & Bản quyền'
    );
    assert.equal(
      resolveGlobalContentText('footerCreditsLink', 'en', {}),
      'Copyright & Liturgical Credits'
    );
  });

  it('wires the subtle footer button in App.tsx while preserving safe bottom padding above mobile floating nav & Aa bar', () => {
    const appSrc = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf8');
    assert.match(appSrc, /<footer[\s\S]*?pb-\[calc\(9\.75rem\+env\(safe-area-inset-bottom\)\)\] lg:pb-8/);
    assert.ok(appSrc.includes('data-testid="footer-credits-copyright-btn"'));
    assert.ok(appSrc.includes("t('footerCreditsLink', prefs.primaryLanguage)"));
    assert.ok(appSrc.includes('<CreditsCopyrightModal'));
    assert.ok(appSrc.includes('setCreditsModalOpen(true)'));
    assert.ok(appSrc.includes('setCreditsModalOpen(false)'));
  });

  it('preserves the verbatim official ICEL copyright notice from public/data/kpv-book-en/index.json', async () => {
    const raw = fs.readFileSync(path.join(ROOT, 'public/data/kpv-book-en/index.json'), 'utf8');
    const parsed = JSON.parse(raw) as { copyrightNotice?: string };
    assert.ok(parsed.copyrightNotice && parsed.copyrightNotice.trim().length > 0);
    assert.equal(OFFICIAL_ICEL_COPYRIGHT_NOTICE, parsed.copyrightNotice.trim());

    const origFetch = globalThis.fetch;
    try {
      clearKpvBookMemoryCache();
      globalThis.fetch = (async () =>
        new Response(raw, {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })) as typeof fetch;

      const loaded = await loadIcelCopyrightNotice();
      assert.equal(loaded, parsed.copyrightNotice.trim());
    } finally {
      globalThis.fetch = origFetch;
      clearKpvBookMemoryCache();
    }
  });

  it('does not render modal markup when closed', () => {
    const html = renderToStaticMarkup(
      React.createElement(CreditsCopyrightModal, {
        open: false,
        onClose: () => {},
        lang: 'vi',
      })
    );
    assert.equal(html, '');
  });

  it('renders accessible dialog in VI with all 3 required sections and theme CSS variables', () => {
    const html = renderToStaticMarkup(
      React.createElement(CreditsCopyrightModal, {
        open: true,
        onClose: () => {},
        lang: 'vi',
      })
    );

    assert.ok(html.includes('role="dialog"'));
    assert.ok(html.includes('aria-modal="true"'));
    assert.ok(html.includes('aria-labelledby="credits-copyright-modal-title"'));
    assert.ok(html.includes('id="credits-copyright-modal-title"'));
    assert.ok(html.includes('Nguồn bản dịch &amp; Bản quyền'));

    // Section 1 (prioritized in VI): Vietnamese Liturgy + Vincentian Family CM & DC
    assert.ok(html.includes('Ủy ban Phụng tự trực thuộc Hội đồng Giám mục Việt Nam (HĐGMVN)'));
    assert.ok(html.includes('Nhóm Phiên dịch Các Giờ Kinh Phụng Vụ'));
    assert.ok(html.includes('Tu Hội Truyền Giáo (CM) &amp; Tu Hội Nữ Tử Bác Ái (DC)'));

    // Section 2: Full verbatim ICEL copyright notice
    assert.ok(html.includes('International Commission on English in the Liturgy Corporation (ICEL)'));
    assert.ok(html.includes('The Liturgy of the Hours © 1973, 1974, 1975, ICEL'));
    assert.ok(html.includes('The Roman Missal © 2010, ICEL. All rights reserved.'));

    // Section 3: Non-commercial statement
    assert.ok(
      html.includes(
        'Đây là ứng dụng phi thương mại, được xây dựng nhằm phục vụ đời sống cầu nguyện và mục vụ.'
      )
    );

    // Ordering in VI: Vietnamese & Vincentian sources appear before ICEL English note
    assert.equal(getCreditsSectionOrder('vi'), 'sources-first');
    assert.ok(
      html.indexOf('data-testid="credits-section-sources"') <
        html.indexOf('data-testid="credits-section-icel"')
    );

    // Theme tokens synced across all 4 themes
    assert.ok(html.includes('var(--v-bg-elevated)'));
    assert.ok(html.includes('var(--v-border)'));
    assert.ok(html.includes('var(--v-text-primary)'));
    assert.ok(html.includes('var(--v-text-muted)'));
    assert.ok(html.includes('var(--v-rubric)'));

    // Close button present
    assert.ok(html.includes('data-testid="credits-modal-close-btn"'));
  });

  it('renders accessible dialog in EN prioritizing ICEL copyright attribution first', () => {
    const html = renderToStaticMarkup(
      React.createElement(CreditsCopyrightModal, {
        open: true,
        onClose: () => {},
        lang: 'en',
      })
    );

    assert.ok(html.includes('role="dialog"'));
    assert.ok(html.includes('aria-modal="true"'));
    assert.ok(html.includes('Copyright &amp; Liturgical Credits'));
    assert.ok(html.includes('ICEL Copyright Attribution'));
    assert.ok(html.includes('International Commission on English in the Liturgy Corporation (ICEL)'));
    assert.ok(html.includes('Congregation of the Mission (CM) &amp; Daughters of Charity (DC)'));
    assert.ok(
      html.includes(
        'This is a non-commercial application created solely to support prayer, spiritual life, and pastoral ministry.'
      )
    );

    // Ordering in EN: ICEL appears prominently before sources
    assert.equal(getCreditsSectionOrder('en'), 'icel-first');
    assert.ok(
      html.indexOf('data-testid="credits-section-icel"') <
        html.indexOf('data-testid="credits-section-sources"')
    );
  });

  it('closes cleanly on Escape key and backdrop click while ignoring clicks inside the modal panel', () => {
    let closeCalls = 0;
    const onClose = () => {
      closeCalls += 1;
    };

    // Escape closes; other keys do not
    const onKeyDown = createCreditsEscapeKeyHandler(onClose);
    onKeyDown({ key: 'Enter' });
    onKeyDown({ key: 'Tab' });
    assert.equal(closeCalls, 0);
    onKeyDown({ key: 'Escape' });
    assert.equal(closeCalls, 1);

    // Backdrop click (target === currentTarget) closes; inner click does not
    const backdropEl = { id: 'backdrop' };
    const panelEl = { id: 'panel' };
    handleCreditsBackdropClick({ target: panelEl, currentTarget: backdropEl }, onClose);
    assert.equal(closeCalls, 1);
    handleCreditsBackdropClick({ target: backdropEl, currentTarget: backdropEl }, onClose);
    assert.equal(closeCalls, 2);
  });
});
