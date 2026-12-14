import { simulate, type Settings } from "../engine/simulate";
self.onmessage = ({ data }: { data: Settings | Settings[] }) => {
  self.postMessage(
    Array.isArray(data)
      ? data.map((config) => simulate(config).summary)
      : simulate(data),
  );
};
