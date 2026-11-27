# Glance — Submission: Heads Up: Even Realities Hackathon

- **Track:** (1) Telegram-first
- **App:** Glance — Telegram unread summary + quick reply on Even G2
- **Package ID:** `com.ilhamsyidiq.glance` · **Version:** 0.1.0 · **SDK:** 0.0.16
- **GitHub repo (public):** TBD — publish this repo, then paste the URL here
  (local repo: `~/workspace/dorahacks/even-realities/`)
- **Even Hub catalog:** TBD — publish from the developer portal, category
  "Head Up" (requires the developer's Even Realities account; see below)
- **Telegram account link:** TBD — link Telegram + add Even Hub as an account
  in the Even Hub portal (requires the developer's accounts)

## Short description

Glance keeps you on top of Telegram without pulling out your phone: a
glanceable summary of your unread messages on the Even G2 display, and a
quick reply sent with one tap.

## Long description

Telegram is where messages pile up — and pulling out your phone for every
ping breaks focus. Glance is a Telegram-first Even Hub plugin for the Even
G2 smart glasses: open it and you see your unread chats at a glance
(sender, preview, unread count) on the 576×288 monochrome canvas. Tap to
open a chat, tap again to pick a quick reply (`OK`, `On my way`,
`Thanks!`), tap once more and the reply is sent — the chat is marked read
and disappears from the list.

Glance connects through the Telegram Bot API: create a bot with
@BotFather, paste the token once, and the app polls for new messages every
20 seconds. No password, no third-party server, the token never leaves the
phone except to `api.telegram.org`. A demo mode (`?demo=1`) previews the
whole flow with canned data and no account at all.

Built from the official Even Hub minimal template, with one full-screen
text container and the documented gesture model (tap / swipe / double-tap
/ long-press). Verified with 21 automated tests and a Playwright end-to-end
run against a mock Telegram API, and packaged with the official Even Hub
CLI.

## Features

1. Unread summary card — up to 3 chats, newest first, with unread counts
2. Chat detail — last 2 messages with time + sender
3. Quick reply — 3 one-tap replies, sent via `sendMessage`
4. Auto-refresh every 20 s; manual refresh via long-press
5. Empty, setup and error states (all caught up / no token / API failure)

## Tech stack

Vite + TypeScript · Even Hub SDK 0.0.16 · Telegram Bot API (`getUpdates`,
`sendMessage`) · Playwright E2E + node --test

## How to demo (2 minutes)

1. `npm install && npm run dev` — or open the built `dist/` with
   `npx vite preview`.
2. Open `http://localhost:5173/?demo=1` — the glasses card shows 3 unread
   chats. (No token needed; use `?api=<mock>&token=…` for the live API path.)
3. Swipe to a chat, tap to open it, tap to pick a reply, tap to send —
   the SENT card confirms and the chat leaves the inbox.
4. Full shot list: see `VIDEO-SCRIPT.md`.

## Files in this package

| File | What it is |
| --- | --- |
| `app.json` | The Even Hub manifest (official filename per Even Hub docs) |
| `even.app.json` | Identical copy of `app.json` (the hackathon page calls the manifest `even.app.json`; both files are the same content) |
| `icon.png` | 24×24 greyscale app icon |
| `glance-telegram.ehpk` | Packed build from `evenhub pack` (40,373 bytes, min_app_version 2.2.10) — ready for `evenhub create` |
| `screenshots/01-summary.png` … `06-setup.png` | The six screens, 576×288 |
| `screenshots/07-web-preview-full.png` | Web preview with controls |
| `VIDEO-SCRIPT.md` | Shot-by-shot demo video script (2–3 min) |

## What the builder could NOT do (needs the developer)

- **Publish the GitHub repo** — the repo is local-only; it must be pushed
  to a public GitHub repo under the developer's account.
- **Create the Even Hub app / publish to the catalog** — `evenhub login`
  needs the developer's Even Realities account (interactive sign-in);
  `evenhub create` / listing / review / publish all happen in the portal.
- **Link the Telegram account in Even Hub** — done in the portal by the
  developer (add Even Hub as an account, link Telegram).
- **Record the demo video on real G2 hardware** — no glasses were
  available; the script in `VIDEO-SCRIPT.md` is written for the web
  preview / simulator. The simulator itself needs `libwebkit2gtk-4.1` on
  Linux (install was attempted on the build VM; see repo README).
