/**
 * ProgressBar.js
 * ---------------------------------------------------------------
 * A thin bar that fills from left to right.
 *
 * Props:
 *   value → how full it is, from 0 to 1
 *   color → color of the filled part (default: blue = "running")
 *   style → extra style (margins)
 */
import React from 'react';
import { View, StyleSheet } from 'react-native';
import { useTheme } from '../context/ThemeContext';

export default function ProgressBar({ value, color, style }) {
  const { colors } = useTheme();
  const percent = Math.max(0, Math.min(1, value || 0)) * 100;
  return (
    <View
      style={[styles.track, { backgroundColor: colors.progressTrack }, style]}
    >
      <View
        style={[
          styles.fill,
          { width: percent + '%', backgroundColor: color || colors.blue },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  track: {
    height: 4,
    borderRadius: 2,
    marginTop: 8,
    overflow: 'hidden',
  },
  fill: {
    height: 4,
  },
});
