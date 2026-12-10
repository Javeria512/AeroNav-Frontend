/**
 * mapGestures.js
 * ---------------------------------------------------------------
 * Small helpers shared by the two maps (SlippyMap on "Select area" and
 * MapPreview on Route / Replay / Report) for finger gestures:
 *   - readTouches   → where the fingers are inside the map box
 *   - startAnimation→ runs a step function once per screen frame
 *   - startGlide    → lets the map slide on a little after a quick drag
 */

export const TAP_DISTANCE = 8; // a finger that moves less than this (points) is a tap
export const TAP_MS = 300; // ... and that lifts within this time
export const DOUBLE_TAP_MS = 300; // two taps closer than this = double tap

// Fastest glide in points per frame. The glide slows down by 10 % per
// frame, so it travels about 10 × its speed: at most ~200 points.
const MAX_GLIDE_SPEED = 20;
const FRAME_MS = 16.7;

/**
 * readTouches(nativeEvent, offset)
 * The fingers of a touch event inside the map box.
 *   offset → page position of the box's top-left corner
 * Returns { count, x, y, dist }:
 *   count → 1 or 2 (a third finger is ignored)
 *   x, y  → middle point of the fingers, in points inside the box
 *   dist  → distance between the two fingers (1 with one finger)
 */
export function readTouches(nativeEvent, offset) {
  let touches = nativeEvent.touches || [];
  if (touches.length === 0) {
    // The last finger has just been lifted
    touches = nativeEvent.changedTouches || [nativeEvent];
  }
  touches = touches.slice(0, 2);
  let x = 0;
  let y = 0;
  touches.forEach(t => {
    x += t.pageX;
    y += t.pageY;
  });
  let dist = 1;
  if (touches.length === 2) {
    dist = Math.max(
      1,
      Math.hypot(
        touches[0].pageX - touches[1].pageX,
        touches[0].pageY - touches[1].pageY,
      ),
    );
  }
  return {
    count: touches.length,
    x: x / touches.length - offset.x,
    y: y / touches.length - offset.y,
    dist,
  };
}

/**
 * boxOffset(nativeEvent)
 * Page position of the map box, from the first touch. Only correct when
 * the touch landed on the box itself (the tiles and drawings under the
 * finger have pointerEvents "none").
 */
export function boxOffset(nativeEvent) {
  return {
    x: nativeEvent.pageX - nativeEvent.locationX,
    y: nativeEvent.pageY - nativeEvent.locationY,
  };
}

/**
 * startAnimation(step)
 * Calls step() once per frame until it returns false.
 * Returns a function that stops the animation.
 */
export function startAnimation(step) {
  let frame = requestAnimationFrame(function tick() {
    if (step() !== false) {
      frame = requestAnimationFrame(tick);
    }
  });
  return () => cancelAnimationFrame(frame);
}

/**
 * startGlide(vx, vy, panBy)
 * Keeps the map moving after the finger is lifted, slowing down.
 *   vx, vy → finger speed when lifted (points per millisecond,
 *            as PanResponder's gestureState gives it)
 *   panBy  → function(dx, dy) that moves the map by some points
 * Returns a function that stops the glide.
 */
export function startGlide(vx, vy, panBy) {
  let x = vx * FRAME_MS;
  let y = vy * FRAME_MS;
  const speed = Math.hypot(x, y);
  if (speed > MAX_GLIDE_SPEED) {
    x *= MAX_GLIDE_SPEED / speed;
    y *= MAX_GLIDE_SPEED / speed;
  }
  return startAnimation(() => {
    x *= 0.9;
    y *= 0.9;
    if (Math.hypot(x, y) < 0.3) {
      return false;
    }
    panBy(x, y);
    return true;
  });
}
