"use client";
import { useState } from "react";
import {
  FlaskConical,
  BookOpen,
  Play,
  RotateCcw,
  Eye,
  AudioWaveform,
} from "lucide-react";
import { useSim, type View } from "@/state/playback";
import { Controls } from "@/components/Controls";
import { Channel } from "@/components/Channel";
import { Select } from "@/components/common";
import { Stats, Analytics } from "@/components/Analytics";
import { Comparison, Outcome } from "@/components/Comparison";
import { Lab } from "@/components/Lab";
import { Learn } from "@/components/Learn";

function Logo() {
  return (
    <div className="brand">
      <svg
        width="39"
        height="39"
        viewBox="0 0 42 42"
        fill="none"
        aria-hidden="true"
      >
        <g stroke="currentColor" strokeWidth="2.5">
          <ellipse
            cx="21"
            cy="21"
            rx="9"
            ry="20"
            transform="rotate(45 21 21)"
          />
          <ellipse
            cx="21"
            cy="21"
            rx="9"
            ry="20"
            transform="rotate(-45 21 21)"
          />
        </g>
        <circle cx="21" cy="21" r="3.4" fill="currentColor" />
      </svg>
      Qubit<span>BB84 Protocol</span>
    </div>
  );
}
export default function Page() {
  const [lab, setLab] = useState(false),
    [learn, setLearn] = useState(false);
  const status = useSim((s) => s.status),
    view = useSim((s) => s.view),
    revision = useSim((s) => s.revision),
    seed = useSim((s) => s.settings.seed),
    demo = useSim((s) => !!s.demo);
  const pause = () => {
    if (status === "Running") useSim.getState().toggle();
  };
  return (
    <>
      <header>
        <div className="wrap">
          <Logo />
          <nav>
            <button
              className={!lab ? "chosen" : ""}
              onClick={() => setLab(false)}
            >
              <AudioWaveform size={18} />
              Simulator
            </button>
            <button
              className={lab ? "chosen" : ""}
              onClick={() => {
                pause();
                setLab(true);
              }}
            >
              <FlaskConical size={17} />
              Experiment Lab
            </button>
          </nav>
          <div className="actions">
            <button
              className="learn"
              onClick={() => {
                pause();
                setLearn(true);
              }}
            >
              <BookOpen size={17} />
              Learn BB84
            </button>
            <button
              className="demo"
              disabled={status === "Preparing"}
              onClick={() => {
                setLab(false);
                void useSim.getState().start(1, true);
              }}
            >
              <Play size={14} fill="currentColor" />
              Run Live Demo
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        <div hidden={lab}>
          <div className="title">
            <div className="flex items-center gap-4 flex-wrap">
              <h1>Quantum Key Distribution</h1>
              <span className={"status " + status}>
                <i />
                {status}
              </span>
              {view === "Observer" && seed !== undefined && (
                <small className="gold">Educational seed {seed}</small>
              )}
            </div>
            <div className="flex gap-2 items-center">
              <Select
                icon={<Eye size={17} />}
                label="Perspective"
                value={view + (view === "Observer" ? " View" : "’s View")}
                options={[
                  "Observer View",
                  "Alice’s View",
                  "Bob’s View",
                  "Eve’s View",
                ]}
                onChange={(v) =>
                  useSim.setState({ view: v.split(/[’ ]/)[0] as View })
                }
                disabled={demo}
              />
              <button className="secondary" onClick={useSim.getState().reset}>
                <RotateCcw size={15} />
                {demo ? "Exit demo" : "Reset"}
              </button>
            </div>
          </div>
          <div className="layout">
            <Channel />
            <Controls />
          </div>
          <Outcome key={"out" + revision} />
          <Stats />
          <Comparison key={revision} />
          {!lab && <Analytics />}
        </div>
        <div hidden={!lab}>
          <Lab active={lab} />
        </div>
      </main>
      {learn && <Learn close={() => setLearn(false)} />}
    </>
  );
}
