# Puzzleague share cards and Wrapped '26: handover for Claude Code

This covers everything you need to build the redesigned share cards (1080×1350) and the year-end Wrapped stories (1080×1920). It goes with:

- `fatherdle.pen`, the source of truth. Frame names and node IDs are listed below.
- `cards/`, `stories/` and `sheet/`, PNG exports of every design at final size.
- `docs/STATS-OVERHAUL.md` (period rules) and `YEAR-WRAPPED.md` (Wrapped brief) in the repo. Where they disagree with this file on visuals, this file wins: it records the decisions made during design review.

---

## 0. Where things are in the .pen file

| Frame | What |
|---|---|
| `1. Stats Overhaul` → `Share cards` (Q416F) | The 5 final share cards (row `Cards`) + `Long-name test` row |
| `1d. Share card component sheet` (yUFnu) | Foundations, reusable parts, per-game result modules, game-card special slots, responsiveness rules, card anatomy |
| `1c. Wrapped '26 stories` (jjOc9) | Personal stories 01–18 (+04a/04b reveal) and Group stories 01–09 |

Node IDs for the share cards:

| Card | Design | Long-name test |
|---|---|---|
| Player · Today | `lJnoP` | `gA1lO` |
| Player · This week | `ZP4KC` | n/a |
| Player · Month / All time | `T0uIY` | `kJdX2` |
| League final | `pHIBU` | `MBPFJ` |
| Game card · MapTap | `cbqLD` | `AdgbP` |

Reusable components on the sheet: `Verdict badge / dark|light`, `Record burst`, `Game pill / 1st|2nd|3rd|4th+`, `Player circle / 24|32|48`, `Day square / 1|2|3|4|missed`, `Ring gauge`, `Tag / small|wide`, `Result module / <game>` (17), `Special slot / <type>` (9).

---

## 1. Principles (these came out of review, so keep them)

1. **Data first. Every shape means something.** Each shape stands for one kind of data:
   - **Circle with an initial:** a player.
   - **Pill:** a game, and its fill is the finishing place.
   - **Rounded square:** a day, coloured by place.
   - **Dot:** one unit, such as a day in a streak, a day won or a block of points.
   - **Ring:** a share of a whole.
   - **Wavy badge:** the verdict or persona.
   - **Star burst:** a record.

   No decorative circles inside cards. Story backgrounds are the only place for decorative shapes.
2. **Readable from layout, without legends or keys.** Group by labelled rows ("1ST / 2ND / 3RD / 5TH") instead of colour keys. Exception: the month calendar needs a colour key; it shows counts, as in "10× 1st".
3. **No number appears twice on one card.** If the sentence uses a number, the visual shows a different cut of the data.
4. **Period rules from STATS-OVERHAUL.md apply:**
   - The league is the week.
   - Month and All time never show a league place.
   - Each stat is gated by period and has a minimum amount of data.
5. **Two typefaces, one job each:**
   - **Anton:** all display type, meaning names, numerals, caps labels, pills and stickers.
   - **Spline Sans:** sentences and small captions.
   - **No serif** on cards or stories.
6. **At most one spiky shape per card.** Spiky means the star burst. The wavy verdict badge doesn't count as spiky, and it's also limited to one per card.
7. **Stickers overlap, they don't float.** Badges are tilted −10…+10° and overlap the end of the name or a heading by 10–30%, never data.
8. **One idea per card, a full sentence, a big hero.** Leftover space goes to whitespace or a bigger visual, never filler.

---

## 2. Foundations

### Canvas
- **Share card:** designed at **540×675**, exported at **×2** to **1080×1350**. Corner radius 24 (export: square, unless the platform needs radius). Margin 28, so the content column is **484** wide.
- **Story:** designed at **360×640**, exported at **×3** to **1080×1920**. Content goes only between **y 73 and 553**, which is 220px top and 260px bottom at export (the Instagram/WhatsApp overlay safe zones).
- All values below are at design scale (×2 for cards, ×3 for stories).

### Colour tokens (from the .pen variables)

