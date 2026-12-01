# Pereras Whiteboard

A shared, seasonal playground for two. Right now it's a 3D Christmas tree you decorate
together: spin it around, pick a decoration, tap the branches (or the snow, for presents) to
place it, drag your own to move them, tap anything to see who added it and leave a note. Each person can only move or remove their own things. Changes from the
other person appear within a few seconds.

When a new season is added, the old one is kept read-only under **Past seasons**.

## Deploy on Vercel

1. **Import** this repo at vercel.com/new (framework: Next.js, no settings to change).
2. **Storage:** in the project, open *Storage → Marketplace → Upstash for Redis*, create a
   free database and connect it to the project. That sets `KV_REST_API_URL` / `KV_REST_API_TOKEN`.
3. **Environment variables** (*Settings → Environment Variables*):
   - `ROOM_PASSCODE`: the passcode you'll both use
   - `SESSION_SECRET`: output of `openssl rand -base64 32`
   - `PLAYERS`: `John,<friend's name>`
4. **Redeploy** so the variables take effect, then send your friend the URL and passcode.

## Run locally

```bash
npm install
npm run dev          # http://localhost:3000, passcode "pereras", in-memory storage
```

Copy `.env.example` to `.env.local` to use real Redis or change names.

## Add a new season

1. Build the 3D world and decorations (see `components/three/`), and palette icons in
   `components/icons/<kind>.tsx`, registered in `components/icons/index.ts`.
2. Add the kind's palette to `KINDS` and a dated entry to `SCENES` in `lib/scenes.ts`.

The newest scene whose `startsAt` has passed becomes the live one automatically. To repeat
Christmas next year, just add `{ id: "christmas-2027", kind: "christmas", … }` to `SCENES`.

## How it's built

- Next.js 16 (App Router), Three.js via React Three Fiber + drei, bloom via postprocessing
- Low-poly tree, raycast placement onto branches or snow, OrbitControls to look around
- Items store a 3D position; one Redis hash per scene (`pw:v2:scene:<id>:items`)
- Login = pick your name + shared passcode → signed, httpOnly cookie
- Clients poll every 4 s; edits are optimistic
