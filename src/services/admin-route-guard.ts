import type { AdminAccessState } from './admin-auth';
import { extractLangFromPathname } from './app-router';

export type AdminPathIntent = 'ADMIN' | 'LOGIN' | 'PUBLIC';

export type AdminRouteGuardDecision =
  | { action: 'NONE' }
  | { action: 'WAIT_AUTH' }
  | { action: 'ALLOW_ADMIN' }
  | { action: 'OPEN_LOGIN_MODAL' }
  | { action: 'REDIRECT_DENIED'; reason: 'UNAUTHENTICATED' | 'UNAUTHORIZED' };

export const SECRET_LOGO_CLICK_THRESHOLD = 5;
export const SECRET_LOGO_WINDOW_MS = 2500;

/**
 * Classifies a browser pathname (with or without leading `/:lang` prefix) into
 * ADMIN (/admin*), LOGIN (/login*), or PUBLIC.
 */
export function resolveAdminPathIntent(pathname: string): AdminPathIntent {
  const { strippedPathname } = extractLangFromPathname(pathname);
  const normalized = strippedPathname.trim().toLowerCase().replace(/\/+$/, '') || '/';
  if (
    normalized === '/admin' ||
    normalized.startsWith('/admin/') ||
    normalized === '/quan-tri' ||
    normalized.startsWith('/quan-tri/')
  ) {
    return 'ADMIN';
  }
  if (normalized === '/login' || normalized === '/admin-login') {
    return 'LOGIN';
  }
  return 'PUBLIC';
}

/**
 * Evaluates whether navigation to a given pathname is permitted under the current AdminAccessState.
 * - /admin, /quan-tri, /:lang/admin:
 *   - verified Admin -> ALLOW_ADMIN
 *   - signed-in non-admin (unauthorized) -> REDIRECT_DENIED (UNAUTHORIZED)
 *   - guest (unauthenticated) -> OPEN_LOGIN_MODAL (AdminCmsWorkspace never renders before Admin auth)
 * - /login: opens discreet Admin Google Sign-In modal; if already Admin, routes straight into Admin.
 */
export function evaluateAdminRouteGuard(
  pathname: string,
  access: AdminAccessState
): AdminRouteGuardDecision {
  const intent = resolveAdminPathIntent(pathname);

  if (intent === 'PUBLIC') {
    return { action: 'NONE' };
  }

  if (access.status === 'loading') {
    return { action: 'WAIT_AUTH' };
  }

  if (intent === 'LOGIN') {
    if (access.canEditCms) {
      return { action: 'ALLOW_ADMIN' };
    }
    return { action: 'OPEN_LOGIN_MODAL' };
  }

  // intent === 'ADMIN'
  if (access.canEditCms) {
    return { action: 'ALLOW_ADMIN' };
  }

  if (access.status === 'unauthorized') {
    return {
      action: 'REDIRECT_DENIED',
      reason: 'UNAUTHORIZED',
    };
  }

  return { action: 'OPEN_LOGIN_MODAL' };
}

/**
 * Pure 5-click secret logo tap detector within a sliding time window.
 */
export function registerSecretLogoTap(
  recentTimestamps: number[],
  nowMs: number,
  threshold: number = SECRET_LOGO_CLICK_THRESHOLD,
  windowMs: number = SECRET_LOGO_WINDOW_MS
): { triggered: boolean; nextTimestamps: number[] } {
  const withinWindow = recentTimestamps.filter((ts) => nowMs - ts <= windowMs);
  withinWindow.push(nowMs);
  if (withinWindow.length >= threshold) {
    return { triggered: true, nextTimestamps: [] };
  }
  return { triggered: false, nextTimestamps: withinWindow };
}
