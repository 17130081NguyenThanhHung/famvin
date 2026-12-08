export interface LiveTranslateLanguageOption {
  code: string;
  labelVi: string;
  labelEn: string;
  nativeName: string;
}

export const LIVE_TRANSLATE_LANGUAGES: readonly LiveTranslateLanguageOption[] = [
  { code: 'en', labelVi: 'Tiếng Anh', labelEn: 'English', nativeName: 'English' },
  { code: 'vi', labelVi: 'Tiếng Việt', labelEn: 'Vietnamese', nativeName: 'Tiếng Việt' },
  { code: 'fr', labelVi: 'Tiếng Pháp', labelEn: 'French', nativeName: 'Français' },
  { code: 'es', labelVi: 'Tiếng Tây Ban Nha', labelEn: 'Spanish', nativeName: 'Español' },
  { code: 'it', labelVi: 'Tiếng Ý', labelEn: 'Italian', nativeName: 'Italiano' },
  { code: 'pt', labelVi: 'Tiếng Bồ Đào Nha', labelEn: 'Portuguese', nativeName: 'Português' },
  { code: 'de', labelVi: 'Tiếng Đức', labelEn: 'German', nativeName: 'Deutsch' },
  { code: 'pl', labelVi: 'Tiếng Ba Lan', labelEn: 'Polish', nativeName: 'Polski' },
  { code: 'tl', labelVi: 'Tiếng Tagalog / Filipino', labelEn: 'Filipino', nativeName: 'Filipino' },
  { code: 'id', labelVi: 'Tiếng Indonesia', labelEn: 'Indonesian', nativeName: 'Bahasa Indonesia' },
  { code: 'ko', labelVi: 'Tiếng Hàn', labelEn: 'Korean', nativeName: '한국어' },
  { code: 'ja', labelVi: 'Tiếng Nhật', labelEn: 'Japanese', nativeName: '日本語' },
  { code: 'zh', labelVi: 'Tiếng Hoa', labelEn: 'Chinese', nativeName: '中文' },
] as const;

const ALLOWED_LANG_SET = new Set<string>(LIVE_TRANSLATE_LANGUAGES.map((l) => l.code));

export function isValidLiveTranslateLanguage(code: unknown): code is string {
  return typeof code === 'string' && ALLOWED_LANG_SET.has(code.trim().toLowerCase());
}

export function normalizeLiveTranslateLanguage(code: unknown, fallback = 'en'): string {
  if (typeof code === 'string') {
    const normalized = code.trim().toLowerCase();
    if (ALLOWED_LANG_SET.has(normalized)) {
      return normalized;
    }
  }
  return fallback;
}

export function float32ToInt16Pcm(input: Float32Array): Int16Array {
  const out = new Int16Array(input.length);
  for (let i = 0; i < input.length; i += 1) {
    const sample = input[i];
    const clamped = sample > 1 ? 1 : sample < -1 ? -1 : sample;
    out[i] = clamped < 0 ? Math.round(clamped * 0x8000) : Math.round(clamped * 0x7fff);
  }
  return out;
}

export function encodePcm16ToBase64(pcm16: Int16Array): string {
  const bytes = new Uint8Array(pcm16.buffer, pcm16.byteOffset, pcm16.byteLength);
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

export function decodeBase64ToFloat32Pcm(base64: string): Float32Array<ArrayBuffer> {
  if (!base64) return new Float32Array(new ArrayBuffer(0));
  let bytes: Uint8Array;
  if (typeof Buffer !== 'undefined') {
    const buf = Buffer.from(base64, 'base64');
    bytes = new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
  } else {
    const binary = atob(base64);
    bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
  }
  const sampleCount = Math.floor(bytes.byteLength / 2);
  const view = new DataView(bytes.buffer, bytes.byteOffset, sampleCount * 2);
  const floats = new Float32Array(new ArrayBuffer(sampleCount * 4));
  for (let i = 0; i < sampleCount; i += 1) {
    const int16 = view.getInt16(i * 2, true);
    floats[i] = int16 / 32768;
  }
  return floats;
}

export function computeRmsLevel(samples: Float32Array): number {
  if (samples.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < samples.length; i += 1) {
    sum += samples[i] * samples[i];
  }
  return Math.min(1, Math.sqrt(sum / samples.length) * 3.2);
}

export function buildLiveTranslateWsUrl(
  locationLike: { protocol: string; host: string },
  targetLang: string
): string {
  const wsProto = locationLike.protocol === 'https:' ? 'wss:' : 'ws:';
  const safeLang = normalizeLiveTranslateLanguage(targetLang, 'en');
  return `${wsProto}//${locationLike.host}/api/live-translate?targetLang=${encodeURIComponent(safeLang)}`;
}

export type LiveTranslateServerEvent =
  | { type: 'ready'; targetLang: string }
  | { type: 'audio'; data: string; mimeType: string }
  | { type: 'input_transcript'; text: string }
  | { type: 'output_transcript'; text: string }
  | { type: 'interrupted' }
  | { type: 'turn_complete' }
  | { type: 'error'; message: string }
  | { type: 'closed'; reason?: string };

export function parseLiveTranslateServerEvent(raw: string): LiveTranslateServerEvent | null {
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed.type !== 'string') return null;
    switch (parsed.type) {
      case 'ready':
        return {
          type: 'ready',
          targetLang: typeof parsed.targetLang === 'string' ? parsed.targetLang : 'en',
        };
      case 'audio':
        if (typeof parsed.data !== 'string') return null;
        return {
          type: 'audio',
          data: parsed.data,
          mimeType: typeof parsed.mimeType === 'string' ? parsed.mimeType : 'audio/pcm;rate=24000',
        };
      case 'input_transcript':
        return typeof parsed.text === 'string'
          ? { type: 'input_transcript', text: parsed.text }
          : null;
      case 'output_transcript':
        return typeof parsed.text === 'string'
          ? { type: 'output_transcript', text: parsed.text }
          : null;
      case 'interrupted':
        return { type: 'interrupted' };
      case 'turn_complete':
        return { type: 'turn_complete' };
      case 'error':
        return {
          type: 'error',
          message: typeof parsed.message === 'string' ? parsed.message : 'Live translation error.',
        };
      case 'closed':
        return {
          type: 'closed',
          reason: typeof parsed.reason === 'string' ? parsed.reason : undefined,
        };
      default:
        return null;
    }
  } catch {
    return null;
  }
}
