# Puzzleague redesign v2: handover for Claude Code

This covers everything you need to build the v2 redesign of the site (League, Week overview, Feed, Statistics, Games, Players, Rooms, Paste/Share, Wrapped entry), desktop 1440 and phone 390, dark and light. It goes with:

- `fatherdle.pen`, the source of truth. Frame names and node IDs are listed below.
- `screens/`, PNG exports of every v2 screen at 1× (one folder per section, file names = state + device, `-light` for the light theme).
- `components/`, the full `R2/Components` sheet (game icon, standings bar and motion specs) and the header.
- `logo/`, the Puzzleague logo as SVG (regular and small) and a black PNG.
- `../share-cards/`, the share cards and Wrapped '26 stories handover (re-exported with the new game icons).
- The briefs in the repo (`REDESIGN-V2.md`, `ROOMS-SCREENS.md`). Where they disagree with this file on visuals, this file wins: it records the decisions made during design review.

---

Source of truth: `fatherdle.pen`, page `4. Redesign v2` (`n0tZz`). Frame names are `R2/<Screen>/<state>/<device>`. The components sheet is `R2/Components` (`J0qk6n`). The earlier `R/` frames and the original app screens are unchanged and are not part of this handover.

The site is now called **Puzzleague**. The logo is `R2/Logo · Puzzleague` (`UwnDd`, 30px high) and `R2/Logo · Puzzleague · small` (`F6OT5`, 22px high). It uses the text colour variable, so it flips with the theme.

## 1. Principles
- Keep the current layouts, order and density. Re-skin with the share-card palette, shapes and type at medium volume. Every screen has 2–3 or more coloured blocks. Grey surfaces only hold coloured content.
- Anton only for titles, big numbers, dates, stickers and game-icon letters. Spline Sans for names, labels and body text.
- Every shape encodes data: circle = player, pill = game or standing, rounded square = day or game icon, dot = unit (a day won), ring = share, wavy badge = verdict or streak, star burst = record.
- Stickers overhang a corner with a background-colour stroke. At most about one per screen. No champion sticker on phone.
- No colour fold anywhere, including League.
- One oversized corner radius (40) per screen, only on hero blocks.

## 2. Tokens
Colours (dark | light):

| Token | Dark | Light |
| --- | --- | --- |
| `R/bg` | #121212 | #F6F3EA |
| `R/surface` | #1C1C1B | #FFFFFF |
| `R/surface2` | #2A2A27 | #ECE8DC |
| `R/line` | #3A3935 | #DDD8CA |
| `R/text` | #F4F1EA | #121212 |
| `R/muted` | #948F84 | #6F6A60 |
| `R/ink` | #121212 | #121212 |
| `R/paper` / `R/cream` | #F6F3EA | #F6F3EA |
| `R/lime` | #E6EB5E | |
| `R/orange` | #FF8A3D | |
| `R/hot` | #FF5A1F | |
| `R/violet` | #B79CF5 | |
| `R/pink` | #F2A7C3 | |
| `R/sky` | #6FA8DC | |
| `R/teal` | #5CC8B0 | |
| `R/sand` | #E3CDBE | |
| `R/olive` | #8A8C45 | |
| `R/place-1…4` | lime · #F6F3EA · sand · #2A2A27 | light: 2nd #D9D4C5, 4th #ECE8DC |

Fonts: `R/font-display` = Anton, `R/font-body` = Spline Sans.
Numbers (desktop | phone): `R/margin` 48 | 20, `R/section-gap` 40 | 32, `R/fs-display` 96 | 56, `R/fs-hero` 120 | 72, `R/fs-h2` 32 | 26, `R/fs-sentence` 24 | 19, `R/fs-body` 16 | 15, `R/fs-caption` 13 | 12, `R/fs-label` 12.
Themes: `mode` = dark | light, `device` = desktop | phone.

Player colours (fixed): Chris lime, Alex orange, Maya sand, Sam sky, Jo olive, Dan violet. Players beyond six cycle the remaining palette colours, assigned by the admin.

