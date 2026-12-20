// Layout and collision checks for the three urban courses.
import * as COURSE from '../src/course.js';
import { createFlight, stepFlight, powerForDistance, recommendedDisc } from '../src/flight.js';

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
  holeAimPoint,
  postAt,
  slideTopUnder,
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
  'SOLID_BOUNCE', 'solidContact', 'solidAt', 'solidAtHeight', 'ceilingAt', 'clearOfSolids', 'slideTopUnder', 'obZoneAt',
  'holePath', 'holeDistance', 'holeYaw', 'holeAimPoint', 'isInWater', 'inPark', 'isSafeLie',
  'SURFACE_FRICTION', 'getSurfaceType', 'feet', 'distToSegment', 'COURSE_PAR', 'coursePar',
]) {
  assert(exp in COURSE, `export ${exp} exists in src/course.js`);
}

// 2. Three urban courses, five holes each
const keys = Object.keys(COURSES);
assert(keys.length === 3 && ['riverfront', 'mall', 'park'].every((k) => keys.includes(k)), `riverfront, mall and park are the courses (got ${keys.join(', ')})`);
assert(ALL_HOLES.length === 15, `ALL_HOLES has 15 holes (got ${ALL_HOLES.length})`);
for (const key of keys) {
  const c = COURSES[key];
  assert(c.holes.length === 5, `${key} has 5 holes`);
  assert(typeof c.location === 'string' && c.location.length > 0, `${key} has a location (${c.location})`);
  assert(typeof c.blurb === 'string' && c.blurb.length > 0, `${key} has a blurb`);
  c.holes.forEach((h, i) => assert(h.num === i + 1 && h.course === key, `${key} hole ${i + 1} numbered and tagged`));
}
assert(coursePar(COURSES.riverfront) === 18, `Queen City Riverfront par 18 (got ${coursePar(COURSES.riverfront)})`);
assert(coursePar(COURSES.mall) === 18, `The Mall par 18 (got ${coursePar(COURSES.mall)})`);
assert(coursePar(COURSES.park) === 18, `Starlight Lake Park par 18 (got ${coursePar(COURSES.park)})`);
assert(!COURSES.park.indoor, 'the park is outdoors');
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
  const side = hits.find((h) => h.kind === 'side' && (h.solid === b || h.solid.bench === b));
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

// 8b. A disc can rest on a low box (bench, planter, car); the lie is beside it
{
  const planter = SOLIDS.find((s) => s.course === 'mall' && s.mat === 'stone' && s.y1 < 1);
  assert(slideTopUnder(planter.x, planter.z, planter.y1 + 0.02) === planter, 'a disc coming down on a planter rests on it');
  assert(slideTopUnder(planter.x, planter.z, planter.y1 - 0.1) === null, 'a disc below a planter top does not rest on it');
  assert(slideTopUnder(planter.x + planter.hw + 0.05, planter.z, 2) === null, 'a disc just past a planter edge does not rest on it');
  const wall = SOLIDS.find((s) => s.top === 'ob');
  assert(slideTopUnder(wall.x, wall.z, wall.y1 + 1) === null, 'a roof or a wall top is never a resting place');
  const table = POSTS.find((p) => p.look === 'table');
  const lie = { x: table.x + 0.2, z: table.z };
  clearOfSolids(lie, 0.45);
  assert(!postAt(lie.x, lie.z, 0.4), `a lie under a table is moved beside it (${Math.hypot(lie.x - table.x, lie.z - table.z).toFixed(2)} m out)`);
}

// 9. Doglegs aim where a player would: at the corner until the basket is in sight
{
  const hole = (course, num) => ALL_HOLES.find((h) => h.course === course && h.num === num);
  const aimsAt = (h, x, z) => {
    const a = holeAimPoint(h, { x, z });
    return a.x === h.basket[0] && a.z === h.basket[2] ? 'basket' : 'corner';
  };
  const last = hole('mall', 5);
  assert(aimsAt(last, last.tee[0], last.tee[2]) === 'corner', 'Last Call tee aims down the passage, not through the food court wall');
  assert(aimsAt(last, 1074, 44) === 'corner', 'Last Call from the walled-off food court corner still plays to the passage');
  assert(aimsAt(last, 1090, -2) === 'basket', 'Last Call from the East hall plays to the basket');
  assert(aimsAt(last, 1116.9, 15.5) === 'corner', 'Last Call from just inside the food court exit, the hall hidden by glass, plays out through the corner');
  assert(aimsAt(last, 1128, -0.4) === 'basket', 'Last Call from beside the corner plays down the hall, not back to the corner');
  const cage = hole('riverfront', 2);
  assert(aimsAt(cage, cage.tee[0], cage.tee[2]) === 'corner', 'The Cage tee aims down the cage');
  assert(aimsAt(cage, 64, -6) === 'corner', 'still inside the cage, play out of its end first');
  assert(aimsAt(cage, 36, -9) === 'basket', 'out of the cage, turn for the basket');
}

