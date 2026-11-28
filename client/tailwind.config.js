/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    container: { center: true, padding: "1.5rem", screens: { "2xl": "1280px" } },
    extend: {
      fontFamily: { sans: ["Inter", "system-ui", "sans-serif"] },
      colors: {
        ink: "#0b1020",
        brand: { 50: "#f1efff", 100: "#e4e0ff", 200: "#cbc4ff", 400: "#6a5cf0", 500: "#4f3fe0", 600: "#3525cd", 700: "#2a1ca8" },
      },
      boxShadow: { card: "0 1px 2px rgba(11,16,32,.04), 0 8px 24px -12px rgba(11,16,32,.12)" },
    },
  },
  plugins: [],
};
