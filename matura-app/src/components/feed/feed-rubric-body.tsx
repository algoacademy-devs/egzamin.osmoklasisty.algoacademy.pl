"use client";

import { MathText } from "@/components/math-text";

// Feed-flavored rubric renderer. Layout-only fork of the private RubricBody
// in src/components/solve/self-grade-form.tsx — the solve version stays
// the canonical implementation, this one is here so the feed can put the
// rubric in a scrollable middle section while chips+submit sit sticky at
// the bottom (per [HUMAN] 2026-04-29). Forbidden constraint kept us from
// extracting the original; the parsing logic is replicated 1:1.
export function FeedRubricBody({
  rubricText,
  selectedPoints,
}: {
  rubricText: string;
  selectedPoints: number | null;
}) {
  type Block =
    | { kind: "tier"; pts: number; text: string }
    | { kind: "albo" }
    | { kind: "alt"; text: string }
    | { kind: "etap"; text: string }
    | { kind: "para"; text: string };

  const blocks: Block[] = [];
  let buf: string[] = [];
  let bufKind: Block["kind"] | null = null;

  const flushBuf = () => {
    if (!buf.length || !bufKind) return;
    const text = buf.join(" ").trim();
    if (bufKind === "tier") {
      const m = text.match(/^(\d+)\s*pkt\s*[–\-]\s*(.*)$/);
      if (m?.[1]) {
        blocks.push({
          kind: "tier",
          pts: parseInt(m[1], 10),
          text: (m[2] ?? "").trim(),
        });
      }
    } else if (bufKind === "alt") {
      blocks.push({ kind: "alt", text: text.replace(/^[–\-]\s*/, "") });
    } else if (bufKind === "etap") {
      blocks.push({ kind: "etap", text });
    } else if (bufKind === "para") {
      blocks.push({ kind: "para", text });
    }
    buf = [];
    bufKind = null;
  };

  rubricText.split("\n").forEach((rawLine) => {
    const line = rawLine.trim();
    if (!line) {
      flushBuf();
      return;
    }
    if (/^ALBO$/i.test(line)) {
      flushBuf();
      blocks.push({ kind: "albo" });
      return;
    }
    const isTier = /^\d+\s*pkt\s*[–\-]/.test(line);
    const isAlt = /^[–\-]\s/.test(line);
    const isEtap =
      /^(Pierwszy|Drugi|Trzeci|Czwarty|Piąty|Szósty)\s+etap/i.test(line);
    if (isEtap) {
      flushBuf();
      bufKind = "etap";
      buf.push(line);
    } else if (isTier) {
      flushBuf();
      bufKind = "tier";
      buf.push(line);
    } else if (isAlt) {
      flushBuf();
      bufKind = "alt";
      buf.push(line);
    } else {
      if (!bufKind) bufKind = "para";
      buf.push(line);
    }
  });
  flushBuf();

  const hasEtap = blocks.some((b) => b.kind === "etap");
  let displayBlocks = blocks;
  if (!hasEtap) {
    type TierGroup = {
      tier: Extract<Block, { kind: "tier" }>;
      children: Block[];
    };
    const pre: Block[] = [];
    const groups: TierGroup[] = [];
    for (const b of blocks) {
      if (b.kind === "tier") {
        groups.push({ tier: b, children: [] });
      } else if (groups.length > 0) {
        groups[groups.length - 1]!.children.push(b);
      } else {
        pre.push(b);
      }
    }
    groups.sort((a, b) => a.tier.pts - b.tier.pts);
    displayBlocks = [...pre, ...groups.flatMap((g) => [g.tier, ...g.children])];
  }

  return (
    <>
      {displayBlocks.map((b, i) => {
        if (b.kind === "tier") {
          const isSelected =
            selectedPoints !== null &&
            (selectedPoints === 0
              ? b.pts === 0
              : b.pts > 0 && b.pts <= selectedPoints);
          return (
            <div
              key={i}
              className={
                "mt-3 " +
                (isSelected
                  ? "bg-emerald-50 dark:bg-[rgba(22,163,74,0.15)] -mx-2 px-2 py-1 rounded-sm"
                  : "")
              }
            >
              <span className="font-bold text-ink">{b.pts} pkt</span>
              {b.text && (
                <span className="text-ink-muted">
                  {" – "}
                  <MathText text={b.text} />
                </span>
              )}
            </div>
          );
        }
        if (b.kind === "etap") {
          return (
            <div
              key={i}
              className="font-bold text-ink mt-5 first:mt-0 mb-1 text-[13px]"
            >
              <MathText text={b.text} />
            </div>
          );
        }
        if (b.kind === "albo") {
          return (
            <div
              key={i}
              className="italic text-ink-subtle text-[11px] tracking-wide pl-3 mt-1"
            >
              ALBO
            </div>
          );
        }
        if (b.kind === "alt") {
          return (
            <div key={i} className="text-ink-muted pl-3">
              {"– "}
              <MathText text={b.text} />
            </div>
          );
        }
        return (
          <div key={i} className="text-ink-muted pl-3">
            <MathText text={b.text} />
          </div>
        );
      })}
    </>
  );
}

export default FeedRubricBody;
