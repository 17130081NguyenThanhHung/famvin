import React, { useEffect, useState } from 'react';
import { X, ZoomIn } from 'lucide-react';
import { useStudio } from '../../context/StudioContext';
import { getSaintInitialsMonogram } from '../../services/saints-enrichment';

export interface SaintPortraitFrameProps {
  portraitUrl?: string;
  fullName: string;
  subtitle?: string;
  lifeSpan?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  zoomable?: boolean;
  className?: string;
  lang?: string;
}

function getPortraitA11yCopy(lang: string, fullName: string) {
  switch (lang) {
    case 'vi':
      return {
        enlargeAria: `Phóng to ảnh chân dung ${fullName}`,
        enlargeTitle: 'Nhấn để phóng to ảnh chân dung',
        closeAria: 'Đóng xem ảnh',
      };
    case 'fr':
      return {
        enlargeAria: `Agrandir le portrait de ${fullName}`,
        enlargeTitle: 'Cliquer pour agrandir le portrait',
        closeAria: 'Fermer l’aperçu de l’image',
      };
    case 'es':
      return {
        enlargeAria: `Ampliar el retrato de ${fullName}`,
        enlargeTitle: 'Haz clic para ampliar el retrato',
        closeAria: 'Cerrar vista de imagen',
      };
    case 'it':
      return {
        enlargeAria: `Ingrandisci il ritratto di ${fullName}`,
        enlargeTitle: 'Fai clic per ingrandire il ritratto',
        closeAria: 'Chiudi anteprima immagine',
      };
    default:
      return {
        enlargeAria: `Enlarge portrait of ${fullName}`,
        enlargeTitle: 'Click to enlarge portrait',
        closeAria: 'Close image viewer',
      };
  }
}

const SIZE_CLASSES: Record<'xs' | 'sm' | 'md' | 'lg', { box: string; monogram: string; cross: string }> = {
  xs: {
    box: 'w-11 h-14 rounded-lg',
    monogram: 'text-xs',
    cross: 'text-[8px]',
  },
  sm: {
    box: 'w-14 h-[74px] rounded-xl',
    monogram: 'text-sm',
    cross: 'text-[9px]',
  },
  md: {
    box: 'w-20 h-[106px] sm:w-24 sm:h-[126px] rounded-xl',
    monogram: 'text-lg sm:text-xl',
    cross: 'text-[10px]',
  },
  lg: {
    box: 'w-28 h-[148px] sm:w-32 sm:h-[170px] rounded-2xl',
    monogram: 'text-2xl sm:text-3xl',
    cross: 'text-xs',
  },
};

/**
 * Artistic liturgical portrait frame (3:4 missal proportion) for Saints & Blesseds.
 * - Renders crisp `object-cover` portrait when `portraitUrl` is valid, with optional click-to-zoom lightbox.
 * - Gracefully falls back to an ornate double-rimmed serif Monogram frame when no image is set or if an image fails to load.
 */
