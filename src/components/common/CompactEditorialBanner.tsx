import React, { useEffect, useState } from 'react';
import { BookOpen } from 'lucide-react';
import {
  bannerPositionToObjectPosition,
  type BannerImagePosition,
} from '../../services/page-banners';

export interface CompactEditorialBannerProps {
  eyebrow: string;
  title: string;
  description: string;
  imageUrl: string;
  imageAlt: string;
  imagePosition?: BannerImagePosition;
  headingLevel?: 'h1' | 'h2';
  actionSlot?: React.ReactNode;
  hiddenOnMobile?: boolean;
  className?: string;
  testId?: string;
}

/**
 * Compact, modern editorial hero banner (~65% copy / ~35% softly blended artwork)
 * designed for Heritage (Di Sản) and Prayers (Kinh Nguyện) pages.
 * Keeps vertical height restrained (min-h-0 md:min-h-[180px]) so the primary
 * list/directory stays immediately visible above the fold.
 */
export function CompactEditorialBanner({
  eyebrow,
  title,
  description,
  imageUrl,
  imageAlt,
  imagePosition = 'center',
  headingLevel = 'h2',
  actionSlot,
  hiddenOnMobile = false,
  className = '',
  testId,
}: CompactEditorialBannerProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [imageUrl]);

  const objectPosition = bannerPositionToObjectPosition(imagePosition);
  const HeadingTag = headingLevel;

  return (
    <section
      data-testid={testId}
      className={`${
        hiddenOnMobile ? 'hidden md:grid' : 'grid'
      } rounded-2xl border overflow-hidden relative min-h-0 md:min-h-[180px] grid-cols-1 md:grid-cols-12 md:items-stretch ${className}`}
      style={{
        backgroundColor: 'var(--v-bg-elevated)',
        borderColor: 'var(--v-border)',
      }}
    >
      {/* Left Column (~65% on desktop, compact inline header on mobile): Editorial Typography */}
      <div className="md:col-span-8 px-3.5 py-3 sm:px-5 sm:py-4 md:px-7 md:py-5 flex flex-col justify-center gap-1.5 relative z-10 min-w-0">
        <div className="flex items-center gap-3 md:block">
          {/* Compact Inline Thumbnail / Emblem on Mobile (< md) */}
          {imageUrl && !imgFailed ? (
            <img
              src={imageUrl}
              alt={imageAlt}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl object-cover shrink-0 md:hidden"
              style={{
                objectPosition,
                backgroundColor: 'var(--v-bg-secondary)',
              }}
            />
          ) : (
            <div
              aria-hidden="true"
              className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl shrink-0 md:hidden flex items-center justify-center"
              style={{
                background:
                  'linear-gradient(135deg, var(--v-accent-soft) 0%, var(--v-bg-secondary) 100%)',
                color: 'var(--v-accent)',
              }}
            >
              <BookOpen className="w-5 h-5 opacity-75" aria-hidden="true" />
            </div>
          )}

          <div className="min-w-0 flex-1 flex flex-col gap-1 md:gap-1.5">
            {eyebrow && (
              <p
                className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider truncate"
                style={{ color: 'var(--v-accent)' }}
              >
                {eyebrow}
              </p>
            )}

            <HeadingTag
              className="font-editorial text-lg sm:text-xl md:text-[28px] lg:text-3xl font-semibold leading-tight tracking-tight [text-wrap:balance]"
              style={{ color: 'var(--v-text-primary)' }}
            >
              {title}
            </HeadingTag>
          </div>
        </div>

        {description && (
          <p
            className="text-xs sm:text-sm leading-relaxed line-clamp-2 max-w-2xl"
            style={{ color: 'var(--v-text-muted)' }}
          >
            {description}
          </p>
        )}

        {actionSlot && <div className="pt-1.5 flex flex-wrap items-center gap-2">{actionSlot}</div>}
      </div>

      {/* Right Column (~35% on desktop, hidden on mobile): Bounded Seamless Artwork */}
      <div className="hidden md:block md:col-span-4 relative md:min-h-[180px]">
        <div
          className="relative w-full md:absolute md:inset-0 md:h-full overflow-hidden"
          style={{
            backgroundColor: 'var(--v-bg-secondary)',
          }}
        >
          {imageUrl && !imgFailed ? (
            <>
              <img
                src={imageUrl}
                alt={imageAlt}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
                style={{ objectPosition }}
              />
              {/* Soft editorial parchment blend along the left edge on desktop/tablet */}
              <div
                aria-hidden="true"
                className="hidden md:block pointer-events-none absolute inset-y-0 left-0 w-24"
                style={{
                  background:
                    'linear-gradient(to right, var(--v-bg-elevated) 0%, color-mix(in srgb, var(--v-bg-elevated) 72%, transparent) 24%, color-mix(in srgb, var(--v-bg-elevated) 22%, transparent) 55%, transparent 100%)',
                }}
              />
            </>
          ) : (
            <div
              className="w-full h-full flex flex-col items-center justify-center gap-1.5 px-4 text-center"
              style={{
                background:
                  'linear-gradient(135deg, var(--v-accent-soft) 0%, var(--v-bg-secondary) 100%)',
                color: 'var(--v-accent)',
              }}
            >
              <BookOpen className="w-6 h-6 opacity-70" aria-hidden="true" />
              <span className="text-[11px] font-medium opacity-75 truncate max-w-full">
                {eyebrow || title}
              </span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
