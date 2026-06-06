/** @type {import('tailwindcss').Config} */
export default {
  // 👇 enables dark mode via a "dark" class on <html> (which your app toggles)
  darkMode: 'class',
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {},
  },
  plugins: [],
};
