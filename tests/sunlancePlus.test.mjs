import { test } from "node:test";
import assert from "node:assert/strict";
import cart from "../src/carts/sunlancePlus.ts";
import { play } from "./play.mjs";
import { gfx } from "../src/display.ts";

test("Sunlance+ supply pips track single bolts and delivery needs no contact", () => {
  const g = play(cart);
  g.hold("", 16);
  for (let hp = 6; hp > 0; hp--) {
    const frame = g.sample();
    const row = frame.slice(24 * 128 + 59, 24 * 128 + 70);
    assert.equal(row.filter((p) => p === 0).length, hp);
    g.hold("A");
    g.hold("", 14);
  }
  assert.equal(g.score, 100);
});

test("Sunlance+ allows a late approach from either edge and a missed pod expires", () => {
  for (const edge of ["L", "R"]) {
    const g = play(cart);
    g.hold(edge, 60);
    g.hold(edge === "L" ? "R" : "L", 22);
    g.hold("A", 38);
    assert.equal(g.score, 100);
  }
  const miss = play(cart);
  miss.hold("", 121);
  assert.equal(miss.score, 0);
});

test("all three pods, 26 kills and the carrier are attainable with arrows and Z alone", () => {
  const g = play(cart);
  for (let t = 0; t <= 1287; t++) {
    g.hold(t < 50 ? "A" : Math.floor((t + 20) / 40) % 2 ? "AL" : "AR");
    if (t % 10 === 0) g.sample();
  }
  assert.equal(g.score, 3240);
  assert.equal(g.final, undefined);
  g.hold("", 58);
  const frame = g.sample();
  for (const x of [34, 37, 40]) assert.equal(frame[6 * 128 + x], 1);
});

test("Sunlance+ music and effects overlap and recover from a suspended clock", () => {
  const game = cart.create(),
    scheduled = [];
  const api = {
    input: Object.fromEntries(
      ["left", "right", "up", "down", "a", "b", "gameMenu"].map((k) => [
        k,
        { held: k === "a", pressed: false },
      ]),
    ),
    setScore() {},
    vibrate() {},
    sequencer: {
      time: 0,
      generation: 0,
      schedule(note, when) {
        assert.ok(when >= this.time);
        if (note.waveform !== "noise")
          assert.ok(Number.isFinite(note.frequency));
        scheduled.push(note);
      },
    },
  };
  game.init(api);
  for (let t = 0; t < 270; t++) {
    if (t === 68) api.sequencer.generation++;
    api.sequencer.time = t / 30 + (t >= 68 ? 30 : 0);
    game.update(api, 1 / 30);
    if (t === 68) scheduled.length = 0;
  }
  assert.ok(scheduled.some((n) => n.attack === 5));
  assert.ok(scheduled.some((n) => n.endFrequency === 530));
  game.draw(gfx);
});
