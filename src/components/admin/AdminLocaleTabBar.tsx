import React from 'react';

export const APP_ADMIN_LOCALES = ['vi', 'en', 'fr', 'es', 'it'] as const;
export type AppAdminLocale = (typeof APP_ADMIN_LOCALES)[number];

export interface AdminLocaleMeta {
  code: AppAdminLocale;
  shortLabel: string;
  label: string;
}

export const APP_ADMIN_LOCALE_META: Record<AppAdminLocale, AdminLocaleMeta> = {
  vi: { code: 'vi', shortLabel: 'VI', label: 'Tiếng Việt' },
  en: { code: 'en', shortLabel: 'EN', label: 'English' },
  fr: { code: 'fr', shortLabel: 'FR', label: 'Français' },
  es: { code: 'es', shortLabel: 'ES', label: 'Español' },
  it: { code: 'it', shortLabel: 'IT', label: 'Italiano' },
};

export type LocaleFilledMap = Partial<Record<AppAdminLocale, boolean>>;

interface AdminLocaleTabBarProps {
  activeLang: AppAdminLocale;
  onChange: (lang: AppAdminLocale) => void;
  filledMap?: LocaleFilledMap;
  requiredLocales?: readonly AppAdminLocale[];
  ariaLabel?: string;
  compact?: boolean;
  className?: string;
  testId?: string;
}

export const AdminLocaleTabBar: React.FC<AdminLocaleTabBarProps> = ({
  activeLang,
  onChange,
  filledMap = {},
  requiredLocales = ['vi'],
  ariaLabel = 'Ngôn ngữ nhập liệu (VI · EN · FR · ES · IT)',
  compact = false,
  className = '',
  testId,
}) => {
  const requiredSet = new Set<AppAdminLocale>(requiredLocales);

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      data-testid={testId ?? 'admin-locale-tab-bar'}
      className={`inline-flex flex-wrap items-center gap-1 p-1 rounded-xl border ${className}`.trim()}
      style={{
        borderColor: 'var(--v-border)',
        backgroundColor: 'var(--v-bg-secondary)',
      }}
    >
      {APP_ADMIN_LOCALES.map((code) => {
        const meta = APP_ADMIN_LOCALE_META[code];
        const isActive = activeLang === code;
        const isFilled = Boolean(filledMap[code]);
        const isRequired = requiredSet.has(code);

        return (
          <button
            key={code}
            type="button"
            role="tab"
            aria-selected={isActive}
            data-testid={`admin-locale-tab-${code}`}
            data-filled={isFilled ? 'true' : 'false'}
            onClick={() => onChange(code)}
            title={`${meta.label}${isFilled ? ' ✓' : ''}`}
            className={`inline-flex items-center gap-1.5 rounded-lg font-semibold transition-colors whitespace-nowrap ${
              compact ? 'px-2.5 py-1.5 text-[11px] min-h-[32px]' : 'px-3 py-1.5 text-xs min-h-[36px]'
            }`}
            style={{
              backgroundColor: isActive ? 'var(--v-accent)' : 'transparent',
              color: isActive ? 'var(--v-accent-contrast)' : 'var(--v-text-primary)',
            }}
          >
            <span
              aria-hidden="true"
              className={`inline-block w-2 h-2 rounded-full shrink-0 ${
                isFilled ? 'bg-emerald-500' : 'border border-current bg-transparent opacity-45'
              }`}
              style={
                isFilled && isActive
                  ? { boxShadow: '0 0 0 1.5px rgba(255,255,255,0.85)' }
                  : undefined
              }
            />
            <span className="font-mono tracking-wide">{meta.shortLabel}</span>
            {!compact && (
              <span className="hidden sm:inline font-sans font-medium opacity-90">
                {meta.label}
              </span>
            )}
            {isRequired && (
              <span
                aria-hidden="true"
                className="text-[10px] leading-none"
                style={{
                  color: isActive ? 'var(--v-accent-contrast)' : 'var(--v-rubric)',
                  opacity: isActive ? 0.9 : 1,
                }}
              >
                *
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};

interface LocaleCoverageBadgesProps {
  filledMap?: LocaleFilledMap;
  className?: string;
  testId?: string;
}

export const LocaleCoverageBadges: React.FC<LocaleCoverageBadgesProps> = ({
  filledMap = {},
  className = '',
  testId,
}) => {
  return (
    <span
      data-testid={testId ?? 'locale-coverage-badges'}
      className={`inline-flex flex-wrap items-center gap-1 ${className}`.trim()}
      aria-label={APP_ADMIN_LOCALES.map(
        (code) => `${APP_ADMIN_LOCALE_META[code].shortLabel}: ${filledMap[code] ? '✓' : '—'}`
      ).join(', ')}
    >
      {APP_ADMIN_LOCALES.map((code) => {
        const meta = APP_ADMIN_LOCALE_META[code];
        const isFilled = Boolean(filledMap[code]);
        return (
          <span
            key={code}
            title={`${meta.label}: ${isFilled ? 'Đã có nội dung' : 'Chưa nhập'}`}
            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-mono font-semibold leading-none border ${
              isFilled
                ? 'border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                : 'opacity-45'
            }`}
            style={
              isFilled
                ? undefined
                : {
                    borderColor: 'var(--v-border)',
                    color: 'var(--v-text-muted)',
                    backgroundColor: 'transparent',
                  }
            }
          >
            <span
              aria-hidden="true"
              className={`w-1.5 h-1.5 rounded-full ${
                isFilled ? 'bg-emerald-500' : 'border border-current bg-transparent'
              }`}
            />
            <span>{meta.shortLabel}</span>
          </span>
        );
      })}
    </span>
  );
};