## 3. Components (in `R2/Components`)
- **R2/Header** (`mMYwb`): logo · room chip · tabs (Wrapped pill, bullet, League, Feed, Statistics, Games, Players) · Paste button · avatar. The active tab is a filled pill; on the Wrapped page the Wrapped pill carries a 2px outline instead. Phone: `R/Phone bar` has the logo on the left and room chip + avatar on the right.
- **Phone dock** (`R/Dock · phone`, `J5B4tW`): five equal tabs, League · Feed · Games · Stats · Players, icon + 11px label, active tab = lime icon + text-colour label (set per screen). The paste `+` is a 56px lime FAB that floats above the dock at the bottom-right (right 16, bottom edge 10 above the dock), not part of the tab row. During the Wrapped window (and the pre-launch countdown) a 56px Wrapped pill sits to its left.
- **R2/Standings bar** (`lrpUP`): variants size big | small × state default | you | pending. See the spec card on the sheet. Pill bars (radius 99) in the player colour, 2px ink stroke, name in Anton 34 (23 on phone), 7 day dots (desktop only), points in Anton 56 after the bar.
- **R2/Game tile** (`jQSbN`), **R2/League card** (`s1t1ww`), **R2/Result card** (`y73eT6`).
- **Game Icon** (`SyVgU`): see section 4.
- **Spec · Density curve** (`FZ45B`), **Spec · Game icon** (`SZ9EW`), **Spec · Standings bar** (`dWIje`), **Spec · Motion** (`iUxNZ`): written specs next to the specimens.

## 4. Game icon
- Square, radius 14/48 of its size. Letters in Anton, ink, centred.
- Letter size × size: 32/48 for one letter, 27/48 for two (MT, WD, FM, MR, FC), 21/48 for three or more.
- Fill: a 4 × 4 mesh gradient, outer ring = edge colour, inner 2 × 2 = base colour. In CSS use four edge-aligned linear gradients (edge → transparent over 38%) stacked over the base colour. No radial fills.
- Colours: see the table on the `Spec · Game icon` card. The same icon component is used on result cards, game tiles, the game strip, Wrapped stories and share cards, so all of them change together.
- Phone strips (game strip, player strip) show a title under every icon or avatar: Spline 10/600 (games) or 11/600 (players), muted, active one in the text colour and 800.

## 5. Screens
| Group | Frames |
| --- | --- |
| League | `R2/League/thu/desktop` SSety, mon UQz1c, thu-14p Aag4w, tie OjV56, 2-players pd7vE, long-names vs4L5, empty SVaV1, sun-final hUnS2, 1-game e7wUJ, 14-games X3Eqtj, light W0CGdq; phone Bjhnu, light RvGpD, 14p zSJPu |
| Week overview | Week-46/desktop zqIK0, light UpQsV, tie v5krV; phone ZrpMO, light xm9jT (standings without a card) |
| Feed | today/desktop LqgbK, light QQSpm; phone EJf0W, light Kobsh; empty-day NGvCX; 40-results R4G2Kp |
| Statistics | week BdaR0 (light k0zSW), month l1vqx, today jBb1B, all-time x6GpV, month-low-data OUGw6; phone week z4mOdJ (light c9vEX), month wFqWN |
| Games | maptap/desktop au98V (light poJME), phone BrNND (light D43YKs), not-tracked ySRKh, low-data e04cDc |
| Players | alex/desktop l0C6C (light K9hvM), phone B7c6K (light il3HJ), long-name hZemY, new-player vY7Tz |
| Rooms | join Np9KN, ready A0Qg0D, create-1 K6pfVW, create-2 VT9Z7, pick-player K5L3MR, not-found diCxH, switcher RLzeV, admin-login dobi9, admin J1GOP |
| Overlays & Wrapped | Paste success atQs4, Share modal R9VHbw, Wrapped pill-states rMUo5, Wrapped landing MA3za |

Share cards (`Q416F`) and Wrapped '26 stories (`jjOc9`) keep their own handover in `handover/share-cards/`; the game icon change above applies to them too.