| Token | Hex | Use |
|---|---|---|
| bg | `#121212` | Dark card bg, dark panels inside colour cards, ink |
| surface | `#1C1C1B` | In-app cards |
| surface2 | `#2A2A27` | 4th+ place, empty dots and tracks on dark |
| line | `#3A3935` | Dashed "missed" outlines on dark |
| text | `#F4F1EA` | Ink on dark |
| muted | `#948F84` | Captions on dark |
| lime | `#E6EB5E` | 1st place, highlights, Today bg |
| cream | `#F6F3EA` | 2nd place, light badges, League table bg alt |
| sand | `#E3CDBE` | 3rd place |
| orange | `#FF8A3D` | Card bg, below-80% bars |
| hot | `#FF5A1F` | League final bg, fail tags, weakest round |
| violet | `#B79CF5` | Month bg |
| pink | `#F2A7C3` | PB tags, verdict on dark |
| sky | `#6FA8DC` | Game card bg |
| teal | `#5CC8B0` | Composite, player colour |
| olive | `#8A8C45` | Wordle "present" squares on dark |

- **Ink:** black `#121212` on every colour bg, `#F4F1EA` on black.
- **Place colours are global:** 1st lime · 2nd cream · 3rd sand · 4th+ surface2 · missed = transparent with a 1.5px dashed outline (3/3).
- **Player colours are fixed per player** (Maya pink, Alex sky, Peter orange, Jo violet, Sam teal, Duncan lime). Store them per player rather than by index.
- **Card background rotation:** Today lime · Week black · Month violet · League final hot · Game sky. Story decks never repeat a colour in neighbouring stories.

### Type scale

| Role | Font | Size (design px) | Notes |
|---|---|---|---|
| Hero name | Anton | fit, max 180/190/168 | caps, line-height 0.88, top-anchored |
| Big numeral | Anton | 72–200 | line-height 0.9–1 |
| Labels | Anton | 11–13 | caps, letter-spacing 1.5–2 |
| Pills / tags | Anton | 10–14 | caps, letter-spacing 0.5 |
| Sentence | Spline Sans 500 | 20–22 (min 19) | line-height 1.2, max 2 lines, ~10 words/line |
| Caption | Spline Sans 600 | 11–15 | |

---

## 3. Responsive rules (implement as pure functions with unit tests)

```ts
// Anton caps width ≈ 0.52 × fontSize per letter (conservative)
export const fitSize = (text: string, boxWidth: number, max: number, min = 0) =>
  Math.max(min, Math.min(max, Math.floor(boxWidth / (text.length * 0.52))));
```

| Slot | Box width | Max | Min / fallback |
|---|---|---|---|
| Today hero name | 484 | 180 | n/a |
| Month hero name | 400 | 190 | n/a |
| League final name | 330 | 168 | n/a |
| Week side name (next to "1ST") | 212 | 76 | n/a |
| Win-share ring label | 128 | 54 | n/a |
| Game title (beside 84px icon, vertically centred) | 386 | 112 | 48, then `shortName` |
| Story hero name / game | 320 | 120–128 | n/a |

- **Names:** names are never truncated. Below 48px, use the player's nickname if set. Duplicate initials get 2 letters in the player circle.
- **Game names:** add `shortName` (≤ 11 letters) to `GameConfig`. Pills and module labels always use `shortName`, e.g. `WORDISHING…` for Wordishingrilliontapdle.
- **Stack layout:** the card is a vertical flex stack from y 60 with gap 14–18: name, then sentence, then module(s), then a spacer, then the bottom module. When a gated module is removed, the stack closes up and the spacer absorbs the space. Never leave a hole. Month card: the bottom block (calendar + rival) is `flex: 1`, so it absorbs space instead of a spacer.
- **Pills:** wrap onto new rows; wrapped rows indent to the 46px place-label column.
- **Sentences:** max 2 lines at 22px. If longer, use 19px; never 3 lines. Copy comes from templates per card and period.
- **Numbers:**
  - Always use thousands separators.
  - In tight labels, numbers ≥ 10,000 become `21.3K`.
  - Round-bar labels ≥ 1,000 become `4.8k`.
  - Big numerals inside fixed shapes (streak stadium, ring centre) use `fitSize` with letters counted as characters, including separators.
- **Player count (2–8):**
  - Table rows are 44 high for ≤ 5 players, 36 for 6–8.
  - Race and finish-strip rows: up to 6 players; beyond that, show the top 5 plus the viewer.
  - Days-won dots = days elapsed in the week.
