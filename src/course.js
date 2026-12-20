/**
 * Ultimate Urban Disc Golf — course layouts.
 *
 * Three five-hole urban courses: a downtown riverfront, a two-story mall and
 * an abandoned amusement park.
 * Everything that plays (walls, ceilings, balconies, roofs, posts, water and
 * out-of-bounds ground) is plain data here, so the flight physics, the aim
 * guide, the scenery and the maps all read the same layout.
 *
 * World axes: x and z are metres on the ground, y is up. Yellow dots on the
 * maps mark tee (start) and basket (stop).
 */

// Basket size relative to a regulation target. The 3D model (world.js) and the
// catch zones (game.js) both scale by this, so what you see is what catches.
export const BASKET_SCALE = 1.15;

// ---------------------------------------------------------------------------
// Course regions: leaving one is out of bounds the moment the disc crosses it.
// ---------------------------------------------------------------------------
export const URBAN_ZONES = [
  { course: 'riverfront', minX: -432, maxX: 262, minZ: -150, maxZ: 205, ground: 'concrete' },
  { course: 'mall', minX: 864, maxX: 1256, minZ: -106, maxZ: 118, ground: 'tile' },
  { course: 'park', minX: 1500, maxX: 1880, minZ: -160, maxZ: 176, ground: 'concrete' },
];

// ---------------------------------------------------------------------------
// Water. The river's north bank is the edge of a very wide ellipse, so it
// bends gently along the promenade; the mall has a fountain in center court.
// ---------------------------------------------------------------------------
export const RIVER = { course: 'riverfront', kind: 'river', x: 0, z: -420, rx: 1100, rz: 360 };
export const FOUNTAIN = { course: 'mall', kind: 'fountain', x: 1013, z: -12, rx: 4.5, rz: 4.5 };
// The park's flume lagoon, with a round island in it (dry ground).
export const LAGOON = {
  course: 'park', kind: 'lagoon', x: 1585, z: -55, rx: 46, rz: 38,
  islands: [{ x: 1585, z: -62, r: 9 }],
};
export const URBAN_WATER = [RIVER, FOUNTAIN, LAGOON];

/** z of the river's north bank at x. */
export function riverBankZ(x) {
  const u = (x - RIVER.x) / RIVER.rx;
  return RIVER.z + RIVER.rz * Math.sqrt(Math.max(0, 1 - u * u));
}

// ---------------------------------------------------------------------------
// Solids: boxes the disc can hit (walls, buildings, kiosks), fly under
// (ceilings, balconies, bridge decks) or land on (roofs and upper levels,
// which are out of bounds). A box is centred on x/z, hw/hd are its half
// width/depth, yaw turns it like an Object3D's rotation.y, y0/y1 its bottom
// and top. `mat` sets the bounce and the sound; `look` tells world.js how to
// draw it ('none' when another model draws it). `top` is what landing on it
// does: 'ob' (out of bounds, with `label`) or 'slide' (the disc tips off a low
// box such as a bench or a planter).
// ---------------------------------------------------------------------------
export const SOLIDS = [];

function solid(course, x0, x1, z0, z1, y0, y1, mat, extra = {}) {
  const s = {
    course,
    x: (x0 + x1) / 2,
    z: (z0 + z1) / 2,
    hw: Math.abs(x1 - x0) / 2,
    hd: Math.abs(z1 - z0) / 2,
    yaw: 0,
    y0,
    y1,
    mat,
    look: mat,
    ...extra,
  };
  if (!s.top) s.top = s.y1 >= 3 ? 'ob' : 'slide';
  SOLIDS.push(s);
  return s;
}

// ---------------------------------------------------------------------------
// Posts: upright cylinders (columns, lamp posts, stacks, railing balusters).
// They bounce the disc exactly like a tree trunk. Trees are added by world.js.
// ---------------------------------------------------------------------------
export const POSTS = [];

function post(course, x, z, r, h, look, mat = 'metal') {
  const p = { course, x, z, r, h, look, mat };
  POSTS.push(p);
  return p;
}

/**
 * A box along a line: centred on cx/cz, `len` long in the direction (ux, uz)
 * and `wid` across it. For beams, trusses and anything set at an angle.
 */
function beam(course, cx, cz, ux, uz, len, wid, y0, y1, mat, extra = {}) {
  const l = Math.hypot(ux, uz) || 1;
  const s = solid(course, cx - len / 2, cx + len / 2, cz - wid / 2, cz + wid / 2, y0, y1, mat, extra);
  // Local +x runs along (cos yaw, -sin yaw).
  s.yaw = Math.atan2(-uz / l, ux / l);
  return s;
}

function postLine(course, pts, spacing, r, h, look, mat) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i];
    const [bx, bz] = pts[i + 1];
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.round(len / spacing));
    for (let k = i === 0 ? 0 : 1; k <= n; k++) {
      post(course, ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n, r, h, look, mat);
    }
  }
}

function postRing(course, cx, cz, radius, r, h, look, mat, gapFrom = 0, gapTo = 0) {
  const n = Math.max(6, Math.round((Math.PI * 2 * radius) / (r * 1.7)));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    if (gapTo > gapFrom && a >= gapFrom && a <= gapTo) continue;
    post(course, cx + Math.cos(a) * radius, cz + Math.sin(a) * radius, r, h, look, mat);
  }
}

// ---------------------------------------------------------------------------
// Out-of-bounds ground inside a course: a road, rail tracks, the street. A
// disc may fly over these; it is out only if it comes down in one.
// ---------------------------------------------------------------------------
export const OB_ZONES = [];
function obZone(course, x0, x1, z0, z1, label, look = 'none') {
  OB_ZONES.push({ course, x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), label, look });
}

/** Grass inside the riverfront parks (the disc stops sooner on it). */
export const LAWNS = [];
function lawn(course, x0, x1, z0, z1) {
  LAWNS.push({ course, x0, x1, z0, z1 });
}

// ===========================================================================
// QUEEN CITY RIVERFRONT — after the downtown Cincinnati round
// ===========================================================================
const RF = 'riverfront';

// Ballpark and arena frame the hole 1 plaza (x 120..168).
solid(RF, 30, 120, 22, 112, 0, 21, 'concrete', { look: 'ballpark', label: 'IN THE BALLPARK' });
solid(RF, 168, 244, 30, 112, 0, 15, 'concrete', { look: 'arena', label: 'ON THE ARENA' });
// Downtown blocks north of the riverfront highway.
solid(RF, 30, 118, 142, 205, 0, 34, 'brick', { look: 'office', label: 'ON THE ROOF', tone: 0 });
solid(RF, 170, 250, 142, 205, 0, 48, 'glass', { look: 'office', label: 'ON THE ROOF', tone: 1 });
solid(RF, -300, -244, 72, 150, 0, 30, 'brick', { look: 'office', label: 'ON THE ROOF', tone: 2 });
solid(RF, -228, -172, 72, 140, 0, 46, 'glass', { look: 'office', label: 'ON THE ROOF', tone: 3 });
solid(RF, -156, -100, 72, 150, 0, 62, 'glass', { look: 'office', label: 'ON THE ROOF', tone: 4 });
solid(RF, -84, -40, 72, 150, 0, 26, 'brick', { look: 'office', label: 'ON THE ROOF', tone: 5 });
// Elevated highway across the top of the plaza, on piers.
solid(RF, 20, 262, 120, 134, 6.4, 8.0, 'concrete', { look: 'overpass', label: 'ON THE HIGHWAY' });
for (const px of [40, 82, 125, 163, 205, 246]) {
  solid(RF, px - 1.6, px + 1.6, 121.5, 132.5, 0, 6.4, 'concrete', { look: 'pier' });
}
// Plaza lamp posts and tree planters.
for (const lz of [24, 48, 72, 96, 152, 176]) {
  post(RF, 123.5, lz, 0.16, 9, 'lamp');
  post(RF, 164.5, lz, 0.16, 9, 'lamp');
}
export const PLAZA_PLANTERS = [
  [131, 38], [158, 58], [132, 80], [157, 100], [131, 168], [158, 186],
];
for (const [x, z] of PLAZA_PLANTERS) post(RF, x, z, 1.7, 0.75, 'planter', 'concrete');

// Hole 2: the caged walkway (a chain-link tunnel with a roof), with a road on
// one side and rail tracks on the other.
export const CAGE = { x0: 50, x1: 120, z0: -8, z1: -4, roof: 3.05 };
solid(RF, CAGE.x0, CAGE.x1, CAGE.z0 - 0.06, CAGE.z0 + 0.06, 0, 3.35, 'fence', { look: 'none', label: 'ON THE CAGE' });
solid(RF, CAGE.x0, CAGE.x1, CAGE.z1 - 0.06, CAGE.z1 + 0.06, 0, 3.35, 'fence', { look: 'none', label: 'ON THE CAGE' });
solid(RF, CAGE.x0, CAGE.x1, CAGE.z0 - 0.1, CAGE.z1 + 0.1, CAGE.roof, 3.4, 'fence', { look: 'none', label: 'ON THE CAGE', top: 'ob' });
obZone(RF, CAGE.x0, 126, CAGE.z1 + 0.15, 17, 'ON THE ROAD', 'road');
obZone(RF, CAGE.x0, 126, -34, CAGE.z0 - 0.15, 'ON THE TRACKS', 'tracks');

