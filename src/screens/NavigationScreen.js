/**
 * NavigationScreen.js
 * ---------------------------------------------------------------
 * Step 4 · Navigation (replay of a processed flight)
 * Shows the analysed camera frame, the map with the planned route,
 * the path the drone flew so far, the cue the decision maker gave at
 * that moment (FORWARD / LEFT / RIGHT / STOP) and playback controls.
 *
 * Opened from: Processing (when it reaches 100%), Report "Replay"
 * and Projects (finished simulations). Route params: { id }.
 *
 * Data (from the workstation):
 *   GET /api/simulations/{id}         → name, altitude, points, map
 *   GET /api/simulations/{id}/report  → lost intervals, title
 *   GET /api/simulations/{id}/track   → one record per analysed frame
 *   GET /api/simulations/{id}/frames/{k}.jpg → camera picture of frame k
 *
 *   < (back)       → Projects tab
 *   Report icon    → Report screen
 *   Play / Pause   → starts or stops the replay clock
 *   Slider         → tap or drag to jump to a moment
 *   1× / 2× / 4×   → changes the replay speed
 *   Locate button  → follow the drone (zoomed in) / show the whole route
 */
import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Polyline, Polygon, Circle } from 'react-native-svg';
import {
  ChevronLeft,
  FileText,
  LocateFixed,
  CornerUpRight,
  CornerUpLeft,
  ArrowUp,
  OctagonX,
  TriangleAlert,
  Flag,
  Pause,
  Play,
} from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';
import { useData } from '../context/DataContext';
import * as aeronav from '../api/aeronav';
import { apiUrl } from '../api/client';
import { fonts } from '../styles/fonts';
import { SCREEN_PADDING, scale } from '../styles/layout';
import ScreenHeader from '../components/ScreenHeader';
import MapPreview from '../components/MapPreview';
import RouteMarker from '../components/RouteMarker';
import MapLegend from '../components/MapLegend';
import AppButton from '../components/AppButton';
import { bearing, distanceInMeters, pointLabels } from '../utils/geo';
import { formatClock } from '../utils/format';
import { backOrNavigate } from '../navigation/openProject';

const SPEEDS = [1, 2, 4];
const TICK_MS = 100; // the replay clock moves 10 times per second

// Icon and title of every cue the backend can give
const CUES = {
  FORWARD: { Icon: ArrowUp, title: 'FORWARD' },
  LEFT: { Icon: CornerUpLeft, title: 'TURN LEFT' },
  RIGHT: { Icon: CornerUpRight, title: 'TURN RIGHT' },
  STOP: { Icon: OctagonX, title: 'STOP' },
};

/**
 * frameAt(frames, t)
 * Index of the last frame at or before time t (frames are sorted by
 * time), or -1 when t is before the first frame. Binary search, so it
 * stays fast for long videos.
 */
function frameAt(frames, t) {
  if (frames.length === 0 || t < frames[0].t) {
    return -1;
  }
  let low = 0;
  let high = frames.length - 1;
  while (low < high) {
    const middle = Math.ceil((low + high) / 2);
    if (frames[middle].t <= t) {
      low = middle;
    } else {
      high = middle - 1;
    }
  }
  return low;
}

/**
 * nextLegText(points, labels, nextIndex, forwardTolerance)
 * The "Then ..." line under the cue: what happens at the next point.
 */
function nextLegText(points, labels, nextIndex, forwardTolerance) {
  if (nextIndex >= points.length - 1) {
    return 'Then land at the destination';
  }
  const before = points[nextIndex - 1];
  const here = points[nextIndex];
  const after = points[nextIndex + 1];
  // Turn angle at the next point: -180 … 180 (positive = right)
  const turn =
    ((bearing(here, after) - bearing(before, here) + 540) % 360) - 180;
  const meters = Math.round(distanceInMeters(here, after));
  const target = labels[nextIndex + 1].label;
  if (Math.abs(turn) <= forwardTolerance) {
    return 'Then ' + meters + ' m straight to ' + target;
  }
  return (
    'Then turn ' +
    (turn > 0 ? 'right ' : 'left ') +
    Math.abs(Math.round(turn)) +
    '° and fly ' +
    meters +
    ' m to ' +
    target
  );
}

/**
 * FramePicture
 * The camera picture of the current frame. The previous picture stays
 * underneath until the new one has loaded, so the replay never flashes
 * black between frames.
 */
