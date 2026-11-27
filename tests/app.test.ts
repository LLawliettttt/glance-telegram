import test from 'node:test'
import assert from 'node:assert/strict'
import { GlanceApp } from '../src/app.ts'
import { startMockTelegram } from './mock-telegram.ts'

const TOKEN = 'TESTTOKEN'

function makeApp(mockBase: string, token = TOKEN) {
  const rendered: { text: string; screen: string }[] = []
  const app = new GlanceApp({
    apiBase: mockBase,
    token,
    fetchFn: fetch,
    onRender: (text, screen) => rendered.push({ text, screen }),
  })
  return { app, rendered }
}

test('SCENARIO 1 — summary of 3 unread chats loads from the mock Telegram API', async () => {
  const mock = await startMockTelegram()
  try {
    const { app, rendered } = makeApp(mock.baseUrl)
    await app.init()
    assert.equal(app.screen, 'summary')
    assert.equal(app.threads.length, 3)
    const last = rendered[rendered.length - 1].text
    assert.match(last, /TELEGRAM - 4 UNREAD/)
    assert.match(last, /Andi Wijaya \(2\)/)
    assert.match(last, /Sari \(1\)/)
    assert.match(last, /G2 Builders ID \(1\)/)
  } finally {
    await mock.close()
  }
})

test('SCENARIO 2 — tap opens detail, tap opens reply picker, tap sends quick reply', async () => {
  const mock = await startMockTelegram()
  try {
    const { app, rendered } = makeApp(mock.baseUrl)
    await app.init()
    // Newest chat first: G2 Builders ID. Select Andi (index 2) via swipes.
    app.handleEvent('swipeDown')
    app.handleEvent('swipeDown')
    assert.equal(app.selectedChat, 2)
    app.handleEvent('tap') // open detail
    assert.equal(app.screen, 'detail')
    assert.match(rendered[rendered.length - 1].text, /Andi Wijaya/)
    app.handleEvent('tap') // open reply picker
    assert.equal(app.screen, 'reply')
    app.handleEvent('swipeDown') // highlight "On my way"
    const sent = await app.sendReply()
    assert.equal(sent, true)
    assert.equal(app.screen, 'sent')
    assert.match(rendered[rendered.length - 1].text, /"On my way"/)
    assert.deepEqual(mock.received, [{ chat_id: 1001, text: 'On my way' }])
    // Andi's thread is gone from the inbox; 2 chats remain.
    assert.equal(app.threads.length, 2)
    assert.equal(app.threads.some((t) => t.title === 'Andi Wijaya'), false)
  } finally {
    await mock.close()
  }
})

test('SCENARIO 3 — empty inbox, weird input and API failure are handled cleanly', async () => {
  const mock = await startMockTelegram()
  try {
    // Empty inbox: offset beyond all updates.
    const { app, rendered } = makeApp(mock.baseUrl)
    await app.init()
    app.threads = []
    app.backToSummary()
    assert.match(rendered[rendered.length - 1].text, /All caught up/)

    // Weird input: a no-text update must not create a thread.
    app.ingest([mock.noTextUpdate() as never])
    assert.equal(app.threads.length, 0)

    // API failure: refresh surfaces the error screen, app stays usable.
    mock.failNextRequest()
    const failing = makeApp(mock.baseUrl)
    await failing.app.init()
    assert.equal(failing.app.screen, 'error')
    assert.match(
      failing.rendered[failing.rendered.length - 1].text,
      /Could not reach Telegram/,
    )
  } finally {
    await mock.close()
  }
})

test('double-tap backs out of detail; long-press marks a chat read', async () => {
  const mock = await startMockTelegram()
  try {
    const { app } = makeApp(mock.baseUrl)
    await app.init()
    app.handleEvent('tap')
    assert.equal(app.screen, 'detail')
    app.handleEvent('doubleTap')
    assert.equal(app.screen, 'summary')
    app.handleEvent('tap')
    app.handleEvent('longPress') // mark read from detail
    assert.equal(app.screen, 'summary')
    assert.equal(app.threads.length, 2)
  } finally {
    await mock.close()
  }
})

test('demo mode works with no token and no network', async () => {
  const rendered: string[] = []
  const app = new GlanceApp({ demo: true, onRender: (text) => rendered.push(text) })
  await app.init()
  assert.equal(app.screen, 'summary')
  assert.equal(app.threads.length, 3)
  app.handleEvent('tap')
  app.handleEvent('tap')
  const sent = await app.sendReply()
  assert.equal(sent, true)
  assert.equal(app.screen, 'sent')
})

test('no token and no demo shows the setup screen', async () => {
  const rendered: string[] = []
  const app = new GlanceApp({ onRender: (text) => rendered.push(text) })
  await app.init()
  assert.equal(app.screen, 'setup')
  assert.match(rendered[rendered.length - 1], /No bot token yet/)
})
