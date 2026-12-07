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
        },
      },
    },
  },
  plugins: [],
};
