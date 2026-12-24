import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

const __dirname = dirname(fileURLToPath(import.meta.url));
const iconsDir = resolve(__dirname, '../public/icons');
mkdirSync(iconsDir, { recursive: true });

function crc32(buffer) {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i++) {
    crc ^= buffer[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([length, typeBuf, data, crcBuf]);
}

function createPriceLensIcon(size) {
  const raw = Buffer.alloc(size * (size * 4 + 1));

  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0; // PNG filter type: None

    for (let x = 0; x < size; x++) {
      const px = rowStart + 1 + x * 4;
      const nx = x / (size - 1);
      const ny = y / (size - 1);

      // Rounded square mask
      const cornerRadius = 0.24;
      const dx = Math.max(0, Math.abs(nx - 0.5) - (0.5 - cornerRadius));
      const dy = Math.max(0, Math.abs(ny - 0.5) - (0.5 - cornerRadius));
      const cornerDist = Math.hypot(dx, dy);

      if (cornerDist > cornerRadius) {
        raw[px] = 0;
        raw[px + 1] = 0;
        raw[px + 2] = 0;
        raw[px + 3] = 0;
        continue;
      }

      // Smooth indigo -> teal gradient background
      const t = nx * 0.6 + ny * 0.4;
      let r = Math.round(79 * (1 - t) + 13 * t);
      let g = Math.round(70 * (1 - t) + 148 * t);
      let b = Math.round(229 * (1 - t) + 136 * t);

      // Crisp magnifying-lens ring + handle in white
      const distCenter = Math.hypot(nx - 0.44, ny - 0.44);
      const onRing = distCenter >= 0.17 && distCenter <= 0.26;

      // Diagonal handle from bottom-right of ring
      const hx = nx - 0.62;
      const hy = ny - 0.62;
      const proj = (hx + hy) / Math.SQRT2;
      const perp = Math.abs(hx - hy) / Math.SQRT2;
      const onHandle = proj >= -0.02 && proj <= 0.22 && perp <= 0.055;

      // Inner spark / price dot
      const onDot = distCenter <= 0.08;

      if (onRing || onHandle || onDot) {
        r = 255;
        g = 255;
        b = 255;
      }

      raw[px] = r;
      raw[px + 1] = g;
      raw[px + 2] = b;
      raw[px + 3] = 255;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const idat = deflateSync(raw, { level: 9 });
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

for (const size of [16, 32, 48, 128]) {
  const target = resolve(iconsDir, `icon${size}.png`);
  writeFileSync(target, createPriceLensIcon(size));
  console.log(`Generated ${target}`);
}
