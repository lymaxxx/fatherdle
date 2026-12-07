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
- Phone `R/Dock · phone` is still the earlier component and has not been restyled.

## 9. Page header and week timeline (added)
- Page titles (LEAGUE, FEED, STATISTICS, WEEK 46) use `R/fs-display` (96 desktop / 56 phone), Anton, line-height 0.9. The subline under them uses `R/fs-sentence` (24 / 19), Spline 500, muted, gap 8.
- League (week states) shows the week timeline right under the title row: `R/Week timeline` (`DXelF`) on desktop, `R/Week timeline · phone` (`RHRYA`) on phone. Past days are circles holding the day's winner initial in their colour; today is a lime pill ("THU · 5 of 9 counted · you're 2nd today"); future days are empty outlined circles.

## 10. File index (screens/)
| Folder | Files |
| --- | --- |
| `01-league` | thu-desktop, thu-desktop-light, thu-phone, thu-phone-light, mon-recap-desktop, sun-final-desktop, tie-desktop, 14-players-desktop, 14-players-phone, 2-players-desktop, long-names-desktop, empty-desktop, 1-game-desktop, 14-games-desktop |
| `02-week-overview` | week-46-desktop, week-46-desktop-light, week-46-tie-desktop, week-46-phone, week-46-phone-light |
| `03-feed` | today-desktop, today-desktop-light, today-phone, today-phone-light, empty-day-desktop, 40-results-desktop |
| `04-statistics` | week-desktop, week-desktop-light, week-phone, week-phone-light, month-desktop, month-phone, today-desktop, all-time-desktop, month-low-data-desktop |
| `05-games` | maptap-desktop, maptap-desktop-light, maptap-phone, maptap-phone-light, not-tracked-desktop, low-data-desktop |
| `06-players` | alex-desktop, alex-desktop-light, alex-phone, alex-phone-light, long-name-desktop, new-player-desktop |
| `07-rooms` | 1-join, 2-create-step1, 3-create-step2, 4-room-ready, 5-pick-player, 6-not-found, 7-switcher, 8-admin-login, 9-admin (all phone) |
| `08-overlays-and-wrapped` | paste-success-desktop, share-modal-desktop, wrapped-landing-desktop, wrapped-pill-states |
