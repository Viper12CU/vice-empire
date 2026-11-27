/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#150829', card: '#241147', card2: '#2d1760',
        neon: '#ff5da2', cian: '#22d3ee', gold: '#ffb830', mint: '#4ade80', mut: '#bda8e6',
      },
      fontFamily: { sans: ['Segoe UI', 'system-ui', 'sans-serif'] },
    },
  },
  plugins: [],
};
