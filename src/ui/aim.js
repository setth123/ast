// "Just aimed at it" detection for the haptic tick. Pure: no DOM.
//
// The compass shakes by a degree or so, so a single threshold would buzz continuously at its edge.
// Two thresholds (hysteresis): it fires when the angle first falls under `enter`, and only fires
// again after the angle has gone above `leave` and come back.

export const AIM_ENTER_DEG = 1.5;
export const AIM_LEAVE_DEG = 4;

export function createAimDetector({ enter = AIM_ENTER_DEG, leave = AIM_LEAVE_DEG } = {}) {
  let state = 'unknown'; // 'unknown' until the first sample, then 'inside' or 'outside'
  return {
    // separationDeg: angle between where the phone points and the target, or null when there is nothing
    // to aim at (no target, below the horizon, not in sensor mode). Returns true on the moment of arrival.
    update(separationDeg) {
      if (separationDeg === null || separationDeg === undefined || Number.isNaN(separationDeg)) {
        state = 'unknown';
        return false;
      }
      if (state === 'unknown') {
        // Already pointing at it when we first look: that is not an arrival, so no buzz.
        state = separationDeg <= enter ? 'inside' : 'outside';
        return false;
      }
      if (state === 'outside' && separationDeg <= enter) {
        state = 'inside';
        return true;
      }
      if (state === 'inside' && separationDeg > leave) state = 'outside';
      return false;
    },
    // Forget everything (new target, new mode, new time): the next sample is a fresh start.
    reset() { state = 'unknown'; },
  };
}
