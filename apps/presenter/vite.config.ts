import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { uipathCodedApps } from "@uipath/coded-apps-dev/vite";

// The take-home cheat sheet ships inside the presenter as cheatsheet.html (one standalone file,
// rendered from the story by tools/cheatsheet.mjs). It holds every answer and is reachable
// without sign-in, so its link is shared only from the close slide.
async function render(): Promise<string> {
  // Loaded at runtime (not bundled into the config) so it resolves its own relative paths.
  const lib = new URL("../../tools/cheatsheet.mjs", import.meta.url).href;
  const { renderCheatsheet } = await import(/* @vite-ignore */ lib);
  return (await renderCheatsheet()).html;
}
function cheatsheet(): Plugin {
  return {
    name: "pfl-cheatsheet",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        if (req.url?.split("?")[0] !== "/cheatsheet.html") return next();
        try { res.setHeader("Content-Type", "text/html; charset=utf-8"); res.end(await render()); }
        catch (e) { next(e); }
      });
    },
    async generateBundle() {
      this.emitFile({ type: "asset", fileName: "cheatsheet.html", source: await render() });
    }
  };
}

// Signed-in coded app (UiPath SSO). The UiPath plugin injects uipath.json as
// <meta name="uipath:..."> tags for local dev; the platform supplies them when deployed.
// Mock mode: /vote/ is proxied to the vote app's dev server (port 5174) so both share one
// origin, and therefore one localStorage "database".
export default defineConfig(({ mode }) => ({
  base: "./",
  plugins: [react(), cheatsheet(), ...(mode === "mock" ? [] : [uipathCodedApps()])],
  server: mode === "mock" ? { proxy: { "/vote": { target: "http://localhost:5174", ws: true } } } : {},
  build: { sourcemap: false, outDir: "dist", chunkSizeWarningLimit: 1500 }
}));