// The old suspension bridge: stone tower at the bank, an approach deck on
// piers that the riverwalk passes under, and stairs up to the deck.
export const BRIDGE = { x0: -27, x1: -13, deckY: 7.0, towerZ0: -68, towerZ1: -56 };
solid(RF, -27, -13, -56, 112, 7.0, 8.4, 'concrete', { look: 'bridgeDeck', label: 'ON THE BRIDGE' });
solid(RF, -27, -13, -470, -68, 8.0, 9.4, 'metal', { look: 'none', label: 'ON THE BRIDGE' });
// The tower: two legs and a lintel, with the roadway passing through the arch.
solid(RF, -33, -27, BRIDGE.towerZ0, BRIDGE.towerZ1, 0, 44, 'stone', { look: 'towerLeg', label: 'ON THE TOWER' });
solid(RF, -13, -7, BRIDGE.towerZ0, BRIDGE.towerZ1, 0, 44, 'stone', { look: 'towerLeg', label: 'ON THE TOWER' });
solid(RF, -27, -13, BRIDGE.towerZ0, BRIDGE.towerZ1, 17, 44, 'stone', { look: 'towerTop', label: 'ON THE TOWER' });
solid(RF, -27, -13, BRIDGE.towerZ0, BRIDGE.towerZ1, 0, 9.0, 'stone', { look: 'towerBase', label: 'ON THE BRIDGE' });
for (const pz of [8, 48, 88]) solid(RF, -27, -13, pz, pz + 3, 0, 7.0, 'stone', { look: 'pier' });
// Cable anchorages beside the approach deck.
for (const cx of [-30, -10]) solid(RF, cx - 1.6, cx + 1.6, 38, 42, 0, 10, 'stone', { look: 'anchor', label: 'ON THE BRIDGE' });
for (let k = 0; k < 6; k++) {
  const z0 = -42 + k * 4.6;
  solid(RF, -13, -6.5, z0, z0 + 4.6, 0, 1.15 * (k + 1), 'stone', { look: 'stairs', label: 'ON THE STAIRS', top: 'ob', step: k });
}

// Hole 3 tees off under the steamboat stacks, a ring of tall white funnels
// under a big red paddle wheel.
export const STACKS = { x: -48, z: -40, radius: 5.6, h: 13 };
for (let i = 0; i < 8; i++) {
  const a = Math.PI / 8 + (i / 8) * Math.PI * 2;
  post(RF, STACKS.x + Math.cos(a) * STACKS.radius, STACKS.z + Math.sin(a) * STACKS.radius, 0.55, STACKS.h, 'stack');
}
solid(RF, STACKS.x - 7, STACKS.x + 7, STACKS.z - 1.2, STACKS.z + 1.2, 13.4, 15.4, 'metal', { look: 'none', label: 'ON THE MONUMENT' });

// Riverwalk railing (stops where the river steps run down to the water).
function bankLine(x0, x1, inset) {
  const pts = [];
  for (let x = x0; x <= x1 + 1e-6; x += 6) pts.push([x, riverBankZ(x) + inset]);
  return pts;
}
postLine(RF, bankLine(-204, -36, 1.2), 0.42, 0.11, 1.05, 'railing');
postLine(RF, bankLine(-6, 150, 1.2), 0.42, 0.11, 1.05, 'railing');
for (let x = -198; x <= 140; x += 18) {
  if (x > -36 && x < -6) continue;
  post(RF, x, riverBankZ(x) + 9, 0.13, 4.6, 'lamp');
}

// Hole 4: the river steps, terraced seating that runs down to the promenade.
export const STEPS = { x0: -332, x1: -206, z0: -26, tiers: 8, tierDepth: 4.5, rise: 0.5 };
for (let k = 0; k < STEPS.tiers; k++) {
  const z0 = STEPS.z0 + k * STEPS.tierDepth;
  solid(RF, STEPS.x0, STEPS.x1, z0, z0 + STEPS.tierDepth, 0, STEPS.rise * (k + 1), 'concrete', {
    look: 'steps',
    label: 'ON THE STEPS',
    top: 'ob',
    step: k,
  });
}

// Hole 5: one level of a parking garage. Low ceiling, columns, parked cars.
export const GARAGE = { x0: -394, x1: -330, z0: -8, z1: 126, ceiling: 2.8, gateX0: -372, gateX1: -352 };
solid(RF, GARAGE.x0, GARAGE.x1, GARAGE.z0, GARAGE.z1, GARAGE.ceiling, 13.5, 'concrete', { look: 'garage', label: 'ON THE GARAGE' });
solid(RF, GARAGE.x0, GARAGE.gateX0, GARAGE.z0 - 0.4, GARAGE.z0, 0, GARAGE.ceiling, 'concrete', { look: 'garageWall' });
solid(RF, GARAGE.gateX1, GARAGE.x1, GARAGE.z0 - 0.4, GARAGE.z0, 0, GARAGE.ceiling, 'concrete', { look: 'garageWall' });
solid(RF, GARAGE.x0, GARAGE.gateX0, GARAGE.z1, GARAGE.z1 + 0.4, 0, GARAGE.ceiling, 'concrete', { look: 'garageWall' });
solid(RF, GARAGE.gateX1, GARAGE.x1, GARAGE.z1, GARAGE.z1 + 0.4, 0, GARAGE.ceiling, 'concrete', { look: 'garageWall' });
solid(RF, GARAGE.x0 - 0.4, GARAGE.x0, GARAGE.z0 - 0.4, GARAGE.z1 + 0.4, 0, GARAGE.ceiling, 'concrete', { look: 'garageWall' });
solid(RF, GARAGE.x1, GARAGE.x1 + 0.4, GARAGE.z0 - 0.4, GARAGE.z1 + 0.4, 0, GARAGE.ceiling, 'concrete', { look: 'garageWall' });
// Square columns, floor to ceiling. They collide square, as drawn: a round
// post left their corners 0.15 m of concrete a disc flew through, and turned
// a hit on a flat face into a glance off a curve.
export const GARAGE_COLUMNS_X = [-384, -370, -354, -340];
export const GARAGE_COLUMN_HALF = 0.36;
for (const cx of GARAGE_COLUMNS_X) {
  for (let cz = 1; cz <= 118; cz += 9) {
    const h = GARAGE_COLUMN_HALF;
    solid(RF, cx - h, cx + h, cz - h, cz + h, 0, GARAGE.ceiling, 'concrete', { look: 'column' });
  }
}
// Parked cars, nose in, in four rows. A fixed pattern leaves some stalls empty.
// Each collides as it is drawn: the body (hood to trunk) 0.98 m high, and the
// cabin, 1.48 m, over the 2.3 m behind the middle. One 1.42 m box stood 0.44 m
// of air over the hood and the trunk.
export const GARAGE_CARS = [];
export const CAR = { bodyH: 0.98, cabinH: 1.48, cabinLen: 2.3, cabinBack: 0.25, cabinHalfW: 0.8 };
{
  const rows = [-390.6, -380.6, -373.4, -350.6, -343.4, -333.4];
  // These rows park nose toward -x (turned round), the rest toward +x.
  const flipped = [-390.6, -373.4, -343.4];
  let seed = 7;
  for (const rx of rows) {
    const flip = flipped.includes(rx);
    const cabX = rx + (flip ? CAR.cabinBack : -CAR.cabinBack);
    for (let cz = 2.2; cz <= 122; cz += 2.75) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      if ((seed >> 8) % 100 < 38) continue;
      const car = solid(RF, rx - 2.3, rx + 2.3, cz - 0.93, cz + 0.93, 0, CAR.bodyH, 'car', { look: 'none', top: 'slide', tint: (seed >> 4) % 8, flip });
      solid(RF, cabX - CAR.cabinLen / 2, cabX + CAR.cabinLen / 2, cz - CAR.cabinHalfW, cz + CAR.cabinHalfW, 0, CAR.cabinH, 'car', { look: 'none', top: 'slide' });
      GARAGE_CARS.push(car);
    }
  }
}
obZone(RF, -432, -300, GARAGE.z1 + 0.4, 205, 'OUT OF THE GARAGE');
obZone(RF, -432, GARAGE.x0 - 0.4, GARAGE.z0 - 0.4, GARAGE.z1 + 0.4, 'IN THE STREET', 'road');