- **Game icons:** always scale everything with the square, as the website does. At size `S`, use scale `s = S / 48`, corner radius `14·s`, and letter size `29·s` for 1 letter, `20·s` for 2 letters, `16·s` for 3. Letter-spacing is `−0.5·s`, in Spline Sans 700. Never keep the 48px font or radius on a resized icon.
- **Stickers:**
  - Verdict badge is 132, record burst 118. Rotation alternates sign from card to card.
  - **Position:** centre x = `clamp(28 + nameGlyphWidth, 380, 452)`, y = name bottom − 8. Approximate glyph width as `letters × 0.5 × fontSize`.
  - Outer outline 2.5px in the **card background colour**, so the badge separates from the text it overlaps.
  - Never placed over numbers, dots, rings or other data.

---

## 4. Card specs

Stack order is top to bottom. *(optional)* means the block is removed when its gate fails.

### 4.1 Player · Today: lime (`lJnoP`)
1. Meta row: `PUZZLEAGUE` left, `SUN 22 NOV` right (Anton 13, letter-spacing 2).
2. Hero name, fit 484/180.
3. Sentence: "Took {won} of {played} games and finished {margin} clear of {second}." (width 300, so the badge can overlap on the right).
4. **Today by place:** one row per finishing place the player had today. Each row has a place label (Anton 18, 46px column) followed by game pills in that place's fill (1st black pill with lime text, 2nd cream, 3rd sand, 4th+ outlined). Gap 8 between rows; no divider lines.
5. Spacer.
6. **Today's grids:** a black panel (radius 26) that fills the remaining height. 1–3 **result modules** are centred inside with gap 26, and their labels line up (section 5).
- **Sticker:** dark verdict badge `WON THE DAY`, or `2ND TODAY`, etc.
- **PBs:** a pink `NEW BEST` tag beside that module's label, not a burst.

### 4.2 Player · This week: black (`ZP4KC`)
- Place numeral `1ST` (Anton ~200, lime) top-left. Name to the right (fit 212/76).
- Sticker: pink verdict badge `3 PTS CLEAR` / `2 PTS BEHIND`, overlapping the bottom-right of the name.
- Sentence: "Took the lead on Thursday and never gave it back."
- **Points by day:** a dot matrix, one column per day (M–S), with dots = points ÷ step. The best day's column is lime and its day letter is lime.
- **Streak stadium** (orange, 124×248, radius 62): streak numeral plus "DAY WORDLE STREAK" *(gate ≥ 3 days)*.
- **Signature game ring:** game icon in a ring whose arc = days won ÷ days played. Caption "YOUR GAME", then "Won {game} on {w} of {p} days." *(gate ≥ 5 days)*

### 4.3 Player · Month / All time: violet (`T0uIY`)
1. Meta row (`NOVEMBER` / `ALL TIME`).
2. Hero name, fit 400/190.
3. Sentence: "Won {w} of {n} weeks and made the podium in the other {p}."
4. PB pill (hot, Anton 13): `NEW BEST · GEOGUESSR 24,610` *(optional)*.
5. Bottom block (`flex: 1`, row, gap 16):
   - **Calendar panel** (black, 312 wide, `space-between`): label, then a weekday header S–S, then day squares 34px with the **date number** inside and the fill = place. Key with counts: `10× 1st · 6× 2nd · 3× 3rd · 7× 4th+`.
   - **Rival column** (`space-between`): `THE RIVAL` label, then the W–L stack ("7 WON" / "5 LOST" at 45% opacity, Anton 120), then the rival's player circle plus "vs Maya / 12 shared days" *(gate ≥ 4 shared days)*.
- **Sticker:** light persona badge (`THE CLOSER`), tilted +9°, overlapping the name end *(gate ≥ 10 days)*.
- **All time:** the calendar becomes the trophy cabinet or the latest month. **Never show a league place.**

### 4.4 League final: hot (`pHIBU`)
- `CHAMPION` (Anton ~104, cream) with a black trophy circle (lucide `trophy`, lime) top-right.
- Champion name (fit 330/168).
- Sticker: lime verdict badge `3 PTS CLEAR` / `JOINT`, where CHAMPION and the name meet.
- Sentence: "Decided {day} on {game}, with {n} lead changes along the way."
- **Final table:**
  - Header row `DAYS WON` / `PTS` aligned to their columns.
  - Rows: rank (Anton), name, days-won dots (one per day of the week), points (Anton).
  - The leader's row is a black pill with lime text; other rows have a thin bottom rule at 20% black.
