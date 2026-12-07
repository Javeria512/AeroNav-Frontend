/**
 * MapLegend.js
 * ---------------------------------------------------------------
 * The dark label on a map that explains the lines:
 *     ━ Planned   ━ Drone   ╍ Replanned   ━ GPS
 *
 * Props:
 *   items → array of { label, color, dashed }
 *   style → where to place it (usually position absolute)
 */
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { fonts } from '../styles/fonts';

export default function MapLegend({ items, style }) {
  const { colors } = useTheme();

  return (
    <View style={[styles.box, { backgroundColor: colors.mapChip }, style]}>
      {items.map(item => (
        <View key={item.label} style={styles.item}>
          {item.dashed ? (
            // Dashed line = two short pieces next to each other
            <View style={styles.dashRow}>
              <View style={[styles.dash, { backgroundColor: item.color }]} />
              <View style={[styles.dash, { backgroundColor: item.color }]} />
            </View>
          ) : (
            <View style={[styles.line, { backgroundColor: item.color }]} />
          )}
          <Text style={styles.label}>{item.label}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderRadius: 7,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 10,
  },
  line: {
    width: 14,
    height: 3,
    borderRadius: 1,
  },
  dashRow: {
    flexDirection: 'row',
    width: 14,
    justifyContent: 'space-between',
  },
  dash: {
    width: 5,
    height: 3,
    borderRadius: 1,
  },
  label: {
    color: '#E8E8E8',
    fontFamily: fonts.regular,
    fontSize: 12,
    marginLeft: 6,
  },
});