// 10. Every hole plays fair: a perfect-release expert (a spread of lofts,
// hyzer and aim, but only lines that stay in bounds) can birdie it, and
// cannot eagle it. Catches a ceiling or wall that makes the par impossible.
{
  const remaining = (h, x, z) => {
    const a = holeAimPoint(h, { x, z });
    if (a.x === h.basket[0] && a.z === h.basket[2]) return Math.hypot(h.basket[0] - x, h.basket[2] - z);
    return Math.hypot(a.x - x, a.z - z) + Math.hypot(h.basket[0] - a.x, h.basket[2] - a.z);
  };
  const fly = (x, z, yaw, loftDeg, hyzerDeg, power, dist, discId) => {
    const f = createFlight({ x, y: 1.3, z, yaw, loftDeg, hyzerDeg, power, dist, discId });
    const prev = { x: 0, y: 0, z: 0 };
    for (let i = 0; i < 2400; i++) {
      prev.x = f.pos.x;
      prev.y = f.pos.y;
      prev.z = f.pos.z;
      const r = stepFlight(f, 1 / 120);
      const hit = solidContact(prev, f.pos, f.vel);
      if (hit && hit.kind === 'roof') return null;
      if (!inPark(f.pos.x, f.pos.z)) return null;
      if (f.pos.y < 0.3 && (obZoneAt(f.pos.x, f.pos.z) || isInWater(f.pos.x, f.pos.z))) return null;
      if (r === 'stop') break;
    }
    return postAt(f.pos.x, f.pos.z, 0) ? null : { x: f.pos.x, z: f.pos.z };
  };
  const bestThrow = (h, x, z) => {
    let best = null;
    for (const t of [holeAimPoint(h, { x, z }), { x: h.basket[0], z: h.basket[2] }]) {
      const dist = Math.hypot(t.x - x, t.z - z);
      const yaw0 = Math.atan2(t.x - x, t.z - z);
      for (const discId of new Set([recommendedDisc(dist), 'driver'])) {
        for (const loft of [14, 11, 8, 5]) {
          for (const hy of [-14, -6, 10]) {
            const power = powerForDistance(dist, loft, hy, 1.3, discId, 'rhbh');
            for (const off of [-8, -4, 0, 4, 8]) {
              const land = fly(x, z, yaw0 + (off * Math.PI) / 180, loft, hy, power, dist, discId);
              if (!land) continue;
              const rem = remaining(h, land.x, land.z);
              if (!best || rem < best.rem) best = { ...land, rem };
            }
          }
        }
      }
    }
    return best;
  };
  for (const h of ALL_HOLES) {
    let x = h.tee[0];
    let z = h.tee[2];
    let score = 99;
    for (let n = 1; n <= 6; n++) {
      const b = bestThrow(h, x, z);
      if (!b) break;
      x = b.x;
      z = b.z;
      if (b.rem <= 9) {
        score = n + 1;
        break;
      }
    }
    assert(score <= h.par - 1, `${h.course} H${h.num} ${h.name}: a perfect thrower can birdie it (best ${score}, par ${h.par})`);
    assert(score >= h.par - 1, `${h.course} H${h.num} ${h.name}: not eagle-able (best ${score}, par ${h.par})`);
  }
}