// Street furniture: benches (a seat with a backrest) and trash cans on the
// plaza and along the riverwalk. Discs bounce off them like everything else.
// A bench collides as it is drawn: the seat (0.46 m) and, along the back
// edge, the backrest (0.82 m). One 0.82 m block over the whole bench left a
// disc that landed on the seat resting at the height of the backrest.
// `face` is the way the seat looks ([dx, dz] along one axis); RF_BENCHES holds
// the seats, each carrying the bench's centre for drawing.
export const RF_BENCHES = [];
export const BENCH = { seatH: 0.46, backH: 0.82, backDepth: 0.13 };
function bench(course, x, z, face, look = 'parkBench') {
  const alongX = face[0] === 0;
  const hw = alongX ? 1.1 : 0.32;
  const hd = alongX ? 0.32 : 1.1;
  let [sx0, sx1, sz0, sz1] = [x - hw, x + hw, z - hd, z + hd];
  let [bx0, bx1, bz0, bz1] = [sx0, sx1, sz0, sz1];
  const d = BENCH.backDepth;
  if (face[0] > 0) { bx1 = sx0 + d; sx0 = bx1; }
  else if (face[0] < 0) { bx0 = sx1 - d; sx1 = bx0; }
  else if (face[1] > 0) { bz1 = sz0 + d; sz0 = bz1; }
  else { bz0 = sz1 - d; sz1 = bz0; }
  const seat = solid(course, sx0, sx1, sz0, sz1, 0, BENCH.seatH, 'wood', { look, top: 'slide', face, cx: x, cz: z });
  solid(course, bx0, bx1, bz0, bz1, 0, BENCH.backH, 'wood', { look: 'none', top: 'slide', bench: seat });
  if (course === RF) RF_BENCHES.push(seat);
  return seat;
}
// Plaza benches face the middle of the plaza; riverwalk benches face the river.
for (const [x, z] of [[127, 30], [127, 62], [127, 90], [161, 42], [161, 70], [161, 90]]) bench(RF, x, z, [x < 144 ? 1 : -1, 0]);
for (const [x, z] of [[125.6, 46], [162.4, 56], [125.6, 104], [162.4, 104]]) post(RF, x, z, 0.32, 1.0, 'trash', 'metal');
for (const x of [-153, -117, -81, -230, -266, -302, 20, 56, 92]) {
  const z = riverBankZ(x) + 5.4;
  bench(RF, x, z, [0, -1]);
  post(RF, x + 2.1, z + 0.2, 0.32, 1.0, 'trash', 'metal');
}

// Parks along the promenade.
lawn(RF, -200, -58, -20, 64);
lawn(RF, -332, -206, 10, 66);
lawn(RF, -6, 60, -26, 0);

// ===========================================================================
// THE MALL — after the two-story Florence Mall round
// Center court (with a skylight dome) joins the West and East halls and the
// South wing; a passage off the East hall leads to the food court.
// ===========================================================================
const ML = 'mall';
const WALL_TOP = 24;
export const MALL = {
  balconyY0: 5.0,
  balconyY1: 6.6,
  cc: { x0: 970, x1: 1030, z0: -30, z1: 30, roof: 16, void: { x0: 976, x1: 1024, z0: -24, z1: 24 } },
  westHall: { x0: 870, x1: 970, z0: -12, z1: 12, roof: 12, voidZ: 7 },
  eastHall: { x0: 1030, x1: 1250, z0: -12, z1: 12, roof: 12, voidZ: 7 },
  southWing: { x0: 988, x1: 1012, z0: -100, z1: -30, roof: 12, voidX: 7 },
  passage: { x0: 1110, x1: 1140, z0: 12, z1: 40, roof: 5.0 },
  foodCourt: { x0: 1070, x1: 1200, z0: 40, z1: 112, roof: 8 },
};
const { cc, westHall, eastHall, southWing, passage, foodCourt } = MALL;
const BY0 = MALL.balconyY0;
const BY1 = MALL.balconyY1;
const UPPER = { label: 'UPPER LEVEL', top: 'ob' };

function wall(x0, x1, z0, z1, look = 'storefront', extra = {}) {
  return solid(ML, x0, x1, z0, z1, 0, WALL_TOP, 'glass', { look, top: 'ob', label: 'UPPER LEVEL', ...extra });
}
function roof(x0, x1, z0, z1, y0, look) {
  return solid(ML, x0, x1, z0, z1, y0, 60, 'concrete', { look, top: 'ob', label: 'ON THE ROOF' });
}

// Storefront walls (both levels share the wall line).
wall(westHall.x0, westHall.x1, westHall.z1, westHall.z1 + 1);
wall(westHall.x0, westHall.x1, westHall.z0 - 1, westHall.z0);
wall(westHall.x0 - 1, westHall.x0, westHall.z0, westHall.z1, 'anchorGate');
wall(cc.x0 - 1, cc.x0, cc.z0 - 1, westHall.z0);
wall(cc.x0 - 1, cc.x0, westHall.z1, cc.z1 + 1);
wall(cc.x1, cc.x1 + 1, cc.z0 - 1, eastHall.z0);
wall(cc.x1, cc.x1 + 1, eastHall.z1, cc.z1 + 1);
wall(cc.x0, 988, cc.z1, cc.z1 + 1);
wall(1012, cc.x1, cc.z1, cc.z1 + 1);
wall(988, 1012, cc.z1, cc.z1 + 1, 'entrance');
wall(cc.x0, southWing.x0, cc.z0 - 1, cc.z0);
wall(southWing.x1, cc.x1, cc.z0 - 1, cc.z0);
wall(eastHall.x0, passage.x0, eastHall.z1, eastHall.z1 + 1);
wall(passage.x1, eastHall.x1, eastHall.z1, eastHall.z1 + 1);
wall(eastHall.x0, eastHall.x1, eastHall.z0 - 1, eastHall.z0);
wall(eastHall.x1, eastHall.x1 + 1, eastHall.z0, eastHall.z1, 'anchorGate');
wall(southWing.x0 - 1, southWing.x0, southWing.z0 - 1, southWing.z1);
wall(southWing.x1, southWing.x1 + 1, southWing.z0 - 1, southWing.z1);
wall(southWing.x0, southWing.x1, southWing.z0 - 1, southWing.z0, 'anchorGate');
wall(passage.x0 - 1, passage.x0, passage.z0 + 1, passage.z1, 'plain');
wall(passage.x1, passage.x1 + 1, passage.z0 + 1, passage.z1, 'plain');
wall(foodCourt.x0 - 1, foodCourt.x0, foodCourt.z0 - 1, foodCourt.z1 + 1, 'plain');
wall(foodCourt.x1, foodCourt.x1 + 1, foodCourt.z0 - 1, foodCourt.z1 + 1, 'plain');
wall(foodCourt.x0, foodCourt.x1, foodCourt.z1, foodCourt.z1 + 1, 'plain');
wall(foodCourt.x0, passage.x0 - 1, foodCourt.z0 - 1, foodCourt.z0, 'plain');
wall(passage.x1 + 1, foodCourt.x1, foodCourt.z0 - 1, foodCourt.z0, 'plain');

// Roofs: skylit voids, lower ceilings over the passage and food court.
roof(westHall.x0, westHall.x1, westHall.z0, westHall.z1, westHall.roof, 'vault');
roof(eastHall.x0, eastHall.x1, eastHall.z0, eastHall.z1, eastHall.roof, 'vault');
roof(southWing.x0, southWing.x1, southWing.z0, southWing.z1, southWing.roof, 'vaultZ');
roof(cc.x0, cc.x1, cc.z0, cc.z1, cc.roof, 'dome');
roof(passage.x0, passage.x1, passage.z0, passage.z1, passage.roof, 'flatCeiling');
roof(foodCourt.x0, foodCourt.x1, foodCourt.z0, foodCourt.z1, foodCourt.roof, 'foodCeiling');

// Upper-level balconies: duck under them, and landing on one is out.
function balcony(x0, x1, z0, z1, look = 'balcony', edge = null) {
  return solid(ML, x0, x1, z0, z1, BY0, BY1, 'concrete', { look, edge, ...UPPER });
}
balcony(westHall.x0, westHall.x1, westHall.voidZ, westHall.z1, 'balcony', 'z-');
balcony(westHall.x0, westHall.x1, westHall.z0, -westHall.voidZ, 'balcony', 'z+');
balcony(eastHall.x0, eastHall.x1, eastHall.voidZ, eastHall.z1, 'balcony', 'z-');
balcony(eastHall.x0, eastHall.x1, eastHall.z0, -eastHall.voidZ, 'balcony', 'z+');
balcony(southWing.x0, southWing.x0 + 5, southWing.z0, southWing.z1, 'balcony', 'x+');
balcony(southWing.x1 - 5, southWing.x1, southWing.z0, southWing.z1, 'balcony', 'x-');
balcony(cc.x0, cc.x1, cc.void.z1, cc.z1, 'balcony', 'z-');
balcony(cc.x0, cc.x1, cc.z0, cc.void.z0, 'balcony', 'z+');
balcony(cc.x0, cc.void.x0, cc.void.z0, cc.void.z1, 'balcony', 'x+');
balcony(cc.void.x1, cc.x1, cc.void.z0, cc.void.z1, 'balcony', 'x-');
// Skybridges across the East hall and the escalator bridge in the South wing.
export const SKYBRIDGES_X = [1060, 1160];
for (const bx of SKYBRIDGES_X) balcony(bx, bx + 6, -eastHall.voidZ, eastHall.voidZ, 'skybridge');
balcony(southWing.x0 + 5, southWing.x1 - 5, -62, -56, 'skybridge');

