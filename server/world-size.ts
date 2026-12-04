// The size of the world. Change these two numbers to make it bigger or smaller: the
// running world is stretched to the new size on the next start, nothing is lost.
export const WORLD_WIDTH = 1440;
export const WORLD_HEIGHT = 960;
/** Most creatures the world holds: one per 1,500 square units or so. */
export const CAP = Math.round((WORLD_WIDTH * WORLD_HEIGHT) / 1536);
/** How many times a second the world steps. */
export const TICKS_PER_SECOND = 25;