## 6. Behaviour notes for code
- Standings: bar length ∝ points, minimum 30–34%, points text right after the bar end, no gap number. Scale so the leader's bar + points reach the right edge of the content column (no side padding, no card behind the standings, place numbers flush with the page margin). Small rows use the same points-per-pixel scale as the big rows above them on phone; on desktop the two small-row columns share one scale. 10 or more players: top five as big rows, the rest as small rows in two columns.
- Place column: Anton 48, left-aligned, 40px wide on desktop, 22px on phone. Small-row points use the text colour (never ink on dark).
- Champion sticker (League Monday recap and Week overview, desktop only): wavy star in pink with only the champion's total inside, a big number (0.38 × sticker size, Anton) over a small "PTS" (0.12 ×). On the Week overview it sits inside the standings area, to the right of the bars.
- Dots on the standings bar = days won this week, Monday to Sunday. Hidden on phone.
- Player hero: name Anton (max 64, auto-fit `floor(boxWidth / (letters × 0.52))`). Bottom-right: a small "this week" label (Spline 700 14) above a row of "2ND" (Anton 84) and "59 PTS" (Anton 32) top-aligned, gap 8. The streak sticker overhangs the hero's bottom-right corner just right of them.
- Games today board: compact, every logger as a coloured initial circle (1st has a lime ring, non-players are a dashed "+N"), quiet games as icons in a "Still quiet" row.
- Numbers on every graph: min and max on the density-curve axis, "avg X" label, counts above distribution columns.
- Muted grey text on a coloured block is never used: use ink at 65%.
- Week-47 headline copy, tie-break rule (days won) and other strings are placeholders from the design data; take real strings from the app.

## 7. Motion
Full spec on the `Spec · Motion` card (tokens `--ease-out`, `--ease-spring`, `--ease-sheet`, `--t-fast` 120, `--t-base` 200, `--t-slow` 320, `--t-data` 600). Summary:
- Standings enter: bars grow from 0 (600ms, 60ms stagger), points count up, dots pop in after.
- Rank change: FLIP slide 400ms, one pulse on the climber.
- Period pill slides 200ms. Cards fade up 12px, 260ms, stagger 40ms.
- Stickers pop in with a spring (320ms). Only the hero streak sticker sways (±2°, 4s).
- Density curve draws in, then fills, then the avg marker drops.
- Sheets 320ms, popovers 160ms.
- `prefers-reduced-motion`: opacity fades of 120ms only.

## 8. Open items
- MapTap max score: the design says 1,000, the app uses 5,000. Pick one and update the "out of" labels.
- Not designed yet: desktop room switcher popover, paste modal with the multi-room footer, "also remove from other rooms" prompt, loading and empty states for the rooms screens.

