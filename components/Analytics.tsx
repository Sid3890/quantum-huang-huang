import { useMemo } from "react";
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
      "Photons sent",
      fmt(sent),
      "var(--text)",
      "of " + fmt(settings.count) + " photons",
    ],
    [
      "Intercepted by Eve",
      observer || view === "Eve" ? fmt(last?.intercepted ?? 0) : "—",
      "var(--text)",
      observer || view === "Eve"
        ? sent
          ? pct(((last?.intercepted ?? 0) * 100) / sent) + " of sent"
          : settings.eve
            ? "Eve is on"
            : "Eve is off"
        : "Private",
    ],
    [
      "Filters matched",
      matches === null ? "—" : fmt(matches),
      "var(--text)",
      matches === null
        ? "Bases private"
        : fmt(matches) + " kept · " + fmt(sent - matches) + " discarded",
    ],
    [
      "Error rate (QBER)",
      stage >= 6 ? pct(s?.estimate) : "—",
      stage >= 6 && (s?.estimate ?? 0) > settings.threshold
        ? "var(--signal)"
        : "var(--text)",
      observer
        ? fmt(last?.errors ?? 0) + " wrong bits among those kept"
        : stage >= 6
          ? s?.sampleErrors + " sample errors"
          : "Sample pending",
    ],
    [
      "Key length",
      stage >= 6 && s ? fmt(s.remaining) : "—",
      "var(--text)",
      stage >= 6 && s
        ? pct((s.remaining / s.count) * 100) + " of photons sent"
        : "Known after the check",
    ],
  ] as const;
  return (
    <div className="stats">
      {cards.map(([label, value, color, note]) => (
        <div className="panel stat" key={label}>
          <span>{label}</span>
          <motion.b
            key={value}
            initial={{ opacity: 0.65 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.15, ease: "easeOut" }}
            style={{ color }}
          >
            {value}
            {["Filters matched", "Key length"].includes(label) &&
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
    background: "var(--panel-raised)",
    border: "1px solid var(--hairline-hi)",
    borderRadius: "var(--radius)",
  },
  cursor: { fill: "var(--panel-raised)", stroke: "var(--hairline-hi)" },
  formatter: (v: unknown) =>
    typeof v === "number" ? +v.toFixed(3) : String(v),
};
const axis = {
  tick: { fill: "var(--text-muted)", fontSize: 12 },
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
              stroke="var(--hairline)"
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
                stroke="var(--signal)"
                strokeDasharray="3 5"
              />
            )}
            <Line
              dataKey="Expected"
              dot={false}
              stroke="var(--text-muted)"
              strokeDasharray="6 4"
              strokeWidth={1.5}
              isAnimationActive={false}
            />
            <Line
              dataKey="Observed"
              stroke="var(--text)"
              dot={interception || data.length < 25}
              strokeWidth={1.5}
              connectNulls
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <div className="legend">
        <span>● Observed</span>
        <span className="muted">━ Expected</span>
        {threshold !== undefined && (
          <span className="signal">┄ {threshold}% threshold</span>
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
          <CartesianGrid stroke="var(--hairline)" vertical={false} />
          <XAxis dataKey="name" {...axis} />
          <YAxis {...axis} allowDecimals={false} />
          <Tooltip {...tooltip} />
          <Bar dataKey="bits" maxBarSize={65} isAnimationActive={false}>
            {data.map(({ name }, i) => (
              <Cell
                key={name}
                fill={
                  ["var(--text)", "var(--text-muted)", "var(--hairline-hi)"][i]
                }
              />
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
        <h2>What the run shows</h2>
        <span className="mono">
          Error rate {pct(qber(last?.errors ?? 0, m))}
        </span>
      </div>
      <div className="charts">
        <div>
          <h3>Error rate as photons are kept</h3>
          {points.length ? (
            <Lines data={points} threshold={run?.settings.threshold} />
          ) : (
            <Empty />
          )}
        </div>
        <div>
          <h3>Where the photons went</h3>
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
          <h3>Error rate by how much Eve listens</h3>
          {sent ? <Lines data={curve} interception /> : <Empty />}
        </div>
        <div>
          <h3>From photons sent to key</h3>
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
        Noise in the channel also raises the error rate, even without Eve.
      </p>
    </section>
  );
}
function Empty() {
  return <div className="placeholder">Send photons to see this chart</div>;
}
