/**
 * status.js
 * ---------------------------------------------------------------
 * Turns the status of a simulation (as the workstation sends it)
 * into what the screens show.
 *
 * Workstation status        → badge color   → badge text
 *   'processing'            → 'progress'    → "64%" (or "Queued")
 *   'validated'             → 'validated'   → "Validated"
 *   'failed'                → 'failed'      → "Failed"
 *   'lost'                  → 'failed'      → "Lost"
 *   'draft'                 → 'draft'       → "Draft"
 */

export function simulationBadge(sim) {
  if (sim.status === 'processing') {
    if (sim.stage === 'queued') {
      return { status: 'progress', label: 'Queued' };
    }
    return { status: 'progress', label: Math.round(sim.progress || 0) + '%' };
  }
  if (sim.status === 'validated') {
    return { status: 'validated', label: 'Validated' };
  }
  if (sim.status === 'failed') {
    return { status: 'failed', label: 'Failed' };
  }
  if (sim.status === 'lost') {
    return { status: 'failed', label: 'Lost' };
  }
  return { status: 'draft', label: 'Draft' };
}

/** Has this simulation finished processing (a report exists)? */
export function isFinished(sim) {
  return (
    (sim.status === 'validated' ||
      sim.status === 'failed' ||
      sim.status === 'lost') &&
    sim.hasResults !== false
  );
}

/** Text of a map's status badge. */
export const MAP_STATUS_LABELS = {
  ready: 'Ready',
  preparing: 'Preparing',
  failed: 'Failed',
};

/**
 * mapDetails(map)
 * The grey line under a map's name:
 *   ready     → "2.4 km² · 0.5 m/px · 2,140 tiles"
 *   preparing → "Building the search index · 72%"
 *   failed    → the reason from the workstation
 */
export function mapDetails(map) {
  if (map.status === 'preparing') {
    if (map.stage === 'queued' && map.queuePosition) {
      return 'Waiting in line (' + map.queuePosition + ')';
    }
    return (
      (map.stageLabel || 'Preparing') +
      ' · ' +
      Math.round(map.progress || 0) +
      '%'
    );
  }
  if (map.status === 'failed') {
    return map.note || 'Preparation failed';
  }
  const parts = [];
  if (map.area !== undefined && map.area !== null) {
    parts.push(Number(map.area).toFixed(1) + ' km²');
  }
  if (map.resolution) {
    parts.push(Number(map.resolution).toFixed(1) + ' m/px');
  }
  if (map.tiles) {
    parts.push(
      map.tiles.toLocaleString('en-US') +
        (map.tiles === 1 ? ' tile' : ' tiles'),
    );
  }
  return parts.join(' · ');
}
