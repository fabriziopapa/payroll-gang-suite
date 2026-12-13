import type { Config } from 'tailwindcss'

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
      },
      colors: {
        // Palette DET (round-robin)
        det: {
          green:  '#16A34A',
          blue:   '#2563EB',
          orange: '#D97706',
          purple: '#7C3AED',
          red:    '#DC2626',
          cyan:   '#0891B2',
          pink:   '#DB2777',
          lime:   '#65A30D',
        },
        // Importo scorporato
        scorporo: '#D97706',
      },
      // Contrasto del testo (WCAG 1.4.3): solo testo e segnaposto.
      // slate-500 e slate-600 restano quelli di Tailwind per sfondi e bordi;
      // come colore del testo sono schiariti sulla stessa tinta, fino ad almeno
      // 4,5:1 anche su slate-800 (lo sfondo piu' chiaro dei riquadri):
      //   500 → #8999ae  (6,15 su slate-900 · 5,04 su slate-800)
      //   600 → #8292a7  (5,63 su slate-900 · 4,61 su slate-800)
      // Attenzione: su fondo bianco non vanno usati (2,9:1 e 3,2:1).
      textColor:        { slate: { 500: '#8999ae', 600: '#8292a7' } },
      placeholderColor: { slate: { 500: '#8999ae', 600: '#8292a7' } },
      backdropBlur: {
        xs: '2px',
      },
      // Glassmorphism
      boxShadow: {
        glass: '0 4px 30px rgba(0, 0, 0, 0.1)',
        'glass-lg': '0 8px 32px rgba(0, 0, 0, 0.15)',
      },
    },
  },
  plugins: [],
} satisfies Config
