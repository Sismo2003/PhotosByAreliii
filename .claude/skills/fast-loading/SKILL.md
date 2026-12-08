---
name: fast-loading
description: Perceived-speed rules for every screen that waits on data (admin/, client/, landing) — the frame (labels, headings, bars, buttons) is on screen from the first paint and never pops in; only the values change when they arrive; last-known values are cached and painted instantly; loading states animate in place (Skeleton, filling Meter bar, "Calculating…"). Use whenever building or editing anything that fetches data, shows a number/meter/list/counter, or has a loading state.
---

# Fast loading — the platform must feel instant

Owner's rule (2026-12-08): nothing appears "by magic". Whatever is fixed shows from the first paint;
only the part that depends on data waits, and while it waits it looks alive. Use every trick that
makes the screen *feel* fast.

## 1. Fixed frame, changing values

- Labels, headings, units, bars, buttons and section borders render **immediately**, before any
  request answers. Never wrap a whole block in `{data && …}` when only its value depends on data.
- When the data arrives, **only the value changes**: the number, the bar's fill, the list rows. The
  layout does not move (same heights, `tabular-nums` for digits).
- If a block may legitimately not exist (e.g. a mailbox without a quota), decide that with an
  explicit state (`undefined` = loading, `null` = not applicable) — never by hiding it while loading.

## 2. Waiting looks alive, in place

| What waits | Show while loading |
|---|---|
| Text, cards, rows, tables | `Skeleton` with the content's shape (`components/ui`; see skill `admin-tables`) |
| A usage bar / meter | `components/shared/storage/Meter.jsx` with `loading`: the bar keeps filling (`.meter-loading`) and the value line says **"Calculating…"** |
| An action the user started | Spinner **only inside the button** |

Never: "Loading…" text, an empty gap that later fills, a block that slides everything down.
Animations respect `prefers-reduced-motion`.

## 3. Paint the last known value first (stale-while-revalidate)

- Cache what was shown last and start from it on the next visit/reload; the request only corrects it.
  - Mail: `admin/src/utils/mailCache.js` (folders, lists, quota).
  - Photo storage: `useStorageStatus` → `localStorage["pba:storage-status"]`.
- Refresh quietly: no spinner, no skeleton when a cached value is already on screen. New items may
  animate in (e.g. `.mail-row-in`).
- Private content (message bodies, client data) is kept in memory only, or cleared on logout
  (`auth/Provider.jsx` → `clearMailCache`). Numbers like disk usage may stay in `localStorage`.

## 4. Other tricks, in order of preference

1. Don't block the screen on the slowest call: split endpoints so each widget loads alone
   (e.g. Overview: bookings, storage, visits are separate requests).
2. Fetch in parallel, never in a waterfall.
3. Cache slow server work (IMAP quota, Cloudflare, disk walk) on the backend too.
4. Optimistic updates for the user's own actions (mark read, star, delete) and roll back on error.

## Checklist before finishing

- [ ] Reload with an empty cache: every label/bar/heading is there on the first frame.
- [ ] Reload again: last values appear instantly, no skeleton.
- [ ] Nothing jumps or appears out of nowhere when the data lands.
- [ ] Throttle to "Slow 3G" in DevTools: the waiting state animates in place.
