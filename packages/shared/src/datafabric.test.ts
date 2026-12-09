import { describe, expect, it } from "vitest";
import { fld, serverTime } from "./datafabric";

// Shapes observed on staging (Dec 2026): custom fields come back PascalCase, system fields
// are CreateTime / UpdateTime.
const record = { Id: "644207BB", SessionId: "amer-spike", Epoch: 1, StateJson: "{}", CreateTime: "2026-12-08T12:13:09.8450245+00:00", UpdateTime: "2026-12-08T12:13:10.0000000+00:00" };

describe("Data Fabric record shapes", () => {
  it("reads custom fields in either casing", () => {
    expect(fld(record, "sessionId")).toBe("amer-spike");
    expect(fld(record, "epoch")).toBe(1);
    expect(fld({ sessionId: "camel" }, "sessionId")).toBe("camel");
    expect(fld(record, "missing")).toBeUndefined();
  });
  it("reads the server create and update times", () => {
    expect(serverTime(record)).toBe(Date.parse("2026-12-08T12:13:09.845Z"));
    expect(serverTime(record, "update")).toBe(Date.parse("2026-12-08T12:13:10Z"));
    expect(Number.isNaN(serverTime({}))).toBe(true);
  });
});
