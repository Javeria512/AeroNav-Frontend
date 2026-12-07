// jest.setup.js
// Runs before the tests. Native libraries do not exist inside Jest,
// so we replace them with the "mock" versions they provide.
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);
