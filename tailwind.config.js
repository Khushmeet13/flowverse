/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
        display: ['Syne', 'sans-serif'],
        body: ['DM Sans', 'sans-serif'],
      },
      colors: {
        bg: '#050A0E',
        surface: '#0A1628',
        border: '#1A2E4A',
        accent: {
          cyan: '#00D4FF',
          green: '#00FF88',
          orange: '#FF6B35',
          red: '#FF3366',
          purple: '#8B5CF6',
          yellow: '#FFD700',
        },
      },
      animation: {
        'pulse-slow': 'pulse 3s ease-in-out infinite',
        'glow': 'glow 2s ease-in-out infinite alternate',
      },
      keyframes: {
        glow: {
          '0%': { boxShadow: '0 0 5px #00D4FF40' },
          '100%': { boxShadow: '0 0 20px #00D4FF80, 0 0 40px #00D4FF40' },
        },
      },
    },
  },
  plugins: [],
};