/**
 * format.js
 * ---------------------------------------------------------------
 * Turns numbers and dates from the workstation into short texts
 * for the screens ("1.8 GB", "02:41", "30 Sep 2026", ...).
 */

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

/**
 * formatDate(text, withYear)
 * "2026-09-30" or "2026-09-30T08:45:53+00:00" → "30 Sep 2026" (or "30 Sep").
 */
export function formatDate(text, withYear = true) {
  if (!text) {
    return '';
  }
  const [year, month, day] = text.slice(0, 10).split('-').map(Number);
  if (!year || !month || !day) {
    return text;
  }
  const short = day + ' ' + MONTHS[month - 1];
  return withYear ? short + ' ' + year : short;
}

/**
 * timeAgo(isoText)
 * How long ago something happened: "just now", "5 min ago",
 * "2 h ago", "Yesterday", "3 days ago", or the date.
 */
export function timeAgo(isoText) {
  const time = Date.parse(isoText);
  if (!time) {
    return '';
  }
  const minutes = Math.floor((Date.now() - time) / 60000);
  if (minutes < 1) {
    return 'just now';
  }
  if (minutes < 60) {
    return minutes + ' min ago';
  }
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return hours + ' h ago';
  }
  const days = Math.floor(hours / 24);
  if (days === 1) {
    return 'Yesterday';
  }
  if (days < 7) {
    return days + ' days ago';
  }
  return formatDate(isoText);
}

/**
 * formatClock(seconds, withTenths)
 * 161.2 → "02:41" (or "02:41.2" when withTenths is true).
 */
export function formatClock(seconds, withTenths = false) {
  const s = Math.max(0, seconds || 0);
  const minutes = Math.floor(s / 60);
  const rest = s - minutes * 60;
  let text = String(minutes).padStart(2, '0') + ':';
  if (withTenths) {
    text += rest.toFixed(1).padStart(4, '0');
  } else {
    text += String(Math.floor(rest)).padStart(2, '0');
  }
  return text;
}

/**
 * formatDuration(seconds)
 * Time left / time taken: 45 → "45 s", 130 → "2 min 10 s", 4000 → "1 h 7 min".
 */
export function formatDuration(seconds) {
  if (seconds === null || seconds === undefined || !isFinite(seconds)) {
    return '—';
  }
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) {
    return s + ' s';
  }
  const minutes = Math.floor(s / 60);
  if (minutes < 60) {
    return minutes + ' min ' + (s % 60) + ' s';
  }
  return Math.floor(minutes / 60) + ' h ' + (minutes % 60) + ' min';
}

/**
 * formatBytes(bytes)
 * 1800000000 → "1.8 GB", 40000000 → "40 MB", 2048 → "2 KB".
 */
export function formatBytes(bytes) {
  if (!bytes && bytes !== 0) {
    return '';
  }
  if (bytes >= 1e9) {
    return (bytes / 1e9).toFixed(1) + ' GB';
  }
  if (bytes >= 1e6) {
    return Math.round(bytes / 1e6) + ' MB';
  }
  return Math.max(1, Math.round(bytes / 1e3)) + ' KB';
}

/** 6440 → "6,440" */
export function withCommas(number) {
  return Math.round(number || 0)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/**
 * formatNumber(value, digits)
 * Shows a setting value without useless zeros: 20 → "20", 1.5 → "1.5".
 */
export function formatNumber(value, digits = 1) {
  if (value === null || value === undefined || value === '') {
    return '—';
  }
  const number = Number(value);
  if (Number.isInteger(number)) {
    return String(number);
  }
  return String(Number(number.toFixed(digits)));
}
