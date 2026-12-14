# Qubit — Quantum Key Distribution Simulator

Explore BB84 by following individual photons or running experiments with up to 100,000 transmissions. The simulator runs locally, including its fonts, computation and charts. It requires no API keys, accounts, databases or cloud services.

**For teaching only.** The app simulates idealized quantum states on a classical computer. Do not use the displayed strings as encryption keys.

## Run on Windows

Install Node.js 24 with npm. Open PowerShell in the directory containing `package.json` and run the following commands.

```powershell
npm.cmd ci
npm.cmd run dev
```

Open [localhost on port 3000](http://localhost:3000) or use the URL Next.js prints if that port is busy. Use Ctrl+C to stop the server. Internet access is needed for dependency installation. The app makes no external data requests.

For a local production rehearsal, stop the development server and run the following.

```powershell
npm.cmd run build
npm.cmd start
```

## Present a 75-second demo

1. Select **Run Live Demo** at the top of the simulator. Leave playback at 1× and keep the tab visible.
2. Watch 16 photons cross a clean channel. When bases match, Bob reads Alice’s bit. If no bases match, the app reports an unavailable rate.
3. Watch a second independent run with Eve intercepting every photon. A change in angle marks a disturbed state. Even then, Bob sometimes reads the right bit.
4. Compare the measured sifted QBER of the 10,000-photon run to the 25% prediction. The decision uses only the sample estimate.
5. Use Pause, Skip or Replay during the presentation. Exit demo restores the previous settings. Starting a new demo draws new outcomes.

## Explore a run

- The simulator starts with 16 photons and full interception so Eve’s role is visible. Turn Eve off for a clean baseline. Interception and noise are independent.
- Click a stage to inspect it, or start continuous playback. The stage controls navigate a single recorded history. Replay preserves the data. Reset clears the run while keeping the configuration. Changing protocol settings starts a new history.
- Choose **Custom** for 1–100,000 photons. Each animated transmission takes 1.5 seconds at 1×. Enable **Fast simulation** for large runs to advance the seven stages in under a second of playback at 1×, after worker computation.
- **Advanced settings** controls the public sample, the warning threshold and a reproducible educational seed. Disable the seed for Web Crypto randomness.
- Inspect a column to pause and follow one photon. The table displays 32 columns per page. Paired bits appear in Alice / Bob order. The preparation strip previews up to 32 photons and the public comparison previews 16. The table gives access to every photon.
- Switch perspective to see a participant’s information at the current step. These are teaching views of a shared local history. They provide no access-control boundary.
- **Learn BB84** includes a prediction playground. **Experiment Lab** runs independent trials in a worker. Repeat a preset to see variability. The comparison table accumulates trials for CSV and JSON export until cleared or reloaded.

## Verify

```powershell
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test
npm.cmd run build
```

Vitest covers state preparation, measurement, sifting, noise, QBER, sampling, visibility, rendered key disclosure, playback, worker messages and stale responses. Statistical tests use deterministic seeds and tolerances. See [the model and its limitations](MATHEMATICS.md).

Run `npm.cmd test -- --project interaction` to exercise the React controls in jsdom. The tests simulate animation frames through all 14 demo scenes, check interception and pause behavior, inspect a paginated photon, predict a measurement and compare lab runs. They supply deterministic results from the same engine and test the worker separately. Check visual spacing, motion smoothness and native browser dialogs in a browser before presenting.

## Project map

| Path | Responsibility |
| --- | --- |
| `app/` | Next.js App Router, shell, typography, responsive Tailwind and CSS |
| `engine/quantum.ts`, `random.ts` | BB84 state vectors, Born probabilities, measurement, resend, noise, randomness |
| `engine/simulate.ts`, `statistics.ts` | Recorded history, sifting, sampling, remaining bits, decisions and statistics |
| `engine/visibility.ts`, `experiments.ts` | Stage disclosure rules and lab presets |
| `workers/engine.worker.ts` | One full history or a batch of summaries per request |
| `state/` | Zustand playback, worker adapter and export functions |
| `components/` | Three.js geometry projected into SVG, Framer Motion, Lucide icons, Recharts, controls, table and lessons |
| `tests/` | Protocol, playback, worker and rendering tests |

For a future FastAPI or Qiskit integration, replace the transport in `state/compute.ts`. Keep the two contracts `Settings → Run` and `Settings[] → Summary[]`. All states and histories are serializable. The UI uses cumulative counts from each photon and the stored sampling mask, so a replacement service must return the entire ordered history for animated runs.

## Deploy on Vercel

1. Commit the project and lockfile to a Git repository. Exclude `node_modules`, `.next` and local environment files.
2. Follow [Vercel’s Git deployment guide](https://vercel.com/docs/git) to import the repository. Choose the folder containing `package.json` as the root and select the Next.js preset.
3. Use Node.js 24, the package build script `npm run build` and the default Next.js output settings. The script explicitly uses webpack for the bundled Web Worker. No environment variables are required.
4. Deploy and open the preview. Run an ideal experiment and a full interception experiment. Check that the results differ and the worker finishes. Try the demo and CSV export before sharing the URL.
