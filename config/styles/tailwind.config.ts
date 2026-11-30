import type { Config } from 'tailwindcss';

export default {
  content: ['./app/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Theme colors - using CSS custom properties
        theme: {
          'bg-primary': 'var(--color-theme-bg-primary)',
          'bg-secondary': 'var(--color-theme-bg-secondary)',
          'bg-tertiary': 'var(--color-theme-bg-tertiary)',
          'surface-muted': 'var(--color-theme-surface-muted)',
          'text-primary': 'var(--color-theme-text-primary)',
          'text-secondary': 'var(--color-theme-text-secondary)',
          'text-muted': 'var(--color-theme-text-muted)',
          'accent-primary': 'var(--color-theme-accent-primary)',
          'accent-strong': 'var(--color-theme-accent-strong)',
          'accent-secondary': 'var(--color-theme-accent-secondary)',
          'accent-tertiary': 'var(--color-theme-accent-tertiary)',
          'accent-quaternary': 'var(--color-theme-accent-quaternary)',
          'border': 'var(--color-theme-border)',
          'hover': 'var(--color-theme-hover)',
          'glass': 'var(--color-theme-glass)',
        },
      },
      fontFamily: {
        body: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        display: '"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        mono: '"Fira Code", "FiraCode Nerd Font", "SFMono-Regular", Menlo, Consolas, monospace',
      },
      borderRadius: {
        'glass-pill': 'var(--radius-glass-pill)',
        'glass-card': 'var(--radius-glass-card)',
        'glass-lg': '1rem',
        'glass-md': '0.75rem',
        'glass-circle': 'var(--radius-glass-circle)',
      },
      backdropFilter: {
        'blur-xl': 'blur(18px) saturate(140%)',
      },
      backdropBlur: {
        glass: '22px',
      },
      boxShadow: {
        soft: '0 18px 50px rgba(0, 0, 0, 0.35)',
        'glass-dark': '0 10px 24px rgba(94, 234, 212, 0.32)',
        'glass-light': '0 10px 24px rgba(14, 165, 233, 0.32)',
        /* Glass elevation system - sm -> md -> lg -> xl */
        'glass-sm': '0 2px 8px rgba(0,0,0,0.04), 0 4px 16px rgba(0,0,0,0.03)',
        'glass-md': '0 4px 16px rgba(0,0,0,0.06), 0 8px 32px rgba(0,0,0,0.04)',
        'glass-lg': '0 8px 32px rgba(0,0,0,0.08), 0 16px 48px rgba(0,0,0,0.05)',
        'glass-xl': '0 12px 40px rgba(0,0,0,0.10), 0 24px 64px rgba(0,0,0,0.06)',
        /* Glass interactions */
        'glass-inset': 'inset 0 1px 0 rgba(255,255,255,0.6), inset 0 -1px 0 rgba(0,0,0,0.04)',
        'glass-pressed': 'inset 0 2px 6px rgba(0,0,0,0.08), inset 0 1px 2px rgba(0,0,0,0.06)',
        'glass-halo': '0 0 0 1px rgba(255,255,255,0.5), 0 0 12px rgba(255,255,255,0.15)',
        'glass-halo-accent': '0 0 0 1px rgba(255,255,255,0.6), 0 0 0 4px rgba(47,123,255,0.2)',
        'glass-focus': '0 0 0 2px rgba(255,255,255,0.9), 0 0 0 4px var(--color-theme-accent-primary)',
        'glass-btn-hover': '0 6px 24px rgba(0,0,0,0.08), 0 2px 8px rgba(0,0,0,0.04)',
      },
      spacing: {
        'sidebar-left': '280px',
        'sidebar-right': '280px',
      },
      animation: {
        'pulse-glow': 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      },
    },
  },
  plugins: [],
} satisfies Config;
