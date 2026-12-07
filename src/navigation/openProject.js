/**
 * openProject.js
 * ---------------------------------------------------------------
 * Opens the right screen for a simulation, based on its status.
 * Used by both the Home screen (RECENT list) and the Projects screen.
 *
 *   'progress'  (still running)   → New simulation · Processing
 *   'draft'     (not finished)    → New simulation · Route (continue)
 *   'validated' / 'failed'        → Report
 */
export function openProject(navigation, project) {
  if (project.status === 'progress') {
    navigation.navigate('NewSimProcessing');
  } else if (project.status === 'draft') {
    navigation.navigate('NewSimRoute');
  } else {
    navigation.navigate('Report');
  }
}
