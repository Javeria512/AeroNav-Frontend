/**
 * MapPreview.js
 * ---------------------------------------------------------------
 * Shows the preview picture of an offline map (from the workstation)
 * inside a box, and lets other components draw on top of it in
 * latitude / longitude.
 *
 * The picture always COVERS the box (no empty bars). With `zoom` and
 * `focus` a part of it can be enlarged, e.g. to show only the route.
 *
 * With `zoomable` the user can move the map with one finger, pinch with
 * two fingers to zoom (and double tap to zoom in when the map has no
 * onPress). A tap still calls onPress. When the screen changes what the
 * map shows (fitPoints on/off, follow on/off) the map goes back to it.
 * While following the drone, a pinch only changes the zoom.
 *
 * Props:
 *   map        → map record (image, geo, previewWidth, previewHeight)
 *   height     → height of the box (the width is the parent's width)
 *   fitPoints  → optional [{ lat, lng }]: zoom in so these points fill the box
 *   follow     → optional { lat, lng }: keep this point in the middle
 *                (with followZoom, used by "locate" on the Navigation screen)
 *   followZoom → zoom used together with `follow` (default 3)
 *   onPress    → optional function({ lat, lng }) when the map is tapped
 *   zoomable   → true: drag / pinch / double tap move and zoom the map
 *   onGestureChange → optional function(true/false) when a finger
 *                touches / leaves the map. A screen that scrolls must
 *                stop scrolling meanwhile (scrollEnabled), otherwise
 *                Android's ScrollView takes every vertical drag.
 *   dim        → darken the picture a little (0 – 1)
 *   children   → a FUNCTION: (project, size) => drawings on top
 *                project(lat, lng) gives { x, y } inside the box
 *   overlay    → optional elements drawn above the map that can be
 *                tapped themselves (legend, "locate" button, chips)
 *   style      → extra style for the box (border radius, margins)
 */
import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Image,
  Pressable,
  PanResponder,
  Text,
  StyleSheet,
} from 'react-native';
import { Map as MapIcon } from 'lucide-react-native';
import { apiUrl } from '../api/client';
import { useTheme } from '../context/ThemeContext';
import { fonts } from '../styles/fonts';
import { toFraction, fromFraction } from '../utils/geo';
import {
  readTouches,
  boxOffset,
  startAnimation,
  startGlide,
  TAP_DISTANCE,
  TAP_MS,
  DOUBLE_TAP_MS,
} from '../utils/mapGestures';

const MAX_ZOOM = 6; // closest zoom when the map fits the route by itself
const MAX_USER_ZOOM = 10; // closest zoom with the fingers

/** Keeps a number between min and max. */
function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

/**
 * fitZoom(...)
 * The focus point and zoom that show all `points` with a margin.
 */
function fitZoom(map, points, boxWidth, boxHeight, baseScale) {
  const xs = [];
  const ys = [];
  points.forEach(p => {
    const f = toFraction(map.geo, p.lat, p.lng);
    xs.push(f.x * map.previewWidth);
    ys.push(f.y * map.previewHeight);
  });
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const padding = 1.5; // the route uses about 2/3 of the box
  const width = Math.max(maxX - minX, map.previewWidth * 0.05) * padding;
  const height = Math.max(maxY - minY, map.previewHeight * 0.05) * padding;
  // How much of the picture is visible at zoom 1 (in picture pixels)
  const visibleWidth = boxWidth / baseScale;
  const visibleHeight = boxHeight / baseScale;
  const zoom = clamp(
    Math.min(visibleWidth / width, visibleHeight / height),
    1,
    MAX_ZOOM,
  );
  const focus = {
    x: (minX + maxX) / 2 / map.previewWidth,
    y: (minY + maxY) / 2 / map.previewHeight,
  };
  return { focus, zoom };
}

