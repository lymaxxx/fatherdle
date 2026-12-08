# Puzzleague v2 (`src/r2`)

The redesign lives at the route `/test` and is isolated from the v1 app at `/`. Same rooms, same APIs, different UI.
Visual source of truth: `design/redesign-v2/REDESIGN-V2-HANDOVER.md` and `design/fatherdle.pen` (page "4. Redesign v2").

## Layout

| Path | What |
| --- | --- |
| `src/app/test/**` | Routes. `layout.tsx` = `ThemeRoot` (`<div data-r2 data-mode>`) > `R2RoomShell` (room gating) > `R2Frame` (header, phone bar, dock, paste, switcher). `/test/kit` previews every primitive in dark and light. |
| `src/r2/tokens.css` | CSS variables under `[data-r2]` (dark/light via `data-mode`, desktop/phone via a 768px media query, motion tokens). Imported by the test layout only. |
| `src/r2/motion.css` | Keyframes and classes: `r2-grow-x/y/w`, `r2-fade-up`, `r2-sticker-pop`, `r2-sticker-sway`, `r2-dot-pop`, `r2-draw`, `r2-ring-mask`, `r2-tile`. Under `prefers-reduced-motion` everything becomes a 120ms opacity fade. |
| `src/r2/tokens.ts` | The same values as TS constants, per-game icon colours, player palette, Wrapped dates. |
| `src/r2/ui/` | Primitives (one file each). |
| `src/r2/blocks/<page>/` | Page sections (later steps). |
| `src/r2/pages/` | One component per screen (later steps). `Placeholder.tsx` stands in for now. |
| `src/r2/hooks/` | `useLeague`, `useTheme`/`ThemeRoot`, `useCountUp`, `useShellData`. |
| `src/lib/analytics/r2/<page>.ts` | Server analytics. `buildR2(ctx)` in `index.ts` fills the `r2` object of `/api/league?v=2` (v1 responses have no `r2` key). |

## Conventions

- Use tokens only: `var(--r2-*)` in styles, or the `r2-*` Tailwind colours / `font-r2-display` / `font-r2-body`.
  No hardcoded hex except data colours (player colours, game icons, charts).
  Tailwind opacity modifiers don't work on var colours: use `color-mix` or an inline rgba (`--r2-ink-muted`).
- Anton (`r2-display`) only for titles, big numbers, dates, stickers and game-icon letters. Spline Sans for names, labels and body text.
- Muted text on a colour block is never grey: ink at 65% (`--r2-ink-muted`). Small standings points use the text colour.
- Every shape encodes data: circle = player, pill = game or standing, rounded square = day or game icon, dot = unit, ring = share, wavy badge = verdict/streak, burst = record.
- Stickers overhang a corner with a background-colour stroke; about one per screen; no champion sticker on phone.
- One oversized corner radius (40) per screen, only on a hero block (`Card oversized`).
- Responsive: sizes flip at 768px through the CSS vars (`--r2-fs-display`, `--r2-margin` ...). Use `max-md:` / `md:` Tailwind variants for show/hide, but never together with an inline `display`.
- Fetch through `useLeague` (one request per view, cached per room + params, refetch on room change). Call `invalidateLeague()` after writes.
- Add server-only blocks in `src/lib/analytics/r2/<page>.ts` and wire them into `buildR2`.

## Primitives (`src/r2/ui`)

