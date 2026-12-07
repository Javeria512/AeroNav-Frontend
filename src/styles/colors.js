/**
 * colors.js
 * ---------------------------------------------------------------
 * All the colors used in the app, in ONE place.
 *
 * The design has two themes:
 *   - darkColors  → the default black/red look
 *   - lightColors → the same app on a light background
 *
 * Every screen reads its colors from the ThemeContext
 * (see src/context/ThemeContext.js), so when the user picks
 * "Light" or "Dark" in Settings every screen updates by itself.
 *
 * To change a color everywhere, just change it here.
 */

// Colors that are the SAME in both themes
const shared = {
  red: '#E11C23', // main brand red (buttons, active tab, logo)
  redSoft: 'rgba(225, 28, 35, 0.16)', // light red background
  green: '#4CC38A', // success / validated / connected
  greenSoft: 'rgba(76, 195, 138, 0.12)',
  greenBorder: 'rgba(76, 195, 138, 0.35)',
  blue: '#7AA2F7', // in progress / running
  blueSoft: 'rgba(122, 162, 247, 0.12)',
  blueBorder: 'rgba(122, 162, 247, 0.35)',
  failRed: '#F26B6B', // failed status text
  failSoft: 'rgba(242, 107, 107, 0.10)',
  failBorder: 'rgba(242, 107, 107, 0.35)',
  amber: '#F5A524', // warnings (off route, replanned)
  white: '#FFFFFF',
  black: '#000000',
  overlay: 'rgba(0, 0, 0, 0.6)', // dark layer behind bottom sheets
  mapChip: 'rgba(10, 10, 10, 0.78)', // dark label boxes drawn on top of maps
};

export const darkColors = {
  ...shared,
  mode: 'dark',
  background: '#0A0A0A', // screen background
  card: '#121212', // cards and list backgrounds
  cardPressed: '#1A1A1A',
  input: '#0E0E0E', // text inputs
  border: '#232323', // thin lines around cards
  divider: '#1E1E1E', // lines between list rows
  segmentActive: '#262626', // selected tab inside a segmented control
  text: '#FFFFFF', // main text
  textSecondary: '#9A9A9A', // smaller grey text
  textMuted: '#8E8E8E', // UPPERCASE section labels
  icon: '#D4D4D4',
  tabInactive: '#7A7A7A',
  progressTrack: '#2A2A2A', // empty part of progress bars
  progressDone: '#BEBEBE', // finished steps in the step progress bar
  sheet: '#141414', // bottom sheet background
  statusBar: 'light-content',
};

export const lightColors = {
  ...shared,
  mode: 'light',
  background: '#F4F4F6',
  card: '#FFFFFF',
  cardPressed: '#F0F0F2',
  input: '#FFFFFF',
  border: '#E5E5E7',
  divider: '#ECECEE',
  segmentActive: '#ECECEE',
  text: '#111111',
  textSecondary: '#6B6B6B',
  textMuted: '#747474',
  icon: '#333333',
  tabInactive: '#787878',
  progressTrack: '#E2E2E2',
  progressDone: '#474747',
  sheet: '#FFFFFF',
  statusBar: 'dark-content',
};
