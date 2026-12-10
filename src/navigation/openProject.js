/**
 * openProject.js
 * ---------------------------------------------------------------
 * Opens the right screen for a simulation, based on its status.
 * Used by the Home screen (RECENT, CONTINUE) and the Projects screen.
 *
 *   'processing'              → New simulation · Processing
 *   'draft'                   → New simulation · Route (continue editing)
 *   'validated' / 'failed' /
 *   'lost' (finished)         → Report
 *
 * openSimulation comes from useSimulation(); it loads a draft into
 * the New simulation steps.
 */
import { isFinished } from '../utils/status';

export function openProject(navigation, simulation, openSimulation) {
  if (simulation.status === 'processing') {
    navigation.navigate('NewSimProcessing', { id: simulation.id });
  } else if (isFinished(simulation)) {
    navigation.navigate('Report', { id: simulation.id });
  } else {
    openSimulation(simulation);
    navigation.navigate('NewSimRoute');
  }
}

/**
 * backOrNavigate(navigation, name, id)
 * Navigation ⇄ Report: when the screen we want is the one right
 * behind us (same simulation), go back to it instead of stacking
 * a new copy on top. Otherwise open it normally.
 */
export function backOrNavigate(navigation, name, id) {
  const state = navigation.getState();
  const previous = state.routes[state.index - 1];
  if (
    previous &&
    previous.name === name &&
    previous.params &&
    previous.params.id === id
  ) {
    navigation.goBack();
  } else {
    navigation.navigate(name, { id });
  }
}
