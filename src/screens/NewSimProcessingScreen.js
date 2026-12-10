/**
 * NewSimProcessingScreen.js
 * ---------------------------------------------------------------
 * New simulation · Step 3 of 5 · Processing
 * Live progress of the run on the workstation (Lab PC).
 *
 * Every second it asks GET /api/simulations/{id}/progress and shows:
 *   - the overall percentage, the current stage, time left, speed,
 *   - the latest map-fix attempt: the drone frame next to the map
 *     crop with the matched points (green = kept, red = rejected),
 *   - the 5 stages of the pipeline (done / running / waiting).
 *
 * The run keeps going on the Lab PC when this screen is closed or the
 * phone is locked. When it finishes, Step 4 · Navigation opens.
 *
 * Opened from: Step 2 "Start processing", or a running simulation
 *              in Projects / Home.  Route param: { id }
 *
 *   X                 → back to Home (processing continues)
 *   ...               → Simulation menu
 *   Cancel processing → stops the run, back to Step 2 · Map & route
 */
import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, Image, Alert, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Line, Circle } from 'react-native-svg';
import { Check, X as XIcon } from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';
import { useData } from '../context/DataContext';
import { useSimulation } from '../context/SimulationContext';
import { fonts } from '../styles/fonts';
import { RADIUS, SCREEN_PADDING, scale } from '../styles/layout';
import StepHeader from '../components/StepHeader';
import StatusBadge from '../components/StatusBadge';
import AppButton from '../components/AppButton';
import ProgressBar from '../components/ProgressBar';
import SimulationMenuSheet from '../components/SimulationMenuSheet';
import Toast, { useToast } from '../components/Toast';
import * as aeronav from '../api/aeronav';
import { apiUrl } from '../api/client';
import { formatClock, formatDuration, withCommas } from '../utils/format';

const POLL_EVERY = 1000; // milliseconds

/**
 * containRect(box, image)
 * Where a picture appears when it is fitted inside a box without
 * cutting anything off ("contain"): { left, top, width, height }.
 */
function containRect(box, image) {
  const s = Math.min(box.width / image.width, box.height / image.height);
  const width = image.width * s;
  const height = image.height * s;
  return {
    left: box.left + (box.width - width) / 2,
    top: (box.height - height) / 2,
    width,
    height,
  };
}

