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
 *   onSubmit            → optional: function(text) called when the
 *                         keyboard's "search" key is pressed. It gets
 *                         the text of the box itself: after very fast
 *                         typing `value` may still miss the last letters.
 *   onClear             → optional: shows an × while there is text;
 *                         called when it is pressed
 *   busy                → true while a search runs (spinner instead
 *                         of the magnifying glass)
 *   onMap               → true when the box sits on the satellite map
 *                         (dark chip): the text is then always light
 *   style               → extra styles for the outer box
 */
import React from 'react';
import {
  View,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import { Search, X } from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';
import { fonts } from '../styles/fonts';
import { RADIUS } from '../styles/layout';

export default function SearchBar({
  value,
  onChangeText,
  placeholder,
  autoFocus = false,
  onSubmit,
  onClear,
  busy = false,
  onMap = false,
  style,
}) {
  const { colors } = useTheme();
  const textColor = onMap ? '#FFFFFF' : colors.text;
  const hintColor = onMap ? 'rgba(255,255,255,0.6)' : colors.textSecondary;

  return (
    <View
      style={[
        styles.box,
        { backgroundColor: colors.card, borderColor: colors.border },
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator size="small" color={hintColor} />
      ) : (
        <Search size={16} color={hintColor} />
      )}
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={hintColor}
        autoFocus={autoFocus}
        returnKeyType="search"
        onSubmitEditing={event => onSubmit && onSubmit(event.nativeEvent.text)}
        style={[styles.input, { color: textColor }]}
      />
      {onClear && value ? (
        <TouchableOpacity
          onPress={onClear}
          hitSlop={10}
          style={styles.clear}
          accessibilityLabel="Clear the search"
        >
          <X size={16} color={hintColor} />
        </TouchableOpacity>
      ) : null}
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
  clear: {
    marginLeft: 8,
  },
});
