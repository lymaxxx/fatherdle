# Puzzleague update handover · 14 Dec 2026
## New games · Wrapped stories and pages · Share cards with logo

This package covers what changed since the main redesign handover. For the site redesign as a whole, see `05-components/REDESIGN-V2-HANDOVER-full.md`. The source of truth is `00-design-file/fatherdle.pen`.

| Folder | Contents | Where it is in the .pen |
| --- | --- | --- |
| `01-new-games/` | `NEW-GAMES-SPEC.md` (parsers, scoring, `/test` cases, cards, Wrapped hooks) and PNGs of the feed cards, icons, result modules and Game card special slots | `4. Redesign v2` → `Screens · New games`; `1d. Share card component sheet` → sections 3 and 4, rows "new games" |
| `02-wrapped-stories/` | Every Wrapped '26 story at 1080 × 1920: `personal/` (18 + 04a/b), `group/` (9), `edge-cases/` (long names, big numbers, long game names), `new-games/` (Geocrumble Crumb count, Moments of genius with new games) | `1c. Wrapped '26 stories` |
| `03-wrapped-pages/` | Wrapped landing page (desktop, animation keyframe 2, phone), the phone dock with the Wrapped pill (live and pre-launch) | `4. Redesign v2` → `Screens · Overlays & Wrapped`, `Screens · League phone` |
| `04-share-cards/` | The 5 share cards plus long-name tests at 1080 × 1350, now with the Puzzleague logo, and `SHARE-CARDS-HANDOVER.md` | `1. Stats Overhaul` → `Share cards` |
| `05-components/` | Share-card component sheet (incl. new result modules and special slots), site component sheet `R2/Components`, game icon sheet | `1d. …`, `R2/Components`, `Component · Game icon` |
| `06-logo/` | Logo SVGs: site header (30px), small (22px), share card (18px at 1/2 scale) | `R2/Logo · Puzzleague` (`UwnDd`, `F6OT5`, `IAfjn`) |

---

## 1. Four new games: Chainle, Geocrumble, PaintSwirl, Langle
Build order: parsers and `/test` first, then the feed card, the share-card result module, the Game card special slot, and finally the Wrapped hooks. All of it is in `01-new-games/NEW-GAMES-SPEC.md`. In short:
- **Chainle:** `Chainle #116 · 3,875 🔗 Beat 86% of players 🟨🟨🟨🟧🟩`. Score out of rounds × 1,000; higher is better. The card shows five coloured chain links.
- **Geocrumble:** `Geocrumble · Dec 12, 2026 🧩…✅ … 2,450 / 3,000`. The date is the puzzle key; each round = pieces revealed + solved mark. Higher score is better, fewer pieces breaks ties. The card shows pieces per round. It gets the most Wrapped presence: a **Game card special slot "Pieces needed · fewer is better"** (a race per round) and an **optional Wrapped story "Crumb count"** (shown from 10 Geocrumble days).
- **PaintSwirl:** `PaintSwirl #17 — 249/300 · Top 35% 🟩 87 🟩 83 🟩 79`. Three tries out of 100. The card shows three bars.
- **Langle:** several `Langle #1250 level N: g/6, acc%` blocks in **one paste = one result**. Ranking: highest level, then fewest guesses on it (X = 7), then accuracy. The card shows the hardest level as a big grid, easier levels stacked small, and "L3 · 95.2%" on the right.
- **Icons:** Chainle grey + gold, Geocrumble yellow + brown, PaintSwirl violet + pink, Langle dark blue + light blue (light letters). Same edge-glow recipe as the other games (see the icon spec on `R2/Components`).
- **Open:** the meaning of Chainle's square colours and the exact maximum are not documented by the game. They're treated as ordinal tiers (🟩 best) and 1,000 per round.

## 2. Wrapped stories (`02-wrapped-stories/`)
All stories are re-exported after the layout pass. The rules are in `04-share-cards/SHARE-CARDS-HANDOVER.md` → "Wrapped stories: layout and fitting rules". In short:
- **One content column:** 20px margin at 1/3 scale (60px at 1080) for the progress bar, header, text, blocks and Share bar. Only `BG · …` shapes bleed.
- **Header:** "PUZZLEAGUE WRAPPED '26" on the left; the player name on the right in a 160px box, truncated with an ellipsis.
- **Hero text auto-fits the column:**
  - Names break only at a space or hyphen, two lines max.
  - A hero game name may hyphen-break over three lines.
  - Rivalry names share one size with VS centred between them.
  - Pills overlap the name above by 12px.
  - List names are single-line with an ellipsis.
- **Save button:** a solid paper circle with an ink outline.
- **Edge cases:** shown in `edge-cases/`. Build them as test fixtures.
- **New-game hooks** (aces, PB wall, personas, the Crumb count story) are in `NEW-GAMES-SPEC.md` → "Wrapped hooks".

## 3. Wrapped pages (`03-wrapped-pages/`)
- **Landing:** small letter-spaced "PUZZLEAGUE" over a big "WRAPPED '26", centred, with the subline "1 Nov – 31 Dec · your year in puzzles". There are two equal-height deck cards (Your Wrapped in hot, The group's Wrapped in violet) with a 2px ink outline, a count sticker on the outer top-right corner, and a Play button. No story previews.
- **Background:** dark page with soft corner glows (hot top-left, violet top-right, lime bottom-left, sky bottom-right). It animates by rotating the corner colours, 14s ease in-out, alternate, from `wrapped-landing-desktop` to `…-keyframe-2`. With reduced motion, show keyframe 1 only.
- **Phone entry:** there's no Wrapped tab. A pill in the phone dock row sits left of the `+`, the same 56px height:
  - **Live (1 Nov–31 Dec):** red-orange pill, sparkles icon + "WRAPPED '26". It opens the landing page.
  - **Pre-launch:** greyed pill with a lock icon, "WRAPPED '26" and "opens in 12d 04h" (hours and minutes in the last day). Not tappable.
  - **After 31 Dec:** hidden. It's also hidden on the landing page itself.
- **Desktop entry:** the Wrapped pill in the header (unchanged).

## 4. Share cards with logo (`04-share-cards/`)
- **Logo:** the top-left "PUZZLEAGUE" text is now the logo (`R2/Logo · Puzzleague · card`), 54px high at 1080 wide, at x 84 / y 81 (1/2-scale design: 18px at 28 / 27), aligned with the right-hand header. It's ink on light cards and the muted colour on the dark Player · Week card. SVG: `06-logo/puzzleague-logo-share-card.svg`.
- **Game icons:** icons on all cards use the edge-glow mesh and Anton letters (see `05-components/game-icons.png`).
- **Share menu:** one menu everywhere (see the full handover, section 12). Its card previews use these cards.

## 5. Components (`05-components/`)
- **Share-card component sheet:** foundations, parts, result modules (now including Chainle, Geocrumble, PaintSwirl, Langle), Game card special slots (now including the four new ones), responsiveness rules and card anatomy.
- **`R2/Components`:** header, standings bar, game tile, league card, result card, logos, plus the spec cards for the game icon, standings bar, motion and density curve.
- **Game icons:** the full set of 19 including the four new games.
