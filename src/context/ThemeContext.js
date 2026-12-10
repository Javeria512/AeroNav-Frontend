/**
 * ThemeContext.js
 * ---------------------------------------------------------------
 * Keeps track of the app's appearance: "dark", "light" or "system".
 *
 * Why a Context?
 *   Many screens need the same colors. A React Context lets every
 *   screen read the current colors without passing them down by hand
 *   through props. When the user changes Appearance in Settings,
 *   all screens re-render with the new colors automatically.
 *
 * The choice is remembered on the phone (utils/storage.js), so the
 * app opens with the same appearance next time.
 *
 * How to use it inside any component:
 *   const { colors } = useTheme();
 *   <View style={{ backgroundColor: colors.background }} />
 */
import React, { createContext, useContext, useEffect, useState } from 'react';
import { useColorScheme } from 'react-native';
import { darkColors, lightColors } from '../styles/colors';
import { loadValue, saveValue } from '../utils/storage';

// 1. Create the context (an empty "box" that will hold the theme)
const ThemeContext = createContext(null);

/**
 * ThemeProvider
 * Wraps the whole app (see App.js) and provides the theme to all screens.
 */
export function ThemeProvider({ children }) {
  // What the phone itself is set to ("dark" or "light")
  const phoneScheme = useColorScheme();

  // What the user picked in Settings. The design starts in Dark mode.
  const [appearance, setAppearanceState] = useState('dark');

  // Read the saved choice once when the app starts
  useEffect(() => {
    loadValue('appearance', 'dark').then(setAppearanceState);
  }, []);

  /** Changes the appearance and remembers it. */
  function setAppearance(mode) {
    setAppearanceState(mode);
    saveValue('appearance', mode);
  }

  // If the user picked "system" we follow the phone's setting
  let activeMode = appearance;
  if (appearance === 'system') {
    activeMode = phoneScheme === 'light' ? 'light' : 'dark';
  }

  const colors = activeMode === 'light' ? lightColors : darkColors;

  // Everything inside "value" is available through useTheme()
  const value = {
    colors, // the color set to use right now
    appearance, // "dark" | "light" | "system"
    setAppearance, // function to change the appearance
    isDark: activeMode === 'dark',
  };

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

/**
 * useTheme()
 * A small helper so screens can write `useTheme()` instead of
 * `useContext(ThemeContext)`.
 */
export function useTheme() {
  return useContext(ThemeContext);
}
