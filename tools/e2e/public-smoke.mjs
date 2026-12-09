#!/usr/bin/env node
/* Smoke test for the DEPLOYED public vote app (no sign-in, clean browser, no cookies).
   Checks: the page loads without a login redirect, the platform injected the public app key,
   the visitor session starts, and a join adds a PflPlayer record. Optionally casts a vote
   if a round is open on the presenter.
   Usage: node tools/e2e/public-smoke.mjs <vote-url> [nickname] [screenshot-dir] */
import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";

const url = process.argv[2];
if (!url) { console.error("Usage: node tools/e2e/public-smoke.mjs <vote-url> [nickname] [screenshot-dir]"); process.exit(2); }
const nick = process.argv[3] ?? `Smoke ${Math.floor(Math.random() * 900 + 100)}`;
const shots = process.argv[4] ? resolve(process.argv[4]) : null;
if (shots) mkdirSync(shots, { recursive: true });

let failures = 0;
const check = (cond, msg) => { console.log(`${cond ? "✓" : "✗"} ${msg}`); if (!cond) failures++; };
const calls = [];

const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } }); // fresh: no cookies
  const p = await ctx.newPage();
  p.on("console", (m) => { if (m.type() === "error") console.log(`  [console] ${m.text().slice(0, 300)}`); });
  p.on("response", (r) => {
    const u = r.url();
    if (/integrations\/codedapp\/|identity_|dataservice_|datafabric_/i.test(u)) {
      calls.push(`${r.request().method()} ${r.status()} ${u.replace(/^https?:\/\/[^/]+/, "").split("?")[0]}`);
    }
  });

  await p.goto(url, { waitUntil: "networkidle" });
  check(!/identity_|login|signin/i.test(p.url()), `no sign-in redirect (landed on ${p.url()})`);
  const appKey = await p.locator('meta[name="uipath:app-key"]').count();
  check(appKey > 0, "platform injected <meta name=\"uipath:app-key\"> (public mode)");
  if (shots) await p.screenshot({ path: join(shots, "public-01-load.png") });

  await p.waitForSelector("#nick", { timeout: 15000 });
  const ready = await p.waitForSelector("button.btn:not([disabled])", { timeout: 15000 }).then(() => true, () => false);
  check(ready, "vote app connected (session record readable)");
  if (!ready) throw new Error("stuck on Connecting…: the app cannot read PflSession");
  await p.fill("#nick", nick);
  await p.click("button.btn");
  const joined = await p.waitForSelector(`text=You're in, ${nick}!`, { timeout: 15000 }).then(() => true, () => false);
  check(joined, `joined as "${nick}"`);
  if (shots) await p.screenshot({ path: join(shots, "public-02-joined.png") });

  const opt = await p.waitForSelector("button.opt", { timeout: 4000 }).catch(() => null);
  if (opt) {
    await opt.click();
    await p.waitForTimeout(1500);
    console.log("  (a round was open: voted for the first option)");
    if (shots) await p.screenshot({ path: join(shots, "public-03-voted.png") });
  } else {
    console.log("  (no round open on the presenter: vote not tested)");
  }
  await p.waitForTimeout(3000);
} catch (e) {
  check(false, `stopped: ${String(e?.message ?? e).split("\n")[0]}`);
} finally {
  await browser.close();
}
console.log("\nPublic API calls seen:");
for (const c of [...new Set(calls)]) console.log("  " + c);
console.log(failures ? `\n${failures} check(s) failed` : "\nAll public smoke checks passed");
process.exit(failures ? 1 : 0);
