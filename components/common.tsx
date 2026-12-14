import { X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Summary } from "@/engine/simulate";

export const fmt = (n: number) => n.toLocaleString("en-US");
export const pct = (n: number | null | undefined) =>
  n == null ? "—" : n.toFixed(2) + "%";
export function verdict(s: Summary) {
  if (s.estimate === null)
    return "Not enough matching photons to check. Send more.";
  if (s.decision === "Exchange aborted")
    return "Someone may be listening. Do not use this key.";
  if (!s.remaining) return "No bits are left for a key. Send more photons.";
  if (s.compared < 10)
    return "Few errors, but this check is too small to trust.";
  return "Few errors. The key looks safe.";
}
export function reason(s: Summary, limit: number) {
  if (s.estimate === null) return "Alice and Bob had no kept bits to compare.";
  const result = `They compared ${fmt(s.compared)} kept bits and ${fmt(s.sampleErrors)} were wrong.`;
  if (s.decision === "Exchange aborted")
    return s.intercepted
      ? `${result} That is over the ${limit}% limit, because Eve’s wrong guesses changed the light.`
      : `${result} That is over the ${limit}% limit. This time the cause was noise, but they cannot tell the difference.`;
  if (s.intercepted)
    return `${result} Eve did read ${fmt(s.intercepted)} photons, but too few errors showed up. Send more photons, or let her listen for longer, and she is easier to catch.`;
  return `${result} Nothing disturbed the light enough to worry about, so ${fmt(s.remaining)} secret bits are left for the key.`;
}
/** A ruler. Its marks light up to the value, like the scale on an instrument. */
export function Ruler({
  value,
  max,
  limit,
}: {
  value: number;
  max: number;
  limit?: number;
}) {
  const marks = 60,
    lit = value > 0 ? Math.max(1, Math.round((value / max) * marks)) : 0;
  const path = (from: number, to: number) => {
    let d = "";
    for (let i = from; i <= to; i++)
      d += `M${i * 5 + 1} 20V${i % 10 === 0 ? 4 : i % 5 === 0 ? 9 : 13}`;
    return d;
  };
  return (
    <svg
      className="ruler"
      viewBox="0 0 302 20"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path d={path(0, marks)} className="unlit" />
      {lit > 0 && <path d={path(0, Math.min(marks, lit))} className="lit" />}
      {limit !== undefined && (
        <path d={`M${(limit / max) * 300 + 1} 0V20`} className="limit" />
      )}
    </svg>
  );
}
/** The error scale runs from 0% to this rate. */
const TOP = 50;
export function Meter({ rate, limit }: { rate: number | null; limit: number }) {
  return (
    <div className={"meter" + (rate !== null && rate > limit ? " signal" : "")}>
      <Ruler value={Math.min(TOP, rate ?? 0)} max={TOP} limit={limit} />
      <small style={{ marginLeft: (100 * limit) / TOP + "%" }}>
        {limit}% limit
      </small>
    </div>
  );
}
/** A few options side by side. The tone says whose choice it is. */
export function Choice({
  label,
  options,
  value,
  onChange,
  tone = "",
}: {
  label: string;
  options: string[];
  value: string;
  onChange: (v: string) => void;
  tone?: string;
}) {
  return (
    <div className="choice" role="group" aria-label={label}>
      <span>{label}</span>
      <div className={tone}>
        {options.map((v) => (
          <button
            key={v}
            aria-pressed={v === value}
            onClick={() => onChange(v)}
          >
            {v}
          </button>
        ))}
      </div>
    </div>
  );
}
export function Modal({
  title,
  children,
  close,
  wide = false,
  drawer = false,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  wide?: boolean;
  /** Slides in from the right and leaves the scene in view. */
  drawer?: boolean;
}) {
  const [leaving, leave] = useState(false);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!,
      opener = document.activeElement as HTMLElement | null;
    el.showModal();
    return () => {
      el.close();
      // Keyboard users carry on from the button they pressed.
      opener?.focus?.();
    };
  }, []);
  const done = () => {
    if (!drawer) return close();
    leave(true);
    setTimeout(close, 200);
  };
  return (
    <dialog
      aria-label={title}
      ref={ref}
      className={
        (wide ? "wide" : "") +
        (drawer ? "drawer" : "") +
        (leaving ? " leaving" : "")
      }
      onCancel={(e) => {
        e.preventDefault();
        done();
      }}
      onClick={(e) => {
        if (e.target === ref.current) done();
      }}
    >
      <div>
        <div className="heading">
          <h2>{title}</h2>
          <button aria-label="Close" className="icon" onClick={done}>
            <X size={16} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Slider({
  label,
  value,
  max,
  onChange,
  disabled = false,
  color = "var(--text)",
}: {
  label: string;
  value: number;
  max: number;
  onChange: (n: number) => void;
  disabled?: boolean;
  color?: string;
}) {
  return (
    <label className="slider">
      <span className="flex justify-between items-center">
        {label}
        <b className="mono" style={{ color }}>
          {value}%
        </b>
      </span>
      <div className="scale" style={{ color }}>
        <Ruler value={value} max={max} />
        <input
          aria-label={label}
          type="range"
          disabled={disabled}
          min={0}
          max={max}
          value={value}
          onChange={(e) => onChange(+e.target.value)}
        />
      </div>
    </label>
  );
}
