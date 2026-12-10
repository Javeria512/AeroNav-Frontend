/**
 * App.test.js
 * 1. A simple "smoke test": the whole app (all providers, navigation
 *    and the Home screen) renders without crashing, also when the
 *    workstation cannot be reached.
 * 2. With a fake workstation (fake fetch answers) the Home screen
 *    shows the maps and simulations it sends.
 * Run it with:  npm test
 */
import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import App from '../App';

// The first render loads every screen and icon: slow on a laptop CPU
jest.setTimeout(60000);

const MAP = {
  id: 'map-1',
  name: 'Islamabad F-7',
  status: 'ready',
  progress: 100,
  area: 2.4,
  resolution: 0.5,
  tiles: 120,
  geo: { north: 33.73, south: 33.7, west: 73.03, east: 73.07 },
  image: '/api/maps/map-1/preview.jpg',
  thumb: '/api/maps/map-1/thumb.jpg',
  previewWidth: 800,
  previewHeight: 600,
  usedBy: 1,
  request: { kind: 'download' },
  createdAt: '2026-09-30T08:00:00+00:00',
  readyAt: '2026-09-30T08:05:00+00:00',
};

const SIMULATION = {
  id: 'sim-1',
  name: 'F-7 checkpoint route',
  mapId: 'map-1',
  status: 'validated',
  hasResults: true,
  progress: null,
  date: '2026-09-30',
  createdAt: '2026-09-30T08:10:00+00:00',
  finishedAt: '2026-09-30T08:20:00+00:00',
  altitude: 120,
  fov: 84,
  points: [],
  summary: { title: 'Route validated', message: 'All good.' },
};

/** Fake workstation: answers by the end of the URL. */
function fakeWorkstation(url) {
  let body = null;
  if (url.endsWith('/api/health')) {
    body = { status: 'ok', version: '1.0.0', device: 'cpu' };
  } else if (url.endsWith('/api/maps')) {
    body = [MAP];
  } else if (url.endsWith('/api/simulations')) {
    body = [SIMULATION];
  } else if (url.endsWith('/api/settings')) {
    body = { checkpointRadius: 20, coordinates: 'Decimal' };
  }
  return Promise.resolve({
    ok: body !== null,
    status: body !== null ? 200 : 404,
    text: () =>
      Promise.resolve(JSON.stringify(body || { detail: 'Not found' })),
  });
}

/** Every text shown on screen, as one list of strings. */
function allTexts(renderer) {
  const texts = [];
  renderer.root
    .findAll(node => node.type === 'Text')
    .forEach(node => {
      const parts = [].concat(node.props.children);
      texts.push(parts.filter(p => typeof p === 'string').join(''));
    });
  return texts;
}

/** Lets the pending promises (fetch answers) finish. */
async function settle() {
  for (let i = 0; i < 5; i++) {
    await ReactTestRenderer.act(() => new Promise(r => setTimeout(r, 0)));
  }
}

test('renders correctly when the workstation is offline', async () => {
  let renderer;
  await ReactTestRenderer.act(() => {
    renderer = ReactTestRenderer.create(<App />);
  });
  await settle();
  // Remove the app again so nothing keeps running after the test
  await ReactTestRenderer.act(() => {
    renderer.unmount();
  });
});

test('Home shows the data of the workstation', async () => {
  global.fetch = jest.fn(fakeWorkstation);
  let renderer;
  await ReactTestRenderer.act(() => {
    renderer = ReactTestRenderer.create(<App />);
  });
  await settle();
  const texts = allTexts(renderer);
  expect(texts).toContain('F-7 checkpoint route');
  expect(global.fetch).toHaveBeenCalledWith(
    expect.stringContaining('/api/simulations'),
    expect.anything(),
  );
  await ReactTestRenderer.act(() => {
    renderer.unmount();
  });
});
