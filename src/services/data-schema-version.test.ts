import test from 'node:test';
import assert from 'node:assert/strict';
import {
  APP_BUILD_ID,
  APP_BUILD_ID_STORAGE_KEY,
  BRANCH_MIGRATION_SCHEMA_VERSION,
  DATA_SCHEMA_VERSION,
  DEFAULT_VINCENTIAN_BRANCH_CODE,
  VISIBLE_VINCENTIAN_BRANCH_CODES,
  compareDataSchemaVersion,
  consumePendingAutoUpdateNotice,
  formatAutoUpdateToastMessage,
  isVisibleVincentianBranchCode,
  loadStoredAppBuildId,
  loadStoredDataSchemaVersion,
  markPendingAutoUpdateNotice,
  needsDataSchemaUpgrade,
  resolveEffectiveBranchCode,
  saveStoredAppBuildId,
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

  assert.equal(DATA_SCHEMA_VERSION, '2026.12.24.1');
  assert.equal(compareDataSchemaVersion(null, DATA_SCHEMA_VERSION), -1);
  assert.equal(compareDataSchemaVersion('2026.12.14.1', '2026.12.17.1'), -1);
  assert.equal(compareDataSchemaVersion('2026.12.17.1', '2026.12.17.1'), 0);
  assert.equal(compareDataSchemaVersion('2026.12.18.0', '2026.12.17.1'), 1);

  assert.equal(needsDataSchemaUpgrade(null), true);
  assert.equal(needsDataSchemaUpgrade('2026.12.14.1'), true);
  assert.equal(needsDataSchemaUpgrade('2026.12.21.5'), true);

  assert.equal(needsDataSchemaUpgrade('2026.12.24.1'), false);
  assert.equal(needsDataSchemaUpgrade('2027.01.01.0'), false);
});

test('VISIBLE_VINCENTIAN_BRANCH_CODES restricts UI to CM & DC and auto-migrates hidden legacy localStorage branches to CM', () => {
  assert.deepEqual([...VISIBLE_VINCENTIAN_BRANCH_CODES], ['CM', 'DC']);
  assert.equal(isVisibleVincentianBranchCode('CM'), true);
  assert.equal(isVisibleVincentianBranchCode('DC'), true);

  for (const hiddenCode of ['SSVP', 'JMV', 'OTHER_VINCENTIAN', 'VINCENTIAN_FAMILY', 'DIOCESAN']) {
    assert.equal(isVisibleVincentianBranchCode(hiddenCode), false);
    const resolved = resolveEffectiveBranchCode({
      savedBranchCode: hiddenCode,
      savedBranchSchemaVersion: DATA_SCHEMA_VERSION,
      validBranchCodes: VISIBLE_VINCENTIAN_BRANCH_CODES,
    });
    assert.equal(resolved.branchCode, DEFAULT_VINCENTIAN_BRANCH_CODE);
    assert.equal(resolved.migratedToDefault, true);
  }

  // Existing CM and DC selections remain intact
  const keptDc = resolveEffectiveBranchCode({
    savedBranchCode: 'DC',
    savedBranchSchemaVersion: DATA_SCHEMA_VERSION,
    validBranchCodes: VISIBLE_VINCENTIAN_BRANCH_CODES,
  });
  assert.equal(keptDc.branchCode, 'DC');
  assert.equal(keptDc.migratedToDefault, false);
});

test('loadStoredDataSchemaVersion and saveStoredDataSchemaVersion round-trip cleanly', () => {
  const storage = createMemoryStorage();
  assert.equal(loadStoredDataSchemaVersion(storage), null);
  saveStoredDataSchemaVersion('2026.12.13.7', storage);
  assert.equal(loadStoredDataSchemaVersion(storage), '2026.12.13.7');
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

test('bumping DATA_SCHEMA_VERSION to 2026.12.18.5 refreshes caches without resetting user branch saved at 2026.12.17.1', () => {
  assert.equal(BRANCH_MIGRATION_SCHEMA_VERSION, '2026.12.17.1');
  assert.equal(needsDataSchemaUpgrade('2026.12.17.1'), true);

  const preservedLaity = resolveEffectiveBranchCode({
    savedBranchCode: 'DIOCESAN',
    savedBranchSchemaVersion: '2026.12.17.1',
    validBranchCodes: ['CM', 'DC', 'SSVP', 'JMV', 'DIOCESAN'],
  });
  assert.equal(preservedLaity.branchCode, 'DIOCESAN');
  assert.equal(preservedLaity.migratedToDefault, false);

  const preservedDc = resolveEffectiveBranchCode({
    savedBranchCode: 'DC',
    savedBranchSchemaVersion: '2026.12.17.1',
    validBranchCodes: ['CM', 'DC', 'SSVP', 'JMV', 'DIOCESAN'],
  });
  assert.equal(preservedDc.branchCode, 'DC');
  assert.equal(preservedDc.migratedToDefault, false);
});

test('APP_BUILD_ID falls back to DATA_SCHEMA_VERSION in non-bundled test runtime and round-trips in storage', () => {
  assert.equal(APP_BUILD_ID, DATA_SCHEMA_VERSION);
  assert.equal(APP_BUILD_ID_STORAGE_KEY, 'vincentian_app_build_id_v1');

  const storage = createMemoryStorage();
  assert.equal(loadStoredAppBuildId(storage), null);
  saveStoredAppBuildId('202612180005-abc1234', storage);
  assert.equal(loadStoredAppBuildId(storage), '202612180005-abc1234');
});
