/**
 * NavigationScreen.js
 * ---------------------------------------------------------------
 * Step 4 · Navigation
 * Shows the drone camera, the map with the route and the next
 * turn cue, plus playback controls (play / pause, speed).
 *
 * Opened from: Processing (when it reaches 100%) or Report "Replay".
 *
 *   < (back)       → Projects tab
 *   Report icon    → Report screen
 *   Play / Pause   → starts or stops the replay timer
 *   1× / 2× / 4×   → changes the replay speed
 */
import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Polyline, Polygon, Line } from 'react-native-svg';
import {
  ChevronLeft,
  FileText,
  LocateFixed,
  CornerUpRight,
  ArrowUp,
  Pause,
  Play,
} from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';
import { fonts } from '../styles/fonts';
import { SCREEN_PADDING, scale } from '../styles/layout';
import images from '../assets/images';
import ScreenHeader from '../components/ScreenHeader';
import SatelliteView from '../components/SatelliteView';
import RouteMarker from '../components/RouteMarker';
import MapLegend from '../components/MapLegend';

const TOTAL_SECONDS = 522; // the video is 08:42 long
const SPEEDS = [1, 2, 4];

// Positions on the map (fractions 0 – 1 of the map's width / height)
const CHECKPOINT_1 = { x: 0.11, y: 0.43 };
const CHECKPOINT_2 = { x: 0.79, y: 0.79 };
const DRONE = { x: 0.49, y: 0.49 };

/**
 * formatTime(seconds, withTenths)
 * 161.2 → "02:41" (or "02:41.2" when withTenths is true)
 */
function formatTime(seconds, withTenths) {
  const minutes = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  let text =
    String(minutes).padStart(2, '0') + ':' + String(secs).padStart(2, '0');
  if (withTenths) {
    text += '.' + Math.floor((seconds * 10) % 10);
  }
  return text;
}

