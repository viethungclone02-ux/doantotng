/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{js,ts,jsx,tsx,mdx}",
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Hệ màu chuẩn SmartMealVN Design System
        primary: {
          50: '#ecfdf5',
          100: '#d1fae5',
          500: '#10b981', // Màu chủ đạo (Xanh lục bảo)
          600: '#059669',
          700: '#047857',
        },
        ai: {
          start: '#6366f1', // Indigo 500
          end: '#7c3aed',   // Violet 600
        },
        warning: {
          500: '#f59e0b', // Hổ phách (Cận date / gần trần ngân sách)
        },
        danger: {
          500: '#f43f5e', // Đỏ hồng (Dị ứng / Vượt ngân sách)
        },
      },
      borderRadius: {
        '2xl': '1rem',
      },
    },
  },
  plugins: [],
}
