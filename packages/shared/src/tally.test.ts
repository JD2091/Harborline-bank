import { describe, expect, it } from "vitest";
import { acceptedVotes, countVotes, leaderboard, majority, type RoundWindow } from "./tally";
import type { PlayerRecord, VoteRecord } from "./types";

let n = 0;
const v = (p: Partial<VoteRecord>): VoteRecord => ({ id: "v" + ++n, sessionId: "s", epoch: 1, roundId: "r1", deviceId: "d1", nick: "Ann", choice: "A", serverTs: 10_000, ...p });
const w: RoundWindow = { openedAt: 10_000, closedAt: 55_000 };
const scope = { sessionId: "s", epoch: 1, roundId: "r1", window: w, graceMs: 1000 };

describe("acceptedVotes", () => {
  it("keeps only each device's latest vote (re-voting = latest add wins)", () => {
    const acc = acceptedVotes([v({ choice: "A", serverTs: 11_000 }), v({ choice: "C", serverTs: 12_000 }), v({ choice: "B", serverTs: 11_500 })], scope);
    expect(acc.size).toBe(1);
    expect(acc.get("d1")!.choice).toBe("C");
  });

  it("rejects votes outside the open window (beyond the grace)", () => {
    const acc = acceptedVotes([
      v({ deviceId: "early", serverTs: 8_000 }),
      v({ deviceId: "edge-early", serverTs: 9_500 }),
      v({ deviceId: "edge-late", serverTs: 55_900 }),
      v({ deviceId: "late", serverTs: 57_000 })
    ], scope);
    expect([...acc.keys()].sort()).toEqual(["edge-early", "edge-late"]);
  });

  it("accepts any time after opening while the round is still open", () => {
    expect(acceptedVotes([v({ serverTs: 999_999 })], { ...scope, window: { openedAt: 10_000 } }).size).toBe(1);
  });

  it("rejects bad choices, other rounds, other epochs and other sessions", () => {
    const acc = acceptedVotes([
      v({ deviceId: "a", choice: "E" }), v({ deviceId: "b", choice: "a" }), v({ deviceId: "c", roundId: "r2" }),
      v({ deviceId: "d", epoch: 0 }), v({ deviceId: "e", sessionId: "other" }), v({ deviceId: "" }), v({ deviceId: "ok" })
    ], scope);
    expect([...acc.keys()]).toEqual(["ok"]);
  });

  it("rejects everything when the round never opened", () => {
    expect(acceptedVotes([v({})], { ...scope, window: undefined }).size).toBe(0);
  });

  it("does not let a late vote replace a valid earlier one", () => {
    const acc = acceptedVotes([v({ choice: "B", serverTs: 20_000 }), v({ choice: "D", serverTs: 90_000 })], scope);
    expect(acc.get("d1")!.choice).toBe("B");
  });
});

describe("countVotes / majority", () => {
  it("counts and picks the leader, first in A–D order on a tie", () => {
    const acc = acceptedVotes([v({ deviceId: "1", choice: "B" }), v({ deviceId: "2", choice: "C" }), v({ deviceId: "3", choice: "B" })], scope);
    const c = countVotes(acc);
    expect(c).toEqual({ A: 0, B: 2, C: 1, D: 0 });
    expect(majority(c)).toBe("B");
    expect(majority({ A: 0, B: 1, C: 1, D: 0 })).toBe("B");
    expect(majority({ A: 0, B: 0, C: 0, D: 0 })).toBeNull();
  });
});

describe("leaderboard", () => {
  const players: PlayerRecord[] = [
    { id: "p1", sessionId: "s", epoch: 1, deviceId: "fast", nick: "Fast", serverTs: 1 },
    { id: "p2", sessionId: "s", epoch: 1, deviceId: "slow", nick: "Slow", serverTs: 1 },
    { id: "p3", sessionId: "s", epoch: 1, deviceId: "rude", nick: "sh1t head", serverTs: 1 },
    { id: "p4", sessionId: "s", epoch: 1, deviceId: "fast", nick: "Fast Renamed", serverTs: 5 }
  ];
  const windows = { r1: { openedAt: 10_000, closedAt: 60_000 }, r2: { openedAt: 100_000, restartedAt: 110_000, closedAt: 160_000 } };
  const rounds = [{ id: "r1", correct: "B" as const }, { id: "r2", correct: "D" as const }];
  const votes = [
    v({ deviceId: "fast", roundId: "r1", choice: "B", serverTs: 12_000 }),
    v({ deviceId: "slow", roundId: "r1", choice: "B", serverTs: 40_000 }),
    v({ deviceId: "fast", roundId: "r2", choice: "D", serverTs: 115_000 }),
    v({ deviceId: "slow", roundId: "r2", choice: "D", serverTs: 150_000 }),
    v({ deviceId: "rude", roundId: "r1", choice: "A", serverTs: 20_000 })
  ];

  it("scores 1 per correct revealed round, breaks ties by total time, uses the latest nickname", () => {
    const lb = leaderboard({ sessionId: "s", epoch: 1, votes, players, rounds, windows });
    expect(lb.map((p) => [p.nick, p.score, p.rank])).toEqual([["Fast Renamed", 2, 1], ["Slow", 2, 2], ["Guest rude", 0, 3]]);
    // r2 time is measured from the restart, not the first opening
    expect(lb[0].time).toBe(2_000 + 5_000);
  });

  it("ignores unrevealed rounds", () => {
    const lb = leaderboard({ sessionId: "s", epoch: 1, votes, players, rounds: rounds.slice(0, 1), windows });
    expect(lb.find((p) => p.id === "fast")!.score).toBe(1);
  });
});
