import type { Config } from "tailwindcss";

/**
 * Ethiomereb design tokens.
 * Raw RGB channels live in src/app/globals.css as CSS variables so that Tailwind
 * opacity modifiers (bg-brand/10, border-danger/30 …) work everywhere.
 */
const withOpacity = (variable: string) => `rgb(var(${variable}) / <alpha-value>)`;

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: withOpacity("--em-primary"), // #059669
          dark: withOpacity("--em-primary-dark"), // #047857
          light: withOpacity("--em-primary-light"), // #d1fae5
          foreground: withOpacity("--em-primary-foreground"),
        },
        forest: withOpacity("--em-forest"),
        sun: withOpacity("--em-sun"),
        ribbon: {
          green: withOpacity("--em-ribbon-green"),
          red: withOpacity("--em-ribbon-red"),
        },
        // shadcn/ui names, mapped onto the Ethiomereb tokens
        background: "#ffffff",
        foreground: withOpacity("--em-ink"),
        primary: {
          DEFAULT: withOpacity("--em-primary-dark"),
          foreground: withOpacity("--em-primary-foreground"),
        },
        secondary: {
          DEFAULT: withOpacity("--em-primary-light"),
          foreground: withOpacity("--em-primary-dark"),
        },
        muted: {
          DEFAULT: withOpacity("--em-surface-muted"),
          foreground: withOpacity("--em-ink-muted"),
        },
        card: { DEFAULT: "#ffffff", foreground: withOpacity("--em-ink") },
        popover: { DEFAULT: "#ffffff", foreground: withOpacity("--em-ink") },
        destructive: {
          DEFAULT: withOpacity("--em-danger"),
          foreground: withOpacity("--em-primary-foreground"),
        },
        border: withOpacity("--em-border"),
        input: withOpacity("--em-border"),
        ring: withOpacity("--em-primary"),
        accent: {
          DEFAULT: withOpacity("--em-accent"), // #f59e0b
          dark: withOpacity("--em-accent-dark"),
          soft: withOpacity("--em-accent-soft"),
          foreground: withOpacity("--em-ink"),
        },
        danger: {
          DEFAULT: withOpacity("--em-danger"), // #dc2626
          soft: withOpacity("--em-danger-soft"),
        },
        gold: {
          DEFAULT: withOpacity("--em-gold"), // #d4a017
          deep: withOpacity("--em-gold-deep"),
          soft: withOpacity("--em-gold-soft"),
        },
        surface: {
          DEFAULT: withOpacity("--em-surface"),
          muted: withOpacity("--em-surface-muted"),
          raised: "#ffffff",
        },
        ink: {
          DEFAULT: withOpacity("--em-ink"),
          muted: withOpacity("--em-ink-muted"),
          faint: withOpacity("--em-ink-faint"),
        },
        line: withOpacity("--em-border"),
      },
      fontFamily: {
        sans: ["var(--font-body)", "var(--font-ethiopic)", "system-ui", "Segoe UI", "sans-serif"],
        display: ["var(--font-display)", "var(--font-ethiopic)", "system-ui", "sans-serif"],
        ethiopic: ["var(--font-ethiopic)", "serif"],
      },
      boxShadow: {
        card: "0 1px 2px 0 rgb(15 23 42 / 0.04), 0 8px 24px -12px rgb(15 23 42 / 0.12)",
        lift: "0 12px 32px -12px rgb(5 150 105 / 0.35)",
      },
      borderRadius: {
        "2xl": "1rem",
        "3xl": "1.5rem",
      },
      keyframes: {
        "toast-in": {
          from: { opacity: "0", transform: "translateY(8px) scale(0.98)" },
          to: { opacity: "1", transform: "translateY(0) scale(1)" },
        },
        "fade-in": {
          from: { opacity: "0" },
          to: { opacity: "1" },
        },
        "slide-in-left": {
          from: { transform: "translateX(-100%)" },
          to: { transform: "translateX(0)" },
        },
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
        "drop-in": { from: { transform: "translateY(-56px)" }, to: { transform: "translateY(0)" } },
        "weave-left": { from: { transform: "translate(-40px, -18px)" }, to: { transform: "translate(0, 0)" } },
        "weave-right": { from: { transform: "translate(40px, -18px)" }, to: { transform: "translate(0, 0)" } },
        shimmer: {
          "100%": { transform: "translateX(100%)" },
        },
      },
      animation: {
        "toast-in": "toast-in 180ms ease-out",
        "drop-in": "drop-in 700ms cubic-bezier(0.22, 1.3, 0.36, 1) backwards",
        "weave-left": "weave-left 700ms cubic-bezier(0.22, 1.3, 0.36, 1) backwards",
        "weave-right": "weave-right 700ms cubic-bezier(0.22, 1.3, 0.36, 1) backwards",
        "fade-in": "fade-in 160ms ease-out",
        "slide-in-left": "slide-in-left 200ms ease-out",
        "accordion-down": "accordion-down 200ms ease-out",
        "accordion-up": "accordion-up 200ms ease-out",
      },
    },
  },
  plugins: [],
};

export default config;
