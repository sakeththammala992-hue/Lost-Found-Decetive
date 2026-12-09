/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: '#05070e',
        navy: {
          950: '#070b18',
          900: '#0b1124',
          800: '#111a36',
          700: '#1a264d',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        glow: '0 0 30px rgba(34, 211, 238, 0.16)',
        purpleGlow: '0 0 30px rgba(168, 85, 247, 0.18)',
      },
    },
  },
  plugins: [],
};
