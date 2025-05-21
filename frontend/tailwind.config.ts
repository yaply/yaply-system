import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: 'class',
  content: [
    // Make sure these paths cover all files where you use Tailwind classes
    "./pages/**/*.{ts,tsx}", // If you have a pages directory
    "./components/**/*.{ts,tsx}", // If you have a separate components directory
    "./app/**/*.{ts,tsx}", // For Next.js App Router
    "./src/**/*.{ts,tsx}", // General src directory coverage
  ],
  plugins: [
    // Add any plugins you are using, e.g., require('@tailwindcss/forms')
  ],
};

export default config;