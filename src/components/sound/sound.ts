/**
 * The site's sounds: very quiet, made on the fly with Web Audio (no files),
 * and off until the visitor turns them on. Anything on the page asks for one
 * with `cue(name)`; while sound is off that costs nothing and plays nothing.
 */

export type Cue = "tick";

const KEY = "quantex:sound";
let enabled = false;
let loaded = false;
let context: AudioContext | null = null;
let out: GainNode | null = null;
let lastTick = 0;
const listeners = new Set<(on: boolean) => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    enabled = window.localStorage.getItem(KEY) === "on";
  } catch {
    enabled = false;
  }
}

export function soundOn(): boolean {
  load();
  return enabled;
}

/** Turn sound on or off (call from a click, so the browser lets audio start). */
export function setSound(on: boolean) {
  load();
  enabled = on;
  try {
    window.localStorage.setItem(KEY, on ? "on" : "off");
  } catch {
    // Private mode: it lasts this visit.
  }
  if (on) void ensure()?.resume();
  else void context?.suspend();
  listeners.forEach((fn) => fn(on));
}

export function onSound(fn: (on: boolean) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function ensure(): AudioContext | null {
  if (context) return context;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  context = new Ctor();
  out = context.createGain();
  out.gain.value = 0.5;
  out.connect(context.destination);
  return context;
}

/** A struck glass partial: a sine that rings and fades. */
function ping(ctx: AudioContext, at: number, freq: number, gain: number, decay: number) {
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(freq, at);
  env.gain.setValueAtTime(0, at);
  env.gain.linearRampToValueAtTime(gain, at + 0.004);
  env.gain.exponentialRampToValueAtTime(0.0001, at + decay);
  osc.connect(env).connect(out!);
  osc.start(at);
  osc.stop(at + decay + 0.05);
}

/** Play a cue, if sound is on. */
export function cue(name: Cue) {
  load();
  if (!enabled || document.hidden) return;
  const ctx = ensure();
  if (!ctx || !out) return;
  if (ctx.state !== "running") void ctx.resume();
  const now = ctx.currentTime + 0.01;
  if (name === "tick") {
    // A section turning to the front: a small glass tick (never more than a few a second).
    if (now - lastTick < 0.12) return;
    lastTick = now;
    ping(ctx, now, 2350, 0.035, 0.22);
    ping(ctx, now, 3910, 0.012, 0.12);
  }
}
