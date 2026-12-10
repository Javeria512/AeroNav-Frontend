/**
 * HomeScreen.js
 * ---------------------------------------------------------------
 * The first screen of the app (tab "Home").
 * Shows: the connection to the Lab PC, results at a glance, the
 * newest draft to continue, a "New simulation" button and the
 * recent simulations. All numbers come from the workstation.
 *
 * Where you can go from here:
 *   Bell icon         → Notifications sheet (on this screen)
 *   Sun icon          → Settings screen
 *   CONTINUE card     → New simulation · Route (the newest draft)
 *   New simulation    → New simulation · Video (step 1)
 *   See all           → Projects tab
 *   A recent row      → Report (or Processing / Route, by its status)
 *   Offline line      → Settings (to fix the Lab PC address)
 */
import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Bell, Sun, Plus, Check, X, Map } from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';
import { useData } from '../context/DataContext';
import { useSimulation } from '../context/SimulationContext';
import { fonts } from '../styles/fonts';
import { RADIUS, SCREEN_PADDING, scale } from '../styles/layout';
import Logo from '../components/Logo';
import StatGrid from '../components/StatGrid';
import AppButton from '../components/AppButton';
import SectionLabel from '../components/SectionLabel';
import ProjectRow from '../components/ProjectRow';
import BottomSheet from '../components/BottomSheet';
import MapThumb from '../components/MapThumb';
import { openProject } from '../navigation/openProject';
import { timeAgo } from '../utils/format';

const TARGET_ERROR = 25; // metres, the accuracy target of the project
const WEEK = 7 * 24 * 3600 * 1000; // one week in milliseconds

/** The middle value of a list of numbers (null for an empty list). */
function median(values) {
  if (values.length === 0) {
    return null;
  }
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2;
}

/**
 * buildStats(simulations, maps)
 * The 4 numbers at the top (same rules as the web dashboard).
 */
function buildStats(simulations, maps) {
  const thisWeek = simulations.filter(
    s => Date.now() - Date.parse(s.createdAt || '') < WEEK,
  ).length;
  const finished = simulations.filter(s =>
    ['validated', 'failed', 'lost'].includes(s.status),
  );
  const validated = simulations.filter(s => s.status === 'validated');
  const errors = validated
    .map(s => s.medianError)
    .filter(v => v !== null && v !== undefined);
  const medianError = median(errors);
  const ready = maps.filter(m => m.status === 'ready').length;
  const preparing = maps.filter(m => m.status === 'preparing').length;
  const failed = maps.filter(m => m.status === 'failed').length;

  let mapsNote = 'All maps ready';
  if (maps.length === 0) {
    mapsNote = 'No maps yet';
  } else if (preparing > 0) {
    mapsNote = preparing + ' preparing';
  } else if (failed > 0) {
    mapsNote = failed + ' failed';
  }

  let errorColor;
  if (medianError !== null) {
    errorColor = medianError <= TARGET_ERROR ? 'green' : 'amber';
  }

  return [
    {
      label: 'SIMULATIONS',
      value: String(simulations.length),
      sub: thisWeek + ' this week',
    },
    {
      label: 'VALIDATED',
      value: finished.length
        ? String(Math.round((validated.length / finished.length) * 100))
        : '—',
      unit: finished.length ? '%' : '',
      sub: validated.length + ' of ' + finished.length,
    },
    {
      label: 'MEDIAN ERROR',
      value: medianError === null ? '—' : medianError.toFixed(1),
      unit: medianError === null ? '' : 'm',
      sub: 'Target ' + TARGET_ERROR + ' m',
      subColor: errorColor,
    },
    {
      label: 'MAPS READY',
      value: String(ready),
      unit: '/ ' + maps.length,
      sub: mapsNote,
    },
  ];
}

