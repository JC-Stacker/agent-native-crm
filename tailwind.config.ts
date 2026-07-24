import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#0f1117",
        panel: "#171a23",
        edge: "#252a37",
        muted: "#9aa4b2",
        accent: "#38bdf8",
      },
    },
  },
  plugins: [],
};

export default config;
