/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Space Grotesk"', 'system-ui', 'sans-serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      colors: {
        signal: {
          DEFAULT: 'var(--accent-signal)',
          soft: 'var(--accent-signal-soft)',
          hover: 'var(--accent-signal-hover)',
        },
        surface: 'var(--bg-surface)',
        elevated: 'var(--bg-elevated)',
        canvas: 'var(--bg-canvas)',
        line: 'var(--border-hairline)',
        ink: {
          primary: 'var(--text-primary)',
          secondary: 'var(--text-secondary)',
          muted: 'var(--text-muted)',
        },
      },
      boxShadow: {
        panel: 'var(--shadow-panel)',
        float: 'var(--shadow-float)',
      },
    },
  },
  plugins: [],
};
