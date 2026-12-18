/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#0B0A09',
        paper: '#141210',
        elevated: '#1B1815',
        hairline: '#26221E',
        ivory: '#F3EFEA',
        muted: '#A89F94',
        dim: '#736B62',
        clay: '#D4714A',
        'clay-hover': '#E0835D',
        sage: '#6FB587',
        ochre: '#D9A14A',
        crimson: '#D96B6B',
      },
      fontFamily: {
        serif: ['Lora', 'Georgia', '"Times New Roman"', 'serif'],
        sans: [
          '"IBM Plex Sans"',
          'system-ui',
          '-apple-system',
          'BlinkMacSystemFont',
          '"Segoe UI"',
          'sans-serif',
        ],
        mono: [
          '"IBM Plex Mono"',
          'ui-monospace',
          'SFMono-Regular',
          'Menlo',
          'monospace',
        ],
      },
    },
  },
  plugins: [],
};
