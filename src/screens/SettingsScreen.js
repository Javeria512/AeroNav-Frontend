/**
 * SettingsScreen.js
 * ---------------------------------------------------------------
 * Navigation rules, position checks, appearance and notifications.
 * Opened from the sun icon on the Home screen.
 *
 *  - Number settings (Checkpoint radius, ...) open a sheet with
 *    "–" and "+" buttons, then Cancel / Save.
 *  - Matching mode and Coordinates open a sheet with options.
 *  - Appearance (Dark / Light / System) changes the theme of the
 *    WHOLE app through the ThemeContext.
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
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronLeft, Cpu, Minus, Plus } from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';
import { fonts } from '../styles/fonts';
import { RADIUS, SCREEN_PADDING } from '../styles/layout';
import ScreenHeader from '../components/ScreenHeader';
import SectionLabel from '../components/SectionLabel';
import SettingRow from '../components/SettingRow';
import StatusBadge from '../components/StatusBadge';
import SegmentedControl from '../components/SegmentedControl';
import BottomSheet from '../components/BottomSheet';
import SheetOption from '../components/SheetOption';
import AppButton from '../components/AppButton';
import Toast, { useToast } from '../components/Toast';

/**
 * The number settings. Each one knows:
 *   label  → name shown in the list
 *   step   → how much "–" / "+" changes it
 *   min    → smallest allowed value
 *   format → turns the number into text ("20 m", "±15°")
 */
const NUMBER_SETTINGS = {
  checkpointRadius: {
    label: 'Checkpoint radius',
    step: 5,
    min: 5,
    format: v => v + ' m',
  },
  destinationRadius: {
    label: 'Destination radius',
    step: 5,
    min: 5,
    format: v => v + ' m',
  },
  offRouteAfter: {
    label: 'Off route after',
    step: 5,
    min: 5,
    format: v => v + ' m · 3 s',
  },
  forwardTolerance: {
    label: 'Forward tolerance',
    step: 5,
    min: 5,
    format: v => '±' + v + '°',
  },
  cueHoldTime: {
    label: 'Cue hold time',
    step: 0.5,
    min: 0.5,
    format: v => v.toFixed(1) + ' s',
  },
  checkEvery: {
    label: 'Check position every',
    step: 1,
    min: 1,
    format: v => v + ' frames',
  },
  minMatchingPoints: {
    label: 'Minimum matching points',
    step: 5,
    min: 5,
    format: v => String(v),
  },
};

// The choice settings and their options
const CHOICE_SETTINGS = {
  matchingMode: { label: 'Matching mode', options: ['Accurate', 'Fast'] },
  coordinates: { label: 'Coordinates', options: ['Decimal', 'UTM 43N'] },
};

export default function SettingsScreen({ navigation }) {
  const { colors, appearance, setAppearance } = useTheme();
  const { toast, showToast } = useToast();

  // All setting values in one object (starting values from the design)
  const [values, setValues] = useState({
    checkpointRadius: 20,
    destinationRadius: 20,
    offRouteAfter: 30,
    forwardTolerance: 15,
    cueHoldTime: 1.0,
    checkEvery: 5,
    minMatchingPoints: 30,
    matchingMode: 'Accurate',
    coordinates: 'Decimal',
  });
  const [notifyFinished, setNotifyFinished] = useState(true);

  // Which setting is being edited in a sheet (null = no sheet open)
  const [editingKey, setEditingKey] = useState(null);
  // The value shown in the stepper while editing (not saved yet)
  const [draftValue, setDraftValue] = useState(0);

  /**
   * openNumberSheet(key)
   * Opens the "–  value  +" sheet for a number setting.
   */
  function openNumberSheet(key) {
    setDraftValue(values[key]);
    setEditingKey(key);
  }

  function changeDraft(direction) {
    const setting = NUMBER_SETTINGS[editingKey];
    const newValue = draftValue + direction * setting.step;
    if (newValue >= setting.min) {
      setDraftValue(newValue);
    }
  }

  /**
   * saveValue(key, value)
   * Stores the new value and closes the sheet.
   */
  function saveValue(key, value) {
    setValues({ ...values, [key]: value });
    setEditingKey(null);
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
   * Draws a card with one SettingRow for each key.
   */
  function renderNumberRows(keys) {
    return keys.map((key, index) => (
      <SettingRow
        key={key}
        label={NUMBER_SETTINGS[key].label}
        value={NUMBER_SETTINGS[key].format(values[key])}
        onPress={() => openNumberSheet(key)}
        isLast={index === keys.length - 1}
      />
    ));
  }

  const cardStyle = [
    styles.card,
    { backgroundColor: colors.card, borderColor: colors.border },
  ];

  const isNumberSheet = editingKey !== null && NUMBER_SETTINGS[editingKey];
  const isChoiceSheet = editingKey !== null && CHOICE_SETTINGS[editingKey];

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
        <View style={[cardStyle, styles.workstation]}>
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
            >
              Paired · processing runs here
            </Text>
          </View>
          <StatusBadge status="connected" label="Connected" />
        </View>

        {/* ---------- NAVIGATION RULES ---------- */}
        <SectionLabel text="NAVIGATION RULES" style={styles.sectionGap} />
        <View style={cardStyle}>
          {renderNumberRows([
            'checkpointRadius',
            'destinationRadius',
            'offRouteAfter',
            'forwardTolerance',
            'cueHoldTime',
          ])}
        </View>

        {/* ---------- LOCALIZATION ---------- */}
        <SectionLabel text="LOCALIZATION" style={styles.sectionGap} />
        <View style={cardStyle}>
          {renderNumberRows(['checkEvery', 'minMatchingPoints'])}
          <SettingRow
            label="Matching mode"
            value={values.matchingMode}
            onPress={() => setEditingKey('matchingMode')}
            isLast={true}
          />
        </View>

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
        <View style={[cardStyle, styles.smallGap]}>
          <SettingRow
            label="Coordinates"
            value={values.coordinates}
            onPress={() => setEditingKey('coordinates')}
            isLast={true}
          />
        </View>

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
              When a route is validated
            </Text>
          </View>
          <Switch
            value={notifyFinished}
            onValueChange={setNotifyFinished}
            trackColor={{ false: colors.progressTrack, true: colors.red }}
            thumbColor="#FFFFFF"
          />
        </View>
      </ScrollView>

      {/* ---------- Number sheet ( –  value  + ) ---------- */}
      <BottomSheet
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
          >
            <Plus size={16} color={colors.text} />
          </TouchableOpacity>
        </View>
        <View style={styles.sheetButtons}>
          <AppButton
            title="Cancel"
            variant="secondary"
            small={true}
            onPress={() => setEditingKey(null)}
          />
          <AppButton
            title="Save"
            small={true}
            onPress={() => saveValue(editingKey, draftValue)}
            style={styles.buttonGap}
          />
        </View>
      </BottomSheet>

      {/* ---------- Choice sheet (Matching mode / Coordinates) ---------- */}
      <BottomSheet
        visible={Boolean(isChoiceSheet)}
        title={isChoiceSheet ? CHOICE_SETTINGS[editingKey].label : ''}
        onClose={() => setEditingKey(null)}
      >
        {isChoiceSheet
          ? CHOICE_SETTINGS[editingKey].options.map(option => (
              <SheetOption
                key={option}
                label={option}
                selected={values[editingKey] === option}
                onPress={() => saveValue(editingKey, option)}
              />
            ))
          : null}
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
  sheetButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 18,
  },
  buttonGap: {
    marginLeft: 8,
  },
});
