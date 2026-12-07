/**
 * HomeScreen.js
 * ---------------------------------------------------------------
 * The first screen of the app (tab "Home").
 * Shows: results at a glance, the draft to continue, a
 * "New simulation" button and the recent simulations.
 *
 * Where you can go from here:
 *   Bell icon         → Notifications sheet (on this screen)
 *   Sun icon          → Settings screen
 *   CONTINUE card     → New simulation · Route (step 2 of the draft)
 *   New simulation    → New simulation · Video (step 1)
 *   See all           → Projects tab
 *   A recent row      → Report (or Processing if it is still running)
 */
import React, { useState } from 'react';
import {
  View,
  Text,
  Image,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Bell, Sun, Plus, Check, X, Map } from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';
import { fonts } from '../styles/fonts';
import { RADIUS, SCREEN_PADDING, scale } from '../styles/layout';
import Logo from '../components/Logo';
import StatGrid from '../components/StatGrid';
import AppButton from '../components/AppButton';
import SectionLabel from '../components/SectionLabel';
import ProjectRow from '../components/ProjectRow';
import BottomSheet from '../components/BottomSheet';
import {
  homeStats,
  draftSimulation,
  recentProjects,
  notifications,
} from '../data/mockData';
import { openProject } from '../navigation/openProject';

export default function HomeScreen({ navigation }) {
  const { colors } = useTheme();

  // Is the notifications sheet open?
  const [showNotifications, setShowNotifications] = useState(false);
  // How many unread notifications (the red number on the bell)
  const [unreadCount, setUnreadCount] = useState(2);

  /**
   * markAllAsRead()
   * Removes the red number from the bell and closes the sheet.
   */
  function markAllAsRead() {
    setUnreadCount(0);
    setShowNotifications(false);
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
              {item.time}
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
      <ScrollView contentContainerStyle={styles.content}>
        {/* ---------- Top bar: logo, bell, sun ---------- */}
        <View style={styles.rowBetween}>
          <Logo />
          <View style={styles.topIcons}>
            <TouchableOpacity
              onPress={() => setShowNotifications(true)}
              hitSlop={8}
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
            >
              <Sun size={20} color={colors.text} />
            </TouchableOpacity>
          </View>
        </View>

        {/* ---------- Title and connection status ---------- */}
        <Text style={[styles.pageTitle, { color: colors.text }]}>HOME</Text>
        <View style={styles.connectedRow}>
          <View style={[styles.greenDot, { backgroundColor: colors.green }]} />
          <Text style={[styles.connectedText, { color: colors.textSecondary }]}>
            Lab PC connected
          </Text>
        </View>

        {/* ---------- 2 × 2 numbers ---------- */}
        <StatGrid items={homeStats} />

        {/* ---------- CONTINUE card (the saved draft) ---------- */}
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => navigation.navigate('NewSimRoute')}
          style={[
            styles.continueCard,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Image source={draftSimulation.image} style={styles.continueImage} />
          <View style={styles.continueTexts}>
            <Text style={[styles.overline, { color: colors.textMuted }]}>
              CONTINUE
            </Text>
            <Text style={[styles.continueTitle, { color: colors.text }]}>
              {draftSimulation.name}
            </Text>
            <Text style={[styles.smallText, { color: colors.textSecondary }]}>
              Step {draftSimulation.step} of 5 · {draftSimulation.stepName}
            </Text>
            {/* 5 small bars showing the draft's progress */}
            <View style={styles.stepBars}>
              {[1, 2, 3, 4, 5].map(n => {
                let barColor = colors.progressTrack;
                if (n < draftSimulation.step) {
                  barColor = colors.progressDone;
                } else if (n === draftSimulation.step) {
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

        {/* ---------- New simulation button ---------- */}
        <AppButton
          title="New simulation"
          Icon={Plus}
          onPress={() => navigation.navigate('NewSimVideo')}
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
        <View
          style={[
            styles.listCard,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          {recentProjects.map((project, index) => (
            <ProjectRow
              key={project.id}
              project={project}
              isLast={index === recentProjects.length - 1}
              onPress={() => openProject(navigation, project)}
            />
          ))}
        </View>
      </ScrollView>

      {/* ---------- Notifications sheet ---------- */}
      <BottomSheet
        visible={showNotifications}
        title="Notifications"
        onClose={() => setShowNotifications(false)}
      >
        {notifications.map(renderNotification)}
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
