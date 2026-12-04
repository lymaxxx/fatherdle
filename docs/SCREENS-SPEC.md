# Fatherdle screens spec (for Pencil)

> **Superseded by `REDESIGN-V2.md`** (Dec 2026): use that doc for visuals and screen layouts.
This builds on `REDESIGN-BRIEF.md` (tokens, components, job groups) and `ROOMS-SCREENS.md`. Where they differ, **this file wins**. Use only the existing `R/Components`. Frames are named `R/<Screen>/<state>/<device>/<mode>`.

## 0. Fixes from the first League draft
1. **Tighter.** Section gap is 40 desktop / 32 phone (not 72). Heading to content is 12. List rows are 48 (full) and 34 (dense); standings bars have their own sizes (§2.1-C).
   - Content max width is **1120**, with **no wide two-column split for short content**.
2. **Data hugs the name.** In a row, the points, margin and labels sit **right after the name or in a narrow column next to it**, never pushed to the far edge of a 1100px row.
   - If a row has to span the width, add a **hairline leader (dotted line)** or a row hover/zebra tint so the eye can follow it.
   - Previous-leagues rows are at most 640 wide.
3. **The leader hero goes.** On Tue–Sun the League screen opens with the **standings**. The big coloured block is only for the **Monday recap** of last week (§2.2).
4. **"Today" becomes the game board.** It shows who has logged what and whether each game counts yet (§2.1-D), as in the live app, not a row of pills.
5. **Past weeks open** a real Week overview screen (§3).

## 1. Breaking the grid with circles (reference shots: `design/refs/circle-breakup-1..5.png`)
Use these patterns **where they carry data**, about 1–2 per screen. Don't use all of them on one screen.

| Pattern | Reference | Fatherdle use |
|---|---|---|
| **Capsule runs:** consecutive days merge into one pill, gaps stay as plain numbers | calendar shot | Player streaks (days played or won), the "who shows up" month calendar, the Wrapped year calendar |
| **Week timeline:** 7 day circles with **today expanded into a capsule** holding mini facts | timeline shot ("16 · Plan completed") | Top of the League screen: past days as circles (winner colour, initial), today as a capsule ("Thu · 5/9 counted · you 2nd"), future days as outline circles |
| **Round action buttons:** a row of 56px circles with labels underneath | wallet and task shots | Paste · Share · Invite · Switch room on phone League and Profile, replacing a wide button bar |
| **Star-burst numeral:** a big number inside a starburst or wavy badge | "34" shot | One hero stat per screen at most (days won, week number on the recap, personal best) |
| **Circle overlapping a block:** a half-circle gauge or avatar cut into the edge of a coloured block | sales goal / avatar shots | Win-share gauge on Game hero, player avatar on Profile hero, champion avatar on Monday recap |
| **Capsule rows with a leading avatar circle** | people list shot | Standings progress bars (capsule ends + avatar), the player picker, rival rows |
| **Rounded pill segments:** a horizontal bar split into rounded segments | coloured segments under the calendar | Place distribution (1st/2nd/3rd/4th+), guess distribution in compact form |
| **One oversized corner:** a block with one large radius (40) and three normal ones (16) | product block shot | Occasional variant for hero blocks; keep it to 1 per screen |

Coloured blocks: several per screen are fine. Vary their size. **Never two or more rows of identical tiles.**

## 2. League (home tab)
Its purpose: *where do I stand this week, and what's still open today.*

**Order:** Header → (Monday recap) → Week timeline → Standings → Game board → Previous leagues.

### 2.1 Tue–Sun (the normal day)
- **A. Page header:** "LEAGUE" (display), then "Week 47 · Thursday · 3 days to play". On the right: room chip, and a `Week / Today` switch for the standings scope.
  - The Today scope shows today's points only.
  - Month and All don't exist here, because the league is the week.