export default function MapPreview({
  map,
  height,
  fitPoints,
  follow,
  followZoom = 3,
  onPress,
  zoomable = false,
  onGestureChange,
  dim = 0,
  children,
  overlay,
  style,
}) {
  const { colors } = useTheme();
  const [boxWidth, setBoxWidth] = useState(0);

  // ---- The view chosen with the fingers ({ focus, zoom } or null) ----
  const [manual, setManual] = useState(null);
  // What the screen asks the map to show; when it changes, the
  // finger view is dropped (e.g. the "zoom to the route" button).
  const mode = follow
    ? 'follow'
    : fitPoints && fitPoints.length > 0
    ? 'fit'
    : 'all';
  const [shownMode, setShownMode] = useState(mode);
  if (shownMode !== mode) {
    setShownMode(mode);
    setManual(null);
  }
  const drawn = useRef(null); // numbers of the picture as last drawn
  const current = useRef(null); // newest finger view (before React draws it)
  const latest = useRef({});
  latest.current = { onPress, onGestureChange, geo: map ? map.geo : null };
  const gesture = useRef(null); // the finger gesture in progress
  const motion = useRef(null); // stops the running glide / zoom animation
  const lastTap = useRef(null);
  useEffect(() => () => stopMotion(), []);

  function stopMotion() {
    if (motion.current) {
      motion.current();
      motion.current = null;
    }
  }

  /** The newest view: the last finger view, or the picture as drawn. */
  function viewNow() {
    return current.current || drawn.current;
  }

  /**
   * placeView(start, zoom, from, to)
   * The view at `zoom` where the picture point that was under the box
   * point `from` (in the view `start`) is under the box point `to`.
   * Kept so that the picture still covers the box.
   */
  function placeView(start, zoom, from, to) {
    const d = drawn.current;
    const fx = (from.x - start.left) / start.shownWidth;
    const fy = (from.y - start.top) / start.shownHeight;
    const z = clamp(zoom, 1, MAX_USER_ZOOM);
    const w = d.iw * d.baseScale * z;
    const h = d.ih * d.baseScale * z;
    const left = clamp(to.x - fx * w, d.W - w, 0);
    const top = clamp(to.y - fy * h, d.H - h, 0);
    return {
      zoom: z,
      focus: { x: (d.W / 2 - left) / w, y: (d.H / 2 - top) / h },
      left,
      top,
      shownWidth: w,
      shownHeight: h,
    };
  }

  /** Tells the screen that a finger is on the map (true) or not (false). */
  function tellGesture(active) {
    if (latest.current.onGestureChange) {
      latest.current.onGestureChange(active);
    }
  }

  function setView(view) {
    current.current = view;
    setManual({ focus: view.focus, zoom: view.zoom });
  }

  /** Moves the map by (dx, dy) points. */
  function panBy(dx, dy) {
    const v = viewNow();
    setView(placeView(v, v.zoom, { x: 0, y: 0 }, { x: dx, y: dy }));
  }

  /** Smooth zoom to `goal`, keeping the place under `point` still. */
  function zoomTo(goal, point) {
    stopMotion();
    const target = clamp(goal, 1, MAX_USER_ZOOM);
    motion.current = startAnimation(() => {
      const v = viewNow();
      // 30 % of the way per frame, on a log scale (×2 feels the same everywhere)
      const step = Math.log2(target / v.zoom);
      const done = Math.abs(step) < 0.01;
      const z = done ? target : v.zoom * 2 ** (step * 0.3);
      setView(placeView(v, z, point, point));
      if (done) {
        motion.current = null;
        return false;
      }
      return true;
    });
  }

  const responder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: event => {
        stopMotion();
        const offset = boxOffset(event.nativeEvent);
        const touch = readTouches(event.nativeEvent, offset);
        current.current = null; // start from the picture as drawn
        gesture.current = {
          offset,
          startTime: Date.now(),
          start: touch,
          from: touch,
          view: drawn.current,
          moved: false,
          maxCount: touch.count,
        };
        tellGesture(true);
      },
      onPanResponderMove: event => {
        const g = gesture.current;
        if (!g || !drawn.current) {
          return;
        }
        const touch = readTouches(event.nativeEvent, g.offset);
        if (touch.count !== g.from.count) {
          // A finger was added or lifted: continue from here
          g.from = touch;
          g.view = viewNow();
          g.maxCount = Math.max(g.maxCount, touch.count);
          return;
        }
        if (
          touch.count > 1 ||
          Math.hypot(touch.x - g.start.x, touch.y - g.start.y) > TAP_DISTANCE
        ) {
          g.moved = true;
        }
        if (!g.moved || (touch.count === 1 && drawn.current.following)) {
          return; // while following the drone only a pinch does something
        }
        const zoom =
          touch.count > 1
            ? (g.view.zoom * touch.dist) / g.from.dist
            : g.view.zoom;
        setView(placeView(g.view, zoom, g.from, touch));
      },
      onPanResponderRelease: (event, state) => {
        const g = gesture.current;
        gesture.current = null;
        tellGesture(false);
        if (!g || !drawn.current) {
          return;
        }
        const now = Date.now();
        if (!g.moved && g.maxCount === 1 && now - g.startTime < TAP_MS) {
          const { onPress: press, geo } = latest.current;
          if (press) {
            // A tap on the map (e.g. add a checkpoint)
            const d = drawn.current;
            const fx = (g.start.x - d.left) / d.shownWidth;
            const fy = (g.start.y - d.top) / d.shownHeight;
            press(fromFraction(geo, fx, fy));
            return;
          }
          // No onPress: a double tap zooms in around the finger
          const tap = lastTap.current;
          if (
            tap &&
            now - tap.time < DOUBLE_TAP_MS &&
            Math.hypot(tap.x - g.start.x, tap.y - g.start.y) < 40
          ) {
            lastTap.current = null;
            zoomTo(viewNow().zoom * 2, g.start);
          } else {
            lastTap.current = { time: now, x: g.start.x, y: g.start.y };
          }
          return;
        }
        if (g.moved && g.maxCount === 1 && !drawn.current.following) {
          motion.current = startGlide(state.vx, state.vy, panBy);
        }
      },
      onPanResponderTerminate: () => {
        gesture.current = null;
        tellGesture(false);
      },
    }),
  ).current;

  const hasPicture = map && map.image && map.geo && map.previewWidth;
  if (!hasPicture) {
    // Map not ready yet (or no map chosen): show an empty box
    return (
      <View
        style={[
          styles.box,
          styles.empty,
          { height, backgroundColor: colors.card, borderColor: colors.border },
          style,
        ]}
      >
        <MapIcon size={22} color={colors.textSecondary} />
        <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
          {map ? 'Map preview not ready yet' : 'No map chosen'}
        </Text>
      </View>
    );
  }

  const W = boxWidth;
  const H = height;
  const iw = map.previewWidth;
  const ih = map.previewHeight;
  // Scale at zoom 1: the picture just covers the box
  const baseScale = W > 0 ? Math.max(W / iw, H / ih) : 1;

  // Which part of the picture to show
  let focus = { x: 0.5, y: 0.5 };
  let zoom = 1;
  if (follow) {
    focus = toFraction(map.geo, follow.lat, follow.lng);
    zoom = followZoom;
  } else if (fitPoints && fitPoints.length > 0 && W > 0) {
    const fit = fitZoom(map, fitPoints, W, H, baseScale);
    focus = fit.focus;
    zoom = fit.zoom;
  }
  if (manual) {
    // The user moved or zoomed the map with the fingers
    zoom = manual.zoom;
    if (!follow) {
      focus = manual.focus;
    }
  }

  // Size and position of the picture inside the box
  const scale = baseScale * zoom;
  const shownWidth = iw * scale;
  const shownHeight = ih * scale;
  const left = clamp(W / 2 - focus.x * shownWidth, W - shownWidth, 0);
  const top = clamp(H / 2 - focus.y * shownHeight, H - shownHeight, 0);
  // The gestures work from these numbers
  drawn.current = {
    W,
    H,
    iw,
    ih,
    baseScale,
    zoom,
    left,
    top,
    shownWidth,
    shownHeight,
    following: Boolean(follow),
  };

  /** lat/lng → position in the box (points). */
  function project(lat, lng) {
    const f = toFraction(map.geo, lat, lng);
    return { x: left + f.x * shownWidth, y: top + f.y * shownHeight };
  }

  /** A tap at (x, y) in the box → lat/lng on the map. */
  function handlePress(event) {
    if (!onPress || W === 0) {
      return;
    }
    const { locationX, locationY } = event.nativeEvent;
    const fx = (locationX - left) / shownWidth;
    const fy = (locationY - top) / shownHeight;
    onPress(fromFraction(map.geo, fx, fy));
  }

  return (
    <View
      style={[styles.box, { height }, style]}
      onLayout={e => setBoxWidth(e.nativeEvent.layout.width)}
    >
      {W > 0 ? (
        <Image
          source={{ uri: apiUrl(map.image) }}
          style={[
            styles.picture,
            { left, top, width: shownWidth, height: shownHeight },
          ]}
          fadeDuration={0}
        />
      ) : null}
      {dim > 0 ? (
        <View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: 'rgba(0,0,0,' + dim + ')' },
          ]}
        />
      ) : null}
      {zoomable ? (
        <View style={StyleSheet.absoluteFill} {...responder.panHandlers}>
          {/* pointerEvents none: every touch lands on the map itself */}
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            {W > 0 && children
              ? children(project, { width: W, height: H })
              : null}
          </View>
        </View>
      ) : (
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={handlePress}
          disabled={!onPress}
        >
          {/* pointerEvents none: taps go to the Pressable, not to drawings */}
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            {W > 0 && children
              ? children(project, { width: W, height: H })
              : null}
          </View>
        </Pressable>
      )}
      {overlay}
    </View>
  );
}

const styles = StyleSheet.create({
  picture: {
    position: 'absolute',
  },
  box: {
    width: '100%',
    overflow: 'hidden',
    backgroundColor: '#000000',
  },
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
  },
  emptyText: {
    fontFamily: fonts.regular,
    fontSize: 13,
    marginTop: 8,
  },
});
