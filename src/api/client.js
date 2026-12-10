/**
 * client.js
 * ---------------------------------------------------------------
 * Talks to the AERONAV workstation (the FastAPI backend on the Lab PC).
 *
 * Every request goes to   <server address>/api/<path>
 * for example             http://10.0.2.2:8000/api/maps
 *
 * The server address:
 *   - Android emulator → http://10.0.2.2:8000  (10.0.2.2 is the computer
 *     that runs the emulator, so this reaches a backend on 127.0.0.1)
 *   - iOS simulator    → http://127.0.0.1:8000
 *   - A real phone     → the Lab PC's Wi-Fi address, e.g. http://192.168.1.20:8000
 *     (change it in Settings → Workstation; the backend must then be
 *     started with:  .\run.ps1 -BindHost 0.0.0.0)
 *
 * What this file gives the rest of the app:
 *   api.get / api.post / api.put / api.patch / api.del  → JSON requests
 *   uploadFile(path, file, onProgress)                 → sends a whole file
 *   apiUrl('/api/maps/x/thumb.jpg')                     → full URL for <Image>
 *   setServerAddress / getServerAddress                 → change the Lab PC address
 *   ApiError                                            → the error every request throws
 */
import { DeviceEventEmitter, NativeModules, Platform } from 'react-native';

// The address used until the user saves another one in Settings
export const DEFAULT_SERVER_ADDRESS =
  Platform.OS === 'android' ? 'http://10.0.2.2:8000' : 'http://127.0.0.1:8000';

// How long a normal request may take before we give up (milliseconds)
const REQUEST_TIMEOUT = 15000;

let serverAddress = DEFAULT_SERVER_ADDRESS;

/**
 * ApiError
 * Thrown when a request fails. It has:
 *   message → a sentence that can be shown on screen
 *   status  → HTTP status (404, 409, 422 ...) or 0 when the
 *             workstation could not be reached at all
 */
export class ApiError extends Error {
  constructor(message, status, data) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

/**
 * normalizeAddress(text)
 * Cleans what the user typed: "192.168.1.20:8000/" → "http://192.168.1.20:8000"
 */
export function normalizeAddress(text) {
  let address = (text || '').trim();
  if (!address) {
    return DEFAULT_SERVER_ADDRESS;
  }
  if (!/^https?:\/\//i.test(address)) {
    address = 'http://' + address;
  }
  // Remove a trailing "/" or "/api" so we never build ".../api/api/..."
  return address.replace(/\/+$/, '').replace(/\/api$/i, '');
}

export function setServerAddress(address) {
  serverAddress = normalizeAddress(address);
}

export function getServerAddress() {
  return serverAddress;
}

/**
 * apiUrl(path)
 * Records from the backend contain picture links like
 * "/api/maps/f7/thumb.jpg?v=12". An <Image> needs the full URL.
 */
export function apiUrl(path) {
  if (!path) {
    return null;
  }
  if (/^https?:\/\//i.test(path)) {
    return path;
  }
  return serverAddress + path;
}

/**
 * errorMessage(data, status)
 * The backend sends errors as {"detail": "text"} or
 * {"detail": {"message": "text", ...}}. This picks the text.
 */
function errorMessage(data, status) {
  const detail = data && data.detail;
  if (typeof detail === 'string') {
    return detail;
  }
  if (detail && detail.message) {
    return detail.message;
  }
  if (typeof data === 'string' && data) {
    return data;
  }
  return 'The workstation answered with an error (' + status + ').';
}

/** Reads a response body as JSON (or plain text when it is not JSON). */
function parseBody(text) {
  if (!text) {
    return null;
  }
  try {
    return JSON.parse(text);
  } catch (error) {
    return text;
  }
}

/**
 * request(method, path, body)
 * Sends one JSON request and returns the parsed answer.
 * Throws ApiError when the workstation cannot be reached or answers
 * with an error status.
 */
async function request(method, path, body) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);
  const options = { method, signal: controller.signal, headers: {} };
  if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }

  let response;
  try {
    response = await fetch(serverAddress + '/api' + path, options);
  } catch (error) {
    throw new ApiError(
      'Cannot reach the workstation at ' +
        serverAddress +
        '. Check that the backend is running and the address in Settings.',
      0,
    );
  } finally {
    clearTimeout(timer);
  }

  const data = parseBody(await response.text());
  if (!response.ok) {
    throw new ApiError(
      errorMessage(data, response.status),
      response.status,
      data,
    );
  }
  return data;
}

