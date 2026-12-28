export type AdminRoleCode =
  | 'SUPER_ADMIN'
  | 'LITURGY_EDITOR'
  | 'HERITAGE_EDITOR'
  | 'TRANSLATOR';

export type AdminTabId =
  | 'ANALYTICS'
  | 'LITURGY_EDITOR'
  | 'PRAYER_EDITOR'
  | 'BRANCHES_RULES'
  | 'HERITAGE_CRUD'
  | 'CHURCH_SAINT_BIOS'
  | 'TRANSLATOR'
  | 'SIMULATOR'
  | 'SYSTEM_CLOUD'
  | 'ADMIN_TEAM';

export interface AdminRoleRecord {
  uid: string;
  role: AdminRoleCode;
  active: boolean;
  email?: string | null;
  displayName?: string | null;
  createdAt?: string | null;
}

export interface AdminInviteRecord {
  email: string;
  displayName?: string;
  role: AdminRoleCode;
  active: boolean;
  linkedUid?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
  linkedAt?: string | null;
}

export type AdminLinkStatus = 'LINKED' | 'PENDING_FIRST_LOGIN';

export interface AdminRosterEntry {
  entryKey: string;
  source: 'EMAIL_INVITE' | 'UID_ONLY';
  email: string | null;
  displayName: string;
  uid: string | null;
  role: AdminRoleCode;
  active: boolean;
  linkStatus: AdminLinkStatus;
  createdAt?: string | null;
}

export interface AuthUserSnapshot {
  uid: string;
  email: string | null;
  emailVerified: boolean;
}

export type AdminAccessStatus =
  | 'loading'
  | 'unauthenticated'
  | 'unauthorized'
  | 'authorized';

export interface AdminAccessState {
  status: AdminAccessStatus;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  role: AdminRoleCode | null;
  canEditCms: boolean;
  canManageAdmins: boolean;
  email: string | null;
  uid: string | null;
}

export const BOOTSTRAPPED_SUPER_ADMIN_EMAIL = 'nguyenthanhhungb6@gmail.com';

export const ADMIN_ROLE_CODES: readonly AdminRoleCode[] = [
  'SUPER_ADMIN',
  'LITURGY_EDITOR',
  'HERITAGE_EDITOR',
  'TRANSLATOR',
];

const VALID_ADMIN_UID_RE = /^[a-zA-Z0-9_-]{1,128}$/;
const VALID_ADMIN_EMAIL_RE = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/;

export const ADMIN_ROLE_LABELS: Record<AdminRoleCode, Record<string, string>> = {
  SUPER_ADMIN: {
    vi: 'Quản trị viên Cấp cao',
    en: 'Super Admin',
    fr: 'Super Administrateur',
    es: 'Superadministrador',
    it: 'Super Amministratore',
  },
  LITURGY_EDITOR: {
    vi: 'Biên tập viên Phụng vụ',
    en: 'Liturgy Editor',
    fr: 'Éditeur Liturgique',
    es: 'Editor Litúrgico',
    it: 'Editore Liturgico',
  },
  HERITAGE_EDITOR: {
    vi: 'Biên tập viên Di sản',
    en: 'Heritage Editor',
    fr: 'Éditeur Patrimoine',
    es: 'Editor de Patrimonio',
    it: 'Editore Patrimonio',
  },
  TRANSLATOR: {
    vi: 'Biên dịch viên',
    en: 'Translator',
    fr: 'Traducteur',
    es: 'Traductor',
    it: 'Traduttore',
  },
};

export function validateAdminUid(rawUid: string): string | null {
  if (typeof rawUid !== 'string') return null;
  const trimmed = rawUid.trim();
  if (!VALID_ADMIN_UID_RE.test(trimmed)) return null;
  return trimmed;
}

export function normalizeAdminEmail(rawEmail: string): string | null {
  if (typeof rawEmail !== 'string') return null;
  const normalized = rawEmail.trim().toLowerCase();
  if (normalized.length < 3 || normalized.length > 128) return null;
  if (!VALID_ADMIN_EMAIL_RE.test(normalized)) return null;
  return normalized;
}

export function sanitizeAdminDisplayName(rawName: string): string {
  if (typeof rawName !== 'string') return '';
  return rawName.trim().replace(/\s+/g, ' ').slice(0, 100);
}

export function isValidAdminRoleCode(value: unknown): value is AdminRoleCode {
  return typeof value === 'string' && (ADMIN_ROLE_CODES as readonly string[]).includes(value);
}

export type AdminPathIntent = 'ADMIN' | 'LOGIN' | 'PUBLIC';

