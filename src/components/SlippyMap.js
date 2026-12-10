/**
 * SlippyMap.js
 * ---------------------------------------------------------------
 * A simple satellite map made of square picture tiles, used on the
 * "Select area" screen. The tiles come from the workstation
 * (GET /api/basemap/{z}/{x}/{y}.jpg — Esri World Imagery, cached on
 * the Lab PC).
 *
 * How it works:
 *   - `center` (lat/lng) is shown in the middle of the box.
 *   - At zoom z, one screen point = one "world pixel" (see worldPixel
 *     in utils/geo.js). We draw tiles of zoom z+1 at half size
 *     (128 points), so the pictures stay sharp on phone screens.
 *   - Dragging with one finger moves the map (onChangeCenter).
 *   - The + / – buttons are drawn by the screen (onChangeZoom there).
 *
 * Props:
 *   center         → { lat, lng } in the middle of the map
 *   zoom           → whole number, 3 – 18
 *   height         → height of the box
 *   onChangeCenter → function({ lat, lng }) while the user drags
 *   onLayoutSize   → function({ width, height }) when the size is known
 *   onDragChange   → optional function(true/false) when a drag starts / ends
 *                    (the screen stops its scrolling meanwhile)
 *   children       → drawn on top of the tiles (selection box, buttons)
 */
import React, { useRef, useState } from 'react';
import { View, Image, PanResponder, StyleSheet } from 'react-native';
import { apiUrl } from '../api/client';
import { basemapTilePath } from '../api/aeronav';
import { worldPixel, worldToLatLng } from '../utils/geo';

const TILE_POINTS = 128; // size of one drawn tile (zoom z+1 tile at half size)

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

export default function SlippyMap({
  center,
  zoom,
  height,
  onChangeCenter,
  onLayoutSize,
  onDragChange,
  children,
}) {
  const [size, setSize] = useState({ width: 0, height: 0 });

  // The PanResponder is created once, so it reads the newest values
  // through this ref.
  const latest = useRef({});
  latest.current = { center, zoom, onChangeCenter, onDragChange };
  const dragStart = useRef(null); // world pixel of the centre when the drag began

  function endDrag() {
    if (latest.current.onDragChange) {
      latest.current.onDragChange(false);
    }
  }

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        const { center: c, zoom: z, onDragChange: drag } = latest.current;
        dragStart.current = worldPixel(c.lat, c.lng, z);
        if (drag) {
          drag(true);
        }
      },
      onPanResponderMove: (event, gesture) => {
        const { zoom: z, onChangeCenter: change } = latest.current;
        // Moving the finger right moves the map right = the centre goes left
        const x = dragStart.current.x - gesture.dx;
        const y = dragStart.current.y - gesture.dy;
        change(worldToLatLng(x, y, z));
      },
      onPanResponderRelease: () => endDrag(),
      onPanResponderTerminate: () => endDrag(),
    }),
  ).current;

  function handleLayout(event) {
    const { width, height: h } = event.nativeEvent.layout;
    setSize({ width, height: h });
    if (onLayoutSize) {
      onLayoutSize({ width, height: h });
    }
  }

  // ---- Which tiles are visible ----
  const tiles = [];
  if (size.width > 0) {
    const origin = viewOrigin(center, zoom, size.width, size.height);
    const tileZoom = zoom + 1;
    const count = 2 ** tileZoom; // tiles per row at this zoom
    const firstX = Math.floor(origin.x / TILE_POINTS);
    const lastX = Math.floor((origin.x + size.width) / TILE_POINTS);
    const firstY = Math.max(0, Math.floor(origin.y / TILE_POINTS));
    const lastY = Math.min(
      count - 1,
      Math.floor((origin.y + size.height) / TILE_POINTS),
    );
    for (let ty = firstY; ty <= lastY; ty++) {
      for (let tx = firstX; tx <= lastX; tx++) {
        // Wrap around the date line (x is 0 .. count-1)
        const wrappedX = ((tx % count) + count) % count;
        tiles.push({
          key: tileZoom + '/' + tx + '/' + ty,
          uri: apiUrl(basemapTilePath(tileZoom, wrappedX, ty)),
          left: tx * TILE_POINTS - origin.x,
          top: ty * TILE_POINTS - origin.y,
        });
      }
    }
  }

  return (
    <View style={[styles.box, { height }]} onLayout={handleLayout}>
      <View style={StyleSheet.absoluteFill} {...panResponder.panHandlers}>
        {tiles.map(tile => (
          <Image
            key={tile.key}
            source={{ uri: tile.uri }}
            fadeDuration={0}
            style={[styles.tile, { left: tile.left, top: tile.top }]}
          />
        ))}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    width: '100%',
    overflow: 'hidden',
    backgroundColor: '#0B0F14',
  },
  tile: {
    position: 'absolute',
    width: TILE_POINTS,
    height: TILE_POINTS,
  },
});
