import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: "#f3efe6",
        surface: "#fffdf9",
        ink: "#1b2430",
        muted: "#4e5966",
        line: "#e3daca",
        navy: "#1b3048",
        "navy-2": "#25405d",
        gold: "#9a7040",
        "on-track": "#176b40",
        "on-bg": "#e6f5ee",
        "at-risk": "#7a4e0d",
        "risk-bg": "#fbf3df",
        "off-track": "#8f322c",
        "off-bg": "#fbeceb",
      },
      fontFamily: {
        display: ["var(--font-display)", "Georgia", "serif"],
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(27, 36, 48, 0.04), 0 12px 32px rgba(27, 36, 48, 0.04)",
      },
      borderRadius: {
        card: "18px",
      },
    },
  },
  plugins: [],
};

export default config;
