/**
 * StepHeader.js
 * ---------------------------------------------------------------
 * The top part shared by the "New simulation" steps:
 *
 *    X          New simulation           ...
 *    ▬▬▬▬  ▬▬▬▬  ▬▬▬▬  ▬▬▬▬  ▬▬▬▬     ← 5 step bars
 *    Video                     Step 1 of 5
 *
 * Finished steps are light grey, the current step is red and
 * future steps are dark grey.
 *
 * Props:
 *   step        → current step number (1 – 5)
 *   stepTitle   → name of the step ("Video", "Map & route", ...)
 *   onClose     → function for the X button
 *   onMenu      → function for the "..." button
 */
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { X, Ellipsis } from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';
import { fonts } from '../styles/fonts';
import ScreenHeader from './ScreenHeader';

const TOTAL_STEPS = 5;

export default function StepHeader({ step, stepTitle, onClose, onMenu }) {
  const { colors } = useTheme();

  /**
   * getBarColor(barNumber)
   * Decides the color of one of the 5 small bars.
   */
  function getBarColor(barNumber) {
    if (barNumber < step) {
      return colors.progressDone; // already finished
    }
    if (barNumber === step) {
      return colors.red; // the step we are on now
    }
    return colors.progressTrack; // not started yet
  }

  // Build the list [1, 2, 3, 4, 5] so we can draw one bar for each
  const bars = [];
  for (let i = 1; i <= TOTAL_STEPS; i++) {
    bars.push(i);
  }

  return (
    <View>
      <ScreenHeader
        title="New simulation"
        LeftIcon={X}
        onLeftPress={onClose}
        RightIcon={Ellipsis}
        onRightPress={onMenu}
      />

      <View style={styles.bars}>
        {bars.map(barNumber => (
          <View
            key={barNumber}
            style={[styles.bar, { backgroundColor: getBarColor(barNumber) }]}
          />
        ))}
      </View>

      <View style={styles.titleRow}>
        <Text style={[styles.stepTitle, { color: colors.text }]}>
          {stepTitle}
        </Text>
        <Text style={[styles.stepCount, { color: colors.textSecondary }]}>
          Step {step} of {TOTAL_STEPS}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bars: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    marginTop: 4,
  },
  bar: {
    flex: 1,
    height: 3,
    borderRadius: 2,
    marginHorizontal: 2,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginTop: 14,
    marginBottom: 12,
  },
  stepTitle: {
    fontFamily: fonts.semiBold,
    fontSize: 17,
  },
  stepCount: {
    fontFamily: fonts.regular,
    fontSize: 13,
  },
});
