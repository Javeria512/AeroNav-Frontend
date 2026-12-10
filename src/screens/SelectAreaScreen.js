/**
 * SelectAreaScreen.js
 * ---------------------------------------------------------------
 * Lets the user choose a rectangle on the live satellite map and have
 * the workstation download it as a new offline map.
 *
 *  - Drag the map with one finger to move it; pinch with two fingers,
 *    double tap or + / – to zoom (all smooth, see SlippyMap.js).
 *  - Search a place (OpenStreetMap search on the workstation), or type
 *    coordinates such as "33.72, 73.04" (works without internet).
 *    A red pin marks the place that was found.
 *  - Drag the 4 white corners to change the area.
 *  - Choose the resolution (0.3 / 0.5 / 1 m/px).
 *  - AREA, TILES and SIZE come from the workstation (POST /api/maps/estimate),
 *    so they are exactly what the download will make.
 *  - "Download map" starts the download on the Lab PC
 *    (POST /api/maps/download) and shows its live progress.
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
  KeyboardAvoidingView,
  TouchableOpacity,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, Download, Plus, Minus } from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';
import { useData } from '../context/DataContext';
import { fonts } from '../styles/fonts';
import { RADIUS, SCREEN_PADDING, scale } from '../styles/layout';
import SlippyMap, { viewOrigin } from '../components/SlippyMap';
import SearchBar from '../components/SearchBar';
import TextField from '../components/TextField';
import SegmentedControl from '../components/SegmentedControl';
import AppButton from '../components/AppButton';
import BottomSheet from '../components/BottomSheet';
import SheetOption from '../components/SheetOption';
import DraggableCorner from '../components/DraggableCorner';
import ProgressBar from '../components/ProgressBar';
import Toast, { useToast } from '../components/Toast';
import * as aeronav from '../api/aeronav';
import { worldPixel, worldToLatLng, distanceInMeters } from '../utils/geo';
import { withCommas } from '../utils/format';

const SMALLEST_BOX = 60; // the box cannot be smaller than 60 points
const MIN_ZOOM = 3;
const MAX_ZOOM = 18;
// Same area limits as the workstation (backend/app/config.py). The size
// estimate does not check them, so the screen warns before downloading.
const MIN_AREA_KM2 = 0.1;
const MAX_AREA_KM2 = 25;
// Where the map starts when there are no maps yet (Islamabad)
const FALLBACK_CENTER = { lat: 33.7215, lng: 73.0565 };
const PIN_SIZE = 26;

/**
 * parseCoordinates(text)
 * "33.7215, 73.0433" (or with a space) → { lat, lng }; null when the
 * text is not two numbers inside the valid range.
 */
export function parseCoordinates(text) {
  const match = text
    .trim()
    .match(/^(-?\d+(?:\.\d+)?)\s*[,\s]\s*(-?\d+(?:\.\d+)?)$/);
  if (!match) {
    return null;
  }
  const lat = Number(match[1]);
  const lng = Number(match[2]);
  if (Math.abs(lat) > 85 || Math.abs(lng) > 180) {
    return null;
  }
  return { lat, lng };
}

/** Keeps a number between min and max. */
function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

/**
 * zoomForBounds(bbox, width)
 * A zoom level at which a place's bounding box fits the screen width.
 */
function zoomForBounds(bbox, width) {
  const lngSpan = Math.max(0.001, Math.abs(bbox.east - bbox.west));
  // At zoom z the world (360°) is 256 * 2^z points wide
  const zoom = Math.floor(Math.log2((width * 360) / (256 * lngSpan)));
  return clamp(zoom, MIN_ZOOM, MAX_ZOOM);
}

