import { defaults, type Settings } from "./simulate";
function setting(interception = 0, noise = 0, count = 10000): Settings {
  return { ...defaults, count, eve: interception > 0, interception, noise };
}
export const experiments = [
  {
    name: "Ideal quantum channel",
    detail: "No interception or noise",
    configs: [setting()],
  },
  {
    name: "Full eavesdropping",
    detail: "100% interception",
    configs: [setting(100)],
  },
  {
    name: "Partial eavesdropping",
    detail: "50% interception",
    configs: [setting(50)],
  },
  {
    name: "Noisy quantum channel",
    detail: "5% noise, no Eve",
    configs: [setting(0, 5)],
  },
  {
    name: "Eavesdropping vs. noise",
    detail: "15 combinations of attack and noise",
    configs: [0, 5, 10].flatMap((n) =>
      [0, 25, 50, 75, 100].map((p) => setting(p, n)),
    ),
  },
  {
    name: "Statistical convergence",
    detail: "16 to 100,000 photons, full interception",
    configs: [16, 64, 256, 1024, 10000, 100000].map((count) =>
      setting(100, 0, count),
    ),
  },
];
