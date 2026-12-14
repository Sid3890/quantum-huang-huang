import { useEffect, useState, type ReactNode } from "react";
import { frameAt, type Cast, type Phase } from "@/state/timeline";
import { lightCss } from "./palette";
import { Scene, type Name, type SceneProps } from "./Scene";

export const about = {
  Alice:
    "Alice picks a random bit and a random filter for each photon. The two together set the angle of the light.",
  Eve: "Eve wants the key. She has to guess a filter to read each photon, and a wrong guess changes it.",
  Bob: "Bob does not know which filter Alice used, so he guesses. Half of his guesses are right.",
};

/** The scene with its three names. Scene.tsx sets where everything sits. */
export function Stage({
  roles,
  hint,
  children,
  ...scene
}: SceneProps & {
  roles?: Partial<Record<Name, string>>;
  hint?: (name: Name | null) => void;
  children?: ReactNode;
}) {
  const away = scene.eve === 0;
  const role = {
    Alice: "Sends the light",
    Eve: away ? "Is away" : "Is listening in",
    Bob: "Reads the light",
    ...roles,
  };
  return (
    <div
      className={"scene" + (scene.full ? " full" : "") + (away ? " alone" : "")}
    >
      <Scene {...scene} />
      {(["Alice", "Eve", "Bob"] as const).map((name) => (
        <div key={name} className={"station " + name}>
          {hint && (
            <button
              className="person"
              onPointerEnter={() => hint(name)}
              onPointerLeave={() => hint(null)}
              onFocus={() => hint(name)}
              onBlur={() => hint(null)}
              aria-label={name + ". " + about[name]}
            />
          )}
          <div className="label">
            <b>{name}</b>
            <span>{role[name]}</span>
          </div>
        </div>
      ))}
      {children}
    </div>
  );
}

export function Token({
  x,
  angle,
  className = "",
  phase,
}: {
  /** 0 is Alice, 1 is Bob. */
  x: number;
  angle: number;
  className?: string;
  phase?: Phase;
}) {
  return (
    <div
      className={"flight " + className}
      data-phase={phase}
      data-x={x}
      style={{
        color: lightCss(angle),
        transform: `translate(calc(var(--ax) + (var(--bx) - var(--ax)) * ${x} - 50%), calc(var(--cy) - 50%))`,
      }}
    >
      <svg
        viewBox="0 0 32 32"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        style={{ transform: `rotate(${-angle}deg)` }}
        aria-hidden="true"
      >
        <path d="M4 16h24" />
      </svg>
    </div>
  );
}

/** One photon on its way from Alice to Bob. */
export function Traveller({
  photon,
  elapsed,
}: {
  photon: Cast;
  elapsed: number;
}) {
  const reduced = useReducedMotion();
  const now = frameAt(photon, elapsed);
  let { x, angle } = now;
  if (reduced) {
    // Jump between stations and show only finished angles.
    x = now.phase === "out" ? 0 : now.phase === "eve" ? 0.5 : x < 1 ? 0.5 : 1;
    angle = {
      out: photon.alice,
      eve: photon.eve,
      resend: photon.eve,
      bob: photon.bob,
      read: photon.bob,
    }[now.phase]!.angle;
  }
  const dropped =
    now.phase === "read" && photon.alice.basis !== photon.bob.basis;
  return (
    <Token
      x={x}
      angle={angle}
      phase={now.phase}
      className={
        (photon.eve && now.phase !== "out" ? "touched" : "") +
        (dropped ? " dropped" : "")
      }
    />
  );
}
function useReducedMotion() {
  const [reduced, set] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => set(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return reduced;
}
