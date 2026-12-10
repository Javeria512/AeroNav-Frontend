/**
 * SettingRow.js
 * ---------------------------------------------------------------
 * One line in the Settings screen:
 *     Checkpoint radius                20 m  >
 *
 * Props:
 *   label   → name of the setting
 *   value   → current value as text ("20 m")
 *   onPress → function called when the row is tapped
 *   isLast  → true for the last row in a card (no line under it)
 */
import React from 'react';
import { TouchableOpacity, Text, StyleSheet } from 'react-native';
import { ChevronRight } from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';
import { fonts } from '../styles/fonts';

export default function SettingRow({ label, value, onPress, isLast = false }) {
  const { colors } = useTheme();

  return (
    <TouchableOpacity
      activeOpacity={0.6}
      onPress={onPress}
      style={[
        styles.row,
        !isLast && [styles.rowLine, { borderBottomColor: colors.divider }],
      ]}
    >
      <Text style={[styles.label, { color: colors.text }]}>{label}</Text>
      <Text style={[styles.value, { color: colors.textSecondary }]}>
        {value}
      </Text>
      <ChevronRight size={15} color={colors.textSecondary} />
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
    paddingHorizontal: 14,
    height: 50,
  },
  label: {
    flex: 1,
    fontFamily: fonts.semiBold,
    fontSize: 15.5,
  },
  value: {
    fontFamily: fonts.regular,
    fontSize: 14.5,
    marginRight: 8,
  },
});
