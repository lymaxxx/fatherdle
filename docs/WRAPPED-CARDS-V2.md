> Supersedes section 6 ("Wrapped share cards") of `docs/STATS-OVERHAUL.md`. Everything else in that brief still stands.

# Wrapped share cards: revisions (v2)

## Context
Pencil produced 5 cards from `docs/STATS-OVERHAUL.md`: Player Today, Player Week, Player Month/All, League final and Game card (MapTap). Keep their direction: flat colour blocks, giant condensed name, serif numerals, star stickers, place-coloured calendar. But each card is drawn for one ideal case only. This doc replaces section 6 of the earlier brief, and it is the only thing to send to Pencil now.


---

## 1. Core rule: one image per share
- Each share is **one 1080×1350 image** with every stat that matters for that case. No multi-card stories (this reverses the earlier brief).
- Each card is a **template with slots**. The app picks the template and fills the slots from what the data supports. Nothing is drawn for a single ideal case.

## 2. Card anatomy (same for every card)
```
┌ Header: FATHERDLE · context (date / week / month)   ┐  fixed, 60px
│ Hero: name or title + verdict sticker + 1-line story│  ~45% height
│ Block area: 1–4 stat blocks on a 6-column grid      │  ~45% height
└ Footer (optional): legend or source, 1 line         ┘
```
- **Hero safe zone**: stickers may overlap the edge of the name but never cover more than 15% of a letter. Today, the "WON THE DAY" sticker hides the "A" in MAYA.
- **Block sizes**: **L** = full width, **M** = half, **S** = third. Valid rows: L · M+M · S+S+S · M+S+S.
- **Story line**: one sentence, always generated from the state (section 4). It never repeats a number shown in a sticker or block.

### Responsive hero type (long player and game names)
The giant condensed caps only work for short names (MAYA, ALEX, MAPTAP). The hero text must adapt to the length of the name:

| Name length (characters) | Treatment | Examples |
|---|---|---|
| ≤ 5 | Max size, single line, full width (~300px cap height) | MAYA, ALEX, SAM |
| 6–8 | Single line, scaled to fit width (fit-to-width, min ~180px) | MAPTAP, CHRISTOPH, WORDLE |
| 9–12 | Two lines broken at a natural split (word gap, camelCase or syllable), each line fit-to-width | CONNECT/IONS → CONNECTIONS on 2 lines, WHENO/GRAPHY, FLAG/MENTS |
| 13+ | Two lines at ~140px max; if still too wide, switch to the 2-letter game monogram + name in the serif at story-line size | WORDISHINGRILLIONTAPDLE → "WR" monogram tile huge + full name below in smaller type |
| Two-word names | Each word on its own line | "Big Dave" → BIG / DAVE |

Rules:
- Measure the actual text width, not just character count. "W" and "M" are wide, "I" and "L" are narrow. Character count only picks the starting tier.
- Stickers anchor to the **end of the last line**, so their position follows the name.
- The hero's height never grows: a two-line name shrinks to fit the same ~45% zone and pushes nothing down.
- Pencil to show: MAYA, CHRISTOPHER, CONNECTIONS, WHENOGRAPHY, WORDISHINGRILLIONTAPDLE and a two-word player name, each in the hero.

## 3. Card states
Each card type has these states. Pencil should design **every state as its own frame**.

| State | When | Treatment |
|---|---|---|
| **Empty** | No results in the period (or none for this player) | Dedicated blank layout (section 6) |
| **Low** | 1–2 results, or too little data for blocks | Bigger hero, 1 block max (section 7) |
| **Live** | Period not finished (today before the day ends / week before Sunday) and the player has results | Wording is provisional: "currently", "so far", "after Thu". Dashed outline on the sticker + a small "LIVE" pill in the header |
| **Final** | Period over, or every active player has submitted every counted game | Wording is definitive: "won", "finished" |
| **Tied** | Joint place at the top | "Joint 1st", two names in the hero for group cards |

## 4. Verdict copy by card × state
| Card | Live, leading | Live, not leading | Final, won | Final, not won | Tied |
|---|---|---|---|---|---|
| Player Today | **Currently winning** | **3rd so far · 2 behind** | Won the day | 2nd · 1 behind Alex | Joint 1st |
| Player Week | **Leading after Thu** | **2nd · 4 behind · 3 days left** | Won week 47 | 3rd in week 47 | Shared week 47 |
| Player Month | **Top of November so far** (by weeks won) | **1 week won so far** | Won 2 of 4 weeks | Podium in 3 of 4 weeks | — |
| Player All time | — (always "so far"): "7 weeks won" / "Still chasing a first win" | | | | |
| League | **Leader after Thursday** (live table) | | **Champion** | | **Joint champions** |
| Game card | **Leading MapTap this week** | | **Won MapTap · week 47** | | **Shared** |

Rules:
- League place appears **only** on the Week and League cards. Month uses weeks won and podiums. All time uses weeks won, best finish and personal bests.
- Lead wording ("3 pts clear", "1 behind Alex") always names the other person or the gap, never both in two places.
- "Only one on the board so far" is used when the player is the only submitter today.

