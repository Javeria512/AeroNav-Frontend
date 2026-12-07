/**
 * ProjectsScreen.js
 * ---------------------------------------------------------------
 * Tab "Projects": every simulation with its result.
 * The search icon (top right) shows a search box.
 * The filter row shows All / Validated / Failed / In progress.
 *
 * Tapping a simulation opens:
 *   Validated / Failed → Report screen
 *   In progress        → New simulation · Processing
 *   Draft              → New simulation · Route (to continue it)
 */
import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Search } from 'lucide-react-native';
import { useTheme } from '../context/ThemeContext';
import { fonts } from '../styles/fonts';
import { RADIUS, SCREEN_PADDING, scale } from '../styles/layout';
import SearchBar from '../components/SearchBar';
import SegmentedControl from '../components/SegmentedControl';
import ProjectRow from '../components/ProjectRow';
import { projects } from '../data/mockData';
import { openProject } from '../navigation/openProject';

export default function ProjectsScreen({ navigation }) {
  const { colors } = useTheme();

  const [showSearch, setShowSearch] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [filter, setFilter] = useState('all');

  const filterOptions = [
    { key: 'all', label: 'All ' + projects.length },
    { key: 'validated', label: 'Validated' },
    { key: 'failed', label: 'Failed' },
    { key: 'progress', label: 'In progress' },
  ];

  // Keep only the projects that match the filter and the search text
  const visibleProjects = projects.filter(project => {
    const matchesFilter = filter === 'all' || project.status === filter;
    const search = searchText.toLowerCase();
    const matchesSearch =
      project.name.toLowerCase().includes(search) ||
      project.place.toLowerCase().includes(search);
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

  return (
    <SafeAreaView
      edges={['top']}
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.topRow}>
          <TouchableOpacity onPress={toggleSearch} hitSlop={10}>
            <Search size={20} color={colors.text} />
          </TouchableOpacity>
        </View>

        <Text style={[styles.pageTitle, { color: colors.text }]}>PROJECTS</Text>

        {showSearch ? (
          <SearchBar
            value={searchText}
            onChangeText={setSearchText}
            placeholder="Search projects"
            autoFocus={true}
            style={styles.search}
          />
        ) : null}

        <SegmentedControl
          options={filterOptions}
          selected={filter}
          onChange={setFilter}
        />

        {visibleProjects.length > 0 ? (
          <View
            style={[
              styles.listCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            {visibleProjects.map((project, index) => (
              <ProjectRow
                key={project.id}
                project={project}
                showChevron={true}
                longDate={true}
                isLast={index === visibleProjects.length - 1}
                onPress={() => openProject(navigation, project)}
              />
            ))}
          </View>
        ) : (
          <Text style={[styles.empty, { color: colors.textSecondary }]}>
            No simulations found
          </Text>
        )}
      </ScrollView>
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
  empty: {
    textAlign: 'center',
    fontFamily: fonts.regular,
    fontSize: 14,
    marginTop: 30,
  },
});
