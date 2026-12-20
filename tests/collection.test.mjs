import { test } from "node:test";
import assert from "node:assert/strict";
import { play } from "./play.mjs";
import nightRun from "../src/carts/nightRun.ts";
import prism from "../src/carts/prism.ts";
import beatclub from "../src/carts/beatclub.ts";
import dicevale from "../src/carts/dicevale.ts";
import moonlinks from "../src/carts/moonlinks.ts";
import inkbay from "../src/carts/inkbay.ts";

test("Night Run accelerates, brakes and finishes after the banner", () => {
  const g = play(nightRun);
  const initial = g.sample();
  g.hold("A", 40);
  assert.notDeepEqual(initial, g.sample());
  g.hold("LB", 20);
  g.hold("", 1740);
  g.sample();
  assert.equal(g.final, undefined);
  g.hold("", 65);
  assert.ok(g.final > 0);
});

test("Prism allows long pauses, undo, and par solutions to all eight boards", () => {
  const g = play(prism);
  const solutions = [
    [12, [12]],
    [28, [20, 28]],
    [26, [26, 13, 10]],
    [26, [10, 26, 29]],
    [27, [51, 46, 41, 9]],
    [26, [17, 18, 5, 26, 44]],
    [25, [30, 54, 29, 38, 49, 35]],
    [28, [46, 28, 9, 12, 45, 22, 41]],
  ];
  for (const [i, [start, moves]] of solutions.entries()) {
    if (i === 0 || i === 3) g.taps("A");
    if (i === 3) {
      g.taps("AB");
      g.hold("", 3600);
    }
    let pos = start;
    for (const next of moves) {
      const dx = (next % 8) - (pos % 8),
        dy = Math.floor(next / 8) - Math.floor(pos / 8);
      g.taps(
        (dx < 0 ? "L" : "R").repeat(Math.abs(dx)) +
          (dy < 0 ? "U" : "D").repeat(Math.abs(dy)),
      );
      g.sample();
      g.taps("A");
      pos = next;
    }
    assert.equal(g.score, (i + 1) * 300);
    g.taps("A");
  }
  assert.equal(g.final, 2400);
});

test("Moon Links has a reachable cup on each course", () => {
  const g = play(moonlinks);
  for (const [charge, raise, landing] of [
    [29, 0, 64],
    [24, 0, 79],
    [40, 7, 105],
    [26, 0, 59],
    [40, 6, 77],
    [27, 0, 72],
  ]) {
    g.hold("AU", raise);
    g.hold("A", charge - raise);
    g.hold("", landing - charge + 1);
    g.sample();
    g.hold("", 60);
  }
  assert.equal(g.final, 2400);
});

test("Beat Club accepts a perfect performance through the encore", () => {
  const g = play(beatclub);
  let expected = 0;
  for (const [step, chart] of [
    [16, "A.A.A.A.B.B.B.B.A.B.A.B.A.A.B.B."],
    [12, "A.B.AA..B.A.BB..A.A.B.A.BB.A.AB."],
    [10, "AB.A.BA.AA.B.AB.B.AA.BB.AB.B.AA.B.A.B.A.BB.AA.B."],
  ]) {
    g.hold("A");
    g.hold("", 57);
    g.sample();
    let chain = 0;
    for (const key of chart) {
      g.hold(key);
      g.hold("", step - 1);
      if (key !== ".") expected += 50 + Math.min(++chain, 10) * 2;
      assert.equal(g.score, expected);
    }
    g.hold("", 17);
  }
  g.taps("A");
  assert.equal(g.final, expected);
});

test("Dice Vale can clear all three foes using the console seed and attack upgrades", () => {
  let seed = 1;
  const g = play(dicevale, () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  });
  let selected = 1;
  for (const guards of [
    [0, 0, 2],
    [0, 2, 2],
    [0, 2, 0, 1],
  ]) {
    if (g.score) {
      g.taps("B");
      g.hold("", 8);
    }
    for (const guard of guards) {
      if (guard !== selected) g.taps((selected + 1) % 3 === guard ? "R" : "L");
      selected = guard;
      g.hold("A");
      g.hold("", 12);
      g.sample();
      g.hold("", 22);
    }
  }
  g.taps("A");
  assert.ok(g.final > 400);
});

test("Ink Bay reels in a shallow fish and banks the catch at the time limit", () => {
  const g = play(inkbay);
  g.hold("U", 3);
  g.hold("A", 24);
  g.sample();
  assert.ok(g.score > 0);
  g.hold("", 2250 - 27);
  assert.equal(g.final, g.score);
});
