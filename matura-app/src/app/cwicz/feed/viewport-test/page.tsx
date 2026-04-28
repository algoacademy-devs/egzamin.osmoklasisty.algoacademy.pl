"use client";

import { useEffect, useState } from "react";

// Quick visualizer for the three modern CSS viewport-height units, so we
// can pick which one /cwicz/feed should use on iOS (where the dynamic
// toolbar makes 100vh unreliable). Toggle between svh / dvh / lvh and
// scroll inside the box — observe how the bottom red bar behaves when
// the iOS Safari toolbar shows / hides.
//
// - svh = "small": always the smallest viewport (toolbar shown)
//                  → bottom bar never gets clipped, ~60px waste at top
// - dvh = "dynamic": shrinks/grows with the toolbar
//                  → uses every pixel, but layout reflows on every show/hide
// - lvh = "large": always the largest viewport (toolbar hidden)
//                  → bottom bar gets clipped under the toolbar in normal use

type Unit = "svh" | "dvh" | "lvh";

const UNIT_DESCRIPTIONS: Record<Unit, string> = {
  svh: "small — najmniejszy viewport (toolbar pokazany). Bezpieczny, statyczny.",
  dvh: "dynamic — zmienia się gdy toolbar znika/pokazuje się. Layout reflowuje.",
  lvh: "large — największy viewport (toolbar schowany). Bottom potrafi wpaść pod toolbar.",
};

export default function ViewportTestPage() {
  const [unit, setUnit] = useState<Unit>("svh");
  const [info, setInfo] = useState<{
    innerHeight: number;
    visualViewport: number | null;
    computed: number;
  } | null>(null);

  useEffect(() => {
    const update = () => {
      const probe = document.getElementById("viewport-probe");
      const computed = probe?.getBoundingClientRect().height ?? 0;
      setInfo({
        innerHeight: window.innerHeight,
        visualViewport: window.visualViewport?.height ?? null,
        computed,
      });
    };
    update();
    window.addEventListener("resize", update);
    window.visualViewport?.addEventListener("resize", update);
    return () => {
      window.removeEventListener("resize", update);
      window.visualViewport?.removeEventListener("resize", update);
    };
  }, [unit]);

  const heightClass =
    unit === "svh" ? "h-[100svh]" : unit === "dvh" ? "h-[100dvh]" : "h-[100lvh]";

  return (
    <div className="fixed inset-x-0 top-0 z-50 flex h-[100dvh] flex-col bg-ground">
      {/* Top toggle bar — always visible, doesn't depend on the test box */}
      <div className="flex flex-col gap-3 border-b border-border bg-surface px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          {(["svh", "dvh", "lvh"] as const).map((u) => (
            <button
              key={u}
              type="button"
              onClick={() => setUnit(u)}
              className={`rounded-pill border px-4 py-2 text-sm font-semibold transition-colors ${
                unit === u
                  ? "border-accent-dark bg-accent text-accent-ink-on-solid"
                  : "border-border bg-surface text-ink-muted"
              }`}
            >
              {u}
            </button>
          ))}
          <a
            href="/cwicz/feed"
            className="ml-auto rounded-pill border border-border bg-surface px-3 py-2 text-xs text-ink-muted"
          >
            Wróć do feed
          </a>
        </div>
        <p className="text-xs text-ink-muted">{UNIT_DESCRIPTIONS[unit]}</p>
        {info && (
          <p className="text-[11px] text-ink-subtle tabular-nums">
            window.innerHeight: <strong>{info.innerHeight}px</strong>
            {" · "}
            visualViewport: <strong>{info.visualViewport ?? "—"}px</strong>
            {" · "}
            test box rendered: <strong>{Math.round(info.computed)}px</strong>
          </p>
        )}
      </div>

      {/* The actual test surface — full height per the chosen unit, with a
          coloured top + bottom strip so it's obvious when either is clipped
          by the iOS toolbar. */}
      <div className="flex-1 overflow-y-auto">
        <div
          id="viewport-probe"
          className={`relative ${heightClass} flex flex-col`}
        >
          <div className="flex h-12 items-center justify-center bg-emerald-500 text-sm font-semibold text-white">
            ⬆ TOP — {unit}
          </div>
          <div className="flex flex-1 items-center justify-center text-center text-sm text-ink-muted">
            <div className="space-y-2 px-4">
              <p className="font-bold text-ink">Pełny prostokąt = {`100${unit}`}</p>
              <p>
                Scrolluj na iOS — toolbar Safari będzie się chowal/pokazywal.
                Patrz czy zielony pas na górze i czerwony na dole zostają
                w polu widzenia.
              </p>
              <ul className="list-disc text-left ml-4 text-xs">
                <li>
                  <strong>svh</strong>: oba paski zawsze widoczne, ale jest
                  ~60px luzu na górze gdy toolbar znika
                </li>
                <li>
                  <strong>dvh</strong>: oba paski zawsze widoczne, ale layout
                  podskakuje przy każdym chowaniu paska
                </li>
                <li>
                  <strong>lvh</strong>: czerwony pas wpada pod toolbar gdy ten
                  jest pokazany — nieklikalny
                </li>
              </ul>
            </div>
          </div>
          <div className="flex h-12 items-center justify-center bg-red-500 text-sm font-semibold text-white">
            ⬇ BOTTOM — {unit} (czy widać?)
          </div>
        </div>
      </div>
    </div>
  );
}
