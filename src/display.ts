import type { Bit, GfxAPI } from "./types";

export const bits = new Uint8Array(128 * 128);
const pets = {
  CAT: [
    "1100000000011",
    "1110000000111",
    "1111111111111",
    "1111111111111",
    "1110111110111",
    "1110111110111",
    "1111110111111",
    "0111111111110",
    "0011000001100",
  ],
  DOG: [
    "0011111111100",
    "0111111111110",
    "1101111111011",
    "1101011101011",
    "1101011101011",
    "1101100011011",
    "0001101011000",
    "0001111111000",
    "0001100011000",
  ],
  BUNNY: [
    "0001100011000",
    "0001100011000",
    "0001100011000",
    "0011111111100",
    "0111011101110",
    "0111011101110",
    "0111110111110",
    "0011111111100",
    "0011000001100",
  ],
};
const owners = {
  CAP: [
    "0000111110000",
    "0011111111100",
    "0111100111110",
    "0111100111110",
    "0111111111111",
    "0010000000100",
    "0110100010110",
    "1010100010101",
    "0110000000110",
    "0001001001000",
    "0000111110000",
    "0011100011100",
    "0111111111110",
  ],
  BOB: [
    "0000111110000",
    "0011111111100",
    "0111111111110",
    "0111111011110",
    "1111100000111",
    "1110000000111",
    "1110100010111",
    "1110100010111",
    "1110000000111",
    "1111001001111",
    "1100111110011",
    "0011100011100",
    "0111111111110",
  ],
  CURLS: [
    "0011001101100",
    "0111111111110",
    "1111111111111",
    "1111111111111",
    "0110111011110",
    "0010000000100",
    "0110100010110",
    "1010100010101",
    "0110000000110",
    "0001001001000",
    "0000111110000",
    "0011100011100",
    "0111111111110",
  ],
};

function appearance(sprites: Record<string, string[]>, fallback: string) {
  const choices = Object.keys(sprites);
  let name = fallback;
  return {
    get name() {
      return name;
    },
    select(value: string) {
      name = choices.includes(value) ? value : fallback;
    },
    cycle(step: number) {
      name =
        choices[
          (choices.indexOf(name) + step + choices.length) % choices.length
        ]!;
    },
    draw(x: number, y: number, scale = 1, color: Bit = 1) {
      const size = Math.max(1, Math.round(scale));
      sprites[name]!.forEach((row, j) => {
        for (let i = 0; i < row.length; i++) {
          if (row[i] === "1")
            gfx.rect(x + i * size, y + j * size, size, size, color, true);
        }
      });
    },
  };
}
export const pet = appearance(pets, "CAT");
export const owner = appearance(owners, "CAP");
const letters = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ:>+-./!?*<";
const font = (
  "3e5149453e 00427f4000 4261514946 2141454b31 1814127f10 2745454539 3c4a494930 0171090503 3649494936 064949291e " +
  "7e1111117e 7f49494936 3e41414122 7f4141221c 7f49494941 7f09090901 3e4149497a 7f0808087f 00417f4100 2040413f01 " +
  "7f08142241 7f40404040 7f020c027f 7f0408107f 3e4141413e 7f09090906 3e4151215e 7f09192946 4649494931 01017f0101 " +
  "3f4040403f 1f2040201f 3f4038403f 6314081463 0708700807 6151494543 0036360000 0041221408 08083e0808 0808080808 " +
  "0060600000 2010080402 00005f0000 0201510906 14083e0814 0814224100"
)
  .split(" ")
  .map((hex) => hex.match(/../g)!.map((pair) => parseInt(pair, 16)));

function drawGlyph(
  ch: string,
  x: number,
  y: number,
  color: Bit,
  scale: number,
  compact = false,
) {
  font[letters.indexOf(ch)]?.forEach((col, i) => {
    // Narrow one interior column, keeping the outer strokes and + stem full width.
    const width = compact && i === 3 ? 1 : scale;
    for (let j = 0; j < 7; j++)
      if (col & (1 << j)) gfx.rect(x, y + j * scale, width, scale, color, true);
    x += width;
  });
}

