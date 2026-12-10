/**
 * SlippyMap.js
 * ---------------------------------------------------------------
 * A satellite map made of square picture tiles, used on the
 * "Select area" screen. The tiles come from the workstation
 * (GET /api/basemap/{z}/{x}/{y}.jpg — Esri World Imagery, cached on
 * the Lab PC).
 *
 * How it works:
 *   - `center` (lat/lng) is shown in the middle of the box.
 *   - At zoom z, one screen point = one "world pixel" (see worldPixel
 *     in utils/geo.js). The zoom may have a fraction (15.4): tiles of
 *     one level higher than the nearest whole zoom are drawn at the
 *     matching size, so the pictures stay sharp on phone screens.
 *   - While new tiles load, the tiles of the previous level stay
 *     underneath, so zooming never shows an empty map.
 *   - A tile that fails (the Lab PC could not get it from Esri in time)
 *     is asked for again twice, 1.5 s apart.
 *
 * Gestures:
 *   - one finger drags the map (a quick flick glides on a little)
 *   - two fingers pinch to zoom and move the map at the same time
 *   - a double tap zooms in one level around the finger
 *   - the screen's + / – buttons call ref.zoomBy(1 / -1) (smooth)
 *
 * Props:
 *   center       → { lat, lng } in the middle of the map
 *   zoom         → 3 – 18, may have a fraction
 *   minZoom, maxZoom → zoom limits (default 3 and 18)
 *   height       → height of the box
 *   onChangeView → function({ center, zoom }) whenever the view moves
 *   onLayoutSize → function({ width, height }) when the size is known
 *   onDragChange → optional function(true/false) when a gesture starts /
 *                  ends (the screen stops its scrolling meanwhile)
 *   children     → drawn on top of the tiles (selection box, buttons)
 *
 * Ref functions (for the screen):
 *   zoomBy(step)   → smooth zoom around the middle, to the next whole level
 *   jumpTo(view)   → go straight to { center, zoom } (search results)
 */
import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { View, Image, PanResponder, StyleSheet } from 'react-native';
import { apiUrl } from '../api/client';
import { basemapTilePath } from '../api/aeronav';
import { worldPixel, worldToLatLng } from '../utils/geo';
import {
  readTouches,
  boxOffset,
  startAnimation,
  startGlide,
  TAP_DISTANCE,
  TAP_MS,
  DOUBLE_TAP_MS,
} from '../utils/mapGestures';

const TILE_SIZE = 256; // one tile at its own zoom level, in world pixels
const MAX_TILE_ZOOM = 19; // the workstation serves zoom 0 – 19
const MAX_TILES = 150; // the old level underneath is skipped above this
const TILE_RETRIES = 2;
const RETRY_MS = 1500;

/** Keeps a number between min and max. */
function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

/**
 * viewOrigin(center, zoom, width, height)
 * World pixel (at zoom `zoom`) of the top-left corner of the box.
 * Screens use it to turn a position in the box into lat/lng:
 *   worldToLatLng(origin.x + x, origin.y + y, zoom)
 */
export function viewOrigin(center, zoom, width, height) {
  const c = worldPixel(center.lat, center.lng, zoom);
  return { x: c.x - width / 2, y: c.y - height / 2 };
}

/**
 * limitView(view, size, minZoom, maxZoom)
 * Keeps the zoom inside its limits and the map inside the world:
 * no empty band above the north or below the south edge, and the
 * longitude wraps around the date line.
 */
function limitView(view, size, minZoom, maxZoom) {
  const zoom = clamp(view.zoom, minZoom, maxZoom);
  const world = TILE_SIZE * 2 ** zoom;
  const c = worldPixel(view.center.lat, view.center.lng, zoom);
  const half = size.height / 2;
  const y = world > size.height ? clamp(c.y, half, world - half) : world / 2;
  const x = ((c.x % world) + world) % world;
  return { center: worldToLatLng(x, y, zoom), zoom };
}

/**
 * zoomAround(view, zoom, from, to, size)
 * The view at `zoom` where the place that was under the box point
 * `from` ({ x, y }) is now under the box point `to`. With the same
 * zoom this is a plain drag; with `from` = `to` a zoom around a finger.
 */
function zoomAround(view, zoom, from, to, size) {
  const origin = viewOrigin(view.center, view.zoom, size.width, size.height);
  const place = worldToLatLng(origin.x + from.x, origin.y + from.y, view.zoom);
  const p = worldPixel(place.lat, place.lng, zoom);
  const center = worldToLatLng(
    p.x - to.x + size.width / 2,
    p.y - to.y + size.height / 2,
    zoom,
  );
  return { center, zoom };
}

/**
 * tilesOf(level, zoom, origin, size)
 * The tiles of one zoom level that cover the box, with their position
 * in points. Returns [] when it would need more than MAX_TILES pictures.
 */
