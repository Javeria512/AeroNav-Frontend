/**
 * DataContext.js
 * ---------------------------------------------------------------
 * Keeps the workstation's data in ONE place for every screen:
 *   connection  → 'connecting' | 'online' | 'offline'
 *   health      → backend info (device cpu/cuda, version, ...)
 *   maps        → offline maps
 *   simulations → every simulation (newest first)
 *   settings    → defaults for new simulations (Settings screen)
 *
 * How it stays up to date ("polling"):
 *   It asks the workstation again every 2 seconds while a map is
 *   preparing or a simulation is processing, and every 10 seconds
 *   otherwise. When the app is in the background it stops asking.
 *
 * It also:
 *   - remembers the Lab PC address (Settings → Workstation),
 *   - builds the notification list for the bell on Home,
 *   - shows a short message when a run or a map finishes
 *     (if "Processing finished" notifications are on).
 *
 * Usage inside a screen:
 *   const { maps, simulations, refresh } = useData();
 */
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { AppState } from 'react-native';
import {
  getServerAddress,
  setServerAddress,
  normalizeAddress,
} from '../api/client';
import * as aeronav from '../api/aeronav';
import { loadValue, saveValue } from '../utils/storage';
import { buildNotifications, findFinishedWork } from '../utils/notifications';

const DataContext = createContext(null);

const FAST_POLL = 2000; // something is running
const SLOW_POLL = 10000; // nothing is running
const OFFLINE_POLL = 5000; // workstation not reachable

export function DataProvider({ children }) {
  const [connection, setConnection] = useState('connecting');
  const [connectionError, setConnectionError] = useState('');
  const [address, setAddress] = useState(getServerAddress());
  const [health, setHealth] = useState(null);
  const [maps, setMaps] = useState([]);
  const [simulations, setSimulations] = useState([]);
  const [settings, setSettings] = useState(null);
  const [loaded, setLoaded] = useState(false); // first load finished?

  // Notifications (bell on Home)
  const [lastReadAt, setLastReadAt] = useState(0);
  const [notifyWhenDone, setNotifyWhenDone] = useState(true);
  const [announcement, setAnnouncement] = useState(null);

  // Values that the polling loop reads without restarting itself
  const previous = useRef({ maps: null, simulations: null });
  const notifyRef = useRef(true);
  notifyRef.current = notifyWhenDone;
  const timerRef = useRef(null);
  const appActive = useRef(true);

  /**
   * refresh()
   * Loads health, maps, simulations and settings from the workstation.
   * Returns true when the workstation answered.
   */
  const refresh = useCallback(async () => {
    try {
      const [newHealth, newMaps, newSims, newSettings] = await Promise.all([
        aeronav.getHealth(),
        aeronav.listMaps(),
        aeronav.listSimulations(),
        aeronav.getSettings(),
      ]);

      // Something finished since the last check? Tell the user.
      if (notifyRef.current && previous.current.maps) {
        const message = findFinishedWork(previous.current, {
          maps: newMaps,
          simulations: newSims,
        });
        if (message) {
          setAnnouncement({ message, id: Date.now() });
        }
      }
      previous.current = { maps: newMaps, simulations: newSims };

      setHealth(newHealth);
      setMaps(newMaps);
      setSimulations(newSims);
      setSettings(newSettings);
      setConnection('online');
      setConnectionError('');
      return true;
    } catch (error) {
      setConnection('offline');
      setConnectionError(error.message);
      return false;
    } finally {
      setLoaded(true);
    }
  }, []);

  // ---------- Polling loop ----------
  const isBusy =
    maps.some(m => m.status === 'preparing') ||
    simulations.some(s => s.status === 'processing');
  const busyRef = useRef(false);
  busyRef.current = isBusy;

  const scheduleNext = useCallback(
    online => {
      clearTimeout(timerRef.current);
      if (!appActive.current) {
        return; // the app is in the background: stop asking
      }
      let wait = SLOW_POLL;
      if (!online) {
        wait = OFFLINE_POLL;
      } else if (busyRef.current) {
        wait = FAST_POLL;
      }
      timerRef.current = setTimeout(async () => {
        const ok = await refresh();
        scheduleNext(ok);
      }, wait);
    },
    [refresh],
  );

  /**
   * refreshNow()
   * Loads everything at once (after an action) and restarts the timer.
   */
  const refreshNow = useCallback(async () => {
    const ok = await refresh();
    scheduleNext(ok);
    return ok;
  }, [refresh, scheduleNext]);

  // Start: read the saved address and preferences, then load data
  useEffect(() => {
    async function start() {
      const savedAddress = await loadValue('serverAddress', null);
      if (savedAddress) {
        setServerAddress(savedAddress);
        setAddress(getServerAddress());
      }
      setLastReadAt(await loadValue('notificationsReadAt', 0));
      setNotifyWhenDone(await loadValue('notifyWhenDone', true));
      refreshNow();
    }
    start();
    return () => clearTimeout(timerRef.current);
  }, [refreshNow]);

  // Pause polling in the background, refresh when the app comes back
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      appActive.current = state === 'active';
      if (appActive.current) {
        refreshNow();
      } else {
        clearTimeout(timerRef.current);
      }
    });
    return () => subscription.remove();
  }, [refreshNow]);

  // Poll faster as soon as something starts running
  useEffect(() => {
    if (isBusy) {
      scheduleNext(true);
    }
  }, [isBusy, scheduleNext]);

  // ---------- Actions used by the screens ----------

  /**
   * changeAddress(text)
   * Saves a new Lab PC address and checks it at once.
   * Returns true when the workstation answered at the new address.
   */
  async function changeAddress(text) {
    const newAddress = normalizeAddress(text);
    setServerAddress(newAddress);
    setAddress(newAddress);
    await saveValue('serverAddress', newAddress);
    previous.current = { maps: null, simulations: null };
    setConnection('connecting');
    return refreshNow();
  }

  async function saveSettings(values) {
    const saved = await aeronav.saveSettings(values);
    setSettings(saved);
    return saved;
  }

  async function markNotificationsRead() {
    const now = Date.now();
    setLastReadAt(now);
    await saveValue('notificationsReadAt', now);
  }

  async function changeNotifyWhenDone(value) {
    setNotifyWhenDone(value);
    await saveValue('notifyWhenDone', value);
  }

  /** The map with this id (or null). */
  function findMap(id) {
    return maps.find(m => m.id === id) || null;
  }

  /** The simulation with this id (or null). */
  function findSimulation(id) {
    return simulations.find(s => s.id === id) || null;
  }

  const notifications = buildNotifications(maps, simulations);
  const unreadCount = notifications.filter(n => n.time > lastReadAt).length;

  const value = {
    // data
    connection,
    connectionError,
    address,
    health,
    maps,
    simulations,
    settings,
    loaded,
    notifications,
    unreadCount,
    notifyWhenDone,
    announcement,
    // actions
    refresh: refreshNow,
    changeAddress,
    saveSettings,
    markNotificationsRead,
    changeNotifyWhenDone,
    clearAnnouncement: () => setAnnouncement(null),
    findMap,
    findSimulation,
  };

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

/**
 * useData()
 * Gives a screen everything listed in `value` above.
 */
export function useData() {
  return useContext(DataContext);
}
