# New games: Chainle, Geocrumble, PaintSwirl, Langle

Design: `fatherdle.pen` → `4. Redesign v2` → `Screens · New games` (icons and feed result cards). The icons are also on `Component · Game icon`. PNG: `screens/10-new-games/new-games.png`.

The share texts below are the test strings for the `/test` page and the parser unit tests. Paste them exactly, including line breaks and emoji.

## Icons and colours
| Game | Code | Base | Edge glow | Letter colour |
| --- | --- | --- | --- | --- |
| Chainle | CH | #A9A69E (grey) | #E0B84C (gold) | ink |
| Geocrumble | GC | #D4A537 (yellow) | #8B5E2B (brown) | ink |
| PaintSwirl | PS | #B79CF5 | #F2A7C3 | ink |
| Langle | LG | #1F3F7A (dark blue) | #8EC5F2 (light blue) | paper #F6F3EA |

These use the same icon recipe as the other games: Anton two-letter code at 27/48 of the icon size, and a 4 × 4 mesh with the base colour inside and the edge colour around it. Feed panels and the game name in card headers use: Chainle #C9C3B4, Geocrumble #D4A537, PaintSwirl #B79CF5, Langle #8EC5F2 (the light blue, since the dark-blue base would hide the ink text).

---

## 1. Chainle
**Share text**
```
Chainle #116 · 3,875 🔗 Beat 86% of players 🟨🟨🟨🟧🟩 https://chainle.io
```
**How it works (chainle.io/faq):** each round you link a word to the clues. Every accepted word scores up to 1,000 ("any word just as close [as the strongest link] also scores the full 1,000"). The share has one coloured square per round. "Beat N% of players" only appears once enough people have played.

**Parse**
- `^Chainle #(\d+)` → puzzle number.
- `· ([\d,]+) 🔗` → total score (strip commas).
- `Beat (\d+)% of players` → percentile (optional).
- Squares `[🟩🟨🟧🟥⬜]` → one per round. Rounds = the number of squares (5 here), and the max = rounds × 1,000 (5,000 here).
- The URL is ignored.

**Points in the league:** higher total is better. Rank by total; ties share the place.

**Card:** five chain links, one per round, coloured by the round's square (🟩 #5CC8B0, 🟨 #FFD93D, 🟧 #FF8A3D). The big number is the total, the progress bar is total / max, and the caption reads "of 5,000 · beat 86% of players".

**Open question:** the FAQ doesn't define the square colours or the total formula. For now, treat them as an ordinal tier (🟩 best). Confirm the thresholds with the game's results screen before using them for anything other than colour.

## 2. Geocrumble
**Share text**
```
Geocrumble · Dec 12, 2026 🧩🧩🧩🧩🧩✅ 🧩🧩🧩🧩✅ 🧩🧩🧩🧩🧩🧩✅ 2,450 / 3,000 My best Geocrumble score yet.
Can you beat 2,450?
```
**Parse**
- `^Geocrumble · (\w{3} \d{1,2}, \d{4})` → the puzzle date. There's no puzzle number, so the date is the key.
- Rounds: split on spaces and keep groups that match `(🧩*)(✅|❌)`. Pieces per round = the count of 🧩 before the mark, and solved = ✅ (❌ or no mark = not solved). Here that's 5, 4 and 6 pieces, all solved.
- `([\d,]+) / ([\d,]+)` → score and max (2,450 / 3,000).
- "My best Geocrumble score yet." → personal-best flag (optional). The "Can you beat" line is ignored.

**Points:** higher score is better. Fewer pieces is the tiebreak.

**Card:** one row per round. Each row has a small ink square per piece revealed, then a lime dot if solved (an empty ring if not). The big number is the score, the caption is "of 3,000", and a PB adds "· best yet" plus the PB sticker in stats.

## 3. PaintSwirl
**Share text**
```
PaintSwirl #17 — 249/300 · Top 35% 🟩 87 🟩 83 🟩 79 https://paintswirl.com/
```
**How it works:** three tries. Each try scores out of 100, and closer to 100 is better. The total is out of 300.

**Parse**
- `^PaintSwirl #(\d+)` → puzzle number. The dash after it can be an em dash, en dash or hyphen, so allow `[—–-]`.
- `(\d+)/(\d+)` → total and max (249 / 300).
- `Top (\d+)%` → percentile (optional).
- Tries: every `[🟩🟨🟧🟥⬜]\s*(\d{1,3})` → three values (87, 83, 79). The square is only colour; keep the number.

**Points:** higher total is better. The best single try is the tiebreak.

**Card:** three bars (T1–T3), each height ∝ value / 100, with the value on top. The big number is the total, and the caption is "of 300 · top 35%".

## 4. Langle
**Share text (one block per level; a paste can hold several levels)**
```
Langle #1250 level 1: 1/6, 100%
🟩🟩🟩🟩🟩
Langle #1250 level 3: X/6, 95.2%
🟩🟩🟩🟩🟨 🟩⬜⬜⬜⬜ 🟩🟩⬜⬜⬜ 🟩🟩🟩🟨⬜ 🟩🟩⬜⬜⬜ 🟩🟩🟩🟩⬜
```
**Parse**
- Every match of `Langle #(\d+) level (\d+): ([1-6X])/6, ([\d.]+)%` is one level block: puzzle, level, guesses (X = failed) and accuracy %.
- Grid rows: groups of 5 squares after each header, split on whitespace or line breaks. One row = one guess.
- **One paste = one result**, however many levels it contains. Store every level as detail on that result (`levels: [{level, guesses, accuracy, grid}]`). A later paste for the same puzzle replaces the result.

**Ranking:** highest level played first, then fewest guesses on that level (X counts as 7), then higher accuracy on that level.

