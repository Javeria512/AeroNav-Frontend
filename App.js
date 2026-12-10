/**
 * App.js
 * ---------------------------------------------------------------
 * The starting point of the AERONAV mobile app.
 *
 * It wraps the app in these "providers" (outermost first):
 *   1. SafeAreaProvider    (react-native-safe-area-context)
 *      Knows where the notch / status bar / home bar are, so our
 *      screens do not draw underneath them.
 *   2. ThemeProvider       (src/context/ThemeContext.js)
 *      Gives every screen the Dark or Light colors.
 *   3. DataProvider        (src/context/DataContext.js)
 *      Loads maps, simulations and settings from the workstation
 *      (the FastAPI backend on the Lab PC) and keeps them fresh.
 *   4. SimulationProvider  (src/context/SimulationContext.js)
 *      The simulation being created in the "New simulation" steps.
 *   5. NavigationContainer (@react-navigation/native)
 *      Required by React Navigation; it holds the navigation state.
 *
 * The screens themselves are listed in src/navigation/AppNavigator.js.
 */
import React, { useEffect } from 'react';
import { StatusBar } from 'react-native';
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import {
  NavigationContainer,
  DarkTheme,
  DefaultTheme,
} from '@react-navigation/native';
import { ThemeProvider, useTheme } from './src/context/ThemeContext';
import { DataProvider, useData } from './src/context/DataContext';
import { SimulationProvider } from './src/context/SimulationContext';
import AppNavigator from './src/navigation/AppNavigator';
import Toast, { useToast } from './src/components/Toast';

/**
 * FinishedWorkToast
 * Shows "<name> · route validated" (or "Map ready · ...") on any
 * screen when the workstation finishes something while the app is
 * open. DataContext decides when (Settings → Notifications).
 */
function FinishedWorkToast() {
  const { announcement, clearAnnouncement } = useData();
  const { toast, showToast } = useToast();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (announcement) {
      showToast(announcement.message);
      clearAnnouncement();
    }
    // showToast is a new function on every render; only react to messages
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [announcement]);

  return <Toast toast={toast} bottom={insets.bottom + 90} />;
}

/**
 * AppContent
 * Lives inside ThemeProvider so it can read the current colors.
 */
function AppContent() {
  const { colors, isDark } = useTheme();

  // React Navigation has its own theme; we copy our colors into it so
  // screen backgrounds never flash white during animations.
  const baseTheme = isDark ? DarkTheme : DefaultTheme;
  const navigationTheme = {
    ...baseTheme,
    colors: {
      ...baseTheme.colors,
      background: colors.background,
      card: colors.background,
      text: colors.text,
      border: colors.border,
      primary: colors.red,
    },
  };

  return (
    <>
      <StatusBar
        barStyle={colors.statusBar}
        backgroundColor="transparent"
        translucent={true}
      />
      <NavigationContainer theme={navigationTheme}>
        <AppNavigator />
      </NavigationContainer>
      <FinishedWorkToast />
    </>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <DataProvider>
          <SimulationProvider>
            <AppContent />
          </SimulationProvider>
        </DataProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