function tilesOf(level, zoom, origin, size) {
  const tileSize = TILE_SIZE * 2 ** (zoom - level); // drawn size in points
  const count = 2 ** level; // tiles per row at this level
  const firstX = Math.floor(origin.x / tileSize);
  const lastX = Math.floor((origin.x + size.width) / tileSize);
  const firstY = Math.max(0, Math.floor(origin.y / tileSize));
  const lastY = Math.min(
    count - 1,
    Math.floor((origin.y + size.height) / tileSize),
  );
  if ((lastX - firstX + 1) * (lastY - firstY + 1) > MAX_TILES) {
    return [];
  }
  const tiles = [];
  for (let ty = firstY; ty <= lastY; ty++) {
    for (let tx = firstX; tx <= lastX; tx++) {
      // Wrap around the date line (x is 0 .. count-1)
      const wrappedX = ((tx % count) + count) % count;
      // Rounded edges, so neighbouring tiles never leave a thin gap
      const left = Math.round(tx * tileSize - origin.x);
      const top = Math.round(ty * tileSize - origin.y);
      tiles.push({
        key: level + '/' + tx + '/' + ty,
        uri: apiUrl(basemapTilePath(level, wrappedX, ty)),
        left,
        top,
        width: Math.round((tx + 1) * tileSize - origin.x) - left,
        height: Math.round((ty + 1) * tileSize - origin.y) - top,
      });
    }
  }
  return tiles;
}