- **Ties:** joint wording, both names, shared rank.

### 4.5 Game card: sky (`cbqLD`)
- Game icon (84px, from `Game Icon` component) plus game title (fit 386/112, vertically centred on the icon).
- Sentence (width 240): "Nobody else won it more than once this week."
- **Win-share ring** (226, inner 0.66): arc = winner's days won ÷ days played. Centre: winner name (fit 128/54) + "won {w} of {p} days".
- **Days won · the rest:** the other players, each with a player circle, name and one dot per day.
- **Special slot** (484×~150, section 6).
- **Record burst** (cream star, −10°) *only if a record was set this period*, e.g. `BEST ROUND 998`.

---

## 5. Result modules (one per game; used in Today's grids and story 07)

Every module has a **64px-tall visual** (bottom-aligned) and a **2-line label**: the game name (Anton 11, letter-spacing 1.2, muted) over the key number (Anton 15, ink), with an optional tag beside the key. The 2-line label keeps modules narrow so they can sit close together. Pick order for the 3 slots is games won, then PBs set, then best place. If more were played, add a `+N MORE` pill.

| Game(s) | Visual | Key line |
|---|---|---|
| Wordle | share grid, 5×rows; squares 14px (9px when 6 rows); green = lime, yellow = olive, grey = surface2 | `3/6`; fail: `X/6` + hot tag |
| Flagle, Metrodle | 6 slots: hot = wrong, lime = solved, outline = unused | `3/6` |
| MapTap | one bar per round with its score above; lime ≥ 80% of the round max, else orange | `872 / 1000` |
| GeoGuessr | 5 bars, labels in `k` (max 5,000/round) | `21,300 / 25K` |
| Whenography | same as GeoGuessr (max 1,000/round); optional "avg N yrs off" | `4,120 / 5K` |
| Connections | 4 rows in solve order, numbered 1–4, group colours | `1 MISTAKE`; `PURPLE FIRST` tag |
| Strands | dots = words in order, big lime dot = spangram, outlined dots = hints | `0 HINTS` |
| Catfishing | 10 pips, 2 rows of 5 | `7/10`; 10/10 = ace + PB tag |
| Flagments | ring = points ÷ 1,000, value in centre | `3 PEEKS` / `UNSOLVED` tag |
| Flagcognito | bars = taps per country (orange = expensive); ring if share gives a max | points |
| Huedle | one tick per move, outlined ticks = moves left under par, orange = over par | `14 MOVES` |
| Krillion, Noillirk (open-ended) | big number + bar **vs today's best**, always labelled; full lime bar + "TODAY'S BEST" when you're the best | **place** (e.g. `2ND`), so the number isn't repeated |
| Poople | podium of top 3 with your step highlighted | `#3` |
| Wordishingrilliontapdle | stacked bar of points per sub-game | `64 PTS`; label uses `shortName` |
| Not played (group cards only) | dashed empty box, 50% opacity | `NOT PLAYED` |

Data source: the parsers already store rounds and grids in `metadataJson` (`src/lib/parsers/index.ts`). **Check MapTap's real round count:** the design uses 6 rounds summing to 872, which is made-up sample data.

---

## 6. Game card special slot (one per game type)

| Variant | Content |
|---|---|
| Attempt games (Wordle/Flagle/Metrodle) | group guess distribution 1–6/X, count above each bar, the most common bar black |
| MapTap | 3 rings: Easy r1–2 / Medium r3–4 / Hard r5–6, group avg % of max |
| GeoGuessr / Whenography | 5 rings, one per round; the weakest in hot |
| Connections | mistakes distribution 0–4 + black "PURPLE FIRST · 7 times, mostly Jo" box |
| Strands / Catfishing | distribution (Strands hints 0/1/2/3+; Catfishing ≤5…10) |
| Flagments / Flagcognito | peeks/taps distribution; an "Unsolved" hot bar if any |
| Open-ended (Krillion/Noillirk/Huedle/Poople) | personal-best ladder: top 3 ever with player circle, date and score (no rings) |
| Composite | stacked bar of points share per sub-game, plus "X carried N%" |
| Fallback | below the data gate: **removed** on share cards (the stack closes up); in-app shows "unlocks after 5 results" |

