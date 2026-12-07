/**
 * mockData.js
 * ---------------------------------------------------------------
 * Sample data shown in the app, copied from the AERONAV designs.
 *
 * This is only the FRONTEND, so there is no server yet.
 * Later, when the workstation (Lab PC) API is ready, you can replace
 * these arrays with real data fetched from it — the screens will
 * keep working because they only read these fields.
 */
import images from '../assets/images';

// ---------- Home screen: the 4 numbers at the top ----------
export const homeStats = [
  { label: 'SIMULATIONS', value: '24', sub: '3 this week' },
  { label: 'VALIDATED', value: '79', unit: '%', sub: '19 of 24' },
  {
    label: 'MEDIAN ERROR',
    value: '13.6',
    unit: 'm',
    sub: 'Target 25 m',
    subColor: 'green',
  },
  { label: 'MAPS READY', value: '5', unit: '/ 6', sub: '1 preparing' },
];

// ---------- The draft simulation the user can continue ----------
export const draftSimulation = {
  name: 'Margalla Road short route',
  step: 2,
  stepName: 'Map & route',
  image: images.mapF7,
};

// ---------- Projects (every simulation) ----------
// status can be: 'validated' | 'progress' | 'failed' | 'draft'
export const projects = [
  {
    id: '1',
    name: 'F-7 Markaz to Blue Area',
    place: 'Islamabad F-7',
    date: '30 Sep 2026',
    shortDate: '30 Sep',
    status: 'validated',
    image: images.mapF7,
  },
  {
    id: '2',
    name: 'G-9 loop survey',
    place: 'Islamabad G-9',
    date: '29 Sep 2026',
    shortDate: '29 Sep',
    status: 'progress',
    progress: 64,
    image: images.mapSaddar,
  },
  {
    id: '3',
    name: 'Saddar to Chaklala',
    place: 'Rawalpindi Saddar',
    date: '27 Sep 2026',
    shortDate: '27 Sep',
    status: 'validated',
    image: images.mapF6,
  },
  {
    id: '4',
    name: 'E-11 test flight 2',
    place: 'Islamabad E-11',
    date: '26 Sep 2026',
    shortDate: '26 Sep',
    status: 'failed',
    image: images.mapI8,
  },
  {
    id: '5',
    name: 'Margalla Road short route',
    place: 'Islamabad F-7',
    date: '24 Sep 2026',
    shortDate: '24 Sep',
    status: 'draft',
    image: images.mapG9,
  },
  {
    id: '6',
    name: 'Sector F-6 survey',
    place: 'Islamabad F-6',
    date: '21 Sep 2026',
    shortDate: '21 Sep',
    status: 'failed',
    image: images.mapE11,
  },
  {
    id: '7',
    name: 'I-8 test flight',
    place: 'Islamabad I-8',
    date: '18 Sep 2026',
    shortDate: '18 Sep',
    status: 'validated',
    image: images.mapF7,
  },
  {
    id: '8',
    name: 'Saddar to Chaklala (first run)',
    place: 'Rawalpindi Saddar',
    date: '15 Sep 2026',
    shortDate: '15 Sep',
    status: 'validated',
    image: images.mapF6,
  },
];

// Home shows only these three under "RECENT"
export const recentProjects = [projects[0], projects[1], projects[3]];

// ---------- Offline maps ----------
// status can be: 'ready' | 'preparing' | 'failed'
export const maps = [
  {
    id: 'f7',
    name: 'Islamabad F-7',
    details: '2.4 km² · 0.5 m/px · 2,140 tiles',
    status: 'ready',
    image: images.mapF7,
  },
  {
    id: 'g9',
    name: 'Islamabad G-9',
    details: '3.1 km² · 0.5 m/px · 2,760 tiles',
    status: 'ready',
    image: images.mapG9,
  },
  {
    id: 'e11',
    name: 'Islamabad E-11',
    details: '2.8 km² · 0.5 m/px · Building index 72%',
    status: 'preparing',
    image: images.mapE11,
  },
  {
    id: 'saddar',
    name: 'Rawalpindi Saddar',
    details: '4.0 km² · 0.6 m/px · 2,480 tiles',
    status: 'ready',
    image: images.mapF6,
  },
  {
    id: 'f6',
    name: 'Islamabad F-6',
    details: '2.2 km² · 0.5 m/px · 1,960 tiles',
    status: 'ready',
    image: images.mapSaddar,
  },
  {
    id: 'i8',
    name: 'Islamabad I-8',
    details: '5.6 km² · 0.3 m/px · No location data in file',
    status: 'failed',
    image: images.mapI8,
  },
];

