import type { Cart, CartAPI, GfxAPI, Sound, Bit } from "../types";

type Step = { pitch: number; shape: number };
type Layer = { level: number; length: number; steps: (Step | null)[] };
type Pattern = { bpm: number; swing: number; layers: Layer[] };
type Clock = NonNullable<CartAPI["sequencer"]>;
const voices = ["Lead", "Bass", "Bell", "Kit"];
const names = ["Kite", "Dusk", "Relay", "Sketch 1", "Sketch 2", "Sketch 3"];
const hits = ["Kick", "Snare", "Hat", "Open", "Zap", "Clap"];
const shapes = ["Short", "Long", "Glide", "Double"];
const rhythms = ["Soft", "Hit", "Roll", "Triple"];
const scale = [0, 2, 3, 5, 7, 9, 10];
const wrap = (n: number, length: number) => (n + length) % length;
const clamp = (n: number, min: number, max: number) =>
  Math.min(max, Math.max(min, n));
function midi(ch: number, p: number) {
  return [62, 38, 74][ch]! + scale[p % 7]! + Math.floor(p / 7) * 12;
}
function label(ch: number, p: number) {
  if (ch === 3) return hits[p]!;
  const n = midi(ch, p);
  return (
    ["C", "C+", "D", "D+", "E", "F", "F+", "G", "G+", "A", "A+", "B"][n % 12]! +
    (Math.floor(n / 12) - 1)
  );
}

// The letters a to f continue the scale above degree 9. A dot is a rest.
function make(slot: number): Pattern {
  const parts =
    [
      [
        "4..7.9.4..2.0.2.",
        "0..0..4.5..3..0.",
        "0.2.4.7.4.2.3.2.",
        "0.2.1.220.2.1.23",
      ],
      [
        "7...4..2..3..0..",
        "0.....3.5...2...",
        "4..7..9...4..",
        "0...2..01...2..3",
      ],
      [
        "0.24.57.4.92.3..",
        "0.0..46.5.3..20.",
        "4...7..2..6.",
        "022.5.220.241.25",
      ],
    ][slot] ?? [];
  return {
    bpm: [126, 86, 149][slot] ?? 120,
    swing: [0, 12, 6][slot] ?? 0,
    layers: voices.map((_, ch) => {
      const part = parts[ch] ?? "................";
      return {
        length: part.length,
        level: [3, 3, 2, 3][ch]!,
        steps: Array.from({ length: 16 }, (_, i) => {
          const code = part[i];
          if (!code || code === ".") return null;
          const pitch = parseInt(code, 16);
          const shape =
            ch === 3
              ? i === 15 && slot === 2
                ? 2
                : 1
              : slot === 1
                ? 1
                : ch === 0 && i === 5
                  ? 2
                  : ch === 2 && i === 0
                    ? 3
                    : 0;
          return { pitch, shape };
        }),
      };
    }),
  };
}
function valid(p: Pattern) {
  const between = (n: number, a: number, b: number) =>
    Number.isInteger(n) && n >= a && n <= b;
  return (
    p &&
    between(p.bpm, 60, 180) &&
    between(p.swing, 0, 30) &&
    Array.isArray(p.layers) &&
    p.layers.length === 4 &&
    p.layers.every(
      (v, ch) =>
        v &&
        between(v.length, 1, 16) &&
        between(v.level, 0, 4) &&
        Array.isArray(v.steps) &&
        v.steps.length === 16 &&
        v.steps.every(
          (n) =>
            n === null ||
            (n &&
              between(n.pitch, 0, ch === 3 ? 5 : 14) &&
              between(n.shape, 0, 3)),
        ),
    )
  );
}
function renderStep(
  clock: Clock,
  at: number,
  ch: number,
  n: Step,
  level: number,
  seconds: number,
) {
  if (!level) return;
  const play = (sound: Sound, delay = 0, vol = level) =>
    clock.schedule({ ...sound, volume: vol as 1 | 2 | 3 | 4 }, at + delay);
  if (ch === 3) {
    const repeats = [1, 1, 2, 3][n.shape]!;
    for (let j = 0; j < repeats; j++) {
      const offset = (j * seconds) / repeats;
      const vol = Math.max(1, level - (n.shape === 0 ? 1 : 0) - Number(j > 0));
      const duration = Math.min(
        [115, 106, 38, 185, 120, 70][n.pitch]!,
        (seconds * 1400) / repeats,
      );
      const noise: Sound = { waveform: "noise", duration, decay: duration };
      switch (n.pitch) {
        case 0:
          play(
            {
              frequency: 218,
              endFrequency: 48,
              duration,
              decay: duration,
              duty: 0.25,
            },
            offset,
            vol,
          );
          play({ waveform: "noise", duration: 10, decay: 10 }, offset, 1);
          break;
        case 1:
          play(noise, offset, vol);
          play(
            { frequency: 270, endFrequency: 142, duration, decay: duration },
            offset,
            1,
          );
          break;
        case 4:
          play(
            {
              frequency: 1300,
              endFrequency: 120,
              duration,
              duty: 0.125,
              decay: duration,
            },
            offset,
            vol,
          );
          break;
        case 5:
          play(noise, offset, vol);
          play(noise, offset + 0.023, 1);
          break;
        default:
          play(noise, offset, Math.min(vol, 2));
      }
    }
  } else {
    const f = 440 * 2 ** ((midi(ch, n.pitch) - 69) / 12);
    const length = seconds * 1000 * [0.72, 1.85, 1.1, 0.42][n.shape]!;
    const tone: Sound = {
      frequency: n.shape === 2 ? f * 0.75 : f,
      endFrequency: f,
      duty: ([0.25, 0.125, 0.5] as const)[ch]!,
      attack: 3,
      decay: length * (ch === 2 ? 0.96 : 0.63),
      duration: length,
      vibrato: n.shape === 1 ? f * 0.009 : 0,
    };
    play(tone);
    if (n.shape === 3) play(tone, seconds / 2, Math.max(1, level - 1));
    if (ch === 2)
      play(
        {
          ...tone,
          frequency: f * 2.005,
          endFrequency: f * 2.005,
          duration: length * 0.55,
          decay: length * 0.52,
        },
        0,
        1,
      );
  }
}

