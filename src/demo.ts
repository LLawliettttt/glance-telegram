// Canned demo data: 3 chats with unread Telegram messages.
// Used for `?demo=1` and for the unit/e2e tests. No real account needed.

import type { TelegramUpdate } from './telegram.ts'

const NOW = Math.floor(Date.now() / 1000)

export function demoUpdates(): TelegramUpdate[] {
  return [
    {
      update_id: 101,
      message: {
        message_id: 11,
        date: NOW - 14 * 60,
        chat: { id: 1001, type: 'private', first_name: 'Andi', last_name: 'Wijaya', username: 'andiwijaya' },
        from: { id: 1001, first_name: 'Andi', username: 'andiwijaya' },
        text: 'Bro, jadi ikut hackathon besok?',
      },
    },
    {
      update_id: 102,
      message: {
        message_id: 12,
        date: NOW - 12 * 60,
        chat: { id: 1001, type: 'private', first_name: 'Andi', last_name: 'Wijaya', username: 'andiwijaya' },
        from: { id: 1001, first_name: 'Andi', username: 'andiwijaya' },
        text: 'Aku udah daftar, tinggal submit repo-nya.',
      },
    },
    {
      update_id: 103,
      message: {
        message_id: 21,
        date: NOW - 6 * 60,
        chat: { id: 1002, type: 'private', first_name: 'Sari', username: 'sari_dev' },
        from: { id: 1002, first_name: 'Sari', username: 'sari_dev' },
        text: 'kirim filenya ya, yang versi terbaru',
      },
    },
    {
      update_id: 104,
      message: {
        message_id: 31,
        date: NOW - 2 * 60,
        chat: { id: 1003, type: 'group', title: 'G2 Builders ID' },
        from: { id: 1004, first_name: 'Budi', username: 'budi' },
        text: 'gm semua, ada yang udah coba simulator?',
      },
    },
  ]
}

/** A message with no text (sticker/photo) — must be ignored by grouping. */
export function demoNoTextUpdate(): TelegramUpdate {
  return {
    update_id: 105,
    message: {
      message_id: 41,
      date: NOW - 60,
      chat: { id: 1001, type: 'private', first_name: 'Andi', last_name: 'Wijaya' },
      from: { id: 1001, first_name: 'Andi' },
    },
  }
}
