import type { LiturgicalColor } from '../types/liturgy';

export type NormalizedLiturgicalHeroColor =
  | 'WHITE'
  | 'VIOLET'
  | 'GREEN'
  | 'RED'
  | 'ROSE'
  | 'BLACK';

export interface LiturgicalHeroTheme {
  colorKey: NormalizedLiturgicalHeroColor;
  gradient: string;
  borderColor: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  dividerColor: string;
  controlBg: string;
  controlBorder: string;
  todayPillBg: string;
  todayPillText: string;
  swatchBg: string;
  swatchBorder: string;
  watermarkOpacity: number;
}

const HERO_THEMES: Record<NormalizedLiturgicalHeroColor, LiturgicalHeroTheme> = {
  WHITE: {
    colorKey: 'WHITE',
    gradient: 'linear-gradient(135deg, #8D6924 0%, #6B4D18 52%, #4C360F 100%)',
    borderColor: 'rgba(245, 222, 165, 0.28)',
    textPrimary: '#FFFDF7',
    textSecondary: 'rgba(255, 250, 238, 0.90)',
    textMuted: 'rgba(255, 244, 218, 0.78)',
    dividerColor: 'rgba(255, 245, 220, 0.20)',
    controlBg: 'rgba(255, 252, 242, 0.14)',
    controlBorder: 'rgba(255, 248, 225, 0.28)',
    todayPillBg: '#FFFDF7',
    todayPillText: '#5A3F11',
    swatchBg: '#FFFDF7',
    swatchBorder: '#E9CFA0',
    watermarkOpacity: 0.08,
  },
  VIOLET: {
    colorKey: 'VIOLET',
    gradient: 'linear-gradient(135deg, #5C347A 0%, #44235E 52%, #2E1543 100%)',
    borderColor: 'rgba(216, 185, 242, 0.24)',
    textPrimary: '#FCF9FF',
    textSecondary: 'rgba(246, 237, 255, 0.90)',
    textMuted: 'rgba(232, 216, 248, 0.78)',
    dividerColor: 'rgba(240, 224, 255, 0.18)',
    controlBg: 'rgba(255, 255, 255, 0.13)',
    controlBorder: 'rgba(240, 224, 255, 0.26)',
    todayPillBg: '#FCF9FF',
    todayPillText: '#3E1E57',
    swatchBg: '#C4B5FD',
    swatchBorder: '#EDE9FE',
    watermarkOpacity: 0.08,
  },
  GREEN: {
    colorKey: 'GREEN',
    gradient: 'linear-gradient(135deg, #245C42 0%, #1B4833 52%, #123424 100%)',
    borderColor: 'rgba(182, 230, 204, 0.24)',
    textPrimary: '#F7FCF9',
    textSecondary: 'rgba(236, 249, 242, 0.90)',
    textMuted: 'rgba(212, 238, 224, 0.78)',
    dividerColor: 'rgba(225, 245, 234, 0.18)',
    controlBg: 'rgba(255, 255, 255, 0.13)',
    controlBorder: 'rgba(225, 245, 234, 0.26)',
    todayPillBg: '#F7FCF9',
    todayPillText: '#173E2B',
    swatchBg: '#6EE7B7',
    swatchBorder: '#D1FAE5',
    watermarkOpacity: 0.08,
  },
  RED: {
    colorKey: 'RED',
    gradient: 'linear-gradient(135deg, #8B1E24 0%, #6C161B 52%, #4C0E12 100%)',
    borderColor: 'rgba(252, 202, 205, 0.24)',
    textPrimary: '#FFF9F9',
    textSecondary: 'rgba(255, 238, 239, 0.90)',
    textMuted: 'rgba(252, 218, 220, 0.78)',
    dividerColor: 'rgba(255, 226, 228, 0.18)',
    controlBg: 'rgba(255, 255, 255, 0.13)',
    controlBorder: 'rgba(255, 226, 228, 0.26)',
    todayPillBg: '#FFF9F9',
    todayPillText: '#661419',
    swatchBg: '#FCA5A5',
    swatchBorder: '#FEE2E2',
    watermarkOpacity: 0.08,
  },
  ROSE: {
    colorKey: 'ROSE',
    gradient: 'linear-gradient(135deg, #9F476B 0%, #803453 52%, #5E233B 100%)',
    borderColor: 'rgba(252, 212, 228, 0.26)',
    textPrimary: '#FFF9FC',
    textSecondary: 'rgba(255, 239, 246, 0.90)',
    textMuted: 'rgba(252, 220, 234, 0.78)',
    dividerColor: 'rgba(255, 228, 240, 0.18)',
    controlBg: 'rgba(255, 255, 255, 0.14)',
    controlBorder: 'rgba(255, 228, 240, 0.26)',
    todayPillBg: '#FFF9FC',
    todayPillText: '#6E2945',
    swatchBg: '#F9A8D4',
    swatchBorder: '#FCE7F3',
    watermarkOpacity: 0.08,
  },
  BLACK: {
    colorKey: 'BLACK',
    gradient: 'linear-gradient(135deg, #33353A 0%, #23252A 52%, #15171B 100%)',
    borderColor: 'rgba(220, 224, 232, 0.20)',
    textPrimary: '#F8F9FA',
    textSecondary: 'rgba(235, 238, 243, 0.88)',
    textMuted: 'rgba(206, 212, 220, 0.76)',
    dividerColor: 'rgba(230, 234, 240, 0.16)',
    controlBg: 'rgba(255, 255, 255, 0.12)',
    controlBorder: 'rgba(230, 234, 240, 0.24)',
    todayPillBg: '#F8F9FA',
    todayPillText: '#1D1F24',
    swatchBg: '#9CA3AF',
    swatchBorder: '#E5E7EB',
    watermarkOpacity: 0.07,
  },
};

/**
 * Resolves a liturgical vestment color (including GOLD / PURPLE aliases and BLACK fallback)
 * into a high-contrast Hero Card gradient palette suitable for both Light & Dark themes.
 */
export function resolveLiturgicalHeroTheme(
  color?: LiturgicalColor | 'GOLD' | 'PURPLE' | string | null
): LiturgicalHeroTheme {
  const normalized = typeof color === 'string' ? color.trim().toUpperCase() : '';

  switch (normalized) {
    case 'WHITE':
    case 'GOLD':
      return HERO_THEMES.WHITE;
    case 'VIOLET':
    case 'PURPLE':
      return HERO_THEMES.VIOLET;
    case 'GREEN':
      return HERO_THEMES.GREEN;
    case 'RED':
      return HERO_THEMES.RED;
    case 'ROSE':
      return HERO_THEMES.ROSE;
    case 'BLACK':
      return HERO_THEMES.BLACK;
    default:
      return HERO_THEMES.GREEN;
  }
}

/**
 * Determines whether the compact "Today" / "Hôm nay" pill button should appear
 * in the Hero Card header: shown strictly when the viewed liturgical date differs
 * from today's date in the active timezone.
 */
export function shouldShowHeroTodayButton(
  viewedDateISO: string,
  todayISO: string
): boolean {
  const viewed = typeof viewedDateISO === 'string' ? viewedDateISO.trim() : '';
  const today = typeof todayISO === 'string' ? todayISO.trim() : '';
  if (!viewed || !today) return false;
  return viewed !== today;
}

/**
 * Strictly controls Vietnamese Lunar Calendar visibility:
 * ONLY shown when the active interface language is Vietnamese ('vi').
 */
export function shouldShowVietnameseLunar(lang: string): boolean {
  return lang === 'vi';
}
