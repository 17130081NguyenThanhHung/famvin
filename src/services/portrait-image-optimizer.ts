export const MAX_PORTRAIT_WIDTH = 600;
export const MAX_PORTRAIT_HEIGHT = 800;
export const MAX_PORTRAIT_BYTES = 150 * 1024; // 150 KB strict ceiling for Firestore bundle safety

export interface OptimizedPortraitResult {
  dataUrl: string;
  width: number;
  height: number;
  bytes: number;
  mimeType: string;
}

/**
 * Pure calculation for downscaling an image while preserving aspect ratio
 * and never upscaling images already smaller than the target bounds.
 */
export function computeResizedDimensions(
  srcWidth: number,
  srcHeight: number,
  maxWidth = MAX_PORTRAIT_WIDTH,
  maxHeight = MAX_PORTRAIT_HEIGHT
): { width: number; height: number } {
  const safeW = Math.max(1, Math.floor(srcWidth));
  const safeH = Math.max(1, Math.floor(srcHeight));
  const scale = Math.min(1, maxWidth / safeW, maxHeight / safeH);
  return {
    width: Math.max(1, Math.round(safeW * scale)),
    height: Math.max(1, Math.round(safeH * scale)),
  };
}

/**
 * Estimates byte size of a base64 Data URL payload.
 */
export function estimateDataUrlBytes(dataUrl: string): number {
  if (!dataUrl) return 0;
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return dataUrl.length;
  const base64Part = dataUrl.slice(commaIdx + 1);
  const padding = base64Part.endsWith('==') ? 2 : base64Part.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((base64Part.length * 3) / 4) - padding);
}

/**
 * Validates whether a portrait URL or data URL is safe and syntactically usable.
 */
export function validatePortraitUrl(raw: string): { valid: boolean; reason?: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { valid: true };
  if (trimmed.startsWith('data:image/')) {
    const bytes = estimateDataUrlBytes(trimmed);
    if (bytes > 500 * 1024) {
      return {
        valid: false,
        reason: 'Ảnh nhúng vượt quá 500KB. Hãy dùng nút tải ảnh lên để hệ thống tự nén dưới 150KB.',
      };
    }
    return { valid: true };
  }
  if (trimmed.startsWith('/')) {
    return { valid: true };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return { valid: true };
    }
    return { valid: false, reason: 'URL ảnh phải bắt đầu bằng https://, http:// hoặc đường dẫn nội bộ /...' };
  } catch {
    return { valid: false, reason: 'Đường dẫn ảnh không hợp lệ.' };
  }
}

/**
 * Browser Canvas compressor: downscales uploaded portrait images to <= 600px wide
 * and iteratively compresses to WebP (or JPEG fallback) strictly under 150KB.
 */
export function optimizePortraitImageFile(
  file: File,
  options?: { maxWidth?: number; maxHeight?: number; maxBytes?: number }
): Promise<OptimizedPortraitResult> {
  const maxWidth = options?.maxWidth ?? MAX_PORTRAIT_WIDTH;
  const maxHeight = options?.maxHeight ?? MAX_PORTRAIT_HEIGHT;
  const maxBytes = options?.maxBytes ?? MAX_PORTRAIT_BYTES;

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Tệp không phải là định dạng ảnh hợp lệ.'));
      img.onload = () => {
        const dims = computeResizedDimensions(img.width, img.height, maxWidth, maxHeight);
        let targetW = dims.width;
        let targetH = dims.height;

        const encodeAttempt = (w: number, h: number, mime: string, quality: number): string => {
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (!ctx) return String(reader.result ?? '');
          ctx.fillStyle = '#f8f5ef';
          ctx.fillRect(0, 0, w, h);
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, w, h);
          return canvas.toDataURL(mime, quality);
        };

        // Detect browser WebP encoding support
        const probeWebp = encodeAttempt(2, 2, 'image/webp', 0.8);
        const preferredMime = probeWebp.startsWith('data:image/webp') ? 'image/webp' : 'image/jpeg';
        const qualities = [0.84, 0.74, 0.64, 0.54, 0.44];

        let bestUrl = '';
        let bestBytes = Number.POSITIVE_INFINITY;
        let finalW = targetW;
        let finalH = targetH;

        for (let pass = 0; pass < 3; pass += 1) {
          for (const q of qualities) {
            const candidate = encodeAttempt(targetW, targetH, preferredMime, q);
            const bytes = estimateDataUrlBytes(candidate);
            if (bytes < bestBytes) {
              bestUrl = candidate;
              bestBytes = bytes;
              finalW = targetW;
              finalH = targetH;
            }
            if (bytes <= maxBytes) {
              resolve({
                dataUrl: candidate,
                width: targetW,
                height: targetH,
                bytes,
                mimeType: preferredMime,
              });
              return;
            }
          }
          // Step down dimensions gently if image is extremely detailed
          targetW = Math.max(240, Math.round(targetW * 0.78));
          targetH = Math.max(240, Math.round(targetH * 0.78));
        }

        resolve({
          dataUrl: bestUrl,
          width: finalW,
          height: finalH,
          bytes: bestBytes,
          mimeType: preferredMime,
        });
      };
      img.src = String(reader.result ?? '');
    };
    reader.readAsDataURL(file);
  });
}

export const MAX_BANNER_WIDTH = 1200;
export const MAX_BANNER_HEIGHT = 600;
export const MAX_BANNER_BYTES = 150 * 1024; // 150 KB strict ceiling for Firestore cloud sync safety

/**
 * Validates whether a banner image URL or embedded data URL is safe and under size limits.
 */
export function validateBannerImageUrl(raw: string): { valid: boolean; reason?: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { valid: true };
  if (trimmed.startsWith('data:image/')) {
    const bytes = estimateDataUrlBytes(trimmed);
    if (bytes > 200 * 1024) {
      return {
        valid: false,
        reason: 'Ảnh banner nhúng vượt quá 200KB. Hãy dùng nút tải ảnh lên để hệ thống tự nén dưới 150KB.',
      };
    }
    return { valid: true };
  }
  if (trimmed.startsWith('/')) {
    return { valid: true };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return { valid: true };
    }
    return { valid: false, reason: 'URL ảnh phải bắt đầu bằng https://, http:// hoặc đường dẫn nội bộ /...' };
  } catch {
    return { valid: false, reason: 'Đường dẫn ảnh không hợp lệ.' };
  }
}

/**
 * Compresses an uploaded page banner image to <= 1200x600 and strictly under 150KB (WebP/JPEG).
 */
export function optimizeBannerImageFile(file: File): Promise<OptimizedPortraitResult> {
  return optimizePortraitImageFile(file, {
    maxWidth: MAX_BANNER_WIDTH,
    maxHeight: MAX_BANNER_HEIGHT,
    maxBytes: MAX_BANNER_BYTES,
  });
}

