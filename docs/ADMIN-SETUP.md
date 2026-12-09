# Tenant setup request: Product Fit Live (AMER virtual session)

**For:** the Automation Cloud organization/tenant administrator
**What it is:** two coded apps and three small Data Fabric entities for a live audience-voting session at an AMER community webinar (up to ~200 voters for about 60 minutes). Voters enter a nickname only; no personal data is collected.
**Status:** the full setup was tested end to end on an Automation Cloud staging tenant in Dec 2026. The exact commands are in [solution/README.md](../solution/README.md).

## What we need
1. **Automation Cloud** (public coded apps are not available on Dedicated, Public Sector or Automation Suite), with **public coded apps (preview)** usable in the tenant and permission for us to deploy **Solutions**. Public coded apps can only be deployed through a Solution.
2. **A parent folder**, e.g. `ProductFitLive`. Deploying the Solution creates its own subfolder, and the three entities are created inside it. You don't need to create the entities by hand.
3. **Two external applications:**
   - **Vote app**: confidential, with application scopes `OR.Execution`, `DataFabric.Data.Read` and `DataFabric.Data.Write`. Share the client secret with the presenter team privately.
   - **Presenter app**: non-confidential, with user scopes `DataFabric.Data.Read` and `DataFabric.Data.Write`, and redirect URI `https://<org>.uipath.host/harborline-presenter` (and the same with a trailing `/`).
4. **Two folder roles** (least privilege):
   - `PFL Public Voter`: `EntityRecords.View`, `EntityRecords.Create`, `EntitySchema.View`. Assign it to the vote external app in the deployment folder after the first deploy.
   - `PFL Presenter`: `EntityRecords.View/Create/Edit/Delete` and `EntitySchema.View`. Assign it to the 1–2 presenters in the deployment folder.
5. **Confirmation that no organization IP restrictions apply** to the public app. Voters join from home and office networks.
6. **Routing names** `harborline-voter` and `harborline-presenter` must be free in the organization. The vote URL is `https://<org>.uipath.host/harborline-voter`, which we paste into the webinar chat. The cheat sheet is served by the presenter at `https://<org>.uipath.host/harborline-presenter/cheatsheet.html`.

## Entities (created by the Solution)
Custom field names are camelCase. Data Fabric returns them PascalCase, and the apps handle both.

**PflSession**: one record per session, written by the presenter, read by voters
| Field | Type | Notes |
|---|---|---|
| sessionId | Text | e.g. `amer-2027` |
| epoch | Number (decimal) | increments on reset |
| seq | Number (decimal) | increments on every publish |
| stateJson | Multi-line text, **length limit 10,000** | The default limit of 200 is too small. 10,000 is the maximum for this type and holds the finale state for about 270 players. |

**PflVote**: added by voters, read by the presenter
| Field | Type |
|---|---|
| sessionId | Text |
| epoch | Number (decimal) |
| roundId | Text |
| deviceId | Text (12 chars, random per browser) |
| nick | Text (≤ 20) |
| choice | Text (A–D, validated by the presenter) |

**PflPlayer**: added by voters, read by the presenter
| Field | Type |
|---|---|
| sessionId | Text |
| epoch | Number (decimal) |
| deviceId | Text |
| nick | Text (≤ 20) |

**Access from the public app** (set in the app's `uipath.json`, enforced by the platform): `PflSession` is readable by everyone. `PflVote` and `PflPlayer` are mode **session**, so a visitor can only add records and never list other visitors' votes or nicknames. This was verified on staging.

## Expected load
- About 200 voters reading `PflSession` every 2 s during a vote (5 s otherwise), with jitter: roughly **40–100 reads/s at peak**.
- Votes: about 200 adds per round × 8 rounds, plus re-votes: **~2,500–3,500 adds** per session.
- Presenter: one query every 1.5 s during a vote and one update per slide change.

Please tell us about any Data Fabric or public-app rate limits that apply at this level. On staging, 200 simulated voters for 20 minutes (about 40 reads/s) ran with no failures and no throttling (`tools/loadtest/simulate.mjs`).

## Data and retention
- Stored: nickname, random device id, choices, timestamps. No names, emails or IP addresses are stored by the app.
- Retention: the presenter deletes session data after the event (`Shift+P` deletes older sessions). Proposed maximum: 30 days.
