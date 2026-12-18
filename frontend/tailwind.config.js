/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./App.tsx', './index.ts', './src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        navy: '#1f3a5f',
        brand: '#2f6fed',
        paper: '#f4f6f8',
      },
    },
  },
  plugins: [],
};
