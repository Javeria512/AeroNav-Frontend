/**
 * layout.js
 * ---------------------------------------------------------------
 * Shared sizes (spacing, corner radius) and a small helper that
 * makes sizes responsive on different phone widths.
 */
import { Dimensions } from 'react-native';

// The designs were drawn for a phone about 390 points wide.
const DESIGN_WIDTH = 390;

/**
 * scale(size)
 * Makes a size a little bigger on wide phones and a little smaller
 * on narrow phones, so big titles and images keep their proportions.
 * We limit it (0.85x – 1.15x) so text never becomes too big or tiny.
 */
export function scale(size) {
  const { width } = Dimensions.get('window');
  let ratio = width / DESIGN_WIDTH;
  if (ratio < 0.85) {
    ratio = 0.85;
  }
  if (ratio > 1.15) {
    ratio = 1.15;
  }
  return Math.round(size * ratio);
}

// Space between the screen edge and the content
export const SCREEN_PADDING = 16;

// Corner radius used by cards, buttons and inputs
export const RADIUS = 10;
