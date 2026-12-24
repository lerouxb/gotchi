import "./style.css";
import * as os from "./os";
import * as fx from "./audio";
import { bits } from "./display";
import type { InputState } from "./types";

const canvas = document.querySelector("canvas")!;
const ctx = canvas.getContext("2d")!;
const frame = ctx.createImageData(128, 128);
const invert = document.querySelector<HTMLInputElement>("#invert")!;
const drawer = document.querySelector("aside")!;
const lab = document.querySelector("#lab")!;
const lid = document.querySelector("#lid")!;
const cover = document.querySelector("#cover")!;
const light = [216, 223, 208, 255],
  dark = [26, 28, 25, 255];

function render() {
  if (os.closed) return;
  try {
    os.draw();
  } catch (error) {
    os.fail(error);
    os.draw();
  }
  bits.forEach((bit, i) =>
    frame.data.set(Boolean(bit) !== invert.checked ? dark : light, 4 * i),
  );
  ctx.putImageData(frame, 0, 0);
}
const step = 1000 / 30;
// Subtracting fractional frame timestamps can leave a tick a few ulps short.
const tickThreshold = step - 1e-7;
let last = 0,
  elapsed = 0;
function resetClock() {
  last = performance.now();
  elapsed = 0;
}
function loop(now: number) {
  elapsed = Math.min(step * 4, elapsed + Math.max(0, now - last));
  last = now;
  if (elapsed >= tickThreshold && !document.hidden && !os.closed) {
    while (elapsed >= tickThreshold) {
      try {
        os.update();
      } catch (error) {
        os.fail(error);
      }
      elapsed -= step;
    }
    render();
  }
  requestAnimationFrame(loop);
}
resetClock();
requestAnimationFrame(loop);

for (const el of [lid, cover])
  el.addEventListener("click", () => {
    os.lid();
    resetClock();
    if (el instanceof HTMLElement) el.blur();
    document.body.classList.toggle("closed", os.closed);
    lid.textContent = os.closed ? "Open lid" : "Close lid";
    cover.setAttribute("aria-label", lid.textContent);
    render();
  });

type Key = keyof InputState | os.MenuKey;
const bindings: Record<string, Key> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowRight: "right",
  ArrowLeft: "left",
  KeyW: "up",
  KeyS: "down",
  KeyA: "left",
  KeyD: "right",
  KeyZ: "a",
  KeyK: "a",
  KeyX: "b",
  KeyJ: "b",
  KeyQ: "gameMenu",
  Enter: "system",
  Escape: "system",
};
window.addEventListener("keydown", (event) => {
  const key = bindings[event.code];
  if (!key || event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.target instanceof Element && event.code !== "Escape") {
    if (
      event.target.closest("aside,select") &&
      !event.target.closest("#layouts")
    )
      return;
    if (event.target.closest("#layouts") && event.code.startsWith("Arrow"))
      return;
    if (event.code === "Enter" && event.target.closest("button")) return;
  }
  event.preventDefault();
  if (!event.repeat) {
    fx.unlock();
    os.press(event.code, key);
    refreshMenu(key);
  }
});
function refreshMenu(key: Key) {
  if (key === "system" || key === "gameMenu") {
    resetClock();
    render();
  }
}
window.addEventListener("keyup", (event) => os.release(event.code));
window.addEventListener("blur", () => {
  os.clear();
  fx.stop();
  resetClock();
});
document.addEventListener("visibilitychange", () => {
  os.clear();
  fx.stop();
  resetClock();
});

const pad = document.querySelector<HTMLElement>(".pad")!;
function direction(e: PointerEvent): keyof InputState {
  const rect = pad.getBoundingClientRect();
  const x = e.clientX - rect.left - rect.width / 2,
    y = e.clientY - rect.top - rect.height / 2;
  return Math.abs(x) > Math.abs(y)
    ? x < 0
      ? "left"
      : "right"
    : y < 0
      ? "up"
      : "down";
}
pad.addEventListener("pointermove", (e) => {
  if (pad.hasPointerCapture(e.pointerId))
    os.move(String(e.pointerId), direction(e));
});
for (const el of document.querySelectorAll<HTMLElement>(
  ".pad,.device > [data-key],.base > [data-key]",
)) {
  el.addEventListener("pointerdown", (e) => {
    if (document.activeElement instanceof HTMLElement)
      document.activeElement.blur();
    if (e.button !== 0 || os.closed) return;
    e.preventDefault();
    fx.unlock();
    el.setPointerCapture(e.pointerId);
    const key = el === pad ? direction(e) : (el.dataset.key as Key);
    os.press(String(e.pointerId), key);
    refreshMenu(key);
  });
  for (const name of [
    "pointerup",
    "pointercancel",
    "lostpointercapture",
  ] as const) {
    el.addEventListener(name, (e) => os.release(String(e.pointerId)));
  }
}

