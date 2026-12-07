/**
 * DraggableCorner.js
 * ---------------------------------------------------------------
 * A white round handle that the user can drag with a finger.
 * Used on the Select area screen to resize the selection box.
 *
 * It uses React Native's built-in PanResponder (no extra library),
 * which tells us how far the finger moved since the drag started
 * (dx = horizontal distance, dy = vertical distance).
 *
 * Props:
 *   x, y     → where the center of the handle should be (in points)
 *   onStart  → called once when the finger touches the handle
 *   onMove   → called with (dx, dy) while the finger moves
 */
import React, { useRef } from 'react';
import { View, PanResponder, StyleSheet } from 'react-native';

const SIZE = 26;

export default function DraggableCorner({ x, y, onStart, onMove }) {
  // We keep the latest callbacks in refs, because the PanResponder
  // below is created only once and must always call the newest ones.
  const onStartRef = useRef(onStart);
  const onMoveRef = useRef(onMove);
  onStartRef.current = onStart;
  onMoveRef.current = onMove;

  // Create the PanResponder only once (useRef keeps the same object)
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true, // we want the touch
      onMoveShouldSetPanResponder: () => true,
      // Do not let the ScrollView "steal" the drag once it started
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => onStartRef.current(), // finger down
      onPanResponderMove: (event, gesture) =>
        onMoveRef.current(gesture.dx, gesture.dy), // finger moving
    }),
  ).current;

  return (
    <View
      {...panResponder.panHandlers}
      hitSlop={12}
      style={[styles.handle, { left: x - SIZE / 2, top: y - SIZE / 2 }]}
    />
  );
}

const styles = StyleSheet.create({
  handle: {
    position: 'absolute',
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.25)',
  },
});
