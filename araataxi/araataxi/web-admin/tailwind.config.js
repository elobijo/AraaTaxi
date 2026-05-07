export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        araa: {
          50:  '#fff7ed', 100: '#ffedd5', 500: '#f97316',
          600: '#ea580c', 700: '#c2410c', 900: '#7c2d12',
          ink: '#0f172a',
        },
        emergency: { 500: '#dc2626', 600: '#b91c1c' },
      },
      fontFamily: { sans: ['Inter', 'system-ui', 'sans-serif'] },
    },
  },
  plugins: [],
}
