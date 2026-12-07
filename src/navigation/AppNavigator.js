/**
 * AppNavigator.js
 * ---------------------------------------------------------------
 * The main navigation of the app (a "stack" of screens).
 *
 * Library: @react-navigation/native-stack
 *   A stack works like a pile of cards: navigation.navigate('X')
 *   puts screen X on top, navigation.goBack() removes the top card.
 *
 * How the screens are connected:
 *
 *   MainTabs (Home | Maps | Simulation | Projects)   ← bottom tabs
 *     │
 *     ├── Settings            (Home → sun icon)
 *     ├── SelectArea          (Maps → "+" or a map's actions)
 *     ├── NewSimVideo         Step 1  (Home "New simulation", Simulation tab)
 *     ├── NewSimRoute         Step 2  (Step 1 "Continue", Home CONTINUE card)
 *     ├── NewSimProcessing    Step 3  (Step 2 "Start processing")
 *     ├── Navigation          Step 4  (Processing finished, Report "Replay")
 *     └── Report              Step 5  (Navigation report icon, Projects rows)
 *
 * The screen "name" strings below are what we pass to
 * navigation.navigate('...') inside the screens.
 */
import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useTheme } from '../context/ThemeContext';
import BottomTabs from './BottomTabs';
import SettingsScreen from '../screens/SettingsScreen';
import SelectAreaScreen from '../screens/SelectAreaScreen';
import NewSimVideoScreen from '../screens/NewSimVideoScreen';
import NewSimRouteScreen from '../screens/NewSimRouteScreen';
import NewSimProcessingScreen from '../screens/NewSimProcessingScreen';
import NavigationScreen from '../screens/NavigationScreen';
import ReportScreen from '../screens/ReportScreen';

const Stack = createNativeStackNavigator();

export default function AppNavigator() {
  const { colors } = useTheme();

  return (
    <Stack.Navigator
      initialRouteName="MainTabs"
      screenOptions={{
        headerShown: false, // our screens draw their own headers
        animation: 'slide_from_right',
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="MainTabs" component={BottomTabs} />
      <Stack.Screen name="Settings" component={SettingsScreen} />
      <Stack.Screen name="SelectArea" component={SelectAreaScreen} />
      <Stack.Screen name="NewSimVideo" component={NewSimVideoScreen} />
      <Stack.Screen name="NewSimRoute" component={NewSimRouteScreen} />
      <Stack.Screen
        name="NewSimProcessing"
        component={NewSimProcessingScreen}
      />
      <Stack.Screen name="Navigation" component={NavigationScreen} />
      <Stack.Screen name="Report" component={ReportScreen} />
    </Stack.Navigator>
  );
}
