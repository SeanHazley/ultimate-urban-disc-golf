// Layout and collision checks for the two urban courses.
import * as COURSE from '../src/course.js';
import { createFlight, stepFlight } from '../src/flight.js';

const {
  COURSES,
  ALL_HOLES,
  SOLIDS,
  POSTS,
  OB_ZONES,
  URBAN_ZONES,
  SOLID_BOUNCE,
  DISC_R,
  holePath,
  inPark,
  isSafeLie,
  isInWater,
  obZoneAt,
  solidAt,
  solidAtHeight,
  ceilingAt,
  clearOfSolids,
  solidContact,
  getSurfaceType,
  SURFACE_FRICTION,
  coursePar,
} = COURSE;

let failed = 0;
function assert(cond, msg) {
  if (!cond) {
    failed += 1;
    console.error('FAIL', msg);
  } else {
    console.log('ok', msg);
  }
}

// 1. Exports the game relies on
for (const exp of [
  'COURSES', 'HOLES', 'ALL_HOLES', 'SOLIDS', 'POSTS', 'OB_ZONES', 'LAWNS', 'URBAN_ZONES', 'URBAN_WATER',
  'SOLID_BOUNCE', 'solidContact', 'solidAt', 'solidAtHeight', 'ceilingAt', 'clearOfSolids', 'obZoneAt',
  'holePath', 'holeDistance', 'holeYaw', 'holeAimPoint', 'isInWater', 'inPark', 'isSafeLie',
  'SURFACE_FRICTION', 'getSurfaceType', 'feet', 'distToSegment', 'COURSE_PAR', 'coursePar',
]) {
  assert(exp in COURSE, `export ${exp} exists in src/course.js`);
}

// 2. Two urban courses, five holes each
const keys = Object.keys(COURSES);
assert(keys.length === 2 && keys.includes('riverfront') && keys.includes('mall'), `riverfront and mall are the only courses (got ${keys.join(', ')})`);
assert(ALL_HOLES.length === 10, `ALL_HOLES has 10 holes (got ${ALL_HOLES.length})`);
for (const key of keys) {
  const c = COURSES[key];
  assert(c.holes.length === 5, `${key} has 5 holes`);
  assert(typeof c.location === 'string' && c.location.length > 0, `${key} has a location (${c.location})`);
  assert(typeof c.blurb === 'string' && c.blurb.length > 0, `${key} has a blurb`);
  c.holes.forEach((h, i) => assert(h.num === i + 1 && h.course === key, `${key} hole ${i + 1} numbered and tagged`));
}
assert(coursePar(COURSES.riverfront) === 17, `Queen City Riverfront par 17 (got ${coursePar(COURSES.riverfront)})`);
assert(coursePar(COURSES.mall) === 18, `The Mall par 18 (got ${coursePar(COURSES.mall)})`);
assert(COURSES.mall.indoor === true && COURSES.mall.holes.every((h) => h.indoor), 'the mall and its holes are indoor');

// 3. Every tee, corner and basket is a playable lie inside its course
for (const h of ALL_HOLES) {
  for (const [label, p] of [['tee', h.tee], ['corner', h.corner], ['basket', h.basket]]) {
    if (!p) continue;
    assert(isSafeLie(p[0], p[2]), `${h.course} H${h.num} ${label} [${p[0]}, ${p[2]}] is a safe lie`);
    assert(inPark(p[0], p[2]), `${h.course} H${h.num} ${label} is inside the course`);
  }
}

// 4. Hole lengths and a clear line at head height along every leg
for (const h of ALL_HOLES) {
  const pts = holePath(h);
  let len = 0;
  let blocked = null;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, , az] = pts[i];
    const [bx, , bz] = pts[i + 1];
    const L = Math.hypot(bx - ax, bz - az);
    len += L;
    for (let d = 0; d <= L && !blocked; d += 0.5) {
      const x = ax + ((bx - ax) * d) / L;
      const z = az + ((bz - az) * d) / L;
      const s = solidAtHeight(x, 1.3, z, 0);
      if (s) blocked = `${s.look} at (${x.toFixed(1)}, ${z.toFixed(1)})`;
    }
  }
  const [lo, hi] = h.par === 3 ? [30, 160] : h.par === 4 ? [80, 220] : [150, 320];
  assert(len >= lo && len <= hi, `${h.course} H${h.num} par ${h.par} length ${len.toFixed(1)} m in [${lo}, ${hi}]`);
  assert(!blocked, `${h.course} H${h.num} line is clear at head height${blocked ? ` (blocked by ${blocked})` : ''}`);
}

