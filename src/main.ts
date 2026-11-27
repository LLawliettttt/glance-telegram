// Glance — Telegram unread summary + quick reply for Even G2.
// Glasses mode: drives one full-screen text container through the Even Hub
// SDK bridge. Web mode: if no bridge appears within 1.5 s (plain browser /
// simulator preview), the same state machine renders into a 576x288 HTML
// card with clickable controls — used for screenshots and the demo video.

import {
  waitForEvenAppBridge,
  TextContainerProperty,
  TextContainerUpgrade,
  CreateStartUpPageContainer,
  OsEventTypeList,
} from '@evenrealities/even_hub_sdk'
import { GlanceApp } from './app.ts'
import type { GlassesEvent, Screen } from './app.ts'

const params = new URLSearchParams(window.location.search)
const TOKEN_KEY = 'glance.tg.token'

const demoParam = params.get('demo')
const demo = demoParam === '1' || demoParam === 'true'
const token = params.get('token') ?? localStorage.getItem(TOKEN_KEY) ?? undefined
const apiBase = params.get('api') ?? undefined
const forceScreen = params.get('screen')

let bridge: Awaited<ReturnType<typeof waitForEvenAppBridge>> | null = null
let currentText = 'TELEGRAM\n------------------------\n\nChecking Telegram...'

const app = new GlanceApp({
  apiBase,
  token,
  demo,
  onRender: (text) => {
    currentText = text
    if (bridge) {
      void bridge.textContainerUpgrade(
        new TextContainerUpgrade({ containerID: 1, containerName: 'main', content: text }),
      )
    } else {
      renderWebPreview(text)
    }
  },
})

// --- Glasses mode ---------------------------------------------------------

async function startGlassesMode(): Promise<boolean> {
  try {
    const raced = await Promise.race([
      waitForEvenAppBridge().then((b) => ({ ok: true as const, bridge: b })),
      new Promise<{ ok: false }>((resolve) => setTimeout(() => resolve({ ok: false }), 1500)),
    ])
    if (!raced.ok) return false
    bridge = raced.bridge

    const result = await bridge.createStartUpPageContainer(
      new CreateStartUpPageContainer({
        containerTotalNum: 1,
        textObject: [
          new TextContainerProperty({
            xPosition: 0,
            yPosition: 0,
            width: 576,
            height: 288,
            borderWidth: 0,
            borderColor: 5,
            paddingLength: 4,
            containerID: 1,
            containerName: 'main',
            content: currentText,
            isEventCapture: 1,
          }),
        ],
      }),
    )
    if (result !== 0) {
      console.error('createStartUpPageContainer failed:', result)
      bridge = null
      return false
    }

    // Event routing (see template notes): taps/double-taps/long-press come
    // through sysEvent; scroll gestures through textEvent. CLICK_EVENT is 0
    // and protobuf omits zero-value fields, so a tap arrives as undefined —
    // resolve the default INSIDE the envelope check, never across envelopes.
    const eventTypeOf = (envelope?: { eventType?: OsEventTypeList }): OsEventTypeList | null => {
      if (!envelope) return null
      return envelope.eventType ?? OsEventTypeList.CLICK_EVENT
    }
    const rootScreens: Screen[] = ['summary', 'setup', 'error', 'loading']
    const unsubscribe = bridge.onEvenHubEvent((event) => {
      const sysType = eventTypeOf(event.sysEvent)
      const textType = eventTypeOf(event.textEvent)

      if (sysType === OsEventTypeList.DOUBLE_CLICK_EVENT || textType === OsEventTypeList.DOUBLE_CLICK_EVENT) {
        if (rootScreens.includes(app.screen)) {
          bridge?.shutDownPageContainer(1) // required on the root page
        } else {
          app.handleEvent('doubleTap')
        }
        return
      }
      if (sysType === OsEventTypeList.CLICK_EVENT || textType === OsEventTypeList.CLICK_EVENT) {
        app.handleEvent('tap')
        return
      }
      if (sysType === OsEventTypeList.LONG_PRESS_EVENT || textType === OsEventTypeList.LONG_PRESS_EVENT) {
        app.handleEvent('longPress')
        return
      }
      if (textType === OsEventTypeList.SCROLL_TOP_EVENT) {
        app.handleEvent('swipeUp')
        return
      }
      if (textType === OsEventTypeList.SCROLL_BOTTOM_EVENT) {
        app.handleEvent('swipeDown')
        return
      }
      if (sysType === OsEventTypeList.SYSTEM_EXIT_EVENT || sysType === OsEventTypeList.ABNORMAL_EXIT_EVENT) {
        unsubscribe()
      }
    })

    // Poll Telegram every 20 s for new unread messages.
    setInterval(() => void app.refresh(), 20_000)
    return true
  } catch (err) {
    console.error('Glasses mode failed, falling back to web preview:', err)
    bridge = null
    return false
  }
}

