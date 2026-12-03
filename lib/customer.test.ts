import { describe, expect, it } from "vitest";
import { localToUtc, safeDestination } from "./customer";
describe("customer navigation", () => {
  it("accepts internal paths and rejects external or ambiguous destinations", () => {
    expect(safeDestination("/cart?review=1")).toBe("/cart?review=1");
    for (const path of [
      "//evil.invalid",
      "https://evil.invalid",
      "/\\evil.invalid",
      "/\nevil",
      null,
    ])
      expect(safeDestination(path)).toBe("/account");
  });
});
describe("business-local cake dates", () => {
  it("converts Karachi wall time independently of the browser timezone", () =>
    expect(localToUtc("2026-12-10T15:30", "Asia/Karachi")).toBe(
      "2026-12-10T10:30:00.000Z",
    ));
  it("rejects invalid dates and daylight saving gaps", () => {
    expect(() => localToUtc("invalid", "Asia/Karachi")).toThrow();
    expect(() => localToUtc("2026-03-08T02:30", "America/New_York")).toThrow(
      "does not exist",
    );
  });
  it("handles seasonal offsets", () => {
    expect(localToUtc("2026-07-10T15:30", "America/New_York")).toBe(
      "2026-07-10T19:30:00.000Z",
    );
  });
});
