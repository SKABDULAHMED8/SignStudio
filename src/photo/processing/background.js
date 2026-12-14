const MAX_PIXELS = 8_000_000;
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));

function validateImage(imageData) {
  const { width, height, data } = imageData ?? {};
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 ||
      !data || data.length !== width * height * 4) {
    throw new TypeError('Image pixel buffer dimensions are invalid.');
  }
  if (width * height > MAX_PIXELS) throw new RangeError('Image is too large for the local photo editor. Choose an image up to 8 megapixels.');
}

function median(values) {
  values.sort((a, b) => a - b);
  const middle = Math.floor(values.length / 2);
  return values.length % 2 ? values[middle] : (values[middle - 1] + values[middle]) / 2;
}

export function estimateEdgeColor(imageData) {
  validateImage(imageData);
  const { width, height, data } = imageData;
  const channels = [[], [], []];
  const stride = Math.max(1, Math.floor((2 * width + 2 * height) / 4096));
  const add = index => {
    const offset = index * 4;
    if (data[offset + 3] < 16) return;
    for (let channel = 0; channel < 3; channel++) channels[channel].push(data[offset + channel]);
  };
  for (let x = 0; x < width; x += stride) { add(x); add((height - 1) * width + x); }
  for (let y = stride; y < height - 1; y += stride) { add(y * width); add(y * width + width - 1); }
  if (!channels[0].length) throw new Error('No visible image background was found along the edges.');
  return channels.map(median);
}

function colorDistance(data, offset, edge) {
  const red = data[offset] - edge[0];
  const green = data[offset + 1] - edge[1];
  const blue = data[offset + 2] - edge[2];
  return Math.sqrt(red * red + green * green + blue * blue);
}

/**
 * Removes a flat background connected to the outer image edge. This is a local
 * segmentation aid, not semantic AI selection. Enclosed holes stay untouched.
 * @param {{width:number,height:number,data:Uint8ClampedArray}} imageData
 * @param {{tolerance?:number,feather?:number}} options
 */
export function removeEdgeBackground(imageData, options = {}) {
  validateImage(imageData);
  const tolerance = options.tolerance ?? 34;
  const feather = options.feather ?? 18;
  if (!Number.isFinite(tolerance) || tolerance < 0 || tolerance > 220) throw new RangeError('Background tolerance must be between 0 and 220.');
  if (!Number.isFinite(feather) || feather < 0 || feather > 120) throw new RangeError('Background feather must be between 0 and 120.');
  const { width, height, data } = imageData;
  const edge = estimateEdgeColor(imageData);
  const pixels = width * height;
  const visited = new Uint8Array(pixels);
  const queue = new Uint32Array(pixels);
  let head = 0, tail = 0;
  const maxDistance = tolerance + feather;
  const enqueue = pixel => {
    if (visited[pixel]) return;
    visited[pixel] = 1;
    const offset = pixel * 4;
    if (data[offset + 3] === 0 || colorDistance(data, offset, edge) > maxDistance) return;
    queue[tail++] = pixel;
  };
  for (let x = 0; x < width; x++) { enqueue(x); enqueue((height - 1) * width + x); }
  for (let y = 1; y < height - 1; y++) { enqueue(y * width); enqueue(y * width + width - 1); }
  while (head < tail) {
    const pixel = queue[head++];
    const x = pixel % width, y = Math.floor(pixel / width);
    if (x > 0) enqueue(pixel - 1);
    if (x + 1 < width) enqueue(pixel + 1);
    if (y > 0) enqueue(pixel - width);
    if (y + 1 < height) enqueue(pixel + width);
  }
  const output = new Uint8ClampedArray(data);
  for (let i = 0; i < tail; i++) {
    const pixel = queue[i], offset = pixel * 4;
    const distance = colorDistance(data, offset, edge);
    const remaining = feather === 0 ? (distance > tolerance ? 1 : 0) : clamp((distance - tolerance) / feather, 0, 1);
    output[offset + 3] = Math.round(data[offset + 3] * remaining);
  }
  return { width, height, data: output, edgeColor: edge };
}
