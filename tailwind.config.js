/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{js,jsx,ts,tsx}', './src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        canvas: '#F7FBFF',
        'canvas-dark': '#071826',
        surface: '#FFFFFF',
        'surface-dark': '#0C2438',
        'surface-2': '#E0F2FE',
        'surface-2-dark': '#133652',
        ink: '#0C2D48',
        'ink-dark': '#F8FAFC',
        muted: '#475569',
        'muted-dark': '#BAE6FD',
        navy: '#0369A1',
        accent: '#0284C7',
        crimson: '#DC2626',
        'crimson-soft': '#FEE2E2',
        success: '#0284C7',
        danger: '#DC2626',
        warning: '#DC2626',
        border: '#BAE6FD',
        'border-dark': '#1D4D73',
      },
      fontFamily: {
        inter: ['Inter_400Regular'],
        'inter-medium': ['Inter_500Medium'],
        'inter-semibold': ['Inter_600SemiBold'],
        'inter-bold': ['Inter_700Bold'],
      },
    },
  },
  plugins: [],
};
