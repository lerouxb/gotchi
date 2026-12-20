# Gotchi pocket study

**Working design — 01 Pip with 03 Drift’s 17 mm circular D-pad.** Use the coral 42 × 43 mm shell, vertical action keys and two small recessed face buttons. Place B above A on the right, with both 8 mm caps centred 7 mm from the right edge. Their centres sit 15.5 and 27.5 mm below the hinge. This leaves 4 mm between caps and increases horizontal clearance to B from 2.5 to 11.5 mm. If thumbs still collide, try 02 Relay with the same controls or explore intermediate widths. Set aside Drift’s 56 mm shell because it feels too wide for a keychain.

[Open the study](output/pdf/gotchi-study.pdf) · Compare the three shells on page 1, check the recessed controls on page 2 and trace the display wiring on page 3. Page 4 shows the browser layouts. Print page 5 for the A4 fit check.

## Reference board

| Product photos or drawings | What to borrow | Where to test it |
| --- | --- | --- |
| [Original Tamagotchi](https://tamagotchi-official.com/us/series/original/item/01_268/) | A distinctive shell on a chain gives the toy an identity even with the screen off. | Pip puts a tiny face on the lid. Check whether a dangling ring interferes with opening. |
| [Game Boy Advance SP, component drawings](https://csassets.nintendo.com/noaext/image/private/t_KA_PDF/agsmanual_english?_a=DATAg1AAZAA0#page=1) | Folding the screen over the controls gives a clear end to a session and protects the display. | Relay has a straight front edge with a central opening lip. Try finding it by touch. |
| [Playdate](https://play.date/shop/) | A saturated shell and one unusual control make the object easy to recognise. | Check whether the player can distinguish the Game menu from Home. |

## Layout check

These are proposed dimensions in millimetres. Closed sizes exclude the ring and hinge. The gaps below are calculated from the drawings. The horizontal gap runs from the rightmost edge of the direction pad to the left edge of B. On Pip, the recessed controls occupy part of that gap. Relay and Drift show earlier layouts.

| Shell | Closed | Pad to B | What to watch |
| --- | --- | ---: | --- |
| Pip | 42 × 43 | 11.5 | Hold right and alternate A/B. Check thumb clearance and whether reaching B shifts the grip. |
| Relay | 48 × 38 | 7.7 | More room between hands. Separate directions may slow diagonal changes. |
| Drift | 56 × 36 | 12.5 | Most room between hands. Check pocket width and index finger reach. |

All three use the same 128 × 128 scene. Catch the stars and dodge the rocks. At 23 mm a 14-pixel object spans about 2.5 mm. Check whether a player can distinguish the silhouettes and read the timer and menu without coaching.

## Recessed controls

**Compact is the working layout** for Pip, the browser default and the print study. [Compare four placements](output/centre-buttons.png) under **Lab → Centre buttons**. Aligned spaces the centres 12 mm apart. Compact brings them to 9 mm. Upper row and Lower row move the pair clear of the main thumb path. Lower row also moves the speaker slots 1.5 mm toward the lip. The browser remembers the last selection.

[Face layout and section](output/pdf/pip-controls.pdf). Place Game menu (three lines) above Home (house) in the 11.5 mm gap between the D-pad and action keys. Start with 4.5 mm caps in 6 mm wells centred 25.25 mm from the left edge and 17 and 26 mm below the hinge respectively. The rim leaves 2.75 mm horizontally to either neighbouring control. Test recess depth with a solid mock-up. These keys are intended for occasional use. Both buttons pause play. Game offers restart and cart-specific pages. Home controls device settings, character appearance and library access.

Putting all switches on the same side of the base PCB may simplify assembly. Compare actual switch, moulding and assembly costs before claiming savings.

## Battery fit

Keep the 42 × 43 mm control study while testing power options. The [Energizer EA92 drawing](https://data.energizer.com/pdfs/ea92.pdf#page=1) gives a maximum AAA envelope of 44.5 × 10.5 mm. Side by side, two bare cells need 44.5 × 21 × 10.5 mm and three need 44.5 × 31.5 × 10.5 mm. Neither straight layout fits the current footprint. Even the bare cell diameter exceeds the earlier 10 mm base estimate.

Use the page 5 outlines to compare two and three cells. Allow for contacts, door, housing, PCB and key travel. Compare a longer, thicker shell against a smaller power source after measuring current and choosing a runtime target. No battery or final thickness has been selected.

## Display and hinge packaging

[Two-board layout and rear view](output/pdf/pip-packaging.pdf). The display tail stays entirely inside the lid. Only the separate wiring harness moves as the toy opens and closes.

- **Lid PCB.** Mount behind the LCD and terminate the panel flex here. The candidate [Sharp LS013B7DH03 drawing, section 8](https://pdt.static.globalsources.com/IMAGES/PDT/SPEC/309/K1170138309.pdf#page=25) shows a 26.6 × 30.3 mm panel around a 23.04 mm square active area. With the tail at the bottom, leave room above the hinge for the glass edge, fixed fold and connector. Sharp limits full 180°–0° bending to three cycles. Follow its bend zone, radius and direction when assembling. Verify the actual panel and socket stack before setting lid thickness.
- **Base PCB.** Place the controls here. Keep the harness clear of the face switches and battery holder. Decide which board carries the controller before counting the conductors.
- **Hinge.** Start with fine-stranded wire rated for repeated flexing. Secure the bundle in both shells and allow a free section to move through a smooth central channel between pivots. Select wire using its dynamic bend limits. Size the channel around the full moving bundle, including insulation and slack. The 10 mm bay and 6 mm barrel in the drawing are trial dimensions only.

Build a hinge sample with the intended wires. Check for pinching, rubbing, tension at the terminations and interference with the ring and buttons from fully closed to fully open. Cycle it while monitoring continuity and inspect the insulation afterwards. Increase the hinge or lid size if needed.

## Closed clearance

Try recessing the display into the upper half first. Let the perimeter rim stop the lid before the glass or bezel touches the circular D-pad or A/B caps. Check the tallest unpressed key throughout closure and under pocket pressure, allowing for hinge play and shell flex. If the panel and PCB leave too little depth, recess the controls or increase shell thickness. Set the recess depth after measuring a physical stack.

## One review

1. Print page 5 at actual size. Verify the 50 mm line. Cut out the bodies and menu inserts. Fold each through the hinge.
2. Try opening each and holding right while tapping B. On Pip, alternate B and A, then try Home and Game deliberately. Mark thumb overlap, grip changes and unintended touches. Read the display at a natural distance.
3. If Pip feels cramped, compare Relay. Its drawing shows separate keys. A 17 mm circular pad at the same centre would leave 6.5 mm to B.

| Tester / date | Shell | Lid access | Reach / stray touches | Game / menu legibility | Carry preference |
| --- | --- | --- | --- | --- | --- |
| Pending | | | | | |

Paper leaves key travel, lid clearance, hinge torque, keyring swing, weight and real LCD contrast unresolved. Test those with a physical prototype.

## Browser proposal

Extend the touch targets slightly beyond the visible recessed caps without overlapping neighbouring controls. Start in Fit so the entire toy is reachable. Keep Open / Close focusable outside the shell. Let the experiment panel sit beside the toy on wide screens and below it on phones. Persist the ruler adjustment, prompt for a recheck after browser zoom changes and log the preview used for each trial. At 4× the LCD alone needs 512 CSS pixels. Test scrolling on short displays before relying on this mode for touch play.
