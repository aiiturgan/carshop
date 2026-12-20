/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: { DEFAULT: '#e10600', dark: '#b30500' },
        ink: '#0a0a0a',
        coal: '#141414',
        steel: '#1d1d1f',
        line: '#2a2a2d',
      },
      fontFamily: { sans: ['Inter', 'system-ui', 'sans-serif'] },
    },
  },
  plugins: [],
};
