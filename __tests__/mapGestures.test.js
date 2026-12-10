/**
 * mapGestures.test.js
 * Finger gestures on the two maps, with simulated touches:
 *   SlippyMap ("Select area"): one-finger drag, two-finger pinch,
 *     double tap, zoom limits, the + button (ref.zoomBy).
 *   MapPreview (Route / Replay / Report): tap → onPress with the right
 *     place, pinch zoom, drag, and the picture never leaves the box.
 * A phone cannot receive a scripted two-finger pinch over adb, so the
 * pinch maths is checked here.
 * Run it with:  npm test
 */
import React, { useState } from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Image } from 'react-native';
import SlippyMap, { viewOrigin } from '../src/components/SlippyMap';
import MapPreview from '../src/components/MapPreview';
import { ThemeProvider } from '../src/context/ThemeContext';
import { worldToLatLng } from '../src/utils/geo';

// ---------- Fake touch events (the box is at the page's top-left) ----------
let clock = 1000;

function touchEvent(fingers, lifted = false) {
  clock += 16;
  const first = fingers[0];
  const touches = fingers.map(f => ({ pageX: f.x, pageY: f.y }));
  return {
    nativeEvent: {
      pageX: first.x,
      pageY: first.y,
      locationX: first.x,
      locationY: first.y,
      touches: lifted ? [] : touches,
      changedTouches: touches,
    },
    // What PanResponder reads to work out its gestureState
    touchHistory: {
      numberActiveTouches: lifted ? 0 : fingers.length,
      indexOfSingleActiveTouch: 0,
      mostRecentTimeStamp: clock,
      touchBank: fingers.map(f => ({
        touchActive: !lifted,
        startPageX: f.x,
        startPageY: f.y,
        startTimeStamp: clock - 100,
        currentPageX: f.x,
        currentPageY: f.y,
        currentTimeStamp: clock,
        previousPageX: f.x,
        previousPageY: f.y,
        previousTimeStamp: clock - 16,
      })),
    },
  };
}

/** The view that has the gesture handlers. */
function responderOf(tree) {
  return tree.root.findAll(
    node => typeof node.props.onResponderGrant === 'function',
  )[0];
}

/** One finger down, moves, all fingers up. Each step is a list of fingers. */
function gesture(tree, steps) {
  const view = responderOf(tree);
  act(() => {
    view.props.onResponderGrant(touchEvent(steps[0]));
  });
  steps.slice(1).forEach(fingers => {
    act(() => {
      responderOf(tree).props.onResponderMove(touchEvent(fingers));
    });
  });
  act(() => {
    responderOf(tree).props.onResponderRelease(
      touchEvent(steps[steps.length - 1], true),
    );
  });
}

function layout(tree, width, height) {
  const box = tree.root.findAll(
    node => typeof node.props.onLayout === 'function',
  )[0];
  act(() => {
    box.props.onLayout({ nativeEvent: { layout: { width, height } } });
  });
}

const SIZE = 400;

/** The place under a point of the box. */
function placeAt(view, x, y) {
  const origin = viewOrigin(view.center, view.zoom, SIZE, SIZE);
  return worldToLatLng(origin.x + x, origin.y + y, view.zoom);
}

// ---------- SlippyMap ----------
describe('SlippyMap gestures', () => {
  let views;
  let mapRef;

  /** SlippyMap inside a screen that keeps the view in its state. */
  function Screen() {
    const [view, setView] = useState({
      center: { lat: 33.72, lng: 73.04 },
      zoom: 15,
    });
    mapRef = React.createRef();
    return (
      <SlippyMap
        ref={mapRef}
        center={view.center}
        zoom={view.zoom}
        height={SIZE}
        onChangeView={next => {
          views.push(next);
          setView(next);
        }}
      />
    );
  }

  function renderMap() {
    views = [];
    let tree;
    act(() => {
      tree = ReactTestRenderer.create(<Screen />);
    });
    layout(tree, SIZE, SIZE);
    return tree;
  }

  const START = { center: { lat: 33.72, lng: 73.04 }, zoom: 15 };

  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  test('one finger drags the map, the place under it follows', () => {
    const tree = renderMap();
    const before = placeAt(START, 200, 200);
    gesture(tree, [[{ x: 200, y: 200 }], [{ x: 250, y: 230 }]]);
    const last = views[views.length - 1];
    expect(last.zoom).toBe(15);
    const after = placeAt(last, 250, 230);
    expect(after.lat).toBeCloseTo(before.lat, 6);
    expect(after.lng).toBeCloseTo(before.lng, 6);
  });

  test('pinch: double finger distance = one zoom level more, middle stays', () => {
    const tree = renderMap();
    const before = placeAt(START, 200, 200);
    gesture(tree, [
      [{ x: 150, y: 200 }],
      [
        { x: 150, y: 200 },
        { x: 250, y: 200 },
      ],
      [
        { x: 100, y: 200 },
        { x: 300, y: 200 },
      ],
    ]);
    const last = views[views.length - 1];
    expect(last.zoom).toBeCloseTo(16, 6);
    const after = placeAt(last, 200, 200);
    expect(after.lat).toBeCloseTo(before.lat, 6);
    expect(after.lng).toBeCloseTo(before.lng, 6);
  });

  test('pinch in zooms out and stops at the lowest zoom', () => {
    const tree = renderMap();
    gesture(tree, [
      [{ x: 0, y: 200 }],
      [
        { x: 0, y: 200 },
        { x: 400, y: 200 },
      ],
      [
        { x: 199, y: 200 },
        { x: 201, y: 200 },
      ],
    ]);
    // 400 → 2 points is ~7.6 levels out; 15 - 7.6 is above the limit of 3
    expect(views[views.length - 1].zoom).toBeCloseTo(15 - Math.log2(200), 6);
    gesture(tree, [
      [{ x: 0, y: 200 }],
      [
        { x: 0, y: 200 },
        { x: 400, y: 200 },
      ],
      [
        { x: 199, y: 200 },
        { x: 201, y: 200 },
      ],
    ]);
    expect(views[views.length - 1].zoom).toBe(3);
  });

  test('double tap zooms in one level smoothly', () => {
    const tree = renderMap();
    gesture(tree, [[{ x: 100, y: 100 }]]);
    gesture(tree, [[{ x: 102, y: 101 }]]);
    act(() => {
      jest.advanceTimersByTime(2000);
    });
    expect(views.length).toBeGreaterThan(3); // several frames, not one jump
    expect(views[views.length - 1].zoom).toBe(16);
  });

  test('the + button goes to the next whole level', () => {
    const tree = renderMap();
    expect(tree).toBeTruthy();
    act(() => {
      mapRef.current.zoomBy(1);
    });
    act(() => {
      jest.advanceTimersByTime(2000);
    });
    expect(views[views.length - 1].zoom).toBe(16);
    expect(views[views.length - 1].center.lat).toBeCloseTo(33.72, 6);
  });

  test('a drag that stays still is not a move', () => {
    const tree = renderMap();
    gesture(tree, [[{ x: 200, y: 200 }], [{ x: 203, y: 202 }]]);
    expect(views.length).toBe(0);
  });
});

