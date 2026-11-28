function copy(value) { return structuredClone(value); }
export function createEditorHistory(initialState = [], limit = 100) {
  if (!Number.isInteger(limit) || limit < 1) throw new RangeError('History limit must be a positive integer.');
  let entries = [copy(initialState)], cursor = 0;
  return {
    push(state) {
      entries = entries.slice(0, cursor + 1);
      entries.push(copy(state));
      if (entries.length > limit + 1) entries.shift();
      cursor = entries.length - 1;
      return copy(entries[cursor]);
    },
    undo() { if (cursor === 0) return null; cursor -= 1; return copy(entries[cursor]); },
    redo() { if (cursor >= entries.length - 1) return null; cursor += 1; return copy(entries[cursor]); },
    reset(state = []) { entries = [copy(state)]; cursor = 0; },
    getState() { return copy(entries[cursor]); },
    get canUndo() { return cursor > 0; },
    get canRedo() { return cursor < entries.length - 1; },
    get length() { return entries.length - 1; }
  };
}
