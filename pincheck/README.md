# PinCheck

A minimal PWA that proves salesmen physically reached each outlet. No live tracking, no native app — installable from Chrome on Android via "Add to Home Screen."

React + Vite + `vite-plugin-pwa`, Supabase (Postgres + Auth + Storage), Leaflet for the admin map.

## Setup

1. **Create a Supabase project** (free tier is enough).
2. **Run the migration** in `supabase/migrations/0001_init.sql` against it (via the Supabase SQL editor, or `supabase db push` with the CLI). It creates the three tables, the haversine distance trigger, RLS policies, and the two storage buckets (`visit-photos`, `outlet-photos`).
3. **Create accounts.** Auth is email+password, created by the admin (e.g. `ramesh@client.internal`) — no OTP, no self-signup. After creating a user in Supabase Auth, insert a matching row into `profiles` with their `role` (`admin` or `salesman`).
4. **Copy `.env.example` to `.env`** and fill in your project's URL and anon key:
   ```
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-key
   VITE_ORG_NAME=                # optional, see "Reselling to multiple clients"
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

## Reselling to multiple clients

This is **not multi-tenant** — each client gets their own Supabase project and their own deploy of this same codebase. That means:

- Zero risk of one client's data leaking into another's (no shared database, no RLS policy to get wrong across tenants).
- Each client gets their own free-tier quota (1GB storage, auth limits) instead of all clients sharing one project's quota.
- Onboarding a new client is: create a Supabase project, run the migration, create their accounts, set their `.env` (including `VITE_ORG_NAME` with their business name), deploy.

The only per-client customization built in is `VITE_ORG_NAME` — it shows on the login screen, the salesman header, and becomes the PWA's home-screen install label (`<name> · PinCheck`). Everything else (schema, RLS, UI) is identical across clients, so a fix or feature only needs to be built once and redeployed per client.

If this later needs to become a true single-deployment multi-tenant SaaS (self-serve signup, one shared database), that's a bigger lift: add an `org_id` to `profiles`/`outlets`/`visits` and extend every RLS policy to check it, plus build self-serve onboarding instead of manual account creation.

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

Live/background tracking, beat plan enforcement, order booking, conveyance claims, push notifications. See `docs/spec.md` for why.