## 5. Block library
Each block has a size, the data it needs (its gate) and the periods where it's allowed. The app fills block slots in priority order, using only blocks whose gate passes. If a block fails, the next one takes its slot.

| Block | Size | Gate | Today | Week | Month | All |
|---|---|---|---|---|---|---|
| **Today's grids** (Wordle grid, MapTap rounds, Connections rows) | L or M | ≥1 result with a graphic | ✓ | | | |
| **Games counted** (icon chips, filled = won, outline = played, grey = open) | L | ≥1 counted game | ✓ | ✓ | | |
| **Still to play** (greyed icons + "4 games open") | M | Live state only | ✓ | | | |
| **Points by day** (Mon–Sun columns, today highlighted, future days hatched) | L | ≥2 days | | ✓ | | |
| **Calendar by place** (month grid) | L | ≥5 days in month | | | ✓ | |
| **Weeks strip** (one cell per league week: colour = finish place) | L | ≥3 weeks | | | | ✓ |
| **Streak** (big serif numeral + label) | S | ≥3 days | | ✓ | ✓ | ✓ |
| **Signature game** (icon + "won 4 of 6") | S or M | ≥3 days in that game | | ✓ | ✓ | ✓ |
| **Personal best** (rotated pill sticker) | sticker | PB set in period | ✓ | ✓ | ✓ | ✓ |
| **Rival** (7 WON / 5 LOST, vs avatar) | M | ≥4 shared days | | | ✓ | ✓ |
| **Persona** (wavy sticker: The Closer / Specialist / All-rounder) | sticker | ≥10 days | | | ✓ | ✓ |
| **Podium count** | S | ≥2 weeks | | | ✓ | ✓ |
| **Photo finish** ("Beat Peter by 3 pts at MapTap") | M | gap ≤ 5% today | ✓ | ✓ | | |
| **Table** (rank, name, dots = days won, points) | L | League card | | ✓ | | |
| **Accuracy by difficulty** (3 rings: rounds 1–2 / 3–4 / 5–6) | L | MapTap, ≥3 results | | ✓ | ✓ | ✓ |
| **Distribution** (guess rows 1–6/X) | L | Attempt games, ≥5 results | | ✓ | ✓ | ✓ |
| **Days won list** (avatar + dots) | M | Game card | | ✓ | ✓ | |

**Layout by number of blocks that pass:**
- **4+ (rich)**: hero + M+M row + L row (e.g. Month: calendar L, rival M, streak S, signature S).
- **2–3 (normal)**: hero + L + M (or S+S+S).
- **1 (low)**: section 7.
- **0 (empty)**: section 6.

## 6. Empty layouts (no scores)
Same colour block and header, no name-sized hero. Each card type gets a matching variant:
- **Player Today**: big outline text "NOTHING YET", today's game icons as a grey grid, line "9 games open · first result takes the lead".
- **Group Today**: "Quiet morning", the same icon grid, avatars greyed.
- **Week (Monday, no results)**: "Week 48 starts now", empty Mon–Sun columns (all hatched).
- **Month / All time**: "No results in December yet".
- **Game card**: game icon huge in outline, "No MapTap results this week".
These are shareable as "nudge" images, so keep them playful, not error-like.

## 7. Low-score layout (1–2 results / too little data)
- Hero takes ~60% of the card: name + verdict sticker + story ("First on the board today", "Played 1 of 9 so far").
- One block only: Today's grids (Today) or Games counted (other periods).
- No empty or "–" stat slots. If a slot can't be filled, it doesn't exist.

## 8. Fixes to the current Pencil frames
- **Player Today**: sticker must reflect state (Currently winning / Won the day). The "Games won" chip row overlaps; use the Games counted block with fixed chip widths and wrap to 2 rows max. Remove the leftover selection-size label ("375 × 50") from the frame.
- **Player Week**: the dot matrix "points by day" can't be read; use columns with values. Add the actual points total once (in the hero next to "1st"). "3 pts clear" needs a name (clear of Alex).
- **Player Month/All**: this needs **two** frames. Month keeps the calendar; All time uses the weeks strip (a calendar can't hold all time). The month heading must show "so far" while the month is ongoing.
- **League**: add a **Live** variant ("Leader after Thursday", table with remaining days hatched) next to Final. Add a tie variant. The table must fit up to 8 players; shrink rows rather than drop players.
- **Game card**: the story line contradicts the list ("nobody else won more than once" while two others won once). Generate it from data: "Alex won 4 of 6 days." Use the round's real scale for "Best round" (as % of max). Add Day and All-time variants.

## 9. Frames to deliver
For each card type (Player Today, Player Week, Player Month, Player All time, Group Today, League, Game card) design these states: **Empty, Low, Live, Final** and one **Rich** example. Add **Tied** for Today, Week and League. Also deliver a sheet of hero name-length tiers (section 2) and a component sheet with every block at each allowed size, the sticker set (solid = final, dashed = live) and the LIVE pill.

