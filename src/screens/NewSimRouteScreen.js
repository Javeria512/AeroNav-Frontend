/**
 * NewSimRouteScreen.js
 * ---------------------------------------------------------------
 * New simulation · Step 2 of 5 · Map & route
 * Choose the offline map and plan the route on it:
 * Start → up to 8 checkpoints → Destination.
 *
 * Opened from: Step 1 "Continue", the CONTINUE card on Home, or a
 *              draft in Projects.
 *
 *   Tap on the map   → adds a new checkpoint (before Destination)
 *   Tap a route row  → Move it (then tap the map) or Remove it
 *   "+ Checkpoint"   → shows a hint to tap the map
 *   Locate button    → zoom to the route / show the whole map
 *   Change           → "Choose map" sheet (ready maps)
 *   Back             → Step 1 · Video
 *   Start processing → saves on the workstation and starts the run
 *                      (POST/PUT /api/simulations with start: true)
 *                      → Step 3 · Processing
 */
import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  useWindowDimensions,
  StyleSheet,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Polyline } from 'react-native-svg';
import { LocateFixed, Plus, Info } from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';
import { useData } from '../context/DataContext';
import { useSimulation, MAX_CHECKPOINTS } from '../context/SimulationContext';
import { fonts } from '../styles/fonts';
import { RADIUS, SCREEN_PADDING } from '../styles/layout';
import StepHeader from '../components/StepHeader';
import MapPreview from '../components/MapPreview';
import MapThumb from '../components/MapThumb';
import RouteMarker from '../components/RouteMarker';
import MapLegend from '../components/MapLegend';
import SectionLabel from '../components/SectionLabel';
import AppButton from '../components/AppButton';
import BottomSheet from '../components/BottomSheet';
import SheetOption from '../components/SheetOption';
import SimulationMenuSheet from '../components/SimulationMenuSheet';
import Toast, { useToast } from '../components/Toast';
import {
  defaultRoutePoints,
  distanceInMeters,
  formatCoordinates,
  isInside,
  pointLabels,
  routeLength,
} from '../utils/geo';
import { mapDetails } from '../utils/status';

const MIN_ROUTE_METERS = 50; // the backend refuses shorter routes

/** A new, unused id for a checkpoint ("cp-1", "cp-2", ...). */
function newCheckpointId(points) {
  let n = 1;
  while (points.some(p => p.id === 'cp-' + n)) {
    n += 1;
  }
  return 'cp-' + n;
}

