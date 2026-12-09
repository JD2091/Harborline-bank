import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { uipathCodedApps } from "@uipath/coded-apps-dev/vite";

// PUBLIC coded app (preview). Must never import @pfl/content: answers would ship to every browser.
// uipath.json lives in public/ so the build copies it into dist: a deployed public app reads its
// scope and per-entity access modes from there. The UiPath plugin also injects it as
// <meta name="uipath:..."> tags for local dev.
// Mock mode serves under /vote/ so the presenter's dev server can proxy it onto its own origin:
// the mock backend shares localStorage, which only works within one origin.
export default defineConfig(({ mode }) => ({
  base: mode === "mock" ? "/vote/" : "./",
  plugins: [react(), ...(mode === "mock" ? [] : [uipathCodedApps({ configPath: "public/uipath.json" })])],
  build: { sourcemap: false, outDir: "dist" }
}));