// 5. Surfaces: polished tile slides furthest, lawn grabs
assert(SURFACE_FRICTION.tile < SURFACE_FRICTION.concrete && SURFACE_FRICTION.concrete < SURFACE_FRICTION.lawn, 'tile < concrete < lawn friction');
assert(getSurfaceType(1100, 0) === 'tile', 'mall hall floor is tile');
assert(getSurfaceType(144, 60) === 'concrete', 'ballpark plaza is concrete');
assert(getSurfaceType(-120, 30) === 'lawn', 'riverfront park is lawn');
assert(isInWater(0, -300), 'the river is water');
assert(isInWater(1013, -12), 'the mall fountain is water');
assert(obZoneAt(90, 6) && obZoneAt(90, 6).label === 'ON THE ROAD', 'the road beside the cage is out of bounds');

// 6. Walls, benches and trash cans exist on both courses
const rfBenches = SOLIDS.filter((s) => s.course === 'riverfront' && s.look === 'parkBench');
const mallBenches = SOLIDS.filter((s) => s.course === 'mall' && s.look === 'bench');
const rfTrash = POSTS.filter((p) => p.course === 'riverfront' && p.look === 'trash');
const mallTrash = POSTS.filter((p) => p.course === 'mall' && p.look === 'trash');
assert(rfBenches.length >= 12 && mallBenches.length >= 8, `benches on both courses (${rfBenches.length} / ${mallBenches.length})`);
assert(rfTrash.length >= 12 && mallTrash.length >= 8, `trash cans on both courses (${rfTrash.length} / ${mallTrash.length})`);
assert([...rfTrash, ...mallTrash].every((p) => SOLID_BOUNCE[p.mat]), 'every trash can has a bounce material');
assert(SOLIDS.every((s) => SOLID_BOUNCE[s.mat]), 'every solid has a bounce material');
assert(SOLID_BOUNCE.metal[0] > SOLID_BOUNCE.wood[0] && SOLID_BOUNCE.wood[0] > SOLID_BOUNCE.fence[0], 'metal is livelier than wood, wood than a chain-link fence');

// 7. A disc thrown at a wall bounces back off it and never passes through
function throwAt(opts, steps = 4000) {
  const f = createFlight({ dist: 60, ...opts });
  const prev = { x: 0, y: 0, z: 0 };
  const hits = [];
  for (let i = 0; i < steps; i++) {
    prev.x = f.pos.x;
    prev.y = f.pos.y;
    prev.z = f.pos.z;
    const r = stepFlight(f, 1 / 120);
    const hit = solidContact(prev, f.pos, f.vel);
    if (hit) hits.push({ ...hit, vel: { ...f.vel }, pos: { ...f.pos } });
    if (hit && hit.kind === 'roof') break;
    if (r === 'stop') break;
  }
  return { f, hits };
}

{
  // The west anchor store of the mall: a glass wall at x 869..870.
  const { f, hits } = throwAt({ x: 890, y: 1.4, z: 0, yaw: -Math.PI / 2, power: 70, loftDeg: 4 });
  const side = hits.find((h) => h.kind === 'side');
  assert(Boolean(side), 'a flat throw into the mall end wall hits it');
  assert(side && side.nx > 0.9, 'the wall pushes the disc back east');
  assert(side && side.vel.x > 0, 'the disc comes back off the wall');
  assert(f.pos.x >= 870 + DISC_R - 1e-6, `the disc stays on the mall side of the wall (x ${f.pos.x.toFixed(2)})`);
}

