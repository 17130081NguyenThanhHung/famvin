import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  evaluateAdminRouteGuard,
  isNativeCapacitorRuntime,
  registerSecretLogoTap,
  resolveAdminPathIntent,
  shouldShowWebAdminShortcut,
} from './admin-route-guard';
import {
  BOOTSTRAPPED_SUPER_ADMIN_EMAIL,
  resolveAdminAccessState,
} from './admin-auth';

test('resolveAdminPathIntent classifies /admin, /login, localized /:lang/admin, and public paths', () => {
  assert.equal(resolveAdminPathIntent('/admin'), 'ADMIN');
  assert.equal(resolveAdminPathIntent('/admin/'), 'ADMIN');
  assert.equal(resolveAdminPathIntent('/admin/prayers'), 'ADMIN');
  assert.equal(resolveAdminPathIntent('/quan-tri'), 'ADMIN');
  assert.equal(resolveAdminPathIntent('/quan-tri/'), 'ADMIN');
  assert.equal(resolveAdminPathIntent('/en/admin'), 'ADMIN');
  assert.equal(resolveAdminPathIntent('/fr/admin/di-san'), 'ADMIN');
  assert.equal(resolveAdminPathIntent('/login'), 'LOGIN');
  assert.equal(resolveAdminPathIntent('/admin-login/'), 'LOGIN');
  assert.equal(resolveAdminPathIntent('/en/login'), 'LOGIN');
  assert.equal(resolveAdminPathIntent('/'), 'PUBLIC');
  assert.equal(resolveAdminPathIntent('/en'), 'PUBLIC');
  assert.equal(resolveAdminPathIntent('/liturgy'), 'PUBLIC');
  assert.equal(resolveAdminPathIntent('/en/di-san'), 'PUBLIC');
});

test('evaluateAdminRouteGuard opens login modal for guests on /admin, /quan-tri, /:lang/admin and blocks non-admins', () => {
  const loading = resolveAdminAccessState(null, null, false);
  assert.deepEqual(evaluateAdminRouteGuard('/admin', loading), { action: 'WAIT_AUTH' });
  assert.deepEqual(evaluateAdminRouteGuard('/quan-tri', loading), { action: 'WAIT_AUTH' });
  assert.deepEqual(evaluateAdminRouteGuard('/en/admin', loading), { action: 'WAIT_AUTH' });

  const guest = resolveAdminAccessState(null, null, true);
  assert.deepEqual(evaluateAdminRouteGuard('/admin', guest), {
    action: 'OPEN_LOGIN_MODAL',
  });
  assert.deepEqual(evaluateAdminRouteGuard('/quan-tri', guest), {
    action: 'OPEN_LOGIN_MODAL',
  });
  assert.deepEqual(evaluateAdminRouteGuard('/en/admin', guest), {
    action: 'OPEN_LOGIN_MODAL',
  });
  assert.deepEqual(evaluateAdminRouteGuard('/login', guest), {
    action: 'OPEN_LOGIN_MODAL',
  });

  const regularUser = resolveAdminAccessState(
    { uid: 'u-regular', email: 'member@example.com', emailVerified: true },
    null,
    true
  );
  assert.deepEqual(evaluateAdminRouteGuard('/admin', regularUser), {
    action: 'REDIRECT_DENIED',
    reason: 'UNAUTHORIZED',
  });
  assert.deepEqual(evaluateAdminRouteGuard('/quan-tri', regularUser), {
    action: 'REDIRECT_DENIED',
    reason: 'UNAUTHORIZED',
  });
  assert.deepEqual(evaluateAdminRouteGuard('/en/admin', regularUser), {
    action: 'REDIRECT_DENIED',
    reason: 'UNAUTHORIZED',
  });

  const superAdmin = resolveAdminAccessState(
    { uid: 'u-admin', email: BOOTSTRAPPED_SUPER_ADMIN_EMAIL, emailVerified: true },
    null,
    true
  );
  assert.deepEqual(evaluateAdminRouteGuard('/admin', superAdmin), {
    action: 'ALLOW_ADMIN',
  });
  assert.deepEqual(evaluateAdminRouteGuard('/quan-tri', superAdmin), {
    action: 'ALLOW_ADMIN',
  });
  assert.deepEqual(evaluateAdminRouteGuard('/en/admin', superAdmin), {
    action: 'ALLOW_ADMIN',
  });
  assert.deepEqual(evaluateAdminRouteGuard('/login', superAdmin), {
    action: 'ALLOW_ADMIN',
  });
});

