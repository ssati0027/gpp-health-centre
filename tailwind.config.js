/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#effaf8',
          100: '#d6f2ee',
          500: '#14a395',
          600: '#0f8a7e',
          700: '#0d6f66',
        },
      },
    },
  },
  plugins: [],
};
