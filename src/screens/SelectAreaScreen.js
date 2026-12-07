/**
 * SelectAreaScreen.js
 * ---------------------------------------------------------------
 * Lets the user choose a rectangle on the satellite map and download
 * it to the workstation as a new offline map.
 *
 *  - Drag the 4 white corners to change the area.
 *  - Choose the resolution (0.3 / 0.5 / 1 m/px).
 *  - AREA, TILES and SIZE update automatically.
 *  - "Download map" opens a sheet with the download progress.
 *
 * Opened from: Maps → "+" → "Select an area on the map instead",
 *              or Maps → a map → "Download a new area".
 * Back arrow → returns to the Maps screen.
 */
import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, Download } from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';
import { fonts } from '../styles/fonts';
import { RADIUS, SCREEN_PADDING, scale } from '../styles/layout';
import SatelliteView from '../components/SatelliteView';
import SearchBar from '../components/SearchBar';
import TextField from '../components/TextField';
import SegmentedControl from '../components/SegmentedControl';
import AppButton from '../components/AppButton';
import BottomSheet from '../components/BottomSheet';
import DraggableCorner from '../components/DraggableCorner';
import Toast, { useToast } from '../components/Toast';

// Tiles needed for 1 km² at each resolution (taken from the design:
// 2.6 km² = 2,300 tiles at 0.5 m/px and 6,440 tiles at 0.3 m/px)
const TILES_PER_KM2 = {
  0.3: 2477,
  0.5: 885,
  1: 221,
};
const MB_PER_TILE = 410 / 2300; // 2,300 tiles = 410 MB

// Size of the starting selection in kilometres (from the design)
const START_WIDTH_KM = 1.82;
const START_HEIGHT_KM = 1.43;
const SMALLEST_BOX = 60; // the box cannot be smaller than 60 points

