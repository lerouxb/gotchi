import { test } from "node:test";
import assert from "node:assert/strict";
import { bits, cartTitle, gfx, pet } from "../src/display.ts";
import starfall from "../src/carts/starfall.ts";

test("the LCD clips instead of wrapping at row edges", () => {
  gfx.clear();
  gfx.line(-5, 1, 1, 1);
  gfx.rect(127, 2, 4, 2, 1, true);
  gfx.sprite([1, 0, 1], 126, 4, 3, 1);
  gfx.pset(1.6, 0);
  assert.equal(bits.length, 16384);
  assert.deepEqual(
    [...bits.keys()].filter((i) => bits[i]),
    [2, 128, 129, 383, 511, 638],
  );
  gfx.circle(0, 0, 4, 1, true);
  assert.equal(bits[4], 1);
  assert.equal(bits[127], 0);
  gfx.text("A", 0, 0, 0, 2);
  assert.equal(bits[2], 0);
});

test("LETTERPRESS+ keeps all twelve glyphs separated inside the library row", () => {
  for (const ink of [0, 1]) {
    gfx.clear(1 - ink);
    cartTitle("Letterpress+", 21, ink);
    const column = (x) =>
      Array.from({ length: 14 }, (_, j) => bits[(21 + j) * 128 + x]);
    for (let i = 0; i < 12; i++) {
      const x = 3 + i * 10;
      assert.ok(column(x).includes(ink));
      assert.ok(column(x + 8).includes(ink));
      assert.ok(!column(x + 9).includes(ink));
    }
    assert.ok(!column(123).includes(ink));
    assert.deepEqual(
      [...bits.slice(27 * 128 + 113, 27 * 128 + 122)],
      Array(9).fill(ink),
    );
  }
});

test("raw and steered titles line up pixel for pixel before the plus", () => {
  for (const title of ["PRISM", "CASCADE", "ECHO GROVE", "LETTERPRESS"]) {
    gfx.clear();
    cartTitle(title, 21, 1);
    cartTitle(title + "+", 41, 1);
    const end = 3 + title.length * 10;
    for (let j = 0; j < 14; j++) {
      const row = (21 + j) * 128;
      const plusRow = row + 20 * 128;
      assert.deepEqual(
        bits.slice(row, row + end),
        bits.slice(plusRow, plusRow + end),
      );
    }
    assert.equal(bits[47 * 128 + end], 1);
    assert.equal(bits[27 * 128 + end], 0);
  }
});

function play(seed) {
  const game = starfall.create();
  const frames = [];
  let score = 0,
    final;
  const noop = () => {};
  const api = {
    input: Object.fromEntries(
      ["left", "right", "up", "down", "a", "b"].map((key) => [
        key,
        { held: false, pressed: false },
      ]),
    ),
    rand() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    },
    beep: noop,
    sound: noop,
    play: noop,
    vibrate: noop,
    setScore(value) {
      score = value;
    },
    gameOver(value) {
      final = value;
    },
  };
  game.init(api);
  let tick = 0;
  for (; tick < 900 && final === undefined; tick++) {
    game.update(api, 1 / 30);
    if (tick % 30 === 0) {
      gfx.clear();
      game.draw(gfx);
      frames.push(bits.slice());
      gfx.clear();
      game.draw(gfx);
      assert.deepEqual(bits, frames.at(-1));
    }
  }
  assert.ok(score > 0);
  assert.equal(final, score);
  return { frames, tick, score };
}

test("Starfall completes a silent round and restarts deterministically", () => {
  const round = play(1);
  assert.deepEqual(play(1), round);
  assert.notDeepEqual(play(2).frames[2], round.frames[2]);
});

test("pet selection changes the sprite without changing score or duration", () => {
  const cat = play(1);
  try {
    for (const name of ["DOG", "BUNNY"]) {
      pet.select(name);
      const round = play(1);
      assert.notDeepEqual(round.frames[0], cat.frames[0]);
      assert.equal(round.tick, cat.tick);
      assert.equal(round.score, cat.score);
    }
  } finally {
    pet.select("CAT");
  }
});
