// Pure logic for Glance: group unread messages into chats and render every
// screen as plain text for the 576x288 glasses canvas.
// No SDK, no DOM, no fetch — fully unit-testable.

import { chatDisplayName, messageText } from './telegram.ts'
import type { TelegramMessage, TelegramUpdate } from './telegram.ts'

export type ChatThread = {
  chatId: number
  title: string
  messages: TelegramMessage[]
  unread: number
  lastDate: number
}

export const QUICK_REPLIES = ['OK', 'On my way', 'Thanks!']

/** Keep the newest `maxChars` characters of a line, cutting at a word boundary. */
export function truncate(text: string, maxChars: number): string {
  const clean = text.replace(/\s+/g, ' ').trim()
  if (clean.length <= maxChars) return clean
  const cut = clean.slice(0, maxChars - 1)
  const lastSpace = cut.lastIndexOf(' ')
  return `${lastSpace > 8 ? cut.slice(0, lastSpace) : cut}…`
}

/** HH:MM in the user's local time. */
export function timeLabel(unixSeconds: number): string {
  const d = new Date(unixSeconds * 1000)
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  return `${hh}:${mm}`
}

/**
 * Group message updates into per-chat threads, newest chat first.
 * Only messages with readable text count; bot's own outgoing messages are
 * excluded by the caller (they arrive as updates only for other bots).
 */
export function groupUnread(updates: TelegramUpdate[]): ChatThread[] {
  const byChat = new Map<number, ChatThread>()
  for (const u of updates) {
    const msg = u.message ?? u.edited_message
    if (!msg || !messageText(msg)) continue
    const chatId = msg.chat.id
    const existing = byChat.get(chatId)
    if (existing) {
      existing.messages.push(msg)
      existing.unread += 1
      if (msg.date > existing.lastDate) existing.lastDate = msg.date
    } else {
      byChat.set(chatId, {
        chatId,
        title: chatDisplayName(msg.chat),
        messages: [msg],
        unread: 1,
        lastDate: msg.date,
      })
    }
  }
  return [...byChat.values()].sort((a, b) => b.lastDate - a.lastDate)
}

const DIVIDER = '------------------------'

function header(title: string): string {
  return `${title}\n${DIVIDER}`
}

const FOOTER_SUMMARY = 'Tap open - Swipe move - 2x-tap exit'
const FOOTER_DETAIL = 'Tap: reply - 2x-tap: back\nHold: mark read'
const FOOTER_REPLY = 'Tap: send - Swipe: choose\n2x-tap: cancel'

/** Home screen: up to 3 chats, selected row marked with `>`. */
export function renderSummary(threads: ChatThread[], selected: number): string {
  const total = threads.reduce((n, t) => n + t.unread, 0)
  if (threads.length === 0) {
    return [
      header('TELEGRAM'),
      '',
      'All caught up.',
      'No unread messages.',
      '',
      DIVIDER,
      'Hold: refresh',
    ].join('\n')
  }
  const lines: string[] = [header(`TELEGRAM - ${total} UNREAD`)]
  for (const [i, t] of threads.slice(0, 3).entries()) {
    const marker = i === selected ? '> ' : '  '
    const latest = t.messages[t.messages.length - 1]
    lines.push(`${marker}${truncate(t.title, 26)} (${t.unread})`)
    lines.push(`  "${truncate(messageText(latest), 34)}"`)
  }
  lines.push(DIVIDER, FOOTER_SUMMARY)
  return lines.join('\n')
}

/** Chat detail: last 2 messages of the thread, newest last. */
export function renderDetail(thread: ChatThread): string {
  const lines: string[] = [header(truncate(thread.title, 24))]
  for (const m of thread.messages.slice(-2)) {
    const sender = m.from?.first_name ?? thread.title
    lines.push(`${timeLabel(m.date)} ${truncate(sender, 12)}:`)
    // Wrap long messages at ~40 chars so they fit the canvas.
    const text = truncate(messageText(m), 120)
    for (let i = 0; i < text.length; i += 40) {
      lines.push(text.slice(i, i + 40))
    }
  }
  lines.push(DIVIDER, FOOTER_DETAIL)
  return lines.join('\n')
}

/** Quick-reply picker for one chat. */
export function renderReply(thread: ChatThread, selected: number): string {
  const lines: string[] = [
    header(`Reply to ${truncate(thread.title, 16)}:`),
  ]
  for (const [i, r] of QUICK_REPLIES.entries()) {
    lines.push(`${i === selected ? '> ' : '  '}${r}`)
  }
  lines.push(DIVIDER, FOOTER_REPLY)
  return lines.join('\n')
}

/** Confirmation after a reply was sent. */
export function renderSent(threadTitle: string, reply: string, remaining: number): string {
  return [
    header('SENT'),
    '',
    `To ${truncate(threadTitle, 28)}:`,
    `"${reply}"`,
    '',
    DIVIDER,
    remaining > 0 ? `${remaining} unread left` : 'All caught up.',
  ].join('\n')
}

/** Shown when no bot token is configured. */
export function renderSetup(): string {
  return [
    header('TELEGRAM'),
    '',
    'No bot token yet.',
    'Open this app on your',
    'phone to add it, or run',
    'with ?demo=1 to preview.',
    '',
    DIVIDER,
    'Hold: retry',
  ].join('\n')
}

/** Shown while the first fetch is in flight or a fetch failed. */
export function renderLoading(): string {
  return [header('TELEGRAM'), '', 'Checking Telegram...', '', DIVIDER, 'Please wait'].join('\n')
}

export function renderError(message: string): string {
  return [
    header('TELEGRAM'),
    '',
    'Could not reach Telegram.',
    truncate(message, 60),
    '',
    DIVIDER,
    'Hold: retry',
  ].join('\n')
}
