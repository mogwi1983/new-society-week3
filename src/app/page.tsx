"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type DrumType =
  | "kick"
  | "snare"
  | "hihat"
  | "clap"
  | "tomLow"
  | "tomHigh"
  | "rim"
  | "cowbell"
  | "shaker"
  | "ride"
  | "crash"
  | "bass"
  | "pluck"
  | "zap"
  | "perc"
  | "bongo";

type Pad = {
  id: string;
  label: string;
  type: DrumType;
  color: string;
};

const PADS: Pad[] = [
  { id: "kick", label: "Kick", type: "kick", color: "#ff1e56" },
  { id: "snare", label: "Snare", type: "snare", color: "#00f5d4" },
  { id: "hihat", label: "Hi-Hat", type: "hihat", color: "#f15bb5" },
  { id: "clap", label: "Clap", type: "clap", color: "#fee440" },
  { id: "tomLow", label: "Low Tom", type: "tomLow", color: "#00bbf9" },
  { id: "tomHigh", label: "High Tom", type: "tomHigh", color: "#9b5de5" },
  { id: "rim", label: "Rim", type: "rim", color: "#00ff85" },
  { id: "cowbell", label: "Cowbell", type: "cowbell", color: "#ff9f1c" },
  { id: "shaker", label: "Shaker", type: "shaker", color: "#7b2cbf" },
  { id: "ride", label: "Ride", type: "ride", color: "#2ec4b6" },
  { id: "crash", label: "Crash", type: "crash", color: "#3a86ff" },
  { id: "bass", label: "Bass Hit", type: "bass", color: "#fb5607" },
  { id: "pluck", label: "Pluck", type: "pluck", color: "#06d6a0" },
  { id: "zap", label: "Zap", type: "zap", color: "#ff006e" },
  { id: "perc", label: "Perc", type: "perc", color: "#c77dff" },
  { id: "bongo", label: "Bongo", type: "bongo", color: "#ffd166" },
];

const STEPS = 8;

const clampAtLeast = (value: number, minimum: number) =>
  Number.isFinite(value) ? Math.max(value, minimum) : minimum;

