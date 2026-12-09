#!/usr/bin/env node
// Fails if the PUBLIC vote app bundle contains answer text from the story.
// Runs after `npm run build`. Uses Node's built-in TypeScript type stripping (Node 22.6+/24).
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const { story } = await import(new URL("../packages/content/src/story.ts", import.meta.url).href);

// The bundle keeps the story's markup, so search for the longest run of plain text
// between tags (stripping tags first would never match "<b>least</b> intelligent...").
const plainRun = (s) => s.split(/<[^>]+>/).map((x) => x.trim()).sort((a, b) => b.length - a.length)[0] ?? "";
// Text that only appears once an answer is known: consequences, reasons, twist answers.
const secrets = story.rounds.flatMap((r) => [
  ...Object.values(r.options).map((o) => o.c),
  ...r.why,
  r.twist.a,
  r.twist.d
]).map(plainRun).map((s) => s.slice(0, 48)).filter((s) => s.length >= 16);
function files(dir) {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : /\.(js|html|css|json|map)$/.test(f) ? [p] : [];
  });
}

// Optional argument: another dist folder (e.g. apps/presenter/dist as a positive control: it must fail).
const dist = process.argv[2] ? join(process.cwd(), process.argv[2]) : join(root, "apps", "vote", "dist");
let bundle = "";
try { bundle = files(dist).map((f) => readFileSync(f, "utf8")).join("\n"); }
catch { console.error(`No build found at ${dist}. Run the vote build first.`); process.exit(2); }

const leaks = secrets.filter((s) => bundle.includes(s));
if (leaks.length) {
  console.error(`✗ The public vote bundle contains ${leaks.length} answer string(s), e.g.:\n  "${leaks.slice(0, 3).join('"\n  "')}"`);
  console.error("  The vote app must never import @pfl/content.");
  process.exit(1);
}
console.log(`✓ No answers in the public vote bundle (${secrets.length} strings checked).`);
