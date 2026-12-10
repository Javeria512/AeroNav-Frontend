/**
 * SettingsScreen.js
 * ---------------------------------------------------------------
 * Workstation address, navigation rules, localization settings,
 * appearance and notifications. Opened from the sun icon on Home.
 *
 *  - WORKSTATION: tap the Lab PC card to change its address
 *    (for example http://10.0.2.2:8000 on the Android emulator or
 *    http://192.168.1.20:8000 on a phone in the same Wi-Fi).
 *  - Number settings (Checkpoint radius, ...) open a sheet with
 *    "–" and "+" buttons, then Cancel / Save.
 *  - Choice settings (Check position every, Matching mode,
 *    Coordinates) open a sheet with options.
 *  - These settings live on the workstation (GET / PUT /api/settings)
 *    and are used by every NEW run. "Reset to defaults" restores the
 *    factory values (GET /api/settings/defaults).
 *  - Appearance (Dark / Light / System) and the notification switch
 *    are stored on the phone.
 *
 * Back arrow → returns to the previous screen (Home).
 */
import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Switch,
  ActivityIndicator,
  Alert,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronLeft, Cpu, Minus, Plus } from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';
import { useData } from '../context/DataContext';
import * as aeronav from '../api/aeronav';
import { fonts } from '../styles/fonts';
import { RADIUS, SCREEN_PADDING } from '../styles/layout';
import ScreenHeader from '../components/ScreenHeader';
import SectionLabel from '../components/SectionLabel';
import SettingRow from '../components/SettingRow';
import StatusBadge from '../components/StatusBadge';
import SegmentedControl from '../components/SegmentedControl';
import BottomSheet from '../components/BottomSheet';
import SheetOption from '../components/SheetOption';
import TextField from '../components/TextField';
import AppButton from '../components/AppButton';
import Toast, { useToast } from '../components/Toast';

/**
 * The number settings. Each one knows:
 *   label     → name shown in the list
 *   step      → how much "–" / "+" changes it
 *   min / max → allowed values (the workstation checks the same ones)
 *   format    → turns the number into text ("20 m", "±15°")
 */
const NUMBER_SETTINGS = {
  checkpointRadius: {
    label: 'Checkpoint radius',
    step: 5,
    min: 1,
    max: 200,
    format: v => v + ' m',
  },
  destinationRadius: {
    label: 'Destination radius',
    step: 5,
    min: 1,
    max: 200,
    format: v => v + ' m',
  },
  offRouteDistance: {
    label: 'Off route after',
    step: 5,
    min: 1,
    max: 500,
    format: v => v + ' m',
  },
  offRouteTime: {
    label: 'Off route for at least',
    step: 1,
    min: 0,
    max: 60,
    format: v => v + ' s',
  },
  forwardTolerance: {
    label: 'Forward tolerance',
    step: 5,
    min: 1,
    max: 90,
    format: v => '±' + v + '°',
  },
  cueHoldTime: {
    label: 'Cue hold time',
    step: 0.5,
    min: 0,
    max: 10,
    format: v => Number(v).toFixed(1) + ' s',
  },
  minimumInliers: {
    label: 'Minimum matching points',
    step: 5,
    min: 4,
    max: 500,
    format: v => String(v),
  },
  searchRadius: {
    label: 'Search radius',
    step: 50,
    min: 10,
    max: 5000,
    format: v => v + ' m',
  },
  mapTilesCompared: {
    label: 'Map tiles compared',
    step: 1,
    min: 1,
    max: 50,
    format: v => String(v),
  },
  keypointsPerFrame: {
    label: 'Keypoints per frame',
    step: 256,
    min: 256,
    max: 8192,
    format: v => String(v),
  },
  framesPerSecond: {
    label: 'Frames analysed per second',
    step: 0.5,
    min: 0.5,
    max: 30,
    format: v => v + ' fps',
  },
};

// The choice settings and their options ({ value, label })
const CHOICE_SETTINGS = {
  mapFixEvery: {
    label: 'Check position every',
    options: [
      { value: 1, label: '1 frame' },
      { value: 5, label: '5 frames' },
      { value: 10, label: '10 frames' },
    ],
  },
  matcher: {
    label: 'Matching mode',
    options: [
      { value: 'SuperPoint', label: 'SuperPoint · accurate' },
      { value: 'SIFT', label: 'SIFT · classic' },
    ],
  },
  coordinates: {
    label: 'Coordinates',
    options: [
      { value: 'Decimal', label: 'Decimal' },
      { value: 'UTM 43N', label: 'UTM 43N' },
    ],
  },
};