// 10h. Kiddie rides collide as drawn: past the narrow body's side there is
// air above the base, and the long body still stops a disc end on.
{
  const { RIDE, MALL_RIDES } = COURSE;
  for (const [x, z] of MALL_RIDES) {
    const beside = solidAtHeight(x, 0.8, z + RIDE.bodyHalfZ + 0.15);
    const endOn = solidAtHeight(x + RIDE.bodyHalfX - 0.05, 0.8, z);
    const onBase = slideTopUnder(x, z + RIDE.baseHalf - 0.1, 2);
    if (beside || !endOn || !onBase || Math.abs(onBase.y1 - RIDE.baseH) > 1e-6) {
      assert(false, `kiddie ride at ${x},${z} collides as drawn`);
    }
  }
  assert(!POSTS.some((p) => p.look === 'kiddieRide' && p.r >= 0.2), 'no disc perches on a kiddie ride\'s light');
  assert(true, `${MALL_RIDES.length} kiddie rides collide as base, body and pole`);
}

// 10i. The carousel collides as drawn, not as one drum: a low deck a disc can
// land on, the centre pole, and open air between the deck and the roof
// (where the horses turn), so a disc can fly in under the roof.
{
  const C = COURSE.CAROUSEL;
  const here = POSTS.filter((p) => Math.hypot(p.x - C.x, p.z - C.z) < C.roofR);
  const deck = here.find((p) => p.look === 'carousel');
  const pole = here.find((p) => p.look === 'carouselPole');
  assert(deck && deck.r === C.r && deck.h === C.deckH && deck.r >= 0.2, 'the carousel deck is low, and a disc can rest on it');
  assert(pole && pole.r < 1 && pole.h <= C.roofY0, 'the carousel pole reaches up to the roof');
  assert(here.every((p) => p === deck || p === pole || p.h <= C.deckH), 'nothing else stands under the carousel roof');
  assert(!solidAtHeight(C.x + C.horseRings[0], 2, C.z) && C.roofY0 > 2.6, 'air under the carousel roof where the horses turn');
  assert(C.roofTop > C.roofRim && C.roofRim > C.roofY0 && C.roofTop < COURSE.MALL.foodCourt.roof, 'the carousel roof sits under the food court ceiling');
}

// 10f. Garage columns are square, as drawn: a disc just inside a corner meets
// one, and a hit on a face sends it straight back.
{
  const cols = SOLIDS.filter((s) => s.look === 'column');
  assert(cols.length === 4 * 14 && !POSTS.some((p) => p.look === 'column'), `${cols.length} square garage columns, none left as round posts`);
  const c = cols[0];
  const corner = solidAt(c.x + c.hw - 0.02, c.z + c.hd - 0.02, 0);
  assert(corner === c, 'a column has its corners');
  // Straight at the middle of a face: back off it along the same line.
  const { hits } = throwAt({ x: c.x, y: 1.2, z: c.z + 5, yaw: Math.PI, power: 40, loftDeg: 0 }, 600);
  const hit = hits.find((h) => h.solid === c);
  assert(hit && hit.kind === 'side' && hit.vel.z > 0 && Math.abs(hit.vel.x) < 0.5 * hit.vel.z, `a disc thrown at a column's face comes straight back (${hit ? `${hit.vel.x.toFixed(2)}, ${hit.vel.z.toFixed(2)}` : 'no hit'})`);
}

// 10e. Food-court tables collide as drawn: the top at its own radius, and four
// stools around it with room for a disc between them.
{
  const { TABLE, FOOD_TABLES } = COURSE;
  const tables = POSTS.filter((p) => p.look === 'table');
  const stools = POSTS.filter((p) => p.look === 'stool');
  assert(tables.length === FOOD_TABLES.length && tables.length > 20 && tables.every((t) => t.r === TABLE.r && t.h === TABLE.h), `${tables.length} tables, each ${TABLE.r} m round and ${TABLE.h} m high`);
  assert(stools.length === tables.length * 4, `four stools a table (${stools.length})`);
  // Between two stools of a table, beyond its top, a disc meets nothing.
  const t = tables[0];
  const a = TABLE.stoolA0 + Math.PI / 4;
  const gap = [t.x + Math.cos(a) * TABLE.stoolRing, t.z + Math.sin(a) * TABLE.stoolRing];
  assert(!postAt(gap[0], gap[1], DISC_R), 'a disc fits between two stools');
  assert(postAt(t.x + Math.cos(TABLE.stoolA0) * TABLE.stoolRing, t.z + Math.sin(TABLE.stoolA0) * TABLE.stoolRing) !== null, 'and meets a stool where one is drawn');
}

