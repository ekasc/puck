/**
 * Puck design tokens — constrained system for NativeWind.
 *
 * Tailwind config reads CSS variables (var(--puck-*)) so `bg-surface` etc.
 * automatically follow light/dark via `prefers-color-scheme`. For imperative
 * JS colors (placeholderTextColor, ActivityIndicator, inline Text) use
 * `usePuckColors()` which picks the correct palette for the current colorScheme.
 */

import { useColorScheme } from 'react-native';

export const puckColors = {
  background: '#f4f0e8',
  surface: '#fffaf1',
  surfaceRaised: '#fffdf8',
  surfaceMuted: '#ebe4d8',
  foreground: '#191a16',
  foregroundMuted: '#706b61',
  border: '#ded5c7',
  borderStrong: '#b9ad9b',
  accent: '#c96f3f',
  accentMuted: '#f0d6c6',
  danger: '#b9473f',
  warning: '#a76d15',
  success: '#3f7f58',
  info: '#4b6f9f',
  overlay: 'rgba(17, 18, 15, 0.34)',
} as const;

export const puckColorsDark = {
  background: '#11120f',
  surface: '#171813',
  surfaceRaised: '#1d1e19',
  surfaceMuted: '#23241f',
  foreground: '#f3efe6',
  foregroundMuted: '#a7a095',
  border: '#303127',
  borderStrong: '#555242',
  accent: '#d98a55',
  accentMuted: '#3a261d',
  danger: '#df6d65',
  warning: '#d8a23a',
  success: '#6fb587',
  info: '#86a7d8',
  overlay: 'rgba(0, 0, 0, 0.46)',
} as const;

export function usePuckColors() {
  const scheme = useColorScheme();
  return scheme === 'dark' ? puckColorsDark : puckColors;
}

export const puckSpacing = {
  xs: '0.25rem',
  sm: '0.5rem',
  md: '0.75rem',
  lg: '1rem',
  xl: '1.5rem',
  '2xl': '2rem',
} as const;

export const puckRadii = {
  sm: '0.375rem',
  md: '0.625rem',
  lg: '0.875rem',
  xl: '1.25rem',
  full: '999rem',
} as const;

export const puckTypography = {
  caption: { size: '0.75rem', line: '1rem' },
  label: { size: '0.8125rem', line: '1rem', weight: 650 },
  body: { size: '0.9375rem', line: '1.45rem' },
  heading: { size: '1.125rem', line: '1.5rem', weight: 700 },
  title: { size: '1.5rem', line: '2rem', weight: 760 },
  display: { size: '2rem', line: '2.5rem', weight: 780 },
  mono: { family: 'SF Mono, ui-monospace, Menlo, Consolas, monospace' },
} as const;
