#!/usr/bin/env node
/* Privacy check for the DEPLOYED public vote app.
   Opens the app as a brand-new visitor and calls the public Data Fabric route directly, the way
   a curious attendee could from the browser console. With access mode "session" on PflVote and
   PflPlayer (apps/vote/public/uipath.json), a new visitor must see none of anyone else's records.
   PflSession is mode "all": the one public state record is readable by design.
   Usage: node tools/e2e/public-privacy.mjs <vote-url> */
import { chromium } from "playwright";

const url = process.argv[2];
if (!url) { console.error("Usage: node tools/e2e/public-privacy.mjs <vote-url>"); process.exit(2); }

const browser = await chromium.launch();
let failures = 0;
try {
  const page = await (await browser.newContext()).newPage();
  await page.goto(url, { waitUntil: "networkidle" });
  const seen = await page.evaluate(async () => {
    const meta = (n) => document.querySelector(`meta[name="uipath:${n}"]`)?.content ?? "";
    const base = `${meta("base-url").replace(/\/$/, "")}/${meta("org-name")}/apps_/default/api/v1/default/integrations/codedapp/`;
    const headers = { "X-UiPath-App-Key": meta("app-key") };
    await fetch(base + "session", { method: "POST", credentials: "include", headers });
    const out = {};
    for (const e of ["PflPlayer", "PflVote", "PflSession"]) {
      const r = await fetch(`${base}datafabric/entities/${e}/records`, { credentials: "include", headers });
      let count = null;
      try { const j = await r.json(); count = (j.value ?? j.items ?? j.Value ?? j.Items ?? []).length; } catch { /* not JSON */ }
      out[e] = { status: r.status, count };
    }
    return out;
  });
  for (const [e, { status, count }] of Object.entries(seen)) console.log(`  ${e}: HTTP ${status}, ${count ?? "?"} record(s) visible`);
  for (const e of ["PflPlayer", "PflVote"]) {
    const ok = seen[e].status === 403 || seen[e].count === 0;
    console.log(`${ok ? "✓" : "✗"} a new visitor cannot read other visitors' ${e} records`);
    if (!ok) failures++;
  }
} finally {
  await browser.close();
}
process.exit(failures ? 1 : 0);