---

## 7. Wrapped '26 stories (360×640 → 1080×1920)

**Chrome on every story** (copy it from `01 Intro` / `edqfw`):
- **Progress bar:** x 14, y 12, width 332, 3px segments, gap 3. Filled segments use ink; empty ones are ink at 25% opacity. Segment count = stories after gating.
- **Top labels:** `PUZZLEAGUE WRAPPED '26` (left) / player name (right), Anton 10.
- **Share bar:** y 590, a full-width pill (black on light, white on dark) plus a 38px Save circle.
- **Export:** hide the share bar and add the footer `PUZZLEAGUE WRAPPED '26 · NAME`.

**Backgrounds:** each story has one giant background shape or pattern: wavy circle, half-moon, rings, sun, stripes, halftone, confetti, checkerboard, arch or wavy lines. Neighbouring stories never share a colour. Motion: count-up numbers, dots filling in sequence, stickers popping in with overshoot. Respect reduced motion by showing the settled frame.

| # | Story | File |
|---|---|---|
| P01 | Intro: "2026. Well, the bit we wrote down.", name, "61 DAYS OF PUZZLES" | `stories/p01-intro.png` |
| P02 | Big number: 412 results, 14 games, 57 days | `p02` |
| P03 | Showing up: Nov + Dec dot calendars, hollow = missed | `p03` |
| P04a/b | Top game: setup ("Your most played game was…"), then reveal (icon on black sun, fit title, "Played 52 times") | `p04a`, `p04b` |
| P05 | Top 5: #1 as a black row, rows 2–5 with icon + bar sized by count | `p05` |
| P06 | Best game: win-rate ring + others' rates as bars | `p06` |
| P07 | Moments of genius: ace count, dots per ace type, best ace as a real grid | `p07` |
| P08 | PB wall: 5 tilted stickers (circle, pill, square, one star) with game · value · date | `p08` |
| P09 | Best day: date huge, "took 6 of 9", icons split into Won / Not this time | `p09` |
| P10–P18 | Longest streak · Trophy cabinet · Nemesis · The one we don't talk about · Golden hour (skip without real timestamps) · Persona · Where you rank · Summary poster · Outro | `p10`–`p18` |
| G01–G09 | Group in numbers · Game of the year · Champion (weeks won only) · Week that had it all · Photo finish · Hardest day · Rivalry · Awards (everyone gets one) · Group summary | `g01`–`g09` |

Gates, late joiners, ties, the mini deck and viewing someone else's Wrapped all follow `YEAR-WRAPPED.md` sections 3–7. Dates come from config: `WRAPPED_TEASER`, `WRAPPED_OPEN`, `WRAPPED_CLOSE`.

---

## 8. Implementation plan

1. **Tokens and fonts:** add Anton (Google Fonts) to the canvas renderer. Make sure `drawOps` waits for `document.fonts.load('400 100px Anton')` before drawing. Put colour tokens and place and player colours in one `share-theme.ts`.
2. **Layout helpers** (`src/lib/share/layout.ts`):
   - `fitSize`, `formatNumber` (separators / K / k), `shortName`.
   - A tiny vertical-stack layout that measures text with `ctx.measureText` and returns y positions; flex-1 for the spacer and the month bottom block.
   - `placeSticker(nameBox, glyphWidth)`.
3. **Primitives** (`src/lib/share/primitives.ts`): `wavyBadge(r, amp=6, waves=11, outline)`, `starBurst(r, inner=0.8, points=14)`, `pill`, `playerCircle`, `daySquare`, `ring(value, max)`, `dotRow`, `tag`. The geometry formulas are in the .pen file: the wavy outline is a circle with radius `r + amp·sin(waves·θ)`, and the star alternates radii `r` and `0.8r`.
4. **Result modules:** a `resultModules: Record<GameId, (result) => Module>` registry, with one renderer per row of section 5 and a shared 64px visual box.
5. **Special slots:** a `specialSlot(gameType, stats)` registry for section 6.
6. **Card builders:** replace `playerStatsOps`, `leagueFinalOps` and the others in `src/lib/share-scene.ts` with `buildTodayCard`, `buildWeekCard`, `buildMonthCard`, `buildLeagueFinalCard` and `buildGameCard`. Each takes a typed card model from `src/lib/analytics/cards.ts` (period-gated) and returns ops.
7. **Stories:** add `src/lib/share/stories/*.ts` at 1080×1920, sharing primitives with the cards, plus `WrappedStories.tsx` (player, gestures, progress) and the menu pill.
8. **Modal:** `ShareCardModal.tsx` previews the single card; the stories player has Share per story and "Share all" at the end.

