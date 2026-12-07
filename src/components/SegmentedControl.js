/**
 * SegmentedControl.js
 * ---------------------------------------------------------------
 * A row of options where only ONE can be selected, for example:
 *   [ All 6 | Ready 4 | Preparing 1 | Failed 1 ]
 *   [ 0.3 m/px | 0.5 m/px | 1 m/px ]
 *   [ Dark | Light | System ]
 *
 * Props:
 *   options  → array of { key, label }
 *   selected → the key of the selected option
 *   onChange → function(key) called when the user taps an option
 */
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { fonts } from '../styles/fonts';
import { RADIUS } from '../styles/layout';

export default function SegmentedControl({ options, selected, onChange }) {
  const { colors } = useTheme();

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: colors.card, borderColor: colors.border },
      ]}
    >
      {options.map(option => {
        const isSelected = option.key === selected;
        return (
          <TouchableOpacity
            key={option.key}
            activeOpacity={0.7}
            onPress={() => onChange(option.key)}
            style={[
              styles.option,
              isSelected && {
                backgroundColor: colors.segmentActive,
                borderColor: colors.border,
              },
            ]}
          >
            <Text
              numberOfLines={1}
              style={[
                styles.label,
                { color: isSelected ? colors.text : colors.textSecondary },
                isSelected && styles.labelSelected,
              ]}
            >
              {option.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: RADIUS,
    padding: 3,
  },
  option: {
    flex: 1,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 7,
    borderWidth: 1,
    borderColor: 'transparent',
    paddingHorizontal: 4,
  },
  label: {
    fontFamily: fonts.medium,
    fontSize: 14,
  },
  labelSelected: {
    fontFamily: fonts.semiBold,
  },
});
