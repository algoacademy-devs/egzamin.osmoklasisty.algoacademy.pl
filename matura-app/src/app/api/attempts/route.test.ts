import { describe, it, expect } from "vitest";
import {
  validateSelfGradePayload,
  type SelfGradeValidationResult,
} from "./validation";

// ---------------------------------------------------------------------------
// validateSelfGradePayload — unit tests for the pure validation helper.
// Route integration tests (POST handler) would require mocking Next.js Request,
// DB, and getUser — too heavy for this task. The validation logic is fully
// covered here; the route handler is a thin shell that delegates to this helper.
// ---------------------------------------------------------------------------

describe("validateSelfGradePayload", () => {
  // --- note length ---

  it("rejects missing note (empty string)", () => {
    const result: SelfGradeValidationResult = validateSelfGradePayload({
      note: "",
      pointsAwarded: 2,
      maxPoints: 4,
    });
    expect(result).toEqual({ ok: false, code: "NOTE_TOO_SHORT" });
  });

  it("rejects note with length 19 (one below minimum)", () => {
    const result = validateSelfGradePayload({
      note: "a".repeat(19),
      pointsAwarded: 2,
      maxPoints: 4,
    });
    expect(result).toEqual({ ok: false, code: "NOTE_TOO_SHORT" });
  });

  it("accepts note with length exactly 20 (minimum boundary)", () => {
    const result = validateSelfGradePayload({
      note: "a".repeat(20),
      pointsAwarded: 2,
      maxPoints: 4,
    });
    expect(result).toEqual({ ok: true });
  });

  it("accepts note with length 2000 (maximum boundary)", () => {
    const result = validateSelfGradePayload({
      note: "a".repeat(2000),
      pointsAwarded: 2,
      maxPoints: 4,
    });
    expect(result).toEqual({ ok: true });
  });

  it("rejects note with length 2001 (one above maximum)", () => {
    const result = validateSelfGradePayload({
      note: "a".repeat(2001),
      pointsAwarded: 2,
      maxPoints: 4,
    });
    expect(result).toEqual({ ok: false, code: "NOTE_TOO_LONG" });
  });

  // --- points range ---

  it("rejects points_awarded > max_points", () => {
    const result = validateSelfGradePayload({
      note: "a".repeat(20),
      pointsAwarded: 5,
      maxPoints: 4,
    });
    expect(result).toEqual({ ok: false, code: "POINTS_OUT_OF_RANGE" });
  });

  it("rejects points_awarded < 0", () => {
    const result = validateSelfGradePayload({
      note: "a".repeat(20),
      pointsAwarded: -1,
      maxPoints: 4,
    });
    expect(result).toEqual({ ok: false, code: "POINTS_OUT_OF_RANGE" });
  });

  it("rejects non-integer points_awarded (float)", () => {
    const result = validateSelfGradePayload({
      note: "a".repeat(20),
      pointsAwarded: 1.5,
      maxPoints: 4,
    });
    expect(result).toEqual({ ok: false, code: "POINTS_OUT_OF_RANGE" });
  });

  it("accepts points_awarded = 0 (boundary — full zero score is valid)", () => {
    const result = validateSelfGradePayload({
      note: "a".repeat(20),
      pointsAwarded: 0,
      maxPoints: 4,
    });
    expect(result).toEqual({ ok: true });
  });

  it("accepts points_awarded = max_points (full score)", () => {
    const result = validateSelfGradePayload({
      note: "a".repeat(20),
      pointsAwarded: 4,
      maxPoints: 4,
    });
    expect(result).toEqual({ ok: true });
  });

  // --- note validation takes priority over points ---

  it("reports NOTE_TOO_SHORT before checking points range", () => {
    const result = validateSelfGradePayload({
      note: "short",
      pointsAwarded: 999,
      maxPoints: 4,
    });
    // Should fail on note, not on points
    expect(result).toEqual({ ok: false, code: "NOTE_TOO_SHORT" });
  });

  // --- server-authoritative override contract (documented expectation) ---
  // These tests assert the VALIDATION CONTRACT only — the override values
  // (provider='self', model='self', etc.) are applied in the route handler,
  // not here. They are tested via tsc type-check on the route.ts itself.

  it("accepts a valid self-grade with max_points=2 (common case)", () => {
    const result = validateSelfGradePayload({
      note: "Policzyłem pochodną i podstawiłem wartości, wynik zgadza się.",
      pointsAwarded: 2,
      maxPoints: 2,
    });
    expect(result).toEqual({ ok: true });
  });
});
