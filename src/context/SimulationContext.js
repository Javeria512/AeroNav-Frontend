/**
 * SimulationContext.js
 * ---------------------------------------------------------------
 * Holds the simulation that is being created or edited in the
 * "New simulation" steps (1 Video → 2 Map & route → 3 Processing).
 *
 * draft = {
 *   id       → id on the workstation, or null while it is not saved yet
 *   name, altitude, fov   → texts from the Step 1 form
 *   video    → video record from the workstation (or null)
 *   gpsLog   → GPS log record (or null, it is optional)
 *   mapId    → the map chosen in Step 2
 *   points   → [{ id, type: 'start'|'checkpoint'|'destination', lat, lng }]
 * }
 *
 * Functions:
 *   startNew(mapId?)      → empty draft (optionally on a chosen map)
 *   openSimulation(sim)   → edit a saved simulation (e.g. a draft from Projects)
 *   updateDraft(changes)  → change some fields
 *   checkStep1()          → error text for Step 1, or '' when it is fine
 *   saveDraft()           → save on the workstation without starting
 *   startProcessing()     → save and start processing on the Lab PC
 *   discard()             → delete it on the workstation and clear the draft
 */
import React, { createContext, useContext, useState } from 'react';
import * as aeronav from '../api/aeronav';
import { useData } from './DataContext';
import { defaultRoutePoints } from '../utils/geo';

const SimulationContext = createContext(null);

// Allowed values (the backend checks the same ones)
export const ALTITUDE_RANGE = [20, 500];
export const FOV_RANGE = [30, 150];
export const MAX_CHECKPOINTS = 8;

/** A brand-new, empty draft. */
function emptyDraft(mapId = null) {
  return {
    id: null,
    name: '',
    altitude: '120',
    fov: '84',
    video: null,
    gpsLog: null,
    mapId,
    points: [],
  };
}

/** A draft filled from a saved simulation record. */
function draftFromRecord(sim) {
  return {
    id: sim.id,
    name: sim.name,
    altitude: String(sim.altitude),
    fov: String(sim.fov),
    video: sim.video || null,
    gpsLog: sim.gpsLog || null,
    mapId: sim.mapId,
    points: sim.points || [],
  };
}

export function SimulationProvider({ children }) {
  const { refresh, maps } = useData();
  const [draft, setDraft] = useState(emptyDraft());
  // true when the draft has changes that are not saved on the workstation
  const [unsaved, setUnsaved] = useState(false);

  function startNew(mapId = null) {
    setDraft(emptyDraft(mapId));
    setUnsaved(false);
  }

  function openSimulation(sim) {
    setDraft(draftFromRecord(sim));
    setUnsaved(false);
  }

  function updateDraft(changes) {
    setDraft(current => ({ ...current, ...changes }));
    setUnsaved(true);
  }

  /**
   * checkStep1()
   * Returns a message when something on Step 1 is missing or wrong.
   */
  function checkStep1() {
    if (!draft.video) {
      return 'Choose or upload the drone video first.';
    }
    if (!draft.name.trim()) {
      return 'Give the simulation a name.';
    }
    const altitude = Number(draft.altitude);
    if (
      !draft.altitude ||
      isNaN(altitude) ||
      altitude < ALTITUDE_RANGE[0] ||
      altitude > ALTITUDE_RANGE[1]
    ) {
      return 'Altitude: use a value from 20 to 500 m.';
    }
    const fov = Number(draft.fov);
    if (!draft.fov || isNaN(fov) || fov < FOV_RANGE[0] || fov > FOV_RANGE[1]) {
      return 'Camera FOV: use a value from 30 to 150°.';
    }
    return '';
  }

  /** The request body the backend expects (POST / PUT /api/simulations). */
  function requestBody(start) {
    return {
      name: draft.name.trim(),
      mapId: draft.mapId || '',
      videoId: draft.video ? draft.video.id : '',
      gpsLogId: draft.gpsLog ? draft.gpsLog.id : null,
      altitude: Number(draft.altitude),
      fov: Number(draft.fov),
      points: draft.points,
      start,
    };
  }

  /**
   * save(start)
   * Creates the simulation (first time) or updates it, then reloads
   * the lists. Returns the saved record. Throws ApiError on problems
   * (for example "Choose a map." or a point outside the map).
   */
  async function save(start) {
    const body = requestBody(start);
    // Saved from Step 1 before a map was chosen: use the first ready
    // map and a default route (the user can change both in Step 2)
    if (!body.mapId) {
      const readyMap = maps.find(m => m.status === 'ready');
      if (!readyMap) {
        throw new Error('Add a map first (Maps tab), then save.');
      }
      body.mapId = readyMap.id;
      body.points = defaultRoutePoints(readyMap);
      setDraft(current => ({
        ...current,
        mapId: body.mapId,
        points: body.points,
      }));
    }
    let record;
    if (draft.id) {
      record = await aeronav.updateSimulation(draft.id, body);
    } else {
      record = await aeronav.createSimulation(body);
    }
    setDraft(current => ({ ...current, id: record.id }));
    setUnsaved(false);
    await refresh();
    return record;
  }

  const saveDraft = () => save(false);
  const startProcessing = () => save(true);

  /** Deletes the saved simulation (if any) and clears the draft. */
  async function discard() {
    if (draft.id) {
      await aeronav.deleteSimulation(draft.id);
      await refresh();
    }
    startNew();
  }

  const value = {
    draft,
    unsaved,
    startNew,
    openSimulation,
    updateDraft,
    checkStep1,
    saveDraft,
    startProcessing,
    discard,
  };

  return (
    <SimulationContext.Provider value={value}>
      {children}
    </SimulationContext.Provider>
  );
}

export function useSimulation() {
  return useContext(SimulationContext);
}
