/**
 * NewSimProcessingScreen.js
 * ---------------------------------------------------------------
 * New simulation · Step 3 of 5 · Processing
 * Live progress from the workstation (Lab PC). The phone can be
 * locked; a notification arrives when it is done.
 *
 * Opened from: Step 2 "Start processing", or an "in progress"
 *              simulation in Projects / Home.
 *
 * This frontend SIMULATES the progress with a timer. When it
 * reaches 100% the app opens Step 4 · Navigation automatically.
 *
 *   X                 → back to Home
 *   ...               → Simulation menu
 *   Cancel processing → back to Step 2 · Map & route
 */
import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Line, Circle } from 'react-native-svg';
import { Check } from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';
import { fonts } from '../styles/fonts';
import { RADIUS, SCREEN_PADDING, scale } from '../styles/layout';
import images from '../assets/images';
import StepHeader from '../components/StepHeader';
import StatusBadge from '../components/StatusBadge';
import SatelliteView from '../components/SatelliteView';
import AppButton from '../components/AppButton';
import SimulationMenuSheet from '../components/SimulationMenuSheet';
import { processingStages } from '../data/mockData';

const TOTAL_FRAMES = 15660;

// Lines between matching points: [x1, y1, x2, y2, isGoodMatch]
// x1/y1 are on the drone frame (left half), x2/y2 on the map (right half).
// All numbers are fractions of the picture (0 – 1).
const MATCH_LINES = [
  [0.23, 0.06, 0.82, 0.1, true],
  [0.12, 0.13, 0.81, 0.17, true],
  [0.3, 0.24, 0.63, 0.3, true],
  [0.1, 0.36, 0.94, 0.34, true],
  [0.19, 0.31, 0.81, 0.27, true],
  [0.14, 0.49, 0.72, 0.43, true],
  [0.26, 0.58, 0.98, 0.63, true],
  [0.39, 0.55, 0.62, 0.66, true],
  [0.15, 0.71, 0.66, 0.68, true],
  [0.28, 0.8, 0.89, 0.81, true],
  [0.36, 0.9, 0.83, 0.94, true],
  [0.08, 0.47, 0.69, 0.4, false],
  [0.16, 0.63, 0.94, 0.5, false],
  [0.22, 1.0, 1.0, 0.18, false],
];

