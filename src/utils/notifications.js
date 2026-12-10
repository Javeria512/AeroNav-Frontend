/**
 * notifications.js
 * ---------------------------------------------------------------
 * The workstation has no separate "notifications" list. Instead we
 * build it from the records it already sends:
 *   - a simulation that finished (finishedAt) → "Processing finished"
 *     or "Validation failed"
 *   - a map that became ready (readyAt)       → "Map ready"
 *   - a map that failed                       → "Map failed"
 *
 * Each notification: { id, type: 'success'|'error'|'info', title, body, time }
 * where time is a number (milliseconds) used for sorting and for
 * "unread" (newer than the last time the user pressed "Mark all as read").
 */

const MAX_NOTIFICATIONS = 8;

/**
 * buildNotifications(maps, simulations)
 * Returns the newest notifications first.
 */
export function buildNotifications(maps, simulations) {
  const list = [];

  simulations.forEach(sim => {
    const time = Date.parse(sim.finishedAt || '');
    if (!time) {
      return;
    }
    if (sim.status === 'validated') {
      list.push({
        id: 'sim-' + sim.id,
        type: 'success',
        title: 'Processing finished',
        body: sim.name + ' · route validated',
        time,
      });
    } else if (sim.status === 'failed' || sim.status === 'lost') {
      const reason =
        (sim.summary && sim.summary.title) || sim.note || 'validation failed';
      list.push({
        id: 'sim-' + sim.id,
        type: 'error',
        title: 'Validation failed',
        body: sim.name + ' · ' + reason,
        time,
      });
    }
  });

  maps.forEach(map => {
    if (map.status === 'ready') {
      const time = Date.parse(map.readyAt || '');
      if (time) {
        list.push({
          id: 'map-' + map.id,
          type: 'info',
          title: 'Map ready',
          body: map.name + ' can be used in a simulation',
          time,
        });
      }
    } else if (map.status === 'failed') {
      const time = Date.parse(map.updatedAt || map.createdAt || '');
      if (time) {
        list.push({
          id: 'map-' + map.id,
          type: 'error',
          title: 'Map failed',
          body: map.name + ' · ' + (map.note || 'preparation failed'),
          time,
        });
      }
    }
  });

  list.sort((a, b) => b.time - a.time);
  return list.slice(0, MAX_NOTIFICATIONS);
}

/**
 * findFinishedWork(before, after)
 * Compares two loads of data. If a simulation stopped processing or
 * a map stopped preparing in between, returns a short message for the
 * user (otherwise null).
 */
export function findFinishedWork(before, after) {
  for (const sim of after.simulations) {
    const old = before.simulations.find(s => s.id === sim.id);
    if (old && old.status === 'processing' && sim.status !== 'processing') {
      if (sim.status === 'validated') {
        return sim.name + ' · route validated';
      }
      if (sim.status === 'failed' || sim.status === 'lost') {
        return sim.name + ' · validation failed';
      }
    }
  }
  for (const map of after.maps) {
    const old = before.maps.find(m => m.id === map.id);
    if (old && old.status === 'preparing' && map.status !== 'preparing') {
      return map.status === 'ready'
        ? 'Map ready · ' + map.name
        : 'Map failed · ' + map.name;
    }
  }
  return null;
}
