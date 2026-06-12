import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: "#080A12",
        graphite: "#11131D",
        steel: "#1A1D2B",
        ember: "#3B3F78",
        copper: "#9B8CFF",
        bone: "#F5F5F7",
      },
      boxShadow: {
        glow: "0 24px 80px rgba(109, 93, 246, 0.22)",
      },
    },
  },
  plugins: [],
};

export default config;
