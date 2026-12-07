/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#effaf8',
          100: '#d6f2ee',
          200: '#ade4dc',
          300: '#7bcfc4',
          400: '#43b5a8',
          500: '#14a395',
          600: '#0f8a7e',
          700: '#0d6f66',
          800: '#0e5953',
          900: '#0f4a45',
          950: '#082c29',
        },
      },
      keyframes: {
        in: { from: { opacity: '0', transform: 'translateY(6px) scale(0.98)' }, to: { opacity: '1', transform: 'none' } },
        fade: { from: { opacity: '0' }, to: { opacity: '1' } },
      },
      animation: {
        in: 'in 160ms ease-out',
        fade: 'fade 200ms ease-out',
      },
    },
  },
  plugins: [],
};
