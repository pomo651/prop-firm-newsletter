import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const { validate } = await import("@/desk/ai-read");

describe("ai-read validate", () => {
  it("normalizes the pair and keeps planned from text", () => {
    expect(validate({ pair: "CME_MINI:MNQ1!", direction: "long", planned: true }, false)).toEqual({ pair: "MNQ", direction: "long", planned: true });
  });
  it("never trusts planned from a screenshot alone", () => {
    expect(validate({ pair: "EURUSD", direction: "short", planned: true }, true)?.planned).toBeNull();
  });
  it("rejects junk", () => {
    expect(validate({ pair: "?", direction: "long", planned: null }, false)).toBeNull();
    expect(validate({ pair: "NQ", direction: "up", planned: null }, false)).toBeNull();
    expect(validate(null, false)).toBeNull();
  });
});
