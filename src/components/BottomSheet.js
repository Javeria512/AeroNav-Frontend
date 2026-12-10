/**
 * BottomSheet.js
 * ---------------------------------------------------------------
 * The panel that slides up from the bottom of the screen, used for
 * Notifications, "Add a map", map actions, settings values, etc.
 *
 * It is built with React Native's own <Modal>, so no extra library
 * is needed. Tapping the dark area above the sheet closes it.
 * When the keyboard opens (e.g. the Lab PC address), the sheet moves up
 * above it: on Android 15 apps are drawn edge to edge and a <Modal> is
 * not resized for the keyboard, so KeyboardAvoidingView adds the space.
 *
 * Props:
 *   visible  → true to show the sheet
 *   title    → big title at the top ("Notifications")
 *   onClose  → function called when the sheet should close
 *   children → whatever you want to show inside the sheet
 *   toast    → the screen's toast (from useToast). A <Modal> covers
 *              the whole screen, so the screen's own toast would be
 *              hidden behind the sheet (e.g. "A map with this name
 *              already exists."). The sheet shows it above itself.
 */
import React from 'react';
import {
  Modal,
  KeyboardAvoidingView,
  View,
  Text,
  TouchableOpacity,
  Pressable,
  StyleSheet,
} from 'react-native';
import { X } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import { fonts } from '../styles/fonts';
import Toast from './Toast';

export default function BottomSheet({
  visible,
  title,
  onClose,
  children,
  toast,
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets(); // space taken by the phone's home bar

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={onClose} // Android back button closes the sheet
      statusBarTranslucent={true}
    >
      <KeyboardAvoidingView
        behavior="padding"
        style={[styles.backdrop, { backgroundColor: colors.overlay }]}
      >
        {/* Empty area: tapping it closes the sheet */}
        <Pressable style={styles.flex} onPress={onClose} />

        {/* Messages while the sheet is open, e.g. an error from the Lab PC */}
        <Toast toast={toast} inline={true} />

        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.sheet,
              borderColor: colors.border,
              marginBottom: insets.bottom + 8,
            },
          ]}
        >
          <View style={styles.header}>
            <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
            <TouchableOpacity onPress={onClose} hitSlop={12}>
              <X size={18} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>
          {children}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    marginHorizontal: 8,
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 18,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  title: {
    fontFamily: fonts.condensedBold,
    fontSize: 22,
  },
});
