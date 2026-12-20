import { test } from "node:test";
import assert from "node:assert/strict";
import nightShift from "../src/carts/nightShift.ts";
import { play } from "./play.mjs";

function start() {
  const g = play(nightShift);
  g.sample();
  g.taps("AAAA");
  return g;
}

function platform(g) {
  // Read the register, then ask Len how late the train was.
  g.taps("LAAA" + "UUAAAA" + "DD");
  const before = g.score;
  g.taps("RAA" + "RUURRUUUUUA" + "AA");
  assert.equal(g.score, before + 50);
  g.sample();
  // June explains the bell and asks for her sister.
  g.taps("AAAA");
  assert.equal(g.score, before + 100);
}

test("Night Shift allows wrong times, cancellation, notes and unlimited thinking time", () => {
  const g = start();
  g.taps("RAAA");
  g.sample();
  g.taps("BB");
  g.hold("", 3600);
  g.sample();
  g.taps("BL");
  assert.equal(g.score, 0);
  platform(g);
  assert.equal(g.score, 200);
});

test("The last call lets you wait, dispatch the train or go with it", () => {
  for (const [choice, score] of [
    ["D", 350],
    ["U", 450],
  ]) {
    const g = start();
    platform(g);
    g.taps("RAA"); // wait
    g.taps("A" + choice + (choice === "D" ? "AAA" : "AAAA"));
    g.sample();
    assert.equal(g.score, score);
    g.taps("A");
    assert.equal(g.final, score);
  }
});

test("The reunion requires both the conversation and the duet", () => {
  const g = start();
  g.taps("AAA"); // investigate the bell
  platform(g);
  g.taps("UU" + "AAA"); // ask Mara too soon
  assert.equal(g.score, 250);
  g.taps("ADAAAA" + "RAAA"); // learn about June and inspect photograph
  assert.equal(g.score, 350);
  g.taps("URAA" + "DLAA"); // pet finds key; start piano
  g.hold("", 92);
  g.taps("RA"); // wrong first note, listen again
  g.hold("", 92);
  g.sample();
  g.taps("ARRALARRALA" + "AA");
  assert.equal(g.score, 450);
  g.taps("RAAAA"); // invite Mara
  assert.equal(g.score, 500);
  g.sample();
  g.taps("RADAAAA");
  g.sample();
  g.taps("A");
  assert.equal(g.final, 1000);
});
