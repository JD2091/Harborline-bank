// Renders the cheat sheet: the template (apps/cheatsheet/cheatsheet.html) filled with the
// session data from packages/content/src/story.ts, as ONE standalone HTML string.
// Used by the presenter build (emitted as cheatsheet.html next to the presenter) and by the
// presenter's dev server (served at /cheatsheet.html). See apps/presenter/vite.config.ts.
// Uses Node's built-in TypeScript type stripping (Node 22.6+/24), like check-no-leak.mjs.
import { readFileSync } from "node:fs";

const TEMPLATE = new URL("../apps/cheatsheet/cheatsheet.html", import.meta.url);
const STORY = new URL("../packages/content/src/story.ts", import.meta.url).href;
const MARK = /\/\*STORY\*\/[\s\S]*?\/\*END\*\//;

export async function renderCheatsheet() {
  // Cache-bust so the dev server picks up story edits without a restart.
  const { story } = await import(`${STORY}?t=${Date.now()}`);

  // Only what the page shows. The scene infographics, wrong options and demos stay out.
  const data = {
    event: story.event,
    company: { name: story.company.name, disclaimer: story.company.disclaimer },
    layers: story.layers,
    lens: story.lens,
    rounds: story.rounds.map((r) => ({
      stage: r.stage, title: r.title, who: r.who, quote: r.quote, question: r.question,
      best: { l: r.options[r.correct].l, s: r.options[r.correct].s },
      why: r.why, twist: r.twist,
      pieces: r.pieces.map(({ n, s, L, tw }) => ({ n, s, L, tw: !!tw }))
    }))
  };

  const template = readFileSync(TEMPLATE, "utf8");
  if (!MARK.test(template)) throw new Error("apps/cheatsheet/cheatsheet.html has no /*STORY*/…/*END*/ placeholder.");

  // Escape "</" so story text can never close the <script> tag, and the two Unicode
  // line separators, which JSON allows but older JS string literals don't.
  const BACKSLASH = String.fromCharCode(92);
  const LINE_SEPS = new RegExp("[" + String.fromCharCode(0x2028, 0x2029) + "]", "g");
  const json = JSON.stringify(data)
    .split("</").join("<" + BACKSLASH + "/")
    .replace(LINE_SEPS, (c) => BACKSLASH + "u" + c.charCodeAt(0).toString(16));
  return { html: template.replace(MARK, () => json), rounds: data.rounds.length };
}
