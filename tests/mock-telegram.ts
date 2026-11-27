// Local mock of the Telegram Bot API for tests and the demo video.
// Implements only getUpdates + sendMessage, with canned updates.

import http from 'node:http'
import { demoNoTextUpdate, demoUpdates } from '../src/demo.ts'

export type RecordedSend = { chat_id: number; text: string }

export function startMockTelegram(port = 0) {
  const received: RecordedSend[] = []
  let failNext = false
  const server = http.createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1')
    // The real api.telegram.org is CORS-enabled; mimic it so the browser
    // fetch path works end to end.
    res.setHeader('Access-Control-Allow-Origin', '*')
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
    if (req.method === 'OPTIONS') {
      res.writeHead(204)
      res.end()
      return
    }
    const send = (code: number, body: unknown) => {
      res.writeHead(code, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify(body))
    }
    if (failNext) {
      failNext = false
      send(500, { ok: false, description: 'mock failure' })
      return
    }
    if (url.pathname.endsWith('/getUpdates')) {
      const offset = Number(url.searchParams.get('offset') ?? '0')
      const result = demoUpdates().filter((u) => u.update_id >= offset)
      send(200, { ok: true, result })
      return
    }
    if (url.pathname.endsWith('/sendMessage')) {
      let raw = ''
      req.on('data', (chunk) => { raw += chunk })
      req.on('end', () => {
        try {
          const body = JSON.parse(raw) as RecordedSend
          received.push(body)
          send(200, { ok: true, result: { message_id: 999, chat: { id: body.chat_id }, text: body.text } })
        } catch {
          send(400, { ok: false, description: 'bad json' })
        }
      })
      return
    }
    send(404, { ok: false, description: 'not found' })
  })
  return new Promise<{
    baseUrl: string
    received: RecordedSend[]
    failNextRequest: () => void
    noTextUpdate: () => unknown
    close: () => Promise<void>
  }>((resolve) => {
    server.listen(port, '127.0.0.1', () => {
      const address = server.address()
      const port = typeof address === 'object' && address ? address.port : 0
      resolve({
        baseUrl: `http://127.0.0.1:${port}`,
        received,
        failNextRequest: () => { failNext = true },
        noTextUpdate: () => demoNoTextUpdate(),
        close: () => new Promise<void>((done) => server.close(() => done())),
      })
    })
  })
}
