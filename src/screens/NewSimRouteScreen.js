/**
 * NewSimRouteScreen.js
 * ---------------------------------------------------------------
 * New simulation · Step 2 of 5 · Map & route
 * Tap the map to add checkpoints between Start and Destination.
 *
 * Opened from: Step 1 "Continue", or the CONTINUE card on Home.
 *
 *   Tap on the map   → adds a new checkpoint (before Destination)
 *   "+ Checkpoint"   → shows a hint to tap the map
 *   Change           → "Choose map" sheet
 *   Back             → Step 1 · Video
 *   Start processing → Step 3 · Processing
 */
import React, { useState } from 'react';
import {
  View,
  Text,
  Image,
  ScrollView,
  TouchableOpacity,
  Pressable,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Polyline } from 'react-native-svg';
import { LocateFixed, Plus } from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';
import { fonts } from '../styles/fonts';
import { RADIUS, SCREEN_PADDING } from '../styles/layout';
import images from '../assets/images';
import StepHeader from '../components/StepHeader';
import SatelliteView from '../components/SatelliteView';
import RouteMarker from '../components/RouteMarker';
import MapLegend from '../components/MapLegend';
import SectionLabel from '../components/SectionLabel';
import AppButton from '../components/AppButton';
import BottomSheet from '../components/BottomSheet';
import SheetOption from '../components/SheetOption';
import SimulationMenuSheet from '../components/SimulationMenuSheet';
import Toast, { useToast } from '../components/Toast';
import { routePoints, routeMapChoices } from '../data/mockData';

// Latitude/longitude of the top-left and bottom-right of the route,
// used to turn a tap position on the map into coordinates.
const START = { x: 0.07, y: 0.25, lat: 33.7216, lon: 73.0507 };
const END = { x: 0.95, y: 0.85, lat: 33.7155, lon: 73.0623 };

/**
 * metersBetween(a, b)
 * Rough distance in metres between two "lat, lon" texts.
 * (1° latitude ≈ 111 km, 1° longitude ≈ 92.3 km here in Islamabad.)
 */
function metersBetween(a, b) {
  const [lat1, lon1] = a.split(',').map(Number);
  const [lat2, lon2] = b.split(',').map(Number);
  const dy = (lat2 - lat1) * 111000;
  const dx = (lon2 - lon1) * 92300;
  return Math.round(Math.sqrt(dx * dx + dy * dy));
}

