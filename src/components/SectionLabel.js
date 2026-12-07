/**
 * SectionLabel.js
 * ---------------------------------------------------------------
 * The small grey UPPERCASE title above a group of items,
 * for example "RECENT", "WORKSTATION", "MAP NAME", "ALTITUDE".
 *
 * Props:
 *   text  → the label text
 *   right → optional element shown on the right (e.g. "See all")
 *   mono  → true to use the monospace font (e.g. "ROUTE · 1.32 KM")
 *   style → extra styles
 */
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { fonts } from '../styles/fonts';

export default function SectionLabel({ text, right, mono = false, style }) {
  const { colors } = useTheme();

  return (
    <View style={[styles.row, style]}>
      <Text
        style={[styles.text, mono && styles.mono, { color: colors.textMuted }]}
      >
        {text}
      </Text>
      {right}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  text: {
    fontFamily: fonts.semiBold,
    fontSize: 11,
    letterSpacing: 1.6,
  },
  mono: {
    fontFamily: fonts.mono,
    letterSpacing: 1.2,
  },
});
