/**
 * App.js
 * ---------------------------------------------------------------
 * The starting point of the AERONAV mobile app.
 *
 * It wraps the app in three "providers":
 *   1. SafeAreaProvider   (react-native-safe-area-context)
 *      Knows where the notch / status bar / home bar are, so our
 *      screens do not draw underneath them.
 *   2. ThemeProvider      (src/context/ThemeContext.js)
 *      Gives every screen the Dark or Light colors.
 *   3. NavigationContainer (@react-navigation/native)
 *      Required by React Navigation; it holds the navigation state.
 *
 * The screens themselves are listed in src/navigation/AppNavigator.js.
 */
import React from 'react';
import { StatusBar } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import {
  NavigationContainer,
  DarkTheme,
  DefaultTheme,
} from '@react-navigation/native';
import { ThemeProvider, useTheme } from './src/context/ThemeContext';
import AppNavigator from './src/navigation/AppNavigator';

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
    </>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <AppContent />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
