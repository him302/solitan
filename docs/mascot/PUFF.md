# Puff — the Soliton mascot

Puff is a round, fluffy leaf-green puffball with soft rounded ears, a wide mint
face patch, big glossy eyes (white with a deep-green iris and two highlights), rosy cheeks,
mitten hands and stubby feet.

The style follows the sticker-sheet reference the founder supplied (blush, gold sparkles and
pink hearts); the colours were moved from purple to green to match the app's green-on-white
theme. Puff is drawn from Soliton's own
geometry; it is not a trace or copy of that artwork, and it borrows no Duolingo assets or
branding. Lessons taken from Duolingo's Duo are behavioural only: one consistent voice,
simple animatable shapes, micro-interactions as brand communication. Puff never uses
guilt, shame or threats; see §4.

Open [`puff-design-sheet.html`](puff-design-sheet.html) in a browser for the full sheet:
palette, turnaround, poses, expressions, states, line art, illustrations, icons and small sizes.

## 1. Identity

|             |                                                                             |
| ----------- | --------------------------------------------------------------------------- |
| Name        | Puff                                                                        |
| Personality | Friendly, curious, calm, helpful, playful, supportive, expressive           |
| Voice       | Short, warm, plain. Puff tells people what is really happening, never more. |
| Role        | A companion that explains state. It is not decoration.                      |

## 2. Visual rules

**Palette** (`PUFF_PALETTE` in `@soliton/mascot`):

| Token   | Hex       | Used for                           |
| ------- | --------- | ---------------------------------- |
| light   | `#E2F5E8` | Face patch, inner ears, fur sheen  |
| primary | `#5DBB7E` | Fur (the colour people remember)   |
| royal   | `#2F7A4F` | Feet, accents, prop details        |
| navy    | `#173B27` | Outline, iris, mouth (deep forest) |
| blush   | `#F7A3C9` | Cheeks                             |
| gold    | `#F6C443` | Sparkles, confetti (sparingly)     |
| pink    | `#EF4F98` | Hearts, tongue                     |

**Proportions** (viewBox 200 × 200; the source of truth is `packages/mascot/src/art/compose.ts`):

- Body: scalloped ellipse of 68 × 62 with 18 fur bumps, centred at (100, 114).
- Ears: two soft rounded ears with mint inners. With the scalloped fur they make the silhouette.
- Face patch: ellipse of 48 × 38 at (100, 118). Eyes sit at y = 108, 40 apart.
- Eyes: white sclera of 15 × 17.5 with a deep-green iris (80%) that carries the gaze, plus
  a large highlight top-right and a small one bottom-left.
- Deep-green outline of 3.5 on the body, ears, hands and feet.

**Always**: use the exact palette, and keep the ears, the outline, the white eyes with both highlights and the blush.
**Never**: stretch, recolour, add other characters' features (ears, beak, tail), or place
Puff on busy photos. Show only one Puff per screen.

**Small sizes**: below 56 px the renderers drop the state prop automatically
(`hideProp`). The silhouette holds down to 16 px (see the icon row on the sheet).

**3D**: the brief asked for a premium 3D look. In the apps Puff is flat vector art on
purpose: it is tiny (about 2 KB per scene), sharp at any size and animatable without a 3D
engine. A rendered 3D Puff for marketing is listed under missing assets (§8).

## 3. Architecture

```
packages/mascot/                    platform-neutral, no React
  src/art/compose.ts                Puff geometry as data: poses, expressions, props, turnaround
  src/art/palette.ts                palette + variants (color | line | mono)
  src/art/svg.ts                    scene → SVG string (asset export, tests)
  src/states.ts                     16 canonical states + legacy aliases → pose/expression/prop/motion
  src/machine.ts                    Puff's state machine (pure, clock-injected; see §3a)
  src/messages.ts                   what Puff says, per audience and event (with its trigger)
  src/messages.hi.ts                the same lines in Hindi (§6)
  src/policy.ts                     anti-nag message policy (pure, clock-injected)
  scripts/generate-assets.mjs       writes assets/puff/** and docs/mascot/puff-design-sheet.html
  assets/puff/                      generated SVGs (see §7)
packages/ui/src/mascot/             React Native renderer
  PuffArt.tsx                       scene → react-native-svg (optional load, safe fallback)
  Mascot.tsx                        <PuffMascot>, <PuffMessage>, legacy <Mascot>
  usePuffMessage.ts                 policy-backed message hook (session memory, localised)
  usePuffMachine.ts                 runs the state machine for a screen (one settle timer)
  PuffSettings.tsx                  enabled / quiet / locale for the whole app
apps/admin-web/app/components/ui/Puff.tsx   DOM SVG renderer + CSS motion
```

Every platform renders the same scene data, so Puff cannot drift between the apps.

```tsx
<PuffMascot state="waiting" size="large" message="Relax! Your turn is getting closer." />
```

### States

