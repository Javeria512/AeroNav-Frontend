/**
 * TextField.js
 * ---------------------------------------------------------------
 * A simple input box with an optional unit on the right,
 * e.g.  [ 120            m ]   or   [ F-7 Markaz to Blue Area ]
 *
 * Props:
 *   value, onChangeText → the text and the function that updates it
 *   suffix              → small grey unit shown on the right ("m", "°")
 *   keyboardType        → e.g. 'numeric' for numbers
 *   placeholder         → grey hint text while the box is empty
 *   highlighted         → draws a brighter border (used when focused
 *                         in the Rename map sheet)
 *   style               → extra styles
 */
import React from 'react';
import { View, TextInput, Text, StyleSheet } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { fonts } from '../styles/fonts';
import { RADIUS } from '../styles/layout';

export default function TextField({
  value,
  onChangeText,
  suffix,
  keyboardType = 'default',
  placeholder,
  highlighted = false,
  autoFocus = false,
  style,
}) {
  const { colors } = useTheme();

  return (
    <View
      style={[
        styles.box,
        {
          backgroundColor: colors.input,
          borderColor: highlighted ? colors.text : colors.border,
        },
        style,
      ]}
    >
      <TextInput
        value={value}
        onChangeText={onChangeText}
        keyboardType={keyboardType}
        placeholder={placeholder}
        placeholderTextColor={colors.textSecondary}
        autoFocus={autoFocus}
        style={[styles.input, { color: colors.text }]}
      />
      {suffix ? (
        <Text style={[styles.suffix, { color: colors.textSecondary }]}>
          {suffix}
        </Text>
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
    fontFamily: fonts.regular,
    fontSize: 15,
    paddingVertical: 0,
  },
  suffix: {
    fontFamily: fonts.regular,
    fontSize: 14,
    marginLeft: 8,
  },
});