// All library rows have 120 pixels after the left inset. Keep the 14px height.
export function cartTitle(
  label: string,
  y: number,
  color: Bit,
  center = false,
) {
  const pitch = 10;
  let x = center ? 65 - Math.floor((label.length * pitch) / 2) : 3;
  for (const ch of label.toUpperCase()) {
    drawGlyph(ch, x, y, color, 2, true);
    x += pitch;
  }
}

function pset(x: number, y: number, color: Bit = 1) {
  x = Math.round(x);
  y = Math.round(y);
  if (x >= 0 && x < 128 && y >= 0 && y < 128) bits[y * 128 + x] = color;
}

function line(x: number, y: number, x1: number, y1: number, color: Bit = 1) {
  x = Math.round(x);
  y = Math.round(y);
  x1 = Math.round(x1);
  y1 = Math.round(y1);
  const dx = Math.abs(x1 - x),
    dy = -Math.abs(y1 - y);
  let error = dx + dy;
  while (true) {
    pset(x, y, color);
    if (x === x1 && y === y1) return;
    const e = error * 2;
    if (e >= dy) {
      error += dy;
      x += x < x1 ? 1 : -1;
    }
    if (e <= dx) {
      error += dx;
      y += y < y1 ? 1 : -1;
    }
  }
}

export const gfx: GfxAPI = {
  clear(color = 0) {
    bits.fill(color);
  },
  pset,
  line,
  rect(x, y, w, h, color = 1, fill = false) {
    x = Math.round(x);
    y = Math.round(y);
    w = Math.round(w);
    h = Math.round(h);
    if (w <= 0 || h <= 0) return;
    for (let j = Math.max(0, y); j < Math.min(128, y + h); j++) {
      if (fill || j === y || j === y + h - 1) {
        const left = Math.max(x, 0),
          right = Math.min(128, x + w);
        if (right > left) bits.fill(color, j * 128 + left, j * 128 + right);
      } else {
        pset(x, j, color);
        pset(x + w - 1, j, color);
      }
    }
  },
  circle(x, y, r, color = 1, fill = false) {
    let a = Math.round(r),
      b = 0,
      error = 1 - a;
    while (a >= b) {
      for (const sign of [-1, 1]) {
        for (const [w, h] of [
          [a, b],
          [b, a],
        ] as const) {
          if (fill) line(x - w, y + sign * h, x + w, y + sign * h, color);
          else {
            pset(x - w, y + sign * h, color);
            pset(x + w, y + sign * h, color);
          }
        }
      }
      b++;
      if (error < 0) error += 2 * b + 1;
      else {
        a--;
        error += 2 * (b - a) + 1;
      }
    }
  },
  sprite(bitmap, x, y, w, h, color = 1) {
    for (let i = 0; i < w * h; i++)
      if (bitmap[i]) pset(x + (i % w), y + Math.floor(i / w), color);
  },
  get petKind() {
    return pet.name;
  },
  pet: pet.draw,
  owner: owner.draw,
  text(str, x, y, color = 1, scale = 1) {
    scale = Math.max(1, Math.round(scale));
    for (const ch of str.toUpperCase()) {
      drawGlyph(ch, x, y, color, scale);
      x += 6 * scale;
    }
  },
};

export function pattern() {
  gfx.clear();
  gfx.rect(0, 0, 128, 128);
  gfx.line(-20, 64, 150, 64);
  gfx.line(64, 12, 64, 115);
  for (const r of [6, 28, 48]) gfx.circle(64, 64, r, 1, r === 6);
  for (let i = 0; i < 16; i++)
    for (let j = 0; j < 16; j++) {
      gfx.sprite(
        [1, 0, 0, 1],
        (i < 8 ? 0 : 96) + 2 * i,
        (j < 8 ? 0 : 96) + 2 * j,
        2,
        2,
      );
    }
  gfx.text("PIP 128", 44, 4);
  gfx.text("0123456789", 35, 117);
}