// Balcony columns along the void edges.
for (let x = eastHall.x0 + 6; x < eastHall.x1; x += 12) {
  if (SKYBRIDGES_X.some((b) => x > b - 1 && x < b + 7)) continue;
  post(ML, x, eastHall.voidZ, 0.42, BY0, 'mallColumn', 'concrete');
  post(ML, x, -eastHall.voidZ, 0.42, BY0, 'mallColumn', 'concrete');
}
for (let x = westHall.x0 + 8; x < westHall.x1; x += 12) {
  post(ML, x, westHall.voidZ, 0.42, BY0, 'mallColumn', 'concrete');
  post(ML, x, -westHall.voidZ, 0.42, BY0, 'mallColumn', 'concrete');
}
for (let z = southWing.z0 + 8; z < southWing.z1; z += 12) {
  if (z > -63 && z < -55) continue;
  post(ML, southWing.x0 + 5, z, 0.42, BY0, 'mallColumn', 'concrete');
  post(ML, southWing.x1 - 5, z, 0.42, BY0, 'mallColumn', 'concrete');
}
for (const [x, z] of [[976, -24], [1024, -24], [976, 24], [1024, 24], [976, 0], [1024, 0], [1000, 24], [1000, -24]]) {
  if (z === -24 && x === 1000) continue; // the South wing opens here
  post(ML, x, z, 0.5, BY0, 'mallColumn', 'concrete');
}

// Escalators up to the South wing bridge, stepped boxes from floor to deck.
export const ESCALATORS = [
  { x0: 994.0, x1: 995.8, z0: -86, z1: -62, up: true },
  { x0: 1004.2, x1: 1006.0, z0: -86, z1: -62, up: false },
];
// Twelve 2 m boxes, each topped at the handrails over its stretch of the
// slope (a metre above the steps, within 0.3 m). Four 6 m boxes left the
// solid up to 2 m under the rails, so a disc flew through the glass sides,
// and 0.4 m over them at the foot, where it bounced off empty air.
const ESC_RAIL = 1.0;
for (const e of ESCALATORS) {
  const n = 12;
  const len = (e.z1 - e.z0) / n;
  for (let k = 0; k < n; k++) {
    const steps = (MALL.balconyY1 * (k + 0.5)) / n;
    solid(ML, e.x0, e.x1, e.z0 + k * len, e.z0 + (k + 1) * len, 0, steps + ESC_RAIL, 'glass', {
      look: 'none',
      label: 'ON THE ESCALATOR',
      top: 'ob',
    });
  }
}

// Center court: glass elevator, fountain (water), a round lounge, planters.
export const CC_FEATURES = {
  elevator: { x: 992, z: 12, r: 2.2 },
  lounge: { x: 1012, z: 13, r: 5.5 },
};
post(ML, CC_FEATURES.elevator.x, CC_FEATURES.elevator.z, CC_FEATURES.elevator.r, cc.roof, 'elevator', 'glass');
postRing(ML, FOUNTAIN.x, FOUNTAIN.z, FOUNTAIN.rx + 0.35, 0.3, 0.55, 'fountainRim', 'stone');
post(ML, FOUNTAIN.x, FOUNTAIN.z, 0.7, 1.9, 'fountainCenter', 'stone');
postRing(ML, CC_FEATURES.lounge.x, CC_FEATURES.lounge.z, CC_FEATURES.lounge.r, 0.3, 0.85, 'loungeWall', 'wood', 3.6, 4.6);

// Kiosks, planters with palms, benches and kiddie rides in the halls.
export const MALL_KIOSKS = [];
function kiosk(x, z, len, wid, look = 'kiosk') {
  const k = solid(ML, x - len / 2, x + len / 2, z - wid / 2, z + wid / 2, 0, 2.6, 'wood', { look, top: 'slide' });
  MALL_KIOSKS.push(k);
  return k;
}
kiosk(1078, -4.4, 7, 2.6);
kiosk(1181, 3.4, 7, 2.6);
kiosk(1214, -3.6, 5, 2.4);
kiosk(918, 2.8, 7, 2.6);
kiosk(944, -3.0, 5, 2.4);
export const MALL_PLANTERS = [
  [1101, 3.6], [1137, -3.8], [1205, 3.2], [930, -3.6], [956, 3.4],
  [984, -16], [1022, 20], [984, 18], [1000, -45],
];
for (const [x, z] of MALL_PLANTERS) {
  solid(ML, x - 1.7, x + 1.7, z - 1.7, z + 1.7, 0, 0.8, 'stone', { look: 'planter', top: 'slide' });
}
export const MALL_RIDES = [[1121, 4.6], [1226, -4.6], [904, -4.2]];
// A ride collides as drawn: a low base, the body (long across x, narrow
// across z), and the pole with its light. One 0.85 m post 1.6 m high stood
// air beside the narrow body and around the pole. The pole is kept under
// 0.2 m round, so a disc never perches on the light bulb at the top.
export const RIDE = { baseHalf: 0.75, baseH: 0.25, bodyHalfX: 0.66, bodyHalfZ: 0.39, bodyH: 1.14, poleR: 0.19, poleH: 1.79 };
for (const [x, z] of MALL_RIDES) {
  post(ML, x, z, RIDE.poleR, RIDE.poleH, 'kiddieRide', 'metal');
  solid(ML, x - RIDE.baseHalf, x + RIDE.baseHalf, z - RIDE.baseHalf, z + RIDE.baseHalf, 0, RIDE.baseH, 'metal', { look: 'none' });
  solid(ML, x - RIDE.bodyHalfX, x + RIDE.bodyHalfX, z - RIDE.bodyHalfZ, z + RIDE.bodyHalfZ, 0, RIDE.bodyH, 'metal', { look: 'none' });
}
for (const x of [1046, 1094, 1142, 1190, 1236]) {
  solid(ML, x - 1.1, x + 1.1, -10.9, -10.3, 0, 0.48, 'wood', { look: 'bench', top: 'slide' });
}
for (const x of [1070, 1118, 1166, 1214]) {
  solid(ML, x - 1.1, x + 1.1, 10.3, 10.9, 0, 0.48, 'wood', { look: 'bench', top: 'slide' });
}
for (const x of [1048.2, 1096.2, 1144.2, 1192.2, 1238.2]) post(ML, x + 0.2, -11.05, 0.3, 1.0, 'trash', 'metal');
for (const x of [1072.2, 1120.2, 1168.2, 1216.2]) post(ML, x + 0.2, 11.05, 0.3, 1.0, 'trash', 'metal');

// Food court: counters along the back wall, red columns, carousel, tables.
export const FOOD_STALLS = [];
for (let i = 0; i < 6; i++) {
  const x0 = foodCourt.x0 + 4 + i * 20.5;
  FOOD_STALLS.push(solid(ML, x0, x0 + 18.5, foodCourt.z1 - 10, foodCourt.z1, 0, 4.2, 'wood', {
    look: 'foodStall',
    label: 'BEHIND THE COUNTER',
    top: 'ob',
    stall: i,
  }));
}
for (const x of [1094, 1166]) {
  for (const z of [58, 82]) post(ML, x, z, 0.5, foodCourt.roof, 'redColumn', 'concrete');
}
// The carousel collides as drawn, not as one drum 4.8 m high: a deck a disc
// can land on, the centre pole, and the striped roof over the horses (its
// rim, underside and cone, in game.js). The horses turn, so only the live
// flight meets them, where they are at that moment.
export const CAROUSEL = {
  x: 1176, z: 86, r: 6.2, h: 4.8,
  deckH: 0.45, poleR: 0.55,
  roofR: 6.6, roofY0: 3.45, roofRim: 3.9, roofTop: 5.3,
  spin: 0.28, horseRings: [4.9, 3.4],
};
post(ML, CAROUSEL.x, CAROUSEL.z, CAROUSEL.r, CAROUSEL.deckH, 'carousel', 'wood');
post(ML, CAROUSEL.x, CAROUSEL.z, CAROUSEL.poleR, CAROUSEL.roofY0, 'carouselPole', 'metal');

