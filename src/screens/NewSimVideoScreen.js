/**
 * NewSimVideoScreen.js
 * ---------------------------------------------------------------
 * New simulation · Step 1 of 5 · Video
 * Choose the drone video and set the altitude and camera field of view.
 * Optionally add the GPS log (.SRT / .CSV) — it is ONLY used to measure
 * the accuracy afterwards, never for navigation.
 *
 * Opened from: Home "New simulation", the "Simulation" tab, or
 *              Maps → a map → "New simulation on this map".
 *
 *   X              → back to Home (asks to save a draft first)
 *   ...            → Simulation menu (save draft / discard)
 *   Add / Replace  → upload a video from this phone, or pick one that
 *                    is already on the Lab PC
 *   Play button    → plays the video (streamed from the Lab PC) in the
 *                    phone's video player
 *   GPS log card   → add one (upload / pick); X removes it ("Undo")
 *   Continue       → Step 2 · Map & route
 */
import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  Image,
  ScrollView,
  KeyboardAvoidingView,
  TouchableOpacity,
  Linking,
  Alert,
  BackHandler,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Play, MapPin, X, Film, Plus } from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';
import { useSimulation } from '../context/SimulationContext';
import { fonts } from '../styles/fonts';
import { RADIUS, SCREEN_PADDING } from '../styles/layout';
import StepHeader from '../components/StepHeader';
import SectionLabel from '../components/SectionLabel';
import TextField from '../components/TextField';
import AppButton from '../components/AppButton';
import BottomSheet from '../components/BottomSheet';
import SheetOption from '../components/SheetOption';
import ProgressBar from '../components/ProgressBar';
import SimulationMenuSheet from '../components/SimulationMenuSheet';
import Toast, { useToast } from '../components/Toast';
import * as aeronav from '../api/aeronav';
import { apiUrl } from '../api/client';
import { pickFile } from '../utils/filePicker';
import { formatBytes, formatClock } from '../utils/format';

/** "1920 × 1080 · 30 fps · 40 MB" */
function videoInfo(video) {
  const parts = [];
  if (video.width) {
    parts.push(video.width + ' × ' + video.height);
  }
  if (video.fps) {
    parts.push(Math.round(video.fps) + ' fps');
  }
  if (video.sizeBytes) {
    parts.push(formatBytes(video.sizeBytes));
  }
  return parts.join(' · ');
}

/** "DJI_0412.MP4" → "DJI_0412" (a first name for the simulation) */
function nameFromFile(fileName) {
  return (fileName || '').replace(/\.[^.]+$/, '').slice(0, 60);
}

