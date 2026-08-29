/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx,ts,tsx}', './app/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  darkMode: 'media',
  theme: {
    extend: {
      colors: {
        background: 'var(--puck-background)',
        surface: 'var(--puck-surface)',
        surfaceRaised: 'var(--puck-surfaceRaised)',
        surfaceMuted: 'var(--puck-surfaceMuted)',
        foreground: 'var(--puck-foreground)',
        foregroundMuted: 'var(--puck-foregroundMuted)',
        border: 'var(--puck-border)',
        borderStrong: 'var(--puck-borderStrong)',
        accent: 'var(--puck-accent)',
        accentMuted: 'var(--puck-accentMuted)',
        danger: 'var(--puck-danger)',
        warning: 'var(--puck-warning)',
        success: 'var(--puck-success)',
        info: 'var(--puck-info)',
        overlay: 'var(--puck-overlay)',
      },
      spacing: {
        xs: '0.25rem',
        sm: '0.5rem',
        md: '0.75rem',
        lg: '1rem',
        xl: '1.5rem',
        '2xl': '2rem',
      },
      borderRadius: {
        sm: '0.375rem',
        md: '0.625rem',
        lg: '0.875rem',
        xl: '1.25rem',
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui'],
        mono: ['SF Mono', 'ui-monospace', 'Menlo', 'Consolas', 'monospace'],
      },
      fontSize: {
        caption: ['0.75rem', '1rem'],
        label: ['0.8125rem', '1rem'],
        body: ['0.9375rem', '1.45rem'],
        heading: ['1.125rem', '1.5rem'],
        title: ['1.5rem', '2rem'],
        display: ['2rem', '2.5rem'],
      },
    },
  },
  plugins: [],
};