test('registerSecretLogoTap triggers on 5 clicks within 2.5s window and resets after trigger', () => {
  let taps: number[] = [];
  for (let i = 0; i < 4; i++) {
    const res = registerSecretLogoTap(taps, 1000 + i * 300);
    assert.equal(res.triggered, false);
    taps = res.nextTimestamps;
  }
  const fifth = registerSecretLogoTap(taps, 2200);
  assert.equal(fifth.triggered, true);
  assert.equal(fifth.nextTimestamps.length, 0);

  // Slow clicks spread beyond 2500ms must NOT trigger
  let slow: number[] = [];
  for (let i = 0; i < 6; i++) {
    const res = registerSecretLogoTap(slow, i * 1000);
    assert.equal(res.triggered, false);
    slow = res.nextTimestamps;
  }
});

test('no public Admin entry points remain in ThemeStudioDrawer or App navigation', () => {
  const drawerSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/studio/ThemeStudioDrawer.tsx'),
    'utf8'
  );
  assert.equal(
    drawerSource.includes('drawer-admin-link'),
    false,
    'ThemeStudioDrawer must not render drawer-admin-link'
  );
  assert.equal(
    drawerSource.includes('onOpenAdmin'),
    false,
    'ThemeStudioDrawer must not accept or invoke onOpenAdmin'
  );

  const appSource = fs.readFileSync(
    path.resolve(process.cwd(), 'src/App.tsx'),
    'utf8'
  );
  assert.equal(
    appSource.includes('onOpenAdmin'),
    false,
    'App.tsx must not pass onOpenAdmin to ThemeStudioDrawer'
  );
  assert.equal(
    /id:\s*['"]ADMIN['"]/.test(appSource),
    false,
    'App.tsx must not include an ADMIN item in navItems / Header / Bottom Nav / Footer'
  );
});

test('shouldShowWebAdminShortcut shows shortcut only for authenticated web admins', () => {
  assert.equal(
    shouldShowWebAdminShortcut({ canEditCms: false, isNativeApp: false }),
    false
  );
  assert.equal(
    shouldShowWebAdminShortcut({ canEditCms: false, isNativeApp: true }),
    false
  );
  assert.equal(
    shouldShowWebAdminShortcut({ canEditCms: true, isNativeApp: true }),
    false
  );
  assert.equal(
    shouldShowWebAdminShortcut({ canEditCms: true, isNativeApp: false }),
    true
  );
});

test('isNativeCapacitorRuntime detects native Capacitor/Ionic runtimes and returns false on web and SSR', () => {
  assert.equal(
    isNativeCapacitorRuntime({ Capacitor: { isNativePlatform: () => true } }),
    true
  );
  assert.equal(
    isNativeCapacitorRuntime({ Capacitor: { getPlatform: () => 'ios' } }),
    true
  );
  assert.equal(
    isNativeCapacitorRuntime({ Capacitor: { getPlatform: () => 'android' } }),
    true
  );
  assert.equal(
    isNativeCapacitorRuntime({ location: { protocol: 'capacitor:' } }),
    true
  );
  assert.equal(
    isNativeCapacitorRuntime({ location: { protocol: 'ionic:' } }),
    true
  );
  assert.equal(
    isNativeCapacitorRuntime({
      Capacitor: { isNativePlatform: () => false, getPlatform: () => 'web' },
      location: { protocol: 'https:', href: 'https://famvin.vercel.app' },
    }),
    false
  );
  assert.equal(
    isNativeCapacitorRuntime({
      location: { protocol: 'https:', href: 'https://famvin.vercel.app' },
    }),
    false
  );
  assert.equal(isNativeCapacitorRuntime(undefined), false);
  assert.equal(isNativeCapacitorRuntime(null), false);
});

