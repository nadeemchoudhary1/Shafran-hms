/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        ink: '#12211E',
        base: '#F5F7F6',
        surface: '#FFFFFF',
        brand: { DEFAULT: '#0B6E63', dark: '#084F47', tint: '#E4F2EF' },
        saffron: { DEFAULT: '#D8972B', dark: '#B87A17', tint: '#FBF0DC' },
        success: { DEFAULT: '#1E8E5A', tint: '#E4F5EC' },
        warning: { DEFAULT: '#B7791F', tint: '#FBF0DC' },
        danger: { DEFAULT: '#C0392B', tint: '#FBEAE8' },
        info: { DEFAULT: '#2563A6', tint: '#E8F0F9' },
        muted: '#64748B',
        borderc: '#E2E6E4',
      },
      fontFamily: {
        display: ['"Fraunces"', 'serif'],
        body: ['"Inter"', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(18,33,30,0.06), 0 1px 12px rgba(18,33,30,0.04)',
      }
    },
  },
  plugins: [],
}
