/**
 * ReportScreen.js
 * ---------------------------------------------------------------
 * Step 5 · Report
 * The verdict, accuracy and checks for one processed run, with the
 * planned route, the estimated (drone) path, the replanned lines and
 * the GPS track drawn on the map.
 *
 * Opened from: Navigation (report icon), Projects / Home rows.
 * Route params: { id }.
 *
 * Data (from the workstation):
 *   GET /api/simulations/{id}         → name, date, map
 *   GET /api/simulations/{id}/report  → result, stats, checks, paths
 *
 *   < (back)        → previous screen
 *   ⤓ / Export      → sheet: share a summary, or download the report
 *                     (JSON), the track (CSV) or the track for Google
 *                     Earth (KML) from the workstation
 *   Replay          → Navigation screen
 */
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  ActivityIndicator,
  Linking,
  Share,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Polyline, Circle } from 'react-native-svg';
import {
  ChevronLeft,
  Download,
  Check,
  X,
  TriangleAlert,
  RotateCcw,
  Share2,
} from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';
import { useData } from '../context/DataContext';
import * as aeronav from '../api/aeronav';
import { apiUrl } from '../api/client';
import { fonts } from '../styles/fonts';
import { RADIUS, SCREEN_PADDING, scale } from '../styles/layout';
import ScreenHeader from '../components/ScreenHeader';
import StatGrid from '../components/StatGrid';
import MapPreview from '../components/MapPreview';
import MapLegend from '../components/MapLegend';
import RouteMarker from '../components/RouteMarker';
import SectionLabel from '../components/SectionLabel';
import AppButton from '../components/AppButton';
import BottomSheet from '../components/BottomSheet';
import SheetOption from '../components/SheetOption';
import Toast, { useToast } from '../components/Toast';
import { formatClock, formatDate } from '../utils/format';
import { backOrNavigate } from '../navigation/openProject';

const GPS_BLUE = '#5B9BF0';
const MAP_ASPECT = 1.4; // width : height of the map box

/** Polyline "x,y x,y ..." text from a list of [lat, lng] pairs. */
function toPolyline(project, list) {
  return list
    .map(p => {
      const point = project(p[0], p[1]);
      return point.x + ',' + point.y;
    })
    .join(' ');
}

