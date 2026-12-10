// jest.setup.js
/* global jest */
// Runs before the tests. Native libraries do not exist inside Jest,
// so we replace them with small "mock" versions.
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);

// Phone storage → a simple in-memory store
jest.mock('@react-native-async-storage/async-storage', () => {
  const store = new Map();
  return {
    __esModule: true,
    default: {
      getItem: async key => (store.has(key) ? store.get(key) : null),
      setItem: async (key, value) => {
        store.set(key, value);
      },
      removeItem: async key => {
        store.delete(key);
      },
    },
  };
});

// File picker → the user always cancels
jest.mock('@react-native-documents/picker', () => ({
  pick: jest.fn(async () => {
    const error = new Error('cancelled');
    error.code = 'OPERATION_CANCELED';
    throw error;
  }),
  types: { video: 'video/*', allFiles: '*/*' },
  errorCodes: { OPERATION_CANCELED: 'OPERATION_CANCELED' },
  isErrorWithCode: error => Boolean(error && error.code),
}));

// No workstation inside the tests: every request fails like "offline".
// A test can replace global.fetch with its own fake answers.
global.fetch = jest.fn(() =>
  Promise.reject(new Error('Network request failed')),
);
