import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BOOTSTRAPPED_SUPER_ADMIN_EMAIL,
  canAccessAdminTab,
  getVisibleAdminTabs,
  isBootstrappedSuperAdminUser,
  isValidAdminRoleCode,
  parseAdminPathIntent,
  resolveAdminAccessState,
  shouldRedirectFromAdminRoute,
  validateAdminUid,
} from './admin-auth';

test('resolveAdminAccessState blocks guests, unverified users, and non-admin accounts from Admin CMS', () => {
  const loading = resolveAdminAccessState(null, null, false);
  assert.equal(loading.status, 'loading');
  assert.equal(loading.canEditCms, false);

  const guest = resolveAdminAccessState(null, null, true);
  assert.equal(guest.status, 'unauthenticated');
  assert.equal(guest.canEditCms, false);
  assert.equal(guest.canManageAdmins, false);
  assert.deepEqual(getVisibleAdminTabs(guest), []);

  // Unverified email matching super admin must still be rejected (mirrors firestore.rules)
  const unverified = resolveAdminAccessState(
    { uid: 'u1', email: BOOTSTRAPPED_SUPER_ADMIN_EMAIL, emailVerified: false },
    null,
    true
  );
  assert.equal(unverified.status, 'unauthorized');
  assert.equal(unverified.canEditCms, false);
  assert.deepEqual(getVisibleAdminTabs(unverified), []);

  // Regular signed-in user with no /admins/{uid} record receives zero Admin tabs
  const regularUser = resolveAdminAccessState(
    { uid: 'u2', email: 'visitor@example.com', emailVerified: true },
    null,
    true
  );
  assert.equal(regularUser.status, 'unauthorized');
  assert.equal(regularUser.canEditCms, false);
  assert.equal(canAccessAdminTab(regularUser, 'ANALYTICS'), false);
  assert.equal(canAccessAdminTab(regularUser, 'LITURGY_EDITOR'), false);
  assert.equal(canAccessAdminTab(regularUser, 'PRAYER_EDITOR'), false);
  assert.equal(canAccessAdminTab(regularUser, 'SIMULATOR'), false);
});

test('resolveAdminAccessState grants SUPER_ADMIN to verified owner email and role-scoped tabs to active /admins docs', () => {
  const superAdmin = resolveAdminAccessState(
    { uid: 'owner-uid', email: 'NguyenThanhHungB6@gmail.com', emailVerified: true },
    null,
    true
  );
  assert.equal(superAdmin.status, 'authorized');
  assert.equal(superAdmin.isAdmin, true);
  assert.equal(superAdmin.isSuperAdmin, true);
  assert.equal(superAdmin.role, 'SUPER_ADMIN');
  assert.equal(superAdmin.canEditCms, true);
  assert.equal(superAdmin.canManageAdmins, true);
  assert.ok(getVisibleAdminTabs(superAdmin).includes('ANALYTICS'));
  assert.ok(getVisibleAdminTabs(superAdmin).includes('ADMIN_TEAM'));
  assert.ok(getVisibleAdminTabs(superAdmin).includes('PRAYER_EDITOR'));
  assert.ok(getVisibleAdminTabs(superAdmin).includes('HERITAGE_CRUD'));

  const editor = resolveAdminAccessState(
    { uid: 'ed-1', email: 'editor@example.com', emailVerified: true },
    { uid: 'ed-1', role: 'LITURGY_EDITOR', active: true },
    true
  );
  assert.equal(editor.status, 'authorized');
  assert.equal(editor.isAdmin, true);
  assert.equal(editor.isSuperAdmin, false);
  assert.equal(editor.canEditCms, true);
  assert.equal(editor.canManageAdmins, false);
  assert.equal(canAccessAdminTab(editor, 'ANALYTICS'), true);
  assert.equal(canAccessAdminTab(editor, 'LITURGY_EDITOR'), true);
  assert.equal(canAccessAdminTab(editor, 'PRAYER_EDITOR'), true);
  assert.equal(canAccessAdminTab(editor, 'BRANCHES_RULES'), true);
  assert.equal(canAccessAdminTab(editor, 'HERITAGE_CRUD'), false);
  assert.equal(canAccessAdminTab(editor, 'ADMIN_TEAM'), false);

  const heritageEditor = resolveAdminAccessState(
    { uid: 'ed-h', email: 'heritage@example.com', emailVerified: true },
    { uid: 'ed-h', role: 'HERITAGE_EDITOR', active: true },
    true
  );
  assert.deepEqual(getVisibleAdminTabs(heritageEditor), [
    'ANALYTICS',
    'PRAYER_EDITOR',
    'HERITAGE_CRUD',
    'SIMULATOR',
  ]);

  const translator = resolveAdminAccessState(
    { uid: 'ed-t', email: 'translator@example.com', emailVerified: true },
    { uid: 'ed-t', role: 'TRANSLATOR', active: true },
    true
  );
  assert.deepEqual(getVisibleAdminTabs(translator), ['ANALYTICS', 'TRANSLATOR', 'SIMULATOR']);

  const deactivated = resolveAdminAccessState(
    { uid: 'ed-2', email: 'former@example.com', emailVerified: true },
    { uid: 'ed-2', role: 'HERITAGE_EDITOR', active: false },
    true
  );
  assert.equal(deactivated.status, 'unauthorized');
  assert.equal(deactivated.canEditCms, false);
  assert.deepEqual(getVisibleAdminTabs(deactivated), []);
});

