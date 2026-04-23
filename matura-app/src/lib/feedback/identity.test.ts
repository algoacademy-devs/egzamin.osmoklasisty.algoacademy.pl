import { describe, expect, it } from "vitest";
import { getFriendlyHandle } from "./identity";

describe("getFriendlyHandle", () => {
  it("returns the same handle for the same sessionId", () => {
    const a = getFriendlyHandle("7f3a4d21-abcd-4efg-8hij-klmnopqrstuv");
    const b = getFriendlyHandle("7f3a4d21-abcd-4efg-8hij-klmnopqrstuv");
    expect(a).toBe(b);
  });

  it("matches the `<emoji> <4-hex>` shape", () => {
    const handle = getFriendlyHandle("any-session-id-goes-here");
    // Emoji can span multiple code points (🦄, 🐿️) so we test the tail
    // explicitly: a single space followed by exactly 4 hex chars at end.
    expect(handle).toMatch(/ [0-9a-f]{4}$/);
    expect(handle.length).toBeGreaterThan(5);
  });

  it("distributes distinct sessionIds across the emoji pool", () => {
    const sessionIds = Array.from({ length: 500 }, (_, i) => `session-${i}`);
    const emojis = new Set(
      sessionIds.map((sid) => getFriendlyHandle(sid).split(" ")[0]),
    );
    // 16 emoji in the pool; expect distribution to hit more than half of them
    // across 500 samples (would be ~16 in a perfect uniform hash).
    expect(emojis.size).toBeGreaterThanOrEqual(12);
  });

  it("rarely collides the full handle across realistic UUID-shaped ids", () => {
    const uuids = Array.from({ length: 200 }, () => crypto.randomUUID());
    const handles = new Set(uuids.map(getFriendlyHandle));
    // 16 × 65536 = ~1M slots → 200 uuids should collide almost never.
    expect(handles.size).toBeGreaterThanOrEqual(195);
  });

  it("has a deterministic fallback for empty sessionId", () => {
    expect(getFriendlyHandle("")).toBe("🐢 0000");
  });
});
