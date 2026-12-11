import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ivory: { DEFAULT: "#fbf6ea", 50: "#fffdf7", 100: "#fbf6ea", 200: "#f3e9d2" },
        maroon: { DEFAULT: "#6d1a2b", 600: "#7d2033", 700: "#6d1a2b", 800: "#561423", 900: "#3f0e19" },
        gold: { DEFAULT: "#b8954a", 300: "#d9c08a", 400: "#c8a65f", 500: "#b8954a", 600: "#9a7a36" },
      },
      fontFamily: {
        serif: ['"Cormorant Garamond"', "Georgia", "serif"],
        sans: ['"Inter"', "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};
export default config;
