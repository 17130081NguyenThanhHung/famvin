import { initializeApp } from 'firebase/app';
import {
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type UserCredential,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  deleteField,
  disableNetwork,
  doc,
  enableNetwork,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  increment,
  initializeFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type DocumentReference,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { cleanForFirestore, withTimeout } from './firestore-sanitize';
import {
  buildFirestoreInitSettings,
  FIRESTORE_SHARD_FETCH_CONCURRENCY,
  isFirestoreOfflineOrUnavailableError,
  runWithConcurrencyLimit,
} from '../services/firestore-transport';
import {
  buildFirestoreUpgradeUrl,
  FIRESTORE_BATCH_MAX_OPS,
  FIRESTORE_PUBLISH_TIMEOUT_MS,
  isFirestoreQuotaError,
  planIncrementalChunkedPublish,
  reassembleCmsStateFromFirestoreChunks,
  shouldSkipFullChunkedCmsFetch,
  splitCmsStateIntoFirestoreChunks,
} from '../services/firestore-chunked-cms';
import {
  BOOTSTRAPPED_SUPER_ADMIN_EMAIL,
  isValidAdminRoleCode,
  normalizeAdminEmail,
  sanitizeAdminDisplayName,
  validateAdminUid,
  type AdminInviteRecord,
  type AdminRoleCode,
  type AdminRoleRecord,
} from '../services/admin-auth';
import {
  buildLocalDateKey,
  clampMetricCount,
  isValidAnalyticsDateKey,
  sanitizeDailyAnalyticsRecord,
  type DailyAnalyticsRecord,
} from '../services/admin-analytics';
import {
  findStalePresenceKeys,
  MAX_STORED_VISITORS,
  normalizeAnalyticsLang,
  normalizeCountryCode,
  normalizeVisitorCode,
  PRESENCE_STALE_CLEANUP_MS,
  sanitizePresenceDoc,
  sanitizeSummaryDoc,
  sanitizeVisitorsDoc,
  selectVisitorKeysToPrune,
  type GlobalAnalyticsBundle,
  type LocalVisitorProfile,
} from '../services/global-visitor-analytics';
import {
  buildChurchSaintBioFirestorePayload,
  buildSortedChurchSaintBioMap,
  isValidMonthDayKey,
  sanitizeChurchSaintBioDoc,
  type ChurchSaintBioInput,
  type ChurchSaintBioRecord,
} from '../services/church-saint-bios';
import {
  consumeGoogleRedirectResult,
  signInWithGoogleWithFallback,
  type GoogleAuthSignInOutcome,
} from '../services/google-auth-fallback';

export const FIRESTORE_UPGRADE_CONSOLE_URL = buildFirestoreUpgradeUrl(
  firebaseConfig.projectId,
  firebaseConfig.firestoreDatabaseId
);

let lastKnownMainManifestPayload: Record<string, unknown> | null = null;
let sessionWriteQuotaExhausted = false;
let sessionReadQuotaExhausted = false;

export function isSessionReadQuotaExhausted(): boolean {
  return sessionReadQuotaExhausted;
}

export function resetSessionReadQuotaFlag(): void {
  sessionReadQuotaExhausted = false;
}

const app = initializeApp(firebaseConfig);
const isBrowserRuntime = typeof window !== 'undefined' && typeof document !== 'undefined';

function createFirestoreClient() {
  if (isBrowserRuntime) {
    try {
      return initializeFirestore(
        app,
        buildFirestoreInitSettings(true),
        firebaseConfig.firestoreDatabaseId
      );
    } catch {
      return getFirestore(app, firebaseConfig.firestoreDatabaseId);
    }
  }
  return getFirestore(app, firebaseConfig.firestoreDatabaseId);
}

export const db = createFirestoreClient();
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

if (isBrowserRuntime) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    void disableNetwork(db).catch(() => {});
  }
  window.addEventListener('offline', () => {
    void disableNetwork(db).catch(() => {});
  });
  window.addEventListener('online', () => {
    void enableNetwork(db).catch(() => {});
  });
}

function isBrowserOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}

function isOfflineOrUnavailableError(error: unknown): boolean {
  return isFirestoreOfflineOrUnavailableError(error);
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionTested = false;
export async function testFirestoreConnection(): Promise<boolean> {
  if (sessionReadQuotaExhausted) return false;
  if (connectionTested) return true;
  connectionTested = true;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return false;
  }
  try {
    await withTimeout(
      getDocFromServer(doc(db, 'test', 'connection')),
      8_000,
      'Cloud Firestore connection test timed out.'
    );
    return true;
  } catch (error) {
    if (isFirestoreQuotaError(error)) {
      sessionReadQuotaExhausted = true;
      console.warn('Firestore daily read quota reached; local IndexedDB cache remains active.');
      return false;
    }
    if (isOfflineOrUnavailableError(error)) {
      console.warn('Firestore is currently operating in offline mode; local IndexedDB cache remains active.');
      return false;
    }
    // Permission denied on /test/connection still proves server connectivity
    return true;
  }
}

export async function signInWithGoogle(): Promise<GoogleAuthSignInOutcome<UserCredential>> {
  return signInWithGoogleWithFallback({
    auth,
    provider: googleProvider,
    signInWithPopup,
    signInWithRedirect,
  });
}

export async function resolveGoogleRedirectSignIn(): Promise<UserCredential | null> {
  return consumeGoogleRedirectResult({
    auth,
    getRedirectResult,
  });
}

export async function signOutAccount() {
  return signOut(auth);
}

export async function fetchCmsBundle<T>(bundleKey: string): Promise<T | null> {
  if (isBrowserOffline() || sessionReadQuotaExhausted) return null;
  const path = `cms_bundles/${bundleKey}`;
  try {
    const snap = await getDoc(doc(db, 'cms_bundles', bundleKey));
    if (!snap.exists()) return null;
    const data = snap.data();
    return (data?.payload as T) ?? null;
  } catch (error) {
    if (isFirestoreQuotaError(error)) {
      sessionReadQuotaExhausted = true;
      return null;
    }
    if (isOfflineOrUnavailableError(error)) {
      return null;
    }
    if (error instanceof Error && /permission/i.test(error.message)) {
      handleFirestoreError(error, OperationType.GET, path);
    }
    return null;
  }
}

export async function fetchCmsBundleFromServer<T>(
  bundleKey: string
): Promise<
  | { status: 'ok'; payload: T; version: number; updatedAtIso: string | null }
  | { status: 'empty' }
  | { status: 'offline' }
  | { status: 'error'; errorMessage: string }
> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { status: 'offline' };
  }
  if (sessionReadQuotaExhausted) {
    return {
      status: 'error',
      errorMessage:
        'Firestore đã chạm giới hạn đọc miễn phí hằng ngày. Ứng dụng đang sử dụng dữ liệu cục bộ.',
    };
  }
  const path = `cms_bundles/${bundleKey}`;
  try {
    const snap = await getDoc(doc(db, 'cms_bundles', bundleKey));
    if (!snap.exists()) {
      return { status: 'empty' };
    }
    const data = snap.data();
    if (!data?.payload || typeof data.payload !== 'object') {
      return { status: 'empty' };
    }
    const payload = data.payload as T;
    const rawVersion =
      typeof data.version === 'number'
        ? data.version
        : typeof (data.payload as { version?: unknown }).version === 'number'
          ? ((data.payload as { version: number }).version)
          : 1;
    const updatedAtIso =
      typeof data?.updatedAt?.toDate === 'function'
        ? (data.updatedAt.toDate() as Date).toISOString()
        : null;
    return {
      status: 'ok',
      payload,
      version: Math.max(1, Math.floor(rawVersion || 1)),
      updatedAtIso,
    };
  } catch (error) {
    if (isOfflineOrUnavailableError(error)) {
      return { status: 'offline' };
    }
    if (isFirestoreQuotaError(error)) {
      sessionReadQuotaExhausted = true;
      return {
        status: 'error',
        errorMessage:
          'Firestore đã chạm giới hạn đọc miễn phí hằng ngày. Ứng dụng đang sử dụng dữ liệu cục bộ.',
      };
    }
    if (error instanceof Error && /permission/i.test(error.message)) {
      handleFirestoreError(error, OperationType.GET, path);
    }
    return {
      status: 'error',
      errorMessage: error instanceof Error ? error.message : String(error),
    };
  }
}

