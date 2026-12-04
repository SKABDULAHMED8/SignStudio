const MAX_PIXELS = 8_000_000;

function validateImageData(imageData) {
  const { width, height, data } = imageData ?? {};
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 ||
      !data || data.length !== width * height * 4) {
    throw new TypeError('Image pixel data is invalid.');
  }
  if (width * height > MAX_PIXELS) {
    throw new RangeError('The transformed image exceeds the 8-megapixel limit.');
  }
}

function validateCrop(crop, width, height) {
  const values = ['x', 'y', 'width', 'height'].map(key => crop?.[key]);
  if (!values.every(Number.isInteger)) {
    throw new TypeError('Crop coordinates must use whole image pixels.');
  }
  const [x, y, cropWidth, cropHeight] = values;
  if (x < 0 || y < 0 || cropWidth < 1 || cropHeight < 1 ||
      x + cropWidth > width || y + cropHeight > height) {
    throw new RangeError('The crop selection is outside the image.');
  }
  return { x, y, width: cropWidth, height: cropHeight };
}

/**
 * Apply one immutable pixel transform. Rotation is clockwise. Crop coordinates
 * refer to the image as it exists immediately before this operation.
 */
export function transformImageData(imageData, operation) {
  validateImageData(imageData);
  const { width, height, data } = imageData;
  const type = operation?.type;
  let crop = { x: 0, y: 0, width, height };
  let rotation = 0;
  let flipX = false;
  let flipY = false;

  if (type === 'crop') {
    crop = validateCrop(operation, width, height);
  } else if (type === 'rotate') {
    rotation = operation.degrees;
    if (![90, 180, 270].includes(rotation)) {
      throw new RangeError('Rotation must be 90, 180 or 270 degrees.');
    }
  } else if (type === 'flip') {
    if (operation.axis === 'horizontal') flipX = true;
    else if (operation.axis === 'vertical') flipY = true;
    else throw new TypeError('Flip axis must be horizontal or vertical.');
  } else {
    throw new TypeError('Unsupported image transform.');
  }

  const outputWidth = rotation === 90 || rotation === 270 ? crop.height : crop.width;
  const outputHeight = rotation === 90 || rotation === 270 ? crop.width : crop.height;
  if (outputWidth * outputHeight > MAX_PIXELS) {
    throw new RangeError('The transformed image exceeds the 8-megapixel limit.');
  }
  const output = new Uint8ClampedArray(outputWidth * outputHeight * 4);

  for (let y = 0; y < crop.height; y++) {
    for (let x = 0; x < crop.width; x++) {
      const sourceX = crop.x + x;
      const sourceY = crop.y + y;
      const localX = flipX ? crop.width - 1 - x : x;
      const localY = flipY ? crop.height - 1 - y : y;
      let targetX = localX;
      let targetY = localY;
      if (rotation === 90) {
        targetX = crop.height - 1 - localY;
        targetY = localX;
      } else if (rotation === 180) {
        targetX = crop.width - 1 - localX;
        targetY = crop.height - 1 - localY;
      } else if (rotation === 270) {
        targetX = localY;
        targetY = crop.width - 1 - localX;
      }
      const sourceOffset = (sourceY * width + sourceX) * 4;
      const targetOffset = (targetY * outputWidth + targetX) * 4;
      output.set(data.subarray(sourceOffset, sourceOffset + 4), targetOffset);
    }
  }
  return { width: outputWidth, height: outputHeight, data: output };
}

/** Apply a sequence of pixel transforms in the order in which the user chose them. */
export function applyTransformPipeline(imageData, operations = []) {
  if (!Array.isArray(operations)) throw new TypeError('Transform pipeline must be an array.');
  return operations.reduce((current, operation) => transformImageData(current, operation), {
    width: imageData?.width,
    height: imageData?.height,
    data: new Uint8ClampedArray(imageData?.data ?? [])
  });
}