export default function Home() {
  const audioContextRef = useRef<AudioContext | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [activeStep, setActiveStep] = useState<number | null>(null);
  const [activePads, setActivePads] = useState<Record<string, boolean>>({});
  const [bpm, setBpm] = useState(116);
  const [sequence, setSequence] = useState<boolean[][]>(() =>
    PADS.map((_, rowIdx) =>
      Array.from({ length: STEPS }, (_, stepIdx) =>
        rowIdx % 4 === stepIdx % 4 && rowIdx < 4
      )
    )
  );

  const stepIntervalMs = useMemo(() => clampAtLeast((60_000 / bpm) / 2, 60), [bpm]);

  const getAudioContext = useCallback(() => {
    if (!audioContextRef.current) {
      audioContextRef.current = new window.AudioContext();
    }
    if (audioContextRef.current.state === "suspended") {
      void audioContextRef.current.resume();
    }
    return audioContextRef.current;
  }, []);

  const triggerPadAnimation = useCallback((padId: string) => {
    setActivePads((prev) => ({ ...prev, [padId]: true }));
    window.setTimeout(() => {
      setActivePads((prev) => ({ ...prev, [padId]: false }));
    }, 240);
  }, []);

  const createNoiseBuffer = (audioCtx: AudioContext, length: number) => {
    const buffer = audioCtx.createBuffer(1, length, audioCtx.sampleRate);
    const data = buffer.getChannelData(0);
    let seed = 18_941;
    for (let i = 0; i < length; i += 1) {
      seed = (seed * 16_807) % 2_147_483_647;
      data[i] = (seed / 2_147_483_647) * 2 - 1;
    }
    return buffer;
  };

  const playDrum = useCallback(
    (type: DrumType, accent = 1) => {
    const audioCtx = getAudioContext();
    const now = audioCtx.currentTime;
    const output = audioCtx.createGain();
    output.gain.value = 0.8 * accent;
    output.connect(audioCtx.destination);

    const addOsc = (
      wave: OscillatorType,
      startFreq: number,
      endFreq: number,
      duration: number,
      gainPeak: number
    ) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(endFreq, 30), now + duration);
      gain.gain.setValueAtTime(gainPeak, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(output);
      osc.start(now);
      osc.stop(now + duration);
    };

    const addNoise = (
      duration: number,
      highpass: number,
      lowpass: number,
      gainPeak: number
    ) => {
      const source = audioCtx.createBufferSource();
      source.buffer = createNoiseBuffer(audioCtx, Math.floor(audioCtx.sampleRate * duration));
      const hp = audioCtx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = highpass;
      const lp = audioCtx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = lowpass;
      const gain = audioCtx.createGain();
      gain.gain.setValueAtTime(gainPeak, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      source.connect(hp);
      hp.connect(lp);
      lp.connect(gain);
      gain.connect(output);
      source.start(now);
      source.stop(now + duration);
    };

      switch (type) {
        case "kick":
          addOsc("sine", 160, 45, 0.42, 1.3);
          addOsc("triangle", 90, 42, 0.25, 0.35);
          break;
        case "snare":
          addNoise(0.2, 1100, 9000, 0.95);
          addOsc("triangle", 220, 120, 0.16, 0.5);
          break;
        case "hihat":
          addNoise(0.08, 5000, 14000, 0.65);
          break;
        case "clap":
          addNoise(0.14, 900, 8000, 0.9);
          window.setTimeout(() => addNoise(0.08, 1200, 8000, 0.5), 24);
          window.setTimeout(() => addNoise(0.05, 1500, 8000, 0.35), 45);
          break;
        case "tomLow":
          addOsc("sine", 150, 72, 0.33, 0.95);
          break;
        case "tomHigh":
          addOsc("sine", 240, 120, 0.24, 0.85);
          break;
        case "rim":
          addOsc("square", 900, 420, 0.05, 0.32);
          break;
        case "cowbell":
          addOsc("square", 620, 600, 0.11, 0.4);
          addOsc("square", 860, 810, 0.1, 0.28);
          break;
        case "shaker":
          addNoise(0.09, 4500, 13000, 0.35);
          break;
        case "ride":
          addNoise(0.22, 4000, 12000, 0.45);
          addOsc("triangle", 530, 480, 0.14, 0.14);
          break;
        case "crash":
          addNoise(0.42, 1600, 12000, 0.8);
          break;
        case "bass":
          addOsc("sawtooth", 95, 42, 0.36, 0.65);
          break;
        case "pluck":
          addOsc("triangle", 470, 200, 0.18, 0.55);
          break;
        case "zap":
          addOsc("sawtooth", 1200, 200, 0.15, 0.42);
          break;
        case "perc":
          addOsc("square", 360, 190, 0.08, 0.3);
          addNoise(0.06, 1900, 9000, 0.24);
          break;
        case "bongo":
          addOsc("sine", 310, 155, 0.18, 0.7);
          break;
        default:
          break;
      }
    },
    [getAudioContext]
  );

  const triggerPad = useCallback(
    (pad: Pad, accent = 1) => {
      playDrum(pad.type, accent);
      triggerPadAnimation(pad.id);
    },
    [playDrum, triggerPadAnimation]
  );

  const playStep = useCallback(
    (step: number) => {
      PADS.forEach((pad, padIndex) => {
        if (sequence[padIndex][step]) {
          triggerPad(pad, 0.8);
        }
      });
    },
    [sequence, triggerPad]
  );

  useEffect(
    () => () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
      if (audioContextRef.current) {
        void audioContextRef.current.close();
      }
    },
    []
  );

  useEffect(() => {
    if (!isPlaying) {
      return;
    }

    if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }

    intervalRef.current = setInterval(() => {
      setActiveStep((prev) => {
        const nextStep = prev === null ? 0 : (prev + 1) % STEPS;
        playStep(nextStep);
        return nextStep;
      });
    }, stepIntervalMs);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [isPlaying, playStep, stepIntervalMs]);

  const toggleSequencerCell = (row: number, col: number) => {
    setSequence((prev) =>
      prev.map((rowSteps, rowIndex) =>
        rowIndex === row
          ? rowSteps.map((value, colIndex) => (colIndex === col ? !value : value))
          : rowSteps
      )
    );
  };

  const handlePlayClick = () => {
    setIsPlaying((prev) => {
      const next = !prev;
      if (!next) {
        setActiveStep(null);
      }
      return next;
    });
  };

  return (
    <main className="min-h-screen bg-[#080810] text-white">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-8 sm:px-8">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
              Neon Drum Machine
            </h1>
            <p className="mt-1 text-sm text-fuchsia-200/80">
              16 synth pads + 8-step sequencer, fully client-side.
            </p>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 backdrop-blur-sm">
            <label className="block text-xs uppercase tracking-[0.14em] text-cyan-200">
              BPM: {bpm}
            </label>
            <input
              type="range"
              min={72}
              max={156}
              value={bpm}
              onChange={(event) => setBpm(Number(event.target.value))}
              className="mt-2 h-1.5 w-40 accent-fuchsia-400"
            />
          </div>
        </header>

        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {PADS.map((pad) => {
            const isActive = Boolean(activePads[pad.id]);
            return (
              <button
                key={pad.id}
                type="button"
                onClick={() => triggerPad(pad)}
                className={`neon-pad relative h-24 overflow-hidden rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-left transition duration-100 active:scale-[0.98] ${
                  isActive ? "is-active" : ""
                }`}
                style={
                  {
                    "--pad-color": pad.color,
                    boxShadow: `0 0 0 1px ${pad.color}44, 0 0 24px ${pad.color}30`,
                  } as React.CSSProperties
                }
              >
                <span className="block text-xs uppercase tracking-[0.14em] text-white/70">
                  {pad.type}
                </span>
                <span className="mt-1 block text-lg font-semibold text-white">{pad.label}</span>
              </button>
            );
          })}
        </section>

        <section className="rounded-2xl border border-white/10 bg-black/40 p-4 shadow-[0_0_60px_rgba(126,34,206,0.15)] sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-4">
            <h2 className="text-sm font-semibold uppercase tracking-[0.18em] text-cyan-200/90">
              Step Sequencer (8 beats)
            </h2>
            <button
              type="button"
              onClick={handlePlayClick}
              className={`rounded-lg px-4 py-2 text-sm font-semibold tracking-wide transition ${
                isPlaying
                  ? "bg-fuchsia-500 text-white shadow-[0_0_22px_rgba(217,70,239,0.6)]"
                  : "bg-cyan-400 text-black shadow-[0_0_22px_rgba(34,211,238,0.55)]"
              }`}
            >
              {isPlaying ? "Stop Loop" : "Play Loop"}
            </button>
          </div>

          <div className="overflow-x-auto">
            <div className="min-w-[760px]">
              <div className="mb-2 grid grid-cols-[130px_repeat(8,minmax(0,1fr))] gap-2 px-1">
                <div />
                {Array.from({ length: STEPS }, (_, idx) => (
                  <div
                    key={`step-head-${idx}`}
                    className={`rounded-md py-1 text-center text-xs font-bold ${
                      activeStep === idx ? "bg-fuchsia-500/80 text-white" : "bg-white/10 text-white/70"
                    }`}
                  >
                    {idx + 1}
                  </div>
                ))}
              </div>
              <div className="space-y-2">
                {PADS.map((pad, rowIdx) => (
                  <div
                    key={`row-${pad.id}`}
                    className="grid grid-cols-[130px_repeat(8,minmax(0,1fr))] items-center gap-2"
                  >
                    <span className="truncate pr-2 text-sm font-medium text-white/80">
                      {pad.label}
                    </span>
                    {Array.from({ length: STEPS }, (_, colIdx) => {
                      const isOn = sequence[rowIdx][colIdx];
                      const isCurrent = activeStep === colIdx;
                      return (
                        <button
                          key={`${pad.id}-${colIdx}`}
                          type="button"
                          onClick={() => toggleSequencerCell(rowIdx, colIdx)}
                          className={`h-9 rounded-md border transition ${
                            isOn
                              ? "border-transparent text-black shadow-[0_0_16px_var(--pad-color)]"
                              : "border-white/15 bg-white/5 text-white/20 hover:bg-white/10"
                          } ${isCurrent ? "ring-1 ring-fuchsia-300/70" : ""}`}
                          style={
                            isOn
                              ? ({
                                  "--pad-color": pad.color,
                                  backgroundColor: `${pad.color}cc`,
                                } as React.CSSProperties)
                              : undefined
                          }
                          aria-label={`Toggle ${pad.label} on step ${colIdx + 1}`}
                        >
                          {isOn ? "●" : "○"}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
