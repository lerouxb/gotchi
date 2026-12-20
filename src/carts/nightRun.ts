import type { Cart, GfxAPI } from "../types";

function car(
  g: GfxAPI,
  x: number,
  y: number,
  k: number,
  boost: boolean,
  brake: boolean,
) {
  const r = (dx: number, dy: number, w: number, h: number, c: 0 | 1 = 1) =>
    g.rect(
      x + Math.round(dx * k),
      y + Math.round(dy * k),
      Math.max(1, Math.round(w * k)),
      Math.max(1, Math.round(h * k)),
      c,
      true,
    );
  r(-15, -9, 31, 9);
  r(-12, -12, 25, 5);
  r(-10, -15, 21, 5);
  r(-9, -14, 19, 6, 0);
  r(-7, -13, 15, 4);
  r(-6, -13, 3, 2, 0);
  r(-14, -8, 29, 6, 0);
  r(-14, -2, 6, 4);
  r(9, -2, 6, 4);
  r(-13, -7, 7, 3);
  r(7, -7, 7, 3);
  r(-4, -6, 9, 4);
  r(-2, -5, 5, 2, 0);
  if (!brake) {
    r(-12, -6, 4, 1, 0);
    r(9, -6, 4, 1, 0);
  }
  if (boost)
    for (const d of [-7, 6]) {
      r(d, -1, 3, 6, 0);
      r(d + 1, 2, 1, 6, 0);
    }
}

function skyline(g: GfxAPI, time: number, turn: number) {
  g.rect(0, 0, 128, 45, 1, true);
  for (let i = 0; i < 42; i++)
    g.pset((i * 37) % 128, 12 + ((i * i * 17) % 30), 0);
  const sun = 83 - Math.round(turn * 13);
  g.circle(sun, 30, 17, 0, true);
  for (let y = 27; y < 46; y += 4)
    g.rect(sun - 18, y, 37, 1 + Number(y > 34), 1, true);
  for (let i = 0; i < 20; i++) {
    const x = i * 9 - 19 - Math.round(turn * 8),
      h = 5 + ((i * 19) % 14);
    g.rect(x - 1, 44 - h, 10, h, 0, true);
    g.rect(x, 45 - h, 8, h, 1, true);
    if (i % 4 === 0) g.line(x + 3, 45 - h, x + 3, 40 - h, 0);
    for (let j = 2; j < h; j += 3)
      for (let k = 1; k < 7; k += 3)
        if ((j + k + i + Math.floor(time / 90)) % 5 > 1)
          g.rect(x + k, 45 - h + j, 2, 1, 0, true);
  }
}

