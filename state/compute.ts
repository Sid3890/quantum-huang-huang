import type { Run, Settings, Summary } from "../engine/simulate";
export function compute(settings: Settings): Promise<Run>;
export function compute(settings: Settings[]): Promise<Summary[]>;
export function compute(
  settings: Settings | Settings[],
): Promise<Run | Summary[]> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(
      new URL("../workers/engine.worker.ts", import.meta.url),
    );
    worker.onmessage = (e) => {
      worker.terminate();
      resolve(e.data);
    };
    worker.onerror = (e) => {
      worker.terminate();
      reject(new Error(e.message));
    };
    worker.postMessage(settings);
  });
}
