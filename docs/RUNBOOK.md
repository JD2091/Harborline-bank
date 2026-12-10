# Event-day runbook (virtual, Zoom/Teams)

## Any time
- To show someone how it works without a live session, send them `<presenter URL>/?demo`. It runs with a simulated audience in their browser, needs no sign-in, and never touches the live session data. The cheat sheet link is different: it contains every answer, so keep it until the close.

## The day before
- [ ] Deploy the presenter and vote apps from the frozen commit (Solution). Do a dress rehearsal with 3+ colleagues on phone and desktop, and at least one on mobile data.
- [ ] Prepare a **native Zoom/Teams poll** for each round (A–D) as the manual fallback.
- [ ] Shorten the vote link if needed; test the QR from the screen-share.

## 30 minutes before
1. Open the presenter, sign in with UiPath SSO, and check the badge shows **● LIVE**.
2. Press **X twice** to clear rehearsal data (new epoch).
3. Share the presenter **window** (not the whole screen) and leave it on the title slide.
4. Paste the vote link in the chat, using **Copy link for chat** on the title slide. Re-post it every few minutes as people arrive.

## During the session
- **→** moves on. The vote closes the moment you press **→** on a vote step. Votes still in flight (±3 s) are counted, so the room verdict can change in the first second after the reveal.
- Stream delay is 2–5 s. The 45 s timer allows for it. Click the timer (or press **R**) to restart it.
- **Badge turns ⚠ DEGRADED:** votes may lag. Wait a few seconds, then if needed press **L** (manual), run the matching Zoom/Teams poll, type the counts into each option, and continue.
- **OFFLINE · MANUAL:** same as above for the rest of the session. The story, reveals and map still work.

## At the close
- Share the **cheat sheet** link from the close slide now, not earlier: it contains every answer. It is already live at `<presenter URL>/cheatsheet.html` and needs no sign-in.
- Read out the top 3 from the **leaderboard** slide.

## After the event
- Export the results if needed, then press **Shift+P** on the next session (or after an **X X** reset) to delete the old data. Make sure nothing is retained past the agreed period (30 days proposed).
