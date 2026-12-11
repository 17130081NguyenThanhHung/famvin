import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DATA_SCHEMA_VERSION,
  DEFAULT_VINCENTIAN_BRANCH_CODE,
  compareDataSchemaVersion,
  consumePendingAutoUpdateNotice,
  formatAutoUpdateToastMessage,
  loadStoredDataSchemaVersion,
  markPendingAutoUpdateNotice,
  needsDataSchemaUpgrade,
  resolveEffectiveBranchCode,
  saveStoredDataSchemaVersion,
} from './data-schema-version';
import { shouldTriggerControlledSwReload } from './pwa-auto-update';

function createMemoryStorage(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> {
  const map = new Map<string, string>();
  return {
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
    removeItem(key: string) {
      map.delete(key);
    },
  };
}

test('compareDataSchemaVersion and needsDataSchemaUpgrade order dot-separated schema versions accurately', () => {
  assert.equal(DATA_SCHEMA_VERSION, '2026.12.11.3');
  assert.equal(compareDataSchemaVersion(null, DATA_SCHEMA_VERSION), -1);
  assert.equal(compareDataSchemaVersion('2026.12.11.2', '2026.12.11.3'), -1);
  assert.equal(compareDataSchemaVersion('2026.12.11.3', '2026.12.11.3'), 0);
  assert.equal(compareDataSchemaVersion('2026.12.12.0', '2026.12.11.3'), 1);

  assert.equal(needsDataSchemaUpgrade(null), true);
  assert.equal(needsDataSchemaUpgrade('2026.12.11.2'), true);
  assert.equal(needsDataSchemaUpgrade('2026.12.11.3'), false);
  assert.equal(needsDataSchemaUpgrade('2027.01.01.0'), false);
});

test('loadStoredDataSchemaVersion and saveStoredDataSchemaVersion round-trip cleanly', () => {
  const storage = createMemoryStorage();
  assert.equal(loadStoredDataSchemaVersion(storage), null);
  saveStoredDataSchemaVersion('2026.12.11.3', storage);
  assert.equal(loadStoredDataSchemaVersion(storage), '2026.12.11.3');
});

test('resolveEffectiveBranchCode prioritizes Tu Hoi CM on first visit and schema upgrades while preserving current-version selections', () => {
  const validBranches = ['CM', 'DC', 'SSVP', 'JMV', 'DIOCESAN'];

  // 1. First-time visitor -> defaults to CM
  const firstVisit = resolveEffectiveBranchCode({
    savedBranchCode: undefined,
    savedBranchSchemaVersion: undefined,
    validBranchCodes: validBranches,
  });
  assert.equal(firstVisit.branchCode, DEFAULT_VINCENTIAN_BRANCH_CODE);
  assert.equal(firstVisit.migratedToDefault, true);

  // 2. Returning user upgrading from older schema (or unversioned legacy prefs) who had DIOCESAN -> migrated to CM
  const legacyDiocesan = resolveEffectiveBranchCode({
    savedBranchCode: 'DIOCESAN',
    savedBranchSchemaVersion: '2026.12.10.1',
    validBranchCodes: validBranches,
  });
  assert.equal(legacyDiocesan.branchCode, 'CM');
  assert.equal(legacyDiocesan.migratedToDefault, true);

  const unversionedLegacy = resolveEffectiveBranchCode({
    savedBranchCode: 'DIOCESAN',
    savedBranchSchemaVersion: null,
    validBranchCodes: validBranches,
  });
  assert.equal(unversionedLegacy.branchCode, 'CM');
  assert.equal(unversionedLegacy.migratedToDefault, true);

  // 3. Explicit selection made on the current schema version is preserved
  const explicitCurrent = resolveEffectiveBranchCode({
    savedBranchCode: 'DC',
    savedBranchSchemaVersion: DATA_SCHEMA_VERSION,
    validBranchCodes: validBranches,
  });
  assert.equal(explicitCurrent.branchCode, 'DC');
  assert.equal(explicitCurrent.migratedToDefault, false);

  // 4. Unknown/invalid branch code falls back safely to CM
  const invalidBranch = resolveEffectiveBranchCode({
    savedBranchCode: 'UNKNOWN_BRANCH',
    savedBranchSchemaVersion: DATA_SCHEMA_VERSION,
    validBranchCodes: validBranches,
  });
  assert.equal(invalidBranch.branchCode, 'CM');
  assert.equal(invalidBranch.migratedToDefault, true);
});

test('pending auto-update toast notice is consumed once and localized properly', () => {
  const storage = createMemoryStorage();
  assert.equal(consumePendingAutoUpdateNotice(storage), null);

  markPendingAutoUpdateNotice('sw_update', storage);
  const first = consumePendingAutoUpdateNotice(storage);
  assert.deepEqual(first, {
    reason: 'sw_update',
    schemaVersion: DATA_SCHEMA_VERSION,
  });
  assert.equal(consumePendingAutoUpdateNotice(storage), null);

  assert.equal(
    formatAutoUpdateToastMessage('schema_upgrade', 'vi'),
    'Đã cập nhật dữ liệu phụng vụ mới nhất'
  );
  assert.equal(
    formatAutoUpdateToastMessage('sw_update', 'vi'),
    'Đã cập nhật phiên bản & dữ liệu phụng vụ mới nhất'
  );
  assert.equal(
    formatAutoUpdateToastMessage('schema_upgrade', 'en'),
    'Updated to the latest liturgical data'
  );
});

test('shouldTriggerControlledSwReload prevents rapid reload loops after SW activation', () => {
  assert.equal(shouldTriggerControlledSwReload(null, 100_000), true);
  assert.equal(shouldTriggerControlledSwReload(95_000, 100_000), false);
  assert.equal(shouldTriggerControlledSwReload(80_000, 100_000), true);
});
