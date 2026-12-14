import {
  CartesianGrid,
  ResponsiveContainer,
  LineChart,
  Line,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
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
  interception = false,
  bySize = false,
}: {
  data: Point[];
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
      </div>
    </>
  );
}
