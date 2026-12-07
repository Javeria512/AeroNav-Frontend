/**
 * AppButton.js
 * ---------------------------------------------------------------
 * The big buttons used across the app.
 *
 * Two looks (variant):
 *   'primary'   → solid red button   (New simulation, Continue, Export PDF)
 *   'secondary' → dark outlined one  (Back, Replay, Cancel processing)
 *
 * Props:
 *   title    → button text
 *   onPress  → function called when the button is tapped
 *   variant  → 'primary' (default) or 'secondary'
 *   Icon     → optional lucide icon component shown before the text
 *   small    → makes the button shorter (used inside bottom sheets)
 *   style    → extra styles (for example { flex: 1 })
 */
import React from 'react';
import { TouchableOpacity, Text, StyleSheet, View } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { fonts } from '../styles/fonts';
import { RADIUS } from '../styles/layout';

export default function AppButton({
  title,
  onPress,
  variant = 'primary',
  Icon,
  small = false,
  style,
}) {
  const { colors } = useTheme();
  const isPrimary = variant === 'primary';

  const buttonColors = isPrimary
    ? { backgroundColor: colors.red, borderColor: colors.red }
    : { backgroundColor: colors.card, borderColor: colors.border };

  const textColor = isPrimary ? colors.white : colors.text;

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={onPress}
      style={[
        styles.button,
        small ? styles.small : styles.large,
        buttonColors,
        style,
      ]}
    >
      <View style={styles.content}>
        {Icon ? (
          <Icon size={small ? 15 : 18} color={textColor} strokeWidth={2} />
        ) : null}
        <Text
          style={[
            styles.text,
            small ? styles.textSmall : null,
            { color: textColor },
            Icon ? styles.textWithIcon : null,
          ]}
        >
          {title}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    borderRadius: RADIUS,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  large: {
    height: 50,
    paddingHorizontal: 16,
  },
  small: {
    height: 38,
    paddingHorizontal: 14,
    borderRadius: 8,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  text: {
    fontFamily: fonts.semiBold,
    fontSize: 16,
  },
  textSmall: {
    fontSize: 14,
  },
  textWithIcon: {
    marginLeft: 10,
  },
});
