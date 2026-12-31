/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
      },
      colors: {
        brand: {
          50: '#fff1f3',
          100: '#ffe4e8',
          200: '#fecdd6',
          500: '#FF385C',
          600: '#E31C5F',
          700: '#D70466',
          900: '#880E4F',
        },
        ink: {
          900: '#222222',
          700: '#484848',
          500: '#717171',
        },
      },
      boxShadow: {
        card: '0 6px 20px rgba(0, 0, 0, 0.08)',
        pill: '0 1px 2px rgba(0,0,0,0.08), 0 4px 12px rgba(0,0,0,0.05)',
      },
    },
  },
  plugins: [],
};
