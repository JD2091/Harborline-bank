#!/usr/bin/env node
/* End-to-end rehearsal in mock mode: starts the presenter and vote apps,
   opens the presenter plus three voter tabs in one headless browser, and
   plays a round: join, vote, re-vote, reveal, leaderboard, reset.
   Usage: node tools/e2e/mock-session.mjs [screenshot-dir]  */
import { createServer } from "vite";
import { chromium } from "playwright";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { mkdirSync } from "node:fs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const shots = process.argv[2] ? resolve(process.argv[2]) : null;
if (shots) mkdirSync(shots, { recursive: true });

const servers = [];
async function serve(app, port) {
  const s = await createServer({ root: join(root, "apps", app), mode: "mock", logLevel: "error", server: { port, strictPort: true } });
  await s.listen();
  servers.push(s);
}

let failures = 0;
const check = (cond, msg) => { console.log(`${cond ? "✓" : "✗"} ${msg}`); if (!cond) failures++; };
const snap = async (page, name) => { if (shots) await page.screenshot({ path: join(shots, name + ".png") }); };

await serve("presenter", 5173);
await serve("vote", 5174);
const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 } });
  const P = await ctx.newPage();
  await P.goto("http://localhost:5173/?backend=mock");
  await P.evaluate(() => localStorage.clear());
  await P.reload();
  await P.waitForSelector("text=One bank.");
  await snap(P, "01-title");

  // Three voters (sessionStorage is per tab, so each tab is its own "phone").
  const nicks = ["Ledger Legend", "Rate Lock Rita", "Vault Victor"];
  const V = [];
  for (const n of nicks) {
    const p = await ctx.newPage();
    await p.setViewportSize({ width: 390, height: 844 });
    await p.goto("http://localhost:5173/vote/?backend=mock");
    await p.waitForSelector("button.btn:not([disabled])");
    V.push(p);
  }
  // Blocked nickname is refused at join.
  await V[0].fill("#nick", "sh1t head");
  await V[0].click("button.btn");
  check(await V[0].locator(".err", { hasText: "different nickname" }).isVisible(), "offensive nickname rejected at join");
  for (let i = 0; i < V.length; i++) {
    await V[i].fill("#nick", nicks[i]);
    await V[i].click("button.btn");
    await V[i].waitForSelector(`text=You're in, ${nicks[i]}!`);
  }
  await snap(V[0], "02-phone-lobby");
  await P.waitForSelector("text=👥 3", { timeout: 5000 }).then(() => check(true, "presenter sees 3 voters"), () => check(false, "presenter sees 3 voters"));

  // title → org → lens → round 1 scene → vote
  for (let i = 0; i < 4; i++) { await P.keyboard.press("ArrowRight"); await P.waitForTimeout(150); }
  await V[0].waitForSelector("button.opt", { timeout: 5000 });
  check(true, "vote opened on phones");
  await snap(V[0], "03-phone-vote");
  await V[0].click("button.opt:has-text('UiPath Cartographer')");       // B, correct
  await V[1].click("button.opt:has-text('Hire consultants')");          // A
  await V[2].click("button.opt:has-text('Start building agents')");     // D ...
  await V[2].waitForTimeout(300);
  await V[2].click("button.opt:has-text('UiPath Cartographer')");       // ... re-vote to B: latest wins
  // Wait for the polls to settle: the re-vote replaces D with B (latest add wins).
  let counts = [];
  for (let t = 0; t < 20; t++) {
    counts = await P.locator(".opt .cnt").allTextContents();
    if (counts.join(",") === "1,2,0,0") break;
    await P.waitForTimeout(250);
  }
  check(counts.join(",") === "1,2,0,0", `counts A–D settle at 1,2,0,0, re-vote counted once (got ${counts.join(",")})`);
  check(await P.locator("text=3 votes").isVisible(), "presenter shows 3 votes");
  await snap(P, "04-presenter-vote");

  // reveal
  await P.keyboard.press("ArrowRight");
  await P.waitForSelector("text=Best fit: UiPath Cartographer");
  check(await P.locator(".verdict.y").isVisible(), "room verdict: got it");
  await V[0].waitForSelector("text=Nailed it", { timeout: 5000 }).then(() => check(true, "phone 1 sees it was right"), () => check(false, "phone 1 sees it was right"));
  await V[1].waitForSelector("text=You picked A", { timeout: 5000 }).then(() => check(true, "phone 2 sees its wrong pick"), () => check(false, "phone 2 sees its wrong pick"));
  await snap(P, "05-presenter-reveal");
  await snap(V[0], "06-phone-reveal");

  // Late vote after close is ignored by the tally: phone 2 can't vote any more (buttons gone).
  check(await V[1].locator("button.opt").count() === 0, "phones can't vote after the reveal");

  // demo slot, then jump to the map and the leaderboard
  await P.keyboard.press("ArrowRight");
  await P.waitForSelector(".demo-overlay");
  await P.waitForTimeout(800);
  await snap(P, "07-presenter-demo");
  await P.click("button.pill:has-text('Your map')");
  await P.waitForSelector("text=setup");
  await P.waitForTimeout(2500); // let the screen and map pieces finish fading in
  await snap(P, "08-presenter-map");
  await P.keyboard.press("ArrowRight");
  await P.waitForSelector(".podium", { timeout: 5000 });
  const podium = await P.locator(".pnick").allTextContents();
  check(podium.some((t) => t.includes("🥇 Ledger Legend")), `leaderboard: Ledger Legend first (got ${podium.join(" | ")})`);
  await P.waitForTimeout(2500); // podium animation
  await snap(P, "09-presenter-leaders");
  await V[0].waitForSelector(".rank", { timeout: 6000 });
  check((await V[0].locator(".rank").textContent()) === "#1", "phone 1 shows rank #1");
  await snap(V[0], "10-phone-finale");

  // reset: X twice → phones start fresh and rejoin
  await P.keyboard.press("x"); await P.keyboard.press("x");
  await P.waitForSelector("text=Session reset", { timeout: 3000 });
  await V[0].waitForSelector("text=That's a wrap", { timeout: 6000 }).then(() => check(true, "phones reset after X X"), () => check(false, "phones reset after X X"));
  // Worst case: the phone's idle state poll (5 s) to rejoin, then the presenter's player poll (5 s).
  await P.waitForSelector("text=👥 3", { timeout: 15000 }).then(() => check(true, "phones rejoined the new epoch"), () => check(false, "phones rejoined the new epoch"));

  // close screen
  await P.keyboard.press("ArrowRight");
  await P.waitForSelector("text=Get the cheat sheet");
  await snap(P, "11-presenter-close");
} catch (e) {
  failures++; console.error("✗ e2e error:", e.message);
} finally {
  await browser.close();
  await Promise.all(servers.map((s) => s.close()));
}
console.log(failures ? `\n${failures} check(s) failed` : "\nAll e2e checks passed");
process.exit(failures ? 1 : 0);
