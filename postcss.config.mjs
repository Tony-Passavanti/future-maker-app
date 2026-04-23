// PostCSS config. Next.js runs CSS through PostCSS on every build.
//
// Tailwind v4 ships as a PostCSS plugin (@tailwindcss/postcss) rather than
// the standalone CLI used in v3. This single plugin handles utility class
// generation; no `tailwind.config.js` is required — config lives inline in
// app/globals.css via `@theme` directives.

const config = {
  plugins: {
    "@tailwindcss/postcss": {},
  },
};

export default config;