`welcome, idle, happy, excited, thinking, searching, waiting, alert, sad, confused,
sleeping, celebrating, error, offline, pointing, helping`

The older journey names (`greeting`, `queue_moving`, `leave_now`, `completed`,
`celebration` …) still work. Each one is an alias for a canonical state.

### Motion

The motions are `breathe, bounce, wave, look, celebrate, think, point, sleep, sway`, plus blinking.

- **Web**: CSS keyframes per part. The arm waves, the gaze looks around, props float and the
  sleep Zzz drift. Only transforms are animated.
- **React Native**: the core `Animated` API drives the whole figure (scale, translate or
  rotate) with `useNativeDriver: true`. Blinking swaps to the closed-eye frame for 140 ms
  every 4.2 s.
- **Reduced motion and quiet mode**: the still frame, with no blinking.
- **No blocking**: the figure has `pointerEvents="none"` on mobile and the SVG is
  decorative or `role="img"` on the web.

### 3a. State machine

`puffTransition(machine, event, now)` is pure and deterministic. Puff shows one of three
layers, highest first:

1. **Connection**: `offline` or `error`. It supersedes everything, so a failed request
   never shows a happy Puff. Server updates keep being tracked underneath, and Puff shows the
   latest one when the connection returns (with a short "back online").
2. **Reaction**: a short one-off that expires on its own (2.5 to 4 s) and settles back to the
   situation. A lower-priority reaction never interrupts a higher one. Priority, low to high:
   moved up, new customer, staff assigned, joined / booked, back online, your turn.
3. **Situation**: where the user is (waiting, next, being served, empty queue, closed).

| Event                    | Comes from                                       | Puff                                                                                         |
| ------------------------ | ------------------------------------------------ | -------------------------------------------------------------------------------------------- |
| `APP_OPENED`             | Home screen                                      | `welcome`                                                                                    |
| `SEARCH_STARTED/RESULTS` | Discovery request / response                     | `searching`, then `idle` or `confused`                                                       |
| `QUEUE_JOINED`           | Join request succeeded (`?joined=1` hand-off)    | celebrate, then `waiting`                                                                    |
| `QUEUE_UPDATE`           | Queue entry from HTTP poll or realtime push      | waiting / moved up (real drop only, 10 s cooldown) / next / your turn / helping / done / sad |
| `APPOINTMENT_BOOKED`     | Booking request succeeded (`?booked=1` hand-off) | celebrate once                                                                               |
| `APPOINTMENT_UPDATE`     | Appointment from HTTP or realtime push           | waiting / helping / done / cancelled                                                         |
| `OWNER_NEW_ENTRY`        | `queue.entry.joined` push on the salon room      | excited, then back                                                                           |
| `STAFF_TASK_ASSIGNED`    | the same push, when the customer asked for you   | pointing, then back                                                                          |
| `OWNER_QUEUE_EMPTY/BUSY` | Salon queue snapshot                             | `sleeping` / `idle`                                                                          |
| `OWNER_SALON_CLOSED`     | Salon queue snapshot                             | `sleeping`                                                                                   |
| `CONNECTION_LOST`        | A request failed with no network                 | `offline`                                                                                    |
| `REQUEST_FAILED`         | A request failed for another reason              | `error`                                                                                      |
| `CONNECTION_RESTORED`    | The next request succeeded                       | clears the connection layer                                                                  |

Every transition is unit-tested in `machine.spec.ts`.

### 3b. Live server events

The API pushes over Socket.IO (`realtime:event`). Puff only reacts to these, never to a guess:

- Queue entry room: every status change for the customer's entry (already existed).
- Appointment room (`entry:<appointmentId>`): created, on the way, checked in,
  **started** (new), completed, no-show, cancelled. Customers may now join the room for
  their own appointment; before, the room check only knew queue entries.
- Salon room: `queue.entry.joined` now carries `preferredStaffUserId`, so the requested
  staff member's phone can say "a customer has been assigned to you". Only salon members can
  join this room.

### 3c. Switching Puff off

- **Build flag (`ENABLE_MASCOT`)**: set `EXPO_PUBLIC_ENABLE_MASCOT=false` (mobile) or
  `NEXT_PUBLIC_ENABLE_MASCOT=false` (admin) to ship without Puff. Screens keep their own
  text; the admin brand mark falls back to a letter.
- **User controls (mobile Settings)**: "Show Puff" hides Puff completely. "Quiet Puff" keeps
  Puff still and silent except for essential lines (offline, errors, your turn).

## 4. Truthfulness and interaction rules

1. Events are emitted only from real data. The trigger for each event is written next to it
   in `messages.ts`.
2. "Moving up" fires only when the server-reported position actually drops, at most once
   every 10 seconds (`machine.ts`, unit-tested).
3. Confirmation and completion lines fire only on server status. There is no payment
   event at all.
