/**
 * MapsScreen.js
 * ---------------------------------------------------------------
 * Tab "Maps": all offline satellite maps with their status.
 * Search by name and filter by status (All / Ready / Preparing / Failed).
 *
 * Where you can go from here:
 *   "+" button              → "Add a map" sheet
 *       "Select an area..." → Select area screen
 *   Tap a READY map         → actions sheet:
 *       New simulation on this map → New simulation · Video
 *       Download a new area        → Select area screen
 *       Rename                     → "Rename map" sheet
 *   Tap a PREPARING / FAILED map → information sheet with OK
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
import { Plus, ChevronRight, Upload } from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';
import { fonts } from '../styles/fonts';
import { RADIUS, SCREEN_PADDING, scale } from '../styles/layout';
import SearchBar from '../components/SearchBar';
import SegmentedControl from '../components/SegmentedControl';
import StatusBadge from '../components/StatusBadge';
import BottomSheet from '../components/BottomSheet';
import SheetOption from '../components/SheetOption';
import AppButton from '../components/AppButton';
import TextField from '../components/TextField';
import { maps as initialMaps } from '../data/mockData';

// Text for each status badge
const STATUS_LABELS = {
  ready: 'Ready',
  preparing: 'Preparing',
  failed: 'Failed',
};

export default function MapsScreen({ navigation }) {
  const { colors } = useTheme();

  // The list of maps (kept in state so "Rename" can change a name)
  const [mapList, setMapList] = useState(initialMaps);
  const [searchText, setSearchText] = useState('');
  const [filter, setFilter] = useState('all');

  // Which sheet is open: null | 'add' | 'actions' | 'info' | 'rename'
  const [openSheet, setOpenSheet] = useState(null);
  // The map the user tapped
  const [selectedMap, setSelectedMap] = useState(null);
  // Text inside the Rename box
  const [newName, setNewName] = useState('');

  /**
   * countByStatus(status)
   * How many maps have this status (used for "Ready 4" etc.)
   */
  function countByStatus(status) {
    return mapList.filter(m => m.status === status).length;
  }

  const filterOptions = [
    { key: 'all', label: 'All ' + mapList.length },
    { key: 'ready', label: 'Ready ' + countByStatus('ready') },
    { key: 'preparing', label: 'Preparing ' + countByStatus('preparing') },
    { key: 'failed', label: 'Failed ' + countByStatus('failed') },
  ];

  // Apply the status filter and the search text
  const visibleMaps = mapList.filter(m => {
    const matchesFilter = filter === 'all' || m.status === filter;
    const matchesSearch = m.name
      .toLowerCase()
      .includes(searchText.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  /**
   * onMapPress(map)
   * Ready maps show the actions sheet, the others show an info sheet.
   */
  function onMapPress(map) {
    setSelectedMap(map);
    if (map.status === 'ready') {
      setOpenSheet('actions');
    } else {
      setOpenSheet('info');
    }
  }

  function closeSheet() {
    setOpenSheet(null);
  }

  /**
   * goTo(screenName)
   * Closes the sheet and opens another screen.
   */
  function goTo(screenName) {
    setOpenSheet(null);
    navigation.navigate(screenName);
  }

  function startRename() {
    setNewName(selectedMap.name);
    setOpenSheet('rename');
  }

  /**
   * saveRename()
   * Replaces the old name with the new one in the list.
   */
  function saveRename() {
    const updatedList = mapList.map(m => {
      if (m.id === selectedMap.id) {
        return { ...m, name: newName };
      }
      return m;
    });
    setMapList(updatedList);
    setOpenSheet(null);
  }

  // Message shown in the info sheet for maps that are not ready
  let infoText = '';
  if (selectedMap && selectedMap.status === 'preparing') {
    infoText =
      'Still building the search index (about 4 minutes left). We’ll notify you when it’s ready.';
  } else if (selectedMap && selectedMap.status === 'failed') {
    infoText =
      'This file has no location data, so it can’t be used. Upload a GeoTIFF that includes coordinates.';
  }

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <ScrollView contentContainerStyle={styles.content}>
        {/* "+" button in the top-right corner */}
        <View style={styles.topRow}>
          <TouchableOpacity onPress={() => setOpenSheet('add')} hitSlop={10}>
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
            <Image source={map.image} style={styles.mapImage} />
            {/* Status badge on top of the picture */}
            <View
              style={[styles.badgeHolder, { backgroundColor: colors.mapChip }]}
            >
              <StatusBadge
                status={map.status}
                label={STATUS_LABELS[map.status]}
              />
            </View>

            <View style={styles.mapInfo}>
              <View style={styles.flex}>
                <Text style={[styles.mapName, { color: colors.text }]}>
                  {map.name}
                </Text>
                <Text
                  style={[styles.mapDetails, { color: colors.textSecondary }]}
                >
                  {map.details}
                </Text>
              </View>
              <ChevronRight size={16} color={colors.textSecondary} />
            </View>
          </TouchableOpacity>
        ))}

        {visibleMaps.length === 0 ? (
          <Text style={[styles.empty, { color: colors.textSecondary }]}>
            No maps found
          </Text>
        ) : null}
      </ScrollView>

      {/* ---------- "Add a map" sheet ---------- */}
      <BottomSheet
        visible={openSheet === 'add'}
        title="Add a map"
        onClose={closeSheet}
      >
        <View style={[styles.dropZone, { borderColor: colors.border }]}>
          <Upload size={20} color={colors.text} />
          <Text style={[styles.dropTitle, { color: colors.text }]}>
            Drop a GeoTIFF here
          </Text>
          <Text style={[styles.dropSub, { color: colors.textSecondary }]}>
            or click to browse · .tif .tiff up to 4 GB
          </Text>
        </View>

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
          onPress={() => goTo('SelectArea')}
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

      {/* ---------- Actions sheet (ready maps) ---------- */}
      <BottomSheet
        visible={openSheet === 'actions'}
        title={selectedMap ? selectedMap.name : ''}
        onClose={closeSheet}
      >
        <SheetOption
          label="New simulation on this map"
          onPress={() => goTo('NewSimVideo')}
        />
        <SheetOption
          label="Download a new area"
          onPress={() => goTo('SelectArea')}
        />
        <SheetOption label="Rename" onPress={startRename} />
      </BottomSheet>

      {/* ---------- Info sheet (preparing / failed maps) ---------- */}
      <BottomSheet
        visible={openSheet === 'info'}
        title={selectedMap ? selectedMap.name : ''}
        onClose={closeSheet}
      >
        <Text style={[styles.infoText, { color: colors.textSecondary }]}>
          {infoText}
        </Text>
        <View style={styles.sheetButtons}>
          <AppButton title="OK" small={true} onPress={closeSheet} />
        </View>
      </BottomSheet>

      {/* ---------- Rename sheet ---------- */}
      <BottomSheet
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
            title="Save"
            small={true}
            onPress={saveRename}
            style={styles.buttonGap}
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
    paddingTop: 12,
    paddingBottom: 30,
  },
  topRow: {
    alignItems: 'flex-end',
    height: 30,
    justifyContent: 'center',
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
  infoText: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 21,
  },
  fieldLabel: {
    fontFamily: fonts.regular,
    fontSize: 12,
    marginBottom: 6,
  },
});
