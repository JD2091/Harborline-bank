import { describe, expect, it } from "vitest";
import { buildScreens, next, phaseAt, prev, revealedRounds, ROUND0, toPublicPhase, type Cursor, type Nav } from "./engine";
import { cleanNick, displayNick, isBlockedNick, nickError } from "./nick";

const nav: Nav = { screens: buildScreens(2), hasDemo: (i) => i === 0 };

describe("navigation", () => {
  it("walks title → org → lens → round phases → map → leaders → close and back", () => {
    let c: Cursor = { s: 0, p: 0 };
    const seen: string[] = [];
    for (let k = 0; k < 30; k++) {
      const sc = nav.screens[c.s];
      seen.push(sc.t === "round" ? `r${sc.i}:${phaseAt(nav, c)}` : sc.t);
      const nx = next(nav, c);
      if (nx === c) break;
      c = nx;
    }
    expect(seen).toEqual([
      "title", "org", "lens",
      "r0:scene", "r0:vote", "r0:reveal", "r0:demo", "r0:twist", "r0:twistAns",
      "r1:scene", "r1:vote", "r1:reveal", "r1:twist", "r1:twistAns",
      "map", "leaders", "close"
    ]);
    // prev from the map lands on the last phase of the last round
    expect(prev(nav, { s: ROUND0 + 2, p: 0 })).toEqual({ s: ROUND0 + 1, p: 4 });
    expect(prev(nav, { s: 0, p: 0 })).toEqual({ s: 0, p: 0 });
  });

  it("maps presenter phases to phone phases", () => {
    expect(toPublicPhase("demo")).toBe("reveal");
    expect(toPublicPhase("twistAns")).toBe("twist");
    expect(toPublicPhase("vote")).toBe("vote");
  });

  it("counts a round as revealed from its reveal phase on", () => {
    expect(revealedRounds({ s: ROUND0, p: 1 }, 2)).toEqual([]);
    expect(revealedRounds({ s: ROUND0, p: 2 }, 2)).toEqual([0]);
    expect(revealedRounds({ s: ROUND0 + 2, p: 0 }, 2)).toEqual([0, 1]);
  });
});

describe("nicknames", () => {
  it("cleans markup and length", () => {
    expect(cleanNick("  <b>Turbo</b>   Teller  ")).toBe("bTurbo/b Teller");
    expect(cleanNick("x".repeat(40))).toHaveLength(20);
  });
  it("blocks obvious abuse including leetspeak and spacing", () => {
    for (const n of ["sh1t", "F.U.C.K", "big ass", "Hitler fan"]) expect(isBlockedNick(n)).toBe(true);
  });
  it("does not block innocent names", () => {
    for (const n of ["Document Dan", "Analyst Amy", "Grape Ape", "Peacock", "Scunthorpe", "Classic Teller", "Dickens"]) expect(isBlockedNick(n)).toBe(false);
  });
  it("gives join errors and a safe display name", () => {
    expect(nickError("a")).toMatch(/2 characters/);
    expect(nickError("sh1t")).toMatch(/different/);
    expect(nickError("Ledger Legend")).toBeNull();
    expect(displayNick("sh1t", "abcdefgh1234")).toBe("Guest 1234");
  });
});