export async function saveCmsBundle<T extends Record<string, unknown>>(
  bundleKey: string,
  payload: T,
  version: number
): Promise<{ updatedAtIso: string | null }> {
  const path = `cms_bundles/${bundleKey}`;
  if (!auth.currentUser) {
    throw new Error('Vui lòng đăng nhập tài khoản Quản trị viên Google trước khi lưu lên Cloud.');
  }
  const safeVersion = Math.max(1, Math.min(1000000, Math.floor(Number(version) || 1)));
  const sanitizedPayload = cleanForFirestore(payload);
  const bundleRef = doc(db, 'cms_bundles', bundleKey);
  try {
    // Always pass { merge: true } so partial/concurrent fields are safely merged
    // while still supplying all required firestore.rules fields (`hasAll`/`hasOnly`).
    await withTimeout(
      setDoc(
        bundleRef,
        {
          bundleKey,
          version: safeVersion,
          payload: sanitizedPayload,
          updatedBy: auth.currentUser.uid,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      ),
      FIRESTORE_PUBLISH_TIMEOUT_MS
    );
    return { updatedAtIso: new Date().toISOString() };
  } catch (error) {
    if (isOfflineOrUnavailableError(error)) {
      throw new Error(
        'Hiện chưa kết nối được với Firestore Cloud (đang ở chế độ ngoại tuyến). Dữ liệu đã được lưu an toàn trong IndexedDB — vui lòng thử Xuất bản Cloud lại khi mạng ổn định.'
      );
    }
    if (error instanceof Error && /permission/i.test(error.message)) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
    throw error;
  }
}

type ChunkedBatchOp =
  | { kind: 'set'; ref: DocumentReference; data: Record<string, unknown> }
  | { kind: 'delete'; ref: DocumentReference };

/**
 * Publishes ONLY the changed CMS documents to Firestore across chunked collections
 * (`liturgy_config`, `prayers_categories`, `saints_records`, `prayers_items`) using
 * deterministic content-hash diffing + `writeBatch`. Unchanged documents are skipped
 * completely (saving 95-99% Firestore write units), and the entire operation is strictly
 * bounded by a 15-second timeout.
 */
export async function publishChunkedCmsToFirestore(
  serializedPayload: Record<string, unknown>,
  version: number,
  options?: { timeoutMs?: number }
): Promise<{
  updatedAtIso: string;
  writtenDocs: number;
  deletedDocs: number;
  skippedDocs: number;
}> {
  const timeoutMs = options?.timeoutMs ?? FIRESTORE_PUBLISH_TIMEOUT_MS;
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Vui lòng đăng nhập tài khoản Quản trị viên Google trước khi xuất bản lên Cloud.');
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error(
      'Thiết bị đang ngoại tuyến (không có kết nối Internet). Dữ liệu đã được lưu cục bộ — vui lòng thử xuất bản lại khi có mạng.'
    );
  }

  const uid = currentUser.uid;
  const safeVersion = Math.max(1, Math.min(1000000, Math.floor(Number(version) || 1)));
  const chunks = splitCmsStateIntoFirestoreChunks(serializedPayload);

  const executePublish = async () => {
    // 1. Read previous manifest from memory cache or liturgy_config/main (1 compact read)
    // so unchanged saints, prayers, categories, media shards, and heavy config shards are skipped.
    let prevMainPayload: Record<string, unknown> | null = lastKnownMainManifestPayload;
    if (!prevMainPayload) {
      try {
        const prevSnap = await getDoc(doc(db, 'liturgy_config', 'main'));
        if (prevSnap.exists()) {
          const dataPayload = prevSnap.data()?.payload;
          if (dataPayload && typeof dataPayload === 'object') {
            prevMainPayload = dataPayload as Record<string, unknown>;
            lastKnownMainManifestPayload = prevMainPayload;
          }
        }
      } catch {
        // First chunked publish or non-existent manifest: proceed cleanly
      }
    }

    const plan = planIncrementalChunkedPublish(chunks, prevMainPayload);

    if (plan.isNoOp) {
      return {
        updatedAtIso: new Date().toISOString(),
        writtenDocs: 0,
        deletedDocs: 0,
        skippedDocs: plan.skippedUnchangedDocs,
      };
    }

    const ops: ChunkedBatchOp[] = [];

    // 2. Write ONLY changed media & isolated config shards FIRST
    for (const shard of plan.mediaShardsToWrite) {
      ops.push({
        kind: 'set',
        ref: doc(db, 'liturgy_config', shard.configKey),
        data: {
          configKey: shard.configKey,
          version: safeVersion,
          payload: cleanForFirestore(shard.payload),
          updatedBy: uid,
          updatedAt: serverTimestamp(),
        },
      });
    }

    for (const shard of plan.extraShardsToWrite) {
      ops.push({
        kind: 'set',
        ref: doc(db, 'liturgy_config', shard.configKey),
        data: {
          configKey: shard.configKey,
          version: safeVersion,
          payload: cleanForFirestore(shard.payload),
          updatedBy: uid,
          updatedAt: serverTimestamp(),
        },
      });
    }

    // 3. Write prayers_categories/main ONLY if categories changed
    if (plan.writePrayerCategories) {
      ops.push({
        kind: 'set',
        ref: doc(db, 'prayers_categories', 'main'),
        data: {
          docKey: 'main',
          version: safeVersion,
          categories: cleanForFirestore(chunks.prayerCategories),
          updatedBy: uid,
          updatedAt: serverTimestamp(),
        },
      });
    }

    // 4. Write ONLY added/modified saints_records/{saintId}
    for (const saint of plan.saintsToWrite) {
      ops.push({
        kind: 'set',
        ref: doc(db, 'saints_records', saint.docId),
        data: {
          docId: saint.docId,
          visibility: 'PUBLIC',
          orderIndex: saint.orderIndex,
          version: safeVersion,
          record: cleanForFirestore(saint.record),
          updatedBy: uid,
          updatedAt: serverTimestamp(),
        },
      });
    }

    // 5. Write ONLY added/modified prayers_items/{prayerId}
    for (const prayer of plan.prayersToWrite) {
      ops.push({
        kind: 'set',
        ref: doc(db, 'prayers_items', prayer.docId),
        data: {
          docId: prayer.docId,
          visibility: 'PUBLIC',
          orderIndex: prayer.orderIndex,
          version: safeVersion,
          record: cleanForFirestore(prayer.record),
          updatedBy: uid,
          updatedAt: serverTimestamp(),
        },
      });
    }

    // 6. Delete ONLY docs removed since last manifest
    for (const oldSaintId of plan.saintIdsToDelete) {
      ops.push({ kind: 'delete', ref: doc(db, 'saints_records', oldSaintId) });
    }
    for (const oldPrayerId of plan.prayerIdsToDelete) {
      ops.push({ kind: 'delete', ref: doc(db, 'prayers_items', oldPrayerId) });
    }
    for (const oldShardId of plan.mediaShardIdsToDelete) {
      ops.push({ kind: 'delete', ref: doc(db, 'liturgy_config', oldShardId) });
    }
    for (const oldExtraId of plan.extraShardIdsToDelete) {
      ops.push({ kind: 'delete', ref: doc(db, 'liturgy_config', oldExtraId) });
    }

    // 7. Write ultra-compact liturgy_config/main manifest LAST
    if (plan.writeMainConfig) {
      ops.push({
        kind: 'set',
        ref: doc(db, 'liturgy_config', 'main'),
        data: {
          configKey: 'main',
          version: safeVersion,
          payload: cleanForFirestore(chunks.liturgyConfigPayload),
          updatedBy: uid,
          updatedAt: serverTimestamp(),
        },
      });
    }

    // 8. Commit operations in safe writeBatch chunks (<= 400 ops each)
    // Always pass `{ merge: true }` on batch.set while keeping all required rules fields intact.
    for (let offset = 0; offset < ops.length; offset += FIRESTORE_BATCH_MAX_OPS) {
      const slice = ops.slice(offset, offset + FIRESTORE_BATCH_MAX_OPS);
      const batch = writeBatch(db);
      for (const op of slice) {
        if (op.kind === 'set') {
          batch.set(op.ref, op.data, { merge: true });
        } else {
          batch.delete(op.ref);
        }
      }
      await batch.commit();
    }

    // Update in-memory manifest cache & clear quota flag after a successful write
    lastKnownMainManifestPayload = chunks.liturgyConfigPayload;
    sessionWriteQuotaExhausted = false;

    // Best-effort read of exact Firestore serverTimestamp() on liturgy_config/main so
    // local sync checkpoint matches Cloud updatedAt without client clock skew false conflicts.
    let publishedAtIso = new Date().toISOString();
    try {
      const confirmedSnap = await getDoc(doc(db, 'liturgy_config', 'main'));
      const serverTs = confirmedSnap.exists() ? confirmedSnap.data()?.updatedAt : null;
      if (serverTs && typeof serverTs.toDate === 'function') {
        publishedAtIso = (serverTs.toDate() as Date).toISOString();
      }
    } catch {
      // Fall back safely to local ISO timestamp
    }

    return {
      updatedAtIso: publishedAtIso,
      writtenDocs: plan.totalWriteOps,
      deletedDocs: plan.totalDeleteOps,
      skippedDocs: plan.skippedUnchangedDocs,
    };
  };

  try {
    return await withTimeout(
      executePublish(),
      timeoutMs,
      `Quá thời gian chờ (${Math.round(timeoutMs / 1000)} giây) khi đồng bộ dữ liệu lên Firestore Cloud.`
    );
  } catch (error) {
    if (isFirestoreQuotaError(error)) {
      sessionWriteQuotaExhausted = true;
      throw error;
    }
    if (error instanceof Error && /permission|PERMISSION_DENIED/i.test(error.message)) {
      handleFirestoreError(error, OperationType.WRITE, 'liturgy_config/main');
    }
    throw error;
  }
}

