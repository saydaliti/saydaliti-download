// صيدليتي — صفحة التحميل الخاصة download.saydaliti.site: Vite build for GitHub Pages. At build time only: a strict
// Content-Security-Policy <meta> (scripts and styles from this site only, network only to the `download` function).
// No service worker: the page must always show the latest version and never open from an old copy.
import { defineConfig, type Plugin } from "vite";
import { SUPABASE_URL } from "./src/config";

export const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "font-src 'self'",
  `connect-src ${SUPABASE_URL}`,
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
].join("; ");

function csp(): Plugin {
  return {
    name: "saydaliti-download-build",
    apply: "build",
    transformIndexHtml(html) {
      return html.replace("<!--CSP-->", `<meta http-equiv="Content-Security-Policy" content="${CSP}" />`);
    },
  };
}

export default defineConfig({
  base: "./",
  plugins: [csp()],
  build: { outDir: "dist", emptyOutDir: true, sourcemap: false, target: "es2022", assetsInlineLimit: 0 },
});
