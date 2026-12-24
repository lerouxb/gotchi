import { test } from "node:test";
import assert from "node:assert/strict";
import loopPad from "../src/carts/loopPad.ts";
import { gfx, bits } from "../src/display.ts";

function open(saved = null) {
  const app = loopPad.create();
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
  let previous = "";
  function hold(keys = "", frames = 1) {
    for (let i = 0; i < frames; i++) {
      api.input = Object.fromEntries(
        ["up", "down", "left", "right", "a", "b"].map((k, j) => {
          const button = "UDLRAB"[j],
            held = keys.includes(button);
          return [k, { held, pressed: held && !previous.includes(button) }];
        }),
      );
      app.update(api, 1 / 30);
      previous = keys;
      clock.time += 1 / 30;
    }
  }
  function taps(keys) {
    for (const k of keys) {
      hold(k);
      hold();
    }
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
  return {
    clock,
    taps,
    hold,
    screen,
    notes,
    save: () => saved,
    state: () => JSON.parse(saved),
  };
}

test("Loop Pad edits a playing loop without restarting or silencing it", () => {
  const g = open();
  g.taps("B");
  g.hold("", 30);
  const start = g.clock.generation;
  assert.ok(g.notes.length > 10);
  g.taps("R");
  g.hold("A");
  g.hold("AU");
  g.hold("A");
  g.hold("AR");
  g.hold();
  assert.deepEqual(g.state().patterns[0].layers[0].steps[1], {
    pitch: 5,
    shape: 1,
  });
  g.hold("BL");
  g.hold();
  assert.match(g.screen(), /Kit/);
  assert.equal(g.clock.generation, start);
  const n = g.notes.length;
  g.hold("", 30);
  assert.ok(g.notes.length > n);
  g.clock.stop();
  g.hold("", 30);
  assert.equal(g.notes.length, 0);
  assert.match(g.screen(), /Play/);
});

test("One-finger operation opens held controls and can fill, save and restore an empty loop", () => {
  const g = open("malformed");
  g.hold("B", 14);
  g.hold();
  g.taps("D");
  assert.match(g.screen(), /Loops/);
  g.taps("DDDA");
  assert.equal(g.state().slot, 3);
  g.hold("A", 14);
  g.hold();
  g.taps("URA");
  assert.deepEqual(g.state().patterns[3].layers[0].steps[0], {
    pitch: 5,
    shape: 1,
  });
  const restored = open(g.save());
  assert.match(restored.screen(), /Sketch 1/);
  restored.taps("A");
  assert.equal(restored.state().patterns[3].layers[0].steps[0], null);
  restored.taps("A");
  assert.deepEqual(restored.state().patterns[3].layers[0].steps[0], {
    pitch: 5,
    shape: 1,
  });
});

test("Short layers wrap independently, keep hidden notes and rotate only active steps", () => {
  const g = open();
  g.hold("BD");
  g.hold();
  g.taps("DA");
  const before = g.state().patterns[1].layers[2];
  assert.equal(before.length, 13);
  g.hold("BR");
  g.hold();
  g.hold("BR");
  g.hold();
  g.hold("BU");
  g.hold();
  g.taps("DDDLDR");
  const after = g.state().patterns[1].layers[2];
  assert.equal(after.length, 12);
  assert.deepEqual(after.steps.slice(12), before.steps.slice(12));
  assert.deepEqual(after.steps[1], before.steps[0]);
  g.taps("BB");
  g.hold("", 86);
  const bells = g.notes.filter(
    (n) => n.sound.duty === 0.5 && n.sound.volume === 2,
  );
  assert.ok(
    bells.some((n) => Math.abs(n.time - bells[0].time - (12 * 15) / 86) < 1e-6),
  );
});

test("All factory loops play pitched and percussion voices and reset only after confirmation", () => {
  for (let i = 0; i < 3; i++) {
    const g = open();
    g.hold("BD");
    g.hold();
    g.taps("D".repeat(i) + "A");
    const before = g.save();
    g.taps("B");
    g.hold("", 110);
    assert.ok(g.notes.some((n) => n.sound.waveform === "noise"));
    assert.ok(g.notes.some((n) => n.sound.frequency > 0));
    g.taps("BA");
    g.hold("BU");
    g.hold();
    g.taps("UAB");
    assert.notEqual(g.save(), before);
    g.taps("AA");
    assert.equal(g.save(), before);
  }
});
