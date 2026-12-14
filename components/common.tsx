import { ChevronDown, X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import type { State } from "@/engine/quantum";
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
    return "Few errors found, but this check is too small to be sure.";
  return "Few errors found. The key looks safe.";
}
export const describeState = (s: State) =>
  "Bit " +
  s.bit +
  " · " +
  s.basis +
  " basis · " +
  s.angle +
  "° · " +
  s.ket +
  " = [" +
  s.vector
    .map((v) =>
      Math.abs(v) === Math.SQRT1_2 ? (v < 0 ? "−" : "") + "1/√2" : v,
    )
    .join(", ") +
  "]";
export function Wheel({ state, size = 24 }: { state: State; size?: number }) {
  return (
    <span
      className="wheel"
      title={describeState(state)}
      aria-label={describeState(state)}
      style={{ width: size, height: size }}
    >
      <svg
        viewBox="0 0 32 32"
        style={{ transform: "rotate(-" + state.angle + "deg)" }}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
      >
        <path d="M3 16h26" vectorEffect="non-scaling-stroke" />
      </svg>
    </span>
  );
}
export function Modal({
  title,
  children,
  close,
  wide = false,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      aria-label={title}
      ref={ref}
      className={wide ? "wide" : ""}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div>
        <div className="heading">
          <h2>{title}</h2>
          <button aria-label="Close" className="icon" onClick={close}>
            <X size={16} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Select({
  value,
  label,
  options,
  onChange,
  disabled = false,
}: {
  value: string;
  label: string;
  options: string[];
  onChange: (v: string) => void;
  disabled?: boolean;
}) {
  return (
    <label className="select">
      <select
        aria-label={label}
        disabled={disabled}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
      <ChevronDown size={15} />
    </label>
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
      <input
        aria-label={label}
        type="range"
        disabled={disabled}
        min={0}
        max={max}
        value={value}
        onChange={(e) => onChange(+e.target.value)}
        style={{ color }}
      />
    </label>
  );
}
