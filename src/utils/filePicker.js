/**
 * filePicker.js
 * ---------------------------------------------------------------
 * Opens the phone's file chooser so the user can pick a drone video,
 * a GPS log or a GeoTIFF map to upload to the workstation.
 *
 * Library: @react-native-documents/picker
 *   pick() opens the system "Files" screen and returns the chosen
 *   file: { uri, name, size, type }. The uri can be streamed by
 *   uploadFile() (src/api/client.js) without loading it into memory.
 *
 * Usage:
 *   const file = await pickFile('video');   // null if the user cancelled
 */
import {
  pick,
  types,
  errorCodes,
  isErrorWithCode,
} from '@react-native-documents/picker';

// What each kind of file may be: the system filter + allowed extensions
const KINDS = {
  video: {
    filter: [types.video],
    extensions: ['.mp4', '.mov'],
    hint: 'Choose an MP4 or MOV video.',
  },
  gpsLog: {
    filter: [types.allFiles], // .srt has no standard file type
    extensions: ['.srt', '.csv'],
    hint: 'Choose a DJI .SRT file or a .CSV file (t, lat, lon).',
  },
  geotiff: {
    filter: [types.allFiles], // some phones do not know image/tiff
    extensions: ['.tif', '.tiff'],
    hint: 'Choose a GeoTIFF file (.tif or .tiff).',
  },
};

/**
 * pickFile(kind)
 * kind: 'video' | 'gpsLog' | 'geotiff'
 * Returns { uri, name, size } or null when the user cancelled.
 * Throws an Error with a readable message for a wrong file type.
 */
export async function pickFile(kind) {
  const rules = KINDS[kind];
  let result;
  try {
    [result] = await pick({ type: rules.filter, allowMultiSelection: false });
  } catch (error) {
    if (
      isErrorWithCode(error) &&
      error.code === errorCodes.OPERATION_CANCELED
    ) {
      return null; // the user closed the chooser
    }
    throw error;
  }

  const name = result.name || 'file';
  const lowerName = name.toLowerCase();
  const allowed = rules.extensions.some(ext => lowerName.endsWith(ext));
  if (!allowed) {
    throw new Error('“' + name + '” cannot be used. ' + rules.hint);
  }
  return { uri: result.uri, name, size: result.size || 0 };
}
