/**
 * BottomTabs.js
 * ---------------------------------------------------------------
 * The 4 tabs at the bottom of the app:
 *     Home  |  Maps  |  Simulation  |  Projects
 *
 * Library: @react-navigation/bottom-tabs
 *   It remembers which tab is open and switches between the tab
 *   screens. We give it our own <BottomTabBar /> so the bar looks
 *   exactly like the design.
 *
 * "Simulation" is a special tab: it has no screen of its own.
 * When it is tapped, BottomTabBar opens the full-screen
 * "New simulation" flow instead (see BottomTabBar.js).
 */
import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import HomeScreen from '../screens/HomeScreen';
import MapsScreen from '../screens/MapsScreen';
import ProjectsScreen from '../screens/ProjectsScreen';
import BottomTabBar from '../components/BottomTabBar';

const Tab = createBottomTabNavigator();

/**
 * SimulationTabPlaceholder
 * An empty screen. It is never shown because tapping the
 * "Simulation" tab opens the New simulation screens instead.
 */
function SimulationTabPlaceholder() {
  return null;
}

/**
 * renderTabBar(props)
 * Tells React Navigation to draw OUR tab bar component.
 */
function renderTabBar(props) {
  return <BottomTabBar {...props} />;
}

export default function BottomTabs() {
  return (
    <Tab.Navigator
      tabBar={renderTabBar}
      screenOptions={{ headerShown: false }} // each screen draws its own header
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Maps" component={MapsScreen} />
      <Tab.Screen name="Simulation" component={SimulationTabPlaceholder} />
      <Tab.Screen name="Projects" component={ProjectsScreen} />
    </Tab.Navigator>
  );
}
