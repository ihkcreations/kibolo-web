import { defineConfig } from "astro/config";
import { loadEnv } from "vite";

// Astro 7 expects a plain config object. Read SITE_URL from the shell
// environment or from .env files so canonical and social preview URLs can use
// the production origin. Leave it unset for local builds.
const mode = process.argv.includes("dev") ? "development" : "production";
const env = loadEnv(mode, process.cwd(), "");

export default defineConfig({
  site: env.SITE_URL || undefined,
  output: "static",
  devToolbar: { enabled: false },
  build: {
    inlineStylesheets: "auto",
  },
});
