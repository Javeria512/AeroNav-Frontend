/**
 * Toast.js
 * ---------------------------------------------------------------
 * A small message that pops up near the bottom of the screen for a
 * few seconds, e.g. "● Resolution 0.3 m/px" or
 * "GPS log removed · results will not be validated against GPS  Undo".
 *
 * This file has two parts:
 *   1. useToast()  → a helper that stores the current message and
 *                    hides it again after 2.5 seconds.
 *   2. <Toast />   → the component that draws the message.
 *
 * Usage inside a screen:
 *   const { toast, showToast } = useToast();
 *   showToast('Appearance: Dark');
 *   ...
 *   <Toast toast={toast} />   // put it at the end of the screen
 */
import React, { useState, useRef, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { fonts } from '../styles/fonts';

/**
 * useToast()
 * Returns:
 *   toast      → the message being shown right now (or null)
 *   showToast  → function(message, actionLabel?, onAction?) to show one
 *   hideToast  → function to hide it immediately
 */
export function useToast() {
  const [toast, setToast] = useState(null);
  const timerRef = useRef(null);

  function hideToast() {
    setToast(null);
  }

  function showToast(message, actionLabel, onAction) {
    // Stop the old timer if a toast is already showing
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }
    setToast({ message, actionLabel, onAction });
    // Hide the message automatically after 2.5 seconds
    timerRef.current = setTimeout(hideToast, 2500);
  }

  // When the screen closes, stop the timer so nothing runs later
  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  return { toast, showToast, hideToast };
}

/**
 * <Toast toast={toast} bottom={90} />
 * Draws the message if `toast` is not null.
 * inline = true → drawn in the normal layout instead of floating
 *                 (used by BottomSheet, see there why).
 */
export default function Toast({ toast, bottom = 90, inline = false }) {
  const { colors } = useTheme();

  if (!toast) {
    return null; // nothing to show
  }

  return (
    <View
      pointerEvents="box-none"
      style={inline ? styles.inline : [styles.wrapper, { bottom }]}
    >
      <View
        style={[
          styles.box,
          { backgroundColor: colors.sheet, borderColor: colors.border },
        ]}
      >
        {/* Blue dot, only when there is no action button */}
        {!toast.actionLabel ? (
          <View style={[styles.dot, { backgroundColor: colors.blue }]} />
        ) : null}

        <Text style={[styles.message, { color: colors.text }]}>
          {toast.message}
        </Text>

        {toast.actionLabel ? (
          <TouchableOpacity onPress={toast.onAction} hitSlop={10}>
            <Text style={[styles.action, { color: colors.failRed }]}>
              {toast.actionLabel}
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 12,
    right: 12,
    alignItems: 'center',
  },
  inline: {
    alignItems: 'center',
    marginHorizontal: 12,
    marginBottom: 10,
  },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    elevation: 6, // shadow on Android
    shadowColor: '#000', // shadow on iOS
    shadowOpacity: 0.3,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    marginRight: 10,
  },
  message: {
    flexShrink: 1,
    fontFamily: fonts.medium,
    fontSize: 13.5,
  },
  action: {
    marginLeft: 14,
    fontFamily: fonts.semiBold,
    fontSize: 13.5,
  },
});
