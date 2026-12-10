/**
 * format.test.js
 * Checks the small text helpers (dates, clock, sizes).
 */
import {
  formatDate,
  formatClock,
  formatDuration,
  formatBytes,
  withCommas,
  formatNumber,
} from '../src/utils/format';

test('dates', () => {
  expect(formatDate('2026-09-30')).toBe('30 Sep 2026');
  expect(formatDate('2026-09-30T08:45:53+00:00', false)).toBe('30 Sep');
  expect(formatDate('')).toBe('');
});

test('replay clock', () => {
  expect(formatClock(161.2)).toBe('02:41');
  expect(formatClock(161.2, true)).toBe('02:41.2');
  expect(formatClock(-5)).toBe('00:00');
});

test('durations', () => {
  expect(formatDuration(45)).toBe('45 s');
  expect(formatDuration(130)).toBe('2 min 10 s');
  expect(formatDuration(4000)).toBe('1 h 6 min');
  expect(formatDuration(null)).toBe('—');
});

test('file sizes and numbers', () => {
  expect(formatBytes(1800000000)).toBe('1.8 GB');
  expect(formatBytes(40000000)).toBe('40 MB');
  expect(formatBytes(2048)).toBe('2 KB');
  expect(withCommas(6440)).toBe('6,440');
  expect(formatNumber(20)).toBe('20');
  expect(formatNumber(1.5)).toBe('1.5');
});