export default function NewSimVideoScreen({ navigation }) {
  const { colors } = useTheme();
  const { draft, unsaved, updateDraft, checkStep1, saveDraft } =
    useSimulation();
  const { toast, showToast, hideToast } = useToast();

  const [showMenu, setShowMenu] = useState(false);
  // Which picker sheet is open: null | 'video' | 'gps'
  const [sheet, setSheet] = useState(null);
  // Files already on the Lab PC (shown in the sheets)
  const [videos, setVideos] = useState([]);
  const [gpsLogs, setGpsLogs] = useState([]);
  // A running upload: { kind: 'video'|'gps', name, progress 0–1 } or null
  const [upload, setUpload] = useState(null);
  const cancelUpload = useRef(null);

  /** Loads the videos and GPS logs that are on the workstation. */
  async function loadFiles() {
    try {
      const [videoList, gpsList] = await Promise.all([
        aeronav.listVideos(),
        aeronav.listGpsLogs(),
      ]);
      setVideos(videoList);
      setGpsLogs(gpsList);
    } catch (error) {
      showToast(error.message);
    }
  }

  useEffect(() => {
    loadFiles();
    // Load once when the screen opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Uses a video record (uploaded or chosen from the list). */
  function chooseVideo(video) {
    const changes = { video };
    if (!draft.name.trim()) {
      changes.name = nameFromFile(video.fileName);
    }
    updateDraft(changes);
  }

  /**
   * uploadFromPhone(kind)
   * kind 'video' or 'gps': choose a file, send it to the workstation
   * with a progress bar, then use it in this simulation.
   */
  async function uploadFromPhone(kind) {
    setSheet(null);
    let file;
    try {
      file = await pickFile(kind === 'video' ? 'video' : 'gpsLog');
    } catch (error) {
      showToast(error.message);
      return;
    }
    if (!file) {
      return; // cancelled
    }
    setUpload({ kind, name: file.name, progress: 0 });
    const onProgress = progress =>
      setUpload(current => (current ? { ...current, progress } : current));
    try {
      if (kind === 'video') {
        const video = await aeronav.uploadVideo(file, onProgress, cancelUpload);
        chooseVideo(video);
        showToast('Using ' + video.fileName + ' · ' + formatBytes(file.size));
      } else {
        const log = await aeronav.uploadGpsLog(file, onProgress, cancelUpload);
        updateDraft({ gpsLog: log });
        showToast('GPS log added · ' + log.points + ' points');
      }
      loadFiles();
    } catch (error) {
      showToast(error.message);
    } finally {
      setUpload(null);
    }
  }

  /** Plays the video from the Lab PC in the phone's own player. */
  async function playVideo() {
    const url = apiUrl(draft.video.url);
    try {
      await Linking.openURL(url);
    } catch (error) {
      showToast('No app on this phone can play ' + url);
    }
  }

  /**
   * removeGpsLog()
   * Removes the GPS log. The message has an "Undo" button that
   * puts it back.
   */
  function removeGpsLog() {
    const oldLog = draft.gpsLog;
    updateDraft({ gpsLog: null });
    showToast(
      'GPS log removed · results will not be validated against GPS',
      'Undo',
      () => {
        updateDraft({ gpsLog: oldLog });
        hideToast();
      },
    );
  }

  function goHome() {
    navigation.navigate('MainTabs', { screen: 'Home' });
  }

  /**
   * close()
   * X button: if there are unsaved inputs, offer to save a draft.
   */
  function close() {
    if (!unsaved || !draft.video) {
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

  // Android's back button works like the X button: with a chosen video
  // it asks before the inputs are lost (it used to leave silently).
  const closeRef = useRef(close);
  closeRef.current = close;
  const asksBeforeLeaving = unsaved && Boolean(draft.video);
  useEffect(() => {
    if (!asksBeforeLeaving) {
      return undefined;
    }
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        if (!navigation.isFocused()) {
          return false; // another screen is on top: normal back
        }
        closeRef.current();
        return true;
      },
    );
    return () => subscription.remove();
  }, [asksBeforeLeaving, navigation]);

  /** Continue → Step 2, after checking the inputs. */
  function goToRoute() {
    const problem = checkStep1();
    if (problem) {
      showToast(problem);
      return;
    }
    navigation.navigate('NewSimRoute');
  }

  const video = draft.video;
  const cardStyle = [
    styles.card,
    { backgroundColor: colors.card, borderColor: colors.border },
  ];

  return (
    <SafeAreaView
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <StepHeader
        step={1}
        stepTitle="Video"
        onClose={close}
        onMenu={() => setShowMenu(true)}
      />

      {/* The app is drawn edge to edge (Android 15), so the window does
          not shrink for the keyboard: this makes room, so the name,
          altitude and FOV fields stay above the keyboard. */}
      <KeyboardAvoidingView behavior="padding" style={styles.flex}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          {/* ---------- Video card ---------- */}
          <View style={cardStyle}>
            {video ? (
              <TouchableOpacity activeOpacity={0.9} onPress={playVideo}>
                {/* This box decides the size; the picture fills it */}
                <View style={styles.video}>
                  <Image
                    source={{ uri: apiUrl(video.poster) }}
                    style={styles.videoImage}
                  />
                  <View
                    style={[styles.playButton, { backgroundColor: colors.red }]}
                  >
                    <Play size={18} color="#FFFFFF" fill="#FFFFFF" />
                  </View>
                  <View
                    style={[
                      styles.duration,
                      { backgroundColor: colors.mapChip },
                    ]}
                  >
                    <Text style={styles.durationText}>
                      {formatClock(video.durationSeconds)}
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => setSheet('video')}
                style={[styles.video, styles.noVideo]}
              >
                <Film size={26} color={colors.textSecondary} />
                <Text style={[styles.noVideoTitle, { color: colors.text }]}>
                  Add the drone video
                </Text>
                <Text
                  style={[styles.fileInfo, { color: colors.textSecondary }]}
                >
                  Downward camera · MP4 or MOV
                </Text>
              </TouchableOpacity>
            )}

            {upload && upload.kind === 'video' ? (
              <View style={styles.uploadRow}>
                <View style={styles.rowBetween}>
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.fileInfo,
                      styles.flex,
                      { color: colors.text },
                    ]}
                  >
                    Uploading {upload.name}
                  </Text>
                  <Text style={[styles.fileInfo, { color: colors.text }]}>
                    {Math.round(upload.progress * 100)}%
                  </Text>
                </View>
                <ProgressBar value={upload.progress} color={colors.red} />
                <TouchableOpacity
                  onPress={() => cancelUpload.current && cancelUpload.current()}
                  style={styles.cancelUpload}
                >
                  <Text style={[styles.cancelText, { color: colors.failRed }]}>
                    Cancel upload
                  </Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View style={styles.fileRow}>
                <View style={styles.flex}>
                  <Text
                    numberOfLines={1}
                    style={[styles.fileName, { color: colors.text }]}
                  >
                    {video ? video.fileName : 'No video yet'}
                  </Text>
                  <Text
                    style={[styles.fileInfo, { color: colors.textSecondary }]}
                  >
                    {video
                      ? videoInfo(video)
                      : 'Upload one or use one on the Lab PC'}
                  </Text>
                </View>
                <AppButton
                  title={video ? 'Replace' : 'Add'}
                  variant="secondary"
                  small={true}
                  onPress={() => setSheet('video')}
                  style={{ backgroundColor: colors.background }}
                />
              </View>
            )}
          </View>

          {/* ---------- Simulation name ---------- */}
          <SectionLabel text="SIMULATION NAME" style={styles.gap} />
          <TextField
            value={draft.name}
            onChangeText={text => updateDraft({ name: text })}
            placeholder="e.g. F-7 Markaz to Blue Area"
          />

          {/* ---------- Altitude and camera FOV side by side ---------- */}
          <View style={styles.twoColumns}>
            <View style={styles.column}>
              <SectionLabel text="ALTITUDE" style={styles.gap} />
              <TextField
                value={draft.altitude}
                onChangeText={text => updateDraft({ altitude: text })}
                suffix="m"
                keyboardType="numeric"
              />
            </View>
            <View style={styles.columnSpacer} />
            <View style={styles.column}>
              <SectionLabel text="CAMERA FOV" style={styles.gap} />
              <TextField
                value={draft.fov}
                onChangeText={text => updateDraft({ fov: text })}
                suffix="°"
                keyboardType="numeric"
              />
            </View>
          </View>
          <Text style={[styles.hint, { color: colors.textSecondary }]}>
            Altitude 20 – 500 m above the ground · diagonal FOV 30 – 150°
          </Text>

          {/* ---------- GPS log (.SRT) card ---------- */}
          {upload && upload.kind === 'gps' ? (
            <View style={[cardStyle, styles.srtCard, styles.uploadingGps]}>
              <Text
                numberOfLines={1}
                style={[styles.fileInfo, { color: colors.text }]}
              >
                Uploading {upload.name} · {Math.round(upload.progress * 100)}%
              </Text>
              <ProgressBar value={upload.progress} color={colors.red} />
            </View>
          ) : draft.gpsLog ? (
            <View style={[cardStyle, styles.srtCard]}>
              <MapPin size={18} color={colors.blue} />
              <View style={styles.srtTexts}>
                <Text
                  numberOfLines={1}
                  style={[styles.fileName, { color: colors.text }]}
                >
                  {draft.gpsLog.fileName}
                </Text>
                <Text
                  style={[styles.fileInfo, { color: colors.textSecondary }]}
                >
                  GPS log · only used to grade accuracy
                </Text>
              </View>
              <TouchableOpacity
                onPress={removeGpsLog}
                hitSlop={10}
                accessibilityLabel="Remove GPS log"
              >
                <X size={16} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => setSheet('gps')}
              style={[styles.card, styles.srtCard, styles.addGps]}
            >
              <Plus size={18} color={colors.textSecondary} />
              <View style={styles.srtTexts}>
                <Text style={[styles.addGpsTitle, { color: colors.text }]}>
                  Add GPS log (optional)
                </Text>
                <Text
                  style={[styles.fileInfo, { color: colors.textSecondary }]}
                >
                  DJI .SRT or .CSV · only used to grade accuracy
                </Text>
              </View>
            </TouchableOpacity>
          )}
        </ScrollView>

        {/* ---------- Continue button fixed at the bottom ---------- */}
        <View style={[styles.footer, { borderTopColor: colors.divider }]}>
          <AppButton title="Continue" onPress={goToRoute} />
        </View>
      </KeyboardAvoidingView>

      {/* ---------- Choose a video ---------- */}
      <BottomSheet
        toast={toast}
        visible={sheet === 'video'}
        title="Drone video"
        onClose={() => setSheet(null)}
      >
        <SheetOption
          label="Upload a video from this phone"
          onPress={() => uploadFromPhone('video')}
        />
        <SectionLabel text="ON THE LAB PC" style={styles.sheetLabel} />
        <ScrollView style={styles.sheetList}>
          {videos.length === 0 ? (
            <Text style={[styles.fileInfo, { color: colors.textSecondary }]}>
              No videos on the Lab PC yet.
            </Text>
          ) : null}
          {videos.map(item => (
            <SheetOption
              key={item.id}
              label={
                item.fileName +
                ' · ' +
                formatClock(item.durationSeconds) +
                ' · ' +
                formatBytes(item.sizeBytes)
              }
              selected={video && video.id === item.id}
              onPress={() => {
                setSheet(null);
                chooseVideo(item);
              }}
            />
          ))}
        </ScrollView>
      </BottomSheet>

      {/* ---------- Choose a GPS log ---------- */}
      <BottomSheet
        toast={toast}
        visible={sheet === 'gps'}
        title="GPS log"
        onClose={() => setSheet(null)}
      >
        <SheetOption
          label="Upload a .SRT / .CSV from this phone"
          onPress={() => uploadFromPhone('gps')}
        />
        <SectionLabel text="ON THE LAB PC" style={styles.sheetLabel} />
        <ScrollView style={styles.sheetList}>
          {gpsLogs.length === 0 ? (
            <Text style={[styles.fileInfo, { color: colors.textSecondary }]}>
              No GPS logs on the Lab PC yet.
            </Text>
          ) : null}
          {gpsLogs.map(item => (
            <SheetOption
              key={item.id}
              label={item.fileName + ' · ' + item.points + ' points'}
              selected={draft.gpsLog && draft.gpsLog.id === item.id}
              onPress={() => {
                setSheet(null);
                updateDraft({ gpsLog: item });
              }}
            />
          ))}
        </ScrollView>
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
  screen: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  noVideo: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  noVideoTitle: {
    fontFamily: fonts.semiBold,
    fontSize: 15,
    marginTop: 10,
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
  uploadRow: {
    padding: 12,
  },
  cancelUpload: {
    alignSelf: 'flex-end',
    marginTop: 8,
  },
  cancelText: {
    fontFamily: fonts.semiBold,
    fontSize: 13,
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
  hint: {
    fontFamily: fonts.regular,
    fontSize: 12,
    marginTop: 6,
  },
  srtCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    marginTop: 12,
  },
  uploadingGps: {
    flexDirection: 'column',
    alignItems: 'stretch',
  },
  addGps: {
    borderStyle: 'dashed',
    borderColor: '#555555',
  },
  addGpsTitle: {
    fontFamily: fonts.semiBold,
    fontSize: 14,
  },
  srtTexts: {
    flex: 1,
    marginLeft: 14,
  },
  sheetLabel: {
    marginTop: 14,
  },
  sheetList: {
    maxHeight: 260,
  },
  footer: {
    borderTopWidth: 1,
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: 12,
    paddingBottom: 8,
  },
});