**Card:** fits any number of levels.
- **Hardest level, large:** the hardest level played gets the big grid (16px cells, 1px ink outline: 🟩 #5CC8B0, 🟨 #FFD93D, ⬜ paper) with its label under it ("L3 · X/6 · 95.2%").
- **Easier levels, small:** every easier level from the same paste is stacked to its right as a compact row at 75% opacity, hardest first: a mini grid (7px cells) next to its label ("L2 · 3/6 · 100%", "L1 · 1/6 · 100%").
- **Fit:** with the small rows stacked, three levels take the same width as two, and the column stays under ~140px. Up to 4 easier levels fit within the grid's height. If there are more, show the 3 hardest of them and a "+N more" line.
- **Right side:** "L3 · 95.2%" over the place line. The progress bar is the hardest level's accuracy.
- **Result module (64px):** the hardest grid plus at most the next two easier ones.

---

## Test cases for `/test`
Add one block per string above, each with its expected parse:

| Input | Expected |
| --- | --- |
| Chainle #116 … | game `chainle`, puzzle 116, score 3875, max 5000, rounds 5, percentile 86, squares [Y,Y,Y,O,G] |
| Geocrumble · Dec 12, 2026 … | game `geocrumble`, date 2026-12-12, score 2450, max 3000, rounds [{pieces 5, solved}, {4, solved}, {6, solved}], pb true |
| PaintSwirl #17 — 249/300 … | game `paintswirl`, puzzle 17, score 249, max 300, tries [87, 83, 79], percentile 35 |
| Langle #1250 level 1: 1/6, 100% (alone) | one result: game `langle`, puzzle 1250, hardest level 1, guesses 1, accuracy 100 |
| Langle #1250 level 3: X/6, 95.2% (alone) | one result: hardest level 3, guesses null (failed, ranks as 7), accuracy 95.2, grid 6 rows |
| Both Langle levels in one paste | **one** result: hardest level 3 (X/6, 95.2%), levels detail [L1 1/6 100%, L3 X/6 95.2%] |
| Ranking check | L3 X/6 95.2% beats L1 1/6 100% (higher level first) |

Also test these variants:
- Chainle without "Beat N%" (not enough players yet).
- PaintSwirl written with a hyphen instead of an em dash.
- Geocrumble with a ❌ round.
- Extra blank lines and trailing spaces.
- Text pasted from WhatsApp with a leading "[12/12, 09:14] Name: " prefix.

---

## In share cards and Wrapped
Design: `1d. Share card component sheet` → `3 · Result modules` (row "new games") and `4 · Game card special slot` (rows "new games"); `1c. Wrapped '26 stories` → `New games in Wrapped`. PNGs: `share-cards/new-games/` and `share-cards/stories/p-optional-geocrumble-crumb-count.png`, `p07-moments-of-genius-new-games.png`.

### Result modules (Player · Today card, story 07 "best one")
Same frame as every module: a 64px visual, bottom-aligned, over a label (game name, then the key number).
- **Chainle:** one link per round (26 × 16 pill, 2.5px ink outline), coloured by its share square. Key: "3,875 · 86%".
- **Geocrumble:** one column per round, stacked from the bottom. Each piece revealed is a 10 × 6 yellow-brown block, and the column is capped with a lime dot when solved (an empty ring when not). A shorter column is better. With more than 8 pieces, shrink the block height so the tallest column stays within 54px (minimum 3px). Key: "2,450 / 3,000".
- **PaintSwirl:** three bars, height ∝ value / 100, value on top. Key: "249 / 300".
- **Langle:** every level in the paste as a mini grid (7px cells), easiest to hardest. The hardest level is at full opacity, easier ones at 50%. Key: "L3 · X/6".

### Game card special slot (484 × 150 block at the bottom of the Game card)
- **Geocrumble · "PIECES NEEDED · FEWER IS BETTER":** three columns (R1–R3). In each, one row per player: avatar, a square per piece, then a lime dot (solved) or an empty ring (not solved). Rows are sorted by pieces, so the fastest solver sits on top. This reads as a race per round, which is the point of the game.
- **Chainle · "LINK STRENGTH · 5 ROUNDS":** one row per player: five coloured links, then the total. Sorted by total.
- **PaintSwirl · "CLOSEST TRY · OUT OF 100":** one row per player: a bar to their best try, the value, then the total / 300.
- **Langle · "HARDEST LEVEL · GUESSES":** one row per player: level badges L1–L5, filled to the hardest level played, then that level's guesses and accuracy. Sorted by the Langle ranking.

### Wrapped hooks
| Story | Chainle | Geocrumble | PaintSwirl | Langle |
| --- | --- | --- | --- | --- |
| 04 Top game / 05 Top 5 | counts like any game | counts like any game | counts like any game | one play per paste |
| 06 Your best game (win %) | yes | yes | yes | yes |
| 07 Moments of genius (aces) | **all five squares 🟩** | **solved a round with 1 piece** | **a try of 95+** | **hardest level solved in 1 guess** |
| 08 Personal bests wall | best total | best score / 3,000 | best total / 300 | hardest level cleared |
| 15 Persona (tie-ins) | "The Linker" | "The Crumb Whisperer" (fewest pieces) | "The Colour Sniper" | "The Climber" (highest level) |
| Optional dedicated story | – | **Crumb count** (≥ 10 Geocrumble days) | – | – |

**Crumb count story (Geocrumble):** yellow-brown background. It shows the average pieces per round as the hero number ("2.4"), a histogram of rounds by pieces needed (1–8+; the 1-piece column in lime), and a dark card for one-piece solves (count plus the best day). Skip the story if the player has fewer than 10 Geocrumble days. It goes after story 07.