// --- Web preview mode -----------------------------------------------------

function renderWebPreview(text: string): void {
  const card = document.getElementById('glasses-card')
  if (card) card.textContent = text
  const screenEl = document.getElementById('screen-name')
  if (screenEl) screenEl.textContent = `screen: ${app.screen}`
}

function buildWebPreview(): void {
  const root = document.getElementById('app')
  if (!root) return
  root.innerHTML = `
    <div id="preview-wrap">
      <div id="glasses-card"></div>
      <div id="preview-controls">
        <div id="screen-name"></div>
        <div class="btn-row">
          <button data-ev="swipeUp">Swipe Up</button>
          <button data-ev="tap">Tap</button>
          <button data-ev="swipeDown">Swipe Down</button>
          <button data-ev="doubleTap">Double-tap</button>
          <button data-ev="longPress">Long-press</button>
        </div>
        <div class="btn-row">
          <button id="btn-refresh">Refresh inbox</button>
          <button id="btn-demo">Load demo data</button>
        </div>
        <form id="token-form">
          <input id="token-input" type="password" placeholder="Telegram bot token (from @BotFather)" autocomplete="off" />
          <button type="submit">Save token</button>
        </form>
        <div id="preview-note">Web preview of the G2 card (576x288). On glasses the same text renders through the Even Hub SDK.</div>
      </div>
    </div>`
  root.querySelectorAll<HTMLButtonElement>('[data-ev]').forEach((btn) => {
    btn.addEventListener('click', () => app.handleEvent(btn.dataset.ev as GlassesEvent))
  })
  document.getElementById('btn-refresh')?.addEventListener('click', () => void app.refresh())
  document.getElementById('btn-demo')?.addEventListener('click', () => { window.location.search = '?demo=1' })
  document.getElementById('token-form')?.addEventListener('submit', (e) => {
    e.preventDefault()
    const input = document.getElementById('token-input') as HTMLInputElement
    const value = input.value.trim()
    if (!value) return
    localStorage.setItem(TOKEN_KEY, value)
    window.location.search = ''
  })
  const input = document.getElementById('token-input') as HTMLInputElement
  if (input && token) input.value = token
  renderWebPreview(currentText)
}

// --- Boot -----------------------------------------------------------------

async function boot(): Promise<void> {
  const glasses = await startGlassesMode()
  if (!glasses) buildWebPreview()
  await app.init()
  // Screenshot helper: ?screen=detail|reply|sent|empty forces a state.
  if (forceScreen === 'empty') {
    app.threads = []
    app.backToSummary()
  } else if (forceScreen === 'detail') {
    app.handleEvent('tap')
  } else if (forceScreen === 'reply') {
    app.handleEvent('tap')
    app.handleEvent('tap')
  } else if (forceScreen === 'sent') {
    app.handleEvent('tap')
    app.handleEvent('tap')
    await app.sendReply()
  }
  renderWebPreview(currentText)
}

void boot()
