import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: "#050A12",
        graphite: "#11131D",
        steel: "#15243d",
        ember: "#10335f",
        copper: "#4f8dff",
        bone: "#F5F5F7",
      },
      boxShadow: {
        glow: "0 24px 80px rgba(79, 141, 255, 0.18)",
      },
    },
  },
  plugins: [],
};

export default config;
