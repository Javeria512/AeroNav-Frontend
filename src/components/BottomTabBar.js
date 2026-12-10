/**
 * BottomTabBar.js
 * ---------------------------------------------------------------
 * The custom tab bar at the bottom of Home, Maps and Projects:
 *
 *     Home    Maps    Simulation    Projects
 *
 * React Navigation's bottom-tabs library gives us the current
 * `state` (which tab is open) and a `navigation` object.
 * We draw the tabs ourselves so they look exactly like the design.
 *
 * Special case: "Simulation" is not a normal tab. Tapping it starts
 * an empty draft and opens the full-screen "New simulation" flow
 * (step 1, Video).
 */
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { House, Map, Navigation, Folder } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import { useSimulation } from '../context/SimulationContext';
import { fonts } from '../styles/fonts';

// Which icon and label to show for each tab (by route name)
const TAB_INFO = {
  Home: { label: 'Home', Icon: House },
  Maps: { label: 'Maps', Icon: Map },
  Simulation: { label: 'Simulation', Icon: Navigation },
  Projects: { label: 'Projects', Icon: Folder },
};

export default function BottomTabBar({ state, navigation }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { startNew } = useSimulation();

  /**
   * onTabPress(route, isFocused)
   * Runs when the user taps a tab.
   */
  function onTabPress(route, isFocused) {
    if (route.name === 'Simulation') {
      // Open the New simulation flow (empty) instead of a tab screen
      startNew();
      navigation.navigate('NewSimVideo');
      return;
    }
    if (!isFocused) {
      navigation.navigate(route.name);
    }
  }

  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: colors.background,
          borderTopColor: colors.divider,
          paddingBottom: insets.bottom + 8,
        },
      ]}
    >
      {state.routes.map((route, index) => {
        const isFocused = state.index === index;
        const info = TAB_INFO[route.name];
        const Icon = info.Icon;

        return (
          <TouchableOpacity
            key={route.key}
            style={styles.tab}
            activeOpacity={0.7}
            onPress={() => onTabPress(route, isFocused)}
          >
            <Icon
              size={21}
              color={isFocused ? colors.red : colors.tabInactive}
              strokeWidth={1.8}
            />
            <Text
              style={[
                styles.label,
                {
                  color: isFocused ? colors.text : colors.tabInactive,
                  fontFamily: isFocused ? fonts.semiBold : fonts.medium,
                },
              ]}
            >
              {info.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingTop: 12,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
  },
  label: {
    fontSize: 12,
    marginTop: 4,
  },
});
