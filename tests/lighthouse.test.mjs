import { test } from "node:test";
import assert from "node:assert/strict";
import lighthouse from "../src/carts/lighthouse.ts";
import { play } from "./play.mjs";

function voyage() {
  let raw = null;
  function open() {
    return play({
      create() {
        const instance = lighthouse.create();
        return {
          ...instance,
          init(api) {
            instance.init(
              Object.assign(api, {
                load: () => raw,
                save(value) {
                  raw = value;
                  return true;
                },
              }),
            );
          },
        };
      },
    });
  }
  return { open, state: () => JSON.parse(raw) };
}
// Use only the handheld controls. The letters below are directions and
// buttons, with one leg per landmark so a failed route can be localized.
const wreckFirst = [
  ["B", "UUULU", "AAA"],
  ["D", "DDDL", "AA"],
  ["N", "LDLULUUUUUU", "AADDDRUURUUUUUAA"],
  ["W", "DDDLDLUUUUUUULUULDDDR", "AAA"],
  ["L", "LUUULDDDDLDLUUUUR", "AA"],
  ["C", "LDDDRU", "AA"],
  ["3", "UULUULUULDDD", "A"],
  ["1", "UUULUULUULDDLD", "A"],
  ["J", "DDDLUUUURU", "AA"],
  ["O", "DLDDDDLDDDDDDLDDLUULUULU", "AA"],
  ["X", "DLUULDDLDDLUUUULUURU", "AA"],
  ["F", "UULUUUULDDDDLUUUUUULULDDDDDL", "AA"],
  ["P", "LDDDDDDL", "AAURUURDAA"],
  ["T", "DLUUUUULUUUUULUUUUUU", "AAAAARRAAAAA"],
];
const cavesFirst = [
  ["B", "UUULU", "AAA"],
  ["D", "DDDL", "AA"],
  ["N", "LDLULUUUUUU", "AADDDRUURUUUUUAA"],
  ["C", "DDDLDLUUUUUUULUUUUUUUR", "AA"],
  ["3", "UULUULUULDDD", "A"],
  ["1", "UUULUULUULDDLD", "A"],
  ["O", "UUULUULDDLDDRU", "AA"],
  ["X", "DLUULDDLDDLUUUULUURU", "AA"],
  ["W", "LUUULUUUULUULDDDR", "AAA"],
  ["F", "LUUULUULDDDDLDLUUUUUULDDDDDLDLUUUUUUR", "AA"],
  ["P", "LDDDDDDL", "AAURUURDAA"],
  ["T", "DLUUUUULUUUUULUUUUUU", "AAAAARRAAAAA"],
];
for (const [name, path, score] of [
  ["wreck", wreckFirst, 1900],
  ["caves", cavesFirst, 1700],
]) {
  test("Beacon can be lit after visiting the " + name + " first", () => {
    const save = voyage();
    let g = save.open();
    g.sample();
    g.taps("AAAA");
    for (const [place, walk, act] of path) {
      g.taps(walk);
      g.hold("", 7);
      g.sample();
      g.taps(act);
      const state = save.state();
      if (place === "C") {
        assert.equal(state.under, true);
        g = save.open();
        g.taps("A");
        g.sample();
        g.taps("BADB"); // chart, log, journal, back
      }
      if (place === "X") {
        assert.equal(state.hatch, true);
        assert.equal(state.under, false);
        // Turn back into the newly opened shortcut and return to the road.
        g.taps("RRA");
        assert.equal(save.state().under, true);
        g.taps("RRAA");
        assert.deepEqual(save.state(), state);
      }
      if (place === "O") assert.equal(state.oil, true);
      if (place === "P") assert.equal(state.prism, true);
    }
    assert.equal(g.final, score);
    assert.equal(save.state().lit, true);
  });
}

test("An early tower visit lets you look around but cannot finish the game", () => {
  const save = voyage(),
    g = save.open();
  g.taps("AAAA" + "U".repeat(10) + "AA");
  assert.equal(save.state().view, true);
  g.taps("RAA");
  g.sample();
  assert.equal(save.state().lit, false);
  g.taps("D");
  assert.equal(save.state().view, false);
  g.taps("DDRUAA");
  assert.equal(save.state().hatch, false);
  assert.equal(save.state().under, false);
});

test("Shallows and cliffs block an unequipped explorer", () => {
  const save = voyage(),
    g = save.open();
  g.taps("AAAAUUUUURUUUUUL");
  assert.equal(save.state().x, 14);
  g.taps("U");
  assert.equal(save.state().z, 11);
  g.taps("LUUUUURDLUUUUUR"); // face north at the foot of the west ridge
  assert.equal(save.state().x, 4);
  g.taps("UU");
  assert.equal(save.state().z, 11);
});

test("Cancelling a new voyage preserves the lantern and boat shed position", () => {
  const save = voyage(),
    g = save.open();
  g.taps("AAAAUUULUAAA");
  const before = save.state();
  assert.equal(before.lamp, true);
  const next = save.open();
  next.taps("BBA");
  assert.deepEqual(save.state(), before);
  const reset = save.open();
  reset.taps("BA");
  assert.equal(save.state().lamp, false);
});