// ---------- MapPreview ----------
describe('MapPreview gestures', () => {
  const MAP = {
    image: '/api/maps/map-1/preview.jpg',
    geo: { north: 33.73, south: 33.7, west: 73.03, east: 73.07 },
    previewWidth: 1000,
    previewHeight: 1000,
  };

  function renderPreview(props) {
    let tree;
    act(() => {
      tree = ReactTestRenderer.create(
        <ThemeProvider>
          <MapPreview map={MAP} height={300} zoomable={true} {...props} />
        </ThemeProvider>,
      );
    });
    layout(tree, 300, 300);
    return tree;
  }

  function picture(tree) {
    const image = tree.root.findByType(Image);
    return Object.assign({}, ...[].concat(image.props.style));
  }

  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  test('a tap gives the place under the finger', () => {
    const onPress = jest.fn();
    const tree = renderPreview({ onPress });
    gesture(tree, [[{ x: 150, y: 150 }]]);
    expect(onPress).toHaveBeenCalledTimes(1);
    const place = onPress.mock.calls[0][0];
    expect(place.lng).toBeCloseTo(73.05, 6);
    expect(place.lat).toBeGreaterThan(33.7);
    expect(place.lat).toBeLessThan(33.73);
  });

  test('pinch zooms around the fingers, drag moves, the box stays covered', () => {
    const onPress = jest.fn();
    const tree = renderPreview({ onPress });
    expect(picture(tree).width).toBeCloseTo(300, 6); // zoom 1 covers the box
    gesture(tree, [
      [{ x: 100, y: 150 }],
      [
        { x: 100, y: 150 },
        { x: 200, y: 150 },
      ],
      [
        { x: 50, y: 150 },
        { x: 250, y: 150 },
      ],
    ]);
    let p = picture(tree);
    expect(p.width).toBeCloseTo(600, 6); // twice the distance = twice the size
    expect(p.left).toBeCloseTo(-150, 6); // the middle (150) stayed in place
    expect(onPress).not.toHaveBeenCalled();

    gesture(tree, [[{ x: 150, y: 150 }], [{ x: 100, y: 150 }]]);
    p = picture(tree);
    expect(p.left).toBeLessThan(-150); // moved left with the finger
    // Far to the left: stops at the right edge of the picture
    gesture(tree, [[{ x: 290, y: 150 }], [{ x: -900, y: 150 }]]);
    act(() => {
      jest.advanceTimersByTime(2000);
    });
    p = picture(tree);
    expect(p.left).toBeCloseTo(300 - 600, 6);
  });

  test('double tap zooms in when the map has no onPress', () => {
    const tree = renderPreview({});
    gesture(tree, [[{ x: 150, y: 150 }]]);
    gesture(tree, [[{ x: 151, y: 150 }]]);
    act(() => {
      jest.advanceTimersByTime(2000);
    });
    expect(picture(tree).width).toBeCloseTo(600, 3);
  });

  test('without zoomable or onPress the map leaves the finger to the page', () => {
    let tree;
    act(() => {
      tree = ReactTestRenderer.create(
        <ThemeProvider>
          <MapPreview map={MAP} height={300} />
        </ThemeProvider>,
      );
    });
    // The disabled Pressable never asks for the touch, so the
    // page can scroll over a map that only shows something.
    const handlers = tree.root.findAll(
      node => typeof node.props.onStartShouldSetResponder === 'function',
    );
    expect(handlers.length).toBeGreaterThan(0);
    handlers.forEach(node => {
      expect(
        node.props.onStartShouldSetResponder(touchEvent([{ x: 1, y: 1 }])),
      ).toBe(false);
    });
  });
});
