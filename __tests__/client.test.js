/**
 * client.test.js
 * Checks the API client: address cleaning, picture URLs and how
 * workstation errors become readable messages.
 */
import {
  api,
  apiUrl,
  ApiError,
  normalizeAddress,
  setServerAddress,
  getServerAddress,
} from '../src/api/client';

/** A fake fetch() answer with a status and a JSON body. */
function answer(status, body) {
  return Promise.resolve({
    ok: status >= 200 && status < 300,
    status,
    text: () => Promise.resolve(body === undefined ? '' : JSON.stringify(body)),
  });
}

beforeEach(() => {
  setServerAddress('http://10.0.2.2:8000');
});

test('addresses typed by the user are cleaned', () => {
  expect(normalizeAddress('192.168.1.20:8000/')).toBe(
    'http://192.168.1.20:8000',
  );
  expect(normalizeAddress('http://lab-pc:8000/api')).toBe('http://lab-pc:8000');
  expect(normalizeAddress('  https://x.test  ')).toBe('https://x.test');
});

test('picture links get the server address', () => {
  expect(apiUrl('/api/maps/f7/thumb.jpg')).toBe(
    'http://10.0.2.2:8000/api/maps/f7/thumb.jpg',
  );
  expect(apiUrl('https://elsewhere.test/a.jpg')).toBe(
    'https://elsewhere.test/a.jpg',
  );
  expect(apiUrl(null)).toBe(null);
});

test('GET goes to <address>/api/<path> and returns the JSON', async () => {
  global.fetch = jest.fn(() => answer(200, [{ id: 'f7' }]));
  const maps = await api.get('/maps');
  expect(maps).toEqual([{ id: 'f7' }]);
  expect(global.fetch.mock.calls[0][0]).toBe('http://10.0.2.2:8000/api/maps');
});

test('POST sends a JSON body', async () => {
  global.fetch = jest.fn(() => answer(200, { ok: true }));
  await api.post('/simulations', { name: 'Test' });
  const options = global.fetch.mock.calls[0][1];
  expect(options.method).toBe('POST');
  expect(options.headers['Content-Type']).toBe('application/json');
  expect(JSON.parse(options.body)).toEqual({ name: 'Test' });
});

test('{"detail": "text"} errors become the message', async () => {
  global.fetch = jest.fn(() => answer(409, { detail: 'Choose a map.' }));
  await expect(api.get('/x')).rejects.toMatchObject({
    message: 'Choose a map.',
    status: 409,
  });
});

test('{"detail": {"message": ...}} errors keep the field errors', async () => {
  global.fetch = jest.fn(() =>
    answer(422, {
      detail: {
        message: 'Some values are not valid.',
        errors: { checkpointRadius: 'Use a value from 1 to 200.' },
      },
    }),
  );
  let error;
  try {
    await api.put('/settings', { checkpointRadius: 900 });
  } catch (e) {
    error = e;
  }
  expect(error).toBeInstanceOf(ApiError);
  expect(error.message).toBe('Some values are not valid.');
  expect(error.data.detail.errors.checkpointRadius).toMatch('1 to 200');
});

test('an unreachable workstation gives status 0 and a clear message', async () => {
  global.fetch = jest.fn(() =>
    Promise.reject(new Error('Network request failed')),
  );
  await expect(api.get('/health')).rejects.toMatchObject({ status: 0 });
  expect(getServerAddress()).toBe('http://10.0.2.2:8000');
});