4. Anti-nag policy (`policy.ts`):
   - The same line is not repeated within 5 minutes.
   - Different lines are spaced at least 20 seconds apart.
   - A line the user dismissed stays dismissed for the session.
5. Essential lines (your turn, errors, offline) always show and have no dismiss button.
6. Non-essential lines have a 44 × 44 dismiss button, labelled "Dismiss Puff's message".

## 5. Where Puff appears

| Surface     | Where                                                           | State / line                                                                                          |
| ----------- | --------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Customer    | Home header                                                     | `welcome` + "Hey! I'm Puff…" (once per session, dismissible)                                          |
| Customer    | Discovery loading / empty / error / offline                     | `searching` / `confused` / `error` / `offline` + their lines                                          |
| Customer    | Live queue screen                                               | Driven by the server entry: joined, waiting, moving up, almost your turn, your turn (essential), done |
| Customer    | Appointment detail (live)                                       | booked, waiting, service started, done, cancelled                                                     |
| Owner/staff | Dashboard                                                       | Time-aware greeting, or `sleeping` + "closed for now" when hours say closed                           |
| Owner/staff | Queue (live)                                                    | new customer, assigned to you, `sleeping` when empty or closed                                        |
| Shared RN   | `EmptyState` / `ErrorState`                                     | `searching` / `error`                                                                                 |
| Admin       | Login, dashboard hero, brand mark                               | `welcome`, `idle`                                                                                     |
| Admin       | Empty directory, no pending approvals, empty reviews/complaints | `searching` / `happy`                                                                                 |
| Admin       | Session loading                                                 | `waiting`                                                                                             |
| Admin       | Page-level errors                                               | `error`                                                                                               |
| Admin       | Success toasts (approve salon, moderation)                      | small `happy`                                                                                         |

The admin uses Puff sparingly: no large mascot on the data screens.

## 6. Messages

The full copy table, with the trigger for each event, is `PUFF_MESSAGES` in
`packages/mascot/src/messages.ts`. All customer and owner lines are the brief's wording.
The owner greeting adapts to the time of day (`ownerGreeting`).

Puff speaks the app language. Every line has a Hindi version in `messages.hi.ts`
(`puffText(event, locale)`); a test fails if one is missing. Anything other than Hindi
falls back to English.

## 7. Asset set (generated, deterministic)

Run `pnpm --filter @soliton/mascot build && pnpm --filter @soliton/mascot assets`.

| Folder           | Files                                                                       |
| ---------------- | --------------------------------------------------------------------------- |
| `static/`        | `puff-main.svg` (transparent background), `puff-state-<state>.svg` ×16      |
| `expressions/`   | `puff-expression-<name>.svg` ×15                                            |
| `poses/`         | `puff-pose-<name>.svg` ×9                                                   |
| `views/`         | front, three-quarter, side, back                                            |
| `line/`          | deep-green line art for every state                                         |
| `illustrations/` | welcome, waiting, celebration, error, offline, owner-dashboard, admin-empty |
| `icons/`         | `puff-icon-app.svg`, `puff-icon-mono.svg`, `puff-icon-avatar.svg`           |

Naming follows `puff-<category>-<name>.svg`.

## 8. Missing assets (not producible with the tools available here)

These are listed honestly rather than faked:

- **A rendered 3D Puff** (fur shading and lighting) for marketing, the website hero and the
  store listing. This needs a 3D artist (Blender is free) working from this sheet.
- **PNG exports** of the app icon at the store and launcher sizes (1024, 512, 192, 180, 48).
  No rasteriser is installed in the repo. The SVGs export cleanly from any browser or
  Inkscape. The Expo app icon has not been changed.
- **Rive or Lottie files** with true per-part motion on mobile (arm wave, gaze). Today
  mobile animates the whole figure. `@rive-app/react-native` is already a dependency, so a
  `.riv` could slot in behind `PuffArt` without changing callers.
- **A sound or haptic identity**: out of scope.

## 9. Testing

- `packages/mascot`: 24 tests.
  - Every state resolves to drawable art and a label; legacy aliases still work.
  - Blinking happens only with open eyes; reduced and quiet modes are still.
  - All expressions, poses, props and variants serialise to valid SVG; all expressions differ.
  - Colour mode uses only the palette; the turnaround hides the far eye and the back has no face.
  - Message policy: cooldown, spacing, sticky dismissals, essential lines always shown.
  - There are no payment events.
- `apps/customer-mobile/src/utils/queuePuff.spec.ts`: server-data-to-Puff mapping (5 tests).
- Admin web, checked in the browser:
  - Puff renders and animates (computed `animation-name`) on login, dashboard and empty states.
  - A real moderation action shows the toast Puff (the review was hidden, then republished).
- Mobile: typechecks.
  - On-device rendering has **not** been checked. `react-native-svg` could not be linked into
    `node_modules` while the dev servers held file locks.
  - Run `pnpm install` once they are stopped. Until then Puff shows its safe fallback badge.
