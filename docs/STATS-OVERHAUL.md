# Fatherdle — Statistics & Wrapped overhaul (brief for Pencil design)

## Context
The handover redesign is live, but the stats layer was built "fill the space" first and "is it meaningful" second. Problems the user flagged:
- Stats ignore the period: "Peter has led the league for 1 of 1 week" shows under **Today**; player share cards for **This month / All time** show a "league place", but a league only exists per week; daily-points bars are drawn for periods where the days don't fit.
- Filler and repetition on share cards: total points shown 2–3 times, "leader points", "final Sunday night", "Period" pill.
- Game history charts raw points, but every day is a different puzzle, so points show no trend.
- Feed progress bars fill relative to the day's top score, even for games with a fixed maximum (MapTap 1000, GeoGuessr 25,000, Whenography 5,000, Flagments 1,000, Catfishing 10).
- Design is uniform (same panel + KPI strip everywhere). The goal is editorial, Wrapped-style variety: one big idea per card, huge numerals, colour blocks, stickers, dot/waffle grids (refs: Wrapped, sports-stat cards, mood calendar, goal-completion dots).

Output of this task: this doc (saved to `docs/STATS-OVERHAUL.md` and sent to the user) for designing in Pencil. Code follows once the designs exist.

---

## 1. Rules every stat must follow
1. **Each stat declares the periods it's valid for** (Today / Week / Month / All time / Custom). If the period is invalid or the data is too thin, the stat is hidden, not shown as "–" or "1 of 1".
2. **Minimum-data gates**: streaks need ≥3 days; trends need ≥5 data points; rivalries need ≥4 shared days; "% of days" needs ≥3 days.
3. **No number shows twice on one card or screen.** Space left over goes to whitespace or a bigger hero, not filler.
4. **Rank, not raw score, is the default way to compare across days** (puzzles differ each day). Raw scores only appear against a fixed max or within a single day.
5. **The league is the week.** Month and All time never show a "league place". They show *weeks won*, *best finish*, *podiums*, *avg finish*.
6. **Each card leads with a sentence.** E.g. "Maya hasn't missed a Wordle in 23 days", not "Streak: 23".

## 2. What each period is about

| Period | Story it tells | Valid hero stats | Banned |
|---|---|---|---|
| **Today** | "What happened today" | Day winner, games played / still open, best result of the day, closest finish, clean sweeps, who hasn't played yet | league-lead length, streak records, rivalries, consistency |
| **This week (league)** | "The race" | Standings + gap to 1st, points needed to overtake, lead changes this week, best day, MVP game, who's on a run | all-time records |
| **This month** | "Form" | Weeks won, podium count, avg finish, most-improved, game of the month, attendance % | single-league place |
| **All time** | "Legacy / identity" | Weeks won (trophy cabinet), longest lead, personal bests per game, signature game, rivalries, play-time persona | "points by day" bars, league place |
| **Custom** | Same as the closest preset by length (≤1 day → Today, ≤7 → Week, else Month rules) | | |

## 3. Statistics page (group) — card catalogue
Replace the fixed deck with a **period-filtered card pool**; the deck shows the 3–5 most notable valid cards ("notability" = how unusual the value is vs history).

**Today**: *Today's winner* (big name + points, mini podium) · *Still to play* (avatars greyed + games left) · *Photo finish* (smallest 1st–2nd gap today, per game) · *Clean sheet* (who solved everything first try) · *Games today* (icon grid, filled = counted).
**Week**: *The race* (bump chart of standings by day) · *Gap to the top* ("Alex is 4 pts behind; one win would do it") · *Lead changes* · *Best single day* · *Game that decided it*.
**Month / All time**: *Trophy cabinet* (weeks won as trophy/dot rows per player, replaces "led the league for") · *Longest reign* · *Most improved* (avg finish then vs now) · *Rivalries* (head-to-head W–L record, sports-score style) · *Who shows up* (calendar heat-grid like the mood calendar: rows = players, cells = days, colour = place) · *Personas* (Night owl / Early bird / Specialist / All-rounder, from submission time and game spread; hide the time-based ones until real timestamps exist, because backfilled results all show 12pm) · *Records* (best ever per game with holder + date).

Remove or rework: "Led the league for N of N weeks" (Today/Week), "Avg margin –", the 4 identical record tiles, "Most consistent" as score spread (replace with *finish-position spread* = consistency of place).

