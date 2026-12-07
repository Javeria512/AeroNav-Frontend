/**
 * StatusBadge.js
 * ---------------------------------------------------------------
 * The small rounded label with a colored dot, for example:
 *   ● Validated   ● 64%   ● Failed   ● Draft   ● Ready   ● Connected
 *
 * Props:
 *   status → which color to use:
 *            'validated' | 'ready' | 'connected'   → green
 *            'progress'  | 'preparing' | 'running' → blue
 *            'failed'                              → red
 *            'draft'                               → grey
 *   label  → the text to show inside the badge
 */
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { fonts } from '../styles/fonts';

export default function StatusBadge({ status, label }) {
  const { colors } = useTheme();

  // Pick text, background and border colors based on the status
  let textColor = colors.textSecondary;
  let backgroundColor = 'transparent';
  let borderColor = colors.border;

  if (status === 'validated' || status === 'ready' || status === 'connected') {
    textColor = colors.green;
    backgroundColor = colors.greenSoft;
    borderColor = colors.greenBorder;
  } else if (
    status === 'progress' ||
    status === 'preparing' ||
    status === 'running'
  ) {
    textColor = colors.blue;
    backgroundColor = colors.blueSoft;
    borderColor = colors.blueBorder;
  } else if (status === 'failed') {
    textColor = colors.failRed;
    backgroundColor = colors.failSoft;
    borderColor = colors.failBorder;
  }

  return (
    <View style={[styles.badge, { backgroundColor, borderColor }]}>
      <View style={[styles.dot, { backgroundColor: textColor }]} />
      <Text style={[styles.label, { color: textColor }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderRadius: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginRight: 6,
  },
  label: {
    fontFamily: fonts.medium,
    fontSize: 12,
  },
});
