import test from 'node:test'
import assert from 'node:assert/strict'
import {
  groupUnread,
  renderDetail,
  renderError,
  renderReply,
  renderSent,
  renderSetup,
  renderSummary,
  timeLabel,
  truncate,
} from '../src/summary.ts'
import { demoNoTextUpdate, demoUpdates } from '../src/demo.ts'

test('truncate keeps short text and cuts long text at a word boundary', () => {
  assert.equal(truncate('hello world', 20), 'hello world')
  assert.equal(truncate('hello world this is long', 12), 'hello world…')
  assert.ok(truncate('a'.repeat(100), 10).length <= 10)
})

test('timeLabel returns HH:MM', () => {
  assert.match(timeLabel(1795776000), /^\d{2}:\d{2}$/)
})

test('groupUnread groups 4 demo updates into 3 chats, newest first', () => {
  const threads = groupUnread(demoUpdates())
  assert.equal(threads.length, 3)
  assert.equal(threads[0].title, 'G2 Builders ID') // newest message
  assert.equal(threads[1].title, 'Sari')
  assert.equal(threads[2].title, 'Andi Wijaya')
  assert.equal(threads[2].unread, 2)
  assert.equal(threads[2].messages.length, 2)
})

test('groupUnread ignores messages without text (sticker/photo)', () => {
  const threads = groupUnread([...demoUpdates(), demoNoTextUpdate()])
  assert.equal(threads.length, 3)
  assert.equal(threads[2].unread, 2)
})

test('renderSummary fits the 576x288 canvas: at most 12 lines, 40 chars each', () => {
  const threads = groupUnread(demoUpdates())
  const text = renderSummary(threads, 0)
  const lines = text.split('\n')
  assert.ok(lines.length <= 12, `summary has ${lines.length} lines`)
  for (const line of lines) assert.ok(line.length <= 40, `line too long: ${line}`)
})

test('renderSummary shows count, names, preview and selection marker', () => {
  const threads = groupUnread(demoUpdates())
  const text = renderSummary(threads, 1)
  assert.match(text, /TELEGRAM - 4 UNREAD/)
  assert.match(text, /> Sari \(1\)/)
  assert.match(text, /Andi Wijaya \(2\)/)
  assert.match(text, /G2 Builders ID \(1\)/)
  assert.ok(text.length <= 1000, `summary too long: ${text.length}`)
})

test('renderSummary empty state', () => {
  const text = renderSummary([], 0)
  assert.match(text, /All caught up/)
  assert.match(text, /No unread messages/)
})

test('renderDetail shows last 2 messages with sender and time', () => {
  const threads = groupUnread(demoUpdates())
  const andi = threads.find((t) => t.title === 'Andi Wijaya')
  assert.ok(andi)
  const text = renderDetail(andi)
  assert.match(text, /Andi Wijaya/)
  assert.match(text, /jadi ikut hackathon/)
  assert.match(text, /tinggal submit repo/)
  assert.ok(text.length <= 1000, `detail too long: ${text.length}`)
})

test('renderReply lists the 3 quick replies with a selection marker', () => {
  const threads = groupUnread(demoUpdates())
  const text = renderReply(threads[0], 2)
  assert.match(text, /> Thanks!/)
  assert.match(text, /OK/)
  assert.match(text, /On my way/)
})

test('renderSent confirms the reply and remaining count', () => {
  assert.match(renderSent('Sari', 'OK', 3), /To Sari:/)
  assert.match(renderSent('Sari', 'OK', 3), /"OK"/)
  assert.match(renderSent('Sari', 'OK', 3), /3 unread left/)
  assert.match(renderSent('Sari', 'OK', 0), /All caught up/)
})

test('renderSetup and renderError are short and actionable', () => {
  assert.match(renderSetup(), /No bot token yet/)
  assert.match(renderError('getUpdates failed: HTTP 500'), /Could not reach Telegram/)
})
