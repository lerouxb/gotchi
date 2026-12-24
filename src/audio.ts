import type { Note, Sound } from "./types";

export const levels = ["OFF", "LOW", "MED", "HIGH"];
const stored = Number(localStorage.getItem("pip.volume") ?? 1);
export let volume = levels[stored] ? stored : 1;
export let vibration = localStorage.getItem("pip.motor") !== "false";
let ctx: AudioContext | undefined;
const voices = new Set<() => void>();
const timers = new Set<number>();

const speakerKey = "pip.speaker.v1";
const profiles = ["4000", "2400", "flat"] as const;
type Profile = (typeof profiles)[number];
const storedProfile = localStorage.getItem(speakerKey);
export let speaker = profiles.find((p) => p === storedProfile) ?? "4000";

// Approximate a small passive sounder. These are listening presets, pending
// measurements of a selected transducer mounted in the actual enclosure.
export function createOutput(c: BaseAudioContext, initial: Profile) {
  const input = c.createGain();
  const paths = profiles.map((profile) => {
    const mix = c.createGain();
    mix.gain.value = profile === initial ? 1 : 0;
    mix.connect(c.destination);
    if (profile === "flat") {
      input.connect(mix);
    } else {
      const resonance = Number(profile);
      const bass = c.createBiquadFilter();
      bass.type = "highpass";
      bass.frequency.value = resonance * 0.3;
      // Web Audio expresses high/low-pass Q in dB, peaking Q as a ratio.
      bass.Q.value = -3;
      const peak = c.createBiquadFilter();
      peak.type = "peaking";
      peak.frequency.value = resonance;
      peak.Q.value = 5;
      peak.gain.value = 9;
      const treble = c.createBiquadFilter();
      treble.type = "lowpass";
      treble.frequency.value = resonance * 1.8;
      treble.Q.value = -3;
      const trim = c.createGain();
      trim.gain.value = 0.5;
      input
        .connect(bass)
        .connect(peak)
        .connect(treble)
        .connect(trim)
        .connect(mix);
    }
    return { profile, mix };
  });
  return {
    input,
    select(next: Profile) {
      // Crossfade the running paths without interrupting scheduled notes.
      for (const { profile, mix } of paths) {
        mix.gain.setTargetAtTime(
          profile === next ? 1 : 0,
          c.currentTime,
          0.006,
        );
      }
    },
  };
}

let output: ReturnType<typeof createOutput> | undefined;
export function selectSpeaker(value: string) {
  const profile = profiles.find((p) => p === value);
  if (!profile || profile === speaker) return;
  speaker = profile;
  output?.select(profile);
  localStorage.setItem(speakerKey, profile);
}

export function unlock() {
  if (!volume || !window.AudioContext) return;
  try {
    ctx ??= new AudioContext();
    output ??= createOutput(ctx, speaker);
    if (ctx.state === "suspended") void ctx.resume().catch(() => {});
  } catch {
    /* Sound is optional. */
  }
}

let generation = 0;
function silence() {
  generation++;
  for (const stop of voices) stop();
}
function stopMotor() {
  if (timers.size) navigator.vibrate?.(0);
  for (const id of timers) clearTimeout(id);
  timers.clear();
  document.body.classList.remove("buzz");
}
export function stop() {
  silence();
  stopMotor();
}
export function changeVolume(dir: number) {
  volume = (volume + dir + 4) % 4;
  if (!volume) silence();
  localStorage.setItem("pip.volume", String(volume));
}
export function toggleMotor() {
  vibration = !vibration;
  if (!vibration) stopMotor();
  localStorage.setItem("pip.motor", String(vibration));
}
export function vibrate(pattern: number | readonly number[]) {
  stopMotor();
  if (!vibration) return;
  const pulses = typeof pattern === "number" ? [pattern] : [...pattern];
  navigator.vibrate?.(pulses);
  let delay = 0;
  [...pulses, 0].forEach((ms, i) => {
    const id = window.setTimeout(() => {
      timers.delete(id);
      document.body.classList.toggle("buzz", i < pulses.length && i % 2 === 0);
    }, delay);
    timers.add(id);
    delay += ms;
  });
}

function schedule(c: AudioContext, n: Sound, start: number) {
  const level = (n.volume ?? 4) * [0, 0.012, 0.026, 0.05][volume]!;
  if (!level || (n.waveform !== "noise" && !n.frequency)) return;
  const gain = c.createGain();
  const sources: AudioScheduledSourceNode[] = [];
  const nodes: AudioNode[] = [gain];
  const end = start + n.duration / 1000;
  const a = n.attack ?? 0,
    d = n.decay ?? 0;
  const ratio = n.duration / Math.max(a + d, n.duration) / 1000;
  gain.gain.setValueAtTime(a ? 0 : level, start);
  if (a) gain.gain.linearRampToValueAtTime(level, start + a * ratio);
  if (d) {
    gain.gain.setValueAtTime(level, end - d * ratio);
    gain.gain.linearRampToValueAtTime(0, end);
  }
  gain.connect(output?.input ?? c.destination);
  if (n.waveform === "noise") {
    const src = c.createBufferSource();
    src.buffer = c.createBuffer(
      1,
      Math.ceil((c.sampleRate * n.duration) / 1000),
      c.sampleRate,
    );
    const data = src.buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    src.connect(gain);
    sources.push(src);
  } else {
    const osc = c.createOscillator();
    const duty = n.duty ?? 0.5;
    if (duty === 0.5) osc.type = "square";
    else {
      const real = Float32Array.from({ length: 65 }, (_, i) =>
        i ? Math.sin(Math.PI * i * duty) / i : 0,
      );
      osc.setPeriodicWave(c.createPeriodicWave(real, new Float32Array(65)));
    }
    osc.frequency.setValueAtTime(n.frequency, start);
    osc.frequency.linearRampToValueAtTime(n.endFrequency ?? n.frequency, end);
    osc.connect(gain);
    sources.push(osc);
    if (n.vibrato) {
      const lfo = c.createOscillator(),
        depth = c.createGain();
      lfo.frequency.value = 6;
      depth.gain.value = n.vibrato;
      lfo.connect(depth).connect(osc.frequency);
      sources.push(lfo);
      nodes.push(depth);
    }
  }
  function dispose() {
    if (!voices.delete(dispose)) return;
    for (const src of sources) {
      src.onended = null;
      src.stop();
      src.disconnect();
    }
    for (const node of nodes) node.disconnect();
  }
  voices.add(dispose);
  sources[0]!.onended = dispose;
  for (const source of sources) {
    source.start(start);
    source.stop(end);
  }
}

export function play(notes: readonly Note[]) {
  silence();
  if (!ctx || !volume) return;
  let start = ctx.currentTime;
  for (const note of notes) {
    const n: Sound =
      "duration" in note ? note : { frequency: note[0], duration: note[1] };
    if (n.duration <= 0) continue;
    schedule(ctx, n, start);
    start += n.duration / 1000;
  }
}

// Unlike play(), a scheduled voice can overlap existing notes.
export const sequencer = {
  get time() {
    return ctx?.state === "running" && volume ? ctx.currentTime : null;
  },
  get generation() {
    return generation;
  },
  schedule(sound: Sound, time: number) {
    if (ctx && volume && sound.duration > 0) schedule(ctx, sound, time);
  },
  stop: silence,
};
