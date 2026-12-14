import { useEffect, useState } from "react";
import { useSim } from "@/state/playback";
import { isSlow } from "@/state/timeline";
import { Console } from "./Controls";
import { type Name } from "./Scene";
import { verdict } from "./common";
import { Readout } from "./Readout";
import { Stage, Traveller, about } from "./Stage";
import { caption } from "./story";

const useFilter = (name: "alice" | "eve" | "bob") =>
  useSim((s) => {
    const p = s.run?.photons[Math.min(s.sent, s.settings.count - 1)];
    return !p || s.status === "done" ? null : (p[name]?.basis ?? null);
  });

function Flight() {
  const photon = useSim((s) => {
    const p = s.run?.photons[s.sent];
    const waiting = s.status === "paused" && !s.elapsed;
    return p && !waiting && isSlow(s.sent, s.stepping) ? p : null;
  });
  const elapsed = useSim((s) => (photon ? s.elapsed : 0));
  return photon && <Traveller photon={photon} elapsed={elapsed} />;
}
function Clock() {
  const running = useSim((s) => s.status === "running");
  useEffect(() => {
    if (!running) return;
    let frame = 0,
      last = performance.now();
    function update(now: number) {
      useSim.getState().tick(Math.max(0, Math.min(150, now - last)));
      last = now;
      frame = requestAnimationFrame(update);
    }
    frame = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frame);
  }, [running]);
  return null;
}
export function Channel({ explain }: { explain: () => void }) {
  const eve = useSim((s) => s.settings.eve && s.settings.interception > 0);
  const line = useSim((s) =>
    caption(s.run, s.sent, s.elapsed, s.stepping, s.status === "paused"),
  );
  const run = useSim((s) => (s.status === "done" ? s.run : null));
  const abort = run?.summary.decision === "Exchange aborted";
  const filters = {
    Alice: useFilter("alice"),
    Eve: useFilter("eve"),
    Bob: useFilter("bob"),
  };
  const [hint, setHint] = useState<Name | null>(null),
    [closed, close] = useState<typeof run>(null);
  const open = !!run && closed !== run;
  return (
    <section
      aria-label="Simulation"
      className={"theatre" + (open ? " open" : "") + (eve ? "" : " alone")}
    >
      <Clock />
      <Stage
        full
        active={hint}
        filters={filters}
        aside={open}
        hint={setHint}
        roles={{ Eve: eve ? "Is listening in" : "Is away" }}
      >
        <Flight />
      </Stage>
      <div className="intro">
        <h1>Can Alice and Bob tell if someone is listening?</h1>
        <p>
          Alice sends Bob a secret key, one particle of light at a time. Spying
          on the light changes it, and that leaves errors they can find.
        </p>
        <button className="plain" onClick={explain}>
          What do these words mean?
        </button>
      </div>
      <p role="status" className="sr-only">
        {run ? verdict(run.summary) : ""}
      </p>
      <div className="deckArea">
        <p className={"caption" + (abort && !hint ? " alarm" : "")}>
          {hint ? about[hint] : open ? "" : line}
        </p>
        <Console result={run && !open ? () => close(null) : undefined} />
      </div>
      <Readout run={run} open={open} close={() => close(run)} />
    </section>
  );
}
