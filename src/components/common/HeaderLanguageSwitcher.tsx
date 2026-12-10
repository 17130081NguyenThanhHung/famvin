import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Globe } from 'lucide-react';
import type { LanguageItem } from '../../types/liturgy';

interface HeaderLanguageSwitcherProps {
  languages: LanguageItem[];
  activeLang: string;
  onSelectLang: (langCode: string) => void;
}

export function HeaderLanguageSwitcher({
  languages,
  activeLang,
  onSelectLang,
}: HeaderLanguageSwitcherProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const activeLanguages = languages.filter((item) => item.isActive);
  const currentRecord =
    activeLanguages.find((item) => item.code === activeLang) ??
    activeLanguages[0] ?? {
      code: activeLang || 'vi',
      name: 'Vietnamese',
      nativeName: 'Tiếng Việt',
      isActive: true,
    };

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  if (activeLanguages.length <= 1) return null;

  const buttonLabel =
    activeLang === 'vi'
      ? `Chuyển đổi ngôn ngữ (${currentRecord.nativeName})`
      : `Switch language (${currentRecord.nativeName})`;

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        data-testid="header-lang-switcher"
        aria-label={buttonLabel}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex items-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-2 rounded-lg border text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors hover:opacity-85 min-h-[44px]"
        style={{
          borderColor: open ? 'var(--v-accent)' : 'var(--v-border)',
          backgroundColor: open ? 'var(--v-accent-soft)' : 'var(--v-bg-secondary)',
          color: 'var(--v-text-primary)',
        }}
      >
        <Globe
          className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0"
          style={{ color: 'var(--v-accent)' }}
          aria-hidden="true"
        />
        <span className="uppercase tracking-wide">{currentRecord.code}</span>
        <ChevronDown
          className={`hidden sm:block w-3.5 h-3.5 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
          style={{ color: 'var(--v-text-muted)' }}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="menu"
          data-testid="header-lang-menu"
          aria-label={activeLang === 'vi' ? 'Chọn ngôn ngữ' : 'Select language'}
          className="absolute right-0 mt-1.5 w-48 rounded-xl border shadow-xl py-1.5 z-50"
          style={{
            backgroundColor: 'var(--v-bg-elevated)',
            borderColor: 'var(--v-border)',
          }}
        >
          {activeLanguages.map((item) => {
            const isSelected = item.code === activeLang;
            return (
              <button
                key={item.code}
                type="button"
                role="menuitemradio"
                aria-checked={isSelected}
                data-testid={`header-lang-option-${item.code}`}
                onClick={() => {
                  setOpen(false);
                  if (item.code !== activeLang) {
                    onSelectLang(item.code);
                  }
                }}
                className="w-full px-3.5 py-2.5 text-left text-sm flex items-center justify-between gap-2 transition-colors hover:opacity-90"
                style={{
                  backgroundColor: isSelected ? 'var(--v-accent-soft)' : 'transparent',
                  color: isSelected ? 'var(--v-accent)' : 'var(--v-text-primary)',
                }}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span className="uppercase text-[11px] font-bold tracking-wider w-6 shrink-0 opacity-75">
                    {item.code}
                  </span>
                  <span className="font-medium truncate">{item.nativeName}</span>
                </span>
                {isSelected && (
                  <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