function FramePicture({ uri }) {
  const [shownUri, setShownUri] = useState(uri);
  return (
    <>
      {shownUri ? (
        <Image
          source={{ uri: shownUri }}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
          fadeDuration={0}
        />
      ) : null}
      {uri && uri !== shownUri ? (
        <Image
          source={{ uri }}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
          fadeDuration={0}
          onLoad={() => setShownUri(uri)}
        />
      ) : null}
    </>
  );
}

/**
 * pointAt(center, angle, distance)
 * The point `distance` pixels away from `center` in the direction
 * `angle` (degrees clockwise from north; north is up on the map).
 */
function pointAt(center, angle, distance) {
  const r = (angle * Math.PI) / 180;
  return {
    x: center.x + Math.sin(r) * distance,
    y: center.y - Math.cos(r) * distance,
  };
}

/** SVG "x,y x,y ..." text from a list of { x, y } points. */
function svgPoints(list) {
  return list.map(p => p.x + ',' + p.y).join(' ');
}

/** The heading cone in front of the drone (a thin triangle). */
function conePoints(drone, heading) {
  return svgPoints([
    drone,
    pointAt(drone, heading - 22, 46),
    pointAt(drone, heading + 22, 46),
  ]);
}

/** The small white arrow inside the drone circle. */
function arrowPoints(drone, heading) {
  return svgPoints([
    pointAt(drone, heading, 8),
    pointAt(drone, heading + 140, 7),
    pointAt(drone, heading - 140, 7),
  ]);
}

/**
 * ReplayMap
 * The map part of the screen: planned route (white), path flown so
 * far (red), new straight path after leaving the route (amber, dashed),
 * route markers (reached checkpoints turn red) and the drone with its
 * heading cone.
 *
 * Props: map, height, points, labels, flownSoFar ([frames]),
 *        position ({ lat, lng, heading } or null), replanned
 *        ([[lat, lng], [lat, lng]] or null), pointStatus
 *        ({ index: 'reached'|'missed' }), followDrone, overlay
 */
function ReplayMap({
  map,
  height,
  points,
  labels,
  flownSoFar,
  position,
  replanned,
  pointStatus,
  followDrone,
  overlay,
}) {
  const { colors } = useTheme();
  if (height <= 0) {
    return null;
  }
  return (
    <MapPreview
      map={map}
      height={height}
      fitPoints={followDrone && position ? null : points}
      follow={followDrone && position ? position : null}
      followZoom={3}
      zoomable={true}
      overlay={map && map.image ? overlay : null}
    >
      {project => {
        const planned = points.map(p => project(p.lat, p.lng));
        const flown = flownSoFar.map(f => project(f.lat, f.lng));
        const drone = position ? project(position.lat, position.lng) : null;
        if (drone) {
          flown.push(drone);
        }
        const newPath = replanned
          ? replanned.map(p => project(p[0], p[1]))
          : null;
        const toText = list => list.map(p => p.x + ',' + p.y).join(' ');
        return (
          <>
            <Svg style={StyleSheet.absoluteFill}>
              {/* Planned route (white) */}
              <Polyline
                points={toText(planned)}
                fill="none"
                stroke="#FFFFFF"
                strokeWidth={3}
              />
              {/* Where the drone flew so far (red) */}
              {flown.length > 1 ? (
                <Polyline
                  points={toText(flown)}
                  fill="none"
                  stroke={colors.red}
                  strokeWidth={3.5}
                />
              ) : null}
              {/* Heading cone in front of the drone */}
              {drone ? (
                <Polygon
                  points={conePoints(drone, position.heading)}
                  fill="rgba(225,28,35,0.45)"
                />
              ) : null}
              {/* New (replanned) straight path (amber, dashed) */}
              {newPath ? (
                <Polyline
                  points={toText(newPath)}
                  fill="none"
                  stroke={colors.amber}
                  strokeWidth={3}
                  strokeDasharray="7,6"
                />
              ) : null}
            </Svg>

            {/* Route markers: reached checkpoints turn red */}
            {points.map((p, i) => {
              const status = pointStatus[i];
              const marker = labels[i].marker;
              const isCheckpoint = p.type === 'checkpoint';
              return (
                <View
                  key={p.id || i}
                  style={[
                    styles.marker,
                    { left: planned[i].x - 13, top: planned[i].y - 13 },
                  ]}
                >
                  {isCheckpoint && status ? (
                    <View
                      style={[
                        styles.cpReached,
                        {
                          backgroundColor:
                            status === 'reached' ? colors.red : colors.amber,
                        },
                      ]}
                    >
                      <Text style={styles.cpReachedText}>{marker}</Text>
                    </View>
                  ) : (
                    <RouteMarker id={marker} size={26} onMap={true} />
                  )}
                </View>
              );
            })}

            {/* The drone: red circle, the arrow points where it is heading */}
            {drone ? (
              <Svg style={StyleSheet.absoluteFill}>
                <Circle
                  cx={drone.x}
                  cy={drone.y}
                  r={12}
                  fill={colors.red}
                  stroke="#FFFFFF"
                  strokeWidth={2}
                />
                <Polygon
                  points={arrowPoints(drone, position.heading)}
                  fill="#FFFFFF"
                />
              </Svg>
            ) : null}
          </>
        );
      }}
    </MapPreview>
  );
}

