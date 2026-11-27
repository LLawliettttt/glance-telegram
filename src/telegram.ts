// Minimal Telegram Bot API client for Glance.
// Pure fetch wrapper: no SDK, no DOM. `fetchFn` is injectable so tests can
// point it at a local mock server instead of api.telegram.org.

export type TelegramChat = {
  id: number
  type: string
  title?: string
  first_name?: string
  last_name?: string
  username?: string
}

export type TelegramMessage = {
  message_id: number
  date: number // unix seconds
  chat: TelegramChat
  from?: { id: number; first_name?: string; username?: string }
  text?: string
  caption?: string
}

export type TelegramUpdate = {
  update_id: number
  message?: TelegramMessage
  edited_message?: TelegramMessage
}

export type FetchFn = (url: string, init?: Record<string, unknown>) => Promise<{
  ok: boolean
  status: number
  json: () => Promise<unknown>
}>

export const DEFAULT_API_BASE = 'https://api.telegram.org'

export function botApiUrl(apiBase: string, token: string, method: string): string {
  return `${apiBase.replace(/\/$/, '')}/bot${token}/${method}`
}

/** Fetch one batch of updates. Returns the raw updates (caller owns offset). */
export async function fetchUpdates(
  apiBase: string,
  token: string,
  offset: number | undefined,
  fetchFn: FetchFn,
): Promise<TelegramUpdate[]> {
  const params = new URLSearchParams({ timeout: '0', limit: '50' })
  if (offset !== undefined) params.set('offset', String(offset))
  const res = await fetchFn(`${botApiUrl(apiBase, token, 'getUpdates')}?${params}`)
  if (!res.ok) throw new Error(`getUpdates failed: HTTP ${res.status}`)
  const body = (await res.json()) as { ok?: boolean; result?: TelegramUpdate[]; description?: string }
  if (!body.ok) throw new Error(`getUpdates failed: ${body.description ?? 'unknown error'}`)
  return Array.isArray(body.result) ? body.result : []
}

/** Send a plain-text message to a chat. Returns true on Telegram ok:true. */
export async function sendMessage(
  apiBase: string,
  token: string,
  chatId: number,
  text: string,
  fetchFn: FetchFn,
): Promise<boolean> {
  const res = await fetchFn(botApiUrl(apiBase, token, 'sendMessage'), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text }),
  })
  if (!res.ok) return false
  const body = (await res.json()) as { ok?: boolean }
  return body.ok === true
}

/** Display name for a chat: group title, or first + last name, or username. */
export function chatDisplayName(chat: TelegramChat): string {
  if (chat.title) return chat.title
  const name = [chat.first_name, chat.last_name].filter(Boolean).join(' ')
  if (name) return name
  if (chat.username) return `@${chat.username}`
  return `Chat ${chat.id}`
}

/** Readable text of a message (text, else caption, else empty). */
export function messageText(msg: TelegramMessage): string {
  return (msg.text ?? msg.caption ?? '').trim()
}
