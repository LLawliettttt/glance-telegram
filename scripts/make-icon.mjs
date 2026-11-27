// Generate public/icon.png — a 24x24 greyscale "G" for Glance.
// Pure Node (zlib + a hand-rolled CRC32): no image dependencies.
// Background is 244 (#F4F4F4), the Even Hub paper color: the portal
// requires pixel 0,0 to be #F4F4F4 at full opacity (or fully
// transparent), and the icon must have no anti-aliasing (hard edges only).
import fs from 'node:fs'
import zlib from 'node:zlib'

const ART = [
  '......##########......',
  '....##############....',
  '...####......####.....',
  '...###........###.....',
  '...###................',
  '...###................',
  '...###.....######.....',
  '...###.....######.....',
  '...###.........###....',
  '...###.........###....',
  '...####......####.....',
  '....##############....',
  '......##########......',
]
const SIZE = 24
const topPad = Math.floor((SIZE - ART.length) / 2)

const crcTable = []
for (let n = 0; n < 256; n++) {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  crcTable[n] = c >>> 0
}
function crc32(buf) {
  let c = 0xffffffff
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([len, body, crc])
}

const raw = []
for (let y = 0; y < SIZE; y++) {
  raw.push(0) // filter: none
  const row = ART[y - topPad] ?? ''
  for (let x = 0; x < SIZE; x++) {
    raw.push(row[x] === '#' ? 0 : 244)
  }
}
const ihdr = Buffer.alloc(13)
ihdr.writeUInt32BE(SIZE, 0)
ihdr.writeUInt32BE(SIZE, 4)
ihdr[8] = 8 // bit depth
ihdr[9] = 0 // color type: greyscale
ihdr[10] = 0
ihdr[11] = 0
ihdr[12] = 0

const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', ihdr),
  chunk('IDAT', zlib.deflateSync(Buffer.from(raw))),
  chunk('IEND', Buffer.alloc(0)),
])
fs.mkdirSync(new URL('../public', import.meta.url), { recursive: true })
fs.writeFileSync(new URL('../public/icon.png', import.meta.url), png)
console.log('wrote public/icon.png', png.length, 'bytes')