| Component | Props (main) |
| --- | --- |
| `Logo` | `small?`, `height?` (inline SVG, `currentColor`) |
| `Header` | `roomName, active, firstGame, meId, meInitial, meColor, wrapped?, onRoomClick, onPaste` (desktop) |
| `PhoneBar` | `roomName, meInitial, meColor, onRoomClick` |
| `Dock` | `active, firstGame, meId, onPaste` (5 tabs + paste FAB) |
| `WrappedPill` | `state: locked \| open \| seen \| active`, `countdown?`; visibility from `src/r2/wrapped.ts` (teaser Dec 24, open Dec 31 - Jan 31, `?wrapped=1` forces open, `?wrapped=locked` forces the teaser) |
| `AvatarMenu` | `initial, color, name?` (theme switch, admin link) |
| `PageHeader` | `title, subline?, right?` (Anton 96/56, lh .9) |
| `SectionHeading` | `children, sentence?, right?, color?` (Anton 32/26 caps) |
| `PeriodSelector` | `options, value, onChange` (sliding lime pill, 200ms) |
| `GameIcon` | `slug, size` (radius 14/48, 4 edge gradients over the base) |
| `PlayerCircle` | `initials, color, size (px or CSS length), ring: none \| lime \| ink, more?` |
| `Chip` / `StatusChip` | `tone: neutral \| ink \| lime \| outline \| on-colour`, `display?`, `size?` / `counts` |
| `Pill` | `active, href?, onClick?` |
| `Sticker` / `PointsSticker` | `size, color, stroke, shape: wavy \| burst, rotate, corner, overhang, sway` / `points, size` |
| `WeekTimeline` | `days: {dow,state,winners[]}[], todayText, todayShort?` (44px circles desktop / 30 phone) |
| `PlaceColumns` | `columns: {label,place,live?}[], width?, maxHeight?` (finish by period; reused by the player page) |
| `StandingsBar` | `place, name, color, points, subline?, days?, size: big \| small, state: default \| you \| pending, scale, onPaper?, index?` |
| `CapsuleRun` | `days: (boolean \| null)[], color, labels?` |
| `PlaceStrip` | `rows: {id,label,places[]}[], columns?, cell?` |
| `Ring` | `segments: {value,color}[], size, thickness, children` |
| `DensityCurve` | `mean, sd` (0-1), `avgLabel?, minLabel?, maxLabel?` |
| `DistributionColumns` | `bins: {label,count,highlight?}[]` |
| `HBar` | `label?, value, max, valueLabel?, color, track` |
| `Card` | `color?, oversized?, padding` |
| `Skeleton` / `StandingsSkeleton`, `EmptyState`, `ErrorState` | loading, empty, error |

`StandingsBar.digits` is the digit count of the largest points in the list (shared by rows on one scale) so the points column has a fixed width and bars stay exactly proportional.
`StandingsBar.scale` is the fraction of the row one point is worth (`1 / leaderPoints`): the leader's bar plus points reach the right edge of the column.
Rows sharing a scale share the prop. Day dots show on desktop big rows only.

## Notes

- `R2RoomShell` is a twin of `src/components/RoomShell.tsx` (same storage keys, events and APIs) that renders `children`, so v1 stays untouched.
- Overlays and room flows live in `src/r2/overlays/` (step 7): `Modal` (centred card on desktop, bottom sheet on phone; focus trap, Esc, backdrop, scroll lock; `useDialogBehavior` is reusable), `PasteModal`, `ShareModal`, `RoomSwitcher` (sheet on phone, popover hanging from the header room chip on desktop), `RoomGate` (`R2RoomGate` join/create/ready, `R2RoomNotFound`, `R2PickPlayer`). Admin is `src/r2/pages/Admin.tsx` (`/test/admin`). Button/field classes `r2-btn`, `r2-field`, `r2-label` are in tokens.css.
- The logic is shared with v1 through hooks in `src/lib/client`: `usePasteResult` + `paste.ts`, `useShareCard` (+ `cardQuery`, `exportCard`), `useRoomGate` + `gate.ts`, `useAdmin` + `admin.ts`. Change behaviour there, not in the two skins. Tests: `src/lib/__tests__/client-flows.test.ts`.
- Pick-player (`rooms.pendingPick`, or the admin removed your player) is drawn by `R2Frame`.

- League (`/test`) and Week overview (`/test/league/2026-W46`) read `r2.league` / `r2.week` from `/api/league?v=2&me=<playerId>[&week=<id>]`. Week ids are ISO and year-safe (`src/lib/analytics/r2/weekid.ts`; Monday dates also accepted).
- `useLeague` is an external store: `invalidateLeague()` marks entries stale and mounted hooks refetch. The shell reads `useRoomSnapshot()` so it never double-fetches.
- `max-md:hidden` / `md:hidden` win over inline `display` (global `!important` rule in tokens.css).

### Feed (`/test/feed`)

- `view=feed` is a lean view: the route returns only `{ r2: { feed }, todayDate, room, players }` (the shell reads `players`, `room.name/activeGames`, `todayDate`). Later views (stats, game, player) should do the same instead of building the whole v1 payload.
- Result graphics (`src/r2/ui/result`) come from `resultModuleFor` (`src/lib/analytics/cards.ts`); extra fields (`rows`, `estimatedRounds`, `rawYearsOff`, `flags`, `grid`, `results`) are additive so the share cards are unchanged. Games with no usable data draw no graphic (never the game name). Open-ended games use `ScoreBar` against the day's best.
- Panel colours live in `src/lib/analytics/r2/colors.ts` (`panelColorOf`), shared by later steps.
- Popovers inside animated cards: the card lifts itself (`position: relative; z-index: 50`) while its menu is open, and the menu opens upwards when it would run off the viewport.
- Between 768 and 1179px the right column (mini standings, paste nudge) is hidden; the leader card above the results carries the summary.
- Intentionally dropped from v1: the admin override and "reassign result". Players can delete their own results (here, or here and in their other rooms).