export function SaintPortraitFrame({
  portraitUrl,
  fullName,
  subtitle,
  lifeSpan,
  size = 'md',
  zoomable = false,
  className = '',
  lang: langProp,
}: SaintPortraitFrameProps) {
  const { prefs } = useStudio();
  const activeLang = langProp ?? prefs.primaryLanguage ?? 'vi';
  const a11yCopy = getPortraitA11yCopy(activeLang, fullName);
  const [imgFailed, setImgFailed] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const trimmedUrl = portraitUrl?.trim() ?? '';
  const hasImage = Boolean(trimmedUrl) && !imgFailed;

  useEffect(() => {
    setImgFailed(false);
  }, [trimmedUrl]);

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setLightboxOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxOpen]);

  const monogram = getSaintInitialsMonogram(fullName);
  const dims = SIZE_CLASSES[size];
  const canZoom = zoomable && hasImage;

  const frameStyle: React.CSSProperties = {
    borderColor: 'color-mix(in srgb, var(--v-accent) 42%, var(--v-border))',
    background:
      'radial-gradient(circle at 30% 20%, color-mix(in srgb, var(--v-accent-soft) 90%, var(--v-bg-elevated)), var(--v-bg-secondary))',
    boxShadow: 'inset 0 0 0 2px color-mix(in srgb, var(--v-bg-elevated) 82%, transparent)',
  };

  const innerContent = hasImage ? (
    <>
      <img
        src={trimmedUrl}
        alt={fullName}
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setImgFailed(true)}
        className="w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.03]"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-1 rounded-[inherit] border"
        style={{ borderColor: 'rgba(255, 248, 232, 0.38)' }}
      />
      {canZoom && (
        <span
          aria-hidden="true"
          className="absolute bottom-1.5 right-1.5 w-6 h-6 rounded-full flex items-center justify-center opacity-85 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
          style={{
            backgroundColor: 'rgba(24, 18, 12, 0.72)',
            color: '#fdf9f1',
          }}
        >
          <ZoomIn className="w-3.5 h-3.5" />
        </span>
      )}
    </>
  ) : (
    <div className="relative w-full h-full flex flex-col items-center justify-center select-none px-1">
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-1.5 rounded-[inherit] border"
        style={{ borderColor: 'color-mix(in srgb, var(--v-accent) 30%, transparent)' }}
      />
      <span
        aria-hidden="true"
        className={`${dims.cross} leading-none mb-0.5 opacity-75`}
        style={{ color: 'var(--v-accent)' }}
      >
        ✝
      </span>
      <span
        className={`font-editorial font-semibold tracking-wider leading-none ${dims.monogram}`}
        style={{ color: 'var(--v-accent)' }}
      >
        {monogram}
      </span>
    </div>
  );

  return (
    <>
      {canZoom ? (
        <button
          type="button"
          onClick={() => setLightboxOpen(true)}
          data-testid="saint-portrait-zoom-trigger"
          aria-label={a11yCopy.enlargeAria}
          title={a11yCopy.enlargeTitle}
          className={`group relative overflow-hidden border-2 shrink-0 p-0 text-left focus:outline-none focus-visible:ring-2 ${dims.box} ${className}`}
          style={frameStyle}
        >
          {innerContent}
        </button>
      ) : (
        <div
          data-testid={hasImage ? 'saint-portrait-image' : 'saint-portrait-monogram'}
          className={`relative overflow-hidden border-2 shrink-0 ${dims.box} ${className}`}
          style={frameStyle}
        >
          {innerContent}
        </div>
      )}

      {lightboxOpen && hasImage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={fullName}
          data-testid="saint-portrait-lightbox"
          onClick={() => setLightboxOpen(false)}
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-lg w-full rounded-2xl border overflow-hidden shadow-2xl"
            style={{
              backgroundColor: 'var(--v-bg-elevated)',
              borderColor: 'color-mix(in srgb, var(--v-accent) 45%, var(--v-border))',
            }}
          >
            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              aria-label={a11yCopy.closeAria}
              className="absolute top-3 right-3 z-10 w-10 h-10 rounded-full flex items-center justify-center border shadow-md"
              style={{
                backgroundColor: 'rgba(20, 16, 12, 0.78)',
                borderColor: 'rgba(255, 248, 232, 0.25)',
                color: '#fdf9f1',
              }}
            >
              <X className="w-5 h-5" />
            </button>

            <div className="bg-black/90 flex items-center justify-center max-h-[72vh] overflow-hidden">
              <img
                src={trimmedUrl}
                alt={fullName}
                referrerPolicy="no-referrer"
                className="w-full max-h-[72vh] object-contain"
              />
            </div>

            <div className="px-5 py-4 space-y-1 text-center border-t" style={{ borderColor: 'var(--v-border)' }}>
              <h3 className="font-editorial text-lg sm:text-xl font-semibold">
                {fullName}
              </h3>
              {(subtitle || lifeSpan) && (
                <p className="text-xs sm:text-sm" style={{ color: 'var(--v-text-muted)' }}>
                  {[subtitle, lifeSpan].filter(Boolean).join(' · ')}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
