import type { Cart, CartAPI, GfxAPI, Sound } from "../types";

type Cell = { note: number; fx: number };
type Row = (Cell | null)[];
type Song = {
  bpm: number;
  swing: number;
  bars: number;
  levels: number[];
  rows: Row[];
};
const titles = ["Neon Pier", "Low Orbit", "Copper Fox", "Sketch 1", "Sketch 2"];
const channels = ["Lead", "Keys", "Bass", "Drum"];
const effects = ["Pluck", "Hold", "Vibrato", "Scoop", "Echo", "Octaves"];
const drums = [
  "Kick",
  "Snare",
  "Hat",
  "Open hat",
  "Tom",
  "Clap",
  "Crash",
  "Kick+hat",
];
const tags = ["KIK", "SNR", "HAT", "OPN", "TOM", "CLP", "CRS", "K+H"];
const wrap = (v: number, n: number) => (v + n) % n;
const pad = (n: number) => String(n).padStart(2, "0");
const pitch = (n: number) =>
  ["C", "C+", "D", "D+", "E", "F", "F+", "G", "G+", "A", "A+", "B"][n % 12]! +
  (Math.floor(n / 12) - 1);
const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);
const empty = (bpm = 120, swing = 0, bars = 1): Song => ({
  bpm,
  swing,
  bars,
  levels: [3, 2, 3, 3],
  rows: Array.from({ length: 128 }, () => [null, null, null, null]),
});

