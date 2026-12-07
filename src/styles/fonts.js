/**
 * fonts.js
 * ---------------------------------------------------------------
 * Font names used in the app.
 *
 * The design uses three font families:
 *   - Barlow            → normal text
 *   - Barlow Condensed  → big titles and numbers (HOME, 24, TURN RIGHT)
 *   - JetBrains Mono    → technical text (file names, coordinates, timers)
 *
 * The .ttf files are in src/assets/fonts and were copied into the
 * Android / iOS projects with `npx react-native-asset`.
 * The name we use here must match the file name (without .ttf).
 */
export const fonts = {
  regular: 'Barlow-Regular',
  medium: 'Barlow-Medium',
  semiBold: 'Barlow-SemiBold',
  condensed: 'BarlowCondensed-SemiBold',
  condensedBold: 'BarlowCondensed-Bold',
  mono: 'JetBrainsMono-Regular',
  monoMedium: 'JetBrainsMono-Medium',
};
