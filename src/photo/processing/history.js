function cloneSnapshot(snapshot) {
  const imageData = snapshot?.imageData;
  if (!Number.isInteger(imageData?.width) || !Number.isInteger(imageData?.height) ||
      imageData.width < 1 || imageData.height < 1 ||
      !imageData.data || imageData.data.length !== imageData.width * imageData.height * 4) {
    throw new TypeError('History image snapshot is invalid.');
  }
  if (!Array.isArray(snapshot.transforms)) {
    throw new TypeError('History transform state must be an array.');
  }
  return {
    imageData: {
      width: imageData.width,
      height: imageData.height,
      data: new Uint8ClampedArray(imageData.data)
    },
    transforms: snapshot.transforms.map(operation => ({ ...operation }))
  };
}

/**
 * Pixel history has a byte budget instead of a fixed number of full-size frames.
 * It drops the oldest undo states first and never stores mutable canvas buffers.
 */
export class ImageHistory {
  constructor(maxBytes = 64 * 1024 * 1024) {
    if (!Number.isSafeInteger(maxBytes) || maxBytes < 4) {
      throw new RangeError('History budget must be at least 4 bytes.');
    }
    this.maxBytes = maxBytes;
    this.entries = [];
    this.cursor = -1;
    this.bytes = 0;
  }

  get canUndo() { return this.cursor > 0; }
  get canRedo() { return this.cursor >= 0 && this.cursor < this.entries.length - 1; }
  get snapshotCount() { return this.entries.length; }

  reset(snapshot) {
    this.entries = [];
    this.cursor = -1;
    this.bytes = 0;
    this.push(snapshot);
  }

  push(snapshot) {
    const copy = cloneSnapshot(snapshot);
    const size = copy.imageData.data.byteLength;
    if (size > this.maxBytes) {
      throw new RangeError('This image is larger than the available undo history budget.');
    }
    while (this.entries.length - 1 > this.cursor) {
      const removed = this.entries.pop();
      this.bytes -= removed.imageData.data.byteLength;
    }
    this.entries.push(copy);
    this.bytes += size;
    this.cursor = this.entries.length - 1;

    while (this.bytes > this.maxBytes && this.entries.length > 1) {
      const removed = this.entries.shift();
      this.bytes -= removed.imageData.data.byteLength;
      this.cursor -= 1;
    }
    return copy;
  }

  undo() {
    if (!this.canUndo) return null;
    this.cursor -= 1;
    return this.entries[this.cursor];
  }

  redo() {
    if (!this.canRedo) return null;
    this.cursor += 1;
    return this.entries[this.cursor];
  }
}
