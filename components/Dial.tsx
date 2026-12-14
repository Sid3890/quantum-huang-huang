import { useRef, type PointerEvent } from "react";

const START = -135,
  SWEEP = 270,
  MARKS = 40;
/** A point on the knob. 0 is the start of the turn and 1 is the end. */
const spot = (part: number, r: number) => {
  const a = ((START + part * SWEEP - 90) * Math.PI) / 180;
  return `${(32 + Math.cos(a) * r).toFixed(2)} ${(32 + Math.sin(a) * r).toFixed(2)}`;
};
const ticks = (from: number, to: number) =>
  Array.from({ length: MARKS + 1 }, (_, i) => i)
    .filter((i) => i >= from && i <= to)
    .map((i) => {
      const at = i / MARKS;
      return `M${spot(at, i % 10 ? 27 : 24.5)}L${spot(at, 31)}`;
    })
    .join("");

/** A turning knob. Underneath it is an ordinary slider. */
export function Dial({
  label,
  value,
  onChange,
  max = 100,
  step = 5,
  disabled = false,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  max?: number;
  step?: number;
  disabled?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  function turn(e: PointerEvent<HTMLDivElement>) {
    if (disabled || !(e.buttons & 1)) return;
    const box = e.currentTarget.getBoundingClientRect(),
      dx = e.clientX - box.left - box.width / 2,
      dy = e.clientY - box.top - box.height / 2;
    if (Math.hypot(dx, dy) < 6) return;
    let angle = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
    if (angle > 180) angle -= 360;
    const next = Math.round((((angle - START) / SWEEP) * max) / step) * step,
      kept = Math.max(0, Math.min(max, next));
    // Stops at the ends instead of jumping across the gap.
    if (kept !== value && Math.abs(kept - value) < max * 0.75) onChange(kept);
  }
  return (
    <label className="dial">
      <div
        className="knob"
        onPointerDown={(e) => {
          e.preventDefault();
          e.currentTarget.setPointerCapture?.(e.pointerId);
          input.current?.focus({ preventScroll: true });
          turn(e);
        }}
        onPointerMove={turn}
      >
        <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
          <path d={ticks(0, MARKS)} className="unlit" />
          <path d={ticks(0, (value / max) * MARKS)} className="lit" />
          <circle cx="32" cy="32" r="19" />
          <g
            style={{
              transform: `rotate(${START + (value / max) * SWEEP}deg)`,
            }}
          >
            <path d="M32 15v9" className="hand" />
          </g>
        </svg>
      </div>
      <input
        ref={input}
        type="range"
        min={0}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        aria-label={label}
        onChange={(e) => onChange(+e.target.value)}
      />
      <span>
        {label}
        <b className="mono">{value}%</b>
      </span>
    </label>
  );
}
