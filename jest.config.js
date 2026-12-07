// jest.config.js
// Settings for the automatic tests (run them with: npm test)
module.exports = {
  preset: '@react-native/jest-preset',
  // These libraries are shipped as modern JavaScript, so Jest must
  // translate (transform) them before running the tests.
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?|@react-navigation|react-native-screens|react-native-safe-area-context|react-native-svg|lucide-react-native)/)',
  ],
  // Use the CommonJS build of the icon library inside tests
  moduleNameMapper: {
    '^lucide-react-native$':
      '<rootDir>/node_modules/lucide-react-native/dist/cjs/lucide-react-native.js',
  },
  setupFiles: ['./jest.setup.js'],
};
