/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        shafran: {
          purple: '#a265a0',
          'purple-dark': '#8e528c',
          'purple-light': '#b57ab3',
          blue: '#0170B9',
          'blue-dark': '#005894',
          'blue-light': '#218cd6',
          dark: '#3a3a3a',
          slate: '#4B4F58',
          light: '#F5F5F5',
          border: '#dddddd',
          footer: '#424242'
        }
      },
      fontFamily: {
        sans: ['Open Sans', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif'],
      }
    },
  },
  plugins: [],
}
