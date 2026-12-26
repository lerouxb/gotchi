import assert from "node:assert/strict";
import { gfx, bits } from "../src/display.ts";

export function play(cart, rand = () => 0.5, bestScore = 0, host = {}) {
  const instance = cart.create();
  const noop = () => {};
  let score = 0,
    final,
    previous = "";
  const api = {
    rand,
    openGameMenu: noop,
    bestScore,
    beep: noop,
    sound: noop,
    play: noop,
    vibrate: noop,
    setScore(n) {
      score = n;
    },
    gameOver(n) {
      assert.equal(final, undefined);
      final = n;
      assert.equal(score, n);
    },
    ...host,
    get utcDay() {
      return host.utcDay;
    },
  };
  instance.init(api);
  const sample = () => {
    gfx.clear();
    instance.draw(gfx);
    const screen = bits.slice();
    gfx.clear();
    instance.draw(gfx);
    assert.deepEqual(bits, screen);
    return screen;
  };
  function hold(keys, n = 1) {
    for (let i = 0; i < n; i++) {
      assert.equal(final, undefined, "input delivered after round end");
      api.input = Object.fromEntries(
        ["up", "down", "left", "right", "a", "b", "gameMenu"].map((key, j) => {
          const button = "UDLRABQ"[j];
          const held = keys.includes(button);
          return [key, { held, pressed: held && !previous.includes(button) }];
        }),
      );
      instance.update(api, 1 / 30);
      previous = keys;
    }
  }
  function taps(keys) {
    for (const k of keys) {
      hold(k);
      if (final === undefined) hold("");
    }
  }
  return {
    sample,
    hold,
    taps,
    get score() {
      return score;
    },
    get final() {
      return final;
    },
  };
}
