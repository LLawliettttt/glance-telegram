# Glance — Telegram unread summary + quick reply for Even G2

Glance is an Even Hub plugin for the Even G2 smart glasses that keeps you
on top of Telegram without pulling out your phone. It shows a glanceable
summary of your unread Telegram messages on the 576×288 glasses canvas and
lets you fire off a quick reply with a tap.

Built for the **Heads Up: Even Realities Hackathon** (DoraHacks) — track
**(1) Telegram-first**. No KYC is required for the cash prizes in this
hackathon; the app itself needs no account beyond a Telegram bot token you
create yourself in under a minute.

## What it does

- **Unread summary (home screen):** up to 3 unread chats with sender,
  message preview and unread count. One glance, no scrolling.
- **Chat detail:** the last 2 messages of a chat, with time + sender.
- **Quick reply:** pick from `OK`, `On my way`, `Thanks!` and send it to
  Telegram with one tap. The chat is then marked read.
- **Polling:** checks Telegram every 20 s for new messages.
- **Empty / setup / error states:** clear cards for "all caught up", "no
  bot token yet" and "could not reach Telegram".

## Gestures (temple touchpad)

| Gesture | Summary | Detail | Reply picker |
| --- | --- | --- | --- |
| Tap | Open chat | Open reply picker | Send highlighted reply |
| Swipe up / down | Move selection | Scrolls if content overflows | Move highlight |
| Double-tap | Exit (system dialog) | Back to summary | Cancel to detail |
| Long-press | Refresh inbox | Mark chat read | — |

## How Telegram is connected

Glance is a **Telegram Bot API client** — no login, no password, no
third-party server. You create a bot once with [@BotFather](https://t.me/BotFather)
(`/newbot`), then paste the bot token into the app's settings (on the phone,
or via `?token=` in the web preview). The token is stored only in the
phone's local storage and is sent only to `api.telegram.org`.

The bot can see the chats it is part of: DM the bot, or add it to a group.
Messages you receive there appear in Glance; your quick replies go out
through the same bot.

> Demo mode: open the app with `?demo=1` to preview the full flow with
> canned data — no token, no network.

## Tech stack

- Vite + TypeScript, Even Hub SDK `@evenrealities/even_hub_sdk` 0.0.16
- One full-screen `TextContainerProperty` (576×288), updated with
  `textContainerUpgrade`; a single event-capture container, as the
  Display & UI docs require
- Pure, framework-free state machine (`src/app.ts`) shared by the glasses
  bridge and the web preview, so the same code runs on G2, in the
  simulator, and in any browser
- Telegram Bot API over `fetch` (`getUpdates` + `sendMessage`), with the
  `network` permission whitelisted to `https://api.telegram.org` in `app.json`

## Project structure

```
app.json                  Even Hub manifest (package_id com.ilhamsyidiq.glance)
public/icon.png           24x24 greyscale app icon
src/
  main.ts                 SDK bridge wiring + web-preview fallback
  app.ts                  Screen state machine (summary/detail/reply/sent/…)
  telegram.ts             Bot API client (fetchUpdates / sendMessage)
  summary.ts              Grouping + glasses text renderers (pure)
  demo.ts                 Canned demo data
tests/
  summary.test.ts         Renderers + grouping (incl. canvas-fit test)
  telegram.test.ts        Bot API client vs local mock server
  app.test.ts             3 end-to-end scenarios (see below)
  mock-telegram.ts        Local mock of api.telegram.org (CORS-enabled)
scripts/
  e2e.mjs                 Playwright: screenshots + live reply flow
  make-icon.mjs           Generates public/icon.png
submission/               Submission package (README, manifest, screenshots,
                          demo-video script, packed .ehpk build)
```

## Develop, test, pack

```bash
npm install
npm test            # 21 unit + integration tests (node --test)
node scripts/e2e.mjs  # Playwright: 6 screen shots + live reply flow vs mock API
npm run dev         # vite dev server on :5173
npx evenhub-simulator http://localhost:5173   # glasses simulator (needs X)
npm run build       # tsc + vite build -> dist/
npx evenhub pack app.json dist -o glance-telegram.ehpk
```

The simulator needs `libwebkit2gtk-4.1` on Linux; on this VM the E2E
Playwright run is the verified path (see `tests-out/screenshots/`).

## Tested scenarios (all passing, 2026-11-27)

1. **Summary** — 4 demo updates load from the (mock) Telegram API and
   render as 3 chats, newest first, with unread counts.
2. **Quick reply** — swipe to a chat, tap to detail, tap to the reply
   picker, choose "On my way", tap to send; the mock server records
   `sendMessage { chat_id: 1001, text: "On my way" }` and the chat leaves
   the inbox.
3. **Empty / weird input / failure** — empty inbox shows "All caught up";
   a text-less update (sticker/photo) creates no thread; an HTTP 500 from
   Telegram shows the error card and the app stays usable.

Screenshots: `tests-out/screenshots/01-summary.png` …
`07-web-preview-full.png`.

## Known limits

- Quick replies only — no free-text or voice reply yet (ASR is a follow-up).
- The bot sees only chats it belongs to (Telegram Bot API limitation);
  it cannot read your personal Telegram inbox. Group DMs to the bot work
  out of the box.
- Publishing to the Even Hub catalog and linking a Telegram account in the
  Even Hub portal require the developer's Even Realities account — not
  done by this repo; see `submission/README.md`.
- No hardware G2 was available; verified in the web preview + Playwright
  E2E against a mock Telegram API, and packaged with the official CLI.

## License

MIT