// Each bar is a 16th-note grid. Scale degrees are semitone offsets from
// the chord root. Dots in the percussion part are rests.
function demo(id: number) {
  if (id >= 3) return empty();
  const song = empty([134, 84, 108][id]!, [0, 6, 16][id]!, 8);
  const chords = [
    [
      [45, 3],
      [41, 4],
      [48, 4],
      [43, 4],
      [45, 3],
      [41, 4],
      [50, 3],
      [40, 4],
    ],
    [
      [38, 3],
      [34, 4],
      [41, 4],
      [36, 4],
      [38, 3],
      [43, 3],
      [34, 4],
      [36, 4],
    ],
    [
      [40, 3],
      [45, 3],
      [40, 3],
      [47, 4],
      [43, 4],
      [45, 3],
      [47, 4],
      [40, 3],
    ],
  ][id]!;
  // Original lead phrases, written as step, MIDI pitch and articulation.
  const leads = [
    [
      "0:76:1 3:72 5:76 6:79 10:81:4 14:79",
      "0:77:2 6:76 8:72 11:69:3 14:72",
      "0:76:1 3:79 6:84:3 10:83 12:79:4",
      "0:74:1 4:71 7:74 9:79:2 15:80",
      "0:81:3 3:76 5:72 7:76 10:81:5 14:84",
      "0:81:2 6:79 8:77 11:76:4 14:72",
      "0:74:1 3:77 6:81:5 10:84 12:81 14:77",
      "0:76:2 5:71 7:74 10:68:1 14:71 15:74",
    ],
    [
      "0:69:2 6:65:4 12:62:1",
      "4:65:1 10:69:4",
      "0:72:2 8:69:1 13:67:4",
      "2:64:1 8:62:4 14:60",
      "0:65:3 4:69:2 11:72:4",
      "0:70:2 6:67:4 12:62:1",
      "2:65:2 9:69:4 15:67",
      "0:64:2 7:67:4 12:60:1",
    ],
    [
      "0:64 2:67 3:69 5:71:3 8:67 11:64 14:62",
      "0:60:1 4:64 6:67 9:69:3 12:72 14:69",
      "0:71:1 4:67 7:64 10:62 12:64:5",
      "2:63 5:66 8:71:3 11:69 14:66",
      "0:67 2:71 4:74 7:79:1 12:74 14:71",
      "0:72:1 4:69 7:67 8:64 11:60 14:64",
      "0:66:3 4:69 6:71 8:75 10:78:1 14:75",
      "0:76:2 6:71 9:67 12:64:4",
    ],
  ][id]!;
  const beats = [
    ["7.2.1.227.2.1.23", "7.2.1.227.271.23", "7.2.1.227..71441"],
    ["0...2...1...2...", "0..02...1..02.3.", "0...2.401...4.42"],
    ["7.2.5.20.02.5.32", "7.205.2.7.2052.2", "7.2.5.207.2.5144"],
  ][id]!;
  chords.forEach(([base, third], bar) => {
    const put = (step: number, ch: number, note: number, fx = 0) => {
      song.rows[bar * 16 + step]![ch] = { note, fx };
    };
    for (const event of leads[bar]!.split(" ")) {
      const [step, note, fx] = event.split(":").map(Number);
      put(step!, 0, note!, fx);
    }
    const root = base!,
      triad = [root + 12, root + 12 + third!, root + 19, root + 24];
    const keys =
      id === 0
        ? [0, 1, 2, 3, 2, 1, 2, 1]
        : id === 1
          ? [0, 2, 1, 3]
          : [1, 2, 3, 2];
    keys.forEach((v, i) =>
      put(
        i * (id === 0 ? 2 : 4) + (id === 0 ? 1 : id === 2 ? 2 : 0),
        1,
        triad[v]!,
        id === 1 ? 4 : 0,
      ),
    );
    const bass =
      id === 0
        ? [0, 3, 6, 8, 11, 14]
        : id === 1
          ? [0, 8]
          : [0, 3, 6, 9, 12, 15];
    bass.forEach((step, i) =>
      put(
        step,
        2,
        root + (i === 2 ? 7 : i === 4 ? 12 : 0),
        id === 1 ? 2 : step % 8 === 0 ? 1 : 0,
      ),
    );
    const rhythm = beats[bar === 7 ? 2 : bar % 2]!;
    [...rhythm].forEach((hit, i) => {
      if (hit !== ".") put(i, 3, Number(hit));
    });
    if (bar === 4) put(0, 3, 6);
  });
  return song;
}
function valid(value: unknown): value is Song {
  const s = value as Song;
  const range = (n: number, min: number, max: number) =>
    Number.isInteger(n) && n >= min && n <= max;
  return (
    !!s &&
    range(s.bpm, 60, 200) &&
    range(s.swing, 0, 30) &&
    range(s.bars, 1, 8) &&
    Array.isArray(s.levels) &&
    s.levels.length === 4 &&
    s.levels.every((n) => range(n, 0, 4)) &&
    Array.isArray(s.rows) &&
    s.rows.length === 128 &&
    s.rows.every(
      (row) =>
        Array.isArray(row) &&
        row.length === 4 &&
        row.every(
          (v, ch) =>
            v === null ||
            (v &&
              range(v.note, ch === 3 ? 0 : 24, ch === 3 ? 7 : 95) &&
              range(v.fx, 0, ch === 3 ? 0 : 5)),
        ),
    )
  );
}
function restore(raw: string | null) {
  const songs = titles.map((_, i) => demo(i));
  if (raw)
    try {
      const data = JSON.parse(raw);
      if (Array.isArray(data))
        songs.forEach((_, i) => {
          if (valid(data[i])) songs[i] = data[i];
        });
    } catch {
      /* Leave the factory patterns intact. */
    }
  return songs;
}

type Clock = NonNullable<CartAPI["sequencer"]>;
function sound(
  clock: Clock,
  when: number,
  ch: number,
  cell: Cell,
  volume: number,
  step: number,
) {
  if (!volume) return;
  const voice = (s: Sound, offset = 0, gain = volume) =>
    clock.schedule({ ...s, volume: gain as 1 | 2 | 3 | 4 }, when + offset);
  const soft = Math.max(1, volume - 1);
  const noise = (duration: number, offset = 0, gain = soft) =>
    voice({ waveform: "noise", duration, decay: duration }, offset, gain);
  const { note, fx } = cell;
  if (ch === 3) {
    switch (note) {
      case 7:
      case 0:
        if (note === 7) noise(38, 0, 1);
        voice({
          frequency: 155,
          endFrequency: 41,
          duty: 0.5,
          duration: 116,
          attack: 2,
          decay: 102,
        });
        break;
      case 1:
        voice(
          { frequency: 205, endFrequency: 125, duration: 64, decay: 63 },
          0,
          soft,
        );
        noise(122, 0, volume);
        break;
      case 2:
        noise(39, 0, 1);
        break;
      case 3:
        noise(160);
        break;
      case 4:
        voice({
          frequency: 285,
          endFrequency: 78,
          duration: 174,
          decay: 165,
          duty: 0.25,
        });
        break;
      case 5:
        noise(22);
        noise(26, 0.024);
        noise(105, 0.046);
        break;
      case 6:
        noise(470, 0, volume);
        break;
    }
    return;
  }
  const f = hz(note);
  const duty = [0.25, 0.125, 0.5] as const;
  const tone = (freq: number, duration: number, offset = 0, gain = volume) =>
    voice(
      {
        frequency: freq,
        duty: duty[ch]!,
        duration,
        attack: fx === 2 ? 18 : 3,
        decay: duration * (fx === 1 ? 0.4 : 0.8),
        vibrato: fx === 2 ? freq * 0.014 : 0,
      },
      offset,
      gain,
    );
  const ms = step * 1000;
  if (fx === 3)
    voice({
      frequency: f * 0.75,
      endFrequency: f,
      duration: ms * 0.35,
      duty: duty[ch]!,
      attack: 3,
      decay: 6,
    });
  if (fx === 4) {
    tone(f, ms * 0.9, step * 1.5, soft);
    tone(f, ms * 0.8, step * 3, 1);
  }
  if (fx === 5) {
    for (let i = 0; i < 4; i++)
      tone(f * (i % 2 ? 2 : 1), ms * 0.42, step * 0.5 * i);
    return;
  }
  tone(f, ms * [0.85, 1.9, 3.8, 1.35, 1, 1][fx]!, fx === 3 ? step * 0.35 : 0);
}
type Mode = "songs" | "grid" | "cell" | "tools" | "reset";

