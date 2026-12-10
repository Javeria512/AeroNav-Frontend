/**
 * ProjectsScreen.js
 * ---------------------------------------------------------------
 * Tab "Projects": every simulation saved on the workstation.
 * The search icon (top right) shows a search box (name or map).
 * The filter row shows All / Validated / Failed / In progress.
 * Pull down to reload the list.
 *
 * Tapping a simulation opens:
 *   Validated / Failed / Lost → Report screen
 *   Processing                → New simulation · Processing
 *   Draft                     → New simulation · Route (to continue it)
 *
 * A long press opens the actions sheet:
 *   Open · Replay (finished ones) · Rename · Run (again) on Lab PC ·
 *   Delete (asks first)
 */
import React, { useState } from 'react';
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
import { Search } from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';
import { useData } from '../context/DataContext';
import { useSimulation } from '../context/SimulationContext';
import * as aeronav from '../api/aeronav';
import { fonts } from '../styles/fonts';
import { RADIUS, SCREEN_PADDING, scale } from '../styles/layout';
import SearchBar from '../components/SearchBar';
import SegmentedControl from '../components/SegmentedControl';
import ProjectRow from '../components/ProjectRow';
import BottomSheet from '../components/BottomSheet';
import SheetOption from '../components/SheetOption';
import TextField from '../components/TextField';
import AppButton from '../components/AppButton';
import Toast, { useToast } from '../components/Toast';
import { openProject } from '../navigation/openProject';
import { isFinished } from '../utils/status';

/** Which filter a simulation belongs to. */
function filterOf(sim) {
  if (sim.status === 'validated') {
    return 'validated';
  }
  if (sim.status === 'failed' || sim.status === 'lost') {
    return 'failed';
  }
  return 'progress'; // processing or draft
}

