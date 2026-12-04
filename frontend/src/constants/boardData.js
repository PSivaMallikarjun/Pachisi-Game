// Shared Pachisi constants & exact path coordinates matching backend/app/board.py

export const COLOR_META = {
  red: {
    name: 'Crimson Red',
    telugu: 'ఎరుపు',
    hex: '#d93848',
    light: '#ff7b88',
    dark: '#6e111c',
    cloth: '#9e1d2a',
    armIndex: 0,
    seatPos: [0, 0, 12.6],
    seatRotY: Math.PI, // Facing -Z (toward center)
    cameraPos: [0, 11.5, 18.5],
  },
  green: {
    name: 'Emerald Green',
    telugu: 'ఆకుపచ్చ',
    hex: '#1e9d5f',
    light: '#5ce09e',
    dark: '#0b4a2b',
    cloth: '#146e42',
    armIndex: 1,
    seatPos: [12.6, 0, 0],
    seatRotY: -Math.PI / 2, // Facing -X
    cameraPos: [18.5, 11.5, 0],
  },
  yellow: {
    name: 'Saffron Gold',
    telugu: 'పసుపు',
    hex: '#eab308',
    light: '#fde047',
    dark: '#714a03',
    cloth: '#b8820b',
    armIndex: 2,
    seatPos: [0, 0, -12.6],
    seatRotY: 0, // Facing +Z
    cameraPos: [0, 11.5, -18.5],
  },
  blue: {
    name: 'Sapphire Blue',
    telugu: 'నీలం',
    hex: '#2b7de9',
    light: '#7cb5ff',
    dark: '#10356b',
    cloth: '#1b4f9c',
    armIndex: 3,
    seatPos: [-12.6, 0, 0],
    seatRotY: Math.PI / 2, // Facing +X
    cameraPos: [-18.5, 11.5, 0],
  },
};

export const AVATAR_OPTIONS = [
  { id: 'raja', label: 'Maharaja', desc: 'Royal Turban & Plume' },
  { id: 'rani', label: 'Maharani', desc: 'Golden Tiara & Veil' },
  { id: 'senapati', label: 'Senapati', desc: 'Commander Crest' },
  { id: 'vidushaka', label: 'Acharya', desc: 'Scholar Crown' },
];

export const ALL_COLORS = ['red', 'green', 'yellow', 'blue'];

export function rotateCCW([gx, gz], times) {
  let x = gx;
  let z = gz;
  const t = ((times % 4) + 4) % 4;
  for (let i = 0; i < t; i++) {
    const nx = z;
    const nz = -x;
    x = nx;
    z = nz;
  }
  return [x, z];
}

function buildArm0Path() {
  const path = [];
  for (let gz = 2; gz <= 9; gz++) path.push([0, gz]);
  for (let gz = 9; gz >= 2; gz--) path.push([1, gz]);
  for (let gx = 2; gx <= 9; gx++) path.push([gx, 1]);
  path.push([9, 0]);
  for (let gx = 9; gx >= 2; gx--) path.push([gx, -1]);
  for (let gz = -2; gz >= -9; gz--) path.push([1, gz]);
  path.push([0, -9]);
  for (let gz = -9; gz <= -2; gz++) path.push([-1, gz]);
  for (let gx = -2; gx >= -9; gx--) path.push([gx, -1]);
  path.push([-9, 0]);
  for (let gx = -9; gx <= -2; gx++) path.push([gx, 1]);
  for (let gz = 2; gz <= 9; gz++) path.push([-1, gz]);
  for (let gz = 9; gz >= 2; gz--) path.push([0, gz]);
  return path;
}

const ARM0_PATH = buildArm0Path();

export const PLAYER_PATHS = {
  red: ARM0_PATH.map((c) => rotateCCW(c, 0)),
  green: ARM0_PATH.map((c) => rotateCCW(c, 1)),
  yellow: ARM0_PATH.map((c) => rotateCCW(c, 2)),
  blue: ARM0_PATH.map((c) => rotateCCW(c, 3)),
};

export const CHARKHA_SET = new Set(
  [0, 1, 2, 3].flatMap((arm) =>
    [
      [-1, 6],
      [0, 6],
      [1, 6],
    ].map((c) => {
      const [rx, rz] = rotateCCW(c, arm);
      return `${rx},${rz}`;
    })
  )
);

export function isCharkhaCoord(gx, gz) {
  return CHARKHA_SET.has(`${gx},${gz}`);
}

export function getPawnRenderCoord(color, pawnIndex, progress) {
  if (progress >= 1 && progress <= 83) {
    return PLAYER_PATHS[color][progress - 1];
  }
  const arm = COLOR_META[color].armIndex;
  const offsets =
    progress === 0
      ? [
          [-0.72, 1.02],
          [-0.24, 1.15],
          [0.24, 1.15],
          [0.72, 1.02],
        ]
      : [
          [-0.48, 0.56],
          [-0.16, 0.68],
          [0.16, 0.68],
          [0.48, 0.56],
        ];
  let [ox, oz] = offsets[pawnIndex % 4];
  for (let i = 0; i < arm; i++) {
    const nx = oz;
    const nz = -ox;
    ox = nx;
    oz = nz;
  }
  return [ox, oz];
}

export const QUICK_EMOTES = [
  'Pachisi!! 🔥',
  'Shabash! 👏',
  'Arere! 😅',
  'Namaste 🙏',
  'Watch out! ⚔️',
  'Good move! ✨',
];
