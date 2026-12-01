/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        cmd: {
          void: '#060B14',
          navy: '#0B1322',
          surface: '#111C30',
          high: '#182640',
          border: '#243656',
          cyan: '#00E5FF',
          blue: '#3B82F6',
          amber: '#FF9100',
          red: '#FF3B5C',
          emerald: '#10B981',
        },
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [],
};
