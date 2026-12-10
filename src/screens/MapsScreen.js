/**
 * MapsScreen.js
 * ---------------------------------------------------------------
 * Tab "Maps": the offline satellite maps on the workstation, with
 * their status (Ready / Preparing / Failed). Search by name and
 * filter by status. The list updates by itself while a map is being
 * prepared (DataContext asks the workstation every 2 seconds).
 *
 * Where you can go from here:
 *   "+" button               → "Add a map" sheet
 *       Upload a GeoTIFF     → file chooser → name → upload with progress
 *       Select an area...    → Select area screen
 *   Tap a READY map          → actions sheet:
 *       New simulation on this map → New simulation · Video
 *       Download a new area        → Select area screen
 *       Rename                     → "Rename map" sheet
 *       Delete                     → confirmation, then delete
 *   Tap a PREPARING map      → live stage and progress
 *   Tap a FAILED map         → the reason, Retry / Upload again / Delete
 */
import React, { useRef, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Alert,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Plus, ChevronRight, Upload } from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';
import { useData } from '../context/DataContext';
import { useSimulation } from '../context/SimulationContext';
import { fonts } from '../styles/fonts';
import { RADIUS, SCREEN_PADDING, scale } from '../styles/layout';
import SearchBar from '../components/SearchBar';
import SegmentedControl from '../components/SegmentedControl';
import StatusBadge from '../components/StatusBadge';
import BottomSheet from '../components/BottomSheet';
import SheetOption from '../components/SheetOption';
import AppButton from '../components/AppButton';
import TextField from '../components/TextField';
import MapThumb from '../components/MapThumb';
import ProgressBar from '../components/ProgressBar';
import Toast, { useToast } from '../components/Toast';
import * as aeronav from '../api/aeronav';
import { pickFile } from '../utils/filePicker';
import { formatBytes } from '../utils/format';
import { MAP_STATUS_LABELS, mapDetails } from '../utils/status';

