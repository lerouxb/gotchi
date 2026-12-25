import { test } from "node:test";
import assert from "node:assert/strict";
import { play } from "./play.mjs";
import cascade, { matches } from "../src/carts/cascade.ts";
import letterpress, { issue } from "../src/carts/letterpress.ts";
import ricochet from "../src/carts/ricochet.ts";

test("Cascade uses side contacts, never a wrap across the row boundary", () => {
  const board = Array(84).fill(0);
  for (const i of [5, 6, 7, 8]) board[i] = 1;
  assert.deepEqual(matches(board), []);
  board[12] = board[13] = 1;
  assert.deepEqual(
    matches(board).sort((a, b) => a - b),
    [5, 6, 12, 13],
  );
});
test("Cascade removes the middle of a stack, then awards a second-wave bonus", () => {
  const types = [1, 2, 1, 3, 2];
  let n = 0;
  const g = play(cascade, () => ((types[Math.floor(n++ / 2)] ?? 1) - 1) / 4);
  for (const i of [0, 0, 0, 1, 1]) {
    g.taps("A" + "L".repeat(3 - i) + "B");
    g.hold("", 30);
    g.sample();
  }
  assert.equal(g.score, 40 + 160);
});
test("Cascade ends when the next pair cannot enter", () => {
  let i = 0;
  const g = play(cascade, () => (Math.floor(i++ / 2) % 4) / 4);
  for (let j = 0; j < 12; j++) g.taps("B");
  assert.equal(g.final, 0);
});
test("each Letterpress issue has a complete solution using distinct adjacent tiles", () => {
  for (let day = 20000; day < 20365; day++) {
    const { words, grid, path } = issue(day);
    assert.equal(new Set(path).size, 25);
    assert.equal(words.length, 5);
    assert.ok(words.every((w) => w.length === 5));
    assert.equal(path.map((c) => grid[c]).join(""), words.join(""));
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1],
        b = path[i];
      assert.equal(
        Math.abs((a % 5) - (b % 5)) +
          Math.abs(Math.floor(a / 5) - Math.floor(b / 5)),
        1,
      );
    }
  }
});
function solve(age) {
  const day = 20600;
  const game = play({
    ...letterpress,
    create() {
      const instance = letterpress.create();
      return {
        ...instance,
        init(api) {
          instance.init({ ...api, utcDay: day });
        },
      };
    },
  });
  game.taps("L".repeat(age) + "AQAAB");
  let from = 0;
  issue(day - age).path.forEach((cell, i) => {
    const dx = (cell % 5) - (from % 5),
      dy = Math.floor(cell / 5) - Math.floor(from / 5);
    game.taps(
      (dx < 0 ? "L" : "R").repeat(Math.abs(dx)) +
        (dy < 0 ? "U" : "D").repeat(Math.abs(dy)) +
        "A",
    );
    if (i === 4) {
      assert.equal(game.score, 75);
      game.taps("B");
      assert.equal(game.score, 0);
      game.taps("A");
    }
    from = cell;
  });
  game.sample();
  game.taps("A");
  return game.final;
}
test("a repeated hint costs once and undo can reopen a completed word", () => {
  for (const age of [0, 1, 30]) assert.equal(solve(age), 475);
});
test("Ricochet aim changes the launch, slow time delays the first brick", () => {
  const normal = play(ricochet),
    slow = play(ricochet);
  normal.taps("B");
  assert.notDeepEqual(normal.sample(), slow.sample());
  normal.taps("BBB");
  assert.deepEqual(normal.sample(), slow.sample());
  normal.taps("A");
  slow.taps("A");
  normal.hold("", 30);
  slow.hold("B", 30);
  assert.ok(normal.score > 0);
  assert.equal(slow.score, 0);
  slow.hold("B", 30);
  assert.ok(slow.score > 0);
});
test("Ricochet loses a life on each missed return and ends after three", () => {
  const g = play(ricochet);
  for (let i = 0; i < 400 && g.final === undefined; i++)
    g.hold(i % 60 === 0 ? "A" : "");
  assert.equal(g.final, 30);
});