## 9a. Phone navigation, Wrapped and game actions (added)
- Games is reachable on phone from the dock (fifth tab). Game pages keep the games strip (icon + game name under each icon); Players pages keep the player strip with names.
- Game page hero, desktop: `Play <game>` (ink pill, lime icon and label) and `Share card` (outlined pill) sit in their own row under the status row, bottom-left of the hero. Phone: a full-width `Play <game>` pill plus a round share button under the win ring. Hidden when the game is not tracked in the room (no Play, no status).
- Phone Player hero: round share button (ink, lime icon) at the top right of the hero. Week-46 phone keeps its lime share button in the title row.
- Wrapped on phone: a `Wrapped pill` in `R/Dock · phone` sits in the floating row directly left of the `+`, same height (56px), bottom edges aligned, 8px gap, 3px page-colour ring. Two states, both inside the dock component (toggle with `enabled`):
  - **Live** (1 Nov to 31 Dec): 150px wide pill, hot colour, sparkles icon + Anton "WRAPPED '26" in ink. Tap opens `R2/Wrapped/landing/phone` (two cards: Your Wrapped, The group's Wrapped, each with a play button).
  - **Pre-launch** (before 1 Nov, `R2/League/thu/phone/wrapped-soon`): 176px wide, greyed (`R/surface2` fill, muted text), lock icon, "WRAPPED '26" and a countdown line "opens in 12d 04h" (days and hours until launch; below 24h show hours and minutes). Not tappable.
  - Outside the window (after 31 Dec) neither pill is rendered. There is no Wrapped tab and no banner on phone.

## 9. Page header and week timeline (added)
- Page titles (LEAGUE, FEED, STATISTICS, WEEK 46) use `R/fs-display` (96 desktop / 56 phone), Anton, line-height 0.9. The subline under them uses `R/fs-sentence` (24 / 19), Spline 500, muted, gap 8.
- League on desktop (week states) shows the week timeline right under the title row (not on phone): `R/Week timeline` (`DXelF`) on desktop, `R/Week timeline · phone` (`RHRYA`) on phone. Past days are circles holding the day's winner initial in their colour; today is a lime pill ("THU · 5 of 9 counted · you're 2nd today"); future days are empty outlined circles.

## 10. File index (screens/)
| Folder | Files |
| --- | --- |
| `01-league` | thu-desktop, thu-desktop-light, thu-phone, thu-phone-light, thu-phone-wrapped-soon, mon-recap-desktop, sun-final-desktop, tie-desktop, 14-players-desktop, 14-players-phone, 2-players-desktop, long-names-desktop, empty-desktop, 1-game-desktop, 14-games-desktop |
| `02-week-overview` | week-46-desktop, week-46-desktop-light, week-46-tie-desktop, week-46-phone, week-46-phone-light |
| `03-feed` | today-desktop, today-desktop-light, today-phone, today-phone-light, empty-day-desktop, 40-results-desktop |
| `04-statistics` | week-desktop, week-desktop-light, week-phone, week-phone-light, month-desktop, month-phone, today-desktop, all-time-desktop, month-low-data-desktop |
| `05-games` | maptap-desktop, maptap-desktop-light, maptap-phone, maptap-phone-light, not-tracked-desktop, low-data-desktop |
| `06-players` | alex-desktop, alex-desktop-light, alex-phone, alex-phone-light, long-name-desktop, new-player-desktop |
| `07-rooms` | 1-join, 2-create-step1, 3-create-step2, 4-room-ready, 5-pick-player, 6-not-found, 7-switcher, 8-admin-login, 9-admin (all phone) |
| `08-overlays-and-wrapped` | paste-success-desktop, wrapped-landing-desktop, wrapped-landing-desktop-keyframe-2, wrapped-landing-phone, wrapped-pill-states |
- Game hero status chip ("COUNTS TODAY · 4/5"): not a button, so it is an outlined tag (dashed 1.5px ink outline, ink 13% fill, ink text), never an ink-filled pill. Filled ink pills are reserved for actions such as Play.

## 11. Phone density (added after testing on a device)
- Page title on phone: `R/fs-page-title` (44 phone | 96 desktop), subline `R/fs-page-sub` (15 | 24), gap 8. Phone top bar is 50px high with a 36px avatar. League header block gap 12, padding 4/20/16/20; period switch pills are 32px high.
- Phone standings rows (big): height 52, row gap 6, avatar 36, name Anton 22, subline 10, points Anton 32, place Anton 28 in a 20px column. The bar width is affine in points: `width = 138 + (262 − 138) × points / leaderPoints`, so differences between players stay visible. Small rows use `96 + (262 − 96) × points / leaderPoints`. Pending rows stay at the minimum width (dashed).
- Rule of thumb: the bar minimum is the width of its content (avatar + name + subline), not a percentage of the track, so low scores can still look short.
| `09-share` | modal-league-desktop, modal-player-desktop, modal-game-desktop, sheet-player-phone |

## 12. Share (one button, one menu)
- **One share button everywhere.** Lime fill, 2px ink stroke, ink `share-2` icon. Round 44px with no label on phone; a 40px pill with the label "Share card" on desktop. It lives in the page header (League: next to the title, replacing the old round action row) or in the hero (Player, Game, Week overview). In a page header the button is vertically centred on the Anton title line (not on the subline), top-aligned in the title row. No other colours or icons for share.
- **One menu.** Tapping it opens the same share menu (modal on desktop, bottom sheet on phone), pre-set from where you came from:
  - League page → card type League, week = the current or last finished week.
  - Player page → card type Player, that player, period = the page's period.
  - Game page → card type Game, that game, week.
  - The user can always switch card type (Player / Game / League), subject, period and date.
- **Controls, in order:** CARD (Player | Game | League) → subject (PLAYER chips with colour dot, or GAME chips with icon; League has none and shows a one-line note) → PERIOD (Player: Today · This week · Month · All time; Game: This week · Month; League: This week) → date chips that depend on the period (Today: days · Week: weeks · Month: months · All time: none). Then Download (outlined) and Share (lime).
- **Preview** is the real card from `share-cards/` (Player today / week / month-all, League final, Game card), 540 × 675 on desktop and a 132 × 165 thumbnail on phone. Cards only show what is true for the chosen period (see SHARE-CARDS-HANDOVER.md): month and all time never show a league place.
- Selected chips and segments use lime with ink text; unselected use `R/surface2`.
- Phone Player and Game pages keep their graphs: the game-by-game cards show the density curve (MapTap, Krillion) or distribution bars (Wordle, Connections), same as desktop.

## 13. Consistency rules (one value per thing)
- **Standings row:** the same component and the same numbers on every screen of a device. Phone: row 52, row gap 6, avatar 36, name Anton 22, subline 10, points Anton 32, place Anton 28 in a 20px column, bar padding 0/12/0/6, gap 8, bar width `138 + 124 × points / leaderPoints` (pending rows stay at 138). Desktop: row 84 (League and Week overview alike); the seven day dots are filled by wins/days won on both.
- **Segmented controls (period / scope):** container padding 4, gap 4, pills 32 high on phone and 38 high on desktop, on every screen (League, Statistics, Player, share menu, room switcher).
- **Cards on phone:** padding 18, radius 20; hero blocks radius 20/32/20/20 (the Wrapped landing cards included). Page body padding 8/20/24/20, gap 16 on every phone page, League included.
- **Page title:** `R/fs-page-title` and subline `R/fs-page-sub` on every page. Share button: one style (section 12).
- **Phone top rhythm:** every phone page starts with the same stack: top bar 50 → 8 → [strip or title block] → 16 → first control or content block, then 16 between blocks. No page has an extra back row (Week-46 relies on the system back gesture) and a content block that follows the title has no extra top padding (the Week-46 standings have padding 0). The Wrapped landing uses the same title and subline variables as every other page.

## 14. Wrapped landing page
- Title: a small letter-spaced "PUZZLEAGUE" (Anton 28 desktop / 16 phone) over a big "WRAPPED '26" (Anton 120 desktop / `R/fs-page-title` phone), subline "1 Nov – 31 Dec · your year in puzzles", all in the text colour and centred on both desktop and phone. Fits on phone because the two words sit on separate lines.
- Two compact deck cards (Your Wrapped in hot, The group's Wrapped in violet), 2px ink outline, 520 wide and equal height on desktop (both as tall as the taller one): label, title (Anton 48 desktop / 36 phone), one line of copy, Play button. No story previews, so nothing is spoiled. Count stickers sit on the outer top-right corner.
- Background: dark page with soft colour glows from the four corners (hot top-left, violet top-right, lime bottom-left, sky bottom-right), a 4 × 4 mesh gradient whose inner points stay `#121212`.
- Animation: the corner colours rotate one corner over 14s, ease in-out, infinite alternate (`wrapped-landing-desktop` → `…-keyframe-2`). Pause when hidden; `prefers-reduced-motion` shows keyframe 1 only. CSS fallback: four corner `radial-gradient`s with animated colour stops.

## 15. New games
Chainle, Geocrumble, PaintSwirl and Langle: icons, feed result cards, parser formats, scoring and `/test` cases are in `NEW-GAMES-SPEC.md`. Design: `Screens · New games`; PNG: `screens/10-new-games/new-games.png`.
