# Fatherdle redesign: brief for Pencil (target: live before 31 Dec 2026)

> **Superseded by `REDESIGN-V2.md`** (Dec 2026): use that doc for visuals and screen layouts.

> Screen contents: see `SCREENS-SPEC.md` (it wins where they differ).

## 0. How to run this job
- **Leave the existing design alone.** Create a new page/frame group named **`3. Redesign 2027`**. All new frames, components and variables go there or under a `R/` prefix. Don't edit, move or rename existing frames such as `1. Stats Overhaul`, `1c`, `1d` or the share cards.
- **Delegate:** split the work into the job groups in section 9.
  - Each group is built by a **Sonnet subagent** working from this brief.
  - After each group, an **Opus advisor subagent** reviews the frames against the checklist in section 10 and sends back fixes. The Sonnet agent applies them before the next group starts.
  - The main session coordinates and keeps the component library consistent.
- **Build components first** (section 3), then screens made only from component instances. No detached copies: a change to a component must update every screen that uses it.
- **Every screen needs:** desktop 1440 × auto, phone 390 × auto, and tablet 834 for League, Feed and Stats. Each in dark and light mode, as separate frames named `R/<Screen>/<state>/<device>/<mode>`.
- **Deliver:** PNG exports of every frame into `design/redesign/` in the repo, plus `design/REDESIGN-HANDOVER.md` with frame names, node IDs, component list, tokens and any decisions that differ from this brief. Commit and push the `.pen` file, the PNGs and the handover.