const SlippyMap = forwardRef(function SlippyMap(
  {
    center,
    zoom,
    minZoom = 3,
    maxZoom = 18,
    height,
    onChangeView,
    onLayoutSize,
    onDragChange,
    children,
  },
  ref,
) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  // Tile level shown now and the one before it (drawn underneath)
  const [levels, setLevels] = useState({ now: null, before: null });

  // The gesture handlers are created once, so they read the newest
  // values through refs.
  const latest = useRef({});
  latest.current = { onChangeView, onDragChange, minZoom, maxZoom };
  const viewRef = useRef({ center, zoom }); // newest view we asked for
  const sizeRef = useRef(size);
  const motion = useRef(null); // stops the running glide / zoom animation
  const zoomGoal = useRef(null); // zoom the running animation goes to
  const gesture = useRef(null); // the finger gesture in progress
  const lastTap = useRef(null); // { time, x, y } of the last single tap
  const [retries, setRetries] = useState({}); // tile key → times asked again
  const retryTimers = useRef([]);

  // A view from the screen (start, search result) is the truth while
  // no gesture or animation is running.
  useEffect(() => {
    if (!motion.current && !gesture.current) {
      viewRef.current = { center, zoom };
    }
  }, [center, zoom]);

  // Stop an animation and the tile retries when the screen closes
  useEffect(
    () => () => {
      stopMotion();
      retryTimers.current.forEach(clearTimeout);
    },
    [],
  );

  /** A tile could not be loaded: ask for it again a little later. */
  function onTileError(key) {
    const times = retries[key] || 0;
    if (times >= TILE_RETRIES) {
      return;
    }
    const timer = setTimeout(
      () => setRetries(r => ({ ...r, [key]: times + 1 })),
      RETRY_MS,
    );
    retryTimers.current.push(timer);
  }

  function stopMotion() {
    if (motion.current) {
      motion.current();
      motion.current = null;
    }
    zoomGoal.current = null;
  }

  /** Sends a new view (kept inside the limits) to the screen. */
  function changeView(view) {
    const { minZoom: low, maxZoom: high } = latest.current;
    const next = limitView(view, sizeRef.current, low, high);
    viewRef.current = next;
    latest.current.onChangeView(next);
  }

  /** Moves the map by (dx, dy) points (finger to the right = map to the right). */
  function panBy(dx, dy) {
    const v = viewRef.current;
    const c = worldPixel(v.center.lat, v.center.lng, v.zoom);
    changeView({
      center: worldToLatLng(c.x - dx, c.y - dy, v.zoom),
      zoom: v.zoom,
    });
  }

  /** Smooth zoom to `target`, keeping the place under (x, y) still. */
  function zoomTo(target, x, y) {
    const { minZoom: low, maxZoom: high } = latest.current;
    const goal = clamp(target, low, high);
    stopMotion();
    zoomGoal.current = goal;
    const point = { x, y };
    motion.current = startAnimation(() => {
      const v = viewRef.current;
      const diff = goal - v.zoom;
      const done = Math.abs(diff) < 0.01;
      // 30 % of the way per frame: fast at first, gentle at the end
      const next = done ? goal : v.zoom + diff * 0.3;
      changeView(zoomAround(v, next, point, point, sizeRef.current));
      if (done) {
        motion.current = null;
        zoomGoal.current = null;
        return false;
      }
      return true;
    });
  }

  useImperativeHandle(ref, () => ({
    zoomBy(step) {
      const base =
        zoomGoal.current !== null ? zoomGoal.current : viewRef.current.zoom;
      // From 15.4: + goes to 16, – goes to 15 (whole levels are sharpest)
      const target =
        step > 0
          ? Math.floor(base + 0.01) + step
          : Math.ceil(base - 0.01) + step;
      const s = sizeRef.current;
      zoomTo(target, s.width / 2, s.height / 2);
    },
    jumpTo(view) {
      stopMotion();
      changeView(view);
    },
  }));

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: event => {
        stopMotion();
        const offset = boxOffset(event.nativeEvent);
        const touch = readTouches(event.nativeEvent, offset);
        gesture.current = {
          offset,
          startTime: Date.now(),
          start: touch,
          from: touch, // finger position when the finger count last changed
          view: viewRef.current, // view at that moment
          moved: false,
          maxCount: touch.count,
        };
        if (latest.current.onDragChange) {
          latest.current.onDragChange(true);
        }
      },
      onPanResponderMove: event => {
        const g = gesture.current;
        if (!g) {
          return;
        }
        const touch = readTouches(event.nativeEvent, g.offset);
        if (touch.count !== g.from.count) {
          // A finger was added or lifted: continue from here
          g.from = touch;
          g.view = viewRef.current;
          g.maxCount = Math.max(g.maxCount, touch.count);
          return;
        }
        if (
          touch.count > 1 ||
          Math.hypot(touch.x - g.start.x, touch.y - g.start.y) > TAP_DISTANCE
        ) {
          g.moved = true;
        }
        if (!g.moved) {
          return;
        }
        // Two fingers: the zoom follows the change of their distance
        const newZoom =
          touch.count > 1
            ? g.view.zoom + Math.log2(touch.dist / g.from.dist)
            : g.view.zoom;
        changeView(zoomAround(g.view, newZoom, g.from, touch, sizeRef.current));
      },
      onPanResponderRelease: (event, state) => {
        const g = gesture.current;
        gesture.current = null;
        if (latest.current.onDragChange) {
          latest.current.onDragChange(false);
        }
        if (!g) {
          return;
        }
        const now = Date.now();
        if (!g.moved && g.maxCount === 1 && now - g.startTime < TAP_MS) {
          // A tap: two quick taps zoom in around the finger
          const tap = lastTap.current;
          if (
            tap &&
            now - tap.time < DOUBLE_TAP_MS &&
            Math.hypot(tap.x - g.start.x, tap.y - g.start.y) < 40
          ) {
            lastTap.current = null;
            zoomTo(
              Math.floor(viewRef.current.zoom + 0.01) + 1,
              g.start.x,
              g.start.y,
            );
          } else {
            lastTap.current = { time: now, x: g.start.x, y: g.start.y };
          }
          return;
        }
        if (g.moved && g.maxCount === 1) {
          motion.current = startGlide(state.vx, state.vy, panBy);
        }
      },
      onPanResponderTerminate: () => {
        gesture.current = null;
        if (latest.current.onDragChange) {
          latest.current.onDragChange(false);
        }
      },
    }),
  ).current;

  function handleLayout(event) {
    const { width, height: h } = event.nativeEvent.layout;
    sizeRef.current = { width, height: h };
    setSize({ width, height: h });
    if (onLayoutSize) {
      onLayoutSize({ width, height: h });
    }
  }

  // ---- Which tiles are visible ----
  const tileZoom = clamp(Math.round(zoom) + 1, 0, MAX_TILE_ZOOM);
  if (levels.now !== tileZoom) {
    // A new level: keep the old one underneath until the new tiles load
    setLevels({ now: tileZoom, before: levels.now });
  }
  let tiles = [];
  let oldTiles = [];
  if (size.width > 0) {
    const origin = viewOrigin(center, zoom, size.width, size.height);
    tiles = tilesOf(tileZoom, zoom, origin, size);
    if (levels.before !== null && levels.before !== tileZoom) {
      oldTiles = tilesOf(levels.before, zoom, origin, size);
    }
  }

  return (
    <View style={[styles.box, { height }]} onLayout={handleLayout}>
      <View style={StyleSheet.absoluteFill} {...panResponder.panHandlers}>
        {/* pointerEvents none: every touch lands on the box itself */}
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          {oldTiles.concat(tiles).map(tile => (
            <Image
              key={tile.key}
              source={{
                uri: retries[tile.key]
                  ? tile.uri + '?retry=' + retries[tile.key]
                  : tile.uri,
              }}
              onError={() => onTileError(tile.key)}
              fadeDuration={0}
              style={[
                styles.tile,
                {
                  left: tile.left,
                  top: tile.top,
                  width: tile.width,
                  height: tile.height,
                },
              ]}
            />
          ))}
        </View>
      </View>
      {children}
    </View>
  );
});

export default SlippyMap;

const styles = StyleSheet.create({
  box: {
    width: '100%',
    overflow: 'hidden',
    backgroundColor: '#0B0F14',
  },
  tile: {
    position: 'absolute',
  },
});
