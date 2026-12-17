# Product Fit Live: Harborline Bank

A live, interactive product-fit session for UiPath virtual events. The presenter screen-shares a story from Zoom or Teams. Attendees open a link on their phone or in a browser tab, pick a nickname, and vote at each step on which UiPath product fits best. Votes are tallied live, a leaderboard runs across the session, and attendees get a take-home cheat sheet at the close.

Everything runs on **UiPath Coded Apps and Data Fabric**. There is no other backend, database or hosting service.

---

## The use case: Harborline Bank

**Harborline Bank** is a fictional US regional bank: retail, small business and mortgages across six states. It is growing through acquisitions and runs on three core systems that don't talk to each other.

| $38B | 1.4M | 34 days | 210 |
|---|---|---|---|
| in assets | retail customers | average mortgage time-to-close | branches across 6 states |

The brief comes from **Dana Whitfield, COO**: the board has given her 12 months to close mortgages in **7 days**, be ready for every regulatory exam, and go **AI-first**. She wants the right tools, not just the newest ones.

The audience helps her decide, one problem at a time:

| # | Stage | Who's asking | The problem |
|---|---|---|---|
| 1 | Map | Dana, COO | Four teams describe the mortgage process four different ways. Where do you start? |
| 2 | Desktop | Mark Ray, Senior Loan Officer | Every morning he stitches his pipeline together from the CRM, the loan system and his inbox, by hand. |
| 3 | Documents | Dana, COO | Underwriters spend the first two days of every loan re-typing numbers from a 90-page PDF packet. |
| 4 | Connect | Dana, COO | A rate lock changes in the loan system, but the CRM and the core still show the old one. |
| 5 | Build | Dana, COO | About 600 underwriting exceptions a month, each judged against credit policy and investor guidelines, and triage eats half the senior underwriters' time. |
| 6 | Orchestrate | Dana, COO | The pieces are faster now, but the 34-day mortgage journey still gets lost between teams. |
| 7 | Govern | Elena Park, Chief Risk Officer | Which model saw customer data? Can an agent grant credit on its own? Prove it to the examiners. |
| 8 | Test & Scale | Dana, COO | The last core upgrade broke 31 automations and stopped wire processing for a day. |

**How the session flows:** title → meet the bank → a five-question "lens" for choosing products → 8 rounds → a finale map of everything Harborline built → leaderboard → close.

**Each round:** the scene and the persona's quote → the question with four options (A–D) → a **45-second vote** → the reveal, with live results, the best fit and why → a demo clip → a **twist** question that takes the answer one step further.

