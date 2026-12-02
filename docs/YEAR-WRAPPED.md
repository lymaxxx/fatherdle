# Fatherdle Wrapped '26: year-end stories (brief for Pencil)

## Context
The user wants a Spotify-Wrapped-style end-of-year feature. It lives in its own temporary, clearly highlighted menu and is told as a sequence of full-screen stories, punchier than the regular share cards, with fun backgrounds and shapes. Every story can be shared on its own. Logging only started in November, so the data window is **1 Nov – 31 Dec 2026** and nothing earlier is mentioned.


---

## 1. Where it lives
- **Temporary menu item "Wrapped '26"** in the top bar and phone dock. It sits as a separate pill after the normal tabs, with an animated gradient fill, a sparkle icon and a red "new" dot until opened.
- **Teaser** from 24 Dec: the pill is visible but locked ("Unlocks 31 Dec" + countdown). Tapping it shows a teaser story.
- **Open** 31 Dec to 31 Jan. Data freezes at the end of 31 Dec; results for 31 Dec posted before noon on 1 Jan still count. After 31 Jan the pill disappears; Wrapped stays reachable from the player profile ("Your 2026 Wrapped").
- **Feed banner** on first visit after unlock: a full-width colour card, "Your 2026 is ready →".
- Dates come from config (`WRAPPED_TEASER`, `WRAPPED_OPEN`, `WRAPPED_CLOSE`) so it's reusable next year.

## 2. The story player
- Full screen on phone. On desktop, a centred 9:16 frame on a blurred, darkened backdrop.
- Segmented progress bar at the top, one segment per story. Stories auto-advance after ~7s (longer for reveal stories).
- **Tap right** = next, **tap left** = back, **hold** = pause, **swipe down** = close.
- Bottom bar on every story: **Share** button (solid, white) and a small "Save" icon. Share produces a **1080×1920 image of that story** (static final frame, with "FATHERDLE WRAPPED '26 · name" footer) through the native share sheet; desktop falls back to download. The last story also offers **"Share all"** (zip, or sequential share on mobile).
- **Two decks**: **Your Wrapped** (personal, ~12–14 stories) and **The Group's Wrapped** (~8 stories). The entry screen shows two big cards to choose from. Your Wrapped ends with a "Now see the group's →" story.
- **Reveal beats**: many stories have a setup ("Your most played game was…") then the reveal on tap or after 1.5s, with a count-up number or a sticker pop.

## 3. Your Wrapped: story list
Each story has a **gate**. If its data is missing or too thin it's skipped, not padded. Late joiners get a shorter deck framed as "Since you joined on 18 Nov".

| # | Story | Content | Gate / fallback |
|---|---|---|---|
| 1 | **Intro** | "2026. Well, the bit we wrote down." Name huge, "61 days of puzzles" | always |
| 2 | **The big number** | Total results posted, count-up. Sub: "across 14 games on 52 days" | always |
| 3 | **Showing up** | Days played out of days since joining, as a dot calendar (Nov + Dec, 61 dots, filled = played). "You missed 4 days. We noticed." | always |
| 4 | **Top game** | Setup: "Your most played game was…" → giant game icon + name, "played 52 times" | ≥5 results |
| 5 | **Your top 5** | Ranked list of most-played games (Spotify top-artists style), number 1 huge | ≥3 games |
| 6 | **Your best game** | Highest win rate: "You won MapTap 41% of the time. Nobody else came close." | ≥5 results in game |
| 7 | **Moments of genius** | Count of aces (Wordle in 2 or less, Connections perfect, Strands no hints, Catfishing 10/10), with the best one shown as the real grid | ≥1 ace |
| 8 | **Personal bests wall** | Sticker wall: one rotated sticker per game with the PB and date | ≥3 PBs |
| 9 | **Best day** | Most points in a single day: date big, "you took 6 of 9 games" | always |
| 10 | **Longest streak** | Days in a row with ≥1 result: huge numeral + run shown on the calendar | ≥3 days |
| 11 | **Trophy cabinet** | Weeks won (trophies), podiums, best finish | ≥1 podium, else "Still hunting your first podium" variant |
| 12 | **Your nemesis** | The player who beat you most head-to-head, "beat you 23 times". Paired with "…and you beat Sam 19 times" | ≥5 shared days |
| 13 | **The one we don't talk about** | Worst result / X'd Wordle count, lightly roasting: "3 Wordles lost. Thoughts and prayers." | ≥1 fail; skip otherwise |
| 14 | **Golden hour** | When you usually post, sky gradient by hour | only with real timestamps (backfilled results are all 12:00); skip otherwise |
| 15 | **Your puzzle persona** | Archetype from 2 traits (see section 5), sticker badge + 1-line description | ≥10 days |
| 16 | **Where you rank** | "You posted more than 4 of the 6 dads." | ≥2 players |
| 17 | **Summary** | One poster: name, persona, top game, total results, best streak, weeks won, best PB. This is the main share image. | always |
| 18 | **Outro** | "See you on 1 Jan. Wordle #1,657 is waiting." + "See the group's Wrapped →" | always |

