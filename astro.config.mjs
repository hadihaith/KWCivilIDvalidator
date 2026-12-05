import { defineConfig } from "astro/config";

export default defineConfig({
  site: process.env.PAGES_ORIGIN || "https://civilid.hadihaidar.tech",
  base: process.env.PAGES_BASE_PATH || "/",
  output: "static",
  devToolbar: { enabled: false },
});