- **B. Week timeline** (capsule pattern): Mon–Sun.
  - Past days are circles filled with the day winner's colour and initial. A tied day shows a split circle.
  - Today is an expanded capsule: "THU · 5 of 9 counted · you're 2nd today".
  - Future days are outline circles. Tapping a past day opens that day in the Feed.
- **C. Standings** (the main content, straight under the timeline):
  - The sentence above: the race in one line, e.g. "Maya leads by 3. Alex needs one more game win."
  - **Keep the live app's progress-bar standings. Don't make them same-width rows.** Each player is a bar in **their own colour**, and its **width is proportional to their points** against the leader:
    - minimum width 34%, so the name always fits
    - a big rank (Anton) outside the bar on the left
    - inside the bar: the name and a subline ("4 counted · 2 wins")
    - a `YOU` pill at the bar's end on your row
    - the points (Anton, large) just past the bar's end on the right, so the number follows the bar rather than sitting at a fixed far column
    - the gap "−3" in muted text after the points
  - Restyle only:
    - capsule ends (full radius), to fit the circle theme
    - an avatar circle at the start of the bar
    - the days-won dots inside the bar after the subline, where there's room
    - bars grow in on load
  - Player who hasn't played this week: an outline bar at minimum width, "Nothing submitted yet", points "–".
  - **Ties:** "=2" on both rows; the bars have the same length.
  - **Many players:**
    - Top 10 as full bars (height 56 desktop / 48 phone). Then **dense bars** (28px, thinner, muted fill at 50% opacity, name inside, points after; no subline).
    - Desktop with 11+ players: the dense rows go in a second column beside the full list.
    - Phone: "Show 10 more".
    - Your own row is pinned at the bottom of the list if it's out of view.
  - **Points note:** a small "How points work" link that opens a sheet.
- **D. Game board ("Today's games")** replaces the pill row. It keeps what the live app does well:
  - Heading "TODAY'S GAMES" with "5 of 9 count so far · a game counts once 4 of 7 have posted".
  - **One row per game** (rows, not tiles):
    - icon, name, status chip (`COUNTS` lime / `PENDING` outline), progress "3/7"
    - then a row of **player circles who've logged it**, in finishing order and coloured by place once it counts
    - then faint outline circles for who hasn't played yet
    - the leader's score on the right, e.g. "Maya 942"
  - Sort order: counted games first, then pending by most posts, then quiet games (0 posts) collapsed into one line: "Still quiet: Flagle, Metrodle, People".
  - Tapping a row opens the Game page for today. Games you haven't posted are marked with a small "you: –" so you know what's left.
  - **Few games (1–3):** each row grows into a small result module (the share-card result module) showing today's top 3.
  - **Many games (12+):** same list. Quiet games collapse; there's no scrolling sideways.
- **E. Previous leagues** (compact list, max width 640):
  - Each row: `WK 46` · champion avatar and name · "by 5 pts" · your finish ("you 3rd") · chevron. **Everything sits within about 360px of the start of the row.** The share icon is the last thing in the row.
  - The sentence above: "Peter has won 2 of the last 4."
  - Shows the last 4 weeks, then "All leagues →" opens the full list (§3.2).
  - **Tapping a row opens the Week overview (§3.1).**
- **Phone:** round action buttons under the timeline: Paste · Share · Invite.

### 2.2 Monday
- A **Monday recap block** at the top (the only big coloured block). Champion avatar circle overlapping the block edge; name huge (fit-size); badge "CHAMPION WK 46"; one sentence ("won by 5, took 4 of 7 days"); a mini podium (2nd/3rd); buttons `See the week` (opens §3.1) and `Share card`. Dismiss ✕, and it comes back next Monday.
- Below it, the normal screen with the new week's standings. On Monday morning those are empty: "New week. First counted game starts the table," with all players at "–".