export default function SelectAreaScreen({ navigation }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const { toast, showToast } = useToast();

  const [searchText, setSearchText] = useState('F-7 Markaz, Islamabad');
  const [mapName, setMapName] = useState('Islamabad F-7 north');
  const [resolution, setResolution] = useState('0.5');

  // The selection box in points: { left, top, right, bottom }
  const [box, setBox] = useState(null);
  const boxAtDragStart = useRef(null); // the box when a drag began
  const kmPerPoint = useRef(0); // how many km one point on screen is
  const mapSize = useRef({ width: 0, height: 0 }); // size of the map area

  // Download sheet
  const [showDownload, setShowDownload] = useState(false);
  const [downloadPercent, setDownloadPercent] = useState(0);

  const mapHeight = Math.max(260, windowHeight * 0.47);

  /**
   * onMapLayout(event)
   * Runs when the map area gets its size. We use it to place the
   * starting selection box in the middle of the map.
   */
  function onMapLayout(event) {
    const { width, height } = event.nativeEvent.layout;
    mapSize.current = { width, height };
    if (box === null) {
      // The box keeps the design's shape (1.82 km wide × 1.43 km tall)
      // whatever the phone size is.
      const boxWidth = width * 0.66;
      const boxHeight = Math.min(
        (boxWidth * START_HEIGHT_KM) / START_WIDTH_KM,
        height * 0.6,
      );
      const boxTop = height * 0.3;
      const startBox = {
        left: (width - boxWidth) / 2,
        right: (width + boxWidth) / 2,
        top: boxTop,
        bottom: boxTop + boxHeight,
      };
      kmPerPoint.current = START_WIDTH_KM / (startBox.right - startBox.left);
      setBox(startBox);
    }
  }

  /**
   * moveCorner(corner, dx, dy)
   * Moves one corner of the box while keeping it inside the map
   * and not smaller than SMALLEST_BOX.
   * corner is one of: 'topLeft', 'topRight', 'bottomLeft', 'bottomRight'
   */
  function moveCorner(corner, dx, dy) {
    const start = boxAtDragStart.current;
    const maxX = mapSize.current.width;
    const maxY = mapSize.current.height;
    const newBox = { ...start };

    // Left or right side
    if (corner === 'topLeft' || corner === 'bottomLeft') {
      newBox.left = clamp(start.left + dx, 0, start.right - SMALLEST_BOX);
    } else {
      newBox.right = clamp(start.right + dx, start.left + SMALLEST_BOX, maxX);
    }
    // Top or bottom side
    if (corner === 'topLeft' || corner === 'topRight') {
      newBox.top = clamp(start.top + dy, 0, start.bottom - SMALLEST_BOX);
    } else {
      newBox.bottom = clamp(start.bottom + dy, start.top + SMALLEST_BOX, maxY);
    }
    setBox(newBox);
  }

  /**
   * clamp(value, min, max)
   * Keeps a number between min and max.
   */
  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

  // ---- Numbers shown under the map (calculated from the box) ----
  let widthKm = 0;
  let heightKm = 0;
  if (box) {
    widthKm = (box.right - box.left) * kmPerPoint.current;
    heightKm = (box.bottom - box.top) * kmPerPoint.current;
  }
  const areaKm2 = widthKm * heightKm;
  const tiles = Math.round((areaKm2 * TILES_PER_KM2[resolution]) / 10) * 10;
  const sizeMb = Math.round(tiles * MB_PER_TILE);

  /**
   * onResolutionChange(value)
   * Saves the new resolution and shows a short message.
   */
  function onResolutionChange(value) {
    setResolution(value);
    showToast('Resolution ' + value + ' m/px');
  }

  function startDownload() {
    setDownloadPercent(0);
    setShowDownload(true);
  }

  // While the download sheet is open, increase the percentage every
  // 0.3 seconds. When it reaches 100% we go back to the Maps screen.
  useEffect(() => {
    if (!showDownload) {
      return;
    }
    if (downloadPercent >= 100) {
      setShowDownload(false);
      navigation.goBack();
      return;
    }
    const timer = setTimeout(() => {
      setDownloadPercent(downloadPercent + 2);
    }, 300);
    return () => clearTimeout(timer);
  }, [showDownload, downloadPercent, navigation]);

  /**
   * runInBackground()
   * Closes the sheet and returns to Maps while the download continues.
   */
  function runInBackground() {
    setShowDownload(false);
    navigation.goBack();
  }

  // Formats a number like 6440 as "6,440"
  function withCommas(number) {
    return number.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScrollView keyboardShouldPersistTaps="handled">
        {/* ---------- Satellite map with the selection box ---------- */}
        <SatelliteView
          zoom={1.7}
          offsetX={0.33}
          offsetY={0.12}
          dim={0.25}
          style={{ height: mapHeight }}
        >
          <View style={StyleSheet.absoluteFill} onLayout={onMapLayout}>
            {box ? (
              <>
                {/* The white rectangle */}
                <View
                  pointerEvents="none"
                  style={[
                    styles.box,
                    {
                      left: box.left,
                      top: box.top,
                      width: box.right - box.left,
                      height: box.bottom - box.top,
                    },
                  ]}
                />
                {/* Size label above the middle of the box */}
                <View
                  pointerEvents="none"
                  style={[
                    styles.sizeLabel,
                    {
                      top: box.top + 14,
                      left: (box.left + box.right) / 2 - 60,
                    },
                  ]}
                >
                  <Text style={styles.sizeLabelText}>
                    {widthKm.toFixed(2)} × {heightKm.toFixed(2)} km
                  </Text>
                </View>

                {/* The 4 corners the user can drag */}
                <DraggableCorner
                  x={box.left}
                  y={box.top}
                  onStart={() => (boxAtDragStart.current = box)}
                  onMove={(dx, dy) => moveCorner('topLeft', dx, dy)}
                />
                <DraggableCorner
                  x={box.right}
                  y={box.top}
                  onStart={() => (boxAtDragStart.current = box)}
                  onMove={(dx, dy) => moveCorner('topRight', dx, dy)}
                />
                <DraggableCorner
                  x={box.left}
                  y={box.bottom}
                  onStart={() => (boxAtDragStart.current = box)}
                  onMove={(dx, dy) => moveCorner('bottomLeft', dx, dy)}
                />
                <DraggableCorner
                  x={box.right}
                  y={box.bottom}
                  onStart={() => (boxAtDragStart.current = box)}
                  onMove={(dx, dy) => moveCorner('bottomRight', dx, dy)}
                />
              </>
            ) : null}
          </View>

          {/* Back button + search box on top of the map */}
          <View style={[styles.topBar, { top: insets.top + 8 }]}>
            <TouchableOpacity
              onPress={() => navigation.goBack()}
              style={[styles.backButton, { backgroundColor: colors.mapChip }]}
            >
              <ChevronLeft size={20} color="#FFFFFF" />
            </TouchableOpacity>
            <SearchBar
              value={searchText}
              onChangeText={setSearchText}
              placeholder="Search a place"
              style={[
                styles.search,
                { backgroundColor: colors.mapChip, borderColor: 'transparent' },
              ]}
            />
          </View>
        </SatelliteView>

        {/* ---------- Form under the map ---------- */}
        <View style={styles.panel}>
          <View style={styles.rowBetween}>
            <Text style={[styles.panelTitle, { color: colors.text }]}>
              New map
            </Text>
            <Text style={[styles.hint, { color: colors.textSecondary }]}>
              Drag the corners to adjust
            </Text>
          </View>

          <Text style={[styles.label, { color: colors.textMuted }]}>
            MAP NAME
          </Text>
          <TextField value={mapName} onChangeText={setMapName} />

          <View style={styles.gap}>
            <SegmentedControl
              options={[
                { key: '0.3', label: '0.3 m/px' },
                { key: '0.5', label: '0.5 m/px' },
                { key: '1', label: '1 m/px' },
              ]}
              selected={resolution}
              onChange={onResolutionChange}
            />
          </View>

          {/* AREA / TILES / SIZE */}
          <View
            style={[
              styles.statsCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <View
              style={[styles.statCell, { borderRightColor: colors.divider }]}
            >
              <Text style={[styles.label, { color: colors.textMuted }]}>
                AREA
              </Text>
              <View style={styles.valueRow}>
                <Text style={[styles.statValue, { color: colors.text }]}>
                  {areaKm2.toFixed(1)}
                </Text>
                <Text style={[styles.unit, { color: colors.textSecondary }]}>
                  km²
                </Text>
              </View>
            </View>
            <View
              style={[styles.statCell, { borderRightColor: colors.divider }]}
            >
              <Text style={[styles.label, { color: colors.textMuted }]}>
                TILES
              </Text>
              <Text style={[styles.statValue, { color: colors.text }]}>
                {withCommas(tiles)}
              </Text>
            </View>
            <View style={styles.statCellLast}>
              <Text style={[styles.label, { color: colors.textMuted }]}>
                SIZE
              </Text>
              <View style={styles.valueRow}>
                <Text style={[styles.statValue, { color: colors.text }]}>
                  {sizeMb}
                </Text>
                <Text style={[styles.unit, { color: colors.textSecondary }]}>
                  MB
                </Text>
              </View>
            </View>
          </View>

          <AppButton
            title="Download map"
            Icon={Download}
            onPress={startDownload}
            style={styles.downloadButton}
          />
          <Text style={[styles.footer, { color: colors.textSecondary }]}>
            Prepared on Lab PC · works offline after download
          </Text>
          <View style={{ height: insets.bottom + 10 }} />
        </View>
      </ScrollView>

      {/* ---------- Download progress sheet ---------- */}
      <BottomSheet
        visible={showDownload}
        title="Downloading map"
        onClose={() => setShowDownload(false)}
      >
        <View style={styles.rowBetween}>
          <Text style={[styles.monoText, { color: colors.textSecondary }]}>
            Downloading tiles
          </Text>
          <Text style={[styles.monoText, { color: colors.textSecondary }]}>
            {downloadPercent}%
          </Text>
        </View>
        <View style={[styles.track, { backgroundColor: colors.progressTrack }]}>
          <View
            style={[
              styles.fill,
              { width: downloadPercent + '%', backgroundColor: colors.red },
            ]}
          />
        </View>
        <View style={styles.sheetButtons}>
          <AppButton
            title="Run in background"
            variant="secondary"
            small={true}
            onPress={runInBackground}
          />
        </View>
      </BottomSheet>

      <Toast toast={toast} bottom={insets.bottom + 60} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  box: {
    position: 'absolute',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  sizeLabel: {
    position: 'absolute',
    width: 120,
    alignItems: 'center',
  },
  sizeLabelText: {
    backgroundColor: 'rgba(10,10,10,0.8)',
    color: '#FFFFFF',
    fontFamily: fonts.mono,
    fontSize: 11,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 5,
    overflow: 'hidden',
  },
  topBar: {
    position: 'absolute',
    left: 12,
    right: 12,
    flexDirection: 'row',
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: RADIUS,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  search: {
    flex: 1,
  },
  panel: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: 16,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  panelTitle: {
    fontFamily: fonts.semiBold,
    fontSize: 17,
  },
  hint: {
    fontFamily: fonts.regular,
    fontSize: 12.5,
  },
  label: {
    fontFamily: fonts.semiBold,
    fontSize: 11,
    letterSpacing: 1.4,
    marginTop: 12,
    marginBottom: 6,
  },
  gap: {
    marginTop: 12,
  },
  statsCard: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: RADIUS,
    marginTop: 12,
  },
  statCell: {
    flex: 1,
    paddingHorizontal: 12,
    paddingBottom: 10,
    borderRightWidth: 1,
  },
  statCellLast: {
    flex: 1,
    paddingHorizontal: 12,
    paddingBottom: 10,
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  statValue: {
    fontFamily: fonts.condensedBold,
    fontSize: scale(24),
  },
  unit: {
    fontFamily: fonts.regular,
    fontSize: 11,
    marginLeft: 4,
    marginBottom: 4,
  },
  downloadButton: {
    marginTop: 24,
  },
  footer: {
    textAlign: 'center',
    fontFamily: fonts.regular,
    fontSize: 12.5,
    marginTop: 10,
  },
  monoText: {
    fontFamily: fonts.mono,
    fontSize: 12,
  },
  track: {
    height: 4,
    borderRadius: 2,
    marginTop: 8,
    overflow: 'hidden',
  },
  fill: {
    height: 4,
  },
  sheetButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 22,
  },
});