## 1. Sources to read first
- `docs/SHARE-CARDS-HANDOVER.md` (copy it from the share-cards zip if it isn't in the repo) and the share-card component sheet. This is the visual base.
- `docs/STATS-OVERHAUL.md` for the period rules and meaningful stats. Its share-card section is replaced by the handover.
- `docs/ROOMS-SCREENS.md` for the rooms screens.
- `docs/YEAR-WRAPPED.md` for Wrapped.
- The live app, for the current information architecture: tabs League · Feed · Statistics · Games · Players, plus Admin.

## 2. Design principles (from the share cards, adapted for an app)
1. **Every shape means data:** circle = player, pill = game (fill = place), rounded square = day, dot = unit, ring = share, wavy badge = verdict or persona, star = record. Decorative shapes are allowed only as **occasional accent shapes**, described next.
2. **Accent shapes, sparingly:** one large, soft, cropped circle or half-circle per screen at most. Use it behind a page header or hero stat, in the page's accent colour at low contrast. Never behind data you need to read, and never more than one per viewport.
3. **Not bento.** Coloured blocks are welcome, and several per screen is fine. What to avoid is a page that is just a grid of same-sized rectangles. Mix it up:
   - full-width editorial sections with a big sentence and a big number
   - lists that breathe (rows, not boxes)
   - coloured blocks of different sizes and proportions, not a uniform tile grid; let some bleed to the edge, overlap or break the column
   - break up rectangles with circles, pills, wavy badges and round data shapes
   Group with spacing and section headers as well as surfaces. Avoid two or more rows of identical boxes in a row.
4. **One idea per section:** a heading, a full sentence ("Maya has won MapTap 4 of the last 6 days"), then the visual. No filler stats. If a stat fails its data gate, the section collapses and nothing is drawn.
5. **No number twice on one screen section.**
6. **Period rules:** the league is the week. Month and All time never show a league place. Every stat states which periods it applies to.
7. **Game-specific over generic:** compare **places**, not raw points, across days. Raw scores only appear against a fixed maximum (MapTap 1000, GeoGuessr 25,000, Whenography 5,000, Flagments 1,000, Catfishing 10, guess games out of 6) or within a single day.
8. **Type:**
   - **Anton:** display, numerals, caps labels, pills.
   - **Spline Sans:** sentences, UI text and controls.
   - No serif.

## 3. Foundations and component library (build first, under `R/Components`)
- **Variables:** colour tokens from the handover (bg, surface, surface2, line, text, muted, lime, cream, sand, orange, hot, violet, pink, sky, teal, olive) defined as **dark and light themes**.
  - Light: bg `#F6F3EA` (cream paper), surface `#FFFFFF`, surface2 `#ECE8DC`, line `#DDD8CA`, text `#121212`, muted `#6F6A60`.
  - Accents stay the same. Check lime text contrast on light: use lime only as a fill with black text, never as text on cream.
  - Place colours (1st lime / 2nd cream / 3rd sand / 4th+ surface2) need a light variant where cream would vanish: 2nd becomes `#D9D4C5` on a light bg.
- **Type scale** (use these and nothing else):

| Token | Use | Size (desktop / phone) |
|---|---|---|
| `display` | page title, e.g. "League" | Anton 96 / 56 |
| `hero-num` | hero numeral | Anton 120 / 72 |
| `h2` | section heading | Anton 32 / 26, caps |
| `label` | caps labels | Anton 12, letter-spacing 1.5 |
| `sentence` | editorial lines | Spline 500 24 / 19 |
| `body` | body text | Spline 500 16 / 15 |
| `caption` | small text | Spline 600 13 / 12 |

- **Spacing:** a 4-based scale. Page margin 48 / 20. Section gap 72 / 48. Row height 56 (dense rows 36).
- **Components** (each with variants and states):
  - **Header bar:** wordmark, room chip, period selector, avatar. Desktop and phone variants. On phone, a bottom dock with 5 tabs plus a paste FAB.
  - **Page header:** display title, sentence, optional accent shape and period selector. **Same size on every page.**
  - **Period selector:** Today · Week · Month · All · Custom.
  - **Player circle:** 24/32/48/72, initials, colour. Duplicate initials get 2 letters.
  - **Game pill:** with place variants.
  - **Game icon:** scale rules from the handover.
  - Verdict badge, record star.
  - **Day square** and **dot rows**.
  - **Ring gauge**, **distribution bars**, **place strip** (one row per player, one cell per day, colour = place), **sparkline / place line**.
  - **Result modules** (per game, from the handover §5) and **special slots** (§6). Reuse them in-app.
  - **League row** (full and dense), **feed card**, **stat section**, **empty state**, **skeleton**, **toast**, **bottom sheet**, **modal**, **button** (primary, secondary, ghost, destructive), **input** (incl. the 4-box code input), **switch**, **chip/toggle**.

## 4. Screens

### 4.1 League (home)
- **Hero:** the leader's name huge, a verdict badge (live wording such as "LEADING AFTER THU", or final "CHAMPION"), and a sentence ("3 points clear, 2 days to play").
- **Standings scenarios:**
  - **2–8 players:** full rows with rank, circle, name, days-won dots, points and the gap to the leader.
  - **9–20 players:**
    - Desktop: two columns. Ranks 1–10 on the left as full rows, ranks 11+ on the right as **dense faint rows** (36px, muted, no dots).
    - Phone: top 10 full, then "Show 10 more" expanding into dense rows.
    - The viewer's own row is always shown, pinned at the bottom if it isn't in view.
  - **Ties:** a shared rank, with "=" before the number.
- **Today's games strip:** one pill per active game, filled when counted, dashed when still open, and the winner's circle on counted games.
  - **Few games (1–3):** show the result modules large instead of a strip, so the page isn't empty.
  - **Many games (12+):** wrap to two rows on desktop; scroll horizontally on phone.
- **Previous leagues:** a compact list (week number, champion circle, margin), with a link to the share card.
- **Empty room (new, no results):** a big "NOTHING YET" outline title, the room code with "Invite your league", and "Paste your first result".

### 4.2 Feed
- A date rail (desktop) or date strip (phone) showing all days with month headings.
- Day header: the date, "5 of 9 games counted", and the day winner.
- **Result cards** use the share-card result modules for each game. Score bars fill against the game's fixed max where there is one, otherwise against the day's best (labelled "vs today's best").
- Filter chips by game (active games only).
- **Group compare panel** when 2 or more players played the same game.
- Scenarios:
  - a day with 1 result
  - a day with 40+ results: group by game, collapse games after the first 6 with "+4 more games"
  - long names: truncate at about 14 characters in rows, with the full name in tooltips and the detail view

### 4.3 Statistics (group)
- A period-filtered pool of **stat sections** (from STATS-OVERHAUL §3). Each is a heading, a sentence, then one visual, with no tiles grid.
- **Today:** day winner, photo finish, still to play, clean sheets.
- **Week:** the race (place line by day), the gap to the top, lead changes, the game that decided it.
- **Month / All:**
  - trophy cabinet (weeks won)
  - longest reign
  - most improved
  - rivalries (W–L like a scoreline)
  - who shows up (calendar heat grid)
  - records (best ever per game)
  - personas (time-based ones hidden until real timestamps exist)
- Alternate the layouts down the page: full-width sentence plus visual, split 60/40, a single big numeral. Coloured blocks can repeat, but vary their size and shape so the page doesn't read as a grid.

### 4.4 Games
- A game rail (icons) plus the game page.
- **Hero:** icon, title fit (short name fallback), and a sentence such as "Alex won 4 of 6 days".
- **Place strip** (replaces the points line chart): rows = players, cells = days, colour = place.
- **Win share** ring. **Beat-the-group %** rolling line, the only trend line.
- **Game-specific section** per game (special slots §6):
  - MapTap: Easy r1–2 / Medium r3–4 / Hard r5
  - GeoGuessr / Whenography: per round
  - Wordle / Flagle / Metrodle: guess distribution
  - Connections: mistakes and purple-first
  - Strands: hints
  - Catfishing: /10
  - open-ended games: personal-best ladder
- "Not tracked in this room" state.

### 4.5 Players
- Player rail plus the profile.
- **Hero:** name (responsive Anton fit), persona badge, sentence.
- **Per-game grid** (keep the content the user likes: average score graph plus heat map) but make it **less monotonous**:
  - Each game row or tile uses its own game colour accent and the visual that suits it. Examples: MapTap 5-bar round averages, Wordle guess distribution, Connections solve-order chips, open-ended games PB plus place strip.
  - The heat map uses place colours, not one hue.
  - Vary the density: the top 3 games are large, the rest compact rows.
- Sections: form (last 14 days place strip), trophy cabinet, rival, personal bests wall, streaks.

### 4.6 Paste result, Share card, Admin, Onboarding, Rooms
- Restyle per `ROOMS-SCREENS.md`.
- The share modal shows the share card (unchanged design) with Download and Share.

### 4.7 Wrapped '26 entry (temporary)
- **Header pill "Wrapped '26":** animated gradient, sparkle, "new" dot. Locked teaser state from 24 Dec, unlocked 31 Dec – 31 Jan.
- **Feed banner** "Your 2026 is ready →".
- **Wrapped landing screen:** two big deck cards ("Your Wrapped", "The Group's Wrapped"). On desktop the story player sits in a centred 9:16 frame over a blurred backdrop.
- Use the existing story designs (`1c. Wrapped '26 stories`) as the deck content. Only the entry points and landing are new.
- Temporary link: `/wrapped`.

## 5. Scenarios every relevant screen must show (as extra frames)
- **Players:** 2 players, 6 players and 20 players.
- **Games tracked:** 1–3 games and 14 games.
- **Name length:** names of 3, 12 and 24 characters (e.g. "Bo", "Maximilian", "Christopher-Alexander"). Room names up to 40 characters.
- **Data volume:** an empty new room, a room with a single result, and a full month of data.
- **Day state:** a live day vs a finished day, and a tied league.
- **Light mode and dark mode.**

## 6. Responsive rules
- Breakpoints: phone < 768, tablet 768–1099, desktop ≥ 1100.
- The phone uses the bottom dock; tablet and desktop use the top bar.
- Side columns shrink before the main column. Three-column layouts only at ≥ 1100.
- **Names in rows:** truncate with an ellipsis at the column width, keeping at least 10 characters before truncating.
- **Hero names:** use fit-size (handover §3), dropping to 2 lines before shrinking below 48.

## 7. Motion
- Count-up numbers, dots filling in sequence, and the badge popping in with overshoot.
- Page transitions are a quick fade and slide (150 ms).
- Respect reduced motion.

## 8. Accessibility
- Text contrast is at least 4.5:1 in both modes.
- Tap targets are at least 44 px.
- Place colour is never the only cue: pair it with a rank number or a label.

## 9. Job groups (Sonnet builds; Opus reviews after each)
1. **Foundations and components:** variables (both themes), type scale, every component in section 3, with variants.
2. **League and Feed:** all scenarios in sections 4.1, 4.2 and 5.
3. **Statistics and Games:** sections 4.3 and 4.4.
4. **Players:** section 4.5.
5. **Rooms, Paste, Share, Admin and Onboarding:** section 4.6.
6. **Wrapped entry and landing:** section 4.7.
7. **Light-mode pass and consistency sweep:** every screen in light mode; check header sizes, spacing and component use.

## 10. Opus advisor checklist (per group)
- Only instances of library components are used, with no detached or one-off styles.
- Page headers are identical in size and position across pages, and section headings use `h2`.
- No filler: every stat has a sentence and a data gate, and no number is repeated in a section.
- Not bento: no uniform grids of same-sized rectangles; block sizes and shapes vary, and round shapes break up the rectangles. Accent shapes stay sparse.
- Every scenario frame exists: 2/6/20 players, few/many games, long names, empty, live/final, tie.
- Phone frames have no horizontal overflow except the intended scrollers. Tap targets are at least 44.
- Light mode has the contrast it needs, and place colours are distinguishable.
- Frame naming is `R/<Screen>/<state>/<device>/<mode>`, and the existing frames are untouched.

## 11. After the design: build and preview
- I'll build the redesign at **`fatherdle.netlify.app/test`**: a separate route sharing the same APIs and data, `noindex`, with the current app unchanged at `/`. Then a switch-over before New Year.
- Wrapped goes live at `/wrapped` behind the config dates.