export default function SelectAreaScreen({ navigation }) {
  const { colors } = useTheme();
  const { maps, findMap, refresh } = useData();
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const { toast, showToast } = useToast();

  // Start over the newest map (or Islamabad when there is none)
  const [center, setCenter] = useState(() => {
    const withArea = maps.find(m => m.geo);
    if (withArea) {
      return {
        lat: (withArea.geo.north + withArea.geo.south) / 2,
        lng: (withArea.geo.west + withArea.geo.east) / 2,
      };
    }
    return FALLBACK_CENTER;
  });
  const [zoom, setZoom] = useState(15);
  const [mapSize, setMapSize] = useState({ width: 0, height: 0 });
  const mapRef = useRef(null); // SlippyMap: zoomBy(step), jumpTo(view)
  const [found, setFound] = useState(null); // place of the last search (red pin)
  const [searching, setSearching] = useState(false);

  const [searchText, setSearchText] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [mapName, setMapName] = useState('');
  const [resolution, setResolution] = useState('0.5');

  // The selection box in points: { left, top, right, bottom }
  const [box, setBox] = useState(null);
  const boxAtDragStart = useRef(null); // the box when a drag began
  const [dragging, setDragging] = useState(false);

  // Numbers from the workstation for the current selection
  const [estimate, setEstimate] = useState(null);
  const [estimateError, setEstimateError] = useState('');

  // The map being downloaded (its id) → the sheet shows its progress
  const [downloadId, setDownloadId] = useState(null);
  const [showDownload, setShowDownload] = useState(false);
  const [starting, setStarting] = useState(false);
  const downloadMap = downloadId ? findMap(downloadId) : null;

  const mapHeight = Math.max(260, windowHeight * 0.47);

  /**
   * onMapSize(size)
   * Runs when the map area gets its size. Places the starting
   * selection box in the middle of the map.
   */
  function onMapSize(size) {
    setMapSize(size);
    if (box === null) {
      const boxWidth = size.width * 0.66;
      const boxHeight = Math.min(boxWidth * 0.78, size.height * 0.55);
      const boxTop = (size.height - boxHeight) / 2 + 20;
      setBox({
        left: (size.width - boxWidth) / 2,
        right: (size.width + boxWidth) / 2,
        top: boxTop,
        bottom: boxTop + boxHeight,
      });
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
    const newBox = { ...start };
    if (corner === 'topLeft' || corner === 'bottomLeft') {
      newBox.left = clamp(start.left + dx, 0, start.right - SMALLEST_BOX);
    } else {
      newBox.right = clamp(
        start.right + dx,
        start.left + SMALLEST_BOX,
        mapSize.width,
      );
    }
    if (corner === 'topLeft' || corner === 'topRight') {
      newBox.top = clamp(start.top + dy, 0, start.bottom - SMALLEST_BOX);
    } else {
      newBox.bottom = clamp(
        start.bottom + dy,
        start.top + SMALLEST_BOX,
        mapSize.height,
      );
    }
    setBox(newBox);
  }

  // ---- The selected area in latitude / longitude ----
  let bounds = null;
  let widthKm = 0;
  let heightKm = 0;
  if (box && mapSize.width > 0) {
    const origin = viewOrigin(center, zoom, mapSize.width, mapSize.height);
    const topLeft = worldToLatLng(
      origin.x + box.left,
      origin.y + box.top,
      zoom,
    );
    const bottomRight = worldToLatLng(
      origin.x + box.right,
      origin.y + box.bottom,
      zoom,
    );
    bounds = {
      north: topLeft.lat,
      south: bottomRight.lat,
      west: topLeft.lng,
      east: bottomRight.lng,
    };
    widthKm =
      distanceInMeters(
        { lat: bounds.north, lng: bounds.west },
        { lat: bounds.north, lng: bounds.east },
      ) / 1000;
    heightKm =
      distanceInMeters(
        { lat: bounds.north, lng: bounds.west },
        { lat: bounds.south, lng: bounds.west },
      ) / 1000;
  }
  // Position of the search pin inside the map box
  let pin = null;
  if (found && mapSize.width > 0) {
    const origin = viewOrigin(center, zoom, mapSize.width, mapSize.height);
    const p = worldPixel(found.lat, found.lng, zoom);
    pin = { x: p.x - origin.x, y: p.y - origin.y };
  }

  // A text that changes whenever the area changes (for the effect below)
  const boundsKey = bounds
    ? [bounds.north, bounds.south, bounds.west, bounds.east]
        .map(v => v.toFixed(5))
        .join(',')
    : '';

  // Ask the workstation for AREA / TILES / SIZE, 0.4 s after the last change
  useEffect(() => {
    if (!boundsKey || dragging) {
      return;
    }
    const [north, south, west, east] = boundsKey.split(',').map(Number);
    const timer = setTimeout(async () => {
      try {
        const result = await aeronav.estimateMap({
          name: 'estimate',
          resolution: Number(resolution),
          bounds: { north, south, west, east },
        });
        setEstimate(result);
        setEstimateError('');
      } catch (error) {
        setEstimate(null);
        setEstimateError(error.message);
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [boundsKey, resolution, dragging]);

  // Go back to Maps when the download has finished
  // (App.js shows "Map ready · <name>" on every screen)
  useEffect(() => {
    if (showDownload && downloadMap && downloadMap.status === 'ready') {
      setShowDownload(false);
      navigation.goBack();
    }
  }, [showDownload, downloadMap, navigation]);

  /**
   * onResolutionChange(value)
   * Saves the new resolution and shows a short message.
   */
  function onResolutionChange(value) {
    setResolution(value);
    showToast('Resolution ' + value + ' m/px');
  }

  /** The view changed (drag, pinch, buttons, search). */
  function onChangeView(view) {
    setCenter(view.center);
    setZoom(view.zoom);
  }

  /** + / – buttons: smooth zoom to the next whole level. */
  function changeZoom(step) {
    if (mapRef.current) {
      mapRef.current.zoomBy(step);
    }
  }

  /**
   * goToPlace(place)
   * Moves the map to a search result and marks it with a pin.
   */
  function goToPlace(place) {
    setSearchResults([]);
    // Zoom 16 shows about 0.5 km across the box: a good area to download
    let newZoom = 16;
    if (place.bbox && mapSize.width > 0) {
      // Not closer than 16: the box would be smaller than the 0.1 km² minimum
      newZoom = Math.min(16, zoomForBounds(place.bbox, mapSize.width * 0.66));
    }
    const target = {
      center: { lat: place.lat, lng: place.lng },
      zoom: newZoom,
    };
    if (mapRef.current) {
      mapRef.current.jumpTo(target);
    } else {
      onChangeView(target);
    }
    setFound({ lat: place.lat, lng: place.lng });
    if (!mapName && place.label) {
      setMapName(place.label.split(',')[0]);
    }
  }

  /**
   * search()
   * Coordinates ("33.72, 73.04") go straight to the place; other text is
   * searched on the workstation (GET /api/geocode). One result opens at
   * once, several open a list (the same place twice is shown once).
   */
  async function search(typed) {
    // The text from the keyboard's search key is the newest one
    const text = (typeof typed === 'string' ? typed : searchText).trim();
    const point = parseCoordinates(text);
    if (point) {
      goToPlace({ lat: point.lat, lng: point.lng, label: '' });
      return;
    }
    if (text.length < 2) {
      showToast('Type at least two characters');
      return;
    }
    setSearching(true);
    try {
      const places = await aeronav.searchPlace(text);
      const results = places.filter(
        (place, i) => places.findIndex(p => p.label === place.label) === i,
      );
      if (results.length === 0) {
        showToast('No place found for “' + text + '”');
      } else if (results.length === 1) {
        goToPlace(results[0]);
      } else {
        setSearchResults(results);
      }
    } catch (error) {
      showToast(error.message);
    } finally {
      setSearching(false);
    }
  }

  /** Empties the search box and removes the pin. */
  function clearSearch() {
    setSearchText('');
    setFound(null);
    setSearchResults([]);
  }

  /** Starts the download on the workstation. */
  async function startDownload() {
    if (!mapName.trim()) {
      showToast('Give the new map a name');
      return;
    }
    if (areaProblem) {
      showToast(areaProblem);
      return;
    }
    setStarting(true);
    try {
      const record = await aeronav.downloadMap({
        name: mapName.trim(),
        resolution: Number(resolution),
        bounds,
      });
      await refresh();
      setDownloadId(record.id);
      setShowDownload(true);
    } catch (error) {
      showToast(error.message);
    } finally {
      setStarting(false);
    }
  }

  /**
   * runInBackground()
   * Closes the sheet and returns to Maps while the Lab PC keeps working.
   */
  function runInBackground() {
    setShowDownload(false);
    navigation.goBack();
  }

  // Corner drag helpers (the map must not scroll while a corner moves)
  function cornerProps(corner, x, y) {
    return {
      x,
      y,
      onStart: () => {
        boxAtDragStart.current = box;
        setDragging(true);
      },
      onMove: (dx, dy) => moveCorner(corner, dx, dy),
      onEnd: () => setDragging(false),
    };
  }

  // Text of the download sheet
  let downloadText = 'Starting…';
  let downloadPercent = 0;
  if (downloadMap) {
    downloadPercent = downloadMap.progress || 0;
    if (downloadMap.status === 'preparing') {
      downloadText = downloadMap.stageLabel || 'Preparing';
    } else if (downloadMap.status === 'ready') {
      downloadPercent = 100;
      downloadText = 'Map ready';
    } else if (downloadMap.status === 'failed') {
      downloadText = downloadMap.note || 'The download failed.';
    }
  }

  // Area of the box and what is wrong with it (empty text = fine)
  const areaKm2 = estimate ? estimate.areaKm2 : widthKm * heightKm;
  let areaProblem = estimateError;
  if (!areaProblem && areaKm2 < MIN_AREA_KM2) {
    areaProblem =
      'The area is too small (minimum ' + MIN_AREA_KM2 + ' km²). Zoom out.';
  } else if (!areaProblem && areaKm2 > MAX_AREA_KM2) {
    areaProblem =
      'The area is too large (maximum ' +
      MAX_AREA_KM2 +
      ' km²). Zoom in or drag the corners.';
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      {/* Room for the keyboard (Android 15 draws the app edge to edge,
          so the window does not shrink): the map name stays visible */}
      <KeyboardAvoidingView behavior="padding" style={styles.flex}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          scrollEnabled={!dragging}
        >
          {/* ---------- Satellite map with the selection box ---------- */}
          <SlippyMap
            ref={mapRef}
            center={center}
            zoom={zoom}
            minZoom={MIN_ZOOM}
            maxZoom={MAX_ZOOM}
            height={mapHeight}
            onChangeView={onChangeView}
            onLayoutSize={onMapSize}
            onDragChange={setDragging}
          >
            {/* Red pin on the place that was searched */}
            {pin ? (
              <View
                pointerEvents="none"
                style={[
                  styles.pin,
                  {
                    left: pin.x - PIN_SIZE / 2,
                    top: pin.y - PIN_SIZE / 2,
                    borderColor: colors.red,
                  },
                ]}
              >
                <View
                  style={[styles.pinDot, { backgroundColor: colors.red }]}
                />
              </View>
            ) : null}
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
                {/* Size label inside the top of the box */}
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
                  {...cornerProps('topLeft', box.left, box.top)}
                />
                <DraggableCorner
                  {...cornerProps('topRight', box.right, box.top)}
                />
                <DraggableCorner
                  {...cornerProps('bottomLeft', box.left, box.bottom)}
                />
                <DraggableCorner
                  {...cornerProps('bottomRight', box.right, box.bottom)}
                />
              </>
            ) : null}

            {/* Back button + search box on top of the map */}
            <View style={[styles.topBar, { top: insets.top + 8 }]}>
              <TouchableOpacity
                onPress={() => navigation.goBack()}
                style={[styles.backButton, { backgroundColor: colors.mapChip }]}
                accessibilityLabel="Back"
              >
                <ChevronLeft size={20} color="#FFFFFF" />
              </TouchableOpacity>
              <SearchBar
                value={searchText}
                onChangeText={setSearchText}
                onSubmit={search}
                onClear={clearSearch}
                busy={searching}
                placeholder="Search a place or lat, lng"
                onMap={true}
                style={[
                  styles.search,
                  styles.noBorder,
                  { backgroundColor: colors.mapChip },
                ]}
              />
            </View>

            {/* Zoom buttons */}
            <View style={styles.zoomButtons}>
              <TouchableOpacity
                onPress={() => changeZoom(1)}
                style={[styles.zoomButton, { backgroundColor: colors.mapChip }]}
                accessibilityLabel="Zoom in"
              >
                <Plus size={18} color="#FFFFFF" />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => changeZoom(-1)}
                style={[
                  styles.zoomButton,
                  styles.zoomGap,
                  { backgroundColor: colors.mapChip },
                ]}
                accessibilityLabel="Zoom out"
              >
                <Minus size={18} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
            <Text style={styles.credit}>Imagery © Esri, Maxar</Text>
          </SlippyMap>

          {/* ---------- Form under the map ---------- */}
          <View style={styles.panel}>
            <View style={styles.rowBetween}>
              <Text style={[styles.panelTitle, { color: colors.text }]}>
                New map
              </Text>
              <Text style={[styles.hint, { color: colors.textSecondary }]}>
                Pinch to zoom · drag the corners
              </Text>
            </View>

            <Text style={[styles.label, { color: colors.textMuted }]}>
              MAP NAME
            </Text>
            <TextField
              value={mapName}
              onChangeText={setMapName}
              placeholder="e.g. Islamabad F-7 north"
            />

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

            {/* AREA / TILES / SIZE (from the workstation) */}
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
                    {areaKm2.toFixed(areaKm2 < 1 ? 2 : 1)}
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
                  {estimate ? withCommas(estimate.mapTiles) : '—'}
                </Text>
              </View>
              <View style={styles.statCellLast}>
                <Text style={[styles.label, { color: colors.textMuted }]}>
                  SIZE
                </Text>
                <View style={styles.valueRow}>
                  <Text style={[styles.statValue, { color: colors.text }]}>
                    {estimate ? Math.max(1, Math.round(estimate.sizeMb)) : '—'}
                  </Text>
                  <Text style={[styles.unit, { color: colors.textSecondary }]}>
                    MB
                  </Text>
                </View>
              </View>
            </View>
            {areaProblem ? (
              <Text style={[styles.error, { color: colors.failRed }]}>
                {areaProblem}
              </Text>
            ) : null}

            <AppButton
              title={starting ? 'Starting…' : 'Download map'}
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
      </KeyboardAvoidingView>

      {/* ---------- Search results ---------- */}
      <BottomSheet
        toast={toast}
        visible={searchResults.length > 0}
        title="Choose a place"
        onClose={() => setSearchResults([])}
      >
        {searchResults.map(place => (
          <SheetOption
            key={place.label + place.lat}
            label={place.label}
            onPress={() => goToPlace(place)}
          />
        ))}
      </BottomSheet>

      {/* ---------- Download progress sheet ---------- */}
      <BottomSheet
        toast={toast}
        visible={showDownload}
        title="Downloading map"
        onClose={runInBackground}
      >
        <View style={styles.rowBetween}>
          <Text
            numberOfLines={2}
            style={[
              styles.monoText,
              styles.flex,
              { color: colors.textSecondary },
            ]}
          >
            {downloadText}
          </Text>
          <Text style={[styles.monoText, { color: colors.textSecondary }]}>
            {Math.round(downloadPercent)}%
          </Text>
        </View>
        <ProgressBar value={downloadPercent / 100} color={colors.red} />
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
  noBorder: {
    borderColor: 'transparent',
  },
  screen: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  box: {
    position: 'absolute',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  pin: {
    position: 'absolute',
    width: PIN_SIZE,
    height: PIN_SIZE,
    borderRadius: PIN_SIZE / 2,
    borderWidth: 2,
    backgroundColor: 'rgba(214,40,40,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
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
  zoomButtons: {
    position: 'absolute',
    right: 12,
    bottom: 26,
  },
  zoomButton: {
    width: 38,
    height: 38,
    borderRadius: RADIUS,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomGap: {
    marginTop: 8,
  },
  credit: {
    position: 'absolute',
    left: 8,
    bottom: 4,
    color: 'rgba(255,255,255,0.75)',
    fontFamily: fonts.regular,
    fontSize: 9.5,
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
  error: {
    fontFamily: fonts.regular,
    fontSize: 12.5,
    marginTop: 8,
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
  sheetButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 22,
  },
});
