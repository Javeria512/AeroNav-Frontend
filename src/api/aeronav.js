/**
 * aeronav.js
 * ---------------------------------------------------------------
 * One small function for every workstation endpoint the app uses.
 * Screens call these instead of writing URLs themselves, so all the
 * URLs live in one file. (Full list: docs/knowledge-base/04-api-reference.md)
 *
 * Every function returns a Promise and throws ApiError on failure.
 */
import { api, uploadFile } from './client';

// encodeURIComponent keeps ids and file names safe inside a URL
const enc = encodeURIComponent;

// ---------- System ----------
export const getHealth = () => api.get('/health');
export const getSettings = () => api.get('/settings');
export const saveSettings = values => api.put('/settings', values);
export const getDefaultSettings = () => api.get('/settings/defaults');
export const searchPlace = text =>
  api.get('/geocode?q=' + enc(text) + '&limit=5');

// ---------- Maps ----------
export const listMaps = () => api.get('/maps');
export const getMap = id => api.get('/maps/' + enc(id));
export const renameMap = (id, name) => api.patch('/maps/' + enc(id), { name });
export const deleteMap = id => api.del('/maps/' + enc(id));
export const retryMap = id => api.post('/maps/' + enc(id) + '/retry');
// body: { name, resolution, bounds: { north, south, west, east } }
export const estimateMap = body => api.post('/maps/estimate', body);
export const downloadMap = body => api.post('/maps/download', body);
export const uploadMap = (file, name, onProgress, cancelRef) =>
  uploadFile(
    '/maps/upload?name=' + enc(name) + '&filename=' + enc(file.name),
    file,
    onProgress,
    cancelRef,
  );
export const uploadMapAgain = (id, file, onProgress, cancelRef) =>
  uploadFile(
    '/maps/' + enc(id) + '/upload?filename=' + enc(file.name),
    file,
    onProgress,
    cancelRef,
  );

// ---------- Videos and GPS logs ----------
export const listVideos = () => api.get('/videos');
export const uploadVideo = (file, onProgress, cancelRef) =>
  uploadFile(
    '/videos/upload?filename=' + enc(file.name),
    file,
    onProgress,
    cancelRef,
  );
export const listGpsLogs = () => api.get('/gpslogs');
export const uploadGpsLog = (file, onProgress, cancelRef) =>
  uploadFile(
    '/gpslogs/upload?filename=' + enc(file.name),
    file,
    onProgress,
    cancelRef,
  );

// ---------- Simulations ----------
export const listSimulations = () => api.get('/simulations');
export const getSimulation = id => api.get('/simulations/' + enc(id));
// body: { name, mapId, videoId, gpsLogId, altitude, fov, points, start }
export const createSimulation = body => api.post('/simulations', body);
export const updateSimulation = (id, body) =>
  api.put('/simulations/' + enc(id), body);
export const renameSimulation = (id, name) =>
  api.patch('/simulations/' + enc(id), { name });
export const deleteSimulation = id => api.del('/simulations/' + enc(id));
export const runSimulation = id => api.post('/simulations/' + enc(id) + '/run');
export const cancelSimulation = id =>
  api.post('/simulations/' + enc(id) + '/cancel');
export const getProgress = (id, since) =>
  api.get('/simulations/' + enc(id) + '/progress?since=' + (since || 0));
export const getReport = id => api.get('/simulations/' + enc(id) + '/report');
export const getTrack = id => api.get('/simulations/' + enc(id) + '/track');

// ---------- Picture and download links (used with apiUrl) ----------
export const basemapTilePath = (z, x, y) =>
  '/api/basemap/' + z + '/' + x + '/' + y + '.jpg';
export const liveImagePath = (id, name, version) =>
  '/api/simulations/' + enc(id) + '/live/' + name + '.jpg?n=' + version;
export const framePath = (id, k) =>
  '/api/simulations/' + enc(id) + '/frames/' + k + '.jpg';
export const exportPaths = id => ({
  report: '/api/simulations/' + enc(id) + '/export',
  csv: '/api/simulations/' + enc(id) + '/track.csv',
  kml: '/api/simulations/' + enc(id) + '/track.kml',
});
