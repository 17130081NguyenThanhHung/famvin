import test from 'node:test';
import assert from 'node:assert/strict';
import { PublishTimeoutError } from '../lib/firestore-sanitize';
import {
  buildFirestoreInitSettings,
  FIRESTORE_LONG_POLLING_TIMEOUT_SECONDS,
  isFirestoreOfflineOrUnavailableError,
  runWithConcurrencyLimit,
  shouldStartCloudTelemetryAfterBoot,
} from './firestore-transport';

test('buildFirestoreInitSettings enables long-polling only in browser environments', () => {
  const browserSettings = buildFirestoreInitSettings(true);
  assert.equal(browserSettings.experimentalForceLongPolling, true);
  assert.equal(
    browserSettings.experimentalLongPollingOptions?.timeoutSeconds,
    FIRESTORE_LONG_POLLING_TIMEOUT_SECONDS
  );

  const nodeSettings = buildFirestoreInitSettings(false);
  assert.deepEqual(nodeSettings, {});
});

test('isFirestoreOfflineOrUnavailableError recognizes offline, 10s backend timeout, and PublishTimeoutError', () => {
  assert.equal(
    isFirestoreOfflineOrUnavailableError(
      new Error(
        "Could not reach Cloud Firestore backend. Backend didn't respond within 10 seconds."
      )
    ),
    true
  );
  assert.equal(
    isFirestoreOfflineOrUnavailableError({ code: 'unavailable', message: 'Service unavailable' }),
    true
  );
  assert.equal(
    isFirestoreOfflineOrUnavailableError(
      new PublishTimeoutError('Quá thời gian tải dữ liệu từ Firestore Cloud.')
    ),
    true
  );
  assert.equal(
    isFirestoreOfflineOrUnavailableError(new Error('Missing or insufficient permissions.')),
    false
  );
  assert.equal(isFirestoreOfflineOrUnavailableError(null), false);
});

test('shouldStartCloudTelemetryAfterBoot only allows telemetry when Firestore responded cleanly', () => {
  assert.equal(shouldStartCloudTelemetryAfterBoot('ok'), true);
  assert.equal(shouldStartCloudTelemetryAfterBoot('not_modified'), true);
  assert.equal(shouldStartCloudTelemetryAfterBoot('empty'), true);
  assert.equal(shouldStartCloudTelemetryAfterBoot('offline'), false);
  assert.equal(shouldStartCloudTelemetryAfterBoot('error'), false);
});

test('runWithConcurrencyLimit preserves result order and caps simultaneous in-flight work', async () => {
  let active = 0;
  let maxActive = 0;
  const items = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

  const results = await runWithConcurrencyLimit(items, 3, async (item) => {
    active += 1;
    maxActive = Math.max(maxActive, active);
    await new Promise((resolve) => setTimeout(resolve, 5));
    active -= 1;
    return item * 10;
  });

  assert.ok(maxActive <= 3, `Expected max concurrency <= 3, got ${maxActive}`);
  assert.deepEqual(results, [10, 20, 30, 40, 50, 60, 70, 80, 90, 100]);
});
