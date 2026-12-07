/**
 * SimulationMenuSheet.js
 * ---------------------------------------------------------------
 * The "Simulation" sheet that opens from the "..." button on every
 * New simulation step:
 *        Save draft and exit
 *     ✓  Run on Lab PC
 *        Discard simulation   (red)
 *
 * Both "Save draft and exit" and "Discard simulation" close the
 * flow and go back to the Home screen.
 *
 * Props:
 *   visible    → true to show the sheet
 *   onClose    → closes the sheet
 *   navigation → the screen's navigation object (to go Home)
 */
import React from 'react';
import BottomSheet from './BottomSheet';
import SheetOption from './SheetOption';

export default function SimulationMenuSheet({ visible, onClose, navigation }) {
  /**
   * goHome()
   * Closes the sheet and returns to the Home tab.
   */
  function goHome() {
    onClose();
    navigation.navigate('MainTabs', { screen: 'Home' });
  }

  return (
    <BottomSheet visible={visible} title="Simulation" onClose={onClose}>
      <SheetOption label="Save draft and exit" onPress={goHome} />
      <SheetOption label="Run on Lab PC" selected={true} onPress={onClose} />
      <SheetOption label="Discard simulation" danger={true} onPress={goHome} />
    </BottomSheet>
  );
}