// Tables fill the food court, with a narrow aisle left along each hole's line.
// Each collides as drawn: a round top on a pedestal, and four low stools
// around it with gaps between them. One 0.8 m drum to the tabletop's height
// stood a quarter metre of air around the top and over the stools.
export const FOOD_TABLES = [];
export const TABLE = { r: 0.55, h: 0.78, stoolR: 0.17, stoolH: 0.46, stoolRing: 0.66, stoolA0: 0.4 };
{
  const lines = [
    [[1125, 36], [1157, 90]],
    [[1126, 88], [1124, 2]],
  ];
  const keepOut = [[1157, 90, 7.5], [1126, 88, 4.5], [CAROUSEL.x, CAROUSEL.z, CAROUSEL.r + 2.2]];
  for (const x of [1094, 1166]) for (const z of [58, 82]) keepOut.push([x, z, 2.0]);
  for (let x = 1078; x <= 1194; x += 5.6) {
    for (let z = 47; z <= 97; z += 5.4) {
      const tx = x + ((Math.round(z) % 2) ? 1.4 : 0);
      if (tx > passage.x0 - 2 && tx < passage.x1 + 2 && z < 52) continue;
      if (keepOut.some(([kx, kz, kr]) => Math.hypot(tx - kx, z - kz) < kr)) continue;
      if (lines.some(([a, b]) => distToSegment(tx, z, a[0], a[1], b[0], b[1]).dist < 2.2)) continue;
      FOOD_TABLES.push([tx, z]);
      post(ML, tx, z, TABLE.r, TABLE.h, 'table', 'wood');
      for (let k = 0; k < 4; k++) {
        const a = TABLE.stoolA0 + (k / 4) * Math.PI * 2;
        post(ML, tx + Math.cos(a) * TABLE.stoolRing, z + Math.sin(a) * TABLE.stoolRing, TABLE.stoolR, TABLE.stoolH, 'stool', 'wood');
      }
    }
  }
}


// ===========================================================================
// STARLIGHT LAKE PARK — an amusement park, closed since 1979 and overgrown
// The front gate opens on the midway; a wooden coaster circles the north
// west, the log flume drops into the lagoon to the south west, and the Ferris
// wheel stands alone in the east.
// ===========================================================================
const PK = 'park';
export const PARK = {
  gate: { x: 1700, z: -112, half: 6, pillar: 1.1, h: 9, lintelY0: 6.2, lintelY1: 8.2 },
  fenceH: 3.0,
  midway: { west: 1680, east: 1720, z0: -24, z1: 116 },
};

// Chain-link along the front, broken only by the gate. The gate's lintel
// spans the opening overhead: duck under it, and landing on it is out.
{
  const G = PARK.gate;
  const wx = G.x - G.half - G.pillar * 2;
  const ex = G.x + G.half + G.pillar * 2;
  const fence = { look: 'parkFence', label: 'ON THE FENCE', top: 'ob' };
  solid(PK, 1500, wx, G.z - 0.06, G.z + 0.06, 0, PARK.fenceH, 'fence', fence);
  solid(PK, ex, 1880, G.z - 0.06, G.z + 0.06, 0, PARK.fenceH, 'fence', fence);
  solid(PK, wx, G.x - G.half, G.z - 1.1, G.z + 1.1, 0, G.h, 'brick', { look: 'gatePillar', label: 'ON THE GATE', top: 'ob' });
  solid(PK, G.x + G.half, ex, G.z - 1.1, G.z + 1.1, 0, G.h, 'brick', { look: 'gatePillar', label: 'ON THE GATE', top: 'ob' });
  solid(PK, G.x - G.half, G.x + G.half, G.z - 0.8, G.z + 0.8, G.lintelY0, G.lintelY1, 'metal', { look: 'gateSign', label: 'ON THE GATE', top: 'ob' });
  // Ticket booths outside the gate, the turnstiles just inside it.
  for (const bx of [G.x - 15, G.x + 15]) {
    solid(PK, bx - 1.6, bx + 1.6, G.z - 6.2, G.z - 3.0, 0, 2.8, 'wood', { look: 'ticketBooth' });
  }
  for (let tx = G.x - 5; tx <= G.x + 5; tx += 2) post(PK, tx, G.z + 4, 0.2, 1.0, 'turnstile', 'metal');
  // The park map, rusting on its frame inside the gate.
  solid(PK, G.x + 8, G.x + 11.5, -58, -57.7, 0, 2.5, 'metal', { look: 'parkMap', top: 'ob', label: 'ON THE SIGN' });
}

// The midway: game booths down both sides, a few fallen in. Their roofs are
// out; a collapsed one is low enough to come to rest on.
export const PARK_BOOTHS = [];
{
  const M = PARK.midway;
  let k = 0;
  for (const z of [-18, -2, 14, 30, 62, 78, 94, 110]) {
    for (const side of [-1, 1]) {
      const fallen = (k * 7 + 3) % 9 === 0;
      const x0 = side < 0 ? M.west - 8 : M.east;
      const x1 = x0 + 8;
      const b = solid(PK, x0, x1, z - 6, z + 6, 0, fallen ? 2.1 : 3.4, 'wood', {
        look: 'booth', label: 'ON THE BOOTH', top: fallen ? 'slide' : 'ob', face: -side, booth: k, fallen,
      });
      if (fallen) b.yaw = side * 0.12;
      PARK_BOOTHS.push(b);
      k += 1;
    }
  }
  // Lamp posts and bins down the middle of the walk.
  for (const z of [-10, 22, 70, 102]) {
    post(PK, M.west + 2.5, z, 0.16, 6.5, 'parkLamp');
    post(PK, M.east - 2.5, z, 0.16, 6.5, 'parkLamp');
    post(PK, M.west + 2.5, z + 4, 0.32, 1.0, 'trash', 'metal');
  }
  for (const z of [6, 86]) {
    bench(PK, M.west + 1.2, z, [1, 0]);
    bench(PK, M.east - 1.2, z + 3, [-1, 0]);
  }
}
// The drained fountain halfway up: a stone rim round a dry bowl, and the
// statue of the park's mascot in the middle.
export const DRY_FOUNTAIN = { x: 1690, z: 46, r: 5.5 };
postRing(PK, DRY_FOUNTAIN.x, DRY_FOUNTAIN.z, DRY_FOUNTAIN.r, 0.32, 0.6, 'fountainRim', 'stone');
post(PK, DRY_FOUNTAIN.x, DRY_FOUNTAIN.z, 0.8, 3.4, 'mascot', 'stone');

// The wooden coaster: a loop round the north west on bents (a pair of legs
// with cross braces) every few metres. Under the high side you can thread a
// throw between the legs; landing on the track is out.
export const COASTER = { x: 1585, z: 110, rx: 52, rz: 40, n: 64, gauge: 1.5, deck: 0.55, minH: 2.4 };
export function coasterHeight(phi) {
  return Math.max(COASTER.minH, 6.5 + 4 * Math.cos(phi) + 1.5 * Math.cos(3 * phi));
}
export function coasterPoint(phi) {
  return { x: COASTER.x + COASTER.rx * Math.cos(phi), z: COASTER.z + COASTER.rz * Math.sin(phi), h: coasterHeight(phi) };
}
export const COASTER_BENTS = [];
{
  const C = COASTER;
  for (let i = 0; i < C.n; i++) {
    const a0 = (i / C.n) * Math.PI * 2;
    const a1 = ((i + 1) / C.n) * Math.PI * 2;
    const p0 = coasterPoint(a0);
    const p1 = coasterPoint(a1);
    const ux = p1.x - p0.x;
    const uz = p1.z - p0.z;
    const len = Math.hypot(ux, uz);
    // The track deck slopes from this bent to the next. It collides as three
    // boxes, each from under its lower end to its upper one, so the solid
    // is never more than a few centimetres off the drawn track.
    for (let k = 0; k < 3; k++) {
      const ha = p0.h + ((p1.h - p0.h) * k) / 3;
      const hb = p0.h + ((p1.h - p0.h) * (k + 1)) / 3;
      const t = (k + 0.5) / 3;
      beam(PK, p0.x + ux * t, p0.z + uz * t, ux, uz, len / 3 + 0.1, C.gauge * 2 + 0.6, Math.min(ha, hb) - C.deck, Math.max(ha, hb), 'wood', {
        look: k === 0 ? 'coasterDeck' : 'none', label: 'ON THE COASTER', top: 'ob', phi: a0, h0: p0.h, h1: p1.h, len,
      });
    }
    // The bent at p0: two legs across the track, braced at one or two heights.
    const nx = -uz / len;
    const nz = ux / len;
    for (const sd of [-1, 1]) post(PK, p0.x + nx * C.gauge * sd, p0.z + nz * C.gauge * sd, 0.14, p0.h - C.deck, 'coasterLeg', 'wood');
    const braces = [];
    if (p0.h >= 5) braces.push(0.45);
    if (p0.h >= 8.5) braces.push(0.75);
    for (const f of braces) {
      const y = p0.h * f;
      beam(PK, p0.x, p0.z, nx, nz, C.gauge * 2 + 0.3, 0.2, y, y + 0.22, 'wood', { look: 'coasterBrace', label: 'ON THE COASTER', top: 'ob' });
    }
    COASTER_BENTS.push({ x: p0.x, z: p0.z, h: p0.h, nx, nz, braces });
  }
  // A train of three cars left at the station on the low west side.
  for (let k = 0; k < 3; k++) {
    const phi = Math.PI - 0.05 + k * 0.05;
    const p = coasterPoint(phi);
    const q = coasterPoint(phi + 0.01);
    beam(PK, p.x, p.z, q.x - p.x, q.z - p.z, 2.2, 1.7, p.h, p.h + 0.85, 'metal', {
      look: 'coasterCar', label: 'ON THE COASTER', top: 'ob', car: k,
    });
  }
}

