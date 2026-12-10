/**
 * StatGrid.js
 * ---------------------------------------------------------------
 * A card with numbers in a grid of 2 columns (usually 4 = 2 × 2;
 * the Report can have 5 or 6, then more rows are added).
 * Used on the Home screen (SIMULATIONS, VALIDATED ...) and on the
 * Report screen (CHECKPOINTS, DESTINATION ERROR ...).
 *
 * Props:
 *   items → array of 4 objects like:
 *           { label: 'VALIDATED', value: '79', unit: '%', sub: '19 of 24',
 *             subColor: 'green' }   // subColor is optional
 */
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { fonts } from '../styles/fonts';
import { RADIUS, scale } from '../styles/layout';

export default function StatGrid({ items }) {
  const { colors } = useTheme();

  /**
   * renderCell(item, index)
   * Draws one of the 4 boxes. We add a line on the right of the left
   * column and a line under the top row, so the grid looks like the design.
   */
  function renderCell(item, index) {
    // The last row has 1 or 2 cells; every row above it gets a line under it
    const lastRowStart = items.length - (items.length % 2 === 0 ? 2 : 1);
    const isLastCellAlone = index === items.length - 1 && index % 2 === 0;
    const isLeftColumn = index % 2 === 0 && !isLastCellAlone;
    const isTopRow = index < lastRowStart;

    // Choose the color of the small text under the number
    let subColor = colors.textSecondary;
    if (item.subColor === 'green') {
      subColor = colors.green;
    } else if (item.subColor === 'amber' || item.subColor === 'orange') {
      subColor = colors.amber;
    } else if (item.subColor === 'red') {
      subColor = colors.failRed;
    }

    return (
      <View
        key={item.label}
        style={[
          styles.cell,
          isLastCellAlone && styles.fullWidth,
          isLeftColumn && [
            styles.rightLine,
            { borderRightColor: colors.divider },
          ],
          isTopRow && [
            styles.bottomLine,
            { borderBottomColor: colors.divider },
          ],
        ]}
      >
        <Text style={[styles.label, { color: colors.textMuted }]}>
          {item.label}
        </Text>
        <View style={styles.valueRow}>
          <Text style={[styles.value, { color: colors.text }]}>
            {item.value}
          </Text>
          {item.unit ? (
            <Text style={[styles.unit, { color: colors.textSecondary }]}>
              {item.unit}
            </Text>
          ) : null}
        </View>
        <Text style={[styles.sub, { color: subColor }]}>{item.sub}</Text>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.card, borderColor: colors.border },
      ]}
    >
      {items.map(renderCell)}
    </View>
  );
}

const styles = StyleSheet.create({
  rightLine: {
    borderRightWidth: 1,
  },
  bottomLine: {
    borderBottomWidth: 1,
  },
  card: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderWidth: 1,
    borderRadius: RADIUS,
    overflow: 'hidden',
  },
  cell: {
    width: '50%',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  fullWidth: {
    width: '100%',
  },
  label: {
    fontFamily: fonts.semiBold,
    fontSize: 11,
    letterSpacing: 1.4,
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginTop: 6,
  },
  value: {
    fontFamily: fonts.condensedBold,
    fontSize: scale(28),
    lineHeight: scale(30),
  },
  unit: {
    fontFamily: fonts.regular,
    fontSize: 13,
    marginLeft: 5,
    marginBottom: 3,
  },
  sub: {
    fontFamily: fonts.regular,
    fontSize: 12,
    marginTop: 3,
  },
});
