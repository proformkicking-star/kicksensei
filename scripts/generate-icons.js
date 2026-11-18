const zlib = require('zlib');
const fs = require('fs');
const path = require('path');

function crc32(buf) {
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      crc = crc & 1 ? (crc >>> 1) ^ 0xEDB88320 : crc >>> 1;
    }
  }
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

function makeChunk(type, data) {
  const typeBytes = Buffer.from(type, 'ascii');
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBytes, data])), 0);
  return Buffer.concat([len, typeBytes, data, crcBuf]);
}

function createSolidPNG(width, height, r, g, b) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(width, 0);
  ihdrData.writeUInt32BE(height, 4);
  ihdrData[8] = 8;  // bit depth
  ihdrData[9] = 2;  // RGB color type

  const rowLen = width * 3 + 1;
  const raw = Buffer.alloc(rowLen * height);
  for (let y = 0; y < height; y++) {
    raw[y * rowLen] = 0; // filter none
    for (let x = 0; x < width; x++) {
      const o = y * rowLen + 1 + x * 3;
      raw[o] = r; raw[o + 1] = g; raw[o + 2] = b;
    }
  }

  // Draw a rounded foreground "K" shape via colored blocks
  // Simple: draw a lighter inner rect, then a "K" letterform via filled pixels
  const fg = [29, 158, 117]; // #1D9E75
  const pad = Math.round(width * 0.18);
  const kx = Math.round(width * 0.28);
  const ky = Math.round(height * 0.22);
  const kw = Math.round(width * 0.44);
  const kh = Math.round(height * 0.56);
  const sw = Math.round(width * 0.10); // stroke width

  function setPixel(px, py, cr, cg, cb) {
    if (px < 0 || py < 0 || px >= width || py >= height) return;
    const o = py * rowLen + 1 + px * 3;
    raw[o] = cr; raw[o + 1] = cg; raw[o + 2] = cb;
  }

  function fillRect(x1, y1, x2, y2, cr, cg, cb) {
    for (let py = y1; py <= y2; py++)
      for (let px = x1; px <= x2; px++)
        setPixel(px, py, cr, cg, cb);
  }

  // Vertical stem of K
  fillRect(kx, ky, kx + sw - 1, ky + kh - 1, fg[0], fg[1], fg[2]);
  // Upper diagonal arm
  const mid = ky + Math.round(kh / 2);
  for (let i = 0; i < Math.round(kh / 2); i++) {
    const t = i / (kh / 2);
    const px = kx + sw + Math.round(t * kw * 0.55);
    fillRect(px, ky + i, px + sw - 1, ky + i + Math.round(sw * 0.8), fg[0], fg[1], fg[2]);
  }
  // Lower diagonal arm
  for (let i = 0; i < Math.round(kh / 2); i++) {
    const t = i / (kh / 2);
    const px = kx + sw + Math.round(t * kw * 0.55);
    fillRect(px, mid + i, px + sw - 1, mid + i + Math.round(sw * 0.8), fg[0], fg[1], fg[2]);
  }

  // Small accent dot (top right)
  const dotR = Math.round(width * 0.07);
  const dotX = Math.round(width * 0.72);
  const dotY = Math.round(height * 0.28);
  for (let py = dotY - dotR; py <= dotY + dotR; py++)
    for (let px = dotX - dotR; px <= dotX + dotR; px++)
      if ((px - dotX) ** 2 + (py - dotY) ** 2 <= dotR ** 2)
        setPixel(px, py, fg[0], fg[1], fg[2]);

  const compressed = zlib.deflateSync(raw);
  return Buffer.concat([sig, makeChunk('IHDR', ihdrData), makeChunk('IDAT', compressed), makeChunk('IEND', Buffer.alloc(0))]);
}

// #085041 = rgb(8, 80, 65)
const [r, g, b] = [8, 80, 65];
const publicDir = path.join(__dirname, '..', 'public');

fs.writeFileSync(path.join(publicDir, 'icons', 'icon-192.png'), createSolidPNG(192, 192, r, g, b));
fs.writeFileSync(path.join(publicDir, 'icons', 'icon-512.png'), createSolidPNG(512, 512, r, g, b));
fs.writeFileSync(path.join(publicDir, 'apple-touch-icon.png'), createSolidPNG(180, 180, r, g, b));
fs.writeFileSync(path.join(publicDir, 'favicon.png'), createSolidPNG(32, 32, r, g, b));
console.log('Icons generated.');
