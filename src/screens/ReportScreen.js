/**
 * ReportScreen.js
 * ---------------------------------------------------------------
 * Step 5 · Report
 * The verdict, accuracy and checks for one run.
 * Replay it or export a PDF.
 *
 * Opened from: Navigation (report icon), Projects / Home rows.
 *
 *   < (back)     → previous screen
 *   ⤓ / Export PDF → shows "Opening print dialog" message
 *   Replay       → Navigation screen
 */
import React, { useState } from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Polyline, Line, Circle } from 'react-native-svg';
import {
  ChevronLeft,
  Download,
  Check,
  RotateCcw,
  FileText,
} from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';
import { fonts } from '../styles/fonts';
import { RADIUS, SCREEN_PADDING, scale } from '../styles/layout';
import ScreenHeader from '../components/ScreenHeader';
import StatGrid from '../components/StatGrid';
import SatelliteView from '../components/SatelliteView';
import MapLegend from '../components/MapLegend';
import AppButton from '../components/AppButton';
import Toast, { useToast } from '../components/Toast';
import { reportStats, reportChecks } from '../data/mockData';

export default function ReportScreen({ navigation }) {
  const { colors } = useTheme();
  const { toast, showToast } = useToast();
  const [mapSize, setMapSize] = useState({ width: 0, height: 0 });

  /**
   * exportPdf()
   * In this frontend we only show a message. Later this can call
   * the workstation to create the real PDF file.
   */
  function exportPdf() {
    showToast('Opening print dialog · choose “Save as PDF”');
  }

  // Turn a list of [x, y] fractions into "x,y x,y" points for SVG
  const W = mapSize.width;
  const H = mapSize.height;
  function toPoints(list) {
    return list.map(p => p[0] * W + ',' + p[1] * H).join(' ');
  }

  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <ScreenHeader
        title="Report"
        LeftIcon={ChevronLeft}
        onLeftPress={() => navigation.goBack()}
        RightIcon={Download}
        onRightPress={exportPdf}
      />

      <ScrollView contentContainerStyle={styles.content}>
        {/* ---------- Verdict ---------- */}
        <View style={styles.verdictRow}>
          <View
            style={[styles.verdictIcon, { backgroundColor: colors.greenSoft }]}
          >
            <Check size={20} color={colors.green} />
          </View>
          <View style={styles.flex}>
            <Text style={[styles.verdict, { color: colors.text }]}>
              ROUTE VALIDATED
            </Text>
            <Text style={[styles.small, { color: colors.textSecondary }]}>
              F-7 Markaz to Blue Area · 30 Sep 2026
            </Text>
          </View>
        </View>

        <StatGrid items={reportStats} />

        {/* ---------- Map with the flown paths ---------- */}
        <SatelliteView
          zoom={1.5}
          offsetX={0.22}
          offsetY={0.25}
          style={styles.map}
        >
          <View
            style={StyleSheet.absoluteFill}
            onLayout={e => setMapSize(e.nativeEvent.layout)}
          >
            {W > 0 ? (
              <Svg style={StyleSheet.absoluteFill}>
                {/* Planned (white) */}
                <Polyline
                  points={toPoints([
                    [0.27, 0.47],
                    [0.52, 0.72],
                  ])}
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth={2.5}
                />
                {/* GPS truth (blue) */}
                <Polyline
                  points={toPoints([
                    [0.14, 0],
                    [0.28, 0.45],
                    [0.43, 0.49],
                  ])}
                  fill="none"
                  stroke="#5B9BF0"
                  strokeWidth={2.5}
                />
                <Polyline
                  points={toPoints([
                    [0.55, 0.8],
                    [0.66, 0.85],
                    [0.9, 0.95],
                  ])}
                  fill="none"
                  stroke="#5B9BF0"
                  strokeWidth={2.5}
                />
                {/* Drone (red) */}
                <Polyline
                  points={toPoints([
                    [0.12, 0],
                    [0.27, 0.47],
                    [0.42, 0.52],
                  ])}
                  fill="none"
                  stroke={colors.red}
                  strokeWidth={3}
                />
                <Polyline
                  points={toPoints([
                    [0.53, 0.78],
                    [0.65, 0.86],
                    [0.89, 0.97],
                  ])}
                  fill="none"
                  stroke={colors.red}
                  strokeWidth={3}
                />
                {/* Replanned (orange, dashed) */}
                <Line
                  x1={0.42 * W}
                  y1={0.52 * H}
                  x2={0.53 * W}
                  y2={0.78 * H}
                  stroke={colors.amber}
                  strokeWidth={2.5}
                  strokeDasharray="6,5"
                />
                {/* Checkpoint dots */}
                <Circle
                  cx={0.27 * W}
                  cy={0.47 * H}
                  r={7}
                  fill={colors.red}
                  stroke="#FFFFFF"
                  strokeWidth={2}
                />
                <Circle
                  cx={0.89 * W}
                  cy={0.97 * H}
                  r={7}
                  fill={colors.red}
                  stroke="#FFFFFF"
                  strokeWidth={2}
                />
              </Svg>
            ) : null}
          </View>
          <MapLegend
            items={[
              { label: 'Drone', color: colors.red },
              { label: 'Replanned', color: colors.amber, dashed: true },
              { label: 'GPS', color: '#5B9BF0' },
            ]}
            style={styles.legend}
          />
        </SatelliteView>

        {/* ---------- Checks ---------- */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          {reportChecks.map((check, index) => (
            <View
              key={check.title}
              style={[
                styles.checkRow,
                index < reportChecks.length - 1 && {
                  borderBottomWidth: 1,
                  borderBottomColor: colors.divider,
                },
              ]}
            >
              <Check size={15} color={colors.green} />
              <View style={styles.checkTexts}>
                <Text style={[styles.checkTitle, { color: colors.text }]}>
                  {check.title}
                </Text>
                <Text style={[styles.small, { color: colors.textSecondary }]}>
                  {check.subtitle}
                </Text>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>

      {/* ---------- Replay / Export PDF ---------- */}
      <View style={[styles.footer, { borderTopColor: colors.divider }]}>
        <AppButton
          title="Replay"
          variant="secondary"
          Icon={RotateCcw}
          onPress={() => navigation.navigate('Navigation')}
          style={styles.replay}
        />
        <AppButton
          title="Export PDF"
          Icon={FileText}
          onPress={exportPdf}
          style={styles.export}
        />
      </View>

      <Toast toast={toast} bottom={30} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  content: {
    paddingHorizontal: SCREEN_PADDING,
    paddingBottom: 24,
  },
  verdictRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    marginBottom: 14,
  },
  verdictIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  verdict: {
    fontFamily: fonts.condensedBold,
    fontSize: scale(28),
    lineHeight: scale(30),
  },
  small: {
    fontFamily: fonts.regular,
    fontSize: 12.5,
    marginTop: 1,
  },
  map: {
    width: '100%',
    aspectRatio: 2.17,
    borderRadius: RADIUS,
    marginTop: 12,
    marginBottom: 12,
  },
  legend: {
    position: 'absolute',
    left: 10,
    bottom: '22%',
  },
  card: {
    borderWidth: 1,
    borderRadius: RADIUS,
    overflow: 'hidden',
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  checkTexts: {
    flex: 1,
    marginLeft: 14,
  },
  checkTitle: {
    fontFamily: fonts.semiBold,
    fontSize: 15,
  },
  footer: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: 12,
    paddingBottom: 8,
  },
  replay: {
    flex: 1,
    marginRight: 10,
  },
  export: {
    flex: 1.5,
  },
});
