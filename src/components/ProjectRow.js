/**
 * ProjectRow.js
 * ---------------------------------------------------------------
 * One simulation in a list: small map picture, name, place · date,
 * a status badge and (optionally) a ">" arrow.
 * Used on the Home screen (RECENT) and on the Projects screen.
 *
 * Props:
 *   project     → one item from `projects` in mockData.js
 *   onPress     → function called when the row is tapped
 *   showChevron → show the ">" arrow on the right (Projects screen)
 *   longDate    → show "30 Sep 2026" instead of "30 Sep"
 *   isLast      → true for the last row (hides the line under it)
 */
import React from 'react';
import { View, Text, Image, TouchableOpacity, StyleSheet } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';
import { fonts } from '../styles/fonts';
import StatusBadge from './StatusBadge';

/**
 * getStatusLabel(project)
 * Turns the project's status into the text shown inside the badge.
 */
export function getStatusLabel(project) {
  if (project.status === 'validated') {
    return 'Validated';
  }
  if (project.status === 'progress') {
    return project.progress + '%';
  }
  if (project.status === 'failed') {
    return 'Failed';
  }
  return 'Draft';
}

export default function ProjectRow({
  project,
  onPress,
  showChevron = false,
  longDate = false,
  isLast = false,
}) {
  const { colors } = useTheme();

  return (
    <TouchableOpacity
      activeOpacity={0.7}
      onPress={onPress}
      style={[
        styles.row,
        !isLast && {
          borderBottomWidth: 1,
          borderBottomColor: colors.divider,
        },
      ]}
    >
      <Image source={project.image} style={styles.thumb} />

      <View style={styles.texts}>
        <Text style={[styles.name, { color: colors.text }]}>
          {project.name}
        </Text>
        <Text style={[styles.sub, { color: colors.textSecondary }]}>
          {project.place} · {longDate ? project.date : project.shortDate}
        </Text>
      </View>

      <StatusBadge status={project.status} label={getStatusLabel(project)} />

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
