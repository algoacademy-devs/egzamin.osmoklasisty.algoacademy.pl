import { describe, it, expect, vi, beforeEach } from "vitest";
import type { AttemptSource, StoredAttempt } from "./attempts";
import { backfillSource, ATTEMPTS_STORAGE_KEY } from "./attempts";

// ---------------------------------------------------------------------------
// localStorage mock — vitest.config.ts has no jsdom/happy-dom environment,
// so we wire up a manual mock via Object.defineProperty on globalThis.
// ---------------------------------------------------------------------------

type LegacyAttempt = Omit<StoredAttempt, "source"> & { source?: AttemptSource };

const lsMock = new Map<string, string>();
const setItemSpy = vi.fn((k: string, v: string) => lsMock.set(k, v));

function setupWindow() {
  Object.defineProperty(globalThis, "window", {
    value: {
      localStorage: {
        getItem: (k: string) => lsMock.get(k) ?? null,
        setItem: setItemSpy,
        removeItem: (k: string) => lsMock.delete(k),
      },
      dispatchEvent: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    },
    writable: true,
    configurable: true,
  });
}

beforeEach(() => {
  lsMock.clear();
  setItemSpy.mockClear();
  setupWindow();
  // Reset module-level _cache between tests by re-importing with cache cleared.
  // We achieve this by reloading the module via vi.resetModules() + dynamic import.
});

// ---------------------------------------------------------------------------
// backfillSource — unit tests (no I/O, pure function)
// ---------------------------------------------------------------------------

function makeLegacy(
  overrides: Partial<LegacyAttempt> & { source?: AttemptSource } = {},
): LegacyAttempt {
  return {
    id: "test-id",
    taskId: "task-1",
    taskNumber: "1",
    taskTitle: "Test",
    sourceYear: 2025,
    sourceLevel: "PP",
    fileName: "photo.jpg",
    fileSize: 12345,
    createdAt: "2026-01-01T00:00:00Z",
    result: null,
    ...overrides,
  };
}

describe("backfillSource", () => {
  it("returns empty array for empty input", () => {
    expect(backfillSource([])).toEqual([]);
  });

  it("does not mutate (returns same reference) when all entries already have source", () => {
    const attempts: StoredAttempt[] = [
      { ...makeLegacy({ source: "ai" }) } as StoredAttempt,
      { ...makeLegacy({ source: "self" }) } as StoredAttempt,
      { ...makeLegacy({ source: "instant" }) } as StoredAttempt,
    ];
    const result = backfillSource(attempts);
    // Should return the exact same array reference — no-op
    expect(result).toBe(attempts);
  });

  it("assigns source='instant' for legacy attempt with fileName==='' and fileSize===0", () => {
    const attempt = makeLegacy({ fileName: "", fileSize: 0 });
    const [filled] = backfillSource([attempt]);
    expect(filled!.source).toBe("instant");
  });

  it("assigns source='ai' for legacy attempt with a real fileName and fileSize", () => {
    const attempt = makeLegacy({ fileName: "photo.jpg", fileSize: 12345 });
    const [filled] = backfillSource([attempt]);
    expect(filled!.source).toBe("ai");
  });

  it("assigns source='ai' for legacy attempt with fileName==='' but fileSize>0", () => {
    const attempt = makeLegacy({ fileName: "", fileSize: 999 });
    const [filled] = backfillSource([attempt]);
    expect(filled!.source).toBe("ai");
  });

  it("assigns source='ai' for legacy attempt with fileName set but fileSize===0", () => {
    const attempt = makeLegacy({ fileName: "doc.jpg", fileSize: 0 });
    const [filled] = backfillSource([attempt]);
    expect(filled!.source).toBe("ai");
  });

  it("leaves already-tagged entries unchanged while filling missing ones", () => {
    const input: LegacyAttempt[] = [
      makeLegacy({ id: "a", fileName: "p.jpg", fileSize: 100 }),         // legacy → ai
      { ...makeLegacy({ id: "b", source: "self" }) },                    // already tagged
      makeLegacy({ id: "c", fileName: "", fileSize: 0 }),                 // legacy → instant
      { ...makeLegacy({ id: "d", source: "instant" }) },                 // already tagged
    ];
    const result = backfillSource(input);
    expect(result).toHaveLength(4);
    expect(result[0]!.source).toBe("ai");
    expect(result[1]!.source).toBe("self");
    expect(result[2]!.source).toBe("instant");
    expect(result[3]!.source).toBe("instant");
  });

  it("returns a NEW array reference when at least one entry was backfilled", () => {
    const input: LegacyAttempt[] = [makeLegacy()];
    const result = backfillSource(input);
    expect(result).not.toBe(input);
  });
});

