import { useEffect, useState } from "react";
import { useSim } from "@/state/playback";
import { frameAt, isSlow } from "@/state/timeline";
import { Console, SettingsDrawer } from "./Controls";
import { Glossary } from "./Glossary";
import { type Name } from "./Scene";
import { verdict } from "./common";
import { Readout } from "./Readout";
import { Shot, Traveller, about } from "./Stage";
import { Caption, Words } from "./Words";
import { caption, notes } from "./story";

type Sim = ReturnType<typeof useSim.getState>;
/** Between photons, the last one stays explained. */
const resting = (s: Sim) => s.status === "paused" && !s.elapsed && s.sent > 0;
/** The photon being explained step by step, if any. */
const explained = (s: Sim) => {
  if (!s.run || s.status === "done") return null;
  if (resting(s)) return s.run.photons[s.sent - 1];
  return isSlow(s.sent, s.stepping) ? (s.run.photons[s.sent] ?? null) : null;
};
const frameOf = (s: Sim) => {
  const p = explained(s);
  return p && frameAt(p, resting(s) ? Infinity : s.elapsed);
};
const useFilter = (name: "alice" | "eve" | "bob") =>
  useSim((s) => {
    const p =
      explained(s) ?? s.run?.photons[Math.min(s.sent, s.settings.count - 1)];
    return !p || s.status === "done" ? null : (p[name]?.basis ?? null);
  });

function Flight() {
  const photon = useSim((s) => (resting(s) ? null : explained(s)));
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
export function Channel() {
  const [drawer, pull] = useState<"settings" | "words" | null>(null);
  const eve = useSim((s) => s.settings.eve && s.settings.interception > 0);
  const line = useSim((s) => caption(s.run, s.sent));
  const photon = useSim(explained),
    phase = useSim((s) => frameOf(s)?.phase),
    settled = useSim((s) => !!frameOf(s)?.settled);
  const told = photon && phase ? notes(photon, phase, settled) : null;
  const run = useSim((s) => (s.status === "done" ? s.run : null));
  const abort = run?.summary.decision === "Exchange aborted";
  const filters = {
    Alice: useFilter("alice"),
    Eve: useFilter("eve"),
    Bob: useFilter("bob"),
  };
  const [hint, setHint] = useState<Name | null>(null),
    [closed, close] = useState<typeof run>(null);
  const open = !!run && closed !== run && !drawer;
  return (
    <section aria-label="Simulation" className={open ? "open" : ""}>
      <Clock />
      <Shot
        active={hint}
        subject={told?.who}
        notes={told?.lines}
        filters={filters}
        aside={open || !!drawer}
        away={!eve}
        hint={setHint}
      >
        {/* One wrapper, so the scene always gets the same kind of child. */}
        <>
          {told && photon && (
            <p
              key={photon.id}
              className={
                "ending" +
                (told.ending ? " joined" : "") +
                (told.alarm ? " alarm" : "")
              }
            >
              <span key={told.ending ?? told.passing} className="rise">
                {told.ending ? (
                  <Words>{told.ending}</Words>
                ) : (
                  <small>
                    Photon {photon.id}
                    {told.passing && (
                      <>
                        . <Words>{told.passing}</Words>
                      </>
                    )}
                  </small>
                )}
              </span>
            </p>
          )}
          <Flight />
        </>
      </Shot>
      <div className="intro" data-words>
        <h1>Can Alice and Bob tell if someone is listening?</h1>
        <p>
          <Words>
            Alice sends Bob a secret key, one photon at a time. If Eve, the
            eavesdropper, reads the light, she leaves errors they can find.
          </Words>
        </p>
        <button className="plain" onClick={() => pull("words")}>
          What do these words mean?
        </button>
      </div>
      <p role="status" className="sr-only">
        {run ? verdict(run.summary) : ""}
      </p>
      <div className="deckArea">
        <Caption alarm={abort && !hint}>
          {/* The notes already explain each person, and use this space. */}
          {told ? "" : hint ? about[hint] : open ? "" : line}
        </Caption>
        <Console
          result={run && !open ? () => close(null) : undefined}
          settings={() => pull("settings")}
        />
      </div>
      <Readout run={run} open={open} close={() => close(run)} />
      {drawer === "settings" && <SettingsDrawer close={() => pull(null)} />}
      {drawer === "words" && <Glossary close={() => pull(null)} />}
    </section>
  );
}