/**
 * Classifies browser pathnames for discreet Admin entry and strict route protection.
 * - `/admin` or `/admin/*` -> protected Admin workspace
 * - `/login` or `/admin-login` -> discreet Admin Google sign-in modal
 * - everything else -> normal public liturgical reader
 */
export function parseAdminPathIntent(pathname: string): AdminPathIntent {
  const clean = (pathname || '/').trim().toLowerCase().replace(/\/+$/, '') || '/';
  if (clean === '/admin' || clean.startsWith('/admin/')) {
    return 'ADMIN';
  }
  if (clean === '/login' || clean === '/admin-login') {
    return 'LOGIN';
  }
  return 'PUBLIC';
}

export type AdminRouteDecision = 'ALLOW' | 'WAIT' | 'DENY_REDIRECT';

/**
 * Evaluates whether navigation to `pathname` is permitted for the given AdminAccessState.
 * Any guest or non-admin trying to access `/admin` is denied and redirected back to Liturgy.
 */
export function shouldRedirectFromAdminRoute(
  pathname: string,
  access: AdminAccessState
): AdminRouteDecision {
  if (parseAdminPathIntent(pathname) !== 'ADMIN') {
    return 'ALLOW';
  }
  if (access.status === 'loading') {
    return 'WAIT';
  }
  return access.canEditCms ? 'ALLOW' : 'DENY_REDIRECT';
}

export function isBootstrappedSuperAdminUser(user: AuthUserSnapshot | null): boolean {
  if (!user || !user.emailVerified) return false;
  return (user.email ?? '').trim().toLowerCase() === BOOTSTRAPPED_SUPER_ADMIN_EMAIL;
}

/**
 * Pure RBAC resolver mirroring firestore.rules:
 * - Only verified Firebase Auth users matching the bootstrapped Super Admin email,
 *   an active record in /admins/{uid}, or an active email invite in /admin_invites/{email}
 *   are granted CMS access.
 * - Unauthenticated guests and regular signed-in users are strictly denied Admin access.
 */
export function resolveAdminAccessState(
  user: AuthUserSnapshot | null,
  firestoreRoleDoc: Partial<AdminRoleRecord> | null,
  authReady: boolean = true,
  firestoreInviteDoc: Partial<AdminInviteRecord> | null = null
): AdminAccessState {
  if (!authReady) {
    return {
      status: 'loading',
      isAdmin: false,
      isSuperAdmin: false,
      role: null,
      canEditCms: false,
      canManageAdmins: false,
      email: null,
      uid: null,
    };
  }

  if (!user) {
    return {
      status: 'unauthenticated',
      isAdmin: false,
      isSuperAdmin: false,
      role: null,
      canEditCms: false,
      canManageAdmins: false,
      email: null,
      uid: null,
    };
  }

  if (isBootstrappedSuperAdminUser(user)) {
    return {
      status: 'authorized',
      isAdmin: true,
      isSuperAdmin: true,
      role: 'SUPER_ADMIN',
      canEditCms: true,
      canManageAdmins: true,
      email: user.email,
      uid: user.uid,
    };
  }

  const normalizedUserEmail = normalizeAdminEmail(user.email ?? '');

  // Check active email invite first (source of truth for email-delegated admins)
  if (
    user.emailVerified &&
    firestoreInviteDoc &&
    firestoreInviteDoc.active === true &&
    isValidAdminRoleCode(firestoreInviteDoc.role) &&
    normalizedUserEmail &&
    normalizeAdminEmail(firestoreInviteDoc.email ?? '') === normalizedUserEmail
  ) {
    const isSuper = firestoreInviteDoc.role === 'SUPER_ADMIN';
    return {
      status: 'authorized',
      isAdmin: true,
      isSuperAdmin: isSuper,
      role: firestoreInviteDoc.role,
      canEditCms: true,
      canManageAdmins: isSuper,
      email: user.email,
      uid: user.uid,
    };
  }

  if (
    user.emailVerified &&
    firestoreRoleDoc &&
    firestoreRoleDoc.active === true &&
    isValidAdminRoleCode(firestoreRoleDoc.role)
  ) {
    const isSuper = firestoreRoleDoc.role === 'SUPER_ADMIN';
    return {
      status: 'authorized',
      isAdmin: true,
      isSuperAdmin: isSuper,
      role: firestoreRoleDoc.role,
      canEditCms: true,
      canManageAdmins: isSuper,
      email: user.email,
      uid: user.uid,
    };
  }

  return {
    status: 'unauthorized',
    isAdmin: false,
    isSuperAdmin: false,
    role: null,
    canEditCms: false,
    canManageAdmins: false,
    email: user.email,
    uid: user.uid,
  };
}

/**
 * Merges `/admin_invites` (email grants, pending or linked) with `/admins` (UID grants)
 * into a deduplicated roster for AdminTeamPanel.
 */
