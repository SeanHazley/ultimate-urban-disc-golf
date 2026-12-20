import * as THREE from 'three';
import {
  COURSES,
  URBAN_WATER,
  FOUNTAIN,
  LAGOON,
  WHEEL,
  WHEEL_CAR,
  riverBankZ,
  SOLIDS,
  POSTS,
  OB_ZONES,
  LAWNS,
  coursePar,
  holeDistance,
  holeLength,
  holeAimPoint,
  lineClear,
  holeYaw,
  holePath,
  isInWater,
  isSafeLie,
  BASKET_SCALE,
  inPark,
  obZoneAt,
  solidAt,
  solidAtHeight,
  postAt,
  ceilingAt,
  clearOfSolids,
  slideTopUnder,
  solidContact,
  SOLID_BOUNCE,
  CAROUSEL,
  ESCALATORS,
  DISC_R,
  feet,
  getSurfaceType,
  SURFACE_FRICTION,
} from './course.js';
import { createWorld } from './world.js';
import * as FLIGHT_MOD from './flight.js';
import { createFlight, stepFlight, powerForDistance, MAX_FLIGHT_SECONDS, MAX_POWER, GROUND } from './flight.js';
import { createMusicEngine, COURSE_TRACKS } from './music.js';
import { createPlatform } from './platform.js';

const platform = createPlatform();

const getDiscMoulds = () => FLIGHT_MOD.DISC_MOULDS || {};
const getRecommendedDisc = (dist) => (FLIGHT_MOD.recommendedDisc ? FLIGHT_MOD.recommendedDisc(dist) : 'fairway');

const canvas = document.getElementById('view');
const hud = document.getElementById('hud');
const titleScreen = document.getElementById('title-screen');
const scorecard = document.getElementById('scorecard');
const holeCard = document.getElementById('hole-card');
const toastEl = document.getElementById('toast');
const throwBtn = document.getElementById('throw-btn');
const angleInput = document.getElementById('arm-angle');
const loftInput = document.getElementById('throw-loft');
const hyzerInput = document.getElementById('disc-angle');
const powerInput = document.getElementById('power');
const sliderStepButtons = [...document.querySelectorAll('.slider-step')];
const angleReadout = document.getElementById('angle-readout');
const loftReadout = document.getElementById('loft-readout');
const hyzerReadout = document.getElementById('hyzer-readout');
const powerReadout = document.getElementById('power-readout');
const angleHint = document.getElementById('angle-hint');
const loftHint = document.getElementById('loft-hint');
const hyzerHint = document.getElementById('hyzer-hint');
const powerHint = document.getElementById('power-hint');
const shotKind = document.getElementById('shot-kind');
const minimap = document.getElementById('minimap');
const miniCtx = minimap ? minimap.getContext('2d') : null;
const lieReadout = document.getElementById('lie-readout');
const windArrow = document.getElementById('wind-arrow');
const discTiltWing = document.getElementById('disc-tilt-wing');
const cardBlurb = document.getElementById('card-blurb');
const courseMapEl = document.getElementById('course-map');
const overviewMap = document.getElementById('overview-map');
const helpModalEl = document.getElementById('help-modal');
const hudMapBtn = document.getElementById('hud-map-btn');
const closeMapBtn = document.getElementById('close-map-btn');
const hudHelpBtn = document.getElementById('hud-help-btn');
const closeHelpBtn = document.getElementById('close-help-btn');
const hudMusicBtn = document.getElementById('hud-music-btn');
const musicTrackLabel = document.getElementById('music-track-label');
const hudRethrowBtn = document.getElementById('hud-rethrow-btn');
const flightTelemetryEl = document.getElementById('flight-telemetry');
const ftDistEl = document.getElementById('ft-dist');
const ftApexEl = document.getElementById('ft-apex');
const ftSpeedEl = document.getElementById('ft-speed');
const camFreeBtn = document.getElementById('cam-free-btn');
const camFitBtn = document.getElementById('cam-fit-btn');
const camZoomOutBtn = document.getElementById('cam-zoom-out-btn');
const camZoomInBtn = document.getElementById('cam-zoom-in-btn');
const camResetBtn = document.getElementById('cam-reset-btn');
const camPeekBtn = document.getElementById('cam-peek-btn');
const pinDeltaReadout = document.getElementById('pin-delta-readout');
const streakBadge = document.getElementById('streak-badge');
const streakReadout = document.getElementById('streak-readout');
const statsModalEl = document.getElementById('stats-modal');
const openStatsBtn = document.getElementById('open-stats-btn');
const closeStatsBtn = document.getElementById('close-stats-btn');
const settingsModalEl = document.getElementById('settings-modal');
const hudSettingsBtn = document.getElementById('hud-settings-btn');
const closeSettingsBtn = document.getElementById('close-settings-btn');
const windDirLabel = document.getElementById('wind-dir-label');
const playerPill = document.getElementById('player-pill');
const resumeSavedBtn = document.getElementById('resume-saved-btn');
const webglBanner = document.getElementById('webgl-banner');
// Cached HUD / meter / settings DOM refs (avoid per-frame / per-input getElementById)
const holeKickerEl = document.getElementById('hole-kicker');
const holeNameEl = document.getElementById('hole-name');
const holeMetaEl = document.getElementById('hole-meta');
const strokeReadoutEl = document.getElementById('stroke-readout');
const distReadoutEl = document.getElementById('dist-readout');
const totalReadoutEl = document.getElementById('total-readout');
const windReadoutEl = document.getElementById('wind-readout');
const pmSweetEl = document.getElementById('pm-sweet');
const pmFillEl = document.getElementById('pm-fill');
const powerMeterEl = document.getElementById('power-meter');
const simpleReleaseEl = document.getElementById('simple-release');
const shapeHintEl = document.getElementById('shape-hint');
const simpleEstEl = document.getElementById('simple-est');
const simpleDiscBtns = [...document.querySelectorAll('.simple-btn[data-sdisc]')];
const simpleShapeBtns = [...document.querySelectorAll('.simple-btn[data-shape]')];
const discBtns = [...document.querySelectorAll('.disc-btn[data-disc]')];
const styleHandBtns = [...document.querySelectorAll('.style-btn[data-hand]')];
const optControlsBtns = [...document.querySelectorAll('.opt-pill[data-controls]')];
const optQualityBtns = [...document.querySelectorAll('.opt-pill[data-quality]')];
const optMusicVolIn = document.getElementById('opt-music-vol');
const optMusicVolVal = document.getElementById('opt-music-vol-val');
const optSfxVolIn = document.getElementById('opt-sfx-vol');
const optSfxVolVal = document.getElementById('opt-sfx-vol-val');
const optCamSensIn = document.getElementById('opt-cam-sens');
const optCamSensVal = document.getElementById('opt-cam-sens-val');

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
});
let lastAppliedPixelRatio = Math.min(window.devicePixelRatio, 2);
let lastAppliedQuality = null;
let shadowNeedsUpdate = true;
renderer.setPixelRatio(lastAppliedPixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;

const scene = new THREE.Scene();
// camera.far 1200 keeps the far skyline and the river's far bank in view
const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.08, 1200);
camera.position.set(0, 8, 100);

platform.reportProgress(0.25);
const world = createWorld(scene);

const MAX_STROKES = 8;

const state = {
  mode: 'title',
  courseId: 'riverfront',
  lastCourseId: 'riverfront',
  holeIndex: 0,
  strokes: 0,
  scores: [],
  playThrough: true,
  lastFrom: 0,
  lastOnly: false,
  streak: 0,
  holeDone: false,
  roundRecords: [],
  menuPanel: 'main',
  timeOfDay: 'day',
  windMode: 'standard',
  wind: new THREE.Vector3(),
  windLabel: '',
};

const settings = {
  musicVol: 75,
  sfxVol: 80,
  camSens: 100,
  quality: 'high',
  // Full slider controls are the default; Simple (3 discs, shot shape,
  // hold-and-release power) is an option in Settings.
  proControls: true,
  // Playtest option: start each hole on the tee without the flyover.
  skipTour: false,
};
const isSimpleControls = () => !settings.proControls;

const throwState = {
  angle: 0,
  loft: 14,
  hyzer: 0,
  power: 58,
  discId: 'fairway',
  hand: 'rhbh',
  flying: false,
  releasing: false,
  releaseT: 0,
  vel: new THREE.Vector3(),
  pos: new THREE.Vector3(),
  stepPrev: new THREE.Vector3(),
  launchOrigin: new THREE.Vector3(),
  flightAcc: 0,
  launchPos: new THREE.Vector3(),
  peakY: 0,
  flightDist: 0,
  lastDry: new THREE.Vector3(),
  lie: new THREE.Vector3(),
  savedLie: new THREE.Vector3(),
  savedStrokes: 0,
  prevPos: new THREE.Vector3(),
  hasPrevPos: false,
  flight: null,
  camBehind: new THREE.Vector3(0, 0, 1),
};

const camTarget = new THREE.Vector3(0, 6, 96);
const camLook = new THREE.Vector3(0, 1, 70);
const camLookGoal = new THREE.Vector3(0, 1, 70);
const camOrbit = {
  active: false,
  yaw: 0,
  pitch: 0.42,
  dist: 18,
  targetX: 0,
  targetY: 1.5,
  targetZ: 0,
};
const camPeek = { active: false };
let slowMoT = 0;
let shakeAmt = 0;
let platformReadySent = false;
const holeTour = {
  active: false,
  t: 0,
  outTime: 1.45,
  holdTime: 0.4,
  backTime: 1.55,
  cameraCurve: null,
  lookCurve: null,
};

const latheCache = new Map();
const ballCache = new Map();

// Rounds a control-point profile with a Catmull-Rom spline so the lathed
// surface has no shading creases at the control points.
function smoothProfile(pts, subdiv) {
  if (pts.length < 3) return pts;
  return new THREE.SplineCurve(pts).getPoints((pts.length - 1) * subdiv);
}

// Closes an open profile end with a flat disc. An open tube with front-face
// culling reads as a hole straight through the body, but a domed cap would
// push past the neighbouring limb and bulge at the knee and elbow -- a flat
// cap costs nothing in silhouette.
function capProfile(pts, atStart) {
  const p = atStart ? pts[0] : pts[pts.length - 1];
  if (p.x < 0.004) return [];
  return [new THREE.Vector2(0, p.y)];
}

function lathe(profile, segs = 20) {
  const key = `${JSON.stringify(profile)}|${segs}`;
  const hit = latheCache.get(key);
  if (hit) return hit;
  const body = smoothProfile(profile.map(([x, y]) => new THREE.Vector2(x, y)), 5);
  const pts = [...capProfile(body, true), ...body, ...capProfile(body, false)];
  const geo = new THREE.LatheGeometry(pts, Math.max(segs, 32));
  latheCache.set(key, geo);
  return geo;
}

function ball(r, wSeg = 20, hSeg = 16) {
  const w = Math.min(Math.max(wSeg, 20), 40);
  const h = Math.min(Math.max(hSeg, 16), 30);
  const key = `${r}|${w}|${h}`;
  const hit = ballCache.get(key);
  if (hit) return hit;
  const geo = new THREE.SphereGeometry(r, w, h);
  ballCache.set(key, geo);
  return geo;
}

// A backhand power grip, described in the throwing hand's own space: the rim
// lies across the knuckles, the four fingers curl behind it and press up into
// the underside of the flight plate, and the thumb crosses the outer edge onto
// the top. `rim` is where the rim-ring passes through the hand.
const GRIP = { rim: new THREE.Vector3(0.01, -0.04, 0.03), ringR: 0.1 };
const BONE_AXIS = new THREE.Vector3(0, -1, 0);
const gripOffset = new THREE.Vector3();

// ---- Continuous limb skin ------------------------------------------------
// A bare limb (thigh->shin, upper arm->forearm) is one tube swept along a
// centreline in the parent bone's space: down the parent bone, around a
// quadratic fillet at the joint, then down the child bone wherever the joint
// has rotated it. Rebuilt only when the joint moves. Rigid segments joined by
// spheres read as a clay doll; this bends like skin.
const LIMBS = {
  leg: {
    top: -0.2, fillet: 0.065, end: -0.39, radial: 24, parentRings: 7, jointRings: 12, childRings: 14,
    parentR: [[-0.2, 0.066], [-0.27, 0.061], [-0.33, 0.052], [-0.375, 0.047]],
    childR: [[0, 0.047], [-0.045, 0.049], [-0.1, 0.051], [-0.19, 0.047], [-0.29, 0.039], [-0.36, 0.032], [-0.39, 0.03]],
  },
  arm: {
    top: -0.04, fillet: 0.05, end: -0.27, radial: 20, parentRings: 7, jointRings: 12, childRings: 12,
    parentR: [[-0.04, 0.045], [-0.12, 0.047], [-0.22, 0.04], [-0.29, 0.035]],
    childR: [[0, 0.035], [-0.07, 0.037], [-0.15, 0.034], [-0.23, 0.029], [-0.27, 0.026]],
  },
};

function limbRadius(table, y) {
  if (y >= table[0][0]) return table[0][1];
  for (let i = 1; i < table.length; i++) {
    const [y1, r1] = table[i];
    const [y0, r0] = table[i - 1];
    if (y >= y1) {
      const t = (y0 - y) / (y0 - y1);
      return r0 + (r1 - r0) * (t * t * (3 - 2 * t));
    }
  }
  return table[table.length - 1][1];
}

function makeLimbGeometry(cfg) {
  const n = cfg.radial;
  const rings = cfg.parentRings + cfg.jointRings + cfg.childRings + 2;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(rings * n * 3), 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(rings * n * 3), 3));
  const idx = [];
  for (let r = 0; r < rings - 1; r++) {
    for (let k = 0; k < n; k++) {
      const a = r * n + k;
      const b = r * n + ((k + 1) % n);
      const c = (r + 1) * n + k;
      const d = (r + 1) * n + ((k + 1) % n);
      idx.push(a, c, b, b, c, d);
    }
  }
  geo.setIndex(idx);
  geo.userData.key = '';
  return geo;
}

const _lc = new THREE.Vector3();
const _lt = new THREE.Vector3();
const _ls = new THREE.Vector3();
const _lb = new THREE.Vector3();
const _lp0 = new THREE.Vector3();
const _lp2 = new THREE.Vector3();
const _ld = new THREE.Vector3();

/** `joint` / `q`: the child bone group's position and rotation in parent space. */
function bendLimb(geo, cfg, joint, q) {
  const key = `${joint.x.toFixed(4)},${joint.y.toFixed(4)},${joint.z.toFixed(4)},${q.x.toFixed(4)},${q.y.toFixed(4)},${q.z.toFixed(4)},${q.w.toFixed(4)}`;
  if (geo.userData.key === key) return;
  geo.userData.key = key;
  const n = cfg.radial;
  const pos = geo.attributes.position.array;
  const f = cfg.fillet;
  const childDir = _ld.set(0, -1, 0).applyQuaternion(q);
  const childPt = (along, out) => out.copy(joint).addScaledVector(childDir, -along);
  let ring = 0;
  _ls.set(1, 0, 0);
  const writeRing = (c, t, r) => {
    // Parallel transport: keep the ring's side axis as close as possible to
    // the previous one, so the tube never twists around a 3D joint.
    _ls.addScaledVector(t, -_ls.dot(t));
    if (_ls.lengthSq() < 1e-8) _ls.set(0, 0, 1).addScaledVector(t, -t.z);
    _ls.normalize();
    _lb.crossVectors(_ls, t).normalize();
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      const ca = Math.cos(a) * r;
      const sa = Math.sin(a) * r;
      const o = (ring * n + k) * 3;
      pos[o] = c.x + _ls.x * ca + _lb.x * sa;
      pos[o + 1] = c.y + _ls.y * ca + _lb.y * sa;
      pos[o + 2] = c.z + _ls.z * ca + _lb.z * sa;
    }
    ring++;
  };
  // Parent bone: from the top (tucked in a sleeve / the shorts) to the fillet.
  _lp0.set(joint.x, joint.y + f, joint.z);
  const top = _lc.set(0, cfg.top, 0);
  _lt.subVectors(_lp0, top).normalize();
  const topX = top.x, topY = top.y, topZ = top.z;
  writeRing(_lc.set(topX, topY + 0.002, topZ), _lt, 0.001);
  for (let i = 0; i < cfg.parentRings; i++) {
    const t = i / cfg.parentRings;
    _lc.set(topX + (_lp0.x - topX) * t, topY + (_lp0.y - topY) * t, topZ + (_lp0.z - topZ) * t);
    writeRing(_lc, _lt, limbRadius(cfg.parentR, _lc.y));
  }
  // Joint fillet: quadratic Bezier p0 -> joint -> p2.
  childPt(-f, _lp2);
  for (let i = 0; i < cfg.jointRings; i++) {
    const t = i / cfg.jointRings;
    const u = 1 - t;
    _lc.set(0, 0, 0).addScaledVector(_lp0, u * u).addScaledVector(joint, 2 * u * t).addScaledVector(_lp2, t * t);
    _lt.set(
      2 * u * (joint.x - _lp0.x) + 2 * t * (_lp2.x - joint.x),
      2 * u * (joint.y - _lp0.y) + 2 * t * (_lp2.y - joint.y),
      2 * u * (joint.z - _lp0.z) + 2 * t * (_lp2.z - joint.z)
    );
    if (_lt.lengthSq() < 1e-10) _lt.copy(childDir);
    _lt.normalize();
    const r = t < 0.5
      ? limbRadius(cfg.parentR, joint.y + f * (1 - 2 * t))
      : limbRadius(cfg.childR, -f * (2 * t - 1));
    writeRing(_lc, _lt, r);
  }
  // Child bone down to its end, then the end cap.
  _lt.copy(childDir);
  for (let i = 0; i < cfg.childRings; i++) {
    const along = -f + ((cfg.end + f) * i) / (cfg.childRings - 1);
    writeRing(childPt(along, _lc), _lt, limbRadius(cfg.childR, along));
  }
  writeRing(childPt(cfg.end - 0.002, _lc), _lt, 0.001);
  geo.attributes.position.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
}

// Sculpts a sphere into a smooth shape. `shape(v)` receives each unit-sphere
// vertex and moves it in place; normals are recomputed afterwards.
function sculpt(segW, segH, shape) {
  const geo = new THREE.SphereGeometry(1, segW, segH);
  const p = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    shape(v);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

function makeThrower() {
  const root = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: 0xc8966c, roughness: 0.54, metalness: 0.02 });
  const shirt = new THREE.MeshStandardMaterial({ color: 0x4a5840, roughness: 0.82 });
  const shirtDark = new THREE.MeshStandardMaterial({ color: 0x3c4734, roughness: 0.8 });
  const shorts = new THREE.MeshStandardMaterial({ color: 0x323c2c, roughness: 0.78 });
  const shoes = new THREE.MeshStandardMaterial({ color: 0x2a2824, roughness: 0.5 });
  const sole = new THREE.MeshStandardMaterial({ color: 0x161512, roughness: 0.88 });
  const capMat = new THREE.MeshStandardMaterial({ color: 0x7d6d4e, roughness: 0.68 });
  const eyeWhite = new THREE.MeshStandardMaterial({ color: 0xf3ece4, roughness: 0.28 });
  const iris = new THREE.MeshStandardMaterial({ color: 0x2c2418, roughness: 0.35 });
  const lip = new THREE.MeshStandardMaterial({ color: 0xa06a58, roughness: 0.48 });

  function part(parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.rotation.set(rx, ry, rz);
    mesh.castShadow = true;
    // The sun's shadow map spans the whole course, so a texel is far wider
    // than a finger or an eye -- letting the small detail parts receive
    // shadows only buys self-shadow acne.
    if (!geo.boundingSphere) geo.computeBoundingSphere();
    mesh.receiveShadow = geo.boundingSphere.radius > 0.09;
    parent.add(mesh);
    return mesh;
  }

  const hips = new THREE.Group();
  hips.position.y = 0.91;
  root.add(hips);

  part(
    hips,
    lathe(
      [
        [0.05, -0.09],
        [0.148, -0.05],
        [0.168, 0.0],
        [0.162, 0.06],
        [0.148, 0.12],
        [0.1, 0.15],
      ],
      28
    ),
    shorts
  ).scale.set(1.18, 1, 0.82);

  part(
    hips,
    lathe(
      [
        [0.11, 0.11],
        [0.122, 0.13],
        [0.118, 0.155],
        [0.08, 0.165],
      ],
      20
    ),
    shirtDark
  ).scale.set(1.1, 1, 0.8);

  function makeLeg(side) {
    const thigh = new THREE.Group();
    thigh.position.set(side * 0.095, 0.01, side * 0.012);
    hips.add(thigh);
    part(thigh, ball(0.056, 14, 12), shorts, 0, 0.01, 0).scale.set(1.05, 0.86, 0.98);
    // Shorts end at a hem above the knee; bare thigh tapers smoothly into
    // the knee so nothing round sticks out of the leg.
    part(
      thigh,
      lathe(
        [
          [0.074, 0.02],
          [0.086, -0.04],
          [0.085, -0.13],
          [0.08, -0.21],
          [0.079, -0.245],
        ],
        24
      ),
      shorts
    );
    const shin = new THREE.Group();
    shin.position.set(0, -0.375, 0);
    thigh.add(shin);
    // Bare leg from the shorts hem to the ankle is one continuous tube that
    // bends through a rounded knee, rebuilt whenever the knee angle changes.
    // Rigid thigh and shin pieces joined by a sphere read as a doll's joint.
    const legSkin = new THREE.Mesh(makeLimbGeometry(LIMBS.leg), skin);
    legSkin.castShadow = true;
    legSkin.receiveShadow = true;
    legSkin.frustumCulled = false;
    thigh.add(legSkin);
    bendLimb(legSkin.geometry, LIMBS.leg, shin.position, shin.quaternion);
    const foot = new THREE.Group();
    foot.position.set(0, -0.4, 0.02);
    shin.add(foot);
    // One-piece shoe: rounded heel, low toe box, flat sole. The ankle collar
    // rises into the end of the leg tube so there is no gap or knob.
    const shoeGeo = sculpt(36, 24, (v) => {
      const toe = Math.max(0, v.z);
      v.x *= 0.044 * (1 - 0.22 * toe * toe);
      v.y = Math.max(v.y, -0.62) * 0.042 * (1 - 0.35 * toe) + (1 - Math.abs(v.z)) * 0.004;
      v.z *= 0.104;
    });
    part(foot, shoeGeo, shoes, 0, 0.03, 0.032);
    const soleGeo = sculpt(36, 8, (v) => {
      const toe = Math.max(0, v.z);
      v.x *= 0.047 * (1 - 0.22 * toe * toe);
      v.y *= 0.008;
      v.z *= 0.108;
    });
    part(foot, soleGeo, sole, 0, 0.006, 0.032);
    const collar = part(foot, lathe([[0.03, 0.0], [0.034, 0.022], [0.031, 0.05]], 20), shoes, 0, 0.012, -0.006);
    collar.castShadow = true;
    return { thigh, shin, foot, skin: legSkin };
  }

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  const torso = new THREE.Group();
  torso.position.set(0, 0.125, 0);
  hips.add(torso);

  part(
    torso,
    lathe(
      [
        [0.078, 0.0],
        [0.132, 0.03],
        [0.138, 0.1],
        [0.148, 0.2],
        [0.168, 0.3],
        [0.178, 0.38],
        [0.184, 0.425],
        [0.177, 0.462],
        [0.146, 0.494],
        [0.074, 0.518],
        [0.048, 0.528],
      ],
      30
    ),
    shirt,
    0,
    0,
    0.014
  ).scale.set(1.1, 1, 0.74);

  part(
    torso,
    lathe(
      [
        [0.07, 0.492],
        [0.078, 0.508],
        [0.062, 0.522],
        [0.04, 0.528],
      ],
      16
    ),
    shirtDark,
    0,
    0,
    0.016
  ).scale.set(1.08, 1, 0.78);

  part(
    torso,
    lathe(
      [
        [0.046, 0.508],
        [0.044, 0.532],
        [0.04, 0.552],
        [0.036, 0.562],
      ],
      16
    ),
    skin
  );

  const head = new THREE.Group();
  head.position.set(0, 0.538, 0.018);
  torso.add(head);
  // One sculpted head: a rounded cranium that narrows into the jaw and chin,
  // instead of separate skull / cheek / jaw / brow balls pressed together.
  const headGeo = sculpt(48, 36, (v) => {
    const low = Math.max(0, -v.y); // 0 at mid-face, 1 at the chin
    const narrow = 1 - 0.34 * Math.pow(low, 1.6);
    const front = Math.max(0, v.z);
    v.x *= 0.084 * narrow;
    v.y *= 0.106;
    // Face plane a little flatter than the back of the head; chin pushed forward.
    v.z = v.z * 0.092 * (v.z > 0 ? 0.96 : 1.02) + front * low * 0.018;
  });
  part(head, headGeo, skin, 0, 0.098, 0.006);
  const nose = part(head, ball(0.014, 16, 12), skin, 0, 0.086, 0.093);
  nose.scale.set(0.7, 1.25, 1.2);
  const mouth = part(head, ball(0.018, 10, 8), lip, 0, 0.048, 0.082);
  mouth.scale.set(1.15, 0.22, 0.55);
  const earL = part(head, ball(0.02, 12, 10), skin, -0.09, 0.098, -0.006);
  earL.scale.set(0.38, 1.12, 0.68);
  const earR = part(head, ball(0.02, 12, 10), skin, 0.09, 0.098, -0.006);
  earR.scale.set(0.38, 1.12, 0.68);

  function makeEye(side) {
    const white = part(head, ball(0.016, 12, 10), eyeWhite, side * 0.032, 0.1, 0.082);
    white.scale.set(0.95, 0.72, 0.55);
    const pupil = part(head, ball(0.008, 10, 8), iris, side * 0.032, 0.1, 0.092);
    pupil.scale.set(0.85, 0.85, 0.45);
  }
  makeEye(-1);
  makeEye(1);

  // Crown shell only (upper part of a sphere), so the cap no longer has a
  // hidden lower half pushing through the face.
  const cap = part(
    head,
    new THREE.SphereGeometry(0.1, 40, 18, 0, Math.PI * 2, 0, Math.PI * 0.52),
    capMat,
    0,
    0.118,
    -0.002
  );
  cap.scale.set(0.92, 0.95, 1.0);
  cap.material.side = THREE.DoubleSide;
  // Flat, gently curved brim at the cap's rim.
  const visorGeo = sculpt(32, 12, (v) => {
    v.x *= 0.074;
    v.y = v.y * 0.006 - (v.x / 0.074) ** 2 * 0.006;
    v.z *= 0.066;
  });
  const visor = part(head, visorGeo, capMat, 0, 0.118, 0.098);
  visor.rotation.x = 0.12;
  const capPatch = part(
    head,
    new THREE.BoxGeometry(0.044, 0.026, 0.008),
    new THREE.MeshStandardMaterial({ color: 0xe8b400, roughness: 0.4, metalness: 0.2 }),
    0,
    0.122,
    0.102
  );
  capPatch.castShadow = false;

  // Compact athletic disc-golf backpack with 3 colorful discs peeking out
  const packGroup = new THREE.Group();
  packGroup.position.set(0, 0.26, -0.145);
  torso.add(packGroup);
  const packMat = new THREE.MeshStandardMaterial({ color: 0x222924, roughness: 0.78, metalness: 0.06 });
  const packTrimMat = new THREE.MeshStandardMaterial({ color: 0x3b483d, roughness: 0.72 });
  part(packGroup, new THREE.BoxGeometry(0.24, 0.34, 0.12), packMat, 0, 0, 0);
  part(packGroup, new THREE.BoxGeometry(0.21, 0.13, 0.05), packTrimMat, 0, -0.07, -0.075);
  for (const sx of [-0.088, 0.088]) {
    part(packGroup, new THREE.BoxGeometry(0.038, 0.32, 0.025), packMat, sx, 0.04, 0.072);
  }
  const pocketDiscColors = [0x38bdf8, 0xfacc15, 0xff5a08];
  const pocketDiscGeo = new THREE.CylinderGeometry(0.068, 0.068, 0.012, 16);
  pocketDiscGeo.rotateZ(Math.PI / 2);
  for (let i = 0; i < 3; i++) {
    const dMesh = part(
      packGroup,
      pocketDiscGeo,
      new THREE.MeshStandardMaterial({ color: pocketDiscColors[i], roughness: 0.32, metalness: 0.08 }),
      (i - 1) * 0.032,
      0.165,
      -0.012
    );
    dMesh.castShadow = false;
  }

  // One tapered phalanx spanning two points. The hand never animates on its
  // own, so each bone can just be placed absolutely inside `hold`.
  function bone(parent, from, to, r0, r1) {
    const dir = new THREE.Vector3().subVectors(to, from);
    const len = dir.length();
    const g = new THREE.Group();
    g.position.copy(from);
    g.quaternion.setFromUnitVectors(BONE_AXIS, dir.normalize());
    parent.add(g);
    part(
      g,
      lathe(
        [
          [r0, 0],
          [r0 * 1.04, -len * 0.34],
          [r1 * 1.14, -len * 0.72],
          [r1, -len],
        ],
        12
      ),
      skin
    );
    return g;
  }

  // Knuckle -> PIP -> DIP -> tip, as [y, z] in hand space. The gripping chain
  // drops behind the rim, hooks under it and flattens against the plate; the
  // off hand just hangs in a relaxed curl.
  const FINGER_GRIP = [
    [-0.013, 0.008],
    [-0.034, 0.006],
    [-0.051, 0.015],
    [-0.064, 0.018],
  ];
  const FINGER_REST = [
    [-0.013, 0.011],
    [-0.036, 0.015],
    [-0.052, 0.027],
    [-0.057, 0.041],
  ];
  const THUMB_GRIP = [
    [0.024, -0.008, 0.012],
    [0.017, -0.028, 0.036],
    [0.011, -0.049, 0.045],
  ];
  const THUMB_REST = [
    [0.024, -0.008, 0.012],
    [0.022, -0.030, 0.026],
    [0.016, -0.044, 0.035],
  ];
  const PHALANX_R = [0.0088, 0.008, 0.0072, 0.0052];
  const FINGER_REACH = [1.0, 1.05, 1.0, 0.92];

  function makeHand(hold, isRight, gripping) {
    const palm = part(hold, ball(0.032, 16, 14), skin, 0, -0.002, 0.007);
    palm.scale.set(0.94, 0.6, 1.18);

    const chain = gripping ? FINGER_GRIP : FINGER_REST;
    for (let i = 0; i < 4; i++) {
      const x = (i - 1.5) * 0.0145;
      const reach = FINGER_REACH[i];
      const pts = chain.map(
        ([y, z], j) =>
          new THREE.Vector3(
            x * (1 - j * 0.05),
            chain[0][0] + (y - chain[0][0]) * reach,
            chain[0][1] + (z - chain[0][1]) * reach
          )
      );
      for (let j = 0; j < 3; j++) bone(hold, pts[j], pts[j + 1], PHALANX_R[j], PHALANX_R[j + 1]);
      // Balls at the creases so the bends read as knuckles, not cut tubes.
      part(hold, ball(0.0084, 10, 8), skin, pts[1].x, pts[1].y, pts[1].z);
      part(hold, ball(0.0074, 10, 8), skin, pts[2].x, pts[2].y, pts[2].z);
    }

    const s = isRight ? -1 : 1;
    const th = (gripping ? THUMB_GRIP : THUMB_REST).map(
      ([x, y, z]) => new THREE.Vector3(s * x, y, z)
    );
    bone(hold, th[0], th[1], 0.0105, 0.0092);
    bone(hold, th[1], th[2], 0.009, 0.0072);
    part(hold, ball(0.0094, 10, 8), skin, th[1].x, th[1].y, th[1].z);
  }

  function sleeveAndUpper(parent, side) {
    const g = new THREE.Group();
    g.position.set(side * 0.178, 0.455, 0.018);
    parent.add(g);
    // A domed sleeve forms the shoulder cap; the small filler inside only
    // covers the seam with the torso when the arm swings up.
    part(g, ball(0.04, 18, 14), shirt, 0, -0.022, 0);
    part(
      g,
      lathe(
        [
          [0.018, 0.022],
          [0.04, 0.012],
          [0.051, -0.014],
          [0.053, -0.05],
          [0.05, -0.09],
        ],
        24
      ),
      shirt
    );
    return g;
  }

  const leftArm = sleeveAndUpper(torso, -1);
  const leftFore = new THREE.Group();
  leftFore.position.set(0.01, -0.285, 0);
  leftArm.add(leftFore);
  const leftArmSkin = new THREE.Mesh(makeLimbGeometry(LIMBS.arm), skin);
  leftArmSkin.castShadow = true;
  leftArmSkin.frustumCulled = false;
  leftArm.add(leftArmSkin);
  bendLimb(leftArmSkin.geometry, LIMBS.arm, leftFore.position, leftFore.quaternion);
  const leftHold = new THREE.Group();
  leftHold.position.set(0, -0.275, 0.018);
  leftFore.add(leftHold);
  makeHand(leftHold, false, false);

  const arm = sleeveAndUpper(torso, 1);
  const forearm = new THREE.Group();
  forearm.position.set(-0.01, -0.292, 0);
  arm.add(forearm);
  const rightArmSkin = new THREE.Mesh(makeLimbGeometry(LIMBS.arm), skin);
  rightArmSkin.castShadow = true;
  rightArmSkin.frustumCulled = false;
  arm.add(rightArmSkin);
  bendLimb(rightArmSkin.geometry, LIMBS.arm, forearm.position, forearm.quaternion);

  const hold = new THREE.Group();
  hold.position.set(0, -0.288, 0.018);
  forearm.add(hold);
  makeHand(hold, true, true);

  root.userData = {
    hips,
    torso,
    head,
    arm,
    forearm,
    hold,
    leftHold,
    leftArm,
    leftFore,
    leftThigh: leftLeg.thigh,
    rightThigh: rightLeg.thigh,
    leftShin: leftLeg.shin,
    rightShin: rightLeg.shin,
    leftFoot: leftLeg.foot,
    rightFoot: rightLeg.foot,
    leftLegSkin: leftLeg.skin,
    rightLegSkin: rightLeg.skin,
    leftArmSkin,
    rightArmSkin,
  };
  return root;
}

function makeDisc() {
  const root = new THREE.Group();
  const spinGroup = new THREE.Group();
  root.add(spinGroup);

  const discMat = new THREE.MeshStandardMaterial({
    color: 0xff5a08,
    roughness: 0.22,
    metalness: 0.08,
    envMapIntensity: 1.25,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xe24600,
    roughness: 0.22,
    metalness: 0.08,
    envMapIntensity: 1.2,
  });

  // Aerodynamic flight plate with subtle dome
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.107, 0.105, 0.015, 40), discMat);
  plate.castShadow = true;
  spinGroup.add(plate);

  // Beveled outer wing rim
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.102, 0.0112, 12, 40), rimMat);
  rim.rotation.x = Math.PI / 2;
  spinGroup.add(rim);

  // Crisp hot-stamp foil flight-plate decal (512x512)
  const stamp = document.createElement('canvas');
  stamp.width = stamp.height = 512;
  const ctx = stamp.getContext('2d');
  const bgGrad = ctx.createRadialGradient(256, 256, 24, 256, 256, 256);
  bgGrad.addColorStop(0, '#ff6d1c');
  bgGrad.addColorStop(0.7, '#ff5a08');
  bgGrad.addColorStop(1, '#e64900');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, 512, 512);

  const foilGrad = ctx.createLinearGradient(64, 64, 448, 448);
  foilGrad.addColorStop(0, '#fff2ad');
  foilGrad.addColorStop(0.35, '#f2c814');
  foilGrad.addColorStop(0.68, '#c78d0a');
  foilGrad.addColorStop(1, '#ffe680');

  // Outer twin foil rings + radial spin ticks
  ctx.strokeStyle = foilGrad;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(256, 256, 214, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(256, 256, 196, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const r0 = i % 6 === 0 ? 176 : 196;
    ctx.lineWidth = i % 6 === 0 ? 4.5 : 2;
    ctx.beginPath();
    ctx.moveTo(256 + Math.cos(a) * r0, 256 + Math.sin(a) * r0);
    ctx.lineTo(256 + Math.cos(a) * 214, 256 + Math.sin(a) * 214);
    ctx.stroke();
  }

  // Dark metallic center medallion
  ctx.fillStyle = '#181108';
  ctx.beginPath();
  ctx.arc(256, 256, 146, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = foilGrad;
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = foilGrad;
  ctx.font = '700 66px "Outfit", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('PRO', 256, 224);
  ctx.font = '600 28px "Outfit", sans-serif';
  ctx.fillText('12 · 5 · -1 · 3', 256, 286);

  const stampTex = new THREE.CanvasTexture(stamp);
  stampTex.colorSpace = THREE.SRGBColorSpace;
  stampTex.anisotropy = 8;
  const decal = new THREE.Mesh(
    new THREE.CircleGeometry(0.078, 40),
    new THREE.MeshStandardMaterial({
      map: stampTex,
      roughness: 0.18,
      metalness: 0.38,
      envMapIntensity: 1.35,
    })
  );
  decal.rotation.x = -Math.PI / 2;
  decal.position.y = 0.0082;
  spinGroup.add(decal);

  // Specular metallic hot-stamp outer foil ring catching sky reflections
  const foilRing = new THREE.Mesh(
    new THREE.RingGeometry(0.082, 0.091, 40),
    new THREE.MeshStandardMaterial({
      color: 0xf7cf3c,
      roughness: 0.16,
      metalness: 0.78,
      envMapIntensity: 1.45,
    })
  );
  foilRing.rotation.x = -Math.PI / 2;
  foilRing.position.y = 0.0084;
  spinGroup.add(foilRing);

  root.userData.spin = spinGroup;
  root.userData.discMat = discMat;
  root.userData.rimMat = rimMat;
  return root;
}

const thrower = makeThrower();
scene.add(thrower);
const disc = makeDisc();
const discGlowLight = new THREE.PointLight(0xff5a08, 0, 16, 1.4);
discGlowLight.position.set(0, 0.08, 0);
disc.add(discGlowLight);
thrower.userData.hold.add(disc);
disc.rotation.set(Math.PI / 2, 0, 0);

const shadowBlob = new THREE.Mesh(
  new THREE.CircleGeometry(0.22, 18),
  new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  })
);
shadowBlob.rotation.x = -Math.PI / 2;
shadowBlob.position.y = 0.025;
scene.add(shadowBlob);

// 3D PDGA Mini-Marker Disc (shown ahead of fairway/green lies)
const miniMarker = new THREE.Group();
const miniBody = new THREE.Mesh(
  new THREE.CylinderGeometry(0.058, 0.062, 0.014, 18),
  new THREE.MeshStandardMaterial({ color: 0xf4c418, roughness: 0.28, metalness: 0.22 })
);
miniBody.castShadow = true;
miniBody.receiveShadow = true;
miniMarker.add(miniBody);
const miniRing = new THREE.Mesh(
  new THREE.TorusGeometry(0.048, 0.0045, 8, 20),
  new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.24, metalness: 0.3 })
);
miniRing.rotation.x = Math.PI / 2;
miniRing.position.y = 0.007;
miniMarker.add(miniRing);
miniMarker.visible = false;
scene.add(miniMarker);
platform.reportProgress(0.75);

// Aerodynamic wingtip vapor trail with glowing energy gradient
const TRAIL_MAX = 70;
const trailGeo = new THREE.BufferGeometry();
const trailPositions = new Float32Array(TRAIL_MAX * 2 * 3);
const trailColors = new Float32Array(TRAIL_MAX * 2 * 3);
trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
trailGeo.setAttribute('color', new THREE.BufferAttribute(trailColors, 3));
const trailIndices = [];
for (let i = 0; i < TRAIL_MAX - 1; i++) {
  const a = i * 2;
  const b = a + 1;
  const c = a + 2;
  const d = a + 3;
  trailIndices.push(a, b, c, b, d, c);
}
trailGeo.setIndex(trailIndices);
trailGeo.setDrawRange(0, 0);

const trailMat = new THREE.MeshBasicMaterial({
  vertexColors: true,
  side: THREE.DoubleSide,
  transparent: true,
  opacity: 0.72,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
});
const trailMesh = new THREE.Mesh(trailGeo, trailMat);
trailMesh.frustumCulled = false;
scene.add(trailMesh);

// Pre-allocated ring buffer + RGB fade LUT for zero-GC vapor trail
const trailRing = new Float32Array(TRAIL_MAX * 6);
let trailHead = 0;
let trailCount = 0;
const _trailLeft = new THREE.Vector3();
const _trailRight = new THREE.Vector3();
const TRAIL_LUT_SIZE = 256;
const TRAIL_COLOR_LUT = new Float32Array(TRAIL_LUT_SIZE * 3);
for (let i = 0; i < TRAIL_LUT_SIZE; i++) {
  const t = i / (TRAIL_LUT_SIZE - 1);
  const fade = Math.pow(1.0 - t, 1.6);
  TRAIL_COLOR_LUT[i * 3] = (1.0 * (1.0 - t * 0.35) + 0.35 * t) * fade;
  TRAIL_COLOR_LUT[i * 3 + 1] = (0.92 * (1.0 - t * 0.45) + 0.25 * t) * fade;
  TRAIL_COLOR_LUT[i * 3 + 2] = (0.65 * (1.0 - t) + 0.1) * fade;
}
function resetTrail() {
  trailHead = 0;
  trailCount = 0;
  trailGeo.setDrawRange(0, 0);
  trailMesh.visible = false;
}
function updateTrail() {
  if (!throwState.flying) return;
  trailMesh.visible = true;
  _trailLeft.set(-0.108, 0, 0).applyQuaternion(disc.quaternion).add(disc.position);
  _trailRight.set(0.108, 0, 0).applyQuaternion(disc.quaternion).add(disc.position);
  trailHead = (trailHead + TRAIL_MAX - 1) % TRAIL_MAX;
  const hIdx = trailHead * 6;
  trailRing[hIdx] = _trailLeft.x;
  trailRing[hIdx + 1] = _trailLeft.y;
  trailRing[hIdx + 2] = _trailLeft.z;
  trailRing[hIdx + 3] = _trailRight.x;
  trailRing[hIdx + 4] = _trailRight.y;
  trailRing[hIdx + 5] = _trailRight.z;
  if (trailCount < TRAIL_MAX) trailCount++;

  const pos = trailGeo.attributes.position.array;
  const col = trailGeo.attributes.color.array;
  const count = trailCount;
  const invDenom = count > 1 ? (TRAIL_LUT_SIZE - 1) / (count - 1) : 0;
  for (let i = 0; i < count; i++) {
    const rIdx = ((trailHead + i) % TRAIL_MAX) * 6;
    const pidx = i * 6;
    pos[pidx] = trailRing[rIdx];
    pos[pidx + 1] = trailRing[rIdx + 1];
    pos[pidx + 2] = trailRing[rIdx + 2];
    pos[pidx + 3] = trailRing[rIdx + 3];
    pos[pidx + 4] = trailRing[rIdx + 4];
    pos[pidx + 5] = trailRing[rIdx + 5];

    const lutIdx = ((i * invDenom) | 0) * 3;
    const r = TRAIL_COLOR_LUT[lutIdx];
    const g = TRAIL_COLOR_LUT[lutIdx + 1];
    const b = TRAIL_COLOR_LUT[lutIdx + 2];

    col[pidx] = r;
    col[pidx + 1] = g;
    col[pidx + 2] = b;
    col[pidx + 3] = r;
    col[pidx + 4] = g;
    col[pidx + 5] = b;
  }
  trailGeo.attributes.position.needsUpdate = true;
  trailGeo.attributes.color.needsUpdate = true;
  trailGeo.setDrawRange(0, Math.max(0, (count - 1) * 6));
}

// Dynamic Environmental Particle FX Pool
class ParticleFX {
  constructor(sceneRoot, maxParticles = 320) {
    this.max = maxParticles;
    this.activeCount = 0;
    this.scanIdx = 0;
    this.geo = new THREE.BufferGeometry();
    this.positions = new Float32Array(maxParticles * 3);
    this.colors = new Float32Array(maxParticles * 3);
    for (let i = 0; i < maxParticles; i++) {
      this.positions[i * 3 + 1] = -100;
    }
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geo.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));

    this.mat = new THREE.PointsMaterial({
      size: 0.14,
      vertexColors: true,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    });
    this.points = new THREE.Points(this.geo, this.mat);
    this.points.frustumCulled = false;
    this.points.visible = false;
    sceneRoot.add(this.points);

    this.particles = [];
    for (let i = 0; i < maxParticles; i++) {
      this.particles.push({
        active: false,
        x: 0, y: -100, z: 0,
        vx: 0, vy: 0, vz: 0,
        r: 1, g: 1, b: 1,
        life: 0,
        maxLife: 1,
        gravity: 9.8,
        drag: 0.92,
      });
    }
  }

  spawn(x, y, z, vx, vy, vz, r, g, b, life, gravity = 9.8, drag = 0.92) {
    if (this.activeCount >= this.max) return;
    let p = null;
    for (let k = 0; k < this.max; k++) {
      const idx = (this.scanIdx + k) % this.max;
      if (!this.particles[idx].active) {
        p = this.particles[idx];
        this.scanIdx = (idx + 1) % this.max;
        break;
      }
    }
    if (!p) return;
    p.active = true;
    this.activeCount++;
    this.points.visible = true;
    p.x = x; p.y = y; p.z = z;
    p.vx = vx; p.vy = vy; p.vz = vz;
    p.r = r; p.g = g; p.b = b;
    p.life = 0;
    p.maxLife = life;
    p.gravity = gravity;
    p.drag = drag;
  }

  turfBurst(pos, vel, count = 14) {
    const surf = getSurfaceType(pos.x, pos.z);
    for (let i = 0; i < count; i++) {
      const sp = 0.8 + Math.random() * 2.2;
      const ang = Math.random() * Math.PI * 2;
      let r; let g; let b;
      if (surf === 'tile') {
        // Scuff dust off polished tile: pale and sparse.
        const v = 0.78 + Math.random() * 0.14;
        r = v; g = v * 0.97; b = v * 0.92;
      } else if (surf === 'concrete') {
        const v = 0.52 + Math.random() * 0.16;
        r = v; g = v * 0.98; b = v * 0.94;
      } else if (Math.random() < 0.35) {
        r = 0.42 + Math.random() * 0.1; g = 0.28 + Math.random() * 0.08; b = 0.15;
      } else {
        r = 0.28 + Math.random() * 0.18; g = 0.58 + Math.random() * 0.2; b = 0.18;
      }
      this.spawn(
        pos.x + (Math.random() - 0.5) * 0.14,
        Math.max(0.06, pos.y),
        pos.z + (Math.random() - 0.5) * 0.14,
        vel.x * 0.25 + Math.cos(ang) * sp,
        1.2 + Math.random() * 2.4,
        vel.z * 0.25 + Math.sin(ang) * sp,
        r, g, b,
        0.42 + Math.random() * 0.3,
        14.0,
        0.88
      );
    }
  }

  splash(pos, count = 22) {
    for (let i = 0; i < count; i++) {
      const sp = 1.1 + Math.random() * 2.2;
      const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.2;
      this.spawn(
        pos.x,
        0.08,
        pos.z,
        Math.cos(ang) * sp,
        2.0 + Math.random() * 2.4,
        Math.sin(ang) * sp,
        0.82, 0.94, 1.0,
        0.55 + Math.random() * 0.3,
        12.0,
        0.92
      );
    }
  }

  leafFlutter(pos, count = 6) {
    for (let i = 0; i < count; i++) {
      this.spawn(
        pos.x + (Math.random() - 0.5) * 0.35,
        pos.y + (Math.random() - 0.5) * 0.25,
        pos.z + (Math.random() - 0.5) * 0.35,
        (Math.random() - 0.5) * 0.7,
        -0.3 - Math.random() * 0.5,
        (Math.random() - 0.5) * 0.7,
        0.32 + Math.random() * 0.2, 0.62 + Math.random() * 0.2, 0.22,
        1.2 + Math.random() * 0.7,
        2.2,
        0.96
      );
    }
  }

  // Grit off a wall, column or kerb: the colour of what was hit.
  dustBurst(pos, normal, count = 8, r = 0.7, g = 0.68, b = 0.64) {
    for (let i = 0; i < count; i++) {
      const k = 0.85 + Math.random() * 0.3;
      this.spawn(
        pos.x,
        pos.y,
        pos.z,
        normal.x * 1.6 + (Math.random() - 0.5) * 1.3,
        0.5 + Math.random() * 1.4,
        normal.z * 1.6 + (Math.random() - 0.5) * 1.3,
        Math.min(1, r * k), Math.min(1, g * k), Math.min(1, b * k),
        0.35 + Math.random() * 0.3,
        9.0,
        0.88
      );
    }
  }

  barkBurst(pos, normal, count = 8) {
    for (let i = 0; i < count; i++) {
      this.spawn(
        pos.x,
        pos.y,
        pos.z,
        normal.x * 1.4 + (Math.random() - 0.5) * 1.1,
        0.9 + Math.random() * 1.6,
        normal.z * 1.4 + (Math.random() - 0.5) * 1.1,
        0.44, 0.32, 0.20,
        0.5 + Math.random() * 0.35,
        14.0,
        0.90
      );
    }
  }

  chainSpark(pos, count = 8) {
    for (let i = 0; i < count; i++) {
      const sp = 0.6 + Math.random() * 1.2;
      const ang = Math.random() * Math.PI * 2;
      this.spawn(
        pos.x,
        pos.y,
        pos.z,
        Math.cos(ang) * sp,
        0.4 + Math.random() * 0.8,
        Math.sin(ang) * sp,
        0.95, 0.92, 0.75,
        0.28 + Math.random() * 0.2,
        9.8,
        0.92
      );
    }
  }

  update(dt) {
    if (this.activeCount === 0) return;
    const pos = this.positions;
    const col = this.colors;
    for (let i = 0; i < this.max; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife || (p.y <= 0.04 && p.vy <= 0)) {
        p.active = false;
        this.activeCount--;
        pos[i * 3 + 1] = -100;
        continue;
      }
      p.vy -= p.gravity * dt;
      p.vx *= p.drag;
      p.vz *= p.drag;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;

      pos[i * 3] = p.x;
      pos[i * 3 + 1] = p.y;
      pos[i * 3 + 2] = p.z;

      const fade = Math.max(0, 1 - p.life / p.maxLife);
      col[i * 3] = p.r * fade;
      col[i * 3 + 1] = p.g * fade;
      col[i * 3 + 2] = p.b * fade;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;
    if (this.activeCount === 0) {
      this.points.visible = false;
    }
  }
}

const particleFX = new ParticleFX(scene);

// Aim guide: fades in from the hand in cream and warms into the selected
// disc's colour toward the landing, with a soft pulse travelling down the arc.
const previewShader = new THREE.ShaderMaterial({
  uniforms: {
    uTime: { value: 0 },
    uOpacity: { value: 0.95 },
    uStart: { value: new THREE.Color(0xfff6e0) },
    uEnd: { value: new THREE.Color(0xfbbf24) },
  },
  vertexShader: `
    attribute float aProgress;
    varying float vProgress;

    void main() {
      vProgress = aProgress;
      gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform float uTime;
    uniform float uOpacity;
    uniform vec3 uStart;
    uniform vec3 uEnd;
    varying float vProgress;

    void main() {
      vec3 col = mix(uStart, uEnd, smoothstep(0.05, 0.85, vProgress));
      float pulse = fract(uTime * 0.35);
      float band = exp(-pow((vProgress - pulse) * 14.0, 2.0));
      col = mix(col, vec3(1.0), band * 0.55);
      float alpha = smoothstep(0.0, 0.04, vProgress) * uOpacity * (0.78 + band * 0.22);
      gl_FragColor = vec4(col, alpha);
    }
  `,
  transparent: true,
  depthWrite: false,
  blending: THREE.NormalBlending,
});

const PREVIEW_SUBSTEPS = 5; // fixed 1/120 s flight steps per drawn segment
const PREVIEW_DT = PREVIEW_SUBSTEPS * FLIGHT_MOD.MAX_SUBSTEP;
const PREVIEW_STEPS = Math.ceil(MAX_FLIGHT_SECONDS / PREVIEW_DT) + 2;
const previewGeo = new THREE.BufferGeometry();
const previewPts = new Float32Array(PREVIEW_STEPS * 3);
const previewProgress = new Float32Array(PREVIEW_STEPS);
previewGeo.setAttribute('position', new THREE.BufferAttribute(previewPts, 3));
previewGeo.setAttribute('aProgress', new THREE.BufferAttribute(previewProgress, 1));
previewGeo.setDrawRange(0, 0);

const previewLine = new THREE.Line(previewGeo, previewShader);
previewLine.frustumCulled = false;
scene.add(previewLine);

let previewCount = 0;

// Mulligan Ghost Arc (translucent dashed previous throw path for visual adjustment)
const ghostPts = new Float32Array(PREVIEW_STEPS * 3);
const lastThrowPts = new Float32Array(PREVIEW_STEPS * 3);
let lastThrowCount = 0;
const ghostGeo = new THREE.BufferGeometry();
ghostGeo.setAttribute('position', new THREE.BufferAttribute(ghostPts, 3));
ghostGeo.setDrawRange(0, 0);
const ghostMat = new THREE.LineDashedMaterial({
  color: 0xf7e7b4,
  dashSize: 0.9,
  gapSize: 0.45,
  transparent: true,
  opacity: 0.48,
  depthWrite: false,
});
const ghostLine = new THREE.Line(ghostGeo, ghostMat);
ghostLine.frustumCulled = false;
ghostLine.visible = false;
scene.add(ghostLine);

// The ghost arc shows the last throw's path after a mulligan, as a reference
// for the retry. Left up for good it read as stray floating lines (its steep
// climb and drop are all you see from many angles), so it holds briefly, then
// fades, and goes as soon as the player changes the shot.
const GHOST_OPACITY = 0.48;
const GHOST_HOLD = 5;
const GHOST_FADE = 1.5;
const ghostFade = { t: 0, key: '' };

function hideGhostArc() {
  ghostLine.visible = false;
  ghostFade.key = '';
}

function updateGhostArc(dt) {
  if (!ghostLine.visible) return;
  // Changing aim, power, angle or disc makes the old path irrelevant.
  if (ghostFade.key && previewInputsKey() !== ghostFade.key && ghostFade.t < GHOST_HOLD) {
    ghostFade.t = GHOST_HOLD;
  }
  ghostFade.t += dt;
  const fade = (ghostFade.t - GHOST_HOLD) / GHOST_FADE;
  if (fade >= 1) {
    hideGhostArc();
    return;
  }
  ghostMat.opacity = GHOST_OPACITY * (fade > 0 ? 1 - fade : 1);
}

function showGhostArc() {
  if (lastThrowCount < 2) {
    ghostLine.visible = false;
    return;
  }
  ghostPts.set(lastThrowPts.subarray(0, lastThrowCount * 3));
  ghostGeo.attributes.position.needsUpdate = true;
  ghostGeo.setDrawRange(0, lastThrowCount);
  ghostGeo.computeBoundingSphere();
  ghostLine.computeLineDistances();
  ghostMat.opacity = GHOST_OPACITY;
  ghostFade.t = 0;
  ghostFade.key = previewInputsKey();
  ghostLine.visible = true;
}

const aimLineMat = new THREE.LineDashedMaterial({
  color: 0xe8b400,
  dashSize: 0.7,
  gapSize: 0.35,
  transparent: true,
  opacity: 0.7,
});
// Fixed 2-vertex position buffer mutated in-place (prevents GPU VBO leak on setFromPoints)
const aimPts = new Float32Array([0, 0, 0, 0, 0.04, -20]);
const aimGeo = new THREE.BufferGeometry();
aimGeo.setAttribute('position', new THREE.BufferAttribute(aimPts, 3));
const aimLine = new THREE.Line(aimGeo, aimLineMat);
aimLine.computeLineDistances();
scene.add(aimLine);

// Flat Ground Landing Target (Flush on Turf, Nothing Protruding)
const landMark = new THREE.Group();

const landCore = new THREE.Mesh(
  new THREE.CircleGeometry(0.24, 24),
  new THREE.MeshBasicMaterial({
    color: 0xffd600,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.90,
    depthWrite: false,
  })
);
landCore.rotation.x = -Math.PI / 2;
landCore.position.y = 0.024;
landMark.add(landCore);

const landRing = new THREE.Mesh(
  new THREE.RingGeometry(0.50, 0.62, 32),
  new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
  })
);
landRing.rotation.x = -Math.PI / 2;
landRing.position.y = 0.025;
landMark.add(landRing);

const landPulse = new THREE.Mesh(
  new THREE.RingGeometry(0.82, 0.94, 32),
  new THREE.MeshBasicMaterial({
    color: 0xffa000,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.70,
    depthWrite: false,
  })
);
landPulse.rotation.x = -Math.PI / 2;
landPulse.position.y = 0.026;
landMark.add(landPulse);

landMark.frustumCulled = false;
landMark.visible = false;
scene.add(landMark);

const pinLight = new THREE.PointLight(0xe8b400, 0.8, 8);
scene.add(pinLight);

const tmp = {
  forward: new THREE.Vector3(),
  right: new THREE.Vector3(),
  up: new THREE.Vector3(0, 1, 0),
  normal: new THREE.Vector3(),
  worldHold: new THREE.Vector3(),
  q: new THREE.Quaternion(),
  yAxis: new THREE.Vector3(0, 1, 0),
};

function currentHole() {
  const holes = activeHoles();
  return holes[state.holeIndex] || holes[0];
}

function activeCourse() {
  return COURSES[state.courseId] || COURSES.riverfront;
}

function activeHoles() {
  return activeCourse().holes;
}

function relScore(total, par) {
  return formatRelDiff(total - par);
}

function shotType(dist) {
  if (dist <= 3.2) return 'Tap-In';
  if (dist <= 10) return 'Circle 1 Putt';
  if (dist <= 20) return 'Circle 2 Putt';
  if (dist <= 50) return 'Approach';
  return 'Drive';
}

let landMarkInWater = false;
// The guide flies through tree contacts exactly as the throw will (tree
// bounces are deterministic), and an amber landing marker flags a line that
// only gets there by way of a tree.
let landMarkTreeStop = false;
// Why the guided flight ended, when that costs a stroke: 'On the roof',
// 'In the water', 'Out of bounds', 'Missed mando'. Null when it plays on.
let landMarkOut = null;

// Where the live flight ends early (splash, a roof, out of bounds), so the
// guide ends in the same place. Mirrors the checks in the flight loop.
function guideOutLabel(p, f) {
  let label = 'OUT OF BOUNDS';
  if (f && f.roofOut) label = f.roofOut.label;
  else if (inPark(p.x, p.z) && isInWater(p.x, p.z)) label = 'IN THE WATER';
  else if (inPark(p.x, p.z)) label = (obZoneAt(p.x, p.z) || {}).label || label;
  return label.charAt(0) + label.slice(1).toLowerCase();
}

function guideFlightEnds(p, f) {
  if (f && f.roofOut) return true;
  if (!inPark(p.x, p.z)) return true;
  if (isInWater(p.x, p.z)) return p.y < 0.25;
  if (downInOb(p, f)) return true;
  return false;
}

// Down out of bounds: on the ground there, or resting on something standing
// there (the lie is under the disc).
function downInOb(p, f) {
  const low = p.y < OB_LAND_Y || (f && f.floor > GROUND && p.y < f.floor + 0.05);
  return low && Boolean(obZoneAt(p.x, p.z));
}

// Missing the mandatory side of a mando ends the throw, as in the flight loop.
function guideMandoMiss(prevZ, p) {
  const m = currentHole().mando;
  return Boolean(m) && prevZ < m[2] && p.z >= m[2] && p.x > m[0];
}

function guideTreeContact(f) {
  // A wall or ceiling ricochet counts like a tree: the line only gets there
  // by way of something solid.
  const walled = Boolean(f.solidHit);
  f.solidHit = null;
  // Same gate as the live flight: no tree checks over water.
  if (isInWater(f.pos.x, f.pos.z)) return walled;
  return Boolean(treeInteraction(f)) || walled;
}

function syncLandMarkColor() {
  if (landMarkTreeStop && !landMarkInWater && !landMarkOut) {
    landCore.material.color.setHex(0xf59e0b);
    landRing.material.color.setHex(0xffd27a);
    landPulse.material.color.setHex(0xf59e0b);
  } else if (landMarkInWater || landMarkOut) {
    landCore.material.color.setHex(0xe5383b);
    landRing.material.color.setHex(0xff6b6b);
    landPulse.material.color.setHex(0xe5383b);
  } else {
    landCore.material.color.copy(previewShader.uniforms.uEnd.value);
    landRing.material.color.setHex(0xfff6e0);
    landPulse.material.color.copy(previewShader.uniforms.uEnd.value);
  }
}

function applyDiscGlow() {
  const moulds = getDiscMoulds();
  const mould = moulds[throwState.discId];
  const col = mould && mould.color != null ? mould.color : 0xff5a08;
  const isGlow = state.timeOfDay === 'glow';
  discGlowLight.visible = isGlow;
  discGlowLight.color.setHex(col);
  discGlowLight.intensity = isGlow ? 2.6 : 0;
  if (disc.userData.discMat) {
    disc.userData.discMat.emissive.setHex(col);
    disc.userData.discMat.emissiveIntensity = isGlow ? 0.85 : 0;
  }
  if (disc.userData.rimMat) {
    disc.userData.rimMat.emissive.setHex(col);
    disc.userData.rimMat.emissiveIntensity = isGlow ? 0.65 : 0;
  }
}

function applyDiscVisuals() {
  const moulds = getDiscMoulds();
  const mould = moulds[throwState.discId];
  if (mould && mould.color != null) {
    if (disc.userData.discMat) disc.userData.discMat.color.setHex(mould.color);
    if (disc.userData.rimMat) disc.userData.rimMat.color.setHex(mould.color).multiplyScalar(0.84);
  }
  applyDiscGlow();
  if (mould && mould.color != null) {
    previewShader.uniforms.uEnd.value.setHex(mould.color);
    syncLandMarkColor();
  }
  for (let i = 0; i < discBtns.length; i++) {
    const btn = discBtns[i];
    const active = btn.dataset.disc === throwState.discId;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  }
  for (let i = 0; i < styleHandBtns.length; i++) {
    const btn = styleHandBtns[i];
    const active = btn.dataset.hand === throwState.hand;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  }
}

// Counts every pick, including re-picking the current disc, so the tutorial's
// "pick a disc" step completes even when the suggested disc is already in hand.
let discPicks = 0;

function setDiscId(id, announce = false) {
  const moulds = getDiscMoulds();
  if (!id || (Object.keys(moulds).length > 0 && !moulds[id])) return;
  discPicks += 1;
  throwState.discId = id;
  throwState.power = THREE.MathUtils.clamp(throwState.power, 8, MAX_POWER);
  retargetPower();
  syncInputsFromState();
  applyDiscVisuals();
  if (typeof music !== 'undefined' && music) music.playUiClick?.('disc');
  if (state.mode === 'play' && !throwState.flying && !throwState.releasing) {
    updatePreview();
  }
  updateHud();
  if (announce && moulds[id]) {
    const m = moulds[id];
    const nums = Array.isArray(m.numbers) ? m.numbers.join(' / ') : '';
    showToast(`${m.name}${nums ? ` · ${nums}` : ''}`, 'subtle', 1100);
  }
}

function setThrowHand(hand, announce = false) {
  const next = hand === 'rhfh' ? 'rhfh' : 'rhbh';
  throwState.hand = next;
  if (throwState.shape === 'flat') throwState.hyzer = throwState.flatHyzer ?? throwState.hyzer;
  retargetPower();
  syncInputsFromState();
  applyDiscVisuals();
  if (typeof music !== 'undefined' && music) music.playUiClick?.('mode');
  if (state.mode === 'play' && !throwState.flying && !throwState.releasing) {
    poseThrower(0);
    updatePreview();
  }
  updateHud();
  if (announce) {
    showToast(next === 'rhfh' ? 'FOREHAND (RHFH)' : 'BACKHAND (RHBH)', 'good', 850);
  }
}

let _lastTelDist = -1;
let _lastTelApex = -1;
let _lastTelMph = -1;

function showTelemetry(on) {
  if (flightTelemetryEl) flightTelemetryEl.classList.toggle('hidden', !on);
  if (!on) {
    _lastTelDist = -1;
    _lastTelApex = -1;
    _lastTelMph = -1;
  }
}

function updateTelemetry(distMeters, apexMeters, speedMps) {
  const dFt = feet(Math.max(0, distMeters));
  const aFt = feet(Math.max(0, apexMeters));
  const mph = Math.round(Math.max(0, speedMps) * 2.23694);
  if (ftDistEl && dFt !== _lastTelDist) {
    _lastTelDist = dFt;
    ftDistEl.textContent = `${dFt} ft`;
  }
  if (ftApexEl && aFt !== _lastTelApex) {
    _lastTelApex = aFt;
    ftApexEl.textContent = `${aFt} ft`;
  }
  if (ftSpeedEl && mph !== _lastTelMph) {
    _lastTelMph = mph;
    ftSpeedEl.textContent = `${mph} mph`;
  }
}

// Simple controls carry three discs; each full-bag pick maps onto one of them.
const SIMPLE_DISC = {
  putter: 'putter',
  approach: 'putter',
  midrange: 'midrange',
  understable: 'midrange',
  fairway: 'driver',
  driver: 'driver',
};
const SHAPE_HYZER = { hyzer: -18, anhyzer: 16 };

function applyShotDefaults(dist) {
  // Plan for the point actually aimed at: on a dogleg that is the corner, and
  // a drive planned for the whole hole would sail past it into the wall.
  const aim = aimPoint();
  const aimDist = Math.hypot(aim.x - throwState.lie.x, aim.z - throwState.lie.z);
  if (aimDist < dist) dist = aimDist;
  const rec = getRecommendedDisc(dist);
  throwState.discId = isSimpleControls() ? SIMPLE_DISC[rec] || rec : rec;
  throwState.targetDist = dist;
  throwState.shape = 'flat';
  clearReleaseReadout();
  applyDiscVisuals();
  if (dist <= 3.2) {
    throwState.loft = 16;
    throwState.hyzer = 0;
  } else if (dist < 11) {
    throwState.loft = 20;
    throwState.hyzer = 0;
  } else if (dist < 28) {
    throwState.loft = 16;
    throwState.hyzer = -4;
  } else {
    throwState.loft = 13;
    throwState.hyzer = -6;
  }
  // Ask the flight model what it takes to cover the gap. The old constants were
  // tuned against the previous aerodynamics and left every default short.
  throwState.flatHyzer = throwState.hyzer;
  throwState.power = powerForDistance(dist, throwState.loft, throwState.hyzer, 1.4, throwState.discId, throwState.hand);
  throwState.angle = 0;
  if (dist >= 11) planFullShot(dist);
  else planPutt();
  poseLive.loft = throwState.loft;
  poseLive.hyzer = throwState.hyzer;
  poseLive.power = throwState.power;
}

// Under the highway, in the cage, the garage and the mall, the stock lofted
// drive can clip a ceiling or a skybridge. When the planned line touches
// anything, try flatter lofts and keep whichever finishes nearest the target,
// so the shot offered is one a player would actually pick.
const FLAT_LOFTS = [11, 8, 5];
const PLAN_SIDE_DEG = [-7, 7];
const PLAN_LEG_STEPS = [0, 0.3, 0.6, 0.85];
const PLAN_MAX_REACH = 130;
const _planOrigin = new THREE.Vector3();
const _planRelease = new THREE.Vector3();
const _planHand = new THREE.Vector3();
let _planHandYaw = 0;

const PLAN_FAN_STEP = 4;
const PLAN_FAN_MAX = 32;

// Nothing solid and no post on a line from the lie, at head height.
function openLine(lie, yaw, run) {
  const sx = Math.sin(yaw);
  const sz = Math.cos(yaw);
  for (let d = 1; d <= run; d += 0.5) {
    const x = lie.x + sx * d;
    const z = lie.z + sz * d;
    if (solidAtHeight(x, 1.3, z) || postAt(x, z, 0.2)) return false;
  }
  return true;
}

// Loft and hyzer of the suggested full shot for a distance.
function fullShotShape(d) {
  return d < 28 ? { loft: 16, hyzer: -4 } : { loft: 13, hyzer: -6 };
}

// The suggested disc for a distance, and the next straighter one: a driver
// thrown at part power fades hard, where a slower disc holds the line.
function planDiscs(d) {
  const simple = isSimpleControls();
  const rec = getRecommendedDisc(d);
  const id = simple ? SIMPLE_DISC[rec] || rec : rec;
  const order = simple ? ['putter', 'midrange', 'driver'] : ['putter', 'approach', 'midrange', 'fairway', 'driver'];
  const moulds = getDiscMoulds();
  const known = (x) => Object.keys(moulds).length === 0 || Boolean(moulds[x]);
  const i = order.indexOf(id);
  return [id, i > 0 ? order[i - 1] : null].filter((x) => x && known(x));
}

// Metres still to play from a spot: straight in, or by way of the dogleg.
function remainingFrom(x, z) {
  const h = currentHole();
  const bx = h.basket[0];
  const bz = h.basket[2];
  const a = holeAimPoint(h, { x, z });
  if (a.x === bx && a.z === bz) return Math.hypot(bx - x, bz - z);
  return Math.hypot(a.x - x, a.z - z) + Math.hypot(bx - a.x, bz - a.z);
}

function wrapDeg(d) {
  return ((((d + 180) % 360) + 360) % 360) - 180;
}

// Full shots: when the straight line to the aim point hits something or misses
// wide, suggest the first of a few sensible throws, in this order, that flies
// clean and finishes near where it is aimed: flatter lofts (under ceilings and
// the cage roof), the next straighter disc, a few degrees either side or the
// nearest open line round a kiosk or a column and, on a dogleg, spots down the
// second leg. Failing all of those, whichever the guide's flight leaves
// nearest the basket (round the dogleg). Like a caddie it plans in still air
// and takes a sound line, not the best one: reading the wind and hunting the
// birdie line on the guide are the player's job.
function planFullShot(dist) {
  // Stand the thrower on the lie so each candidate leaves from the hand, as
  // the guide and the throw do: under a low ceiling half a metre matters.
  const keepPos = thrower.position.clone();
  const keepYaw = thrower.rotation.y;
  const keepPose = { loft: poseLive.loft, hyzer: poseLive.hyzer, power: poseLive.power };
  thrower.position.set(throwState.lie.x, 0, throwState.lie.z);
  thrower.rotation.y = facingYaw();
  // At the tee, or just after a throw settles, the disc is still lying where
  // it stopped: put it back in the hand before reading the release point.
  attachDiscToHand();
  poseLive.loft = throwState.loft;
  poseLive.hyzer = throwState.hyzer;
  poseLive.power = throwState.power;
  predictedReleaseOrigin(_planRelease);
  if (!Number.isFinite(_planRelease.x) || _planRelease.y < 0.4) {
    _planRelease.set(throwState.lie.x, 1.4, throwState.lie.z);
  }
  // The hand relative to the lie, for the suggested yaw; candidates turn it.
  _planHand.set(_planRelease.x - throwState.lie.x, _planRelease.y, _planRelease.z - throwState.lie.z);
  _planHandYaw = thrower.rotation.y;
  try {
    planFullShotFrom(dist);
  } finally {
    Object.assign(poseLive, keepPose);
    thrower.position.copy(keepPos);
    thrower.rotation.y = keepYaw;
    thrower.updateMatrixWorld(true);
  }
}

function planFullShotFrom(dist) {
  const lie = throwState.lie;
  const hole = currentHole();
  const aim = aimPoint();
  const aimYaw = Math.atan2(aim.x - lie.x, aim.z - lie.z);
  // The spot a shot `angle` degrees off the aim point, `d` metres out, is for.
  const spot = (angle, d) => {
    const yaw = aimYaw - THREE.MathUtils.degToRad(angle);
    return { tx: lie.x + Math.sin(yaw) * d, tz: lie.z + Math.cos(yaw) * d };
  };
  const plan = (discId, angle, d, loft, hyzer) => ({
    discId,
    angle,
    dist: d,
    loft,
    hyzer,
    power: Math.min(MAX_POWER, powerForDistance(d, loft, hyzer, 1.4, discId, throwState.hand)),
    ...spot(angle, d),
  });
  const firstPlan = {
    discId: throwState.discId,
    angle: 0,
    dist,
    loft: throwState.loft,
    hyzer: throwState.hyzer,
    power: throwState.power,
    ...spot(0, dist),
  };
  const first = simulatePlan(firstPlan);
  const firstMiss = Math.hypot(first.x - firstPlan.tx, first.z - firstPlan.tz);
  if (!first.touched && Number.isFinite(first.cost) && firstMiss <= Math.max(4, dist * 0.08)) return;

  const targets = [{ angle: 0, dist }];
  for (const deg of PLAN_SIDE_DEG) targets.push({ angle: deg, dist });
  // A kiosk or a column close in front needs more than a few degrees: the
  // nearest line each side that is open at head height.
  const fanRun = Math.min(dist * 0.7, 40);
  for (const side of openLine(lie, aimYaw, fanRun) ? [] : [1, -1]) {
    for (let deg = PLAN_FAN_STEP; deg <= PLAN_FAN_MAX; deg += PLAN_FAN_STEP) {
      const a = side * deg;
      if (!openLine(lie, aimYaw - THREE.MathUtils.degToRad(a), fanRun)) continue;
      if (!targets.some((t) => Math.abs(t.angle - a) < 2)) targets.push({ angle: a, dist });
      break;
    }
  }
  if (hole.corner) {
    const [cx, , cz] = hole.corner;
    const [bx, , bz] = hole.basket;
    const lieToBasket = Math.hypot(bx - lie.x, bz - lie.z);
    for (const t of PLAN_LEG_STEPS) {
      const px = cx + (bx - cx) * t;
      const pz = cz + (bz - cz) * t;
      // Only spots nearer the basket: past the corner, the corner is behind.
      if (Math.hypot(bx - px, bz - pz) > lieToBasket - 5) continue;
      const d = Math.hypot(px - lie.x, pz - lie.z);
      if (d < 11 || d > PLAN_MAX_REACH || !lineClear(lie.x, lie.z, px, pz)) continue;
      const deg = wrapDeg(THREE.MathUtils.radToDeg(aimYaw - Math.atan2(px - lie.x, pz - lie.z)));
      if (Math.abs(deg) < 1.5 && Math.abs(d - dist) < 2) continue;
      targets.push({ angle: deg, dist: d });
    }
  }

  let best = { plan: firstPlan, result: first };
  let sound = null;
  const toPlay = remainingFrom(lie.x, lie.z);
  // Flies clean, finishes near the spot it was aimed at, and leaves less to play.
  const isSound = (p, r) =>
    !r.touched &&
    r.cost < toPlay - 3 &&
    Math.hypot(r.x - p.tx, r.z - p.tz) <= Math.max(6, p.dist * 0.12);
  const consider = (p) => {
    if (Math.abs(p.angle) > 75) return null;
    const r = simulatePlan(p);
    if (r.cost < best.result.cost - 0.5) best = { plan: p, result: r };
    if (isSound(p, r)) sound = p;
    return r;
  };
  search: for (const t of targets) {
    const shape = fullShotShape(t.dist);
    // The straighter disc only on the straight line, where a fading driver
    // goes wrong; the side lines are there to get round things.
    const discs = t.angle === 0 ? planDiscs(t.dist) : planDiscs(t.dist).slice(0, 1);
    for (const discId of discs) {
      const same = t.angle === 0 && discId === firstPlan.discId && shape.loft === firstPlan.loft;
      const r = same ? first : consider(plan(discId, t.angle, t.dist, shape.loft, shape.hyzer));
      if (sound) break search;
      if (!r || !r.touched) continue;
      for (const loft of FLAT_LOFTS) {
        if (loft >= shape.loft) continue;
        consider(plan(discId, t.angle, t.dist, loft, shape.hyzer));
        if (sound) break search;
      }
    }
  }
  if (sound) best = { plan: sound };

  const p = best.plan;
  if (p === firstPlan) return;
  if (p.discId !== throwState.discId) {
    throwState.discId = p.discId;
    applyDiscVisuals();
  }
  throwState.loft = p.loft;
  throwState.hyzer = p.hyzer;
  throwState.flatHyzer = p.hyzer;
  // Exactly the values simulated: near posts a rounded power can bounce
  // another way.
  throwState.power = p.power;
  throwState.angle = p.angle;
  throwState.targetDist = p.dist;
}

// The guide's flight of a planned shot, costed by the metres left to play
// (a few more when it only gets there off something solid).
function simulatePlan(p) {
  const keep = {
    discId: throwState.discId,
    hyzer: throwState.hyzer,
    angle: throwState.angle,
  };
  throwState.discId = p.discId;
  throwState.hyzer = p.hyzer;
  throwState.angle = p.angle;
  // The hand turned with the stance (the pose barely moves it with power).
  const turn = facingYaw() - _planHandYaw;
  const c = Math.cos(turn);
  const sn = Math.sin(turn);
  _planRelease.set(
    throwState.lie.x + _planHand.x * c + _planHand.z * sn,
    _planHand.y,
    throwState.lie.z - _planHand.x * sn + _planHand.z * c
  );
  const r = simulatePlannedLine(p.loft, p.power, _planRelease, STILL_AIR);
  Object.assign(throwState, keep);
  if (r.holed) return { ...r, cost: 0 };
  if (r.out) return { ...r, cost: Infinity };
  return { ...r, cost: remainingFrom(r.x, r.z) + (r.touched ? 3 : 0) };
}

// Inside Circle 1 the suggested putt goes for the chains. Planned like a drive
// (to land at the basket's distance) it arrives at the foot of the pole and
// stops on the tray, so even a tap-in missed. Scan the power from the real
// release point (the putting stance moves the hand with the power): take the
// widest window of power that drops in, and the soft end of it with a margin,
// so the putt is a firm one into the chains rather than a fastball.
// Inside this the flight model throws a putt; the putting stance starts at 10.2.
const PUTT_RANGE = 11;
const PUTT_LOFTS = [16, 9, 3];
const _puttOrigin = new THREE.Vector3();

function planPutt() {
  placeThrowerAtLie();
  const keepPose = { loft: poseLive.loft, hyzer: poseLive.hyzer, power: poseLive.power };
  poseLive.hyzer = throwState.hyzer;
  let best = null;
  for (const loft of PUTT_LOFTS) {
    poseLive.loft = loft;
    // Coarse scan, then find the window's soft edge to the unit.
    let runStart = -1;
    for (let power = 8; power <= MAX_POWER + 3; power += 3) {
      const p = Math.min(power, MAX_POWER);
      const holed = puttHoles(loft, p);
      if (holed && runStart < 0) runStart = p;
      if (runStart >= 0 && (!holed || p === MAX_POWER)) {
        const runEnd = holed ? p : p - 3;
        let soft = runStart;
        while (soft > 8 && puttHoles(loft, soft - 1)) soft -= 1;
        const width = runEnd - soft + 1;
        if (!best || width > best.width) {
          best = { loft, power: Math.min(runEnd, soft + Math.max(2, Math.round(width * 0.25))), width };
        }
        runStart = -1;
      }
      if (p === MAX_POWER) break;
    }
  }
  Object.assign(poseLive, keepPose);
  if (best) {
    throwState.loft = best.loft;
    throwState.power = best.power;
  }
}

function puttHoles(loft, power) {
  poseLive.power = power;
  predictedReleaseOrigin(_puttOrigin);
  if (!Number.isFinite(_puttOrigin.x) || _puttOrigin.y < 0.4) {
    _puttOrigin.set(thrower.position.x, 1.2, thrower.position.z);
  }
  return simulatePlannedLine(loft, power, _puttOrigin).score === 0;
}

// The guide's own flight (walls, posts, basket, out of bounds) for a loft and
// power, from the lie unless a release point is given; scored by how far it
// finishes from the aim point (0 in the basket).
function simulatePlannedLine(loft = throwState.loft, power = throwState.power, origin = null, wind = guideWind()) {
  const keepLoft = throwState.loft;
  const keepPower = throwState.power;
  throwState.loft = loft;
  throwState.power = power;
  if (origin) _planOrigin.copy(origin);
  else _planOrigin.set(throwState.lie.x, 1.4, throwState.lie.z);
  const f = makeFlight(_planOrigin);
  throwState.loft = keepLoft;
  throwState.power = keepPower;
  const steps = Math.ceil(MAX_FLIGHT_SECONDS / FLIGHT_DT);
  let touched = false;
  for (let i = 0; i < steps; i++) {
    const s = stepThrow(f, FLIGHT_DT, wind);
    const contact = basketContact(f, f.pos, Math.hypot(f.vel.x, f.vel.y, f.vel.z));
    if (contact === 'in') return { touched, score: 0, holed: true, x: f.pos.x, z: f.pos.z };
    if (contact) basketBounce(f.vel, contact);
    if (guideFlightEnds(f.pos, f)) return { touched: true, score: Infinity, out: true, x: f.pos.x, z: f.pos.z };
    if (guideTreeContact(f)) touched = true;
    if (s === 'stop') break;
  }
  const a = aimPoint();
  return { touched, score: Math.hypot(f.pos.x - a.x, f.pos.z - a.z), x: f.pos.x, z: f.pos.z };
}

function makeFlight(origin) {
  const dist = origin
    ? Math.hypot(currentHole().basket[0] - origin.x, currentHole().basket[2] - origin.z)
    : distToPin();
  const f = createFlight({
    x: origin.x,
    y: origin.y,
    z: origin.z,
    // Aim from the place the disc actually leaves the hand. Using the center
    // of the stance here made every flight run parallel to the ground guide.
    yaw: shotYaw(origin),
    loftDeg: throwState.loft,
    hyzerDeg: throwState.hyzer,
    power: throwState.power,
    dist,
    discId: throwState.discId,
    hand: throwState.hand,
  });
  f.pos = new THREE.Vector3(f.pos.x, f.pos.y, f.pos.z);
  f.vel = new THREE.Vector3(f.vel.x, f.vel.y, f.vel.z);
  let seed = 0x811c9dc5;
  for (const n of [throwState.power, throwState.angle * 10, throwState.loft, throwState.hyzer, origin.x * 100, origin.z * 100]) {
    seed = Math.imul(seed ^ (Math.round(n) | 0), 0x01000193) >>> 0;
  }
  f.seed = seed;
  f.treeContacts = 0;
  f.lastGraze = null;
  f.basketLatch = false;
  f.lastFwd = new THREE.Vector3(f.lastFwd.x, f.lastFwd.y, f.lastFwd.z);
  return f;
}

function aimPoint() {
  return holeAimPoint(currentHole(), throwState.lie);
}

function facingYaw() {
  return shotYaw(throwState.lie);
}

function shotYaw(from = throwState.lie) {
  const t = aimPoint();
  const ox = from ? from.x : throwState.lie.x;
  const oz = from ? from.z : throwState.lie.z;
  return Math.atan2(t.x - ox, t.z - oz) - THREE.MathUtils.degToRad(throwState.angle);
}

function distToPin() {
  const h = currentHole();
  return Math.hypot(h.basket[0] - throwState.lie.x, h.basket[2] - throwState.lie.z);
}

// Simple mode plans the power for you: whenever the disc, hand or shape
// changes, the planned power (the meter's sweet spot) is re-solved so a
// release on the mark reaches the basket in still air.
function retargetPower() {
  if (!isSimpleControls() || !Number.isFinite(throwState.targetDist)) return;
  if (throwState.targetDist < PUTT_RANGE && !throwState.flying && !throwState.releasing) {
    // A new disc, hand or shape changes the putt: plan it for the chains again.
    planPutt();
    poseLive.loft = throwState.loft;
    poseLive.power = throwState.power;
    return;
  }
  const p = powerForDistance(throwState.targetDist, throwState.loft, throwState.hyzer, 1.4, throwState.discId, throwState.hand);
  throwState.power = THREE.MathUtils.clamp(Math.round(p), 8, MAX_POWER);
  poseLive.power = throwState.power;
}

function setShotShape(shape) {
  if (throwState.flying || throwState.releasing) return;
  const next = shape === 'hyzer' || shape === 'anhyzer' ? shape : 'flat';
  throwState.shape = next;
  throwState.hyzer = next === 'flat' ? (throwState.flatHyzer ?? 0) : SHAPE_HYZER[next];
  poseLive.hyzer = throwState.hyzer;
  retargetPower();
  syncInputsFromState();
  if (typeof music !== 'undefined' && music) music.playUiClick?.('tick');
  if (state.mode === 'play') {
    poseThrower(0);
    updatePreview();
  }
  updateHud();
}

function shapeHintText() {
  const fh = throwState.hand === 'rhfh';
  if (throwState.shape === 'hyzer') return fh ? 'Hyzer · fades right, safe finish' : 'Hyzer · fades left, safe finish';
  if (throwState.shape === 'anhyzer') return fh ? 'Anhyzer · turns left and holds' : 'Anhyzer · turns right and holds';
  return 'Flat · goes where you aim';
}

function syncSimpleUi(estFeet) {
  const dist = distToPin();
  const recommended = SIMPLE_DISC[getRecommendedDisc(dist)];
  for (let i = 0; i < simpleDiscBtns.length; i++) {
    const btn = simpleDiscBtns[i];
    const active = btn.dataset.sdisc === throwState.discId;
    btn.classList.toggle('active', active);
    btn.classList.toggle('suggested', !active && btn.dataset.sdisc === recommended);
    btn.setAttribute('aria-pressed', String(active));
  }
  const shape = throwState.shape || 'flat';
  for (let i = 0; i < simpleShapeBtns.length; i++) {
    const btn = simpleShapeBtns[i];
    const active = btn.dataset.shape === shape;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  }
  if (shapeHintEl) shapeHintEl.textContent = shapeHintText();
  if (simpleEstEl && Number.isFinite(estFeet)) {
    simpleEstEl.textContent = dist <= 3.2 ? 'Tap in · press Space' : `On the mark: ${estFeet} ft`;
  }
}

function setPowerFillPct(pct) {
  if (pmFillEl) {
    pmFillEl.style.transform = `scaleX(${(pct * 0.01).toFixed(4)})`;
  }
}

// The release meter is shared by both panels: its mark is the planned power
// (the Power slider in full mode, the auto plan in simple mode).
function syncReleaseMeter() {
  if (pmSweetEl) {
    pmSweetEl.style.left = `${meterPct(throwState.power)}%`;
    pmSweetEl.style.width = `${CHARGE_SWEET * 200}%`;
  }
  if (!charge.active) {
    setPowerFillPct(meterPct(throwState.power));
  }
}

// --- Hold-and-release power meter -----------------------------------------
// Hold Space (or the Throw button): the meter sweeps up and back down. Release
// inside the sweet spot for the planned power with a dead-straight release;
// miss it and the disc goes long or short with a little aim wobble.
const CHARGE_CYCLE = 1.15; // seconds for one sweep from empty to full
const CHARGE_SWEET = 0.045; // sweet-spot half-width as a fraction of the range
const charge = { active: false, start: 0, value: 8, lastHit: false };

// The shot as you set it up, kept for a mulligan: after the disc lands the
// controls are re-planned for the new spot, and a missed release on the meter
// changes the power and the aim, so neither is the shot you lined up.
const SHOT_KEYS = ['discId', 'hand', 'loft', 'hyzer', 'flatHyzer', 'shape', 'angle', 'power', 'targetDist'];
let shotBeforeRelease = null;
function captureShot() {
  const shot = {};
  for (const k of SHOT_KEYS) shot[k] = throwState[k];
  return shot;
}

function meterPct(p) {
  return THREE.MathUtils.clamp(((p - 8) / (MAX_POWER - 8)) * 100, 0, 100);
}

function clearReleaseReadout() {
  if (simpleReleaseEl) {
    simpleReleaseEl.textContent = '';
    simpleReleaseEl.className = 'pin-delta';
  }
  charge.lastHit = false;
  powerMeterEl?.classList.remove('hit', 'charging');
}

// Meter value at a moment in time: a triangle wave from empty to full and back.
function chargeValueAt(now) {
  const elapsed = Math.max(0, (now - charge.start) / 1000);
  const phase = (elapsed / CHARGE_CYCLE) % 2;
  const f = phase <= 1 ? phase : 2 - phase;
  return 8 + f * (MAX_POWER - 8);
}

// Updated inside main frame(now) loop (no second rAF, GPU-composited scaleX)
function tickCharge(now) {
  if (!charge.active) return;
  charge.value = chargeValueAt(now);
  setPowerFillPct(meterPct(charge.value));
  const hit = Math.abs(charge.value - throwState.power) / (MAX_POWER - 8) <= CHARGE_SWEET;
  if (hit !== charge.lastHit) {
    charge.lastHit = hit;
    powerMeterEl?.classList.toggle('hit', hit);
  }
}

// No throw while the disc is in the air, during the beat before the thrower
// walks up to it (the throw would leave from the old spot), or once holed out.
function throwBlocked() {
  return state.mode !== 'play' || isModalOpen() || holeTour.active || throwState.flying || throwState.releasing || landing.active || state.holeDone;
}

function startCharge() {
  if (charge.active) return;
  if (throwBlocked()) return;
  if (distToPin() <= 3.2) {
    beginThrow();
    return;
  }
  clearReleaseReadout();
  charge.active = true;
  charge.start = performance.now();
  charge.value = 8;
  powerMeterEl?.classList.add('charging');
  tickCharge(charge.start);
}

function cancelCharge() {
  if (!charge.active) return;
  charge.active = false;
  clearReleaseReadout();
  updateHud();
}

function releaseCharge() {
  if (!charge.active) return;
  // Read the meter at the instant of release, not the last drawn frame.
  charge.value = chargeValueAt(performance.now());
  charge.active = false;
  if (state.mode !== 'play' || isModalOpen() || throwState.flying || throwState.releasing) {
    clearReleaseReadout();
    return;
  }
  shotBeforeRelease = captureShot();
  const range = MAX_POWER - 8;
  const diff = (charge.value - throwState.power) / range;
  powerMeterEl?.classList.remove('charging');
  if (Math.abs(diff) <= CHARGE_SWEET) {
    powerMeterEl?.classList.add('hit');
    if (simpleReleaseEl) {
      simpleReleaseEl.textContent = 'Perfect';
      simpleReleaseEl.className = 'pin-delta perfect';
    }
  } else {
    throwState.power = Math.round(THREE.MathUtils.clamp(charge.value, 8, MAX_POWER));
    const wobble = Math.min(5, 0.6 + Math.abs(diff) * 9);
    throwState.angle = THREE.MathUtils.clamp(throwState.angle + (Math.random() * 2 - 1) * wobble, -75, 75);
    if (simpleReleaseEl) {
      simpleReleaseEl.textContent = `${diff > 0 ? 'Long' : 'Short'} ${Math.round(Math.abs(diff) * 100)}%`;
      simpleReleaseEl.className = `pin-delta ${diff > 0 ? 'long' : 'short'}`;
    }
  }
  setPowerFillPct(meterPct(charge.value));
  syncInputsFromState();
  thrower.rotation.y = facingYaw();
  beginThrow();
}

document.querySelectorAll('.simple-btn[data-sdisc]').forEach((btn) => {
  btn.addEventListener('click', () => {
    if (throwState.flying || throwState.releasing || charge.active) return;
    setDiscId(btn.dataset.sdisc, false);
  });
});
document.querySelectorAll('.simple-btn[data-shape]').forEach((btn) => {
  btn.addEventListener('click', () => {
    if (charge.active) return;
    setShotShape(btn.dataset.shape);
  });
});
window.addEventListener('blur', cancelCharge);

const STILL_AIR = new THREE.Vector3();

// The aiming guide reads the live wind on Calm and Standard. On Pro Wind it
// shows the still-air line, so reading the wind is the player's job.
function guideWind() {
  return state.windMode === 'pro' ? STILL_AIR : state.wind;
}

const _localWind = { x: 0, y: 0, z: 0 };

// One fixed physics step for every flight: the live throw, the aim preview
// and the carry estimate all advance in exactly these increments, so the guide
// line is the same computation as the throw rather than an approximation of it
// (variable frame-sized steps used to land up to ~0.35 m away from it).
const FLIGHT_DT = FLIGHT_MOD.MAX_SUBSTEP;

// What the basket does to a disc that touches it without being caught.
// Shared by the live flight and the preview so the guide shows the bounce.
function basketBounce(vel, kind) {
  if (kind === 'chain_out') {
    vel.x *= -0.25;
    vel.z *= -0.25;
    vel.y *= 0.22;
  } else if (kind === 'band') {
    vel.x *= -0.35;
    vel.z *= -0.35;
    vel.y = -1.2;
  } else if (kind === 'cage') {
    vel.x *= -0.3;
    vel.z *= -0.3;
    vel.y = 0.85;
  }
}

// Basket contact for one step. A disc bounced off the band, rim or chains is
// still inside that zone on the next few steps; it must not bounce again (and
// flip straight back) until it has left the basket.
function basketContact(f, pos, speed) {
  const kind = checkBasketInteraction(pos, speed);
  if (kind === 'in') return 'in';
  if (!kind) {
    f.basketLatch = false;
    return null;
  }
  if (f.basketLatch) return null;
  f.basketLatch = true;
  return kind;
}

// A disc that comes down in an out-of-bounds zone (a road, the rail tracks)
// below this height is out; above it, it is only flying over.
const OB_LAND_Y = 0.5;
const _solidPrev = { x: 0, y: 0, z: 0 };

// The same deterministic hash the trees use, for the tilt a wall knocks in.
function wallKick(f, s, salt) {
  let h = (f.seed ^ Math.imul(Math.round(s.x * 10), 0x27d4eb2d) ^ Math.imul(Math.round(s.z * 10), 0x165667b1) ^ Math.imul((f.solidHits | 0) + salt, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// Low things a disc can come to rest on, as it would: a bench, a planter, a
// parked car, a table, the lid of a bin or the roof of a mall kiosk (2.6 m).
// A thin post or railing it can't.
const TOP_REACH = 2.9;
const TOP_FRICTION = { car: 2.6, metal: 2.8, glass: 2.4, wood: 3.4, stone: 3.6, concrete: 3.6 };
let _restMat = null;
function restHeightUnder(p) {
  _restMat = null;
  if (p.y > TOP_REACH) return GROUND;
  let top = -1;
  const s = slideTopUnder(p.x, p.z, p.y - GROUND + 0.03);
  if (s) {
    top = s.y1;
    _restMat = s.mat;
  }
  if (world.queryColliders) {
    world.queryColliders(p.x, p.z, 0.05, (c) => {
      if (!c.mat || c.canopyR || c.r < 0.2 || c.h <= top || c.h > p.y - GROUND + 0.03) return false;
      const dx = p.x - c.x;
      const dz = p.z - c.z;
      if (dx * dx + dz * dz < c.r * c.r) {
        // Sit a touch higher than a post's reach so it doesn't knock the disc off.
        top = c.h + 0.02;
        _restMat = c.mat;
      }
      return false;
    });
  }
  return top < 0 ? GROUND : top + GROUND;
}

function stepThrow(f, dt = FLIGHT_DT, wind = state.wind) {
  f.floor = restHeightUnder(f.pos);
  // Ground friction is only read near or on the ground (skip terrain lookup while airborne)
  if (f.floor > GROUND) {
    if (f.rolling || f.pos.y < f.floor + 0.22) f.friction = TOP_FRICTION[_restMat] || 3.4;
  } else if (f.rolling || f.pos.y < 0.28) {
    const surf = getSurfaceType(f.pos.x, f.pos.z);
    f.friction = SURFACE_FRICTION[surf] || 3.9;
  }

  // Boundary layer wind shear: near the ground, surface roughness reduces horizontal wind speed
  const yAboveGround = Math.max(0.04, f.pos.y - 0.06);
  const windFactor = THREE.MathUtils.clamp(Math.pow(yAboveGround / 2.2, 0.28), 0.38, 1.0);
  _localWind.x = wind.x * windFactor;
  _localWind.z = wind.z * windFactor;
  _solidPrev.x = f.pos.x;
  _solidPrev.y = f.pos.y;
  _solidPrev.z = f.pos.z;
  const status = stepFlight(f, dt, _localWind);

  // Walls, ceilings and roofs. Shared by the live flight and the aim guide,
  // so the guide shows every bank shot exactly.
  const hit = solidContact(_solidPrev, f.pos, f.vel) || carouselRoofContact(f);
  if (!hit) return status;
  if (hit.kind === 'roof') {
    f.roofOut = hit.solid;
    return 'stop';
  }
  f.solidHits = (f.solidHits | 0) + 1;
  if (hit.kind === 'side') {
    // A wall strike bleeds spin and knocks the disc off its tilt.
    const hard = hit.solid.mat === 'fence' ? 0.6 : 0.45;
    f.spin = Math.max(0.2, f.spin * hard);
    f.hyzer = THREE.MathUtils.clamp(f.hyzer + (wallKick(f, hit.solid, 1) - 0.5) * 0.7, -1.3, 1.3);
  } else if (hit.kind === 'ceiling') {
    f.spin = Math.max(0.2, f.spin * 0.7);
  }
  f.solidHit = hit;
  return status;
}

// --- The carousel's roof and horses --------------------------------------------
// The roof is a cone over a short skirt: the disc glances off its rim, is
// knocked back down from under it, and skips off the cone or, if it stays
// up there, is on the roof (out, like any other roof).
const ROOF_SLOPE = (CAROUSEL.roofTop - CAROUSEL.roofRim) / CAROUSEL.roofR;
const ROOF_COS = 1 / Math.hypot(1, ROOF_SLOPE);
const ROOF_SIN = ROOF_SLOPE * ROOF_COS;
const CAROUSEL_ROOF = { x: CAROUSEL.x, z: CAROUSEL.z, mat: 'wood', label: 'ON THE CAROUSEL' };
const CAROUSEL_HORSE = { x: CAROUSEL.x, z: CAROUSEL.z, r: 0.2, h: 2.6, mat: 'wood' };
// A disc that comes off the cone slower than this stays up there; a faster
// one (a flat throw glancing off the slope) flies on.
const ROOF_STAY = 3;

// Sends the disc off a surface facing (nx, ny, nz) by the surface's material,
// relative to the surface's own motion (ux, uz). With `mu`, the rub along the
// surface grows with how hard it struck (a glancing touch keeps its speed),
// in place of the material's flat share kept. Returns the speed it struck at.
function bounceOff(v, nx, ny, nz, mat, ux = 0, uz = 0, mu = 0) {
  const [e, keepFlat] = SOLID_BOUNCE[mat] || SOLID_BOUNCE.concrete;
  const wx = v.x - ux;
  const wz = v.z - uz;
  const wn = wx * nx + v.y * ny + wz * nz;
  if (wn >= 0) return 0;
  const tx = wx - wn * nx;
  const ty = v.y - wn * ny;
  const tz = wz - wn * nz;
  let keep = keepFlat;
  if (mu > 0) {
    const t = Math.hypot(tx, ty, tz);
    keep = t > 1e-6 ? Math.max(0, 1 - (mu * (1 + e) * -wn) / t) : 0;
  }
  v.x = tx * keep - wn * e * nx + ux;
  v.y = ty * keep - wn * e * ny;
  v.z = tz * keep - wn * e * nz + uz;
  return -wn;
}

function carouselRoofContact(f) {
  if (state.courseId !== 'mall') return null;
  const p = f.pos;
  const C = CAROUSEL;
  if (p.y < C.roofY0 - DISC_R || p.y > C.roofTop + DISC_R) return null;
  const dx = p.x - C.x;
  const dz = p.z - C.z;
  const reach = C.roofR + DISC_R;
  const d2 = dx * dx + dz * dz;
  if (d2 >= reach * reach) return null;
  const rho = Math.sqrt(d2);
  const nx = rho > 1e-6 ? dx / rho : 1;
  const nz = rho > 1e-6 ? dz / rho : 0;
  const surf = C.roofTop - Math.min(rho, C.roofR) * ROOF_SLOPE;
  const overCone = (p.y - surf) * ROOF_COS;
  if (overCone >= DISC_R) return null;
  // Out the shortest way: down from under it, out past the rim, or up off the cone.
  const under = p.y - (C.roofY0 - DISC_R);
  const out = reach - rho;
  const up = DISC_R - overCone;
  const v = f.vel;
  if (under <= out && under <= up) {
    p.y = C.roofY0 - DISC_R - 0.01;
    bounceOff(v, 0, -1, 0, 'wood');
    return { kind: 'side', solid: CAROUSEL_ROOF, nx: 0, nz: 0 };
  }
  if (out <= up) {
    p.x = C.x + nx * (reach + 0.02);
    p.z = C.z + nz * (reach + 0.02);
    bounceOff(v, nx, 0, nz, 'wood');
    return { kind: 'side', solid: CAROUSEL_ROOF, nx, nz };
  }
  const push = up + 0.01;
  p.x += nx * ROOF_SIN * push;
  p.y += ROOF_COS * push;
  p.z += nz * ROOF_SIN * push;
  const struck = bounceOff(v, nx * ROOF_SIN, ROOF_COS, nz * ROOF_SIN, 'wood', 0, 0, 0.35);
  if (Math.hypot(v.x, v.y, v.z) < ROOF_STAY) return { kind: 'roof', solid: CAROUSEL_ROOF, nx: 0, nz: 0 };
  // Sliding over the cone touches it every step: only a real knock is heard.
  return struck > 1 ? { kind: 'side', solid: CAROUSEL_ROOF, nx, nz } : null;
}

// The horses turn, so only the live flight meets them, where they are drawn
// this frame. Each is a short capsule along the way it faces, nose to tail.
const _horses = [];
function carouselHorseContact(f) {
  if (state.courseId !== 'mall' || !world.carouselHorses) return null;
  const p = f.pos;
  const C = CAROUSEL;
  const dx0 = p.x - C.x;
  const dz0 = p.z - C.z;
  const outer = C.horseRings[0] + 1.2;
  if (p.y > 2.7 || p.y < 0.5 || dx0 * dx0 + dz0 * dz0 > outer * outer) return null;
  for (const h of world.carouselHorses(_horses)) {
    if (p.y < h.y - 0.7 || p.y > h.y + 0.78) continue;
    // Nearest point on the horse's spine, tail (-0.55) to nose (+0.8).
    const rx = p.x - h.x;
    const rz = p.z - h.z;
    const along = THREE.MathUtils.clamp(rx * h.fx + rz * h.fz, -0.55, 0.8);
    const cx = h.x + h.fx * along;
    const cz = h.z + h.fz * along;
    const ex = p.x - cx;
    const ez = p.z - cz;
    const reach = 0.21 + DISC_R;
    const d2 = ex * ex + ez * ez;
    if (d2 >= reach * reach) continue;
    const d = Math.sqrt(d2);
    const nx = d > 1e-6 ? ex / d : -h.fz;
    const nz = d > 1e-6 ? ez / d : h.fx;
    p.x = cx + nx * (reach + 0.03);
    p.z = cz + nz * (reach + 0.03);
    bounceOff(f.vel, nx, 0, nz, 'wood', h.ux, h.uz);
    f.vel.y *= 0.7;
    f.hyzer = THREE.MathUtils.clamp(f.hyzer + (treeKick(f, CAROUSEL_HORSE, 1) - 0.5) * 0.7, -1.3, 1.3);
    f.spin = Math.max(0.2, f.spin * 0.45);
    f.treeContacts = (f.treeContacts | 0) + 1;
    return { kind: 'trunk', nx, nz, c: CAROUSEL_HORSE };
  }
  return null;
}

// --- The Ferris wheel ----------------------------------------------------------
// It turns, so like the horses only the live flight meets its hub, rims,
// spokes and cars, where they are drawn this frame. A disc left lying on a
// car's roof is up on the wheel: out.
const WHEEL_PART = { x: WHEEL.x, z: WHEEL.z, r: 0.2, h: WHEEL.hubY, mat: 'metal', label: 'ON THE WHEEL' };
const WHEEL_STEP = (Math.PI * 2) / WHEEL.spokes;
const CAR_STEP = (Math.PI * 2) / WHEEL.cars;

// Moves the disc out of a part along (nx, ny, nz) to `gap` from it and
// bounces it off, relative to the part's own motion (ux, uy).
function wheelKnock(f, nx, ny, nz, push, ux = 0, uy = 0) {
  f.pos.x += nx * push;
  f.pos.y += ny * push;
  f.pos.z += nz * push;
  f.vel.y -= uy;
  bounceOff(f.vel, nx, ny, nz, 'metal', ux, 0);
  f.vel.y += uy;
  f.spin = Math.max(0.2, f.spin * 0.5);
  f.hyzer = THREE.MathUtils.clamp(f.hyzer + (Math.random() - 0.5) * 0.5, -1.3, 1.3);
  const h = Math.hypot(nx, nz);
  return { kind: 'trunk', nx: h > 1e-6 ? nx / h : 0, nz: h > 1e-6 ? nz / h : 0, c: WHEEL_PART };
}

function wheelContact(f) {
  if (state.courseId !== 'park' || !world.wheelAngle) return null;
  const ang = world.wheelAngle();
  if (ang == null) return null;
  const W = WHEEL;
  const C = WHEEL_CAR;
  const p = f.pos;
  const dx = p.x - W.x;
  const dy = p.y - W.hubY;
  const dz = p.z - W.z;
  const outer = W.r + C.drop + C.hy + 1;
  if (Math.abs(dz) > W.legZ + 1 || dx * dx + dy * dy > outer * outer) return null;
  const rho = Math.hypot(dx, dy);
  const rx = rho > 1e-6 ? dx / rho : 1;
  const ry = rho > 1e-6 ? dy / rho : 0;
  // The hub and its axle.
  if (rho < 0.5 + DISC_R && Math.abs(dz) < W.legZ + 0.3) return wheelKnock(f, rx, ry, 0, 0.5 + DISC_R + 0.01 - rho);
  // The rims, outer and inner, on both faces of the wheel.
  for (const zr of [-W.rimHalf, W.rimHalf]) {
    const ez = dz - zr;
    if (Math.abs(ez) > 0.5) continue;
    for (const [R, tube] of [[W.r, 0.14], [W.r * 0.55, 0.1]]) {
      const er = rho - R;
      const d = Math.hypot(er, ez);
      const reach = tube + DISC_R;
      if (d >= reach) continue;
      const nx = d > 1e-6 ? (er * rx) / d : rx;
      const ny = d > 1e-6 ? (er * ry) / d : ry;
      const nz = d > 1e-6 ? ez / d : 0;
      return wheelKnock(f, nx, ny, nz, reach + 0.01 - d);
    }
    // The spokes, hub to rim.
    if (rho < W.r) {
      for (let k = 0; k < W.spokes; k++) {
        const a = ang + k * WHEEL_STEP;
        const c = Math.cos(a);
        const sn = Math.sin(a);
        const along = THREE.MathUtils.clamp(dx * c + dy * sn, 0, W.r);
        const ex = dx - c * along;
        const ey = dy - sn * along;
        const d = Math.hypot(ex, ey, ez);
        const reach = 0.07 + DISC_R;
        if (d >= reach) continue;
        const nx = d > 1e-6 ? ex / d : -sn;
        const ny = d > 1e-6 ? ey / d : c;
        const nz = d > 1e-6 ? ez / d : 0;
        return wheelKnock(f, nx, ny, nz, reach + 0.01 - d, -W.spin * along * sn, W.spin * along * c);
      }
    }
  }
  // The cars, hanging level below the rim.
  if (Math.abs(dz) < C.hz + DISC_R) {
    for (let k = 0; k < W.cars; k++) {
      const a = ang + k * CAR_STEP;
      const cx = W.r * Math.cos(a);
      const cy = W.r * Math.sin(a) - C.drop;
      const ox = dx - cx;
      const oy = dy - cy;
      if (Math.abs(ox) > C.hx + DISC_R || Math.abs(oy) > C.hy + DISC_R) continue;
      const qx = THREE.MathUtils.clamp(ox, -C.hx, C.hx);
      const qy = THREE.MathUtils.clamp(oy, -C.hy, C.hy);
      const qz = THREE.MathUtils.clamp(dz, -C.hz, C.hz);
      let ex = ox - qx;
      let ey = oy - qy;
      let ez = dz - qz;
      let d = Math.hypot(ex, ey, ez);
      if (d >= DISC_R) continue;
      let push;
      if (d < 1e-6) {
        // Inside the box: out the nearest face.
        const fx = C.hx - Math.abs(ox);
        const fy = C.hy - Math.abs(oy);
        const fz = C.hz - Math.abs(dz);
        ex = ey = ez = 0;
        if (fy <= fx && fy <= fz) { ey = Math.sign(oy) || 1; push = fy + DISC_R + 0.01; }
        else if (fx <= fz) { ex = Math.sign(ox) || 1; push = fx + DISC_R + 0.01; }
        else { ez = Math.sign(dz) || 1; push = fz + DISC_R + 0.01; }
        d = 1;
      } else {
        ex /= d;
        ey /= d;
        ez /= d;
        push = DISC_R + 0.01 - d;
      }
      const ux = -W.spin * W.r * Math.sin(a);
      const uy = W.spin * W.r * Math.cos(a);
      const hit = wheelKnock(f, ex, ey, ez, push, ux, uy);
      // Come to rest on the roof, and it carries you round: out.
      if (ey > 0.7 && Math.hypot(f.vel.x - ux, f.vel.y - uy, f.vel.z) < ROOF_STAY) f.roofOut = WHEEL_PART;
      return hit;
    }
  }
  return null;
}

function orientFlyingDisc(f) {
  const n = f.normal;
  if (!n || !Number.isFinite(n.x)) return;
  const ls = n.x * n.x + n.y * n.y + n.z * n.z;
  if (ls < 1e-6) return;
  tmp.normal.set(n.x, n.y, n.z);
  disc.quaternion.setFromUnitVectors(tmp.yAxis, tmp.normal);
}

const poseLive = {
  loft: 14,
  hyzer: 0,
  power: 58,
};

function tickPoseLive(dt) {
  if (throwState.releasing || throwState.flying) return;
  const k = 1 - Math.pow(0.018, dt);
  const dl = throwState.loft - poseLive.loft;
  const dh = throwState.hyzer - poseLive.hyzer;
  const dp = throwState.power - poseLive.power;
  poseLive.loft = Math.abs(dl) < 0.02 ? throwState.loft : poseLive.loft + dl * k;
  poseLive.hyzer = Math.abs(dh) < 0.02 ? throwState.hyzer : poseLive.hyzer + dh * k;
  poseLive.power = Math.abs(dp) < 0.02 ? throwState.power : poseLive.power + dp * k;
}

function throwDuration() {
  const dist = distToPin();
  if (dist < 11) return 0.48;
  if (dist < 28) return 0.62;
  return 0.72 + poseLive.power * 0.0014;
}

// Release when the swing actually reaches the release key, not at an
// unrelated point on the linear clock.
const RELEASE_P = 0.58;

function poseHeldDisc() {
  if (disc.parent === scene) return;
  const tilt = THREE.MathUtils.degToRad(poseLive.hyzer);
  const isFh = throwState.hand === 'rhfh';
  disc.rotation.set(Math.PI / 2, isFh ? -0.18 : 0.06, (isFh ? -1 : 1) * tilt * 0.9);
  // Place the disc by its rim rather than its centre, so tilting for hyzer
  // pivots about the grip instead of sliding the rim out of the fingers.
  gripOffset.set(0, 0, -GRIP.ringR).applyEuler(disc.rotation);
  disc.position.copy(GRIP.rim).sub(gripOffset);
}

// What a tree does to a disc, shared by the live flight and the aim guide.
// The "random" kicks are drawn from a hash of the throw and the tree rather
// than Math.random(), so the guide can show exactly where a ricochet goes.
function treeKick(f, c, salt) {
  let h = (f.seed ^ Math.imul(Math.round(c.x * 100), 0x27d4eb2d) ^ Math.imul(Math.round(c.z * 100), 0x165667b1) ^ Math.imul((f.treeContacts | 0) + salt, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296; // [0, 1)
}

function treeInteraction(f) {
  const p = f.pos;
  const v = f.vel;
  const tree = treeHit(p);
  if (tree) {
    const dx = p.x - tree.x;
    const dz = p.z - tree.z;
    const lenN = Math.hypot(dx, dz) || 1;
    const nx = dx / lenN;
    const nz = dz / lenN;
    p.x = tree.x + nx * (tree.r + 0.14);
    p.z = tree.z + nz * (tree.r + 0.14);
    if (tree.mat) {
      // A lamp post, column, trash can or railing: bounce by its material,
      // the same as a wall, with no lift from branches.
      const [e, keep] = SOLID_BOUNCE[tree.mat] || SOLID_BOUNCE.concrete;
      const vn = v.x * nx + v.z * nz;
      if (vn < 0) {
        const tx = v.x - vn * nx;
        const tz = v.z - vn * nz;
        v.x = tx * keep - vn * e * nx;
        v.z = tz * keep - vn * e * nz;
        v.y *= 0.7;
      }
      f.hyzer = THREE.MathUtils.clamp(f.hyzer + (treeKick(f, tree, 1) - 0.5) * 0.7, -1.3, 1.3);
      f.spin = Math.max(0.2, f.spin * 0.45);
      f.treeContacts = (f.treeContacts | 0) + 1;
      return { kind: 'trunk', nx, nz, c: tree };
    }
    // 2D elastic collision with the cylindrical trunk.
    const vDotN = v.x * nx + v.z * nz;
    if (vDotN < 0) {
      const restitution = 0.36;
      v.x -= (1 + restitution) * vDotN * nx;
      v.z -= (1 + restitution) * vDotN * nz;
      // Tangential bark friction
      v.x *= 0.68;
      v.z *= 0.68;
    }
    v.y = Math.max(-1.8, v.y * 0.32 + 0.25);
    // Bark impact bleeds spin and tilts the disc
    f.hyzer = THREE.MathUtils.clamp(f.hyzer + (treeKick(f, tree, 1) - 0.5) * 0.8, -1.3, 1.3);
    f.spin = Math.max(0.2, f.spin * 0.38);
    f.treeContacts = (f.treeContacts | 0) + 1;
    return { kind: 'trunk', nx, nz, c: tree };
  }
  const canopy = canopyGraze(p);
  if (canopy && canopy !== f.lastGraze) {
    f.lastGraze = canopy;
    v.x *= 0.78;
    v.y *= 0.78;
    v.z *= 0.78;
    v.x += (treeKick(f, canopy, 2) - 0.5) * 1.2;
    v.z += (treeKick(f, canopy, 3) - 0.5) * 1.2;
    v.y -= 0.5; // Foliage drag pulls disc downward
    f.hyzer = THREE.MathUtils.clamp(f.hyzer + (treeKick(f, canopy, 4) - 0.5) * 0.45, -1.3, 1.3);
    f.spin = Math.max(0.2, f.spin * 0.72);
    f.treeContacts = (f.treeContacts | 0) + 1;
    return { kind: 'canopy' };
  }
  return null;
}
function treeHit(p) {
  let hit = null;
  const px = p.x;
  const py = p.y;
  const pz = p.z;
  if (world.queryColliders) {
    world.queryColliders(px, pz, 0.25, (c) => {
      // Trees reach a little above their measured height; posts don't.
      if (py > c.h + (c.canopyR ? 0.4 : 0.05)) return false;
      const dx = px - c.x;
      const dz = pz - c.z;
      const rr = c.r + 0.11;
      if (dx * dx + dz * dz < rr * rr) {
        hit = c;
        return true;
      }
      return false;
    });
    return hit;
  }
  for (const c of world.colliders) {
    if (py > c.h + (c.canopyR ? 0.4 : 0.05)) continue;
    const dx = px - c.x;
    const dz = pz - c.z;
    const rr = c.r + 0.11;
    if (dx * dx + dz * dz < rr * rr) return c;
  }
  return null;
}

function canopyGraze(p) {
  let hit = null;
  const px = p.x;
  const py = p.y;
  const pz = p.z;
  if (world.queryColliders) {
    world.queryColliders(px, pz, 0.1, (c) => {
      if (!c.canopyR || c.h < 2.4 || c.canopyR < c.r * 1.5) return false;
      if (py <= c.h * 0.38 || py >= c.h + 2.5) return false;
      const dx = px - c.x;
      const dz = pz - c.z;
      if (dx * dx + dz * dz < c.canopyR * c.canopyR) {
        hit = c;
        return true;
      }
      return false;
    });
    return hit;
  }
  for (const c of world.colliders) {
    // Exclude low rocks, boulders, walls, barns, and elevated basket pedestals
    if (!c.canopyR || c.h < 2.4 || c.canopyR < c.r * 1.5) continue;
    if (py <= c.h * 0.38 || py >= c.h + 2.5) continue;
    const dx = px - c.x;
    const dz = pz - c.z;
    if (dx * dx + dz * dz < c.canopyR * c.canopyR) {
      return c;
    }
  }
  return null;
}

const activeBasketSways = new Map();

function getBasketChainTargets(basket) {
  if (basket.userData._chainTargets) return basket.userData._chainTargets;
  let targets = [];
  if (Array.isArray(basket.userData.chainMeshes)) {
    targets = basket.userData.chainMeshes.filter(Boolean);
  } else if (Array.isArray(basket.userData.chains)) {
    targets = basket.userData.chains.filter(Boolean);
  } else if (basket.userData.chains && basket.userData.chains.isObject3D) {
    const cg = basket.userData.chains;
    targets = cg.children.length > 0 ? [...cg.children] : [cg];
  } else {
    for (const child of basket.children) {
      if (child === basket.userData.flag) continue;
      if (
        child.isGroup &&
        Math.hypot(child.position.x, child.position.z) < 0.05 &&
        child.children.length >= 8
      ) {
        targets.push(...child.children);
        continue;
      }
      const hr = Math.hypot(child.position.x, child.position.z);
      if (child.position.y > 0.74 && child.position.y < 1.23 && hr > 0.035 && hr < 0.30) {
        targets.push(child);
      }
    }
  }
  for (const ch of targets) {
    if (!ch.userData._restPos) {
      ch.userData._restPos = ch.position.clone();
      ch.userData._restRot = ch.rotation.clone();
    }
  }
  basket.userData._chainTargets = targets;
  return targets;
}

function triggerBasketSway(hole, impactVel, kind = 'in') {
  if (!world.baskets) return;
  const basket = world.baskets.find((b) => b.userData?.hole === hole);
  if (!basket) return;
  const chains = getBasketChainTargets(basket);
  const vx = impactVel ? impactVel.x : 0;
  const vz = impactVel ? impactVel.z : 0;
  const sp = Math.hypot(vx, vz);
  const dirX = sp > 0.1 ? vx / sp : 1;
  const dirZ = sp > 0.1 ? vz / sp : 0;
  const strength = THREE.MathUtils.clamp(sp / 14, 0.35, 1.25);
  const chainAmp = (kind === 'in' || kind === 'chain_out' ? 0.052 : 0.022) * strength;
  const poleAmp = (kind === 'band' || kind === 'cage' ? 0.032 : 0.020) * strength;
  activeBasketSways.set(basket, {
    t: 0,
    dur: 1.45,
    dirX,
    dirZ,
    chainAmp,
    poleAmp,
    chains,
  });
}

function resetBasketSways() {
  for (const [basket, sw] of activeBasketSways.entries()) {
    basket.rotation.x = 0;
    basket.rotation.z = 0;
    for (const ch of sw.chains) {
      if (ch.userData._restPos) ch.position.copy(ch.userData._restPos);
      if (ch.userData._restRot) ch.rotation.copy(ch.userData._restRot);
    }
  }
  activeBasketSways.clear();
}

function tickBasketSways(dt) {
  if (activeBasketSways.size === 0) return;
  for (const [basket, sw] of activeBasketSways.entries()) {
    sw.t += dt;
    if (sw.t >= sw.dur) {
      basket.rotation.x = 0;
      basket.rotation.z = 0;
      for (const ch of sw.chains) {
        if (ch.userData._restPos) ch.position.copy(ch.userData._restPos);
        if (ch.userData._restRot) ch.rotation.copy(ch.userData._restRot);
      }
      activeBasketSways.delete(basket);
      continue;
    }
    const poleEnv = Math.exp(-5.4 * sw.t);
    const poleWave = Math.sin(24.0 * sw.t);
    basket.rotation.x = sw.dirZ * sw.poleAmp * poleEnv * poleWave;
    basket.rotation.z = -sw.dirX * sw.poleAmp * poleEnv * poleWave;

    const chainEnv = Math.exp(-3.4 * sw.t);
    for (let i = 0; i < sw.chains.length; i++) {
      const ch = sw.chains[i];
      const rp = ch.userData._restPos;
      const rr = ch.userData._restRot;
      if (!rp || !rr) continue;
      const wave = Math.sin(19.5 * sw.t + i * 0.55);
      const radial = Math.cos(23.0 * sw.t + i * 0.85) * 0.35;
      const dx = (sw.dirX * wave + (rp.x > 0 ? 1 : -1) * radial) * sw.chainAmp * chainEnv;
      const dz = (sw.dirZ * wave + (rp.z > 0 ? 1 : -1) * radial) * sw.chainAmp * chainEnv;
      ch.position.set(rp.x + dx, rp.y + Math.abs(wave) * sw.chainAmp * 0.22 * chainEnv, rp.z + dz);
      ch.rotation.set(
        rr.x + dz * 2.8,
        rr.y,
        rr.z - dx * 2.8
      );
    }
  }
}

// Catch zones in metres for a regulation basket, scaled by BASKET_SCALE.
const BK = BASKET_SCALE;
const BASKET_ZONE = {
  core: 0.25 * BK,
  outer: 0.36 * BK,
  rimInner: 0.28 * BK,
  chainLow: 0.62 * BK,
  coreLow: 0.65 * BK,
  chainTop: 1.28 * BK,
  bandLow: 1.25 * BK,
  bandTop: 1.40 * BK,
  rimLow: 0.56 * BK,
  rimTop: 0.64 * BK,
  restY: 0.78 * BK,
  previewY: 0.88 * BK,
};

function checkBasketInteraction(p, speed) {
  const h = currentHole();
  const basketY = h.basketY || 0;
  const dx = p.x - h.basket[0];
  const dz = p.z - h.basket[2];
  const r = Math.hypot(dx, dz);
  const y = p.y - basketY;
  const Z = BASKET_ZONE;

  // 1. Center chains catch (high catch zone)
  if (r < Z.core && y > Z.coreLow && y < Z.chainTop) {
    return 'in';
  }

  // 2. Outer chains catch / chain out
  if (r <= Z.outer && y >= Z.chainLow && y <= Z.chainTop) {
    if (speed < 13.8) return 'in';
    return 'chain_out';
  }

  // 3. Top yellow band deflection
  if (r <= Z.outer && r >= Z.core && y >= Z.bandLow && y <= Z.bandTop) {
    return 'band';
  }

  // 4. Basket tray rim wire
  if (r <= Z.outer && r >= Z.rimInner && y >= Z.rimLow && y <= Z.rimTop) {
    return 'cage';
  }

  return null;
}

function inBasket(p, speed) {
  const act = checkBasketInteraction(p, speed);
  return act === 'in';
}

function chainOut(p, speed) {
  const act = checkBasketInteraction(p, speed);
  return act === 'chain_out';
}

function attachDiscToHand() {
  const hold = thrower.userData.hold;
  if (disc.parent !== hold) {
    if (disc.parent) disc.parent.remove(disc);
    else scene.remove(disc);
    hold.add(disc);
  }
  poseHeldDisc();
}

function releaseDiscToWorld() {
  const hold = thrower.userData.hold;
  // Leave from where the disc actually is. Snapping it to the wrist used to be
  // near enough to hide; with the disc held out at the fingers it would pop.
  disc.getWorldPosition(tmp.worldHold);
  disc.getWorldQuaternion(tmp.q);
  hold.remove(disc);
  scene.add(disc);
  disc.position.copy(tmp.worldHold);
  disc.quaternion.copy(tmp.q);
}

function mix3(a, b, t) {
  return [
    THREE.MathUtils.lerp(a[0], b[0], t),
    THREE.MathUtils.lerp(a[1], b[1], t),
    THREE.MathUtils.lerp(a[2], b[2], t),
  ];
}

// --- throw animation -------------------------------------------------------
// Both the timing curve and the pose blend are C1-continuous. The old
// piecewise version eased to zero velocity at every phase boundary, which read
// as a hitch mid-pull and a speed pop at release.

function hermite(p1, p2, m1, m2, h, s) {
  const s2 = s * s;
  const s3 = s2 * s;
  return (
    (2 * s3 - 3 * s2 + 1) * p1 +
    (s3 - 2 * s2 + s) * h * m1 +
    (-2 * s3 + 3 * s2) * p2 +
    (s3 - s2) * h * m2
  );
}

// Fritsch-Carlson slopes: smooth, and guaranteed never to back up mid-throw.
function monotoneSlopes(xs, ys) {
  const n = xs.length;
  const d = [];
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  const m = new Array(n).fill(0);
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) continue;
    const hL = xs[i] - xs[i - 1];
    const hR = xs[i + 1] - xs[i];
    const w1 = 2 * hR + hL;
    const w2 = hR + 2 * hL;
    m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
  }
  return m;
}

const THROW_T = [0, 0.36, 0.56, 1];
const THROW_V = [0, 0.3, 0.56, 1];
const THROW_M = monotoneSlopes(THROW_T, THROW_V);

function throwCurve(linear) {
  const x = THREE.MathUtils.clamp(linear, 0, 1);
  let i = 0;
  while (i < THROW_T.length - 2 && x > THROW_T[i + 1]) i++;
  const h = THROW_T[i + 1] - THROW_T[i];
  return hermite(THROW_V[i], THROW_V[i + 1], THROW_M[i], THROW_M[i + 1], h, (x - THROW_T[i]) / h);
}

// Keyframe times in curve space: address, reach, pull, release, follow.
const POSE_T = [0, 0.3, 0.5, 0.58, 1];
const POSE_PAD_T = [
  POSE_T[0] - (POSE_T[1] - POSE_T[0]),
  ...POSE_T,
  POSE_T[POSE_T.length - 1] + (POSE_T[POSE_T.length - 1] - POSE_T[POSE_T.length - 2]),
];

// Non-uniform Catmull-Rom: every key is passed through with a matched tangent,
// so the swing carries momentum across keys instead of stopping at each one.
function crValue(k0, k1, k2, k3, t0, t1, t2, t3, x) {
  const m1 = (k2 - k0) / (t2 - t0);
  const m2 = (k3 - k1) / (t3 - t1);
  const h = t2 - t1;
  return hermite(k1, k2, m1, m2, h, (x - t1) / h);
}

function samplePose(keys, p) {
  const x = THREE.MathUtils.clamp(p, 0, 1);
  let i = 0;
  while (i < POSE_T.length - 2 && x > POSE_T[i + 1]) i++;
  const a = i === 0 ? keys[0] : keys[i - 1];
  const b = keys[i];
  const c = keys[i + 1];
  const d = i + 2 < keys.length ? keys[i + 2] : keys[keys.length - 1];
  const t0 = POSE_PAD_T[i];
  const t1 = POSE_PAD_T[i + 1];
  const t2 = POSE_PAD_T[i + 2];
  const t3 = POSE_PAD_T[i + 3];
  const out = {};
  for (const name in keys[0]) {
    if (Array.isArray(b[name])) {
      const v = [0, 0, 0];
      for (let k = 0; k < 3; k++) {
        v[k] = crValue(a[name][k], b[name][k], c[name][k], d[name][k], t0, t1, t2, t3, x);
      }
      out[name] = v;
    } else {
      out[name] = crValue(a[name], b[name], c[name], d[name], t0, t1, t2, t3, x);
    }
  }
  return out;
}

function blendPoses(a, b, t) {
  const out = {};
  for (const name in a) {
    out[name] = Array.isArray(a[name]) ? mix3(a[name], b[name], t) : THREE.MathUtils.lerp(a[name], b[name], t);
  }
  return out;
}

function computePose(p) {
  const powerN = poseLive.power / 100;
  const hyzerR = THREE.MathUtils.degToRad(poseLive.hyzer);
  const dist = distToPin();

  // Circle-1 Putting Stance: squared shoulders facing basket, inline pendulum reach & pop
  if (dist <= 10.2) {
    const pAddr = {
      hips: [0.12, 0.04, 0.0],
      torso: [0.14, 0.02, 0.0],
      head: [-0.08, -0.02, 0],
      arm: [0.32, 0.14, 0.18],
      forearm: [-0.72, 0.08, hyzerR * 0.12],
      hold: [0.06, 0.04, hyzerR * 0.1],
      leftArm: [0.14, -0.08, 0.24],
      leftFore: [-0.62, -0.05, 0.05],
      leftThigh: [-0.26, 0.02, 0.04],
      rightThigh: [0.22, -0.02, -0.04],
      leftShin: 0.44,
      rightShin: 0.36,
      leftFoot: 0.04,
      rightFoot: 0.04,
    };
    const pReach = {
      hips: [0.22, 0.05, 0.0],
      torso: [0.24, 0.03, 0.0],
      head: [-0.14, -0.02, 0],
      arm: [-0.16, 0.06, 0.14],
      forearm: [-0.95, 0.04, hyzerR * 0.14],
      hold: [0.12, 0.02, hyzerR * 0.12],
      leftArm: [0.2, -0.1, 0.28],
      leftFore: [-0.55, -0.04, 0.04],
      leftThigh: [-0.34, 0.02, 0.04],
      rightThigh: [0.28, -0.02, -0.04],
      leftShin: 0.56,
      rightShin: 0.46,
      leftFoot: 0.06,
      rightFoot: 0.08,
    };
    const pPull = {
      hips: [0.14, 0.02, 0.0],
      torso: [0.14, 0.0, 0.0],
      head: [-0.1, 0.0, 0],
      arm: [0.46, 0.08, 0.16],
      forearm: [-0.52, 0.04, hyzerR * 0.1],
      hold: [0.02, 0.04, hyzerR * 0.08],
      leftArm: [0.12, -0.12, 0.32],
      leftFore: [-0.48, -0.04, 0.04],
      leftThigh: [-0.22, 0.02, 0.04],
      rightThigh: [0.12, -0.02, -0.04],
      leftShin: 0.36,
      rightShin: 0.26,
      leftFoot: 0.04,
      rightFoot: 0.02,
    };
    const pRel = {
      hips: [0.06, -0.02, 0.0],
      torso: [0.05, -0.02, 0.0],
      head: [-0.04, 0.02, 0],
      arm: [0.96, 0.06, 0.12],
      forearm: [-0.14, 0.02, hyzerR * 0.06],
      hold: [-0.08, 0.04, hyzerR * 0.06],
      leftArm: [0.06, -0.18, 0.36],
      leftFore: [-0.36, -0.04, 0.04],
      leftThigh: [-0.12, 0.02, 0.04],
      rightThigh: [-0.02, -0.02, -0.04],
      leftShin: 0.22,
      rightShin: 0.18,
      leftFoot: 0.02,
      rightFoot: -0.08,
    };
    const pFollow = {
      hips: [0.04, -0.04, 0.0],
      torso: [0.03, -0.03, 0.0],
      head: [-0.02, 0.02, 0],
      arm: [1.14, 0.04, 0.1],
      forearm: [-0.08, 0.02, 0],
      hold: [-0.06, 0.02, 0],
      leftArm: [0.04, -0.2, 0.34],
      leftFore: [-0.32, -0.04, 0.04],
      leftThigh: [-0.1, 0.02, 0.04],
      rightThigh: [-0.08, 0.0, -0.04],
      leftShin: 0.18,
      rightShin: 0.22,
      leftFoot: 0.02,
      rightFoot: -0.16,
    };
    return samplePose([pAddr, pReach, pPull, pRel, pFollow], p);
  }

  const full = THREE.MathUtils.smoothstep(dist, 9, 32);

  const address = {
    hips: [0.07, 0.26 + powerN * 0.06, 0.03],
    torso: [0.08, 0.22 + powerN * 0.05, 0.03],
    head: [-0.08, -0.2, 0],
    arm: [0.58, 0.52, 0.48],
    forearm: [-1.28, 0.3, hyzerR * 0.18],
    hold: [0.1, 0.08, hyzerR * 0.14],
    leftArm: [0.12, 0.1, 0.42],
    leftFore: [-0.92, 0.1, 0.08],
    leftThigh: [-0.24, 0.04, 0.06],
    rightThigh: [0.18 + powerN * 0.04, -0.05, -0.05],
    leftShin: 0.42,
    rightShin: 0.3,
    leftFoot: 0.04,
    rightFoot: 0.03,
  };
  const reach = {
    hips: [0.04, (0.48 + powerN * 0.18) * THREE.MathUtils.lerp(0.4, 1, full), 0.05],
    torso: [0.02, (0.5 + powerN * 0.16) * THREE.MathUtils.lerp(0.4, 1, full), 0.06],
    head: [-0.05, -0.36, 0],
    arm: [0.35, THREE.MathUtils.lerp(-0.35, -0.95, powerN) * THREE.MathUtils.lerp(0.4, 1, full), 0.62],
    forearm: [-0.85, 0.16, hyzerR * 0.28],
    hold: [0.16, -0.04, hyzerR * 0.16],
    leftArm: [0.08, 0.18, 0.5],
    leftFore: [-0.75, 0.08, 0.08],
    leftThigh: [-0.1, 0.02, 0.04],
    rightThigh: [0.32 + powerN * 0.08, -0.07, -0.08],
    leftShin: 0.24,
    rightShin: 0.44,
    leftFoot: 0.02,
    rightFoot: 0.1,
  };
  const pull = {
    hips: [0.1, 0.06, 0.01],
    torso: [0.12, 0.1, 0.02],
    head: [-0.08, -0.08, 0],
    arm: [0.28, 0.28, 0.58],
    forearm: [-1.05, 0.22, hyzerR * 0.2],
    hold: [0.06, 0.14, hyzerR * 0.12],
    leftArm: [0.06, 0.22, 0.55],
    leftFore: [-0.7, 0.06, 0.06],
    leftThigh: [-0.34, 0.02, 0.07],
    rightThigh: [0.08, -0.02, -0.03],
    leftShin: 0.46,
    rightShin: 0.2,
    leftFoot: 0.05,
    rightFoot: 0.04,
  };
  const release = {
    hips: [0.08, -0.14, -0.02],
    torso: [0.06, -0.06, 0],
    head: [-0.05, 0.04, 0],
    arm: [0.08, 0.62, 0.72],
    forearm: [-0.42, 0.18, hyzerR * 0.12],
    hold: [-0.1, 0.22, hyzerR * 0.1],
    leftArm: [0.04, 0.28, 0.62],
    leftFore: [-0.55, 0.04, 0.05],
    leftThigh: [-0.28, 0, 0.06],
    rightThigh: [-0.04, 0.02, -0.02],
    leftShin: 0.36,
    rightShin: 0.16,
    leftFoot: 0.04,
    rightFoot: -0.08,
  };
  const follow = {
    hips: [0.12, -0.34, -0.03],
    torso: [0.03, -0.26, -0.03],
    head: [-0.03, 0.1, 0],
    arm: [-0.08, 1.12, 0.62],
    forearm: [-0.22, 0.26, -0.08],
    hold: [-0.06, 0.14, -0.06],
    leftArm: [0.02, 0.24, 0.55],
    leftFore: [-0.45, 0.02, 0.04],
    leftThigh: [-0.24, 0, 0.05],
    rightThigh: [-0.14, 0.1, -0.02],
    leftShin: 0.3,
    rightShin: 0.26,
    leftFoot: 0.02,
    rightFoot: -0.32,
  };

  return samplePose([address, reach, pull, release, follow], p);
}

function applyPose(pose, idle, time, skipSkin = false) {
  const u = thrower.userData;
  const breath = idle * Math.sin(time * 1.55) * 0.01;
  const sway = idle * Math.sin(time * 0.7) * 0.012;

  const isFh = throwState.hand === 'rhfh' && distToPin() > 10.2;
  const yDir = isFh ? -1 : 1;
  u.hips.rotation.set(pose.hips[0] + breath * 0.4, pose.hips[1] * yDir + sway, pose.hips[2] * yDir);
  u.torso.rotation.set(pose.torso[0] + breath * 1.4, pose.torso[1] * yDir, pose.torso[2] * yDir);
  u.torso.position.y = 0.125 + breath * 1.6;
  u.head.rotation.set(pose.head[0] + breath * 0.5, pose.head[1] * yDir - sway * 0.6, pose.head[2]);
  if (isFh) {
    u.arm.rotation.set(pose.arm[0] * 0.68, -pose.arm[1] * 0.72 + 0.34, pose.arm[2] * 0.85);
    u.forearm.rotation.set(pose.forearm[0] * 0.62, -pose.forearm[1], -pose.forearm[2]);
    u.hold.rotation.set(pose.hold[0] * 0.8, -pose.hold[1], -pose.hold[2]);
  } else {
    u.arm.rotation.set(pose.arm[0], pose.arm[1], pose.arm[2]);
    u.forearm.rotation.set(pose.forearm[0], pose.forearm[1], pose.forearm[2]);
    u.hold.rotation.set(pose.hold[0], pose.hold[1], pose.hold[2]);
  }
  u.leftArm.rotation.set(pose.leftArm[0], pose.leftArm[1], pose.leftArm[2]);
  u.leftFore.rotation.set(pose.leftFore[0], pose.leftFore[1], pose.leftFore[2]);
  u.leftThigh.rotation.set(pose.leftThigh[0], pose.leftThigh[1], pose.leftThigh[2]);
  u.rightThigh.rotation.set(pose.rightThigh[0], pose.rightThigh[1], pose.rightThigh[2]);
  u.leftShin.rotation.set(pose.leftShin, 0, 0);
  u.rightShin.rotation.set(pose.rightShin, 0, 0);
  if (!skipSkin) {
    if (u.leftLegSkin) bendLimb(u.leftLegSkin.geometry, LIMBS.leg, u.leftShin.position, u.leftShin.quaternion);
    if (u.rightLegSkin) bendLimb(u.rightLegSkin.geometry, LIMBS.leg, u.rightShin.position, u.rightShin.quaternion);
    if (u.leftArmSkin) bendLimb(u.leftArmSkin.geometry, LIMBS.arm, u.leftFore.position, u.leftFore.quaternion);
    if (u.rightArmSkin) bendLimb(u.rightArmSkin.geometry, LIMBS.arm, u.forearm.position, u.forearm.quaternion);
  }
  if (u.leftFoot) u.leftFoot.rotation.set(pose.leftFoot, 0, 0);
  if (u.rightFoot) u.rightFoot.rotation.set(pose.rightFoot, 0, 0);

  if (disc.parent !== scene) attachDiscToHand();
}

let lastPose = null;
let idlePoseKey = '';
let idlePoseCached = null;
let idlePoseIsFh = false;

function invalidateIdlePose() {
  idlePoseKey = '';
}

// Fast zero-alloc idle breathing update when the address pose inputs haven't changed
function poseThrowerIdle(time) {
  const isPutting = distToPin() <= 10.2 ? 1 : 0;
  const isFh = throwState.hand === 'rhfh' && !isPutting;
  const key = `${isPutting}|${isFh ? 1 : 0}|${Math.round(poseLive.hyzer * 20)}|${Math.round(poseLive.power * 20)}`;
  if (key !== idlePoseKey || !idlePoseCached || lastPose !== idlePoseCached) {
    idlePoseKey = key;
    idlePoseIsFh = isFh;
    idlePoseCached = computePose(0);
    lastPose = idlePoseCached;
    applyPose(idlePoseCached, 1, time, false);
    return;
  }
  const u = thrower.userData;
  const pose = idlePoseCached;
  const breath = Math.sin(time * 1.55) * 0.01;
  const sway = Math.sin(time * 0.7) * 0.012;
  const yDir = idlePoseIsFh ? -1 : 1;
  u.hips.rotation.set(pose.hips[0] + breath * 0.4, pose.hips[1] * yDir + sway, pose.hips[2] * yDir);
  u.torso.rotation.set(pose.torso[0] + breath * 1.4, pose.torso[1] * yDir, pose.torso[2] * yDir);
  u.torso.position.y = 0.125 + breath * 1.6;
  u.head.rotation.set(pose.head[0] + breath * 0.5, pose.head[1] * yDir - sway * 0.6, pose.head[2]);
}

// After the follow-through the thrower used to freeze mid-swing until the disc
// landed and then snap back to address. Ease out of the pose instead, while
// the disc is still in the air.
const recover = { active: false, t: 0, dur: 0.62, from: null };

function beginRecover() {
  if (!lastPose) return;
  recover.active = true;
  recover.t = 0;
  recover.from = lastPose;
  invalidateIdlePose();
}

function cancelRecover() {
  recover.active = false;
  recover.from = null;
}

function tickRecover(dt, time) {
  if (!recover.active) return false;
  recover.t += dt;
  const k = THREE.MathUtils.smootherstep(recover.t / recover.dur, 0, 1);
  const pose = blendPoses(recover.from, computePose(0), k);
  lastPose = pose;
  applyPose(pose, k, time);
  if (recover.t >= recover.dur) {
    cancelRecover();
    invalidateIdlePose();
  }
  return true;
}

function poseThrower(phase = 0, time = 0) {
  if (phase === 0) {
    invalidateIdlePose();
    poseThrowerIdle(time);
    return;
  }
  invalidateIdlePose();
  const pose = computePose(throwCurve(phase));
  lastPose = pose;
  // Breathing fades out as the windup starts instead of cutting off.
  applyPose(pose, 1 - THREE.MathUtils.smoothstep(THREE.MathUtils.clamp(phase, 0, 1), 0, 0.12), time);
}

// The address pose and release pose put the disc in noticeably different
// places. Preview from the release pose, then restore the visible idle pose,
// so the guide and the real throw share one origin without displaying the
// thrower halfway through the swing.
function predictedReleaseOrigin(out) {
  const restorePose = lastPose || computePose(0);
  const releasePose = computePose(RELEASE_P);
  // Skip limb skin BufferGeometry rebuilds during temporary bone-world-position probe
  applyPose(releasePose, 0, 0, true);
  thrower.updateMatrixWorld(true);
  disc.getWorldPosition(out);
  applyPose(restorePose, 1, performance.now() * 0.001, true);
  thrower.updateMatrixWorld(true);
  return out;
}

function updateMiniMarker() {
  if (state.mode === 'play' && state.strokes > 0) {
    const yaw = facingYaw();
    miniMarker.position.set(
      throwState.lie.x + Math.sin(yaw) * 0.22,
      0.012,
      throwState.lie.z + Math.cos(yaw) * 0.22
    );
    miniMarker.visible = true;
  } else {
    miniMarker.visible = false;
  }
}

// Seconds of gentler camera follow after the thrower moves to a new lie, so
// the view glides round behind them instead of snapping.
let camEaseT = 0;
const CAM_EASE_SECONDS = 1.1;

function placeThrowerAtLie() {
  camEaseT = CAM_EASE_SECONDS;
  cancelRecover();
  cancelLanding();
  thrower.position.copy(throwState.lie);
  thrower.position.y = 0;
  thrower.rotation.y = facingYaw();
  poseThrower(0);
  attachDiscToHand();
  updateMiniMarker();
}

const WIND_SCALE = { calm: 0.25, standard: 1.0, pro: 1.65 };

function rollWind() {
  if (activeCourse().indoor) {
    // Indoors the air is still, whatever the wind setting.
    state.wind.set(0, 0, 0);
    state.windLabel = 'Indoors · calm';
    if (typeof music !== 'undefined' && music) music.setWindIntensity?.(0);
    return;
  }
  const scale = WIND_SCALE[state.windMode] ?? 1.0;
  // Under cover (the garage deck), only a fraction of the wind gets in.
  const shelter = currentHole().sheltered ?? 1;
  const speed = (0.4 + Math.random() * 2.4) * scale * shelter;
  const ang = Math.random() * Math.PI * 2;
  state.wind.set(Math.sin(ang) * speed, 0, Math.cos(ang) * speed);
  const mph = Math.round(speed * 2.23694);
  const deg = ((THREE.MathUtils.radToDeg(ang) % 360) + 360) % 360;
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const dir = dirs[Math.round(deg / 45) % 8];
  if (shelter < 1) state.windLabel = mph < 1 ? 'Covered · calm' : `${mph} mph ${dir} · covered`;
  else state.windLabel = `${mph} mph ${dir}`;
  if (typeof music !== 'undefined' && music) {
    music.setWindIntensity?.(mph);
  }
}

function showToast(text, kind = 'good', ms = 1600, sub = '') {
  toastEl.textContent = text;
  if (sub) {
    const subEl = document.createElement('span');
    subEl.className = 'toast-sub';
    subEl.textContent = sub;
    toastEl.appendChild(subEl);
  }
  toastEl.className = kind;
  toastEl.classList.remove('hidden');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toastEl.classList.add('hidden'), ms);
}

const LIE_LABELS = {
  tile: 'Mall Floor',
  concrete: 'Concrete',
  lawn: 'Lawn',
  rough: 'Rough',
  water: 'Water Drop',
};

function syncReadouts() {
  const displayAngle = Math.round(throwState.angle * 10) / 10;
  const signed = displayAngle === 0
    ? '0°'
    : displayAngle > 0
      ? `${displayAngle.toFixed(1)}° R`
      : `${Math.abs(displayAngle).toFixed(1)}° L`;
  if (angleReadout) angleReadout.textContent = signed;
  if (loftReadout) loftReadout.textContent = `${throwState.loft}°`;
  if (hyzerReadout) {
    if (throwState.hyzer === 0) hyzerReadout.textContent = 'Flat';
    else if (throwState.hyzer < 0) hyzerReadout.textContent = `${Math.abs(throwState.hyzer)}° hyzer`;
    else hyzerReadout.textContent = `${throwState.hyzer}° anny`;
  }
  if (powerReadout) powerReadout.textContent = String(throwState.power);

  if (discTiltWing) {
    const tiltSign = throwState.hand === 'rhfh' ? 1 : -1;
    discTiltWing.style.transform = `rotate(${(tiltSign * throwState.hyzer).toFixed(1)}deg)`;
  }
}

let _lastSliderBgKey = '';
const distKickerEl = distReadoutEl?.previousElementSibling ?? null;
let _toGoKey = '';
let _toGoFt = 0;

// Short of a dogleg corner the top chip gives what's left to play by the
// corner (as the hole's length is measured), not the line through the wall.
function hudDistance(h, dist) {
  const key = `${h.name}|${throwState.lie.x.toFixed(2)}|${throwState.lie.z.toFixed(2)}`;
  if (key !== _toGoKey) {
    _toGoKey = key;
    _toGoFt = feet(remainingFrom(throwState.lie.x, throwState.lie.z));
  }
  const pinFt = feet(dist);
  return _toGoFt > pinFt + 10 ? { label: 'To go', ft: _toGoFt } : { label: 'To pin', ft: pinFt };
}

function updateHud() {
  const h = currentHole();
  const dist = distToPin();

  if (holeKickerEl) holeKickerEl.textContent = `Hole ${h.num}`;
  if (holeNameEl) holeNameEl.textContent = h.name;
  if (holeMetaEl) holeMetaEl.textContent = `Par ${h.par} · ${feet(holeLength(h))} ft`;
  if (strokeReadoutEl) strokeReadoutEl.textContent = String(throwState.flying ? state.strokes : state.strokes + 1);
  if (distReadoutEl) {
    const hd = hudDistance(h, dist);
    distReadoutEl.textContent = `${hd.ft} ft`;
    if (distKickerEl && distKickerEl.textContent !== hd.label) distKickerEl.textContent = hd.label;
  }
  // Through the holes finished, as the scorecard counts it. Adding the throws
  // on the hole in play to the par of the holes before it read +1 after a
  // drive on the first tee, and counted a hole twice at the moment it was holed.
  let used = 0;
  let parSoFar = 0;
  activeHoles().forEach((hh, i) => {
    const s = state.scores[i];
    if (s != null) {
      used += s;
      parSoFar += hh.par;
    }
  });
  if (totalReadoutEl) totalReadoutEl.textContent = relScore(used, parSoFar);
  if (windReadoutEl) windReadoutEl.textContent = state.windLabel;

  if (lieReadout) {
    if (state.strokes === 0) {
      lieReadout.textContent = 'Tee Pad';
    } else {
      const surf = getSurfaceType(throwState.lie.x, throwState.lie.z);
      lieReadout.textContent = LIE_LABELS[surf] || 'Concrete';
    }
  }

  if (windArrow || windDirLabel) {
    const wSpeed = Math.hypot(state.wind.x, state.wind.z);
    if (wSpeed < 0.2) {
      if (windArrow) {
        windArrow.style.opacity = '0.28';
        windArrow.style.transform = 'rotate(0deg)';
      }
      if (windDirLabel) windDirLabel.textContent = 'Calm';
    } else {
      const yaw = shotYaw(throwState.lie);
      const wFwd = state.wind.x * Math.sin(yaw) + state.wind.z * Math.cos(yaw);
      const wRight = -state.wind.x * Math.cos(yaw) + state.wind.z * Math.sin(yaw);
      const deg = THREE.MathUtils.radToDeg(Math.atan2(wRight, wFwd));
      if (windArrow) {
        windArrow.style.opacity = '1';
        windArrow.style.transform = `rotate(${deg.toFixed(1)}deg)`;
      }
      if (windDirLabel) {
        const absD = Math.abs(deg);
        let word = 'Tailwind';
        if (absD <= 22.5) word = 'Tailwind';
        else if (absD >= 157.5) word = 'Headwind';
        else if (deg > 22.5 && deg < 67.5) word = 'Tail L→R';
        else if (deg >= 67.5 && deg <= 112.5) word = 'Cross L→R';
        else if (deg > 112.5 && deg < 157.5) word = 'Head L→R';
        else if (deg < -22.5 && deg > -67.5) word = 'Tail R→L';
        else if (deg <= -67.5 && deg >= -112.5) word = 'Cross R→L';
        else word = 'Head R→L';
        windDirLabel.textContent = word;
      }
    }
  }

  syncReadouts();

  if (angleHint) {
    angleHint.textContent = throwState.angle === 0
      ? 'Straight at the basket'
      : throwState.angle > 0
        ? 'Aimed right of the line'
        : 'Aimed left of the line';
  }
  if (loftHint) {
    loftHint.textContent = throwState.loft < 4
      ? 'Negative — skip / roller line'
      : throwState.loft < 12
        ? 'Low — penetrating, more skip'
        : throwState.loft > 38
          ? 'Sky high — stall and dump'
          : throwState.loft > 24
            ? 'High — hangs, then dumps'
            : 'Medium loft — best carry';
  }
  if (hyzerHint) {
    if (throwState.hand === 'rhfh') {
      hyzerHint.textContent = throwState.hyzer < -8
        ? 'Forehand hyzer — fades right, controlled finish'
        : throwState.hyzer > 8
          ? 'Forehand anhyzer — turns left, flex line'
          : 'Flat forehand — hard throws S-curve (left then right)';
    } else {
      hyzerHint.textContent = throwState.hyzer < -8
        ? 'Hyzer — fades left, safer, shorter'
        : throwState.hyzer > 8
          ? 'Anhyzer — turns right, can flip'
          : 'Flat — hard throws S-curve (right then left)';
    }
  }

  const kind = shotType(dist);
  if (shotKind) shotKind.textContent = kind;
  if (throwBtn) throwBtn.textContent = dist <= 3.2 ? 'Tap In' : 'Hold to throw';
  const est = estimateCarry();
  if (powerHint) powerHint.textContent = `est. ${feet(est)} ft`;
  if (isSimpleControls()) syncSimpleUi(feet(est));
  syncReleaseMeter();

  if (!isSimpleControls()) {
    const bgKey = `${throwState.power}|${throwState.angle}|${throwState.loft}|${throwState.hyzer}`;
    if (bgKey !== _lastSliderBgKey) {
      _lastSliderBgKey = bgKey;
      const powerFill = ((throwState.power - 8) / (MAX_POWER - 8)) * 100;
      const fill = (pct) => `linear-gradient(90deg, var(--fill) ${pct}%, var(--track) ${pct}%)`;
      const mark = (pct) => `linear-gradient(90deg, var(--track) ${pct}%, var(--fill) ${pct}%, var(--fill) ${pct + 2}%, var(--track) ${pct + 2}%)`;
      powerInput.style.background = fill(powerFill);
      angleInput.style.background = mark(((throwState.angle + 75) / 150) * 100);
      loftInput.style.background = fill(((throwState.loft + 8) / 66) * 100);
      hyzerInput.style.background = mark(((throwState.hyzer + 40) / 80) * 100);
    }
  }
}

let carryKey = '';
let carryCache = 0;

function estimateCarry() {
  // Same inputs as the preview line, so reuse the last answer while nothing moved.
  const key = previewInputsKey();
  if (key === carryKey) return carryCache;
  carryKey = key;
  carryCache = simulateCarry();
  return carryCache;
}

const _carryOrigin = new THREE.Vector3();

function simulateCarry() {
  // Same release point, fixed steps and basket handling as the guide line,
  // so the distance readout always matches where the line ends.
  predictedReleaseOrigin(_carryOrigin);
  if (!Number.isFinite(_carryOrigin.x) || _carryOrigin.y < 0.4) {
    _carryOrigin.set(thrower.position.x, 1.2, thrower.position.z);
  }
  const f = makeFlight(_carryOrigin);
  const wind = guideWind();
  const h = currentHole();
  const steps = Math.ceil(MAX_FLIGHT_SECONDS / FLIGHT_DT);
  for (let i = 0; i < steps; i++) {
    const prevZ = f.pos.z;
    const s = stepThrow(f, FLIGHT_DT, wind);
    if (guideMandoMiss(prevZ, f.pos)) break;
    const contact = basketContact(f, f.pos, Math.hypot(f.vel.x, f.vel.y, f.vel.z));
    if (contact === 'in') return Math.hypot(h.basket[0] - thrower.position.x, h.basket[2] - thrower.position.z);
    if (contact) basketBounce(f.vel, contact);
    if (guideFlightEnds(f.pos, f)) break;
    guideTreeContact(f);
    if (s === 'stop') break;
  }
  return Math.hypot(f.pos.x - thrower.position.x, f.pos.z - thrower.position.z);
}

let previewKey = '';
const _previewOrigin = new THREE.Vector3();
const _previewLast = new THREE.Vector3();

function previewInputsKey() {
  const r = (v) => Math.round(v * 40) / 40;
  const w = guideWind();
  return [
    state.courseId, state.holeIndex, state.windMode,
    r(throwState.lie.x), r(throwState.lie.z),
    throwState.angle, throwState.loft, throwState.hyzer, throwState.power,
    throwState.discId, throwState.hand,
    r(w.x), r(w.z),
    r(thrower.position.x), r(thrower.position.z), r(thrower.rotation.y),
  ].join('|');
}

function updatePreview() {
  if (state.mode !== 'play' || holeTour.active || throwState.flying || throwState.releasing) {
    previewLine.visible = false;
    aimLine.visible = false;
    landMark.visible = false;
    previewKey = '';
    return;
  }
  // The guide is a full flight simulation; only rerun it when an input moved.
  const key = previewInputsKey();
  if (key === previewKey && previewLine.visible) return;
  previewKey = key;

  predictedReleaseOrigin(_previewOrigin);
  if (!Number.isFinite(_previewOrigin.x) || _previewOrigin.y < 0.4) {
    _previewOrigin.set(thrower.position.x, 1.2, thrower.position.z);
  }
  const f = makeFlight(_previewOrigin);
  previewPts[0] = _previewOrigin.x;
  previewPts[1] = _previewOrigin.y;
  previewPts[2] = _previewOrigin.z;
  let count = 1;
  _previewLast.copy(_previewOrigin);
  let previewBasketHit = null;
  let treeStop = false;
  let out = null;
  const h = currentHole();
  const wind = guideWind();
  const stillAir = wind === STILL_AIR && Math.hypot(state.wind.x, state.wind.z) > 0.2;
  for (let i = 1; i < PREVIEW_STEPS; i++) {
    // Walk the same fixed steps as the live flight, checking the basket on
    // each one (a whole preview segment is 0.5-1 m, enough to pass straight
    // through the chains), and only record a point per segment.
    let s = 'fly';
    let bHit = null;
    for (let k = 0; k < PREVIEW_SUBSTEPS; k++) {
      const prevZ = f.pos.z;
      s = stepThrow(f, FLIGHT_DT, wind);
      if (guideMandoMiss(prevZ, f.pos)) {
        out = 'Missed mando';
        s = 'stop';
        break;
      }
      const stepSpeed = Math.hypot(f.vel.x, f.vel.y, f.vel.z);
      const contact = basketContact(f, f.pos, stepSpeed);
      if (contact === 'in') {
        bHit = 'in';
        break;
      }
      if (contact) {
        bHit = contact;
        basketBounce(f.vel, contact);
      }
      if (guideFlightEnds(f.pos, f)) {
        out = guideOutLabel(f.pos, f);
        s = 'stop';
        break;
      }
      if (guideTreeContact(f)) treeStop = true;
      if (s === 'stop') break;
    }
    if (bHit === 'in') {
      previewBasketHit = 'in';
      const by = (h.basketY || 0) + BASKET_ZONE.previewY;
      previewPts[i * 3] = h.basket[0];
      previewPts[i * 3 + 1] = by;
      previewPts[i * 3 + 2] = h.basket[2];
      count = i + 1;
      _previewLast.set(h.basket[0], 0.04, h.basket[2]);
      break;
    }
    if ((bHit === 'band' || bHit === 'cage') && !previewBasketHit) {
      previewBasketHit = bHit;
    }
    previewPts[i * 3] = f.pos.x;
    previewPts[i * 3 + 1] = Math.max(0.04, f.pos.y);
    previewPts[i * 3 + 2] = f.pos.z;
    count = i + 1;
    _previewLast.copy(f.pos);
    if (s === 'stop') break;
  }
  previewCount = count;
  landMarkTreeStop = treeStop;
  // Share landing carry with estimateCarry() so updateHud() skips a duplicate 480-step flight sim
  carryKey = key;
  carryCache = Math.hypot(_previewLast.x - thrower.position.x, _previewLast.z - thrower.position.z);

  for (let i = 0; i < count; i++) {
    previewProgress[i] = count > 1 ? i / (count - 1) : 0;
  }
  previewGeo.attributes.position.needsUpdate = true;
  previewGeo.attributes.aProgress.needsUpdate = true;
  previewGeo.setDrawRange(0, count);
  previewGeo.computeBoundingSphere();
  // On whatever it comes down on: a bench, a kiosk, a car, a roof.
  let markY = 0;
  if (previewBasketHit !== 'in') {
    if (f.roofOut) markY = Math.max(0, _previewLast.y - GROUND);
    else if (f.floor > GROUND && _previewLast.y < f.floor + 0.05) markY = f.floor - GROUND;
  }
  landMark.position.set(_previewLast.x, markY + 0.04, _previewLast.z);
  landMark.visible = true;
  landMarkOut = previewBasketHit === 'in' ? null : out;
  landMarkInWater = isInWater(_previewLast.x, _previewLast.z);
  syncLandMarkColor();

  if (pinDeltaReadout) {
    const pinDistFt = feet(Math.hypot(_previewLast.x - h.basket[0], _previewLast.z - h.basket[2]));
    // Short of a dogleg corner the pin is round the wall: give what's left to
    // play by the corner, as the hole's length is measured, not the line
    // through the wall.
    const farFt = pinDistFt > 66 ? feet(remainingFrom(_previewLast.x, _previewLast.z)) : pinDistFt;
    const farText = farFt > pinDistFt + 10 ? `${farFt} ft to go` : `${pinDistFt} ft from pin`;
    if (stillAir) {
      // Pro Wind: no spoilers. Give distance only and remind that this is calm air.
      pinDeltaReadout.textContent = `Still air · ${farFt > pinDistFt + 10 ? farText : `${pinDistFt} ft`}`;
      pinDeltaReadout.className = 'pin-delta far';
    } else if (landMarkOut) {
      pinDeltaReadout.textContent = `+1 · ${landMarkOut}`;
      pinDeltaReadout.className = 'pin-delta out';
    } else if (previewBasketHit === 'in') {
      pinDeltaReadout.textContent = 'Chains! · In the basket';
      pinDeltaReadout.className = 'pin-delta chains';
    } else if (previewBasketHit === 'band' || previewBasketHit === 'cage') {
      pinDeltaReadout.textContent = `Metal · ${pinDistFt} ft`;
      pinDeltaReadout.className = 'pin-delta c1';
    } else if (pinDistFt <= 10) {
      pinDeltaReadout.textContent = `Parked · ${pinDistFt} ft`;
      pinDeltaReadout.className = 'pin-delta parked';
    } else if (pinDistFt <= 33) {
      pinDeltaReadout.textContent = `Circle 1 · ${pinDistFt} ft`;
      pinDeltaReadout.className = 'pin-delta c1';
    } else if (pinDistFt <= 66) {
      pinDeltaReadout.textContent = `Circle 2 · ${pinDistFt} ft`;
      pinDeltaReadout.className = 'pin-delta c2';
    } else {
      pinDeltaReadout.textContent = farText;
      pinDeltaReadout.className = 'pin-delta far';
    }
  }

  const yaw = shotYaw(_previewOrigin);
  const len = 8 + (throwState.power / 100) * 22;
  aimPts[0] = _previewOrigin.x;
  aimPts[1] = 0.06;
  aimPts[2] = _previewOrigin.z;
  aimPts[3] = _previewOrigin.x + Math.sin(yaw) * len;
  aimPts[4] = 0.06;
  aimPts[5] = _previewOrigin.z + Math.cos(yaw) * len;
  aimGeo.attributes.position.needsUpdate = true;
  aimLine.computeLineDistances();
  aimLine.frustumCulled = false;
  aimLine.visible = true;
  previewLine.visible = true;
}

// Offscreen cached static course background for the HUD minimap
let miniBgCanvas = null;
let miniBgKey = '';
let miniBgXform = null;
let miniLastDrawKey = '';

function drawMinimap(force = false) {
  if (!minimap || !miniCtx) return;
  const w = minimap.width;
  const h = minimap.height;
  const bgKey = `${state.courseId}|${state.holeIndex}|${w}|${h}`;

  if (bgKey !== miniBgKey || !miniBgCanvas) {
    miniBgKey = bgKey;
    miniLastDrawKey = '';
    if (!miniBgCanvas) miniBgCanvas = document.createElement('canvas');
    if (miniBgCanvas.width !== w || miniBgCanvas.height !== h) {
      miniBgCanvas.width = w;
      miniBgCanvas.height = h;
    }
    const bgCtx = miniBgCanvas.getContext('2d');
    const pad = 10;
    const holes = activeHoles();
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (let i = 0; i < holes.length; i++) {
      const hl = holes[i];
      const pts = hl.corner ? [hl.tee, hl.corner, hl.basket] : [hl.tee, hl.basket];
      for (let j = 0; j < pts.length; j++) {
        const px = pts[j][0];
        const pz = pts[j][2];
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        if (pz < minZ) minZ = pz;
        if (pz > maxZ) maxZ = pz;
      }
    }
    minX -= 14;
    maxX += 14;
    minZ -= 14;
    maxZ += 14;
    // East is to the left in the 3D view (north is +z), so the map runs x
    // right-to-left; then the map turns the same way the player does.
    const sx = (w - pad * 2) / (maxX - minX);
    const sz = (h - pad * 2) / (maxZ - minZ);
    const mapX = (x) => w - (pad + (x - minX) * sx);
    const mapZ = (z) => h - (pad + (z - minZ) * sz);
    miniBgXform = { mapX, mapZ };

    const pal = MAP_PALETTES[state.courseId] || MAP_PALETTES.riverfront;
    bgCtx.clearRect(0, 0, w, h);
    bgCtx.fillStyle = pal.ground;
    bgCtx.fillRect(0, 0, w, h);
    drawUrbanFeatures(bgCtx, mapX, mapZ, sx, sz, state.courseId, pal, false);

    const curH = currentHole();
    for (const hole of holes) {
      const current = hole === curH;
      bgCtx.save();
      bgCtx.strokeStyle = current ? '#e8b400' : 'rgba(232,180,0,0.45)';
      bgCtx.lineWidth = current ? 2 : 1;
      bgCtx.setLineDash(current ? [] : [3, 3]);
      bgCtx.beginPath();
      bgCtx.moveTo(mapX(hole.tee[0]), mapZ(hole.tee[2]));
      if (hole.corner) bgCtx.lineTo(mapX(hole.corner[0]), mapZ(hole.corner[2]));
      bgCtx.lineTo(mapX(hole.basket[0]), mapZ(hole.basket[2]));
      bgCtx.stroke();
      bgCtx.restore();

      const dots = [
        [hole.tee[0], hole.tee[2], current ? 3.6 : 2.6],
        [hole.basket[0], hole.basket[2], current ? 3.8 : 2.8],
      ];
      for (const [dx, dz, r] of dots) {
        bgCtx.fillStyle = '#e8b400';
        bgCtx.beginPath();
        bgCtx.arc(mapX(dx), mapZ(dz), r, 0, Math.PI * 2);
        bgCtx.fill();
        bgCtx.fillStyle = '#1a1608';
        bgCtx.beginPath();
        bgCtx.arc(mapX(dx), mapZ(dz), r * 0.35, 0, Math.PI * 2);
        bgCtx.fill();
      }

      bgCtx.fillStyle = current ? '#e8b400' : 'rgba(232,180,0,0.7)';
      bgCtx.font = 'bold 9px Outfit, sans-serif';
      bgCtx.fillText(String(hole.num), mapX(hole.tee[0]) + 4, mapZ(hole.tee[2]) - 5);
    }
  }

  const tx = Math.round(thrower.position.x * 4);
  const tz = Math.round(thrower.position.z * 4);
  const dx = throwState.flying ? Math.round(disc.position.x * 4) : 0;
  const dz = throwState.flying ? Math.round(disc.position.z * 4) : 0;
  const drawKey = `${bgKey}|${tx}|${tz}|${throwState.flying ? 1 : 0}|${dx}|${dz}`;
  if (!force && drawKey === miniLastDrawKey) return;
  miniLastDrawKey = drawKey;

  const { mapX, mapZ } = miniBgXform;
  miniCtx.drawImage(miniBgCanvas, 0, 0);

  miniCtx.fillStyle = '#ff6a12';
  miniCtx.beginPath();
  miniCtx.arc(mapX(thrower.position.x), mapZ(thrower.position.z), 3.2, 0, Math.PI * 2);
  miniCtx.fill();

  if (throwState.flying) {
    miniCtx.fillStyle = '#fff4d0';
    miniCtx.beginPath();
    miniCtx.arc(mapX(disc.position.x), mapZ(disc.position.z), 2.4, 0, Math.PI * 2);
    miniCtx.fill();
  }
}

const MAP_PALETTES = {
  riverfront: {
    bgInner: '#1d2328', bgOuter: '#0f1316', contour: 'rgba(150, 190, 220, 0.06)',
    fairway: 'rgba(214, 196, 150, 0.2)', fairwayActive: 'rgba(242, 214, 140, 0.42)',
    green: 'rgba(236, 200, 110, 0.3)', water: '#24566e', shore: 'rgba(170, 186, 196, 0.28)',
    ground: '#262a2e', lawn: 'rgba(84, 140, 72, 0.5)', building: 'rgba(118, 122, 130, 0.82)',
    buildingEdge: 'rgba(225, 230, 236, 0.28)', overhead: 'rgba(170, 176, 186, 0.2)',
    ob: 'rgba(214, 64, 52, 0.22)', obEdge: 'rgba(236, 96, 80, 0.55)', post: 'rgba(230, 226, 214, 0.55)',
  },
  mall: {
    bgInner: '#2a2320', bgOuter: '#151110', contour: 'rgba(240, 200, 160, 0.05)',
    fairway: 'rgba(236, 214, 170, 0.2)', fairwayActive: 'rgba(250, 222, 150, 0.42)',
    green: 'rgba(240, 204, 120, 0.3)', water: '#2a7a86', shore: 'rgba(232, 222, 204, 0.4)',
    ground: '#3a332e', lawn: 'rgba(96, 150, 84, 0.5)', building: 'rgba(96, 84, 78, 0.92)',
    buildingEdge: 'rgba(246, 226, 200, 0.3)', overhead: 'rgba(220, 200, 176, 0.14)',
    ob: 'rgba(214, 64, 52, 0.22)', obEdge: 'rgba(236, 96, 80, 0.55)', post: 'rgba(246, 236, 220, 0.5)',
  },
  park: {
    bgInner: '#24222a', bgOuter: '#121116', contour: 'rgba(220, 180, 200, 0.05)',
    fairway: 'rgba(226, 200, 160, 0.2)', fairwayActive: 'rgba(246, 210, 150, 0.42)',
    green: 'rgba(240, 196, 120, 0.3)', water: '#3a5a4a', shore: 'rgba(150, 130, 100, 0.4)',
    ground: '#2e2c2e', lawn: 'rgba(110, 130, 70, 0.5)', building: 'rgba(130, 104, 90, 0.88)',
    buildingEdge: 'rgba(240, 214, 190, 0.28)', overhead: 'rgba(214, 200, 180, 0.22)',
    ob: 'rgba(214, 64, 52, 0.22)', obEdge: 'rgba(236, 96, 80, 0.55)', post: 'rgba(236, 226, 210, 0.5)',
  },
};

// Draws a course's buildings, walls, water, lawns and out-of-bounds ground
// onto a map canvas. Shared by the minimap and the course map.
function solidCorners(sd) {
  const c = Math.cos(sd.yaw || 0);
  const sn = Math.sin(sd.yaw || 0);
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => {
    const lx = u * sd.hw;
    const lz = v * sd.hd;
    return [sd.x + lx * c + lz * sn, sd.z - lx * sn + lz * c];
  });
}

function drawUrbanFeatures(ctx, mapX, mapZ, scaleX, scaleZ, courseId, pal, detailed = true) {
  const scale = Math.min(scaleX, scaleZ);
  const poly = (pts) => {
    ctx.beginPath();
    pts.forEach(([x, z], i) => (i ? ctx.lineTo(mapX(x), mapZ(z)) : ctx.moveTo(mapX(x), mapZ(z))));
    ctx.closePath();
  };
  const rect = (x0, x1, z0, z1) => poly([[x0, z0], [x1, z0], [x1, z1], [x0, z1]]);

  ctx.fillStyle = pal.lawn;
  for (const l of LAWNS) {
    if (l.course !== courseId) continue;
    rect(l.x0, l.x1, l.z0, l.z1);
    ctx.fill();
  }
  for (const wb of URBAN_WATER) {
    if (wb.course !== courseId) continue;
    ctx.fillStyle = pal.shore;
    ctx.beginPath();
    ctx.ellipse(mapX(wb.x), mapZ(wb.z), wb.rx * scaleX + 2, wb.rz * scaleZ + 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.water;
    ctx.beginPath();
    ctx.ellipse(mapX(wb.x), mapZ(wb.z), wb.rx * scaleX, wb.rz * scaleZ, 0, 0, Math.PI * 2);
    ctx.fill();
    for (const isl of wb.islands || []) {
      ctx.fillStyle = pal.lawn;
      ctx.beginPath();
      ctx.ellipse(mapX(isl.x), mapZ(isl.z), isl.r * scaleX, isl.r * scaleZ, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (const o of OB_ZONES) {
    if (o.course !== courseId) continue;
    rect(o.x0, o.x1, o.z0, o.z1);
    ctx.fillStyle = pal.ob;
    ctx.fill();
    ctx.strokeStyle = pal.obEdge;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Overhead structures you can fly under: decks, balconies, bridges.
  ctx.fillStyle = pal.overhead;
  for (const sd of SOLIDS) {
    if (sd.course !== courseId || sd.y0 < 1.5 || (sd.y0 > 9.5 && sd.label !== 'ON THE COASTER')) continue;
    poly(solidCorners(sd));
    ctx.fill();
  }
  // The Ferris wheel, edge on from above.
  if (courseId === 'park') {
    ctx.fillStyle = pal.building;
    rect(WHEEL.x - WHEEL.r, WHEEL.x + WHEEL.r, WHEEL.z - WHEEL.rimHalf - 0.6, WHEEL.z + WHEEL.rimHalf + 0.6);
    ctx.fill();
  }
  // Everything standing on the ground.
  ctx.lineWidth = 1;
  for (const sd of SOLIDS) {
    if (sd.course !== courseId || sd.y0 >= 1.5) continue;
    poly(solidCorners(sd));
    ctx.fillStyle = sd.mat === 'car' ? 'rgba(150, 156, 168, 0.55)' : pal.building;
    ctx.fill();
    if (detailed && sd.mat !== 'car') {
      ctx.strokeStyle = pal.buildingEdge;
      ctx.stroke();
    }
  }
  ctx.fillStyle = pal.post;
  for (const pt of POSTS) {
    if (pt.course !== courseId || pt.r < (detailed ? 0.3 : 0.5)) continue;
    ctx.beginPath();
    ctx.arc(mapX(pt.x), mapZ(pt.z), Math.max(detailed ? 1.1 : 0.8, pt.r * scale), 0, Math.PI * 2);
    ctx.fill();
  }
}

function isMapOpen() {
  const el = courseMapEl || document.getElementById('course-map');
  return Boolean(el && !el.classList.contains('hidden'));
}

function isHelpOpen() {
  const el = helpModalEl || document.getElementById('help-modal');
  return Boolean(el && !el.classList.contains('hidden'));
}

let liveScorecardOpen = false;

function isLiveScorecardOpen() {
  return Boolean(liveScorecardOpen && scorecard && !scorecard.classList.contains('hidden'));
}

function isStatsOpen() {
  const el = statsModalEl || document.getElementById('stats-modal');
  return Boolean(el && !el.classList.contains('hidden'));
}

function isSettingsOpen() {
  const el = settingsModalEl || document.getElementById('settings-modal');
  return Boolean(el && !el.classList.contains('hidden'));
}

function isModalOpen() {
  return isMapOpen() || isHelpOpen() || isStatsOpen() || isSettingsOpen() || isLiveScorecardOpen();
}

function closeSettingsModal() {
  const el = settingsModalEl || document.getElementById('settings-modal');
  if (el) el.classList.add('hidden');
}

function openSettingsModal() {
  const el = settingsModalEl || document.getElementById('settings-modal');
  if (!el) return;
  closeCourseMap();
  closeHelpModal();
  closeStatsModal();
  closeLiveScorecard();
  applySettings();
  el.classList.remove('hidden');
}

function toggleSettingsModal() {
  if (isSettingsOpen()) closeSettingsModal();
  else openSettingsModal();
}

function applyAudioSettings() {
  const mVol = THREE.MathUtils.clamp(Number.isFinite(Number(settings.musicVol)) ? Number(settings.musicVol) : 75, 0, 100);
  const sVol = THREE.MathUtils.clamp(Number.isFinite(Number(settings.sfxVol)) ? Number(settings.sfxVol) : 80, 0, 100);
  settings.musicVol = mVol;
  settings.sfxVol = sVol;
  if (typeof music !== 'undefined' && music) {
    music.setVolume?.((mVol / 100) * 0.30);
    music.setAmbienceVolume?.(sVol / 100);
  }
  if (sfxGain && audioCtx) {
    try {
      sfxGain.gain.setValueAtTime(sVol / 100, audioCtx.currentTime);
    } catch (_) {}
  }
  if (optMusicVolIn && optMusicVolIn.value !== String(mVol)) optMusicVolIn.value = String(mVol);
  if (optMusicVolVal) optMusicVolVal.textContent = `${mVol}%`;
  if (optSfxVolIn && optSfxVolIn.value !== String(sVol)) optSfxVolIn.value = String(sVol);
  if (optSfxVolVal) optSfxVolVal.textContent = `${sVol}%`;
}

function applyCamSensSetting() {
  const cSens = THREE.MathUtils.clamp(Number.isFinite(Number(settings.camSens)) ? Number(settings.camSens) : 100, 40, 200);
  settings.camSens = cSens;
  if (optCamSensIn && optCamSensIn.value !== String(cSens)) optCamSensIn.value = String(cSens);
  if (optCamSensVal) optCamSensVal.textContent = `${cSens}%`;
}

function applySettings() {
  // 0 is a real choice for a volume, so only fall back on missing values.
  const num = (v, fallback) => (Number.isFinite(Number(v)) && v !== '' && v != null ? Number(v) : fallback);
  settings.musicVol = THREE.MathUtils.clamp(num(settings.musicVol, 75), 0, 100);
  settings.sfxVol = THREE.MathUtils.clamp(num(settings.sfxVol, 80), 0, 100);
  settings.camSens = THREE.MathUtils.clamp(num(settings.camSens, 100), 40, 200);
  const qual = settings.quality === 'performance' ? 'performance' : 'high';
  settings.quality = qual;
  settings.proControls = settings.proControls !== false;
  document.body.classList.toggle('pro-controls', settings.proControls);
  document.body.classList.toggle('perf-mode', qual === 'performance');
  for (let i = 0; i < optControlsBtns.length; i++) {
    const btn = optControlsBtns[i];
    const active = (btn.dataset.controls === 'pro') === settings.proControls;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  }

  applyAudioSettings();
  applyCamSensSetting();

  const nextDpr = qual === 'high' ? Math.min(window.devicePixelRatio, 2) : 1;
  if (nextDpr !== lastAppliedPixelRatio) {
    lastAppliedPixelRatio = nextDpr;
    renderer.setPixelRatio(nextDpr);
  }
  if (qual !== lastAppliedQuality) {
    lastAppliedQuality = qual;
    const nextShadowType = qual === 'performance' ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    if (renderer.shadowMap.type !== nextShadowType) {
      renderer.shadowMap.type = nextShadowType;
      scene.traverse((o) => {
        if (o.isMesh && o.material) {
          if (Array.isArray(o.material)) o.material.forEach((m) => { m.needsUpdate = true; });
          else o.material.needsUpdate = true;
        }
      });
    }
    world.setQuality?.(qual);
    shadowNeedsUpdate = true;
  }

  for (let i = 0; i < optQualityBtns.length; i++) {
    const btn = optQualityBtns[i];
    const active = btn.dataset.quality === qual;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  }
}

function showWebglBanner(show) {
  const el = webglBanner || document.getElementById('webgl-banner');
  if (el) el.classList.toggle('hidden', !show);
}

function saveSettings() {
  platform.saveState({
    settings: {
      musicVol: settings.musicVol,
      sfxVol: settings.sfxVol,
      camSens: settings.camSens,
      quality: settings.quality,
      proControls: settings.proControls,
      skipTour: settings.skipTour,
    },
  });
}

function loadSettings() {
  const saved = platform.getSave()?.settings || {};
  if (saved.musicVol != null) settings.musicVol = Number(saved.musicVol);
  if (saved.sfxVol != null) settings.sfxVol = Number(saved.sfxVol);
  if (saved.camSens != null) settings.camSens = Number(saved.camSens);
  if (saved.quality) settings.quality = saved.quality;
  if (saved.proControls != null) settings.proControls = saved.proControls !== false;
  if (saved.skipTour != null) settings.skipTour = saved.skipTour === true;
  applySettings();
}

function closeLiveScorecard() {
  liveScorecardOpen = false;
  if (state.mode === 'play' && scorecard) {
    scorecard.classList.add('hidden');
  }
}

function openLiveScorecard() {
  if (state.mode !== 'play' || !scorecard) return;
  closeCourseMap();
  closeHelpModal();
  closeStatsModal();
  liveScorecardOpen = true;

  const holes = activeHoles();
  const curH = currentHole();
  const eyebrowEl = scorecard.querySelector('.eyebrow');
  if (eyebrowEl) eyebrowEl.textContent = `Round in Progress · Hole ${curH.num} of ${holes.length}`;
  const courseNameEl = document.getElementById('score-course-name');
  if (courseNameEl) courseNameEl.textContent = activeCourse().name;

  const body = document.getElementById('score-body');
  if (body) body.innerHTML = '';
  let strokes = 0;
  let par = 0;
  let birdiesPlus = 0;
  let parsCount = 0;

  const snap = platform.getSave();
  holes.forEach((h, i) => {
    const s = state.scores[i];
    if (s != null) {
      strokes += s;
      par += h.par;
      const d = s - h.par;
      if (s === 1 || d <= -1) birdiesPlus += 1;
      else if (d === 0) parsCount += 1;
      if (body) {
        const pillClass = scorePillClass(s, h.par);
        const tr = document.createElement('tr');
        const recStars = (state.roundRecords[i] || { stars: holeStarsFor(s, h.par) }).stars;
        tr.innerHTML = `<td>${h.num} ${h.name}</td><td>${h.par}</td><td><span class="score-pill ${pillClass}">${s}</span></td><td>${relScore(s, h.par)}</td><td>${starRow(recStars)}</td>`;
        body.appendChild(tr);
      }
    } else if (body) {
      const tr = document.createElement('tr');
      const rec = getHoleRecord(state.courseId, h.num, snap);
      tr.innerHTML = `<td>${h.num} ${h.name}</td><td>${h.par}</td><td>—</td><td>—</td><td class="dim">${rec.best !== null ? `best ${rec.best}` : '—'}</td>`;
      body.appendChild(tr);
    }
  });

  const parTotalEl = document.getElementById('par-total');
  const strokeTotalEl = document.getElementById('stroke-total');
  const relTotalEl = document.getElementById('rel-total');
  const finalLineEl = document.getElementById('final-line');
  if (parTotalEl) parTotalEl.textContent = par > 0 ? String(par) : '—';
  if (strokeTotalEl) strokeTotalEl.textContent = strokes > 0 ? String(strokes) : '—';
  if (relTotalEl) relTotalEl.textContent = par > 0 ? relScore(strokes, par) : 'E';
  const liveStarEl = document.getElementById('star-total');
  if (liveStarEl) {
    liveStarEl.textContent = `${state.roundRecords.reduce((a, r) => a + (r?.stars || 0), 0)}★`;
  }

  const diff = strokes - par;
  if (finalLineEl) {
    finalLineEl.textContent =
      par === 0 ? 'Teeing off' : diff === 0 ? 'Even par' : diff < 0 ? `${-diff} under` : `${diff} over par`;
  }

  const scoreStarsEl = document.getElementById('score-stars');
  const scoreStarHintEl = document.getElementById('score-star-hint');
  if (scoreStarsEl) scoreStarsEl.textContent = formatStars(getCourseStars(state.courseId, snap));
  if (scoreStarHintEl) {
    scoreStarHintEl.textContent =
      diff <= masterDiff() ? 'On pace for ★★★' : diff <= 0 ? `On pace for ★★ · −${-masterDiff()} for ★★★` : 'Shoot Even Par or better for ★★';
  }

  const statBirdiesEl = document.getElementById('stat-birdies');
  const statParsEl = document.getElementById('stat-pars');
  const statBestEl = document.getElementById('stat-best');
  if (statBirdiesEl) statBirdiesEl.textContent = `Birdies+: ${birdiesPlus}`;
  if (statParsEl) statParsEl.textContent = `Pars: ${parsCount}`;
  if (statBestEl) {
    const best = getCourseBest(state.courseId, snap);
    statBestEl.textContent = best !== null ? `Course Best: ${formatRelDiff(best)}` : 'Course Best: —';
  }

  document.getElementById('resume-round-btn')?.classList.remove('hidden');
  document.getElementById('next-course-btn')?.classList.add('hidden');
  document.getElementById('replay-btn')?.classList.add('hidden');
  scorecard.classList.remove('hidden');
}

function toggleLiveScorecard() {
  if (isLiveScorecardOpen()) closeLiveScorecard();
  else openLiveScorecard();
}

function closeStatsModal() {
  const el = statsModalEl || document.getElementById('stats-modal');
  if (el) el.classList.add('hidden');
}

function loadCareerStats(snap = null) {
  const s = (snap || platform.getSave())?.stats || {};
  return {
    rounds: Number(s.rounds) || 0,
    aces: Number(s.aces) || 0,
    eagles: Number(s.eagles) || 0,
    birdies: Number(s.birdies) || 0,
    longestDriveFt: Number(s.longestDriveFt) || 0,
    longestThrowInFt: Number(s.longestThrowInFt) || 0,
  };
}

function saveCareerStats(stats) {
  platform.saveState({ stats: { ...stats } });
}

function recordDrive(distFt) {
  if (state.playtest) return;
  const ft = Math.round(distFt);
  if (!Number.isFinite(ft) || ft <= 0) return;
  const stats = loadCareerStats();
  if (ft > stats.longestDriveFt) {
    stats.longestDriveFt = ft;
    saveCareerStats(stats);
  }
}

function computeHoleOutStats(strokes, par, launchDistM, snap) {
  const stats = loadCareerStats(snap);
  const d = strokes - par;
  if (strokes === 1) stats.aces += 1;
  else if (d <= -2) stats.eagles += 1;
  else if (d === -1) stats.birdies += 1;
  if (launchDistM > 10) {
    const tiFt = Math.round(feet(launchDistM));
    if (tiFt > stats.longestThrowInFt) stats.longestThrowInFt = tiFt;
  }
  return stats;
}

function openStatsModal() {
  const el = statsModalEl || document.getElementById('stats-modal');
  if (!el) return;
  closeCourseMap();
  closeHelpModal();
  const snap = platform.getSave();
  const stats = loadCareerStats(snap);
  const courseKeys = Object.keys(COURSES);
  let totalStars = 0;
  for (const cid of courseKeys) totalStars += getCourseStars(cid, snap);

  const totalStarsEl = document.getElementById('stats-total-stars');
  if (totalStarsEl) totalStarsEl.textContent = `${totalStars} / ${courseKeys.length * 3} ★`;
  const setTxt = (id, v) => {
    const n = document.getElementById(id);
    if (n) n.textContent = String(v);
  };
  setTxt('st-rounds', stats.rounds);
  setTxt('st-aces', stats.aces);
  setTxt('st-eagles', stats.eagles);
  setTxt('st-birdies', stats.birdies);
  setTxt('st-drive', `${stats.longestDriveFt} ft`);
  setTxt('st-throwin', `${stats.longestThrowInFt} ft`);

  const compEl = document.getElementById('stats-completion');
  if (compEl) {
    const o = overallProgress(snap);
    compEl.innerHTML = `<div class="comp-head"><span class="kicker">Tour completion</span><strong>${o.pct}%</strong></div><span class="prog-bar big"><i style="width:${o.pct}%"></i></span><span class="comp-note">${o.earned} of ${o.max} stars · 3 per hole, 3 per course round</span>`;
  }

  const listEl = document.getElementById('stats-course-list');
  if (listEl) {
    listEl.innerHTML = '';
    for (const cid of courseKeys) {
      const c = COURSES[cid];
      const p = courseProgress(cid, snap);
      const bestRound = getBestRound(cid, snap);
      const details = document.createElement('details');
      details.className = 'stats-course';
      details.dataset.course = cid;
      const holesHtml = c.holes.map((h, i) => {
        const rec = getHoleRecord(cid, h.num, snap);
        const inBest = bestRound ? bestRound[i] : null;
        return `<div class="sc-hole${rec.best !== null ? ' done' : ''}">
          <span class="sc-hnum">${h.num}</span>
          <span class="sc-hname">${h.name}<small>Par ${h.par} · ${feet(holeLength(h))} ft</small></span>
          <span class="sc-hbest">${rec.best !== null ? `<span class="score-pill ${scorePillClass(rec.best, h.par)}">${rec.best}</span>` : '—'}</span>
          <span class="sc-hround">${inBest != null ? inBest : '—'}</span>
          <span class="sc-hstars">${starRow(rec.stars)}</span>
        </div>`;
      }).join('');
      details.innerHTML = `
        <summary class="stats-course-row">
          <span class="sc-name">${c.name}</span>
          <span class="sc-prog"><span class="prog-bar"><i style="width:${Math.round((p.earned / p.max) * 100)}%"></i></span>${p.earned}/${p.max}★</span>
          <span class="sc-stars">${starRow(p.roundStars)}</span>
          <span class="sc-best">${p.best !== null ? formatRelDiff(p.best) : '—'}</span>
        </summary>
        <div class="sc-detail">
          <div class="sc-hole sc-headrow"><span></span><span>Hole</span><span>Best</span><span>Best rd</span><span>Stars</span></div>
          ${holesHtml}
          <p class="sc-foot">${p.rounds} full ${p.rounds === 1 ? 'round' : 'rounds'} played · ${p.holesDone}/${c.holes.length} holes holed out</p>
        </div>`;
      listEl.appendChild(details);
    }
  }
  el.classList.remove('hidden');
}

function syncOptionPills() {
  document.querySelectorAll('.opt-pill[data-tod]').forEach((btn) => {
    const active = btn.dataset.tod === state.timeOfDay;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
  document.querySelectorAll('.opt-pill[data-wind]').forEach((btn) => {
    const active = btn.dataset.wind === state.windMode;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', String(active));
  });
}

function setTimeOfDay(mode, playClick = false) {
  const valid = mode === 'sunset' || mode === 'glow' ? mode : 'day';
  state.timeOfDay = valid;
  platform.saveState({ settings: { tod: valid } });
  syncOptionPills();
  world.setTimeOfDay?.(valid);
  if (typeof music !== 'undefined' && music) {
    music.setTimeOfDay?.(valid);
    if (playClick) music.playUiClick?.('mode');
  }
  applyDiscGlow();
}

function setWindMode(mode, playClick = false) {
  const valid = mode === 'calm' || mode === 'pro' ? mode : 'standard';
  state.windMode = valid;
  platform.saveState({ settings: { wind: valid } });
  syncOptionPills();
  if (playClick && typeof music !== 'undefined' && music) {
    music.playUiClick?.('mode');
  }
}

function closeCourseMap() {
  const el = courseMapEl || document.getElementById('course-map');
  if (el) el.classList.add('hidden');
}

function closeHelpModal() {
  const el = helpModalEl || document.getElementById('help-modal');
  if (el) el.classList.add('hidden');
}

// Offscreen static map cache + cached modal rect (zero per-frame layout thrash!)
let ovBgCanvas = null;
let ovBgKey = '';
let ovBgXform = null;
let ovCachedCssW = 520;
let ovCachedCssH = 390;

function measureOverviewMap() {
  const ov = overviewMap || document.getElementById('overview-map');
  if (!ov) return;
  const rect = ov.getBoundingClientRect();
  ovCachedCssW = rect.width > 40 ? rect.width : (Number(ov.getAttribute('width')) || 520);
  ovCachedCssH = rect.height > 40 ? rect.height : (Number(ov.getAttribute('height')) || 390);
}

function openCourseMap() {
  const el = courseMapEl || document.getElementById('course-map');
  if (!el) return;
  closeHelpModal();
  const course = activeCourse();
  const titleEl = document.getElementById('map-course-title');
  if (titleEl) {
    titleEl.textContent = `${course.name} · ${course.holes.length} holes · par ${coursePar(course)}`;
  }
  el.classList.remove('hidden');
  measureOverviewMap();
  drawOverviewMap(performance.now() * 0.001);
}

function toggleCourseMap() {
  if (isMapOpen()) closeCourseMap();
  else openCourseMap();
}

function openHelpModal() {
  const el = helpModalEl || document.getElementById('help-modal');
  if (!el) return;
  closeCourseMap();
  el.classList.remove('hidden');
}

function toggleHelpModal() {
  if (isHelpOpen()) closeHelpModal();
  else openHelpModal();
}

function drawOverviewMap(timeSec = performance.now() * 0.001) {
  const ov = overviewMap || document.getElementById('overview-map');
  if (!ov) return;
  const ctx = ov.getContext('2d');
  if (!ctx) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cssW = ovCachedCssW;
  const cssH = ovCachedCssH;
  const targetW = Math.round(cssW * dpr);
  const targetH = Math.round(cssH * dpr);
  if (ov.width !== targetW || ov.height !== targetH) {
    ov.width = targetW;
    ov.height = targetH;
  }

  const bgKey = `${state.courseId}|${state.holeIndex}|${targetW}|${targetH}|${dpr}`;
  if (bgKey !== ovBgKey || !ovBgCanvas) {
    ovBgKey = bgKey;
    if (!ovBgCanvas) ovBgCanvas = document.createElement('canvas');
    if (ovBgCanvas.width !== targetW || ovBgCanvas.height !== targetH) {
      ovBgCanvas.width = targetW;
      ovBgCanvas.height = targetH;
    }
    const bctx = ovBgCanvas.getContext('2d');
    bctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const pal = MAP_PALETTES[state.courseId] || MAP_PALETTES.riverfront;
    const holes = activeHoles();
    const curHole = currentHole();
    const pts = holes.flatMap((hole) => [hole.tee, ...(hole.corner ? [hole.corner] : []), hole.basket]);

    let minX = Math.min(...pts.map((p) => p[0]));
    let maxX = Math.max(...pts.map((p) => p[0]));
    let minZ = Math.min(...pts.map((p) => p[2]));
    let maxZ = Math.max(...pts.map((p) => p[2]));

    // Pull in water close to the holes (the fountain, not the whole river).
    for (const wb of URBAN_WATER) {
      if (wb.course !== state.courseId) continue;
      if (wb.x < minX - 36 || wb.x > maxX + 36 || wb.z < minZ - 36 || wb.z > maxZ + 36) continue;
      minX = Math.min(minX, wb.x - wb.rx);
      maxX = Math.max(maxX, wb.x + wb.rx);
      minZ = Math.min(minZ, wb.z - wb.rz);
      maxZ = Math.max(maxZ, wb.z + wb.rz);
    }

    minX -= 16;
    maxX += 16;
    minZ -= 16;
    maxZ += 16;

    const pad = 26;
    const spanX = Math.max(40, maxX - minX);
    const spanZ = Math.max(40, maxZ - minZ);
    const s = Math.min((cssW - pad * 2) / spanX, (cssH - pad * 2) / spanZ);
    const offX = (cssW - spanX * s) * 0.5;
    const offZ = (cssH - spanZ * s) * 0.5;
    // x runs right-to-left so the map matches the 3D view (see drawMinimap).
    const mapX = (x) => cssW - (offX + (x - minX) * s);
    const mapZ = (z) => cssH - (offZ + (z - minZ) * s);
    ovBgXform = { mapX, mapZ };

    // 1. Dark botanical / topographic card background
    const bgGrad = bctx.createRadialGradient(cssW * 0.5, cssH * 0.48, 20, cssW * 0.5, cssH * 0.5, Math.max(cssW, cssH) * 0.72);
    bgGrad.addColorStop(0, pal.bgInner);
    bgGrad.addColorStop(1, pal.bgOuter);
    bctx.fillStyle = bgGrad;
    bctx.fillRect(0, 0, cssW, cssH);

    // Subtle architectural survey grid (50m intervals)
    bctx.strokeStyle = 'rgba(245, 238, 224, 0.035)';
    bctx.lineWidth = 1;
    const gxStart = Math.ceil(minX / 50) * 50;
    for (let gx = gxStart; gx <= maxX; gx += 50) {
      const px = mapX(gx);
      bctx.beginPath();
      bctx.moveTo(px, 0);
      bctx.lineTo(px, cssH);
      bctx.stroke();
    }
    const gzStart = Math.ceil(minZ / 50) * 50;
    for (let gz = gzStart; gz <= maxZ; gz += 50) {
      const pz = mapZ(gz);
      bctx.beginPath();
      bctx.moveTo(0, pz);
      bctx.lineTo(cssW, pz);
      bctx.stroke();
    }

    // 2. The city: lawns, water, out-of-bounds ground, buildings and walls
    drawUrbanFeatures(bctx, mapX, mapZ, s, s, state.courseId, pal, true);

    // Walking transitions between basket[i] and tee[i+1]
    bctx.save();
    bctx.strokeStyle = 'rgba(243, 236, 220, 0.16)';
    bctx.lineWidth = 1.1;
    bctx.setLineDash([2, 4]);
    for (let i = 0; i < holes.length - 1; i++) {
      bctx.beginPath();
      bctx.moveTo(mapX(holes[i].basket[0]), mapZ(holes[i].basket[2]));
      bctx.lineTo(mapX(holes[i + 1].tee[0]), mapZ(holes[i + 1].tee[2]));
      bctx.stroke();
    }
    bctx.restore();

    // 3. Fairway corridors, putting greens, doglegs, tee pads, and numbered baskets
    const orderedHoles = [...holes.filter((h) => h !== curHole), ...(curHole ? [curHole] : [])];

    for (const hole of orderedHoles) {
      const isCurrent = hole === curHole;
      const pathPts = holePath(hole);

      bctx.save();
      bctx.lineCap = 'round';
      bctx.lineJoin = 'round';
      bctx.strokeStyle = isCurrent ? pal.fairwayActive : pal.fairway;
      bctx.lineWidth = Math.max(9, hole.fairway * 2 * s);
      bctx.beginPath();
      bctx.moveTo(mapX(pathPts[0][0]), mapZ(pathPts[0][2]));
      for (let i = 1; i < pathPts.length; i++) {
        bctx.lineTo(mapX(pathPts[i][0]), mapZ(pathPts[i][2]));
      }
      bctx.stroke();

      if (isCurrent) {
        bctx.strokeStyle = 'rgba(242, 196, 24, 0.30)';
        bctx.lineWidth = Math.max(11, hole.fairway * 2 * s + 3);
        bctx.stroke();
      }
      bctx.restore();

      const bx = mapX(hole.basket[0]);
      const bz = mapZ(hole.basket[2]);
      const greenR = Math.max(7, 10 * s);
      bctx.fillStyle = pal.green;
      bctx.beginPath();
      bctx.arc(bx, bz, greenR, 0, Math.PI * 2);
      bctx.fill();
      if (isCurrent) {
        bctx.strokeStyle = 'rgba(242, 196, 24, 0.45)';
        bctx.lineWidth = 1.25;
        bctx.stroke();
      }

      bctx.save();
      bctx.strokeStyle = isCurrent ? '#ffd43b' : 'rgba(243, 234, 210, 0.44)';
      bctx.lineWidth = isCurrent ? 2.2 : 1.25;
      bctx.setLineDash(isCurrent ? [] : [4, 4]);
      bctx.beginPath();
      bctx.moveTo(mapX(pathPts[0][0]), mapZ(pathPts[0][2]));
      for (let i = 1; i < pathPts.length; i++) {
        bctx.lineTo(mapX(pathPts[i][0]), mapZ(pathPts[i][2]));
      }
      bctx.stroke();
      bctx.restore();

      if (hole.corner) {
        bctx.fillStyle = isCurrent ? '#ffd43b' : 'rgba(243, 234, 210, 0.55)';
        bctx.beginPath();
        bctx.arc(mapX(hole.corner[0]), mapZ(hole.corner[2]), isCurrent ? 3.2 : 2.2, 0, Math.PI * 2);
        bctx.fill();
      }

      const tx = mapX(hole.tee[0]);
      const tz = mapZ(hole.tee[2]);
      const yaw = holeYaw(hole);
      bctx.save();
      bctx.translate(tx, tz);
      bctx.rotate(-yaw);
      const tw = isCurrent ? 6.4 : 5.0;
      const tl = isCurrent ? 10.0 : 8.0;
      bctx.fillStyle = isCurrent ? '#fff6dc' : '#cfc8b8';
      bctx.strokeStyle = isCurrent ? '#e8b400' : '#1b1812';
      bctx.lineWidth = isCurrent ? 1.5 : 1;
      bctx.beginPath();
      bctx.roundRect(-tw * 0.5, -tl * 0.5, tw, tl, 1.8);
      bctx.fill();
      bctx.stroke();
      bctx.restore();

      const pinR = isCurrent ? 10.5 : 8.5;
      if (isCurrent) {
        bctx.fillStyle = 'rgba(242, 190, 0, 0.26)';
        bctx.beginPath();
        bctx.arc(bx, bz, pinR + 4.5, 0, Math.PI * 2);
        bctx.fill();
      }
      bctx.fillStyle = isCurrent ? '#ffd53d' : '#e0ac00';
      bctx.strokeStyle = isCurrent ? '#fff8dc' : '#1c1506';
      bctx.lineWidth = isCurrent ? 1.8 : 1.2;
      bctx.beginPath();
      bctx.arc(bx, bz, pinR, 0, Math.PI * 2);
      bctx.fill();
      bctx.stroke();

      bctx.fillStyle = '#181205';
      bctx.font = `700 ${isCurrent ? 11 : 9.5}px "Outfit", sans-serif`;
      bctx.textAlign = 'center';
      bctx.textBaseline = 'middle';
      bctx.fillText(String(hole.num), bx, bz + 0.5);
    }

    // 5. Active hole callout pill, compass rose & 100 ft scale bar
    if (curHole) {
      const label = `Hole ${curHole.num}: ${curHole.name} · Par ${curHole.par} · ${feet(holeLength(curHole))} ft`;
      bctx.font = '600 11px "Outfit", sans-serif';
      const textW = bctx.measureText(label).width;
      bctx.fillStyle = 'rgba(12, 16, 14, 0.74)';
      bctx.strokeStyle = 'rgba(242, 190, 0, 0.36)';
      bctx.lineWidth = 1;
      bctx.beginPath();
      bctx.roundRect(10, 10, textW + 18, 24, 12);
      bctx.fill();
      bctx.stroke();
      bctx.fillStyle = '#f6efe0';
      bctx.textAlign = 'left';
      bctx.textBaseline = 'middle';
      bctx.fillText(label, 19, 22.5);
    }

    const cx = cssW - 22;
    const cy = 24;
    bctx.fillStyle = 'rgba(12, 16, 14, 0.68)';
    bctx.strokeStyle = 'rgba(243, 234, 210, 0.22)';
    bctx.lineWidth = 1;
    bctx.beginPath();
    bctx.arc(cx, cy, 13, 0, Math.PI * 2);
    bctx.fill();
    bctx.stroke();
    bctx.fillStyle = '#f2be00';
    bctx.beginPath();
    bctx.moveTo(cx, cy - 8);
    bctx.lineTo(cx + 3.5, cy + 1);
    bctx.lineTo(cx - 3.5, cy + 1);
    bctx.closePath();
    bctx.fill();
    bctx.fillStyle = '#e8dfc8';
    bctx.font = '700 7.5px "Outfit", sans-serif';
    bctx.textAlign = 'center';
    bctx.textBaseline = 'middle';
    bctx.fillText('N', cx, cy + 6.5);

    const scaleMeters = 100 / 3.28084;
    const barPx = Math.max(24, Math.min(110, scaleMeters * s));
    const sx0 = 14;
    const sy0 = cssH - 13;
    bctx.strokeStyle = 'rgba(243, 234, 210, 0.68)';
    bctx.lineWidth = 1.6;
    bctx.beginPath();
    bctx.moveTo(sx0, sy0 - 4);
    bctx.lineTo(sx0, sy0);
    bctx.lineTo(sx0 + barPx, sy0);
    bctx.lineTo(sx0 + barPx, sy0 - 4);
    bctx.stroke();
    bctx.fillStyle = 'rgba(243, 234, 210, 0.78)';
    bctx.font = '600 9.5px "Outfit", sans-serif';
    bctx.textAlign = 'left';
    bctx.textBaseline = 'bottom';
    bctx.fillText('100 ft', sx0 + 4, sy0 - 3);

    bctx.strokeStyle = 'rgba(243, 234, 210, 0.12)';
    bctx.lineWidth = 1;
    bctx.strokeRect(0.5, 0.5, cssW - 1, cssH - 1);
  }

  // Fast blit of cached static course map + animated pulsing player lie marker
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(ovBgCanvas, 0, 0);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const { mapX, mapZ } = ovBgXform;
  const liePos = state.mode === 'play' && throwState.flying ? disc.position : throwState.lie;
  const px = mapX(liePos.x);
  const pz = mapZ(liePos.z);
  const pulse = 0.5 + 0.5 * Math.sin(timeSec * 4.4);
  const pulseR = 7 + pulse * 6.5;

  ctx.strokeStyle = `rgba(255, 114, 34, ${(0.62 - pulse * 0.38).toFixed(2)})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(px, pz, pulseR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#ff6a12';
  ctx.strokeStyle = '#fff7e8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(px, pz, 5.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function setControlsEnabled(on) {
  angleInput.disabled = !on;
  loftInput.disabled = !on;
  hyzerInput.disabled = !on;
  powerInput.disabled = !on;
  sliderStepButtons.forEach((button) => { button.disabled = !on; });
  if (!on && heldStepper.control) stopHeldStepper();
  throwBtn.disabled = !on;
  document.querySelectorAll('.simple-btn').forEach((button) => { button.disabled = !on; });
}

function showHoleCard() {
  const h = currentHole();
  const kickerEl = document.getElementById('card-kicker');
  const nameEl = document.getElementById('card-name');
  const metaEl = document.getElementById('card-meta');
  const blurbEl = cardBlurb || document.getElementById('card-blurb');

  if (kickerEl) kickerEl.textContent = `Hole ${h.num} of ${activeHoles().length}`;
  if (nameEl) nameEl.textContent = h.name;
  const numEl = document.getElementById('card-num');
  if (numEl) numEl.textContent = String(h.num);
  if (blurbEl) {
    if (metaEl) metaEl.textContent = `Par ${h.par} · ${feet(holeLength(h))} ft`;
    blurbEl.textContent = h.blurb || '';
  } else if (metaEl) {
    metaEl.textContent = h.blurb
      ? `${h.blurb}`
      : `Par ${h.par} · ${feet(holeLength(h))} ft`;
  }
  if (holeCard) {
    holeCard.classList.remove('hidden');
    clearTimeout(showHoleCard._t);
    showHoleCard._t = setTimeout(() => holeCard.classList.add('hidden'), 2300);
  }
}

function fairwayCurve(points) {
  return points.length === 2
    ? new THREE.LineCurve3(points[0], points[1])
    : new THREE.CatmullRomCurve3(points, false, 'centripetal');
}

// The aim camera stands 3.55 m behind the thrower and this far to the side,
// with the thrower left of centre: the shot panel takes the right of the
// screen, and from the other shoulder the thrower stood wholly behind it on a
// 1024-wide window. A phone held upright sees only ~23 degrees across, and
// the full step put the thrower out of the picture, so it narrows with the
// screen: 1.35 m on a wide screen, 0.4 m on a phone.
function aimCamSide() {
  return 1.35 * THREE.MathUtils.clamp(camera.aspect * camera.aspect, 0.3, 1);
}

function beginHoleTour() {
  const h = currentHole();
  const target = h.corner || h.basket;
  const yaw = Math.atan2(target[0] - h.tee[0], target[2] - h.tee[2]);
  // From where the aim camera will stand, so the flyover begins on the same
  // shoulder it ends on.
  const side = aimCamSide();
  const start = new THREE.Vector3(
    h.tee[0] - Math.sin(yaw) * 3.55 - Math.cos(yaw) * side,
    1.52,
    h.tee[2] - Math.cos(yaw) * 3.55 + Math.sin(yaw) * side
  );

  const route = [new THREE.Vector3(h.tee[0], 1.05, h.tee[2])];
  const cameraRoute = [start];
  if (h.corner) {
    // A point three-quarters down the first leg keeps the spline on the
    // fairway: without it the curve bows wide into the turn (through the
    // cage fence on The Cage).
    const mx = h.tee[0] + (h.corner[0] - h.tee[0]) * 0.75;
    const mz = h.tee[2] + (h.corner[2] - h.tee[2]) * 0.75;
    route.push(new THREE.Vector3(mx, 1.12, mz));
    cameraRoute.push(new THREE.Vector3(mx, 3.7, mz));
    route.push(new THREE.Vector3(h.corner[0], 1.15, h.corner[2]));
    cameraRoute.push(new THREE.Vector3(h.corner[0], 4.4, h.corner[2]));
  }

  const prior = h.corner || h.tee;
  const dx = h.basket[0] - prior[0];
  const dz = h.basket[2] - prior[2];
  const len = Math.hypot(dx, dz) || 1;
  const basketY = h.basketY || 0;
  route.push(new THREE.Vector3(h.basket[0], basketY + 1.05, h.basket[2]));
  cameraRoute.push(new THREE.Vector3(
    h.basket[0] - (dx / len) * 5.2,
    2.8 + basketY * 0.35,
    h.basket[2] - (dz / len) * 5.2
  ));

  holeTour.cameraCurve = fairwayCurve(cameraRoute);
  holeTour.lookCurve = fairwayCurve(route);
  holeTour.t = 0;
  holeTour.active = true;
  camera.position.copy(start);
  camLook.copy(holeTour.lookCurve.getPoint(0.12));
  camera.lookAt(camLook);
}

// A Space or Enter pressed to skip a flyover that has just ended (or a second
// tap after skipping one) is not a throw: a tap of the meter throws a dribble.
const TOUR_KEY_GRACE_MS = 400;
let tourEndedAt = -Infinity;

function cancelHoleTour() {
  if (holeTour.active) tourEndedAt = performance.now();
  holeTour.active = false;
  holeTour.cameraCurve = null;
  holeTour.lookCurve = null;
}

const _tourAnchor = new THREE.Vector3();

function tickHoleTour(dt) {
  holeTour.t += dt;
  const backStart = holeTour.outTime + holeTour.holdTime;
  const total = backStart + holeTour.backTime;
  let progress;
  if (holeTour.t < holeTour.outTime) {
    progress = THREE.MathUtils.smoothstep(holeTour.t / holeTour.outTime, 0, 1);
  } else if (holeTour.t < backStart) {
    progress = 1;
  } else {
    progress = 1 - THREE.MathUtils.smoothstep((holeTour.t - backStart) / holeTour.backTime, 0, 1);
  }

  holeTour.cameraCurve.getPoint(progress, camera.position);
  holeTour.lookCurve.getPoint(Math.min(1, progress + 0.12), camLook);
  // Stay under the garage deck, the cage roof and the mall ceilings, and on
  // the fairway side of walls and fences (the curve bows wide at a corner).
  holeTour.lookCurve.getPoint(progress, _tourAnchor);
  keepCameraClear(_tourAnchor.x, Math.max(0.6, _tourAnchor.y), _tourAnchor.z, camera.position);
  camera.lookAt(camLook);

  if (holeTour.t >= total) {
    cancelHoleTour();
    setControlsEnabled(true);
    updatePreview();
  }
}

function syncCourseVisibility(focusHole = null) {
  const holes = activeHoles();
  const targetHole = focusHole || holes[0];
  if (Array.isArray(world.baskets)) {
    for (let i = 0; i < world.baskets.length; i++) {
      const b = world.baskets[i];
      if (!b) continue;
      const flag = b.userData?.flag;
      const hole = b.userData?.hole;
      b.visible = hole ? holes.includes(hole) : true;
      if (flag) flag.visible = hole === targetHole;
    }
  }
  if (Array.isArray(world.tees)) {
    for (let i = 0; i < world.tees.length; i++) {
      const tee = world.tees[i];
      if (!tee) continue;
      const hole = tee.userData?.hole || tee.parent?.userData?.hole;
      if (!hole) continue;
      const vis = holes.includes(hole);
      if (tee.parent && tee.parent !== scene && tee.parent.userData?.hole) {
        tee.parent.visible = vis;
      } else {
        tee.visible = vis;
      }
    }
  }
}

function syncMenuPreview() {
  const holes = activeHoles();
  const h0 = holes[0];
  if (!h0) return;
  resetBasketSways();
  state.holeIndex = 0;
  world.setCourseTheme?.(state.courseId);
  syncCourseVisibility(h0);
  throwState.lie.set(h0.tee[0], 0, h0.tee[2]);
  throwState.angle = 0;
  applyShotDefaults(holeDistance(h0));
  const yaw0 = holeYaw(h0);
  thrower.position.set(h0.tee[0], 0, h0.tee[2]);
  thrower.rotation.y = yaw0;
  poseThrower(0);
  attachDiscToHand();
  world.setFocus?.(h0.tee[0], h0.tee[2]);
  pinLight.position.set(h0.basket[0], 1.5 + (h0.basketY || 0), h0.basket[2]);

  camera.position.set(
    h0.tee[0] - Math.sin(yaw0) * 3.6 + Math.cos(yaw0) * 1.35,
    1.62,
    h0.tee[2] - Math.cos(yaw0) * 3.6 - Math.sin(yaw0) * 1.35
  );
  camLook.set(
    h0.tee[0] + Math.sin(yaw0) * 18.0,
    1.25,
    h0.tee[2] + Math.cos(yaw0) * 18.0
  );
  camera.lookAt(camLook);
  document.body.dataset.course = state.courseId;
  if (audioCtx && audioCtx.state === 'running' && !music.isMuted()) {
    music.playCourse(state.mode === 'title' && state.menuPanel === 'main' ? 'menu' : state.courseId);
  }
  updateMusicUi();
}

// ---- Progress records -----------------------------------------------------
// Hole stars: ★ hole it out (not picked up) · ★★ par or better · ★★★ birdie
// or better. Round stars (per course) come from finishing a full round.
function holeStarsFor(strokes, par) {
  if (!Number.isFinite(strokes) || strokes >= MAX_STROKES) return 0;
  if (strokes <= par - 1) return 3;
  if (strokes <= par) return 2;
  return 1;
}

function getHoleRecord(courseId, num, snap = null) {
  const rec = (snap || platform.getSave())?.holes?.[courseId]?.[num];
  if (!rec) return { best: null, stars: 0 };
  return {
    best: Number.isFinite(rec.best) ? rec.best : null,
    stars: Number.isFinite(rec.stars) ? Math.max(0, Math.min(3, rec.stars)) : 0,
  };
}

/** Computes a finished hole record (optionally deferred into a batched save patch). */
function computeHoleResult(courseId, hole, strokes, snap = null) {
  const prev = getHoleRecord(courseId, hole.num, snap);
  const stars = holeStarsFor(strokes, hole.par);
  if (stars === 0) return { newBest: false, stars, gained: 0, prevBest: prev.best, patch: null };
  const newBest = prev.best === null || strokes < prev.best;
  if (state.playtest) return { newBest: false, stars, gained: 0, prevBest: prev.best, patch: null };
  return {
    newBest,
    stars,
    gained: Math.max(0, stars - prev.stars),
    prevBest: prev.best,
    patch: { [courseId]: { [hole.num]: { best: strokes, stars } } },
  };
}

function getCourseRounds(courseId, snap = null) {
  const n = (snap || platform.getSave())?.courseRounds?.[courseId];
  return Number.isFinite(n) ? n : 0;
}

function getBestRound(courseId, snap = null) {
  const r = (snap || platform.getSave())?.bestRounds?.[courseId];
  return Array.isArray(r) ? r : null;
}

function courseProgress(courseId, snap = null) {
  const s = snap || platform.getSave();
  const course = COURSES[courseId];
  let holeStars = 0;
  let holesDone = 0;
  for (const h of course.holes) {
    const rec = getHoleRecord(courseId, h.num, s);
    holeStars += rec.stars;
    if (rec.best !== null) holesDone += 1;
  }
  const roundStars = getCourseStars(courseId, s);
  const maxHole = course.holes.length * 3;
  return {
    holeStars,
    maxHole,
    holesDone,
    roundStars,
    rounds: getCourseRounds(courseId, s),
    best: getCourseBest(courseId, s),
    earned: holeStars + roundStars,
    max: maxHole + 3,
  };
}

function overallProgress(snap = null) {
  const s = snap || platform.getSave();
  let earned = 0;
  let max = 0;
  for (const cid of Object.keys(COURSES)) {
    const p = courseProgress(cid, s);
    earned += p.earned;
    max += p.max;
  }
  return { earned, max, pct: max ? Math.round((earned / max) * 100) : 0 };
}

function starRow(n, max = 3) {
  const on = Math.max(0, Math.min(max, n || 0));
  return `<span class="stars" aria-label="${on} of ${max} stars">${'<i class="on">★</i>'.repeat(on)}${'<i>★</i>'.repeat(max - on)}</span>`;
}

function getCourseBest(courseId, snap = null) {
  const val = (snap || platform.getSave())?.bests?.[courseId];
  return typeof val === 'number' && Number.isFinite(val) ? val : null;
}

function formatRelDiff(diff) {
  if (diff === 0) return 'E';
  return diff > 0 ? `+${diff}` : `−${Math.abs(diff)}`;
}

function getCourseStars(courseId, snap = null) {
  const val = (snap || platform.getSave())?.stars?.[courseId];
  return typeof val === 'number' && Number.isFinite(val) ? Math.max(0, Math.min(3, Math.floor(val))) : 0;
}

function updateResumeSavedBtn() {
  const btn = resumeSavedBtn || document.getElementById('resume-saved-btn');
  if (!btn) return;
  const ar = platform.getSave()?.activeRound;
  if (
    ar &&
    ar.courseId &&
    COURSES[ar.courseId] &&
    typeof ar.holeIndex === 'number' &&
    ar.holeIndex > 0 &&
    ar.holeIndex < COURSES[ar.courseId].holes.length
  ) {
    const sub = document.getElementById('resume-saved-sub');
    const label = `${COURSES[ar.courseId].name} · Hole ${ar.holeIndex + 1}`;
    if (sub) sub.textContent = label;
    else btn.textContent = `Continue · ${label}`;
    btn.classList.remove('hidden');
  } else {
    btn.classList.add('hidden');
  }
}

function resumeSavedRound() {
  const ar = platform.getSave()?.activeRound;
  if (!ar || !COURSES[ar.courseId]) return;
  state.mode = 'play';
  state.courseId = ar.courseId;
  state.lastCourseId = ar.courseId;
  state.scores = Array.isArray(ar.scores) ? [...ar.scores] : [];
  state.roundRecords = [];
  state.streak = Number(ar.streak) || 0;
  state.playThrough = ar.playThrough !== false;
  state.lastFrom = Number(ar.lastFrom) || 0;
  state.lastOnly = Boolean(ar.lastOnly);
  updateStreakUi();
  closeCourseMap();
  closeHelpModal();
  closeStatsModal();
  closeSettingsModal();
  world.setCourseTheme?.(state.courseId);
  world.setTimeOfDay?.(state.timeOfDay);
  music.setTimeOfDay?.(state.timeOfDay);
  const course = activeCourse();
  const mapTitleEl = document.getElementById('map-course-title');
  if (mapTitleEl) {
    mapTitleEl.textContent = `${course.name} · ${course.holes.length} holes · par ${coursePar(course)}`;
  }
  titleScreen.classList.add('hidden');
  scorecard.classList.add('hidden');
  hud.classList.remove('hidden');
  startHole(Math.min(Math.max(0, ar.holeIndex), course.holes.length - 1));
  resumeAudio();
  if (audioCtx && audioCtx.state === 'running' && !music.isMuted()) {
    music.playCourse(state.courseId);
  }
  updateMusicUi();
}

function formatStars(n) {
  if (!n || n <= 0) return '';
  return '★'.repeat(n) + '☆'.repeat(3 - n);
}

function updateStreakUi() {
  const badge = streakBadge || document.getElementById('streak-badge');
  const read = streakReadout || document.getElementById('streak-readout');
  if (read) read.textContent = `${state.streak}×`;
  if (badge) badge.classList.toggle('hidden', state.streak < 2);
}

function updateBestBadges() {
  const snap = platform.getSave();
  document.querySelectorAll('[data-best-for]').forEach((el) => {
    const cid = el.dataset.bestFor;
    const best = getCourseBest(cid, snap);
    el.textContent = best === null ? '' : `Best: ${formatRelDiff(best)}`;
  });
  document.querySelectorAll('[data-stars-for]').forEach((el) => {
    const cid = el.dataset.starsFor;
    el.innerHTML = `<span class="mini-label">Round</span>${starRow(getCourseStars(cid, snap))}`;
  });
  document.querySelectorAll('[data-progress-for]').forEach((el) => {
    const cid = el.dataset.progressFor;
    if (!COURSES[cid]) return;
    const p = courseProgress(cid, snap);
    const pct = Math.round((p.holeStars / p.maxHole) * 100);
    el.innerHTML = `<span class="prog-bar"><i style="width:${pct}%"></i></span><span class="prog-text">★ ${p.holeStars}/${p.maxHole} hole stars · ${p.holesDone}/${COURSES[cid].holes.length} holes · ${p.rounds} ${p.rounds === 1 ? 'round' : 'rounds'}</span>`;
  });
  const sub = document.getElementById('progress-sub');
  if (sub) {
    const o = overallProgress(snap);
    sub.textContent = o.earned > 0 ? `${o.pct}% complete · ${o.earned}/${o.max} stars` : 'Records, stars & career stats';
  }
}

function scorePillClass(strokes, holePar) {
  if (strokes === 1) return 'ace';
  const d = strokes - holePar;
  if (d <= -2) return 'eagle';
  if (d === -1) return 'birdie';
  if (d === 0) return 'par';
  if (d === 1) return 'bogey';
  return 'over';
}

function startHole(index) {
  cancelHoleAdvance();
  state.holeIndex = index;
  state.strokes = 0;
  state.holeDone = false;
  resetCameraOrbit();
  resetBasketPeek();
  resetBasketSways();
  hideGhostArc();
  showTelemetry(false);
  world.setCourseTheme?.(state.courseId);
  document.body.dataset.course = state.courseId;
  const h = currentHole();
  throwState.lie.set(h.tee[0], 0, h.tee[2]);
  throwState.savedLie.copy(throwState.lie);
  applyShotDefaults(holeDistance(h));
  syncInputsFromState();
  rollWind();
  placeThrowerAtLie();
  throwState.flying = false;
  setControlsEnabled(false);

  syncCourseVisibility(h);
  world.setFocus?.(h.tee[0], h.tee[2]);
  pinLight.position.set(h.basket[0], 1.5 + (h.basketY || 0), h.basket[2]);

  if (settings.skipTour) {
    cancelHoleTour();
    setControlsEnabled(true);
  } else {
    beginHoleTour();
  }
  showHoleCard();
  updatePreview();
  updateHud();
  shadowNeedsUpdate = true;
  if (state.playThrough && state.mode === 'play' && !state.playtest) {
    platform.saveState({
      activeRound: {
        courseId: state.courseId,
        holeIndex: state.holeIndex,
        scores: [...state.scores],
        streak: state.streak,
        playThrough: state.playThrough,
        lastFrom: state.lastFrom,
        lastOnly: state.lastOnly,
      },
    });
  }
}

function showMenu(panel) {
  if (state.tutorial) endTutorial();
  state.mode = 'title';
  state.menuPanel = panel || 'main';
  cancelHoleAdvance();
  state.holeDone = false;
  throwState.flying = false;
  throwState.releasing = false;
  throwState.flight = null;
  resetCameraOrbit();
  resetBasketPeek();
  hideGhostArc();
  showTelemetry(false);
  miniMarker.visible = false;
  state.streak = 0;
  updateStreakUi();
  cancelRecover();
  cancelLanding();
  cancelHoleTour();
  closeCourseMap();
  closeHelpModal();
  closeStatsModal();
  closeSettingsModal();
  closeLiveScorecard();
  if (!COURSES[state.courseId]) state.courseId = 'riverfront';
  hud.classList.add('hidden');
  scorecard.classList.add('hidden');
  holeCard.classList.add('hidden');
  titleScreen.classList.remove('hidden');
  updateBestBadges();
  updateResumeSavedBtn();
  updateTutorialMenuItem();
  syncMenuPreview();
  document.getElementById('menu-main').classList.toggle('hidden', panel !== 'main');
  document.getElementById('menu-course').classList.toggle('hidden', panel !== 'course');
  document.getElementById('menu-holes').classList.toggle('hidden', panel !== 'holes');
}

function startRound(from = 0, onlyOne = false, playtest = false) {
  state.playtest = playtest;
  state.mode = 'play';
  state.playThrough = !onlyOne;
  state.lastFrom = from;
  state.lastOnly = onlyOne;
  state.lastCourseId = state.courseId;
  state.scores = [];
  state.roundRecords = [];
  state.streak = 0;
  updateStreakUi();
  closeCourseMap();
  closeHelpModal();
  closeStatsModal();
  world.setCourseTheme?.(state.courseId);
  world.setTimeOfDay?.(state.timeOfDay);
  music.setTimeOfDay?.(state.timeOfDay);
  const course = activeCourse();
  const mapTitleEl = document.getElementById('map-course-title');
  if (mapTitleEl) {
    mapTitleEl.textContent = `${course.name} · ${course.holes.length} holes · par ${coursePar(course)}`;
  }
  titleScreen.classList.add('hidden');
  scorecard.classList.add('hidden');
  hud.classList.remove('hidden');
  startHole(from);
  resumeAudio();
  if (audioCtx && audioCtx.state === 'running' && !music.isMuted()) {
    music.playCourse(state.courseId);
  }
  updateMusicUi();
}

// Three course stars: a third of the holes under par (−3 on nine holes, the
// outdoor game's bar; −2 on these five-hole courses).
function masterDiff() {
  return -Math.max(1, Math.round(activeHoles().length / 3));
}

function finishRound() {
  cancelHoleAdvance();
  state.mode = 'done';
  liveScorecardOpen = false;
  showTelemetry(false);
  closeCourseMap();
  closeHelpModal();
  const eyebrowEl = scorecard?.querySelector('.eyebrow');
  if (eyebrowEl) eyebrowEl.textContent = 'Round complete';
  document.getElementById('resume-round-btn')?.classList.add('hidden');
  document.getElementById('next-course-btn')?.classList.remove('hidden');
  document.getElementById('replay-btn')?.classList.remove('hidden');
  hud.classList.add('hidden');
  scorecard.classList.remove('hidden');
  const body = document.getElementById('score-body');
  if (body) body.innerHTML = '';
  let strokes = 0;
  let par = 0;
  let birdiesPlus = 0;
  let parsCount = 0;
  let playedCount = 0;
  let starsThisRound = 0;

  const holes = activeHoles();
  const courseNameEl = document.getElementById('score-course-name');
  if (courseNameEl) courseNameEl.textContent = activeCourse().name;

  holes.forEach((h, i) => {
    if (state.scores[i] == null) return;
    const s = state.scores[i];
    playedCount += 1;
    strokes += s;
    par += h.par;
    const d = s - h.par;
    if (s === 1 || d <= -1) birdiesPlus += 1;
    else if (d === 0) parsCount += 1;

    const pillClass = scorePillClass(s, h.par);
    const rec = state.roundRecords[i] || { stars: holeStarsFor(s, h.par), newBest: false, prevBest: null };
    starsThisRound += rec.stars;
    if (body) {
      const tr = document.createElement('tr');
      const tag = rec.newBest && rec.prevBest !== null ? '<b class="new-tag">Best</b>' : '';
      tr.innerHTML = `<td>${h.num} ${h.name}${tag}</td><td>${h.par}</td><td><span class="score-pill ${pillClass}">${s}</span></td><td>${relScore(s, h.par)}</td><td>${starRow(rec.stars)}</td>`;
      body.appendChild(tr);
    }
  });
  const starTotalEl = document.getElementById('star-total');
  if (starTotalEl) starTotalEl.textContent = `${starsThisRound}★`;

  const parTotalEl = document.getElementById('par-total');
  const strokeTotalEl = document.getElementById('stroke-total');
  const relTotalEl = document.getElementById('rel-total');
  const finalLineEl = document.getElementById('final-line');
  if (parTotalEl) parTotalEl.textContent = String(par);
  if (strokeTotalEl) strokeTotalEl.textContent = String(strokes);
  if (relTotalEl) relTotalEl.textContent = relScore(strokes, par);

  const diff = strokes - par;
  if (finalLineEl) {
    finalLineEl.textContent =
      diff === 0 ? 'Even par' : diff < 0 ? `${-diff} under` : `${diff} over par`;
  }

  const scoreStarsEl = document.getElementById('score-stars');
  const scoreStarHintEl = document.getElementById('score-star-hint');
  let celebratedStarWin = false;
  const finishPatch = { activeRound: null };
  if (state.playThrough && state.lastFrom === 0 && playedCount === holes.length) {
    const snap = platform.getSave();
    const prevBest = getCourseBest(state.courseId, snap);
    const isNewBest = prevBest === null || diff < prevBest;
    if (isNewBest) finishPatch.bests = { [state.courseId]: diff };
    const earnedStars = diff <= masterDiff() ? 3 : diff <= 0 ? 2 : 1;
    const prevStars = getCourseStars(state.courseId, snap);
    if (earnedStars > prevStars) finishPatch.stars = { [state.courseId]: earnedStars };
    const stats = loadCareerStats(snap);
    stats.rounds += 1;
    finishPatch.stats = stats;
    finishPatch.courseRounds = { [state.courseId]: getCourseRounds(state.courseId, snap) + 1 };
    finishPatch.bestRounds = { [state.courseId]: holes.map((_, i) => state.scores[i]) };
    platform.saveState(finishPatch, { flush: true });
    platform.submitCourseScore(state.courseId, strokes, par);
    updateBestBadges();
    celebratedStarWin = earnedStars === 3 || isNewBest;
    if (scoreStarsEl) scoreStarsEl.textContent = formatStars(earnedStars);
    if (scoreStarHintEl) {
      scoreStarHintEl.textContent =
        earnedStars === 3
          ? 'Course Mastered! ★★★'
          : earnedStars === 2
            ? `Shoot −${-masterDiff()} or better for ★★★`
            : 'Shoot Even Par or better for ★★';
    }
  } else {
    if (!state.playtest) platform.saveState(finishPatch, { flush: true });
    if (scoreStarsEl) scoreStarsEl.textContent = '';
    if (scoreStarHintEl) scoreStarHintEl.textContent = '';
  }
  music.duck?.(0.45, 1.8);
  music.playStinger?.(celebratedStarWin ? 'star_win' : 'round_complete');
  updateResumeSavedBtn();

  const statBirdiesEl = document.getElementById('stat-birdies');
  const statParsEl = document.getElementById('stat-pars');
  const statBestEl = document.getElementById('stat-best');
  if (statBirdiesEl) statBirdiesEl.textContent = `Birdies+: ${birdiesPlus}`;
  if (statParsEl) statParsEl.textContent = `Pars: ${parsCount}`;
  if (statBestEl) {
    const best = getCourseBest(state.courseId);
    statBestEl.textContent = best !== null ? `Course Best: ${formatRelDiff(best)}` : 'Course Best: —';
  }

  const courseKeys = Object.keys(COURSES);
  const currIdx = courseKeys.indexOf(state.courseId);
  const nextIdx = (currIdx + 1) % courseKeys.length;
  const nextCourse = COURSES[courseKeys[nextIdx]];
  const nextBtn = document.getElementById('next-course-btn');
  if (nextBtn && nextCourse) {
    nextBtn.textContent = `Next course: ${nextCourse.name} →`;
  }
}

// One pending hole transition at a time. Leaving for the menu, restarting or
// starting another hole cancels it, so a late timer can never yank the player
// out of a menu or skip a hole they have already moved past.
let advanceTimer = 0;
let streakStingerTimer = 0;

function cancelHoleAdvance() {
  clearTimeout(advanceTimer);
  advanceTimer = 0;
  clearTimeout(streakStingerTimer);
  streakStingerTimer = 0;
}

function scheduleHoleAdvance(ms) {
  cancelHoleAdvance();
  advanceTimer = setTimeout(() => {
    advanceTimer = 0;
    if (state.mode !== 'play') return;
    if (state.tutorial) {
      tutorialGo('done');
      return;
    }
    if (!state.playThrough || state.holeIndex >= activeHoles().length - 1) finishRound();
    else startHole(state.holeIndex + 1);
  }, ms);
}

function resultName(strokes, par) {
  if (strokes === 1) return 'ACE';
  const d = strokes - par;
  if (d <= -2) return 'EAGLE';
  if (d === -1) return 'BIRDIE';
  if (d === 0) return 'PAR';
  if (d === 1) return 'BOGEY';
  if (d === 2) return 'DOUBLE';
  return `+${d}`;
}

function holeOut() {
  state.holeDone = true;
  throwState.flying = false;
  throwState.releasing = false;
  setControlsEnabled(false);
  const h = currentHole();
  state.scores[state.holeIndex] = state.strokes;
  const scoreDiff = state.strokes - h.par;
  const isAce = state.strokes === 1;
  const launchDist = Math.hypot(
    throwState.launchPos.x - h.basket[0],
    throwState.launchPos.z - h.basket[2]
  );
  const isThrowIn = !isAce && launchDist > 10;

  if (scoreDiff <= -1) {
    state.streak += 1;
  } else {
    state.streak = 0;
  }
  updateStreakUi();

  // Batch activeRound + career stats + hole record into ONE saveState() call
  const snap = platform.getSave();
  const holeRec = computeHoleResult(state.courseId, h, state.strokes, snap);
  state.roundRecords[state.holeIndex] = holeRec;
  if (!state.playtest) {
    const holeOutPatch = {
      stats: computeHoleOutStats(state.strokes, h.par, launchDist, snap),
    };
    if (holeRec.patch) holeOutPatch.holes = holeRec.patch;
    if (state.playThrough && state.mode === 'play') {
      const nextIdx = state.holeIndex + 1;
      holeOutPatch.activeRound = nextIdx < activeHoles().length
        ? {
            courseId: state.courseId,
            holeIndex: nextIdx,
            scores: [...state.scores],
            streak: state.streak,
            playThrough: state.playThrough,
            lastFrom: state.lastFrom,
            lastOnly: state.lastOnly,
          }
        : null;
    }
    platform.saveState(holeOutPatch);
  }
  hideGhostArc();
  const starLine = `${'★'.repeat(holeRec.stars)}${'☆'.repeat(3 - holeRec.stars)}${holeRec.newBest && holeRec.prevBest !== null ? ' · NEW HOLE BEST' : ''}`;

  if (isAce || isThrowIn || scoreDiff <= -1) {
    slowMoT = 0.38;
  }

  const stingerKind =
    isAce ? 'ace'
    : isThrowIn ? 'throw_in'
    : scoreDiff <= -2 ? 'eagle'
    : scoreDiff === -1 ? 'birdie'
    : scoreDiff === 0 ? 'par'
    : null;
  if (stingerKind) {
    music.duck?.(0.45, 1.4);
    music.playStinger?.(stingerKind);
  }
  if (state.streak >= 2 && !isAce) {
    clearTimeout(streakStingerTimer);
    streakStingerTimer = setTimeout(() => {
      streakStingerTimer = 0;
      if (state.mode === 'play') music.playStinger?.('streak');
    }, 380);
  }

  playChains(disc.position);
  particleFX.chainSpark(disc.position, 14);
  if (isAce) {
    showToast('ACE!', 'ace', 2100, starLine);
  } else if (isThrowIn) {
    showToast(`THROW-IN! · ${resultName(state.strokes, h.par)}`, 'throwin', 2000, starLine);
  } else {
    showToast(resultName(state.strokes, h.par), 'good', 1800, starLine);
  }
  // The hole change below drives the transition; just hold the shot.
  watchLanding(1.85, false);
  scheduleHoleAdvance(1900);
}

function beginThrow() {
  const lined = shotBeforeRelease || captureShot();
  shotBeforeRelease = null;
  if (throwBlocked()) return;
  resetCameraOrbit();
  resetBasketPeek();
  if (previewCount >= 2) {
    lastThrowPts.set(previewPts.subarray(0, previewCount * 3));
    lastThrowCount = previewCount;
  }
  hideGhostArc();
  // Launch from the exact point the guide flew from, so the throw is the
  // guide's flight rather than one started a few millimetres away (the guide
  // only re-simulates when the thrower moves a couple of centimetres).
  updatePreview();
  if (previewKey) throwState.launchOrigin.copy(_previewOrigin);
  else predictedReleaseOrigin(throwState.launchOrigin);
  throwState.savedLie.copy(throwState.lie);
  throwState.savedStrokes = state.strokes;
  throwState.savedShot = lined;
  state.strokes += 1;
  poseLive.loft = throwState.loft;
  poseLive.hyzer = throwState.hyzer;
  poseLive.power = throwState.power;
  throwState.releasing = true;
  throwState.releaseT = 0;
  setControlsEnabled(false);
  previewLine.visible = false;
  aimLine.visible = false;
  landMark.visible = false;
  playWhoosh();
}

function launchNow() {
  throwState.flying = true;
  resetTrail();
  releaseDiscToWorld();
  if (Number.isFinite(throwState.launchOrigin.x) && throwState.launchOrigin.y >= 0.4) {
    disc.position.copy(throwState.launchOrigin);
  }
  const f = makeFlight(disc.position);
  throwState.flight = f;
  throwState.flightAcc = 0;
  throwState.stepPrev.copy(f.pos);
  throwState.pos.copy(f.pos);
  throwState.vel.copy(f.vel);
  throwState.launchPos.copy(f.pos);
  throwState.peakY = f.pos.y;
  throwState.flightDist = 0;
  updateTelemetry(0, throwState.peakY, throwState.vel.length());
  showTelemetry(true);
  throwState.lastDry.copy(throwState.lie);
  throwState.prevPos.copy(disc.position);
  throwState.hasPrevPos = true;
  const hz = Math.hypot(f.vel.x, f.vel.z) || 1;
  throwState.camBehind.set(-f.vel.x / hz, 0, -f.vel.z / hz);
  orientFlyingDisc(f);
}

function walkToSafe(from) {
  const h = currentHole();
  const p = clearOfSolids(from.clone(), 0.45);
  const dx = h.tee[0] - p.x;
  const dz = h.tee[2] - p.z;
  const len = Math.hypot(dx, dz) || 1;
  for (let i = 0; i < 50; i++) {
    if (isSafeLie(p.x, p.z)) return p;
    p.x += (dx / len) * 2;
    p.z += (dz / len) * 2;
  }
  return new THREE.Vector3(h.tee[0], 0, h.tee[2]);
}

/**
 * Keeps the camera on the disc after the flight ends, so the skip and the
 * roll-out are watchable instead of being cut away from the instant the disc
 * stops. `settle` is false when something else is already driving the
 * transition, such as holing out.
 */
const landing = { active: false, t: 0, hold: 0, settle: false };

function watchLanding(hold, settle) {
  landing.active = true;
  landing.t = 0;
  landing.hold = hold;
  landing.settle = settle;
}

function cancelLanding() {
  landing.active = false;
}

// --- Stepping out from under trees ---------------------------------------------
// A disc can come to rest under a tree whose branches reach the ground (the
// spruces especially). The player would then stand inside the foliage and the
// camera behind them would show nothing but needles. Instead the player takes
// their stance at the nearest clear spot: in front or to the side, never back.
function isTreeCollider(c) {
  return c.canopyR > 0 && c.h >= 2.4 && c.canopyR > c.r * 1.5;
}

// What spotInsideTree last found in the way: a tree, or a column, table or post.
let _stanceBlocker = null;
function spotInsideTree(x, z) {
  const test = (c) => {
    const dx = x - c.x;
    const dz = z - c.z;
    const d2 = dx * dx + dz * dz;
    const trunk = c.r + 0.5;
    if (d2 < trunk * trunk) {
      _stanceBlocker = c;
      return true;
    }
    if (!isTreeCollider(c)) return false;
    // lowR is the drawn foliage spread at head height (measured in world.js);
    // older colliders without it fall back to the flight canopy radius.
    const cr = (c.lowR != null ? c.lowR : c.canopyR * 1.15) + 0.4;
    if (d2 < cr * cr) {
      _stanceBlocker = c;
      return true;
    }
    return false;
  };
  if (world.queryColliders) {
    let hit = false;
    world.queryColliders(x, z, 6, (c) => {
      if (test(c)) {
        hit = true;
        return true;
      }
      return false;
    });
    return hit;
  }
  return world.colliders.some(test);
}

// The stance and the follow camera (3.6 m back, 1.35 m to the side, facing the
// way you throw: the basket, or the corner of a dogleg) both need open air.
function stanceYaw(x, z) {
  const a = holeAimPoint(currentHole(), { x, z });
  return Math.atan2(a.x - x, a.z - z);
}

function stanceViewBlocked(x, z, yaw = stanceYaw(x, z)) {
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  for (const back of [0, 1.8, 3.6]) {
    const side = (back / 3.6) * 1.35;
    if (spotInsideTree(x - sin * back + cos * side, z - cos * back - sin * side)) return true;
  }
  return false;
}

let stanceBlockedByTree = false;
function clearStance(lie) {
  // Steps of a few metres don't change which way you face; work it out once.
  const yaw = stanceYaw(lie.x, lie.z);
  if (!stanceViewBlocked(lie.x, lie.z, yaw)) return null;
  stanceBlockedByTree = Boolean(_stanceBlocker && isTreeCollider(_stanceBlocker));
  const h = currentHole();
  const distB = Math.hypot(h.basket[0] - lie.x, h.basket[2] - lie.z);
  const toB = new THREE.Vector2(Math.sin(yaw), Math.cos(yaw));
  const ANGLES = 24;
  for (let r = 0.75; r <= 12; r += 0.75) {
    let best = null;
    let bestDot = -Infinity;
    for (let i = 0; i < ANGLES; i++) {
      const a = (i / ANGLES) * Math.PI * 2;
      const ux = Math.cos(a);
      const uz = Math.sin(a);
      const dot = ux * toB.x + uz * toB.y;
      if (dot < -0.35) continue;
      if (r >= distB - 1) continue;
      const x = lie.x + ux * r;
      const z = lie.z + uz * r;
      if (!isSafeLie(x, z) || stanceViewBlocked(x, z, yaw)) continue;
      if (dot > bestDot) {
        bestDot = dot;
        best = new THREE.Vector3(x, 0, z);
      }
    }
    if (best) return best;
  }
  return null;
}

function finishSettle() {
  landing.active = false;
  showTelemetry(false);
  hideGhostArc();
  const stance = clearStance(throwState.lie);
  if (stance) {
    throwState.lie.copy(stance);
    showToast(stanceBlockedByTree ? 'UNDER A TREE' : 'TIGHT SPOT', 'subtle', 1300, 'Stepped out to take your stance');
  }
  applyShotDefaults(
    Math.hypot(
      currentHole().basket[0] - throwState.lie.x,
      currentHole().basket[2] - throwState.lie.z
    )
  );
  syncInputsFromState();
  placeThrowerAtLie();
  setControlsEnabled(true);
  updatePreview();
  updateHud();
  shadowNeedsUpdate = true;
}

function settleLie(reason, label = '') {
  throwState.flying = false;
  throwState.releasing = false;
  if (reason === 'water') {
    state.strokes += 1;
    const body = isInWater(disc.position.x, disc.position.z);
    const where = { fountain: 'IN THE FOUNTAIN', river: 'IN THE RIVER', lagoon: 'IN THE LAGOON' }[body && body.kind] || 'WATER';
    showToast(`${where} · +1`, 'bad', 1400);
    playSplash(disc.position);
    particleFX.splash(disc.position);
    throwState.lie.copy(walkToSafe(throwState.lastDry));
  } else if (reason === 'ob' || reason === 'roof') {
    // Out of bounds: off the course, down on a road, or up on a roof or the
    // upper level. Play on from where it last flew over playable ground.
    state.strokes += 1;
    const what = label || (reason === 'roof' ? 'ON THE ROOF' : 'OUT OF BOUNDS');
    showToast(`${what} · +1`, 'bad', 1500, what === 'OUT OF BOUNDS' ? '' : 'Out of bounds');
    if (reason === 'roof') playThud(disc.position);
    throwState.lie.copy(walkToSafe(throwState.lastDry));
  } else if (reason === 'mando') {
    state.strokes += 1;
    showToast('MISSED MANDO · +1', 'bad', 1600);
    const m = currentHole().mando;
    throwState.lie.set(m[0] - 2.5, 0, m[2] - 2);
  } else {
    throwState.lie.set(disc.position.x, 0, disc.position.z);
    // Room to stand: never inside a wall, a kiosk or a parked car.
    clearOfSolids(throwState.lie, 0.45);
    if (reason === 'ground') {
      const h = currentHole();
      const driveDistM = Math.hypot(
        throwState.lie.x - throwState.launchPos.x,
        throwState.lie.z - throwState.launchPos.z
      );
      recordDrive(feet(driveDistM));
      const dFt = feet(Math.hypot(throwState.lie.x - h.basket[0], throwState.lie.z - h.basket[2]));
      if (dFt <= 10) {
        showToast('PARKED!', 'parked', 1400);
        music.playStinger?.('parked');
      } else if (dFt <= 33) {
        showToast('CIRCLE 1', 'good', 1200);
      } else if (dFt <= 66) {
        showToast('CIRCLE 2', 'good', 1200);
      }
    }
  }

  if (state.strokes >= MAX_STROKES) {
    state.streak = 0;
    updateStreakUi();
    showToast('PICK UP', 'bad', 1400);
    state.scores[state.holeIndex] = MAX_STROKES;
    state.roundRecords[state.holeIndex] = { newBest: false, stars: 0, gained: 0, prevBest: null };
    state.holeDone = true;
    setControlsEnabled(false);
    scheduleHoleAdvance(1500);
    return;
  }

  updateHud();
  // Stay on the disc for a beat before walking the thrower up to it.
  watchLanding(reason === 'ground' ? 1.5 : 1.15, true);
}

function mulliganShot() {
  if (state.mode !== 'play' || isModalOpen() || holeTour.active || throwState.releasing || state.holeDone) return;
  if (state.strokes <= 0 && !throwState.flying && !landing.active) return;
  throwState.flying = false;
  throwState.releasing = false;
  throwState.flight = null;
  cancelLanding();
  cancelRecover();
  resetTrail();
  showTelemetry(false);
  state.strokes = throwState.savedStrokes;
  throwState.lie.copy(throwState.savedLie);
  // Back to the shot you lined up, to throw again or adjust.
  if (throwState.savedShot) {
    Object.assign(throwState, throwState.savedShot);
    clearReleaseReadout();
    applyDiscVisuals();
    syncInputsFromState();
    poseLive.loft = throwState.loft;
    poseLive.hyzer = throwState.hyzer;
    poseLive.power = throwState.power;
  }
  attachDiscToHand();
  placeThrowerAtLie();
  setControlsEnabled(true);
  updatePreview();
  updateHud();
  shadowNeedsUpdate = true;
  showGhostArc();
  showToast('MULLIGAN', 'good', 1600, 'Dashed line: your last throw');
}

const music = createMusicEngine();
music.setMuted(Boolean(platform.getSave()?.settings?.musicMuted));

function updateMusicUi() {
  const btn = hudMusicBtn || document.getElementById('hud-music-btn');
  const label = musicTrackLabel || document.getElementById('music-track-label');
  const track = COURSE_TRACKS?.[state.courseId];
  const title = track?.title || 'Music';
  const muted = music.isMuted();
  if (label) label.textContent = title;
  if (btn) {
    btn.classList.toggle('muted', muted);
    btn.setAttribute('aria-pressed', String(!muted));
    btn.title = muted
      ? 'Music muted · Press N to unmute'
      : `Now playing: ${title} · Press N to mute`;
  }
}

function toggleMusicMute() {
  const nextMuted = !music.isMuted();
  music.setMuted(nextMuted);
  platform.saveState({ settings: { musicMuted: nextMuted } });
  if (!nextMuted) {
    resumeAudio();
  }
  updateMusicUi();
}

let audioCtx = null;
let sfxGain = null;
function sfxDest() {
  return sfxGain || audioCtx.destination;
}
function resumeAudio() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (!sfxGain) {
    sfxGain = audioCtx.createGain();
    sfxGain.gain.setValueAtTime((settings.sfxVol || 80) / 100, audioCtx.currentTime);
    sfxGain.connect(audioCtx.destination);
  }
  if (audioCtx.state === 'suspended') audioCtx.resume();
  music.attach(audioCtx);
  music.setVolume?.((settings.musicVol / 100) * 0.30);
  music.setAmbienceVolume?.(settings.sfxVol / 100);
  if (!music.isMuted()) {
    music.playCourse(state.mode === 'title' && state.menuPanel === 'main' ? 'menu' : state.courseId);
  }
  updateMusicUi();
}

let noiseBuf = null;
function noiseBuffer() {
  if (noiseBuf) return noiseBuf;
  const n = Math.floor(audioCtx.sampleRate * 2);
  noiseBuf = audioCtx.createBuffer(1, n, audioCtx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  return noiseBuf;
}

/** The air over the disc: band-passed noise sweeping up through the pull. */
function playWhisp(t0, dur) {
  const src = audioCtx.createBufferSource();
  src.buffer = noiseBuffer();
  src.loop = true;

  const bp = audioCtx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 1.15;
  bp.frequency.setValueAtTime(380, t0);
  bp.frequency.exponentialRampToValueAtTime(1850, t0 + dur * 0.38);
  bp.frequency.exponentialRampToValueAtTime(300, t0 + dur);

  const hp = audioCtx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 190;

  const g = audioCtx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(0.07, t0 + dur * 0.36);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

  src.connect(bp).connect(hp).connect(g).connect(sfxDest());
  src.start(t0);
  src.stop(t0 + dur + 0.05);
}

/**
 * One ding per turn of the disc. The rate winds up through the pull, peaks at
 * the release and then bleeds away the way the disc's spin does, so the throw
 * reads as something rotating rather than as a single swept tone.
 */
function playSpin(t0, dur) {
  const peak = dur * 0.32;
  const rateAt = (t) =>
    t < peak
      ? THREE.MathUtils.lerp(4.5, 19, THREE.MathUtils.smootherstep(t / peak, 0, 1))
      : 1.6 + 17.4 * Math.pow(0.08, (t - peak) / (dur - peak));

  const step = 1 / 400;
  let phase = 0;
  for (let t = 0; t < dur; t += step) {
    const rate = rateAt(t);
    const prev = phase;
    phase += rate * step;
    if (Math.floor(phase) === Math.floor(prev)) continue;

    const at = t0 + t;
    const hot = THREE.MathUtils.clamp((rate - 2) / 17, 0, 1);
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(760 + hot * 700, at);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(0.014 + hot * 0.018, at + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.07);
    o.connect(g).connect(sfxDest());
    o.start(at);
    o.stop(at + 0.085);
  }
}

function soundDistanceGain(pos) {
  if (!pos || !camera) return 1.0;
  const d = camera.position.distanceTo(pos);
  return THREE.MathUtils.clamp(1.0 - (d - 4) / 110, 0.22, 1.0);
}

// Ambience: a gusting breeze and city sparrows outside; in the mall, the
// steady hum of the air handling.
let ambientBreezeNode = null;
let ambientGain = null;
let nextBirdTime = 3.5;

function startAmbience() {
  if (!audioCtx || ambientBreezeNode) return;
  try {
    const src = audioCtx.createBufferSource();
    src.buffer = noiseBuffer();
    src.loop = true;
    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 340;

    ambientGain = audioCtx.createGain();
    ambientGain.gain.setValueAtTime(0.007, audioCtx.currentTime);

    src.connect(filter).connect(ambientGain).connect(sfxDest());
    src.start();
    ambientBreezeNode = src;
  } catch (_) {}
}

function playSongbird() {
  if (!audioCtx || audioCtx.state !== 'running') return;
  const t0 = audioCtx.currentTime;
  const chirps = 2 + Math.floor(Math.random() * 3);
  const baseFreq = 2200 + Math.random() * 750;
  for (let i = 0; i < chirps; i++) {
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = 'sine';
    const st = t0 + i * (0.09 + Math.random() * 0.04);
    const dur = 0.045 + Math.random() * 0.03;
    const f1 = baseFreq + (Math.random() - 0.3) * 550;
    const f2 = f1 + (Math.random() > 0.5 ? 380 : -320);
    o.frequency.setValueAtTime(f1, st);
    o.frequency.exponentialRampToValueAtTime(f2, st + dur);
    g.gain.setValueAtTime(0.0001, st);
    g.gain.exponentialRampToValueAtTime(0.012, st + dur * 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, st + dur);
    o.connect(g).connect(sfxDest());
    o.start(st);
    o.stop(st + dur + 0.015);
  }
}

// A crow, two or three harsh caws from somewhere off in the trees.
function playCrow() {
  if (!audioCtx || audioCtx.state !== 'running') return;
  const t0 = audioCtx.currentTime;
  const caws = 2 + Math.floor(Math.random() * 2);
  const base = 520 + Math.random() * 160;
  let pan = null;
  if (audioCtx.createStereoPanner) {
    pan = audioCtx.createStereoPanner();
    pan.pan.value = (Math.random() - 0.5) * 1.6;
    pan.connect(sfxDest());
  }
  for (let i = 0; i < caws; i++) {
    const st = t0 + i * (0.36 + Math.random() * 0.1);
    const dur = 0.2 + Math.random() * 0.06;
    const o = audioCtx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(base * 1.12, st);
    o.frequency.exponentialRampToValueAtTime(base * 0.78, st + dur);
    const bp = audioCtx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1300;
    bp.Q.value = 1.6;
    const g = audioCtx.createGain();
    g.gain.setValueAtTime(0.0001, st);
    g.gain.exponentialRampToValueAtTime(0.02, st + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, st + dur);
    o.connect(bp).connect(g).connect(pan || sfxDest());
    o.start(st);
    o.stop(st + dur + 0.02);
  }
}

// Old metal giving in the wind: a slow, low groan.
function playCreak() {
  if (!audioCtx || audioCtx.state !== 'running') return;
  const t0 = audioCtx.currentTime;
  const dur = 0.9 + Math.random() * 0.8;
  const f0 = 90 + Math.random() * 60;
  const o = audioCtx.createOscillator();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(f0, t0);
  o.frequency.linearRampToValueAtTime(f0 * (1.3 + Math.random() * 0.4), t0 + dur * 0.6);
  o.frequency.linearRampToValueAtTime(f0 * 1.1, t0 + dur);
  const bp = audioCtx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 700;
  bp.Q.value = 6;
  const g = audioCtx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(0.012, t0 + dur * 0.3);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(bp).connect(g).connect(sfxDest());
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

let lastAmbientGainT = -1;

// Traffic on the highway over the Riverfront's first tee: a low rumble that
// grows as the camera nears the deck, and now and then a car going over.
const HIGHWAY = SOLIDS.find((s) => s.look === 'overpass') || null;
let trafficGain = null;
let lastTrafficT = -1;
let nextCarTime = 0;

function highwayNearness() {
  if (!HIGHWAY || state.mode !== 'play' || state.courseId !== HIGHWAY.course) return 0;
  const dx = Math.max(0, Math.abs(camera.position.x - HIGHWAY.x) - HIGHWAY.hw);
  const dz = Math.max(0, Math.abs(camera.position.z - HIGHWAY.z) - HIGHWAY.hd);
  return THREE.MathUtils.clamp(1 - Math.hypot(dx, dz) / 80, 0, 1);
}

function startTraffic() {
  const src = audioCtx.createBufferSource();
  src.buffer = noiseBuffer();
  src.loop = true;
  const lp = audioCtx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 160;
  lp.Q.value = 0.7;
  trafficGain = audioCtx.createGain();
  trafficGain.gain.setValueAtTime(0, audioCtx.currentTime);
  src.connect(lp).connect(trafficGain).connect(sfxDest());
  src.start(audioCtx.currentTime, Math.random() * 1.5);
}

function playCarPass(near) {
  const t0 = audioCtx.currentTime;
  const dur = 1.5 + Math.random() * 0.8;
  const src = audioCtx.createBufferSource();
  src.buffer = noiseBuffer();
  const bp = audioCtx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 1.2;
  bp.frequency.setValueAtTime(260, t0);
  bp.frequency.linearRampToValueAtTime(620 + Math.random() * 220, t0 + dur * 0.5);
  bp.frequency.linearRampToValueAtTime(280, t0 + dur);
  const g = audioCtx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(0.05 * near, t0 + dur * 0.5);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  let out = g;
  if (audioCtx.createStereoPanner) {
    const pan = audioCtx.createStereoPanner();
    const side = Math.random() < 0.5 ? -1 : 1;
    pan.pan.setValueAtTime(-0.7 * side, t0);
    pan.pan.linearRampToValueAtTime(0.7 * side, t0 + dur);
    g.connect(pan);
    out = pan;
  }
  src.connect(bp).connect(g);
  out.connect(sfxDest());
  src.start(t0, Math.random());
  src.stop(t0 + dur + 0.05);
}

// Water you can hear: the river lapping at the Riverfront's bank and the
// mall fountain splashing. Each is a loop of filtered noise that fades in as
// the camera comes near (`dist` is metres from the water's edge).
const WATER_SOUNDS = [
  {
    course: 'riverfront',
    range: 45,
    level: 0.04,
    swell: true,
    dist: (x, z) => Math.max(0, z - riverBankZ(x)),
    filters: [['highpass', 140], ['lowpass', 700]],
    gain: null,
  },
  {
    course: 'mall',
    range: 35,
    level: 0.018,
    swell: false,
    dist: (x, z) => Math.max(0, Math.hypot(x - FOUNTAIN.x, z - FOUNTAIN.z) - FOUNTAIN.rx),
    filters: [['highpass', 900], ['lowpass', 6000]],
    gain: null,
  },
  {
    // The park's lagoon: still water, a soft lap at the reeds.
    course: 'park',
    range: 30,
    level: 0.022,
    swell: true,
    dist: (x, z) => Math.max(0, (Math.hypot((x - LAGOON.x) / LAGOON.rx, (z - LAGOON.z) / LAGOON.rz) - 1) * Math.min(LAGOON.rx, LAGOON.rz)),
    filters: [['highpass', 220], ['lowpass', 1100]],
    gain: null,
  },
];

function startWaterLoop(w) {
  const src = audioCtx.createBufferSource();
  src.buffer = noiseBuffer();
  src.loop = true;
  let node = src;
  for (const [type, freq] of w.filters) {
    const f = audioCtx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = 0.6;
    node = node.connect(f);
  }
  w.gain = audioCtx.createGain();
  w.gain.gain.setValueAtTime(0, audioCtx.currentTime);
  node.connect(w.gain).connect(sfxDest());
  src.start(audioCtx.currentTime, Math.random() * 1.5);
}

function tickWaterSounds(t) {
  for (const w of WATER_SOUNDS) {
    const near = state.mode === 'play' && state.courseId === w.course
      ? THREE.MathUtils.clamp(1 - w.dist(camera.position.x, camera.position.z) / w.range, 0, 1)
      : 0;
    if (near > 0 && !w.gain) startWaterLoop(w);
    if (!w.gain) continue;
    // The river comes in slow uneven swells; the fountain holds steady.
    const swell = w.swell ? 0.62 + 0.26 * Math.sin(t * 0.9) + 0.12 * Math.sin(t * 2.3 + 1) : 1;
    w.gain.gain.setTargetAtTime(w.level * near * near * swell, audioCtx.currentTime, 0.3);
  }
}

// --- The mall's machines: the carousel's band organ and the escalators ---------
// The organ plays an original waltz, sixteen bars round and round, louder as
// the camera nears the carousel; the course music steps back while it does.
const ORGAN_BEAT = 60 / 160;
const ORGAN_CHORDS = {
  C: [48, [60, 64, 67]],
  G7: [43, [59, 62, 65]],
  F: [41, [60, 65, 69]],
  D7: [50, [60, 62, 66]],
};
// Each bar: its chord, then the tune as [midi note, beats].
const ORGAN_TUNE = [
  ['C', [[67, 1], [72, 1], [76, 1]]],
  ['C', [[79, 2], [76, 1]]],
  ['G7', [[77, 1], [74, 1], [71, 1]]],
  ['G7', [[74, 3]]],
  ['G7', [[77, 1], [76, 1], [74, 1]]],
  ['G7', [[79, 2], [77, 1]]],
  ['C', [[76, 1], [74, 1], [72, 1]]],
  ['C', [[72, 3]]],
  ['F', [[81, 2], [79, 1]]],
  ['F', [[77, 1], [76, 1], [77, 1]]],
  ['C', [[79, 2], [76, 1]]],
  ['C', [[72, 3]]],
  ['D7', [[78, 1], [81, 1], [78, 1]]],
  ['G7', [[79, 1], [77, 1], [74, 1]]],
  ['C', [[76, 1], [74, 1], [76, 1]]],
  ['C', [[72, 3]]],
];
// Where the music comes from: the mall's carousel, and in the park a
// calliope left running in the ticket shed by the wheel, worn out of tune.
const ORGAN_SOURCES = {
  mall: { x: CAROUSEL.x, z: CAROUSEL.z, r: CAROUSEL.roofR, range: 40, level: 0.2, worn: false },
  park: { x: WHEEL.x + 16, z: WHEEL.z - 8, r: 2, range: 46, level: 0.12, worn: true },
};
const organ = { gain: null, next: 0, bar: 0, zone: 1, worn: false };
const midiHz = (m) => 440 * Math.pow(2, (m - 69) / 12);

function organNote(freq, t, dur, level, type) {
  // A worn calliope drops a note now and then, and every pipe is off pitch.
  if (organ.worn && Math.random() < 0.14) return;
  const o = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(organ.worn ? freq * Math.pow(2, (Math.random() - 0.5) * 0.06) : freq, t);
  if (organ.worn) o.frequency.linearRampToValueAtTime(freq * 0.985, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(level, t + 0.012);
  g.gain.setValueAtTime(level, t + Math.max(0.02, dur - 0.05));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(organ.gain);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function scheduleOrganBar(bar, t0) {
  const [chordName, tune] = ORGAN_TUNE[bar];
  const [root, chord] = ORGAN_CHORDS[chordName];
  // Oom-pah-pah: the bass on the first beat, the chord on the other two.
  organNote(midiHz(root), t0, ORGAN_BEAT * 0.9, 0.22, 'triangle');
  for (const beat of [1, 2]) {
    for (const m of chord) organNote(midiHz(m), t0 + beat * ORGAN_BEAT, ORGAN_BEAT * 0.42, 0.05, 'square');
  }
  // The tune on reedy pipes, with a flute pipe an octave over them.
  let at = t0;
  for (const [m, beats] of tune) {
    const dur = beats * ORGAN_BEAT * 0.94;
    organNote(midiHz(m), at, dur, 0.09, 'square');
    organNote(midiHz(m + 12), at, dur, 0.06, 'sine');
    at += beats * ORGAN_BEAT;
  }
}

function carouselNearness() {
  const src = ORGAN_SOURCES[state.courseId];
  if (state.mode !== 'play' || !src) return 0;
  const d = Math.max(0, Math.hypot(camera.position.x - src.x, camera.position.z - src.z) - src.r);
  return THREE.MathUtils.clamp(1 - d / src.range, 0, 1);
}

function tickCarouselOrgan() {
  const near = carouselNearness();
  const zone = 1 - 0.7 * near;
  if (Math.abs(zone - organ.zone) > 0.02 || (zone === 1 && organ.zone !== 1)) {
    organ.zone = zone;
    music.setZoneLevel?.(zone);
  }
  const now = audioCtx.currentTime;
  if (near <= 0) {
    if (organ.gain) organ.gain.gain.setTargetAtTime(0, now, 0.3);
    organ.next = 0;
    return;
  }
  if (!organ.gain) {
    organ.gain = audioCtx.createGain();
    organ.gain.gain.setValueAtTime(0, now);
    const lp = audioCtx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2600;
    organ.gain.connect(lp).connect(sfxDest());
  }
  const src = ORGAN_SOURCES[state.courseId];
  organ.worn = src.worn;
  organ.gain.gain.setTargetAtTime(src.level * near * near, now, 0.3);
  // Pick up where the tune would be, as if it had been playing all along.
  if (organ.next < now) {
    const barLen = 3 * ORGAN_BEAT;
    organ.bar = Math.floor(now / barLen) % ORGAN_TUNE.length;
    organ.next = Math.ceil(now / barLen) * barLen;
  }
  while (organ.next < now + 0.6) {
    scheduleOrganBar(organ.bar, organ.next);
    organ.bar = (organ.bar + 1) % ORGAN_TUNE.length;
    organ.next += 3 * ORGAN_BEAT;
  }
}

// An escalator: the motor's low hum and a step tread going over the comb
// plate, 1.25 a second at 0.5 m/s, heard within a few metres.
const ESC_RANGE = 22;
const escalatorHum = { gain: null, nextTick: 0 };

function escalatorNearness() {
  if (state.mode !== 'play' || state.courseId !== 'mall') return 0;
  let d = Infinity;
  for (const e of ESCALATORS) {
    const dx = Math.max(0, e.x0 - camera.position.x, camera.position.x - e.x1);
    const dz = Math.max(0, e.z0 - camera.position.z, camera.position.z - e.z1);
    d = Math.min(d, Math.hypot(dx, dz));
  }
  return THREE.MathUtils.clamp(1 - d / ESC_RANGE, 0, 1);
}

function escalatorTread(t, level) {
  const src = audioCtx.createBufferSource();
  src.buffer = noiseBuffer();
  const bp = audioCtx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 1800;
  bp.Q.value = 2;
  const g = audioCtx.createGain();
  g.gain.setValueAtTime(level, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
  src.connect(bp).connect(g).connect(sfxDest());
  src.start(t, Math.random());
  src.stop(t + 0.07);
}

function tickEscalators() {
  const near = escalatorNearness();
  const now = audioCtx.currentTime;
  if (near <= 0 && !escalatorHum.gain) return;
  if (!escalatorHum.gain) {
    const src = audioCtx.createBufferSource();
    src.buffer = noiseBuffer();
    src.loop = true;
    const bp = audioCtx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 150;
    bp.Q.value = 1.4;
    escalatorHum.gain = audioCtx.createGain();
    escalatorHum.gain.gain.setValueAtTime(0, now);
    src.connect(bp).connect(escalatorHum.gain).connect(sfxDest());
    src.start(now, Math.random() * 1.5);
  }
  escalatorHum.gain.gain.setTargetAtTime(0.05 * near * near, now, 0.3);
  if (near <= 0.25) {
    escalatorHum.nextTick = 0;
    return;
  }
  // Treads on the beat of the steps (0.4 m at 0.5 m/s), scheduled ahead.
  if (escalatorHum.nextTick < now) escalatorHum.nextTick = now + 0.05;
  while (escalatorHum.nextTick < now + 0.4) {
    escalatorTread(escalatorHum.nextTick, 0.012 * near * near);
    escalatorHum.nextTick += 0.8;
  }
}

function tickTraffic(t) {
  if (t - lastTrafficT < 0.1) return;
  lastTrafficT = t;
  tickWaterSounds(t);
  tickCarouselOrgan();
  tickEscalators();
  const near = highwayNearness();
  if (near > 0 && !trafficGain) startTraffic();
  if (trafficGain) trafficGain.gain.setTargetAtTime(0.045 * near * near, audioCtx.currentTime, 0.4);
  if (near < 0.35) {
    nextCarTime = Math.max(nextCarTime, t + 0.8);
  } else if (t > nextCarTime) {
    nextCarTime = t + 2.5 + Math.random() * 5;
    playCarPass(near);
  }
}

function tickAmbientSounds(t) {
  if (!audioCtx || audioCtx.state !== 'running') return;
  if (!ambientBreezeNode) startAmbience();

  if (ambientGain && t - lastAmbientGainT >= 0.1) {
    lastAmbientGainT = t;
    const mod = activeCourse().indoor ? 0.0055 : 0.006 + Math.sin(t * 0.35) * 0.003 + Math.sin(t * 0.8) * 0.002;
    ambientGain.gain.setValueAtTime(mod, audioCtx.currentTime);
  }

  if (t > nextBirdTime) {
    nextBirdTime = t + 5.5 + Math.random() * 6.5;
    // City sparrows outside; none in the mall; crows over the old park.
    if (state.courseId === 'park') {
      if (Math.random() < 0.6) playCrow();
      else playCreak();
    } else if (!activeCourse().indoor) playSongbird();
  }
  tickTraffic(t);
}

function playWhoosh() {
  if (!audioCtx) return;
  // Runs past the release so the spin-down is audible once the disc is gone.
  const dur = throwDuration() + 1.15;
  const t0 = audioCtx.currentTime;
  playWhisp(t0, dur);
  playSpin(t0, dur);
}

function playChains(pos) {
  if (!audioCtx) return;
  const dg = soundDistanceGain(pos);
  // Authentic multi-link metallic chain impact across 8 staggered harmonics
  const harmonics = [440, 680, 890, 1120, 1450, 1780, 2150, 2480];
  const t0 = audioCtx.currentTime;
  for (let i = 0; i < harmonics.length; i++) {
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = i % 2 === 0 ? 'triangle' : 'sine';
    const t = t0 + i * 0.025 + Math.random() * 0.015;
    const freq = harmonics[i] * (0.95 + Math.random() * 0.1);
    o.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.05 * dg, t);
    g.gain.exponentialRampToValueAtTime(0.001 * dg, t + 0.35 + Math.random() * 0.15);
    o.connect(g).connect(sfxDest());
    o.start(t);
    o.stop(t + 0.55);
  }
}

function playBandClang(pos) {
  if (!audioCtx) return;
  const dg = soundDistanceGain(pos);
  const t0 = audioCtx.currentTime;
  for (const f of [320, 840, 1380]) {
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(f, t0);
    g.gain.setValueAtTime(0.07 * dg, t0);
    g.gain.exponentialRampToValueAtTime(0.001 * dg, t0 + 0.45);
    o.connect(g).connect(sfxDest());
    o.start(t0);
    o.stop(t0 + 0.48);
  }
}

function playCagePing(pos) {
  if (!audioCtx) return;
  const dg = soundDistanceGain(pos);
  const t0 = audioCtx.currentTime;
  for (const f of [520, 1180]) {
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(f, t0);
    g.gain.setValueAtTime(0.05 * dg, t0);
    g.gain.exponentialRampToValueAtTime(0.001 * dg, t0 + 0.25);
    o.connect(g).connect(sfxDest());
    o.start(t0);
    o.stop(t0 + 0.28);
  }
}

function playRustle() {
  if (!audioCtx) return;
  const src = audioCtx.createBufferSource();
  src.buffer = noiseBuffer();
  const bp = audioCtx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 1400;
  bp.Q.value = 2.0;
  const g = audioCtx.createGain();
  const t0 = audioCtx.currentTime;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(0.045, t0 + 0.05);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.32);
  src.connect(bp).connect(g).connect(sfxDest());
  src.start(t0);
  src.stop(t0 + 0.35);
}

// The disc meeting what it lands on: a plastic clack and a short scrape on
// tile or concrete, a soft skid on grass, a knock or a clang on a bench, a
// table or a car roof.
function playTouchdown(pos, speed, topMat) {
  if (!audioCtx) return;
  if (topMat) {
    playWallHit(pos, topMat, Math.max(2, speed * 0.7));
    return;
  }
  const surf = getSurfaceType(pos.x, pos.z);
  if (surf !== 'tile' && surf !== 'concrete') {
    playTurfSkid();
    return;
  }
  const dg = soundDistanceGain(pos) * THREE.MathUtils.clamp(speed / 10, 0.3, 1);
  const t0 = audioCtx.currentTime;
  const bright = surf === 'tile';
  const clack = audioCtx.createBufferSource();
  clack.buffer = noiseBuffer();
  const bp = audioCtx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = bright ? 2600 : 1600;
  bp.Q.value = 2;
  const g = audioCtx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(0.07 * dg, t0 + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.09);
  clack.connect(bp).connect(g).connect(sfxDest());
  clack.start(t0);
  clack.stop(t0 + 0.1);
  const scrape = audioCtx.createBufferSource();
  scrape.buffer = noiseBuffer();
  const hp = audioCtx.createBiquadFilter();
  hp.type = 'bandpass';
  hp.frequency.value = bright ? 3600 : 2400;
  hp.Q.value = 0.9;
  const g2 = audioCtx.createGain();
  g2.gain.setValueAtTime(0.0001, t0 + 0.02);
  g2.gain.exponentialRampToValueAtTime(0.022 * dg, t0 + 0.05);
  g2.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.24);
  scrape.connect(hp).connect(g2).connect(sfxDest());
  scrape.start(t0 + 0.02, Math.random());
  scrape.stop(t0 + 0.26);
}

function playTurfSkid() {
  if (!audioCtx) return;
  const src = audioCtx.createBufferSource();
  src.buffer = noiseBuffer();
  const lp = audioCtx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 950;
  const g = audioCtx.createGain();
  const t0 = audioCtx.currentTime;
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(0.035, t0 + 0.03);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.25);
  src.connect(lp).connect(g).connect(sfxDest());
  src.start(t0);
  src.stop(t0 + 0.28);
}

function playSplash(pos) {
  if (!audioCtx) return;
  const dg = soundDistanceGain(pos);
  const o = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(180, audioCtx.currentTime);
  o.frequency.exponentialRampToValueAtTime(40, audioCtx.currentTime + 0.4);
  g.gain.setValueAtTime(0.06 * dg, audioCtx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001 * dg, audioCtx.currentTime + 0.4);
  o.connect(g).connect(sfxDest());
  o.start();
  o.stop(audioCtx.currentTime + 0.42);
}

// Grit colour knocked off each material.
const MAT_DUST = {
  concrete: [0.72, 0.7, 0.66],
  stone: [0.78, 0.74, 0.66],
  brick: [0.62, 0.36, 0.28],
  glass: [0.86, 0.94, 0.98],
  metal: [0.8, 0.8, 0.82],
  fence: [0.74, 0.76, 0.78],
  wood: [0.52, 0.38, 0.24],
  car: [0.82, 0.82, 0.84],
};

// What a wall, ceiling or low box sounds like when the disc hits it.
function playWallHit(pos, mat, speed = 8) {
  if (!audioCtx) return;
  const dg = soundDistanceGain(pos) * THREE.MathUtils.clamp(speed / 12, 0.25, 1.1);
  const t0 = audioCtx.currentTime;
  if (mat === 'fence') {
    playCagePing(pos);
  } else if (mat === 'metal' || mat === 'car') {
    for (const fr of mat === 'car' ? [190, 410, 760] : [260, 690, 1240]) {
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(fr, t0);
      g.gain.setValueAtTime(0.05 * dg, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + (mat === 'car' ? 0.22 : 0.38));
      o.connect(g).connect(sfxDest());
      o.start(t0);
      o.stop(t0 + 0.4);
    }
  } else if (mat === 'glass') {
    for (const fr of [1850, 2780]) {
      const o = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(fr, t0);
      g.gain.setValueAtTime(0.035 * dg, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.3);
      o.connect(g).connect(sfxDest());
      o.start(t0);
      o.stop(t0 + 0.32);
    }
  }
  // Every hit has a body: a short knock, darker for stone and concrete.
  const src = audioCtx.createBufferSource();
  src.buffer = noiseBuffer();
  const bp = audioCtx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = mat === 'glass' ? 2400 : mat === 'wood' ? 900 : mat === 'metal' ? 1500 : 520;
  bp.Q.value = 1.4;
  const g = audioCtx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(0.09 * dg, t0 + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.14);
  src.connect(bp).connect(g).connect(sfxDest());
  src.start(t0);
  src.stop(t0 + 0.16);
}

function solidHitEffects(hit, speed) {
  if (speed < 1.2 && hit.kind !== 'ceiling') return;
  const mat = hit.solid.mat;
  playWallHit(throwState.pos, mat, speed);
  shakeAmt = Math.max(shakeAmt, speed > 10 ? 0.16 : 0.09);
  const [r, g, b] = MAT_DUST[mat] || MAT_DUST.concrete;
  const n = hit.kind === 'ceiling' ? { x: 0, z: 0 } : { x: hit.nx, z: hit.nz };
  particleFX.dustBurst(throwState.pos, n, hit.kind === 'side' ? 9 : 5, r, g, b);
  if (hit.kind === 'ceiling') showToast('OFF THE CEILING', 'bad', 800);
}

function playThud(pos) {
  if (!audioCtx) return;
  const dg = soundDistanceGain(pos);
  const o = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  o.type = 'square';
  o.frequency.setValueAtTime(90, audioCtx.currentTime);
  g.gain.setValueAtTime(0.04 * dg, audioCtx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001 * dg, audioCtx.currentTime + 0.12);
  o.connect(g).connect(sfxDest());
  o.start();
  o.stop(audioCtx.currentTime + 0.13);
}

function syncInputsFromState() {
  angleInput.value = String(throwState.angle);
  loftInput.value = String(throwState.loft);
  hyzerInput.value = String(throwState.hyzer);
  powerInput.value = String(throwState.power);
}

function onAimChange() {
  throwState.angle = Math.round(Number(angleInput.value) * 10) / 10;
  throwState.loft = Number(loftInput.value);
  throwState.hyzer = Number(hyzerInput.value);
  throwState.power = Number(powerInput.value);
  if (!throwState.flying) {
    thrower.rotation.y = facingYaw();
    poseThrower(0);
    updatePreview();
    shadowNeedsUpdate = true;
  }
  updateHud();
}

angleInput.addEventListener('input', onAimChange);
loftInput.addEventListener('input', onAimChange);
hyzerInput.addEventListener('input', onAimChange);
powerInput.addEventListener('input', onAimChange);
const SLIDER_CONTROL_MAP = {
  'arm-angle': 'aim',
  'throw-loft': 'loft',
  'disc-angle': 'hyzer',
  power: 'power',
};
const HOLD_REPEAT_DELAY = 0.22; // seconds before click-and-hold transitions into smooth sweep
const heldStepper = { control: null, dir: 0, heldSec: 0, button: null, pointerId: null };
const heldZoom = { dir: 0, heldSec: 0, button: null, pointerId: null };

function stopHeldStepper() {
  const btn = heldStepper.button;
  if (btn && heldStepper.pointerId !== null) {
    try { btn.releasePointerCapture(heldStepper.pointerId); } catch (_) {}
  }
  if (btn) {
    btn.classList.remove('is-held');
    setTimeout(() => { btn._handledPointerDown = false; }, 0);
  }
  heldStepper.control = null;
  heldStepper.dir = 0;
  heldStepper.heldSec = 0;
  heldStepper.button = null;
  heldStepper.pointerId = null;
}

function stopHeldZoom() {
  const btn = heldZoom.button;
  if (btn && heldZoom.pointerId !== null) {
    try { btn.releasePointerCapture(heldZoom.pointerId); } catch (_) {}
  }
  if (btn) {
    btn.classList.remove('is-held');
    setTimeout(() => { btn._handledPointerDown = false; }, 0);
  }
  heldZoom.dir = 0;
  heldZoom.heldSec = 0;
  heldZoom.button = null;
  heldZoom.pointerId = null;
}

function stepSliderButton(button, shiftKey = false) {
  const input = document.getElementById(button.dataset.slider);
  if (!input || input.disabled) return false;
  const count = shiftKey ? 5 : 1;
  if (Number(button.dataset.direction) < 0) input.stepDown(count);
  else input.stepUp(count);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  return true;
}

sliderStepButtons.forEach((button) => {
  button.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || button.disabled) return;
    e.preventDefault();
    button._handledPointerDown = true;
    if (!stepSliderButton(button, e.shiftKey)) return;
    stopHeldStepper();
    const control = SLIDER_CONTROL_MAP[button.dataset.slider] || null;
    const dir = Number(button.dataset.direction) < 0 ? -1 : 1;
    if (control) {
      heldStepper.control = control;
      heldStepper.dir = dir;
      heldStepper.heldSec = 0;
      heldStepper.button = button;
      heldStepper.pointerId = e.pointerId;
      button.classList.add('is-held');
      try { button.setPointerCapture(e.pointerId); } catch (_) {}
    }
  });
  button.addEventListener('pointerup', stopHeldStepper);
  button.addEventListener('pointercancel', stopHeldStepper);
  button.addEventListener('lostpointercapture', stopHeldStepper);
  button.addEventListener('click', (e) => {
    if (button._handledPointerDown) {
      button._handledPointerDown = false;
      return;
    }
    stepSliderButton(button, e.shiftKey);
  });
});
window.addEventListener('blur', () => {
  stopHeldStepper();
  stopHeldZoom();
});
throwBtn.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  e.preventDefault();
  try { throwBtn.setPointerCapture(e.pointerId); } catch (_) {}
  startCharge();
});
throwBtn.addEventListener('pointerup', releaseCharge);
throwBtn.addEventListener('pointercancel', cancelCharge);
throwBtn.addEventListener('keydown', (e) => {
  // Enter/Space on the focused button are handled by the window key handler.
  if (e.code === 'Space' || e.code === 'Enter') e.preventDefault();
});
const holeList = document.getElementById('hole-list');
// Draws each course's routing as a little trail-map sketch on its menu card:
// fairway lines from tee to basket, numbered tee markers and basket rings.
function renderCourseSketches() {
  const W = 220;
  const H = 120;
  const pad = 14;
  document.querySelectorAll('[data-sketch-for]').forEach((el) => {
    const course = COURSES[el.dataset.sketchFor];
    if (!course) return;
    const pts = [];
    course.holes.forEach((h) => {
      pts.push(h.tee, h.basket);
      if (h.corner) pts.push(h.corner);
    });
    const xs = pts.map((p) => p[0]);
    const zs = pts.map((p) => p[2]);
    const minX = Math.min(...xs);
    const minZ = Math.min(...zs);
    const spanX = Math.max(1, Math.max(...xs) - minX);
    const spanZ = Math.max(1, Math.max(...zs) - minZ);
    const k = Math.min((W - pad * 2) / spanX, (H - pad * 2) / spanZ);
    const ox = (W - spanX * k) / 2;
    const oy = (H - spanZ * k) / 2;
    // North up, x right-to-left: the same way round as the 3D view and the maps.
    const P = (p) => [(W - ox - (p[0] - minX) * k).toFixed(1), (H - oy - (p[2] - minZ) * k).toFixed(1)];
    let lines = '';
    let marks = '';
    course.holes.forEach((h) => {
      const t = P(h.tee);
      const b = P(h.basket);
      const via = h.corner ? ` L${P(h.corner).join(' ')}` : '';
      lines += `<path d="M${t.join(' ')}${via} L${b.join(' ')}" />`;
      marks += `<circle class="sk-pin" cx="${b[0]}" cy="${b[1]}" r="3.2" />`;
      marks += `<g class="sk-tee"><rect x="${t[0] - 5}" y="${t[1] - 5}" width="10" height="10" rx="2" /><text x="${t[0]}" y="${Number(t[1]) + 3}">${h.num}</text></g>`;
    });
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet"><g class="sk-lines">${lines}</g>${marks}</svg>`;
  });
}
renderCourseSketches();

function renderHoleMenu() {
  const course = activeCourse();
  const selNameEl = document.getElementById('selected-course-name');
  const selMetaEl = document.getElementById('selected-course-meta');
  if (selNameEl) selNameEl.textContent = course.name;
  if (selMetaEl) {
    selMetaEl.textContent = `${course.location ? course.location + ' · ' : ''}${course.holes.length} holes · par ${coursePar(course)}`;
  }
  const snap = platform.getSave();
  const recEl = document.getElementById('course-record');
  if (recEl) {
    const p = courseProgress(state.courseId, snap);
    const bestRound = getBestRound(state.courseId, snap);
    const bestTxt = p.best !== null
      ? `${formatRelDiff(p.best)}${bestRound ? ` (${bestRound.reduce((a, b) => a + b, 0)})` : ''}`
      : '—';
    recEl.innerHTML = `
      <span class="rec-item"><span class="kicker">Best round</span><strong>${bestTxt}</strong></span>
      <span class="rec-item"><span class="kicker">Rounds</span><strong>${p.rounds}</strong></span>
      <span class="rec-item"><span class="kicker">Round stars</span><strong>${starRow(p.roundStars)}</strong></span>
      <span class="rec-item"><span class="kicker">Hole stars</span><strong>${p.holeStars}<small>/${p.maxHole}</small></strong></span>`;
  }
  if (!holeList) return;
  holeList.innerHTML = '';
  course.holes.forEach((h, i) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'hole-pick';
    const rec = getHoleRecord(state.courseId, h.num, snap);
    const bestMark = rec.best !== null
      ? `<span class="hp-best"><span class="score-pill ${scorePillClass(rec.best, h.par)}">${rec.best}</span></span>`
      : '<span class="hp-best hp-unplayed">—</span>';
    btn.classList.toggle('done', rec.best !== null);
    btn.innerHTML = `<span class="hp-num">${h.num}</span><span class="hn">${h.name}</span><span class="hm"><b>Par ${h.par}</b>${feet(holeLength(h))} ft</span>${bestMark}<span class="hp-stars">${starRow(rec.stars)}</span>`;
    btn.title = h.blurb || h.name;
    btn.addEventListener('click', () => startRound(i, true));
    holeList.appendChild(btn);
  });
}

const menuCourseContainer = document.getElementById('menu-course');
if (menuCourseContainer) {
  menuCourseContainer.addEventListener('click', (e) => {
    const button = e.target.closest('.course-pick');
    if (!button) return;
    const cid = button.dataset.course;
    if (cid && COURSES[cid]) {
      state.courseId = cid;
    }
    resumeAudio();
    renderHoleMenu();
    showMenu('holes');
  });
}

document.getElementById('start-game-btn')?.addEventListener('click', () => {
  resumeAudio();
  showMenu('course');
});
(resumeSavedBtn || document.getElementById('resume-saved-btn'))?.addEventListener('click', resumeSavedRound);
document.getElementById('back-main-btn')?.addEventListener('click', () => showMenu('main'));
document.getElementById('back-course-btn')?.addEventListener('click', () => showMenu('course'));
document.getElementById('play-full-btn')?.addEventListener('click', () => startRound(0, false));
const nextCourseBtn = document.getElementById('next-course-btn');
if (nextCourseBtn) {
  nextCourseBtn.addEventListener('click', () => {
    const courseKeys = Object.keys(COURSES);
    const currIdx = courseKeys.indexOf(state.courseId);
    const nextIdx = (currIdx + 1) % courseKeys.length;
    state.courseId = courseKeys[nextIdx];
    state.lastCourseId = state.courseId;
    state.lastFrom = 0;
    state.lastOnly = false;
    startRound(0, false);
  });
}
document.getElementById('replay-btn')?.addEventListener('click', () => {
  state.courseId = state.lastCourseId;
  startRound(state.lastFrom, state.lastOnly);
});
document.getElementById('score-menu-btn')?.addEventListener('click', () => {
  liveScorecardOpen = false;
  showMenu('main');
});
document.getElementById('resume-round-btn')?.addEventListener('click', closeLiveScorecard);
const scoreChipEl = document.querySelector('#topbar .chip.scores');
if (scoreChipEl) {
  scoreChipEl.addEventListener('click', toggleLiveScorecard);
  scoreChipEl.addEventListener('keydown', (e) => {
    if (e.code === 'Enter' || e.code === 'Space') {
      e.preventDefault();
      toggleLiveScorecard();
    }
  });
}
document.getElementById('hud-menu-btn')?.addEventListener('click', () => showMenu('main'));

// Course Overview Map & Controls Help Modal buttons
const mapBtnEl = hudMapBtn || document.getElementById('hud-map-btn');
if (mapBtnEl) mapBtnEl.addEventListener('click', toggleCourseMap);
const closeMapBtnEl = closeMapBtn || document.getElementById('close-map-btn');
if (closeMapBtnEl) closeMapBtnEl.addEventListener('click', closeCourseMap);
if (minimap) minimap.addEventListener('click', openCourseMap);
if (courseMapEl) {
  courseMapEl.addEventListener('click', (e) => {
    if (e.target === courseMapEl) closeCourseMap();
  });
}

const helpBtnEl = hudHelpBtn || document.getElementById('hud-help-btn');
if (helpBtnEl) helpBtnEl.addEventListener('click', toggleHelpModal);
document.getElementById('title-help-btn')?.addEventListener('click', openHelpModal);
document.getElementById('title-settings-btn')?.addEventListener('click', openSettingsModal);
const openStatsBtnEl = openStatsBtn || document.getElementById('open-stats-btn');
if (openStatsBtnEl) openStatsBtnEl.addEventListener('click', openStatsModal);
const closeStatsBtnEl = closeStatsBtn || document.getElementById('close-stats-btn');
if (closeStatsBtnEl) closeStatsBtnEl.addEventListener('click', closeStatsModal);
if (statsModalEl) {
  statsModalEl.addEventListener('click', (e) => {
    if (e.target === statsModalEl) closeStatsModal();
  });
}

document.querySelectorAll('.opt-pill[data-tod]').forEach((btn) => {
  btn.addEventListener('click', () => setTimeOfDay(btn.dataset.tod, true));
});
document.querySelectorAll('.opt-pill[data-wind]').forEach((btn) => {
  btn.addEventListener('click', () => setWindMode(btn.dataset.wind, true));
});

const settingsBtnEl = hudSettingsBtn || document.getElementById('hud-settings-btn');
if (settingsBtnEl) settingsBtnEl.addEventListener('click', toggleSettingsModal);
const closeSettingsBtnEl = closeSettingsBtn || document.getElementById('close-settings-btn');
if (closeSettingsBtnEl) closeSettingsBtnEl.addEventListener('click', closeSettingsModal);
if (settingsModalEl) {
  settingsModalEl.addEventListener('click', (e) => {
    if (e.target === settingsModalEl) closeSettingsModal();
  });
}

optMusicVolIn?.addEventListener('input', (e) => {
  settings.musicVol = Number(e.target.value);
  applyAudioSettings();
});
optMusicVolIn?.addEventListener('change', saveSettings);
optSfxVolIn?.addEventListener('input', (e) => {
  settings.sfxVol = Number(e.target.value);
  applyAudioSettings();
});
optSfxVolIn?.addEventListener('change', saveSettings);
optCamSensIn?.addEventListener('input', (e) => {
  settings.camSens = Number(e.target.value);
  applyCamSensSetting();
});
optCamSensIn?.addEventListener('change', saveSettings);
document.querySelectorAll('.opt-pill[data-controls]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const wasPro = settings.proControls;
    settings.proControls = btn.dataset.controls === 'pro';
    applySettings();
    saveSettings();
    if (wasPro !== settings.proControls && state.mode === 'play' && !throwState.flying && !throwState.releasing) {
      // Re-plan the shot for the new control set (simple mode only knows 3 discs).
      applyShotDefaults(Math.hypot(currentHole().basket[0] - throwState.lie.x, currentHole().basket[2] - throwState.lie.z));
      syncInputsFromState();
      poseThrower(0);
      updateHud();
      updatePreview();
    }
    if (typeof music !== 'undefined' && music) music.playUiClick?.('mode');
  });
});
document.querySelectorAll('.opt-pill[data-quality]').forEach((btn) => {
  btn.addEventListener('click', () => {
    settings.quality = btn.dataset.quality;
    applySettings();
    saveSettings();
    if (typeof music !== 'undefined' && music) music.playUiClick?.('mode');
  });
});

const musicBtnEl = hudMusicBtn || document.getElementById('hud-music-btn');
if (musicBtnEl) musicBtnEl.addEventListener('click', toggleMusicMute);
const rethrowBtnEl = hudRethrowBtn || document.getElementById('hud-rethrow-btn');
if (rethrowBtnEl) rethrowBtnEl.addEventListener('click', mulliganShot);

const discBagEl = document.getElementById('disc-bag');
if (discBagEl) {
  discBagEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.disc-btn[data-disc]');
    if (!btn || throwState.flying || throwState.releasing) return;
    setDiscId(btn.dataset.disc, true);
  });
}

document.querySelectorAll('.style-btn[data-hand]').forEach((btn) => {
  btn.addEventListener('click', () => {
    if (throwState.flying || throwState.releasing) return;
    setThrowHand(btn.dataset.hand, true);
  });
});
const closeHelpBtnEl = closeHelpBtn || document.getElementById('close-help-btn');
if (closeHelpBtnEl) closeHelpBtnEl.addEventListener('click', closeHelpModal);
if (helpModalEl) {
  helpModalEl.addEventListener('click', (e) => {
    if (e.target === helpModalEl) closeHelpModal();
  });
}

function syncCamButtons() {
  const freeBtn = camFreeBtn || document.getElementById('cam-free-btn');
  if (freeBtn) freeBtn.classList.toggle('active', camOrbit.active);
  const peekBtn = camPeekBtn || document.getElementById('cam-peek-btn');
  if (peekBtn) peekBtn.classList.toggle('active', camPeek.active);
}

function resetBasketPeek() {
  if (!camPeek.active) return;
  camPeek.active = false;
  syncCamButtons();
}

function toggleBasketPeek() {
  if (state.mode !== 'play' || throwState.flying || throwState.releasing) return;
  if (holeTour.active) {
    cancelHoleTour();
    setControlsEnabled(true);
    updatePreview();
  }
  if (camPeek.active) {
    camPeek.active = false;
  } else {
    camOrbit.active = false;
    camPeek.active = true;
  }
  syncCamButtons();
}

function getTrajectoryBounds() {
  if (previewCount >= 2) {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (let i = 0; i < previewCount; i++) {
      const px = previewPts[i * 3];
      const py = previewPts[i * 3 + 1];
      const pz = previewPts[i * 3 + 2];
      if (!Number.isFinite(px) || !Number.isFinite(py) || !Number.isFinite(pz)) continue;
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (py < minY) minY = py;
      if (py > maxY) maxY = py;
      if (pz < minZ) minZ = pz;
      if (pz > maxZ) maxZ = pz;
    }
    if (Number.isFinite(minX)) {
      const dx = maxX - minX;
      const dy = maxY - minY;
      const dz = maxZ - minZ;
      return {
        midX: (minX + maxX) * 0.5,
        midY: Math.max(1.2, (minY + maxY) * 0.5),
        midZ: (minZ + maxZ) * 0.5,
        radius: Math.max(4, 0.5 * Math.hypot(dx, dy, dz)),
      };
    }
  }
  const h = currentHole();
  const ax = thrower.position.x;
  const az = thrower.position.z;
  const bx = h.basket[0];
  const bz = h.basket[2];
  return {
    midX: (ax + bx) * 0.5,
    midY: 2.0,
    midZ: (az + bz) * 0.5,
    radius: Math.max(6, 0.5 * Math.hypot(bx - ax, bz - az)),
  };
}

function enterCameraOrbit(initialDist = null) {
  if (camOrbit.active) return;
  resetBasketPeek();
  if (holeTour.active) {
    cancelHoleTour();
    setControlsEnabled(true);
    updatePreview();
  }
  const b = getTrajectoryBounds();
  camOrbit.targetX = b.midX;
  camOrbit.targetY = b.midY;
  camOrbit.targetZ = b.midZ;
  const dx = camera.position.x - camOrbit.targetX;
  const dy = camera.position.y - camOrbit.targetY;
  const dz = camera.position.z - camOrbit.targetZ;
  const horiz = Math.hypot(dx, dz) || 1;
  camOrbit.yaw = Math.atan2(dx, dz);
  camOrbit.pitch = THREE.MathUtils.clamp(Math.atan2(Math.max(1.5, dy), horiz), 0.14, 1.35);
  const curDist = Math.hypot(dx, dy, dz);
  camOrbit.dist = THREE.MathUtils.clamp(initialDist != null ? initialDist : Math.max(12, curDist), 4, 160);
  camOrbit.active = true;
  syncCamButtons();
}

function fitTrajectoryArc() {
  if (state.mode !== 'play' || throwState.flying || throwState.releasing) return;
  if (holeTour.active) {
    cancelHoleTour();
    setControlsEnabled(true);
  }
  updatePreview();
  const b = getTrajectoryBounds();
  const vFov = THREE.MathUtils.degToRad(camera.fov);
  const hFov = 2 * Math.atan(Math.tan(vFov * 0.5) * camera.aspect);
  const minHalfFov = Math.max(0.22, Math.min(vFov, hFov) * 0.5);
  const fitDist = (b.radius / Math.sin(minHalfFov)) * 1.18;

  camOrbit.targetX = b.midX;
  camOrbit.targetY = b.midY;
  camOrbit.targetZ = b.midZ;
  // Elevated side-3/4 angle so the full flight curve, apex, and landing zone read clearly
  camOrbit.yaw = facingYaw() + Math.PI * 0.68;
  camOrbit.pitch = 0.48;
  camOrbit.dist = THREE.MathUtils.clamp(fitDist, 12, 160);
  camOrbit.active = true;
  syncCamButtons();
}

function zoomCameraOrbit(factor) {
  if (state.mode !== 'play' || throwState.flying || throwState.releasing) return;
  if (!camOrbit.active) {
    const b = getTrajectoryBounds();
    enterCameraOrbit(Math.max(14, Math.min(48, b.radius * 1.35)));
  }
  camOrbit.dist = THREE.MathUtils.clamp(camOrbit.dist * factor, 4, 160);
  syncCamButtons();
}

function resetCameraOrbit() {
  if (!camOrbit.active) return;
  camOrbit.active = false;
  syncCamButtons();
}

function toggleCameraOrbit() {
  if (state.mode !== 'play' || throwState.flying || throwState.releasing) return;
  if (camOrbit.active) resetCameraOrbit();
  else enterCameraOrbit();
}

const camFreeBtnEl = camFreeBtn || document.getElementById('cam-free-btn');
if (camFreeBtnEl) camFreeBtnEl.addEventListener('click', toggleCameraOrbit);
const camFitBtnEl = camFitBtn || document.getElementById('cam-fit-btn');
if (camFitBtnEl) camFitBtnEl.addEventListener('click', fitTrajectoryArc);
function wireHoldZoomButton(btn, dir) {
  if (!btn) return;
  const stepFactor = dir > 0 ? 1.28 : 1 / 1.28;
  btn.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    btn._handledPointerDown = true;
    zoomCameraOrbit(stepFactor);
    stopHeldZoom();
    heldZoom.dir = dir;
    heldZoom.heldSec = 0;
    heldZoom.button = btn;
    heldZoom.pointerId = e.pointerId;
    btn.classList.add('is-held');
    try { btn.setPointerCapture(e.pointerId); } catch (_) {}
  });
  btn.addEventListener('pointerup', stopHeldZoom);
  btn.addEventListener('pointercancel', stopHeldZoom);
  btn.addEventListener('lostpointercapture', stopHeldZoom);
  btn.addEventListener('click', () => {
    if (btn._handledPointerDown) {
      btn._handledPointerDown = false;
      return;
    }
    zoomCameraOrbit(stepFactor);
  });
}

const camZoomOutBtnEl = camZoomOutBtn || document.getElementById('cam-zoom-out-btn');
wireHoldZoomButton(camZoomOutBtnEl, 1);
const camZoomInBtnEl = camZoomInBtn || document.getElementById('cam-zoom-in-btn');
wireHoldZoomButton(camZoomInBtnEl, -1);
const camResetBtnEl = camResetBtn || document.getElementById('cam-reset-btn');
if (camResetBtnEl) {
  camResetBtnEl.addEventListener('click', () => {
    resetCameraOrbit();
    resetBasketPeek();
  });
}
const camPeekBtnEl = camPeekBtn || document.getElementById('cam-peek-btn');
if (camPeekBtnEl) camPeekBtnEl.addEventListener('click', toggleBasketPeek);

const keys = new Set();
const AIM_DEGREES_PER_SECOND = 14;
window.addEventListener('keydown', (e) => {
  const tag0 = e.target?.tagName;
  const inText0 = tag0 === 'INPUT' || tag0 === 'TEXTAREA' || e.target?.isContentEditable;
  if (
    state.mode === 'play' &&
    !inText0 &&
    (e.code === 'Space' ||
      e.code === 'ArrowUp' ||
      e.code === 'ArrowDown' ||
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight')
  ) {
    e.preventDefault();
  }
  if (e.repeat) return;
  if (e.code === 'Backquote' && !inText0) {
    e.preventDefault();
    togglePlaytest();
    return;
  }
  if (e.code === 'Escape' && isPlaytestOpen()) {
    closePlaytest();
    return;
  }
  if (e.code === 'Escape' && charge.active) {
    cancelCharge();
    return;
  }
  if (e.code === 'Escape') {
    if (isSettingsOpen()) {
      closeSettingsModal();
      return;
    }
    if (isLiveScorecardOpen()) {
      closeLiveScorecard();
      return;
    }
    if (isStatsOpen()) {
      closeStatsModal();
      return;
    }
    if (isHelpOpen()) {
      closeHelpModal();
      return;
    }
    if (isMapOpen()) {
      closeCourseMap();
      return;
    }
    if (camOrbit.active || camPeek.active) {
      resetCameraOrbit();
      resetBasketPeek();
      return;
    }
    if (state.mode === 'play' || state.mode === 'done') {
      showMenu('main');
      return;
    }
    const mh = document.getElementById('menu-holes');
    if (mh && !mh.classList.contains('hidden')) {
      showMenu('course');
      return;
    }
    const mc = document.getElementById('menu-course');
    if (mc && !mc.classList.contains('hidden')) {
      showMenu('main');
    }
    return;
  }
  if (e.key === '?' || e.code === 'KeyH') {
    if (state.mode === 'play' || isHelpOpen()) {
      e.preventDefault();
      toggleHelpModal();
      return;
    }
  }
  if (e.code === 'KeyM') {
    if (state.mode === 'play' || isMapOpen()) {
      e.preventDefault();
      toggleCourseMap();
      return;
    }
  }
  if (e.code === 'KeyN') {
    const tag = e.target?.tagName;
    if (tag !== 'INPUT' && tag !== 'TEXTAREA' && !e.target?.isContentEditable) {
      e.preventDefault();
      toggleMusicMute();
      return;
    }
  }
  if (e.code === 'KeyO') {
    const tag = e.target?.tagName;
    if (tag !== 'INPUT' && tag !== 'TEXTAREA' && !e.target?.isContentEditable) {
      if (state.mode === 'play' || isSettingsOpen()) {
        e.preventDefault();
        toggleSettingsModal();
        return;
      }
    }
  }
  if (state.mode === 'play' && !isModalOpen()) {
    const tag = e.target?.tagName;
    const inText = tag === 'INPUT' || tag === 'TEXTAREA' || e.target?.isContentEditable;
    if (!inText && !throwState.flying && !throwState.releasing) {
      if (isSimpleControls()) {
        const simpleKeys = { Digit1: 'putter', Digit2: 'midrange', Digit3: 'driver' };
        if (simpleKeys[e.code] && !charge.active) {
          e.preventDefault();
          setDiscId(simpleKeys[e.code], true);
          return;
        }
        const shapeKeys = { KeyQ: 'hyzer', KeyW: 'flat', KeyE: 'anhyzer' };
        if (shapeKeys[e.code] && !charge.active) {
          e.preventDefault();
          setShotShape(shapeKeys[e.code]);
          return;
        }
      }
      const discKeys = {
        Digit1: 'putter',
        Digit2: 'approach',
        Digit3: 'midrange',
        Digit4: 'understable',
        Digit5: 'fairway',
        Digit6: 'driver',
      };
      if (discKeys[e.code] && !isSimpleControls()) {
        e.preventDefault();
        setDiscId(discKeys[e.code], true);
        return;
      }
      if (e.code === 'KeyF') {
        e.preventDefault();
        setThrowHand(throwState.hand === 'rhbh' ? 'rhfh' : 'rhbh', true);
        return;
      }
    }
    if (!inText && e.code === 'Backspace') {
      e.preventDefault();
      mulliganShot();
      return;
    }
  }
  if (state.mode === 'play' && !isModalOpen()) {
    const tag = e.target?.tagName;
    const inText = tag === 'INPUT' || tag === 'TEXTAREA' || e.target?.isContentEditable;
    if (!inText && !holeTour.active) {
      if (e.code === 'KeyG') {
        e.preventDefault();
        toggleLiveScorecard();
        return;
      }
      if (e.code === 'KeyC') {
        e.preventDefault();
        toggleCameraOrbit();
        return;
      }
      if (e.code === 'KeyV') {
        e.preventDefault();
        resetBasketPeek();
        fitTrajectoryArc();
        return;
      }
      if (e.code === 'KeyL' || e.code === 'Tab') {
        e.preventDefault();
        toggleBasketPeek();
        return;
      }
      if (e.code === 'Minus' || e.code === 'NumpadSubtract' || e.code === 'KeyZ') {
        e.preventDefault();
        zoomCameraOrbit(1.24);
        return;
      }
      if (e.code === 'Equal' || e.code === 'NumpadAdd' || e.code === 'KeyX') {
        e.preventDefault();
        zoomCameraOrbit(1 / 1.24);
        return;
      }
    }
  } else if (state.mode === 'play' && isLiveScorecardOpen() && e.code === 'KeyG') {
    const tag = e.target?.tagName;
    if (tag !== 'INPUT' && tag !== 'TEXTAREA' && !e.target?.isContentEditable) {
      e.preventDefault();
      closeLiveScorecard();
      return;
    }
  }
  if (e.code === 'Space' || e.code === 'Enter') {
    if (isModalOpen() || state.mode !== 'play') return;
    e.preventDefault();
    if (holeTour.active) {
      cancelHoleTour();
      setControlsEnabled(true);
      updatePreview();
      return;
    }
    if (performance.now() - tourEndedAt < TOUR_KEY_GRACE_MS) return;
    if (e.code === 'Space') {
      startCharge();
      return;
    }
    beginThrow();
    return;
  }
  if (e.code === 'KeyR') {
    const tag = e.target?.tagName;
    const inText = tag === 'INPUT' || tag === 'TEXTAREA' || e.target?.isContentEditable;
    if (state.mode !== 'play' || isModalOpen() || inText) return;
    // R is camera reset only. It used to double as a silent shot rewind
    // whenever the camera was already home, which cost players their throw.
    resetCameraOrbit();
    resetBasketPeek();
    return;
  }
  keys.add(e.code);
});
window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
  if (e.code === 'Space' && charge.active) releaseCharge();
});

// Mouse / Touch Drag Aiming, Free Orbit Camera, and Power / Zoom Wheel
let isDragging = false;
let dragMode = 'aim'; // 'aim' | 'orbit'
let dragStartX = 0;
let dragStartY = 0;
let startAngle = 0;
let startLoft = 0;
let startOrbitYaw = 0;
let startOrbitPitch = 0;

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

canvas.addEventListener('pointerdown', (e) => {
  if (isModalOpen()) return;
  if (holeTour.active) {
    cancelHoleTour();
    setControlsEnabled(true);
    updatePreview();
    return;
  }
  if (state.mode !== 'play' || throwState.flying || throwState.releasing) return;
  const wantsOrbit = e.button === 2 || e.button === 1 || e.shiftKey || camOrbit.active;
  isDragging = true;
  dragStartX = e.clientX;
  dragStartY = e.clientY;
  if (wantsOrbit) {
    dragMode = 'orbit';
    if (!camOrbit.active) enterCameraOrbit();
    startOrbitYaw = camOrbit.yaw;
    startOrbitPitch = camOrbit.pitch;
  } else {
    dragMode = 'aim';
    startAngle = throwState.angle;
    startLoft = throwState.loft;
  }
  try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
});

canvas.addEventListener('pointermove', (e) => {
  if (!isDragging) return;
  const dx = e.clientX - dragStartX;
  const dy = e.clientY - dragStartY;
  const sens = (settings.camSens || 100) / 100;
  if (dragMode === 'orbit') {
    camOrbit.yaw = startOrbitYaw - dx * 0.0075 * sens;
    camOrbit.pitch = THREE.MathUtils.clamp(startOrbitPitch + dy * 0.006 * sens, 0.08, 1.45);
    return;
  }
  const newAngle = THREE.MathUtils.clamp(startAngle + dx * 0.12 * sens, -75, 75);
  const newLoft = isSimpleControls() ? startLoft : THREE.MathUtils.clamp(startLoft - dy * 0.12 * sens, -8, 58);
  throwState.angle = Math.round(newAngle * 10) / 10;
  throwState.loft = Math.round(newLoft);
  // Apply once per frame (see handleHeldKeys): fast mice send hundreds of
  // moves a second and each refresh re-simulates the whole flight.
  aimDirty = true;
});

const endDrag = (e) => {
  if (isDragging) {
    isDragging = false;
    try { canvas.releasePointerCapture(e.pointerId); } catch (_) {}
  }
};
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);

canvas.addEventListener('wheel', (e) => {
  if (state.mode !== 'play' || isModalOpen() || throwState.flying || throwState.releasing) return;
  e.preventDefault();
  if (camOrbit.active || e.altKey || (e.buttons & 2)) {
    zoomCameraOrbit(e.deltaY > 0 ? 1.16 : 1 / 1.16);
    return;
  }
  const step = e.deltaY > 0 ? -2 : 2;
  throwState.power = THREE.MathUtils.clamp(throwState.power + step, 8, MAX_POWER);
  syncInputsFromState();
  updatePreview();
  updateHud();
  shadowNeedsUpdate = true;
}, { passive: false });

// Held-key adjustments ease in (slow for fine control, faster the longer you
// hold) and integrate smoothly with dt, so the speed no longer depends on the
// frame rate or jumps in rounded 0.1° steps.
const heldRamp = { aim: 0, power: 0, hyzer: 0, loft: 0 };
const heldCarry = { power: 0, hyzer: 0, loft: 0 };

function heldSpeed(name, dir, dt, slow, fast, rampSeconds = 0.75) {
  if (!dir) {
    heldRamp[name] = 0;
    if (name in heldCarry) heldCarry[name] = 0;
    return 0;
  }
  heldRamp[name] = Math.min(1, heldRamp[name] + dt / rampSeconds);
  const r = heldRamp[name];
  const eased = r * r * (3 - 2 * r);
  return dir * (slow + (fast - slow) * eased);
}

// Integer controls (power, angles) step by whole units as the carry fills.
function heldWholeSteps(name, rate, dt) {
  heldCarry[name] += rate * dt;
  const whole = Math.trunc(heldCarry[name]);
  heldCarry[name] -= whole;
  return whole;
}

let aimDirty = false;

function handleHeldKeys(dt) {
  if (holeTour.active || isModalOpen() || throwState.flying || state.mode !== 'play' || charge.active) {
    aimDirty = false;
    if (heldStepper.control) stopHeldStepper();
    if (heldZoom.dir) stopHeldZoom();
    return;
  }
  if (heldZoom.dir) {
    heldZoom.heldSec += dt;
    if (heldZoom.heldSec >= HOLD_REPEAT_DELAY) {
      zoomCameraOrbit(Math.exp(heldZoom.dir * 1.15 * dt));
    }
  }
  let holdCtrl = null;
  let holdDir = 0;
  if (heldStepper.control) {
    if (heldStepper.button?.disabled) {
      stopHeldStepper();
    } else {
      heldStepper.heldSec += dt;
      if (heldStepper.heldSec >= HOLD_REPEAT_DELAY) {
        holdCtrl = heldStepper.control;
        holdDir = heldStepper.dir;
      }
    }
  }
  const simple = isSimpleControls();
  let changed = aimDirty;
  aimDirty = false;
  const dirOf = (neg, pos) => (pos ? 1 : 0) - (neg ? 1 : 0);

  const aimDir = Math.sign(
    dirOf(keys.has('KeyA') || keys.has('ArrowLeft'), keys.has('KeyD') || keys.has('ArrowRight')) +
    (holdCtrl === 'aim' ? holdDir : 0)
  );
  const aimRate = heldSpeed('aim', aimDir, dt, AIM_DEGREES_PER_SECOND * 0.5, AIM_DEGREES_PER_SECOND * 2.0, 1.0);
  if (aimRate) {
    throwState.angle = THREE.MathUtils.clamp(throwState.angle + aimRate * dt, -75, 75);
    changed = true;
  }

  const powerDir = simple ? 0 : Math.sign(
    dirOf(keys.has('KeyS') || keys.has('ArrowDown'), keys.has('KeyW') || keys.has('ArrowUp')) +
    (holdCtrl === 'power' ? holdDir : 0)
  );
  const powerSteps = heldWholeSteps('power', heldSpeed('power', powerDir, dt, 14, 60), dt);
  if (powerSteps) {
    throwState.power = THREE.MathUtils.clamp(throwState.power + powerSteps, 8, MAX_POWER);
    changed = true;
  }

  const hyzerDir = simple ? 0 : Math.sign(
    dirOf(keys.has('KeyQ'), keys.has('KeyE')) +
    (holdCtrl === 'hyzer' ? holdDir : 0)
  );
  const hyzerSteps = heldWholeSteps('hyzer', heldSpeed('hyzer', hyzerDir, dt, 10, 36), dt);
  if (hyzerSteps) {
    throwState.hyzer = THREE.MathUtils.clamp(throwState.hyzer + hyzerSteps, -40, 40);
    changed = true;
  }

  const loftDir = simple ? 0 : Math.sign(
    dirOf(keys.has('BracketLeft'), keys.has('BracketRight')) +
    (holdCtrl === 'loft' ? holdDir : 0)
  );
  const loftSteps = heldWholeSteps('loft', heldSpeed('loft', loftDir, dt, 10, 34), dt);
  if (loftSteps) {
    throwState.loft = THREE.MathUtils.clamp(throwState.loft + loftSteps, -8, 58);
    changed = true;
  }
  if (changed) {
    syncInputsFromState();
    thrower.rotation.y = facingYaw();
    poseThrower(0);
    updatePreview();
    updateHud();
    shadowNeedsUpdate = true;
  }
}

let camPeekCacheKey = '';
let camPeekCacheX = 0;
let camPeekCacheY = 5.6;
let camPeekCacheZ = 0;
let camBehindCacheKey = '';
let camBehindCacheX = 0;
let camBehindCacheY = 1.52;
let camBehindCacheZ = 0;

function updateCameraPeekTarget(h) {
  const key = `${state.courseId}|${state.holeIndex}`;
  if (key === camPeekCacheKey) {
    camTarget.set(camPeekCacheX, camPeekCacheY, camPeekCacheZ);
    camLookGoal.set(h.basket[0], 0.85 + (h.basketY || 0), h.basket[2]);
    return;
  }
  camPeekCacheKey = key;
  const fromPt = h.corner || h.tee;
  const dx = h.basket[0] - fromPt[0];
  const dz = h.basket[2] - fromPt[2];
  const len = Math.hypot(dx, dz) || 1;
  const ax = dx / len;
  const az = dz / len;
  let px = h.basket[0] - ax * 13.5 + az * 3.8;
  let py = 5.6;
  let pz = h.basket[2] - az * 13.5 - ax * 3.8;
  let blocked = false;
  const checkCollider = (c) => {
    if (c.h <= 2.2) return false;
    const rad = Math.max(c.r, (c.canopyR || 0) * 0.75) + 1.2;
    const cdx = px - c.x;
    const cdz = pz - c.z;
    if (cdx * cdx + cdz * cdz < rad * rad) {
      blocked = true;
      return true;
    }
    return false;
  };
  if (world.queryColliders) world.queryColliders(px, pz, 1.3, checkCollider);
  else {
    for (const c of world.colliders) {
      if (checkCollider(c)) break;
    }
  }
  if (blocked) {
    px = h.basket[0] - ax * 10.5 - az * 2.4;
    pz = h.basket[2] - az * 10.5 + ax * 2.4;
    py = 6.2;
  }
  camPeekCacheX = px;
  camPeekCacheY = py;
  camPeekCacheZ = pz;
  camTarget.set(px, py, pz);
  camLookGoal.set(h.basket[0], 0.85 + (h.basketY || 0), h.basket[2]);
}

// Keeps a camera spot on the open side of walls and under ceilings: walks
// out from what the camera is looking after (the thrower, the disc) and stops
// short of the first solid in the way.
const CAM_WALL_PAD = 0.3;
function keepCameraClear(ax, ay, az, target) {
  const ceil = Math.min(ceilingAt(target.x, target.z), ceilingAt(ax, az));
  if (target.y > ceil - 0.4) target.y = Math.max(0.5, ceil - 0.4);
  const dx = target.x - ax;
  const dy = target.y - ay;
  const dz = target.z - az;
  const len = Math.hypot(dx, dy, dz);
  if (len < 0.05) return target;
  const n = Math.max(1, Math.ceil(len / 0.35));
  let lx = ax;
  let ly = ay;
  let lz = az;
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const x = ax + dx * t;
    const y = ay + dy * t;
    const z = az + dz * t;
    if (solidAtHeight(x, y, z, CAM_WALL_PAD) || y > ceilingAt(x, z) - 0.3) {
      if (i === 1) {
        // Hard against a wall: rise above the anchor instead.
        target.set(ax, Math.min(ay + 1.4, ceilingAt(ax, az) - 0.4), az);
      } else {
        target.set(lx, ly, lz);
      }
      return target;
    }
    lx = x;
    ly = y;
    lz = z;
  }
  return target;
}

// The aiming camera, kept clear of what stands behind the thrower. Walking
// back from their head and stopping short of a wall can leave it a hand's
// breadth away, looking at the back of their shirt, and in the city that is
// common: a disc that hits a wall drops at its foot. So when it can't get a
// proper distance back, it swings round the thrower along the wall, at head
// height, taking the first spot that gives a view, or the roomiest if none
// does. (Rising over a kiosk instead loses the thrower below the frame.)
const AIM_CAM_GOOD = 2.2; // metres back from the thrower, along the ground
const AIM_CAM_SWINGS = [0.5, -0.5, 1.0, -1.0, 1.5, -1.5];
const _camTry = new THREE.Vector3();
const _camBest = new THREE.Vector3();
const _camAim = new THREE.Vector3();
function clearAimCamera(target) {
  const ax = thrower.position.x;
  const az = thrower.position.z;
  const ay = 1.5;
  const wx = target.x;
  const wy = target.y;
  const wz = target.z;
  let bestLen = -1;
  // Room is distance back from the thrower: a camera parked over their head
  // has height but no view of them.
  const roomy = () => {
    keepCameraClear(ax, ay, az, _camTry);
    const len = Math.hypot(_camTry.x - ax, _camTry.z - az);
    if (len > bestLen) {
      bestLen = len;
      _camBest.copy(_camTry);
    }
    return len >= AIM_CAM_GOOD;
  };
  _camTry.set(wx, wy, wz);
  if (roomy()) return target.copy(_camBest);
  const ox = wx - ax;
  const oz = wz - az;
  for (const a of AIM_CAM_SWINGS) {
    const c = Math.cos(a);
    const sn = Math.sin(a);
    _camTry.set(ax + ox * c + oz * sn, wy, az - ox * sn + oz * c);
    if (roomy()) return target.copy(_camBest);
  }
  return target.copy(_camBest);
}

function updateCamera(dt) {
  if (holeTour.active) {
    tickHoleTour(dt);
    return;
  }
  let k = 1 - Math.pow(0.0008, dt);
  if (camEaseT > 0 && !throwState.flying && !landing.active) {
    // Blend from a slow follow back up to the normal one as the ease runs out.
    const left = camEaseT / CAM_EASE_SECONDS;
    const easeRate = THREE.MathUtils.lerp(-Math.log(0.0008), 2.2, left * left);
    k = 1 - Math.exp(-easeRate * dt);
    camEaseT = Math.max(0, camEaseT - dt);
  }
  const yaw = facingYaw();
  const side = aimCamSide();
  let aimCleared = false;
  const tx = thrower.position.x - Math.sin(yaw) * 3.55 - Math.cos(yaw) * side;
  const tz = thrower.position.z - Math.cos(yaw) * 3.55 + Math.sin(yaw) * side;
  const lx = thrower.position.x + Math.sin(yaw) * 12;
  const lz = thrower.position.z + Math.cos(yaw) * 12;

  if ((throwState.flying || landing.active) && !throwState.releasing) {
    const hz = Math.hypot(throwState.vel.x, throwState.vel.z);
    let bx = hz > 0.8 ? -throwState.vel.x / hz : -Math.sin(yaw);
    let bz = hz > 0.8 ? -throwState.vel.z / hz : -Math.cos(yaw);
    if (!Number.isFinite(bx) || !Number.isFinite(bz)) {
      bx = -Math.sin(yaw);
      bz = -Math.cos(yaw);
    }
    const damp = 1 - Math.pow(0.04, dt);
    throwState.camBehind.x += (bx - throwState.camBehind.x) * damp;
    throwState.camBehind.z += (bz - throwState.camBehind.z) * damp;
    const bl = Math.hypot(throwState.camBehind.x, throwState.camBehind.z) || 1;
    const ux = throwState.camBehind.x / bl;
    const uz = throwState.camBehind.z / bl;
    const lookY = Math.max(0.9, disc.position.y);
    camTarget.set(
      disc.position.x + ux * 6.4,
      Math.max(2.1, disc.position.y + 2.4),
      disc.position.z + uz * 6.4
    );
    camLookGoal.set(disc.position.x, lookY, disc.position.z);
  } else if (camPeek.active) {
    updateCameraPeekTarget(currentHole());
  } else if (camOrbit.active) {
    const cosP = Math.cos(camOrbit.pitch);
    camTarget.set(
      camOrbit.targetX + Math.sin(camOrbit.yaw) * cosP * camOrbit.dist,
      Math.max(0.6, camOrbit.targetY + Math.sin(camOrbit.pitch) * camOrbit.dist),
      camOrbit.targetZ + Math.cos(camOrbit.yaw) * cosP * camOrbit.dist
    );
    camLookGoal.set(camOrbit.targetX, camOrbit.targetY, camOrbit.targetZ);
  } else {
    throwState.camBehind.set(-Math.sin(yaw), 0, -Math.cos(yaw));
    const ax = thrower.position.x;
    const az = thrower.position.z;
    const bKey = `${state.courseId}|${Math.round(ax * 20)}|${Math.round(az * 20)}|${Math.round(yaw * 200)}|${Math.round(side * 100)}`;
    if (bKey !== camBehindCacheKey) {
      camBehindCacheKey = bKey;
      let cx = tx;
      let cy = 1.52;
      let cz = tz;
      const segX = ax - cx;
      const segZ = az - cz;
      const segLen2 = segX * segX + segZ * segZ || 1;
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      const checkBehind = (c) => {
        if (c.h <= 2.2) return false;
        const tProj = THREE.MathUtils.clamp(((c.x - cx) * segX + (c.z - cz) * segZ) / segLen2, 0, 1);
        const px = cx + segX * tProj;
        const pz = cz + segZ * tProj;
        const cdx = c.x - px;
        const cdz = c.z - pz;
        const rad = c.r + 0.55;
        if (cdx * cdx + cdz * cdz < rad * rad) {
          const sideSign = cdx * cosY - cdz * sinY >= 0 ? -1 : 1;
          cx += cosY * sideSign * 0.95;
          cz -= sinY * sideSign * 0.95;
          cy = Math.max(cy, 2.45);
          return true;
        }
        return false;
      };
      if (world.queryColliders) {
        world.queryColliders((cx + ax) * 0.5, (cz + az) * 0.5, Math.sqrt(segLen2) * 0.5 + 0.6, checkBehind);
      } else {
        for (const c of world.colliders) {
          if (checkBehind(c)) break;
        }
      }
      _camAim.set(cx, cy, cz);
      clearAimCamera(_camAim);
      camBehindCacheX = _camAim.x;
      camBehindCacheY = _camAim.y;
      camBehindCacheZ = _camAim.z;
    }
    camTarget.set(camBehindCacheX, camBehindCacheY, camBehindCacheZ);
    camLookGoal.set(lx, 1.05, lz);
    aimCleared = true;
  }
  if (!Number.isFinite(camTarget.x) || !Number.isFinite(camLookGoal.x)) {
    camTarget.set(tx, 1.52, tz);
    camLookGoal.set(lx, 1.05, lz);
    aimCleared = false;
  }
  // Walls and ceilings: keep the camera on the near side of them.
  if ((throwState.flying || landing.active) && !throwState.releasing) {
    keepCameraClear(disc.position.x, Math.max(0.4, disc.position.y), disc.position.z, camTarget);
  } else if (camPeek.active || camOrbit.active) {
    keepCameraClear(camLookGoal.x, Math.max(0.6, camLookGoal.y), camLookGoal.z, camTarget);
  } else if (!aimCleared) {
    keepCameraClear(thrower.position.x, 1.5, thrower.position.z, camTarget);
  }
  camera.position.lerp(camTarget, k);
  camLook.lerp(camLookGoal, k);
  if (
    Number.isFinite(camera.position.x) &&
    Number.isFinite(camLook.x) &&
    camera.position.distanceToSquared(camLook) > 0.04
  ) {
    camera.lookAt(camLook);
  }
}

const idleCamGoal = new THREE.Vector3();
const idleLookGoal = new THREE.Vector3();
const impactVelTmp = new THREE.Vector3();
let smoothFov = 48;

function updateCameraFov(dt) {
  let targetFov = 48;
  if (state.mode === 'play' && throwState.flying) {
    const speed = throwState.vel.length();
    const speedT = THREE.MathUtils.smoothstep(speed, 10, 23);
    targetFov = 48 + speedT * 4.5;
  }
  const rate = throwState.flying ? 6.5 : 4.5;
  const k = 1 - Math.exp(-rate * dt);
  smoothFov += (targetFov - smoothFov) * k;
  const nextFov = Math.abs(targetFov - smoothFov) < 0.005 ? targetFov : smoothFov;
  if (Math.abs(camera.fov - nextFov) > 0.02) {
    camera.fov = nextFov;
    camera.updateProjectionMatrix();
  }
}

let last = performance.now();
let hudWatching = false;

// Optional zero-overhead ?perf live diagnostics overlay (off unless ?perf in URL)
const PERF_ENABLED = new URLSearchParams(location.search).has('perf');
// ?debug exposes the live game to the console for play-testing.
if (new URLSearchParams(location.search).has('debug')) window.__dg = { state, throwState, camera, scene, world, renderer, applyShotDefaults, placeThrowerAtLie, updatePreview, landMark, makeFlight, stepThrow, treeInteraction, carouselHorseContact, wheelContact, camOrbit, finishRound, openLiveScorecard, updateCamera, thrower, sound: () => ({ ctx: audioCtx && audioCtx.state, organ: organ.gain && organ.gain.gain.value, zone: organ.zone, escalator: escalatorHum.gain && escalatorHum.gain.gain.value }) };
let perfOverlayEl = null;
let perfBootMs = 0;
let perfLastFlush = 0;
const perfFrameSamples = PERF_ENABLED ? new Float32Array(120) : null;
let perfSampleIdx = 0;
let perfSampleCount = 0;
let perfPrevNow = performance.now();
if (PERF_ENABLED) {
  perfOverlayEl = document.createElement('div');
  perfOverlayEl.id = 'perf-overlay';
  perfOverlayEl.style.cssText = 'position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:9999;background:rgba(10,16,12,0.88);color:#e9f5db;border:1px solid rgba(232,180,0,0.45);border-radius:8px;padding:6px 10px;font:600 11px/1.35 ui-monospace,Consolas,monospace;pointer-events:none;white-space:pre;letter-spacing:0.01em;';
  perfOverlayEl.textContent = 'perf: booting...';
  document.body.appendChild(perfOverlayEl);
}

function frame(now) {
  const frameDeltaMs = now - perfPrevNow;
  perfPrevNow = now;
  const rawDt = Math.max(0, Math.min(0.05, (now - last) / 1000));
  last = now;
  let dt = rawDt;
  if (slowMoT > 0) {
    slowMoT = Math.max(0, slowMoT - rawDt);
    dt = rawDt * 0.28;
  }
  const t = now * 0.001;
  if (charge.active) tickCharge(now);
  world.update(t, state.wind);
  if (world.setFocus) {
    if (state.mode === 'title') {
      const h0 = activeHoles()[0];
      if (h0) world.setFocus(h0.tee[0], h0.tee[2]);
    } else {
      const focusTarget = (throwState.flying || landing.active) ? disc.position : thrower.position;
      world.setFocus(focusTarget.x, focusTarget.z);
    }
  }
  handleHeldKeys(dt);
  updateGhostArc(dt);
  if (state.tutorial) tutorialTick(now);

  tickPoseLive(dt);

  if (throwState.releasing) {
    throwState.releaseT += dt;
    const phase = Math.min(1, throwState.releaseT / throwDuration());
    const curvedPhase = throwCurve(phase);
    poseThrower(phase, t);
    if (curvedPhase >= RELEASE_P && disc.parent !== scene) {
      // Release on the exact key pose used by the preview. Frame-rate-sized
      // overshoot used to shift the live launch a little farther sideways.
      const releasePose = computePose(RELEASE_P);
      lastPose = releasePose;
      applyPose(releasePose, 0, t);
      launchNow();
    }
    if (phase >= 1) {
      throwState.releasing = false;
      beginRecover();
    }
  } else if (!tickRecover(dt, t) && !throwState.flying) {
    poseThrowerIdle(t);
  }

  if (throwState.flying && throwState.flight) {
    // Fixed steps from an accumulator (capped so a stalled tab can't
    // fast-forward the whole flight in one frame).
    throwState.flightAcc = Math.min((throwState.flightAcc || 0) + dt, 0.25);
    const steps = Math.floor(throwState.flightAcc / FLIGHT_DT + 1e-6);
    throwState.flightAcc = Math.max(0, throwState.flightAcc - steps * FLIGHT_DT);
    const hole = currentHole();
    let settled = false;
    for (let i = 0; i < steps && throwState.flying && !settled; i++) {
      const f = throwState.flight;
      throwState.stepPrev.copy(f.pos);
      const hit = stepThrow(f);
      throwState.pos.copy(f.pos);
      throwState.vel.copy(f.vel);
      const px = throwState.pos.x;
      const py = throwState.pos.y;
      const pz = throwState.pos.z;
      if (!Number.isFinite(px) || !Number.isFinite(f.vel.x)) {
        settleLie('ground');
        settled = true;
        continue;
      }
      disc.position.copy(throwState.pos);
      orientFlyingDisc(f);
      const speed = throwState.vel.length();

      const insidePark = inPark(px, pz);
      const inWaterNow = isInWater(px, pz);
      const obZoneNow = obZoneAt(px, pz);
      // The last point over playable ground: an out-of-bounds throw plays on from here.
      if (insidePark && !inWaterNow && !obZoneNow && !f.roofOut && !solidAt(px, pz, 0.2)) {
        throwState.lastDry.set(px, 0, pz);
      }

      if (hole.mando && throwState.hasPrevPos) {
        const mz = hole.mando[2];
        if (throwState.prevPos.z < mz && pz >= mz && px > hole.mando[0]) {
          settleLie('mando');
          settled = true;
          throwState.hasPrevPos = false;
          continue;
        }
      }
      throwState.prevPos.copy(throwState.pos);
      throwState.hasPrevPos = true;

      const bHit = basketContact(f, throwState.pos, speed);
      if (bHit === 'in') {
        impactVelTmp.copy(throwState.vel);
        triggerBasketSway(hole, impactVelTmp, 'in');
        shakeAmt = Math.max(shakeAmt, 0.08);
        disc.position.set(
          hole.basket[0],
          (hole.basketY || 0) + BASKET_ZONE.restY,
          hole.basket[2]
        );
        throwState.vel.set(0, 0, 0);
        holeOut();
        settled = true;
      } else if (bHit === 'chain_out') {
        impactVelTmp.copy(throwState.vel);
        triggerBasketSway(hole, impactVelTmp, 'chain_out');
        shakeAmt = Math.max(shakeAmt, 0.08);
        basketBounce(throwState.vel, 'chain_out');
        f.vel.copy(throwState.vel);
        f.pos.copy(throwState.pos);
        playChains(throwState.pos);
        particleFX.chainSpark(throwState.pos, 10);
        showToast('CHAIN OUT', 'bad', 900);
      } else if (bHit === 'band') {
        impactVelTmp.copy(throwState.vel);
        triggerBasketSway(hole, impactVelTmp, 'band');
        shakeAmt = Math.max(shakeAmt, 0.08);
        basketBounce(throwState.vel, 'band');
        f.vel.copy(throwState.vel);
        f.pos.copy(throwState.pos);
        playBandClang(throwState.pos);
        particleFX.chainSpark(throwState.pos, 8);
        showToast('BAND CLANG', 'bad', 900);
      } else if (bHit === 'cage') {
        impactVelTmp.copy(throwState.vel);
        triggerBasketSway(hole, impactVelTmp, 'cage');
        shakeAmt = Math.max(shakeAmt, 0.08);
        basketBounce(throwState.vel, 'cage');
        f.vel.copy(throwState.vel);
        f.pos.copy(throwState.pos);
        playCagePing(throwState.pos);
        particleFX.chainSpark(throwState.pos, 8);
        showToast('CAGE BOUNCE', 'bad', 900);
      } else if (f.roofOut) {
        settleLie('roof', f.roofOut.label);
        settled = true;
      } else if (py < 0.25 && inWaterNow) {
        particleFX.splash(throwState.pos);
        settleLie('water');
        settled = true;
      } else if (!insidePark) {
        settleLie('ob');
        settled = true;
      } else if (obZoneNow && (py < OB_LAND_Y || (f.floor > GROUND && py < f.floor + 0.05))) {
        settleLie('ob', obZoneNow.label);
        settled = true;
      } else {
        if (f.solidHit) {
          solidHitEffects(f.solidHit, speed);
          f.solidHit = null;
        }
        const tc = treeInteraction(f) || carouselHorseContact(f) || wheelContact(f);
        if (tc) {
          throwState.pos.copy(f.pos);
          throwState.vel.copy(f.vel);
          disc.position.copy(f.pos);
          if (tc.kind === 'trunk' && tc.c && tc.c.mat) {
            // A lamp post, column, railing or table rather than a tree.
            playWallHit(throwState.pos, tc.c.mat, speed);
            shakeAmt = Math.max(shakeAmt, 0.1);
            const [dr, dg, db] = MAT_DUST[tc.c.mat] || MAT_DUST.concrete;
            particleFX.dustBurst(throwState.pos, { x: tc.nx, z: tc.nz }, 6, dr, dg, db);
          } else if (tc.kind === 'trunk') {
            playThud(throwState.pos);
            shakeAmt = Math.max(shakeAmt, 0.14);
            particleFX.barkBurst(throwState.pos, { x: tc.nx, z: tc.nz }, 9);
          } else {
            playRustle();
            particleFX.leafFlutter(throwState.pos, 7);
            showToast('LEAF GRAZE', 'bad', 700);
          }
        }
        // Every touchdown is heard: the first, and each one after a skip.
        if (hit === 'fly') {
          f.airborne = true;
        } else if (f.airborne !== false) {
          f.airborne = false;
          const topMat = f.floor > GROUND ? _restMat : null;
          playTouchdown(throwState.pos, speed, topMat);
          if (topMat) {
            const [dr, dg, db] = MAT_DUST[topMat] || MAT_DUST.concrete;
            particleFX.dustBurst(throwState.pos, { x: 0, z: 0 }, 5, dr, dg, db);
          } else {
            particleFX.turfBurst(throwState.pos, throwState.vel, hit === 'skip' ? 14 : 6);
          }
        } else if (hit === 'roll' && speed > 2.0 && f.floor <= GROUND && Math.random() < 0.25) {
          particleFX.turfBurst(throwState.pos, throwState.vel, 3);
        }
        if (hit === 'stop') {
          settleLie('ground');
          settled = true;
        }
      }
    }
    // Draw the disc between the last two physics steps so motion stays smooth
    // when the display rate and the 120 Hz step rate don't line up.
    if (throwState.flying && !settled && throwState.flight) {
      const a = Math.min(1, throwState.flightAcc / FLIGHT_DT);
      disc.position.lerpVectors(throwState.stepPrev, throwState.flight.pos, a);
    }
    updateTrail();
    const curFlightDist = Math.hypot(
      throwState.pos.x - throwState.launchPos.x,
      throwState.pos.z - throwState.launchPos.z
    );
    if (throwState.pos.y > throwState.peakY) throwState.peakY = throwState.pos.y;
    throwState.flightDist = curFlightDist;
    updateTelemetry(throwState.flightDist, throwState.peakY, throwState.vel.length());
    if (disc.userData.spin && throwState.vel.length() > 1.2) {
      disc.userData.spin.rotation.y += 24 * dt;
    }
  }

  tickBasketSways(dt);
  updateCameraFov(dt);

  if (landing.active) {
    landing.t += dt;
    if (landing.t >= landing.hold) {
      if (landing.settle) finishSettle();
      else landing.active = false;
    }
  }

  const watching = throwState.flying || landing.active;
  const follow = watching ? disc.position : thrower.position;
  shadowBlob.position.x = follow.x;
  shadowBlob.position.z = follow.z;
  const height = watching ? disc.position.y : 1.1;
  const s = THREE.MathUtils.clamp(0.35 + height * 0.18, 0.4, 1.6);
  shadowBlob.scale.setScalar(s);
  shadowBlob.material.opacity = THREE.MathUtils.clamp(0.32 - height * 0.03, 0.08, 0.32);

  const watchingShot = state.mode === 'play'
    && (throwState.releasing || throwState.flying || landing.active || holeTour.active || state.holeDone);
  if (watchingShot !== hudWatching) {
    hudWatching = watchingShot;
    hud.classList.toggle('is-watching', watchingShot);
  }

  if (state.mode === 'play') {
    updateCamera(dt);
    drawMinimap();
    if (isMapOpen()) drawOverviewMap(t);
    if (!throwState.flying && !throwState.releasing && !landing.active) updatePreview();

    // Animate slow-moving continuous hue flowing through the trajectory line
    if (previewLine.visible && previewCount > 1) {
      previewShader.uniforms.uTime.value = t;
    }

    // Animate clean ground landing target flush on turf (water color cached in updatePreview)
    if (landMark.visible) {
      const lt = now * 0.003;
      const pulseScale = 1.0 + Math.sin(lt * 2.2) * 0.22;
      landPulse.scale.set(pulseScale, pulseScale, 1);
      landPulse.material.opacity = 0.35 + Math.sin(lt * 2.2) * 0.30;
      landRing.rotation.z = lt * 0.5;
    }
  } else {
    previewLine.visible = false;
    aimLine.visible = false;
    landMark.visible = false;
    const orbit = now * 0.00022;
    const kIdle = 1 - Math.exp(-3.2 * dt);

    if (state.mode === 'done') {
      const fh = currentHole();
      const by = fh.basketY || 0;
      idleCamGoal.set(
        fh.basket[0] + Math.sin(orbit * 1.4) * 5.8,
        2.1 + by * 0.5,
        fh.basket[2] + Math.cos(orbit * 1.4) * 5.8
      );
      idleLookGoal.set(fh.basket[0], 0.95 + by, fh.basket[2]);
    } else {
      const h0 = activeHoles()[0];
      const yaw0 = holeYaw(h0);
      const backDist = 3.6 + Math.cos(orbit) * 0.45;
      const sideOffset = 1.35 + Math.sin(orbit) * 0.65;
      idleCamGoal.set(
        h0.tee[0] - Math.sin(yaw0) * backDist + Math.cos(yaw0) * sideOffset,
        1.62 + Math.sin(orbit * 0.7) * 0.08,
        h0.tee[2] - Math.cos(yaw0) * backDist - Math.sin(yaw0) * sideOffset
      );
      idleLookGoal.set(
        h0.tee[0] + Math.sin(yaw0) * 18.0 + Math.cos(yaw0) * Math.sin(orbit) * 0.9,
        1.25,
        h0.tee[2] + Math.cos(yaw0) * 18.0 - Math.sin(yaw0) * Math.sin(orbit) * 0.9
      );
    }
    camera.position.lerp(idleCamGoal, kIdle);
    camLook.lerp(idleLookGoal, kIdle);
    camera.lookAt(camLook);
  }

  particleFX.update(dt);
  tickAmbientSounds(t);

  // On-demand shadow map: skip full 2048px depth pass when scene shadows are static!
  if (
    shadowNeedsUpdate ||
    world.consumeShadowDirty?.() ||
    throwState.flying ||
    throwState.releasing ||
    recover.active ||
    activeBasketSways.size > 0
  ) {
    renderer.shadowMap.needsUpdate = true;
    shadowNeedsUpdate = false;
  }

  let sx = 0;
  let sy = 0;
  if (shakeAmt > 0.002) {
    sx = (Math.random() - 0.5) * 2 * shakeAmt;
    sy = (Math.random() - 0.5) * 2 * shakeAmt;
    camera.position.x += sx;
    camera.position.y += sy;
    shakeAmt *= Math.exp(-14 * rawDt);
  } else {
    shakeAmt = 0;
  }

  updateHudLayout(rawDt);
  renderer.render(scene, camera);

  if (sx !== 0 || sy !== 0) {
    camera.position.x -= sx;
    camera.position.y -= sy;
  }

  if (PERF_ENABLED && perfOverlayEl) {
    if (!perfBootMs) perfBootMs = Math.round(now);
    if (frameDeltaMs > 0.1 && frameDeltaMs < 500) {
      perfFrameSamples[perfSampleIdx] = frameDeltaMs;
      perfSampleIdx = (perfSampleIdx + 1) % perfFrameSamples.length;
      if (perfSampleCount < perfFrameSamples.length) perfSampleCount++;
    }
    if (now - perfLastFlush >= 250) {
      perfLastFlush = now;
      let sum = 0;
      const arr = [];
      for (let i = 0; i < perfSampleCount; i++) {
        const v = perfFrameSamples[i];
        sum += v;
        arr.push(v);
      }
      arr.sort((a, b) => a - b);
      const avg = perfSampleCount ? sum / perfSampleCount : 0;
      const p95 = arr.length ? arr[Math.min(arr.length - 1, Math.floor(arr.length * 0.95))] : 0;
      const fps = avg > 0 ? Math.round(1000 / avg) : 0;
      const info = renderer.info;
      perfOverlayEl.textContent =
        `PERF [${state.courseId}/${settings.quality}] boot:${perfBootMs}ms | ${fps}fps avg:${avg.toFixed(1)}ms p95:${p95.toFixed(1)}ms\n` +
        `calls:${info.render.calls} tris:${(info.render.triangles / 1000).toFixed(1)}k geos:${info.memory.geometries} tex:${info.memory.textures}`;
    }
  }

  if (!platformReadySent) {
    platformReadySent = true;
    platform.ready();
  }
  requestAnimationFrame(frame);
}

// On a phone the shot panel is a sheet over the bottom half of the screen.
// While it is up, lift the picture by a quarter of the height it covers, so
// the thrower and the fairway sit in the open part above it rather than at
// its edge; ease back when it tucks away for a throw or a flyover. On a phone
// held sideways the panel takes the right half or so: slide the picture left
// by a quarter of the width it covers, the same way. On a roomier screen,
// with the panel at the side, nothing moves.
const PANEL_SHIFT_SHARE = 0.25;
const throwPanelEl = document.getElementById('throw-panel');
const topbarEl = document.getElementById('topbar');
const windChipEl = document.getElementById('wind-chip');
const camControlsEl = document.getElementById('cam-controls');
let panelShift = 0;
let panelShiftX = 0;
let camTop = -1;
let topbarBottom = -1;
function updateHudLayout(dt) {
  // The tutorial card sits under the top bar's chips above it, at the left
  // (the bar's right end, the buttons, may wrap lower), however they wrap.
  if (topbarEl && state.mode === 'play') {
    let low = 0;
    for (const el of topbarEl.children) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.left < 360) low = Math.max(low, r.bottom);
    }
    const b = Math.round(low || topbarEl.getBoundingClientRect().bottom);
    if (b !== topbarBottom) {
      topbarBottom = b;
      document.documentElement.style.setProperty('--topbar-bottom', `${b}px`);
    }
  }
  let target = 0;
  if (state.mode === 'play' && window.innerWidth <= 640) {
    // The camera icons sit beside the wind chip, wherever the top bar wraps
    // it; under the whole bar if there is no room beside it.
    if (windChipEl && camControlsEl) {
      const w = windChipEl.getBoundingClientRect();
      const roomy = window.innerWidth - 8 - (w.right + 6) >= 180;
      const top = Math.round(roomy ? w.top : topbarEl.getBoundingClientRect().bottom + 6);
      const left = roomy ? Math.round(w.right + 6) : 8;
      const key = top * 10000 + left;
      if (key !== camTop) {
        camTop = key;
        camControlsEl.style.setProperty('--cam-top', `${top}px`);
        camControlsEl.style.setProperty('--cam-left', `${left}px`);
        camControlsEl.style.setProperty('--cam-h', `${Math.round(roomy ? w.height : 44)}px`);
      }
    }
    if (throwPanelEl && !hudWatching) {
      const r = throwPanelEl.getBoundingClientRect();
      if (r.width > window.innerWidth * 0.7) target = Math.max(0, window.innerHeight - r.top) * PANEL_SHIFT_SHARE;
    }
  }
  let targetX = 0;
  if (state.mode === 'play' && window.innerHeight <= 500 && window.innerWidth > 640 && throwPanelEl && !hudWatching) {
    const r = throwPanelEl.getBoundingClientRect();
    if (r.width > window.innerWidth * 0.45) targetX = Math.max(0, window.innerWidth - r.left) * PANEL_SHIFT_SHARE;
  }
  const ease = (from, to) => (Math.abs(to - from) < 0.5 ? to : from + (to - from) * (1 - Math.exp(-dt * 9)));
  const next = ease(panelShift, target);
  const nextX = ease(panelShiftX, targetX);
  if (next === panelShift && nextX === panelShiftX && (next !== 0 || nextX !== 0) === Boolean(camera.view?.enabled)) return;
  panelShift = next;
  panelShiftX = nextX;
  applyPanelViewOffset();
}

function applyPanelViewOffset() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  if (panelShift < 0.5 && panelShiftX < 0.5) camera.clearViewOffset();
  else camera.setViewOffset(w, h, panelShiftX, panelShift, w, h);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  if (camera.view?.enabled) applyPanelViewOffset();
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  if (isMapOpen()) {
    measureOverviewMap();
    drawOverviewMap(performance.now() * 0.001);
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    music.suspend?.();
    if (audioCtx && audioCtx.state === 'running') {
      audioCtx.suspend?.().catch?.(() => {});
    }
  } else {
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume?.().catch?.(() => {});
    }
    music.resume?.();
  }
});

canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault();
  showWebglBanner(true);
});
canvas.addEventListener('webglcontextrestored', () => {
  showWebglBanner(false);
});

// --- Tutorial -----------------------------------------------------------------
// One guided hole (Queen City Riverfront #1: a wide plaza, par 3) in calm air. A coach card
// explains each control and moves on once the player has actually used it.
// Nothing is saved except that the tutorial was finished.
const TUTORIAL_COURSE = 'riverfront';
const TUTORIAL_HOLE = 0;
const coachEl = document.getElementById('coach');
const coachTitle = document.getElementById('coach-title');
const coachBody = document.getElementById('coach-body');
const coachKeys = document.getElementById('coach-keys');
const coachActions = document.getElementById('coach-actions');
const coachSteps = document.getElementById('coach-steps');
const sliderRowOf = (id) => () => document.getElementById(id)?.closest('.slider-row');

// "dot" is the progress pip the step lights; "watch" names the value whose
// change completes an action step, with the smallest change that counts.
// Keyboard wording, or touch wording on a touch screen (styles.css swaps them).
const keyOrTouch = (keys, touch) => `<span class="hint-key">${keys}</span><span class="hint-touch">${touch}</span>`;
const TUTORIAL_STEPS = {
  intro: {
    dot: 0,
    title: 'Welcome to the tee',
    body: () => 'This is <b>Ballpark Plaza</b>, hole 1 on the Queen City Riverfront: a par 3, so a good score is 3 throws. The camera is flying down the hole to show you the basket.',
    keys: '<span class="hint-key"><kbd>Enter</kbd> skip the flyover</span><span class="hint-touch">Tap to skip the flyover</span>',
  },
  aim: {
    dot: 1,
    title: 'Aim',
    body: () => 'The <b>dotted line</b> is where your disc will fly; the <b>ring</b> is where it lands. Turn until the line heads down the fairway.',
    keys: keyOrTouch('Hold <kbd>A</kbd> <kbd>D</kbd> or <kbd>←</kbd> <kbd>→</kbd> · or drag on the ground', 'Drag on the ground, or the Aim slider'),
    focus: sliderRowOf('arm-angle'),
    watch: () => throwState.angle,
    need: 2,
  },
  disc: {
    dot: 2,
    title: 'Pick a disc',
    body: () => {
      const btn = document.querySelector(`.disc-btn[data-disc="${throwState.discId}"] .dn`);
      const inHand = btn ? ` You're holding the <b>${btn.textContent}</b>.` : '';
      return `<b>Drivers</b> fly furthest but hook hard at the end. <b>Putters</b> are slow and true, for near the basket.${inHand} Pick one for this long first shot.`;
    },
    keys: keyOrTouch('<kbd>1</kbd>–<kbd>6</kbd> or click the bag', 'Tap a disc in the bag'),
    focus: () => document.getElementById('disc-bag'),
    watch: () => discPicks,
    keep: 'Keep this disc',
  },
  tilt: {
    dot: 3,
    title: 'Tilt the disc',
    body: () => '<b>Disc angle</b> bends the flight. <b>Hyzer</b> and <b>anhyzer</b> curve opposite ways. Try both and watch the line bend, then settle near <b>Flat</b>.',
    keys: keyOrTouch('<kbd>Q</kbd> <kbd>E</kbd> · or the Disc angle slider', 'The Disc angle slider'),
    focus: sliderRowOf('disc-angle'),
    watch: () => throwState.hyzer,
    need: 6,
  },
  power: {
    dot: 4,
    title: 'Set the power',
    body: () => '<b>Power</b> sets the distance. Put the landing ring where you want to finish. The panel shows the estimate in feet.',
    keys: keyOrTouch('Hold <kbd>W</kbd> <kbd>S</kbd> or <kbd>↑</kbd> <kbd>↓</kbd> · or the Power slider', 'The Power slider'),
    focus: sliderRowOf('power'),
    watch: () => throwState.power,
    need: 4,
  },
  throw: {
    dot: 5,
    title: 'Throw it',
    body: () => '<b>Hold</b> to wind up: the meter fills. <b>Release on the white mark</b> for a perfect throw. Early or late throws short or long, and pulls your aim off line.',
    keys: keyOrTouch('Hold <kbd>Space</kbd> or the button · <kbd>Enter</kbd> throws exactly on the mark', 'Hold the throw button; let go on the mark'),
    focus: () => document.getElementById('throw-btn'),
  },
  flight: {
    dot: 6,
    title: 'In the air',
    body: () => `The disc fades as it slows. Wind pushes it too (it is calm today). ${keyOrTouch('Right-drag orbits the camera; scroll zooms.', 'The camera buttons orbit and zoom.')}`,
    keys: '',
  },
  again: {
    dot: 6,
    title: 'Go again',
    body: () => {
      const d = tutorialDistToBasket();
      const ft = feet(d);
      if (d < PUTT_RANGE) {
        return `${ft} ft out: putting range. You're holding the <b>Putter</b> and the power is set to reach the chains. Keep it flat and release on the mark.`;
      }
      if (d <= 40) {
        return `${ft} ft to go. You walked to your disc, and power reset for the new distance. A <b>Mid</b> or <b>Approach</b> disc is easier to land close.`;
      }
      return `${ft} ft to go. You walked to your disc, and power reset for the new distance. Check your aim and throw again.`;
    },
    keys: 'Same controls: aim, disc, tilt, power, throw',
    focus: () => (tutorialDistToBasket() < PUTT_RANGE ? document.getElementById('throw-btn') : null),
  },
  done: {
    dot: 7,
    title: 'Holed out!',
    body: () => {
      const h = currentHole();
      const n = state.strokes;
      return `<b>${n} throw${n === 1 ? '' : 's'}</b> on a par ${h.par}: ${resultName(n, h.par).toLowerCase()}. That's the whole game. Earn up to 3 stars per hole, and shoot under par to master a course. ${keyOrTouch('<b>M</b> opens the course map; <b>?</b> lists every key.', '<b>Map</b> shows the whole course; <b>?</b> opens the Field Manual.')}`;
    },
    keys: '',
  },
};
const TUTORIAL_ORDER = ['intro', 'aim', 'disc', 'tilt', 'power', 'throw', 'flight', 'again', 'done'];
const TUTORIAL_DOTS = 8;

function tutorialDistToBasket() {
  const h = currentHole();
  return Math.hypot(throwState.lie.x - h.basket[0], throwState.lie.z - h.basket[2]);
}

function updateTutorialMenuItem() {
  const sub = document.getElementById('tutorial-sub');
  if (!sub) return;
  const done = platform.getSave()?.settings?.tutorialDone === true;
  sub.textContent = done ? 'Completed · replay any time' : 'New? Start here · one guided hole';
}

function startTutorial() {
  cancelCharge();
  const prevPro = settings.proControls;
  state.courseId = TUTORIAL_COURSE;
  // The tutorial teaches the full panel, whatever the saved controls setting.
  settings.proControls = true;
  applySettings();
  startRound(TUTORIAL_HOLE, true, true);
  state.tutorial = { step: '', prevPro, metAt: 0, quietAt: 0, start: null, last: null, lie: '' };
  // Calm air so the first lesson is only about the controls.
  state.wind.set(0, 0, 0);
  state.windLabel = 'Calm';
  music.setWindIntensity?.(0);
  updateHud();
  updatePreview();
  tutorialGo('intro');
}

function endTutorial() {
  const t = state.tutorial;
  if (!t) return;
  state.tutorial = null;
  settings.proControls = t.prevPro;
  applySettings();
  clearCoachFocus();
  coachEl?.classList.add('hidden');
}

function clearCoachFocus() {
  document.querySelectorAll('.coach-focus').forEach((el) => el.classList.remove('coach-focus'));
}

function tutorialGo(step) {
  const t = state.tutorial;
  if (!t || !coachEl) return;
  const def = TUTORIAL_STEPS[step];
  t.step = step;
  t.metAt = 0;
  t.quietAt = 0;
  if (step === 'power' && throwState.power > MAX_POWER - 12) {
    // A long hole can start at full power, where W does nothing. Leave room
    // so either key visibly works.
    throwState.power = MAX_POWER - 12;
    syncInputsFromState();
    updateHud();
    updatePreview();
  }
  t.start = def.watch ? def.watch() : null;
  t.last = t.start;
  if (step === 'done') {
    platform.saveState({ settings: { tutorialDone: true } }, { flush: true });
  }
  renderCoach();
  coachEl.classList.remove('hidden', 'bump');
  void coachEl.offsetWidth;
  coachEl.classList.add('bump');
}

function renderCoach() {
  const t = state.tutorial;
  const def = TUTORIAL_STEPS[t.step];
  coachTitle.textContent = def.title;
  coachBody.innerHTML = def.body();
  coachKeys.innerHTML = def.keys || '';
  let pips = '';
  for (let i = 0; i < TUTORIAL_DOTS; i++) {
    pips += `<i class="${i < def.dot ? 'done' : i === def.dot ? 'now' : ''}"></i>`;
  }
  coachSteps.innerHTML = pips;

  let actions = '';
  if (def.watch) {
    actions += `<button type="button" class="coach-btn" data-coach="skip">${def.keep || 'Skip step'}</button>`;
  }
  if (t.step === 'done') {
    actions =
      '<button type="button" class="coach-btn primary" data-coach="play">Play the Riverfront</button>' +
      '<button type="button" class="coach-btn" data-coach="menu">Main menu</button>' +
      '<button type="button" class="coach-btn" data-coach="replay">Replay</button>';
  }
  coachActions.innerHTML = actions;

  clearCoachFocus();
  def.focus?.()?.classList.add('coach-focus');
}

function tutorialNext() {
  const t = state.tutorial;
  const i = TUTORIAL_ORDER.indexOf(t.step);
  tutorialGo(TUTORIAL_ORDER[Math.min(i + 1, TUTORIAL_ORDER.length - 1)]);
}

function tutorialTick(now) {
  const t = state.tutorial;
  if (!t || state.mode !== 'play') return;
  const def = TUTORIAL_STEPS[t.step];

  // The hole can end from any step (a lucky throw); hole-out timing is handled
  // by scheduleHoleAdvance, which calls tutorialGo('done').
  if (state.holeDone || t.step === 'done') return;

  if (throwState.flying && t.step !== 'flight') {
    tutorialGo('flight');
    return;
  }

  switch (t.step) {
    case 'intro':
      if (!holeTour.active) tutorialNext();
      return;
    case 'flight':
      if (!throwState.flying && !throwState.releasing && state.strokes > 0 && !holeTour.active) {
        t.lie = '';
        tutorialGo('again');
      }
      return;
    case 'again': {
      // New lie (or a re-throw from the same spot): refresh the advice.
      const lieKey = `${throwState.lie.x.toFixed(1)},${throwState.lie.z.toFixed(1)}`;
      if (lieKey !== t.lie) {
        t.lie = lieKey;
        renderCoach();
      }
      return;
    }
    default:
      break;
  }

  if (!def.watch) return;
  const v = def.watch();
  const moved = typeof v === 'number' ? Math.abs(v - t.start) >= (def.need || 1) : v !== t.start;
  if (v !== t.last) {
    t.last = v;
    t.quietAt = now;
  }
  if (moved && !t.metAt) {
    t.metAt = now;
    coachKeys.innerHTML = '<span class="coach-check">✓ Nice. Moving on when you let go…</span>';
  }
  // Wait until the player stops adjusting before moving on, so a held key is
  // not cut off mid-turn.
  if (t.metAt && now - t.quietAt > 1100) tutorialNext();
}

coachActions?.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-coach]');
  if (!btn || !state.tutorial) return;
  btn.blur();
  const act = btn.dataset.coach;
  if (act === 'skip') tutorialNext();
  else if (act === 'menu') showMenu('main');
  else if (act === 'replay') startTutorial();
  else if (act === 'play') {
    endTutorial();
    state.courseId = TUTORIAL_COURSE;
    startRound(0, false);
  }
});
document.getElementById('coach-quit')?.addEventListener('click', () => showMenu('main'));
document.getElementById('tutorial-btn')?.addEventListener('click', startTutorial);
updateTutorialMenuItem();

// --- Playtest tools ------------------------------------------------------------
// Open with the backtick key or the menu's Playtest item. Rounds started here
// (and any hole you restart, skip or putt-test) never save records or stats.
// Quick-start links: ?course=mall&hole=3 (add &skip to skip the flyover,
// &playtest to open the panel).
const playtestEl = document.getElementById('playtest-panel');
const ptCourse = document.getElementById('pt-course');
const ptHole = document.getElementById('pt-hole');

function isPlaytestOpen() {
  return Boolean(playtestEl && !playtestEl.classList.contains('hidden'));
}

function fillPlaytestHoles(courseId, selectIdx = 0) {
  const course = COURSES[courseId] || COURSES.riverfront;
  ptHole.innerHTML = course.holes
    .map((h, i) => `<option value="${i}">${h.num}. ${h.name} · par ${h.par} · ${feet(holeLength(h))} ft</option>`)
    .join('');
  ptHole.value = String(Math.max(0, Math.min(course.holes.length - 1, selectIdx)));
}

function syncPlaytestPanel() {
  if (!playtestEl) return;
  if (!ptCourse.options.length) {
    ptCourse.innerHTML = Object.values(COURSES)
      .map((c) => `<option value="${c.id}">${c.name}</option>`)
      .join('');
  }
  ptCourse.value = state.courseId;
  fillPlaytestHoles(state.courseId, state.mode === 'play' ? state.holeIndex : 0);
  document.getElementById('pt-skip').checked = settings.skipTour;
  const inPlay = state.mode === 'play';
  for (const id of ['pt-prev', 'pt-next', 'pt-restart', 'pt-putt']) {
    document.getElementById(id).disabled = !inPlay;
  }
  playtestEl.querySelectorAll('[data-ptwind]').forEach((b) => b.classList.toggle('active', b.dataset.ptwind === state.windMode));
}

function openPlaytest() {
  if (!playtestEl) return;
  syncPlaytestPanel();
  playtestEl.classList.remove('hidden');
}

function closePlaytest() {
  playtestEl?.classList.add('hidden');
}

function togglePlaytest() {
  if (isPlaytestOpen()) closePlaytest();
  else openPlaytest();
}

function playtestStart(courseId, holeIdx) {
  if (!COURSES[courseId]) return;
  cancelCharge();
  state.courseId = courseId;
  startRound(Math.max(0, Math.min(COURSES[courseId].holes.length - 1, holeIdx)), true, true);
  showToast('PLAYTEST', 'subtle', 1400, "Scores aren't saved");
  syncPlaytestPanel();
}

function playtestCanAct() {
  return state.mode === 'play' && !throwState.flying && !throwState.releasing;
}

function playtestJump(delta) {
  if (state.mode !== 'play') return;
  const n = activeHoles().length;
  cancelCharge();
  throwState.flying = false;
  throwState.releasing = false;
  state.playtest = true;
  state.playThrough = false;
  startHole((state.holeIndex + delta + n) % n);
  syncPlaytestPanel();
}

function playtestPutt() {
  if (!playtestCanAct()) return;
  const h = currentHole();
  const from = h.corner || h.tee;
  const dx = h.basket[0] - from[0];
  const dz = h.basket[2] - from[2];
  const len = Math.hypot(dx, dz) || 1;
  let x = h.basket[0] - (dx / len) * 8;
  let z = h.basket[2] - (dz / len) * 8;
  if (!isSafeLie(x, z)) {
    x = h.basket[0] - (dx / len) * 5;
    z = h.basket[2] - (dz / len) * 5;
  }
  state.playtest = true;
  cancelCharge();
  cancelHoleTour();
  throwState.lie.set(x, 0, z);
  throwState.savedLie.copy(throwState.lie);
  applyShotDefaults(Math.hypot(h.basket[0] - x, h.basket[2] - z));
  syncInputsFromState();
  placeThrowerAtLie();
  setControlsEnabled(true);
  updateHud();
  updatePreview();
  showToast('PUTT TEST', 'subtle', 1000, `${feet(Math.hypot(h.basket[0] - x, h.basket[2] - z))} ft`);
}

ptCourse?.addEventListener('change', () => fillPlaytestHoles(ptCourse.value, 0));
document.getElementById('pt-go')?.addEventListener('click', () => playtestStart(ptCourse.value, Number(ptHole.value)));
document.getElementById('pt-prev')?.addEventListener('click', () => playtestJump(-1));
document.getElementById('pt-next')?.addEventListener('click', () => playtestJump(1));
document.getElementById('pt-restart')?.addEventListener('click', () => playtestJump(0));
document.getElementById('pt-putt')?.addEventListener('click', playtestPutt);
document.getElementById('pt-close')?.addEventListener('click', closePlaytest);
document.getElementById('title-playtest-btn')?.addEventListener('click', openPlaytest);
document.getElementById('pt-skip')?.addEventListener('change', (e) => {
  settings.skipTour = e.target.checked;
  saveSettings();
});
playtestEl?.querySelectorAll('[data-ptwind]').forEach((btn) => {
  btn.addEventListener('click', () => {
    setWindMode(btn.dataset.ptwind, true);
    if (playtestCanAct()) {
      rollWind();
      updateHud();
      updatePreview();
    }
    syncPlaytestPanel();
  });
});
// Keep the panel's buttons from stealing Space/Enter meant for throwing.
playtestEl?.addEventListener('keydown', (e) => {
  if (e.code === 'Space' || e.code === 'Enter') e.target.blur?.();
});

const initialSave = platform.getSave()?.settings || {};
setTimeOfDay(initialSave.tod || 'day');
setWindMode(initialSave.wind || 'standard');
loadSettings();

const wdUser = platform.getUser();
if (wdUser?.username) {
  const pill = playerPill || document.getElementById('player-pill');
  if (pill) {
    pill.textContent = `Player · ${wdUser.username}`;
    pill.classList.remove('hidden');
  }
}

previewLine.visible = false;
aimLine.visible = false;
landMark.visible = false;
updateBestBadges();
updateResumeSavedBtn();
syncMenuPreview();
updateHud();
platform.syncFromCloud(() => {
  const s = platform.getSave()?.settings || {};
  if (s.tod) setTimeOfDay(s.tod);
  if (s.wind) setWindMode(s.wind);
  if (typeof s.musicMuted === 'boolean') music.setMuted(s.musicMuted);
  loadSettings();
  updateBestBadges();
  updateResumeSavedBtn();
  updateMusicUi();
});

// Quick-start links for playtesting: ?course=mall&hole=3 jumps straight in,
// &skip skips the flyover, &playtest opens the playtest panel.
{
  const qp = new URLSearchParams(location.search);
  const qCourse = qp.get('course');
  if (qp.has('skip')) settings.skipTour = true;
  if (qCourse && COURSES[qCourse]) {
    const qHole = Math.max(1, parseInt(qp.get('hole') || '1', 10) || 1) - 1;
    playtestStart(qCourse, qHole);
  }
  if (qp.has('playtest')) openPlaytest();
}
requestAnimationFrame(frame);