// Approximate one oscillator by time-sharing the row. Each event gets a
// separate slot, including noise percussion, with a short decay at its end.
function singleVoice(
  clock: Clock,
  when: number,
  row: Row,
  levels: number[],
  span: number,
) {
  const active = [3, 2, 1, 0].filter((i) => row[i] && levels[i]);
  if (!active.length) return;
  const slice = span / active.length;
  active.forEach((i, j) => {
    const cell = row[i]!,
      duration = 1000 * slice * 0.94;
    const volume = levels[i] as 1 | 2 | 3 | 4;
    const envelope = { volume, duration, attack: 1, decay: duration * 0.65 };
    if (i === 3) {
      if ([0, 4, 7].includes(cell.note))
        clock.schedule(
          {
            ...envelope,
            frequency: cell.note === 4 ? 280 : 165,
            endFrequency: 48,
          },
          when,
        );
      else clock.schedule({ ...envelope, waveform: "noise" }, when);
    } else {
      const f = hz(cell.note);
      clock.schedule(
        {
          ...envelope,
          frequency: cell.fx === 3 ? f * 0.75 : f,
          endFrequency: f,
          duty: ([0.25, 0.125, 0.5] as const)[i]!,
        },
        when + j * slice,
      );
    }
  });
}
function create() {
  let songs: Song[] = [],
    slot = 0,
    mode: Mode = "songs",
    row = 0,
    ch = 0,
    tool = 0,
    repeat = 0;
  let draft: Cell = { note: 60, fx: 0 },
    mono = false,
    clipboard: Row[] | null = null,
    failed = false,
    loop = false;
  const last = [72, 64, 40, 0];
  let playing = false,
    nextTime = 0,
    nextRow = 0,
    generation = 0,
    virtual = 0,
    muted = false;
  const pending: { row: number; at: number }[] = [];
  const levels = [0, 0, 0, 0];
  let status = "",
    ttl = 0;
  const song = () => songs[slot]!;
  const bar = () => Math.floor(row / 16);
  const size = () => song().bars * 16;
  const info = (text: string) => {
    status = text;
    ttl = 32;
  };
  function save(api: CartAPI) {
    failed = !api.save?.(JSON.stringify(songs));
  }
  function stop(api: CartAPI) {
    api.sequencer?.stop();
    playing = false;
    pending.length = 0;
    levels.fill(0);
  }
  function start(api: CartAPI) {
    stop(api);
    mode = "grid";
    playing = true;
    ttl = 0;
    generation = api.sequencer?.generation ?? 0;
    nextRow = row;
    muted = api.sequencer?.time == null;
    nextTime = (api.sequencer?.time ?? virtual) + 0.018;
  }
  function preview(api: CartAPI) {
    const clock = api.sequencer;
    if (!clock || clock.time === null) return;
    clock.stop();
    sound(
      clock,
      clock.time + 0.005,
      ch,
      draft,
      song().levels[ch]!,
      15 / song().bpm,
    );
  }
  function music(api: CartAPI, dt: number) {
    virtual += dt;
    for (let i = 0; i < 4; i++) levels[i] = Math.max(0, levels[i]! - dt * 3);
    if (!playing) return;
    const clock = api.sequencer;
    if (clock && generation !== clock.generation) {
      playing = false;
      pending.length = 0;
      info("Paused");
      return;
    }
    const silent = clock?.time == null;
    const now = clock?.time ?? virtual;
    // Queue slightly ahead of the audio clock. The LCD follows audible
    // onsets, not the lookahead pointer. Rebase after stalls or audio unlock.
    if (muted !== silent || now - nextTime > 0.25) {
      muted = silent;
      nextTime = now + 0.018;
      nextRow = row;
      pending.length = 0;
    }
    const s = song(),
      step = 15 / s.bpm;
    while (nextTime < now + 0.105) {
      const r = nextRow;
      const duration = step * (1 + ((r % 2 ? -1 : 1) * s.swing) / 100);
      if (clock && !silent) {
        if (mono) singleVoice(clock, nextTime, s.rows[r]!, s.levels, duration);
        else
          s.rows[r]!.forEach((v, i) => {
            if (v) sound(clock, nextTime, i, v, s.levels[i]!, step);
          });
      }
      pending.push({ row: r, at: nextTime });
      nextTime += duration;
      nextRow = loop
        ? Math.floor(r / 16) * 16 + ((r + 1) % 16)
        : (r + 1) % size();
    }
    while (pending.length && pending[0]!.at <= now) {
      row = pending.shift()!.row;
      s.rows[row]!.forEach((v, i) => {
        if (v) levels[i] = s.levels[i]! / 4;
      });
    }
  }
  function update(api: CartAPI, dt: number) {
    music(api, dt);
    if (ttl) ttl--;
    const { up, down, left, right, a, b } = api.input;
    const keys = [up, down, left, right];
    let d = keys.findIndex((k) => k.pressed);
    if (d < 0) {
      d = keys.findIndex((k) => k.held);
      if (d === -1) repeat = 0;
      else if (repeat) {
        repeat--;
        d = -1;
      }
    }
    if (d !== -1) repeat = keys[d]!.pressed ? 10 : 2;
    const dx = d === 3 ? 1 : d === 2 ? -1 : 0,
      dy = d === 1 ? 1 : d === 0 ? -1 : 0;
    const s = song();
    switch (mode) {
      case "songs":
        if (dx || dy) slot = wrap(slot + (dy || dx), songs.length);
        if (a.pressed || b.pressed) {
          row = ch = tool = 0;
          loop = false;
          mode = "grid";
          ttl = 0;
          if (a.pressed) start(api);
        }
        return;
      case "grid":
        if (b.pressed) {
          mode = playing ? "songs" : "tools";
          stop(api);
          tool = 0;
          ttl = 0;
          return;
        }
        if (playing) {
          if (a.pressed) {
            stop(api);
            info("A Edit   B Menu");
            return;
          }
          if (dx) {
            row = wrap(bar() + dx, s.bars) * 16;
            start(api);
          }
          if (dy < 0) {
            loop = !loop;
            info(loop ? "Loop this bar" : "Loop song");
          }
          if (dy > 0) {
            mono = !mono;
            start(api);
            info(mono ? "One voice" : "Full mix");
          }
          return;
        }
        if (dx || dy) ttl = 0;
        ch = wrap(ch + dx, 4);
        row = wrap(row + dy, size());
        if (a.pressed) {
          draft = { ...(s.rows[row]![ch] ?? { note: last[ch]!, fx: 0 }) };
          mode = "cell";
          preview(api);
        }
        return;
      case "cell":
        if (b.pressed) {
          stop(api);
          s.rows[row]![ch] = null;
          save(api);
          mode = "grid";
          return;
        }
        if (ch === 3) draft.note = wrap(draft.note + (dx || -dy), drums.length);
        else {
          draft.note = Math.min(95, Math.max(24, draft.note - dy));
          draft.fx = wrap(draft.fx + dx, effects.length);
        }
        if (dx || dy) preview(api);
        if (a.pressed) {
          s.rows[row]![ch] = { ...draft };
          last[ch] = draft.note;
          save(api);
          mode = "grid";
          row = wrap(row + 1, size());
        }
        return;
      case "reset":
        if (a.pressed) {
          stop(api);
          songs[slot] = demo(slot);
          save(api);
          row = 0;
          mode = "grid";
          info("Restored");
        } else if (b.pressed) mode = "tools";
        return;
      case "tools": {
        if (b.pressed) {
          mode = "grid";
          ttl = 0;
          return;
        }
        if (dy) {
          tool = wrap(tool + dy, 11);
          ttl = 0;
        }
        const adjust = dx || Number(a.pressed);
        if (!adjust) return;
        switch (tool) {
          case 0:
            if (a.pressed) start(api);
            return;
          case 1:
            row = wrap(bar() + adjust, s.bars) * 16;
            return;
          case 2:
            loop = !loop;
            return;
          case 3:
            s.bpm = 60 + wrap(s.bpm - 60 + adjust, 141);
            break;
          case 4:
            s.swing = wrap(s.swing + adjust, 31);
            break;
          case 5:
            s.bars = 1 + wrap(s.bars - 1 + adjust, 8);
            row %= size();
            break;
          case 6:
            s.levels[ch] = wrap(s.levels[ch]! + adjust, 5);
            break;
          case 7:
            if (a.pressed) {
              clipboard = s.rows
                .slice(bar() * 16, bar() * 16 + 16)
                .map((r) => r.slice());
              info("Bar copied");
            }
            return;
          case 8:
            if (!a.pressed) return;
            if (!clipboard) {
              info("Copy a bar first");
              return;
            }
            s.rows.splice(bar() * 16, 16, ...clipboard.map((r) => r.slice()));
            info("Bar pasted");
            break;
          case 9:
            if (a.pressed) {
              mode = "songs";
              stop(api);
            }
            return;
          case 10:
            if (a.pressed) mode = "reset";
            return;
        }
        save(api);
      }
    }
  }
  function draw(g: GfxAPI) {
    const s = song();
    const center = (v: string, y: number, k = 1, color: 0 | 1 = 0) =>
      g.text(v, Math.round(64 - 3 * k * v.length), y, color, k);
    const barFill = (y: number, h: number, c: 0 | 1 = 0) =>
      g.rect(0, y, 128, h, c, true);
    const footer = (msg: string) => {
      barFill(114, 14, 0);
      center(failed ? "Save failed" : ttl ? status : msg, 117, 1, 1);
    };
    const name = (n: number) => {
      const label = pitch(n);
      return label.length === 2 ? label[0] + "-" + label[1] : label;
    };
    g.clear(1);
    if (mode === "songs") {
      g.pet(4, 5, 1, 0);
      center("Tracker", 3, 2);
      for (let i = 0; i < 4; i++)
        g.rect(
          110 + i * 4,
          15 - [6, 12, 8, 4][i]!,
          2,
          [6, 12, 8, 4][i]!,
          0,
          true,
        );
      center(slot < 3 ? "Demo tracks" : "Your tracks", 23);
      titles.forEach((v, i) => {
        const y = 37 + i * 15,
          c = i === slot ? 1 : 0;
        if (c) barFill(y - 3, 13);
        g.text(c ? ">" : pad(i + 1), 3, y, c);
        g.text(v, 20, y, c);
        g.text(songs[i]!.bpm + "", 105, y, c);
      });
      footer("A Play    B Edit");
      return;
    }
    if (mode === "reset") {
      center("Reset?", 13, 2);
      center(titles[slot]!, 41);
      center(slot < 3 ? "Restore original?" : "Clear all bars?", 61);
      center("Edits will be lost.", 78);
      footer("A Reset   B Cancel");
      return;
    }
    if (mode === "tools") {
      const options = [
        "Play from row",
        "Go to bar     " + pad(bar() + 1),
        "Loop       " + (loop ? "Bar" : "Song"),
        "Tempo        " + s.bpm,
        "Swing        " + s.swing + "%",
        "Song bars     " + s.bars,
        channels[ch] + " level    " + (s.levels[ch] || "Off"),
        "Copy bar",
        "Paste bar",
        "Song list",
        slot < 3 ? "Reset demo" : "Clear song",
      ];
      center("Controls", 4, 2);
      const first = Math.min(4, Math.max(0, tool - 3));
      options.slice(first, first + 7).forEach((v, i) => {
        const active = first + i === tool,
          y = 24 + i * 13;
        if (active) g.rect(0, y - 2, 123, 12, 0, true);
        g.text((active ? "> " : "  ") + v, 2, y, active ? 1 : 0);
      });
      g.rect(125, 22, 2, 90, 0);
      g.rect(124, 22 + 8 * tool, 4, 10, 0, true);
      footer(
        tool >= 1 && tool <= 6 ? "< > Change  B Back" : "A Pick    B Back",
      );
      return;
    }
    if (mode === "cell") {
      center(channels[ch] + "   " + pad(bar() + 1) + "." + pad(row % 16), 5);
      barFill(18, 34);
      center(ch === 3 ? drums[draft.note]! : name(draft.note), 27, 2, 1);
      center(ch === 3 ? "Pick drum" : "Up/down pitch", 60);
      if (ch !== 3) {
        center("< " + effects[draft.fx] + " >", 78);
        center("Left/right effect", 94);
      } else center("Arrows to listen", 84);
      footer("A Set   B Erase");
      return;
    }
    g.text(playing ? (mono ? "1" : ">") : "*", 2, 3, 0);
    g.text(titles[slot]!, 12, 3, 0);
    g.text(bar() + 1 + "/" + s.bars, 77, 3, 0);
    g.text(String(s.bpm), 107, 3, 0);
    const start = Math.min(size() - 8, Math.max(0, row - 3));
    for (let i = 0; i < 4; i++) {
      const x = 21 + 27 * i;
      g.text(s.levels[i] ? channels[i]! : "Off", x, 15, 0);
      g.rect(x, 24, 23, 2, 0, true);
      if (playing) g.rect(x, 24, Math.floor(23 * (1 - levels[i]!)), 2, 1, true);
    }
    for (let i = 0; i < 8; i++) {
      const y = 29 + i * 10,
        r = start + i,
        active = r === row;
      if (active) barFill(y - 1, 10);
      g.text(pad(r % 16), 1, y, active ? 1 : 0);
      if (r % 4 === 0) g.rect(14, y, 3, 7, active ? 1 : 0, true);
      s.rows[r]!.forEach((cell, j) => {
        const x = 21 + j * 27,
          selected = active && !playing && j === ch;
        const color = active && !selected ? 1 : 0;
        if (selected) g.rect(x - 2, y - 1, 25, 9, 1, true);
        if (!cell) {
          for (let a = 0; a < 3; a++)
            g.rect(x + 1 + 6 * a, y + 3, 2, 1, color, true);
        } else {
          g.text(j === 3 ? tags[cell.note]! : name(cell.note), x, y, color);
          if (cell.fx) g.rect(x + 19, y + 1, 2, 5, color, true);
        }
      });
    }
    g.line(0, 111, 127, 111, 0);
    g.rect(0, 110, Math.ceil((128 * ((row % 16) + 1)) / 16), 2, 0, true);
    footer(
      playing
        ? muted
          ? "Muted   A Stop"
          : Math.floor(virtual / 4) % 2
            ? loop
              ? "Loop on   Down Mono"
              : mono
                ? "Up Loop   Down Mix"
                : "Up Loop   Down Mono"
            : "A Stop    B Songs"
        : "A Edit     B Menu",
    );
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
        "Pick a song.",
        "A play or stop.",
        "B list while playing",
        "In grid: arrows pick",
        "a note. A edits it.",
        "B opens controls.",
        "While playing: L/R",
        "skip bars. Up loops.",
        "Down: mono or mix.",
      ]),
      page("Notes", [
        "Up/down pitch.",
        "Left/right effect.",
        "A set and advance.",
        "B erase the note.",
        "Dot marks an effect.",
        "Sharp notes use +.",
        "16 rows per bar.",
        "4 rows per beat.",
        "Edits autosave.",
      ]),
      page("Mix", [
        "B in grid: controls.",
        "Select a column to",
        "adjust its level.",
        "Zero mutes a voice.",
        "Copy and paste bars",
        "between songs.",
        "Reset returns demos.",
        "Home sets volume.",
      ]),
    ],
    init(api: CartAPI) {
      songs = restore(api.load?.() ?? null);
    },
    update,
    draw,
  };
}
const cart: Cart = {
  meta: { id: "tracker", title: "Tracker", author: "ai-steered", version: 1 },
  create,
};
export default cart;
