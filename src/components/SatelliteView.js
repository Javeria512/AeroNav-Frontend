/**
 * SatelliteView.js
 * ---------------------------------------------------------------
 * Shows a part of the offline satellite map inside a box.
 * Different screens show different parts of the same picture
 * (Route, Navigation, Report, Select area), so we can "zoom" and
 * "move" the picture inside the box.
 *
 * Anything you put inside <SatelliteView> ... </SatelliteView>
 * is drawn on top of the map (lines, markers, labels).
 *
 * Props:
 *   source  → which picture to show (default: the satellite map)
 *   zoom    → 1 = whole picture fits, 1.5 = 50% bigger, ...
 *   offsetX → how far to move the picture left  (0 – 1)
 *   offsetY → how far to move the picture up    (0 – 1)
 *   dim     → darkens the picture a little (0 – 1)
 *   style   → size of the box (for example { height: 240 })
 */
import React from 'react';
import { View, Image, StyleSheet } from 'react-native';
import images from '../assets/images';

export default function SatelliteView({
  source = images.satellite,
  zoom = 1,
  offsetX = 0,
  offsetY = 0,
  dim = 0,
  style,
  children,
}) {
  // Convert numbers into percentages for the picture's size/position
  const imageStyle = {
    width: zoom * 100 + '%',
    height: zoom * 100 + '%',
    left: -offsetX * 100 + '%',
    top: -offsetY * 100 + '%',
  };

  return (
    <View style={[styles.box, style]}>
      <Image source={source} style={[styles.image, imageStyle]} />
      {dim > 0 ? (
        <View
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: 'rgba(0,0,0,' + dim + ')' },
          ]}
        />
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    overflow: 'hidden', // hide the parts of the picture outside the box
    backgroundColor: '#1b1f1a',
  },
  image: {
    position: 'absolute',
    resizeMode: 'cover',
  },
});
