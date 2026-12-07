/**
 * Logo.js
 * ---------------------------------------------------------------
 * The "▲ AERONAV" logo shown at the top of the Home screen.
 * The red triangle is drawn with react-native-svg so it stays sharp
 * on every screen size.
 */
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Polygon } from 'react-native-svg';
import { useTheme } from '../context/ThemeContext';
import { fonts } from '../styles/fonts';

export default function Logo() {
  const { colors } = useTheme();

  return (
    <View style={styles.row}>
      {/* Red triangle */}
      <Svg width={14} height={12} viewBox="0 0 14 12">
        <Polygon points="7,0 14,12 0,12" fill={colors.red} />
      </Svg>
      <Text style={[styles.text, { color: colors.text }]}>AERONAV</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  text: {
    marginLeft: 10,
    fontFamily: fonts.condensedBold,
    fontSize: 18,
    letterSpacing: 4,
  },
});
