import test from 'node:test'
import assert from 'node:assert/strict'
import { fetchUpdates, sendMessage } from '../src/telegram.ts'
import { startMockTelegram } from './mock-telegram.ts'

const TOKEN = 'TESTTOKEN'

test('fetchUpdates returns the 4 canned demo updates from the mock server', async () => {
  const mock = await startMockTelegram()
  try {
    const updates = await fetchUpdates(mock.baseUrl, TOKEN, undefined, fetch)
    assert.equal(updates.length, 4)
    assert.equal(updates[0].message?.text, 'Bro, jadi ikut hackathon besok?')
  } finally {
    await mock.close()
  }
})

test('fetchUpdates with offset only returns newer updates', async () => {
  const mock = await startMockTelegram()
  try {
    const updates = await fetchUpdates(mock.baseUrl, TOKEN, 103, fetch)
    assert.equal(updates.length, 2)
    assert.equal(updates[0].update_id, 103)
  } finally {
    await mock.close()
  }
})

test('sendMessage posts chat_id + text and the mock records it', async () => {
  const mock = await startMockTelegram()
  try {
    const ok = await sendMessage(mock.baseUrl, TOKEN, 1002, 'OK', fetch)
    assert.equal(ok, true)
    assert.deepEqual(mock.received, [{ chat_id: 1002, text: 'OK' }])
  } finally {
    await mock.close()
  }
})

test('fetchUpdates throws a clear error when the server fails', async () => {
  const mock = await startMockTelegram()
  try {
    mock.failNextRequest()
    await assert.rejects(fetchUpdates(mock.baseUrl, TOKEN, undefined, fetch), /HTTP 500/)
  } finally {
    await mock.close()
  }
})
