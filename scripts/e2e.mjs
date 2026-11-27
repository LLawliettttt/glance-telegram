// End-to-end check: mock Telegram API + vite preview + Playwright.
// - Screenshots every screen (summary/detail/reply/sent/empty/setup) into
//   tests-out/screenshots/
// - Drives the real fetch path in the browser: loads the app against the
//   mock Telegram server, taps through to a quick reply, and verifies the
//   mock recorded the sendMessage call.
//
// Usage: node scripts/e2e.mjs   (run after `npm run build`)

import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'
import { startMockTelegram } from '../tests/mock-telegram.ts'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(__dirname, '..')
const outDir = path.join(root, 'tests-out', 'screenshots')
fs.mkdirSync(outDir, { recursive: true })

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

async function waitForServer(url, tries = 40) {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url)
      if (res.ok) return
    } catch { /* not up yet */ }
    await sleep(250)
  }
  throw new Error(`server never came up: ${url}`)
}

const mock = await startMockTelegram(18081)
console.log('mock Telegram on', mock.baseUrl)

const preview = spawn('./node_modules/.bin/vite', ['preview', '--port', '4173', '--strictPort'], {
  cwd: root,
  stdio: 'pipe',
})
let previewStderr = ''
preview.stderr.on('data', (d) => { previewStderr += d.toString() })
await waitForServer('http://localhost:4173/')
console.log('vite preview on http://localhost:4173/')

const browser = await chromium.launch({
  executablePath: `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell`,
  args: ['--no-sandbox'],
})
const page = await browser.newPage({ viewport: { width: 640, height: 900 } })
page.on('pageerror', (err) => console.error('PAGE ERROR:', err.message))
page.on('console', (msg) => { if (msg.type() === 'error') console.error('CONSOLE ERROR:', msg.text()) })

async function shot(name, url) {
  await page.goto(url, { waitUntil: 'networkidle' })
  await sleep(600)
  await page.locator('#glasses-card').screenshot({ path: path.join(outDir, name) })
  const text = await page.locator('#glasses-card').innerText()
  console.log(`--- ${name} ---\n${text}`)
  return text
}

// 1. Static screens (demo data, deterministic).
const summary = await shot('01-summary.png', 'http://localhost:4173/?demo=1')
if (!summary.includes('4 UNREAD')) throw new Error('summary screen wrong')
const detail = await shot('02-detail.png', 'http://localhost:4173/?demo=1&screen=detail')
if (!detail.includes('G2 Builders ID') || !detail.includes('gm semua')) throw new Error('detail screen wrong')
const reply = await shot('03-reply.png', 'http://localhost:4173/?demo=1&screen=reply')
if (!reply.includes('On my way')) throw new Error('reply screen wrong')
const sent = await shot('04-sent.png', 'http://localhost:4173/?demo=1&screen=sent')
if (!sent.includes('SENT')) throw new Error('sent screen wrong')
const empty = await shot('05-empty.png', 'http://localhost:4173/?demo=1&screen=empty')
if (!empty.includes('All caught up')) throw new Error('empty screen wrong')
const setup = await shot('06-setup.png', 'http://localhost:4173/')
if (!setup.includes('No bot token yet')) throw new Error('setup screen wrong')

// 2. Live flow against the mock Telegram API (real fetch path, real token).
await page.goto(`http://localhost:4173/?api=${mock.baseUrl}&token=TESTTOKEN`, { waitUntil: 'networkidle' })
await page.locator('#glasses-card', { hasText: '4 UNREAD' }).waitFor({ timeout: 5000 })
console.log('live: summary loaded from mock API')
// Navigate: newest chat is G2 Builders ID; swipe twice to Andi, tap to detail.
await page.locator('button[data-ev="swipeDown"]').click()
await page.locator('button[data-ev="swipeDown"]').click()
await page.locator('button[data-ev="tap"]').click()
await sleep(300)
let card = await page.locator('#glasses-card').innerText()
if (!card.includes('Andi Wijaya')) throw new Error('live: detail did not open Andi')
await page.locator('button[data-ev="tap"]').click() // open reply picker
await sleep(300)
card = await page.locator('#glasses-card').innerText()
if (!card.includes('Reply to Andi')) throw new Error('live: reply picker did not open')
await page.locator('button[data-ev="swipeDown"]').click() // highlight "On my way"
await page.locator('button[data-ev="tap"]').click() // send
await page.locator('#glasses-card', { hasText: 'SENT' }).waitFor({ timeout: 5000 })
card = await page.locator('#glasses-card').innerText()
console.log(`--- live sent ---\n${card}`)
if (mock.received.length !== 1 || mock.received[0].chat_id !== 1001 || mock.received[0].text !== 'On my way') {
  throw new Error(`live: mock did not record the expected sendMessage: ${JSON.stringify(mock.received)}`)
}
console.log('live: mock recorded sendMessage { chat_id: 1001, text: "On my way" }')
// Full page shot for the README.
await page.locator('#preview-wrap').screenshot({ path: path.join(outDir, '07-web-preview-full.png') })

await browser.close()
preview.kill()
await mock.close()
if (/error/i.test(previewStderr)) {
  console.error('vite preview stderr:\n', previewStderr)
  throw new Error('vite preview reported an error')
}
console.log('E2E OK — 6 screen shots + live reply flow verified.')
