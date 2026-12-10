/**
 * SimulationMenuSheet.js
 * ---------------------------------------------------------------
 * The "Simulation" sheet that opens from the "..." button on the
 * New simulation steps:
 *
 *   Steps 1 and 2 (editing):          Step 3 (processing):
 *        Save draft and exit              Back to Home (keeps running)
 *     ✓  Run on Lab PC                 ✓  Run on Lab PC
 *        Discard simulation (red)         Discard simulation (red)
 *
 * "Save draft and exit" saves the inputs on the workstation, so the
 * draft appears on Home (CONTINUE) and in Projects.
 * "Discard simulation" asks first, then deletes it on the workstation
 * (a running process is stopped).
 *
 * Props:
 *   visible    → true to show the sheet
 *   onClose    → closes the sheet
 *   navigation → the screen's navigation object (to go Home)
 *   processing → true on the Processing step
 *   onMessage  → function(text) to show a short message (toast)
 */
import React from 'react';
import { Alert } from 'react-native';
import { useSimulation } from '../context/SimulationContext';
import BottomSheet from './BottomSheet';
import SheetOption from './SheetOption';

export default function SimulationMenuSheet({
  visible,
  onClose,
  navigation,
  processing = false,
  onMessage,
}) {
  const { draft, saveDraft, discard } = useSimulation();

  function goHome() {
    navigation.navigate('MainTabs', { screen: 'Home' });
  }

  /** Saves the inputs on the workstation, then returns Home. */
  async function saveAndExit() {
    onClose();
    try {
      await saveDraft();
      goHome();
    } catch (error) {
      if (onMessage) {
        onMessage(error.message);
      }
    }
  }

  /** Asks, then deletes the simulation and returns Home. */
  function confirmDiscard() {
    onClose();
    Alert.alert(
      'Discard this simulation?',
      draft.id
        ? 'Its inputs and any results are deleted from the Lab PC.'
        : 'The inputs you entered are cleared.',
      [
        { text: 'Keep it', style: 'cancel' },
        {
          text: 'Discard',
          style: 'destructive',
          onPress: async () => {
            try {
              await discard();
              goHome();
            } catch (error) {
              if (onMessage) {
                onMessage(error.message);
              }
            }
          },
        },
      ],
    );
  }

  return (
    <BottomSheet visible={visible} title="Simulation" onClose={onClose}>
      {processing ? (
        <SheetOption
          label="Back to Home (keeps running)"
          onPress={() => {
            onClose();
            goHome();
          }}
        />
      ) : (
        <SheetOption label="Save draft and exit" onPress={saveAndExit} />
      )}
      <SheetOption label="Run on Lab PC" selected={true} onPress={onClose} />
      <SheetOption
        label="Discard simulation"
        danger={true}
        onPress={confirmDiscard}
      />
    </BottomSheet>
  );
}
