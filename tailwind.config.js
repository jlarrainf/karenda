/** @type {import('tailwindcss').Config} */

const token = (name) => `rgb(var(${name}) / <alpha-value>)`

export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        canvas: token('--color-canvas'),
        surface: token('--color-surface'),
        'surface-subtle': token('--color-surface-subtle'),
        'surface-strong': token('--color-surface-strong'),
        cover: token('--color-cover'),
        'cover-ink': token('--color-cover-ink'),
        'cover-muted': token('--color-cover-muted'),
        ink: token('--color-ink'),
        'ink-muted': token('--color-ink-muted'),
        'ink-subtle': token('--color-ink-subtle'),
        border: token('--color-border'),
        'border-strong': token('--color-border-strong'),
        brand: token('--color-brand'),
        'brand-strong': token('--color-brand-strong'),
        'brand-soft': token('--color-brand-soft'),
        now: token('--color-now'),
        focus: token('--color-focus'),
        danger: token('--color-danger'),
        'danger-soft': token('--color-danger-soft'),
        success: token('--color-success'),
        'success-soft': token('--color-success-soft'),
        warning: token('--color-warning'),
        'warning-soft': token('--color-warning-soft'),
      },
      fontFamily: {
        sans: ['Rubik Variable', 'Segoe UI', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        title: ['1.625rem', { letterSpacing: '-0.015em', lineHeight: '2rem' }],
        day: ['2.25rem', { letterSpacing: '-0.03em', lineHeight: '2.25rem' }],
      },
      borderRadius: {
        tile: '7px',
        control: '10px',
        panel: '16px',
      },
      boxShadow: {
        overlay: '0 18px 48px rgb(20 35 31 / 0.18)',
        raised: '0 1px 2px rgb(20 35 31 / 0.12)',
      },
      transitionDuration: {
        state: '180ms',
      },
    },
  },
  plugins: [],
}
