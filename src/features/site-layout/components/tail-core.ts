export const TAIL_SOURCE_WIDTH = 960;
const LIGHT_STEP = 8;
const OFFSET_CYCLE = TAIL_SOURCE_WIDTH / LIGHT_STEP;
const OFFSET_STRIDE = 43;

// 43 is coprime with 120, so consecutive rows visit every light phase once.
export const deterministicOffset = (index: number): number =>
  (((index % OFFSET_CYCLE) * OFFSET_STRIDE) % OFFSET_CYCLE) * LIGHT_STEP;

export const tailRowCount = (height: number, rowHeight: number): number =>
  rowHeight > 0 && height > 0 ? Math.ceil(height / rowHeight) : 1;