type Mode = "grid" | "mix" | "loops" | "reset";
function create() {
  let patterns = names.map((_, i) => make(i)),
    slot = 0,
    ch = 0,
    pos = 0,
    mode: Mode = "grid",
    choice = 0;
  let failed = false,
    notice = "",
    ttl = 0;
  const brush: Step[] = [
    { pitch: 4, shape: 0 },
    { pitch: 0, shape: 1 },
    { pitch: 2, shape: 1 },
    { pitch: 0, shape: 1 },
  ];
  const song = () => patterns[slot]!,
    layer = () => song().layers[ch]!;
  let playing = false,
    beat = -1,
    next = 0,
    at = 0,
    time = 0,
    generation = 0,
    silent = false;
  const pending: { beat: number; at: number }[] = [];
  let modifier: "a" | "b" | null = null,
    held = 0,
    used = false,
    latched = false,
    repeat = 0;
  const message = (v: string) => {
    notice = v;
    ttl = 32;
  };
  function save(api: CartAPI) {
    failed = !api.save?.(JSON.stringify({ slot, patterns }));
  }
  function init(api: CartAPI) {
    try {
      const data = JSON.parse(api.load?.() ?? "null");
      if (Array.isArray(data?.patterns)) {
        patterns = patterns.map((p, i) =>
          valid(data.patterns[i]) ? data.patterns[i] : p,
        );
        if (Number.isInteger(data.slot) && patterns[data.slot])
          slot = data.slot;
      }
    } catch {
      /* Malformed data starts with the factory loops. */
    }
  }
  function cancelGesture() {
    modifier = null;
    held = 0;
    latched = used = false;
    repeat = 0;
  }
  function transport(api: CartAPI) {
    api.sequencer?.stop();
    playing = !playing;
    beat = -1;
    next = 0;
    pending.length = 0;
    generation = api.sequencer?.generation ?? 0;
    silent = api.sequencer?.time == null;
    at = (api.sequencer?.time ?? time) + 0.015;
  }
  function tick(api: CartAPI, dt: number) {
    time += dt;
    const clock = api.sequencer;
    if (clock && generation !== clock.generation) {
      generation = clock.generation;
      playing = false;
      beat = -1;
      pending.length = 0;
      cancelGesture();
    }
    if (!playing) return;
    const now = clock?.time ?? time;
    if (silent !== (clock?.time == null) || now - at > 0.2) {
      silent = clock?.time == null;
      at = now + 0.015;
      pending.length = 0;
    }
    const p = song();
    // Each layer cycles independently. Keep lookahead short for live edits.
    while (at < now + 0.065) {
      const seconds =
        (15 / p.bpm) * (1 + ((next % 2 ? -1 : 1) * p.swing) / 100);
      if (clock && !silent)
        p.layers.forEach((v, i) => {
          const step = v.steps[next % v.length];
          if (step) renderStep(clock, at, i, step, v.level, seconds);
        });
      pending.push({ beat: next++, at });
      at += seconds;
    }
    while (pending.length && pending[0]!.at <= now)
      beat = pending.shift()!.beat;
  }
  function listen(api: CartAPI, step: Step) {
    const clock = api.sequencer;
    if (!clock || clock.time === null) return;
    if (!playing) {
      clock.stop();
      generation = clock.generation;
    }
    renderStep(
      clock,
      clock.time + 0.004,
      ch,
      step,
      playing ? 1 : 3,
      15 / song().bpm,
    );
  }
  function toggle(api: CartAPI) {
    const v = layer();
    if (v.steps[pos] && pos < v.length) {
      brush[ch] = { ...v.steps[pos]! };
      v.steps[pos] = null;
    } else {
      v.steps[pos] = { ...brush[ch]! };
      v.length = Math.max(v.length, pos + 1);
      if (!playing) listen(api, v.steps[pos]!);
    }
    save(api);
  }
  function change(api: CartAPI, x: number, y: number) {
    const v = layer(),
      n = { ...(v.steps[pos] ?? brush[ch]!) };
    n.pitch = wrap(n.pitch - y, ch === 3 ? hits.length : 15);
    n.shape = wrap(n.shape + x, 4);
    v.length = Math.max(v.length, pos + 1);
    brush[ch] = { ...n };
    v.steps[pos] = n;
    listen(api, n);
    save(api);
  }
  function update(api: CartAPI, dt: number) {
    tick(api, dt);
    if (ttl) ttl--;
    const { a, b, left, right, up, down } = api.input;
    const dirs = [up, down, left, right];
    let d = dirs.findIndex((k) => k.pressed);
    if (d < 0) {
      d = dirs.findIndex((k) => k.held);
      if (d < 0) repeat = 0;
      else if (repeat) {
        repeat--;
        d = -1;
      }
    }
    if (d !== -1) repeat = dirs[d]!.pressed ? 10 : 3;
    const x = d === 3 ? 1 : d === 2 ? -1 : 0,
      y = d === 1 ? 1 : d === 0 ? -1 : 0;
    if (mode === "reset") {
      if (a.pressed) {
        patterns[slot] = make(slot);
        save(api);
        mode = "grid";
        pos = 0;
        message("Loop restored");
      } else if (b.pressed) mode = "mix";
      return;
    }
    if (mode === "loops") {
      if (x || y) choice = wrap(choice + (x || y), patterns.length);
      if (a.pressed) {
        slot = choice;
        pos = 0;
        mode = "grid";
        save(api);
        message(names[slot]!);
      } else if (b.pressed) mode = "grid";
      return;
    }
    if (mode === "mix") {
      if (b.pressed) {
        mode = "grid";
        return;
      }
      if (y) choice = wrap(choice + y, 6);
      const p = song(),
        v = layer();
      if (choice === 5 && a.pressed) {
        mode = "reset";
        return;
      }
      const delta = x || Number(a.pressed);
      if (!delta) return;
      switch (choice) {
        case 0:
          p.bpm = clamp(p.bpm + delta, 60, 180);
          break;
        case 1:
          p.swing = clamp(p.swing + delta * 2, 0, 30);
          break;
        case 2:
          v.level = wrap(v.level + delta, 5);
          break;
        case 3:
          v.length = 1 + wrap(v.length - 1 + delta, 16);
          break;
        case 4:
          // Rotate only the audible part. Hidden steps survive length changes.
          if (delta > 0) v.steps.unshift(v.steps.splice(v.length - 1, 1)[0]!);
          else {
            const first = v.steps.shift()!;
            v.steps.splice(v.length - 1, 0, first);
          }
          break;
        default:
          return;
      }
      save(api);
      return;
    }
    if (latched && (a.pressed || b.pressed)) {
      cancelGesture();
      return;
    }
    if (!modifier && (a.pressed || b.pressed)) {
      modifier = a.pressed ? "a" : "b";
      held = 0;
      used = false;
      ttl = 0;
    }
    if (modifier) {
      const key = api.input[modifier];
      if (key.held) held++;
      if (d !== -1 && (key.held || key.pressed || latched)) {
        used = true;
        if (modifier === "a") change(api, x, y);
        else if (x) ch = wrap(ch + x, 4);
        else {
          mode = y < 0 ? "mix" : "loops";
          choice = y < 0 ? 0 : slot;
          cancelGesture();
          return;
        }
      }
      if (!key.held && !latched) {
        if (!used && held >= 10) {
          latched = true;
          return;
        }
        if (!used) {
          if (modifier === "a") toggle(api);
          else transport(api);
        }
        cancelGesture();
      }
      return;
    }
    if (d !== -1) {
      pos = wrap((pos % 4) + x, 4) + 4 * wrap(Math.floor(pos / 4) + y, 4);
      ttl = 0;
    }
  }
  function draw(g: GfxAPI) {
    const p = song(),
      v = layer();
    const center = (s: string, y: number, color: Bit = 1, k = 1) =>
      g.text(s, Math.round(64 - 3 * k * s.length), y, color, k);
    const fill = (x: number, y: number, w: number, h: number, c: Bit = 1) =>
      g.rect(x, y, w, h, c, true);
    const footer = (s: string) => {
      fill(0, 115, 128, 13);
      center(failed ? "Save failed" : s, 118, 0);
    };
    if (mode === "reset") {
      center("Restore?", 10, 1, 2);
      center(names[slot]!, 40);
      center(slot < 3 ? "Reload demo loop?" : "Clear all layers?", 63);
      center("Edits will be lost.", 83);
      footer("A Yes   B Cancel");
      return;
    }
    if (mode === "mix" || mode === "loops") {
      const mixer = mode === "mix";
      center(mixer ? "Mix" : "Loops", 3, 1, 2);
      center(mixer ? voices[ch] + " / " + names[slot] : "A Pick   B Back", 22);
      const items = mixer
        ? [
            "Tempo       " + p.bpm,
            "Swing       " + p.swing + "%",
            "Level       " + (v.level || "Off"),
            "Steps       " + v.length,
            "Shift       < >",
            "Reset loop",
          ]
        : names.map(
            (name, i) =>
              (slot === i ? "> " : "  ") + name.padEnd(10) + patterns[i]!.bpm,
          );
      items.forEach((s, i) => {
        const y = 36 + i * 13;
        if (i === choice) fill(4, y - 2, 120, 12);
        g.text(s, 12, y, i === choice ? 0 : 1);
      });
      footer(
        mixer
          ? choice === 5
            ? "A Reset   B Back"
            : "< > Change  B Back"
          : "3 demos  3 sketches",
      );
      return;
    }
    const editing = modifier === "a" && (held >= 10 || used || latched);
    const options = modifier === "b" && (held >= 10 || used || latched);
    const selected = v.steps[pos] ?? brush[ch]!;
    g.text(voices[ch]!, 3, 3);
    for (let j = 0; j < 4; j++) {
      const layer = p.layers[j]!;
      const active =
        beat >= 0 && layer.steps[beat % layer.length] && layer.level;
      const x = 34 + j * 9;
      if (active) fill(x, 3, 7, 7);
      else g.rect(x, 3, 7, 7);
      if (j === ch) fill(x, 11, 7, 2);
    }
    g.text((playing ? "> " : "  ") + p.bpm, 94, 3);
    // Filled pitch marks, an inverted playback pad and corner brackets
    // distinguish the note, the clock and the cursor even when they coincide.
    for (let i = 0; i < 16; i++) {
      const x = 2 + (i % 4) * 31,
        y = 16 + Math.floor(i / 4) * 20;
      const play = beat >= 0 && beat % v.length === i;
      const c: Bit = play ? 0 : 1,
        n = v.steps[i];
      if (play) {
        fill(x + 1, y + 1, 29, 17);
        if (!n) fill(x + 14, y + 8, 3, 3, 0);
      } else if (i >= v.length) {
        for (let j = 3; j < 26; j += 5) g.line(x + j, y + 11, x + j + 4, y + 7);
      } else if (n) g.rect(x + 3, y + 3, 25, 13);
      else fill(x + 14, y + 8, 3, 3);
      if (n && i < v.length) {
        if (ch === 3) {
          if (n.pitch === 0) {
            g.circle(x + 15, y + 9, 5, c, true);
            g.circle(x + 15, y + 9, 2, play ? 1 : 0, true);
          } else if (n.pitch === 1) {
            for (let j = 0; j < 3; j++) fill(x + 9, y + 5 + 3 * j, 13, 2, c);
          } else if (n.pitch === 2 || n.pitch === 3) {
            g.line(x + 11, y + 5, x + 19, y + 13, c);
            g.line(x + 19, y + 5, x + 11, y + 13, c);
            if (n.pitch === 3) g.circle(x + 15, y + 9, 5, c);
          } else g.text(n.pitch === 4 ? "Z" : "C", x + 13, y + 6, c);
          if (n.shape !== 1)
            g.text(n.shape === 0 ? "-" : String(n.shape), x + 21, y + 6, c);
        } else {
          const top = y + 11 - Math.round((n.pitch * 5) / 14);
          if (n.shape === 2) {
            for (let k = 0; k < 3; k++)
              g.line(x + 7, top + 1 + k, x + 23, top - 1 + k, c);
          } else {
            const len = n.shape === 1 ? 18 : n.shape === 3 ? 6 : 10;
            fill(n.shape === 3 ? x + 7 : x + 15 - len / 2, top, len, 3, c);
            if (n.shape === 3) fill(x + 17, top, 6, 3, c);
          }
        }
      }
      if (i === pos) {
        for (const a of [-1, 1])
          for (const b of [-1, 1]) {
            const u = x + 15 + a * 14,
              w = y + 9 + b * 8;
            for (let j = 0; j < 2; j++) {
              g.line(u, w - b * j, u - a * 6, w - b * j, c);
              g.line(u - a * j, w, u - a * j, w - b * 5, c);
            }
          }
      }
    }
    if (options) {
      center("Up Mix   Down Loops", 102);
      footer(latched ? "< > Layer   A Done" : "< > Change layer");
    } else if (editing) {
      center(
        label(ch, selected.pitch) +
          " / " +
          (ch === 3 ? rhythms : shapes)[selected.shape],
        101,
      );
      footer(latched ? "+- Tune <> FX A Done" : "Up/Dn Tune  < > FX");
    } else {
      const tag =
        pos >= v.length
          ? "Out"
          : v.steps[pos]
            ? label(ch, selected.pitch)
            : "--";
      g.text(ttl ? notice : names[slot]!, 3, 101);
      g.text(pos + 1 + "/" + v.length, 57, 101);
      g.text(v.level ? tag : "Off", 101, 101);
      footer(
        playing && silent
          ? "Muted   B Stop"
          : Math.floor(time / 4) % 2
            ? "Hold A/B and move"
            : playing
              ? "A Note     B Stop"
              : "A Note     B Play",
      );
    }
  }
  function page(label: string, lines: string[]) {
    return {
      label,
      draw(g: GfxAPI) {
        lines.forEach((s, i) => g.text(s, 4, 5 + 12 * i));
      },
    };
  }
  return {
    menuPages: [
      page("How to", [
        "Each row is a beat.",
        "Move to any pad.",
        "Tap A to add/cut.",
        "Tap B to play/stop.",
        "Hold A and move to",
        "tune. Hold B for",
        "layers and loops.",
        "Long press alone",
        "keeps controls open.",
      ]),
      page("Notes", [
        "Hold A + up/down",
        "for pitch or drum.",
        "Left/right changes",
        "the note shape.",
        "Higher marks play",
        "higher notes.",
        "Adding a step uses",
        "the last sound set",
        "on this layer.",
      ]),
      page("Layers", [
        "Hold B + left/right",
        "to switch layers.",
        "B + up opens mix.",
        "B + down picks loop.",
        "Set different step",
        "counts to make the",
        "layers drift apart.",
        "Level 0 mutes.",
        "Edits autosave.",
      ]),
    ],
    init,
    update,
    draw,
  };
}
const cart: Cart = {
  meta: { id: "loop-pad", title: "Loop Pad", author: "ai-steered", version: 1 },
  create,
};
export default cart;
