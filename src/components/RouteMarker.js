/**
 * RouteMarker.js
 * ---------------------------------------------------------------
 * The small round markers of a route:
 *   (S) white circle  → Start
 *   (1) outlined      → Checkpoint 1, 2, 3 ...
 *   (D) red circle    → Destination
 *
 * Props:
 *   id      → 'S', 'D' or a checkpoint number like '1'
 *   size    → diameter in points (small on maps, bigger in lists)
 *   onMap   → true when drawn on top of the satellite picture
 *             (checkpoints then get a white fill, like the design)
 */
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { fonts } from '../styles/fonts';

export default function RouteMarker({ id, size = 26, onMap = false }) {
  const { colors } = useTheme();

  // Default look: checkpoint in a list (outlined circle)
  let backgroundColor = 'transparent';
  let borderColor = colors.text;
  let textColor = colors.text;

  if (id === 'S') {
    backgroundColor = colors.white;
    borderColor = onMap ? colors.black : colors.white;
    textColor = colors.black;
  } else if (id === 'D') {
    backgroundColor = colors.red;
    borderColor = onMap ? colors.white : colors.red;
    textColor = colors.white;
  } else if (onMap) {
    backgroundColor = colors.white;
    borderColor = colors.black;
    textColor = colors.black;
  }

  return (
    <View
      style={[
        styles.circle,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor,
          borderColor,
        },
      ]}
    >
      <Text style={[styles.text, { color: textColor, fontSize: size * 0.45 }]}>
        {id}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  text: {
    fontFamily: fonts.semiBold,
    includeFontPadding: false, // keeps the letter centered on Android
  },
});
