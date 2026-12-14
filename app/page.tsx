"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Result } from "@/state/export";
import { useSim } from "@/state/playback";
import { Channel } from "@/components/Channel";
import { Dust } from "@/components/Dust";
import { Lab } from "@/components/Lab";
import { Learn } from "@/components/Learn";
import { Opening } from "@/components/Opening";
import { SEEN } from "@/components/Scene";
import { Theatre } from "@/components/Stage";
import { Mark } from "@/components/Words";

const never = () => () => {};
/** How long the old screen takes to clear. Matches .leaving in the stylesheet. */
const LEAVE = 150;
const order = ["open", "sim", "learn", "lab"] as const;
type View = (typeof order)[number];
const names = { sim: "Simulator", learn: "How it works", lab: "Experiments" };

export default function Page() {
  const seen = useSyncExternalStore<boolean | null>(
    never,
    () => !!sessionStorage.getItem(SEEN),
    () => null,
  );
  const [chosen, choose] = useState<View | null>(null),
    [next, leaveFor] = useState<View | null>(null),
    [back, setBack] = useState(false),
    [results, setResults] = useState<Result[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  // The opening plays once per visit. Until the browser answers, show neither.
  const view = chosen ?? (seen === null ? null : seen ? "sim" : "open");
  const at = view ? order.indexOf(view) : 0;

  function go(to: View) {
    const { status, toggle } = useSim.getState();
    if (to !== "sim" && status === "running") toggle();
    setBack(order.indexOf(to) < at);
    leaveFor(to);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      sessionStorage.setItem(SEEN, "1");
      choose(to);
      leaveFor(null);
      window.scrollTo(0, 0);
    }, LEAVE);
  }
  useEffect(() => {
    // Enter, Space or Escape skips the opening.
    if (next || view !== "open") return;
    const press = (e: KeyboardEvent) => {
      const busy =
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        (e.target as HTMLElement).closest?.(
          "button, input, select, summary, a, [tabindex]",
        );
      if (e.key === "Escape" || (!busy && [" ", "Enter"].includes(e.key))) {
        e.preventDefault();
        go("sim");
      }
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  });
  return (
    <>
      <Dust />
      <header>
        <div className="wrap">
          <button
            className="brand"
            title="Play the opening again"
            onClick={() => go("open")}
          >
            <Mark angles={[0, 45, 90, 135]} />
            Qubit<span>Quantum cryptography, step by step</span>
          </button>
          <nav>
            {(Object.keys(names) as (keyof typeof names)[]).map((v) => (
              <button
                key={v}
                className={v === (next ?? view) ? "chosen" : ""}
                aria-current={v === view ? "page" : undefined}
                onClick={() => v !== view && go(v)}
              >
                {names[v]}
              </button>
            ))}
          </nav>
        </div>
      </header>
      <main>
        <Theatre at={at} className={view ?? ""}>
          <div
            key={view}
            className={
              "layer" + (back ? " back" : "") + (next ? " leaving" : "")
            }
            inert={!!next}
          >
            {view === "open" && <Opening start={() => go("sim")} />}
            {view === "sim" && <Channel />}
            {view === "learn" && <Learn finish={() => go("sim")} />}
            {view === "lab" && (
              <Lab results={results} setResults={setResults} />
            )}
          </div>
        </Theatre>
      </main>
    </>
  );
}
