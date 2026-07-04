import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// If you deploy this repo as a GitHub *project* page, the site is served
// from https://<username>.github.io/<repo-name>/, so `base` must match the
// repo name below. If you rename the repo, or use a user/org page or a
// custom domain instead, update (or remove) this line accordingly.
export default defineConfig({
  plugins: [react()],
  base: "/flight-price-tracker/",
});
