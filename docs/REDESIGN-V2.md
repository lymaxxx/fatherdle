# Fatherdle redesign v2: the current site, in the new style (for Pencil)
**This replaces `SCREENS-SPEC.md` and the visual and screen sections of `REDESIGN-BRIEF.md`.** The rooms screens (`ROOMS-SCREENS.md`) and the component library still stand, but restyle them to the rules below.

**The one-line brief:** take each screen from `design/current/` and keep its layout, order and density. Re-skin it with the share-card palette, shapes and type at medium volume. Add the stat improvements listed per screen. Don't invent new layouts.

Make new frames named `R2/<Screen>/<state>/<device>`. Don't touch the earlier `R/` frames.

Process: a **Sonnet** builder per screen group, then an **Opus** advisor review against §9 before the next group.

## 1. Visual rules
### 1.1 Colour: medium volume
- The background stays dark (#121212). Every screen has **at least 2–3 coloured blocks**: a hero or summary block, the standings bars, the game result panels and so on. They are full colour fills from the palette (lime, orange, hot, violet, pink, sky, teal, cream), with black ink on top.
- **Game colour is the main accent on game content.** As in the current feed, a result panel is filled with that game's colour. **Player colour** is used on standings bars, avatars and player hero blocks.
- Grey surfaces (surface #1C1C1A) are only for containers that hold coloured content. **No screen should be mostly grey.**
- Not share-card level:
  - full-bleed colour only in the page's opening fold (§1.6), never further down the page
  - no large decorative shapes behind content
  - at most one big hero colour block per screen, plus the coloured data elements

### 1.2 Density: no stretching
- Content hugs its content. Rows use `auto` widths with small gaps (8–12). A row never spreads 3 pieces across the full width.
- **Progress or score bars in rows have a fixed max length** of 160–240 desktop, never "fill the column".
- Feed and result cards have a max width of 640 and sit in a column; desktop may show 2 columns of cards, never one card stretched to 1100.
- Card padding is 16–20. The gap between cards is 12. The gap between sections is 32 desktop / 24 phone.
- If a block would leave a big empty area, change the grid, not the spacing.

### 1.3 Type: Anton only for big things
- **Anton:** page titles, section headings (h2), big numbers (points, scores, percentages, hero stats), dates on headers and cards, sticker text, place numbers in bars.
- **Spline Sans for everything else:** game names in lists, rows and chips; player names in rows and cards; labels; captions; buttons.
  - Exception: a *large* player name in a hero or a standings bar can be Spline 800 at 22–28px. Anton only in the Monday recap and Wrapped.
- Chips and pills: Spline 700, letter-spacing 0.2–0.5 (not 1.5). Caps labels can stay Anton at 12 with letter-spacing 1.

### 1.4 Shapes and stickers
- **Spiky and wavy stickers are for special moments only:**
  - league champion
  - new record
  - day or game winner on share-worthy blocks
  - personal best
  - win streak of 3 or more
  - Wrapped
  About one per screen at most. Normal days may have none.
- **Sticker placement:** the sticker sits **on a block's corner, partly outside it**: about 30–40% overhanging, rotated −8° to +12°, with a **4–6px stroke in the page background colour** around it, so it looks like a sticker slapped on top. It must not push the layout: it's absolutely positioned and takes no layout space. Size 72–110 desktop / 56–80 phone. Never small inside a box.
- **Oversized corner** (one 40 radius): at most one block per screen, and only on hero blocks. Everything else uses the standard radius (16, and 20 on large cards).
- **Circles:** avatars, day circles, capsule streaks and round action buttons (from the reference shots in `design/refs/`), where they carry data.
- **Nothing overflows its block in a way that moves other content.** Gauges and dials sit inside their block (fixes the MapTap gauge hole).

### 1.5 Wrapped colours
No multi-stop gradient. The Wrapped pill is a solid hot (#FF5A1F) pill with black Anton "WRAPPED '26" and a small lime star sticker overlapping its corner. The locked state is an outline pill with a lock. The landing deck cards are flat colour blocks (hot / violet) with a sticker.

### 1.6 The colour fold: each page opens on a full colour screen
Each main page starts with a **colour fold**: the first screen of the page has a full-bleed flat background in the **page's colour**, like a share card. It holds the page's main stats and the punchiest visuals. **When you scroll past it, the page continues on the normal dark background** (#121212), using the regular dark components.

- **Size:**
  - Minimum height: the viewport minus the header, capped at 900 desktop.
  - If the content is taller, the fold grows; it never clips.
  - On phone, the fold should end just after its main content, with the start of the dark section peeking in at the bottom so it's clear the page scrolls.
- **Edge:** a straight edge, or a large rounded bottom (radius 40) where the dark section rises over it. A sticker may sit across the edge, half on colour and half on dark, with the usual stroke in the background colour (§1.4).
- **Ink:** black text and black or dark shapes on the fold. Data colours (player and game colours) get a 2px black stroke on light folds so they still read.
- **The header stays dark.** The fold starts below it. The header may turn the fold colour while you're inside the fold; that's optional.
- **Colour per page.** It's fixed, so each tab has its own identity, and never the same as the colour of the block right after it:

| Page | Fold colour | What's in the fold |
|---|---|---|
| **League** | cream #F6F3EA (so player-coloured bars pop) | Title, week and day line, **the standings bars** (the main info: top 5 if 10+ players, otherwise all), and the leader sentence. On Monday the fold is the **champion recap** in the champion's colour, with the new standings below it in the dark section. |
| **Feed** | sky #6CB4EE | "TODAY" (big Anton date), the number of results so far, the day leader with avatar and points, then the latest 1–2 result cards (keep them colour-filled, but with a stroke). |
| **Statistics** | changes with the period: Today lime · Week orange · Month violet · All time pink | The period's hero story (§4.3 #1) as a big numeral plus a punchy visual (the race chart, trophy chips, a capsule calendar), plus 2–3 supporting big numbers. |
| **Game page** | **the game's colour** | Icon, name (fit-size), the sentence, the win-share ring, today's status, and the game's key visual (for example the MapTap average out of 1000). |
| **Player page** | **the player's colour** | Name, this week's place and points, persona badge, form strip, the top strengths, and a sticker if they've earned one. |
| **Wrapped landing** | hot #FF5A1F | The deck cards. |

- **Below the fold** everything is the dark layout described in the rest of this doc:
  - League: games today and previous leagues
  - Feed: the chronological list
  - Statistics: the grid
  - Game: history, averages and records
  - Player: general and game by game
- **If two pages share a colour family**, the player and game pages win. The fixed page colours are chosen to avoid the lime used on standings.
- **States:**
  - empty or new room: the fold has an outlined "NOTHING YET", the room code and Invite
  - low data: the fold shrinks to its content and the dark section starts sooner
  - long names: fit-size, as on the share cards
- **Accessibility:** check black text contrast on every fold colour; hot and violet are fine with black at large sizes, and body text on them must be at least 16px.

## 2. League (base: `design/current/league-*`)
Order, as now:
1. Header with the Today / This week / Previous switch
2. Monday recap (Mondays only)
3. Standings
4. Games today
5. Previous leagues

### 2.1 Standings: big progress bars (like now, re-skinned)
- **Each player is a bar in their colour, with length ∝ points.** Inside the bar:
  - avatar circle
  - **name** (Spline 800, 22 desktop / 17 phone)
  - subline ("4 counted · 2 wins", or "you")
- Outside the bar on the left: the **place number** (Anton, 48 / 30, muted).
- **Points** (Anton, 56 / 36) sit **immediately after the end of the bar, vertically centred on the bar**. They travel with the bar, not a fixed right-hand column.
- **No gap-to-leader number.**
- A player who hasn't played: an outline bar at minimum length, "Nothing submitted yet", points "–".
- Ties: the same place number on both, prefixed with "=".
- **Player count rules:**
  - **Up to 9 players:** all as big bars.
  - **10 or more:**
    - The **top 5 are big bars**.
    - Ranks 6+ are **small bars**: 32 high, colour at 45% opacity, name and points in Spline 600 14 with points at the bar end, no subline.
    - On desktop the small bars split into **2 columns**; on phone it's one column, with "Show all 14" after 5 small ones.
    - Your own row always shows: if it's in the hidden part, it's pinned under the list as a small bar with a "you" tag.
- **Week view** shows week points. **Today view** shows today's points.
- **Champion sticker** only in the final view (Sunday after the last game, or the Monday recap).

### 2.2 Games today (like the current board, compact)
- Desktop: the current 2-column tile grid; phone: a 2-column grid. Each tile:
  - game icon and **name (Spline 600)**
  - "3/7" posted
  - status: `COUNTS` (lime fill) / `PENDING` (outline)
  - **player name chips** for who's logged it, ordered by place once the game counts, with the leader chip first and a small "1st" mark
  - "+2" overflow
- A counted tile has the game colour as a **4px top edge or icon background**, so the board is colourful without every tile being fully filled.
- **Quiet games** (nobody yet): one line, "Still quiet: Flagle 0/7 · People 0/7 …".
- A note that explains when a game counts ("Counts once half the active players post"). Paste button at the bottom (desktop).
- **Few games (1–3):** the tiles get bigger and show the top 3 players with scores.
- **Many games (12+):** the same grid; quiet games collapse.
- **Not:** a full-width row with players spread out and a long bar.

### 2.3 Monday recap
- One coloured block in the **winner's colour**:
  - "WEEK 46 CHAMPION" label
  - the name (Anton, fit-size)
  - "won by 5 · 4 of 7 days"
  - mini podium chips for 2nd and 3rd
  - `See the week` and `Share card` buttons
- The champion sticker sits on the top-right corner, overhanging, with a background-colour stroke.
- Dismissible. Tue–Sun it doesn't exist, and the standings come first.

### 2.4 Previous leagues: compact list, opens the week
- Each row is a **coloured card in the champion's colour** (as now), max width 560:
  - "WK 46 · 17–23 Nov" (Anton date)
  - "**Peter** won with 23"
  - podium chips for 2nd and 3rd
  - "you: 3rd"
  - chevron
  All in one tight cluster, not spread out.
- On desktop, cards go in 2 columns.
- "Your record" panel as now (wins, podiums, finish-by-week bars).
- **Tapping opens the Week overview** (new screen):
  - **Header:** "WEEK 46", "17–23 Nov · Final", ‹ › arrows, `Share card`.
  - **Final standings:** the same big bars, with the champion sticker on the first bar.
  - **Day by day:** a grid of players × Mon–Sun, each cell filled with the place colour and showing the place number.
  - **Game winners:** a compact 2-column list (icon, game, winner chip, "4 days").
  - **Turning point:** one sentence.
  - **Records this week:** only if there are any.
- **States:** a normal week, a tied champion, a 2-player week.

### 2.5 League states
Thu, Mon, Sun final, tie, 2 players, 9 players, 14 players, long names (24 characters), empty room, 1 game, 14 games.

## 3. Feed (base: `design/current/feed-*`)
- **Chronological, as now:** newest first, with day headings ("TODAY", "THU 26 NOV" in Anton) and the day's lead card ("Maya leads the day") at the top of each day.
- **Result card (keep the current anatomy):**
  - **Header row:** avatar, "**Maya** played **MapTap**" (Spline; game name in the game colour), time, ⋯ menu.
  - **Result panel filled with the game colour:**
    - **left:** the game-specific graphic (Wordle grid, MapTap 5 round bars, GeoGuessr rounds, Connections grid, years-off dots…)
    - **right:** **big points** (Anton 64 / 40), right-aligned, and under them "2nd of 5 so far"
  - Graphic and points sit side by side at their natural widths, with the content left and right of a **max 640 card**.
  - Stacked games (big grids) put the graphic above and the points below, right-aligned.
- **Score context:** a thin bar under the graphic only for games with a fixed max (fills against the max, "742 / 1000"). It's max 200 wide, never full-width.
- **Day winner sticker:** only on the lead card, when a day is finished.
- Desktop shows 2 columns of cards (masonry) inside the day group; phone shows 1.
- Filter chips by game and player at the top.
- **States:** today live, a past day, a day with 1 result, 40+ results ("Show 20 more"), long names, a game that's no longer tracked (greyed tag).

## 4. Statistics (base: `design/current/stats-*`)

### 4.1 Rules for every stat (also on Games and Players)
1. **Meaningful or gone.** Every block answers a question someone in the group would actually ask: "who's winning", "who's on a run", "who's my rival", "what was the closest call". Nothing goes in just to fill space: no "total results posted" hero, no average of averages, no number without context.
2. **Sentence plus visual.** Each block has a title, **one plain sentence with the takeaway** ("Duncan has won 3 of the last 4 MapTaps"), then one visual. The number is never repeated twice inside one block.
3. **Data gates.** Each block has a minimum it needs; below that it's **hidden** and the grid reflows (never an empty "–" or "Not enough data yet" tile). Typical gates:
   - ≥ 2 players who played
   - ≥ 3 days for streaks and trends
   - ≥ 4 shared days for a rivalry
   - ≥ 2 finished weeks for weeks won and most improved
   - timestamps present for "who plays when"
4. **Period-appropriate.** Each period tells its own story (§4.3), and a stat appears only in the periods where it makes sense.
   - The league place only exists in Today and This week.
   - Month and All time never show "1st in the league".
   - **Custom** follows the nearest preset by length: 1 day → Today, up to 7 days → Week, otherwise Month.
5. **Compare places, not raw points, across days and games.** Raw scores appear only against the game's fixed max (MapTap /1000, GeoGuessr /25,000, Whenography /5,000, Catfishing /10, guess games /6) or within one day.
6. **Live vs final wording.** Today and the current week say "leading", "so far", "currently". Finished periods say "won" and "champion".
7. **Ties are stated** ("Maya and Jo, joint"), never silently broken.

### 4.2 Layout: a structured grid that sometimes breaks rhythm
- **Base:** a structured grid with hierarchy. Blocks line up and blocks in the same row have matching heights. Vary widths (2/3 + 1/3, 1/2 + 1/2, 1/3 × 3) and fills (1–2 coloured blocks per row, the rest surface).
- **Rhythm breaks, about every 2–3 rows, one of these:**
  - **Editorial band:** a full-width, low strip with no box. A big sentence plus one big Anton number ("**4** lead changes this week — the closest race yet"). Background is the page colour or a single colour fill.
  - **Big-numeral row:** 3–4 large numbers in a line with small captions, no boxes, separated by space only.
  - **Offset pair:** a tall coloured block next to two stacked small ones.
  - **Strip visual:** a full-width calendar or place strip with no surrounding card.
  - **Sticker moment:** only for a genuine highlight (a record set, a league won). The sticker overhangs the block corner.
- Don't use more than one rhythm break in a row. Never two identical rows back to back.
- **Hero row** at the top: the period's main story (§4.3), as one large coloured block plus a supporting block.

### 4.3 What each period shows (in priority order; each block is gated)
**Today: "what's happening today"**
1. **Day leader** (hero, coloured): who's leading the day so far, with points and "5 of 9 games counted". Final wording after the day ends.
2. **Still to play:** who hasn't posted, and which games are still open (pending, with how many more posts each needs to count).
3. **Photo finish:** today's closest game (smallest gap between 1st and 2nd), with both scores.
4. **Best result of the day:** the best score against its max ("Maks 968/1000 MapTap"), with a record sticker if it's a personal best or an all-time best.
5. **Clean sweeps:** perfect or flawless solves today (Connections with 0 mistakes, Wordle in 2 or fewer, Strands with 0 hints).
6. **Today's grids:** a small strip of today's actual result graphics, if the space allows.
- *Not in Today:* trends, streaks, rivalries, weeks won.

**This week: "the race"**
1. **The race** (hero): league standings over the days (place line per day, Mon → today) plus a sentence ("Maya took the lead on Wed").
2. **Gap to the top:** what each chaser needs ("Alex: 1 more game win to catch up").
3. **Lead changes:** the count plus the days it changed hands.
4. **Best day:** who had the strongest single day, and how many games they won.
5. **MVP game:** the game that decided most points this week (most decisive), and who dominates it.
6. **On a run:** current win or play streaks ≥ 3 days, as capsule runs.
7. **Closest game of the week.**
8. **Most played:** games by posts this week (bars).
- *Not in Week:* weeks won, all-time records (only records **set** this week, with a sticker).

**This month: "form"**
1. **Weeks won** (hero): trophy chips per player for the month's finished weeks. If no week has finished yet, fall back to "Form": average finish per day.
2. **Podiums and average finish:** per player, as bars.
3. **Most improved:** the biggest change in average finish versus the previous month or earlier weeks (gate: ≥ 2 weeks).
4. **Game of the month:** each player's best game (most 1st places).
5. **Who shows up:** attendance as a capsule-run calendar per player (days played joined into capsules).
6. **Rivalries:** the closest head-to-heads as a "7–4" scoreline (gate: ≥ 4 shared days).
7. **Most consistent:** the narrowest spread of finishing places.
8. **Personal bests set this month.**
- *Not in Month:* a single league place, "leader".

**All time: "legacy"**
1. **Trophy cabinet** (hero): weeks won per player, star chips, plus the current holder.
2. **Longest reign:** most consecutive weeks won, or the most days in the lead.
3. **Records wall:** the best ever per game, with holder and date, as game-colour chips.
4. **Signature games:** for each player, the game they win most.
5. **Rivalries:** the all-time head-to-head table.
6. **Personas:** badges ("The Closer", "Specialist", "Ever-present"; time-based ones only with real timestamps).
7. **Attendance:** total days played, plus the longest streak (capsule).
8. **Who plays when:** only with timestamps.

### 4.4 Cases to draw
- Today: early morning (1–2 results, most blocks hidden, "Still to play" dominant), and evening (complete).
- Week: Monday (1 day of data: only the day-style blocks show), mid-week, and Sunday final.
- Month: first week of the month (no finished weeks yet), and a full month.
- All time with 3 weeks of history.
- 2 players (rivalry and gap blocks only), and 14 players (lists show the top 5 plus "show all"; charts highlight the top 5 and grey out the rest).
- Long names.
- A 1-game room (no MVP game or most-played block; a game-specific block instead).
- Custom range of 3 days (uses the Week rules).

## 5. Games (base: `design/current/game-*`)
- **Layout as now:** a game rail on the left (desktop) or the game list (phone), then the game page.
- **Hero block** in the **game colour**: icon, name (Anton, fit-size, short-name fallback), a sentence ("Alex has won 4 of the last 6"), and today's status. The win-share ring sits **inside** the hero on the right. Nothing overflows.
- Then a grid (as now) of:
  - **Today:** today's results as compact result panels.
  - **History:** a place strip (players × days, place colours with numbers). It replaces the points line, which can stay as a secondary toggle.
  - **Player averages:** horizontal bars per player, with player colours.
  - **The game-specific block:**
    - MapTap: **first, the average total out of 1000** (a smooth curve or line of each player's average against a fixed 0–1000 scale, with an avg marker). Second and smaller: Easy r1–2 / Medium r3–4 / Hard r5 round averages
    - GeoGuessr and Whenography: per round
    - Wordle, Flagle and Metrodle: the guess distribution as filled squares and columns
    - Connections: solve order, purple-first, mistakes
    - Strands: hints
    - Catfishing: /10
    - other games: a personal-best ladder
  - **Records:** a star sticker only when a record is new this week.
- All game and player stats follow the rules in §4.1 (meaningful, gated, period-appropriate).
- **States:** a popular game, a game played once, not tracked (banner), a long name.

## 6. Players (base: `design/current/player-*`)
- **Layout as now:**
  - Desktop: the **player list rail on the side**, sticky, with an avatar, name, "12 games · 3 wins" and points, plus the active highlight. Clicking switches player.
  - Phone: a strip of avatar circles at the top.
- **Hero block in the player's colour** (as now):
  - name (Spline 800, 44; Anton only for numbers)
  - this week's place and points (Anton)
  - persona badge
  - strengths
  - period selector
  - share button
  The sticker only appears for an achievement (champion last week, a streak of 3+, a new personal best).
- **General** (as now, re-skinned): points over time, league position (finish per week), the activity calendar with capsule runs for streaks, and records.
- **Game by game: all games visible, with hierarchy:**
  - A grid of game cards, 3 per row desktop / 2 tablet / 1 phone, **each card the same height within its row**. Every card keeps the current content:
    - icon
    - name (Spline)
    - "3× 1st" chip
    - the main number (Anton 40) with its label
    - **the game-specific visual:**
      - the **smooth density curve with an "avg" marker** for score games
      - **filled square or column guess distribution** for Wordle-likes
      - for MapTap, the average out of 1000 (a smooth curve with an avg marker on a fixed 0–1000 scale), with the round difficulty split as a small secondary line
    - a note line
  - **Hierarchy without stretching:**
    - **Games the player is best at** (most 1st places, top 3) get a **filled game-colour card**, with the visual in black ink. The rest are surface cards with the visual in the game colour.
    - **Games not played** in the period shrink to one line at the end ("Not played this month: Flagle, People").
    - **No** wide top-3 cards, and **no** tiny rows for the rest.
- **States:** a regular player, a new player (2 results), an inactive player (last seen), a long name, yourself vs another player.

## 7. Paste, Share, Admin, Rooms, Wrapped
- **Paste and rooms:** as in `ROOMS-SCREENS.md`, with these rules applied (Spline names, colour accents, compact).
- **Share modal:** the card preview, a kind switcher, Download and Share.
- **Wrapped:** per §1.5. Use the header pill, a Feed banner (a flat hot block with a sticker), and the `/wrapped` landing.

## 8. Global
- The header and phone dock stay as now: tabs League, Feed, Statistics, Games, Players, plus the Wrapped pill when active.
- The page title is Anton 56 / 40, identical on every tab, with one subline in Spline.
- Section headings (h2) are Anton 26 / 22 in caps.
- Every list has skeleton, empty and error states.
- Light mode is a later pass: first get dark mode right.

## 9. Opus review checklist (per group)
- Is the layout the same as the matching `design/current/` screenshot, apart from deliberate additions?
- Are there 2–3 or more coloured blocks per screen, and the screen isn't mostly grey?
- Does each page open on its colour fold (§1.6) with the main stats, then go dark below? Does the fold grow to fit and never clip, and does phone show a peek of the dark section?
- Is anything stretched across a wide column? Are bars at most 240 wide in rows? Are there gaps over 32 inside a section?
- Is Anton used only for titles, headings, big numbers, dates and stickers, with game and player names in Spline?
- Are stickers used only for special moments, overhanging a corner with a background-colour stroke, with at most one per screen?
- Is there at most one oversized-corner block, and does nothing overflow and push the layout?
- Standings: big bars, points at the bar end vertically centred, no gap number, and the 9 / 10+ rules applied?
- Is the Feed chronological, with graphic left and big points right, and a max 640 card?
- Statistics: every block meaningful, with a sentence and a data gate, period-appropriate (§4.1–4.3), with a rhythm break every 2–3 rows?
- Are all the scenario frames present?