export function mergeAdminRoster(
  invites: AdminInviteRecord[],
  uidRoles: AdminRoleRecord[]
): AdminRosterEntry[] {
  const uidById = new Map<string, AdminRoleRecord>();
  const uidByEmail = new Map<string, AdminRoleRecord>();
  const consumedUids = new Set<string>();

  for (const roleDoc of Array.isArray(uidRoles) ? uidRoles : []) {
    if (!roleDoc || !roleDoc.uid) continue;
    uidById.set(roleDoc.uid, roleDoc);
    const normEmail = normalizeAdminEmail(roleDoc.email ?? '');
    if (normEmail) {
      uidByEmail.set(normEmail, roleDoc);
    }
  }

  const entries: AdminRosterEntry[] = [];

  for (const invite of Array.isArray(invites) ? invites : []) {
    const normEmail = normalizeAdminEmail(invite?.email ?? '');
    if (!normEmail || !isValidAdminRoleCode(invite?.role)) continue;

    const linkedDoc =
      (invite.linkedUid ? uidById.get(invite.linkedUid) : undefined) ??
      uidByEmail.get(normEmail);
    const resolvedUid = invite.linkedUid?.trim() || linkedDoc?.uid || null;
    if (resolvedUid) {
      consumedUids.add(resolvedUid);
    }

    entries.push({
      entryKey: `email:${normEmail}`,
      source: 'EMAIL_INVITE',
      email: normEmail,
      displayName: sanitizeAdminDisplayName(
        invite.displayName || linkedDoc?.displayName || ''
      ),
      uid: resolvedUid,
      role: invite.role,
      active: Boolean(invite.active),
      linkStatus: resolvedUid ? 'LINKED' : 'PENDING_FIRST_LOGIN',
      createdAt: invite.createdAt ?? linkedDoc?.createdAt ?? null,
    });
  }

  for (const roleDoc of Array.isArray(uidRoles) ? uidRoles : []) {
    if (!roleDoc || !roleDoc.uid || consumedUids.has(roleDoc.uid)) continue;
    if (!isValidAdminRoleCode(roleDoc.role)) continue;
    const normEmail = normalizeAdminEmail(roleDoc.email ?? '');
    entries.push({
      entryKey: `uid:${roleDoc.uid}`,
      source: 'UID_ONLY',
      email: normEmail,
      displayName: sanitizeAdminDisplayName(roleDoc.displayName || ''),
      uid: roleDoc.uid,
      role: roleDoc.role,
      active: Boolean(roleDoc.active),
      linkStatus: 'LINKED',
      createdAt: roleDoc.createdAt ?? null,
    });
  }

  return entries.sort((a, b) => {
    const labelA = (a.email ?? a.uid ?? '').toLowerCase();
    const labelB = (b.email ?? b.uid ?? '').toLowerCase();
    return labelA.localeCompare(labelB);
  });
}

/**
 * Determines which Admin tabs are accessible for a given AdminAccessState.
 * Guests / non-admin users receive an empty list (zero access to Admin workspace).
 */
export function getVisibleAdminTabs(access: AdminAccessState): AdminTabId[] {
  if (!access.canEditCms || !access.role) {
    return [];
  }

  let tabs: AdminTabId[];
  switch (access.role) {
    case 'SUPER_ADMIN':
      tabs = [
        'ANALYTICS',
        'LITURGY_EDITOR',
        'PRAYER_EDITOR',
        'BRANCHES_RULES',
        'HERITAGE_CRUD',
        'CHURCH_SAINT_BIOS',
        'TRANSLATOR',
        'SIMULATOR',
        'SYSTEM_CLOUD',
      ];
      break;
    case 'LITURGY_EDITOR':
      tabs = [
        'ANALYTICS',
        'LITURGY_EDITOR',
        'PRAYER_EDITOR',
        'BRANCHES_RULES',
        'CHURCH_SAINT_BIOS',
        'SIMULATOR',
      ];
      break;
    case 'HERITAGE_EDITOR':
      tabs = [
        'ANALYTICS',
        'PRAYER_EDITOR',
        'HERITAGE_CRUD',
        'CHURCH_SAINT_BIOS',
        'SIMULATOR',
      ];
      break;
    case 'TRANSLATOR':
      tabs = ['ANALYTICS', 'TRANSLATOR', 'SIMULATOR'];
      break;
    default:
      tabs = [];
  }

  if (access.canManageAdmins) {
    tabs.push('ADMIN_TEAM');
  }
  return tabs;
}

export function canAccessAdminTab(access: AdminAccessState, tab: AdminTabId): boolean {
  return getVisibleAdminTabs(access).includes(tab);
}