export default function NewSimProcessingScreen({ navigation }) {
  const { colors } = useTheme();
  const [percent, setPercent] = useState(58); // design starts at 58%
  const [showMenu, setShowMenu] = useState(false);
  const [matchSize, setMatchSize] = useState({ width: 0, height: 0 });

  // Every 0.4 s add 1%. At 100% open the Navigation screen.
  useEffect(() => {
    if (percent >= 100) {
      navigation.replace('Navigation');
      return;
    }
    const timer = setTimeout(() => setPercent(percent + 1), 400);
    return () => clearTimeout(timer); // stop the timer if we leave the screen
  }, [percent, navigation]);

  const framesDone = Math.round((TOTAL_FRAMES * percent) / 100);
  const minutesLeft = Math.max(1, Math.round(((100 - percent) * 18) / 42));
  const localizePercent = Math.min(100, percent + 4);

  // Formats a number like 9412 as "9,412"
  function withCommas(number) {
    return number.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  /**
   * renderStageIcon(stage, index)
   * Done   → circle with a green check
   * Active → blue circle with the step number
   * Waiting→ grey circle with the step number
   */
  function renderStageIcon(stage, index) {
    if (stage.state === 'done') {
      return (
        <View style={[styles.stageIcon, { borderColor: colors.border }]}>
          <Check size={14} color={colors.green} />
        </View>
      );
    }
    const isActive = stage.state === 'active';
    return (
      <View
        style={[
          styles.stageIcon,
          { borderColor: isActive ? colors.blue : colors.border },
        ]}
      >
        <Text
          style={[
            styles.stageNumber,
            { color: isActive ? colors.blue : colors.textSecondary },
          ]}
        >
          {index + 1}
        </Text>
      </View>
    );
  }

  const cardStyle = [
    styles.card,
    { backgroundColor: colors.card, borderColor: colors.border },
  ];
  const w = matchSize.width;
  const h = matchSize.height;

  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <StepHeader
        step={3}
        stepTitle="Processing"
        onClose={() => navigation.navigate('MainTabs', { screen: 'Home' })}
        onMenu={() => setShowMenu(true)}
      />

      <ScrollView contentContainerStyle={styles.content}>
        {/* ---------- Overall progress ---------- */}
        <View style={[cardStyle, styles.progressCard]}>
          <View style={styles.row}>
            <Text style={[styles.percent, { color: colors.text }]}>
              {percent}%
            </Text>
            <View style={styles.progressTexts}>
              <Text style={[styles.stageTitle, { color: colors.text }]}>
                Localizing frames
              </Text>
              <Text style={[styles.small, { color: colors.textSecondary }]}>
                ~{minutesLeft} min left · 5.8 fps
              </Text>
            </View>
            <StatusBadge status="running" label="Running" />
          </View>
          <View
            style={[styles.track, { backgroundColor: colors.progressTrack }]}
          >
            <View
              style={[
                styles.fill,
                { width: percent + '%', backgroundColor: colors.blue },
              ]}
            />
          </View>
          <View style={styles.rowBetween}>
            <Text style={[styles.mono, { color: colors.textSecondary }]}>
              {withCommas(framesDone)} / {withCommas(TOTAL_FRAMES)} frames
            </Text>
            <Text style={[styles.small, { color: colors.textSecondary }]}>
              on Lab PC
            </Text>
          </View>
        </View>

        {/* ---------- Frame ↔ Map matching picture ---------- */}
        <View style={[cardStyle, styles.matchCard]}>
          <View
            style={styles.matchPictures}
            onLayout={e => setMatchSize(e.nativeEvent.layout)}
          >
            <SatelliteView
              source={images.droneFrame}
              zoom={1.6}
              offsetX={0.2}
              offsetY={0.25}
              style={styles.half}
            />
            <View style={styles.splitLine} />
            <SatelliteView
              zoom={2.2}
              offsetX={0.55}
              offsetY={0.2}
              style={styles.half}
            />

            {/* Lines connecting matching points */}
            <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
              {MATCH_LINES.map((line, i) => {
                const lineColor = line[4] ? '#4ADE80' : '#F87171';
                return (
                  <React.Fragment key={i}>
                    <Line
                      x1={line[0] * w * 0.5}
                      y1={line[1] * h}
                      x2={line[2] * w}
                      y2={line[3] * h}
                      stroke={lineColor}
                      strokeWidth={1.2}
                      opacity={0.85}
                    />
                    <Circle
                      cx={line[0] * w * 0.5}
                      cy={line[1] * h}
                      r={2.5}
                      fill={lineColor}
                    />
                    <Circle
                      cx={line[2] * w}
                      cy={line[3] * h}
                      r={2.5}
                      fill={lineColor}
                    />
                  </React.Fragment>
                );
              })}
            </Svg>

            <View
              style={[
                styles.chip,
                styles.chipLeft,
                { backgroundColor: colors.mapChip },
              ]}
            >
              <Text style={styles.chipText}>Frame</Text>
            </View>
            <View
              style={[
                styles.chip,
                styles.chipRight,
                { backgroundColor: colors.mapChip },
              ]}
            >
              <Text style={styles.chipText}>Map</Text>
            </View>
          </View>

          <View style={[styles.rowBetween, styles.matchFooter]}>
            <View style={styles.row}>
              <Check size={15} color={colors.green} />
              <Text style={[styles.matched, { color: colors.green }]}>
                Position matched
              </Text>
            </View>
            <Text style={[styles.mono, { color: colors.text }]}>
              142 points
            </Text>
          </View>
        </View>

        {/* ---------- The 4 processing stages ---------- */}
        <View style={cardStyle}>
          {processingStages.map((stage, index) => {
            // The active stage shows the live percentage
            const value =
              stage.state === 'active' ? localizePercent + '%' : stage.value;
            let valueColor = colors.textSecondary;
            if (stage.state === 'active') {
              valueColor = colors.blue;
            } else if (stage.state === 'done') {
              valueColor = colors.text;
            }
            return (
              <View
                key={stage.title}
                style={[
                  styles.stageRow,
                  index < processingStages.length - 1 && {
                    borderBottomWidth: 1,
                    borderBottomColor: colors.divider,
                  },
                ]}
              >
                {renderStageIcon(stage, index)}
                <View style={styles.stageTexts}>
                  <Text
                    style={[
                      styles.stageTitle,
                      {
                        color:
                          stage.state === 'waiting'
                            ? colors.textSecondary
                            : colors.text,
                      },
                    ]}
                  >
                    {stage.title}
                  </Text>
                  <Text style={[styles.small, { color: colors.textSecondary }]}>
                    {stage.subtitle}
                  </Text>
                </View>
                <Text style={[styles.mono, { color: valueColor }]}>
                  {value}
                </Text>
              </View>
            );
          })}
        </View>
      </ScrollView>

      {/* ---------- Footer ---------- */}
      <View style={[styles.footer, { borderTopColor: colors.divider }]}>
        <Text style={[styles.footerText, { color: colors.textSecondary }]}>
          You get a notification when it is done. Your phone can be locked.
        </Text>
        <AppButton
          title="Cancel processing"
          variant="secondary"
          onPress={() => navigation.navigate('NewSimRoute')}
        />
      </View>

      <SimulationMenuSheet
        visible={showMenu}
        onClose={() => setShowMenu(false)}
        navigation={navigation}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    paddingHorizontal: SCREEN_PADDING,
    paddingBottom: 24,
  },
  card: {
    borderWidth: 1,
    borderRadius: RADIUS,
    overflow: 'hidden',
    marginBottom: 12,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  progressCard: {
    padding: 14,
  },
  percent: {
    fontFamily: fonts.condensedBold,
    fontSize: scale(36),
    marginRight: 12,
  },
  progressTexts: {
    flex: 1,
  },
  track: {
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
    marginTop: 10,
    marginBottom: 10,
  },
  fill: {
    height: 4,
  },
  matchCard: {},
  matchPictures: {
    flexDirection: 'row',
    aspectRatio: 2.15,
  },
  half: {
    flex: 1,
  },
  splitLine: {
    width: 2,
    backgroundColor: '#0A0A0A',
  },
  chip: {
    position: 'absolute',
    top: 10,
    borderRadius: 6,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  chipLeft: {
    left: 10,
  },
  chipRight: {
    left: '53%',
  },
  chipText: {
    color: '#FFFFFF',
    fontFamily: fonts.regular,
    fontSize: 12,
  },
  matchFooter: {
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  matched: {
    fontFamily: fonts.semiBold,
    fontSize: 14,
    marginLeft: 8,
  },
  stageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  stageIcon: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stageNumber: {
    fontFamily: fonts.medium,
    fontSize: 12,
  },
  stageTexts: {
    flex: 1,
    marginLeft: 12,
  },
  stageTitle: {
    fontFamily: fonts.semiBold,
    fontSize: 15,
  },
  small: {
    fontFamily: fonts.regular,
    fontSize: 12.5,
    marginTop: 1,
  },
  mono: {
    fontFamily: fonts.mono,
    fontSize: 12,
  },
  footer: {
    borderTopWidth: 1,
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: 10,
    paddingBottom: 8,
  },
  footerText: {
    textAlign: 'center',
    fontFamily: fonts.regular,
    fontSize: 12.5,
    marginBottom: 10,
  },
});
