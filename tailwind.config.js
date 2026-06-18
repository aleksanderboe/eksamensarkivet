/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["DM Sans", "system-ui", "sans-serif"],
        display: ["Fraunces", "Georgia", "serif"],
      },
      colors: {
        ink: {
          50: "#f4f6f9",
          100: "#e8ecf2",
          200: "#cdd6e4",
          300: "#a3b3ca",
          400: "#738bab",
          500: "#526d91",
          600: "#405778",
          700: "#344662",
          800: "#2d3c53",
          900: "#293447",
          950: "#1a2230",
        },
        accent: {
          400: "#5ec4b0",
          500: "#2fa88f",
          600: "#238b76",
        },
      },
    },
  },
  plugins: [],
};
