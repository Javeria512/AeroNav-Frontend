/**
 * NewSimVideoScreen.js
 * ---------------------------------------------------------------
 * New simulation · Step 1 of 5 · Video
 * Choose the drone video and set altitude and camera field of view.
 *
 * Opened from: Home "New simulation", the "Simulation" tab, or
 *              Maps → a map → "New simulation on this map".
 *
 *   X           → back to Home
 *   ...         → Simulation menu (save draft / discard)
 *   Play button → plays / pauses the preview
 *   Replace     → uses another video file
 *   X on .SRT   → removes the GPS log (with an "Undo" message)
 *   Continue    → Step 2 · Map & route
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
import { Play, MapPin, X } from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';
import { fonts } from '../styles/fonts';
import { RADIUS, SCREEN_PADDING } from '../styles/layout';
import images from '../assets/images';
import StepHeader from '../components/StepHeader';
import SectionLabel from '../components/SectionLabel';
import TextField from '../components/TextField';
import AppButton from '../components/AppButton';
import SimulationMenuSheet from '../components/SimulationMenuSheet';
import Toast, { useToast } from '../components/Toast';

export default function NewSimVideoScreen({ navigation }) {
  const { colors } = useTheme();
  const { toast, showToast, hideToast } = useToast();

  const [videoName, setVideoName] = useState('DJI_0412.MP4');
  const [isPlaying, setIsPlaying] = useState(false);
  const [simName, setSimName] = useState('F-7 Markaz to Blue Area');
  const [altitude, setAltitude] = useState('120');
  const [fov, setFov] = useState('84');
  const [hasGpsLog, setHasGpsLog] = useState(true);
  const [showMenu, setShowMenu] = useState(false);

  /**
   * replaceVideo()
   * Switches to the other sample video and shows a message.
   */
  function replaceVideo() {
    const newName =
      videoName === 'DJI_0412.MP4' ? 'DJI_0518.MP4' : 'DJI_0412.MP4';
    setVideoName(newName);
    showToast('Using ' + newName + ' · 2 KB');
  }

  /**
   * removeGpsLog()
   * Hides the .SRT card. The message has an "Undo" button that
   * puts it back.
   */
  function removeGpsLog() {
    setHasGpsLog(false);
    showToast(
      'GPS log removed · results will not be validated against GPS',
      'Undo',
      () => {
        setHasGpsLog(true);
        hideToast();
      },
    );
  }

  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <StepHeader
        step={1}
        stepTitle="Video"
        onClose={() => navigation.navigate('MainTabs', { screen: 'Home' })}
        onMenu={() => setShowMenu(true)}
      />

      <ScrollView contentContainerStyle={styles.content}>
        {/* ---------- Video preview card ---------- */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={() => setIsPlaying(!isPlaying)}
          >
            {/* This box decides the size; the picture fills it */}
            <View style={styles.video}>
              <Image source={images.droneFrame} style={styles.videoImage} />
              {!isPlaying ? (
                <View
                  style={[styles.playButton, { backgroundColor: colors.red }]}
                >
                  <Play size={18} color="#FFFFFF" fill="#FFFFFF" />
                </View>
              ) : null}
              <View
                style={[styles.duration, { backgroundColor: colors.mapChip }]}
              >
                <Text style={styles.durationText}>08:42</Text>
              </View>
            </View>
          </TouchableOpacity>

          <View style={styles.fileRow}>
            <View style={styles.flex}>
              <Text style={[styles.fileName, { color: colors.text }]}>
                {videoName}
              </Text>
              <Text style={[styles.fileInfo, { color: colors.textSecondary }]}>
                3840 × 2160 · 30 fps · 1.8 GB
              </Text>
            </View>
            <AppButton
              title="Replace"
              variant="secondary"
              small={true}
              onPress={replaceVideo}
              style={{ backgroundColor: colors.background }}
            />
          </View>
        </View>

        {/* ---------- Simulation name ---------- */}
        <SectionLabel text="SIMULATION NAME" style={styles.gap} />
        <TextField value={simName} onChangeText={setSimName} />

        {/* ---------- Altitude and camera FOV side by side ---------- */}
        <View style={styles.twoColumns}>
          <View style={styles.column}>
            <SectionLabel text="ALTITUDE" style={styles.gap} />
            <TextField
              value={altitude}
              onChangeText={setAltitude}
              suffix="m"
              keyboardType="numeric"
            />
          </View>
          <View style={styles.columnSpacer} />
          <View style={styles.column}>
            <SectionLabel text="CAMERA FOV" style={styles.gap} />
            <TextField
              value={fov}
              onChangeText={setFov}
              suffix="°"
              keyboardType="numeric"
            />
          </View>
        </View>

        {/* ---------- GPS log (.SRT) card ---------- */}
        {hasGpsLog ? (
          <View
            style={[
              styles.card,
              styles.srtCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <MapPin size={18} color={colors.blue} />
            <View style={styles.srtTexts}>
              <Text style={[styles.fileName, { color: colors.text }]}>
                DJI_0412.SRT
              </Text>
              <Text style={[styles.fileInfo, { color: colors.textSecondary }]}>
                GPS log · only used to grade accuracy
              </Text>
            </View>
            <TouchableOpacity onPress={removeGpsLog} hitSlop={10}>
              <X size={16} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>
        ) : null}
      </ScrollView>

      {/* ---------- Continue button fixed at the bottom ---------- */}
      <View style={[styles.footer, { borderTopColor: colors.divider }]}>
        <AppButton
          title="Continue"
          onPress={() => navigation.navigate('NewSimRoute')}
        />
      </View>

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
  card: {
    borderWidth: 1,
    borderRadius: RADIUS,
    overflow: 'hidden',
  },
  video: {
    width: '100%',
    aspectRatio: 1.82, // width is 1.82 × the height, like the design
  },
  videoImage: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
    resizeMode: 'cover',
  },
  playButton: {
    // Placed exactly in the middle of the video:
    // 50% from the top/left, then moved back by half its own size (25)
    position: 'absolute',
    top: '50%',
    left: '50%',
    marginTop: -25,
    marginLeft: -25,
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 3, // the play triangle looks centered this way
  },
  duration: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  durationText: {
    color: '#FFFFFF',
    fontFamily: fonts.mono,
    fontSize: 12,
  },
  fileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
  },
  fileName: {
    fontFamily: fonts.mono,
    fontSize: 14,
  },
  fileInfo: {
    fontFamily: fonts.regular,
    fontSize: 12.5,
    marginTop: 2,
  },
  gap: {
    marginTop: 18,
  },
  twoColumns: {
    flexDirection: 'row',
  },
  column: {
    flex: 1,
  },
  columnSpacer: {
    width: 12,
  },
  srtCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    marginTop: 12,
  },
  srtTexts: {
    flex: 1,
    marginLeft: 14,
  },
  footer: {
    borderTopWidth: 1,
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: 12,
    paddingBottom: 8,
  },
});
