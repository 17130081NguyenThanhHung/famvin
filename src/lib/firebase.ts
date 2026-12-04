import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  initializeFirestore,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { sanitizeForFirestore } from './firestore-sanitize';
import {
  isValidAdminRoleCode,
  validateAdminUid,
  type AdminRoleCode,
  type AdminRoleRecord,
} from '../services/admin-auth';
import {
  clampMetricCount,
  isValidAnalyticsDateKey,
  sanitizeDailyAnalyticsRecord,
  type DailyAnalyticsRecord,
} from '../services/admin-analytics';

const app = initializeApp(firebaseConfig);

function createFirestoreClient(): Firestore {
  try {
    // Force HTTP long-polling so Cloud Firestore connects reliably inside iframe/proxy networks
    // where streaming WebChannel connections frequently drop with [code=unavailable].
    return initializeFirestore(
      app,
      {
        experimentalForceLongPolling: true,
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}

export const db = createFirestoreClient();
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

function isOfflineOrUnavailableError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const code = (error as { code?: unknown }).code;
  const message = error instanceof Error ? error.message : String(error);
  return (
    code === 'unavailable' ||
    /client is offline|could not reach cloud firestore|unavailable|network/i.test(message)
  );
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
  if (connectionTested) return true;
  connectionTested = true;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return false;
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (isOfflineOrUnavailableError(error)) {
      console.warn('Firestore is currently operating in offline mode; local IndexedDB cache remains active.');
      return false;
    }
    // Permission denied on /test/connection still proves server connectivity
    return true;
  }
}

export async function signInWithGoogle() {
  return signInWithPopup(auth, googleProvider);
}

export async function signOutAccount() {
  return signOut(auth);
}

export async function fetchCmsBundle<T>(bundleKey: string): Promise<T | null> {
  const path = `cms_bundles/${bundleKey}`;
  try {
    const snap = await getDoc(doc(db, 'cms_bundles', bundleKey));
    if (!snap.exists()) return null;
    const data = snap.data();
    return (data?.payload as T) ?? null;
  } catch (error) {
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
  const path = `cms_bundles/${bundleKey}`;
  try {
    const snap = await getDocFromServer(doc(db, 'cms_bundles', bundleKey));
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
  const sanitizedPayload = sanitizeForFirestore(payload);
  const bundleRef = doc(db, 'cms_bundles', bundleKey);
  try {
    // Full document replacement (NO `{ merge: true }`) so deleted prayers, hours,
    // heritage records, and removed map keys are permanently wiped from Firestore.
    await setDoc(bundleRef, {
      bundleKey,
      version: safeVersion,
      payload: sanitizedPayload,
      updatedBy: auth.currentUser.uid,
      updatedAt: serverTimestamp(),
    });
    try {
      const confirmedSnap = await getDocFromServer(bundleRef);
      const confirmedData = confirmedSnap.data();
      const updatedAtIso =
        typeof confirmedData?.updatedAt?.toDate === 'function'
          ? (confirmedData.updatedAt.toDate() as Date).toISOString()
          : new Date().toISOString();
      return { updatedAtIso };
    } catch {
      return { updatedAtIso: new Date().toISOString() };
    }
  } catch (error) {
    if (isOfflineOrUnavailableError(error)) {
      throw new Error(
        'Hiện chưa kết nối được với Firestore Cloud (đang ở chế độ ngoại tuyến). Dữ liệu đã được lưu an toàn trong IndexedDB — vui lòng thử Xuất bản Cloud lại khi mạng ổn định.'
      );
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchAdminRoleDoc(uid: string): Promise<AdminRoleRecord | null> {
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
      createdAt:
        typeof data?.createdAt?.toDate === 'function'
          ? data.createdAt.toDate().toISOString()
          : null,
    };
  } catch (error) {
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

export async function listAdminRoles(): Promise<AdminRoleRecord[]> {
  if (!auth.currentUser) return [];
  const path = 'admins';
  try {
    const snap = await getDocs(collection(db, 'admins'));
    const rows: AdminRoleRecord[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data();
      if (isValidAdminRoleCode(data?.role) && typeof data?.active === 'boolean') {
        rows.push({
          uid: docSnap.id,
          role: data.role,
          active: data.active,
          createdAt:
            typeof data?.createdAt?.toDate === 'function'
              ? data.createdAt.toDate().toISOString()
              : null,
        });
      }
    });
    return rows.sort((a, b) => a.uid.localeCompare(b.uid));
  } catch (error) {
    if (isOfflineOrUnavailableError(error)) {
      throw new Error('Không thể tải danh sách Quản trị viên do mất kết nối Firestore Cloud.');
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function upsertAdminRole(
  rawUid: string,
  role: AdminRoleCode,
  active: boolean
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
  const path = `admins/${safeUid}`;
  const ref = doc(db, 'admins', safeUid);
  try {
    const existing = await getDoc(ref);
    if (existing.exists()) {
      await updateDoc(ref, {
        role,
        active: Boolean(active),
      });
    } else {
      await setDoc(ref, {
        uid: safeUid,
        role,
        active: Boolean(active),
        createdAt: serverTimestamp(),
      });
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

export async function fetchRecentDailyAnalytics(
  maxDays: number = 30
): Promise<DailyAnalyticsRecord[]> {
  if (!auth.currentUser) return [];
  const safeLimit = Math.max(1, Math.min(90, Math.floor(maxDays || 30)));
  const path = 'analytics_daily';
  try {
    const q = query(
      collection(db, 'analytics_daily'),
      orderBy('dateKey', 'desc'),
      limit(safeLimit)
    );
    const snap = await getDocs(q);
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
  if (!auth.currentUser || !isValidAnalyticsDateKey(record.dateKey)) {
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

    await setDoc(ref, {
      dateKey: record.dateKey,
      activeUsers: mergedActiveUsers,
      readerSessions: mergedSessions,
      dataEntries: mergedEntries,
      publications: mergedPublications,
      updatedBy: auth.currentUser.uid,
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (error) {
    if (
      isOfflineOrUnavailableError(error) ||
      (error instanceof Error && /permission|denied/i.test(error.message))
    ) {
      return false;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}


