import { describe, expect, it } from "vitest";
import { computeTargetDimensions } from "./image-processing";

describe("computeTargetDimensions", () => {
  it("leaves small images untouched", () => {
    expect(computeTargetDimensions(800, 600)).toEqual({ width: 800, height: 600 });
  });

  it("scales landscape photos to the max edge", () => {
    const { width, height } = computeTargetDimensions(4000, 3000);
    expect(width).toBe(1600);
    expect(height).toBe(1200);
  });

  it("scales portrait photos to the max edge", () => {
    const { width, height } = computeTargetDimensions(3000, 4000);
    expect(width).toBe(1200);
    expect(height).toBe(1600);
  });

  it("handles near-square images", () => {
    const { width, height } = computeTargetDimensions(4032, 4024);
    expect(Math.max(width, height)).toBe(1600);
    expect(Math.min(width, height)).toBeGreaterThanOrEqual(1596);
  });

  it("rejects zero / non-finite dimensions", () => {
    expect(computeTargetDimensions(0, 100)).toEqual({ width: 0, height: 0 });
    expect(computeTargetDimensions(100, Number.NaN)).toEqual({ width: 0, height: 0 });
    expect(computeTargetDimensions(Number.POSITIVE_INFINITY, 100)).toEqual({
      width: 0,
      height: 0,
    });
  });

  it("never scales below 1px", () => {
    const { width, height } = computeTargetDimensions(100000, 1, 1600);
    expect(width).toBe(1600);
    expect(height).toBe(1);
  });

  it("respects a custom max edge", () => {
    const { width, height } = computeTargetDimensions(2000, 1000, 800);
    expect(width).toBe(800);
    expect(height).toBe(400);
  });
});
