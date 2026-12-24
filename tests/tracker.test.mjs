import { test } from "node:test";
import assert from "node:assert/strict";
import tracker from "../src/carts/tracker.ts";
import { gfx, bits } from "../src/display.ts";

function open(saved = null) {
  const app = tracker.create();
  const notes = [];
  const clock = {
    time: 0,
    generation: 0,
    schedule(sound, time) {
      notes.push({ sound, time });
    },
    stop() {
      this.generation++;
      notes.length = 0;
    },
  };
  const api = {
    sequencer: clock,
    load: () => saved,
    save(data) {
      saved = data;
      return true;
    },
  };
  app.init(api);
  function tick(key = "") {
    api.input = Object.fromEntries(
      ["up", "down", "left", "right", "a", "b"].map((k, i) => [
        k,
        { pressed: key === "UDLRAB"[i], held: false },
      ]),
    );
    app.update(api, 1 / 30);
    clock.time += 1 / 30;
  }
  function taps(keys) {
    for (const k of keys) {
      tick(k);
      tick();
    }
  }
  function step(n) {
    for (let i = 0; i < n; i++) tick();
  }
  function screen() {
    const labels = [];
    gfx.clear();
    app.draw({
      ...gfx,
      text(s, ...rest) {
        labels.push(s);
        gfx.text(s, ...rest);
      },
    });
    const first = bits.slice();
    gfx.clear();
    app.draw(gfx);
    assert.deepEqual(first, bits);
    return labels.join(" ");
  }
  return { clock, taps, tick, step, screen, notes, save: () => saved };
}
test("Each demo loops on the audio clock with simultaneous melody, accompaniment and percussion", () => {
  for (const [i, bpm] of [134, 84, 108].entries()) {
    const g = open();
    g.taps("D".repeat(i) + "A");
    const period = (32 * 60) / bpm;
    g.step(Math.ceil(period * 30) + 3);
    const voices = g.notes.filter((n) => n.time === g.notes[0].time);
    assert.ok(voices.length >= 3);
    assert.ok(g.notes.some((n) => n.sound.waveform === "noise"));
    assert.ok(g.notes.some((n) => n.sound.vibrato > 0));
    assert.ok(g.notes.some((n) => n.sound.endFrequency));
    assert.ok(
      g.notes.some((n) => Math.abs(n.time - g.notes[0].time - period) < 1e-8),
    );
    assert.ok(
      g.notes.every(
        (n) =>
          n.sound.duration > 0 &&
          (n.sound.waveform === "noise" || n.sound.frequency > 0),
      ),
    );
    g.taps("A");
    g.step(10);
    assert.equal(g.notes.length, 0);
  }
});
test("Single-voice playback never overlaps and host interruption cancels the transport", () => {
  const g = open();
  g.taps("AD");
  g.step(160);
  assert.ok(g.notes.length > 50);
  for (let i = 1; i < g.notes.length; i++) {
    const prior = g.notes[i - 1];
    assert.ok(prior.time + prior.sound.duration / 1000 <= g.notes[i].time);
  }
  g.clock.stop();
  g.step(20);
  assert.equal(g.notes.length, 0);
  assert.match(g.screen(), /Paused/);
});
test("A blank sketch can be composed, reloaded, played and erased", () => {
  const g = open("bad data");
  g.taps("DDDB");
  g.screen();
  g.taps("AUR");
  assert.match(g.screen(), /Hold/);
  g.taps("A");
  const copy = open(g.save());
  copy.taps("DDDA");
  assert.equal(copy.notes.length, 1);
  assert.ok(Math.abs(copy.notes[0].sound.frequency - 554.365) < 0.01);
  const edit = open(g.save());
  edit.taps("DDDBAB");
  assert.equal(JSON.parse(edit.save())[3].rows[0][0], null);
});
test("Copy bars across slots, adjust tempo, swing, length and a level, then restore demo", () => {
  const g = open();
  g.taps("BBUUUUA"); // tools -> copy
  g.taps("DDA"); // song list
  g.taps("DDDBB");
  g.taps("DDDRDRDRDL"); // tempo, swing, bars, lead
  g.taps("DDAD"); // paste then move to song list
  const [original, , , copy] = JSON.parse(g.save());
  assert.equal(copy.bpm, 121);
  assert.equal(copy.swing, 1);
  assert.equal(copy.bars, 2);
  assert.equal(copy.levels[0], 2);
  assert.deepEqual(copy.rows.slice(0, 16), original.rows.slice(0, 16));
  g.taps("AUUUBAB"); // back to first song, erase lead
  assert.equal(JSON.parse(g.save())[0].rows[0][0], null);
  g.taps("BUAA");
  assert.deepEqual(JSON.parse(g.save())[0], original);
});
