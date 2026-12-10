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
 * Props:
 *   map        → map record (image, geo, previewWidth, previewHeight)
 *   height     → height of the box (the width is the parent's width)
 *   fitPoints  → optional [{ lat, lng }]: zoom in so these points fill the box
 *   follow     → optional { lat, lng }: keep this point in the middle
 *                (with followZoom, used by "locate" on the Navigation screen)
 *   followZoom → zoom used together with `follow` (default 3)
 *   onPress    → optional function({ lat, lng }) when the map is tapped
 *   dim        → darken the picture a little (0 – 1)
 *   children   → a FUNCTION: (project, size) => drawings on top
 *                project(lat, lng) gives { x, y } inside the box
 *   overlay    → optional elements drawn above the map that can be
 *                tapped themselves (legend, "locate" button, chips)
 *   style      → extra style for the box (border radius, margins)
 */
import React, { useState } from 'react';
import { View, Image, Pressable, Text, StyleSheet } from 'react-native';
import { Map as MapIcon } from 'lucide-react-native';
import { apiUrl } from '../api/client';
import { useTheme } from '../context/ThemeContext';
import { fonts } from '../styles/fonts';
import { toFraction, fromFraction } from '../utils/geo';

const MAX_ZOOM = 6;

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
  dim = 0,
  children,
  overlay,
  style,
}) {
  const { colors } = useTheme();
  const [boxWidth, setBoxWidth] = useState(0);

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

  // Size and position of the picture inside the box
  const scale = baseScale * zoom;
  const shownWidth = iw * scale;
  const shownHeight = ih * scale;
  const left = clamp(W / 2 - focus.x * shownWidth, W - shownWidth, 0);
  const top = clamp(H / 2 - focus.y * shownHeight, H - shownHeight, 0);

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