const cart: Cart = {
  meta: {
    id: "night-run",
    title: "Night Run",
    author: "ai-steered",
    version: 1,
  },
  create() {
    const traffic: { z: number; lane: number; cell: boolean }[] = [];
    let t = 0,
      distance = 0,
      speed = 0,
      x = 0,
      charge = 65,
      passed = 0,
      stun = 0,
      boost = false,
      brake = false,
      finish = 0,
      score = 0;
    const curve = () =>
      Math.sin(distance / 132) * 0.72 + Math.sin(distance / 60) * 0.28;
    return {
      menuPages: [
        {
          label: "HOW TO",
          draw(g) {
            g.text("PASS CARS", 9, 4, 1, 2);
            g.text("LEFT RIGHT TO STEER", 5, 26);
            g.text("A BOOST", 5, 43, 1, 2);
            g.text("B BRAKE", 5, 64, 1, 2);
            g.text("TAKE LIGHTNING CELLS", 4, 87);
            g.text("GO FAR IN 60 SECONDS", 4, 101);
          },
        },
        {
          label: "DRAFT",
          draw(g) {
            car(g, 64, 22, 0.8, false, false);
            car(g, 64, 49, 1, true, false);
            g.text("FOLLOW CLOSE BEHIND", 6, 66);
            g.text("TO REFILL BOOST.", 6, 79);
            g.text("STEER OUT TO PASS!", 6, 96);
          },
        },
      ],
      init(api) {
        for (let i = 0; i < 75; i++)
          traffic.push({
            z: 65 + i * 48,
            lane: i === 0 ? 0 : Math.floor(api.rand() * 3) - 1,
            cell: i % 4 === 1,
          });
        api.setScore(0);
      },
      update(api) {
        if (finish) {
          if (!--finish) api.gameOver(score);
          return;
        }
        t++;
        const { left, right, a, b } = api.input;
        if (stun) stun--;
        brake = b.held;
        boost = a.held && !brake && charge > 0 && !stun;
        if (boost) charge = Math.max(0, charge - 0.85);
        const direction =
          Number(right.held || right.pressed) -
          Number(left.held || left.pressed);
        x = Math.max(
          -1.6,
          Math.min(1.6, x + 0.095 * direction - curve() * 0.023 * speed),
        );
        const target = stun
          ? 0.22
          : Math.abs(x) > 1.32
            ? 0.45
            : brake
              ? 0.55
              : boost
                ? 2.45
                : 1.55;
        speed += (target - speed) * 0.09;
        distance += speed;
        for (const obj of traffic) {
          const aligned = Math.abs(x - obj.lane) < 0.55;
          obj.z -= speed - (obj.cell ? 0 : 0.74);
          if (!obj.cell && aligned && obj.z > 6 && obj.z < 38)
            charge = Math.min(100, charge + 0.55);
          if (obj.z <= 0) {
            if (obj.cell) {
              if (aligned) {
                charge = Math.min(100, charge + 42);
                api.play([
                  [740, 50],
                  [1100, 90],
                ]);
              }
            } else if (aligned) {
              stun = 24;
              speed = 0.24;
              api.vibrate(95);
              api.sound({ waveform: "noise", duration: 180, decay: 150 });
            } else {
              passed++;
              api.sound({
                frequency: 360,
                endFrequency: 150,
                duration: 90,
                volume: 1,
              });
            }
          }
        }
        for (let i = traffic.length - 1; i >= 0; i--)
          if (traffic[i]!.z <= 0) traffic.splice(i, 1);
        score = Math.floor(distance / 5) + passed * 25;
        api.setScore(score);
        if (t >= 1800) {
          finish = 65;
          api.play([
            [330, 90],
            [494, 90],
            [659, 260],
          ]);
        }
      },
      draw(g) {
        const bend = curve(),
          shake = stun ? Math.round(Math.sin(t * 5) * 2) : 0;
        skyline(g, t, bend);
        const centre = (k: number) =>
          Math.round(64 + 42 * bend * (1 - k) ** 2 - x * 17 * k) + shake;
        for (let y = 45; y < 128; y++) {
          const k = (y - 42) / 66,
            c = centre(k),
            w = Math.round(k * 63);
          const z = distance + 25 / k;
          const band = Math.floor(z / 9) % 2;
          g.line(0, y, 127, y, 1);
          for (let j = y % 2; j < 128; j += 2)
            if (Math.abs(j - c) > w + 4 && band) g.pset(j, y, 0);
          g.line(c - w, y, c + w, y, 0);
          for (const s of [-1, 1]) {
            const edge = c + s * w;
            if (band) g.line(edge, y, edge - s * Math.ceil(5 * k), y);
            if (Math.floor(z / 6) % 2)
              g.line(c + (s * w) / 3, y, c + s * (w / 3 + 2 * k), y);
          }
        }
        for (let j = 6; j >= 0; j--) {
          const k = 25 / (25 + 28 * j + 28 - (distance % 28)),
            y = 42 + 66 * k;
          for (const s of [-1, 1]) {
            const px = centre(k) + s * 70 * k;
            g.rect(px, y - k * 37, 2 * k + 1, 37 * k, 1, true);
            g.line(px, y - k * 37, px - s * k * 10, y - k * 37);
            g.rect(
              px - s * k * 10 - 2,
              y - k * 37,
              6 * k + 1,
              2 * k + 1,
              0,
              true,
            );
          }
        }
        for (const obj of traffic
          .filter((o) => o.z < 175)
          .sort((a, b) => b.z - a.z)) {
          const k = 25 / (25 + obj.z),
            y = 42 + 66 * k,
            px = centre(k) + obj.lane * 40 * k;
          if (obj.cell) {
            const r = Math.max(3, 10 * k);
            g.circle(px, y - r, r, 1, true);
            g.line(px + 2 * k, y - r * 1.7, px - 3 * k, y - r, 0);
            g.line(px - 3 * k, y - r, px + 3 * k, y - r, 0);
            g.line(px + 3 * k, y - r, px - 2 * k, y - r * 0.3, 0);
          } else car(g, px, y, k, false, false);
        }
        const px = Math.round(64 + x * 23) + shake;
        car(g, px, 108, 1, boost, brake);
        if (boost)
          for (let i = 0; i < 6; i++)
            g.line(
              i * 23,
              85 + ((i * 7 + t * 4) % 30),
              i * 23 - 4,
              92 + ((i * 7 + t * 4) % 30),
              0,
            );
        g.rect(0, 0, 128, 12, 1, true);
        g.text("TIME " + Math.ceil((1800 - t) / 30), 3, 2, 0);
        g.text("PASS " + passed, 76, 2, 0);
        g.rect(0, 116, 128, 12, 1, true);
        g.line(11, 117, 6, 122, 0);
        g.line(6, 122, 12, 122, 0);
        g.line(12, 122, 7, 126, 0);
        g.rect(18, 119, 51, 5, 0);
        g.rect(20, 121, Math.floor(charge * 0.47), 1, 0, true);
        g.text(Math.round(speed * 100) + " KMH", 83, 118, 0);
        if (!t || finish) {
          g.rect(6, 51, 116, 33, 1, true);
          g.rect(8, 53, 112, 29, 0);
          g.text(finish ? "FINISH" : "NIGHT RUN", finish ? 29 : 11, 56, 0, 2);
          g.text(
            finish ? passed + " OVERTAKES" : "A BOOST  B BRAKE",
            finish ? 28 : 17,
            73,
            0,
          );
        }
      },
    };
  },
};
export default cart;
