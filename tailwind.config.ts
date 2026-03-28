import type { Config } from 'tailwindcss'
const plugin = require('tailwindcss/plugin')

const config: Config = {
  darkMode: 'class',
  content: [
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        wine: {
          50: '#fdf2f8',
          100: '#fce7f3',
          200: '#fbcfe8',
          300: '#f8a8d8',
          400: '#f472b6',
          500: '#ec4899',
          600: '#be185d',
          700: '#9d174d',
          800: '#831843',
          900: '#500724',
        },
        cream: {
          50: '#faf8f0',
          100: '#f5f1e8',
          200: '#f0ead0',
        },
        'deep-blue': '#203777',
        dark: {
          bg: '#0f1419',
          surface: '#192734',
          border: '#38444d',
        },
      },
      fontFamily: {
        display: ['Georgia', 'serif'],
        sans: ['system-ui', 'sans-serif'],
      },
      animation: {
        'float': 'float 6s ease-in-out infinite',
        'glow': 'glow 2s ease-in-out infinite',
        'slide-in': 'slide-in 1s ease-out',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-10px)' },
        },
        glow: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.5' },
        },
        'slide-in': {
          '0%': { opacity: '0', transform: 'translateY(20px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
      },
    },
  },
  plugins: [
    plugin(function({ addUtilities }: any) {
      addUtilities({
        '.glass': {
          'background-color': 'rgba(255, 255, 255, 0.7)',
          'backdrop-filter': 'blur(10px)',
          'border': '1px solid rgba(157, 23, 77, 0.1)',
        },
        '.glass-dark': {
          'background-color': 'rgba(15, 20, 25, 0.6)',
          'backdrop-filter': 'blur(10px)',
          'border': '1px solid rgba(236, 72, 153, 0.2)',
        },
      })
    }),
  ],
}
export default config