export default function NewSimRouteScreen({ navigation }) {
  const { colors } = useTheme();
  const { toast, showToast } = useToast();

  const [points, setPoints] = useState(routePoints);
  const [mapSize, setMapSize] = useState({ width: 0, height: 0 });
  const [mapName, setMapName] = useState('Islamabad F-7');
  const [showChooseMap, setShowChooseMap] = useState(false);
  const [showMenu, setShowMenu] = useState(false);

  // Total length of the route = sum of the "+387 m" distances
  let totalMeters = 0;
  points.forEach(p => {
    if (p.distance) {
      totalMeters += parseInt(p.distance.replace('+', ''), 10);
    }
  });

  /**
   * onMapTap(event)
   * Adds a new checkpoint where the user tapped, just before the
   * Destination, and updates the numbers and distances.
   */
  function onMapTap(event) {
    if (mapSize.width === 0) {
      return;
    }
    // Tap position as a fraction of the map (0 – 1)
    const x = event.nativeEvent.locationX / mapSize.width;
    const y = event.nativeEvent.locationY / mapSize.height;

    // Turn the position into latitude / longitude
    const lat =
      START.lat + ((y - START.y) / (END.y - START.y)) * (END.lat - START.lat);
    const lon =
      START.lon + ((x - START.x) / (END.x - START.x)) * (END.lon - START.lon);
    const coords = lat.toFixed(4) + ', ' + lon.toFixed(4);

    const destination = points[points.length - 1];
    const beforeDestination = points[points.length - 2];
    const checkpointNumber = points.length - 1; // e.g. 3 when 2 exist

    const newPoint = {
      id: String(checkpointNumber),
      label: 'Checkpoint ' + checkpointNumber,
      coords,
      distance: '+' + metersBetween(beforeDestination.coords, coords) + ' m',
      x,
      y,
    };
    const updatedDestination = {
      ...destination,
      distance: '+' + metersBetween(coords, destination.coords) + ' m',
    };

    // New list: everything except Destination, then new point, then Destination
    const newPoints = points.slice(0, points.length - 1);
    newPoints.push(newPoint);
    newPoints.push(updatedDestination);
    setPoints(newPoints);
  }

  function chooseMap(name) {
    setMapName(name);
    setShowChooseMap(false);
  }

  // "x1,y1 x2,y2 ..." text for the white SVG line
  const linePoints = points
    .map(p => p.x * mapSize.width + ',' + p.y * mapSize.height)
    .join(' ');

  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <StepHeader
        step={2}
        stepTitle="Map & route"
        onClose={() => navigation.navigate('MainTabs', { screen: 'Home' })}
        onMenu={() => setShowMenu(true)}
      />

      <ScrollView contentContainerStyle={styles.content}>
        {/* ---------- Map with the planned route ---------- */}
        <SatelliteView
          zoom={1.3}
          offsetX={0.12}
          offsetY={0.12}
          dim={0.15}
          style={styles.map}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={onMapTap}
            onLayout={e => setMapSize(e.nativeEvent.layout)}
          >
            {/* White line through all points */}
            <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
              <Polyline
                points={linePoints}
                fill="none"
                stroke="#FFFFFF"
                strokeWidth={2.5}
              />
            </Svg>
            {/* The round markers S, 1, 2, ..., D */}
            {points.map(p => (
              <View
                key={p.id}
                pointerEvents="none"
                style={[
                  styles.markerHolder,
                  {
                    left: p.x * mapSize.width - 11,
                    top: p.y * mapSize.height - 11,
                  },
                ]}
              >
                <RouteMarker id={p.id} size={22} onMap={true} />
              </View>
            ))}
          </Pressable>

          <View
            pointerEvents="none"
            style={[styles.hint, { backgroundColor: colors.mapChip }]}
          >
            <Text style={styles.hintText}>Tap the map to add a checkpoint</Text>
          </View>
          <TouchableOpacity
            style={[styles.locate, { backgroundColor: colors.mapChip }]}
          >
            <LocateFixed size={17} color="#FFFFFF" />
          </TouchableOpacity>
          <MapLegend
            items={[{ label: 'Planned', color: '#FFFFFF' }]}
            style={styles.legend}
          />
        </SatelliteView>

        {/* ---------- Selected map ---------- */}
        <View
          style={[
            styles.card,
            styles.mapCard,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Image source={images.mapF7} style={styles.mapThumb} />
          <View style={styles.flex}>
            <Text style={[styles.mapName, { color: colors.text }]}>
              {mapName}
            </Text>
            <Text style={[styles.small, { color: colors.textSecondary }]}>
              2.4 km² · 0.5 m/px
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
            <View
              key={p.id}
              style={[
                styles.pointRow,
                index < points.length - 1 && {
                  borderBottomWidth: 1,
                  borderBottomColor: colors.divider,
                },
              ]}
            >
              <RouteMarker id={p.id} size={28} />
              <View style={styles.pointTexts}>
                <Text style={[styles.pointLabel, { color: colors.text }]}>
                  {p.label}
                </Text>
                <Text style={[styles.mono, { color: colors.textSecondary }]}>
                  {p.coords}
                </Text>
              </View>
              {p.distance ? (
                <Text style={[styles.mono, { color: colors.textSecondary }]}>
                  {p.distance}
                </Text>
              ) : null}
            </View>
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
          title="Start processing"
          onPress={() => navigation.navigate('NewSimProcessing')}
          style={styles.startButton}
        />
      </View>

      {/* ---------- Choose map sheet ---------- */}
      <BottomSheet
        visible={showChooseMap}
        title="Choose map"
        onClose={() => setShowChooseMap(false)}
      >
        {routeMapChoices.map(name => (
          <SheetOption
            key={name}
            label={name}
            selected={name === mapName}
            onPress={() => chooseMap(name)}
          />
        ))}
      </BottomSheet>

      <SimulationMenuSheet
        visible={showMenu}
        onClose={() => setShowMenu(false)}
        navigation={navigation}
      />
      <Toast toast={toast} bottom={30} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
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
  map: {
    width: '100%',
    aspectRatio: 1.47,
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
