/**
 * ScreenHeader.js
 * ---------------------------------------------------------------
 * The top bar used by the inner screens:
 *     <   Settings
 *     X   New simulation        ...
 *     <   Report                ⤓
 *
 * Props:
 *   title       → text in the middle
 *   LeftIcon    → lucide icon on the left (ChevronLeft or X)
 *   onLeftPress → function called when the left icon is tapped
 *   RightIcon   → optional lucide icon on the right
 *   onRightPress→ function called when the right icon is tapped
 */
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { fonts } from '../styles/fonts';

export default function ScreenHeader({
  title,
  LeftIcon,
  onLeftPress,
  RightIcon,
  onRightPress,
}) {
  const { colors } = useTheme();

  return (
    <View style={styles.bar}>
      <TouchableOpacity
        style={styles.side}
        onPress={onLeftPress}
        hitSlop={10}
        disabled={!LeftIcon}
      >
        {LeftIcon ? <LeftIcon size={20} color={colors.text} /> : null}
      </TouchableOpacity>

      <Text numberOfLines={1} style={[styles.title, { color: colors.text }]}>
        {title}
      </Text>

      <TouchableOpacity
        style={[styles.side, styles.right]}
        onPress={onRightPress}
        hitSlop={10}
        disabled={!RightIcon}
      >
        {RightIcon ? <RightIcon size={19} color={colors.text} /> : null}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    height: 50,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  side: {
    width: 40,
    height: 40,
    justifyContent: 'center',
  },
  right: {
    alignItems: 'flex-end',
  },
  title: {
    flex: 1,
    textAlign: 'center',
    fontFamily: fonts.semiBold,
    fontSize: 18,
  },
});
