/**
 * SearchBar.js
 * ---------------------------------------------------------------
 * A text box with a magnifying-glass icon ("Search maps",
 * "Search projects", "F-7 Markaz, Islamabad").
 *
 * Props:
 *   value, onChangeText → the text and the function that updates it
 *   placeholder         → grey hint text
 *   autoFocus           → open the keyboard straight away
 *   style               → extra styles for the outer box
 */
import React from 'react';
import { View, TextInput, StyleSheet } from 'react-native';
import { Search } from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';
import { fonts } from '../styles/fonts';
import { RADIUS } from '../styles/layout';

export default function SearchBar({
  value,
  onChangeText,
  placeholder,
  autoFocus = false,
  style,
}) {
  const { colors } = useTheme();

  return (
    <View
      style={[
        styles.box,
        { backgroundColor: colors.card, borderColor: colors.border },
        style,
      ]}
    >
      <Search size={16} color={colors.textSecondary} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textSecondary}
        autoFocus={autoFocus}
        style={[styles.input, { color: colors.text }]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    borderWidth: 1,
    borderRadius: RADIUS,
    paddingHorizontal: 14,
  },
  input: {
    flex: 1,
    marginLeft: 10,
    fontFamily: fonts.regular,
    fontSize: 15,
    paddingVertical: 0, // removes extra Android padding
  },
});
