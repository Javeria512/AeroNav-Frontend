/**
 * geo.js
 * ---------------------------------------------------------------
 * Small helpers for map coordinates (latitude / longitude).
 *
 * Every offline map on the workstation has a preview picture in
 * Web Mercator (EPSG:3857), north up, plus its lat/lng bounds:
 *   map.geo = { north, south, west, east }
 *
 * Longitude is linear across the picture. Latitude is NOT linear:
 * it follows the Mercator formula (mercY). With these helpers a
 * position drawn on the preview is exact.
 *
 * The same maths is used by the web front-end (Web Frontend/src/utils/geo.js).
 */

const DEG = Math.PI / 180;

/**
 * mercY(lat)
 * The Mercator "y" value of a latitude. Only differences are used.
 */
export function mercY(lat) {
  const clamped = Math.max(-85.05112878, Math.min(85.05112878, lat));
  return Math.log(Math.tan(Math.PI / 4 + (clamped * DEG) / 2));
}

/** The opposite of mercY(). */
function latFromMercY(y) {
  return (2 * Math.atan(Math.exp(y)) - Math.PI / 2) / DEG;
}

/**
 * toFraction(bounds, lat, lng)
 * Where a lat/lng lies on a map picture, as fractions:
 *   { x: 0 (left) .. 1 (right), y: 0 (top) .. 1 (bottom) }
 */
export function toFraction(bounds, lat, lng) {
  const { north, south, west, east } = bounds;
  const x = (lng - west) / (east - west);
  const y = (mercY(north) - mercY(lat)) / (mercY(north) - mercY(south));
  return { x, y };
}

/**
 * fromFraction(bounds, x, y)
 * The opposite: a position on the picture (fractions) → { lat, lng }.
 */
export function fromFraction(bounds, x, y) {
  const { north, south, west, east } = bounds;
  const lng = west + x * (east - west);
  const my = mercY(north) - y * (mercY(north) - mercY(south));
  return { lat: latFromMercY(my), lng };
}

/** Is a point inside the bounds? */
export function isInside(bounds, point) {
  return (
    point.lat <= bounds.north &&
    point.lat >= bounds.south &&
    point.lng >= bounds.west &&
    point.lng <= bounds.east
  );
}

/**
 * distanceInMeters(a, b)
 * Straight-line distance on the ground between two { lat, lng }
 * points (haversine formula, the backend uses the same one).
 */
export function distanceInMeters(a, b) {
  const R = 6371000; // Earth radius in metres
  const dLat = (b.lat - a.lat) * DEG;
  const dLng = (b.lng - a.lng) * DEG;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * DEG) * Math.cos(b.lat * DEG) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Total length of a route (array of points) in metres. */
export function routeLength(points) {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += distanceInMeters(points[i - 1], points[i]);
  }
  return total;
}

/**
 * bearing(a, b)
 * Direction from a to b in degrees clockwise from north (0 – 360).
 */
export function bearing(a, b) {
  const y = Math.sin((b.lng - a.lng) * DEG) * Math.cos(b.lat * DEG);
  const x =
    Math.cos(a.lat * DEG) * Math.sin(b.lat * DEG) -
    Math.sin(a.lat * DEG) *
      Math.cos(b.lat * DEG) *
      Math.cos((b.lng - a.lng) * DEG);
  return (Math.atan2(y, x) / DEG + 360) % 360;
}

/**
 * defaultRoutePoints(map)
 * A start and a destination for a new route on a map. The user
 * then moves them where they belong.
 */
export function defaultRoutePoints(map) {
  if (!map || !map.geo) {
    return [];
  }
  const start = fromFraction(map.geo, 0.38, 0.6);
  const destination = fromFraction(map.geo, 0.62, 0.4);
  return [
    { id: 'start', type: 'start', lat: start.lat, lng: start.lng },
    {
      id: 'destination',
      type: 'destination',
      lat: destination.lat,
      lng: destination.lng,
    },
  ];
}

/**
 * pointLabels(points)
 * Names and short markers of the route points, in order:
 *   [{ label: 'Start', marker: 'S' }, { label: 'Checkpoint 1', marker: '1' }, ...]
 */
