# Gotchi — a pocket clamshell with a growing game library

## 1. Product and prototype

Open the toy, discover today's game or a moment in your companion's story, play a quick round or settle into a puzzle, fold it shut and put it back on your keychain. The screen and buttons are protected when closed. The long-term hardware goal is a low-power, battery-operated toy with a reflective display that can show a static image between turns.

Build a **browser prototype** to answer three questions before committing to hardware.

1. How much human time does it take to turn AI-generated ideas into games worth keeping?
2. Can people understand and play them on a 23 mm monochrome screen with these controls?
3. Do people come back to discover tomorrow's game?

**Separate releases from daily play.** Generate in batches, curate the best games and keep a reserve of approved releases. Start by testing whether one new game a week is sustainable. Each release joins a permanent local library. A daily challenge can reuse any released game with a fresh seed. The toy should remain playable offline even if updates stop forever.

For now simulate releases locally. Bluetooth delivery through a phone or website, battery life, enclosure design and the choice of firmware runtime are later investigations. Keep the prototype small enough to run the first experiment before building the full library UI.

## 2. Simulated hardware

Use strict TypeScript compiled to JavaScript with Vite, Canvas and browser APIs. No external game engines. The browser models the player experience. Verify memory, power and timing separately on real hardware.

### Display and shell