// The short functions the screens use
export const api = {
  get: path => request('GET', path),
  post: (path, body = {}) => request('POST', path, body),
  put: (path, body) => request('PUT', path, body),
  patch: (path, body) => request('PATCH', path, body),
  del: path => request('DELETE', path),
};

/**
 * uploadFile(path, file, onProgress, cancelRef)
 * Sends a whole file (video, GPS log or GeoTIFF) as the raw request
 * body, which is what the backend expects
 * (Content-Type: application/octet-stream, file name in the URL).
 *
 *   file       → { uri, name, size } from the file picker
 *   onProgress → called with a number from 0 to 1 while sending
 *   cancelRef  → optional { current } object; we put a function in it
 *                that stops the upload (used by a "Cancel" button)
 *
 * The file is streamed from the phone, so a big video is never loaded
 * into memory:
 *   - Android: our small native module (android/.../FileUploadModule.kt).
 *     React Native's own XMLHttpRequest upload is very slow on Android
 *     (it writes one byte at a time) and reports wrong progress.
 *   - iOS and the Jest tests: XMLHttpRequest with a { uri } body.
 */
export function uploadFile(path, file, onProgress, cancelRef) {
  const url = serverAddress + '/api' + path;
  if (Platform.OS === 'android' && NativeModules.FileUpload) {
    return uploadWithNativeModule(url, file, onProgress, cancelRef);
  }
  return uploadWithXhr(url, file, onProgress, cancelRef);
}

/** The message when the upload could not reach the workstation. */
function unreachableError() {
  return new ApiError(
    'The upload stopped: the workstation at ' +
      serverAddress +
      ' could not be reached.',
    0,
  );
}

// Each native upload gets its own number, so progress events and
// cancel() find the right upload
let nextUploadId = 1;

/** Android: upload with FileUploadModule (see uploadFile above). */
async function uploadWithNativeModule(url, file, onProgress, cancelRef) {
  const id = nextUploadId++;
  const subscription = DeviceEventEmitter.addListener(
    'FileUploadProgress',
    event => {
      if (event.id === id && onProgress && event.total > 0) {
        onProgress(Math.min(1, event.sent / event.total));
      }
    },
  );
  if (cancelRef) {
    cancelRef.current = () => NativeModules.FileUpload.cancel(id);
  }

  let answer;
  try {
    answer = await NativeModules.FileUpload.upload(
      id,
      url,
      file.uri,
      file.size || 0,
    );
  } catch (error) {
    if (error.code === 'cancelled') {
      throw new ApiError('Upload cancelled.', -1);
    }
    throw unreachableError();
  } finally {
    subscription.remove();
  }

  const data = parseBody(answer.body);
  if (answer.status < 200 || answer.status >= 300) {
    throw new ApiError(errorMessage(data, answer.status), answer.status, data);
  }
  return data;
}

/** iOS and tests: upload with XMLHttpRequest and a { uri } body. */
function uploadWithXhr(url, file, onProgress, cancelRef) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url);
    xhr.setRequestHeader('Content-Type', 'application/octet-stream');

    xhr.upload.onprogress = event => {
      // Some phones do not know the total; the picker told us the size
      const total = event.total > 0 ? event.total : file.size;
      if (onProgress && total > 0) {
        onProgress(Math.min(1, event.loaded / total));
      }
    };

    xhr.onload = () => {
      const data = parseBody(xhr.responseText);
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(data);
      } else {
        reject(new ApiError(errorMessage(data, xhr.status), xhr.status, data));
      }
    };
    xhr.onerror = () => reject(unreachableError());
    xhr.onabort = () => reject(new ApiError('Upload cancelled.', -1));

    if (cancelRef) {
      cancelRef.current = () => xhr.abort();
    }
    xhr.send({ uri: file.uri });
  });
}