The answers aren't listed here so this page doesn't spoil the game. Presenters can find them in the cheat sheet (see [Try it locally](#try-it-locally-no-uipath-tenant-needed)). The bank, its people and its numbers are fictional.

---

## What's in the repo

| App | Used by | Type |
|---|---|---|
| `apps/presenter` | The presenter, screen-shared | Coded app with **UiPath sign-in**. Reads and writes the session data |
| `apps/vote` | Attendees, on a phone or in a browser tab | **Public** coded app (preview): no sign-in. It can only add votes and nicknames and read the current state |
| Cheat sheet | Attendees, at the close | One HTML page built into the presenter at `<presenter URL>/cheatsheet.html`. It contains **every answer**, so share the link only at the close |

```
packages/content/   the Harborline story: rounds, options, answers, twists (story.ts)
packages/shared/    phase engine, trusted vote tally, leaderboard, nickname filter,
                    Data Fabric + offline mock backends, theme.css (brand colours), logo
apps/presenter/     React presenter. public/media/ holds the demo clips
apps/vote/          React vote app. It must never import @pfl/content (answers would leak)
apps/cheatsheet/    cheatsheet.html: the take-home page template, filled from the story at build time
tools/              cheat-sheet renderer, answer-leak check, Solution staging, e2e tests, load test
solution/           the UiPath Solution (2 coded apps + 3 Data Fabric entities) that you deploy
docs/               tenant admin request (ADMIN-SETUP.md) and event-day runbook (RUNBOOK.md)
```

---

## Watch the demo (no install, no sign-in)

Add `?demo` to the presenter URL to run the whole story with a **simulated audience**:

```
https://csamerhub.staging.uipath.host/harborline-presenter/?demo
```

- On the title slide, 30 simulated attendees join over about 12 seconds (any stragglers join when the first vote opens). The badge shows **▶ DEMO**.
- On each vote step, their votes arrive over the countdown. Most pick the best fit, but not all, so the reveal, room score, map and leaderboard work as in a live session.
- Press **→** to step through and **?** for the keys. `?demo=60` sets the audience size (5–200).
- **S** casts a burst of random votes from 40 simulated devices. These include the demo audience, so with the default 30 it re-casts their votes and adds 10 new voters.
- **X X** clears all votes and players, and the audience joins again. You stay on the current slide; press **Home** to go back to the title.
- Everything stays in your browser. No sign-in, nothing is sent to UiPath, and the live session is never touched.
- The QR code and vote link on the title slide are the real ones. They don't feed the demo; they're there so the screen looks the way it does on the day.

Anyone with the link can open it, so it's safe to share with colleagues at any time. Don't share the cheat sheet link the same way, because it contains every answer.

## Try it locally (no UiPath tenant needed)

Mock mode runs the whole session in one browser. Browser `localStorage` stands in for Data Fabric.

**You need** Node.js 22.18 or later on the 22 line, or Node 24 or later (24 recommended), and npm. Node 23 and 25 aren't supported by the test runner. The build tools load TypeScript files directly, which older 22.x releases can't do without a flag.

```bash
npm install
npm run mock:vote        # terminal 1: vote app on :5174, proxied to :5173/vote/
npm run mock:presenter   # terminal 2: presenter on :5173
```

1. Open **http://localhost:5173**: this is the presenter.
2. Open **http://localhost:5173/vote/?backend=mock** in a few more tabs of **the same browser**. Each tab acts as one attendee's phone.
3. Press **→** to step through the story. During a vote, press **S** to cast votes from 40 simulated devices.
4. Open **http://localhost:5173/cheatsheet.html** to see the take-home page with every answer.

**Presenter keys:** `→`/`Space`/`PageDown` next · `←`/`PageUp` back · `Home` title slide · `L` live ↔ manual · `1–4` +1 vote and `Shift+1–4` −1 vote (manual) · `0` clear the round's counts (manual) · `R` restart timer · `S` simulate (mock) · `X X` reset · `Shift+P` purge earlier sessions' data · `F` fullscreen · `?` help · `Esc` close help

You can also click the mode badge to switch live ↔ manual (or to sign in, when signed out), click the timer to restart it, and click a stage in the journey bar to jump to that round.

---

## Deploy to your own UiPath Automation Cloud org

Public coded apps can only be deployed through a **UiPath Solution**. `solution/ProductFitLive/` holds both apps and the three Data Fabric entities (`PflSession`, `PflVote`, `PflPlayer`), so one deploy creates everything. In the steps below, replace `<org>` and `<tenant>` with your own organization and tenant names.

### 1. Check that your tenant supports it
- **Automation Cloud.** Public coded apps aren't available on Dedicated, Public Sector or Automation Suite.
- **Public coded apps (preview)** enabled in the tenant.
- Permission to create **external applications**, **folder roles** and to deploy **Solutions**. If you aren't a tenant admin, send them [docs/ADMIN-SETUP.md](docs/ADMIN-SETUP.md): it lists exactly what to set up, the entity schemas and the expected load.
- A **parent folder** in Orchestrator for the deployment, such as `ProductFitLive`.
- **No organization IP restrictions** that would block attendees on home networks.

### 2. Install the UiPath CLI and sign in
Tested with CLI 1.207.0.
```bash
npm install -g @uipath/cli
uip tools install solution
uip tools install codedapp
uip tools install admin
uip tools install or
uip tools install df
uip login --organization <org> --tenant <tenant>
```

### 3. Choose the app URLs
1. Choose the two app URLs (routing names). This guide uses `harborline-voter` and `harborline-presenter`; you set them in the deploy config in step 6. Check that they're free in your org:
   ```bash
   uip codedapp validate --path-name harborline-voter
   uip codedapp validate --path-name harborline-presenter
   ```
2. Create **`apps/presenter/.env.production`** with the public vote URL, which the presenter shows as a link and a QR code:
   ```
   VITE_PFL_VOTE_URL=https://<org>.uipath.host/harborline-voter/
   ```
   `npm run build` picks this file up automatically. It holds a public URL only, never a secret, and git ignores it.

You don't need to edit either `uipath.json` to deploy. The build bakes their values into the page, but when UiPath serves a deployed app it replaces them with the deployment's own:
- org, tenant and base URL come from where you deploy
- the client id comes from `externalClientId` (step 6)
- the redirect URI comes from the routing name

Two things in the files do matter. The deploy reads `scope` and the `access` list from `apps/vote/public/uipath.json`, so keep those as they are. And the `orgName`, `tenantName`, `baseUrl`, `clientId` and `redirectUri` values are only used by `npm run dev:presenter` / `dev:vote` against a real tenant. For that, set the presenter's `clientId` to the presenter external app's client id, and add `http://localhost:5173/` to that external app's redirect URIs.

### 4. One-time tenant setup
**Two external applications** (Admin → External Applications, or the CLI):
```bash
# Vote app: confidential, application scopes. Copy its client id and secret; keep the secret out of the repo.
uip admin external-apps create "PFL Vote" --app-scope "OR.Execution DataFabric.Data.Read DataFabric.Data.Write"

# Presenter app: non-confidential, user scopes, redirects to the presenter URL. Copy its client id.
uip admin external-apps create "PFL Presenter" --non-confidential \
  --user-scope "DataFabric.Data.Read DataFabric.Data.Write" \
  --redirect-uri "https://<org>.uipath.host/harborline-presenter,https://<org>.uipath.host/harborline-presenter/"
```

**Two folder roles** (least privilege):
```bash
uip or roles create --name "PFL Public Voter" --type Folder
uip or roles update <voter role key> --add-permissions "EntityRecords.View,EntityRecords.Create,EntitySchema.View"

uip or roles create --name "PFL Presenter" --type Folder
uip or roles update <presenter role key> --add-permissions "EntityRecords.View,EntityRecords.Create,EntityRecords.Edit,EntityRecords.Delete,EntitySchema.View"
```

### 5. Build, pack and publish
```bash
npm run build                 # builds presenter (with the cheat sheet) and vote, then checks no answers leaked into the vote app
npm run solution:stage        # replaces solution/ProductFitLive/<app>/source/dist with apps/<app>/dist
cd solution/ProductFitLive
uip solution pack . ./output --version 1.0.0
uip solution publish ./output/ProductFitLive_1.0.0.zip --wait
```

### 6. First deployment
Create a deploy config, fill in the routing names, client ids and the vote app's secret, then deploy. `config.json` holds the secret, and git ignores it.
```bash
uip solution deploy config get ProductFitLive --package-version 1.0.0 -d config.json
uip solution deploy config set config.json vote routingName harborline-voter
uip solution deploy config set config.json vote runtimeAuthMode application
uip solution deploy config set config.json vote externalClientId <vote app client id>
uip solution deploy config set config.json vote clientSecret "$APP_CLIENT_SECRET" --output-filter Property
uip solution deploy config set config.json presenter routingName harborline-presenter
uip solution deploy config set config.json presenter externalClientId <presenter app client id>

uip solution deploy run -n ProductFitLive --package-name ProductFitLive --package-version 1.0.0 \
  --folder-name Harborline --parent-folder-path ProductFitLive --config-file config.json
```
`deploy run` creates a **new** folder (here `ProductFitLive/Harborline`) and creates the three Data Fabric entities inside it.

### 7. Give access in the new folder
- **Presenters:** assign the `PFL Presenter` role in the new folder to each presenter. Find the keys with `uip or users list`, `uip or folders list` and `uip or roles list`:
  ```bash
  uip or users assign --user-key <user key> --folder-key <new folder key> --role-keys <PFL Presenter role key>
  ```
- **Vote app:** in Orchestrator, open the new folder → **Assign account/group/external app** → choose the vote external app → role **PFL Public Voter**. Use the UI for this step: the CLI import of external apps returned HTTP 500 in testing.

### 8. Smoke-test
- Presenter: `https://<org>.uipath.host/harborline-presenter/`. Sign in and check that the badge shows **● LIVE**.
- Vote app: `https://<org>.uipath.host/harborline-voter/`. Open it on a phone over mobile data; it should not ask for sign-in.
- Cheat sheet: `https://<org>.uipath.host/harborline-presenter/cheatsheet.html`
- Automated checks (Playwright):
  ```bash
  node tools/e2e/public-smoke.mjs   https://<org>.uipath.host/harborline-voter/   # opens without sign-in, joins
  node tools/e2e/public-privacy.mjs https://<org>.uipath.host/harborline-voter/   # visitors can't read others' votes
  ```

### 9. Ship an update later
Rebuild and pack with a higher version, publish it, then upgrade the existing deployment. Routing names, client ids and the secret are kept.
```bash
npm run build && npm run solution:stage
cd solution/ProductFitLive
uip solution pack . ./output --version 1.0.1
uip solution publish ./output/ProductFitLive_1.0.1.zip --wait
uip solution deploy list                                   # find the deployment key
uip solution deploy upgrade <deployment key> --version 1.0.1
```

[solution/README.md](solution/README.md) has the full deployment reference, including how to rename the routes.

---

## Demo clips

The demo clips are committed as MP4s in `apps/presenter/public/media/`, one for each name below. The presenter plays `<name>.mp4`; if the file is missing, that round's demo step shows a "Recording pending" placeholder. A round with no demo name skips the demo step.

`cartographer` · `delegate_stitched` · `ixp` · `api_workflows_v4` · `agent_builder` · `maestro` · `aitl` · `testcloud`

To replace a clip, record it as a GIF and convert it to MP4 with ffmpeg, then commit the MP4. GIFs are large (about 10x the MP4), so git ignores them.
```bash
ffmpeg -i maestro.gif -movflags +faststart -pix_fmt yuv420p -vf "scale='min(1600,trunc(iw/2)*2)':-2,fps=15" -c:v libx264 -crf 28 maestro.mp4
```

---

## Running the live session

The full checklist is in [docs/RUNBOOK.md](docs/RUNBOOK.md). The essentials:
- Before going live, open the presenter, check the badge shows **● LIVE**, and press **X X** to clear rehearsal data.
- Use **Copy link for chat** on the title slide to paste the vote link into Zoom or Teams. Re-post it as people join.
- If the badge turns **⚠ DEGRADED**, press **L** for manual mode, run a native Zoom/Teams poll and type in the counts. The story carries on.
- Share the cheat sheet link only from the close slide.
- **Shift+P** deletes data from earlier sessions only, not the one in progress. To clear an event's data, press it at the next session or after an **X X** reset.

---

## Make it your own

- **The story:** everything is in [packages/content/src/story.ts](packages/content/src/story.ts): bank, personas, rounds, options, answers, twists and demo names. The presenter and the cheat sheet both read from it. Unit tests check its shape and that no letter is the right answer in more than a third of the rounds. A few fixed headings are written in the apps instead: the title slide, "Meet our company" and the leaderboard title in [apps/presenter/src/views.tsx](apps/presenter/src/views.tsx), and the vote app's welcome text in [apps/vote/src/App.tsx](apps/vote/src/App.tsx). The title slide says "Eight decisions", so update it if you change the number of rounds. The story's types are in [packages/shared/src/story.ts](packages/shared/src/story.ts), kept separate so the vote app can use them without the answers.
- **The cheat sheet layout:** [apps/cheatsheet/cheatsheet.html](apps/cheatsheet/cheatsheet.html). The round data is filled in from the story at build time.
- **Look and feel:** colours and type are in [packages/shared/src/theme.css](packages/shared/src/theme.css). The logo is [packages/shared/src/uipath-logo.svg](packages/shared/src/uipath-logo.svg).
- **Settings:** build-time `VITE_PFL_*` variables, set in a `.env.<mode>` file. Most are read in [packages/shared/src/config.ts](packages/shared/src/config.ts), where a `uipath.json` meta tag (marked "meta" below) is the fallback before the default. `?backend=mock` and `?session=<id>` in the page URL override the build settings. `?demo` always uses the mock backend and its own `demo` session.

| Variable | Meaning | Default |
|---|---|---|
| `VITE_PFL_VOTE_URL` | Public vote URL shown as a link and QR code on the presenter. **Set it for every deployed build**, or the QR code points at localhost | meta, then `http://localhost:5174/` |
| `VITE_PFL_SESSION_ID` | Session id | meta, then `amer-2027` |
| `VITE_PFL_BACKEND` | `datafabric` or `mock` | meta, then `datafabric` |
| `VITE_PFL_FOLDER_KEY` | Data Fabric folder. Leave it unset when deployed: the platform supplies it | meta |
| `VITE_PFL_CHEATSHEET_URL` | Cheat sheet link shown at the close | meta, then `cheatsheet.html` next to the presenter |
| `VITE_PFL_ENTITY_SESSION`, `_VOTE`, `_PLAYER` | Data Fabric entity names | `PflSession`, `PflVote`, `PflPlayer` |
| `VITE_PFL_POLL_STATE_VOTE_MS`, `_STATE_IDLE_MS`, `_VOTES_MS`, `_PLAYERS_MS` | Polling intervals | 2000, 5000, 1500, 5000 |
| `VITE_PFL_VOTE_SECS` | Vote countdown, presenter only ([setup.ts](apps/presenter/src/setup.ts)). 45 s allows for stream delay | 45 |
| `VITE_PFL_PRIVACY_URL`, `VITE_PFL_RETENTION_DAYS` | Vote app footer ([App.tsx](apps/vote/src/App.tsx)) | UiPath privacy policy, 30 |

---

## How it works

- **Session state** (`PflSession`, one record per session): the presenter writes what phones should show. The answer is only included after the reveal. Phones poll every 2 s during a vote and every 5 s otherwise, with jitter and backoff.
- **Votes and players** (`PflVote`, `PflPlayer`): phones only **add** records. A changed vote is a new record, and the latest one wins. The vote app's access mode stops a visitor from reading anyone else's votes or nicknames.
- **Trusted tally on the presenter:** a vote counts only if its session, epoch and round match, the choice is A–D, and its server timestamp falls inside the round's voting window (±3 s). See [packages/shared/src/tally.ts](packages/shared/src/tally.ts).
- **Leaderboard:** 1 point for each correct answer. Ties go to the lower total time to a correct answer. Nicknames are filtered again before they appear on screen.
- **Answers never reach phones early:** the vote app doesn't include the story, and `npm run build` fails if any answer text appears in the vote bundle.

## Checks

```bash
npm test           # unit tests: tally, leaderboard, navigation, nicknames, story checks, demo audience, Data Fabric field mapping
npm run typecheck
npm run build      # builds both apps, then fails if any answer text is in the public vote bundle
npm run e2e        # headless browser: presenter + 3 voters play a round in mock mode
npm run loadtest   # optional: simulated voters against a real tenant (see tools/loadtest/simulate.mjs)
```

`npm run e2e` starts its own servers on ports 5173 and 5174, so stop any `mock:*` servers first. It needs Playwright's browser, installed once with `npx playwright install chromium`.

Other scripts: `npm run dev:presenter` and `npm run dev:vote` run the apps against a real tenant instead of the mock. `npm run build:staging` builds with `apps/presenter/.env.staging` for the staging tenant.
