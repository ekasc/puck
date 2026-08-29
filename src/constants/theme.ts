import '@/global.css';

import { Platform } from 'react-native';

import { puckColors } from '@/styles/tokens';

export const Colors = {
  light: {
    text: puckColors.foreground,
    background: puckColors.background,
    backgroundElement: puckColors.surface,
    backgroundSelected: puckColors.surfaceMuted,
    textSecondary: puckColors.foregroundMuted,
    border: puckColors.border,
    accent: puckColors.accent,
  },
  dark: {
    text: '#f3efe6',
    background: '#11120f',
    backgroundElement: '#171813',
    backgroundSelected: '#23241f',
    textSecondary: '#a7a095',
    border: '#303127',
    accent: '#d98a55',
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    sans: 'system-ui',
    serif: 'ui-serif',
    rounded: 'ui-rounded',
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