// ---------- Notifications (bell icon on Home) ----------
// type can be: 'success' | 'error' | 'info'
export const notifications = [
  {
    id: 'n1',
    type: 'success',
    title: 'Processing finished',
    body: 'F-7 Markaz to Blue Area · route validated',
    time: '2 h ago',
  },
  {
    id: 'n2',
    type: 'error',
    title: 'Validation failed',
    body: 'E-11 test flight 2 · localization lost at 03:12',
    time: 'Yesterday',
  },
  {
    id: 'n3',
    type: 'info',
    title: 'Map ready',
    body: 'Islamabad F-6 can be used in a simulation',
    time: '2 days ago',
  },
];

// ---------- New simulation · Route: the planned points ----------
// x and y are positions on the map picture (0 = left/top, 1 = right/bottom)
export const routePoints = [
  {
    id: 'S',
    label: 'Start',
    coords: '33.7216, 73.0507',
    x: 0.07,
    y: 0.25,
  },
  {
    id: '1',
    label: 'Checkpoint 1',
    coords: '33.7187, 73.0530',
    distance: '+387 m',
    x: 0.23,
    y: 0.42,
  },
  {
    id: '2',
    label: 'Checkpoint 2',
    coords: '33.7168, 73.0573',
    distance: '+453 m',
    x: 0.57,
    y: 0.68,
  },
  {
    id: 'D',
    label: 'Destination',
    coords: '33.7155, 73.0623',
    distance: '+481 m',
    x: 0.95,
    y: 0.85,
  },
];

// Maps the user can choose from in the "Choose map" sheet
export const routeMapChoices = [
  'Islamabad F-7',
  'Islamabad G-9',
  'Islamabad F-6',
];

// ---------- New simulation · Processing: the 4 stages ----------
// state can be: 'done' | 'active' | 'waiting'
export const processingStages = [
  {
    title: 'Prepare frames',
    subtitle: 'Scaled, rotated north-up',
    state: 'done',
    value: '00:41',
  },
  {
    title: 'Find map area',
    subtitle: 'Finds the matching map area',
    state: 'done',
    value: '01:58',
  },
  {
    title: 'Localize frames',
    subtitle: 'Matches each frame to the map',
    state: 'active',
    value: '62%',
  },
  {
    title: 'Track and fuse',
    subtitle: 'Smooths the flight path',
    state: 'waiting',
    value: 'Waiting',
  },
];

// ---------- Report: the 4 numbers and the checks ----------
export const reportStats = [
  {
    label: 'CHECKPOINTS',
    value: '2',
    unit: '/ 2',
    sub: 'All reached',
    subColor: 'green',
  },
  { label: 'DESTINATION ERROR', value: '6.1', unit: 'm', sub: 'Limit 20 m' },
  {
    label: 'MAX OFF ROUTE',
    value: '68',
    unit: 'm',
    sub: 'At 02:52',
    subColor: 'amber',
  },
  { label: 'MEDIAN ERROR', value: '13.6', unit: 'm', sub: 'Target 25 m' },
];

export const reportChecks = [
  {
    title: 'Destination reached',
    subtitle: '6.1 m from target · limit 20 m',
  },
  { title: 'All checkpoints reached', subtitle: '2 of 2, in order' },
  {
    title: 'Recovered from deviation',
    subtitle: 'Off route 55 s · replanned once',
  },
  {
    title: 'Position accuracy',
    subtitle: 'Median 13.6 m vs GPS · target 25 m',
  },
];