## 9. Acceptance checks
- **Unit tests:**
  - `fitSize`: MAYA gives 180 and DUNCAN 155 at 484/180; FLAGCOGNITO 67 at 386/112; WORDISHINGRILLIONTAPDLE hits the min, so the short name is used.
  - Number formatting.
  - Period gating: no league place for month or all time, no "led for" on Today.
  - No duplicate numbers per card model.
- **Snapshot / Playwright:**
  - Render each card for the 5 designs and the long-name set (Maya / Duncan / Maximilian, MapTap / Flagcognito).
  - Render each Today card with 1, 2 and 3 modules, and with every game module.
  - 2, 5 and 8 players.
  - A tie on League final.
  - Compare against `cards/*.png`.
- **Visual rules to assert in tests:**
  - At most one star per card.
  - Badge bounds never intersect data primitives.
  - Story content stays inside y 73–553 (×3).
  - Text never exceeds 2 lines.
- Dev: `PUZZLEAGUE_TODAY=2026-11-22 npx next dev -p 3111`.

---

## Wrapped stories: layout and fitting rules (update 13 Dec)
- **One content column.** Every element on a story sits on a 20px margin (60px at 1080): progress bar, header row, all text and blocks, and the Share bar, each 320px wide (960 at 1080). Decorative background shapes (`BG · …`) may bleed off the edges; nothing else may.
- **Header row.** "PUZZLEAGUE WRAPPED '26" on the left; the player name on the right in a 160px box (480 at 1080), single line, truncated with an ellipsis.
- **Hero text auto-fits.** Names, game names and big numbers start at their design size and shrink until the line fits the 320px column (or the box they sit in, such as the nemesis circles or next to a sticker). Names break only at a space or hyphen, two lines at most. Hero game names (the Top game reveal) may break across up to three lines with a hyphen at the break (e.g. WORDISHING- / RILLION- / TAPDLE), sized by the longest line; in small stat slots they stay on one line and shrink (minimum 14px at 1/3 scale) or fall back to the game's short code.
- **Rivalry names.** Both names fit the full 320px column at the same size (the smaller of the two fits, max 96px). The round VS sticker sits centred between them, overlapping the bottom of the first name and the top of the second by 14px each. The head-to-head card follows 28px under the second name.
- **Pills overlap the name above.** The days pill (Intro) and persona pill (Summary) sit 12px up into the bottom of the name, whatever its length or line count.
- **List names** (champion list, rank rows, awards) are single-line and truncate with an ellipsis.
- **Share bar.** Share pill (ink) plus a solid paper round Save button with an ink outline, so it reads on striped, dotted and checked backgrounds.
- **Edge cases** are drawn in `1c. Wrapped '26 stories` → `Edge cases` and exported as `stories/edge-*.png`: long player names, a 4-digit number, a very long game name, long nemesis names, a 12-player room with a long name, a summary with long everything, and long rival names.

## New games (Chainle, Geocrumble, PaintSwirl, Langle)
Result modules, Game card special slots and Wrapped hooks for the four new games are specified in `../redesign-v2/NEW-GAMES-SPEC.md` (section "In share cards and Wrapped"). PNGs are in `new-games/`, plus `stories/p-optional-geocrumble-crumb-count.png` and `stories/p07-moments-of-genius-new-games.png`.

## Logo on share cards (update 14 Dec)
The top-left "PUZZLEAGUE" text on every share card is now the Puzzleague logo (`R2/Logo · Puzzleague · card`, `IAfjn`): 18px high at 1/2 scale (54px at 1080 wide), at x 28 / y 27, aligned with the right-hand header text. It is ink (#121212) on light cards and takes the muted text colour on dark cards (the black Player · Week card). SVG: `../redesign-v2/logo/puzzleague-logo-card.svg`. Wrapped stories keep the "PUZZLEAGUE WRAPPED '26" text label.
