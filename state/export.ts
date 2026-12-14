import type { Summary } from "../engine/simulate";
export type Result = Summary & { experiment: string; batch: number };
export function download(results: Result[], format: "csv" | "json") {
  const records = results.map(({ interval, ...r }) => ({
    ...r,
    low95: interval?.[0] ?? null,
    high95: interval?.[1] ?? null,
  }));
  const csv = [
    Object.keys(records[0]).join(","),
    ...records.map((r) =>
      Object.values(r)
        .map((v) => JSON.stringify(v ?? ""))
        .join(","),
    ),
  ].join("\r\n");
  const url = URL.createObjectURL(
    new Blob([format === "csv" ? csv : JSON.stringify(records, null, 2)], {
      type: format === "csv" ? "text/csv" : "application/json",
    }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "qubit-experiments." + format;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
