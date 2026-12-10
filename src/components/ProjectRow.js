/**
 * ProjectRow.js
 * ---------------------------------------------------------------
 * One simulation in a list: small map picture, name, map · date,
 * a status badge and (optionally) a ">" arrow.
 * Used on the Home screen (RECENT) and on the Projects screen.
 *
 * Props:
 *   simulation  → simulation record from the workstation
 *   map         → the map record it uses (for the picture and the name)
 *   onPress     → function called when the row is tapped
 *   onLongPress → optional function for a long press (actions sheet)
 *   showChevron → show the ">" arrow on the right (Projects screen)
 *   longDate    → show "30 Sep 2026" instead of "30 Sep"
 *   isLast      → true for the last row (hides the line under it)
 */
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';
import { fonts } from '../styles/fonts';
import { formatDate } from '../utils/format';
import { simulationBadge } from '../utils/status';
import StatusBadge from './StatusBadge';
import MapThumb from './MapThumb';

export default function ProjectRow({
  simulation,
  map,
  onPress,
  onLongPress,
  showChevron = false,
  longDate = false,
  isLast = false,
}) {
  const { colors } = useTheme();
  const badge = simulationBadge(simulation);
  const place = map ? map.name : 'Map removed';
  const date = formatDate(simulation.date || simulation.createdAt, longDate);

  return (
    <TouchableOpacity
      activeOpacity={0.7}
      onPress={onPress}
      onLongPress={onLongPress}
      style={[
        styles.row,
        !isLast && [styles.rowLine, { borderBottomColor: colors.divider }],
      ]}
    >
      <MapThumb map={map} style={styles.thumb} />
      <View style={styles.texts}>
        <Text numberOfLines={1} style={[styles.name, { color: colors.text }]}>
          {simulation.name}
        </Text>
        <Text
          numberOfLines={1}
          style={[styles.sub, { color: colors.textSecondary }]}
        >
          {place} · {date}
        </Text>
      </View>
      <StatusBadge status={badge.status} label={badge.label} />
      {showChevron ? (
        <ChevronRight
          size={16}
          color={colors.textSecondary}
          style={styles.chevron}
        />
      ) : null}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  rowLine: {
    borderBottomWidth: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  thumb: {
    width: 44,
    height: 34,
    borderRadius: 4,
  },
  texts: {
    flex: 1,
    marginLeft: 12,
    marginRight: 8,
  },
  name: {
    fontFamily: fonts.semiBold,
    fontSize: 15,
  },
  sub: {
    fontFamily: fonts.regular,
    fontSize: 12.5,
    marginTop: 1,
  },
  chevron: {
    marginLeft: 10,
  },
});