export type CloudManifestMetadataResult =
  | {
      status: 'ok';
      version: number;
      updatedAtIso: string | null;
      dataSchemaVersion: string | null;
      updatedBy: string | null;
    }
  | { status: 'empty' }
  | { status: 'offline' }
  | { status: 'error'; errorMessage: string };

/**
 * Ultra-lightweight, strictly READ-ONLY metadata fetch of `liturgy_config/main`
 * (1 Firestore read unit — never scans shards, saints, or prayers).
 * Used for pre-publish conflict detection and cross-device foreground sync checks.
 */
export async function fetchCloudManifestMetadata(options?: {
  timeoutMs?: number;
  bypassQuotaGuard?: boolean;
}): Promise<CloudManifestMetadataResult> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { status: 'offline' };
  }
  if (sessionReadQuotaExhausted && !options?.bypassQuotaGuard) {
    return {
      status: 'error',
      errorMessage:
        'Firestore đã chạm giới hạn đọc miễn phí hằng ngày. Ứng dụng đang sử dụng dữ liệu cục bộ.',
    };
  }
  const timeoutMs = options?.timeoutMs ?? 8_000;
  try {
    const snap = await withTimeout(
      getDoc(doc(db, 'liturgy_config', 'main')),
      timeoutMs,
      'Quá thời gian kiểm tra siêu dữ liệu từ Firestore Cloud.'
    );
    if (!snap.exists()) {
      return { status: 'empty' };
    }
    const data = snap.data();
    const payload =
      data?.payload && typeof data.payload === 'object'
        ? (data.payload as Record<string, unknown>)
        : null;
    const rawVersion =
      typeof data?.version === 'number'
        ? data.version
        : typeof payload?.version === 'number'
          ? (payload.version as number)
          : 1;
    const version = Math.max(1, Math.floor(rawVersion || 1));
    const updatedAtIso =
      typeof data?.updatedAt?.toDate === 'function'
        ? (data.updatedAt.toDate() as Date).toISOString()
        : null;
    const dataSchemaVersion =
      typeof payload?.dataSchemaVersion === 'string' && payload.dataSchemaVersion.trim()
        ? payload.dataSchemaVersion.trim()
        : null;
    const updatedBy =
      typeof data?.updatedBy === 'string' && data.updatedBy.trim() ? data.updatedBy.trim() : null;
    sessionReadQuotaExhausted = false;
    return {
      status: 'ok',
      version,
      updatedAtIso,
      dataSchemaVersion,
      updatedBy,
    };
  } catch (error) {
    if (isOfflineOrUnavailableError(error)) {
      return { status: 'offline' };
    }
    if (isFirestoreQuotaError(error)) {
      sessionReadQuotaExhausted = true;
      return {
        status: 'error',
        errorMessage:
          'Firestore đã chạm giới hạn đọc miễn phí hằng ngày. Ứng dụng đang sử dụng dữ liệu cục bộ.',
      };
    }
    return {
      status: 'error',
      errorMessage: error instanceof Error ? error.message : String(error),
    };
  }
}

export interface FetchChunkedCmsDocSnap {
  exists: () => boolean;
  data: () => Record<string, unknown> | undefined;
}

export interface FetchChunkedCmsQueryDocSnap {
  id: string;
  data: () => Record<string, unknown>;
}

export interface FetchChunkedCmsQuerySnap {
  forEach: (cb: (docSnap: FetchChunkedCmsQueryDocSnap) => void) => void;
}

export interface FetchChunkedCmsDeps {
  isOnline?: () => boolean;
  getConfigDoc?: () => Promise<FetchChunkedCmsDocSnap>;
  getCategoriesDoc?: () => Promise<FetchChunkedCmsDocSnap>;
  getSaintsDocs?: () => Promise<FetchChunkedCmsQuerySnap>;
  getPrayersDocs?: () => Promise<FetchChunkedCmsQuerySnap>;
  getShardDoc?: (shardId: string) => Promise<FetchChunkedCmsDocSnap>;
  fetchLegacyBundle?: <T>() => Promise<
    | { status: 'ok'; payload: T; version: number; updatedAtIso: string | null }
    | { status: 'empty' }
    | { status: 'offline' }
    | { status: 'error'; errorMessage: string }
  >;
}

/**
 * Reads the latest CMS state from Firestore's chunked collections (`liturgy_config/main`,
 * `prayers_categories/main`, `saints_records`, `prayers_items`), falling back seamlessly
 * to legacy `cms_bundles/core_state` if chunked documents have not been published yet.
 * Strictly READ-ONLY against Firestore. Uses quota-efficient `getDoc`/`getDocs`.
 * Any partial-fetch error or missing required document/shard returns `{ status: 'error' }`
 * so callers NEVER overwrite local IndexedDB state with incomplete data.
 */
export async function fetchChunkedCmsFromServer<T>(options?: {
  timeoutMs?: number;
  hasLocalSnapshot?: boolean;
  knownVersion?: number;
  knownUpdatedAtIso?: string | null;
  forceFullFetch?: boolean;
  pullIfVersionDiffers?: boolean;
  fallbackSnapshot?: Record<string, unknown> | null;
  deps?: FetchChunkedCmsDeps;
}): Promise<
  | { status: 'ok'; payload: T; version: number; updatedAtIso: string | null }
  | { status: 'not_modified'; version: number; updatedAtIso: string | null }
  | { status: 'empty' }
  | { status: 'offline' }
  | { status: 'error'; errorMessage: string }
