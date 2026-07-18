/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // Semantic surface tokens — referenced by index.css @apply directives
        background: '#f8fafc',    // slate-50  — page background, slight warmth for eye comfort
        surface: '#ffffff',        // pure white — elevated surfaces
        card: '#f1f5f9',           // slate-100 — card backgrounds
        elevated: '#e2e8f0',       // slate-200 — borders, dividers

        // Slate scale — primary text and structural colors
        slate: {
          50: '#f8fafc',
          100: '#f1f5f9',
          200: '#e2e8f0',
          300: '#cbd5e1',
          400: '#94a3b8',           // Ghost Gray — placeholders, disabled
          500: '#64748b',           // Muted Blue — secondary text
          600: '#334155',           // Cool Slate — hover borders
          700: '#1e293b',           // Deep Navy — primary text, nav
          800: '#1e293b',
          900: '#0f172a',
        },

        // Blue — primary interactive accent (calm, decisive)
        blue: {
          400: '#60a5fa',           // light hover
          500: '#3b82f6',           // primary accent
          600: '#2563eb',           // active/focus
          700: '#1e40af',           // darker interactive
        },

        // Status colors — semantic, not decorative
        emerald: {
          100: '#dcfce7',           // done background
          500: '#10b981',           // success
        },
        amber: {
          300: '#fde047',           // in-progress background
          500: '#f59e0b',           // warning
        },
      },
      fontFamily: {
        display: ['Inter', 'sans-serif'],
        body: ['Inter', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      borderRadius: {
        sm: '0.25rem',             // 4px — minimal, intentional
        md: '0.375rem',            // 6px — compact utility edges
        lg: '0.5rem',              // 8px — standard containers
      },
      boxShadow: {
        // Minimal shadows — depth comes from borders, not elevation
        'card': '0 1px 2px 0 rgba(0, 0, 0, 0.04)',
        'card-hover': '0 2px 4px 0 rgba(0, 0, 0, 0.06)',
      },
      spacing: {
        'content-sm': '0.5rem',    // 8px — tight card padding for density
        'content-md': '0.625rem', // 10px — default card padding
        'content-lg': '1rem',     // 16px — moderated whitespace
      },
    },
  },
  plugins: [],
}