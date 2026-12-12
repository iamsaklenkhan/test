/** Design tokens — the single source of truth for the landing page. */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        bg: '#0A0A0A',
        surface: '#141414',
        raised: '#1C1C1C',
        fg: '#FFFFFF',
        muted: '#A3A3A3',
        accent: '#E11D2E',
      },
      fontFamily: {
        display: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        body: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      borderColor: {
        line: 'rgba(255,255,255,0.08)',
      },
      maxWidth: {
        container: '72rem',
      },
      transitionTimingFunction: {
        hero: [0.22, 1, 0.36, 1],
      },
    },
  },
  plugins: [],
};
