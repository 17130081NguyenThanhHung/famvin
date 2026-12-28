export const GOOGLE_AUTH_REDIRECT_PENDING_KEY = 'vincentian_google_auth_redirect_pending_v1';
export const GOOGLE_AUTH_REDIRECT_PENDING_TTL_MS = 5 * 60 * 1000;

export const POPUP_FALLBACK_ERROR_CODES = [
  'auth/popup-blocked',
  'auth/popup-closed-by-user',
  'auth/cancelled-popup-request',
  'auth/operation-not-supported-in-this-environment',
] as const;

const POPUP_FALLBACK_ERROR_CODE_SET = new Set<string>(POPUP_FALLBACK_ERROR_CODES);

const MOBILE_USER_AGENT_RE =
  /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface GoogleAuthEnvironment {
  userAgent?: string;
  platform?: string;
  maxTouchPoints?: number;
  standalone?: boolean;
  matchMedia?: (query: string) => { matches: boolean } | null;
}

export type GoogleAuthSignInOutcome<TCredential> =
  | { method: 'popup'; credential: TCredential }
  | { method: 'redirect'; credential: null };

export interface SignInWithGoogleFallbackDeps<TAuth, TProvider, TCredential> {
  auth: TAuth;
  provider: TProvider;
  signInWithPopup: (auth: TAuth, provider: TProvider) => Promise<TCredential>;
  signInWithRedirect: (auth: TAuth, provider: TProvider) => Promise<void>;
  storage?: StorageLike | null;
  preferRedirect?: boolean;
  env?: GoogleAuthEnvironment;
  nowMs?: number;
}

export interface ConsumeGoogleRedirectDeps<TAuth, TCredential> {
  auth: TAuth;
  getRedirectResult: (auth: TAuth) => Promise<TCredential | null>;
  storage?: StorageLike | null;
}

function getDefaultSessionStorage(): StorageLike | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage ?? null;
  } catch {
    return null;
  }
}

function resolveStorage(storage?: StorageLike | null): StorageLike | null {
  return storage !== undefined ? storage : getDefaultSessionStorage();
}

/**
 * Extracts a Firebase Auth error code (e.g. `auth/popup-blocked`) from either a raw code string
 * or an error object carrying a `.code` property.
 */
export function extractFirebaseAuthErrorCode(errorOrCode: unknown): string {
  if (typeof errorOrCode === 'string') {
    return errorOrCode.trim();
  }
  if (errorOrCode && typeof errorOrCode === 'object') {
    const code = (errorOrCode as { code?: unknown }).code;
    if (typeof code === 'string') {
      return code.trim();
    }
  }
  return '';
}

/**
 * Returns `true` when the runtime is a mobile browser (iOS / Android / iPadOS)
 * or an installed PWA running in standalone display mode, where `signInWithRedirect`
 * is significantly more reliable than `signInWithPopup`.
 */
export function shouldPreferRedirectAuth(env?: GoogleAuthEnvironment): boolean {
  const nav =
    typeof navigator !== 'undefined'
      ? (navigator as Navigator & { standalone?: boolean })
      : undefined;
  const win = typeof window !== 'undefined' ? window : undefined;

  const userAgent = env?.userAgent ?? nav?.userAgent ?? '';
  const platform = env?.platform ?? nav?.platform ?? '';
  const maxTouchPoints = env?.maxTouchPoints ?? nav?.maxTouchPoints ?? 0;

  const isMobileUa = MOBILE_USER_AGENT_RE.test(userAgent);
  const isIpadOsDesktopUa = platform === 'MacIntel' && maxTouchPoints > 1;
  if (isMobileUa || isIpadOsDesktopUa) {
    return true;
  }

  const isIosStandalone =
    env?.standalone !== undefined ? env.standalone === true : nav?.standalone === true;
  if (isIosStandalone) {
    return true;
  }

  const matchMediaFn =
    env?.matchMedia ??
    (win && typeof win.matchMedia === 'function' ? win.matchMedia.bind(win) : undefined);

  if (matchMediaFn) {
    try {
      if (matchMediaFn('(display-mode: standalone)')?.matches === true) {
        return true;
      }
    } catch {
      // Ignore matchMedia errors in restricted environments
    }
  }

  return false;
}

/**
 * Returns `true` for popup-specific Firebase Auth errors that should automatically
 * fall back to `signInWithRedirect`. Non-popup errors (such as network failures)
 * return `false` so they are surfaced cleanly without redirect loops.
 */
export function shouldFallbackToRedirectOnPopupError(errorOrCode: unknown): boolean {
  const code = extractFirebaseAuthErrorCode(errorOrCode);
  return code.length > 0 && POPUP_FALLBACK_ERROR_CODE_SET.has(code);
}

/**
 * Persists a short-lived `sessionStorage` marker before launching `signInWithRedirect`.
 */
