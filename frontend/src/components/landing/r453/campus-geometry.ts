// Original ULARA campus. The coordinate system is x (east), y (up), z (south).
export type Point = readonly [number, number, number];
export type Face = {
  points: readonly Point[];
  depthAnchor?: Point;
  material: 'roof' | 'wall' | 'side' | 'glass' | 'window' | 'metal' | 'garden' | 'rib';
};

const faces: Face[] = [];
const ground: { points: readonly Point[]; kind: 'lawn' | 'paving' | 'water' | 'court' }[] = [];
const paths: Point[][] = [];

function box(x: number, z: number, w: number, d: number, h: number, y = 0, clad: Face['material'] = 'wall') {
  const west = x - w / 2, east = x + w / 2, north = z - d / 2, south = z + d / 2;
  const top = y + h;
  faces.push({ material: clad === 'wall' ? 'roof' : clad, depthAnchor: [x, top, z], points: [[west, top, north], [east, top, north], [east, top, south], [west, top, south]] });
  faces.push({ material: clad, depthAnchor: [x, 0, south], points: [[west, y, south], [east, y, south], [east, top, south], [west, top, south]] });
  faces.push({ material: clad === 'wall' ? 'side' : clad, depthAnchor: [east, 0, z], points: [[east, y, north], [east, y, south], [east, top, south], [east, top, north]] });
}

function facade(x: number, z: number, w: number, d: number, y: number, h: number, bays: number, rows = 1) {
  const south = z + d / 2 + .035, east = x + w / 2 + .035;
  for (let row = 0; row < rows; row++) {
    const low = y + (row + .24) * h / rows, high = y + (row + .77) * h / rows;
    for (let bay = 0; bay < bays; bay++) {
      const left = x - w / 2 + (bay + .26) * w / bays, right = x - w / 2 + (bay + .73) * w / bays;
      faces.push({ depthAnchor: [x, 0, south], material: (bay + row * 2) % 5 === 1 ? 'window' : 'glass', points: [[left, low, south], [right, low, south], [right, high, south], [left, high, south]] });
    }
    for (let bay = 0; bay < Math.ceil(bays / 2); bay++) {
      const step = d / Math.ceil(bays / 2), near = z - d / 2 + (bay + .27) * step, far = z - d / 2 + (bay + .74) * step;
      faces.push({ depthAnchor: [east, 0, z], material: (bay + row) % 4 === 0 ? 'window' : 'glass', points: [[east, low, near], [east, low, far], [east, high, far], [east, high, near]] });
    }
  }
}

function ribs(x: number, z: number, w: number, d: number, y: number, spacing: number) {
  for (let xx = x - w / 2 + spacing; xx < x + w / 2; xx += spacing) {
    faces.push({ material: 'rib', depthAnchor: [x, y, z], points: [
      [xx, y, z - d / 2], [xx + .09, y, z - d / 2], [xx + .09, y, z + d / 2], [xx, y, z + d / 2],
    ] });
  }
}

function parcel(x: number, z: number, w: number, d: number, kind: (typeof ground)[number]['kind']) {
  ground.push({ kind, points: [[x - w / 2, .03, z - d / 2], [x + w / 2, .03, z - d / 2], [x + w / 2, .03, z + d / 2], [x - w / 2, .03, z + d / 2]] });
}
function path(...positions: [number, number][]) {
  paths.push(positions.map(([x, z]) => [x, .08, z]));
}

// Library, with a layered roof, rooftop reading room and glazed south arcade.
box(-24, -18, 29, 19, 9.8);
facade(-24, -18, 29, 19, .8, 8.2, 12, 3);
box(-24, -18, 30.2, 20.1, .65, 9.8);
box(-28, -21, 12, 9, 3.1, 10.45, 'glass');
box(-28, -21, 13.8, 10, .6, 13.55);
ribs(-28, -21, 12.7, 9.4, 14.18, 1.1);
ribs(-24, -18, 29.2, 19.3, 10.48, 1.6);
for (let i = 0; i < 9; i++) box(-36 + i * 3, -5.5, .42, .42, 3.8, 0, 'metal');
box(-24, -6, 29.7, 4.4, .56, 3.8);

// Two stepped lecture blocks frame the forum. Sawtooth-level roofs give the low camera a distinct profile.
box(23, -16, 28, 22, 6.8);
facade(23, -16, 28, 22, .9, 5.8, 11, 2);
box(20, -18, 20, 14, 3.35, 6.8);
facade(20, -18, 20, 14, 7, 3, 8);
box(16, -21, 10, 8, 1.7, 10.15);
ribs(20, -18, 19.4, 13.2, 10.18, 1.5);
ribs(16, -21, 9.6, 7.5, 11.88, 1.1);
box(37, -18, 6, 15, 8.25);
facade(37, -18, 6, 15, .8, 6.9, 3, 2);
box(24, -2.9, 15, 4, 3.8, 0, 'glass');
box(24, -2.7, 16.4, 5.4, .55, 3.8);

