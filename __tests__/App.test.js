/**
 * App.test.js
 * A simple "smoke test": checks that the whole app (all providers,
 * navigation and the Home screen) renders without crashing.
 * Run it with:  npm test
 */
import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import App from '../App';

test('renders correctly', async () => {
  let renderer;
  await ReactTestRenderer.act(() => {
    renderer = ReactTestRenderer.create(<App />);
  });
  // Remove the app again so nothing keeps running after the test
  await ReactTestRenderer.act(() => {
    renderer.unmount();
  });
});