> {
  const deps = options?.deps;
  const onlineNow = deps?.isOnline
    ? deps.isOnline()
    : typeof navigator === 'undefined' || navigator.onLine !== false;
  if (!onlineNow) {
    return { status: 'offline' };
  }
  if (sessionReadQuotaExhausted && !options?.forceFullFetch) {
    return {
      status: 'error',
      errorMessage:
        'Firestore đã chạm giới hạn đọc miễn phí hằng ngày. Ứng dụng đang sử dụng dữ liệu cục bộ.',
    };
  }
  const timeoutMs = options?.timeoutMs ?? FIRESTORE_PUBLISH_TIMEOUT_MS;

  const executeFetch = async (): Promise<
    | { status: 'ok'; payload: T; version: number; updatedAtIso: string | null }
    | { status: 'not_modified'; version: number; updatedAtIso: string | null }
    | { status: 'empty' }
    | { status: 'offline' }
    | { status: 'error'; errorMessage: string }
  > => {
    const configSnap: FetchChunkedCmsDocSnap = deps?.getConfigDoc
      ? await deps.getConfigDoc()
      : await getDoc(doc(db, 'liturgy_config', 'main'));

    if (!configSnap.exists()) {
      // Seamless backward-compatible fallback to legacy monolithic cms_bundles/core_state
      // without issuing unnecessary collection scans on empty chunked collections.
      return deps?.fetchLegacyBundle
        ? deps.fetchLegacyBundle<T>()
        : fetchCmsBundleFromServer<T>('core_state');
    }

    const configDoc = configSnap.data();
    const rawMainPayload = configDoc?.payload;
    if (!rawMainPayload || typeof rawMainPayload !== 'object') {
      return deps?.fetchLegacyBundle
        ? deps.fetchLegacyBundle<T>()
        : fetchCmsBundleFromServer<T>('core_state');
    }

    const mainPayload = rawMainPayload as Record<string, unknown>;
    lastKnownMainManifestPayload = mainPayload;

    const rawManifestVersion =
      typeof configDoc?.version === 'number'
        ? configDoc.version
        : typeof mainPayload.version === 'number'
          ? (mainPayload.version as number)
          : 1;
    const manifestVersion = Math.max(1, Math.floor(rawManifestVersion || 1));
    const rawUpdatedAt = configDoc?.updatedAt as { toDate?: () => Date } | string | null | undefined;
    const manifestUpdatedAtIso =
      rawUpdatedAt && typeof rawUpdatedAt === 'object' && typeof rawUpdatedAt.toDate === 'function'
        ? rawUpdatedAt.toDate().toISOString()
        : typeof rawUpdatedAt === 'string' && rawUpdatedAt.trim()
          ? rawUpdatedAt.trim()
          : null;

    // Manifest-first optimization: if local IndexedDB already matches version & updatedAt,
    // skip scanning saints_records, prayers_items, prayers_categories, and shards (1 read vs ~110+).
    if (
      shouldSkipFullChunkedCmsFetch({
        hasLocalSnapshot: Boolean(options?.hasLocalSnapshot),
        localVersion: options?.knownVersion ?? 0,
        cloudVersion: manifestVersion,
        localUpdatedAtIso: options?.knownUpdatedAtIso ?? null,
        cloudUpdatedAtIso: manifestUpdatedAtIso,
        forceFullFetch: options?.forceFullFetch,
        pullIfVersionDiffers: options?.pullIfVersionDiffers,
      })
    ) {
      sessionReadQuotaExhausted = false;
      return {
        status: 'not_modified',
        version: manifestVersion,
        updatedAtIso: manifestUpdatedAtIso,
      };
    }

    const mediaShardIds = Array.isArray(mainPayload.__mediaShardIds)
      ? mainPayload.__mediaShardIds.filter((id): id is string => typeof id === 'string' && id.length > 0)
      : [];
    const extraShardIds = Array.isArray(mainPayload.__extraConfigShardIds)
      ? mainPayload.__extraConfigShardIds.filter(
          (id): id is string => typeof id === 'string' && id.length > 0
        )
      : [];
    const expectedSaintDocIds = Array.isArray(mainPayload.__saintDocIds)
      ? mainPayload.__saintDocIds.filter((id): id is string => typeof id === 'string' && id.length > 0)
      : [];
    const expectedPrayerDocIds = Array.isArray(mainPayload.__prayerDocIds)
      ? mainPayload.__prayerDocIds.filter((id): id is string => typeof id === 'string' && id.length > 0)
      : [];
    const shardIds = [...mediaShardIds, ...extraShardIds];

    let categoriesSnap: FetchChunkedCmsDocSnap;
    let saintsSnap: FetchChunkedCmsQuerySnap;
    let prayersSnap: FetchChunkedCmsQuerySnap;
    let shardSnaps: FetchChunkedCmsDocSnap[];

    try {
      [categoriesSnap, saintsSnap, prayersSnap] = await Promise.all([
        deps?.getCategoriesDoc
          ? deps.getCategoriesDoc()
          : getDoc(doc(db, 'prayers_categories', 'main')),
        deps?.getSaintsDocs
          ? deps.getSaintsDocs()
          : getDocs(
              query(collection(db, 'saints_records'), where('visibility', '==', 'PUBLIC'), limit(500))
            ),
        deps?.getPrayersDocs
          ? deps.getPrayersDocs()
          : getDocs(
              query(collection(db, 'prayers_items'), where('visibility', '==', 'PUBLIC'), limit(500))
            ),
      ]);

      shardSnaps = await runWithConcurrencyLimit(
        shardIds,
        FIRESTORE_SHARD_FETCH_CONCURRENCY,
        (shardId) =>
          deps?.getShardDoc
            ? deps.getShardDoc(shardId)
            : getDoc(doc(db, 'liturgy_config', shardId))
      );
    } catch (chunkError) {
      if (isFirestoreQuotaError(chunkError)) {
        sessionReadQuotaExhausted = true;
        return {
          status: 'error',
          errorMessage:
            'Firestore đã chạm giới hạn đọc miễn phí hằng ngày khi tải đầy đủ các phân mảnh dữ liệu. Đã giữ nguyên dữ liệu cục bộ.',
        };
      }
      return {
        status: 'error',
        errorMessage:
          chunkError instanceof Error
            ? `Tải thiếu dữ liệu từ Firestore (${chunkError.message}). Đã giữ nguyên bộ nhớ cục bộ.`
            : `Tải thiếu dữ liệu từ Firestore (${String(chunkError)}). Đã giữ nguyên bộ nhớ cục bộ.`,
      };
    }

    // Strict completeness checks: NEVER return status 'ok' on partial/missing required docs or shards
    if (!categoriesSnap || !categoriesSnap.exists()) {
      return {
        status: 'error',
        errorMessage:
          'Thiếu tài liệu bắt buộc prayers_categories/main khi tải từ Firestore. Đã giữ nguyên dữ liệu cục bộ.',
      };
    }
    const categoriesData = categoriesSnap.data();
    if (!categoriesData || !Array.isArray(categoriesData.categories)) {
      return {
        status: 'error',
        errorMessage:
          'Dữ liệu prayers_categories/main không hợp lệ khi tải từ Firestore. Đã giữ nguyên dữ liệu cục bộ.',
      };
    }
    const prayerCategories = categoriesData.categories as unknown[];

    const mediaShardIdSet = new Set(mediaShardIds);
    const mediaShards: Record<string, Record<string, unknown>> = {};
    const extraConfigShards: Record<string, Record<string, unknown>> = {};

    for (let idx = 0; idx < shardIds.length; idx++) {
      const shardId = shardIds[idx];
      const snap = shardSnaps[idx];
      if (!snap || !snap.exists()) {
        return {
          status: 'error',
          errorMessage: `Thiếu phân mảnh dữ liệu bắt buộc liturgy_config/${shardId} khi tải từ Firestore. Đã giữ nguyên dữ liệu cục bộ.`,
        };
      }
      const shardPayload = snap.data()?.payload;
      if (!shardPayload || typeof shardPayload !== 'object' || Array.isArray(shardPayload)) {
        return {
          status: 'error',
          errorMessage: `Phân mảnh dữ liệu liturgy_config/${shardId} không hợp lệ khi tải từ Firestore. Đã giữ nguyên dữ liệu cục bộ.`,
        };
      }
      if (mediaShardIdSet.has(shardId)) {
        const entries = (shardPayload as Record<string, unknown>).entries;
        if (!entries || typeof entries !== 'object' || Array.isArray(entries)) {
          return {
            status: 'error',
            errorMessage: `Phân mảnh ảnh liturgy_config/${shardId} thiếu bảng ánh xạ entries. Đã giữ nguyên dữ liệu cục bộ.`,
          };
        }
        mediaShards[shardId] = shardPayload as Record<string, unknown>;
      } else {
        extraConfigShards[shardId] = shardPayload as Record<string, unknown>;
      }
    }

    const saintsRecords: Array<{ orderIndex: number; record: Record<string, unknown> }> = [];
    const fetchedSaintDocIds = new Set<string>();
    saintsSnap.forEach((docSnap) => {
      const d = docSnap.data();
      if (docSnap.id) fetchedSaintDocIds.add(docSnap.id);
      if (typeof d?.docId === 'string' && d.docId) fetchedSaintDocIds.add(d.docId);
      if (d?.record && typeof d.record === 'object') {
        saintsRecords.push({
          orderIndex: typeof d.orderIndex === 'number' ? d.orderIndex : saintsRecords.length,
          record: d.record as Record<string, unknown>,
        });
      }
    });

    if (expectedSaintDocIds.length > 0) {
      const missingSaints = expectedSaintDocIds.filter((id) => !fetchedSaintDocIds.has(id));
      if (missingSaints.length > 0) {
        return {
          status: 'error',
          errorMessage: `Thiếu ${missingSaints.length} hồ sơ Thánh dự kiến trong saints_records (${missingSaints.slice(0, 3).join(', ')}). Đã giữ nguyên dữ liệu cục bộ.`,
        };
      }
    }

    const prayerItemsRecords: Array<{ orderIndex: number; record: Record<string, unknown> }> = [];
    const fetchedPrayerDocIds = new Set<string>();
    prayersSnap.forEach((docSnap) => {
      const d = docSnap.data();
      if (docSnap.id) fetchedPrayerDocIds.add(docSnap.id);
      if (typeof d?.docId === 'string' && d.docId) fetchedPrayerDocIds.add(d.docId);
      if (d?.record && typeof d.record === 'object') {
        prayerItemsRecords.push({
          orderIndex: typeof d.orderIndex === 'number' ? d.orderIndex : prayerItemsRecords.length,
          record: d.record as Record<string, unknown>,
        });
      }
    });

    if (expectedPrayerDocIds.length > 0) {
      const missingPrayers = expectedPrayerDocIds.filter((id) => !fetchedPrayerDocIds.has(id));
      if (missingPrayers.length > 0) {
        return {
          status: 'error',
          errorMessage: `Thiếu ${missingPrayers.length} bài kinh dự kiến trong prayers_items (${missingPrayers.slice(0, 3).join(', ')}). Đã giữ nguyên dữ liệu cục bộ.`,
        };
      }
    }

    const assembled = reassembleCmsStateFromFirestoreChunks({
      liturgyConfigPayload: mainPayload,
      extraConfigShards,
      mediaShards,
      prayerCategories,
      saintsRecords,
      prayerItemsRecords,
      fallbackSnapshot: options?.fallbackSnapshot ?? null,
    });

    sessionReadQuotaExhausted = false;
    return {
      status: 'ok',
      payload: assembled as T,
      version: manifestVersion,
      updatedAtIso: manifestUpdatedAtIso,
    };
  };

  try {
    return await withTimeout(
      executeFetch(),
      timeoutMs,
      'Quá thời gian tải dữ liệu từ Firestore Cloud.'
    );
  } catch (error) {
    if (isFirestoreQuotaError(error)) {
      sessionReadQuotaExhausted = true;
      return {
        status: 'error',
        errorMessage:
          'Firestore đã chạm giới hạn đọc miễn phí hằng ngày. Ứng dụng đang sử dụng dữ liệu cục bộ.',
      };
    }
    if (isOfflineOrUnavailableError(error)) {
      return { status: 'offline' };
    }
    if (error instanceof Error && /permission/i.test(error.message)) {
      handleFirestoreError(error, OperationType.GET, 'liturgy_config/main');
    }
    return {
      status: 'error',
      errorMessage: error instanceof Error ? error.message : String(error),
    };
  }
}