export default function ProjectsScreen({ navigation }) {
  const { colors } = useTheme();
  const { simulations, findMap, refresh, connection, connectionError } =
    useData();
  const { openSimulation } = useSimulation();
  const { toast, showToast } = useToast();

  const [showSearch, setShowSearch] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [filter, setFilter] = useState('all');
  const [refreshing, setRefreshing] = useState(false);
  // Which sheet is open: null | 'actions' | 'rename'
  const [openSheet, setOpenSheet] = useState(null);
  const [selected, setSelected] = useState(null); // long-pressed simulation
  const [newName, setNewName] = useState('');
  const [busy, setBusy] = useState(false);

  const filterOptions = [
    { key: 'all', label: 'All ' + simulations.length },
    { key: 'validated', label: 'Validated' },
    { key: 'failed', label: 'Failed' },
    { key: 'progress', label: 'In progress' },
  ];

  // Keep only the simulations that match the filter and the search text
  const search = searchText.trim().toLowerCase();
  const visible = simulations.filter(sim => {
    const matchesFilter = filter === 'all' || filterOf(sim) === filter;
    const map = findMap(sim.mapId);
    const matchesSearch =
      search === '' ||
      sim.name.toLowerCase().includes(search) ||
      (map && map.name.toLowerCase().includes(search));
    return matchesFilter && matchesSearch;
  });

  /**
   * toggleSearch()
   * Shows or hides the search box. Hiding it also clears the text.
   */
  function toggleSearch() {
    if (showSearch) {
      setSearchText('');
    }
    setShowSearch(!showSearch);
  }

  async function onPullToRefresh() {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  }

  function showActions(sim) {
    setSelected(sim);
    setOpenSheet('actions');
  }

  function closeSheet() {
    setOpenSheet(null);
  }

  // ---------- Actions ----------

  function openSelected() {
    closeSheet();
    openProject(navigation, selected, openSimulation);
  }

  function replaySelected() {
    closeSheet();
    navigation.navigate('Navigation', { id: selected.id });
  }

  function startRename() {
    setNewName(selected.name);
    setOpenSheet('rename');
  }

  /** Sends the new name (PATCH /api/simulations/{id}). */
  async function saveRename() {
    setBusy(true);
    try {
      await aeronav.renameSimulation(selected.id, newName);
      await refresh();
      closeSheet();
      showToast('Simulation renamed');
    } catch (error) {
      showToast(error.message);
    } finally {
      setBusy(false);
    }
  }

  /**
   * runAgain()
   * Starts processing again with the saved inputs and the current
   * Settings (POST /api/simulations/{id}/run), then shows Processing.
   */
  async function runAgain() {
    closeSheet();
    try {
      const record = await aeronav.runSimulation(selected.id);
      openSimulation(record);
      await refresh();
      navigation.navigate('NewSimProcessing', { id: record.id });
    } catch (error) {
      showToast(error.message);
    }
  }

  /** Asks, then deletes the simulation and its results. */
  function confirmDelete() {
    const sim = selected;
    closeSheet();
    Alert.alert(
      'Delete “' + sim.name + '”?',
      'Its inputs, results and report are removed from the Lab PC.' +
        (sim.status === 'processing' ? ' The running process is stopped.' : ''),
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await aeronav.deleteSimulation(sim.id);
              await refresh();
              showToast('Simulation deleted');
            } catch (error) {
              showToast(error.message);
            }
          },
        },
      ],
    );
  }

  // Text shown when the list is empty
  let emptyText = 'No simulations found';
  if (connection === 'offline') {
    emptyText =
      'Cannot reach the Lab PC' +
      (connectionError ? ' (' + connectionError + ')' : '') +
      '. Check the address in Settings.';
  } else if (simulations.length === 0) {
    emptyText = 'No simulations yet. Start one with the + button below.';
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
        <View style={styles.topRow}>
          <TouchableOpacity
            onPress={toggleSearch}
            hitSlop={10}
            accessibilityLabel="Search projects"
          >
            <Search size={20} color={colors.text} />
          </TouchableOpacity>
        </View>

        <Text style={[styles.pageTitle, { color: colors.text }]}>PROJECTS</Text>

        {showSearch ? (
          <SearchBar
            value={searchText}
            onChangeText={setSearchText}
            placeholder="Search by name or map"
            autoFocus={true}
            style={styles.search}
          />
        ) : null}

        <SegmentedControl
          options={filterOptions}
          selected={filter}
          onChange={setFilter}
        />

        {visible.length > 0 ? (
          <>
            <View
              style={[
                styles.listCard,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              {visible.map((sim, index) => (
                <ProjectRow
                  key={sim.id}
                  simulation={sim}
                  map={findMap(sim.mapId)}
                  showChevron={true}
                  longDate={true}
                  isLast={index === visible.length - 1}
                  onPress={() => openProject(navigation, sim, openSimulation)}
                  onLongPress={() => showActions(sim)}
                />
              ))}
            </View>
            <Text style={[styles.hint, { color: colors.textSecondary }]}>
              Long-press a simulation to rename, run again or delete it.
            </Text>
          </>
        ) : (
          <Text style={[styles.empty, { color: colors.textSecondary }]}>
            {emptyText}
          </Text>
        )}
      </ScrollView>

      {/* ---------- Actions sheet ---------- */}
      <BottomSheet
        toast={toast}
        visible={openSheet === 'actions'}
        title={selected ? selected.name : ''}
        onClose={closeSheet}
      >
        <SheetOption label="Open" onPress={openSelected} />
        {selected && isFinished(selected) ? (
          <SheetOption label="Replay" onPress={replaySelected} />
        ) : null}
        <SheetOption label="Rename" onPress={startRename} />
        {selected && selected.status !== 'processing' ? (
          <SheetOption
            // A draft has never run, so "again" would be wrong for it
            label={
              selected.status === 'draft'
                ? 'Run on Lab PC'
                : 'Run again on Lab PC'
            }
            onPress={runAgain}
          />
        ) : null}
        <SheetOption label="Delete" danger={true} onPress={confirmDelete} />
      </BottomSheet>

      {/* ---------- Rename sheet ---------- */}
      <BottomSheet
        toast={toast}
        visible={openSheet === 'rename'}
        title="Rename simulation"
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
  search: {
    marginBottom: 10,
  },
  listCard: {
    borderWidth: 1,
    borderRadius: RADIUS,
    overflow: 'hidden',
    marginTop: 14,
  },
  hint: {
    fontFamily: fonts.regular,
    fontSize: 12,
    textAlign: 'center',
    marginTop: 12,
  },
  empty: {
    textAlign: 'center',
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 30,
  },
  fieldLabel: {
    fontFamily: fonts.regular,
    fontSize: 12,
    marginBottom: 6,
    marginTop: 6,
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
