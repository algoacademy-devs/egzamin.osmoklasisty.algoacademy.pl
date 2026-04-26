import { describe, expect, it } from "vitest";
import type { Task } from "@/lib/types";
import {
  getInstantThreeDigitAcceptedAnswers,
  instantThreeDigitSummary,
} from "@/lib/instant-three-digit-answer";

/** Only `id` + `answer_key` are read; cast keeps the test minimal. */
function taskStub(id: string, answer_key: string): Task {
  return { id, answer_key } as Task;
}

describe("getInstantThreeDigitAcceptedAnswers", () => {
  it("returns null for unrelated tasks", () => {
    expect(
      getInstantThreeDigitAcceptedAnswers(taskStub("matura_pp_2025_01", "A")),
    ).toBeNull();
  });

  it("uses answer_key for PR 2022 zad. 5", () => {
    expect(
      getInstantThreeDigitAcceptedAnswers(taskStub("matura_pr_2022_05", "411")),
    ).toEqual(["411"]);
  });

  it("uses override for PR 2020 (blank key in JSON)", () => {
    expect(
      getInstantThreeDigitAcceptedAnswers(taskStub("matura_pr_2020_05", "")),
    ).toEqual(["955"]);
  });

  it("uses multi-answer override for PR 2019", () => {
    expect(
      getInstantThreeDigitAcceptedAnswers(taskStub("matura_pr_2019_05", "")),
    ).toEqual(["952", "523", "238", "380", "809", "095"]);
  });
});

describe("instantThreeDigitSummary", () => {
  it("shows the key when there is only one accepted answer", () => {
    expect(instantThreeDigitSummary(true, ["411"])).toContain("411");
    expect(instantThreeDigitSummary(false, ["411"])).toContain("411");
  });

  it("does not claim a single canonical key for multi-answer tasks", () => {
    const multi = ["952", "523"];
    expect(instantThreeDigitSummary(true, multi)).not.toMatch(/952/);
  });
});