// The log flume: its launch tower, then a trough on stilts sloping down into
// the lagoon. On top of either is out.
export const FLUME = {
  tower: { x: 1641, z: 33, half: 2.2, h: 8.2 },
  path: [[1640, 30, 7.4], [1637, 6, 5.2], [1632, -16, 3.2], [1622, -38, 0.9]],
  width: 1.8,
};
{
  const T = FLUME.tower;
  solid(PK, T.x - T.half, T.x + T.half, T.z - T.half, T.z + T.half, 0, T.h, 'wood', { look: 'flumeTower', label: 'ON THE FLUME', top: 'ob' });
  const P = FLUME.path;
  for (let i = 0; i < P.length - 1; i++) {
    const [ax, az, ah] = P[i];
    const [bx, bz, bh] = P[i + 1];
    const len = Math.hypot(bx - ax, bz - az);
    const n = Math.ceil(len / 3);
    for (let k = 0; k < n; k++) {
      const t0 = k / n;
      const t1 = (k + 1) / n;
      const h = ah + (bh - ah) * t1;
      const cx = ax + (bx - ax) * (t0 + t1) / 2;
      const cz = az + (bz - az) * (t0 + t1) / 2;
      const hA = ah + (bh - ah) * t0;
      beam(PK, cx, cz, bx - ax, bz - az, len / n + 0.05, FLUME.width, Math.max(0, Math.min(hA, h) - 0.7), Math.max(hA, h) + 0.25, 'wood', {
        look: 'flume', label: 'ON THE FLUME', top: 'ob', hA, hB: h, slot: k,
      });
      if (h > 1.2) {
        const sx = ax + (bx - ax) * t1;
        const sz = az + (bz - az) * t1;
        post(PK, sx, sz, 0.16, Math.max(0.3, h - 0.7), 'flumeStilt', 'wood');
      }
    }
  }
}

// The Ferris wheel, turning slowly in the wind. Its A-frame legs (beams in
// slices up to the hub) and the loading platform stand still; the rim, the
// spokes and the gondolas turn, and game.js meets them where they are.
export const WHEEL = {
  x: 1810, z: 20, hubY: 21.5, r: 18, spokes: 16, cars: 16, spin: 0.05,
  legSpread: 11, legZ: 2.4, rimHalf: 0.9,
};
// A gondola: a box this big, hung this far below its pivot on the rim.
export const WHEEL_CAR = { hx: 0.7, hy: 0.6, hz: 0.75, drop: 1.25 };
{
  const W = WHEEL;
  for (const sz of [-1, 1]) {
    for (const sx of [-1, 1]) {
      const fx = W.x + sx * W.legSpread;
      const n = 12;
      for (let k = 0; k < n; k++) {
        const t0 = k / n;
        const t1 = (k + 1) / n;
        const x = fx + (W.x - fx) * ((t0 + t1) / 2);
        beam(PK, x, W.z + sz * W.legZ, 1, 0, 0.5 + Math.abs(W.x - fx) / n, 0.5, W.hubY * t0, W.hubY * t1, 'metal', {
          look: 'none', label: 'ON THE WHEEL', top: 'ob',
        });
      }
    }
  }
  solid(PK, W.x - 7, W.x + 7, W.z - 4, W.z + 4, 0, 0.9, 'wood', { look: 'wheelDeck', top: 'slide' });
  // The ticket shed by the wheel.
  solid(PK, W.x + 14, W.x + 18, W.z - 10, W.z - 6, 0, 2.6, 'wood', { look: 'ticketBooth' });
}

// Overgrowth: grass gone to meadow inside the coaster, round the lagoon and
// beside the wheel (the disc stops sooner in it).
lawn(PK, 1548, 1622, 82, 138);
lawn(PK, 1520, 1650, -120, 8);
lawn(PK, 1760, 1860, -60, 80);
lawn(PK, 1505, 1560, 20, 170);

// ===========================================================================
// Holes
// ===========================================================================

/** Queen City Riverfront — five holes from the ballpark to the garage. */
export const QUEEN_CITY = [
  {
    num: 1,
    name: 'Ballpark Plaza',
    par: 3,
    tee: [144, 0, 142],
    basket: [146, 0, 14],
    fairway: 14,
    blurb: 'Under the highway, then down the plaza between the ballpark and the arena',
  },
  {
    num: 2,
    name: 'The Cage',
    par: 4,
    tee: [118, 0, -6],
    corner: [40, 0, -6],
    basket: [2, 0, -38],
    fairway: 2,
    blurb: 'Keep it under the chain-link roof, then turn it toward the bridge stairs',
  },
  {
    num: 3,
    name: 'Steamboat Stacks',
    par: 3,
    tee: [-48, 0, -40],
    basket: [-166, 0, -50],
    fairway: 12,
    blurb: 'Tee off under the stacks · the river rides the right side',
  },
  {
    num: 4,
    name: 'River Steps',
    par: 4,
    tee: [-196, 0, -42],
    corner: [-268, 0, -50],
    basket: [-364, 0, -32],
    fairway: 14,
    blurb: 'Down the promenade past the river steps · water right, stands left',
  },
  {
    num: 5,
    name: 'Garage Level',
    par: 4,
    tee: [-362, 0, -4],
    basket: [-361, 0, 118],
    fairway: 7,
    // Played under the deck above: the breeze through the open sides is a
    // fraction of the wind outside.
    sheltered: 0.3,
    blurb: 'Low ceiling, concrete columns and parked cars · keep it flat',
  },
];

/** The Mall — five holes through a two-story enclosed mall after hours. */
export const THE_MALL = [
  {
    num: 1,
    name: 'Escalator Run',
    par: 3,
    tee: [1000, 0, -94],
    basket: [1005, 0, 0],
    fairway: 4,
    blurb: 'Split the escalators, duck the skybridge, land in center court',
  },
  {
    num: 2,
    name: 'The Long Hall',
    par: 4,
    tee: [1044, 0, 0],
    basket: [1232, 0, 2],
    fairway: 7,
    blurb: 'Kiosks, kiddie rides and two skybridges to the anchor gate',
  },
  {
    num: 3,
    name: 'Under the Balcony',
    par: 3,
    tee: [1240, 0, 9.6],
    basket: [1152, 0, 9.6],
    fairway: 2.4,
    blurb: 'A five-metre ceiling the whole way · storefronts left, columns right',
  },
  {
    num: 4,
    name: 'Food Court',
    par: 3,
    tee: [1126, 0, -2],
    corner: [1125, 0, 36],
    basket: [1157, 0, 90],
    fairway: 6,
    blurb: 'Up the passage, then turn right over the tables to the carousel',
  },
  {
    num: 5,
    name: 'Last Call',
    par: 5,
    tee: [1126, 0, 88],
    corner: [1124, 0, 2],
    basket: [982, 0, -10],
    fairway: 7,
    blurb: 'Back out of the food court and all the way to center court',
  },
];


/** Starlight Lake Park — five holes through an abandoned amusement park. */
export const STARLIGHT_LAKE = [
  {
    num: 1,
    name: 'Front Gate',
    par: 3,
    tee: [1700, 0, -136],
    basket: [1700, 0, -50],
    fairway: 6,
    blurb: 'Through the arch and the turnstiles · the fence is the boundary',
  },
  {
    num: 2,
    name: 'The Midway',
    par: 4,
    tee: [1700, 0, -36],
    basket: [1700, 0, 128],
    fairway: 9,
    blurb: 'Between the game booths and past the dry fountain · booth roofs are out',
  },
  {
    num: 3,
    name: 'Coaster Lattice',
    par: 3,
    tee: [1682, 0, 142],
    basket: [1588, 0, 112],
    fairway: 5,
    blurb: 'Thread the legs of the coaster into its infield · the track is out',
  },
  {
    num: 4,
    name: 'Flume Lagoon',
    par: 4,
    tee: [1662, 0, 44],
    basket: [1585, 0, -62],
    fairway: 6,
    blurb: 'Past the log flume to the island · the lagoon is water',
  },
  {
    num: 5,
    name: 'The Wheel',
    par: 4,
    tee: [1656, 0, -100],
    basket: [1810, 0, 9],
    fairway: 9,
    blurb: 'Across the back lot to the foot of the Ferris wheel',
  },
];

