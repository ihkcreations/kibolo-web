import { defineConfig } from "astro/config";
import { loadEnv } from "vite";

// Production origin used when SITE_URL is not set. Set SITE_URL in the shell,
// .env files or Cloudflare build variables to point canonical and social URLs
// at a custom domain instead.
const DEFAULT_SITE_URL = "https://kibolo-web.laramin-astra.workers.dev";

// Astro 7 expects a plain config object. Vite's loadEnv reads SITE_URL from the
// shell environment or from .env files at build time.
const mode = process.argv.includes("dev") ? "development" : "production";
const env = loadEnv(mode, process.cwd(), "");
const siteUrl =
  env.SITE_URL || (mode === "production" ? DEFAULT_SITE_URL : undefined);

export default defineConfig({
  site: siteUrl,
  output: "static",
  devToolbar: { enabled: false },
  build: {
    inlineStylesheets: "auto",
  },
});
