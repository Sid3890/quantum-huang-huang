import { defaults, type Settings } from "./simulate";
function setting(interception = 0, noise = 0, count = 10000): Settings {
  return { ...defaults, count, eve: interception > 0, interception, noise };
}
export const experiments = [
  {
    name: "A quiet channel",
    detail: "No Eve, no noise",
    question: "What do Alice and Bob see when nothing goes wrong?",
    configs: [setting()],
  },
  {
    name: "Eve reads everything",
    detail: "She stops every photon",
    question: "How many errors does a greedy eavesdropper leave behind?",
    configs: [setting(100)],
  },
  {
    name: "Eve reads half",
    detail: "She lets the rest pass",
    question: "Can Eve hide by reading only some of the light?",
    configs: [setting(50)],
  },
  {
    name: "Noise, but no Eve",
    detail: "5% of readings flip",
    question: "Does a poor connection look like spying?",
    configs: [setting(0, 5)],
  },
  {
    name: "Eve and noise together",
    detail: "15 runs, side by side",
    question: "Can Alice and Bob tell noise from Eve?",
    configs: [0, 5, 10].flatMap((n) =>
      [0, 25, 50, 75, 100].map((p) => setting(p, n)),
    ),
  },
  {
    name: "How many photons?",
    detail: "6 runs, 16 to 100,000",
    question: "How many photons does it take to trust the error rate?",
    configs: [16, 64, 256, 1024, 10000, 100000].map((count) =>
      setting(100, 0, count),
    ),
  },
];