/** The label of the chosen option ("5 frames"). */
function choiceLabel(key, value) {
  const option = CHOICE_SETTINGS[key].options.find(o => o.value === value);
  return option ? option.label : String(value);
}

/** Keeps a number between min and max and removes float noise (0.30000004). */
function cleanNumber(value, setting) {
  const limited = Math.min(Math.max(value, setting.min), setting.max);
  return Math.round(limited * 100) / 100;
}

export default function SettingsScreen({ navigation }) {
  const { colors, appearance, setAppearance } = useTheme();
  const {
    settings,
    saveSettings,
    connection,
    connectionError,
    address,
    changeAddress,
    health,
    notifyWhenDone,
    changeNotifyWhenDone,
  } = useData();
  const { toast, showToast } = useToast();

  // Which sheet is open: null | 'address' | a setting key
  const [editingKey, setEditingKey] = useState(null);
  // The value shown in the stepper while editing (not saved yet)
  const [draftValue, setDraftValue] = useState(0);
  const [addressText, setAddressText] = useState('');
  const [busy, setBusy] = useState(false);

  /**
   * openNumberSheet(key)
   * Opens the "–  value  +" sheet for a number setting.
   */
  function openNumberSheet(key) {
    setDraftValue(settings[key]);
    setEditingKey(key);
  }

  function changeDraft(direction) {
    const setting = NUMBER_SETTINGS[editingKey];
    setDraftValue(cleanNumber(draftValue + direction * setting.step, setting));
  }

  /**
   * saveValue(key, value)
   * Sends ALL settings with the new value to the workstation
   * (fields that are not sent would go back to their defaults).
   */
  async function saveValue(key, value) {
    setBusy(true);
    try {
      await saveSettings({ ...settings, [key]: value });
      setEditingKey(null);
      showToast('Saved · used by new runs');
    } catch (error) {
      // 422: the workstation says which field is wrong
      const errors =
        error.data && error.data.detail && error.data.detail.errors;
      showToast(errors && errors[key] ? errors[key] : error.message);
    } finally {
      setBusy(false);
    }
  }

  /** Asks, then restores the factory settings. */
  function confirmReset() {
    Alert.alert(
      'Reset to defaults?',
      'Navigation rules and localization settings go back to the factory values.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: async () => {
            try {
              const defaults = await aeronav.getDefaultSettings();
              await saveSettings(defaults);
              showToast('Settings reset to defaults');
            } catch (error) {
              showToast(error.message);
            }
          },
        },
      ],
    );
  }

  // ---------- Workstation address ----------

  function openAddressSheet() {
    setAddressText(address);
    setEditingKey('address');
  }

  /** Saves the new address and checks it at once. */
  async function saveAddress() {
    if (!addressText.trim()) {
      showToast('Enter the address of the Lab PC.');
      return;
    }
    setBusy(true);
    const ok = await changeAddress(addressText);
    setBusy(false);
    setEditingKey(null);
    showToast(
      ok ? 'Connected to the Lab PC' : 'Saved, but the Lab PC does not answer',
    );
  }

  /**
   * onAppearanceChange(mode)
   * Changes the app's theme. Every screen updates immediately.
   */
  function onAppearanceChange(mode) {
    setAppearance(mode);
    const names = { dark: 'Dark', light: 'Light', system: 'System' };
    showToast('Appearance: ' + names[mode]);
  }

  /**
   * renderNumberRows(keys)
   * One SettingRow for each key.
   */
  function renderNumberRows(keys, lastIsLast = true) {
    return keys.map((key, index) => (
      <SettingRow
        key={key}
        label={NUMBER_SETTINGS[key].label}
        value={NUMBER_SETTINGS[key].format(settings[key])}
        onPress={() => openNumberSheet(key)}
        isLast={lastIsLast && index === keys.length - 1}
      />
    ));
  }

  function renderChoiceRow(key, isLast) {
    return (
      <SettingRow
        key={key}
        label={CHOICE_SETTINGS[key].label}
        value={choiceLabel(key, settings[key])}
        onPress={() => setEditingKey(key)}
        isLast={isLast}
      />
    );
  }

  const cardStyle = [
    styles.card,
    { backgroundColor: colors.card, borderColor: colors.border },
  ];

  const isNumberSheet = editingKey !== null && NUMBER_SETTINGS[editingKey];
  const isChoiceSheet = editingKey !== null && CHOICE_SETTINGS[editingKey];

  // Workstation status badge and the grey line under "Lab PC"
  let badge = { status: 'progress', label: 'Connecting' };
  let workstationSub = address;
  if (connection === 'online') {
    badge = { status: 'connected', label: 'Connected' };
    if (health) {
      workstationSub =
        address +
        ' · ' +
        String(health.device || 'cpu').toUpperCase() +
        ' · v' +
        health.version;
    }
  } else if (connection === 'offline') {
    badge = { status: 'failed', label: 'Offline' };
    const problem = connectionError || 'not reachable';
    // "Cannot reach ..." already names the address: don't repeat it
    workstationSub = problem.includes(address)
      ? problem
      : address + ' · ' + problem;
  }

  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <ScreenHeader
        title="Settings"
        LeftIcon={ChevronLeft}
        onLeftPress={() => navigation.goBack()}
      />

      <ScrollView contentContainerStyle={styles.content}>
        {/* ---------- WORKSTATION ---------- */}
        <SectionLabel text="WORKSTATION" />
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={openAddressSheet}
          style={[cardStyle, styles.workstation]}
          accessibilityLabel="Change the Lab PC address"
        >
          <View
            style={[
              styles.cpuBox,
              {
                borderColor: colors.border,
                backgroundColor: colors.background,
              },
            ]}
          >
            <Cpu size={16} color={colors.text} />
          </View>
          <View style={styles.flex}>
            <Text style={[styles.workstationName, { color: colors.text }]}>
              Lab PC
            </Text>
            <Text
              style={[styles.workstationSub, { color: colors.textSecondary }]}
              numberOfLines={2}
            >
              {workstationSub}
            </Text>
          </View>
          <StatusBadge status={badge.status} label={badge.label} />
        </TouchableOpacity>

        {settings ? (
          <>
            {/* ---------- NAVIGATION RULES ---------- */}
            <SectionLabel text="NAVIGATION RULES" style={styles.sectionGap} />
            <View style={cardStyle}>
              {renderNumberRows([
                'checkpointRadius',
                'destinationRadius',
                'offRouteDistance',
                'offRouteTime',
                'forwardTolerance',
                'cueHoldTime',
              ])}
            </View>

            {/* ---------- LOCALIZATION ---------- */}
            <SectionLabel text="LOCALIZATION" style={styles.sectionGap} />
            <View style={cardStyle}>
              {renderChoiceRow('mapFixEvery', false)}
              {renderNumberRows(
                [
                  'minimumInliers',
                  'framesPerSecond',
                  'searchRadius',
                  'mapTilesCompared',
                  'keypointsPerFrame',
                ],
                false,
              )}
              {renderChoiceRow('matcher', true)}
            </View>
            <TouchableOpacity onPress={confirmReset} hitSlop={8}>
              <Text style={[styles.reset, { color: colors.red }]}>
                Reset to defaults
              </Text>
            </TouchableOpacity>
          </>
        ) : (
          <View style={[cardStyle, styles.waiting]}>
            {connection === 'offline' ? (
              <Text style={[styles.workstationSub, { color: colors.text }]}>
                Settings are stored on the Lab PC. Connect to it to change them.
              </Text>
            ) : (
              <ActivityIndicator color={colors.red} />
            )}
          </View>
        )}

        {/* ---------- APPEARANCE ---------- */}
        <SectionLabel text="APPEARANCE" style={styles.sectionGap} />
        <SegmentedControl
          options={[
            { key: 'dark', label: 'Dark' },
            { key: 'light', label: 'Light' },
            { key: 'system', label: 'System' },
          ]}
          selected={appearance}
          onChange={onAppearanceChange}
        />
        {settings ? (
          <View style={[cardStyle, styles.smallGap]}>
            {renderChoiceRow('coordinates', true)}
          </View>
        ) : null}

        {/* ---------- NOTIFICATIONS ---------- */}
        <SectionLabel text="NOTIFICATIONS" style={styles.sectionGap} />
        <View style={[cardStyle, styles.switchRow]}>
          <View style={styles.flex}>
            <Text style={[styles.workstationName, { color: colors.text }]}>
              Processing finished
            </Text>
            <Text
              style={[styles.workstationSub, { color: colors.textSecondary }]}
            >
              Show a message when a run or a map is ready
            </Text>
          </View>
          <Switch
            value={notifyWhenDone}
            onValueChange={changeNotifyWhenDone}
            trackColor={{ false: colors.progressTrack, true: colors.red }}
            thumbColor="#FFFFFF"
          />
        </View>
      </ScrollView>

      {/* ---------- Number sheet ( –  value  + ) ---------- */}
      <BottomSheet
        toast={toast}
        visible={Boolean(isNumberSheet)}
        title={isNumberSheet ? NUMBER_SETTINGS[editingKey].label : ''}
        onClose={() => setEditingKey(null)}
      >
        <View style={styles.stepper}>
          <TouchableOpacity
            onPress={() => changeDraft(-1)}
            style={[
              styles.stepButton,
              { borderColor: colors.border, backgroundColor: colors.card },
            ]}
            accessibilityLabel="Less"
          >
            <Minus size={16} color={colors.text} />
          </TouchableOpacity>
          <Text style={[styles.stepValue, { color: colors.text }]}>
            {isNumberSheet
              ? NUMBER_SETTINGS[editingKey].format(draftValue)
              : ''}
          </Text>
          <TouchableOpacity
            onPress={() => changeDraft(1)}
            style={[
              styles.stepButton,
              { borderColor: colors.border, backgroundColor: colors.card },
            ]}
            accessibilityLabel="More"
          >
            <Plus size={16} color={colors.text} />
          </TouchableOpacity>
        </View>
        {isNumberSheet ? (
          <Text style={[styles.range, { color: colors.textSecondary }]}>
            Allowed:{' '}
            {NUMBER_SETTINGS[editingKey].format(
              NUMBER_SETTINGS[editingKey].min,
            )}{' '}
            –{' '}
            {NUMBER_SETTINGS[editingKey].format(
              NUMBER_SETTINGS[editingKey].max,
            )}
          </Text>
        ) : null}
        <View style={styles.sheetButtons}>
          <AppButton
            title="Cancel"
            variant="secondary"
            small={true}
            onPress={() => setEditingKey(null)}
          />
          <AppButton
            title={busy ? 'Saving…' : 'Save'}
            small={true}
            onPress={() => saveValue(editingKey, draftValue)}
            style={styles.buttonGap}
          />
        </View>
      </BottomSheet>

      {/* ---------- Choice sheet ---------- */}
      <BottomSheet
        toast={toast}
        visible={Boolean(isChoiceSheet)}
        title={isChoiceSheet ? CHOICE_SETTINGS[editingKey].label : ''}
        onClose={() => setEditingKey(null)}
      >
        {isChoiceSheet && settings
          ? CHOICE_SETTINGS[editingKey].options.map(option => (
              <SheetOption
                key={String(option.value)}
                label={option.label}
                selected={settings[editingKey] === option.value}
                onPress={() => saveValue(editingKey, option.value)}
              />
            ))
          : null}
      </BottomSheet>

      {/* ---------- Workstation address sheet ---------- */}
      <BottomSheet
        toast={toast}
        visible={editingKey === 'address'}
        title="Lab PC address"
        onClose={() => setEditingKey(null)}
      >
        <TextField
          value={addressText}
          onChangeText={setAddressText}
          placeholder="http://192.168.1.20:8000"
          keyboardType="url"
          highlighted={true}
          autoFocus={true}
        />
        <Text style={[styles.range, { color: colors.textSecondary }]}>
          Android emulator: http://10.0.2.2:8000{'\n'}
          Phone: the Lab PC's Wi-Fi address, port 8000. Start the backend with
          “.\run.ps1 -BindHost 0.0.0.0” so the phone can reach it.
        </Text>
        <View style={styles.sheetButtons}>
          <AppButton
            title="Cancel"
            variant="secondary"
            small={true}
            onPress={() => setEditingKey(null)}
          />
          <AppButton
            title={busy ? 'Connecting…' : 'Connect'}
            small={true}
            onPress={saveAddress}
            style={styles.buttonGap}
          />
        </View>
      </BottomSheet>

      <Toast toast={toast} bottom={60} />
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
    paddingTop: 4,
    paddingBottom: 40,
  },
  card: {
    borderWidth: 1,
    borderRadius: RADIUS,
    overflow: 'hidden',
  },
  workstation: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
  },
  cpuBox: {
    width: 34,
    height: 34,
    borderRadius: 7,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  workstationName: {
    fontFamily: fonts.semiBold,
    fontSize: 15.5,
  },
  workstationSub: {
    fontFamily: fonts.regular,
    fontSize: 12.5,
    marginTop: 1,
  },
  sectionGap: {
    marginTop: 22,
  },
  smallGap: {
    marginTop: 14,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
  stepButton: {
    width: 46,
    height: 46,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepValue: {
    fontFamily: fonts.condensedBold,
    fontSize: 30,
    minWidth: 150,
    textAlign: 'center',
  },
  reset: {
    fontFamily: fonts.medium,
    fontSize: 13.5,
    textAlign: 'right',
    marginTop: 10,
  },
  waiting: {
    padding: 16,
    alignItems: 'center',
    marginTop: 22,
  },
  range: {
    fontFamily: fonts.regular,
    fontSize: 12.5,
    lineHeight: 18,
    textAlign: 'center',
    marginTop: 8,
  },
  sheetButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 18,
  },
  buttonGap: {
    marginLeft: 8,
  },
});
