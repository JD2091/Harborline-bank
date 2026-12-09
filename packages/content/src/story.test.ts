import { describe, expect, it } from "vitest";
import { KEYS } from "@pfl/shared";
import { story } from "./story";

describe("story content", () => {
  it("has unique round ids, valid answers and complete options", () => {
    const ids = story.rounds.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const r of story.rounds) {
      expect(KEYS).toContain(r.correct);
      for (const k of KEYS) expect(r.options[k].l.length).toBeGreaterThan(0);
      for (const p of r.pieces) expect(p.L).toBeLessThan(story.layers.length);
    }
  });

  it("gives every round a scene infographic that never names an option", () => {
    for (const r of story.rounds) {
      const s = r.scene;
      expect(s, r.id).toBeDefined();
      expect(s!.stats.length).toBeGreaterThanOrEqual(1);
      expect(s!.stats.length).toBeLessThanOrEqual(4);
      if (s!.viz.kind === "pages") for (const g of s!.viz.groups) expect(g.n).toBeGreaterThan(0);
      // The scene (quote + infographic) is shown before the vote: it must not hint at an answer.
      const text = (JSON.stringify(s) + r.quote).toLowerCase();
      for (const k of KEYS) expect(text, `${r.id} mentions option ${k}`).not.toContain(r.options[k].l.toLowerCase());
    }
  });

  it("gives every round a pick and a plot-twist piece for the twist panel", () => {
    for (const r of story.rounds) {
      expect(r.pieces.filter((p) => !p.tw).length, r.id).toBeGreaterThanOrEqual(1);
      expect(r.pieces.filter((p) => p.tw).length, r.id).toBeGreaterThanOrEqual(1);
    }
  });

  it("never repeats an infographic type across rounds", () => {
    const kinds = story.rounds.map((r) => r.scene?.viz.kind);
    expect(new Set(kinds).size).toBe(kinds.length);
  });

  it("does not put most answers on one letter (Mumbai had 6 of 7 on B)", () => {
    const n: Record<string, number> = {};
    story.rounds.forEach((r) => (n[r.correct] = (n[r.correct] ?? 0) + 1));
    expect(Math.max(...Object.values(n))).toBeLessThanOrEqual(Math.ceil(story.rounds.length / 3));
  });
});