// Research wing, residence courts and the amphitheatre.
for (const [x, z, w, d, h] of [[-39, 12, 13, 22, 5.4], [-23, 21, 17, 21, 5.9], [40, 17, 13, 24, 5.7], [22, 27, 19, 12, 6.2]] as const) {
  box(x, z, w, d, h);
  facade(x, z, w, d, .62, h - 1, 7, 2);
  box(x, z, w + .45, d + .6, .35, h);
  ribs(x, z, w - .7, d - .6, h + .38, 1.7);
}
for (let i = 0; i < 5; i++) box(18, 4 + i * 1.5, 13 - i * .6, 1.4, .28 + i * .22, 0, 'metal');

// Walkways, garden terraces and a shallow water court (no streets or vehicles).
parcel(0, 0, 97, 69, 'lawn');
parcel(1, 2, 18, 63, 'paving');
parcel(0, -1, 92, 8, 'paving');
parcel(-1, 17, 43, 10, 'paving');
parcel(1, -13, 8.4, 17, 'water');
parcel(2, 13, 12.8, 18, 'court');
parcel(-21, 7, 15, 7, 'court');
parcel(28, 12, 15, 8, 'court');

path([0, 34], [0, 17], [0, 3], [0, -1], [-17, -1], [-23, -6]);
path([0, 17], [15, 17], [29, 17], [37, 17]);
path([0, 3], [11, 3], [20, 3], [24, -3]);
path([0, 17], [-11, 17], [-18, 17], [-20, 23]);
path([0, -1], [0, -24], [-5, -30]);

// Flat-faced olive trees are part of the scene geometry, not a bitmap overlay.
for (const [x, z] of [[-44,-30],[-33,-31],[-19,-30],[-35,-4],[-11,-7],[-12,7],[-25,6],[-28,7],[-14,16],[-12,22],[-6,30],[11,32],[11,24],[12,8],[26,11],[32,10],[35,9],[45,1],[42,-30],[25,-30],[8,-28],[-7,-28],[-48,2],[-49,20],[-49,29],[49,22],[49,29]] as const) {
  box(x, z, .27, .28, 1.35, 0, 'metal');
  faces.push({ material: 'garden', points: [[x, 4, z], [x + 1.5, 1.1, z], [x, 1.1, z + 1.5]] });
  faces.push({ material: 'garden', points: [[x, 4, z], [x, 1.1, z + 1.5], [x - 1.5, 1.1, z]] });
  faces.push({ material: 'garden', points: [[x, 4, z], [x + 1.5, 1.1, z], [x, 1.1, z - 1.5]] });
}

export const CAMPUS_FACES: readonly Face[] = faces;
export const CAMPUS_PARCELS = ground;
export const CAMPUS_PATHS: readonly (readonly Point[])[] = paths;
export const CAMPUS_TAGS = [
  { point: [-24, 14, -17], label: 'ROOM A-12 · 09:30', from: .23, dx: -74, dy: -31 },
  { point: [23, 12, -12], label: 'QUIZ 04', from: .39, dx: 41, dy: -28 },
  { point: [1, .2, 8], label: 'GRADE POSTED', from: .59, dx: 46, dy: 16 },
] satisfies readonly { point: Point; label: string; from: number; dx: number; dy: number }[];

// Survey lines sit on existing roofs and courtyards, so they stay seated as
// the camera moves rather than floating in screen space.
const architecture: Point[][] = [
  [[-37.5, 10.49, -23], [-37.5, 10.49, -12], [-11, 10.49, -12], [-11, 10.49, -23]],
  [[-34.65, 14.19, -25.5], [-34.65, 14.19, -16.5], [-21.35, 14.19, -16.5], [-21.35, 14.19, -25.5], [-34.65, 14.19, -25.5]],
  [[12, 10.19, -13], [28.5, 10.19, -13], [28.5, 10.19, -23]],
  [[10, 6.83, -9], [33.5, 6.83, -9], [33.5, 6.83, -24]],
  [[-30.25, 6.28, 12], [-15.75, 6.28, 12], [-15.75, 6.28, 28], [-30.25, 6.28, 28], [-30.25, 6.28, 12]],
  [[35, 6.08, 8], [45, 6.08, 8], [45, 6.08, 26], [35, 6.08, 26], [35, 6.08, 8]],
  [[-9, .06, 5], [-9, .06, 22]],
  [[9, .06, 5], [9, .06, 22]],
];
for (let x = -5; x <= 5; x += 2) {
  architecture.push([[x, .07, 27.7], [x, .07, 30.8]]);
  architecture.push([[x, .07, 31.5], [x, .07, 33.1]]);
}
export const CAMPUS_ARCHITECTURE: readonly (readonly Point[])[] = architecture;
