# Deployment (UiPath Solution)

Public coded apps can only be deployed through a **Solution**. Both apps and the three Data Fabric entities ship together in `solution/ProductFitLive/`. Tested on an Automation Cloud staging tenant in Dec 2026 with UiPath CLI 1.207.0. Production follows the same steps.

## What is in the Solution
| Project | Type | What it deploys |
|---|---|---|
| `PflEntities/` | Entity | `PflSession`, `PflVote`, `PflPlayer`, created **in the deployment folder** (folder-scoped, as public apps require) |
| `presenter/` | Coded app (AppV2) | `apps/presenter/dist`, user sign-in, routing name `harborline-presenter`. Also carries the cheat sheet as `cheatsheet.html` |
| `vote/` | Coded app (AppV2) | `apps/vote/dist`, **public**, routing name `harborline-voter`. `bindings_v2.json` declares the 3 entities in folder `.` |

The cheat sheet is not a separate app: the presenter build emits it as `cheatsheet.html` (rendered from the story by `tools/cheatsheet.mjs`), so it is served at `<presenter URL>/cheatsheet.html`. Coded app files are served **without sign-in** (sign-in happens inside the presenter app), so the cheat sheet, like the presenter's own code, can be opened by anyone who guesses the URL. This was accepted for the webinar (9 Dec 2026). Share the link only from the close slide.

Each app's `source/dist` is a copy of the app's build, made by `npm run solution:stage`; it is gitignored. The entity schemas live in `resources/solution_folder/entity/native/*.json`. Change them with `uip df entities update <Name> --local`, never by hand.

## One-time setup per tenant (admin)
1. **Vote external app**, confidential, with application scopes `OR.Execution DataFabric.Data.Read DataFabric.Data.Write`:
   `uip admin external-apps create "PFL AMER Vote" --app-scope "OR.Execution DataFabric.Data.Read DataFabric.Data.Write"`. Keep the secret out of the repo.
2. **Presenter external app**, non-confidential, with user scopes `DataFabric.Data.Read DataFabric.Data.Write`, and redirect `https://<org>[.<env>].uipath.host/harborline-presenter` (plus `/` variant):
   `uip admin external-apps create "PFL AMER Presenter" --non-confidential --user-scope "DataFabric.Data.Read DataFabric.Data.Write" --redirect-uri "<url>,<url>/"`. A sign-in coded app deployed through a Solution **requires** `externalClientId`.
3. **Folder roles** (least privilege):
   - `uip or roles create --name "PFL Public Voter" --type Folder`, then `roles update <key> --add-permissions "EntityRecords.View,EntityRecords.Create,EntitySchema.View"`
   - `uip or roles create --name "PFL Presenter" --type Folder`, then `--add-permissions "EntityRecords.View,EntityRecords.Create,EntityRecords.Edit,EntityRecords.Delete,EntitySchema.View"`

## Build and deploy
```bash
npm run build:staging        # presenter with apps/presenter/.env.staging (vote link), vote, cheat sheet, leak check
npm run solution:stage       # copies the vote and presenter builds into the Solution
cd solution/ProductFitLive
uip solution pack . ./output --version 1.0.N
uip solution publish ./output/ProductFitLive_1.0.N.zip --wait
```
For production, add an `.env.<mode>` with the production vote URL and a matching `build:<mode>` script.

**First install only:**
```bash
uip solution deploy config get ProductFitLive --package-version 1.0.N -d config.json   # gitignored: it holds the secret
uip solution deploy config set config.json vote routingName harborline-voter
uip solution deploy config set config.json vote runtimeAuthMode application
uip solution deploy config set config.json vote externalClientId <vote app id>
uip solution deploy config set config.json vote clientSecret "$APP_CLIENT_SECRET" --output-filter Property
uip solution deploy config set config.json presenter routingName harborline-presenter
uip solution deploy config set config.json presenter externalClientId <presenter app id>
uip solution deploy run -n ProductFitLive-spike --package-name ProductFitLive --package-version 1.0.N \
  --folder-name PflSpike --parent-folder-path ProductFitLive --config-file config.json
```
`deploy run` always creates a **new** folder (`ProductFitLive/PflSpike` on staging).

**After the first install, assign folder roles in that folder:**
- The presenter(s): `uip or users assign --user-key <key> --folder-key <deploy folder key> --role-keys <PFL Presenter key>`
- The vote external app: in the Orchestrator UI (Folders → the deploy folder → *Assign account/group/external app* → the vote app → **PFL Public Voter**). `uip or users import --type DirectoryExternalApplication` returned HTTP 500 on staging; try it again on the event tenant.

**Changing a routing name** (as when the URLs moved from `amer-*` to `harborline-*` in 1.0.12): check the name with `uip codedapp validate --path-name <name>`, run `uip solution deploy config set config.json <app> routingName <name>`, then `uip solution deploy upgrade <deployment key> --version 1.0.N --config-file config.json`. Also update `VITE_PFL_VOTE_URL` in `apps/presenter/.env.<mode>` and add the new presenter URL to the presenter external app's redirect URIs. The old URLs stop working.

**Every later version:**
`uip solution deploy upgrade <deployment key> --version 1.0.N`. This keeps the routing names, client ids and secret. Find the key with `uip solution deploy list`.

## URLs
`https://<org>[.<env>].uipath.host/<routingName>`. For example, `https://<org>.uipath.host/harborline-voter/`, `.../harborline-presenter/` and `.../harborline-presenter/cheatsheet.html`; on staging, add `.staging` after `<org>`.

## Checks against a deployment
```bash
node tools/e2e/public-smoke.mjs   https://<org>.uipath.host/harborline-voter/   # no sign-in, join, (vote)
node tools/e2e/public-privacy.mjs https://<org>.uipath.host/harborline-voter/   # visitors can't read others' votes/players
```

Note: dedicated environments stay on CLI 1.202.0 until their 24 September 2026 Apps release, because the newer CLI has breaking changes. Public coded apps are Automation Cloud only (not Dedicated, Public Sector or Automation Suite).