export const COURSES = {
  riverfront: {
    id: 'riverfront',
    name: 'Queen City Riverfront',
    location: 'Cincinnati, Ohio',
    biome: 'Downtown Riverfront',
    blurb: 'Ballpark plaza, a caged walkway, the river steps and a parking garage',
    holes: QUEEN_CITY,
  },
  mall: {
    id: 'mall',
    name: 'The Mall',
    location: 'Florence, Kentucky',
    biome: 'Two-Story Mall',
    blurb: 'Escalators, skybridges, balconies and the food court, after hours',
    holes: THE_MALL,
    indoor: true,
  },
  park: {
    id: 'park',
    name: 'Starlight Lake Park',
    location: 'Starlight Lake, Ohio',
    biome: 'Abandoned Amusement Park',
    blurb: 'The midway, a wooden coaster, the flume lagoon and the Ferris wheel, closed since 1979',
    holes: STARLIGHT_LAKE,
  },
};

for (const [key, c] of Object.entries(COURSES)) {
  for (const h of c.holes) {
    h.course = key;
    h.theme = key;
    h.urban = true;
    if (c.indoor) h.indoor = true;
  }
}

export const HOLES = QUEEN_CITY;
export const ALL_HOLES = [...QUEEN_CITY, ...THE_MALL, ...STARLIGHT_LAKE];

// ===========================================================================
// Geometry helpers
// ===========================================================================

export function holePath(h) {
  if (h._path) return h._path;
  const p = h.corner ? [h.tee, h.corner, h.basket] : [h.tee, h.basket];
  h._path = p;
  return p;
}

export function holeDistance(h) {
  return Math.hypot(h.basket[0] - h.tee[0], h.basket[2] - h.tee[2]);
}

/** Length of the hole as played (through the corner on a dogleg). */
export function holeLength(h) {
  const pts = holePath(h);
  let d = 0;
  for (let i = 0; i < pts.length - 1; i++) d += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][2] - pts[i][2]);
  return d;
}

export function holeYaw(h, from) {
  const ox = from ? from.x : h.tee[0];
  const oz = from ? from.z : h.tee[2];
  const useCorner = !from && h.corner;
  const tx = useCorner ? h.corner[0] : h.basket[0];
  const tz = useCorner ? h.corner[2] : h.basket[2];
  return Math.atan2(tx - ox, tz - oz);
}

/**
 * Target the dogleg corner only while it is genuinely ahead of the lie.
 * Once the player reaches the second leg—or gets within approach range—the
 * basket becomes the target, preventing the next stance from facing backward.
 */
export function holeAimPoint(h, from) {
  const basket = { x: h.basket[0], z: h.basket[2] };
  if (!h.corner) return basket;

  const basketDist = Math.hypot(basket.x - from.x, basket.z - from.z);
  if (basketDist < 30) return basket;

  const cx = h.corner[0];
  const cz = h.corner[2];
  const legX = basket.x - cx;
  const legZ = basket.z - cz;
  const legLen = Math.hypot(legX, legZ) || 1;
  const rx = from.x - cx;
  const rz = from.z - cz;
  const progressPastCorner = (rx * legX + rz * legZ) / legLen;
  const offLeg = Math.abs(rx * legZ - rz * legX) / legLen;
  const toCorner = Math.hypot(rx, rz);
  const corner = { x: cx, z: cz };
  const clear = lineClear(from.x, from.z, basket.x, basket.z);
  if (progressPastCorner >= -4) {
    // Level with the corner or beyond it. With a wall in the way the corner
    // is still the way out when it is in sight and barely further from the
    // basket (just inside the food court's exit), or when the lie is well
    // off to the side of the second leg (a food court beside the hall);
    // anywhere else, play to the basket.
    if (clear) return basket;
    const backtrack = Math.hypot(cx - basket.x, cz - basket.z) - basketDist;
    if (toCorner > 8 && backtrack < 12 && lineClear(from.x, from.z, cx, cz)) return corner;
    return offLeg > 25 && toCorner > 8 ? corner : basket;
  }
  if (toCorner > 16) return corner;
  // Close to the corner: turn for the basket once it is in sight.
  return toCorner > 8 && !clear ? corner : basket;
}

/** Nothing solid between two points at head height. */
export function lineClear(ax, az, bx, bz, y = 1.3) {
  const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.75));
  for (let i = 1; i < n; i++) {
    const t = i / n;
    if (solidAtHeight(ax + (bx - ax) * t, y, az + (bz - az) * t)) return false;
  }
  return true;
}

export function zoneAt(x, z) {
  for (let i = 0; i < URBAN_ZONES.length; i++) {
    const r = URBAN_ZONES[i];
    if (x > r.minX && x < r.maxX && z > r.minZ && z < r.maxZ) return r;
  }
  return null;
}

/** Inside a course region (leaving it is out of bounds at once). */
export function inPark(x, z) {
  return zoneAt(x, z) !== null;
}

export function isInWater(x, z) {
  for (let i = 0; i < URBAN_WATER.length; i++) {
    const w = URBAN_WATER[i];
    const dx = (x - w.x) / w.rx;
    const dz = (z - w.z) / w.rz;
    if (dx * dx + dz * dz < 1) {
      if (w.islands && w.islands.some((i) => (x - i.x) ** 2 + (z - i.z) ** 2 < i.r * i.r)) continue;
      return w;
    }
  }
  return null;
}

/** The out-of-bounds ground zone at x/z (only out if the disc comes down there). */
export function obZoneAt(x, z) {
  for (let i = 0; i < OB_ZONES.length; i++) {
    const o = OB_ZONES[i];
    if (x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1) return o;
  }
  return null;
}

/** Out of bounds for a disc at this height: off the course, or down in an OB zone. */
export function isOutOfBounds(x, y, z) {
  if (!inPark(x, z)) return true;
  return y < 0.5 && obZoneAt(x, z) !== null;
}

// --- Solid lookup grid -------------------------------------------------------
const SOLID_CELL = 16;
const solidGrid = new Map();
for (const s of SOLIDS) {
  s.cos = Math.cos(s.yaw);
  s.sin = Math.sin(s.yaw);
  const reach = Math.hypot(s.hw, s.hd) + 0.5;
  const gx0 = Math.floor((s.x - reach) / SOLID_CELL);
  const gx1 = Math.floor((s.x + reach) / SOLID_CELL);
  const gz0 = Math.floor((s.z - reach) / SOLID_CELL);
  const gz1 = Math.floor((s.z + reach) / SOLID_CELL);
  for (let gx = gx0; gx <= gx1; gx++) {
    for (let gz = gz0; gz <= gz1; gz++) {
      const k = gx * 65536 + gz;
      let cell = solidGrid.get(k);
      if (!cell) solidGrid.set(k, (cell = []));
      cell.push(s);
    }
  }
}
const EMPTY = [];
export function solidsNear(x, z) {
  return solidGrid.get(Math.floor(x / SOLID_CELL) * 65536 + Math.floor(z / SOLID_CELL)) || EMPTY;
}

function toLocal(s, x, z, out) {
  const dx = x - s.x;
  const dz = z - s.z;
  out.x = dx * s.cos - dz * s.sin;
  out.z = dx * s.sin + dz * s.cos;
  return out;
}
const _l = { x: 0, z: 0 };
const _pl = { x: 0, z: 0 };

/** A solid standing on the ground under x/z (walls, kiosks, buildings). */
export function solidAt(x, z, pad = 0) {
  const list = solidsNear(x, z);
  for (let i = 0; i < list.length; i++) {
    const s = list[i];
    if (s.y0 > 1) continue;
    toLocal(s, x, z, _l);
    if (Math.abs(_l.x) < s.hw + pad && Math.abs(_l.z) < s.hd + pad) return s;
  }
  return null;
}

/** Height of the lowest ceiling over x/z (Infinity outdoors). */
export function ceilingAt(x, z) {
  let c = Infinity;
  const list = solidsNear(x, z);
  for (let i = 0; i < list.length; i++) {
    const s = list[i];
    if (s.y0 < 1.5 || s.y0 >= c) continue;
    toLocal(s, x, z, _l);
    if (Math.abs(_l.x) < s.hw && Math.abs(_l.z) < s.hd) c = s.y0;
  }
  return c;
}

/** A solid occupying the point x/y/z (pad widens it sideways), for keeping cameras clear. */
export function solidAtHeight(x, y, z, pad = 0) {
  const list = solidsNear(x, z);
  for (let i = 0; i < list.length; i++) {
    const s = list[i];
    if (y < s.y0 - pad || y > s.y1 + pad) continue;
    toLocal(s, x, z, _l);
    if (Math.abs(_l.x) < s.hw + pad && Math.abs(_l.z) < s.hd + pad) return s;
  }
  return null;
}