## 4. The Group's Wrapped: story list
| # | Story | Content |
|---|---|---|
| 1 | **The group in numbers** | Results posted, games tracked, days played, points handed out: four stacked count-ups |
| 2 | **Game of the year** | Most played game across everyone, plus the one nobody touched |
| 3 | **Champion of the year** | Most weeks won (trophy row per player). There's no all-time league table: this is weeks won only. Ties are shared. |
| 4 | **The week that had it all** | Week with most lead changes or tightest finish, mini bump chart |
| 5 | **Photo finish of the year** | Tightest single-game win: "Maya beat Alex at MapTap by 2 points on 19 Nov" |
| 6 | **Hardest day** | Day with the worst group average (relative to each game's typical score), "Everyone failed Connections on 7 Dec" |
| 7 | **Rivalry of the year** | Closest head-to-head pair, W–L like a boxing poster |
| 8 | **The awards** | One superlative per player so **everyone appears**: Most Reliable, Wordle Whisperer, The Closer, Chaos Agent (most fails), Night Owl, Comeback Kid… Each award is a different shape sticker |
| 9 | **Group summary** | Group poster: champion, game of the year, totals, awards grid |

## 5. Personas
Pick two traits, each from the top-scoring axis. The persona name combines them, e.g. "The Sniper Specialist".
- **Volume**: Grinder (plays most days and most games) / Dabbler.
- **Spread**: Specialist (≥40% of results in one game) / All-rounder.
- **Precision**: Sniper (high ace rate) / Gambler (high variance).
- **Clutch**: Closer (wins late in the week / comes from behind) / Fast Starter.
Each persona has its own colour, sticker shape and one-line description ("Doesn't play much. Wins anyway.").

## 6. Visual direction (punchier than the share cards)
- **Every story has its own background world**, never repeated in a row:
  - Flat saturated colour (lime, orange, violet, pink, sky, cream) with **one giant shape** cropped by the edges: wavy circle, 12-point star, blob, arch, half-moon, concentric rings.
  - Patterns: halftone dots, stripes, checkerboard, a grid of game icons, a confetti field, wavy line rows.
- **Motion**: shapes drift and rotate slowly; numbers count up; stickers pop in with overshoot; dots fill in sequence; on reveal stories the background colour flips. Respect reduced motion: static versions only.
- **Type**: giant condensed caps for names and labels, huge serif numerals for counts, short punchy sentences (max ~10 words per line, 2 lines). Copy has jokes; never neutral dashboard wording.
- **Long names**: same responsive rules as `WRAPPED-CARDS-V2.md` section 2.
- **Share image**: the final frame of the story at 1080×1920, all animation settled, with a small footer brand line. Safe zone: keep content out of the top 220px and bottom 260px, where Instagram and WhatsApp overlays sit.

## 7. Edge cases
- **Late joiner / few results**: shorter deck (gated stories drop out); the intro says "Since you joined on …". If they have fewer than 5 results, show a 4-story mini deck: intro, big number, best result, outro.
- **Ties**: "joint" wording, both names, both avatars.
- **Player with no fails, no PBs, no podium**: those stories are skipped, or use their positive variant (e.g. "Not a single Wordle lost").
- **Viewing someone else's Wrapped**: allowed from their profile, with a "Maya's Wrapped" header and no "you" wording.

## 8. Frames for Pencil
1. Menu pill (locked, unlocked + new dot, visited) in the desktop top bar and phone dock, plus the Feed banner.
2. Entry screen (two deck cards) and the story player chrome (progress bar, share bar, desktop frame).
3. Every story in sections 3–4 at 1080×1920, including the setup and reveal states for reveal stories.
4. Summary posters (personal + group) and the 4 persona stickers.
5. Mini deck for a low-data player and one tie variant.
6. Background/shape library sheet (6 colours × shapes and patterns).

## Appendix: code impact (later)
- `src/lib/analytics/wrapped.ts`: `buildYearWrapped(playerId, subs, players, window)` returns an ordered, gated story list. Reuse `buildGroupStats` (`group-stats.ts`) and `buildGameStats` (`game-stats.ts`) for records, rivalries, aces and PBs.
- API: `/api/wrapped?player=` (or a field on `/api/league`) computed for 1 Nov – 31 Dec.
- UI: new `src/components/WrappedStories.tsx` (player, progress, gestures) plus the menu pill in `FatherdleApp.tsx`, gated by config dates.
- Share images: extend `src/lib/share-scene.ts` with a 1080×1920 frame and story builders, rendered through the existing `drawOps` and shared via `ShareCardModal`'s share or download path.

