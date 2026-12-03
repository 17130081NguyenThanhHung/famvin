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
  | 'TRANSLATOR'
  | 'SIMULATOR'
  | 'SYSTEM_CLOUD'
  | 'ADMIN_TEAM';

export interface AdminRoleRecord {
  uid: string;
  role: AdminRoleCode;
  active: boolean;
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
  const trimmed = rawUid.trim();
  if (!VALID_ADMIN_UID_RE.test(trimmed)) return null;
  return trimmed;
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
 * - Only verified Firebase Auth users matching the bootstrapped Super Admin email
 *   or an active record in /admins/{uid} are granted CMS access.
 * - Unauthenticated guests and regular signed-in users are strictly denied Admin access.
 */
export function resolveAdminAccessState(
  user: AuthUserSnapshot | null,
  firestoreRoleDoc: Partial<AdminRoleRecord> | null,
  authReady: boolean = true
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

  if (
    user.emailVerified &&
    firestoreRoleDoc &&
    firestoreRoleDoc.active === true &&
    isValidAdminRoleCode(firestoreRoleDoc.role)
  ) {
    return {
      status: 'authorized',
      isAdmin: true,
      isSuperAdmin: false,
      role: firestoreRoleDoc.role,
      canEditCms: true,
      canManageAdmins: false,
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
        'TRANSLATOR',
        'SIMULATOR',
        'SYSTEM_CLOUD',
      ];
      break;
    case 'LITURGY_EDITOR':
      tabs = ['ANALYTICS', 'LITURGY_EDITOR', 'PRAYER_EDITOR', 'BRANCHES_RULES', 'SIMULATOR'];
      break;
    case 'HERITAGE_EDITOR':
      tabs = ['ANALYTICS', 'PRAYER_EDITOR', 'HERITAGE_CRUD', 'SIMULATOR'];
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