export function pointLabels(points) {
  let checkpointNumber = 0;
  return points.map(p => {
    if (p.type === 'start') {
      return { label: 'Start', marker: 'S' };
    }
    if (p.type === 'destination') {
      return { label: 'Destination', marker: 'D' };
    }
    checkpointNumber += 1;
    return {
      label: 'Checkpoint ' + checkpointNumber,
      marker: String(checkpointNumber),
    };
  });
}

// ---------------------------------------------------------------
// UTM coordinates (Settings → Coordinates → "UTM 43N")
// Standard WGS84 formulas (Snyder, "Map Projections – A Working Manual").
// ---------------------------------------------------------------
export function latLngToUtm(lat, lng) {
  const a = 6378137; // WGS84 equator radius
  const f = 1 / 298.257223563; // WGS84 flattening
  const k0 = 0.9996; // UTM scale factor
  const e2 = f * (2 - f);
  const ep2 = e2 / (1 - e2);
  const zone = Math.floor((lng + 180) / 6) + 1;
  const lng0 = ((zone - 1) * 6 - 180 + 3) * DEG; // central meridian
  const phi = lat * DEG;
  const lambda = lng * DEG;
  const N = a / Math.sqrt(1 - e2 * Math.sin(phi) ** 2);
  const T = Math.tan(phi) ** 2;
  const C = ep2 * Math.cos(phi) ** 2;
  const A = Math.cos(phi) * (lambda - lng0);
  const M =
    a *
    ((1 - e2 / 4 - (3 * e2 ** 2) / 64 - (5 * e2 ** 3) / 256) * phi -
      ((3 * e2) / 8 + (3 * e2 ** 2) / 32 + (45 * e2 ** 3) / 1024) *
        Math.sin(2 * phi) +
      ((15 * e2 ** 2) / 256 + (45 * e2 ** 3) / 1024) * Math.sin(4 * phi) -
      ((35 * e2 ** 3) / 3072) * Math.sin(6 * phi));
  const easting =
    k0 *
      N *
      (A +
        ((1 - T + C) * A ** 3) / 6 +
        ((5 - 18 * T + T ** 2 + 72 * C - 58 * ep2) * A ** 5) / 120) +
    500000;
  let northing =
    k0 *
    (M +
      N *
        Math.tan(phi) *
        (A ** 2 / 2 +
          ((5 - T + 9 * C + 4 * C ** 2) * A ** 4) / 24 +
          ((61 - 58 * T + T ** 2 + 600 * C - 330 * ep2) * A ** 6) / 720));
  if (lat < 0) {
    northing += 10000000; // southern hemisphere
  }
  return { zone, hemisphere: lat >= 0 ? 'N' : 'S', easting, northing };
}

/**
 * formatCoordinates(point, format)
 *   'Decimal' → "33.72157, 73.04893"
 *   'UTM 43N' → "43N 311263 E · 3733393 N"
 */
export function formatCoordinates(point, format = 'Decimal') {
  if (!point || point.lat === undefined || point.lat === null) {
    return '—';
  }
  if (format === 'UTM 43N') {
    const utm = latLngToUtm(point.lat, point.lng);
    return (
      utm.zone +
      utm.hemisphere +
      ' ' +
      Math.round(utm.easting) +
      ' E · ' +
      Math.round(utm.northing) +
      ' N'
    );
  }
  return point.lat.toFixed(5) + ', ' + point.lng.toFixed(5);
}

// ---------------------------------------------------------------
// Web Mercator tiles (the satellite basemap on "Select area").
// At zoom z the whole world is 256 × 2^z pixels wide.
// ---------------------------------------------------------------
export const TILE_SIZE = 256;

/** World pixel position of a lat/lng at zoom z. */
export function worldPixel(lat, lng, z) {
  const size = TILE_SIZE * 2 ** z;
  const x = ((lng + 180) / 360) * size;
  const y = (0.5 - mercY(lat) / (2 * Math.PI)) * size;
  return { x, y };
}

/** The opposite of worldPixel(). */
export function worldToLatLng(x, y, z) {
  const size = TILE_SIZE * 2 ** z;
  const lng = (x / size) * 360 - 180;
  const lat = latFromMercY((0.5 - y / size) * 2 * Math.PI);
  return { lat, lng };
}
