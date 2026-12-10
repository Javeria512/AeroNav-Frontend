/**
 * MapThumb.js
 * ---------------------------------------------------------------
 * The small picture of an offline map (from the workstation).
 * While a map has no picture yet (still preparing, or failed) it
 * shows a grey box with a map icon instead.
 *
 * Props:
 *   map   → map record (uses map.thumb) — may be null
 *   style → size of the picture, e.g. { width: 48, height: 48 }
 */
import React from 'react';
import { View, Image, StyleSheet } from 'react-native';
import { Map as MapIcon } from 'lucide-react-native';
import { apiUrl } from '../api/client';
import { useTheme } from '../context/ThemeContext';

export default function MapThumb({ map, style }) {
  const { colors } = useTheme();

  // hasPreview: the workstation already made the pictures of this map
  if (map && map.thumb && map.hasPreview) {
    return <Image source={{ uri: apiUrl(map.thumb) }} style={style} />;
  }
  return (
    <View
      style={[
        styles.placeholder,
        { backgroundColor: colors.cardPressed },
        style,
      ]}
    >
      <MapIcon size={18} color={colors.textSecondary} />
    </View>
  );
}

const styles = StyleSheet.create({
  placeholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