export default function ReportScreen({ navigation, route }) {
  const { colors } = useTheme();
  const { findMap } = useData();
  const { toast, showToast } = useToast();
  const { width: screenWidth } = useWindowDimensions();
  const id = route.params ? route.params.id : null;

  const [simulation, setSimulation] = useState(null);
  const [report, setReport] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [mapTouched, setMapTouched] = useState(false); // finger on the map
  const [loadCount, setLoadCount] = useState(0); // "Try again" adds 1
  const [showExport, setShowExport] = useState(false);

  // Load the simulation and its report
  useEffect(() => {
    let active = true;
    setLoadError('');
    Promise.all([aeronav.getSimulation(id), aeronav.getReport(id)])
      .then(([sim, rep]) => {
        if (active) {
          setSimulation(sim);
          setReport(rep);
        }
      })
      .catch(error => {
        if (active) {
          setLoadError(error.message);
        }
      });
    return () => {
      active = false;
    };
  }, [id, loadCount]);

  // ---------- Loading / error views ----------
  if (!simulation || !report) {
    return (
      <SafeAreaView
        style={[styles.screen, { backgroundColor: colors.background }]}
      >
        <ScreenHeader
          title="Report"
          LeftIcon={ChevronLeft}
          onLeftPress={() => navigation.goBack()}
        />
        <View style={styles.center}>
          {loadError ? (
            <>
              <Text style={[styles.errorText, { color: colors.text }]}>
                {loadError}
              </Text>
              <AppButton
                title="Try again"
                onPress={() => setLoadCount(loadCount + 1)}
                style={styles.retry}
              />
            </>
          ) : (
            <>
              <ActivityIndicator color={colors.red} />
              <Text style={[styles.small, { color: colors.textSecondary }]}>
                Loading the report…
              </Text>
            </>
          )}
        </View>
      </SafeAreaView>
    );
  }

  const map = findMap(simulation.mapId);
  const paths = report.paths || {};
  const planned = paths.planned || [];
  const flown = paths.flown || [];
  const gps = paths.gps || [];
  const replanned = paths.replanned || [];
  const checkpoints = report.checkpoints || [];

  // Verdict icon: green ✓ (validated), amber ! (lost), red ✗ (failed)
  let VerdictIcon = Check;
  let verdictColor = colors.green;
  let verdictBackground = colors.greenSoft;
  if (report.result === 'lost') {
    VerdictIcon = TriangleAlert;
    verdictColor = colors.amber;
    verdictBackground = 'rgba(245, 165, 36, 0.14)';
  } else if (report.result !== 'validated') {
    VerdictIcon = X;
    verdictColor = colors.failRed;
    verdictBackground = colors.failSoft;
  }

  // The workstation sends { note, noteColor }; StatGrid wants { sub, subColor }
  const stats = (report.stats || []).map(stat => ({
    label: stat.label,
    value: stat.value,
    unit: stat.unit,
    sub: stat.note,
    subColor: stat.noteColor,
  }));

  const legend = [
    { label: 'Planned', color: '#FFFFFF' },
    { label: 'Drone', color: colors.red },
  ];
  if (replanned.length > 0) {
    legend.push({ label: 'Replanned', color: colors.amber, dashed: true });
  }
  if (gps.length > 0) {
    legend.push({ label: 'GPS', color: GPS_BLUE });
  }

  const mapWidth = screenWidth - SCREEN_PADDING * 2;
  // Zoom so every drawn line fits (the drone may fly outside the route)
  const routePoints = [...planned, ...flown, ...gps].map(p => ({
    lat: p[0],
    lng: p[1],
  }));

  /** Opens a download link of the workstation in the phone's browser. */
  async function openDownload(path) {
    setShowExport(false);
    try {
      await Linking.openURL(apiUrl(path));
    } catch (error) {
      showToast('Could not open the link: ' + error.message);
    }
  }

  /** Shares a short text summary with another app (WhatsApp, mail …). */
  async function shareSummary() {
    setShowExport(false);
    const lines = [simulation.name + ' — ' + report.title, report.message, ''];
    (report.stats || []).forEach(stat => {
      lines.push(stat.label + ': ' + stat.value + ' ' + (stat.unit || ''));
    });
    lines.push('');
    (report.checks || []).forEach(check => {
      lines.push((check.passed ? '✓ ' : '✗ ') + check.title);
    });
    try {
      await Share.share({ message: lines.join('\n') });
    } catch (error) {
      showToast(error.message);
    }
  }

  const downloads = aeronav.exportPaths(id);

  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <ScreenHeader
        title="Report"
        LeftIcon={ChevronLeft}
        onLeftPress={() => navigation.goBack()}
        RightIcon={Download}
        onRightPress={() => setShowExport(true)}
      />

      {/* No scrolling while a finger is on the map (it pans the map) */}
      <ScrollView
        contentContainerStyle={styles.content}
        scrollEnabled={!mapTouched}
      >
        {/* ---------- Verdict ---------- */}
        <View style={styles.verdictRow}>
          <View
            style={[styles.verdictIcon, { backgroundColor: verdictBackground }]}
          >
            <VerdictIcon size={20} color={verdictColor} />
          </View>
          <View style={styles.flex}>
            <Text style={[styles.verdict, { color: colors.text }]}>
              {String(report.title || '').toUpperCase()}
            </Text>
            <Text style={[styles.small, { color: colors.textSecondary }]}>
              {simulation.name} ·{' '}
              {formatDate(simulation.finishedAt || simulation.date)}
            </Text>
          </View>
        </View>
        {report.message ? (
          <Text style={[styles.message, { color: colors.textSecondary }]}>
            {report.message}
          </Text>
        ) : null}

        <StatGrid items={stats} />

        {/* ---------- Map with the flown paths ---------- */}
        <MapPreview
          map={map}
          height={mapWidth / MAP_ASPECT}
          fitPoints={routePoints}
          zoomable={true}
          onGestureChange={setMapTouched}
          dim={0.1}
          style={styles.map}
        >
          {project => (
            <>
              <Svg style={StyleSheet.absoluteFill}>
                {/* Planned (white) */}
                <Polyline
                  points={toPolyline(project, planned)}
                  fill="none"
                  stroke="#FFFFFF"
                  strokeWidth={2.5}
                />
                {/* GPS truth (blue) */}
                {gps.length > 1 ? (
                  <Polyline
                    points={toPolyline(project, gps)}
                    fill="none"
                    stroke={GPS_BLUE}
                    strokeWidth={2.5}
                  />
                ) : null}
                {/* Estimated drone path (red) */}
                {flown.length > 1 ? (
                  <Polyline
                    points={toPolyline(project, flown)}
                    fill="none"
                    stroke={colors.red}
                    strokeWidth={3}
                  />
                ) : null}
                {/* Replanned straight lines (amber, dashed) */}
                {replanned.map((line, i) => (
                  <Polyline
                    key={'r' + i}
                    points={toPolyline(project, line)}
                    fill="none"
                    stroke={colors.amber}
                    strokeWidth={2.5}
                    strokeDasharray="6,5"
                  />
                ))}
                {/* Reached checkpoints = red dot, missed = amber dot */}
                {checkpoints
                  .filter(cp => cp.type === 'checkpoint')
                  .map(cp => {
                    const point = project(cp.lat, cp.lng);
                    return (
                      <Circle
                        key={cp.id}
                        cx={point.x}
                        cy={point.y}
                        r={7}
                        fill={
                          cp.status === 'reached' ? colors.red : colors.amber
                        }
                        stroke="#FFFFFF"
                        strokeWidth={2}
                      />
                    );
                  })}
                {/* Where the position was lost (if it was) */}
                {paths.lostAt ? (
                  <Circle
                    cx={project(paths.lostAt.lat, paths.lostAt.lng).x}
                    cy={project(paths.lostAt.lat, paths.lostAt.lng).y}
                    r={6}
                    fill="none"
                    stroke={colors.amber}
                    strokeWidth={2.5}
                  />
                ) : null}
              </Svg>
              {/* Start (S) and destination (D) markers */}
              {checkpoints
                .filter(cp => cp.type !== 'checkpoint')
                .map(cp => {
                  const point = project(cp.lat, cp.lng);
                  return (
                    <View
                      key={cp.id}
                      style={[
                        styles.marker,
                        { left: point.x - 11, top: point.y - 11 },
                      ]}
                    >
                      <RouteMarker id={cp.marker} size={22} onMap={true} />
                    </View>
                  );
                })}
            </>
          )}
        </MapPreview>
        {/* Legend under the map, so it never hides a part of the route */}
        {map && map.image ? (
          <MapLegend items={legend} style={styles.legend} />
        ) : null}

        {/* ---------- Checks ---------- */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          {(report.checks || []).map((check, index) => (
            <View
              key={check.title}
              style={[
                styles.checkRow,
                index < report.checks.length - 1 && [
                  styles.rowLine,
                  { borderBottomColor: colors.divider },
                ],
              ]}
            >
              {check.passed ? (
                <Check size={15} color={colors.green} />
              ) : (
                <X size={15} color={colors.failRed} />
              )}
              <View style={styles.checkTexts}>
                <Text style={[styles.checkTitle, { color: colors.text }]}>
                  {check.title}
                </Text>
                <Text style={[styles.small, { color: colors.textSecondary }]}>
                  {check.detail}
                  {check.limit ? ' · ' + check.limit : ''}
                </Text>
              </View>
            </View>
          ))}
        </View>

        {/* ---------- Route points ---------- */}
        <SectionLabel text="ROUTE POINTS" style={styles.section} />
        <View
          style={[
            styles.card,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          {checkpoints.map((cp, index) => {
            let statusText = 'Take-off point';
            let statusColor = colors.textSecondary;
            if (cp.status === 'reached') {
              statusText =
                'Reached at ' +
                formatClock(cp.reachedAt) +
                (cp.offset !== null && cp.offset !== undefined
                  ? ' · closest ' + Math.round(cp.offset) + ' m'
                  : '');
              statusColor = colors.green;
            } else if (cp.status === 'missed') {
              statusText =
                'Missed' +
                (cp.offset !== null && cp.offset !== undefined
                  ? ' · closest ' + Math.round(cp.offset) + ' m'
                  : '');
              statusColor = colors.failRed;
            }
            return (
              <View
                key={cp.id}
                style={[
                  styles.checkRow,
                  index < checkpoints.length - 1 && [
                    styles.rowLine,
                    { borderBottomColor: colors.divider },
                  ],
                ]}
              >
                <RouteMarker id={cp.marker} size={24} />
                <View style={styles.checkTexts}>
                  <Text style={[styles.checkTitle, { color: colors.text }]}>
                    {cp.label}
                  </Text>
                  <Text style={[styles.small, { color: statusColor }]}>
                    {statusText}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>

      {/* ---------- Replay / Export ---------- */}
      <View style={[styles.footer, { borderTopColor: colors.divider }]}>
        <AppButton
          title="Replay"
          variant="secondary"
          Icon={RotateCcw}
          onPress={() => backOrNavigate(navigation, 'Navigation', id)}
          style={styles.replay}
        />
        <AppButton
          title="Export"
          Icon={Share2}
          onPress={() => setShowExport(true)}
          style={styles.export}
        />
      </View>

      <BottomSheet
        toast={toast}
        visible={showExport}
        title="Export"
        onClose={() => setShowExport(false)}
      >
        <SheetOption label="Share summary" onPress={shareSummary} />
        <SheetOption
          label="Download report (JSON)"
          onPress={() => openDownload(downloads.report)}
        />
        <SheetOption
          label="Download track (CSV)"
          onPress={() => openDownload(downloads.csv)}
        />
        <SheetOption
          label="Download track for Google Earth (KML)"
          onPress={() => openDownload(downloads.kml)}
        />
      </BottomSheet>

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
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SCREEN_PADDING,
  },
  errorText: {
    fontFamily: fonts.medium,
    fontSize: 14,
    textAlign: 'center',
  },
  retry: {
    marginTop: 16,
    alignSelf: 'stretch',
  },
  content: {
    paddingHorizontal: SCREEN_PADDING,
    paddingBottom: 24,
  },
  verdictRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 4,
    marginBottom: 10,
  },
  verdictIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  verdict: {
    fontFamily: fonts.condensedBold,
    fontSize: scale(28),
    lineHeight: scale(30),
  },
  small: {
    fontFamily: fonts.regular,
    fontSize: 12.5,
    marginTop: 1,
  },
  message: {
    fontFamily: fonts.regular,
    fontSize: 13.5,
    lineHeight: 19,
    marginBottom: 14,
  },
  map: {
    borderRadius: RADIUS,
    marginTop: 12,
  },
  legend: {
    marginTop: 8,
    marginBottom: 12,
  },
  marker: {
    position: 'absolute',
  },
  card: {
    borderWidth: 1,
    borderRadius: RADIUS,
    overflow: 'hidden',
  },
  section: {
    marginTop: 18,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  rowLine: {
    borderBottomWidth: 1,
  },
  checkTexts: {
    flex: 1,
    marginLeft: 14,
  },
  checkTitle: {
    fontFamily: fonts.semiBold,
    fontSize: 15,
  },
  footer: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: 12,
    paddingBottom: 8,
  },
  replay: {
    flex: 1,
    marginRight: 10,
  },
  export: {
    flex: 1.5,
  },
});