export default function NewSimRouteScreen({ navigation }) {
  const { colors } = useTheme();
  const { maps, findMap, findSimulation, settings } = useData();
  const {
    draft,
    unsaved,
    updateDraft,
    checkStep1,
    startProcessing,
    saveDraft,
  } = useSimulation();
  const { toast, showToast } = useToast();
  const { width: screenWidth } = useWindowDimensions();

  const [showChooseMap, setShowChooseMap] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [selectedPointId, setSelectedPointId] = useState(null); // row sheet
  const [mapTouched, setMapTouched] = useState(false); // finger on the map
  const [movingPointId, setMovingPointId] = useState(null); // next tap moves it
  const [zoomToRoute, setZoomToRoute] = useState(false);
  const [starting, setStarting] = useState(false);

  const readyMaps = maps.filter(m => m.status === 'ready');
  const map = findMap(draft.mapId);
  const points = draft.points;
  const labels = pointLabels(points);
  const coordinateFormat = settings ? settings.coordinates : 'Decimal';
  const savedRecord = draft.id ? findSimulation(draft.id) : null;

  // No map chosen yet: take the first ready map with a default route
  useEffect(() => {
    if (!draft.mapId && readyMaps.length > 0) {
      updateDraft({
        mapId: readyMaps[0].id,
        points: defaultRoutePoints(readyMaps[0]),
      });
    } else if (map && map.geo && points.length === 0) {
      updateDraft({ points: defaultRoutePoints(map) });
    }
    // Only when the map or the number of points changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft.mapId, readyMaps.length, points.length, map && map.geo]);

  // Height of the map box: the map's own shape (not too tall)
  const boxWidth = screenWidth - 2 * SCREEN_PADDING;
  let mapHeight = boxWidth / 1.47;
  if (map && map.previewWidth) {
    mapHeight = Math.min(
      boxWidth * 1.3,
      (boxWidth * map.previewHeight) / map.previewWidth,
    );
  }

  /**
   * onMapTap(position)
   * Moves the point the user chose to move, or adds a new checkpoint
   * just before the Destination.
   */
  function onMapTap(position) {
    if (!map || !isInside(map.geo, position)) {
      return;
    }
    if (movingPointId) {
      updateDraft({
        points: points.map(p =>
          p.id === movingPointId
            ? { ...p, lat: position.lat, lng: position.lng }
            : p,
        ),
      });
      setMovingPointId(null);
      return;
    }
    const checkpointCount = points.length - 2;
    if (checkpointCount >= MAX_CHECKPOINTS) {
      showToast('A route can have at most ' + MAX_CHECKPOINTS + ' checkpoints');
      return;
    }
    const newPoint = {
      id: newCheckpointId(points),
      type: 'checkpoint',
      lat: position.lat,
      lng: position.lng,
    };
    // New list: everything except Destination, then new point, then Destination
    const newPoints = points.slice(0, points.length - 1);
    newPoints.push(newPoint);
    newPoints.push(points[points.length - 1]);
    updateDraft({ points: newPoints });
  }

  /** Changes the map; keeps the route if it fits on the new map. */
  function chooseMap(newMap) {
    setShowChooseMap(false);
    const fits =
      points.length > 0 && points.every(p => isInside(newMap.geo, p));
    updateDraft({
      mapId: newMap.id,
      points: fits ? points : defaultRoutePoints(newMap),
    });
    if (!fits) {
      showToast('The route was reset to fit “' + newMap.name + '”');
    }
  }

  function removePoint(id) {
    setSelectedPointId(null);
    updateDraft({ points: points.filter(p => p.id !== id) });
  }

  function startMoving(id) {
    setSelectedPointId(null);
    setMovingPointId(id);
  }

  /**
   * start()
   * Checks the inputs here first (clear messages), then lets the
   * workstation save and start the run.
   */
  async function start() {
    const problem = checkStep1();
    if (problem) {
      showToast(problem);
      return;
    }
    if (!map || map.status !== 'ready') {
      showToast('Choose a map that is ready.');
      return;
    }
    if (routeLength(points) < MIN_ROUTE_METERS) {
      showToast('The route is too short — move the destination further away.');
      return;
    }
    setStarting(true);
    try {
      const record = await startProcessing();
      navigation.navigate('NewSimProcessing', { id: record.id });
    } catch (error) {
      showToast(error.message);
    } finally {
      setStarting(false);
    }
  }

  const totalMeters = routeLength(points);
  const selectedPoint = points.find(p => p.id === selectedPointId);
  const selectedIndex = points.findIndex(p => p.id === selectedPointId);

  let hintText = 'Tap to add a checkpoint · pinch to zoom';
  if (movingPointId) {
    const index = points.findIndex(p => p.id === movingPointId);
    hintText = 'Tap the new place of ' + (labels[index] || {}).label;
  }

  function goHome() {
    navigation.navigate('MainTabs', { screen: 'Home' });
  }

  /**
   * close()
   * X button: like Step 1, unsaved inputs (route, map) are not thrown
   * away silently - the user can save a draft, discard or stay.
   */
  function close() {
    if (!unsaved) {
      goHome();
      return;
    }
    Alert.alert('Save this simulation?', 'You can continue it later.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: goHome },
      {
        text: 'Save draft',
        onPress: async () => {
          try {
            await saveDraft();
            goHome();
          } catch (error) {
            showToast(error.message);
          }
        },
      },
    ]);
  }

  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <StepHeader
        step={2}
        stepTitle="Map & route"
        onClose={close}
        onMenu={() => setShowMenu(true)}
      />

      {/* No scrolling while a finger is on the map (it pans the map) */}
      <ScrollView
        contentContainerStyle={styles.content}
        scrollEnabled={!mapTouched}
      >
        {/* A note from the last run, e.g. "Processing was cancelled." */}
        {savedRecord && savedRecord.note ? (
          <View
            style={[
              styles.card,
              styles.note,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Info size={15} color={colors.amber} />
            <Text style={[styles.noteText, { color: colors.textSecondary }]}>
              {savedRecord.note}
            </Text>
          </View>
        ) : null}

        {/* ---------- Map with the planned route ---------- */}
        <MapPreview
          map={map}
          height={mapHeight}
          dim={0.15}
          fitPoints={zoomToRoute ? points : null}
          onPress={onMapTap}
          zoomable={true}
          onGestureChange={setMapTouched}
          style={styles.map}
          overlay={
            map && map.image ? (
              <>
                <View
                  pointerEvents="none"
                  style={[
                    styles.hint,
                    {
                      backgroundColor: movingPointId
                        ? colors.red
                        : colors.mapChip,
                    },
                  ]}
                >
                  <Text style={styles.hintText}>{hintText}</Text>
                </View>
                <TouchableOpacity
                  onPress={() => setZoomToRoute(!zoomToRoute)}
                  style={[styles.locate, { backgroundColor: colors.mapChip }]}
                  accessibilityLabel="Zoom to the route"
                >
                  <LocateFixed size={17} color="#FFFFFF" />
                </TouchableOpacity>
                <MapLegend
                  items={[{ label: 'Planned', color: '#FFFFFF' }]}
                  style={styles.legend}
                />
              </>
            ) : null
          }
        >
          {project => {
            const placed = points.map(p => project(p.lat, p.lng));
            return (
              <>
                {/* White line through all points */}
                <Svg style={StyleSheet.absoluteFill}>
                  <Polyline
                    points={placed.map(p => p.x + ',' + p.y).join(' ')}
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth={2.5}
                  />
                </Svg>
                {/* The round markers S, 1, 2, ..., D */}
                {points.map((p, i) => (
                  <View
                    key={p.id}
                    style={[
                      styles.markerHolder,
                      { left: placed[i].x - 11, top: placed[i].y - 11 },
                    ]}
                  >
                    <RouteMarker id={labels[i].marker} size={22} onMap={true} />
                  </View>
                ))}
              </>
            );
          }}
        </MapPreview>

        {/* ---------- Selected map ---------- */}
        <View
          style={[
            styles.card,
            styles.mapCard,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <MapThumb map={map} style={styles.mapThumb} />
          <View style={styles.flex}>
            <Text
              numberOfLines={1}
              style={[styles.mapName, { color: colors.text }]}
            >
              {map ? map.name : 'No map chosen'}
            </Text>
            <Text style={[styles.small, { color: colors.textSecondary }]}>
              {map
                ? mapDetails(map)
                : readyMaps.length === 0
                ? 'Add a map in the Maps tab first'
                : 'Tap Change'}
            </Text>
          </View>
          <TouchableOpacity onPress={() => setShowChooseMap(true)} hitSlop={10}>
            <Text style={[styles.change, { color: colors.failRed }]}>
              Change
            </Text>
          </TouchableOpacity>
        </View>

        {/* ---------- Route list ---------- */}
        <SectionLabel
          text={'ROUTE · ' + (totalMeters / 1000).toFixed(2) + ' KM'}
          mono={true}
          style={styles.routeLabel}
          right={
            <TouchableOpacity
              style={styles.addCheckpoint}
              onPress={() =>
                showToast('Tap the map where the new checkpoint should go')
              }
            >
              <Plus size={16} color={colors.text} />
              <Text style={[styles.addText, { color: colors.text }]}>
                Checkpoint
              </Text>
            </TouchableOpacity>
          }
        />
        <View
          style={[
            styles.card,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          {points.map((p, index) => (
            <TouchableOpacity
              key={p.id}
              activeOpacity={0.7}
              onPress={() => setSelectedPointId(p.id)}
              style={[
                styles.pointRow,
                index < points.length - 1 && [
                  styles.rowLine,
                  { borderBottomColor: colors.divider },
                ],
                p.id === movingPointId && { backgroundColor: colors.redSoft },
              ]}
            >
              <RouteMarker id={labels[index].marker} size={28} />
              <View style={styles.pointTexts}>
                <Text style={[styles.pointLabel, { color: colors.text }]}>
                  {labels[index].label}
                </Text>
                <Text style={[styles.mono, { color: colors.textSecondary }]}>
                  {formatCoordinates(p, coordinateFormat)}
                </Text>
              </View>
              {index > 0 ? (
                <Text style={[styles.mono, { color: colors.textSecondary }]}>
                  +{Math.round(distanceInMeters(points[index - 1], p))} m
                </Text>
              ) : null}
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>

      {/* ---------- Back / Start processing ---------- */}
      <View style={[styles.footer, { borderTopColor: colors.divider }]}>
        <AppButton
          title="Back"
          variant="secondary"
          onPress={() => navigation.navigate('NewSimVideo')}
          style={styles.backButton}
        />
        <AppButton
          title={starting ? 'Starting…' : 'Start processing'}
          onPress={starting ? undefined : start}
          style={styles.startButton}
        />
      </View>

      {/* ---------- Choose map sheet ---------- */}
      <BottomSheet
        toast={toast}
        visible={showChooseMap}
        title="Choose map"
        onClose={() => setShowChooseMap(false)}
      >
        {readyMaps.length === 0 ? (
          <Text style={[styles.small, { color: colors.textSecondary }]}>
            No map is ready yet. Add one in the Maps tab.
          </Text>
        ) : null}
        {readyMaps.map(m => (
          <SheetOption
            key={m.id}
            label={m.name}
            selected={m.id === draft.mapId}
            onPress={() => chooseMap(m)}
          />
        ))}
      </BottomSheet>

      {/* ---------- Point sheet (move / remove) ---------- */}
      <BottomSheet
        toast={toast}
        visible={Boolean(selectedPoint)}
        title={selectedIndex >= 0 ? labels[selectedIndex].label : ''}
        onClose={() => setSelectedPointId(null)}
      >
        {selectedPoint ? (
          <>
            <Text style={[styles.mono, { color: colors.textSecondary }]}>
              {formatCoordinates(selectedPoint, coordinateFormat)}
            </Text>
            <SheetOption
              label="Move it (then tap the map)"
              onPress={() => startMoving(selectedPoint.id)}
            />
            {selectedPoint.type === 'checkpoint' ? (
              <SheetOption
                label="Remove checkpoint"
                danger={true}
                onPress={() => removePoint(selectedPoint.id)}
              />
            ) : null}
          </>
        ) : null}
      </BottomSheet>

      <SimulationMenuSheet
        visible={showMenu}
        onClose={() => setShowMenu(false)}
        navigation={navigation}
        onMessage={showToast}
      />
      <Toast toast={toast} bottom={90} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  rowLine: {
    borderBottomWidth: 1,
  },
  screen: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  content: {
    paddingHorizontal: SCREEN_PADDING,
    paddingBottom: 24,
  },
  note: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    marginBottom: 10,
  },
  noteText: {
    flex: 1,
    fontFamily: fonts.regular,
    fontSize: 12.5,
    marginLeft: 8,
  },
  map: {
    borderRadius: RADIUS,
  },
  markerHolder: {
    position: 'absolute',
  },
  hint: {
    position: 'absolute',
    top: 10,
    left: 10,
    borderRadius: 6,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  hintText: {
    color: '#FFFFFF',
    fontFamily: fonts.regular,
    fontSize: 12,
  },
  locate: {
    position: 'absolute',
    top: 46,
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
  card: {
    borderWidth: 1,
    borderRadius: RADIUS,
    overflow: 'hidden',
  },
  mapCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 8,
    marginTop: 12,
  },
  mapThumb: {
    width: 46,
    height: 34,
    borderRadius: 4,
    marginRight: 12,
  },
  mapName: {
    fontFamily: fonts.semiBold,
    fontSize: 15,
  },
  small: {
    fontFamily: fonts.regular,
    fontSize: 12,
    marginTop: 1,
  },
  change: {
    fontFamily: fonts.semiBold,
    fontSize: 14,
    marginRight: 8,
  },
  routeLabel: {
    marginTop: 22,
  },
  addCheckpoint: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  addText: {
    fontFamily: fonts.medium,
    fontSize: 14,
    marginLeft: 5,
  },
  pointRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  pointTexts: {
    flex: 1,
    marginLeft: 12,
  },
  pointLabel: {
    fontFamily: fonts.semiBold,
    fontSize: 14.5,
  },
  mono: {
    fontFamily: fonts.mono,
    fontSize: 11.5,
    marginTop: 1,
  },
  footer: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: 12,
    paddingBottom: 8,
  },
  backButton: {
    flex: 1,
    marginRight: 10,
  },
  startButton: {
    flex: 1.9,
  },
});
