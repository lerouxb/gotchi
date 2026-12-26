import assert from "node:assert/strict";
import { test } from "node:test";
import { gfx } from "../src/display.ts";
import cart from "../src/carts/oneMoreMinute.ts";
import { play } from "./play.mjs";

const north = "U".repeat(9),
  east = "R".repeat(9),
  south = "D".repeat(9);
const wait = (n) => "B".repeat(n);

function open(store = {}) {
  const run = cart.create();
  const game = play({
    create: () => ({
      ...run,
      init(api) {
        run.init(
          Object.assign(api, {
            load: () => store.raw,
            save(value) {
              if (store.full) return false;
              store.raw = value;
              return true;
            },
          }),
        );
      },
    }),
  });
  function screen() {
    const lines = [];
    const display = {
      ...gfx,
      text(s, x, y, ink, scale = 1) {
        assert.ok(
          x >= 0 &&
            x + s.length * 6 * scale - 1 <= 128 &&
            y >= 0 &&
            y + 7 * scale <= 128,
          s,
        );
        lines.push(s);
      },
    };
    if (game.final === undefined) run.draw(display);
    else run.drawResult(display, 0);
    return lines.join(" ");
  }
  return {
    hold: game.hold,
    sample: game.sample,
    press(keys) {
      for (const key of keys) {
        game.taps(key);
        screen();
      }
      return screen();
    },
    result: () => game.final,
  };
}

test("pressing both buttons on the road only waits", () => {
  const game = open();
  game.press("AAAUUUUU");
  game.hold("AB");
  game.hold("");
  assert.match(game.press(""), /MILL T06\/60/);
  assert.match(game.press("UUUUA"), /YOU CAUGHT MY KITE/);
});

test("a pet fetching the key misses the kite demonstration", () => {
  const store = {};
  const game = open(store);
  game.press("AAA" + east + wait(8) + "AA");
  game.press("QADDAA" + north + "AAA");
  const saved = JSON.parse(store.raw);
  assert.ok(saved.facts.includes("kite"));
  assert.equal(saved.kite, false);
  assert.match(game.press("QA"), /CATCH KITE FIRST/);
});

test("the pier shows the key exactly when the next action can take it", () => {
  const game = open();
  game.press("AAA" + east + wait(7));
  const keyShaft = 27 * 128 + 97;
  assert.equal(game.sample()[keyShaft], 0);
  game.press("B");
  assert.equal(game.sample()[keyShaft], 1);
  game.press(wait(5));
  assert.equal(game.sample()[keyShaft], 1);
  game.press("B");
  assert.equal(game.sample()[keyShaft], 0);
});

test("the pier exit opens for the crossing on turn 36", () => {
  const game = open();
  assert.match(game.press("AAA" + east + "RRRR" + wait(21)), /T34\/60 X /);
  assert.match(game.press("B"), /T35\/60 RIGHT TO CAVE/);
  assert.match(game.press("R"), /CAVE T36\/60/);
});

test("learn the kite and dial, reload, then let the pet save the mill", () => {
  const store = {};
  const first = open(store);
  first.press("AAA" + north + "AAA" + east + east + "AAA");
  const saved = JSON.parse(store.raw);
  assert.equal(saved.kite, true);
  assert.ok(saved.facts.includes("code"));
  const next = open(store);
  assert.match(next.press("AQ"), /DIAL: 9 \/ 12 \/ 3/);
  next.press("ADAA" + east + wait(9) + "AA" + wait(12) + east);
  assert.match(next.press("BA"), /TIDE LOCK/);
  assert.match(next.press("LD"), /---/);
  assert.match(next.press("LURAQR"), /DOME LIFT OPEN/);
  next.press("B" + north);
  assert.match(next.press("AAA"), /TOMORROW/);
  assert.equal(next.result(), 60);
});

test("fetching the key leaves time for the letter and a last-turn goodbye", () => {
  const game = open();
  game.press("AAA" + east + wait(8) + "AA");
  game.press("QADDAA" + north + "AAAAA" + east);
  assert.match(game.press("A"), /A NOTE FROM HER/);
  game.press("AA" + south + "B" + east + "BA");
  game.press("LURA" + north);
  assert.match(game.press(wait(5)), /T59\/60/);
  assert.match(game.press("AAAA"), /EVERYONE/);
  assert.equal(game.result(), 120);
});

test("menus and blocked roads cost nothing, midnight clears the world but keeps lessons", () => {
  const store = {};
  const game = open(store);
  assert.match(game.press("AAALDQRRB"), /T00\/60/);
  game.press(north + "AAA");
  assert.match(game.press(wait(50)), /THE WORLD ENDS/);
  assert.match(game.press("AA"), /CATCH THE KITE/);
  assert.match(game.press("A"), /HOME T00\/60/);
  assert.equal(JSON.parse(store.raw).loop, 2);
  assert.match(game.press(east + wait(15)), /MILL GRINDS SHUT/);
});

test("the key can only be learned from 18 through 23 and the kite by 12", () => {
  for (const [road, turn, fact, found] of [
    [east, 17, "key", false],
    [east, 18, "key", true],
    [east, 23, "key", true],
    [east, 24, "key", false],
    [north, 12, "kite", true],
    [north, 13, "kite", false],
  ]) {
    const store = {};
    open(store).press("AAA" + road + wait(turn - 10) + "A");
    assert.equal(JSON.parse(store.raw)[fact], found);
  }
});

test("invalid saves start fresh and a failed journal write can be retried", () => {
  const store = {
    raw: '{"loop":3,"facts":["unknown"],"kite":true,"key":true}',
    full: true,
  };
  const game = open(store);
  assert.match(game.press("AAA" + north + "AAAQ"), /UNSAVED/);
  store.full = false;
  game.press("B");
  assert.equal(JSON.parse(store.raw).loop, 1);
  assert.equal(JSON.parse(store.raw).kite, true);
  assert.equal(JSON.parse(store.raw).key, false);
});

test("seeing a clue does not teach a job and the tide blocks early crossings", () => {
  const game = open();
  game.press("AAA" + east + "AA");
  assert.match(game.press("QADDA"), /GET KEY FIRST/);
  assert.match(game.press("BBRRRRR"), /SEA OUT AT TURN 36/);
  assert.match(game.press("L"), /T15\/60/);
});

test("catching the kite on turn 12 overrides the gust", () => {
  const game = open();
  assert.match(game.press("AAA" + north + "BBAAA"), /T12\/60 Z TALK/);
});