export default function NewSimProcessingScreen({ navigation, route }) {
  const { colors } = useTheme();
  const { refresh, findSimulation } = useData();
  const { draft, openSimulation } = useSimulation();
  const { toast, showToast } = useToast();
  const id = route.params ? route.params.id : null;
  const simulation = findSimulation(id);

  const [live, setLive] = useState(null); // last answer of /progress
  const [error, setError] = useState('');
  const [showMenu, setShowMenu] = useState(false);
  const [matchSize, setMatchSize] = useState({ width: 0, height: 0 });
  // Real sizes of the two live pictures (they are 16:9 for most videos)
  const [frameSize, setFrameSize] = useState({ width: 16, height: 9 });
  const [tileSize, setTileSize] = useState({ width: 16, height: 9 });

  // Opened from Home / Projects: load this simulation into the
  // "New simulation" draft, so the menu (Discard) acts on it
  useEffect(() => {
    if (simulation && draft.id !== simulation.id) {
      openSimulation(simulation);
    }
  }, [simulation, draft.id, openSimulation]);

  // Ask the workstation for the progress every second
  useEffect(() => {
    if (!id) {
      return;
    }
    let stopped = false;
    let timer = null;
    let trackLength = 0; // we do not draw the track here: skip old points

    async function poll() {
      try {
        const data = await aeronav.getProgress(id, trackLength);
        if (stopped) {
          return;
        }
        trackLength = data.trackLength || trackLength;
        setLive(data);
        setError('');
        if (data.finished) {
          // Finished: show the replay (Step 4)
          refresh();
          navigation.replace('Navigation', { id });
          return;
        }
        if (data.status !== 'processing') {
          refresh(); // stopped or cancelled: the screen shows the note
          return;
        }
      } catch (e) {
        if (stopped) {
          return;
        }
        setError(e.message);
      }
      timer = setTimeout(poll, POLL_EVERY);
    }

    poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [id, navigation, refresh]);

  /** Goes back to Step 2 with this simulation loaded. */
  async function backToRoute() {
    try {
      const record = await aeronav.getSimulation(id);
      openSimulation(record);
      navigation.popTo('NewSimRoute');
    } catch (e) {
      showToast(e.message);
    }
  }

  /** Asks, then stops the run (POST /api/simulations/{id}/cancel). */
  function confirmCancel() {
    Alert.alert(
      'Cancel processing?',
      'The run stops on the Lab PC. Your inputs stay, so you can start it again.',
      [
        { text: 'Keep running', style: 'cancel' },
        {
          text: 'Cancel processing',
          style: 'destructive',
          onPress: async () => {
            try {
              await aeronav.cancelSimulation(id);
              await refresh();
              await backToRoute();
            } catch (e) {
              showToast(e.message);
            }
          },
        },
      ],
    );
  }

  /**
   * renderStageIcon(stage, index)
   * Done    → circle with a green check
   * Running → blue circle with the step number
   * Waiting → grey circle with the step number
   */
  function renderStageIcon(stage, index) {
    if (stage.state === 'done') {
      return (
        <View style={[styles.stageIcon, { borderColor: colors.border }]}>
          <Check size={14} color={colors.green} />
        </View>
      );
    }
    const isActive = stage.state === 'running';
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

  // ---------- The run stopped (cancelled / error on the Lab PC) ----------
  const stopped = live && !live.finished && live.status !== 'processing';
  if (stopped) {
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
        <View style={styles.content}>
          <View style={[cardStyle, styles.progressCard]}>
            <Text style={[styles.stageTitle, { color: colors.text }]}>
              Processing stopped
            </Text>
            <Text style={[styles.small, { color: colors.textSecondary }]}>
              {live.note || 'The run is not processing any more.'}
            </Text>
          </View>
          <AppButton title="Back to Map & route" onPress={backToRoute} />
        </View>
        <SimulationMenuSheet
          visible={showMenu}
          onClose={() => setShowMenu(false)}
          navigation={navigation}
          onMessage={showToast}
        />
        <Toast toast={toast} bottom={30} />
      </SafeAreaView>
    );
  }

  // ---------- Numbers for the progress card ----------
  const percent = live ? Math.round(live.progress || 0) : 0;
  const stages = (live && live.stages) || [];
  const runningStage = stages.find(s => s.state === 'running');
  const queued = live && live.stage === 'queued';

  let stageTitle = 'Connecting to the Lab PC…';
  let stageLine = error || '';
  if (live) {
    if (queued) {
      stageTitle = 'Waiting in line';
      stageLine =
        'Another simulation is running · position ' + (live.queuePosition || 1);
    } else {
      stageTitle = runningStage ? runningStage.title : 'Starting';
      const parts = [];
      if (live.remaining) {
        parts.push('~' + formatDuration(live.remaining) + ' left');
      }
      if (live.fps) {
        parts.push(live.fps.toFixed(1) + ' fps');
      }
      stageLine =
        parts.join(' · ') || (runningStage ? runningStage.detail : '');
      if (live.search && live.search.total) {
        stageLine =
          'Searching the map area · ' +
          live.search.tried +
          ' of ' +
          live.search.total;
      }
    }
  }

  // ---------- The latest map-fix attempt ----------
  const attempt = live ? live.attempt : null;
  const half = { width: (matchSize.width - 2) / 2, height: matchSize.height };
  const frameRect = containRect({ ...half, left: 0 }, frameSize);
  const tileRect = containRect({ ...half, left: half.width + 2 }, tileSize);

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
        {simulation ? (
          <Text
            numberOfLines={1}
            style={[styles.simName, { color: colors.textSecondary }]}
          >
            {simulation.name}
          </Text>
        ) : null}

        {/* ---------- Overall progress ---------- */}
        <View style={[cardStyle, styles.progressCard]}>
          <View style={styles.row}>
            <Text style={[styles.percent, { color: colors.text }]}>
              {percent}%
            </Text>
            <View style={styles.progressTexts}>
              <Text style={[styles.stageTitle, { color: colors.text }]}>
                {stageTitle}
              </Text>
              <Text
                numberOfLines={2}
                style={[
                  styles.small,
                  { color: error ? colors.failRed : colors.textSecondary },
                ]}
              >
                {stageLine}
              </Text>
            </View>
            <StatusBadge
              status="running"
              label={queued ? 'Queued' : 'Running'}
            />
          </View>
          <ProgressBar value={percent / 100} style={styles.bar} />
          <View style={styles.rowBetween}>
            <Text style={[styles.mono, { color: colors.textSecondary }]}>
              {live && live.totalFrames
                ? withCommas(live.frames || 0) +
                  ' / ' +
                  withCommas(live.totalFrames) +
                  ' frames'
                : '— frames'}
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
            {attempt && matchSize.width > 0 ? (
              <>
                <Image
                  source={{
                    uri: apiUrl(
                      aeronav.liveImagePath(id, 'frame', live.attemptNo),
                    ),
                  }}
                  onLoad={e => setFrameSize(e.nativeEvent.source)}
                  fadeDuration={0}
                  style={[styles.livePicture, frameRect]}
                />
                <Image
                  source={{
                    uri: apiUrl(
                      aeronav.liveImagePath(id, 'tile', live.attemptNo),
                    ),
                  }}
                  onLoad={e => setTileSize(e.nativeEvent.source)}
                  fadeDuration={0}
                  style={[styles.livePicture, tileRect]}
                />
                <View style={[styles.splitLine, { left: half.width }]} />
                {/* Lines between matching points (0–1 of each picture) */}
                <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
                  {(attempt.lines || []).map((line, i) => {
                    const lineColor = line[4] ? '#4ADE80' : '#F87171';
                    const x1 = frameRect.left + line[0] * frameRect.width;
                    const y1 = frameRect.top + line[1] * frameRect.height;
                    const x2 = tileRect.left + line[2] * tileRect.width;
                    const y2 = tileRect.top + line[3] * tileRect.height;
                    return (
                      <React.Fragment key={i}>
                        <Line
                          x1={x1}
                          y1={y1}
                          x2={x2}
                          y2={y2}
                          stroke={lineColor}
                          strokeWidth={1.1}
                          opacity={0.85}
                        />
                        <Circle cx={x1} cy={y1} r={2.2} fill={lineColor} />
                        <Circle cx={x2} cy={y2} r={2.2} fill={lineColor} />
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
                    { left: half.width + 10, backgroundColor: colors.mapChip },
                  ]}
                >
                  <Text style={styles.chipText}>Map</Text>
                </View>
              </>
            ) : (
              <View style={styles.waiting}>
                <Text style={[styles.small, { color: colors.textSecondary }]}>
                  The first map match appears here…
                </Text>
              </View>
            )}
          </View>
          <View style={[styles.rowBetween, styles.matchFooter]}>
            {attempt ? (
              <View style={[styles.row, styles.flexShrink]}>
                {attempt.accepted ? (
                  <Check size={15} color={colors.green} />
                ) : (
                  <XIcon size={15} color={colors.amber} />
                )}
                <Text
                  numberOfLines={1}
                  style={[
                    styles.matched,
                    { color: attempt.accepted ? colors.green : colors.amber },
                  ]}
                >
                  {attempt.accepted
                    ? 'Position matched · ' + formatClock(attempt.t)
                    : 'No match · ' +
                      (attempt.reason || formatClock(attempt.t))}
                </Text>
              </View>
            ) : (
              <Text style={[styles.small, { color: colors.textSecondary }]}>
                Waiting for a map fix
              </Text>
            )}
            <Text style={[styles.mono, { color: colors.text }]}>
              {attempt ? (attempt.inliers || 0) + ' points' : ''}
            </Text>
          </View>
        </View>

        {/* ---------- The processing stages ---------- */}
        <View style={cardStyle}>
          {stages.map((stage, index) => {
            let value = 'Waiting';
            let valueColor = colors.textSecondary;
            if (stage.state === 'done') {
              value = formatClock(stage.seconds || 0);
              valueColor = colors.text;
            } else if (stage.state === 'running') {
              // How far this stage is (the overall bar is split into stages)
              const span = Math.max(1, stage.to - stage.from);
              const stagePercent = Math.round(
                ((live.progress - stage.from) / span) * 100,
              );
              value = Math.min(100, Math.max(0, stagePercent)) + '%';
              valueColor = colors.blue;
            }
            return (
              <View
                key={stage.key}
                style={[
                  styles.stageRow,
                  index < stages.length - 1 && [
                    styles.rowLine,
                    { borderBottomColor: colors.divider },
                  ],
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
                    {stage.detail}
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
          The run continues on the Lab PC if you close this screen or lock your
          phone. The result appears in Projects.
        </Text>
        <AppButton
          title="Cancel processing"
          variant="secondary"
          onPress={confirmCancel}
        />
      </View>

      <SimulationMenuSheet
        visible={showMenu}
        onClose={() => setShowMenu(false)}
        navigation={navigation}
        processing={true}
        onMessage={showToast}
      />
      <Toast toast={toast} bottom={130} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  rowLine: {
    borderBottomWidth: 1,
  },
  screen: {
    flex: 1,
  },
  content: {
    paddingHorizontal: SCREEN_PADDING,
    paddingBottom: 24,
  },
  simName: {
    fontFamily: fonts.medium,
    fontSize: 13,
    marginBottom: 8,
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
  flexShrink: {
    flexShrink: 1,
    marginRight: 8,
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
    marginRight: 8,
  },
  bar: {
    marginTop: 10,
    marginBottom: 10,
  },
  matchCard: {},
  matchPictures: {
    aspectRatio: 2.15,
    backgroundColor: '#000000',
  },
  livePicture: {
    position: 'absolute',
  },
  waiting: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  splitLine: {
    position: 'absolute',
    top: 0,
    bottom: 0,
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
    marginRight: 8,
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
