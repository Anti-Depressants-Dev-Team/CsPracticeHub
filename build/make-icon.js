/**
 * Generates build/icon.ico (+ icon.png) with no image dependencies:
 * signed-distance-field rendering -> RGBA -> PNG (zlib) -> ICO container.
 *
 * Run with: npm run icon
 */
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const SIZES = [16, 24, 32, 48, 64, 128, 256];
const SS = 3; // supersampling factor per axis

/* ---------- colour helpers (sRGB 0-255) ---------- */
const BG_TOP = [18, 10, 32];
const BG_BOTTOM = [5, 3, 10];
const PURPLE_TOP = [201, 139, 255];
const PURPLE_BOTTOM = [124, 58, 237];
const RIM = [168, 85, 247];

const mix = (a, b, t) => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

/* ---------- 2D signed distance fields (unit space, -1..1) ---------- */
function sdRoundedBox(x, y, halfSize, radius) {
  const qx = Math.abs(x) - halfSize + radius;
  const qy = Math.abs(y) - halfSize + radius;
  const outside = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
  return outside + Math.min(Math.max(qx, qy), 0) - radius;
}

// Pointy-top hexagon (vertices at 12 and 6 o'clock).
function sdHexagon(x, y, r) {
  const kx = -0.8660254038;
  const ky = 0.5;
  const kz = 0.5773502692;
  let px = Math.abs(y); // swap axes -> pointy top
  let py = Math.abs(x);
  const d = Math.min(kx * px + ky * py, 0);
  px -= 2 * d * kx;
  py -= 2 * d * ky;
  px -= Math.max(-kz * r, Math.min(kz * r, px));
  py -= r;
  return Math.hypot(px, py) * Math.sign(py);
}

/** Anti-aliased coverage: 1 inside, 0 outside, smooth across `w` units. */
const cover = (d, w) => Math.min(1, Math.max(0, 0.5 - d / w));

/** Paint one supersample point; returns [r, g, b, a] premultiplied-free. */
function sample(x, y) {
  const aa = 2 / (256 * SS); // edge softness in unit space

  // --- tile background ---
  const tile = cover(sdRoundedBox(x, y, 0.98, 0.42), aa);
  if (tile <= 0) return [0, 0, 0, 0];

  const t = (y + 1) / 2;
  let col = mix(BG_TOP, BG_BOTTOM, t);
  let alpha = tile;

  // --- purple rim on the tile edge ---
  const rimD = Math.abs(sdRoundedBox(x, y, 0.98, 0.42) + 0.045) - 0.03;
  const rim = cover(rimD, aa) * 0.85;
  col = mix(col, RIM, rim);

  // --- purple glow behind the mark ---
  const glow = Math.max(0, 1 - Math.hypot(x, y) / 0.95) ** 2.2;
  col = mix(col, [88, 28, 135], glow * 0.55);

  // --- hexagon outline ---
  const hex = Math.abs(sdHexagon(x, y, 0.62)) - 0.075;
  const hexA = cover(hex, aa);
  col = mix(col, mix(PURPLE_TOP, PURPLE_BOTTOM, t), hexA);

  // --- centre core ---
  const core = cover(Math.hypot(x, y) - 0.19, aa);
  col = mix(col, mix(PURPLE_TOP, PURPLE_BOTTOM, t), core);

  alpha = Math.max(alpha, Math.max(hexA, core));
  return [col[0], col[1], col[2], alpha * 255];
}

function renderRGBA(size) {
  const buf = Buffer.alloc(size * size * 4);
  const step = 2 / (size * SS);
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const x = -1 + (px * SS + sx + 0.5) * step;
          const y = -1 + (py * SS + sy + 0.5) * step;
          const s = sample(x, y);
          r += s[0] * s[3];
          g += s[1] * s[3];
          b += s[2] * s[3];
          a += s[3];
        }
      }
      const i = (py * size + px) * 4;
      if (a > 0) {
        buf[i] = Math.round(r / a);
        buf[i + 1] = Math.round(g / a);
        buf[i + 2] = Math.round(b / a);
      }
      buf[i + 3] = Math.round(a / (SS * SS));
    }
  }
  return buf;
}

/* ---------- minimal PNG encoder ---------- */
const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function encodePNG(rgba, size) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // colour type: RGBA
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0; // filter: none
    rgba.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/* ---------- ICO container (PNG-compressed entries, Vista+) ---------- */
function buildICO(images) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(images.length, 4);

  const entries = [];
  let offset = 6 + images.length * 16;
  for (const img of images) {
    const e = Buffer.alloc(16);
    e[0] = img.size >= 256 ? 0 : img.size;
    e[1] = img.size >= 256 ? 0 : img.size;
    e.writeUInt16LE(1, 4); // colour planes
    e.writeUInt16LE(32, 6); // bits per pixel
    e.writeUInt32LE(img.png.length, 8);
    e.writeUInt32LE(offset, 12);
    entries.push(e);
    offset += img.png.length;
  }
  return Buffer.concat([header, ...entries, ...images.map((i) => i.png)]);
}

const images = SIZES.map((size) => ({ size, png: encodePNG(renderRGBA(size), size) }));
const out = path.join(__dirname, 'icon.ico');
fs.writeFileSync(out, buildICO(images));
fs.writeFileSync(path.join(__dirname, 'icon.png'), images[images.length - 1].png);
console.log(`icon.ico  ${SIZES.join(', ')}px  (${fs.statSync(out).size} bytes)`);
