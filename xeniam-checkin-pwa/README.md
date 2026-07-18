# Xeniam Field Check-In

A minimal PWA that proves salesmen physically reached each outlet. No live tracking, no native app — installable from Chrome on Android via "Add to Home Screen."

React + Vite + `vite-plugin-pwa`, Supabase (Postgres + Auth + Storage), Leaflet for the admin map.

## Setup

1. **Create a Supabase project** (free tier is enough).
2. **Run the migration** in `supabase/migrations/0001_init.sql` against it (via the Supabase SQL editor, or `supabase db push` with the CLI). It creates the three tables, the haversine distance trigger, RLS policies, and the two storage buckets (`visit-photos`, `outlet-photos`).
3. **Create accounts.** Auth is email+password, created by the admin (e.g. `ramesh@xeniam.internal`) — no OTP, no self-signup. After creating a user in Supabase Auth, insert a matching row into `profiles` with their `role` (`admin` or `salesman`).
4. **Copy `.env.example` to `.env`** and fill in your project's URL and anon key:
   ```
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-key
   ```
5. Install and run:
   ```
   npm install
   npm run dev
   ```

## Build / deploy

```
npm run build
```

Outputs a static `dist/` — deploy it to Vercel or Netlify's free tier. The service worker and manifest are generated automatically by `vite-plugin-pwa`.

## What's here

- **Check-In** (`/`) — outlets sorted by distance from current GPS, one-tap check-in, mandatory photo on first-ever visit to an outlet (plus a random 1-in-10 prompt), blocked below GPS accuracy floor (100m).
- **New Outlet** (`/new-outlet`) — salesman-added outlet, current GPS becomes the pin, mandatory shop-board photo, lands in admin's pending-review queue as `self_reported`.
- **My Visits** (`/my-visits`) — today's check-ins for the signed-in salesman.
- **Admin Dashboard** (`/admin`) — today's visit table, map (colored by salesman), monthly per-salesman stats (visits/day, order conversion %, not-available %), flagged check-ins (>200m from pin), pending-outlet review, revisit debt (`not_available` with no follow-up in 7 days).

Distance and the >200m flag are computed **server-side** by a Postgres trigger on insert — the client can't lie about how far off the pin it was. `visits` is append-only: no update/delete policy exists for any role.

## Offline behavior

A failed check-in (bad signal, upload timeout) goes into an IndexedDB outbox with its GPS fix and `captured_at` timestamp already captured at button-press time. The app retries the outbox on load, on `online`, and every 30s while foregrounded — the truth was captured before the network mattered.

## Known limitation

Browser GPS can be spoofed by fake-GPS apps, and a PWA can't detect mock locations. This is accepted — see the spec's mitigations (mandatory photos, accuracy floor, pin-consistency, random verification calls) rather than solved in code.

## Deliberately excluded

Live/background tracking, beat plan enforcement, order booking, conveyance claims, push notifications. See the spec for why.
