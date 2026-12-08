import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LIVE_TRANSLATE_LANGUAGES,
  buildLiveTranslateWsUrl,
  computeRmsLevel,
  decodeBase64ToFloat32Pcm,
  encodePcm16ToBase64,
  float32ToInt16Pcm,
  isValidLiveTranslateLanguage,
  normalizeLiveTranslateLanguage,
  parseLiveTranslateServerEvent,
} from './live-translate-audio';

test('float32ToInt16Pcm and base64 PCM round-trip preserve audio waveform bounds', () => {
  const original = new Float32Array([-1.5, -1.0, -0.5, 0, 0.5, 1.0, 1.5]);
  const pcm16 = float32ToInt16Pcm(original);
  assert.equal(pcm16[0], -32768);
  assert.equal(pcm16[1], -32768);
  assert.equal(pcm16[3], 0);
  assert.equal(pcm16[5], 32767);
  assert.equal(pcm16[6], 32767);

  const b64 = encodePcm16ToBase64(pcm16);
  const decoded = decodeBase64ToFloat32Pcm(b64);
  assert.equal(decoded.length, original.length);
  assert.ok(Math.abs(decoded[1] - -1) < 0.001);
  assert.ok(Math.abs(decoded[2] - -0.5) < 0.001);
  assert.equal(decoded[3], 0);
  assert.ok(Math.abs(decoded[4] - 0.5) < 0.001);
  assert.ok(Math.abs(decoded[5] - 1) < 0.001);
});

test('language allowlist validation and WebSocket URL builder sanitize inputs', () => {
  assert.ok(LIVE_TRANSLATE_LANGUAGES.length >= 10);
  assert.equal(isValidLiveTranslateLanguage('vi'), true);
  assert.equal(isValidLiveTranslateLanguage('EN'), true);
  assert.equal(isValidLiveTranslateLanguage('invalid;drop'), false);
  assert.equal(isValidLiveTranslateLanguage(null), false);

  assert.equal(normalizeLiveTranslateLanguage(' FR ', 'en'), 'fr');
  assert.equal(normalizeLiveTranslateLanguage('xx', 'vi'), 'vi');

  assert.equal(
    buildLiveTranslateWsUrl({ protocol: 'https:', host: 'example.com' }, 'fr'),
    'wss://example.com/api/live-translate?targetLang=fr'
  );
  assert.equal(
    buildLiveTranslateWsUrl({ protocol: 'http:', host: 'localhost:3000' }, 'bad'),
    'ws://localhost:3000/api/live-translate?targetLang=en'
  );
});

test('parseLiveTranslateServerEvent handles valid and malformed JSON safely', () => {
  assert.deepEqual(
    parseLiveTranslateServerEvent(JSON.stringify({ type: 'ready', targetLang: 'en' })),
    { type: 'ready', targetLang: 'en' }
  );
  assert.deepEqual(
    parseLiveTranslateServerEvent(JSON.stringify({ type: 'audio', data: 'AAAA' })),
    { type: 'audio', data: 'AAAA', mimeType: 'audio/pcm;rate=24000' }
  );
  assert.deepEqual(
    parseLiveTranslateServerEvent(JSON.stringify({ type: 'interrupted' })),
    { type: 'interrupted' }
  );
  assert.equal(parseLiveTranslateServerEvent('not-json'), null);
  assert.equal(parseLiveTranslateServerEvent(JSON.stringify({ type: 'unknown' })), null);
});

test('computeRmsLevel returns bounded [0, 1] meter value', () => {
  assert.equal(computeRmsLevel(new Float32Array(0)), 0);
  assert.equal(computeRmsLevel(new Float32Array([0, 0, 0])), 0);
  const loud = computeRmsLevel(new Float32Array([0.8, -0.8, 0.8, -0.8]));
  assert.equal(loud, 1);
});