const base = document.querySelector<HTMLElement>(".base")!;
const layouts = document.querySelector<HTMLFieldSetElement>("#layouts")!;
const layoutKey = "pip.layout.v1";
const options = Array.from(layouts.querySelectorAll("input"));
const savedLayout = localStorage.getItem(layoutKey);
const initial =
  options.find((option) => option.value === savedLayout) ??
  options.find((option) => option.defaultChecked)!;
initial.checked = true;
base.dataset.layout = initial.value;
layouts.addEventListener("change", (event) => {
  if (!(event.target instanceof HTMLInputElement)) return;
  base.dataset.layout = event.target.value;
  localStorage.setItem(layoutKey, event.target.value);
});
layouts.addEventListener("click", (event) => {
  if (event.target instanceof HTMLInputElement && event.detail > 0) {
    event.target.blur();
  }
});

lab.addEventListener("click", () => {
  drawer.hidden = !drawer.hidden;
  (lab as HTMLElement).blur();
  lab.setAttribute("aria-expanded", String(!drawer.hidden));
  lab.textContent = drawer.hidden ? "Lab +" : "Lab −";
  if (!drawer.hidden && getComputedStyle(drawer).position === "static")
    layouts.scrollIntoView({ block: "end" });
});
document.querySelector<HTMLInputElement>("#pattern")!.onchange = (e) => {
  os.test((e.target as HTMLInputElement).checked);
  resetClock();
  render();
};
for (const option of document.querySelectorAll<HTMLInputElement>(
  "#speaker input",
)) {
  option.checked = option.value === fx.speaker;
  option.onchange = () => fx.selectSpeaker(option.value);
  option.onclick = (event) => {
    if (event.detail > 0) option.blur();
  };
}
document.querySelector("#sound")!.addEventListener("click", () => {
  if (os.closed) return;
  fx.unlock();
  fx.play([
    ...[110, 220, 440, 880, 2400, 4000].map((frequency) => ({
      frequency,
      duration: 180,
      attack: 5,
      decay: 45,
      volume: 2 as const,
    })),
    [523, 120],
    { frequency: 659, duty: 0.125, duration: 150 },
    { frequency: 784, duty: 0.25, endFrequency: 1046, duration: 180 },
    { waveform: "noise", duration: 100, decay: 90 },
    { frequency: 880, vibrato: 24, attack: 30, decay: 300, duration: 420 },
  ]);
});
document.querySelector("#motor")!.addEventListener("click", () => {
  if (!os.closed) fx.vibrate([150, 120, 240]);
});

const scale = document.querySelector("select")!;
const ruler = document.querySelector<HTMLElement>("#ruler")!;
const slider = document.querySelector<HTMLInputElement>('[type="range"]')!;
const status = document.querySelector("output")!;
const key = "gotchi.ruler.v1";
const saved = localStorage.getItem(key);
if (saved) slider.value = saved;
function resize() {
  const length = slider.valueAsNumber;
  ruler.style.width = length + "px";
  document.documentElement.style.setProperty(
    "--lcd",
    scale.value === "physical"
      ? (length * 23) / 20 + "px"
      : scale.value === "fit"
        ? ""
        : scale.value,
  );
  document.body.classList.toggle("zoom", scale.value === "512px");
  status.value =
    scale.value === "physical" &&
    (localStorage.getItem(key + ".ratio") !== String(devicePixelRatio) ||
      localStorage.getItem(key) !== slider.value)
      ? "Check the ruler and save the scale."
      : "";
}
document.querySelector("#save")!.addEventListener("click", () => {
  localStorage.setItem(key, slider.value);
  localStorage.setItem(key + ".ratio", String(devicePixelRatio));
  scale.value = "physical";
  resize();
});
scale.onchange = () => {
  resize();
  scale.blur();
};
slider.oninput = window.onresize = resize;
resize();