## 4. Game page — history section
Replace the points line with **placement-first** charts:
- **Finish strip** (default): one row per player, one cell per day, cell colour/number = place that day (1st lime, 2nd cream, 3rd sand, rest grey, empty = didn't play). Readable at a glance, works for every game.
- **Win share** donut/bar: % of days each player won.
- **Beat-the-group %**: share of co-players beaten per day, as a 7-day rolling line. This is the only trend line, and it's normalised.

**Per-game specials** (shown under the strip when the game has structure):
| Game | Special |
|---|---|
| Wordle, Flagle, Metrodle | Guess distribution per player (stacked rows 1–6/X), avg guesses over time |
| MapTap | Per-round accuracy grouped **Easy (r1–2) / Medium (r3–4) / Hard (r5–6)**, as 3 small bars per player; "% of max" trend |
| GeoGuessr, Whenography | % of max per round; best/worst round; Whenography "avg years off" |
| Connections | Solve-order (which colour first), mistakes distribution, purple-first rate |
| Strands | Hints used distribution, spangram-first rate |
| Catfishing | /10 distribution |
| Flagments / Flagcognito | Peeks/taps distribution, solve rate |
| Krillion, Noillirk, Huedle, Poople (no fixed max) | Placement only + personal best |

## 5. Feed — progress bar
- **Fixed-max games** (MapTap 1000, GeoGuessr 25,000, Whenography 5,000, Flagments 1,000, Catfishing 10, attempt games out of 6/X, and Wordishing/Flagcognito if their share text gives a max): bar = score ÷ max, with a tick marking the day's best.
- **Open-ended games** (Krillion, Noillirk, Huedle, Poople): keep "vs day's best", labelled "vs today's best".
- Add `maxScore` (or `maxFromShare`) to `GameConfig` in `src/lib/constants.ts`; change the ratio in `src/components/FeedPage.tsx` (~line 305).

## 6. Wrapped share cards — redesign
**A share is a short story (3–6 cards, swipeable), not one crammed card.** Each card has one idea. Every option is checked against the period (section 2) before it's shown.

### Card library (period validity in brackets)
| Card | Hero | Valid |
|---|---|---|
| **Cover** | Name huge + period, sticker "WRAPPED" | all |
| **The verdict** | Today: "Won the day" / Week: "1st · 3 pts clear" / Month: "Won 2 of 4 weeks" / All: "7 weeks won" | all (wording per period) |
| **Signature game** | Game icon huge + "Your game: MapTap · won 9 of 14" | ≥5 days |
| **Personal bests** | Grid of PB stickers set this period ("New best: Wordle in 2") | when any PB set |
| **Streak** | Big numeral + dot row (goal-completion style) | ≥3 days |
| **The rival** | Two faces vs, W–L score like a football result | month/all, ≥4 shared days |
| **Calendar** | Mood-calendar grid, each day coloured by place | month/all only (replaces "points by day") |
| **Week sparkline** | 7 bars Mon–Sun | week only |
| **Persona** | Sticker badge: "The Closer", "Specialist", "Early bird" | month/all |
| **Today's grids** | Actual result graphics (Wordle grid, MapTap rounds) | today only |
| **Group cards** | Day: winner + podium + "photo finish"; Week: standings bump chart; Final: champion cover with trophy and margin | |

### Defaults per mode
- **Player · Today**: Cover → Verdict → Today's grids → (PB if any)
- **Player · Week**: Cover → Verdict (place + gap) → Week sparkline → Signature game → Streak
- **Player · Month/All**: Cover → Verdict (weeks won) → Calendar → Signature game → Rival → Persona → PBs
- **League final**: Champion cover → Margin & decisive day → Full table → Stat of the week
- **Game card**: Game cover (icon + gradient) → Winner/standings → Distribution → Special (section 4)

Removed: leader-points pill, "final Sunday night", "Period" pill, repeated totals, league place outside the week.

## 7. Visual language (what to make more varied)
- **Colour-block cards**: each card one flat bg from the palette (lime, orange, violet, pink, sky, cream); text black or cream. Rotate so no two neighbours match.
- **Type**: giant numerals (serif display, 200–400px on 1080×1350), condensed sans caps for labels, sentence intro in medium weight.
- **Shapes**: sticker/badge shapes (wavy circle like the "AP" badge, pill tags, rotated labels), dot grids, waffle charts, tiles with hatched fills for "didn't play".
- **Layouts**: alternate between (a) giant numeral + sentence, (b) grid/calendar, (c) versus split, (d) list/table, (e) hero icon. Avoid the panel + KPI-strip template on every card.
- **In-app**: the Statistics deck and Game page use the same card library at screen size, so the app feels like Wrapped all year.
- Motion: count-up numerals, dots filling in sequence, sticker pop-in (existing `CountUp`, `Confetti` in `src/components/ui.tsx`).

## 8. Frames for Pencil
1. Statistics page: Today / Week / Month / All time variants (desktop + phone).
2. Game page history: finish strip + win share + one special per type (attempt game, MapTap difficulty, GeoGuessr rounds, Connections).
3. Feed result card: fixed-max bar vs open-ended bar.
4. Share story: Player Today, Player Week, Player Month/All, League final, Game card (1080×1350, each card in the sequence).
5. Component sheet: verdict card, numeral card, calendar grid, versus card, sticker badges, finish strip, dot streak.

## 9. Code impact (for later, after designs)
- Stat validity and notability: new `src/lib/analytics/cards.ts` building a typed card list per period from `buildGroupStats` (`group-stats.ts`) and `buildGameStats` (`game-stats.ts`); API (`src/app/api/league/route.ts`) returns `cards[]` instead of fixed fields.
- Placement history: add per-day finish positions to `buildGameStats` (reuse `feed.ts` `dayBestBy/points`).
- MapTap round buckets: parser already stores rounds in `metadataJson` (`src/lib/parsers/index.ts`).
- Share: replace `playerStatsOps` / `leagueFinalOps` etc. in `src/lib/share-scene.ts` with per-card builders; `ShareCardModal.tsx` gets a swipeable multi-card preview and "Save all".
- Feed bar: `maxScore` in `GameConfig`, ratio in `FeedPage.tsx`.

## Verification (implementation phase)
- Unit tests for period gating (no "led for" on Today, no league place for month/all) and the max-score ratio.
- Playwright screenshots of each period and share story at phone and desktop sizes (`FATHERDLE_TODAY=2026-11-22 npx next dev -p 3111`).

## Immediate next step after approval
Save this doc as `docs/STATS-OVERHAUL.md`, commit and push to `claude/pensive-einstein-wnah1g`, and send it to the user. No app code changes yet.
