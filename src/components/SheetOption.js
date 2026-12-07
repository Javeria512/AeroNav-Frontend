/**
 * SheetOption.js
 * ---------------------------------------------------------------
 * One tappable line inside a bottom sheet, for example:
 *      New simulation on this map
 *   ✓  Run on Lab PC
 *      Discard simulation      (red)
 *
 * Props:
 *   label    → the text
 *   onPress  → function called when tapped
 *   selected → shows a red ✓ in front of the text
 *   danger   → shows the text in red (for destructive actions)
 */
import React from 'react';
import { TouchableOpacity, Text, View, StyleSheet } from 'react-native';
import { Check } from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';
import { fonts } from '../styles/fonts';

export default function SheetOption({
  label,
  onPress,
  selected = false,
  danger = false,
}) {
  const { colors } = useTheme();

  return (
    <TouchableOpacity activeOpacity={0.6} onPress={onPress} style={styles.row}>
      <View style={styles.checkBox}>
        {selected ? <Check size={15} color={colors.red} /> : null}
      </View>
      <Text
        style={[styles.label, { color: danger ? colors.failRed : colors.text }]}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 13,
  },
  checkBox: {
    width: 22,
    alignItems: 'flex-start',
  },
  label: {
    fontFamily: fonts.medium,
    fontSize: 15,
  },
});