export default function NavigationScreen({ navigation }) {
  const { colors } = useTheme();

  const [isPlaying, setIsPlaying] = useState(true);
  const [time, setTime] = useState(161.2); // 02:41.2 like the design
  const [speedIndex, setSpeedIndex] = useState(0);
  const [mapSize, setMapSize] = useState({ width: 0, height: 0 });

  // While playing, move the time forward every 0.1 seconds
  useEffect(() => {
    if (!isPlaying) {
      return;
    }
    const timer = setInterval(() => {
      setTime(oldTime => {
        const newTime = oldTime + 0.1 * SPEEDS[speedIndex];
        return newTime >= TOTAL_SECONDS ? TOTAL_SECONDS : newTime;
      });
    }, 100);
    return () => clearInterval(timer);
  }, [isPlaying, speedIndex]);

  /**
   * changeSpeed()
   * 1× → 2× → 4× → back to 1×
   */
  function changeSpeed() {
    setSpeedIndex((speedIndex + 1) % SPEEDS.length);
  }

  // Helpers to turn fractions into points on the map
  const W = mapSize.width;
  const H = mapSize.height;
  function px(point) {
    return point.x * W + ',' + point.y * H;
  }

  const progress = time / TOTAL_SECONDS; // 0 – 1, for the slider

  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <ScreenHeader
        title="F-7 Markaz to Blue Area"
        LeftIcon={ChevronLeft}
        onLeftPress={() =>
          navigation.navigate('MainTabs', { screen: 'Projects' })
        }
        RightIcon={FileText}
        onRightPress={() => navigation.navigate('Report')}
      />

      {/* ---------- Drone camera ---------- */}
      <SatelliteView
        source={images.droneFrame}
        zoom={1.15}
        offsetX={0.08}
        offsetY={0}
        style={styles.camera}
      >
        <View
          style={[
            styles.chip,
            styles.topLeft,
            { backgroundColor: colors.mapChip },
          ]}
        >
          <Text style={styles.monoChip}>{formatTime(time, true)}</Text>
        </View>
        <View
          style={[
            styles.chip,
            styles.topRight,
            styles.row,
            { backgroundColor: colors.mapChip },
          ]}
        >
          <View style={[styles.dot, { backgroundColor: colors.green }]} />
          <Text style={styles.chipText}>142 points</Text>
        </View>
        <View
          style={[
            styles.chip,
            styles.bottomLeft,
            { backgroundColor: colors.mapChip },
          ]}
        >
          <Text style={styles.monoChip}>ALT 121 m · HDG 002°</Text>
        </View>
        {/* Small crosshair in the middle of the camera */}
        <View pointerEvents="none" style={styles.crosshairHolder}>
          <View style={styles.crossH} />
          <View style={styles.crossV} />
        </View>
      </SatelliteView>

      {/* ---------- Map with planned / drone / replanned paths ---------- */}
      <SatelliteView
        zoom={1.45}
        offsetX={0.22}
        offsetY={0.22}
        style={styles.map}
      >
        <View
          style={StyleSheet.absoluteFill}
          onLayout={e => setMapSize(e.nativeEvent.layout)}
        >
          {W > 0 ? (
            <Svg style={StyleSheet.absoluteFill}>
              {/* Planned route (white) */}
              <Polyline
                points={
                  '0,' +
                  0.39 * H +
                  ' ' +
                  px(CHECKPOINT_1) +
                  ' ' +
                  px(CHECKPOINT_2) +
                  ' ' +
                  W +
                  ',' +
                  0.88 * H
                }
                fill="none"
                stroke="#FFFFFF"
                strokeWidth={3}
              />
              {/* Where the drone really flew (red) */}
              <Polyline
                points={
                  '0,' +
                  0.25 * H +
                  ' ' +
                  px(CHECKPOINT_1) +
                  ' ' +
                  0.45 * W +
                  ',' +
                  0.47 * H
                }
                fill="none"
                stroke={colors.red}
                strokeWidth={3.5}
              />
              {/* Heading cone in front of the drone */}
              <Polygon
                points={
                  px(DRONE) +
                  ' ' +
                  0.6 * W +
                  ',' +
                  0.34 * H +
                  ' ' +
                  0.67 * W +
                  ',' +
                  0.45 * H +
                  ' ' +
                  0.53 * W +
                  ',' +
                  0.57 * H
                }
                fill="rgba(225,28,35,0.55)"
              />
              {/* New (replanned) path to checkpoint 2 (orange, dashed) */}
              <Line
                x1={DRONE.x * W}
                y1={DRONE.y * H}
                x2={CHECKPOINT_2.x * W}
                y2={CHECKPOINT_2.y * H}
                stroke={colors.amber}
                strokeWidth={3}
                strokeDasharray="7,6"
              />
            </Svg>
          ) : null}

          {/* Checkpoint markers and the drone */}
          <View
            style={[
              styles.marker,
              { left: CHECKPOINT_1.x * W - 14, top: CHECKPOINT_1.y * H - 14 },
            ]}
          >
            <View style={[styles.cpReached, { backgroundColor: colors.red }]}>
              <Text style={styles.cpReachedText}>1</Text>
            </View>
          </View>
          <View
            style={[
              styles.marker,
              { left: CHECKPOINT_2.x * W - 13, top: CHECKPOINT_2.y * H - 13 },
            ]}
          >
            <RouteMarker id="2" size={26} onMap={true} />
          </View>
          <View
            style={[
              styles.marker,
              { left: DRONE.x * W - 13, top: DRONE.y * H - 13 },
            ]}
          >
            <View style={[styles.drone, { backgroundColor: colors.red }]}>
              <Play size={11} color="#FFFFFF" fill="#FFFFFF" />
            </View>
          </View>
        </View>

        <View
          style={[
            styles.chip,
            styles.topLeft,
            styles.row,
            { backgroundColor: colors.mapChip },
          ]}
        >
          <View style={[styles.dot, { backgroundColor: colors.amber }]} />
          <Text style={[styles.chipText, { color: colors.amber }]}>
            Off route 68 m · replanned
          </Text>
        </View>
        <TouchableOpacity
          style={[styles.locate, { backgroundColor: colors.mapChip }]}
        >
          <LocateFixed size={17} color="#FFFFFF" />
        </TouchableOpacity>
        <MapLegend
          items={[
            { label: 'Planned', color: '#FFFFFF' },
            { label: 'Drone', color: colors.red },
            { label: 'Replanned', color: colors.amber, dashed: true },
          ]}
          style={styles.legend}
        />
      </SatelliteView>

      {/* ---------- Next turn cue ---------- */}
      <View style={[styles.cuePanel, { backgroundColor: colors.card }]}>
        <View style={styles.row}>
          <View style={[styles.cueIcon, { backgroundColor: colors.red }]}>
            <CornerUpRight size={26} color="#FFFFFF" />
          </View>
          <View style={styles.cueTexts}>
            <Text style={[styles.cueTitle, { color: colors.text }]}>
              TURN RIGHT
            </Text>
            <Text style={[styles.small, { color: colors.textSecondary }]}>
              55° · fly straight to Checkpoint 2
            </Text>
          </View>
          <View style={styles.nextCp}>
            <Text style={[styles.nextLabel, { color: colors.textMuted }]}>
              NEXT CP
            </Text>
            <View style={styles.rowEnd}>
              <Text style={[styles.nextValue, { color: colors.text }]}>
                250
              </Text>
              <Text style={[styles.unit, { color: colors.textSecondary }]}>
                m
              </Text>
            </View>
          </View>
        </View>
        <View style={[styles.row, styles.thenRow]}>
          <ArrowUp size={14} color={colors.amber} />
          <Text style={[styles.thenText, { color: colors.textSecondary }]}>
            Then 250 m straight to Checkpoint 2
          </Text>
        </View>
      </View>

      {/* ---------- Playback controls ---------- */}
      <View style={[styles.playback, { borderTopColor: colors.divider }]}>
        <TouchableOpacity
          onPress={() => setIsPlaying(!isPlaying)}
          style={[styles.playButton, { backgroundColor: colors.red }]}
        >
          {isPlaying ? (
            <Pause size={18} color="#FFFFFF" fill="#FFFFFF" />
          ) : (
            <Play size={18} color="#FFFFFF" fill="#FFFFFF" />
          )}
        </TouchableOpacity>

        <View style={styles.sliderArea}>
          <View style={styles.slider}>
            <View
              style={[
                styles.sliderTrack,
                { backgroundColor: colors.progressTrack },
              ]}
            />
            <View
              style={[
                styles.sliderPlayed,
                { width: progress * 100 + '%', backgroundColor: colors.text },
              ]}
            />
            {/* Start, checkpoint 1 (passed), checkpoint 2, destination */}
            <View
              style={[
                styles.tick,
                styles.tickFilled,
                {
                  left: '0%',
                  backgroundColor: colors.text,
                  borderColor: colors.text,
                },
              ]}
            />
            <View
              style={[
                styles.tickSmall,
                { left: '22%', backgroundColor: colors.red },
              ]}
            />
            <View
              style={[
                styles.tick,
                {
                  left: '69%',
                  borderColor: colors.text,
                  backgroundColor: colors.background,
                },
              ]}
            />
            <View
              style={[
                styles.tick,
                {
                  left: '100%',
                  borderColor: colors.text,
                  backgroundColor: colors.background,
                },
              ]}
            />
            {/* Current position knob */}
            <View
              style={[
                styles.knob,
                {
                  left: progress * 100 + '%',
                  borderColor: colors.red,
                  backgroundColor: colors.background,
                },
              ]}
            />
          </View>
          <View style={styles.rowBetween}>
            <Text style={[styles.mono, { color: colors.textSecondary }]}>
              {formatTime(time, false)}
            </Text>
            <Text style={[styles.mono, { color: colors.textSecondary }]}>
              {formatTime(TOTAL_SECONDS, false)}
            </Text>
          </View>
        </View>

        <TouchableOpacity onPress={changeSpeed} hitSlop={10}>
          <Text style={[styles.speed, { color: colors.text }]}>
            {SPEEDS[speedIndex]}×
          </Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  rowEnd: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  camera: {
    flex: 0.52,
  },
  map: {
    flex: 1,
  },
  chip: {
    position: 'absolute',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  topLeft: {
    top: 10,
    left: 10,
  },
  topRight: {
    top: 10,
    right: 10,
  },
  bottomLeft: {
    bottom: 10,
    left: 10,
  },
  monoChip: {
    color: '#FFFFFF',
    fontFamily: fonts.mono,
    fontSize: 12,
  },
  chipText: {
    color: '#FFFFFF',
    fontFamily: fonts.medium,
    fontSize: 12,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    marginRight: 6,
  },
  crosshairHolder: {
    position: 'absolute',
    top: '42%',
    left: '50%',
    width: 22,
    height: 22,
    marginLeft: -11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  crossH: {
    position: 'absolute',
    width: 22,
    height: 1.5,
    backgroundColor: 'rgba(255,255,255,0.85)',
  },
  crossV: {
    position: 'absolute',
    width: 1.5,
    height: 22,
    backgroundColor: 'rgba(255,255,255,0.85)',
  },
  marker: {
    position: 'absolute',
  },
  cpReached: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cpReachedText: {
    color: '#FFFFFF',
    fontFamily: fonts.semiBold,
    fontSize: 12,
  },
  drone: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 2,
  },
  locate: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 34,
    height: 34,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  legend: {
    position: 'absolute',
    left: 10,
    bottom: 10,
  },
  cuePanel: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: 14,
    paddingBottom: 10,
  },
  cueIcon: {
    width: scale(56),
    height: scale(56),
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cueTexts: {
    flex: 1,
    marginLeft: 14,
  },
  cueTitle: {
    fontFamily: fonts.condensedBold,
    fontSize: scale(28),
    lineHeight: scale(30),
  },
  small: {
    fontFamily: fonts.regular,
    fontSize: 12.5,
  },
  nextCp: {
    alignItems: 'flex-end',
  },
  nextLabel: {
    fontFamily: fonts.semiBold,
    fontSize: 10.5,
    letterSpacing: 1.4,
  },
  nextValue: {
    fontFamily: fonts.condensedBold,
    fontSize: scale(24),
  },
  unit: {
    fontFamily: fonts.regular,
    fontSize: 12,
    marginLeft: 4,
    marginBottom: 4,
  },
  thenRow: {
    marginTop: 10,
  },
  thenText: {
    fontFamily: fonts.regular,
    fontSize: 13,
    marginLeft: 8,
  },
  playback: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    paddingHorizontal: SCREEN_PADDING,
    paddingVertical: 10,
  },
  playButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sliderArea: {
    flex: 1,
    marginHorizontal: 14,
  },
  slider: {
    height: 18,
    justifyContent: 'center',
    marginBottom: 2,
  },
  sliderTrack: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 3,
    borderRadius: 2,
  },
  sliderPlayed: {
    position: 'absolute',
    left: 0,
    height: 3,
    borderRadius: 2,
  },
  tick: {
    position: 'absolute',
    width: 10,
    height: 10,
    marginLeft: -5,
    borderRadius: 5,
    borderWidth: 1.5,
  },
  tickFilled: {},
  tickSmall: {
    position: 'absolute',
    width: 6,
    height: 6,
    marginLeft: -3,
    borderRadius: 3,
  },
  knob: {
    position: 'absolute',
    width: 16,
    height: 16,
    marginLeft: -8,
    borderRadius: 8,
    borderWidth: 2.5,
  },
  mono: {
    fontFamily: fonts.mono,
    fontSize: 11,
  },
  speed: {
    fontFamily: fonts.medium,
    fontSize: 14,
  },
});
