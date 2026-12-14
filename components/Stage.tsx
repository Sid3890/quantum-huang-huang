import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import type { Basis } from "@/engine/quantum";
import { frameAt, type Cast, type Phase } from "@/state/timeline";
import { lightCss } from "./palette";
import { Words } from "./Words";
import { Scene, type Name, type SceneProps } from "./Scene";

export const about = {
  Alice:
    "Alice picks a random bit and filter for each photon. Together they set its angle.",
  Eve: "Eve has to guess a filter to read each photon. A wrong guess changes the light.",
  Bob: "Bob does not know which filter Alice used, so he guesses. Half of his guesses are right.",
};

interface View extends SceneProps {
  roles?: Partial<Record<Name, string>>;
  /** Replaces a role with what that person just did. */
  notes?: Partial<Record<Name, string[]>>;
  hint?: (name: Name | null) => void;
  /** Eve is not listening. */
  away?: boolean;
}
const Stagehand = createContext<{
  show: (view: View) => void;
  slot: HTMLElement | null;
}>({ show() {}, slot: null });

/**
 * Holds the one scene, which stays up while screens change on top of it. The
 * current screen says what it shows with <Shot>.
 */
export function Theatre({
  at,
  className,
  children,
}: {
  at: number;
  className: string;
  children: ReactNode;
}) {
  const [view, show] = useState<View>({}),
    [slot, setSlot] = useState<HTMLElement | null>(null);
  const hand = useMemo(() => ({ show, slot }), [slot]);
  return (
    <Stagehand value={hand}>
      <div className={"theatre " + className + (view.aside ? " aside" : "")}>
        <Stage {...view} at={at}>
          <div ref={setSlot} />
        </Stage>
        {children}
      </div>
    </Stagehand>
  );
}
/** What the scene shows, and any photons to place in it. */
export function Shot({ children, ...view }: View & { children?: ReactNode }) {
  const { show, slot } = useContext(Stagehand);
  useLayoutEffect(() => show(view));
  return slot && children ? createPortal(children, slot) : null;
}
/** The scene with its three names. Scene.tsx sets where everything sits. */
function Stage({
  roles,
  notes,
  hint,
  away = false,
  children,
  ...scene
}: View & { children?: ReactNode }) {
  const role = {
    Alice: "Sends the light",
    Eve: away ? "Is away" : "The eavesdropper",
    Bob: "Reads the light",
    ...roles,
  };
  return (
    <div className={"scene" + (away ? " alone" : "")}>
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
            {notes?.[name] ? (
              <div className="note">
                {notes[name].map((line) => (
                  <p key={line} className="rise">
                    <Words>{line}</Words>
                  </p>
                ))}
              </div>
            ) : (
              <span>{role[name]}</span>
            )}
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
  filter,
}: {
  /** 0 is Alice, 1 is Bob. */
  x: number;
  angle: number;
  className?: string;
  phase?: Phase;
  /** The filter it has met. The photon grows so both can be compared. */
  filter?: Basis;
}) {
  return (
    <div
      className={"flight " + className + (filter ? " met" : "")}
      data-phase={phase}
      data-x={x}
      style={{
        color: lightCss(angle),
        transform: `translate(calc(var(--ax) + (var(--bx) - var(--ax)) * ${x} - 50%), calc(var(--cy) - 50%))`,
      }}
    >
      {filter && (
        <svg viewBox="0 0 32 32" className="slots" aria-hidden="true">
          <path
            d="M1 16h30M16 1v30"
            transform={filter === "X" ? "rotate(45 16 16)" : undefined}
          />
        </svg>
      )}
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
      eve: now.settled ? photon.eve : photon.alice,
      resend: photon.eve,
      bob: photon.eve ?? photon.alice,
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
      filter={
        now.phase === "eve"
          ? photon.eve?.basis
          : now.phase === "bob" || now.phase === "read"
            ? photon.bob.basis
            : undefined
      }
      className={
        (photon.eve && now.phase !== "out" ? "touched" : "") +
        (dropped ? " dropped" : "")
      }
    />
  );
}
export function useReducedMotion() {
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