// ---------------------------------------------------------------------------
// loadAttempts() integration tests — mock localStorage via module reset
// ---------------------------------------------------------------------------

describe("loadAttempts() integration", () => {
  // Each test resets the module to clear the _cache singleton.
  beforeEach(() => {
    vi.resetModules();
  });

  async function freshLoadAttempts() {
    const mod = await import("./attempts");
    return mod.loadAttempts;
  }

  it("backfills legacy attempts on first load and returns correct sources", async () => {
    const legacy: LegacyAttempt[] = [
      makeLegacy({ id: "1", fileName: "photo.jpg", fileSize: 500 }),  // → ai
      makeLegacy({ id: "2", fileName: "", fileSize: 0 }),              // → instant
    ];
    lsMock.set(ATTEMPTS_STORAGE_KEY, JSON.stringify(legacy));

    const loadAttempts = await freshLoadAttempts();
    const result = loadAttempts();

    expect(result).toHaveLength(2);
    expect(result[0]!.source).toBe("ai");
    expect(result[1]!.source).toBe("instant");
  });

  it("persists backfilled array back to localStorage after migration", async () => {
    const legacy: LegacyAttempt[] = [makeLegacy({ id: "1", fileName: "x.jpg", fileSize: 100 })];
    lsMock.set(ATTEMPTS_STORAGE_KEY, JSON.stringify(legacy));

    const loadAttempts = await freshLoadAttempts();
    loadAttempts();

    // setItem should have been called with the backfilled array
    expect(setItemSpy).toHaveBeenCalledWith(
      ATTEMPTS_STORAGE_KEY,
      expect.stringContaining('"source":"ai"'),
    );

    // Re-parse what was written and confirm source is there
    const written = setItemSpy.mock.calls.find(([k]) => k === ATTEMPTS_STORAGE_KEY);
    expect(written).toBeDefined();
    const parsed = JSON.parse(written![1] as string) as StoredAttempt[];
    expect(parsed[0]!.source).toBe("ai");
  });

  it("does NOT re-write localStorage on second call when all attempts already have source", async () => {
    // First seed with already-tagged data (simulating post-migration state)
    const tagged: StoredAttempt[] = [
      { ...makeLegacy({ id: "1" }), source: "ai" } as StoredAttempt,
    ];
    lsMock.set(ATTEMPTS_STORAGE_KEY, JSON.stringify(tagged));

    const loadAttempts = await freshLoadAttempts();

    setItemSpy.mockClear(); // clear any calls from setup
    loadAttempts(); // first call — no migration needed
    expect(setItemSpy).not.toHaveBeenCalled();

    loadAttempts(); // second call — hits cache, no LS access at all
    expect(setItemSpy).not.toHaveBeenCalled();
  });

  it("migration runs only once — second load after backfill uses cache not LS", async () => {
    const legacy: LegacyAttempt[] = [makeLegacy({ id: "1", fileName: "p.jpg", fileSize: 10 })];
    lsMock.set(ATTEMPTS_STORAGE_KEY, JSON.stringify(legacy));

    const loadAttempts = await freshLoadAttempts();

    loadAttempts(); // first call — triggers backfill + setItem
    const callCountAfterFirst = setItemSpy.mock.calls.length;
    expect(callCountAfterFirst).toBeGreaterThan(0);

    loadAttempts(); // second call — should hit _cache, NOT re-write LS
    expect(setItemSpy.mock.calls.length).toBe(callCountAfterFirst);
  });

  it("returns empty array and does not write LS when storage is empty", async () => {
    // lsMock is already empty
    const loadAttempts = await freshLoadAttempts();
    const result = loadAttempts();

    expect(result).toEqual([]);
    expect(setItemSpy).not.toHaveBeenCalled();
  });

  it("returns empty array and does not write LS when stored value is invalid JSON", async () => {
    lsMock.set(ATTEMPTS_STORAGE_KEY, "not-valid-json{{{");

    const loadAttempts = await freshLoadAttempts();
    const result = loadAttempts();

    expect(result).toEqual([]);
    expect(setItemSpy).not.toHaveBeenCalled();
  });
});