export default function MapsScreen({ navigation }) {
  const { colors } = useTheme();
  const { maps, connection, refresh, findMap } = useData();
  const { startNew } = useSimulation();
  const { toast, showToast } = useToast();

  const [searchText, setSearchText] = useState('');
  const [filter, setFilter] = useState('all');
  const [refreshing, setRefreshing] = useState(false);

  // Which sheet is open: null | 'add' | 'actions' | 'info' | 'rename' | 'upload'
  const [openSheet, setOpenSheet] = useState(null);
  // Id of the map the user tapped (we read the newest record by id,
  // so the info sheet shows live progress)
  const [selectedId, setSelectedId] = useState(null);
  const selectedMap = selectedId ? findMap(selectedId) : null;
  // Text inside the Rename box
  const [newName, setNewName] = useState('');
  const [busy, setBusy] = useState(false); // a request is running

  // GeoTIFF upload: chosen file, name, progress (0 – 1) or null
  const [uploadFileInfo, setUploadFileInfo] = useState(null);
  const [uploadName, setUploadName] = useState('');
  const [uploadProgress, setUploadProgress] = useState(null);
  const [uploadTargetId, setUploadTargetId] = useState(null); // "upload again"
  const cancelUpload = useRef(null);

  /**
   * countByStatus(status)
   * How many maps have this status (used for "Ready 4" etc.)
   */
  function countByStatus(status) {
    return maps.filter(m => m.status === status).length;
  }

  const filterOptions = [
    { key: 'all', label: 'All ' + maps.length },
    { key: 'ready', label: 'Ready ' + countByStatus('ready') },
    { key: 'preparing', label: 'Preparing ' + countByStatus('preparing') },
    { key: 'failed', label: 'Failed ' + countByStatus('failed') },
  ];

  // Apply the status filter and the search text
  const visibleMaps = maps.filter(m => {
    const matchesFilter = filter === 'all' || m.status === filter;
    const matchesSearch = m.name
      .toLowerCase()
      .includes(searchText.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  async function onPullToRefresh() {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  }

  /**
   * onMapPress(map)
   * Ready maps show the actions sheet, the others show an info sheet.
   */
  function onMapPress(map) {
    setSelectedId(map.id);
    setOpenSheet(map.status === 'ready' ? 'actions' : 'info');
  }

  function closeSheet() {
    setOpenSheet(null);
  }

  // ---------- Actions on a ready map ----------

  function newSimulationOnMap() {
    setOpenSheet(null);
    startNew(selectedMap.id);
    navigation.navigate('NewSimVideo');
  }

  function downloadNewArea() {
    setOpenSheet(null);
    navigation.navigate('SelectArea');
  }

  function startRename() {
    setNewName(selectedMap.name);
    setOpenSheet('rename');
  }

  /**
   * saveRename()
   * Sends the new name to the workstation (PATCH /api/maps/{id}).
   */
  async function saveRename() {
    setBusy(true);
    try {
      await aeronav.renameMap(selectedMap.id, newName);
      await refresh();
      setOpenSheet(null);
      showToast('Map renamed');
    } catch (error) {
      showToast(error.message);
    } finally {
      setBusy(false);
    }
  }

  /**
   * confirmDelete()
   * Asks first, then deletes the map and all its files on the Lab PC.
   */
  function confirmDelete() {
    const map = selectedMap;
    setOpenSheet(null);
    const used =
      map.usedBy > 0
        ? ' It is used by ' +
          map.usedBy +
          (map.usedBy === 1 ? ' simulation' : ' simulations') +
          ', which can then not run again.'
        : '';
    Alert.alert(
      'Delete “' + map.name + '”?',
      'The map, its tiles and its search index are removed from the Lab PC.' +
        used,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await aeronav.deleteMap(map.id);
              await refresh();
              showToast('Map deleted');
            } catch (error) {
              showToast(error.message);
            }
          },
        },
      ],
    );
  }

  // ---------- Failed maps ----------

  /** Prepares a failed map again (POST /api/maps/{id}/retry). */
  async function retry() {
    setBusy(true);
    try {
      await aeronav.retryMap(selectedMap.id);
      await refresh();
      setOpenSheet(null);
      showToast('Preparing the map again');
    } catch (error) {
      showToast(error.message);
    } finally {
      setBusy(false);
    }
  }

  // ---------- GeoTIFF upload ----------

  /**
   * chooseGeoTiff(targetId)
   * Opens the file chooser. targetId = null for a new map, or the id
   * of a failed map to upload its file again.
   */
  async function chooseGeoTiff(targetId) {
    setOpenSheet(null);
    try {
      const file = await pickFile('geotiff');
      if (!file) {
        return; // cancelled
      }
      setUploadFileInfo(file);
      setUploadTargetId(targetId);
      setUploadName(file.name.replace(/\.(tif|tiff)$/i, ''));
      setUploadProgress(null);
      setOpenSheet('upload');
    } catch (error) {
      showToast(error.message);
    }
  }

  /** Sends the GeoTIFF to the workstation with a progress bar. */
  async function startUpload() {
    setUploadProgress(0);
    try {
      if (uploadTargetId) {
        await aeronav.uploadMapAgain(
          uploadTargetId,
          uploadFileInfo,
          setUploadProgress,
          cancelUpload,
        );
      } else {
        await aeronav.uploadMap(
          uploadFileInfo,
          uploadName,
          setUploadProgress,
          cancelUpload,
        );
      }
      await refresh();
      setOpenSheet(null);
      showToast('Uploaded · the Lab PC is preparing the map');
    } catch (error) {
      setUploadProgress(null);
      showToast(error.message);
    }
  }

  function closeUploadSheet() {
    if (uploadProgress !== null && cancelUpload.current) {
      cancelUpload.current(); // stop a running upload
    }
    setOpenSheet(null);
  }

  // ---------- Text of the info sheet ----------
  let infoText = '';
  if (selectedMap && selectedMap.status === 'preparing') {
    infoText =
      'The Lab PC is preparing this map: ' +
      mapDetails(selectedMap) +
      '. It can be used in a simulation when it is ready.';
  } else if (selectedMap && selectedMap.status === 'failed') {
    infoText = selectedMap.note || 'The preparation of this map failed.';
  }
  const isUploadedMap =
    selectedMap && selectedMap.request && selectedMap.request.kind === 'upload';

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
        {/* "+" button in the top-right corner */}
        <View style={styles.topRow}>
          <TouchableOpacity
            onPress={() => setOpenSheet('add')}
            hitSlop={10}
            accessibilityLabel="Add a map"
          >
            <Plus size={22} color={colors.text} />
          </TouchableOpacity>
        </View>

        <Text style={[styles.pageTitle, { color: colors.text }]}>MAPS</Text>

        <SearchBar
          value={searchText}
          onChangeText={setSearchText}
          placeholder="Search maps"
        />

        <View style={styles.filters}>
          <SegmentedControl
            options={filterOptions}
            selected={filter}
            onChange={setFilter}
          />
        </View>

        {/* ---------- Map cards ---------- */}
        {visibleMaps.map(map => (
          <TouchableOpacity
            key={map.id}
            activeOpacity={0.85}
            onPress={() => onMapPress(map)}
            style={[
              styles.mapCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <MapThumb map={map} style={styles.mapImage} />
            {/* Status badge on top of the picture */}
            <View
              style={[styles.badgeHolder, { backgroundColor: colors.mapChip }]}
            >
              <StatusBadge
                status={map.status}
                label={MAP_STATUS_LABELS[map.status] || map.status}
              />
            </View>
            {map.status === 'preparing' ? (
              <ProgressBar value={(map.progress || 0) / 100} />
            ) : null}

            <View style={styles.mapInfo}>
              <View style={styles.flex}>
                <Text style={[styles.mapName, { color: colors.text }]}>
                  {map.name}
                </Text>
                <Text
                  numberOfLines={2}
                  style={[styles.mapDetails, { color: colors.textSecondary }]}
                >
                  {mapDetails(map)}
                </Text>
              </View>
              <ChevronRight size={16} color={colors.textSecondary} />
            </View>
          </TouchableOpacity>
        ))}

        {visibleMaps.length === 0 ? (
          <Text style={[styles.empty, { color: colors.textSecondary }]}>
            {connection === 'offline'
              ? 'The Lab PC cannot be reached right now.'
              : maps.length === 0
              ? 'No maps yet. Tap “+” to add one.'
              : 'No maps found'}
          </Text>
        ) : null}
      </ScrollView>

      {/* ---------- "Add a map" sheet ---------- */}
      <BottomSheet
        toast={toast}
        visible={openSheet === 'add'}
        title="Add a map"
        onClose={closeSheet}
      >
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={() => chooseGeoTiff(null)}
          style={[styles.dropZone, { borderColor: colors.border }]}
        >
          <Upload size={20} color={colors.text} />
          <Text style={[styles.dropTitle, { color: colors.text }]}>
            Upload a GeoTIFF
          </Text>
          <Text style={[styles.dropSub, { color: colors.textSecondary }]}>
            Tap to choose a file · .tif .tiff up to 4 GB
          </Text>
        </TouchableOpacity>

        <View style={styles.orRow}>
          <View style={[styles.orLine, { backgroundColor: colors.border }]} />
          <Text style={[styles.orText, { color: colors.textSecondary }]}>
            or
          </Text>
          <View style={[styles.orLine, { backgroundColor: colors.border }]} />
        </View>

        <AppButton
          title="Select an area on the map instead"
          variant="secondary"
          small={true}
          onPress={downloadNewArea}
        />
        <View style={styles.sheetButtons}>
          <AppButton
            title="Cancel"
            variant="secondary"
            small={true}
            onPress={closeSheet}
          />
        </View>
      </BottomSheet>

      {/* ---------- Upload sheet (name + progress) ---------- */}
      <BottomSheet
        toast={toast}
        visible={openSheet === 'upload'}
        title={uploadTargetId ? 'Upload the GeoTIFF again' : 'Upload a GeoTIFF'}
        onClose={closeUploadSheet}
      >
        {uploadFileInfo ? (
          <Text style={[styles.fileLine, { color: colors.textSecondary }]}>
            {uploadFileInfo.name} · {formatBytes(uploadFileInfo.size)}
          </Text>
        ) : null}
        {!uploadTargetId ? (
          <>
            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
              Map name
            </Text>
            <TextField value={uploadName} onChangeText={setUploadName} />
          </>
        ) : null}
        {uploadProgress !== null ? (
          <View style={styles.uploadProgress}>
            <View style={styles.rowBetween}>
              <Text style={[styles.monoText, { color: colors.textSecondary }]}>
                Uploading to the Lab PC
              </Text>
              <Text style={[styles.monoText, { color: colors.textSecondary }]}>
                {Math.round(uploadProgress * 100)}%
              </Text>
            </View>
            <ProgressBar value={uploadProgress} color={colors.red} />
          </View>
        ) : null}
        <View style={styles.sheetButtons}>
          <AppButton
            title="Cancel"
            variant="secondary"
            small={true}
            onPress={closeUploadSheet}
          />
          {uploadProgress === null ? (
            <AppButton
              title="Upload"
              small={true}
              onPress={startUpload}
              style={styles.buttonGap}
            />
          ) : null}
        </View>
      </BottomSheet>

      {/* ---------- Actions sheet (ready maps) ---------- */}
      <BottomSheet
        toast={toast}
        visible={openSheet === 'actions'}
        title={selectedMap ? selectedMap.name : ''}
        onClose={closeSheet}
      >
        {selectedMap ? (
          <Text style={[styles.sheetSub, { color: colors.textSecondary }]}>
            {mapDetails(selectedMap)}
          </Text>
        ) : null}
        <SheetOption
          label="New simulation on this map"
          onPress={newSimulationOnMap}
        />
        <SheetOption label="Download a new area" onPress={downloadNewArea} />
        <SheetOption label="Rename" onPress={startRename} />
        <SheetOption label="Delete" danger={true} onPress={confirmDelete} />
      </BottomSheet>

      {/* ---------- Info sheet (preparing / failed maps) ---------- */}
      <BottomSheet
        toast={toast}
        visible={openSheet === 'info'}
        title={selectedMap ? selectedMap.name : ''}
        onClose={closeSheet}
      >
        <Text style={[styles.infoText, { color: colors.textSecondary }]}>
          {infoText}
        </Text>
        {selectedMap && selectedMap.status === 'preparing' ? (
          <ProgressBar value={(selectedMap.progress || 0) / 100} />
        ) : null}
        {selectedMap && selectedMap.status === 'failed' ? (
          <View style={styles.failedOptions}>
            <SheetOption label="Try again" onPress={retry} />
            {isUploadedMap ? (
              <SheetOption
                label="Upload the GeoTIFF again"
                onPress={() => chooseGeoTiff(selectedMap.id)}
              />
            ) : null}
            <SheetOption label="Delete" danger={true} onPress={confirmDelete} />
          </View>
        ) : null}
        <View style={styles.sheetButtons}>
          {selectedMap && selectedMap.status === 'preparing' ? (
            <AppButton
              title="Delete"
              variant="secondary"
              small={true}
              onPress={confirmDelete}
              style={styles.buttonRightGap}
            />
          ) : null}
          <AppButton title="OK" small={true} onPress={closeSheet} />
        </View>
      </BottomSheet>

      {/* ---------- Rename sheet ---------- */}
      <BottomSheet
        toast={toast}
        visible={openSheet === 'rename'}
        title="Rename map"
        onClose={closeSheet}
      >
        <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>
          Name
        </Text>
        <TextField
          value={newName}
          onChangeText={setNewName}
          highlighted={true}
          autoFocus={true}
        />
        <View style={styles.sheetButtons}>
          <AppButton
            title="Cancel"
            variant="secondary"
            small={true}
            onPress={closeSheet}
          />
          <AppButton
            title={busy ? 'Saving…' : 'Save'}
            small={true}
            onPress={saveRename}
            style={styles.buttonGap}
          />
        </View>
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
  content: {
    padding: SCREEN_PADDING,
    paddingTop: 12,
    paddingBottom: 30,
  },
  topRow: {
    alignItems: 'flex-end',
    height: 30,
    justifyContent: 'center',
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pageTitle: {
    fontFamily: fonts.condensedBold,
    fontSize: scale(32),
    marginTop: 6,
    marginBottom: 14,
  },
  filters: {
    marginTop: 10,
    marginBottom: 14,
  },
  mapCard: {
    borderWidth: 1,
    borderRadius: RADIUS,
    overflow: 'hidden',
    marginBottom: 12,
  },
  mapImage: {
    width: '100%',
    height: scale(112),
  },
  badgeHolder: {
    position: 'absolute',
    top: 8,
    left: 8,
    borderRadius: 6,
  },
  mapInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  mapName: {
    fontFamily: fonts.semiBold,
    fontSize: 16,
  },
  mapDetails: {
    fontFamily: fonts.regular,
    fontSize: 12.5,
    marginTop: 2,
  },
  empty: {
    textAlign: 'center',
    fontFamily: fonts.regular,
    fontSize: 14,
    marginTop: 30,
  },
  dropZone: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: RADIUS,
    alignItems: 'center',
    paddingVertical: 28,
    paddingHorizontal: 12,
  },
  dropTitle: {
    fontFamily: fonts.semiBold,
    fontSize: 14,
    marginTop: 10,
  },
  dropSub: {
    fontFamily: fonts.regular,
    fontSize: 12,
    marginTop: 4,
  },
  orRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 12,
  },
  orLine: {
    flex: 1,
    height: 1,
  },
  orText: {
    fontFamily: fonts.regular,
    fontSize: 11,
    marginHorizontal: 10,
  },
  sheetButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 18,
  },
  buttonGap: {
    marginLeft: 8,
  },
  buttonRightGap: {
    marginRight: 8,
  },
  infoText: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 21,
  },
  sheetSub: {
    fontFamily: fonts.regular,
    fontSize: 12.5,
    marginBottom: 6,
  },
  failedOptions: {
    marginTop: 10,
  },
  fieldLabel: {
    fontFamily: fonts.regular,
    fontSize: 12,
    marginBottom: 6,
    marginTop: 6,
  },
  fileLine: {
    fontFamily: fonts.mono,
    fontSize: 12.5,
    marginBottom: 6,
  },
  uploadProgress: {
    marginTop: 16,
  },
  monoText: {
    fontFamily: fonts.mono,
    fontSize: 12,
  },
});
