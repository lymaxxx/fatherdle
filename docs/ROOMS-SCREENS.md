# Rooms: screens, states and controls (as built, Dec 2026)
This is a reference for redesigning these screens in Pencil. The code is in `src/components/{RoomShell,RoomGate,RoomSwitcher,PasteResultModal,AdminPanel}.tsx` and `src/lib/client/rooms.ts`. Keep the behaviour; restyle freely.

## Concepts
- **Room:** a separate league with its own players, games and admin. It has a 4-character code from `ABCDEFGHJKMNPQRSTUVWXYZ23456789` (no 0/O/1/I/L), entered case-insensitively.
- **Membership (stored on the device):** room name, code and *your* player in that room. Up to 10 rooms per device. One room is active at a time.
- **Paste once:** a pasted result is saved to every room you're in that tracks that game.
- **Room admin:** each room has a 6-digit PIN. The original league is the "legacy room", and the old admin password works there too.

## 1. Join screen (no active room)
- Wordmark, plus the heading "Join your league".
- **Code input:** 4 separate boxes, which auto-uppercase. Pasting a full code fills all 4. Look-alike invalid characters are ignored.
- **Primary button:** `Join`, disabled until all 4 boxes are filled.
- **Errors under the boxes:**
  - "No room with that code"
  - "Too many tries, wait a few minutes" (rate limited)
  - Network error
- **Recent rooms:** chips (room name plus code) for one-tap rejoin, shown only if you've been in rooms before.
- **Secondary button:** `Create a room`.
- **Deep link:** `/?room=K7QX` pre-fills the code and joins automatically. The parameter is then removed from the URL.
- **Legacy fallback** (an old user whose auto-join failed): the message "Your league is now a room — ask your admin for the code".

## 2. Create a room: 3-step wizard
- **Step 1, Name and players:**
  - "Room name" field.
  - A list of player-name rows (2–12): each has a name field, an automatic colour dot and a remove ✕.
  - `+ Add player`, then `Next`.
  - Validation: names must be unique, 1–40 characters each.
- **Step 2, Games:** a checklist of every game (icon, name, one-line description), all ticked by default. `Back` / `Create room`.
- **Step 3, Room ready:**
  - The code shown huge, with `Copy`.
  - The invite link (`…/?room=CODE`), with `Copy link`.
  - The **admin PIN** in a highlighted box, with "Save this — it's the only way to manage the room".
  - `Pick your player` (primary).

## 3. Pick your player (after joining or creating)
- A list or grid of the room's players: avatar circle, name, colour. Tapping one picks it, and it's remembered for this room.

## 4. Room couldn't be found
- A prompt: "Couldn't find room K7QX", with `Retry` and `Remove`. A room is never removed automatically.

## 5. Room chip and switcher
- **Header:**
  - Desktop: a room chip next to the wordmark (room name).
  - Phone: the wordmark text is hidden and the room lives in the avatar menu as "Room: Work crew ›".
- **Switcher sheet** (bottom sheet on phone, popover on desktop):
  - A list of your rooms: room name, code, your player name. The active room is highlighted with a check.
  - Tapping a room switches to it, and all data reloads.
  - Actions:
    - `Copy invite link`
    - `Join another room` (opens the join screen)
    - `Create a room`
    - `Leave this room` (asks to confirm; if no rooms are left, the join screen appears)
  - Planned but not built: "today: 3/9 posted" per room.

## 6. Paste result modal (paste once)
- The existing modal: paste area (5 rows on phone), parsed preview list, player selector.
- **Footer line** (only when you're in more than one room and posting as your own player): "Also saving to: Work crew ✓ · Family ✓". Each room toggles on or off.
- **Preview flags** per result: "not tracked in Work crew".
- **Primary button:** `Submit` / `Submit to 3 rooms`.
- **Result summary toast:** "Saved to Dads and Work crew · Flagle skipped in Work crew (not tracked)". Duplicates are listed as "already posted".
- When posting for another player, the result goes to the active room only, and the footer line is hidden.

## 7. Delete everywhere
- Deleting your own result, when it's also in other rooms, asks: "Also remove from 2 other rooms?" with `This room only` / `Everywhere`.

## 8. Admin panel (per room)
- **Login:** "Room PIN" field (6 digits). The legacy room shows the note "or the admin password". Wrong-PIN error, plus rate limiting.
- **Room section:**
  - Rename the room (field + `Save`).
  - The code, plus `Copy invite link`.
  - `Reset PIN` asks to confirm. The new PIN is shown once in a highlighted box. In the legacy room the confirm also warns that the old admin password will stop working there.
  - `Resync legacy` (legacy room only): adds anything missing from the old storage. Shows "Added 3 results, 0 players".
- **Games section:** one row per game with its icon, name and a switch.
  - Turning a game off asks to confirm: "Stops counting from tomorrow. Past results stay."
  - A game that's off shows "Off since 4 Dec".
- **Players section** (existing): add, rename, colour, merge and remove players, plus chat import.
- Each room has its own admin login on a device.

## 9. Game page in a room that doesn't track the game
- A banner: "This room doesn't track Flagle". If there are past results: "Not tracked any more · past results stay". Play, today and status chips are hidden.

## States to design for every screen above
Loading, error (with retry), empty (a new room with no results), long room names (up to 40 characters), long player names, phone 390 wide and desktop 1440 wide.

