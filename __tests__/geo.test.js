/**
 * geo.test.js
 * Checks the map maths used to place points on the map previews.
 * Run with:  npm test
 */
import {
  toFraction,
  fromFraction,
  isInside,
  distanceInMeters,
  routeLength,
  bearing,
  defaultRoutePoints,
  pointLabels,
  latLngToUtm,
  formatCoordinates,
} from '../src/utils/geo';

// A small area in Islamabad (like a real map record's "geo")
const BOUNDS = { north: 33.73, south: 33.7, west: 73.03, east: 73.07 };

test('corners of the map are fractions 0 and 1', () => {
  const topLeft = toFraction(BOUNDS, BOUNDS.north, BOUNDS.west);
  const bottomRight = toFraction(BOUNDS, BOUNDS.south, BOUNDS.east);
  expect(topLeft.x).toBeCloseTo(0);
  expect(topLeft.y).toBeCloseTo(0);
  expect(bottomRight.x).toBeCloseTo(1);
  expect(bottomRight.y).toBeCloseTo(1);
});

test('fromFraction is the opposite of toFraction (Mercator, not linear)', () => {
  const point = { lat: 33.7155, lng: 73.0461 };
  const f = toFraction(BOUNDS, point.lat, point.lng);
  const back = fromFraction(BOUNDS, f.x, f.y);
  expect(back.lat).toBeCloseTo(point.lat, 6);
  expect(back.lng).toBeCloseTo(point.lng, 6);
});

test('isInside knows points on and off the map', () => {
  expect(isInside(BOUNDS, { lat: 33.71, lng: 73.05 })).toBe(true);
  expect(isInside(BOUNDS, { lat: 33.8, lng: 73.05 })).toBe(false);
});

test('distance and route length in metres', () => {
  // 0.001° of latitude is about 111 m
  const a = { lat: 33.7, lng: 73.05 };
  const b = { lat: 33.701, lng: 73.05 };
  expect(distanceInMeters(a, b)).toBeGreaterThan(110);
  expect(distanceInMeters(a, b)).toBeLessThan(112);
  expect(routeLength([a, b, a])).toBeCloseTo(2 * distanceInMeters(a, b));
});

test('bearing: north is 0°, east is 90°', () => {
  const here = { lat: 33.7, lng: 73.05 };
  expect(bearing(here, { lat: 33.71, lng: 73.05 })).toBeCloseTo(0, 3);
  expect(bearing(here, { lat: 33.7, lng: 73.06 })).toBeCloseTo(90, 1);
});

test('default route has a start and a destination inside the map', () => {
  const points = defaultRoutePoints({ geo: BOUNDS });
  expect(points.map(p => p.type)).toEqual(['start', 'destination']);
  points.forEach(p => expect(isInside(BOUNDS, p)).toBe(true));
  expect(defaultRoutePoints(null)).toEqual([]);
});

test('point labels: S, 1, 2, D', () => {
  const labels = pointLabels([
    { type: 'start' },
    { type: 'checkpoint' },
    { type: 'checkpoint' },
    { type: 'destination' },
  ]);
  expect(labels.map(l => l.marker)).toEqual(['S', '1', '2', 'D']);
  expect(labels[2].label).toBe('Checkpoint 2');
});

test('UTM: the central meridian of zone 43 has easting 500 000 m', () => {
  const utm = latLngToUtm(0, 75);
  expect(utm.zone).toBe(43);
  expect(utm.easting).toBeCloseTo(500000, 0);
  expect(utm.northing).toBeCloseTo(0, 0);
});

test('coordinates are shown as decimal or UTM', () => {
  const point = { lat: 33.72157, lng: 73.04893 };
  expect(formatCoordinates(point, 'Decimal')).toBe('33.72157, 73.04893');
  expect(formatCoordinates(point, 'UTM 43N')).toMatch(/^43N \d+ E · \d+ N$/);
  expect(formatCoordinates(null)).toBe('—');
});
