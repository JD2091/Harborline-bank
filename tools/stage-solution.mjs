#!/usr/bin/env node
/* Copies the built apps into the UiPath Solution so `uip solution pack` picks them up.
   Run after `npm run build` (which also runs the answer-leak check on the vote bundle).
   The cheat sheet is not a separate app: the presenter build carries it as cheatsheet.html. */
import { cpSync, existsSync, rmSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const solution = join(root, "solution", "ProductFitLive");

for (const app of ["vote", "presenter"]) {
  const from = join(root, "apps", app, "dist");
  const to = join(solution, app, "source", "dist");
  if (!existsSync(join(from, "index.html"))) {
    console.error(`No build at ${from}. Run npm run build first.`);
    process.exit(2);
  }
  rmSync(to, { recursive: true, force: true });
  cpSync(from, to, { recursive: true });
  console.log(`✓ ${app}: dist staged into solution/ProductFitLive/${app}/source/dist`);
}
if (!existsSync(join(solution, "vote", "source", "dist", "uipath.json"))) {
  console.error("✗ vote dist has no uipath.json: a public app needs it for its scope and access modes.");
  process.exit(1);
}
if (!existsSync(join(solution, "presenter", "source", "dist", "cheatsheet.html"))) {
  console.error("✗ presenter dist has no cheatsheet.html: rebuild the presenter.");
  process.exit(1);
}