export default function NavigationScreen({ navigation, route }) {
  const { colors } = useTheme();
  const { findMap, settings } = useData();
  const id = route.params ? route.params.id : null;

  // ----- Data from the workstation -----
  const [simulation, setSimulation] = useState(null);
  const [report, setReport] = useState(null);
  const [track, setTrack] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [loadCount, setLoadCount] = useState(0); // "Try again" adds 1

  // ----- Replay state -----
  const [isPlaying, setIsPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [speedIndex, setSpeedIndex] = useState(0);
  const [followDrone, setFollowDrone] = useState(false);
  const [sliderWidth, setSliderWidth] = useState(0);
  const [mapHeight, setMapHeight] = useState(0);

  // Load the simulation, its report and its track
  useEffect(() => {
    let active = true;
    setLoadError('');
    Promise.all([
      aeronav.getSimulation(id),
      aeronav.getReport(id),
      aeronav.getTrack(id),
    ])
      .then(([sim, rep, trk]) => {
        if (active) {
          setSimulation(sim);
          setReport(rep);
          setTrack(trk);
          setTime(0);
          setIsPlaying(true); // start the replay straight away
        }
      })
      .catch(error => {
        if (active) {
          setLoadError(error.message);
        }
      });
    return () => {
      active = false;
    };
  }, [id, loadCount]);

  const frames = useMemo(() => (track ? track.frames : []), [track]);
  // Frames with a position (the first frames can be before the first map fix)
  const located = useMemo(
    () => frames.filter(f => f.lat !== undefined && f.lat !== null),
    [frames],
  );
  // All events of the run (checkpoint reached, off route, ...)
  const events = useMemo(() => {
    const list = [];
    frames.forEach(f => {
      (f.ev || []).forEach(e => list.push(e));
    });
    return list;
  }, [frames]);

  let videoLength = 1;
  if (simulation && simulation.video && simulation.video.durationSeconds) {
    videoLength = simulation.video.durationSeconds;
  } else if (frames.length > 0) {
    videoLength = Math.max(frames[frames.length - 1].t, 1);
  }

  // While playing, move the clock forward (never past the end)
  const speed = SPEEDS[speedIndex];
  useEffect(() => {
    if (!isPlaying) {
      return;
    }
    const timer = setInterval(() => {
      setTime(oldTime =>
        Math.min(oldTime + (TICK_MS / 1000) * speed, videoLength),
      );
    }, TICK_MS);
    return () => clearInterval(timer);
  }, [isPlaying, speed, videoLength]);

  // Stop playing at the end of the video
  useEffect(() => {
    if (isPlaying && time >= videoLength) {
      setIsPlaying(false);
    }
  }, [isPlaying, time, videoLength]);

  // ----- State of the flight at the current time -----
  const frameIndex = frameAt(frames, time);
  const frame = frameIndex >= 0 ? frames[frameIndex] : null;
  const locatedIndex = frameAt(located, time);
  const current = locatedIndex >= 0 ? located[locatedIndex] : null;

  // Load the next camera pictures early so the replay stays smooth
  useEffect(() => {
    if (frameIndex < 0) {
      return;
    }
    for (let i = 1; i <= 3; i++) {
      const next = frames[frameIndex + i];
      if (next) {
        Image.prefetch(apiUrl(aeronav.framePath(id, next.k))).catch(() => {});
      }
    }
  }, [frameIndex, frames, id]);

  // ---------- Loading / error views ----------
  if (!simulation || !report || !track) {
    return (
      <SafeAreaView
        style={[styles.screen, { backgroundColor: colors.background }]}
      >
        <ScreenHeader
          title="Navigation"
          LeftIcon={ChevronLeft}
          onLeftPress={() => navigation.goBack()}
        />
        <View style={styles.center}>
          {loadError ? (
            <>
              <Text style={[styles.errorText, { color: colors.text }]}>
                {loadError}
              </Text>
              <AppButton
                title="Try again"
                onPress={() => setLoadCount(loadCount + 1)}
                style={styles.retry}
              />
            </>
          ) : (
            <>
              <ActivityIndicator color={colors.red} />
              <Text style={[styles.small, { color: colors.textSecondary }]}>
                Loading the flight…
              </Text>
            </>
          )}
        </View>
      </SafeAreaView>
    );
  }

  const map = findMap(simulation.mapId);
  const points = simulation.points || [];
  const labels = pointLabels(points);
  const lostIntervals = report.lostIntervals || [];

  // Position between two located frames (smooth movement on the map)
  let position = null;
  if (current) {
    const next = located[locatedIndex + 1];
    let k = 0;
    if (next && next.t > current.t) {
      k = Math.min(1, (time - current.t) / (next.t - current.t));
    }
    position = {
      lat: current.lat + (next ? (next.lat - current.lat) * k : 0),
      lng: current.lng + (next ? (next.lng - current.lng) * k : 0),
      // Moving: show the course over ground; hovering: the camera heading
      heading: current.spd >= 1 ? current.crs : current.hdg,
    };
  }

  // Path flown so far
  const flownSoFar = located.slice(0, locatedIndex + 1);
  // Point index → 'reached' / 'missed' (events up to now)
  const pointStatus = {};
  events.forEach(e => {
    if (e.t > time) {
      return;
    }
    if (e.kind === 'checkpoint' || e.kind === 'destination') {
      pointStatus[e.index] = 'reached';
    } else if (e.kind === 'missed') {
      pointStatus[e.index] = 'missed';
    }
  });

  // ---------- Cue panel ----------
  const lostNow = lostIntervals.some(
    l => (l.kind || 'lost') === 'lost' && time >= l.start && time <= l.end,
  );
  const nextIndex = current && current.nx ? current.nx : 1;
  const nextLabel = labels[nextIndex] ? labels[nextIndex].label : 'Destination';
  let cue;
  if (!current) {
    cue = {
      Icon: TriangleAlert,
      title: 'SEARCHING',
      detail: 'Looking for the first map fix',
      color: colors.amber,
    };
  } else if (lostNow && current.cue !== 'STOP') {
    cue = {
      Icon: TriangleAlert,
      title: 'HOLD',
      detail: 'No map fix · position ±' + Math.round(current.sig) + ' m',
      color: colors.amber,
    };
  } else {
    const style = CUES[current.cue] || CUES.FORWARD;
    cue = {
      Icon: style.Icon,
      title: style.title,
      detail:
        current.cue === 'STOP'
          ? 'At the destination · ' + Math.round(current.dn) + ' m away'
          : Math.abs(Math.round(current.th)) +
            '° · fly to ' +
            nextLabel +
            (current.off ? ' on the new path' : ''),
      color: colors.red,
    };
  }
  let thenText = '';
  if (current && current.cue === 'STOP') {
    thenText = report.title;
  } else if (current) {
    thenText = nextLegText(
      points,
      labels,
      nextIndex,
      Number(settings && settings.forwardTolerance) || 15,
    );
  }

  // ---------- Chips ----------
  let fixText = 'No position yet';
  let fixColor = colors.red;
  if (frame && frame.st === 'MAP') {
    fixText = frame.inl + ' points';
    fixColor = colors.green;
  } else if (frame && frame.st === 'VO' && current) {
    fixText = 'Odometry ±' + Math.round(current.sig) + ' m';
    fixColor = colors.amber;
  } else if (frame && current) {
    fixText = 'No fix · ±' + Math.round(current.sig) + ' m';
  }
  const heading = current ? Math.round(current.hdg) : 0;
  const headingText = String((heading + 360) % 360).padStart(3, '0');

  let mapChip = null;
  if (current && current.off) {
    mapChip = {
      text: 'Off route ' + Math.round(current.xte) + ' m · replanned',
      color: colors.amber,
    };
  } else if (current && current.cue === 'STOP') {
    mapChip = { text: 'At the destination', color: colors.green };
  } else if (current) {
    mapChip = {
      text: 'On route · ' + (current.rem / 1000).toFixed(2) + ' km left',
      color: colors.green,
    };
  }

  // ---------- Slider ticks ----------
  const toPercent = seconds =>
    Math.max(0, Math.min(100, (seconds / videoLength) * 100));
  const ticks = [];
  events.forEach(e => {
    if (e.kind === 'checkpoint' || e.kind === 'destination') {
      ticks.push({ t: e.t, kind: 'point' });
    } else if (e.kind === 'off_route' || e.kind === 'missed') {
      ticks.push({ t: e.t, kind: 'warning' });
    }
  });

  /** Tap or drag on the slider → jump to that moment. */
  function seek(event) {
    if (sliderWidth <= 0) {
      return;
    }
    const fraction = Math.max(
      0,
      Math.min(1, event.nativeEvent.locationX / sliderWidth),
    );
    setTime(fraction * videoLength);
  }

  function togglePlay() {
    if (!isPlaying && time >= videoLength) {
      setTime(0); // replay from the start
    }
    setIsPlaying(!isPlaying);
  }

  const progress = Math.min(1, time / videoLength);
  const CueIcon = cue.Icon;

  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <ScreenHeader
        title={simulation.name}
        LeftIcon={ChevronLeft}
        onLeftPress={() =>
          navigation.navigate('MainTabs', { screen: 'Projects' })
        }
        RightIcon={FileText}
        onRightPress={() => backOrNavigate(navigation, 'Report', id)}
      />

      {/* ---------- Drone camera (analysed frame) ---------- */}
      <View style={[styles.camera, { backgroundColor: colors.black }]}>
        <FramePicture
          uri={frame ? apiUrl(aeronav.framePath(id, frame.k)) : null}
        />
        <View
          style={[
            styles.chip,
            styles.topLeft,
            { backgroundColor: colors.mapChip },
          ]}
        >
          <Text style={styles.monoChip}>{formatClock(time, true)}</Text>
        </View>
        <View
          style={[
            styles.chip,
            styles.topRight,
            styles.row,
            { backgroundColor: colors.mapChip },
          ]}
        >
          <View style={[styles.dot, { backgroundColor: fixColor }]} />
          <Text style={styles.chipText}>{fixText}</Text>
        </View>
        <View
          style={[
            styles.chip,
            styles.bottomLeft,
            { backgroundColor: colors.mapChip },
          ]}
        >
          <Text style={styles.monoChip}>
            ALT {simulation.altitude} m · HDG {headingText}°
          </Text>
        </View>
        {/* Small crosshair in the middle of the camera */}
        <View pointerEvents="none" style={styles.crosshairHolder}>
          <View style={styles.crossH} />
          <View style={styles.crossV} />
        </View>
      </View>

      {/* ---------- Map with planned / flown / replanned paths ---------- */}
      <View
        style={styles.map}
        onLayout={e => setMapHeight(e.nativeEvent.layout.height)}
      >
        <ReplayMap
          map={map}
          height={mapHeight}
          points={points}
          labels={labels}
          flownSoFar={flownSoFar}
          position={position}
          replanned={current && current.off && current.rp ? current.rp : null}
          pointStatus={pointStatus}
          followDrone={followDrone}
          overlay={
            <>
              {mapChip ? (
                <View
                  style={[
                    styles.chip,
                    styles.topLeft,
                    styles.row,
                    { backgroundColor: colors.mapChip },
                  ]}
                >
                  <View
                    style={[styles.dot, { backgroundColor: mapChip.color }]}
                  />
                  <Text style={[styles.chipText, { color: mapChip.color }]}>
                    {mapChip.text}
                  </Text>
                </View>
              ) : null}
              <TouchableOpacity
                onPress={() => setFollowDrone(!followDrone)}
                style={[
                  styles.locate,
                  {
                    backgroundColor: followDrone ? colors.red : colors.mapChip,
                  },
                ]}
                accessibilityLabel={
                  followDrone ? 'Show the whole route' : 'Follow the drone'
                }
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
            </>
          }
        />
      </View>

      {/* ---------- Cue panel ---------- */}
      <View style={[styles.cuePanel, { backgroundColor: colors.card }]}>
        <View style={styles.row}>
          <View style={[styles.cueIcon, { backgroundColor: cue.color }]}>
            <CueIcon size={26} color="#FFFFFF" />
          </View>
          <View style={styles.cueTexts}>
            <Text style={[styles.cueTitle, { color: colors.text }]}>
              {cue.title}
            </Text>
            <Text
              style={[styles.small, { color: colors.textSecondary }]}
              numberOfLines={2}
            >
              {cue.detail}
            </Text>
          </View>
          <View style={styles.nextCp}>
            <Text style={[styles.nextLabel, { color: colors.textMuted }]}>
              {current && current.cue === 'STOP' ? 'TARGET' : 'NEXT POINT'}
            </Text>
            <View style={styles.rowEnd}>
              <Text style={[styles.nextValue, { color: colors.text }]}>
                {current ? Math.round(current.dn) : '—'}
              </Text>
              <Text style={[styles.unit, { color: colors.textSecondary }]}>
                m
              </Text>
            </View>
          </View>
        </View>
        {thenText ? (
          <View style={[styles.row, styles.thenRow]}>
            {current && current.cue === 'STOP' ? (
              <Flag size={14} color={colors.green} />
            ) : (
              <ArrowUp size={14} color={colors.amber} />
            )}
            <Text
              style={[styles.thenText, { color: colors.textSecondary }]}
              numberOfLines={1}
            >
              {thenText}
            </Text>
          </View>
        ) : null}
      </View>

      {/* ---------- Playback controls ---------- */}
      <View style={[styles.playback, { borderTopColor: colors.divider }]}>
        <TouchableOpacity
          onPress={togglePlay}
          style={[styles.playButton, { backgroundColor: colors.red }]}
          accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
        >
          {isPlaying ? (
            <Pause size={18} color="#FFFFFF" fill="#FFFFFF" />
          ) : (
            <Play size={18} color="#FFFFFF" fill="#FFFFFF" />
          )}
        </TouchableOpacity>

        <View style={styles.sliderArea}>
          {/* The whole slider takes the touches (children ignore them),
              so locationX is always measured from its left edge */}
          <View
            style={styles.slider}
            onLayout={e => setSliderWidth(e.nativeEvent.layout.width)}
            onStartShouldSetResponder={() => true}
            onMoveShouldSetResponder={() => true}
            onResponderGrant={seek}
            onResponderMove={seek}
          >
            <View
              pointerEvents="none"
              style={[
                styles.sliderTrack,
                { backgroundColor: colors.progressTrack },
              ]}
            />
            <View
              pointerEvents="none"
              style={[
                styles.sliderPlayed,
                { width: progress * 100 + '%', backgroundColor: colors.text },
              ]}
            />
            {ticks.map((tick, i) => {
              const passed = tick.t <= time;
              if (tick.kind === 'warning') {
                return (
                  <View
                    key={'w' + i}
                    pointerEvents="none"
                    style={[
                      styles.tickSmall,
                      {
                        left: toPercent(tick.t) + '%',
                        backgroundColor: colors.amber,
                      },
                    ]}
                  />
                );
              }
              return (
                <View
                  key={'p' + i}
                  pointerEvents="none"
                  style={[
                    styles.tick,
                    {
                      left: toPercent(tick.t) + '%',
                      borderColor: colors.text,
                      backgroundColor: passed ? colors.text : colors.background,
                    },
                  ]}
                />
              );
            })}
            {/* Current position knob */}
            <View
              pointerEvents="none"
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
              {formatClock(time)}
            </Text>
            <Text style={[styles.mono, { color: colors.textSecondary }]}>
              {formatClock(videoLength)}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          onPress={() => setSpeedIndex((speedIndex + 1) % SPEEDS.length)}
          hitSlop={10}
          accessibilityLabel="Replay speed"
        >
          <Text style={[styles.speed, { color: colors.text }]}>{speed}×</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SCREEN_PADDING,
  },
  errorText: {
    fontFamily: fonts.medium,
    fontSize: 14,
    textAlign: 'center',
  },
  retry: {
    marginTop: 16,
    alignSelf: 'stretch',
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
    overflow: 'hidden',
  },
  map: {
    flex: 1,
    overflow: 'hidden',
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
    top: '50%',
    left: '50%',
    width: 22,
    height: 22,
    marginLeft: -11,
    marginTop: -11,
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
    width: 26,
    height: 26,
    borderRadius: 13,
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
    marginTop: 4,
  },
  nextCp: {
    alignItems: 'flex-end',
    marginLeft: 8,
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
    flex: 1,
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
    height: 26,
    justifyContent: 'center',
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
