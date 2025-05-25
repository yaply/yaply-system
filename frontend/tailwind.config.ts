import type { Config } from "tailwindcss";
const { fontFamily } = require("tailwindcss/defaultTheme"); // Import defaultTheme

const config: Config = {
  darkMode: 'class',
  content: [
    // Make sure these paths cover all files where you use Tailwind classes
    "./pages/**/*.{ts,tsx}", // If you have a pages directory
    "./components/**/*.{ts,tsx}", // If you have a separate components directory
    "./app/**/*.{ts,tsx}", // For Next.js App Router
    "./src/**/*.{ts,tsx}", // General src directory coverage
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-inter)", ...fontFamily.sans],      // Inter as default sans-serif
        mono: ["var(--font-geist-mono)", ...fontFamily.mono],  // Geist Mono as default monospace
        roboto: ["var(--font-roboto-sans)", ...fontFamily.sans], // Roboto as an alternative
      },
      // You can add other theme customizations here, like colors, spacing, etc.
      // Example for colors if you have them defined as CSS variables in globals.css @theme:
      // colors: {
      //   primary: 'var(--color-primary)',
      //   background: 'var(--color-background)',
      //   foreground: 'var(--color-foreground)',
      //   'text-primary': 'var(--color-text-primary)',
      //   'text-secondary': 'var(--color-text-secondary)',
      //   border: 'var(--color-border)',
      //   accent: 'var(--color-accent)',
      //   // ... and so on for all your CSS variables from @theme
      // }
    },
  },
  plugins: [
    // Add any plugins you are using, e.g., require('@tailwindcss/forms')
  ],
};

export default config;