// 10d. Park benches collide as drawn: the seat at seat height, the backrest
// along the edge opposite the way the bench faces.
{
  const { BENCH } = COURSE;
  let bad = 0;
  for (const b of rfBenches) {
    const [fx, fz] = b.face;
    const seat = slideTopUnder(b.cx + fx * 0.15, b.cz + fz * 0.15, 2);
    const back = slideTopUnder(b.cx - fx * 0.27, b.cz - fz * 0.27, 2);
    if (!seat || Math.abs(seat.y1 - BENCH.seatH) > 1e-6) bad += 1;
    if (!back || Math.abs(back.y1 - BENCH.backH) > 1e-6) bad += 1;
  }
  assert(rfBenches.length >= 15 && bad === 0, `every park bench: seat at ${BENCH.seatH} m, backrest at ${BENCH.backH} m behind it (${rfBenches.length} benches, ${bad} wrong)`);
}

// 10c. Parked cars collide as drawn: the hood and trunk at the body's height,
// the cabin (behind the middle) at the roof.
{
  const { GARAGE_CARS, CAR } = COURSE;
  let bad = 0;
  for (const c of GARAGE_CARS) {
    const noseDir = c.flip ? -1 : 1;
    const hood = slideTopUnder(c.x + noseDir * 1.8, c.z, 3);
    const trunk = slideTopUnder(c.x - noseDir * 2.0, c.z, 3);
    const roof = slideTopUnder(c.x - noseDir * CAR.cabinBack, c.z, 3);
    if (!hood || Math.abs(hood.y1 - CAR.bodyH) > 1e-6) bad += 1;
    if (!trunk || Math.abs(trunk.y1 - CAR.bodyH) > 1e-6) bad += 1;
    if (!roof || Math.abs(roof.y1 - CAR.cabinH) > 1e-6) bad += 1;
  }
  assert(GARAGE_CARS.length > 30 && bad === 0, `every parked car: hood and trunk at ${CAR.bodyH} m, roof at ${CAR.cabinH} m (${GARAGE_CARS.length} cars, ${bad} wrong)`);
}

// 10b. The escalators collide where they are drawn: the solid over every
// stretch is within 0.35 m of the handrails, a metre above the sloping steps.
{
  const { ESCALATORS, MALL } = COURSE;
  for (const e of ESCALATORS) {
    let worst = 0;
    for (let z = e.z0 + 0.05; z < e.z1; z += 0.25) {
      const rails = (MALL.balconyY1 * (z - e.z0)) / (e.z1 - e.z0) + 1.0;
      const top = SOLIDS.filter((s) => s.label === 'ON THE ESCALATOR' && Math.abs(s.x - (e.x0 + e.x1) / 2) < 0.5 && Math.abs(z - s.z) <= s.hd)
        .reduce((m, s) => Math.max(m, s.y1), 0);
      worst = Math.max(worst, Math.abs(top - rails));
    }
    assert(worst <= 0.35, `escalator at x ${e.x0} collides within 0.35 m of its handrails (worst ${worst.toFixed(2)} m)`);
  }
}

// 10g. An outdoor hole played under a roof from tee to basket is sheltered
// from the wind; one in the open is not.
for (const h of ALL_HOLES) {
  if (COURSES[h.course].indoor) continue;
  const path = holePath(h);
  let covered = 0;
  let n = 0;
  for (let i = 0; i < path.length - 1; i++) {
    for (let t = 0; t <= 1; t += 0.05) {
      n += 1;
      if (ceilingAt(path[i][0] + (path[i + 1][0] - path[i][0]) * t, path[i][2] + (path[i + 1][2] - path[i][2]) * t) < 6) covered += 1;
    }
  }
  const underRoof = covered === n;
  assert(underRoof === (h.sheltered != null && h.sheltered < 1), `${h.course} H${h.num} ${h.name}: ${underRoof ? 'under a roof, sheltered' : 'in the open, full wind'} (${covered}/${n} covered)`);
}

// 11. OB zones and zones are well formed
assert(OB_ZONES.every((o) => o.x1 > o.x0 && o.z1 > o.z0 && typeof o.label === 'string'), 'OB zones are well formed and labelled');
assert(URBAN_ZONES.length === 3, 'one play zone per course');

if (failed) {
  console.error(`\n${failed} course-layout assertion(s) failed`);
  process.exit(1);
}
console.log('\nall course-layout assertions passed');