{
  // Same speed into concrete and into the cage's chain-link: the fence soaks it up.
  const speedAfter = (s) => {
    const prev = { x: s.x, y: 1.5, z: s.z - s.hd - 0.4 };
    const pos = { x: s.x, y: 1.5, z: s.z - s.hd + 0.01 };
    const vel = { x: 0, y: 0, z: 20 };
    solidContact(prev, pos, vel);
    return -vel.z;
  };
  const glassWall = SOLIDS.find((s) => s.course === 'mall' && s.mat === 'glass' && s.hw > 5 && s.y0 === 0);
  const fence = SOLIDS.find((s) => s.course === 'riverfront' && s.mat === 'fence' && s.y0 === 0);
  const off = speedAfter(glassWall);
  const offFence = speedAfter(fence);
  assert(off > 0 && Math.abs(off - 20 * SOLID_BOUNCE.glass[0]) < 0.01, `glass returns ${(SOLID_BOUNCE.glass[0] * 100).toFixed(0)}% of the head-on speed (got ${off.toFixed(2)})`);
  assert(offFence > 0 && offFence < off, `the chain-link fence returns less than glass (${offFence.toFixed(2)} < ${off.toFixed(2)})`);
}

{
  // A low throw into a riverwalk bench bounces off its side.
  const b = rfBenches.find((s) => s.hw > s.hd);
  const { f, hits } = throwAt({ x: b.x, y: 0.5, z: b.z + 6, yaw: Math.PI, power: 40, loftDeg: 0 }, 600);
  const side = hits.find((h) => h.kind === 'side' && h.solid === b);
  assert(Boolean(side), 'a low throw hits the bench');
  assert(side && side.vel.z > 0, 'the disc comes back off the bench');
  assert(!solidAt(f.pos.x, f.pos.z, 0) || f.pos.y > b.y1, 'the disc does not end up inside the bench');
}

{
  // Landing on a bench seat: it slides off rather than staying up there.
  const b = mallBenches[0];
  const prev = { x: b.x, y: b.y1 + 0.2, z: b.z };
  const pos = { x: b.x + 0.1, y: b.y1 - 0.01, z: b.z };
  const vel = { x: 2, y: -3, z: 0 };
  const hit = solidContact(prev, pos, vel);
  assert(hit && hit.kind === 'slide', 'a disc dropping onto a mall bench slides off it');
}

{
  // Up into the garage ceiling: it knocks the disc back down.
  const { f, hits } = throwAt({ x: -362, y: 1.4, z: 20, yaw: 0, power: 60, loftDeg: 30 });
  const ceil = hits.find((h) => h.kind === 'ceiling');
  assert(Boolean(ceil), 'a lofted throw in the garage hits the ceiling');
  assert(f.pos.y < ceilingAt(-362, 20), 'the disc stays under the garage ceiling');
}

{
  // Landing on top of the ballpark is out, with its label.
  const prev = { x: 75, y: 22, z: 60 };
  const pos = { x: 75, y: 20.9, z: 60 };
  const vel = { x: 0, y: -4, z: 0 };
  const hit = solidContact(prev, pos, vel);
  assert(hit && hit.kind === 'roof' && hit.solid.label === 'IN THE BALLPARK', 'landing on the ballpark is out (IN THE BALLPARK)');
}

// 8. Lies pushed out of walls land outside them
{
  const p = { x: 869.6, z: 0 };
  clearOfSolids(p, 0.45);
  assert(!solidAt(p.x, p.z, 0.4) && p.x > 870, `a lie inside the end wall is moved clear (x ${p.x.toFixed(2)})`);
}

// 9. OB zones and zones are well formed
assert(OB_ZONES.every((o) => o.x1 > o.x0 && o.z1 > o.z0 && typeof o.label === 'string'), 'OB zones are well formed and labelled');
assert(URBAN_ZONES.length === 2, 'one play zone per course');

if (failed) {
  console.error(`\n${failed} course-layout assertion(s) failed`);
  process.exit(1);
}
console.log('\nall course-layout assertions passed');
