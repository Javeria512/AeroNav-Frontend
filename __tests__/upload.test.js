/**
 * upload.test.js
 * Checks uploadFile() on Android, where it uses our native module
 * (android/app/src/main/java/com/aeronav/FileUploadModule.kt).
 * The native module is replaced by a fake here.
 */
import { DeviceEventEmitter, NativeModules, Platform } from 'react-native';
import { uploadFile, setServerAddress } from '../src/api/client';

const FILE = { uri: 'content://picker/1', name: 'flight.mp4', size: 1000 };

beforeEach(() => {
  setServerAddress('http://10.0.2.2:8000');
  Platform.OS = 'android';
  NativeModules.FileUpload = { upload: jest.fn(), cancel: jest.fn() };
});

afterEach(() => {
  delete NativeModules.FileUpload;
});

test('sends the file with the native module and reports progress', async () => {
  NativeModules.FileUpload.upload.mockImplementation(async id => {
    // Progress of this upload, and of another upload (must be ignored)
    DeviceEventEmitter.emit('FileUploadProgress', {
      id,
      sent: 250,
      total: 1000,
    });
    DeviceEventEmitter.emit('FileUploadProgress', {
      id: id + 99,
      sent: 900,
      total: 1000,
    });
    return { status: 201, body: '{"id":"flight-1a2b3c"}' };
  });
  const progress = [];

  const record = await uploadFile('/videos?filename=flight.mp4', FILE, p =>
    progress.push(p),
  );

  expect(record).toEqual({ id: 'flight-1a2b3c' });
  expect(progress).toEqual([0.25]);
  const [, url, uri, size] = NativeModules.FileUpload.upload.mock.calls[0];
  expect(url).toBe('http://10.0.2.2:8000/api/videos?filename=flight.mp4');
  expect(uri).toBe('content://picker/1');
  expect(size).toBe(1000);
});

test('an error answer from the workstation becomes an ApiError', async () => {
  NativeModules.FileUpload.upload.mockResolvedValue({
    status: 422,
    body: '{"detail":"Choose an MP4 or MOV video."}',
  });
  await expect(uploadFile('/videos', FILE)).rejects.toMatchObject({
    message: 'Choose an MP4 or MOV video.',
    status: 422,
  });
});

test('Cancel stops the native upload', async () => {
  let rejectUpload;
  NativeModules.FileUpload.upload.mockImplementation(
    () =>
      new Promise((resolve, reject) => {
        rejectUpload = reject;
      }),
  );
  const cancelRef = { current: null };
  const running = uploadFile('/videos', FILE, null, cancelRef);

  cancelRef.current();
  expect(NativeModules.FileUpload.cancel).toHaveBeenCalled();
  rejectUpload(Object.assign(new Error('Canceled'), { code: 'cancelled' }));
  await expect(running).rejects.toMatchObject({ status: -1 });
});

test('a lost connection gives status 0', async () => {
  NativeModules.FileUpload.upload.mockRejectedValue(
    Object.assign(new Error('Failed to connect'), { code: 'network' }),
  );
  await expect(uploadFile('/videos', FILE)).rejects.toMatchObject({
    status: 0,
  });
});