### 2.3 States to draw
- Normal Thursday (6 players)
- Monday (recap + empty week)
- Sunday evening (last day, "final after today")
- Tied leader
- 2 players
- 20 players (desktop two columns, phone show more)
- Long names (24 characters)
- New room with no results (empty: big outline "NOTHING YET", room code, Invite, Paste first result)
- 1-game room
- 14-game room
- Loading skeleton
- Error

## 3. Week overview (new screen)
Opened from Previous leagues, the Monday recap, or a past week in the timeline. The route is `/league/2026-W46`.
- **Header:** back, "WEEK 46" (display), "17–23 Nov · Final". `Share card`. Arrows ‹ › for the previous or next week.
- **Champion strip:** compact, not a big hero. Avatar, name, "won by 5 · 4 of 7 days", plus a star-burst with points.
- **Final standings:** the same progress bars as League. Days won and games counted go in the bar's subline.
- **Day by day:** a place strip (players × Mon–Sun, colour = place that day, plus the rank number). Under it, the day winners as a row of circles.
- **Turning point:** one sentence ("Maya took the lead on Thursday and never lost it") and a place line.
- **Game winners:** one row per game: icon, name, the week's game champion circle, and how many days they won it, e.g. "Alex · 4 days".
- **Records set this week:** star rows, shown only if any exist.
- **Your week** (if you played): your finish, best day, best game, one sentence.
- **States:** a normal week, a tied champion (joint), a week where only 2 played, a long name.

### 3.2 All leagues list
- One row per week (same as §2.1-E).
- Your record on top: "3 wins · 7 podiums from 12" with a capsule-run streak of the weeks you were on the podium.

## 4. Feed
Its purpose: *what did everyone post.*
- **Header:** "FEED", "Thursday 26 Nov · 23 results".
- **Day selector:** phone shows a week strip (circles, today as a capsule like the timeline). Desktop shows a date rail on the left with month headings and the winner colour dot per day.
- **Day summary line:** "5 of 9 games count · Maya leads the day".
- **Game filter chips:** active games only; "All" first.
- **Results grouped by game:**
  - Game heading row: icon, name, status chip, places as player circles.
  - Under it, each player's card uses the **result module** for that game (grid, rounds, map distances, years off).
  - The score bar fills against the game's fixed max, otherwise against the day's best (labelled "vs today's best").
  - Your own card has a `⋯` menu (delete, with the delete-everywhere confirm).
- **Live vs final:** a counted game shows place numbers; a pending game shows "pending · 2/7".
- **States:**
  - 1 result
  - 40+ results (after 6 games, "+4 more games")
  - a day with no results ("Nothing posted on Tue 24")
  - long names
  - a game that's no longer tracked (greyed, with a "not tracked" tag)

## 5. Statistics (group)
The period selector here is `Week · Month · All · Custom`. Sections follow `STATS-OVERHAUL.md`: each is a heading, one sentence and one visual. If a section's data gate fails it doesn't render; if that leaves fewer than 3 sections, show "Not enough games yet for month stats — check back after a few more days".
- **Week:**
  - The race (place line by day)
  - Lead changes
  - The game that decided it
  - Closest day
- **Month / All:**
  - Trophy cabinet (weeks won, a star per win)
  - Longest reign
  - Most improved
  - Rivalries (head-to-head as a scoreline "7–4")
  - Who shows up (**capsule-run calendar** per player)
  - Records wall (best ever per game, with a star)
  - Most consistent
  - Personas (badges)
- **Layout rhythm:**
  - Alternate full-width, 60/40 split and single big numeral sections.
  - Use at least one circle pattern per screen (calendar capsules or a star-burst).
  - Never a grid of equal tiles.
- **States:** a full month, only 3 days of data, 2 players, 20 players (rivalries show the top 5 and "show all"), custom range.