export async function fetchAdminRoleDoc(uid: string): Promise<AdminRoleRecord | null> {
  if (isBrowserOffline() || sessionReadQuotaExhausted) return null;
  const safeUid = validateAdminUid(uid);
  if (!safeUid || !auth.currentUser) return null;
  const path = `admins/${safeUid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', safeUid));
    if (!snap.exists()) return null;
    const data = snap.data();
    if (!isValidAdminRoleCode(data?.role) || typeof data?.active !== 'boolean') {
      return null;
    }
    return {
      uid: safeUid,
      role: data.role,
      active: data.active,
      email: typeof data?.email === 'string' && data.email ? data.email : null,
      displayName: typeof data?.displayName === 'string' ? data.displayName : null,
      createdAt:
        typeof data?.createdAt?.toDate === 'function'
          ? data.createdAt.toDate().toISOString()
          : null,
    };
  } catch (error) {
    if (isFirestoreQuotaError(error)) {
      sessionReadQuotaExhausted = true;
      return null;
    }
    // Offline/unavailable or non-admin permission denials resolve cleanly to null
    if (
      isOfflineOrUnavailableError(error) ||
      (error instanceof Error && /permission|denied/i.test(error.message))
    ) {
      return null;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchAdminInviteDoc(email: string): Promise<AdminInviteRecord | null> {
  if (sessionReadQuotaExhausted) return null;
  const safeEmail = normalizeAdminEmail(email);
  if (!safeEmail || !auth.currentUser) return null;
  const path = `admin_invites/${safeEmail}`;
  try {
    const snap = await getDoc(doc(db, 'admin_invites', safeEmail));
    if (!snap.exists()) return null;
    const data = snap.data();
    if (!isValidAdminRoleCode(data?.role) || typeof data?.active !== 'boolean') {
      return null;
    }
    return {
      email: safeEmail,
      displayName: typeof data?.displayName === 'string' ? data.displayName : '',
      role: data.role,
      active: data.active,
      linkedUid: typeof data?.linkedUid === 'string' && data.linkedUid ? data.linkedUid : null,
      createdAt:
        typeof data?.createdAt?.toDate === 'function'
          ? data.createdAt.toDate().toISOString()
          : null,
      updatedAt:
        typeof data?.updatedAt?.toDate === 'function'
          ? data.updatedAt.toDate().toISOString()
          : null,
      linkedAt:
        typeof data?.linkedAt?.toDate === 'function'
          ? data.linkedAt.toDate().toISOString()
          : null,
    };
  } catch (error) {
    if (isFirestoreQuotaError(error)) {
      sessionReadQuotaExhausted = true;
      return null;
    }
    if (
      isOfflineOrUnavailableError(error) ||
      (error instanceof Error && /permission|denied/i.test(error.message))
    ) {
      return null;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

/**
 * Resolves a signed-in Google user's admin access from both `/admins/{uid}` and
 * `/admin_invites/{email}`. When an active email invite matches a verified user,
 * automatically links their Firebase UID to `/admin_invites/{email}` and creates/syncs
 * their `/admins/{uid}` profile so both email-based and UID-based rules stay in sync.
 */
export async function resolveAndAutoLinkAdminRole(user: {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  displayName?: string | null;
}): Promise<{
  roleDoc: AdminRoleRecord | null;
  inviteDoc: AdminInviteRecord | null;
  autoLinked: boolean;
}> {
  const safeUid = validateAdminUid(user.uid);
  const safeEmail = user.emailVerified ? normalizeAdminEmail(user.email ?? '') : null;

  const [roleDoc, inviteDoc] = await Promise.all([
    safeUid ? fetchAdminRoleDoc(safeUid) : Promise.resolve(null),
    safeEmail ? fetchAdminInviteDoc(safeEmail) : Promise.resolve(null),
  ]);

  let resolvedRoleDoc = roleDoc;
  let resolvedInviteDoc = inviteDoc;
  let autoLinked = false;

  if (safeUid && safeEmail && inviteDoc && inviteDoc.active) {
    const desiredDisplayName = sanitizeAdminDisplayName(
      inviteDoc.displayName || user.displayName || ''
    );
    const needsInviteLink = inviteDoc.linkedUid !== safeUid;
    const needsUidCreate = !roleDoc;
    const needsUidSync =
      Boolean(roleDoc) &&
      (roleDoc?.role !== inviteDoc.role ||
        roleDoc?.active !== inviteDoc.active ||
        (roleDoc?.email ?? '') !== safeEmail);

    if (needsInviteLink) {
      try {
        await updateDoc(doc(db, 'admin_invites', safeEmail), {
          linkedUid: safeUid,
          linkedAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        resolvedInviteDoc = {
          ...inviteDoc,
          linkedUid: safeUid,
          linkedAt: new Date().toISOString(),
        };
        autoLinked = true;
      } catch (err) {
        console.warn('[admin-auth] Auto-link invite update skipped:', err);
      }
    }

    if (needsUidCreate) {
      try {
        await setDoc(
          doc(db, 'admins', safeUid),
          {
            uid: safeUid,
            email: safeEmail,
            displayName: desiredDisplayName,
            role: inviteDoc.role,
            active: true,
            createdAt: serverTimestamp(),
          },
          { merge: true }
        );
        resolvedRoleDoc = {
          uid: safeUid,
          email: safeEmail,
          displayName: desiredDisplayName,
          role: inviteDoc.role,
          active: true,
          createdAt: new Date().toISOString(),
        };
        autoLinked = true;
      } catch (err) {
        console.warn('[admin-auth] Auto-link /admins/{uid} creation skipped:', err);
      }
    } else if (needsUidSync) {
      try {
        await updateDoc(doc(db, 'admins', safeUid), {
          role: inviteDoc.role,
          active: inviteDoc.active,
          email: safeEmail,
          displayName: desiredDisplayName,
        });
        resolvedRoleDoc = {
          ...(roleDoc as AdminRoleRecord),
          role: inviteDoc.role,
          active: inviteDoc.active,
          email: safeEmail,
          displayName: desiredDisplayName,
        };
        autoLinked = true;
      } catch (err) {
        console.warn('[admin-auth] Auto-link /admins/{uid} sync skipped:', err);
      }
    }
  }

  return {
    roleDoc: resolvedRoleDoc,
    inviteDoc: resolvedInviteDoc,
    autoLinked,
  };
}

export async function listAdminRoles(): Promise<AdminRoleRecord[]> {
  if (!auth.currentUser) return [];
  const path = 'admins';
  try {
    const snap = await getDocs(query(collection(db, 'admins'), limit(200)));
    const rows: AdminRoleRecord[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      if (isValidAdminRoleCode(data?.role) && typeof data?.active === 'boolean') {
        rows.push({
          uid: docSnap.id,
          role: data.role,
          active: data.active,
          email: typeof data?.email === 'string' && data.email ? data.email : null,
          displayName: typeof data?.displayName === 'string' ? data.displayName : null,
          createdAt:
            typeof data?.createdAt?.toDate === 'function'
              ? data.createdAt.toDate().toISOString()
              : null,
        });
      }
    });
    return rows.sort((a, b) => a.uid.localeCompare(b.uid));
  } catch (error) {
    if (isFirestoreQuotaError(error)) {
      sessionReadQuotaExhausted = true;
      throw new Error(
        'Firestore đã chạm giới hạn đọc miễn phí hằng ngày (tự đặt lại vào 00:00 giờ Thái Bình Dương). Vui lòng thử lại sau.'
      );
    }
    if (isOfflineOrUnavailableError(error)) {
      throw new Error('Không thể tải danh sách Quản trị viên do mất kết nối Firestore Cloud.');
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listAdminInvites(): Promise<AdminInviteRecord[]> {
  if (!auth.currentUser) return [];
  const path = 'admin_invites';
  try {
    const snap = await getDocs(query(collection(db, 'admin_invites'), limit(200)));
    const rows: AdminInviteRecord[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      const email = normalizeAdminEmail(typeof data?.email === 'string' ? data.email : docSnap.id);
      if (email && isValidAdminRoleCode(data?.role) && typeof data?.active === 'boolean') {
        rows.push({
          email,
          displayName: typeof data?.displayName === 'string' ? data.displayName : '',
          role: data.role,
          active: data.active,
          linkedUid: typeof data?.linkedUid === 'string' && data.linkedUid ? data.linkedUid : null,
          createdAt:
            typeof data?.createdAt?.toDate === 'function'
              ? data.createdAt.toDate().toISOString()
              : null,
          updatedAt:
            typeof data?.updatedAt?.toDate === 'function'
              ? data.updatedAt.toDate().toISOString()
              : null,
          linkedAt:
            typeof data?.linkedAt?.toDate === 'function'
              ? data.linkedAt.toDate().toISOString()
              : null,
        });
      }
    });
    return rows.sort((a, b) => a.email.localeCompare(b.email));
  } catch (error) {
    if (isFirestoreQuotaError(error)) {
      sessionReadQuotaExhausted = true;
      throw new Error(
        'Firestore đã chạm giới hạn đọc miễn phí hằng ngày (tự đặt lại vào 00:00 giờ Thái Bình Dương). Vui lòng thử lại sau.'
      );
    }
    if (isOfflineOrUnavailableError(error)) {
      throw new Error('Không thể tải danh sách Email quản trị do mất kết nối Firestore Cloud.');
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function upsertAdminEmailInvite(
  rawEmail: string,
  role: AdminRoleCode,
  options?: { displayName?: string; active?: boolean }
): Promise<AdminInviteRecord> {
  const safeEmail = normalizeAdminEmail(rawEmail);
  if (!safeEmail) {
    throw new Error('Địa chỉ Email Google không hợp lệ (ví dụ: tencongtacvien@gmail.com).');
  }
  if (safeEmail === BOOTSTRAPPED_SUPER_ADMIN_EMAIL) {
    throw new Error('Tài khoản Quản trị viên gốc đã được bảo vệ mặc định trong hệ thống.');
  }
  if (!isValidAdminRoleCode(role)) {
    throw new Error('Vai trò Quản trị viên không hợp lệ.');
  }
  if (!auth.currentUser) {
    throw new Error('Vui lòng đăng nhập tài khoản Quản trị viên Cấp cao.');
  }

  const safeDisplayName = sanitizeAdminDisplayName(options?.displayName ?? '');
  const activeFlag = options?.active ?? true;
  const path = `admin_invites/${safeEmail}`;
  const ref = doc(db, 'admin_invites', safeEmail);

  try {
    const existing = await getDoc(ref);
    let linkedUid: string | null = null;

    if (existing.exists()) {
      const existingData = existing.data();
      linkedUid =
        typeof existingData?.linkedUid === 'string' && existingData.linkedUid
          ? existingData.linkedUid
          : null;
      const nextDisplayName =
        options?.displayName !== undefined
          ? safeDisplayName
          : sanitizeAdminDisplayName(
              typeof existingData?.displayName === 'string' ? existingData.displayName : ''
            );

      await updateDoc(ref, {
        displayName: nextDisplayName,
        role,
        active: Boolean(activeFlag),
        updatedAt: serverTimestamp(),
      });

      // Keep linked /admins/{uid} synchronized immediately if already linked
      if (linkedUid && validateAdminUid(linkedUid)) {
        const uidRef = doc(db, 'admins', linkedUid);
        const uidSnap = await getDoc(uidRef);
        if (uidSnap.exists()) {
          await updateDoc(uidRef, {
            role,
            active: Boolean(activeFlag),
            email: safeEmail,
            displayName: nextDisplayName,
          });
        }
      }

      return {
        email: safeEmail,
        displayName: nextDisplayName,
        role,
        active: Boolean(activeFlag),
        linkedUid,
        updatedAt: new Date().toISOString(),
      };
    }

    await setDoc(
      ref,
      {
        email: safeEmail,
        displayName: safeDisplayName,
        role,
        active: Boolean(activeFlag),
        linkedUid: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );

    return {
      email: safeEmail,
      displayName: safeDisplayName,
      role,
      active: Boolean(activeFlag),
      linkedUid: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    if (isOfflineOrUnavailableError(error)) {
      throw new Error('Không thể lưu phân quyền Email do mất kết nối Firestore Cloud.');
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertAdminRole(
  rawUid: string,
  role: AdminRoleCode,
  active: boolean,
  options?: { email?: string | null; displayName?: string }
): Promise<void> {
  const safeUid = validateAdminUid(rawUid);
  if (!safeUid) {
    throw new Error('UID không hợp lệ (chỉ gồm chữ, số, dấu gạch ngang/dưới, tối đa 128 ký tự).');
  }
  if (!isValidAdminRoleCode(role)) {
    throw new Error('Vai trò Quản trị viên không hợp lệ.');
  }
  if (!auth.currentUser) {
    throw new Error('Vui lòng đăng nhập tài khoản Quản trị viên Cấp cao.');
  }
  const safeEmail = options?.email ? normalizeAdminEmail(options.email) : null;
  const safeDisplayName =
    options?.displayName !== undefined ? sanitizeAdminDisplayName(options.displayName) : undefined;

  const path = `admins/${safeUid}`;
  const ref = doc(db, 'admins', safeUid);
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      const updatePayload: Record<string, unknown> = {
        role,
        active: Boolean(active),
      };
      if (safeEmail !== null) updatePayload.email = safeEmail;
      if (safeDisplayName !== undefined) updatePayload.displayName = safeDisplayName;
      await updateDoc(ref, updatePayload);
    } else {
      const createPayload: Record<string, unknown> = {
        uid: safeUid,
        role,
        active: Boolean(active),
        createdAt: serverTimestamp(),
      };
      if (safeEmail) createPayload.email = safeEmail;
      if (safeDisplayName) createPayload.displayName = safeDisplayName;
      await setDoc(ref, createPayload, { merge: true });
    }

    // Also sync matching email invite if present
    if (safeEmail && safeEmail !== BOOTSTRAPPED_SUPER_ADMIN_EMAIL) {
      const inviteRef = doc(db, 'admin_invites', safeEmail);
      const inviteSnap = await getDoc(inviteRef);
      if (inviteSnap.exists()) {
        await updateDoc(inviteRef, {
          role,
          active: Boolean(active),
          ...(safeDisplayName !== undefined ? { displayName: safeDisplayName } : {}),
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    if (isOfflineOrUnavailableError(error)) {
      throw new Error('Không thể cập nhật quyền Quản trị viên do mất kết nối Firestore Cloud.');
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteAdminRole(rawUid: string): Promise<void> {
  const safeUid = validateAdminUid(rawUid);
  if (!safeUid || !auth.currentUser) {
    throw new Error('UID không hợp lệ hoặc chưa đăng nhập.');
  }
  const path = `admins/${safeUid}`;
  try {
    await deleteDoc(doc(db, 'admins', safeUid));
  } catch (error) {
    if (isOfflineOrUnavailableError(error)) {
      throw new Error('Không thể xóa quyền Quản trị viên do mất kết nối Firestore Cloud.');
    }
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function revokeAdminAccess(entry: {
  email?: string | null;
  uid?: string | null;
}): Promise<void> {
  if (!auth.currentUser) {
    throw new Error('Vui lòng đăng nhập tài khoản Quản trị viên Cấp cao.');
  }
  const safeEmail = entry.email ? normalizeAdminEmail(entry.email) : null;
  const safeUid = entry.uid ? validateAdminUid(entry.uid) : null;
  if (!safeEmail && !safeUid) {
    throw new Error('Không xác định được Email hoặc UID cần thu hồi quyền.');
  }

  let resolvedUid = safeUid;

  if (safeEmail) {
    const invitePath = `admin_invites/${safeEmail}`;
    try {
      if (!resolvedUid) {
        const snap = await getDoc(doc(db, 'admin_invites', safeEmail));
        const linked = snap.exists() ? snap.data()?.linkedUid : null;
        if (typeof linked === 'string' && validateAdminUid(linked)) {
          resolvedUid = linked;
        }
      }
      await deleteDoc(doc(db, 'admin_invites', safeEmail));
    } catch (error) {
      if (isOfflineOrUnavailableError(error)) {
        throw new Error('Không thể thu hồi quyền Email do mất kết nối Firestore Cloud.');
      }
      handleFirestoreError(error, OperationType.DELETE, invitePath);
    }
  }

  if (resolvedUid) {
    await deleteAdminRole(resolvedUid);
  }
}

export async function fetchRecentDailyAnalytics(
  maxDays: number = 30,
  options?: { force?: boolean }
): Promise<DailyAnalyticsRecord[]> {
  if (!auth.currentUser) return [];
  if (sessionReadQuotaExhausted && !options?.force) {
    return [];
  }
  const safeLimit = Math.max(1, Math.min(90, Math.floor(maxDays || 30)));
  const path = 'analytics_daily';
  try {
    const q = query(
      collection(db, 'analytics_daily'),
      orderBy('dateKey', 'desc'),
      limit(safeLimit)
    );
    const snap = await getDocs(q);
    sessionReadQuotaExhausted = false;
    const rows: DailyAnalyticsRecord[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      const updatedAt =
        typeof data?.updatedAt?.toDate === 'function'
          ? (data.updatedAt.toDate() as Date).toISOString()
          : null;
      const clean = sanitizeDailyAnalyticsRecord(
        {
          dateKey: typeof data?.dateKey === 'string' ? data.dateKey : docSnap.id,
          activeUsers: data?.activeUsers,
          readerSessions: data?.readerSessions,
          dataEntries: data?.dataEntries,
          publications: data?.publications,
          updatedAt,
        },
        docSnap.id
      );
      if (clean) {
        rows.push(clean);
      }
    });
    return rows.sort((a, b) => a.dateKey.localeCompare(b.dateKey));
  } catch (error) {
    if (isFirestoreQuotaError(error)) {
      sessionReadQuotaExhausted = true;
      console.warn(
        '[analytics_daily] Firestore daily read quota reached; falling back to local analytics cache.'
      );
      return [];
    }
    if (
      isOfflineOrUnavailableError(error) ||
      (error instanceof Error && /permission|denied/i.test(error.message))
    ) {
      return [];
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function upsertDailyAnalyticsRecord(
  record: DailyAnalyticsRecord
): Promise<boolean> {
  if (
    sessionWriteQuotaExhausted ||
    sessionReadQuotaExhausted ||
    !auth.currentUser ||
    !isValidAnalyticsDateKey(record.dateKey)
  ) {
    return false;
  }
  const path = `analytics_daily/${record.dateKey}`;
  try {
    const ref = doc(db, 'analytics_daily', record.dateKey);
    const existingSnap = await getDoc(ref);
    const existingData = existingSnap.exists() ? existingSnap.data() : null;

    const mergedActiveUsers = Math.max(
      clampMetricCount(existingData?.activeUsers),
      clampMetricCount(record.activeUsers)
    );
    const mergedSessions = Math.max(
      clampMetricCount(existingData?.readerSessions),
      clampMetricCount(record.readerSessions),
      mergedActiveUsers
    );
    const mergedEntries = Math.max(
      clampMetricCount(existingData?.dataEntries),
      clampMetricCount(record.dataEntries)
    );
    const mergedPublications = Math.max(
      clampMetricCount(existingData?.publications),
      clampMetricCount(record.publications)
    );

    await setDoc(
      ref,
      {
        dateKey: record.dateKey,
        activeUsers: mergedActiveUsers,
        readerSessions: mergedSessions,
        dataEntries: mergedEntries,
        publications: mergedPublications,
        updatedBy: auth.currentUser.uid,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    return true;
  } catch (error) {
    if (isFirestoreQuotaError(error)) {
      sessionWriteQuotaExhausted = true;
      if (/free daily read units/i.test(error instanceof Error ? error.message : String(error))) {
        sessionReadQuotaExhausted = true;
      }
      return false;
    }
    if (
      isOfflineOrUnavailableError(error) ||
      (error instanceof Error && /permission|denied/i.test(error.message))
    ) {
      return false;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Ultra-lightweight session write for global community analytics (0 Firestore reads).
 * Updates compact aggregated `analytics/summary` and `analytics/visitors` docs once per session.
 */
export async function recordGlobalVisitorSessionToCloud(params: {
  profile: LocalVisitorProfile;
  isFirstEverCloudVisit: boolean;
  isNewDailyVisitor: boolean;
  dateKey?: string;
}): Promise<boolean> {
  if (isBrowserOffline() || sessionWriteQuotaExhausted) return false;
  const code = normalizeVisitorCode(params.profile.visitorCode);
  if (!code) return false;
  const dateKey = params.dateKey && isValidAnalyticsDateKey(params.dateKey)
    ? params.dateKey
    : buildLocalDateKey();
  const countryCode = normalizeCountryCode(params.profile.countryCode);
  const langCode = normalizeAnalyticsLang(params.profile.lang);
  const safeTz = (params.profile.timezone || 'UTC').slice(0, 64);

  try {
    const summaryRef = doc(db, 'analytics', 'summary');
    await setDoc(
      summaryRef,
      {
        docKey: 'summary',
        allTimeUniqueVisitors: increment(params.isFirstEverCloudVisit ? 1 : 0),
        allTimeSessions: increment(1),
        countryCounts: {
          [countryCode]: increment(params.isFirstEverCloudVisit ? 1 : 0),
        },
        languageCounts: {
          [langCode]: increment(params.isFirstEverCloudVisit ? 1 : 0),
        },
        dailyTraffic: {
          [dateKey]: {
            users: increment(params.isNewDailyVisitor ? 1 : 0),
            sessions: increment(1),
          },
        },
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );

    const visitorsRef = doc(db, 'analytics', 'visitors');
    await setDoc(
      visitorsRef,
      {
        docKey: 'visitors',
        entries: {
          [code]: {
            code,
            country: countryCode,
            tz: safeTz,
            lang: langCode,
            visits: Math.max(1, clampMetricCount(params.profile.visits)),
            firstSeenMs: Math.floor(params.profile.firstSeenMs),
            lastSeenMs: Math.floor(params.profile.lastSeenMs),
          },
        },
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    return true;
  } catch (error) {
    if (isFirestoreQuotaError(error)) {
      sessionWriteQuotaExhausted = true;
      return false;
    }
    // Never interrupt liturgy reader UX on background telemetry failures
    return false;
  }
}

/**
 * Lightweight live presence heartbeat write (0 Firestore reads).
 * Called at most every 2 minutes and ONLY while the browser tab is visible.
 */
export async function sendPresenceHeartbeatToCloud(
  profile: LocalVisitorProfile,
  nowMs: number = Date.now()
): Promise<boolean> {
  if (isBrowserOffline() || sessionWriteQuotaExhausted) return false;
  const code = normalizeVisitorCode(profile.visitorCode);
  if (!code) return false;

  try {
    const presenceRef = doc(db, 'analytics', 'presence');
    await setDoc(
      presenceRef,
      {
        docKey: 'presence',
        active: {
          [code]: {
            lastSeenMs: Math.floor(nowMs),
            country: normalizeCountryCode(profile.countryCode),
            lang: normalizeAnalyticsLang(profile.lang),
          },
        },
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    return true;
  } catch (error) {
    if (isFirestoreQuotaError(error)) {
      sessionWriteQuotaExhausted = true;
    }
    return false;
  }
}

/**
 * Lazy Admin-only fetch of the 3 compact aggregated analytics docs (3 getDocs total).
 * Also prunes stale presence heartbeats (> 15 min) or overflow visitors (> 400) if present.
 */
export async function fetchGlobalAnalyticsBundle(
  options?: { force?: boolean }
): Promise<GlobalAnalyticsBundle> {
  if (!auth.currentUser) {
    return { summary: null, presence: null, visitors: null };
  }
  if (isBrowserOffline() || (sessionReadQuotaExhausted && !options?.force)) {
    return { summary: null, presence: null, visitors: null };
  }

  try {
    const [summarySnap, presenceSnap, visitorsSnap] = await Promise.all([
      getDoc(doc(db, 'analytics', 'summary')),
      getDoc(doc(db, 'analytics', 'presence')),
      getDoc(doc(db, 'analytics', 'visitors')),
    ]);
    sessionReadQuotaExhausted = false;

    const toIso = (val: unknown): string | null => {
      if (val && typeof (val as { toDate?: unknown }).toDate === 'function') {
        return ((val as { toDate: () => Date }).toDate()).toISOString();
      }
      return typeof val === 'string' ? val : null;
    };

    const rawSummary = summarySnap.exists() ? summarySnap.data() : null;
    const rawPresence = presenceSnap.exists() ? presenceSnap.data() : null;
    const rawVisitors = visitorsSnap.exists() ? visitorsSnap.data() : null;

    const summary = rawSummary
      ? sanitizeSummaryDoc({ ...rawSummary, updatedAt: toIso(rawSummary.updatedAt) })
      : null;
    const presence = rawPresence
      ? sanitizePresenceDoc({ ...rawPresence, updatedAt: toIso(rawPresence.updatedAt) })
      : null;
    const visitors = rawVisitors
      ? sanitizeVisitorsDoc({ ...rawVisitors, updatedAt: toIso(rawVisitors.updatedAt) })
      : null;

    // Best-effort background cleanup by Admin to keep presence & visitors docs tiny
    if (!sessionWriteQuotaExhausted && presence) {
      const staleKeys = findStalePresenceKeys(presence.active, Date.now(), PRESENCE_STALE_CLEANUP_MS);
      if (staleKeys.length > 0) {
        const patch: Record<string, unknown> = { updatedAt: serverTimestamp() };
        for (const k of staleKeys.slice(0, 100)) {
          patch[`active.${k}`] = deleteField();
        }
        void updateDoc(doc(db, 'analytics', 'presence'), patch).catch(() => {});
      }
    }

    if (!sessionWriteQuotaExhausted && visitors) {
      const pruneKeys = selectVisitorKeysToPrune(visitors.entries, MAX_STORED_VISITORS);
      if (pruneKeys.length > 0) {
        const patch: Record<string, unknown> = { updatedAt: serverTimestamp() };
        for (const k of pruneKeys.slice(0, 100)) {
          patch[`entries.${k}`] = deleteField();
        }
        void updateDoc(doc(db, 'analytics', 'visitors'), patch).catch(() => {});
      }
    }

    return { summary, presence, visitors };
  } catch (error) {
    if (isFirestoreQuotaError(error)) {
      sessionReadQuotaExhausted = true;
      console.warn('[analytics] Firestore daily read quota reached; using local analytics fallback.');
      return { summary: null, presence: null, visitors: null };
    }
    if (
      isOfflineOrUnavailableError(error) ||
      (error instanceof Error && /permission|denied/i.test(error.message))
    ) {
      return { summary: null, presence: null, visitors: null };
    }
    handleFirestoreError(error, OperationType.GET, 'analytics/summary');
  }
}

export interface ChurchSaintBioSaveDeps {
  createDocRef?: (dateKey: string) => DocumentReference;
  writeDoc?: (
    ref: DocumentReference,
    data: Record<string, unknown>,
    options: { merge: true }
  ) => Promise<void>;
  getServerTimestamp?: () => unknown;
}

/**
 * Fetches all PUBLIC General Calendar Saint biographies from Firestore `church_saint_bios`,
 * sorted client-side by `dateKey` (`01-01` -> `12-31`).
 * Throws on offline / network / quota / permission-denied errors so callers NEVER clear local cache.
 */
export async function fetchChurchSaintBiosFromCloud(options?: {
  force?: boolean;
}): Promise<Record<string, ChurchSaintBioRecord>> {
  if (isBrowserOffline()) {
    throw new Error('Thiết bị đang ngoại tuyến; giữ nguyên bộ nhớ đệm Tiểu sử Lịch Chung.');
  }
  if (sessionReadQuotaExhausted && !options?.force) {
    throw new Error(
      'Firestore đã chạm giới hạn đọc miễn phí hằng ngày; giữ nguyên bộ nhớ đệm Tiểu sử Lịch Chung.'
    );
  }
  try {
    const snap = await withTimeout(
      getDocs(
        query(
          collection(db, 'church_saint_bios'),
          where('visibility', '==', 'PUBLIC'),
          limit(400)
        )
      ),
      FIRESTORE_PUBLISH_TIMEOUT_MS,
      'Quá thời gian tải Tiểu sử các Thánh (Lịch Chung) từ Firestore Cloud.'
    );
    const records: ChurchSaintBioRecord[] = [];
    snap.forEach((docSnap) => {
      const sanitized = sanitizeChurchSaintBioDoc(docSnap.data(), docSnap.id);
      if (sanitized) {
        records.push(sanitized);
      }
    });
    sessionReadQuotaExhausted = false;
    return buildSortedChurchSaintBioMap(records);
  } catch (error) {
    if (isFirestoreQuotaError(error)) {
      sessionReadQuotaExhausted = true;
    }
    throw error;
  }
}

/**
 * Upserts a single General Calendar Saint biography into `church_saint_bios/{dateKey}`
 * with `{ merge: true }` and sanitized keys/translations permitted by `firestore.rules`.
 */
export async function saveChurchSaintBioToCloud(
  record: ChurchSaintBioInput,
  uid: string,
  deps?: ChurchSaintBioSaveDeps
): Promise<ChurchSaintBioRecord> {
  const effectiveUid = (uid || auth.currentUser?.uid || '').trim();
  const timestampToken = deps?.getServerTimestamp
    ? deps.getServerTimestamp()
    : serverTimestamp();
  const payload = buildChurchSaintBioFirestorePayload(record, effectiveUid, timestampToken);

  if (!deps?.writeDoc && isBrowserOffline()) {
    throw new Error('Thiết bị đang ngoại tuyến — chưa thể đồng bộ lên Firestore Cloud.');
  }

  const targetRef = deps?.createDocRef
    ? deps.createDocRef(payload.dateKey)
    : doc(db, 'church_saint_bios', payload.dateKey);

  try {
    if (deps?.writeDoc) {
      await deps.writeDoc(
        targetRef,
        payload as unknown as Record<string, unknown>,
        { merge: true }
      );
    } else {
      await withTimeout(
        setDoc(targetRef, payload, { merge: true }),
        FIRESTORE_PUBLISH_TIMEOUT_MS,
        'Quá thời gian lưu Tiểu sử Lịch Chung lên Firestore Cloud.'
      );
    }
    sessionWriteQuotaExhausted = false;
    return {
      dateKey: payload.dateKey,
      title: payload.title,
      rank: payload.rank,
      summary: payload.summary,
      fullBio: payload.fullBio,
      sourceUrl: payload.sourceUrl,
      ...(payload.translations ? { translations: payload.translations } : {}),
      visibility: 'PUBLIC',
      updatedBy: payload.updatedBy,
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    if (isFirestoreQuotaError(error)) {
      sessionWriteQuotaExhausted = true;
    }
    throw error;
  }
}

/**
 * Deletes a single General Calendar Saint biography document `church_saint_bios/{dateKey}`.
 */
export async function deleteChurchSaintBioFromCloud(dateKey: string): Promise<void> {
  const safeKey = typeof dateKey === 'string' ? dateKey.trim() : '';
  if (!isValidMonthDayKey(safeKey)) {
    throw new Error('Mã ngày MM-DD không hợp lệ.');
  }
  if (isBrowserOffline()) {
    throw new Error('Thiết bị đang ngoại tuyến — chưa thể xóa trên Firestore Cloud.');
  }
  try {
    await withTimeout(
      deleteDoc(doc(db, 'church_saint_bios', safeKey)),
      FIRESTORE_PUBLISH_TIMEOUT_MS,
      'Quá thời gian xóa Tiểu sử Lịch Chung trên Firestore Cloud.'
    );
    sessionWriteQuotaExhausted = false;
  } catch (error) {
    if (isFirestoreQuotaError(error)) {
      sessionWriteQuotaExhausted = true;
    }
    throw error;
  }
}




