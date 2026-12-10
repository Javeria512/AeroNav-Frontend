/**
 * storage.js
 * ---------------------------------------------------------------
 * Remembers small values on the phone between app starts
 * (Lab PC address, appearance, "mark all as read" time, ...).
 *
 * Library: @react-native-async-storage/async-storage
 *   A simple key → text store. We save values as JSON text.
 *
 *   await saveValue('appearance', 'light');
 *   const mode = await loadValue('appearance', 'dark');  // 'dark' if nothing saved
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

const PREFIX = 'aeronav:';

/**
 * loadValue(key, fallback)
 * Returns the saved value, or `fallback` when nothing is saved
 * (or the storage cannot be read).
 */
export async function loadValue(key, fallback) {
  try {
    const text = await AsyncStorage.getItem(PREFIX + key);
    return text === null ? fallback : JSON.parse(text);
  } catch (error) {
    return fallback;
  }
}

/** Saves a value (any JSON value: text, number, true/false, object). */
export async function saveValue(key, value) {
  try {
    await AsyncStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch (error) {
    // Not being able to remember a preference is not worth an error message
  }
}