export default function HomeScreen({ navigation }) {
  const { colors } = useTheme();
  const {
    connection,
    health,
    maps,
    simulations,
    notifications,
    unreadCount,
    markNotificationsRead,
    findMap,
    refresh,
  } = useData();
  const { startNew, openSimulation } = useSimulation();

  // Is the notifications sheet open?
  const [showNotifications, setShowNotifications] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const stats = buildStats(simulations, maps);
  const recent = simulations.slice(0, 3); // the list is newest first
  // The newest draft (not processed yet) that can be continued
  const draft = simulations.find(s => s.status === 'draft') || null;

  // Text and color of the connection line under the title
  let connectionText = 'Connecting to the Lab PC…';
  let dotColor = colors.amber;
  if (connection === 'online') {
    const device = health && health.device === 'cuda' ? 'GPU' : 'CPU';
    connectionText = 'Lab PC connected · ' + device;
    dotColor = colors.green;
  } else if (connection === 'offline') {
    connectionText = 'Lab PC offline · tap to check the address';
    dotColor = colors.failRed;
  }

  /** Pull down to reload everything from the workstation. */
  async function onPullToRefresh() {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  }

  /**
   * markAllAsRead()
   * Removes the red number from the bell and closes the sheet.
   */
  function markAllAsRead() {
    markNotificationsRead();
    setShowNotifications(false);
  }

  function startNewSimulation() {
    startNew();
    navigation.navigate('NewSimVideo');
  }

  /**
   * renderNotification(item)
   * Draws one notification row with a colored icon box.
   */
  function renderNotification(item) {
    let Icon = Map;
    let iconColor = colors.blue;
    let iconBg = colors.blueSoft;
    if (item.type === 'success') {
      Icon = Check;
      iconColor = colors.green;
      iconBg = colors.greenSoft;
    } else if (item.type === 'error') {
      Icon = X;
      iconColor = colors.failRed;
      iconBg = colors.failSoft;
    }

    return (
      <View
        key={item.id}
        style={[styles.notification, { backgroundColor: colors.card }]}
      >
        <View style={[styles.notificationIcon, { backgroundColor: iconBg }]}>
          <Icon size={14} color={iconColor} />
        </View>
        <View style={styles.flex}>
          <View style={styles.rowBetween}>
            <Text style={[styles.notificationTitle, { color: colors.text }]}>
              {item.title}
            </Text>
            <Text style={[styles.smallText, { color: colors.textSecondary }]}>
              {timeAgo(new Date(item.time).toISOString())}
            </Text>
          </View>
          <Text style={[styles.smallText, { color: colors.textSecondary }]}>
            {item.body}
          </Text>
        </View>
      </View>
    );
  }

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onPullToRefresh}
            tintColor={colors.text}
          />
        }
      >
        {/* ---------- Top bar: logo, bell, sun ---------- */}
        <View style={styles.rowBetween}>
          <Logo />
          <View style={styles.topIcons}>
            <TouchableOpacity
              onPress={() => setShowNotifications(true)}
              hitSlop={8}
              accessibilityLabel="Notifications"
            >
              <Bell size={20} color={colors.text} />
              {unreadCount > 0 ? (
                <View style={[styles.badge, { backgroundColor: colors.red }]}>
                  <Text style={styles.badgeText}>{unreadCount}</Text>
                </View>
              ) : null}
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => navigation.navigate('Settings')}
              hitSlop={8}
              style={styles.sunButton}
              accessibilityLabel="Settings"
            >
              <Sun size={20} color={colors.text} />
            </TouchableOpacity>
          </View>
        </View>

        {/* ---------- Title and connection status ---------- */}
        <Text style={[styles.pageTitle, { color: colors.text }]}>HOME</Text>
        <TouchableOpacity
          style={styles.connectedRow}
          disabled={connection === 'online'}
          onPress={() => navigation.navigate('Settings')}
        >
          <View style={[styles.greenDot, { backgroundColor: dotColor }]} />
          <Text style={[styles.connectedText, { color: colors.textSecondary }]}>
            {connectionText}
          </Text>
        </TouchableOpacity>

        {/* ---------- 2 × 2 numbers ---------- */}
        <StatGrid items={stats} />

        {/* ---------- CONTINUE card (the newest draft) ---------- */}
        {draft ? (
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => openProject(navigation, draft, openSimulation)}
            style={[
              styles.continueCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <MapThumb map={findMap(draft.mapId)} style={styles.continueImage} />
            <View style={styles.continueTexts}>
              <Text style={[styles.overline, { color: colors.textMuted }]}>
                CONTINUE
              </Text>
              <Text
                numberOfLines={1}
                style={[styles.continueTitle, { color: colors.text }]}
              >
                {draft.name}
              </Text>
              <Text style={[styles.smallText, { color: colors.textSecondary }]}>
                Step 2 of 5 · Map & route
              </Text>
              {/* 5 small bars: step 1 done, step 2 (route) is next */}
              <View style={styles.stepBars}>
                {[1, 2, 3, 4, 5].map(n => {
                  let barColor = colors.progressTrack;
                  if (n < 2) {
                    barColor = colors.progressDone;
                  } else if (n === 2) {
                    barColor = colors.red;
                  }
                  return (
                    <View
                      key={n}
                      style={[styles.stepBar, { backgroundColor: barColor }]}
                    />
                  );
                })}
              </View>
            </View>
          </TouchableOpacity>
        ) : null}

        {/* ---------- New simulation button ---------- */}
        <AppButton
          title="New simulation"
          Icon={Plus}
          onPress={startNewSimulation}
          style={styles.newButton}
        />

        {/* ---------- RECENT list ---------- */}
        <SectionLabel
          text="RECENT"
          style={styles.recentLabel}
          right={
            <TouchableOpacity onPress={() => navigation.navigate('Projects')}>
              <Text style={[styles.seeAll, { color: colors.text }]}>
                See all
              </Text>
            </TouchableOpacity>
          }
        />
        {recent.length > 0 ? (
          <View
            style={[
              styles.listCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            {recent.map((sim, index) => (
              <ProjectRow
                key={sim.id}
                simulation={sim}
                map={findMap(sim.mapId)}
                isLast={index === recent.length - 1}
                onPress={() => openProject(navigation, sim, openSimulation)}
              />
            ))}
          </View>
        ) : (
          <Text style={[styles.empty, { color: colors.textSecondary }]}>
            {connection === 'offline'
              ? 'The Lab PC cannot be reached right now.'
              : 'No simulations yet. Start one with “New simulation”.'}
          </Text>
        )}
      </ScrollView>

      {/* ---------- Notifications sheet ---------- */}
      <BottomSheet
        visible={showNotifications}
        title="Notifications"
        onClose={() => setShowNotifications(false)}
      >
        {notifications.length > 0 ? (
          notifications.map(renderNotification)
        ) : (
          <Text style={[styles.smallText, { color: colors.textSecondary }]}>
            Nothing yet. Finished runs and ready maps appear here.
          </Text>
        )}
        <View style={styles.sheetButtons}>
          <AppButton
            title="Mark all as read"
            variant="secondary"
            small={true}
            onPress={markAllAsRead}
          />
          <AppButton
            title="Close"
            small={true}
            onPress={() => setShowNotifications(false)}
            style={styles.closeButton}
          />
        </View>
      </BottomSheet>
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
    padding: SCREEN_PADDING,
    paddingTop: 20,
    paddingBottom: 30,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  topIcons: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sunButton: {
    marginLeft: 20,
  },
  badge: {
    position: 'absolute',
    top: -7,
    right: -7,
    minWidth: 15,
    height: 15,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    color: '#FFFFFF',
    fontFamily: fonts.semiBold,
    fontSize: 9.5,
  },
  pageTitle: {
    fontFamily: fonts.condensedBold,
    fontSize: scale(32),
    marginTop: 22,
  },
  connectedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
    marginBottom: 14,
  },
  greenDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    marginRight: 7,
  },
  connectedText: {
    fontFamily: fonts.regular,
    fontSize: 13.5,
  },
  continueCard: {
    flexDirection: 'row',
    borderWidth: 1,
    borderRadius: RADIUS,
    overflow: 'hidden',
    marginTop: 14,
  },
  continueImage: {
    width: '27%',
    aspectRatio: 1,
  },
  continueTexts: {
    flex: 1,
    paddingHorizontal: 13,
    justifyContent: 'center',
  },
  overline: {
    fontFamily: fonts.semiBold,
    fontSize: 11,
    letterSpacing: 1.4,
  },
  continueTitle: {
    fontFamily: fonts.semiBold,
    fontSize: 16,
    marginTop: 2,
  },
  stepBars: {
    flexDirection: 'row',
    marginTop: 10,
  },
  stepBar: {
    flex: 1,
    height: 3,
    borderRadius: 2,
    marginRight: 5,
  },
  smallText: {
    fontFamily: fonts.regular,
    fontSize: 12.5,
    marginTop: 1,
  },
  newButton: {
    marginTop: 14,
  },
  recentLabel: {
    marginTop: 24,
  },
  seeAll: {
    fontFamily: fonts.semiBold,
    fontSize: 14,
  },
  listCard: {
    borderWidth: 1,
    borderRadius: RADIUS,
    overflow: 'hidden',
  },
  empty: {
    fontFamily: fonts.regular,
    fontSize: 14,
    textAlign: 'center',
    marginTop: 18,
  },
  notification: {
    flexDirection: 'row',
    borderRadius: 8,
    padding: 11,
    marginBottom: 8,
  },
  notificationIcon: {
    width: 26,
    height: 26,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    marginTop: 2,
  },
  notificationTitle: {
    fontFamily: fonts.semiBold,
    fontSize: 14,
  },
  sheetButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 10,
  },
  closeButton: {
    marginLeft: 8,
  },
});