/** Moves a ground point out of any standing solid (so the thrower never stands in a wall). */
export function clearOfSolids(p, pad = 0.5) {
  for (let iter = 0; iter < 6; iter++) {
    const s = solidAt(p.x, p.z, pad);
    if (!s) {
      // A table, bin or planter: step back from it along the way you came at it.
      const q = postAt(p.x, p.z, pad);
      if (!q) return p;
      const dx = p.x - q.x;
      const dz = p.z - q.z;
      const len = Math.hypot(dx, dz);
      const r = q.r + pad + 0.02;
      p.x = q.x + (len > 1e-4 ? dx / len : 1) * r;
      p.z = q.z + (len > 1e-4 ? dz / len : 0) * r;
      continue;
    }
    toLocal(s, p.x, p.z, _l);
    const ex = s.hw + pad - Math.abs(_l.x);
    const ez = s.hd + pad - Math.abs(_l.z);
    if (ex < ez) _l.x = (_l.x >= 0 ? 1 : -1) * (s.hw + pad + 0.02);
    else _l.z = (_l.z >= 0 ? 1 : -1) * (s.hd + pad + 0.02);
    p.x = s.x + _l.x * s.cos + _l.z * s.sin;
    p.z = s.z - _l.x * s.sin + _l.z * s.cos;
  }
  return p;
}

/**
 * The top of a low box (a bench, a planter, a parked car) under x/z that is no
 * higher than yMax, for a disc coming down onto it to rest on; null if none.
 */
export function slideTopUnder(x, z, yMax) {
  const list = solidsNear(x, z);
  let best = null;
  for (let i = 0; i < list.length; i++) {
    const s = list[i];
    if (s.top !== 'slide' || s.y1 > yMax || (best && s.y1 <= best.y1)) continue;
    toLocal(s, x, z, _l);
    if (Math.abs(_l.x) < s.hw && Math.abs(_l.z) < s.hd) best = s;
  }
  return best;
}

export function postAt(x, z, pad = 0) {
  for (let i = 0; i < POSTS.length; i++) {
    const p = POSTS[i];
    const dx = x - p.x;
    const dz = z - p.z;
    const r = p.r + pad;
    if (dx * dx + dz * dz < r * r) return p;
  }
  return null;
}

export function isSafeLie(x, z) {
  return inPark(x, z) && !isInWater(x, z) && !obZoneAt(x, z) && !solidAt(x, z, 0.35) && !postAt(x, z, 0.3);
}

// --- Disc against solids -------------------------------------------------------
export const DISC_R = 0.11;
const DISC_HALF_T = 0.02;

/** How hard each material sends the disc back (normal restitution, kept tangential speed). */
export const SOLID_BOUNCE = {
  concrete: [0.4, 0.74],
  stone: [0.42, 0.74],
  brick: [0.38, 0.72],
  glass: [0.34, 0.8],
  metal: [0.46, 0.76],
  fence: [0.12, 0.5],
  wood: [0.3, 0.7],
  car: [0.3, 0.72],
};

/**
 * Resolve the disc against the solids it is overlapping after a step from
 * `prev` to `pos`. Moves it back out and changes `vel` in place, and returns
 * what happened ({ kind: 'side' | 'ceiling' | 'roof' | 'slide', solid, nx, nz })
 * or null. A 'roof' contact means it came down on top of something that is
 * out of bounds; the caller ends the throw there.
 */
export function solidContact(prev, pos, vel) {
  let result = null;
  for (let pass = 0; pass < 2; pass++) {
    const hit = resolveOne(prev, pos, vel);
    if (!hit) break;
    result = hit;
    if (hit.kind === 'roof') break;
  }
  return result;
}

function resolveOne(prev, pos, vel) {
  const list = solidsNear(pos.x, pos.z);
  for (let i = 0; i < list.length; i++) {
    const s = list[i];
    if (pos.y + DISC_HALF_T <= s.y0 || pos.y - DISC_HALF_T >= s.y1) continue;
    const hw = s.hw + DISC_R;
    const hd = s.hd + DISC_R;
    toLocal(s, pos.x, pos.z, _l);
    const ax = Math.abs(_l.x);
    const az = Math.abs(_l.z);
    if (ax >= hw || az >= hd) continue;

    toLocal(s, prev.x, prev.z, _pl);
    const pax = Math.abs(_pl.x);
    const paz = Math.abs(_pl.z);
    const wasInXZ = pax < hw && paz < hd;

    let face;
    if (wasInXZ && prev.y + DISC_HALF_T <= s.y0 + 1e-6) face = 'bottom';
    else if (wasInXZ && prev.y - DISC_HALF_T >= s.y1 - 1e-6) face = 'top';
    else if (!wasInXZ) {
      if (pax >= hw && paz < hd) face = 'x';
      else if (paz >= hd && pax < hw) face = 'z';
      else {
        const tx = (pax - hw) / Math.max(1e-6, pax - ax);
        const tz = (paz - hd) / Math.max(1e-6, paz - az);
        face = tx >= tz ? 'x' : 'z';
      }
    } else {
      // Already inside (released against a wall, say): leave by the shortest way.
      const dx = hw - ax;
      const dz = hd - az;
      const dBottom = s.y0 > 0.3 ? pos.y - s.y0 : Infinity;
      const dTop = s.y1 - pos.y;
      const m = Math.min(dx, dz, dBottom, dTop);
      face = m === dx ? 'x' : m === dz ? 'z' : m === dBottom ? 'bottom' : 'top';
    }

    if (face === 'bottom') {
      pos.y = s.y0 - DISC_HALF_T - 0.02;
      vel.y = -Math.abs(vel.y) * 0.3 - 0.15;
      vel.x *= 0.84;
      vel.z *= 0.84;
      return { kind: 'ceiling', solid: s, nx: 0, nz: 0 };
    }
    if (face === 'top') {
      if (s.top === 'ob') {
        pos.y = s.y1 + 0.02;
        vel.x = 0;
        vel.y = 0;
        vel.z = 0;
        return { kind: 'roof', solid: s, nx: 0, nz: 0 };
      }
      // A low box: the disc tips off the nearer long edge and drops.
      face = hw - ax < hd - az ? 'x' : 'z';
      const n = pushOut(s, pos, face, hw, hd);
      const speed = Math.hypot(vel.x, vel.z);
      vel.x = n.nx * Math.min(1.2, 0.4 + speed * 0.2);
      vel.z = n.nz * Math.min(1.2, 0.4 + speed * 0.2);
      vel.y = Math.min(vel.y, 0);
      return { kind: 'slide', solid: s, nx: n.nx, nz: n.nz };
    }

    const n = pushOut(s, pos, face, hw, hd);
    const [e, keep] = SOLID_BOUNCE[s.mat] || SOLID_BOUNCE.concrete;
    const vn = vel.x * n.nx + vel.z * n.nz;
    if (vn < 0) {
      const tx = vel.x - vn * n.nx;
      const tz = vel.z - vn * n.nz;
      vel.x = tx * keep - vn * e * n.nx;
      vel.z = tz * keep - vn * e * n.nz;
      vel.y *= 0.7;
    }
    return { kind: 'side', solid: s, nx: n.nx, nz: n.nz };
  }
  return null;
}

function pushOut(s, pos, face, hw, hd) {
  toLocal(s, pos.x, pos.z, _l);
  let nlx = 0;
  let nlz = 0;
  if (face === 'x') {
    nlx = _l.x >= 0 ? 1 : -1;
    _l.x = nlx * (hw + 0.012);
  } else {
    nlz = _l.z >= 0 ? 1 : -1;
    _l.z = nlz * (hd + 0.012);
  }
  pos.x = s.x + _l.x * s.cos + _l.z * s.sin;
  pos.z = s.z - _l.x * s.sin + _l.z * s.cos;
  return { nx: nlx * s.cos + nlz * s.sin, nz: -nlx * s.sin + nlz * s.cos };
}

// --- Surfaces -----------------------------------------------------------------
export const SURFACE_FRICTION = {
  tile: 2.3,      // polished mall floor: the disc slides a long way
  concrete: 2.7,  // plazas, promenade and garage deck
  lawn: 3.9,      // park grass
  rough: 6.4,     // anything else soft
};

export function lawnAt(x, z) {
  for (let i = 0; i < LAWNS.length; i++) {
    const l = LAWNS[i];
    if (x > l.x0 && x < l.x1 && z > l.z0 && z < l.z1) return l;
  }
  return null;
}

export function getSurfaceType(x, z) {
  if (isInWater(x, z)) return 'water';
  if (lawnAt(x, z)) return 'lawn';
  const zone = zoneAt(x, z);
  return zone ? zone.ground : 'concrete';
}

export function feet(meters) {
  return Math.round(meters * 3.28084);
}

export function distToSegment(x, z, ax, az, bx, bz) {
  const abx = bx - ax;
  const abz = bz - az;
  const len2 = abx * abx + abz * abz || 1;
  let t = ((x - ax) * abx + (z - az) * abz) / len2;
  t = Math.max(0, Math.min(1, t));
  return { dist: Math.hypot(x - ax - abx * t, z - az - abz * t), t };
}

export function coursePar(course) {
  return course.holes.reduce((sum, hole) => sum + hole.par, 0);
}
export const COURSE_PAR = coursePar(COURSES.riverfront);