## 6. Games
- **Index (phone) / rail (desktop):** game rows with icon, name, today's status, and your last place. Disabled games sit at the bottom under "Not tracked".
- **Game page:**
  - **Hero:** icon, name (fit-size, short-name fallback), sentence ("Alex has won 4 of the last 6"), and a **half-circle win-share gauge overlapping the hero edge**.
  - **Today:** the result modules for today's posts, plus the status chip.
  - **Place strip:** players × last 14 days. It replaces the points line chart.
  - **Win share:** pill segments per player.
  - **Game-specific section** (special slots):
    - MapTap: Easy / Medium / Hard round averages
    - GeoGuessr and Whenography: per-round
    - Wordle-likes: guess distribution
    - Connections: mistakes and purple-first
    - Strands: hints
    - Catfishing: /10
    - others: a personal-best ladder
  - **Records:** best ever, with a star.
- **States:** a popular game, a game played once, a game not tracked in this room (banner), a long game name (e.g. "Whenography Daily Challenge").

## 7. Players
- **List:** capsule rows with an avatar circle, name, this week's place, and a form strip (last 7 places as small coloured squares).
- **Profile:**
  - **Hero:** avatar circle overlapping a coloured block (the player's colour), name (fit-size), persona badge, one sentence ("2nd this week · 3 leagues won").
  - Phone: round action buttons (Share card · Compare).
  - **Form:** the last 14 days as a place strip, then **capsule-run streaks** ("played 18 days in a row", the run drawn as one capsule).
  - **Per game** (keeps the current graphs the user likes, but less monotonous):
    - The top 3 games are large rows with their own visual: MapTap 5-bar round averages, the Wordle guess distribution, the average-score line with the group average, a place-coloured heat map.
    - The remaining games are compact rows with icon, average, best, a mini heat map and the trend arrow.
    - Each game row uses its game accent colour on a thin left edge or icon only, not a full fill.
  - **Trophy cabinet:** weeks won as stars; podiums.
  - **Rival:** the head-to-head scoreline against the closest rival, as two avatar circles facing each other.
  - **Personal bests wall.**
- **States:** a regular player, a new player (2 results), a player who has stopped playing (last seen date), a long name, viewing yourself vs someone else.

## 8. Paste, Share, Wrapped entry, Admin, Onboarding
- **Paste:** see `ROOMS-SCREENS.md` §6. Add a success state: "Saved · you're 2nd in MapTap so far" with a circle for your place.
- **Share card modal:** the share card preview (unchanged design), plus a kind switcher (Today · Week · Month · All · Game), `Download` and `Share`.
- **Wrapped '26:**
  - Header pill (locked teaser 24–30 Dec, open 31 Dec – 31 Jan) and Feed banner.
  - `/wrapped` landing with two deck cards (Yours / Group's).
  - On desktop, a centred 9:16 player.
- **Admin, Join, Create, Switcher:** `ROOMS-SCREENS.md` (already done; restyle only to match the tightened spacing).

## 9. Global
- **Header:**
  - Desktop: wordmark, room chip, nav (League, Feed, Statistics, Games, Players), Wrapped pill, avatar.
  - Phone: compact top bar (room chip and avatar) and a bottom dock with 5 tabs plus a paste FAB.
- **Page header component:** identical on every tab (display title + one subline + right-side control).
- **Every list** has loading (skeleton rows), empty and error (retry) states.
- **Light mode** for League, Week overview and Profile at minimum, then the rest.

## 10. Frames to deliver (minimum)
- **League:** Thu, Mon, Sun, tie, 2p, 20p, long names, empty, 1 game, 14 games.
- **Week overview:** normal, tie.
- **All leagues.**
- **Feed:** normal, 40+, empty day.
- **Statistics:** Week, Month, low data.
- **Game:** normal, low data, not tracked.
- **Players list.**
- **Profile:** normal, new player, long name.
- **Paste success.**
- **Share modal.**
- **Wrapped:** pill states, landing.

Each frame is drawn for desktop 1440 and phone 390, in dark mode. League, Week overview and Profile also get light mode.

**Process:** a Sonnet builder per group of screens, then an Opus advisor review against §0, §1 and the brief's checklist before the next group.

