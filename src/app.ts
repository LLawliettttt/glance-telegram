// Glance state machine — shared by the glasses bridge (main.ts) and the
// web preview (same file, DOM fallback). No SDK, no DOM here.

import { DEFAULT_API_BASE, fetchUpdates, sendMessage } from './telegram.ts'
import type { FetchFn, TelegramUpdate } from './telegram.ts'
import {
  QUICK_REPLIES,
  groupUnread,
  renderDetail,
  renderError,
  renderLoading,
  renderReply,
  renderSent,
  renderSetup,
  renderSummary,
} from './summary.ts'
import type { ChatThread } from './summary.ts'
import { demoUpdates } from './demo.ts'

export type Screen = 'setup' | 'loading' | 'summary' | 'detail' | 'reply' | 'sent' | 'error'
export type GlassesEvent = 'tap' | 'doubleTap' | 'swipeUp' | 'swipeDown' | 'longPress'

export type AppOptions = {
  apiBase?: string
  token?: string
  demo?: boolean
  fetchFn?: FetchFn
  /** Called after every state change with the text to display. */
  onRender: (text: string, screen: Screen) => void
}

export class GlanceApp {
  private apiBase: string
  private token: string | undefined
  private demo: boolean
  private fetchFn: FetchFn
  private onRender: (text: string, screen: Screen) => void

  screen: Screen = 'loading'
  threads: ChatThread[] = []
  selectedChat = 0
  selectedReply = 0
  private lastOffset: number | undefined = undefined
  private lastSent: { title: string; reply: string } | undefined = undefined
  private lastError = ''
  private sentTimer: ReturnType<typeof setTimeout> | undefined = undefined

  constructor(opts: AppOptions) {
    this.apiBase = opts.apiBase ?? DEFAULT_API_BASE
    this.token = opts.token
    this.demo = opts.demo ?? false
    this.fetchFn = opts.fetchFn ?? (fetch as unknown as FetchFn)
    this.onRender = opts.onRender
  }

  async init(): Promise<void> {
    if (this.demo) {
      this.ingest(demoUpdates())
      this.screen = 'summary'
      this.render()
      return
    }
    if (!this.token) {
      this.screen = 'setup'
      this.render()
      return
    }
    await this.refresh()
  }

  /** Merge fresh updates into the inbox, keeping newest chat first. */
  ingest(updates: TelegramUpdate[]): void {
    const fresh = groupUnread(updates)
    for (const t of fresh) {
      const existing = this.threads.find((x) => x.chatId === t.chatId)
      if (existing) {
        existing.messages.push(...t.messages)
        existing.unread += t.unread
        existing.lastDate = Math.max(existing.lastDate, t.lastDate)
      } else {
        this.threads.push(t)
      }
    }
    this.threads.sort((a, b) => b.lastDate - a.lastDate)
    if (this.selectedChat >= this.threads.length) this.selectedChat = 0
  }

  async refresh(): Promise<void> {
    if (this.demo) {
      this.ingest(demoUpdates())
      this.screen = 'summary'
      this.render()
      return
    }
    if (!this.token) {
      this.screen = 'setup'
      this.render()
      return
    }
    this.screen = 'loading'
    this.render()
    try {
      const updates = await fetchUpdates(this.apiBase, this.token, this.lastOffset, this.fetchFn)
      if (updates.length > 0) {
        this.lastOffset = Math.max(...updates.map((u) => u.update_id)) + 1
      }
      this.ingest(updates)
      this.screen = 'summary'
    } catch (err) {
      this.lastError = err instanceof Error ? err.message : String(err)
      this.screen = 'error'
    }
    this.render()
  }

  /** Send the selected quick reply to the selected chat. */
  async sendReply(): Promise<boolean> {
    const thread = this.threads[this.selectedChat]
    if (!thread) return false
    const reply = QUICK_REPLIES[this.selectedReply]
    let ok = false
    if (this.demo) {
      ok = true // demo mode: pretend the send succeeded
    } else if (this.token) {
      ok = await sendMessage(this.apiBase, this.token, thread.chatId, reply, this.fetchFn)
    }
    if (!ok) return false
    this.lastSent = { title: thread.title, reply }
    this.threads.splice(this.selectedChat, 1)
    if (this.selectedChat >= this.threads.length) this.selectedChat = Math.max(0, this.threads.length - 1)
    this.screen = 'sent'
    this.render()
    if (this.sentTimer) clearTimeout(this.sentTimer)
    this.sentTimer = setTimeout(() => this.backToSummary(), 2500)
    return true
  }

  backToSummary(): void {
    this.screen = 'summary'
    this.render()
  }

  handleEvent(ev: GlassesEvent): void {
    if (ev === 'doubleTap') {
      if (this.screen === 'summary' || this.screen === 'setup' || this.screen === 'error') {
        // Root screen: the bridge layer exits the app. Nothing to do here.
        return
      }
      if (this.screen === 'detail') {
        this.screen = 'summary'
        this.render()
        return
      }
      if (this.screen === 'reply') {
        this.screen = 'detail'
        this.render()
        return
      }
      if (this.screen === 'sent') {
        this.backToSummary()
        return
      }
      return
    }

    if (ev === 'longPress') {
      if (this.screen === 'detail') {
        // Mark this chat read and go back to the list.
        this.threads.splice(this.selectedChat, 1)
        if (this.selectedChat >= this.threads.length) this.selectedChat = Math.max(0, this.threads.length - 1)
        this.screen = 'summary'
        this.render()
        return
      }
      // Everywhere else: refresh the inbox.
      void this.refresh()
      return
    }

    if (ev === 'swipeDown' || ev === 'swipeUp') {
      const dir = ev === 'swipeDown' ? 1 : -1
      if (this.screen === 'summary' && this.threads.length > 0) {
        this.selectedChat = (this.selectedChat + dir + this.threads.length) % this.threads.length
        this.render()
        return
      }
      if (this.screen === 'reply') {
        this.selectedReply = (this.selectedReply + dir + QUICK_REPLIES.length) % QUICK_REPLIES.length
        this.render()
        return
      }
      return
    }

    if (ev === 'tap') {
      if (this.screen === 'summary' && this.threads.length > 0) {
        this.selectedReply = 0
        this.screen = 'detail'
        this.render()
        return
      }
      if (this.screen === 'detail') {
        this.selectedReply = 0
        this.screen = 'reply'
        this.render()
        return
      }
      if (this.screen === 'reply') {
        void this.sendReply()
        return
      }
      if (this.screen === 'sent') {
        this.backToSummary()
        return
      }
      return
    }
  }

  render(): void {
    let text: string
    switch (this.screen) {
      case 'setup':
        text = renderSetup()
        break
      case 'loading':
        text = renderLoading()
        break
      case 'error':
        text = renderError(this.lastError)
        break
      case 'detail': {
        const t = this.threads[this.selectedChat]
        text = t ? renderDetail(t) : renderSummary(this.threads, this.selectedChat)
        break
      }
      case 'reply': {
        const t = this.threads[this.selectedChat]
        text = t ? renderReply(t, this.selectedReply) : renderSummary(this.threads, this.selectedChat)
        break
      }
      case 'sent': {
        const remaining = this.threads.reduce((n, t) => n + t.unread, 0)
        text = this.lastSent
          ? renderSent(this.lastSent.title, this.lastSent.reply, remaining)
          : renderSummary(this.threads, this.selectedChat)
        break
      }
      case 'summary':
      default:
        text = renderSummary(this.threads, this.selectedChat)
        break
    }
    this.onRender(text, this.screen)
  }
}
