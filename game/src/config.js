// Harbor Hustle Kart Cup: the numbers and names the rest of the game reads.
// One harbour-side circuit, eight karts, three laps, four items.

export const VIEW_W = 1280;
export const VIEW_H = 720;
export const TOTAL_LAPS = 3;
export const TRACK_HALF = 92;          // half the asphalt width, world units
export const KART_RADIUS = 17;

// Centre-line control points, clockwise from the start straight (bottom).
// The loop is a rounded blob with a tight hairpin up top and a fast kink
// on the right. A dirt cut joins the hairpin legs; see SHORTCUT below.
export const TRACK_POINTS = [
  [0, 774], [594, 819], [1098, 756], [1494, 576],
  [1629, 216], [1476, -162], [1080, -270], [846, -594],
  [450, -756], [36, -648], [-162, -324], [-576, -414],
  [-1008, -270], [-1260, 72], [-1152, 468], [-720, 720],
];

// Dirt cut across the hairpin: drive it and you skip the top loop, but it
// is narrow, bumpy and slows you unless you hit both boost pads clean.
export const SHORTCUT = { from: [981, -369], to: [99, -603], half: 40 };

export const BOOST_PADS = [
  { at: 0.315, lane: 0 }, { at: 0.585, lane: -30 }, { at: 0.86, lane: 25 },
];

// Item box rows, as a fraction of the lap plus lane offsets.
export const ITEM_ROWS = [
  { at: 0.16, lanes: [-48, 0, 48] },
  { at: 0.44, lanes: [-48, 0, 48] },
  { at: 0.71, lanes: [-48, 0, 48] },
  { at: 0.93, lanes: [-48, 0, 48] },
];

export const ITEMS = {
  chili:  { name: 'Turbo Chili',  short: 'CHILI',  color: '#e63b2e', blurb: 'big boost, right now' },
  coconut:{ name: 'Coconut',      short: 'COCONUT',color: '#8a5a33', blurb: 'lob it at the kart ahead' },
  soap:   { name: 'Soap Slick',   short: 'SOAP',   color: '#7fd4e8', blurb: 'drop it, watch them spin' },
  bubble: { name: 'Bubble Shield',short: 'BUBBLE', color: '#b7a6f2', blurb: 'blocks one hit' },
};

export const RACERS = [
  { name: 'You',   color: '#ffb400', dark: '#c47f00', helmet: '#fff3d6', skill: 1.0 },
  { name: 'Mina',  color: '#e63b2e', dark: '#a8231a', helmet: '#ffd9d4', skill: 0.985 },
  { name: 'Bimo',  color: '#2e9be6', dark: '#1a6ca8', helmet: '#d8f0ff', skill: 0.972 },
  { name: 'Sari',  color: '#37b24d', dark: '#237a35', helmet: '#e2ffe8', skill: 0.96 },
  { name: 'Dodi',  color: '#9b5de5', dark: '#6d34b8', helmet: '#f0e4ff', skill: 0.95 },
  { name: 'Rani',  color: '#f15bb5', dark: '#b82e82', helmet: '#ffe3f3', skill: 0.94 },
  { name: 'Joko',  color: '#00b8a9', dark: '#00796f', helmet: '#d9fff9', skill: 0.93 },
  { name: 'Tuti',  color: '#f4f1de', dark: '#b8b29a', helmet: '#e63b2e', skill: 0.918 },
];

export const KEYS_HELP = [
  ['W / Up', 'accelerate'], ['S / Down', 'brake + reverse'],
  ['A D / Arrows', 'steer'], ['Shift', 'drift (charge a boost)'],
  ['Space / E / Click', 'use item'], ['Hold mouse', 'steer toward pointer'],
  ['P', 'pause'], ['R', 'restart race'], ['M', 'mute'],
];
