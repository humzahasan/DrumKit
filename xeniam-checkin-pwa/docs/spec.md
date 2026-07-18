# Xeniam Field Check-In — Minimal PWA Spec

Goal: prove salesmen physically reached each outlet. No live tracking, no native app. React PWA + Supabase. Everything works in Chrome on Android.

---

## Stack

- **Frontend:** React + Vite + `vite-plugin-pwa` (manifest + service worker → installable, "Add to Home Screen")
- **Backend:** Supabase (Postgres + Auth + Storage) — free tier
- **Map (admin only):** Leaflet + OpenStreetMap tiles (free, no API key)
- **Hosting:** Vercel/Netlify free tier

---

## Database (3 tables)

### `profiles`
| column | type | notes |
|---|---|---|
| id | uuid, pk | = auth.users.id |
| name | text | |
| role | text | `admin` \| `salesman` |
| phone | text | |
| active | boolean | soft-disable a salesman without deleting history |

### `outlets`
| column | type | notes |
|---|---|---|
| id | uuid, pk | |
| name | text | |
| type | text | `chemist` \| `doctor` \| `stockist` |
| lat, lng | double | the registered pin |
| area | text | free text: "Aminabad", "Chowk" — doubles as beat grouping later |
| status | text | `verified` (admin-tagged/reviewed) \| `self_reported` (created by salesman, pending review) |
| created_by | uuid → profiles | |
| created_at | timestamptz | |

### `visits`
| column | type | notes |
|---|---|---|
| id | uuid, pk | |
| outlet_id | uuid → outlets | |
| salesman_id | uuid → profiles | |
| lat, lng | double | GPS at button press |
| accuracy_m | double | from Geolocation API — store it |
| distance_m | double | computed by DB trigger: haversine(visit, outlet pin) |
| flagged | boolean | trigger sets true if `distance_m > 200` |
| outcome | text | `order` \| `no_order` \| `not_available` \| `revisit` |
| notes | text | optional |
| photo_url | text | nullable |
| created_at | timestamptz | server-side `now()` — client clock never trusted |

**Trigger:** on insert into `visits`, look up the outlet pin, compute haversine distance, set `distance_m` and `flagged`. Doing it server-side means the client can't lie about distance.

**RLS:**
- salesman: `insert` own visits, `select` own visits, `select` all outlets, `insert` outlets (as `self_reported`)
- admin: `select`/`update` everything
- nobody updates or deletes visits — append-only. That's the whole trust model.

---

## Screens (4)

### 1. Check-In (home, salesman)
- On open: `getCurrentPosition({ enableHighAccuracy: true })`
- Outlet list **sorted by distance from current position** — the right outlet is almost always the top result, so selection is one tap
- If `accuracy_m > 100` → block with "GPS weak — step outside / wait a few seconds" and retry
- Big **Check In** button → GPS + timestamp captured **at press**, then outcome picker (4 buttons), optional note, optional photo
- Photo is **mandatory** when it's the salesman's first-ever visit to that outlet
- `not_available` outcome auto-creates a revisit expectation (see dashboard)

### 2. New Outlet (salesman)
- Reached via "Outlet not in list?" on the check-in screen
- Name + type + area. Current GPS becomes the outlet pin. Photo of shop board **mandatory**
- Saves as `self_reported` → lands in admin's pending-review queue

### 3. My Visits (salesman)
- Today's visits, simple list. Gives them a sense of "my day is logged" — this is a feature, not surveillance UI

### 4. Admin Dashboard
- **Today:** table of all visits (salesman, outlet, time, outcome, distance, flag)
- **Map:** Leaflet with today's visit pins, colored by salesman
- **Stats (per salesman, monthly):** visits/day, order conversion %, **not-available %** ← the tell — genuine unavailability is ~10-15% for everyone; one guy at 40% is your answer
- **Flagged check-ins:** anything >200m from the registered pin
- **Pending outlets:** self-reported pins on a map + their first-visit photo → Approve (→ `verified`) / Reject. 10 seconds each
- **Revisit debt:** `not_available` visits with no follow-up visit within 7 days

---

## PWA technical notes (the "flawless" part)

**GPS capture:** always at button press. If upload fails, the truth is already captured.

**Offline outbox (small but essential for UP networks):** failed check-in → payload (incl. GPS + captured-at timestamp) goes to IndexedDB queue → service worker / app-open retry. Store `captured_at` from the client separately from server `created_at`; show both to admin if they differ by more than a few minutes.

**Photos:** `<input type="file" accept="image/*" capture="environment">` opens the camera directly on Android Chrome. Compress client-side via canvas to ~1280px / ~80-120KB before upload.

**Storage math:** Supabase free tier = 1GB storage. 5 salesmen × ~25 visits/day would blow through it if every visit had a photo — so photos only on first visit + random prompts (app asks for a photo on ~1 in 10 check-ins, unpredictably). At that rate you stay under free tier for a year+; purge photos >90 days old via a scheduled function if needed.

**Auth:** skip phone OTP (costs money, adds friction). Admin creates accounts as email+password (`ramesh@xeniam.internal` style) and hands each salesman his login once. Sessions persist in the PWA, so it's a one-time login.

**Known limitation (accepted):** browser GPS can be spoofed by fake-GPS apps and a PWA can't detect mock locations. Mitigations already in the design: mandatory first-visit photo, random photo prompts, pin-consistency (can't check in from two different fake spots for the same outlet), accuracy floor, and the weekly random verification call. For this team, that's more than enough.

---

## Rollout order

1. **Weekend 1:** Supabase schema + RLS + trigger, auth, check-in screen, new-outlet screen
2. **Weekend 2:** admin dashboard (table + stats), pending-outlet review, my-visits screen
3. **Weekend 3:** map view, offline outbox, photo compression, PWA polish
4. Seed 15-20 key accounts with your brother in one sitting (admin drops pins → `verified`)
5. Trial with 2 salesmen for 2 weeks, framed as "visit planning app" — then roll to everyone

## Deliberately excluded (v2 if ever)

Live/background tracking, beat plan enforcement, order booking with product catalog, conveyance/distance claims, notifications. Every one of these multiplies effort; none of them is needed to answer "did he actually go?"
