import { useMemo } from "react";
import {
  Radio,
  VenetianMask,
  ListFilter,
  KeyRound,
  ChartNoAxesCombined,
  Activity,
  TriangleAlert,
  ArrowDownUp,
} from "lucide-react";
import {
  BarChart,
  Bar,
  CartesianGrid,
  ResponsiveContainer,
  LineChart,
  Line,
  Tooltip,
  XAxis,
  YAxis,
  ReferenceLine,
  Cell,
} from "recharts";
import { motion } from "framer-motion";
import { useSim } from "@/state/playback";
import { expected, qber } from "@/engine/statistics";
import { fmt, pct } from "./common";
export function Stats() {
  const run = useSim((s) => s.run),
    stage = useSim((s) => s.stage),
    sent = useSim((s) => s.sent),
    view = useSim((s) => s.view),
    settings = useSim((s) => s.settings);
  const last = run?.photons[sent - 1],
    observer = view === "Observer",
    s = run?.summary;
  const matches = observer || stage >= 5 ? (last?.matches ?? 0) : null;
  const cards = [
    [
      Radio,
      "Transmitted",
      fmt(sent),
      "var(--teal)",
      "of " + fmt(settings.count) + " photons",
    ],
    [
      VenetianMask,
      "Intercepted",
      observer || view === "Eve" ? fmt(last?.intercepted ?? 0) : "—",
      "var(--rose)",
      observer || view === "Eve"
        ? sent
          ? pct(((last?.intercepted ?? 0) * 100) / sent) + " of sent"
          : settings.eve
            ? "Eve enabled"
            : "Eve disabled"
        : "Private",
    ],
    [
      ListFilter,
      "Sifted key",
      matches === null ? "—" : fmt(matches),
      "var(--purple)",
      matches === null
        ? "Bases private"
        : fmt(matches) + " matched · " + fmt(sent - matches) + " discarded",
    ],
    [
      Activity,
      "Est. QBER",
      stage >= 6 ? pct(s?.estimate) : "—",
      stage >= 6 && (s?.estimate ?? 0) > settings.threshold
        ? "var(--rose)"
        : "var(--gold)",
      observer
        ? fmt(last?.errors ?? 0) + " sifted errors"
        : stage >= 6
          ? s?.sampleErrors + " sample errors"
          : "Sample pending",
    ],
    [
      KeyRound,
      "Remaining key",
      stage >= 6 && s ? fmt(s.remaining) : "—",
      "var(--green)",
      stage >= 6 && s
        ? pct((s.remaining / s.count) * 100) + " retained"
        : "Awaiting sample",
    ],
  ] as const;
  return (
    <div className="stats">
      {cards.map(([Icon, label, value, color, note]) => (
        <div className="panel stat" key={label}>
          <span>
            <Icon size={17} style={{ color }} />
            {label}
          </span>
          <motion.b
            key={value}
            initial={{ opacity: 0.65 }}
            animate={{ opacity: 1 }}
          >
            {value}
            {["Sifted key", "Remaining key"].includes(label) &&
              value !== "—" && <small> bits</small>}
          </motion.b>
          <small>{note}</small>
        </div>
      ))}
    </div>
  );
}
export interface Point {
  x: number;
  Observed: number | null;
  Expected: number;
}
const tooltip = {
  contentStyle: {
    background: "#10131c",
    border: "1px solid #34394b",
    borderRadius: "8px",
  },
  cursor: { fill: "#94a3b811" },
  formatter: (v: unknown) =>
    typeof v === "number" ? +v.toFixed(3) : String(v),
};
const axis = {
  tick: { fill: "#94a3b8", fontSize: 11 },
  tickLine: false,
  axisLine: false,
};
export function Lines({
  data,
  threshold,
  interception = false,
  bySize = false,
}: {
  data: Point[];
  threshold?: number;
  interception?: boolean;
  bySize?: boolean;
}) {
  return (
    <>
      <div className="chart">
        <ResponsiveContainer width="100%" height="100%" minWidth={0}>
          <LineChart
            data={data}
            margin={{ top: 10, right: 22, bottom: 0, left: 0 }}
          >
            <CartesianGrid
              stroke="#252b38"
              strokeDasharray="4 4"
              vertical={false}
            />
            <XAxis
              dataKey="x"
              type={bySize ? "category" : "number"}
              domain={bySize ? undefined : [0, interception ? 100 : "dataMax"]}
              unit={interception ? "%" : ""}
              {...axis}
              allowDecimals={false}
            />
            <YAxis width={49} unit="%" domain={[0, "auto"]} {...axis} />
            <Tooltip {...tooltip} />
            {threshold !== undefined && (
              <ReferenceLine
                ifOverflow="extendDomain"
                y={threshold}
                stroke="#fbbf24"
                strokeDasharray="3 5"
              />
            )}
            <Line
              dataKey="Expected"
              dot={false}
              stroke="#a78bfa"
              strokeDasharray="6 4"
              strokeWidth={2}
              isAnimationActive={false}
            />
            <Line
              dataKey="Observed"
              stroke="#2dd4bf"
              dot={interception || data.length < 25}
              strokeWidth={2}
              connectNulls
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <div className="legend">
        <span className="teal">● Observed</span>
        <span className="purple">━ Expected</span>
        {threshold !== undefined && (
          <span className="gold">┄ {threshold}% threshold</span>
        )}
      </div>
    </>
  );
}
function Bars({ data }: { data: { name: string; bits: number }[] }) {
  return (
    <div className="chart">
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <BarChart data={data}>
          <CartesianGrid stroke="#252b38" vertical={false} />
          <XAxis dataKey="name" {...axis} />
          <YAxis {...axis} allowDecimals={false} />
          <Tooltip {...tooltip} />
          <Bar
            dataKey="bits"
            radius={[5, 5, 0, 0]}
            maxBarSize={65}
            isAnimationActive={false}
          >
            {data.map(({ name }, i) => (
              <Cell key={name} fill={["#2dd4bf", "#a78bfa", "#fbbf24"][i]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
export function Analytics() {
  const run = useSim((s) => s.run),
    stage = useSim((s) => s.stage),
    sent = useSim((s) => s.sent),
    view = useSim((s) => s.view);
  const points = useMemo(() => {
    if (!run || !sent) return [];
    const data: Point[] = [],
      last = run.photons[sent - 1],
      stride = Math.max(1, Math.ceil(last.matches / 240));
    for (let i = 0; i < sent; i++) {
      const r = run.photons[i];
      if (
        r.match &&
        (r.matches % stride === 0 ||
          r.matches === last.matches ||
          r.matches === 1)
      )
        data.push({
          x: r.matches,
          Expected: run.summary.expected,
          Observed: qber(r.errors, r.matches),
        });
    }
    return data;
  }, [run, sent]);
  if (view !== "Observer") return null;
  const s = run?.summary,
    last = run?.photons[sent - 1],
    m = last?.matches ?? 0,
    k = stage >= 6 && s ? s.remaining : m;
  const curve = s
    ? Array.from(
        new Set([
          ...Array.from({ length: 21 }, (_, i) => i * 5),
          Math.round(s.interception),
        ]),
      )
        .sort((a, b) => a - b)
        .map((x) => ({
          x,
          Expected: expected(x / 100, s.noise / 100),
          Observed:
            x === Math.round(s.interception)
              ? qber(last?.errors ?? 0, m)
              : null,
        }))
    : [];
  return (
    <section className="panel analytics">
      <div className="heading">
        <h2>
          <ChartNoAxesCombined />
          Observer analytics
        </h2>
        <span className="mono teal">
          Sifted QBER {pct(qber(last?.errors ?? 0, m))}
        </span>
      </div>
      <div className="charts">
        <div>
          <h3>QBER vs. sifted photons</h3>
          {points.length ? (
            <Lines data={points} threshold={run?.settings.threshold} />
          ) : (
            <Empty />
          )}
        </div>
        <div>
          <h3>Photon distribution</h3>
          {sent ? (
            <Bars
              data={[
                { name: "Retained", bits: k },
                { name: "Discarded", bits: sent - m },
                { name: "Sampled", bits: m - k },
              ]}
            />
          ) : (
            <Empty />
          )}
        </div>
        <div>
          <h3>QBER vs. interception probability</h3>
          {sent ? <Lines data={curve} interception /> : <Empty />}
        </div>
        <div>
          <h3>Key length reduction</h3>
          {sent ? (
            <Bars
              data={[
                { name: "Raw", bits: sent },
                { name: "Sifted", bits: m },
                ...(stage >= 6 ? [{ name: "Remaining", bits: k }] : []),
              ]}
            />
          ) : (
            <Empty />
          )}
        </div>
      </div>
      <p className="legend">
        <TriangleAlert size={15} />
        The warning threshold is illustrative. Channel noise also raises QBER.
      </p>
    </section>
  );
}
function Empty() {
  return (
    <div className="placeholder">
      <ArrowDownUp size={17} />
      Waiting for photon data
    </div>
  );
}