export function markGoogleAuthRedirectPending(
  storage?: StorageLike | null,
  nowMs: number = Date.now()
): void {
  const target = resolveStorage(storage);
  if (!target) return;
  try {
    target.setItem(
      GOOGLE_AUTH_REDIRECT_PENDING_KEY,
      JSON.stringify({ pending: true, timestamp: nowMs })
    );
  } catch {
    // Ignore sessionStorage quota/privacy-mode errors
  }
}

/**
 * Clears the pending redirect marker from `sessionStorage`.
 */
export function clearGoogleAuthRedirectPending(storage?: StorageLike | null): void {
  const target = resolveStorage(storage);
  if (!target) return;
  try {
    target.removeItem(GOOGLE_AUTH_REDIRECT_PENDING_KEY);
  } catch {
    // Ignore sessionStorage errors
  }
}

/**
 * Checks whether a non-expired redirect sign-in marker exists in `sessionStorage`.
 * Automatically clears malformed or expired entries (TTL ~5 minutes) to prevent stuck states.
 */
export function hasPendingGoogleAuthRedirect(
  storage?: StorageLike | null,
  nowMs: number = Date.now(),
  ttlMs: number = GOOGLE_AUTH_REDIRECT_PENDING_TTL_MS
): boolean {
  const target = resolveStorage(storage);
  if (!target) return false;
  let raw: string | null = null;
  try {
    raw = target.getItem(GOOGLE_AUTH_REDIRECT_PENDING_KEY);
  } catch {
    return false;
  }
  if (!raw) return false;

  try {
    const parsed = JSON.parse(raw) as { pending?: unknown; timestamp?: unknown };
    const ts = typeof parsed?.timestamp === 'number' ? parsed.timestamp : Number.NaN;
    const isMarked = parsed?.pending === true;
    const isFresh =
      Number.isFinite(ts) && nowMs - ts <= ttlMs && ts - nowMs <= 60_000;
    if (!isMarked || !isFresh) {
      clearGoogleAuthRedirectPending(target);
      return false;
    }
    return true;
  } catch {
    clearGoogleAuthRedirectPending(target);
    return false;
  }
}

/**
 * Performs Google Sign-In with automatic redirect fallback:
 * - On mobile browsers (iOS/Android/iPadOS) or standalone PWA -> marks `sessionStorage` and calls `signInWithRedirect`.
 * - On desktop -> attempts `signInWithPopup` first; if it fails with a popup-recoverable error,
 *   marks `sessionStorage` and falls back to `signInWithRedirect`.
 * - Other errors (e.g., `auth/network-request-failed`) are rethrown cleanly without redirect.
 */
export async function signInWithGoogleWithFallback<TAuth, TProvider, TCredential>(
  deps: SignInWithGoogleFallbackDeps<TAuth, TProvider, TCredential>
): Promise<GoogleAuthSignInOutcome<TCredential>> {
  const storage = resolveStorage(deps.storage);
  const preferRedirect =
    typeof deps.preferRedirect === 'boolean'
      ? deps.preferRedirect
      : shouldPreferRedirectAuth(deps.env);

  const launchRedirect = async (): Promise<GoogleAuthSignInOutcome<TCredential>> => {
    markGoogleAuthRedirectPending(storage, deps.nowMs);
    try {
      await deps.signInWithRedirect(deps.auth, deps.provider);
      return { method: 'redirect', credential: null };
    } catch (redirectError) {
      clearGoogleAuthRedirectPending(storage);
      throw redirectError;
    }
  };

  if (preferRedirect) {
    return launchRedirect();
  }

  try {
    const credential = await deps.signInWithPopup(deps.auth, deps.provider);
    return { method: 'popup', credential };
  } catch (popupError) {
    if (shouldFallbackToRedirectOnPopupError(popupError)) {
      return launchRedirect();
    }
    throw popupError;
  }
}

/**
 * Consumes `getRedirectResult(auth)` on page boot and ALWAYS clears the `sessionStorage`
 * redirect marker in `finally` (whether returning a `UserCredential`, `null`, or throwing).
 */
export async function consumeGoogleRedirectResult<TAuth, TCredential>(
  deps: ConsumeGoogleRedirectDeps<TAuth, TCredential>
): Promise<TCredential | null> {
  const storage = resolveStorage(deps.storage);
  try {
    return await deps.getRedirectResult(deps.auth);
  } finally {
    clearGoogleAuthRedirectPending(storage);
  }
}

/**
 * Produces a clear user-facing error message for Google Sign-In / redirect failures.
 */
export function formatGoogleAuthErrorMessage(error: unknown): string {
  const code = extractFirebaseAuthErrorCode(error);
  if (code === 'auth/network-request-failed') {
    return 'Không thể kết nối máy chủ xác thực Google. Vui lòng kiểm tra kết nối mạng và thử lại.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'Tên miền hiện tại chưa được cấp phép trong Firebase Authentication (Authorized Domains).';
  }
  if (code === 'auth/account-exists-with-different-credential') {
    return 'Email này đã tồn tại với một phương thức đăng nhập khác.';
  }
  if (error instanceof Error && error.message.trim()) {
    return error.message.trim();
  }
  return 'Đăng nhập Google thất bại. Vui lòng thử lại.';
}
