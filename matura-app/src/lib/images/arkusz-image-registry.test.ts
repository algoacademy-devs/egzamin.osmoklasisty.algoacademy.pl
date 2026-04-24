import { describe, expect, it } from "vitest";
import { parseArkuszStemFileName } from "./arkusz-image-registry";

describe("parseArkuszStemFileName", () => {
  it("parses dotted task numbers", () => {
    expect(parseArkuszStemFileName("2025_task12.1_page012.png")).toEqual({
      year: 2025,
      problemNr: "12.1",
    });
  });

  it("parses integer task numbers", () => {
    expect(parseArkuszStemFileName("2020_task13_page016.png")).toEqual({
      year: 2020,
      problemNr: "13",
    });
  });

  it("rejects non-stems", () => {
    expect(parseArkuszStemFileName("readme.txt")).toBeNull();
    expect(parseArkuszStemFileName("2020_task1.png")).toBeNull();
  });
});