test('parseAdminPathIntent and shouldRedirectFromAdminRoute protect /admin', () => {
  assert.equal(parseAdminPathIntent('/admin'), 'ADMIN');
  assert.equal(parseAdminPathIntent('/login'), 'LOGIN');
  assert.equal(parseAdminPathIntent('/'), 'PUBLIC');

  const guest = resolveAdminAccessState(null, null, true);
  assert.equal(shouldRedirectFromAdminRoute('/admin', guest), 'DENY_REDIRECT');
  assert.equal(shouldRedirectFromAdminRoute('/', guest), 'ALLOW');

  const admin = resolveAdminAccessState(
    { uid: 'owner', email: BOOTSTRAPPED_SUPER_ADMIN_EMAIL, emailVerified: true },
    null,
    true
  );
  assert.equal(shouldRedirectFromAdminRoute('/admin', admin), 'ALLOW');
});

test('validateAdminUid and isValidAdminRoleCode enforce firestore.rules constraints', () => {
  assert.equal(validateAdminUid('  abc_123-XYZ  '), 'abc_123-XYZ');
  assert.equal(validateAdminUid(''), null);
  assert.equal(validateAdminUid('../admins/other'), null);
  assert.equal(validateAdminUid('uid with spaces'), null);
  assert.equal(validateAdminUid('a'.repeat(129)), null);

  assert.equal(isValidAdminRoleCode('SUPER_ADMIN'), true);
  assert.equal(isValidAdminRoleCode('LITURGY_EDITOR'), true);
  assert.equal(isValidAdminRoleCode('HERITAGE_EDITOR'), true);
  assert.equal(isValidAdminRoleCode('TRANSLATOR'), true);
  assert.equal(isValidAdminRoleCode('GUEST'), false);
  assert.equal(isValidAdminRoleCode(null), false);
});

test('isBootstrappedSuperAdminUser identifies verified owner email without Firestore lookup', () => {
  assert.equal(isBootstrappedSuperAdminUser(null), false);
  assert.equal(
    isBootstrappedSuperAdminUser({
      uid: 'owner-uid',
      email: 'NguyenThanhHungB6@gmail.com',
      emailVerified: true,
    }),
    true
  );
  assert.equal(
    isBootstrappedSuperAdminUser({
      uid: 'owner-uid',
      email: BOOTSTRAPPED_SUPER_ADMIN_EMAIL,
      emailVerified: false,
    }),
    false
  );
  assert.equal(
    isBootstrappedSuperAdminUser({
      uid: 'other-uid',
      email: 'editor@example.com',
      emailVerified: true,
    }),
    false
  );
});
