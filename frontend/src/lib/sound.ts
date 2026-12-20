import type { Move } from "chess.js";

export type SoundName = "move" | "capture" | "check" | "castle" | "gameover" | "correct" | "wrong";

let ctx: AudioContext | null = null;
let muted = false;

try {
  muted = localStorage.getItem("muted") === "1";
} catch {
}

function getCtx() {
  if (!ctx) ctx = new AudioContext();
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}


function tone(
  freq: number,
  at: number,
  dur: number,
  { type = "sine", vol = 0.25, endFreq = freq }: { type?: OscillatorType; vol?: number; endFreq?: number } = {}
) {
  const c = getCtx();
  const osc = c.createOscillator();
  const gain = c.createGain();
  const t = c.currentTime + at;

  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(endFreq, 1), t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

  osc.connect(gain).connect(c.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noise(at: number, dur: number, vol: number, filterFreq: number) {
  const c = getCtx();
  const buffer = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

  const src = c.createBufferSource();
  const filter = c.createBiquadFilter();
  const gain = c.createGain();
  const t = c.currentTime + at;

  src.buffer = buffer;
  filter.type = "lowpass";
  filter.frequency.value = filterFreq;
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

  src.connect(filter).connect(gain).connect(c.destination);
  src.start(t);
}

const sounds: Record<SoundName, () => void> = {
  move: () => {
    noise(0, 0.05, 0.35, 1800);
    tone(320, 0, 0.07, { type: "triangle", vol: 0.3, endFreq: 160 });
  },
  capture: () => {
    noise(0, 0.1, 0.6, 2600);
    tone(220, 0, 0.12, { type: "triangle", vol: 0.4, endFreq: 90 });
  },
  castle: () => {
    sounds.move();
    setTimeout(() => sounds.move(), 110);
  },
  check: () => {
    noise(0, 0.05, 0.3, 1800);
    tone(720, 0, 0.1, { vol: 0.2 });
    tone(720, 0.12, 0.12, { vol: 0.2 });
  },
  gameover: () => {
    tone(523, 0, 0.18, { vol: 0.25 });
    tone(392, 0.18, 0.18, { vol: 0.25 });
    tone(262, 0.36, 0.35, { vol: 0.25 });
  },
  correct: () => {
    tone(660, 0, 0.1, { vol: 0.2 });
    tone(880, 0.1, 0.18, { vol: 0.2 });
  },
  wrong: () => {
    tone(200, 0, 0.25, { type: "sawtooth", vol: 0.15, endFreq: 140 });
  },
};

export function playSound(name: SoundName) {
  if (muted) return;
  try {
    sounds[name]();
  } catch {
  }
}

// pick the right sound for a move that chess.js has just made
export function soundForMove(move: Move): SoundName {
  if (move.san.includes("+") || move.san.includes("#")) return "check";
  if (move.captured) return "capture";
  if (move.flags.includes("k") || move.flags.includes("q")) return "castle";
  return "move";
}

export function isMuted() {
  return muted;
}

export function setMuted(value: boolean) {
  muted = value;
  try {
    localStorage.setItem("muted", value ? "1" : "0");
  } catch {
  }
}
