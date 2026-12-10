import { describe, expect, it } from "vitest";
import { makeAudience, pickChoice, seededRandom, simDeviceId, voteDelays } from "./simulate";
import { parseDemo, DEMO_AUDIENCE } from "./config";
import { KEYS } from "./types";

describe("makeAudience", () => {
  it("returns n voters with unique ids, unique nicknames and skills in range", () => {
    const a = makeAudience(200, seededRandom(1));
    expect(a).toHaveLength(200);
    expect(new Set(a.map((v) => v.deviceId)).size).toBe(200);
    expect(new Set(a.map((v) => v.nick)).size).toBe(200);
    for (const v of a) {
      expect(v.nick.length).toBeGreaterThanOrEqual(2);
      expect(v.skill).toBeGreaterThanOrEqual(0.3);
      expect(v.skill).toBeLessThanOrEqual(0.85);
    }
    expect(a[0].deviceId).toBe(simDeviceId(0));
  });

  it("is reproducible and prefix-stable for the same seed", () => {
    const small = makeAudience(30, seededRandom(42)), big = makeAudience(40, seededRandom(42));
    expect(big.slice(0, 30)).toEqual(small);
    expect(makeAudience(30, seededRandom(43))).not.toEqual(small);
  });
});

describe("pickChoice", () => {
  it("returns the correct choice when the draw is under the skill", () => {
    expect(pickChoice(0.6, "C", () => 0.1)).toBe("C");
  });

  it("returns a different valid choice when the draw is over the skill", () => {
    for (const r of [0.7, 0.0, 0.5, 0.999]) {
      let first = true;
      const c = pickChoice(0.6, "C", () => { const x = first ? 0.9 : r; first = false; return x; });
      expect(KEYS).toContain(c);
      expect(c).not.toBe("C");
    }
  });

  it("is right about as often as the skill says", () => {
    const rand = seededRandom(7);
    let right = 0;
    for (let i = 0; i < 1000; i++) if (pickChoice(0.6, "B", rand) === "B") right++;
    expect(right / 1000).toBeGreaterThan(0.55);
    expect(right / 1000).toBeLessThan(0.65);
  });
});

describe("voteDelays", () => {
  it("keeps every delay inside the first 60% of the window, and about 90% vote", () => {
    const d = voteDelays(1000, 45000, seededRandom(3));
    const votes = d.filter((x): x is number => x !== null);
    for (const ms of votes) { expect(ms).toBeGreaterThanOrEqual(0); expect(ms).toBeLessThanOrEqual(27000); }
    expect(votes.length / 1000).toBeGreaterThan(0.86);
    expect(votes.length / 1000).toBeLessThan(0.94);
  });
});

describe("parseDemo", () => {
  it("is off when the parameter is absent", () => {
    expect(parseDemo(null)).toBeUndefined();
    expect(parseDemo(undefined)).toBeUndefined();
  });
  it("uses the default size for ?demo and non-numbers", () => {
    expect(parseDemo("")).toEqual({ audience: DEMO_AUDIENCE.default });
    expect(parseDemo("yes")).toEqual({ audience: DEMO_AUDIENCE.default });
  });
  it("clamps ?demo=N", () => {
    expect(parseDemo("60")).toEqual({ audience: 60 });
    expect(parseDemo("1")).toEqual({ audience: DEMO_AUDIENCE.min });
    expect(parseDemo("5000")).toEqual({ audience: DEMO_AUDIENCE.max });
  });
});