- Model a 1.28-inch Sharp Memory LCD, 128 × 128 pixels. Use a 16,384-byte `Uint8Array` with values 0 (light) and 1 (dark). A packed hardware framebuffer would occupy 2,048 bytes.
- Only the host converts bits to `ImageData` and calls `putImageData`. Use a reflective palette (#D8DFD0 and #1A1C19), pixelated scaling and an optional inverted preview. Carts draw through `GfxAPI` only.
- Put the screen in the upper lid, with the circular D-pad, X above Z and smaller recessed Q and Home (house) buttons between them on the lower face. Make it feel like a small toy from the first playable build. Keep experiment controls in a collapsible drawer outside it.
- Offer 4× development zoom (512 × 512) and a calibrated physical preview (~23 × 23 mm). Provide a ruler and scale slider, persist calibration and check it after browser zoom changes. Record the preview used for each test. Check thumb reach separately with a life-size mock-up.

### Controls

| Physical input | Keyboard | Owner and convention |
|---|---|---|
| D-pad | Arrows / WASD | Cart movement or navigation |
| Z | Z / K | Cart primary action |
| X | X / J | Cart secondary action |
| Upper recessed key, Q | Q | Cart-defined third button, defaults to pause and options |
| Lower recessed key, Home | Enter / Escape | Pause and open the device menu |

Button placement, symbols and key bindings are prototype defaults. Support simultaneous pointer and keyboard input. Track sources independently, release on pointer cancellation or lost capture, and clear input on blur. Ignore shortcuts while typing in the drawer.

### Sound and touch

Prototype **one piezo voice and one vibration channel** so we can evaluate either or both before choosing components.

- Start Web Audio on a user gesture. Model a tiny monophonic synthesizer in `src/audio.ts`. Choose a pulse wave (12.5%, 25% or 50% duty) or generated noise for percussion. Support pitch slides, vibrato, attack and decay, four relative note levels and sequences. Tracker extends this in the browser with a four-channel sequencer. Its one-voice mode time-shares the parts to approximate the hardware constraint.
- Schedule notes on the audio clock so brief cues work between game ticks. A new beep, sound or sequence replaces the current voice and cancels all remaining notes. Stop and disconnect finished nodes. Generate noise independently of the gameplay RNG so muting never changes a run.
- Tracker and Loop Pad schedule overlapping sounds with `api.sequencer` and use its audio clock for note timing. Opening a menu or closing the lid silences queued voices and pauses transport. The other carts keep their existing monophonic behaviour.
- Use browser vibration when available. Show a timed indicator in the drawer even without a motor. A new pattern replaces the previous one. Judge tactile feel on a physical device.
- Persist OS Volume (Off / Low / Medium / High) and Vibration (On / Off) independently. Scale the cart’s relative note level by the master volume. Selecting Off immediately cancels audio, including queued notes. Disabled or unavailable channels silently ignore requests. Keep essential cues visible when both are off.
- Stop both channels and discard pending events on pause, lid close, exit, restart or failure. Defer hardware limits until component tests.

### Lid switch

Make the shell open and close in the first playable prototype. Provide a clickable lid and a keyboard-accessible Open / Close control that stays reachable when shut. Both simulate a hidden switch that reports lid state to the OS. It is separate from the eight buttons.

- Closing covers the display and controls, freezes the current screen and simulation, clears input and stops sound and vibration immediately. Ignore gameplay buttons while closed.
- Opening restores the same frame or menu, including an already paused game. Discard elapsed time and require fresh button presses. Opening never restarts a game or replays interrupted feedback.
- Later, test a hidden mechanical switch or magnetic sensor on the enclosure. Defer the component choice and sleep/wake electronics.

## 3. Strict Game Cartridge API (`src/types.ts`)
Every micro-game ("cart") is a self-contained module exporting a default object conforming to the `Cart` interface.

```ts
export type Bit = 0 | 1;

export interface ButtonState {
  readonly held: boolean;
  readonly pressed: boolean; // true on the first update after a press
}

export interface InputState {
  readonly up: ButtonState;
  readonly down: ButtonState;
  readonly left: ButtonState;
  readonly right: ButtonState;
  readonly a: ButtonState;
  readonly b: ButtonState;
  readonly gameMenu: ButtonState;
}

export type Sound = {
  duration: number;          // milliseconds, positive
  volume?: 0 | 1 | 2 | 3 | 4; // 0 silent, default 4
  attack?: number;           // ms from silence to peak, default 0
  decay?: number;            // final ms fading to silence, default 0
} & ({
  waveform?: "pulse";        // default
  frequency: number;         // starting Hz
  endFrequency?: number;     // linear slide, default same as frequency
  duty?: 0.125 | 0.25 | 0.5; // default 0.5 (square)
  vibrato?: number;          // pitch depth in Hz at 6 Hz, default 0
} | {
  waveform: "noise";
});

export type Note = Sound | readonly [freqHz: number, durationMs: number];

export interface CartAPI {
  openGameMenu(): void; // Pause and show the standard options.
  readonly sequencer?: {
    readonly time: number | null; // Audio clock in seconds, null when unavailable.
    readonly generation: number; // Changes when the host silences playback.
    schedule(sound: Sound, time: number): void;
    stop(): void;
  };
  load?(): string | null; // Per-cart save, or null if absent or unavailable.
  save?(data: string): boolean; // False if local persistence fails.
  recall?(fact: string): string | null; // Story fact shared between carts.
  remember?(fact: string, value: string): boolean; // False if persistence fails.
  readonly utcDay?: number; // Shared UTC day for daily boards.
  readonly bestScore?: number; // Highest completed score for this cart.
  readonly input: InputState;
  beep(freqHz: number, durationMs: number): void;
  sound(effect: Sound): void;
  play(notes: readonly Note[]): void;
  vibrate(pattern: number | readonly number[]): void;
  rand(): number; // Seeded PRNG [0, 1); use instead of Math.random()
  setScore(score: number): void;
  gameOver(finalScore: number): void;
}

export interface GfxAPI {
  owner(x: number, y: number, scale?: number, color?: Bit): void; // 13 × 13 portrait
  pet(x: number, y: number, scale?: number, color?: Bit): void; // 13 × 9 companion
  clear(color?: Bit): void;
  pset(x: number, y: number, color?: Bit): void;
  line(x0: number, y0: number, x1: number, y1: number, color?: Bit): void;
  rect(x: number, y: number, w: number, h: number, color?: Bit, fill?: boolean): void;
  circle(x: number, y: number, r: number, color?: Bit, fill?: boolean): void;
  sprite(bitmap: readonly Bit[], x: number, y: number, w: number, h: number, color?: Bit): void;
  text(str: string, x: number, y: number, color?: Bit, scale?: number): void; // Built-in 5x7 or 8x8 bitmap font
}

export interface CartMeta {
  id: string;
  title: string; // Max 12 chars including the + suffix for steered editions
  author: "human" | "ai-raw" | "ai-steered";
  version: number;
}

export interface Cart {
  meta: CartMeta;
  create(): CartInstance;
}

export interface CartInstance {
  /** Receive Game as a third button instead of automatically pausing. */
  readonly handlesGameButton?: boolean;
  readonly menuPages?: readonly { label: string; draw(gfx: GfxAPI): void }[];
  init(api: CartAPI): void;
  update(api: CartAPI, dt: number): void;
  draw(gfx: GfxAPI): void;
}
```

---

### Rules for cart authors

- Export a default `Cart` factory. Call `create()` and then `init()` once per run. Keep mutable state inside the instance. Restart with the same seed and fresh state.
- Run fixed updates at 30 Hz, `dt = 1 / 30` seconds. Latch a press until the next update, even for short taps. Deliver it once, independent of display refresh. Clamp accumulated time after stalls.
- Use only `api.rand()` for randomness. Keep drawing free of state changes. The host clears to 0 before every draw. Round coordinates to the nearest pixel and clip off-screen writes. Default ink is 1. Sprite bits are row-major, 0 transparent and 1 ink. Use a built-in 5×7 uppercase bitmap font with integer scaling.
- `beep` plays a plain square tone. `sound` plays one effect. `play` schedules consecutive effects or [Hz, ms] pairs, with 0 Hz for rests. Attack and decay fit inside the duration. If their sum exceeds it, shorten both proportionally. Hold the peak between ramps.
- Keep cues short and recognisable by rhythm or pitch even if hardware approximates the envelope or volume. Vibration patterns alternate on/off durations in milliseconds, starting on.

```ts
api.beep(880, 50); // menu tick
api.sound({ frequency: 400, endFrequency: 1200, duration: 150, duty: 0.25 }); // jump
api.sound({ waveform: "noise", duration: 200, decay: 200, volume: 2 }); // impact
api.sound({ frequency: 600, vibrato: 20, attack: 30, duration: 400 }); // warning
api.play([[523, 80], [659, 80], [0, 30], { frequency: 784, duration: 180, decay: 150 }]);
```

These are separate examples. Use a single `play` call for a jingle so later notes do not interrupt earlier ones.
- The OS owns Home, lid, settings and score storage. Set `handlesGameButton: true` to receive Q through `api.input.gameMenu.pressed` and `.held` like Z and X. The cart decides whether to pause, open a map or inventory, or use it for gameplay. Call `api.openGameMenu()` to offer the standard options from there. Carts can supply up to three read-only menu pages with labels of ten characters or fewer. Draw above y=114 so the OS can show X Back. On `gameOver`, freeze the final score once and offer retry or exit. No DOM, Canvas, network, wall clock, storage or external dependencies in carts.

## 4. Player experience

Draw the OS with the same graphics API and screen as the games. Start with one playable game and the system menu.

- **Q** follows the cart’s controls. The fallback menu offers Resume, Restart and cart pages such as How To. **Home** offers Resume, Volume, Vibration, Characters and Library. Home and the fallback menu pause immediately. Use D-pad to navigate, Z to select and X to return. Consume menu input so it cannot trigger game actions. Lid closure takes precedence over every menu.
- **Characters** in Home lets the player change either appearance at any time. Up/down selects the owner or pet. Left/right cycles looks and saves immediately. Keep story identity independent of appearance. Draw the owner with `gfx.owner` in dialogue.
- **Companion** follows the player across games. Use `gfx.pet` for the controllable character when it fits. Puzzle games can show a portrait in a hint, dialogue or reaction after the round. Leave the board clear when space is tight. Changing pets must preserve hitboxes, scores and seeded outcomes.
- **Daily** picks one game from the released pool with a deterministic challenge seed. Pin the date (UTC), cart ID, version and seed so adding games or changing registry order cannot alter an existing challenge. Use the same schedule for all testers. Identical input on the same challenge should reproduce the run.
- **Library** keeps every released cart playable with its high score. Include New for the latest release, Shuffle for a surprise and Favourites for repeat play. Save settings, favourites and scores locally with a versioned schema and corrupt-data fallback. Keep drafts and test scores separate.
- A five-game shuffle with shared lives is a later experiment. First see whether people return for individual games.

### Daily story experiment

Some days can consist entirely of a conversation. Try a short adventure with two roles. You choose the owner's words or actions. Your pet notices clues, makes suggestions and occasionally acts on its own. In a game you can take control of the pet. Compare this with telling the same story entirely from the pet's point of view before committing to either approach.

**Example — The bell under the pier**

1. A wet brass bell rolls out of your pet's blanket. “It rang when I dug it up. But look. No clapper.” Choose **Ring it** or **Keep quiet**.
2. If you rang it, your pet wakes you before dawn. “Something rang back.” Follow a trail of wet footprints to the pier. If you kept quiet, the pet has spent the night listening. “It hums when the tide goes out.” Search under the boards. Both paths reveal a locked ferry gate.
3. At the gate the ferryman asks, “Which of you called me?” Let the owner answer or let the pet speak. Remember who spoke when the pair next needs a favour. A later puzzle could use the bell's rhythm, with a visual clue for silent play.

Prototype one exchange per visit, a large portrait and two short choices. Use up/down and A, show who is speaking and save a confirmed choice locally before revealing the next beat. Let missed days wait for the player. A branch can rejoin the main path while keeping a detail that changes later dialogue. Keep personal progress separate from the shared challenge seed and scores. Test whether people come back to see what the pet does next before adding inventories, levels or combat.

## 5. Validation experiment

### Design and generation

Use the references in section 6 to invent original games. Aim for a first meaningful action within five seconds, clear feedback and a one-button retry. Use 30–60 seconds as a guide for quick arcade rounds. Let puzzles and turn-based games take several minutes, with untimed decisions and undo where useful. Prefer bold silhouettes and minimal text. Test patterned shading and motion at physical size for legibility and shimmer.

Keep these materials alongside the prototype as the pilot develops. Start with short prompts and a rubric.

| File | Purpose |
|---|---|
| `GAME_DESIGN.md` | Physical constraints, play experience and examples of readable designs |
| `INSPIRATIONS.md` | Expand section 6 into a catalogue of mechanics and control ideas |
| `IDEA_PROMPT.md` | Generate concepts describing player action, goal, failure, escalation and a distinctive twist |
| `CART_PROMPT.md` | Implement a supplied concept or invent one directly using the exact section 3 contract |
| `EVALUATION.md` | Freeze the rubric, time budget and test procedure before generation |

### Pilot

Treat these sample sizes and time limits as starting assumptions. Run a small batch first, then expand if the results are informative.

1. **Compare two routes.** Generate 20 direct games. Separately generate 100 ideas, shortlist 20 before seeing code and implement those. In each route aim for five games each of reflex, puzzle, memory and strategy. Use the same model, API, constraints and testing time. Count the time spent selecting ideas.
2. **Preserve the first attempt.** Save the source and log failures, including games that never compile. Play at calibrated size without coaching. Record whether the concept seems worth pursuing separately from whether the implementation works.
3. **Steer promising attempts** for up to ten minutes each. Keep the original result, record each revision and rate the final version separately. Count skipped attempts in the denominator. Later compare human-designed briefs, reusable mechanics and human-led development if useful.
4. **Curate a release queue.** Only promote games a tester would willingly play again and that pass the readability and control checks. Keep approved games separate from scheduled and released games.

| Verdict | Working definition |
|---|---|
| Broken | Cannot complete a normal round due to errors or unusable controls |
| Playable/Dull | Works but gives little reason to replay |
| Salvageable | Has a promising loop and a specific fixable issue |
| Shippable | Understandable, legible at size, reliable and worth replaying |

Use a local drawer to load a draft, display errors, record results and export/import JSON. Log attempt ID, route, genre, model/version, full prompts, source revisions, cart ID/version, seed, tester, initial and final verdicts, steering minutes, total human minutes, readability, replay choice and failure notes.

Report raw and final shippable counts over **all attempts** by route and genre, median steering time, common failure modes and total human hours per keeper including rejected attempts. Use these results to estimate a sustainable release cadence. A small pilot gives directional evidence.

### Return visits

Give a small group a two-week browser trial with daily challenges and a weekly addition. Track voluntary return days, repeat plays and whether people revisit older games. Ask what brought them back and when they stopped. Separate first-day curiosity from second-week use. Browser results cannot settle how a physical keychain feels.

## 6. Design Inspirations & Micro-Game Archetypes
Use these references when brainstorming new game concepts, designing reference carts, or prompting an LLM to generate fresh entries for the game pool:

### Pocket Toys & Companion Handhelds
* **Tamagotchi & Bitzee:** Ultra-short 15–60 second loops (guessing, shell games, catch/dodge, timing, Simon Says fake-outs).
* **Nintendo Game & Watch:** Single-screen, escalating-speed score-chasers with zero scrolling and clear spatial rhythm.
* **Dreamcast VMU, PlayStation PocketStation, Pokéwalker, & Pokémon Mini:** Tiny 1-bit LCD pocket loops, pinball, mini-battles, and compact puzzles.
* **Flipper Zero & "9999-in-1" LCD Brick Games:** Extreme minimalism—squeezing racing, tank battles, snake, breakout, and falling blocks onto a low-res 1-bit grid.
* **Tactile Reflex Toys (*Bop It*, *Simon*, *Lights Out*):** Zero story, zero menus; pure escalating prompts and logic grids.

### Indie & Niche Micro-Consoles
* **Playdate:** 1-bit Sharp Memory LCD, D-pad + A/B, weekly "Season" surprise drops.
* **Arduboy & Thumby:** Open-source 1-bit micro-game libraries—great reference for what stays readable on tiny monochrome screens.
* **Pebble Smartwatch:** Reflective Memory LCD micro-games designed for 30-second bursts.

### Micro-Game Compilations & Genres
* **WarioWare, Bishi Bashi, & Dumb Ways to Die:** Rapid-fire, absurd premises with instant-fail conditions and 1–2 word prompts.
* **Rhythm Heaven:** Minimalist 1- or 2-button rhythm micro-games that teach rules through audio/visual cues alone.
* **UFO 50 & NES Remix:** Weird, self-contained retro mechanics and 10–20 second micro-challenges sliced from classic formats.
* **Clubhouse Games (51 Worldwide Classics):** Distilled parlor, card, and board games (solitaire variants, Mancala, Connect Four, mini-golf, bowling).
* **Hyper-Focused Arcade Score-Chasers:** *Super Hexagon*, *Downwell*, *Canabalt*—one tight mechanic, 30–90 second runs.

### Adjacent Formats (High-Value for AI Generation)
* **Daily Web Rituals (*Wordle*, *Connections*, *Puzzmo*):** Fixed, learnable rule sets paired with a shared deterministic daily seed.
* **Fantasy Consoles (*PICO-8*, *WASM-4*, *TIC-80*, *Bitsy*):** Strict retro constraints and tiny self-contained carts.
* **Solo Micro-Boardgames (*Button Shy* 18-card games, *Palm Island*, Roll-and-Writes):** Turn-based, deterministic puzzles and push-your-luck games—often easier for an LLM to nail than twitch-reflex action games.

---

## 7. Implementation order

### Phase 0A — Design study

Before building any emulator visuals, explore what would make someone want to carry this toy and open it every day. Use sketches and static mock-ups. Keep the study small enough to choose a direction in one review.

See [DESIGN.md](DESIGN.md) and the [five-page study](output/pdf/gotchi-study.pdf). Use Pip (01) with Drift’s circular D-pad for the first build. Keep Relay (02) as a fallback pending the hands-on check.

- [x] Collect a short reference board from pocket toys, folding gadgets and handhelds. Annotate what makes each feel inviting, pocketable or easy to use.
- [x] Sketch three distinct clamshell concepts side by side, open and closed at the same scale. Vary silhouette, proportions, materials, colours and button shapes. Show the hinge, keyring attachment and both auxiliary controls on Pip. Use the same 23 mm screen and sample game in all three.
- [ ] Check the strongest layouts with a printable 1:1 outline. Compare thumb reach, accidental presses, lid access and readability of a game and system menu. Flag assumptions that need a physical prototype.
- [x] Mock up the emulator on desktop and phone. Show how to open the closed toy, how the controls fit around the screen at play size, and where zoom, calibration and the experiment drawer sit without obscuring play.
- [x] Review the concepts together and select or combine a direction. Record the mock-ups, decision, trade-offs and remaining questions in `DESIGN.md`. Use the selected design for the first playable build.

### Phase 0B — Scaffold

Keep each implementation phase runnable. Use the smallest implementation that answers the next question.

- [x] Set up Vite, strict TypeScript, `dev`, `build` (type-check then bundle) and `preview`. Enable `noUncheckedIndexedAccess`, `noImplicitOverride` and `noUnusedLocals`.
- [x] Put section 3 in `src/types.ts`. Boot a 128 × 128 test pattern from `src/main.ts`.
- [ ] Verify physical calibration with a ruler on the target display.

### Phase 1 — A toy you can play

- [x] Build the framebuffer, bitmap font and primitives in `display.ts`. Check lines, circles, clipping, sprites and glyphs on a fixed test screen.
- [x] Add the fixed loop, seeded RNG, keyboard and multitouch input, feedback channels and the clamshell from `DESIGN.md` in `index.html` and `style.css`.
- [ ] Start with a beep and a short sequence. Test all three pulse widths, noise, a slide, vibrato and a fading note. Check interruption mid-jingle, mute, persisted master levels and independent vibration. Verify the same replay produces the same game state with sound on or off.
- [x] Implement the lid and system menu in `os.ts`. Test closing during movement, during a queued sound and vibration, and while paused. Verify silence, no catch-up and no stuck inputs on reopening.
- [x] Build the first reference cart in `src/carts/starfall.ts`. Verify silent replay and one-button retry.
- [ ] Check the first five seconds without coaching, readability and feel at actual size. Audition the cues and try vibration on a physical device. Revisit the API before generating games.

Run `pnpm dev` for the prototype, `pnpm test` for display and cart checks and `pnpm build` for the strict production build. Lab contains the display pattern, ruler and feedback tests. Starfall uses seed 1 for repeated runs.

### Exploratory games

The prototype boots into a local library using `src/carts/index.ts`. Use the D-pad and Z to launch a cart. Q usually opens the game menu. Home → Library leaves the current run. Best scores are saved per cart. These exploratory builds are outside the generation pilot. Use `ai-raw` when the human picked a genre or concept. Reserve `ai-steered` for versions with hands-on human game design. Register each steered edition in the original entry’s `plus` field with a distinct ID and the original title followed by `+`. The library displays the pair on consecutive rows using the same compact font.

| Cart | Controls and goal | What to test at size |
| --- | --- | --- |
| Sunlance | Steer with the arrows, hold Z to fire, tap X for a charged beam and Q to clear bullets once per sector. Destroy both guns before targeting the carrier core. | Can you distinguish incoming rounds from your own shots and tell when the core opens? |
| Sunlance+ | Same controls as Sunlance. Shoot all three six-hit pods for wing guns, a shield, rapid fire and a 500-point set bonus. | Can you count the remaining hits, read the pod timer and dodge when a gun flashes? |
| Cascade | Z turns a pair, Up swaps, Down accelerates and X drops. Join four alike. | Can you spot disconnected pieces falling into a chain? |
| Letterpress | Trace five words with arrows and Z. X undoes, Q opens hints. Left on the title selects earlier UTC days. | Can you read the letters, track the cursor and correct an ambiguous path? |
| Ricochet | X aims, Z launches, arrows steer the paddle. Hold X during play for slow motion. | Can you anticipate rebounds and distinguish bonuses from the ball? |
| Echo Grove | Choose Normal or Reverse with left/right, Z starts, arrows repeat the calls. X replays once and Q opens practice. | Can you follow double notes with the sound off and distinguish the calls through the piezo filter? |
| Blackwood | Left/right selects a card, Z plays it, X ends the turn and Q opens the deck. Draft or heal between fights. | Can you spot the Sap cost, predict incoming damage and use block before Ram? |
| Hexwheel | Left/right picks a reel, X holds, Z spins, Down strikes. Q shows symbols and relics. | Can you compare incoming damage against block and decide whether to respin? |
| Iron Orchard | Arrows drive, Z fires, hold X to lock aim. Q pauses on radar, Z opens options. | Can you spot incoming fire, bank shots off steel and distinguish tanks at size? |
| Loop Pad | Tap Z to toggle a step and X to play. Hold Z and move to tune. Hold X for layer switching, mixing and pattern selection. | Compare with Tracker at 23 mm. Can you distinguish the playback step from the cursor and make a beat with one thumb? |
| Tracker | Z plays a song or stops at the current row. X from the list opens the editor. In the grid Z edits notes and X opens controls. While playing, Up loops a bar, Down toggles single-voice playback and X returns to songs. | Compare the three demos at different volumes. Can you follow the parts and hear the trade-offs of a single voice? |
| The Lighthouse | Explore Gull Rock in first person. Up/down walks, left/right turns, Z interacts and X opens the chart. Use the tide boots, lantern and rope to recover oil and a prism, then light the beacon. | Are the routes legible on a 128-pixel screen? Can you find the cave shortcut and use the tower to orient yourself? |
| Little Kingdom | Grow an isometric island to 12 folk and 8 joy by the end of year four. Z builds or inspects. X opens the council. Review the harvest and choose a policy before voting. | Are the active tile, neighbouring bonuses and winter shortages clear at physical size? |
| Pocket Dungeon | Select a numbered delve with left/right and a kit with up/down. Walk into foes, Z pulses or waits, X opens the map and bag. Take the crown on floor five. | Can you spot attack warnings, revisit missed items and win with different kits? |
| Pinball | Hold and release Z to launch. Left or X flips left, right or Z flips right. Up nudges. Light the three planets for multiball, then shoot the left orbit to build the multiplier. | Can you track a fast return while the table scrolls and use both flippers comfortably? |
| Night Shift | Investigate a bell beneath the Tide Hotel. Up/down changes floors, left/right selects a point of interest, Z interacts and X opens the notebook or backs out of a choice. | Can you follow the guest accounts, solve both puzzles without sound and discover all three endings? |
| Night Run | Steer, draft behind traffic and overtake. Z boosts, X brakes. | Can you judge the bend and distinguish pickups from cars? |
| Dice Duel | Pick a guard die with left/right. X rerolls it once. Z attacks with the other two. Choose healing or strength between foes. | Can you predict the damage and spot doubles? |
| Prism | Route light through every crystal on eight untimed boards. Z flips a mirror, X undoes. Neighbours turn together from board four. | Can you see which mirrors will turn and plan several moves ahead? |
| Beat Club | Tap X on the upper lane and Z on the lower lane as notes cross the rings. Play three songs. | Can you keep a chain going with sound off? |
| Moon Links | Aim with the D-pad. Hold and release Z to swing. X toggles the putter. Sink each of six holes in eight shots or fewer. | Can you read the terrain, wind and power gauge? |
| Ink Bay | Steer the lure into fish. Hold Z to reel, release during a struggle, X cuts the line. Catch all four kinds for a bonus. | Can you see tension building and follow the lure across the light and dark water? |
| Windpost | Move left/right, jump with Z and hold X to glide. Collect three letters on each island and deliver them at the post office. Land on bugs and use springboards for height. | Can a player time the jump, release Z and reach X comfortably? Are the next landing and mail visible? |
| Bell Tide | Push crates onto rings, ring the bell with Z to exchange water and planks, undo with X. Reach the door in six rooms and choose who calls the ferry. | Can a player distinguish open doors, water, targets and crates? Does the final choice make the owner and pet feel distinct? |
| Starfall+ | Move left/right. Start with 30 seconds. Every five consecutive catches earn 1s, or 2s with a skim. Q pauses for stats, music and options. | Can you maintain ×4 fever and risk a close dodge every five stars to sustain overtime? |
| Starfall | Move left/right to collect stars and dodge rocks. | Compare the short score chase with the longer games. |

Little Kingdom saves one island locally through the OS after construction, clearing and season votes. Restart returns to its title. Resume restores the island. X on the title offers a confirmed reset. At the end of year four, Z banks the score and X continues without a deadline. Time passes only when you vote.

The Lighthouse autosaves one voyage locally, including facing, discovered cave passages, equipment and solved puzzles. The title offers resume and a confirmed new voyage. Unfinished dial inputs reset when you leave a puzzle.

Loop Pad stores three editable demos and three sketch slots independently of Tracker. Each layer has its own cycle length and level. The tempo and swing apply to the whole loop. A long press on either button keeps the corresponding controls open until you pick a menu or tap to finish.

Tracker autosaves the three editable demos and two sketches together locally. Resetting one slot requires confirmation. Each song has up to eight bars of 16 steps. The clipboard and playback settings last only for the session.

Other carts keep progress, checkpoints and undo history for the current run. Pause with Home or close the lid to take a break.

### Phase 2 — Test the idea early

- [ ] Write the generation prompts and evaluation rubric. Start with reviewed local TypeScript carts in `src/carts/index.ts` and a minimal logger in `harness.ts`. Show build and runtime errors. Keep arbitrary pasted code disabled.
- [ ] Try a few games from each route. Fix issues in the test procedure, freeze the protocol and run the section 5 pilot. Record exploratory trials separately.
- [ ] Summarise results and decide which production approach and release frequency merit a player trial.

### Phase 3 — Test the daily habit

- [ ] Try the three-visit story above with saved choices, offline resume and a later callback. Compare voluntary return visits after story days and game days.

- [ ] Add the local release queue, library, daily schedule and saved scores. Verify offline play after initial installation, stable daily challenges, and persistence across reloads.
- [ ] Run the return-visit trial. Document results, setup, how to add a game and how to reproduce a challenge in the README.

### Later — only as needed

- [ ] Test [closed clearance](DESIGN.md#closed-clearance). Try recessing the display so the rim takes the load and the lid clears the circular D-pad and A/B, even under pocket pressure.

- [ ] Add deterministic replay from seed, cart version and per-tick inputs. Add a second reference cart such as Snake if it helps test the API.
- [ ] Before enabling live paste, isolate execution, restrict access to host APIs and add a watchdog that can terminate a hung cart. Verify that errors and infinite loops leave the shell responsive. A TypeScript interface or worker alone does not enforce those restrictions.
- [ ] Check the [two-board layout](DESIGN.md#display-and-hinge-packaging) against the full rectangular LCD and fixed flex connection behind it. Cycle-test a separate flex-rated wire harness through the hinge before fixing enclosure dimensions.
- [ ] Compare [two and three AAA cells](DESIGN.md#battery-fit) with smaller power options before setting the base dimensions. Include the holder, contacts, door and PCB.
- [ ] Test a life-size enclosure, recessed button reach, lid detection, piezo and motor. Measure battery use, frame time and memory on a candidate microcontroller such as the nRF52840. Decide whether to run scripts or port games, then investigate update delivery.

### Speaker simulation

In Lab, switch between the default 4 kHz piezo, a 2.4 kHz piezo and unfiltered audio while a track plays. The choice persists locally. Test audio starts with a 110 Hz to 4 kHz pitch comparison. Tracker’s one-voice mode controls note scheduling separately.

The nominal frequencies come from [Murata’s external-drive sounder examples](https://www.murata.com/-/media/webrenewal/support/faqs/products/sound/sounder/char/sc0002/p37e.ashx?la=en). The curves are estimates. Both presets use a second-order high-pass at 0.3 times the nominal frequency, a 9 dB peak at that frequency with Q of 5, a second-order low-pass at 1.8 times that frequency and 6 dB of output trim. Compare with a measured frequency sweep in the final case before using this to judge hardware loudness.

### Hardware note — passive piezo trial

Try two channels of one [nRF52840 PWM peripheral](https://docs.nordicsemi.com/r/bundle/ps_nrf52840/page/pwm.html) with a shared counter and opposite polarity. At 3.3 V, a 50% pulse ideally swings between −3.3 V and +3.3 V across the piezo (6.6 V peak-to-peak). Each GPIO switches between ground and 3.3 V. Compare this with single-ended drive for a quieter setting. Park both outputs low for silence.

Select protection and series resistance for the actual transducer and GPIO drive limits. Measure switching current, pin transients, sound level across pitches and battery cost in the enclosure. Check whether the quieter mode needs DC blocking. Pulse width also changes timbre, so test loudness separately. If only Off / Quiet / Loud are useful, map the simulator levels to those settings and audition simplified envelopes and noise before considering extra circuitry. Keep this experiment outside the first browser pilot.
