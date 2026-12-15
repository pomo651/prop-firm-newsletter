import { describe, expect, it } from "vitest";
import { normalizePair, isValidPair, parseSpokenTrade, signedR, topicFor, MEETING_TOPICS, friendlyError, localDay, checkInNotice } from "@/desk/logic";

describe("normalizePair", () => {
  it("matches the database rule", () => {
    expect(normalizePair("CME_MINI:NQ1!")).toBe("NQ");
    expect(normalizePair(" eur-usd ")).toBe("EURUSD");
    expect(normalizePair("btc/usd")).toBe("BTC/USD");
    expect(isValidPair("NQ")).toBe(true);
    expect(isValidPair("N")).toBe(false);
    expect(isValidPair("ABCDEFGHIJKLM")).toBe(false);
  });
});

describe("parseSpokenTrade", () => {
  it("reads pair, direction and planned", () => {
    expect(parseSpokenTrade("Long NQ, planned")).toEqual({ pair: "NQ", direction: "long", planned: true });
    expect(parseSpokenTrade("short eurusd not planned")).toEqual({ pair: "EURUSD", direction: "short", planned: false });
    expect(parseSpokenTrade("做空 GC 计划外")).toEqual({ pair: "GC", direction: "short", planned: false });
  });
  it("never guesses planned", () => {
    expect(parseSpokenTrade("long ES").planned).toBe(false);
  });
});

describe("signedR", () => {
  it("shows a loss as negative", () => {
    expect(signedR("loss", 1)).toBe("−1R");
    expect(signedR("win", 2)).toBe("+2R");
    expect(signedR(null, null)).toBe("–");
  });
});

describe("topicFor", () => {
  it("is stable per day and rotates", () => {
    expect(topicFor("2026-11-11")).toBe(topicFor("2026-11-11"));
    expect(topicFor("2026-11-11")).not.toBe(topicFor("2026-11-12"));
    expect(MEETING_TOPICS).toContain(topicFor("1999-01-01"));
  });
});

describe("friendlyError / localDay", () => {
  it("maps codes and falls back", () => {
    expect(friendlyError({ message: "desk_taken" })).toContain("desk");
    expect(friendlyError({ message: "boom" })).toBe("Something went wrong. Try again.");
  });
  it("uses the trader's time zone", () => {
    const at = new Date("2026-11-12T03:00:00Z");
    expect(localDay("America/New_York", at)).toBe("2026-11-11");
    expect(localDay("Asia/Shanghai", at)).toBe("2026-11-12");
  });
});

describe("avatarFor", () => {
  it("keeps a chosen avatar and picks a stable one otherwise", async () => {
    const { avatarFor, AVATARS } = await import("@/desk/logic");
    expect(avatarFor("u1", "female-c")).toBe("female-c");
    expect(avatarFor("u1", "bogus")).toBe(avatarFor("u1", null));
    expect(AVATARS).toContain(avatarFor("00000000-0000-0000-0000-00000000d001", null));
  });
});

describe("checkInNotice", () => {
  const start = new Date("2026-11-12T22:00:00Z");
  const stopAfter = (h: number) => new Date(start.getTime() + h * 3_600_000 + 30 * 60_000);

  it("asks after 4 hours with the time work stops", () => {
    const n = checkInNotice("ask", start, stopAfter(4), "Asia/Tokyo");
    expect(n.title).toBe("Still at your desk?");
    expect(n.body).toContain("4 hours in");
    expect(n.body).toContain("Answer by 11:30 AM");
  });

  it("talks about rest, then family, as the day gets longer", () => {
    expect(checkInNotice("ask", start, stopAfter(6), "UTC").title).toBe("6 hours today");
    const late = checkInNotice("ask", start, stopAfter(8), "UTC");
    expect(late.title).toBe("That's a long day");
    expect(late.body).toContain("family");
  });

  it("works across midnight", () => {
    expect(checkInNotice("remind", start, stopAfter(4), "UTC").body).toContain("2:30 AM");
  });

  it("says whether a check is still owed after stopping", () => {
    expect(checkInNotice("stopped", start, stopAfter(4), "UTC", true).body).toContain("finish the day's check");
    expect(checkInNotice("stopped", start, stopAfter(4), "UTC", false).body).toContain("nothing to finish");
  });
});
