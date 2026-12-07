import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/r2/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        bg: "#121212",
        surface: "#1C1C1B",
        surface2: "#2A2A27",
        line: "#3A3935",
        text: "#F4F1EA",
        muted: "#948F84",
        cream: "#EFECE3",
        lime: "#E6EB5E",
        orange: "#FF8A3D",
        olive: "#8A8C45",
        sand: "#E3CDBE",
        sky: "#6FA8DC",
        pink: "#F2A7C3",
        teal: "#5CC8B0",
        brown: "#B8794F",
        violet: "#B79CF5",
        "r2-bg": "var(--r2-bg)",
        "r2-surface": "var(--r2-surface)",
        "r2-surface2": "var(--r2-surface2)",
        "r2-line": "var(--r2-line)",
        "r2-text": "var(--r2-text)",
        "r2-muted": "var(--r2-muted)",
        "r2-ink": "var(--r2-ink)",
        "r2-paper": "var(--r2-paper)",
        "r2-lime": "var(--r2-lime)",
        "r2-orange": "var(--r2-orange)",
        "r2-hot": "var(--r2-hot)",
        "r2-violet": "var(--r2-violet)",
        "r2-pink": "var(--r2-pink)",
        "r2-sky": "var(--r2-sky)",
        "r2-teal": "var(--r2-teal)",
        "r2-sand": "var(--r2-sand)",
        "r2-olive": "var(--r2-olive)",
        "r2-place-1": "var(--r2-place-1)",
        "r2-place-2": "var(--r2-place-2)",
        "r2-place-3": "var(--r2-place-3)",
        "r2-place-4": "var(--r2-place-4)",
      },
      // Puzzleague v2 namespace: values flip with [data-r2][data-mode] (see src/r2/tokens.css)
      fontFamily: {
        "r2-display": ['"Anton"', "Impact", '"Arial Narrow"', "sans-serif"],
        "r2-body": ['"Spline Sans"', "system-ui", "sans-serif"],
        sans: ['"Spline Sans"', "system-ui", "sans-serif"],
        serif: ['"Instrument Serif"', "Georgia", "serif"],
      },
    },
  },
  plugins: [],
};

export default config;
