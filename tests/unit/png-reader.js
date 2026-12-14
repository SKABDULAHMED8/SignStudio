// Minimal PNG decoder for tests (8-bit RGB/RGBA, grey and palette, non-interlaced).
// Uses only node:zlib, so tests need no image library.
import { inflateSync } from 'node:zlib';

const CHANNELS = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };
const SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10];

function unfilter(data, width, height, bpp) {
  const stride = width * bpp;
  const out = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const type = data[y * (stride + 1)];
    const row = data.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    const prev = y ? out.subarray((y - 1) * stride, y * stride) : Buffer.alloc(stride);
    const cur = out.subarray(y * stride, (y + 1) * stride);
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? cur[x - bpp] : 0, b = prev[x], c = x >= bpp ? prev[x - bpp] : 0;
      let value = row[x];
      if (type === 1) value += a;
      else if (type === 2) value += b;
      else if (type === 3) value += (a + b) >> 1;
      else if (type === 4) { const p = a + b - c; const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); value += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      cur[x] = value & 255;
    }
  }
  return out;
}

export const PNG = {
  read(buffer) {
    if (!SIGNATURE.every((byte, i) => buffer[i] === byte)) throw new Error('not a PNG');
    let offset = 8, width, height, depth, colour, interlace, palette, transparency;
    const idat = [];
    while (offset < buffer.length) {
      const length = buffer.readUInt32BE(offset);
      const type = buffer.toString('ascii', offset + 4, offset + 8);
      const body = buffer.subarray(offset + 8, offset + 8 + length);
      if (type === 'IHDR') { width = body.readUInt32BE(0); height = body.readUInt32BE(4); depth = body[8]; colour = body[9]; interlace = body[12]; }
      else if (type === 'PLTE') palette = body;
      else if (type === 'tRNS') transparency = body;
      else if (type === 'IDAT') idat.push(body);
      else if (type === 'IEND') break;
      offset += length + 12;
    }
    if (depth !== 8 || interlace) throw new Error(`unsupported PNG (depth ${depth}, interlace ${interlace})`);
    const channels = CHANNELS[colour];
    const raw = unfilter(inflateSync(Buffer.concat(idat)), width, height, channels);
    const pixel = (x, y) => {
      const i = (y * width + x) * channels;
      switch (colour) {
        case 6: return [raw[i], raw[i + 1], raw[i + 2], raw[i + 3]];
        case 2: return [raw[i], raw[i + 1], raw[i + 2], 255];
        case 4: return [raw[i], raw[i], raw[i], raw[i + 1]];
        case 0: return [raw[i], raw[i], raw[i], 255];
        case 3: { const p = raw[i]; return [palette[p * 3], palette[p * 3 + 1], palette[p * 3 + 2], transparency && p < transparency.length ? transparency[p] : 255]; }
        default: throw new Error('unknown colour type');
      }
    };
    return {
      width, height, pixel,
      /** Sum of alpha values over rows [from, to). */
      alphaInRows(from, to) {
        let total = 0;
        for (let y = from; y < to; y++) for (let x = 0; x < width; x++) total += pixel(x, y)[3];
        return total;
      }
    };
  }
};
