import * as THREE from 'three';
import * as COURSE from './course.js';
import {
  COURSES,
  ALL_HOLES,
  holePath,
  holeYaw,
  holeLength,
  feet,
  SOLIDS,
  POSTS,
  OB_ZONES,
  LAWNS,
  RIVER,
  FOUNTAIN,
  riverBankZ,
  CAGE,
  BRIDGE,
  STACKS,
  GARAGE,
  GARAGE_CARS,
  MALL,
  ESCALATORS,
  CC_FEATURES,
  CAROUSEL,
  PARK,
  LAGOON,
  DRY_FOUNTAIN,
  COASTER,
  FLUME,
  WHEEL,
  WHEEL_CAR,
  coasterPoint,
  URBAN_ZONES,
  SKYBRIDGES_X,
  distToSegment,
  solidAt,
  postAt,
} from './course.js';

// ---------------------------------------------------------------------------
// Ultimate Urban Disc Golf: scenery for the three urban courses.
// ---------------------------------------------------------------------------

function mulberry32(a) {
  return function rng() {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvasTex(size, paint, repeatX = 1, repeatY = 1) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  paint(c.getContext('2d'), size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  return tex;
}

function addPixelNoise(ctx, s, amount, rBias = 0, gBias = 0, bBias = 0) {
  if (!ctx.getImageData || !ctx.putImageData) return;
  const img = ctx.getImageData(0, 0, s, s);
  const d = img.data;
  let seed = (s * 2654435761) >>> 0;
  for (let i = 0, len = d.length; i < len; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const n = (((seed >>> 24) / 255) - 0.5) * amount;
    d[i] = Math.max(0, Math.min(255, d[i] + n + rBias));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n + gBias));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n + bBias));
  }
  ctx.putImageData(img, 0, 0);
}

// Procedural Equirectangular PBR Environment Map (512x256) for realistic metallic, water & disc reflections
function makeEnvironmentTexture() {
  const w = 512;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');

  // Sky -> Horizon -> Ground vertical radiance gradient
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, '#164684');
  grad.addColorStop(0.22, '#2d6eb3');
  grad.addColorStop(0.42, '#7db2dc');
  grad.addColorStop(0.49, '#edd8c0');
  grad.addColorStop(0.515, '#d8c2a6');
  grad.addColorStop(0.58, '#6f7c58');
  grad.addColorStop(0.76, '#485438');
  grad.addColorStop(1.0, '#262b20');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Soft sunlit cumulus wisps in upper sky hemisphere
  for (let i = 0; i < 28; i++) {
    const cx = ((i * 73) % w);
    const cy = 34 + ((i * 29) % 68);
    const rx = 26 + ((i * 19) % 54);
    const ry = 6 + ((i * 11) % 12);
    const cg = ctx.createRadialGradient(cx, cy, 2, cx, cy, rx);
    cg.addColorStop(0, 'rgba(255, 250, 242, 0.32)');
    cg.addColorStop(1, 'rgba(255, 250, 242, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Bright solar corona reflection lobe for crisp metallic & glossy specular glints
  const sunX = w * 0.28;
  const sunY = h * 0.26;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 3, sunX, sunY, 92);
  sunGlow.addColorStop(0.0, 'rgba(255, 253, 244, 0.98)');
  sunGlow.addColorStop(0.14, 'rgba(255, 236, 192, 0.72)');
  sunGlow.addColorStop(0.45, 'rgba(255, 210, 156, 0.24)');
  sunGlow.addColorStop(1.0, 'rgba(255, 200, 140, 0)');
  ctx.fillStyle = sunGlow;
  ctx.fillRect(0, 0, w, h * 0.56);

  // Warm terracotta / golden ground bounce band along horizon
  const bounce = ctx.createLinearGradient(0, h * 0.47, 0, h * 0.62);
  bounce.addColorStop(0, 'rgba(244, 198, 152, 0)');
  bounce.addColorStop(0.5, 'rgba(224, 158, 108, 0.22)');
  bounce.addColorStop(1, 'rgba(140, 92, 58, 0)');
  ctx.fillStyle = bounce;
  ctx.fillRect(0, h * 0.47, w, h * 0.15);

  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---------------------------------------------------------------------------
// High-Fidelity Procedural Textures
// ---------------------------------------------------------------------------

function makeTextures() {
  // 1. Lush Organic Grass Texture (512x512 tiled 24x24 — crisp fibers & clover at 4x lower VRAM & 6x faster boot)
  const grass = canvasTex(512, (ctx, s) => {
    const grad = ctx.createLinearGradient(0, 0, s, s);
    grad.addColorStop(0, '#365f1e');
    grad.addColorStop(0.5, '#417228');
    grad.addColorStop(1, '#32581c');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, s, s);

    for (let i = 0; i < 90; i++) {
      const x = Math.random() * s;
      const y = Math.random() * s;
      const rx = 10 + Math.random() * 24;
      const ry = 6 + Math.random() * 14;
      ctx.fillStyle = `hsla(${60 + Math.random() * 35}, ${30 + Math.random() * 20}%, ${24 + Math.random() * 14}%, ${0.08 + Math.random() * 0.12})`;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, Math.random() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }

    // Batch grass blades into 6 tonal buckets to avoid thousands of strokeStyle string allocations
    const bladeColors = [
      'rgba(98, 152, 52, 0.58)',
      'rgba(78, 132, 42, 0.62)',
      'rgba(116, 166, 60, 0.55)',
      'rgba(62, 112, 34, 0.65)',
      'rgba(128, 174, 68, 0.50)',
      'rgba(86, 140, 48, 0.60)',
    ];
    ctx.lineWidth = 1.0;
    for (let b = 0; b < bladeColors.length; b++) {
      ctx.strokeStyle = bladeColors[b];
      ctx.beginPath();
      for (let i = 0; i < 1100; i++) {
        const x = Math.random() * s;
        const y = Math.random() * s;
        const len = 3 + Math.random() * 6;
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * 0.8;
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
      }
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(118, 168, 62, 0.68)';
    for (let c = 0; c < 65; c++) {
      const cx = Math.random() * s;
      const cy = Math.random() * s;
      for (let leaf = 0; leaf < 3; leaf++) {
        const ang = (leaf / 3) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(ang) * 2.4, cy + Math.sin(ang) * 2.4, 2.0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }, 24, 24);

  const grassBump = canvasTex(256, (ctx, s) => {
    const img = ctx.createImageData(s, s);
    const d = img.data;
    let seed = 0x51a7b3c9;
    for (let i = 0; i < d.length; i += 4) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const v = 90 + ((seed >>> 24) * 76 >> 8);
      d[i] = d[i + 1] = d[i + 2] = v;
      d[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }, 24, 24);
  grassBump.colorSpace = THREE.NoColorSpace;

  const fairwayTex = canvasTex(512, (ctx, s) => {
    ctx.fillStyle = '#487d2c';
    ctx.fillRect(0, 0, s, s);
    const stripeW = s / 8;
    for (let i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 255, 255, 0.055)' : 'rgba(0, 0, 0, 0.055)';
      ctx.fillRect(0, i * stripeW, s, stripeW);
    }
    addPixelNoise(ctx, s, 26, -2, 3, -3);
  }, 4, 16);

  const greenTex = canvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#4c862f';
    ctx.fillRect(0, 0, s, s);
    addPixelNoise(ctx, s, 24, -2, 3, -3);
  }, 6, 6);

  const straw = canvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#574226';
    ctx.fillRect(0, 0, s, s);
    const strawCols = [
      'rgba(116, 86, 46, 0.72)',
      'rgba(88, 62, 32, 0.75)',
      'rgba(138, 106, 58, 0.68)',
      'rgba(72, 50, 26, 0.78)',
    ];
    ctx.lineWidth = 1.1;
    for (let b = 0; b < strawCols.length; b++) {
      ctx.strokeStyle = strawCols[b];
      ctx.beginPath();
      for (let i = 0; i < 360; i++) {
        const x = Math.random() * s;
        const y = Math.random() * s;
        ctx.moveTo(x, y);
        ctx.lineTo(x + (Math.random() - 0.5) * 10, y + 3 + Math.random() * 8);
      }
      ctx.stroke();
    }
  }, 3, 3);

  const bark = canvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#4f3e30';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 55; i++) {
      const x = Math.random() * s;
      const w = 2 + Math.random() * 7;
      ctx.fillStyle = `hsla(26, 16%, ${18 + Math.random() * 22}%, 0.75)`;
      ctx.fillRect(x, 0, w, s);
    }
    for (let i = 0; i < 160; i++) {
      ctx.fillStyle = `hsla(${80 + Math.random() * 25}, 30%, ${36 + Math.random() * 22}%, ${0.2 + Math.random() * 0.35})`;
      ctx.beginPath();
      ctx.ellipse(Math.random() * s, Math.random() * s, 2 + Math.random() * 5, 3 + Math.random() * 7, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }, 1, 4);

  const leaf = canvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#346524';
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 650; i++) {
      ctx.fillStyle = `hsla(${95 + Math.random() * 32}, 54%, ${26 + Math.random() * 26}%, 0.85)`;
      ctx.beginPath();
      ctx.ellipse(Math.random() * s, Math.random() * s, 4 + Math.random() * 9, 3 + Math.random() * 6, Math.random() * 4, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  const concrete = canvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#b2aea3';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 2) {
      ctx.fillStyle = `rgba(0, 0, 0, ${0.03 + Math.random() * 0.04})`;
      ctx.fillRect(0, y, s, 1);
    }
    addPixelNoise(ctx, s, 22);
  }, 1, 2);

  const asphalt = canvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#444442';
    ctx.fillRect(0, 0, s, s);
    addPixelNoise(ctx, s, 32);
  }, 4, 4);

  // Multi-octave normalized tangent-space water normal map (256x256 seamless tiling — 4x faster boot)
  const waterNormal = canvasTex(256, (ctx, s) => {
    const imgData = ctx.createImageData(s, s);
    const data = imgData.data;
    const tau = Math.PI * 2;
    for (let y = 0; y < s; y++) {
      const v = (y / s) * tau;
      for (let x = 0; x < s; x++) {
        const u = (x / s) * tau;
        const dx =
          Math.sin(u * 3 + v * 2) * 0.36 +
          Math.cos(u * 7 - v * 4) * 0.26 +
          Math.sin(u * 11 + v * 9) * 0.18 +
          Math.cos(u * 17 - v * 13) * 0.10;
        const dy =
          Math.cos(u * 2 + v * 3) * 0.36 +
          Math.sin(u * 5 - v * 7) * 0.26 +
          Math.cos(u * 9 - v * 11) * 0.18 +
          Math.sin(u * 15 + v * 17) * 0.10;
        const dz = 1.0;
        const invLen = 1 / Math.sqrt(dx * dx + dy * dy + 1.0);
        const idx = (y * s + x) * 4;
        data[idx] = ((dx * invLen * 0.5 + 0.5) * 255) | 0;
        data[idx + 1] = ((dy * invLen * 0.5 + 0.5) * 255) | 0;
        data[idx + 2] = ((dz * invLen * 0.5 + 0.5) * 255) | 0;
        data[idx + 3] = 255;
      }
    }
    ctx.putImageData(imgData, 0, 0);
  }, 5, 5);
  waterNormal.colorSpace = THREE.NoColorSpace;

  // Lacy shoreline foam texture (used on RingGeometry around water bodies)
  const waterFoam = canvasTex(256, (ctx, s) => {
    ctx.clearRect(0, 0, s, s);
    const grad = ctx.createLinearGradient(0, 0, 0, s);
    grad.addColorStop(0.0, 'rgba(235, 250, 252, 0.0)');
    grad.addColorStop(0.45, 'rgba(235, 250, 252, 0.42)');
    grad.addColorStop(0.82, 'rgba(255, 255, 255, 0.78)');
    grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.15)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, s, s);
    for (let i = 0; i < 300; i++) {
      const fx = Math.random() * s;
      const fy = s * (0.28 + Math.random() * 0.68);
      ctx.fillStyle = `rgba(255, 255, 255, ${0.22 + Math.random() * 0.45})`;
      ctx.beginPath();
      ctx.ellipse(fx, fy, 2 + Math.random() * 7, 1.2 + Math.random() * 3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }, 18, 1);

  const shore = canvasTex(256, (ctx, s) => {
    ctx.fillStyle = '#8e7e66';
    ctx.fillRect(0, 0, s, s);
    addPixelNoise(ctx, s, 44, 0, -4, -8);
  }, 16, 2);

  return {
    grass,
    grassBump,
    fairwayTex,
    greenTex,
    straw,
    bark,
    leaf,
    concrete,
    asphalt,
    waterNormal,
    waterFoam,
    shore,
    sandstone: null,
    sandstoneRock: null,
    sandstoneBump: null,
    desertSand: null,
    slickrockFairway: null,
    moabGreenTex: null,
  };
}


// ---------------------------------------------------------------------------
// Tee sign face
// ---------------------------------------------------------------------------
function makeSignTexture(hole) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 320;
  const ctx = c.getContext('2d');
  ctx.scale(0.5, 0.5);
  const indoor = Boolean(hole.indoor);
  const accent = indoor ? '#e8a23a' : '#3fb6c8';

  ctx.fillStyle = '#16191c';
  ctx.fillRect(0, 0, 512, 640);
  ctx.fillStyle = accent;
  ctx.fillRect(14, 14, 484, 612);
  ctx.fillStyle = '#1b1f23';
  ctx.fillRect(24, 24, 464, 592);
  ctx.fillStyle = indoor ? '#2a2016' : '#14252b';
  ctx.fillRect(24, 24, 464, 160);
  ctx.fillStyle = accent;
  ctx.fillRect(24, 184, 464, 6);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 130px "Big Shoulders Display", Impact, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(hole.num), 256, 108);

  ctx.fillStyle = '#f8f4ec';
  ctx.font = 'bold 34px "Outfit", "Segoe UI", sans-serif';
  ctx.fillText(hole.name.toUpperCase(), 256, 240, 436);

  ctx.fillStyle = '#262c31';
  ctx.beginPath();
  ctx.roundRect(56, 290, 400, 110, 16);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = accent;
  ctx.font = 'bold 32px sans-serif';
  ctx.fillText(`PAR ${hole.par}`, 156, 345);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${feet(holeLength(hole))} FT`, 356, 345);

  if (hole.blurb) {
    ctx.fillStyle = '#c8c4bc';
    ctx.font = 'italic 20px sans-serif';
    const words = hole.blurb.split(' ');
    const lines = [];
    let line = '';
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > 420 && line) {
        lines.push(line);
        line = w;
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);
    lines.slice(0, 3).forEach((ln, idx) => ctx.fillText(ln, 256, 446 + idx * 28, 432));
  }

  const course = COURSES[hole.course];
  ctx.fillStyle = indoor ? 'rgba(232, 162, 58, 0.6)' : 'rgba(63, 182, 200, 0.6)';
  ctx.font = '600 18px sans-serif';
  ctx.fillText(course ? `${course.name} · ${course.location}`.toUpperCase() : 'ULTIMATE URBAN DISC GOLF', 256, 580);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// ---------------------------------------------------------------------------
// City textures. Most are tiled in world units (see boxGeo / planeGeo), so a
// texture's `unit` says how many metres one repeat covers.
// ---------------------------------------------------------------------------
function rectTex(w, h, paint) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  paint(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

function noiseRect(ctx, w, h, amount) {
  if (!ctx.getImageData) return;
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  let seed = (w * 7919 + h * 104729) >>> 0;
  for (let i = 0; i < d.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const n = (((seed >>> 24) / 255) - 0.5) * amount;
    d[i] = Math.max(0, Math.min(255, d[i] + n));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
  }
  ctx.putImageData(img, 0, 0);
}

const STORE_NAMES = [
  ['LUMEN & CO', '#f2d48a'], ['HEARTH HOME', '#f0a070'], ['PIXEL ARCADE', '#7ae0ff'], ['RIDGE OUTFITTERS', '#9fe08a'],
  ['SUGAR SPOOL', '#ff9ac8'], ['BOOKHAVEN', '#ffe9b0'], ['KICKS LAB', '#ff6a5a'], ['VELVET ROSE', '#e8a0ff'],
  ['TIDEWATER TEES', '#80d0ff'], ['COPPER KETTLE', '#ffb060'], ['NORTH STAR OPTICS', '#c8e4ff'], ['GLIMMER JEWELERS', '#ffe680'],
  ['GAME VAULT', '#9affc8'], ['PETAL POST', '#ffb0c0'], ['SOUND SHACK', '#ffd060'], ['MAPLE SHOE CO', '#ffc890'],
];

// Two store bays, two levels: 24 m wide by 12 m tall.
function makeStorefrontTex(variant) {
  return rectTex(1024, 512, (ctx, W, H) => {
    const px = W / 24;
    const y = (m) => H - m * px;
    ctx.fillStyle = '#e9e1d2';
    ctx.fillRect(0, 0, W, H);
    for (let bay = 0; bay < 2; bay++) {
      const bx = bay * 512;
      for (let lvl = 0; lvl < 2; lvl++) {
        const base = lvl === 0 ? 0 : 6.6;
        const [name, col] = STORE_NAMES[(variant * 4 + bay * 2 + lvl) % STORE_NAMES.length];
        // Window display
        const wx0 = bx + 0.7 * px;
        const ww = 10.6 * px;
        const wy1 = y(base + 0.25);
        const wy0 = y(base + 3.4);
        const g = ctx.createLinearGradient(0, wy0, 0, wy1);
        g.addColorStop(0, '#3a4650');
        g.addColorStop(1, '#202830');
        ctx.fillStyle = g;
        ctx.fillRect(wx0, wy0, ww, wy1 - wy0);
        // Lit interior and merchandise shapes
        const hue = (variant * 67 + bay * 131 + lvl * 53) % 360;
        for (let k = 0; k < 9; k++) {
          const sx = wx0 + 10 + k * (ww / 9);
          const sh = (0.8 + ((k * 37 + variant * 11) % 10) / 6) * px;
          ctx.fillStyle = `hsla(${(hue + k * 23) % 360}, 55%, ${48 + (k % 3) * 9}%, 0.9)`;
          ctx.fillRect(sx, wy1 - sh - 6, ww / 9 - 14, sh);
        }
        ctx.fillStyle = 'rgba(255, 244, 220, 0.16)';
        ctx.fillRect(wx0, wy0, ww, (wy1 - wy0) * 0.3);
        // Doorway in the middle
        ctx.fillStyle = '#151a1f';
        ctx.fillRect(bx + 4.9 * px, y(base + 2.9), 2.2 * px, 2.65 * px);
        // Mullions
        ctx.fillStyle = '#9aa2a8';
        for (let m = 0; m <= 6; m++) ctx.fillRect(wx0 + (m * ww) / 6 - 2, wy0, 4, wy1 - wy0);
        ctx.fillRect(wx0, wy0 - 3, ww, 6);
        // Sign band
        ctx.fillStyle = '#23282d';
        ctx.fillRect(bx + 0.5 * px, y(base + 4.45), 11 * px, 0.95 * px);
        ctx.fillStyle = col;
        ctx.font = `bold ${Math.round(0.62 * px)}px "Big Shoulders Display", "Arial Narrow", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(name, bx + 6 * px, y(base + 3.98), 10 * px);
      }
      // Pilasters between bays
      ctx.fillStyle = '#d8cdb8';
      ctx.fillRect(bx, 0, 0.45 * px, H);
      ctx.fillRect(bx + 11.55 * px, 0, 0.45 * px, H);
    }
    // Floor-line band where the balcony meets the wall, and the top trim
    ctx.fillStyle = '#cfc3ad';
    ctx.fillRect(0, y(6.6), W, 1.6 * px);
    ctx.fillStyle = '#b9ad96';
    ctx.fillRect(0, y(12), W, 0.35 * px);
    noiseRect(ctx, W, H, 10);
  });
}

// A department store's entrance at the end of a hall: 24 m by 12 m.
function makeAnchorTex(name, col) {
  return rectTex(1024, 512, (ctx, W, H) => {
    const px = W / 24;
    const y = (m) => H - m * px;
    ctx.fillStyle = '#d9cbb2';
    ctx.fillRect(0, 0, W, H);
    // Brick-red facade panel
    ctx.fillStyle = '#8c4a38';
    ctx.fillRect(3 * px, y(11), 18 * px, 8 * px);
    // Entrance: open grille gates
    ctx.fillStyle = '#1a1e22';
    ctx.fillRect(5 * px, y(4.6), 14 * px, 4.6 * px);
    const g = ctx.createLinearGradient(0, y(4.6), 0, H);
    g.addColorStop(0, 'rgba(255, 236, 200, 0.5)');
    g.addColorStop(1, 'rgba(255, 236, 200, 0.12)');
    ctx.fillStyle = g;
    ctx.fillRect(5.3 * px, y(4.4), 13.4 * px, 4.4 * px);
    ctx.strokeStyle = 'rgba(150, 156, 160, 0.9)';
    ctx.lineWidth = 2;
    for (let gx = 5.3 * px; gx < 19 * px; gx += 0.3 * px) {
      ctx.beginPath();
      ctx.moveTo(gx, y(4.4));
      ctx.lineTo(gx, y(3.2));
      ctx.stroke();
    }
    ctx.fillStyle = '#c8bca4';
    ctx.fillRect(4.6 * px, y(5.1), 14.8 * px, 0.5 * px);
    // Big lit name
    ctx.fillStyle = col;
    ctx.font = `bold ${Math.round(1.9 * px)}px "Big Shoulders Display", Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name, 12 * px, y(7.8), 16 * px);
    noiseRect(ctx, W, H, 10);
  });
}

// The mall's glass entrance doors: 24 m by 12 m.
function makeEntranceTex() {
  return rectTex(1024, 512, (ctx, W, H) => {
    const px = W / 24;
    const y = (m) => H - m * px;
    ctx.fillStyle = '#e3d9c6';
    ctx.fillRect(0, 0, W, H);
    const g = ctx.createLinearGradient(0, y(10), 0, H);
    g.addColorStop(0, '#a8d4ec');
    g.addColorStop(0.6, '#d8ecf4');
    g.addColorStop(1, '#6c8696');
    ctx.fillStyle = g;
    ctx.fillRect(2 * px, y(10), 20 * px, 10 * px);
    ctx.fillStyle = '#5c646a';
    for (let m = 0; m <= 10; m++) ctx.fillRect(2 * px + m * 2 * px - 3, y(10), 6, 10 * px);
    ctx.fillRect(2 * px, y(3), 20 * px, 6);
    ctx.fillRect(2 * px, y(6.6), 20 * px, 6);
    ctx.fillStyle = '#2b3136';
    ctx.font = `bold ${Math.round(0.8 * px)}px "Outfit", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('ENTRANCE', 12 * px, y(11), 10 * px);
  });
}

// Painted wall with dark wainscot: 4 m wide by 8 m tall.
function makePlainWallTex(base = '#e6d6bb', trim = '#5a3e2a') {
  return rectTex(256, 512, (ctx, W, H) => {
    const px = W / 4;
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = trim;
    ctx.fillRect(0, H - 1.1 * px, W, 1.1 * px);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(0, H - 1.15 * px, W, 4);
    noiseRect(ctx, W, H, 12);
  });
}

// Polished terrazzo floor tiles with a diamond inlay: 4.8 m.
function makeTileTex() {
  return rectTex(512, 512, (ctx, W) => {
    const t = W / 4;
    ctx.fillStyle = '#e8e0d0';
    ctx.fillRect(0, 0, W, W);
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 4; j++) {
        ctx.fillStyle = (i + j) % 2 ? '#e2d8c6' : '#ece5d6';
        ctx.fillRect(i * t + 1, j * t + 1, t - 2, t - 2);
      }
    }
    noiseRect(ctx, W, W, 14);
    ctx.strokeStyle = 'rgba(120, 108, 90, 0.45)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 4; i++) {
      ctx.beginPath(); ctx.moveTo(i * t, 0); ctx.lineTo(i * t, W); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * t); ctx.lineTo(W, i * t); ctx.stroke();
    }
    // Diamond inlay
    const c = W / 2;
    const r = t * 0.95;
    ctx.fillStyle = '#b4563a';
    ctx.beginPath(); ctx.moveTo(c, c - r); ctx.lineTo(c + r, c); ctx.lineTo(c, c + r); ctx.lineTo(c - r, c); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2f6e6a';
    const r2 = r * 0.6;
    ctx.beginPath(); ctx.moveTo(c, c - r2); ctx.lineTo(c + r2, c); ctx.lineTo(c, c + r2); ctx.lineTo(c - r2, c); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e8dcc0';
    const r3 = r * 0.22;
    ctx.beginPath(); ctx.moveTo(c, c - r3); ctx.lineTo(c + r3, c); ctx.lineTo(c, c + r3); ctx.lineTo(c - r3, c); ctx.closePath(); ctx.fill();
  });
}

// Acoustic ceiling grid with light panels: 4.8 m.
function makeCeilingTex(lights = true) {
  return rectTex(256, 256, (ctx, W) => {
    ctx.fillStyle = '#ece8e0';
    ctx.fillRect(0, 0, W, W);
    noiseRect(ctx, W, W, 8);
    ctx.strokeStyle = '#c8c2b6';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 4; i++) {
      ctx.beginPath(); ctx.moveTo(i * W / 4, 0); ctx.lineTo(i * W / 4, W); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i * W / 4); ctx.lineTo(W, i * W / 4); ctx.stroke();
    }
    if (lights) {
      ctx.fillStyle = '#fffbea';
      ctx.fillRect(W / 4 + 6, W / 4 + 6, W / 4 - 12, W / 4 - 12);
      ctx.fillRect(W * 3 / 4 - W / 4 + 6, W * 3 / 4 - W / 4 + 6, W / 4 - 12, W / 4 - 12);
    }
  });
}

// Skylight glazing: 3 m.
function makeSkylightTex() {
  return rectTex(256, 256, (ctx, W) => {
    const g = ctx.createLinearGradient(0, 0, W, W);
    g.addColorStop(0, '#d6ecf8');
    g.addColorStop(1, '#a8cfe8');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, W);
    ctx.fillStyle = '#f4f6f6';
    ctx.fillRect(0, 0, W, 10);
    ctx.fillRect(0, 0, 10, W);
    ctx.fillRect(W / 2 - 3, 0, 6, W);
  });
}

// Chain-link mesh on a transparent background: 0.6 m.
function makeChainLinkTex() {
  const tex = rectTex(128, 128, (ctx, W) => {
    ctx.clearRect(0, 0, W, W);
    ctx.strokeStyle = 'rgba(196, 202, 206, 0.95)';
    ctx.lineWidth = 3;
    for (let k = -W; k <= W * 2; k += W / 4) {
      ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(k + W, W); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(k + W, 0); ctx.lineTo(k, W); ctx.stroke();
    }
  });
  return tex;
}

// Office facades: 12 m by 12 m, with a separate map of lit windows for night.
function makeOfficeTex(tone, lit = false) {
  const glass = tone % 2 === 1 || tone === 4;
  return rectTex(256, 256, (ctx, W) => {
    const px = W / 12;
    const seedBase = tone * 977 + (lit ? 13 : 0);
    let seed = seedBase;
    const rnd = () => {
      seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
      return (seed >>> 8) / 16777216;
    };
    if (lit) {
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, W, W);
    } else if (glass) {
      const bases = ['#5d7488', '#4e6a7e', '#6a8296'];
      ctx.fillStyle = bases[tone % 3];
      ctx.fillRect(0, 0, W, W);
    } else {
      const bricks = ['#8a5440', '#9a6a4c', '#7a4a3a', '#a07858'];
      ctx.fillStyle = bricks[tone % 4];
      ctx.fillRect(0, 0, W, W);
      noiseRect(ctx, W, W, 18);
    }
    for (let fl = 0; fl < 4; fl++) {
      for (let wi = 0; wi < 8; wi++) {
        const x = wi * 1.5 * px + (glass ? 0 : 0.3 * px);
        const yy = fl * 3 * px + (glass ? 0.2 * px : 0.7 * px);
        const w = glass ? 1.5 * px - 2 : 0.9 * px;
        const h = glass ? 2.6 * px : 1.7 * px;
        if (lit) {
          if (rnd() < 0.34) {
            ctx.fillStyle = rnd() < 0.5 ? '#ffe2a0' : '#fff4d8';
            ctx.fillRect(x, yy, w, h);
          }
        } else {
          const v = 40 + Math.floor(rnd() * 40);
          ctx.fillStyle = glass ? `rgba(${180 + v / 2}, ${210 + v / 3}, 235, ${0.35 + rnd() * 0.25})` : `rgb(${v}, ${v + 12}, ${v + 22})`;
          ctx.fillRect(x, yy, w, h);
        }
      }
      if (!lit && glass) {
        ctx.fillStyle = 'rgba(30, 40, 48, 0.8)';
        ctx.fillRect(0, fl * 3 * px + 2.8 * px, W, 0.2 * px);
      }
    }
  });
}

// Ballpark outer wall: 24 m wide by 21 m tall, brick arcade under concrete decks.
function makeBallparkTex() {
  return rectTex(512, 448, (ctx, W, H) => {
    const px = W / 24;
    const y = (m) => H - m * px;
    ctx.fillStyle = '#c9c3b6';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#8e4c3a';
    ctx.fillRect(0, y(7.5), W, 7.5 * px);
    noiseRect(ctx, W, H, 14);
    ctx.fillStyle = '#20242a';
    for (let a = 0; a < 4; a++) {
      const cx = (a + 0.5) * 6 * px;
      ctx.beginPath();
      ctx.moveTo(cx - 2 * px, y(0));
      ctx.lineTo(cx - 2 * px, y(4));
      ctx.arc(cx, y(4), 2 * px, Math.PI, 0);
      ctx.lineTo(cx + 2 * px, y(0));
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#3c4248';
    for (const lv of [9.5, 14.5]) ctx.fillRect(0, y(lv + 2.6), W, 2.6 * px);
    ctx.fillStyle = '#b5ada0';
    for (let c = 0; c <= 6; c++) ctx.fillRect(c * 4 * px - 4, y(19), 8, 11.5 * px);
    ctx.fillStyle = '#d23a2a';
    ctx.fillRect(0, y(19.8), W, 0.8 * px);
  });
}

// Arena: glass band over panels, 24 m by 15 m.
function makeArenaTex() {
  return rectTex(512, 320, (ctx, W, H) => {
    const px = W / 24;
    const y = (m) => H - m * px;
    ctx.fillStyle = '#b8bcc0';
    ctx.fillRect(0, 0, W, H);
    for (let p = 0; p < 12; p++) {
      ctx.fillStyle = p % 2 ? '#aeb3b8' : '#c2c6ca';
      ctx.fillRect(p * 2 * px, y(6), 2 * px, 6 * px);
    }
    const g = ctx.createLinearGradient(0, y(13), 0, y(6.5));
    g.addColorStop(0, '#6f8ea6');
    g.addColorStop(1, '#3e5468');
    ctx.fillStyle = g;
    ctx.fillRect(0, y(13), W, 6.5 * px);
    ctx.fillStyle = '#d6dadd';
    for (let m = 0; m <= 12; m++) ctx.fillRect(m * 2 * px - 2, y(13), 4, 6.5 * px);
    ctx.fillStyle = '#2a3036';
    ctx.fillRect(0, y(15), W, 2 * px);
    noiseRect(ctx, W, H, 8);
  });
}

// Parking garage levels: 8 m wide by 2.8 m (one level) tall.
function makeGarageTex() {
  return rectTex(512, 180, (ctx, W, H) => {
    const px = W / 8;
    ctx.fillStyle = '#1e2226';
    ctx.fillRect(0, 0, W, H);
    // Car silhouettes in the shadow
    for (let k = 0; k < 4; k++) {
      ctx.fillStyle = ['#3a4450', '#503a3a', '#40463a', '#2e3440'][k];
      ctx.fillRect(k * 2 * px + 8, H - 1.25 * px, 1.7 * px, 0.7 * px);
    }
    ctx.fillStyle = '#b8b2a6';
    ctx.fillRect(0, H - 1.0 * px, W, 1.0 * px);
    ctx.fillRect(0, 0, 0.5 * px, H);
    noiseRect(ctx, W, H, 14);
  });
}

// Garage deck underside with beams and strip lights: 4 m.
function makeGarageCeilingTex() {
  return rectTex(256, 256, (ctx, W) => {
    ctx.fillStyle = '#8c8880';
    ctx.fillRect(0, 0, W, W);
    noiseRect(ctx, W, W, 14);
    ctx.fillStyle = '#6c6860';
    ctx.fillRect(0, 0, W, 18);
    ctx.fillStyle = '#fffbe8';
    ctx.fillRect(W * 0.3, W * 0.48, W * 0.4, 8);
  });
}

// The underside of the highway deck: girders running with the road every 2 m,
// a joint every 6 m and an under-deck light (a 6 m repeat). With `lit` only
// the light, for the emissive map.
function makeOverpassUnderTex(lit = false) {
  return rectTex(256, 256, (ctx, W) => {
    ctx.fillStyle = lit ? '#000000' : '#8e8a82';
    ctx.fillRect(0, 0, W, W);
    if (!lit) {
      noiseRect(ctx, W, W, 12);
      for (let k = 0; k < 3; k++) {
        const y = (k * W) / 3;
        ctx.fillStyle = '#4e4b46';
        ctx.fillRect(0, y, W, 20);
        ctx.fillStyle = '#a8a49a';
        ctx.fillRect(0, y + 20, W, 3);
      }
      ctx.fillStyle = '#5c5954';
      ctx.fillRect(0, 0, 6, W);
    }
    ctx.fillStyle = '#fff1c8';
    ctx.fillRect(W / 2 - 16, W / 6 + 2, 32, 9);
  });
}

// An escalator step seen from above, one per tile (0.4 m): grooved metal
// cleats running with the travel and a yellow edge where one step meets the
// next.
function makeTreadTex() {
  return rectTex(64, 64, (ctx, W) => {
    ctx.fillStyle = '#44474c';
    ctx.fillRect(0, 0, W, W);
    ctx.fillStyle = '#2a2c30';
    for (let x = 1; x < W; x += 4) ctx.fillRect(x, 0, 2, W);
    ctx.fillStyle = '#d8b02a';
    ctx.fillRect(0, 0, W, 4);
    ctx.fillStyle = '#141518';
    ctx.fillRect(0, 4, W, 3);
  });
}

// Concrete steps, one tread per 0.3 m (a 1.2 m repeat).
function makeStairTex() {
  return rectTex(128, 128, (ctx, W) => {
    ctx.fillStyle = '#b6b0a4';
    ctx.fillRect(0, 0, W, W);
    noiseRect(ctx, W, W, 16);
    ctx.fillStyle = 'rgba(40, 36, 30, 0.45)';
    for (let k = 0; k < 4; k++) ctx.fillRect(0, k * (W / 4), W, 5);
  });
}

// Plaza pavers (4 m) and the riverwalk's herringbone brick (2 m).
function makePaverTex() {
  return rectTex(512, 512, (ctx, W) => {
    const t = W / 8;
    for (let i = 0; i < 8; i++) {
      for (let j = 0; j < 8; j++) {
        const v = 168 + ((i * 7 + j * 13) % 5) * 6;
        ctx.fillStyle = `rgb(${v}, ${v - 4}, ${v - 12})`;
        ctx.fillRect(i * t + 2, j * t + 2, t - 4, t - 4);
      }
    }
    ctx.globalCompositeOperation = 'destination-over';
    ctx.fillStyle = '#8a8478';
    ctx.fillRect(0, 0, W, W);
    ctx.globalCompositeOperation = 'source-over';
    noiseRect(ctx, W, W, 16);
  });
}
function makeBrickPaverTex() {
  return rectTex(256, 256, (ctx, W) => {
    ctx.fillStyle = '#6e4636';
    ctx.fillRect(0, 0, W, W);
    const b = W / 8;
    for (let i = 0; i < 16; i++) {
      for (let j = 0; j < 16; j++) {
        const x = i * b * 0.5;
        const yy = j * b * 0.5 + (i % 2) * b * 0.25;
        const v = 120 + ((i * 5 + j * 3) % 4) * 10;
        ctx.fillStyle = `rgb(${v + 30}, ${v - 30}, ${v - 50})`;
        if ((i + j) % 2) ctx.fillRect(x + 1, yy + 1, b * 0.5 - 2, b - 2);
        else ctx.fillRect(x + 1, yy + 1, b - 2, b * 0.5 - 2);
      }
    }
    noiseRect(ctx, W, W, 18);
  });
}

// Road with a dashed centre line (8 m along, 1 repeat across the width).
function makeRoadTex() {
  return rectTex(256, 256, (ctx, W) => {
    ctx.fillStyle = '#3e3f40';
    ctx.fillRect(0, 0, W, W);
    noiseRect(ctx, W, W, 26);
    ctx.fillStyle = '#e8c840';
    ctx.fillRect(0, W / 2 - 5, W * 0.55, 4);
    ctx.fillRect(0, W / 2 + 1, W * 0.55, 4);
    ctx.fillStyle = '#eeeeea';
    ctx.fillRect(0, 6, W, 4);
    ctx.fillRect(0, W - 10, W, 4);
  });
}

function makeBallastTex() {
  return rectTex(256, 256, (ctx, W) => {
    ctx.fillStyle = '#6a6258';
    ctx.fillRect(0, 0, W, W);
    for (let i = 0; i < 1400; i++) {
      const v = 70 + Math.floor(Math.random() * 90);
      ctx.fillStyle = `rgb(${v}, ${v - 6}, ${v - 14})`;
      ctx.fillRect(Math.random() * W, Math.random() * W, 2 + Math.random() * 3, 2 + Math.random() * 3);
    }
  });
}

// A food counter's front: 18.5 m by 4.2 m.
const STALL_NAMES = [
  ['WOK & ROLL', '#ff5a3a'], ['SUB STATION', '#3ab05a'], ['PIZZA PIAZZA', '#e8402a'],
  ['TACO CANTINA', '#f0a020'], ['BURGER BARN', '#c8542a'], ['SMOOTHIE CO', '#40b8e0'],
];
function makeStallTex(i) {
  const [name, col] = STALL_NAMES[i % STALL_NAMES.length];
  return rectTex(1024, 232, (ctx, W, H) => {
    const px = W / 18.5;
    ctx.fillStyle = '#2a2622';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = col;
    ctx.fillRect(0, 0, W, 1.2 * px);
    ctx.fillStyle = '#ffffff';
    ctx.font = `bold ${Math.round(0.8 * px)}px "Big Shoulders Display", "Arial Black", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(name, W / 2, 0.62 * px, W * 0.8);
    // Menu boards
    for (let m = 0; m < 4; m++) {
      ctx.fillStyle = '#121416';
      ctx.fillRect((2 + m * 3.9) * px, 1.45 * px, 3.4 * px, 1.1 * px);
      ctx.fillStyle = 'rgba(255, 240, 200, 0.75)';
      for (let l = 0; l < 4; l++) ctx.fillRect((2.2 + m * 3.9) * px, (1.6 + l * 0.24) * px, (1.6 + ((m + l) % 3) * 0.4) * px, 4);
    }
    // Counter
    ctx.fillStyle = '#b8a888';
    ctx.fillRect(0, H - 1.1 * px, W, 1.1 * px);
    ctx.fillStyle = col;
    ctx.fillRect(0, H - 1.1 * px, W, 0.12 * px);
  });
}

function makeLabelTex(text, bg, fg, w = 512, h = 128) {
  return rectTex(w, h, (ctx, W, H) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = fg;
    ctx.font = `bold ${Math.round(H * 0.62)}px "Big Shoulders Display", "Arial Black", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, W / 2, H * 0.54, W * 0.92);
  });
}

// ---------------------------------------------------------------------------
// Geometry helpers: textures tile in metres, whatever the size of the box.
// ---------------------------------------------------------------------------
function boxGeo(w, h, d, unitU = 1, unitV = unitU) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) {
    for (let i = 0; i < 4; i++) {
      const k = f * 4 + i;
      uv.setXY(k, (uv.getX(k) * dims[f][0]) / unitU, (uv.getY(k) * dims[f][1]) / unitV);
    }
  }
  return g;
}

/** A horizontal rectangle facing up (or down) with metre-tiled UVs. */
function planeGeo(w, d, unit = 1, down = false) {
  const g = new THREE.PlaneGeometry(w, d);
  g.rotateX(down ? Math.PI / 2 : -Math.PI / 2);
  const uv = g.attributes.uv;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, (uv.getX(k) * w) / unit, (uv.getY(k) * d) / unit);
  return g;
}

/** A vertical wall face from a to b (x/z), y0..y1, facing to the left of a→b. */
function wallFaceGeo(ax, az, bx, bz, y0, y1, unitU, unitV) {
  const len = Math.hypot(bx - ax, bz - az);
  const g = new THREE.PlaneGeometry(len, y1 - y0);
  const uv = g.attributes.uv;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, (uv.getX(k) * len) / unitU, (uv.getY(k) * (y1 - y0)) / unitV);
  g.rotateY(Math.atan2(bx - ax, bz - az) - Math.PI / 2);
  g.translate((ax + bx) / 2, (y0 + y1) / 2, (az + bz) / 2);
  return g;
}

// ---------------------------------------------------------------------------
// Models
// ---------------------------------------------------------------------------
let frondGeoCache = null;
function getFrondGeo() {
  if (frondGeoCache) return frondGeoCache;
  const L = 2.5;
  const steps = 8;
  const pos = [];
  const idx = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const w = 0.5 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.08)), 0.7) + 0.02;
    const droop = -t * t * 1.25;
    const z = t * L;
    pos.push(-w / 2, droop + w * 0.18, z, 0, droop, z, w / 2, droop + w * 0.18, z);
    if (i < steps) {
      const a = i * 3;
      const b = a + 3;
      idx.push(a, b, a + 1, a + 1, b, b + 1, a + 1, b + 1, a + 2, a + 2, b + 1, b + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  frondGeoCache = g;
  return g;
}

/** A potted palm for the mall planters. */
function makePalm(rng, scale, trunkMat, frondMat, baseY = 0) {
  const g = new THREE.Group();
  const h = (4.0 + rng() * 1.6) * scale;
  const lean = (rng() - 0.5) * 0.12;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.13 * scale, 0.21 * scale, h, 8, 4), trunkMat);
  trunk.position.y = baseY + h / 2;
  trunk.rotation.z = lean;
  trunk.castShadow = true;
  g.add(trunk);
  const topX = -Math.sin(lean) * h;
  const fg = getFrondGeo();
  const n = 9;
  for (let i = 0; i < n; i++) {
    const fr = new THREE.Mesh(fg, frondMat);
    fr.position.set(topX, baseY + h - 0.05, 0);
    fr.rotation.set(-0.35 + rng() * 0.25, (i / n) * Math.PI * 2 + rng() * 0.3, 0);
    fr.scale.setScalar(scale * (0.9 + rng() * 0.25));
    fr.castShadow = true;
    g.add(fr);
  }
  g.userData.trunkR = 0.2 * scale;
  g.userData.trunkH = baseY + h;
  g.userData.crownR = 2.2 * scale;
  return g;
}

let carGeoCache = null;
function makeCar(tint) {
  if (!carGeoCache) {
    carGeoCache = {
      body: new THREE.BoxGeometry(4.4, 0.72, 1.76),
      cabin: new THREE.BoxGeometry(2.3, 0.56, 1.56),
      glass: new THREE.BoxGeometry(2.36, 0.4, 1.6),
      wheel: new THREE.CylinderGeometry(0.33, 0.33, 0.24, 12),
      lamp: new THREE.BoxGeometry(0.06, 0.14, 0.36),
    };
  }
  const colors = [0x9a2a24, 0x2a4a7a, 0xd8d8d4, 0x2a2c30, 0x7a7e84, 0x3a5a3e, 0xc8a24a, 0x5a3a6a];
  if (!makeCar.mats) {
    makeCar.mats = colors.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.35, metalness: 0.55 }));
    makeCar.glass = new THREE.MeshStandardMaterial({ color: 0x1c2630, roughness: 0.08, metalness: 0.6 });
    makeCar.tire = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.9 });
    makeCar.lamp = new THREE.MeshStandardMaterial({ color: 0xfff2d0, emissive: 0x332a18, roughness: 0.3 });
  }
  const g = new THREE.Group();
  const body = new THREE.Mesh(carGeoCache.body, makeCar.mats[tint % colors.length]);
  body.position.y = 0.62;
  body.castShadow = true;
  g.add(body);
  const cab = new THREE.Mesh(carGeoCache.cabin, makeCar.mats[tint % colors.length]);
  cab.position.set(-0.25, 1.2, 0);
  cab.castShadow = true;
  g.add(cab);
  const gl = new THREE.Mesh(carGeoCache.glass, makeCar.glass);
  gl.position.set(-0.25, 1.15, 0);
  g.add(gl);
  for (const wx of [-1.4, 1.4]) {
    for (const wz of [-0.82, 0.82]) {
      const w = new THREE.Mesh(carGeoCache.wheel, makeCar.tire);
      w.rotation.x = Math.PI / 2;
      w.position.set(wx, 0.33, wz);
      g.add(w);
    }
  }
  for (const lz of [-0.6, 0.6]) {
    const l = new THREE.Mesh(carGeoCache.lamp, makeCar.lamp);
    l.position.set(2.2, 0.72, lz);
    g.add(l);
  }
  return g;
}

function makeBandTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.scale(0.5, 0.5);
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0.0, '#ffd426');
  grad.addColorStop(0.18, '#f4be00');
  grad.addColorStop(0.82, '#e5ac00');
  grad.addColorStop(1.0, '#c48f00');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 128);

  // Subtle top & bottom pinstripe trim
  ctx.fillStyle = 'rgba(28, 21, 5, 0.28)';
  ctx.fillRect(0, 10, 1024, 3);
  ctx.fillRect(0, 115, 1024, 3);

  ctx.fillStyle = '#191304';
  ctx.font = 'bold 50px "Arial Black", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < 4; i++) {
    const cx = 128 + i * 256;
    ctx.fillText('DISCatcher', cx, 66);
    // Subtle bolted seam dots between logos
    const seamX = i * 256 + 4;
    ctx.fillStyle = 'rgba(40, 32, 8, 0.45)';
    ctx.beginPath();
    ctx.arc(seamX, 30, 4.5, 0, Math.PI * 2);
    ctx.arc(seamX, 98, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#191304';
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

const _orientUp = new THREE.Vector3(0, 1, 0);
const _orientDir = new THREE.Vector3();

function orientY(mesh, from, to) {
  _orientDir.subVectors(to, from);
  const len = _orientDir.length();
  mesh.position.copy(from).add(to).multiplyScalar(0.5);
  mesh.scale.set(1, len, 1);
  if (len > 1e-6) {
    _orientDir.divideScalar(len);
    mesh.quaternion.setFromUnitVectors(_orientUp, _orientDir);
  }
}

// Lightweight geometry merger for static multi-part assemblies (baskets, etc.)
function mergeGeos(parts) {
  let totalVerts = 0;
  let hasUv = true;
  const prepared = [];
  for (let p = 0; p < parts.length; p++) {
    const { geo, matrix } = parts[p];
    const g = geo.index ? geo.toNonIndexed() : geo;
    const pos = g.attributes.position;
    if (!pos) continue;
    if (!g.attributes.uv) hasUv = false;
    totalVerts += pos.count;
    prepared.push({ g, owned: g !== geo, matrix });
  }
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = hasUv ? new Float32Array(totalVerts * 2) : null;
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  const nMat = new THREE.Matrix3();
  let offset = 0;

  for (let p = 0; p < prepared.length; p++) {
    const { g, owned, matrix } = prepared[p];
    const pos = g.attributes.position;
    const norm = g.attributes.normal;
    const uv = g.attributes.uv;
    if (matrix) nMat.getNormalMatrix(matrix);
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      if (matrix) v.applyMatrix4(matrix);
      const o3 = (offset + i) * 3;
      positions[o3] = v.x;
      positions[o3 + 1] = v.y;
      positions[o3 + 2] = v.z;
      if (norm) {
        n.fromBufferAttribute(norm, i);
        if (matrix) n.applyMatrix3(nMat).normalize();
        normals[o3] = n.x;
        normals[o3 + 1] = n.y;
        normals[o3 + 2] = n.z;
      }
      if (uvs && uv) {
        const o2 = (offset + i) * 2;
        uvs[o2] = uv.getX(i);
        uvs[o2 + 1] = uv.getY(i);
      }
    }
    offset += pos.count;
    if (owned) g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  if (uvs) out.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  out.computeBoundingSphere();
  return out;
}

// ---------------------------------------------------------------------------
// DISCatcher Championship Basket (Pre-Merged PBR Metalwork & Articulated Chains)
// ---------------------------------------------------------------------------

let cachedBasketAssets = null;
function getBasketAssets() {
  if (cachedBasketAssets) return cachedBasketAssets;

  const steel = new THREE.MeshStandardMaterial({
    color: 0xb2bac2,
    metalness: 0.88,
    roughness: 0.24,
  });
  const collarMat = new THREE.MeshStandardMaterial({
    color: 0x767f88,
    metalness: 0.84,
    roughness: 0.32,
  });
  const yellow = new THREE.MeshStandardMaterial({
    color: 0xf6c200,
    metalness: 0.22,
    roughness: 0.28,
    map: makeBandTexture(),
  });
  const yellowRim = new THREE.MeshStandardMaterial({
    color: 0xebb400,
    metalness: 0.26,
    roughness: 0.30,
  });
  const chainMat = new THREE.MeshStandardMaterial({
    color: 0xc2cacf,
    metalness: 0.85,
    roughness: 0.25,
  });
  const boltMat = new THREE.MeshStandardMaterial({
    color: 0xdbe2e8,
    metalness: 0.94,
    roughness: 0.18,
  });
  const flagMat = new THREE.MeshStandardMaterial({
    color: 0xf5be00,
    side: THREE.DoubleSide,
    roughness: 0.46,
    metalness: 0.12,
  });
  const ledRingMat = new THREE.MeshStandardMaterial({
    color: 0xffe484,
    emissive: 0xffc832,
    emissiveIntensity: 0,
    roughness: 0.25,
    metalness: 0.1,
  });
  const ledInnerMat = new THREE.MeshStandardMaterial({
    color: 0x66f0ff,
    emissive: 0x38e8ff,
    emissiveIntensity: 0,
    roughness: 0.25,
    metalness: 0.1,
  });

  // Compact corrugated galvanized chain-link profile along unit Y [-0.5, 0.5]
  // (~160 tris per chain instead of 928 — 83% fewer chain triangles while keeping corrugated glint)
  const linkPts = [new THREE.Vector2(0.0, -0.5)];
  const links = 8;
  for (let i = 0; i <= links * 2; i++) {
    const t = i / (links * 2);
    const y = -0.5 + t;
    const wave = (i & 1) ? 1.0 : 0.0;
    const r = 0.0048 + wave * 0.0056;
    linkPts.push(new THREE.Vector2(r, y));
  }
  linkPts.push(new THREE.Vector2(0.0, 0.5));
  const chainGeo = new THREE.LatheGeometry(linkPts, 5);

  const tmpObj = new THREE.Object3D();
  const matOf = (fn) => {
    tmpObj.position.set(0, 0, 0);
    tmpObj.rotation.set(0, 0, 0);
    tmpObj.scale.set(1, 1, 1);
    fn(tmpObj);
    tmpObj.updateMatrix();
    return tmpObj.matrix.clone();
  };

  // Pre-merge all static galvanized steel parts into ONE geometry (46 meshes -> 1)
  const poleGeo = new THREE.CylinderGeometry(0.028, 0.034, 1.58, 10);
  const topSpokeGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.32, 5);
  const barGeo = new THREE.CylinderGeometry(0.0065, 0.0065, 0.23, 5);
  const spokeGeo = new THREE.CylinderGeometry(0.0055, 0.0055, 0.24, 5);
  const ringGeos = [0, 1, 2, 3].map((i) => new THREE.TorusGeometry(0.33 - i * 0.08, i === 0 ? 0.011 : 0.0085, 6, 20));
  const midCageRingGeo = new THREE.TorusGeometry(0.315, 0.007, 5, 20);
  const flagPoleGeo = new THREE.CylinderGeometry(0.007, 0.007, 0.44, 6);

  const steelParts = [
    { geo: poleGeo, matrix: matOf((o) => { o.position.y = 0.79; }) },
    { geo: flagPoleGeo, matrix: matOf((o) => { o.position.y = 1.74; }) },
  ];
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    steelParts.push({
      geo: topSpokeGeo,
      matrix: matOf((o) => {
        o.rotation.z = Math.PI / 2;
        o.rotation.y = -ang;
        o.position.set(Math.cos(ang) * 0.165, 1.305, Math.sin(ang) * 0.165);
      }),
    });
  }
  const trayY = 0.60;
  for (let i = 0; i < 4; i++) {
    steelParts.push({
      geo: ringGeos[i],
      matrix: matOf((o) => {
        o.rotation.x = Math.PI / 2;
        o.position.y = trayY + (i === 0 ? 0.22 : 0);
      }),
    });
  }
  steelParts.push({
    geo: midCageRingGeo,
    matrix: matOf((o) => {
      o.rotation.x = Math.PI / 2;
      o.position.y = trayY + 0.11;
    }),
  });
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2;
    steelParts.push({
      geo: barGeo,
      matrix: matOf((o) => {
        o.position.set(Math.cos(ang) * 0.322, trayY + 0.11, Math.sin(ang) * 0.322);
      }),
    });
    steelParts.push({
      geo: spokeGeo,
      matrix: matOf((o) => {
        o.rotation.z = Math.PI / 2;
        o.rotation.y = -ang;
        o.position.set(Math.cos(ang) * 0.21, trayY, Math.sin(ang) * 0.21);
      }),
    });
  }
  const mergedSteelGeo = mergeGeos(steelParts);
  poleGeo.dispose(); topSpokeGeo.dispose(); barGeo.dispose(); spokeGeo.dispose();
  ringGeos.forEach((g) => g.dispose()); midCageRingGeo.dispose(); flagPoleGeo.dispose();

  // Pre-merge collars/base (4 meshes -> 1)
  const baseFlangeGeo = new THREE.CylinderGeometry(0.105, 0.118, 0.022, 12);
  const groundCollarGeo = new THREE.CylinderGeometry(0.048, 0.056, 0.15, 10);
  const hubCollarGeo = new THREE.CylinderGeometry(0.044, 0.044, 0.045, 10);
  const mergedCollarGeo = mergeGeos([
    { geo: baseFlangeGeo, matrix: matOf((o) => { o.position.y = 0.011; }) },
    { geo: groundCollarGeo, matrix: matOf((o) => { o.position.y = 0.075; }) },
    { geo: hubCollarGeo, matrix: matOf((o) => { o.position.y = 0.585; }) },
    { geo: hubCollarGeo, matrix: matOf((o) => { o.position.y = 1.29; }) },
  ]);
  baseFlangeGeo.dispose(); groundCollarGeo.dispose(); hubCollarGeo.dispose();

  // Pre-merge yellow rims + finial (3 meshes -> 1)
  const bandCapGeo = new THREE.TorusGeometry(0.33, 0.015, 7, 24);
  const finialGeo = new THREE.SphereGeometry(0.016, 8, 6);
  const mergedYellowRimGeo = mergeGeos([
    { geo: bandCapGeo, matrix: matOf((o) => { o.rotation.x = Math.PI / 2; o.position.y = 1.375; }) },
    { geo: bandCapGeo, matrix: matOf((o) => { o.rotation.x = Math.PI / 2; o.position.y = 1.245; }) },
    { geo: finialGeo, matrix: matOf((o) => { o.position.y = 1.965; }) },
  ]);
  bandCapGeo.dispose(); finialGeo.dispose();

  // Pre-merge lock bolt + 8 header rivets (9 meshes -> 1)
  const boltGeo = new THREE.CylinderGeometry(0.009, 0.009, 0.016, 5);
  const boltParts = [
    { geo: boltGeo, matrix: matOf((o) => { o.rotation.z = Math.PI / 2; o.position.set(0.052, 0.11, 0); }) },
  ];
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    boltParts.push({
      geo: boltGeo,
      matrix: matOf((o) => {
        o.rotation.z = -Math.PI / 2;
        o.rotation.y = -ang;
        o.position.set(Math.cos(ang) * 0.336, 1.31, Math.sin(ang) * 0.336);
      }),
    });
  }
  const mergedBoltGeo = mergeGeos(boltParts);
  boltGeo.dispose();

  // Pre-merge dual-tier chains into 2 articulated curtain meshes (outer 18 + inner 12 -> 2 meshes instead of 30)
  // Pivoted around top attachment ring (y = 1.24) so chain sway swings realistically from the top!
  const gatherRingGeo = new THREE.TorusGeometry(0.068, 0.008, 6, 16);
  const outerChainParts = [
    { geo: gatherRingGeo, matrix: matOf((o) => { o.rotation.x = Math.PI / 2; o.position.y = 0.725 - 1.24; }) },
  ];
  const innerChainParts = [];
  for (let i = 0; i < 18; i++) {
    const ang = (i / 18) * Math.PI * 2;
    const top = new THREE.Vector3(Math.cos(ang) * 0.285, 1.245 - 1.24, Math.sin(ang) * 0.285);
    const bot = new THREE.Vector3(Math.cos(ang) * 0.072, 0.725 - 1.24, Math.sin(ang) * 0.072);
    outerChainParts.push({
      geo: chainGeo,
      matrix: matOf((o) => { orientY(o, top, bot); }),
    });
  }
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2 + Math.PI / 12;
    const top = new THREE.Vector3(Math.cos(ang) * 0.175, 1.23 - 1.24, Math.sin(ang) * 0.175);
    const bot = new THREE.Vector3(Math.cos(ang) * 0.056, 0.735 - 1.24, Math.sin(ang) * 0.056);
    innerChainParts.push({
      geo: chainGeo,
      matrix: matOf((o) => { orientY(o, top, bot); }),
    });
  }
  const mergedOuterChainsGeo = mergeGeos(outerChainParts);
  const mergedInnerChainsGeo = mergeGeos(innerChainParts);
  chainGeo.dispose(); gatherRingGeo.dispose();

  cachedBasketAssets = {
    steel,
    collarMat,
    yellow,
    yellowRim,
    chainMat,
    boltMat,
    flagMat,
    ledRingMat,
    ledInnerMat,
    mergedSteelGeo,
    mergedCollarGeo,
    mergedYellowRimGeo,
    mergedBoltGeo,
    mergedOuterChainsGeo,
    mergedInnerChainsGeo,
    bandGeo: new THREE.CylinderGeometry(0.33, 0.33, 0.13, 24, 1, true),
    ledRingGeo: new THREE.TorusGeometry(0.338, 0.014, 6, 24),
    ledInnerGeo: new THREE.TorusGeometry(0.24, 0.011, 6, 20),
    flagGeo: new THREE.PlaneGeometry(0.32, 0.20),
  };
  return cachedBasketAssets;
}

export function createBasket() {
  const root = new THREE.Group();
  root.userData.noBatch = true;
  const a = getBasketAssets();

  const steelMesh = new THREE.Mesh(a.mergedSteelGeo, a.steel);
  steelMesh.castShadow = true;
  root.add(steelMesh);

  const collarMesh = new THREE.Mesh(a.mergedCollarGeo, a.collarMat);
  collarMesh.receiveShadow = true;
  root.add(collarMesh);

  const boltMesh = new THREE.Mesh(a.mergedBoltGeo, a.boltMat);
  root.add(boltMesh);

  const band = new THREE.Mesh(a.bandGeo, a.yellow);
  band.position.y = 1.31;
  band.castShadow = true;
  root.add(band);

  const yellowRimMesh = new THREE.Mesh(a.mergedYellowRimGeo, a.yellowRim);
  root.add(yellowRimMesh);

  // LED Glow Disc Golf rings (emissive in 'glow' twilight mode)
  const ledRing = new THREE.Mesh(a.ledRingGeo, a.ledRingMat);
  ledRing.rotation.x = Math.PI / 2;
  ledRing.position.y = 1.242;
  root.add(ledRing);

  const ledInner = new THREE.Mesh(a.ledInnerGeo, a.ledInnerMat);
  ledInner.rotation.x = Math.PI / 2;
  ledInner.position.y = 1.236;
  root.add(ledInner);

  const outerChains = new THREE.Mesh(a.mergedOuterChainsGeo, a.chainMat);
  outerChains.position.y = 1.24;
  root.add(outerChains);

  const innerChains = new THREE.Mesh(a.mergedInnerChainsGeo, a.chainMat);
  innerChains.position.y = 1.24;
  root.add(innerChains);

  const flag = new THREE.Mesh(a.flagGeo, a.flagMat);
  flag.position.set(0.16, 1.86, 0);
  root.add(flag);

  root.scale.setScalar(COURSE.BASKET_SCALE);
  const k = COURSE.BASKET_SCALE;
  root.userData.catch = { radius: 0.36 * k, y0: 0.62 * k, y1: 1.34 * k };
  root.userData.flag = flag;
  root.userData.chainMeshes = [outerChains, innerChains];
  root.userData.ledMeshes = [ledRing, ledInner];
  return root;
}

// ---------------------------------------------------------------------------
// Shared Geometry Pools & Volumetric Tree Canopies (Zero Duplicate Geos)
// ---------------------------------------------------------------------------

let sharedTreeGeos = null;
function getSharedTreeGeos() {
  if (sharedTreeGeos) return sharedTreeGeos;
  // 4 pre-baked deformed foliage icosahedra (detail 1 = 80 tris each vs 180; 0.04 MB vs 218.4 MB!)
  const foliagePool = [];
  const v = new THREE.Vector3();
  for (let p = 0; p < 4; p++) {
    const geo = new THREE.IcosahedronGeometry(1, 1);
    const pos = geo.attributes.position;
    const seed = 1.7 + p * 15.3;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      const s =
        1.0 +
        0.10 * Math.sin(v.x * 2.7 + seed) * Math.cos(v.y * 3.1 - seed) +
        0.06 * Math.sin(v.z * 3.5 + v.x * 1.9 + seed * 0.7);
      v.multiplyScalar(s);
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();
    foliagePool.push(geo);
  }
  const mossPlane = new THREE.PlaneGeometry(0.18, 1, 1, 2);
  mossPlane.translate(0, -0.5, 0);
  sharedTreeGeos = {
    foliagePool,
    // Shared unit cylinders at representative taper ratios (rTop / rBot)
    cylTaper42: new THREE.CylinderGeometry(0.42, 1.0, 1, 7),
    cylTaper62: new THREE.CylinderGeometry(0.62, 1.0, 1, 7),
    cylTaper78: new THREE.CylinderGeometry(0.78, 1.0, 1, 7),
    cylTaper92: new THREE.CylinderGeometry(0.92, 1.0, 1, 7),
    coneSpruce: new THREE.ConeGeometry(1, 1, 7),
    mossPlane,
    unitBox: new THREE.BoxGeometry(1, 1, 1),
    unitDodeca: new THREE.DodecahedronGeometry(1, 1),
  };
  return sharedTreeGeos;
}

let foliagePickCounter = 0;

function pickLeaf(mats, rng) {
  const bag = [mats.leafA, mats.leafB, mats.leafC, mats.leafD];
  return bag[Math.floor(rng() * bag.length)];
}

const _limbFrom = new THREE.Vector3();
const _limbTo = new THREE.Vector3();

function addLimb(parent, ax, ay, az, bx, by, bz, r0, r1, mat) {
  const sg = getSharedTreeGeos();
  const ratio = r0 > 1e-4 ? r1 / r0 : 0.7;
  const geo =
    ratio < 0.52
      ? sg.cylTaper42
      : ratio < 0.70
      ? sg.cylTaper62
      : ratio < 0.85
      ? sg.cylTaper78
      : sg.cylTaper92;
  _limbFrom.set(ax, ay, az);
  _limbTo.set(bx, by, bz);
  const mesh = new THREE.Mesh(geo, mat);
  orientY(mesh, _limbFrom, _limbTo);
  mesh.scale.x = r0;
  mesh.scale.z = r0;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function addFoliageCluster(parent, x, y, z, r, mat, squash = 1) {
  const pool = getSharedTreeGeos().foliagePool;
  const geo = pool[(foliagePickCounter++) & 3];
  const leaf = new THREE.Mesh(geo, mat);
  leaf.position.set(x, y, z);
  leaf.rotation.set(Math.random() * 2, Math.random() * 3, Math.random() * 2);
  leaf.scale.set(r * (0.92 + Math.random() * 0.22), r * squash, r * (0.92 + Math.random() * 0.22));
  leaf.castShadow = true;
  leaf.receiveShadow = false;
  parent.add(leaf);
  return leaf;
}

function addSpanishMoss(parent, x, y, z, length, mossMat) {
  const moss = new THREE.Mesh(getSharedTreeGeos().mossPlane, mossMat);
  moss.position.set(x, y, z);
  moss.rotation.y = Math.random() * Math.PI;
  moss.scale.set(1, length, 1);
  parent.add(moss);
  return moss;
}

function makeLiveOak(rng, scale, mats) {
  const sg = getSharedTreeGeos();
  const g = new THREE.Group();
  const bark = rng() > 0.4 ? mats.bark : mats.barkDark;
  const trunkH = (4.6 + rng() * 2.4) * scale;
  const trunkR = (0.42 + rng() * 0.28) * scale;

  const bole = new THREE.Mesh(sg.cylTaper62, bark);
  bole.scale.set(trunkR * 1.85, trunkH * 0.32, trunkR * 1.85);
  bole.position.y = trunkH * 0.16;
  bole.castShadow = true;
  bole.receiveShadow = true;
  g.add(bole);

  const trunk = new THREE.Mesh(sg.cylTaper62, bark);
  trunk.scale.set(trunkR * 1.1, trunkH * 0.74, trunkR * 1.1);
  trunk.position.y = trunkH * 0.32 + trunkH * 0.37;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);

  const limbs = 4 + Math.floor(rng() * 3);
  for (let i = 0; i < limbs; i++) {
    const a = (i / limbs) * Math.PI * 2 + rng() * 0.4;
    const reach = (3.4 + rng() * 3.6) * scale;
    const lift = (0.5 + rng() * 1.5) * scale;
    const y0 = trunkH * (0.62 + rng() * 0.28);
    const x1 = Math.cos(a) * reach;
    const z1 = Math.sin(a) * reach;
    addLimb(g, 0, y0, 0, x1, y0 + lift, z1, trunkR * 0.44, trunkR * 0.18, bark, 8);

    const clusters = 2 + Math.floor(rng() * 2);
    for (let b = 0; b < clusters; b++) {
      const t = 0.45 + b * 0.28 + rng() * 0.12;
      addFoliageCluster(
        g,
        x1 * t + (rng() - 0.5) * 1.2 * scale,
        y0 + lift * t + 0.6 * scale,
        z1 * t + (rng() - 0.5) * 1.2 * scale,
        (1.7 + rng() * 1.8) * scale,
        pickLeaf(mats, rng),
        0.56 + rng() * 0.22
      );

      if (scale > 1.0 && rng() < 0.6) {
        addSpanishMoss(
          g,
          x1 * t + (rng() - 0.5) * 0.8 * scale,
          y0 + lift * t - 0.2 * scale,
          z1 * t + (rng() - 0.5) * 0.8 * scale,
          (1.2 + rng() * 1.6) * scale,
          mats.mossStrand
        );
      }
    }
  }

  addFoliageCluster(g, 0, trunkH + 0.9 * scale, 0, (2.4 + rng() * 1.2) * scale, pickLeaf(mats, rng), 0.58);

  g.rotation.y = rng() * Math.PI * 2;
  g.userData.trunkR = trunkR * 1.25;
  g.userData.trunkH = trunkH * 1.1;
  return g;
}

function makeGnarlTree(rng, scale, mats) {
  const g = new THREE.Group();
  const bark = rng() > 0.5 ? mats.bark : mats.barkDark;
  const trunkR = (0.24 + rng() * 0.16) * scale;
  let x = 0;
  let y = 0;
  let z = 0;
  let r = trunkR;
  const segs = 3 + Math.floor(rng() * 2);
  for (let i = 0; i < segs; i++) {
    const ny = y + (1.6 + rng() * 1.5) * scale;
    const nx = x + (rng() - 0.45) * 1.15 * scale;
    const nz = z + (rng() - 0.5) * 1.05 * scale;
    const nr = r * (0.72 + rng() * 0.12);
    addLimb(g, x, y, z, nx, ny, nz, r, nr, bark, 8);
    x = nx;
    y = ny;
    z = nz;
    r = nr;
  }
  const cluster = 5 + Math.floor(rng() * 3);
  for (let i = 0; i < cluster; i++) {
    addFoliageCluster(
      g,
      x + (rng() - 0.5) * 3.4 * scale,
      y + 0.4 * scale + (rng() - 0.35) * 2.1 * scale,
      z + (rng() - 0.5) * 3.4 * scale,
      (1.4 + rng() * 1.5) * scale,
      pickLeaf(mats, rng),
      0.80 + rng() * 0.25
    );
  }
  g.rotation.y = rng() * Math.PI * 2;
  g.userData.trunkR = trunkR * 1.18;
  g.userData.trunkH = y * 0.95;
  return g;
}

function makeLollyTree(rng, scale, mats) {
  const sg = getSharedTreeGeos();
  const g = new THREE.Group();
  const trunkH = (5.4 + rng() * 3.6) * scale;
  const trunkR = (0.11 + rng() * 0.07) * scale;
  const trunk = new THREE.Mesh(sg.cylTaper42, mats.barkTan);
  trunk.scale.set(trunkR * 1.2, trunkH, trunkR * 1.2);
  trunk.position.y = trunkH * 0.5;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);

  const crown = (2.0 + rng() * 1.1) * scale;
  addFoliageCluster(g, 0, trunkH + crown * 0.15, 0, crown, rng() > 0.4 ? mats.leafA : mats.leafD, 0.94);
  const extras = 2 + Math.floor(rng() * 2);
  for (let i = 0; i < extras; i++) {
    const a = rng() * Math.PI * 2;
    const d = (0.7 + rng() * 0.9) * scale;
    addFoliageCluster(
      g,
      Math.cos(a) * d,
      trunkH - 0.15 * scale - rng() * 0.7 * scale,
      Math.sin(a) * d,
      (0.75 + rng() * 0.55) * scale,
      pickLeaf(mats, rng),
      0.86
    );
  }
  g.rotation.y = rng() * Math.PI * 2;
  g.userData.trunkR = trunkR * 1.3;
  g.userData.trunkH = trunkH * 0.95;
  return g;
}

function makeTree(rng, scale, mossy, mats) {
  const roll = rng();
  if (scale > 1.15 || (mossy && roll < 0.45)) return makeLiveOak(rng, scale, mats);
  if (roll < 0.3) return makeLollyTree(rng, scale * (0.88 + rng() * 0.18), mats);
  if (roll < 0.62) return makeGnarlTree(rng, scale, mats);
  return makeLiveOak(rng, scale, mats);
}

// ---------------------------------------------------------------------------
// Course Furniture & Environmental Props (Cached Shared Geometries & Materials)
// ---------------------------------------------------------------------------

let sharedPropAssets = null;
function getSharedPropAssets() {
  if (sharedPropAssets) return sharedPropAssets;
  const box = getSharedTreeGeos().unitBox;
  sharedPropAssets = {
    box,
    benchWood: new THREE.MeshStandardMaterial({ color: 0x7c5432, roughness: 0.85 }),
    benchIron: new THREE.MeshStandardMaterial({ color: 0x242422, roughness: 0.5, metalness: 0.85 }),
    stakeWhite: new THREE.MeshStandardMaterial({ color: 0xf5f2ec, roughness: 0.7 }),
    stakeRed: new THREE.MeshStandardMaterial({ color: 0xcc2218, roughness: 0.6 }),
    broomWood: new THREE.MeshStandardMaterial({ color: 0x8e6638, roughness: 0.82 }),
    broomBlock: new THREE.MeshStandardMaterial({ color: 0x5c3e20, roughness: 0.88 }),
    broomBristles: new THREE.MeshStandardMaterial({ color: 0x26241d, roughness: 0.95 }),
    broomHandleGeo: new THREE.CylinderGeometry(0.012, 0.013, 1.04, 5),
  };
  return sharedPropAssets;
}

function makeParkBench() {
  const p = getSharedPropAssets();
  const bench = new THREE.Group();

  for (const bx of [-0.62, 0.62]) {
    const legF = new THREE.Mesh(p.box, p.benchIron);
    legF.scale.set(0.045, 0.44, 0.045);
    legF.position.set(bx, 0.22, 0.17);
    legF.castShadow = true;
    bench.add(legF);

    const legB = new THREE.Mesh(p.box, p.benchIron);
    legB.scale.set(0.045, 0.82, 0.045);
    legB.position.set(bx, 0.41, -0.17);
    legB.castShadow = true;
    bench.add(legB);

    const brace = new THREE.Mesh(p.box, p.benchIron);
    brace.scale.set(0.045, 0.045, 0.35);
    brace.position.set(bx, 0.42, 0);
    bench.add(brace);
  }

  for (let s = 0; s < 3; s++) {
    const slat = new THREE.Mesh(p.box, p.benchWood);
    slat.scale.set(1.48, 0.026, 0.105);
    slat.position.set(0, 0.44, -0.11 + s * 0.115);
    slat.castShadow = true;
    bench.add(slat);
  }

  for (let s = 0; s < 2; s++) {
    const slat = new THREE.Mesh(p.box, p.benchWood);
    slat.scale.set(1.48, 0.105, 0.026);
    slat.position.set(0, 0.62 + s * 0.13, -0.17);
    slat.castShadow = true;
    bench.add(slat);
  }

  return bench;
}


// ===========================================================================
// The world: three urban courses, each in its own group, swapped in by
// setCourseTheme(). The riverfront is built at once; the mall on first visit.
// ===========================================================================
export function createWorld(scene) {
  const rng = mulberry32(0x0ca01);
  const tex = makeTextures();

  const envTex = makeEnvironmentTexture();
  scene.environment = envTex;
  scene.environmentIntensity = 0.45;

  const mats = {
    bark: new THREE.MeshStandardMaterial({ map: tex.bark, roughness: 0.9, metalness: 0.02, color: 0x8a8274 }),
    barkDark: new THREE.MeshStandardMaterial({ map: tex.bark, roughness: 0.92, metalness: 0.02, color: 0x5e4e3c }),
    barkTan: new THREE.MeshStandardMaterial({ map: tex.bark, roughness: 0.88, metalness: 0.02, color: 0xa8865c }),
    leafA: new THREE.MeshStandardMaterial({ map: tex.leaf, roughness: 0.72, metalness: 0.04, color: 0x6ca444 }),
    leafB: new THREE.MeshStandardMaterial({ map: tex.leaf, roughness: 0.74, metalness: 0.04, color: 0x3f722c }),
    leafC: new THREE.MeshStandardMaterial({ map: tex.leaf, roughness: 0.75, metalness: 0.04, color: 0x7c9238 }),
    leafD: new THREE.MeshStandardMaterial({ map: tex.leaf, roughness: 0.7, metalness: 0.04, color: 0x56a642 }),
    mossStrand: new THREE.MeshStandardMaterial({ color: 0x7a8a66, roughness: 0.95, side: THREE.DoubleSide, transparent: true, opacity: 0.82 }),
  };

  const foliageWindUniforms = {
    uTime: { value: 0 },
    uWind: { value: new THREE.Vector2(0.5, 0.5) },
  };
  function applyWindShader(mat, amplitude = 0.08) {
    mat.userData.uWindAmp = { value: amplitude };
    mat.customProgramCacheKey = () => 'wind_v1';
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = foliageWindUniforms.uTime;
      shader.uniforms.uWind = foliageWindUniforms.uWind;
      shader.uniforms.uWindAmp = mat.userData.uWindAmp;
      shader.vertexShader = `
        uniform float uTime;
        uniform vec2 uWind;
        uniform float uWindAmp;
      ` + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        float hFactor = max(0.0, position.y);
        #ifdef USE_INSTANCING
        vec4 wPos = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
        #else
        vec4 wPos = modelMatrix * vec4(transformed, 1.0);
        #endif
        float wave = sin(wPos.x * 0.35 + wPos.z * 0.28 + uTime * 2.8) * cos(wPos.z * 0.32 - uTime * 1.9);
        float wLen = length(uWind);
        vec2 wDir = wLen > 0.05 ? normalize(uWind) : vec2(0.6, 0.8);
        float lean = (wave * 0.5 + 0.5) * uWindAmp * min(2.5, wLen + 0.4);
        transformed.x += wDir.x * lean * hFactor;
        transformed.z += wDir.y * lean * hFactor;
        `
      );
    };
  }
  applyWindShader(mats.leafA, 0.07);
  applyWindShader(mats.leafB, 0.07);
  applyWindShader(mats.leafC, 0.07);
  applyWindShader(mats.leafD, 0.07);


  // 1. Atmosphere, Expanded SkyDome (r=1400), & Dynamic Per-Course Lighting
  const sunOffset = new THREE.Vector3(55, 75, 35);
  const skyUniforms = {
    uSunPosition: { value: sunOffset.clone().normalize() },
    uSunDir: { value: sunOffset.clone().normalize() },
    uTime: { value: 0 },
    uZenith: { value: new THREE.Color(0x2364b0) },
    uHorizon: { value: new THREE.Color(0xd6e6df) },
    uHaze: { value: new THREE.Color(0xf0e7d2) },
    uGround: { value: new THREE.Color(0x7c9874) },
    uSunColor: { value: new THREE.Color(0xfff5de) },
    uCloudTint: { value: new THREE.Color(0xfafaf5) },
    uCloudCoverage: { value: 0.52 },
    uStars: { value: 0.0 },
  };

  const skyShader = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    fog: false,
    depthWrite: false,
    depthTest: true,
    depthFunc: THREE.LessEqualDepth,
    uniforms: skyUniforms,
    vertexShader: `
      varying vec3 vLocalDir;
      void main() {
        vLocalDir = position;
        vec4 clipPos = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = clipPos.xyww;
      }
    `,
    fragmentShader: `
      varying vec3 vLocalDir;
      uniform vec3 uSunPosition;
      uniform vec3 uSunDir;
      uniform float uTime;
      uniform vec3 uZenith;
      uniform vec3 uHorizon;
      uniform vec3 uHaze;
      uniform vec3 uGround;
      uniform vec3 uSunColor;
      uniform vec3 uCloudTint;
      uniform float uCloudCoverage;
      uniform float uStars;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
      }

      void main() {
        vec3 dir = normalize(vLocalDir);
        vec3 sunDir = normalize(uSunDir);
        float h = dir.y;

        // Multi-band Rayleigh zenith -> horizon -> warm solar haze scattering
        vec3 skyColor = mix(uHorizon, uZenith, smoothstep(0.02, 0.68, max(0.0, h)));
        float hazeBand = 1.0 - smoothstep(-0.02, 0.22, h);
        vec2 horizDir = length(dir.xz) > 0.001 ? normalize(dir.xz) : vec2(0.0, 1.0);
        vec2 sunHoriz = length(sunDir.xz) > 0.001 ? normalize(sunDir.xz) : vec2(0.0, 1.0);
        float sunAzimuthGlow = pow(max(0.0, dot(horizDir, sunHoriz)), 2.5);
        skyColor = mix(skyColor, uHaze, hazeBand * (0.42 + 0.48 * sunAzimuthGlow));
        skyColor = mix(uGround, skyColor, smoothstep(-0.16, 0.05, h));

        // Crisp solar/lunar disc + Mie atmospheric scattering aureole
        float sunCos = dot(dir, sunDir);
        if (sunCos > 0.0) {
          float sunDisk = smoothstep(0.99925, 0.99985, sunCos);
          float mieInner = pow(sunCos, 96.0) * 0.72;
          float mieHalo = pow(sunCos, 16.0) * 0.34 + pow(sunCos, 4.0) * 0.14;
          skyColor += uSunColor * (sunDisk * 2.4 + mieInner + mieHalo);
        }

        if (uStars > 0.01 && h > 0.06) {
          vec2 starCoord = dir.xz / (h + 0.35) * 145.0;
          vec2 starGrid = floor(starCoord);
          vec2 starCell = fract(starCoord) - 0.5;
          float s = hash(starGrid);
          if (s > 0.992) {
            vec2 jitter = (vec2(hash(starGrid + 13.7), hash(starGrid + 41.3)) - 0.5) * 0.45;
            float dist = length(starCell - jitter);
            float pinpoint = smoothstep(0.24, 0.03, dist);
            float twinkle = 0.65 + 0.35 * sin(uTime * 3.2 + s * 628.0);
            float starAlpha = smoothstep(0.06, 0.32, h) * uStars * twinkle * pinpoint;
            skyColor += vec3(0.92, 0.95, 1.0) * starAlpha * 1.35;
          }
        }

        // Dual-layer drifting clouds (low soft cumulus + high wispy cirrus)
        if (h > 0.05) {
          vec2 cloudUV1 = dir.xz / (h + 0.16) * 0.17 + vec2(uTime * 0.007, uTime * 0.0035);
          float c1 = noise(cloudUV1 * 3.8) * 0.58 + noise(cloudUV1 * 8.2) * 0.30 + noise(cloudUV1 * 16.0) * 0.12;
          c1 = smoothstep(uCloudCoverage, 0.88, c1) * smoothstep(0.05, 0.26, h);

          vec2 cloudUV2 = dir.xz / (h + 0.28) * 0.24 + vec2(-uTime * 0.003, uTime * 0.005);
          float c2 = noise(cloudUV2 * 5.5) * 0.65 + noise(cloudUV2 * 12.0) * 0.35;
          c2 = smoothstep(uCloudCoverage + 0.08, 0.92, c2) * smoothstep(0.08, 0.34, h);

          float sunRim = pow(max(0.0, sunCos), 8.0) * 0.25;
          vec3 litCloud = uCloudTint + uSunColor * sunRim;
          skyColor = mix(skyColor, litCloud, clamp(c1 * 0.50 + c2 * 0.24, 0.0, 0.72));
        }

        gl_FragColor = vec4(skyColor, 1.0);
      }
    `,
  });

  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(360, 32, 20), skyShader);
  skyDome.frustumCulled = false;
  skyDome.renderOrder = 999;
  scene.add(skyDome);

  scene.background = new THREE.Color(0xc6dad2);
  scene.fog = new THREE.Fog(0xc6dad2, 50, 285);

  // 2. Realistic Sunlight & Ambient Illumination
  const ambientLight = new THREE.AmbientLight(0xd4e2e6, 0.30);
  scene.add(ambientLight);

  const hemiLight = new THREE.HemisphereLight(0x9ed0f6, 0x45682e, 0.70);
  scene.add(hemiLight);

  const sun = new THREE.DirectionalLight(0xfff5de, 1.72);
  sun.position.copy(sunOffset);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 260;
  sun.shadow.camera.left = -72;
  sun.shadow.camera.right = 72;
  sun.shadow.camera.top = 72;
  sun.shadow.camera.bottom = -72;
  sun.shadow.bias = -0.00035;
  sun.shadow.normalBias = 0.02;
  scene.add(sun);
  scene.add(sun.target);

  const fill = new THREE.DirectionalLight(0xaad0e4, 0.26);
  fill.position.set(-35, 28, -45);
  scene.add(fill);

  // Volumetric Sunbeam / God Ray
  const rayGeo = new THREE.ConeGeometry(40, 120, 8, 1, true);
  rayGeo.translate(0, -60, 0);
  const rayMat = new THREE.MeshBasicMaterial({
    color: 0xfff6dc,
    transparent: true,
    opacity: 0.032,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const sunRays = new THREE.Mesh(rayGeo, rayMat);
  sunRays.position.set(55, 95, 35);
  sunRays.quaternion.setFromUnitVectors(
    new THREE.Vector3(0, -1, 0),
    new THREE.Vector3(-0.55, -0.75, -0.35).normalize()
  );
  scene.add(sunRays);

  let currentThemeId = 'riverfront';
  let currentTimeOfDay = 'day';
  let pollenMatRef = null;
  let fireflyMatRef = null;
  let c1ChalkMatRef = null;
  let c1MoabMatRef = null;
  const teeLedMarkers = [];
  const basketGlowHalos = [];
  const basketLedMeshes = [];
  const teeLedMat = new THREE.MeshStandardMaterial({
    color: 0x4ef2ff,
    emissive: 0x26e8ff,
    emissiveIntensity: 0,
    roughness: 0.2,
    metalness: 0.1,
  });
  const teeLedGeo = new THREE.BoxGeometry(0.08, 0.036, 0.22);

  const COURSE_THEMES = {
    riverfront: {
      zenith: 0x2a64ad, horizon: 0xd6e2e8, haze: 0xeee6d6, ground: 0x6c7072, sunSky: 0xfff5de,
      cloudTint: 0xfbfaf6, cloudCoverage: 0.5, fogColor: 0xcdd8de, fogNear: 160, fogFar: 1050,
      sunColor: 0xfff3dc, sunIntensity: 1.7, sunOffset: [55, 76, 35], hemiSky: 0xa8ccec,
      hemiGround: 0x6a6458, hemiIntensity: 0.66, fillColor: 0xb0c8dc, rayColor: 0xfff6dc,
      rayOpacity: 0.02, moteColor: 0xfff6d0, ambient: 0.3, envIntensity: 0.45,
    },
    mall: {
      zenith: 0x3a74c0, horizon: 0xdfe9ef, haze: 0xf0eadc, ground: 0x8a8070, sunSky: 0xfff8e8,
      cloudTint: 0xffffff, cloudCoverage: 0.46, fogColor: 0xe9e0d2, fogNear: 170, fogFar: 560,
      sunColor: 0xfff4e0, sunIntensity: 1.15, sunOffset: [18, 92, 12], hemiSky: 0xfff3e4,
      hemiGround: 0xc4b498, hemiIntensity: 1.05, fillColor: 0xffe6c8, rayColor: 0xfff6dc,
      rayOpacity: 0.0, moteColor: 0xfff6d0, ambient: 0.62, envIntensity: 0.6, indoor: true,
    },
    // Late afternoon over the old park: a low amber sun and a violet sky.
    park: {
      zenith: 0x4a5088, horizon: 0xeab48e, haze: 0xf4c89c, ground: 0x5a5048, sunSky: 0xffd8a0,
      cloudTint: 0xf6d2c0, cloudCoverage: 0.56, fogColor: 0xc6aa9a, fogNear: 130, fogFar: 780,
      sunColor: 0xffd4a0, sunIntensity: 1.6, sunOffset: [-66, 54, -50], hemiSky: 0xc4b4d0,
      hemiGround: 0x6a5a48, hemiIntensity: 0.8, fillColor: 0xa890b8, rayColor: 0xffd4a0,
      rayOpacity: 0.035, moteColor: 0xffe2b0, ambient: 0.38, envIntensity: 0.45,
    },
  };

  const ALL_COURSE_IDS = ['riverfront', 'mall', 'park'];
  const courseGroups = {};
  const basketsByCourse = {};
  const teeRibbonsByCourse = {};
  // Where each hole's tee sign stands, for its contact shadow.
  const teeSignAt = new Map();
  const pendingSignFaces = {};
  const collidersByCourse = {};
  const nightLitMats = [];
  for (const cid of ALL_COURSE_IDS) {
    const cg = new THREE.Group();
    cg.name = `course_${cid}`;
    courseGroups[cid] = cg;
    basketsByCourse[cid] = [];
    teeRibbonsByCourse[cid] = [];
    pendingSignFaces[cid] = [];
    collidersByCourse[cid] = [];
  }
  scene.add(courseGroups.riverfront);
  const HOLES_BY_COURSE = {};
  for (const [cid, cObj] of Object.entries(COURSES)) HOLES_BY_COURSE[cid] = cObj.holes || [];

  function ensureCourseTextures(courseId) {
    const list = pendingSignFaces[courseId];
    if (list && list.length > 0) {
      for (let i = 0; i < list.length; i++) list[i]();
      list.length = 0;
    }
  }

  let perfMode = false;
  let shadowDirty = true;
  const _rayDown = new THREE.Vector3(0, -1, 0);
  const _rayDir = new THREE.Vector3();

  // Street lamps, shop signs and office windows come up at sunset and glow.
  function applyCityLights(isGlow, isSunset) {
    const cfg = COURSE_THEMES[currentThemeId] || COURSE_THEMES.riverfront;
    for (const e of nightLitMats) {
      e.mat.emissiveIntensity = isGlow ? e.night : isSunset ? e.dusk : e.day;
      if (e.tint) e.mat.color.setHex(e.tint[isGlow ? 2 : isSunset ? 1 : 0]);
    }
    if (cfg.indoor) {
      // The mall keeps its lights on whatever the sky is doing; after hours
      // they run lower and the shopfronts carry the glow.
      ambientLight.intensity = isGlow ? 0.4 : isSunset ? 0.56 : cfg.ambient;
      hemiLight.color.setHex(isGlow ? 0xffe2c0 : cfg.hemiSky);
      hemiLight.groundColor.setHex(cfg.hemiGround);
      hemiLight.intensity = isGlow ? 0.66 : cfg.hemiIntensity;
      scene.environmentIntensity = isGlow ? 0.35 : cfg.envIntensity;
    }
  }



  function applyAtmosphere() {
    const cfg = COURSE_THEMES[currentThemeId] || COURSE_THEMES.riverfront;
    const tod = currentTimeOfDay;
    const isGlow = tod === 'glow';
    const isSunset = tod === 'sunset';

    if (isGlow) {
      skyUniforms.uZenith.value.setHex(0x050a1a);
      skyUniforms.uHorizon.value.setHex(0x162342);
      skyUniforms.uHaze.value.setHex(0x1f2f54);
      skyUniforms.uGround.value.setHex(0x0b101e);
      skyUniforms.uSunColor.value.setHex(0xcad8ff);
      skyUniforms.uCloudTint.value.setHex(0x283658);
      skyUniforms.uCloudCoverage.value = 0.62;
      skyUniforms.uStars.value = 1.0;

      sunOffset.set(42, 68, -46);
      skyUniforms.uSunPosition.value.copy(sunOffset).normalize();

      const fogCol = 0x111a2e;
      if (scene.background && scene.background.isColor) scene.background.setHex(fogCol);
      else scene.background = new THREE.Color(fogCol);
      if (scene.fog) {
        scene.fog.color.setHex(fogCol);
        scene.fog.near = Math.min(cfg.fogNear, 42);
        scene.fog.far = Math.min(cfg.fogFar, 260);
      } else {
        scene.fog = new THREE.Fog(fogCol, 42, 260);
      }

      sun.color.setHex(0x9cbcff);
      sun.intensity = 0.58;
      hemiLight.color.setHex(0x2e457a);
      hemiLight.groundColor.setHex(0x0e1424);
      hemiLight.intensity = 0.44;
      ambientLight.intensity = 0.16;
      fill.color.setHex(0x283e72);
      scene.environmentIntensity = 0.18;

      rayMat.color.setHex(0x6e8fd6);
      rayMat.opacity = 0.012;
      if (pollenMatRef) {
        pollenMatRef.color.setHex(0x9ae8ff);
        pollenMatRef.opacity = 0.82;
      }
      if (fireflyMatRef) {
        fireflyMatRef.opacity = 1.0;
        fireflyMatRef.size = 0.34;
      }
    } else if (isSunset) {
      skyUniforms.uZenith.value.setHex(0x1c2858);
      skyUniforms.uHorizon.value.setHex(0xf27d52);
      skyUniforms.uHaze.value.setHex(0xffa466);
      skyUniforms.uGround.value.setHex(0x52312a);
      skyUniforms.uSunColor.value.setHex(0xffc978);
      skyUniforms.uCloudTint.value.setHex(0xffb48a);
      skyUniforms.uCloudCoverage.value = cfg.cloudCoverage;
      skyUniforms.uStars.value = 0.14;

      sunOffset.set(cfg.sunOffset[0] * 1.15, 22, cfg.sunOffset[2] * 1.15);
      skyUniforms.uSunPosition.value.copy(sunOffset).normalize();

      const fogCol = 0xd48e6a;
      if (scene.background && scene.background.isColor) scene.background.setHex(fogCol);
      else scene.background = new THREE.Color(fogCol);
      if (scene.fog) {
        scene.fog.color.setHex(fogCol);
        scene.fog.near = cfg.fogNear;
        scene.fog.far = cfg.fogFar;
      } else {
        scene.fog = new THREE.Fog(fogCol, cfg.fogNear, cfg.fogFar);
      }

      sun.color.setHex(0xffb466);
      sun.intensity = 1.56;
      hemiLight.color.setHex(0xffa878);
      hemiLight.groundColor.setHex(0x4b2f24);
      hemiLight.intensity = 0.62;
      ambientLight.intensity = 0.26;
      fill.color.setHex(0x9a789c);
      scene.environmentIntensity = 0.36;

      rayMat.color.setHex(0xffb874);
      rayMat.opacity = 0.042;
      if (pollenMatRef) {
        pollenMatRef.color.setHex(0xffd296);
        pollenMatRef.opacity = 0.72;
      }
      if (fireflyMatRef) {
        fireflyMatRef.opacity = 0.92;
        fireflyMatRef.size = 0.28;
      }
    } else {
      skyUniforms.uZenith.value.setHex(cfg.zenith);
      skyUniforms.uHorizon.value.setHex(cfg.horizon);
      skyUniforms.uHaze.value.setHex(cfg.haze);
      skyUniforms.uGround.value.setHex(cfg.ground);
      skyUniforms.uSunColor.value.setHex(cfg.sunSky);
      skyUniforms.uCloudTint.value.setHex(cfg.cloudTint);
      skyUniforms.uCloudCoverage.value = cfg.cloudCoverage;
      skyUniforms.uStars.value = 0.0;

      sunOffset.set(cfg.sunOffset[0], cfg.sunOffset[1], cfg.sunOffset[2]);
      skyUniforms.uSunPosition.value.copy(sunOffset).normalize();

      if (scene.background && scene.background.isColor) scene.background.setHex(cfg.fogColor);
      else scene.background = new THREE.Color(cfg.fogColor);
      if (scene.fog) {
        scene.fog.color.setHex(cfg.fogColor);
        scene.fog.near = cfg.fogNear;
        scene.fog.far = cfg.fogFar;
      } else {
        scene.fog = new THREE.Fog(cfg.fogColor, cfg.fogNear, cfg.fogFar);
      }

      sun.color.setHex(cfg.sunColor);
      sun.intensity = cfg.sunIntensity;
      hemiLight.color.setHex(cfg.hemiSky);
      hemiLight.groundColor.setHex(cfg.hemiGround);
      hemiLight.intensity = cfg.hemiIntensity;
      ambientLight.intensity = cfg.ambient;
      fill.color.setHex(cfg.fillColor);
      scene.environmentIntensity = cfg.envIntensity;

      rayMat.color.setHex(cfg.rayColor);
      rayMat.opacity = cfg.rayOpacity;
      if (pollenMatRef) {
        pollenMatRef.color.setHex(cfg.moteColor);
        pollenMatRef.opacity = 0.65;
      }
      if (fireflyMatRef) {
        fireflyMatRef.opacity = 0.82;
        fireflyMatRef.size = 0.24;
      }
    }

    _rayDir.copy(sunOffset).negate().normalize();
    sunRays.quaternion.setFromUnitVectors(_rayDown, _rayDir);
    skyUniforms.uSunDir.value.copy(skyUniforms.uSunPosition.value);
    shadowDirty = true;

    // Toggle LED-Lit Baskets & LED Tee Pad Markers for Glow Disc Golf Twilight
    const bAssets = getBasketAssets();
    bAssets.ledRingMat.emissiveIntensity = isGlow ? 1.85 : 0;
    bAssets.ledInnerMat.emissiveIntensity = isGlow ? 1.65 : 0;
    if (bAssets.yellow.emissive) {
      bAssets.yellow.emissive.setHex(isGlow ? 0x6e4800 : 0x000000);
      bAssets.yellow.emissiveIntensity = isGlow ? 0.42 : 0;
    }
    for (let i = 0; i < basketLedMeshes.length; i++) {
      basketLedMeshes[i].visible = isGlow;
    }
    teeLedMat.emissiveIntensity = isGlow ? 1.8 : 0;
    for (let i = 0; i < teeLedMarkers.length; i++) {
      teeLedMarkers[i].visible = isGlow;
    }
    for (let i = 0; i < basketGlowHalos.length; i++) {
      basketGlowHalos[i].visible = isGlow;
    }
    if (c1ChalkMatRef) {
      c1ChalkMatRef.color.setHex(isGlow ? 0x8ef7ff : 0xffd23a);
      c1ChalkMatRef.opacity = isGlow ? 0.58 : 0.55;
    }
    if (cfg.indoor) {
      // Inside, the haze is the mall's own air, warm whatever the hour.
      const fc = isGlow ? 0x2e2a26 : isSunset ? 0xd8b898 : cfg.fogColor;
      if (scene.background && scene.background.isColor) scene.background.setHex(fc);
      scene.fog.color.setHex(fc);
      scene.fog.near = cfg.fogNear;
      scene.fog.far = cfg.fogFar;
    }
    applyCityLights(isGlow, isSunset);
  }


  let _lastAppliedTheme = null;
  let _lastAppliedTod = null;
  let _attachedCourseId = 'riverfront';
  const courseBuilders = {};
  const courseBuilt = new Set();
  function ensureCourseBuilt(courseId) {
    if (courseBuilders[courseId] && !courseBuilt.has(courseId)) {
      courseBuilt.add(courseId);
      courseBuilders[courseId]();
    }
  }

  function setCourseTheme(courseId = 'riverfront') {
    const nextTheme = COURSE_THEMES[courseId] ? courseId : 'riverfront';
    ensureCourseBuilt(nextTheme);
    ensureCourseTextures(nextTheme);
    if (_attachedCourseId !== nextTheme) {
      const prevG = courseGroups[_attachedCourseId];
      if (prevG && prevG.parent === scene) scene.remove(prevG);
      const nextG = courseGroups[nextTheme];
      if (nextG) {
        nextG.visible = true;
        if (nextG.parent !== scene) scene.add(nextG);
      }
      _attachedCourseId = nextTheme;
    }
    if (currentThemeId === nextTheme && _lastAppliedTheme === nextTheme && _lastAppliedTod === currentTimeOfDay) {
      return;
    }
    currentThemeId = nextTheme;
    _lastAppliedTheme = nextTheme;
    _lastAppliedTod = currentTimeOfDay;
    applyAtmosphere();
  }

  function setTimeOfDay(mode = 'day') {
    const nextTod = mode === 'sunset' || mode === 'glow' ? mode : 'day';
    if (currentTimeOfDay === nextTod && _lastAppliedTod === nextTod && _lastAppliedTheme === currentThemeId) {
      return;
    }
    currentTimeOfDay = nextTod;
    _lastAppliedTod = nextTod;
    _lastAppliedTheme = currentThemeId;
    applyAtmosphere();
  }

  // --- Shared building blocks ---------------------------------------------------
  const colliders = [];
  const baskets = [];
  const tees = [];
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const unitBox = getSharedTreeGeos().unitBox;

  function add(group, geo, mat, x, y, z, ry = 0, cast = true, receive = true) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (ry) m.rotation.y = ry;
    m.castShadow = cast;
    m.receiveShadow = receive;
    group.add(m);
    return m;
  }

  function addBox(group, mat, x0, x1, y0, y1, z0, z1, cast = true, unitU = 1, unitV = unitU) {
    return add(group, boxGeo(x1 - x0, y1 - y0, z1 - z0, unitU, unitV), mat, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, 0, cast);
  }

  /** The box of a solid from course.js, with one material or [px, nx, py, ny, pz, nz]. */
  function solidBox(group, s, mat, unitU = 4, unitV = unitU, y0 = s.y0, y1 = s.y1, cast = true) {
    const m = new THREE.Mesh(boxGeo(s.hw * 2, y1 - y0, s.hd * 2, unitU, unitV), mat);
    m.position.set(s.x, (y0 + y1) / 2, s.z);
    m.rotation.y = s.yaw || 0;
    m.castShadow = cast;
    m.receiveShadow = true;
    group.add(m);
    return m;
  }

  function addFlat(group, mat, x0, x1, z0, z1, y, unit = 4, down = false) {
    const m = new THREE.Mesh(planeGeo(x1 - x0, z1 - z0, unit, down), mat);
    m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2);
    m.receiveShadow = true;
    group.add(m);
    return m;
  }

  function pushCollider(cid, col) {
    colliders.push(col);
    collidersByCourse[cid].push(col);
  }

  // Posts from course.js collide like tree trunks, bouncing by material.
  function registerPosts(cid) {
    for (const p of POSTS) {
      if (p.course !== cid) continue;
      pushCollider(cid, { x: p.x, z: p.z, r: p.r, h: p.h, canopyR: 0, mat: p.mat, look: p.look });
    }
  }

  function plantTreeAt(cid, group, x, z, scale, baseY = 0) {
    const tree = rng() < 0.55 ? makeLollyTree(rng, scale, mats) : makeTree(rng, scale, false, mats);
    tree.position.set(x, baseY, z);
    group.add(tree);
    pushCollider(cid, {
      x,
      z,
      r: tree.userData.trunkR,
      h: tree.userData.trunkH + baseY,
      canopyR: tree.userData.trunkR * 3.5,
    });
    return tree;
  }

  function nightLit(mat, day, dusk, night) {
    nightLitMats.push({ mat, day, dusk, night });
    mat.emissiveIntensity = day;
    return mat;
  }

  function nearHoleLine(cid, x, z, pad) {
    for (const h of HOLES_BY_COURSE[cid]) {
      const pts = holePath(h);
      for (let i = 0; i < pts.length - 1; i++) {
        const d = distToSegment(x, z, pts[i][0], pts[i][2], pts[i + 1][0], pts[i + 1][2]).dist;
        if (d < h.fairway + pad) return true;
      }
      if (Math.hypot(x - h.basket[0], z - h.basket[2]) < 12 + pad) return true;
    }
    return false;
  }

  // Shared street furniture
  const furn = {
    darkMetal: std({ color: 0x23282c, roughness: 0.5, metalness: 0.7 }),
    steel: std({ color: 0xaab2b8, roughness: 0.3, metalness: 0.85 }),
    greenMetal: std({ color: 0x24402e, roughness: 0.5, metalness: 0.6 }),
    lampGlass: nightLit(std({ color: 0xfff4d8, emissive: 0xffe0a0, roughness: 0.3 }), 0.15, 1.2, 2.4),
    concrete: std({ map: tex.concrete, color: 0xd0ccc2, roughness: 0.92 }),
    soil: std({ color: 0x3a2a1c, roughness: 1 }),
    wood: std({ color: 0x8a6038, roughness: 0.8 }),
  };
  const lampPoleGeo = new THREE.CylinderGeometry(0.07, 0.13, 1, 8);
  const lampHeadGeo = new THREE.CylinderGeometry(0.26, 0.16, 0.5, 8);
  const trashGeo = new THREE.CylinderGeometry(0.3, 0.27, 0.95, 12);
  const trashLidGeo = new THREE.CylinderGeometry(0.33, 0.33, 0.08, 12);

  function makeLamp(group, x, z, h, double = false) {
    const pole = new THREE.Mesh(lampPoleGeo, furn.darkMetal);
    pole.scale.y = h;
    pole.position.set(x, h / 2, z);
    pole.castShadow = true;
    group.add(pole);
    const arms = double ? [-1, 1] : [0];
    for (const side of arms) {
      if (side) {
        const arm = new THREE.Mesh(unitBox, furn.darkMetal);
        arm.scale.set(1.4, 0.07, 0.07);
        arm.position.set(x + side * 0.7, h - 0.25, z);
        group.add(arm);
      }
      const head = new THREE.Mesh(lampHeadGeo, furn.lampGlass);
      head.position.set(x + side * 1.3, h - 0.5, z);
      group.add(head);
    }
  }

  function makeTrash(group, x, z, mat = furn.greenMetal) {
    add(group, trashGeo, mat, x, 0.475, z);
    add(group, trashLidGeo, furn.darkMetal, x, 0.99, z);
  }

  // A bench from course.js: a park bench with a backrest, or a mall bench.
  function makeBenchFor(group, s) {
    const bench = makeParkBench();
    bench.scale.set(1.45, 1, 1.5);
    // The seat solid is in front of the backrest: draw at the bench's centre.
    bench.position.set(s.cx ?? s.x, 0, s.cz ?? s.z);
    // The model faces +z; turn it the way the course says the seat faces.
    bench.rotation.y = Math.atan2(s.face[0], s.face[1]);
    group.add(bench);
  }


  // =========================================================================
  // QUEEN CITY RIVERFRONT
  // =========================================================================
  let riverNormal = null;
  courseBuilders.riverfront = () => {
    const cid = 'riverfront';
    const g = courseGroups[cid];

    // --- Ground: city paving north of the river, the far bank south of it ----
    const paverTex = makePaverTex();
    paverTex.repeat.set(0.25, 0.25);
    const groundMat = std({ map: paverTex, roughness: 0.9 });
    const XL = -1150;
    const XR = 1150;
    const north = new THREE.Shape();
    north.moveTo(XL, -riverBankZ(XL));
    for (let x = XL + 25; x <= XR; x += 25) north.lineTo(x, -riverBankZ(x));
    north.lineTo(XR, -1000);
    north.lineTo(XL, -1000);
    north.closePath();
    const northGeo = new THREE.ShapeGeometry(north);
    northGeo.rotateX(-Math.PI / 2);
    const ground = new THREE.Mesh(northGeo, groundMat);
    ground.receiveShadow = true;
    g.add(ground);

    const farZ = (x) => {
      const u = (x - RIVER.x) / RIVER.rx;
      return RIVER.z - RIVER.rz * Math.sqrt(Math.max(0, 1 - u * u));
    };
    const farMat = std({ color: 0x6e7a62, roughness: 1 });
    const south = new THREE.Shape();
    south.moveTo(XL, -farZ(XL));
    for (let x = XL + 25; x <= XR; x += 25) south.lineTo(x, -farZ(x));
    south.lineTo(XR, 1700);
    south.lineTo(XL, 1700);
    south.closePath();
    const southGeo = new THREE.ShapeGeometry(south);
    southGeo.rotateX(-Math.PI / 2);
    g.add(new THREE.Mesh(southGeo, farMat));

    // --- The river ---------------------------------------------------------------
    riverNormal = tex.waterNormal.clone();
    riverNormal.repeat.set(200, 66);
    riverNormal.needsUpdate = true;
    const waterMat = std({
      color: 0x3f5f62,
      roughness: 0.08,
      metalness: 0.35,
      normalMap: riverNormal,
      normalScale: new THREE.Vector2(0.45, 0.45),
    });
    const riverGeo = new THREE.CircleGeometry(1, 160);
    riverGeo.rotateX(-Math.PI / 2);
    const river = new THREE.Mesh(riverGeo, waterMat);
    river.scale.set(RIVER.rx, 1, RIVER.rz);
    river.position.set(RIVER.x, 0.03, RIVER.z);
    river.receiveShadow = true;
    river.userData.noBatch = true;
    g.add(river);

    // Riverwalk: granite coping on the bank and a brick promenade.
    function bankStrip(x0, x1, in0, in1, y, mat, unit) {
      const pos = [];
      const uv = [];
      const idx = [];
      let n = 0;
      for (let x = x0; ; x += 4) {
        const xx = Math.min(x, x1);
        const zb = riverBankZ(xx);
        pos.push(xx, y, zb + in0, xx, y, zb + in1);
        uv.push(xx / unit, (zb + in0) / unit, xx / unit, (zb + in1) / unit);
        if (n > 0) {
          const a = (n - 1) * 2;
          idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
        n++;
        if (xx >= x1) break;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, mat);
      m.receiveShadow = true;
      g.add(m);
      return m;
    }
    const brickTex = makeBrickPaverTex();
    const brickMat = std({ map: brickTex, roughness: 0.88, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    bankStrip(-470, 300, 0.9, 13, 0.006, brickMat, 2);
    const copingMat = std({ color: 0xc9c2b4, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    bankStrip(-1150, 1150, 0, 0.9, 0.008, copingMat, 2);

    // --- Lawns and park trees ---------------------------------------------------
    const lawnTex = tex.grass.clone();
    lawnTex.repeat.set(1, 1);
    lawnTex.needsUpdate = true;
    const lawnMat = std({ map: lawnTex, color: 0xb8d0a0, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const kerbMat = std({ color: 0xbab4a8, roughness: 0.85 });
    for (const l of LAWNS) {
      if (l.course !== cid) continue;
      addFlat(g, lawnMat, l.x0, l.x1, l.z0, l.z1, 0.012, 6);
      // Granite kerb round the grass
      for (const [x0, x1, z0, z1] of [
        [l.x0, l.x1, l.z0 - 0.15, l.z0], [l.x0, l.x1, l.z1, l.z1 + 0.15],
        [l.x0 - 0.15, l.x0, l.z0, l.z1], [l.x1, l.x1 + 0.15, l.z0, l.z1],
      ]) addBox(g, kerbMat, x0, x1, 0, 0.06, z0, z1, false);
      for (let x = l.x0 + 6; x < l.x1 - 4; x += 10) {
        for (let z = l.z0 + 6; z < l.z1 - 4; z += 10) {
          const tx = x + (rng() - 0.5) * 5;
          const tz = z + (rng() - 0.5) * 5;
          if (rng() < 0.3) continue;
          if (nearHoleLine(cid, tx, tz, 8)) continue;
          if (solidAt(tx, tz, 3) || postAt(tx, tz, 2.5)) continue;
          plantTreeAt(cid, g, tx, tz, 0.95 + rng() * 0.3);
        }
      }
    }
    // Street trees on the plaza north of the highway
    for (const sx of [126, 162]) {
      for (let z = 146; z <= 200; z += 13) plantTreeAt(cid, g, sx, z, 0.9 + rng() * 0.2);
    }

    // --- Out-of-bounds ground: roads, rail tracks, the street ---------------------
    const roadTex = makeRoadTex();
    const roadMat = std({ map: roadTex, roughness: 0.92, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const asphaltTex = tex.asphalt.clone();
    asphaltTex.repeat.set(1, 1);
    asphaltTex.needsUpdate = true;
    const asphaltMat = std({ map: asphaltTex, color: 0x9a9a9a, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const ballastMat = std({ map: makeBallastTex(), roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const obLineMat = std({ color: 0xf05a28, roughness: 0.6, emissive: 0x401000, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    const railMat = std({ color: 0x8a8580, roughness: 0.35, metalness: 0.85 });
    const tieMat = std({ color: 0x4a3a2c, roughness: 0.95 });
    for (const o of OB_ZONES) {
      if (o.course !== cid) continue;
      if (o.look === 'road') {
        // Road texture runs along the longer side
        const alongX = o.x1 - o.x0 >= o.z1 - o.z0;
        const w = alongX ? o.x1 - o.x0 : o.z1 - o.z0;
        const d = alongX ? o.z1 - o.z0 : o.x1 - o.x0;
        const geo = new THREE.PlaneGeometry(w, d);
        geo.rotateX(-Math.PI / 2);
        const uv = geo.attributes.uv;
        for (let k = 0; k < uv.count; k++) uv.setXY(k, (uv.getX(k) * w) / 8, uv.getY(k));
        const m = new THREE.Mesh(geo, roadMat);
        m.position.set((o.x0 + o.x1) / 2, 0.01, (o.z0 + o.z1) / 2);
        if (!alongX) m.rotation.y = Math.PI / 2;
        m.receiveShadow = true;
        g.add(m);
      } else if (o.look === 'tracks') {
        addFlat(g, ballastMat, o.x0, o.x1, o.z0, o.z1, 0.01, 4);
        for (const tz of [o.z0 + (o.z1 - o.z0) * 0.3, o.z0 + (o.z1 - o.z0) * 0.72]) {
          for (const off of [-0.72, 0.72]) addBox(g, railMat, o.x0, o.x1, 0.0, 0.16, tz + off - 0.04, tz + off + 0.04, false);
          for (let x = o.x0 + 0.3; x < o.x1; x += 0.65) addBox(g, tieMat, x - 0.12, x + 0.12, 0, 0.09, tz - 1.25, tz + 1.25, false);
        }
      } else {
        addFlat(g, asphaltMat, o.x0, o.x1, o.z0, o.z1, 0.01, 6);
      }
      // Bright OB line round the zone
      const lw = 0.16;
      addFlat(g, obLineMat, o.x0, o.x1, o.z0, o.z0 + lw, 0.02, 4);
      addFlat(g, obLineMat, o.x0, o.x1, o.z1 - lw, o.z1, 0.02, 4);
      addFlat(g, obLineMat, o.x0, o.x0 + lw, o.z0, o.z1, 0.02, 4);
      addFlat(g, obLineMat, o.x1 - lw, o.x1, o.z0, o.z1, 0.02, 4);
    }
    // Decorative streets beyond the course
    addFlat(g, asphaltMat, -1150, 1150, 212, 228, 0.01, 6);
    addFlat(g, asphaltMat, 268, 284, -60, 212, 0.01, 6);
    addFlat(g, asphaltMat, -480, -464, -80, 212, 0.01, 6);

    // --- Buildings from the course's solids ----------------------------------------
    const roofMat = std({ color: 0x4a4c50, roughness: 0.9 });
    const concreteMat = std({ map: tex.concrete, color: 0xd8d4ca, roughness: 0.9 });
    const stoneMat = std({ map: tex.concrete, color: 0xb8a68c, roughness: 0.92 });
    const ballparkMat = std({ map: makeBallparkTex(), roughness: 0.85 });
    const arenaMat = std({ map: makeArenaTex(), roughness: 0.5, metalness: 0.2 });
    const officeMats = [];
    for (let t = 0; t < 6; t++) {
      const glass = t % 2 === 1 || t === 4;
      officeMats.push(nightLit(std({
        map: makeOfficeTex(t),
        emissiveMap: makeOfficeTex(t, true),
        emissive: 0xffffff,
        roughness: glass ? 0.25 : 0.85,
        metalness: glass ? 0.45 : 0.05,
      }), 0, 0.35, 1.1));
    }
    const stairMat = std({ map: makeStairTex(), roughness: 0.9 });
    const garageMat = std({ map: makeGarageTex(), roughness: 0.9 });
    const garageCeilMat = nightLit(std({
      map: makeGarageCeilingTex(),
      emissiveMap: makeGarageCeilingTex(),
      emissive: 0xffffff,
      roughness: 0.95,
    }), 0.22, 0.3, 0.45);
    const overpassUnderMat = nightLit(std({
      map: makeOverpassUnderTex(),
      emissiveMap: makeOverpassUnderTex(true),
      emissive: 0xffffff,
      roughness: 0.95,
    }), 0.55, 0.85, 1.0);
    const blueSteel = std({ color: 0x2e5e8e, roughness: 0.45, metalness: 0.6 });
    const redSteel = std({ color: 0xb8322a, roughness: 0.45, metalness: 0.5 });
    const whiteMat = std({ color: 0xf2f0ea, roughness: 0.6 });

    for (const s of SOLIDS) {
      if (s.course !== cid) continue;
      switch (s.look) {
        case 'ballpark': {
          solidBox(g, s, [ballparkMat, ballparkMat, roofMat, roofMat, ballparkMat, ballparkMat], 24, 21);
          for (const [cx, cz] of [[s.x - s.hw + 4, s.z - s.hd + 4], [s.x - s.hw + 4, s.z + s.hd - 4], [s.x + s.hw - 4, s.z - s.hd + 4], [s.x + s.hw - 4, s.z + s.hd - 4]]) {
            addBox(g, furn.darkMetal, cx - 0.4, cx + 0.4, s.y1, s.y1 + 16, cz - 0.4, cz + 0.4);
            addBox(g, furn.lampGlass, cx - 2.6, cx + 2.6, s.y1 + 14, s.y1 + 17, cz - 0.6, cz + 0.6);
          }
          const sign = new THREE.Mesh(new THREE.PlaneGeometry(26, 3.2), std({ map: makeLabelTex('RIVERFRONT BALLPARK', '#1d2a3a', '#ffffff', 1024, 128), roughness: 0.5 }));
          sign.position.set(s.x + s.hw + 0.06, 9.2, s.z);
          sign.rotation.y = Math.PI / 2;
          g.add(sign);
          break;
        }
        case 'arena': {
          solidBox(g, s, [arenaMat, arenaMat, roofMat, roofMat, arenaMat, arenaMat], 24, 15);
          const sign = new THREE.Mesh(new THREE.PlaneGeometry(18, 2.6), std({ map: makeLabelTex('RIVER ARENA', '#d8dde2', '#1f3550', 1024, 160), roughness: 0.5 }));
          sign.position.set(s.x - s.hw - 0.06, 15.4, s.z);
          sign.rotation.y = -Math.PI / 2;
          g.add(sign);
          break;
        }
        case 'office': {
          const m = officeMats[s.tone % officeMats.length];
          solidBox(g, s, [m, m, roofMat, roofMat, m, m], 12, 12);
          addBox(g, concreteMat, s.x - 4, s.x + 4, s.y1, s.y1 + 3, s.z - 3, s.z + 3);
          break;
        }
        case 'overpass': {
          // px, nx, py, ny (the underside, seen from the plaza), pz, nz
          solidBox(g, s, [concreteMat, concreteMat, concreteMat, overpassUnderMat, concreteMat, concreteMat], 6);
          addBox(g, concreteMat, s.x - s.hw, s.x + s.hw, s.y1, s.y1 + 0.9, s.z - s.hd, s.z - s.hd + 0.4);
          addBox(g, concreteMat, s.x - s.hw, s.x + s.hw, s.y1, s.y1 + 0.9, s.z + s.hd - 0.4, s.z + s.hd);
          break;
        }
        case 'pier':
        case 'anchor':
          solidBox(g, s, s.mat === 'stone' ? stoneMat : concreteMat, 4);
          break;
        case 'bridgeDeck': {
          solidBox(g, s, concreteMat, 6);
          addBox(g, blueSteel, s.x - s.hw, s.x - s.hw + 0.25, s.y1, s.y1 + 1.1, s.z - s.hd, s.z + s.hd);
          addBox(g, blueSteel, s.x + s.hw - 0.25, s.x + s.hw, s.y1, s.y1 + 1.1, s.z - s.hd, s.z + s.hd);
          break;
        }
        case 'towerLeg':
        case 'towerTop':
        case 'towerBase':
          solidBox(g, s, stoneMat, 4);
          if (s.look === 'towerLeg') addBox(g, stoneMat, s.x - s.hw - 0.5, s.x + s.hw + 0.5, s.y1, s.y1 + 1.4, s.z - s.hd - 0.5, s.z + s.hd + 0.5);
          break;
        case 'stairs':
          solidBox(g, s, [stoneMat, stoneMat, stairMat, stoneMat, stairMat, stairMat], 1.2);
          break;
        case 'steps':
          solidBox(g, s, [concreteMat, concreteMat, concreteMat, concreteMat, stairMat, stairMat], 4, 1.2);
          break;
        case 'garage':
          solidBox(g, s, [garageMat, garageMat, roofMat, garageCeilMat, garageMat, garageMat], 8, 2.8, s.y0, s.y1, true);
          break;
        case 'garageWall':
          solidBox(g, s, concreteMat, 4);
          break;
        case 'column':
          solidBox(g, s, concreteMat, 2);
          break;
        case 'parkBench':
          makeBenchFor(g, s);
          break;
        default:
          break;
      }
    }

    // --- The suspension bridge: span over the river, far tower, cables -----------
    addBox(g, blueSteel, BRIDGE.x0, BRIDGE.x1, 8.0, 9.4, -470, BRIDGE.towerZ0, true, 6);
    addBox(g, blueSteel, BRIDGE.x0, BRIDGE.x0 + 0.3, 9.4, 11.6, -470, BRIDGE.towerZ0, false, 6);
    addBox(g, blueSteel, BRIDGE.x1 - 0.3, BRIDGE.x1, 9.4, 11.6, -470, BRIDGE.towerZ0, false, 6);
    // Far tower (on the Kentucky side)
    addBox(g, stoneMat, -33, -27, 0, 44, -482, -470);
    addBox(g, stoneMat, -13, -7, 0, 44, -482, -470);
    addBox(g, stoneMat, -27, -13, 17, 44, -482, -470);
    addBox(g, stoneMat, -34, -6, 44, 45.4, -483, -469);
    const towerMid = (BRIDGE.towerZ0 + BRIDGE.towerZ1) / 2;
    const cableMat = std({ color: 0x2e5e8e, roughness: 0.5, metalness: 0.6 });
    for (const cx of [-30, -10]) {
      // Back span from the anchorage up to the tower, then the main span.
      const curvePts = [];
      const zA = 40;
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        const z = zA + (towerMid - zA) * t;
        curvePts.push(new THREE.Vector3(cx, 10 + (44 - 10) * t * t, z));
      }
      const zB = -476;
      for (let i = 1; i <= 24; i++) {
        const t = i / 24;
        const z = towerMid + (zB - towerMid) * t;
        const sag = 4 * t * (1 - t);
        curvePts.push(new THREE.Vector3(cx, 44 - (44 - 12) * sag, z));
      }
      const curve = new THREE.CatmullRomCurve3(curvePts);
      const cable = new THREE.Mesh(new THREE.TubeGeometry(curve, 120, 0.28, 6), cableMat);
      cable.castShadow = true;
      g.add(cable);
      // Suspenders down to the deck
      for (let z = towerMid - 8; z > zB + 6; z -= 8) {
        const t = (z - towerMid) / (zB - towerMid);
        const top = 44 - 32 * 4 * t * (1 - t);
        addBox(g, cableMat, cx - 0.05, cx + 0.05, 9.4, top, z - 0.05, z + 0.05, false);
      }
    }

    // --- Steamboat stacks: white funnels with black tops, a red beam across ----
    const stackGeo = new THREE.CylinderGeometry(0.5, 0.58, 1, 14);
    const stackTopGeo = new THREE.CylinderGeometry(0.62, 0.5, 1, 14);
    const blackMat = std({ color: 0x1a1a1a, roughness: 0.6 });
    for (const p of POSTS) {
      if (p.course !== cid || p.look !== 'stack') continue;
      const st = add(g, stackGeo, whiteMat, p.x, (p.h - 1.4) / 2, p.z);
      st.scale.y = p.h - 1.4;
      const top = add(g, stackTopGeo, blackMat, p.x, p.h - 0.7, p.z);
      top.scale.y = 1.4;
    }
    addBox(g, redSteel, STACKS.x - 7, STACKS.x + 7, 13.4, 15.4, STACKS.z - 1.2, STACKS.z + 1.2);
    addBox(g, redSteel, STACKS.x - 1.2, STACKS.x + 1.2, 13.4, 15.4, STACKS.z - 7, STACKS.z + 7);
    const plaque = add(g, new THREE.CylinderGeometry(2.2, 2.4, 0.35, 24), stoneMat, STACKS.x, 0.175, STACKS.z);
    plaque.castShadow = false;

    // --- The caged walkway -----------------------------------------------------------
    const linkTex = makeChainLinkTex();
    const linkMat = std({ map: linkTex, color: 0xd0d6da, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.6 });
    const cageLen = CAGE.x1 - CAGE.x0;
    for (const zf of [CAGE.z0, CAGE.z1]) {
      const geo = new THREE.PlaneGeometry(cageLen, 3.35);
      const uv = geo.attributes.uv;
      for (let k = 0; k < uv.count; k++) uv.setXY(k, (uv.getX(k) * cageLen) / 0.6, (uv.getY(k) * 3.35) / 0.6);
      const m = new THREE.Mesh(geo, linkMat);
      m.position.set((CAGE.x0 + CAGE.x1) / 2, 3.35 / 2, zf);
      m.castShadow = true;
      m.userData.noBatch = true;
      g.add(m);
    }
    {
      const geo = new THREE.PlaneGeometry(cageLen, CAGE.z1 - CAGE.z0);
      geo.rotateX(-Math.PI / 2);
      const uv = geo.attributes.uv;
      for (let k = 0; k < uv.count; k++) uv.setXY(k, (uv.getX(k) * cageLen) / 0.6, (uv.getY(k) * (CAGE.z1 - CAGE.z0)) / 0.6);
      const m = new THREE.Mesh(geo, linkMat);
      m.position.set((CAGE.x0 + CAGE.x1) / 2, CAGE.roof + 0.15, (CAGE.z0 + CAGE.z1) / 2);
      m.castShadow = true;
      m.userData.noBatch = true;
      g.add(m);
    }
    const postGeoC = new THREE.CylinderGeometry(0.05, 0.05, 1, 6);
    for (let x = CAGE.x0; x <= CAGE.x1 + 0.01; x += 3.5) {
      for (const zf of [CAGE.z0, CAGE.z1]) {
        const p = add(g, postGeoC, furn.steel, x, 1.7, zf);
        p.scale.y = 3.4;
      }
      addBox(g, furn.steel, x - 0.04, x + 0.04, CAGE.roof + 0.1, CAGE.roof + 0.2, CAGE.z0, CAGE.z1, false);
    }
    for (const zf of [CAGE.z0, CAGE.z1]) {
      addBox(g, furn.steel, CAGE.x0, CAGE.x1, 3.3, 3.4, zf - 0.04, zf + 0.04, false);
      addBox(g, furn.steel, CAGE.x0, CAGE.x1, 1.6, 1.66, zf - 0.03, zf + 0.03, false);
    }

    // --- Riverwalk railing, lamps, plaza planters, columns, trash cans -----------
    const balGeo = new THREE.CylinderGeometry(0.025, 0.025, 1, 5);
    for (const p of POSTS) {
      if (p.course !== cid) continue;
      if (p.look === 'railing') {
        const b = add(g, balGeo, furn.darkMetal, p.x, p.h / 2, p.z, 0, false, false);
        b.scale.y = p.h;
      } else if (p.look === 'lamp') {
        makeLamp(g, p.x, p.z, p.h, p.h > 6);
      } else if (p.look === 'planter') {
        add(g, new THREE.CylinderGeometry(p.r, p.r * 0.94, p.h, 24), furn.concrete, p.x, p.h / 2, p.z);
        add(g, new THREE.CylinderGeometry(p.r - 0.12, p.r - 0.12, 0.04, 24), furn.soil, p.x, p.h - 0.04, p.z, 0, false);
        plantTreeAt(cid, g, p.x, p.z, 0.85 + rng() * 0.2, p.h);
      } else if (p.look === 'trash') {
        makeTrash(g, p.x, p.z);
      }
    }
    // Top and middle rails along the riverwalk
    for (const [x0, x1] of [[-204, -36], [-6, 150]]) {
      for (let x = x0; x < x1; x += 6) {
        const xb = Math.min(x + 6, x1);
        const za = riverBankZ(x) + 1.2;
        const zb = riverBankZ(xb) + 1.2;
        const len = Math.hypot(xb - x, zb - za);
        const yaw = Math.atan2(xb - x, zb - za);
        for (const [yy, th] of [[1.05, 0.07], [0.5, 0.04]]) {
          const rail = new THREE.Mesh(unitBox, furn.darkMetal);
          rail.scale.set(th, th, len);
          rail.position.set((x + xb) / 2, yy, (za + zb) / 2);
          rail.rotation.y = yaw;
          g.add(rail);
        }
      }
    }

    // --- Parked cars in the garage ------------------------------------------------------
    for (const s of GARAGE_CARS) {
      const tint = Math.abs(Math.round(s.x * 7.3 + s.z * 13.7)) % 8;
      const car = makeCar(tint);
      car.position.set(s.x, 0, s.z);
      // Nose in toward the wall or the next row, never into the driving lane.
      car.rotation.y = s.flip ? Math.PI : 0;
      g.add(car);
    }
    // The deck: bare concrete under the parking level.
    const deckMat = std({ map: tex.concrete, color: 0x9a9890, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    addFlat(g, deckMat, GARAGE.x0, GARAGE.x1, GARAGE.z0, GARAGE.z1, 0.006, 4);
    // Painted bays and the driving lane arrows
    const paintMat = std({ color: 0xf2f0e6, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    for (const rx of [-385.6, -378.2, -368.6, -355.4, -345.8, -338.4]) {
      for (let cz = 0.8; cz <= 124; cz += 2.75) addFlat(g, paintMat, rx - 2.4, rx + 2.4, cz - 0.05, cz + 0.05, 0.015, 4);
    }

    // --- Skyline: downtown towers behind the course, the far bank across the river
    const skylineSpots = [];
    for (let i = 0; i < 46; i++) skylineSpots.push([-900 + rng() * 1800, 250 + rng() * 380]);
    for (let i = 0; i < 12; i++) skylineSpots.push([300 + rng() * 420, -40 + rng() * 260]);
    for (let i = 0; i < 12; i++) skylineSpots.push([-500 - rng() * 420, -40 + rng() * 260]);
    for (const [sx, sz] of skylineSpots) {
      const w = 16 + rng() * 26;
      const d = 16 + rng() * 26;
      const h = 24 + rng() * rng() * 130;
      const m = officeMats[Math.floor(rng() * officeMats.length)];
      const b = add(g, boxGeo(w, h, d, 12, 12), [m, m, roofMat, roofMat, m, m], sx, h / 2, sz, 0, false, false);
      b.userData.noBatch = true;
    }
    for (let i = 0; i < 40; i++) {
      const sx = -900 + rng() * 1800;
      const sz = farZ(sx) - 30 - rng() * 160;
      const w = 14 + rng() * 24;
      const h = 10 + rng() * rng() * 70;
      const m = officeMats[Math.floor(rng() * officeMats.length)];
      const b = add(g, boxGeo(w, h, w, 12, 12), [m, m, roofMat, roofMat, m, m], sx, h / 2, sz, 0, false, false);
      b.userData.noBatch = true;
    }
    registerPosts(cid);
    finishCourse(cid);
  };


  // =========================================================================
  // THE MALL
  // =========================================================================
  let fountainNormal = null;
  const mallAnim = { carousel: null, horses: [], elevatorCab: null, jets: [], escalators: [] };
  courseBuilders.mall = () => {
    const cid = 'mall';
    const g = courseGroups[cid];
    const zone = URBAN_ZONES.find((z) => z.course === cid);

    const tileTex = makeTileTex();
    const tileMat = std({ map: tileTex, roughness: 0.2, metalness: 0.04 });
    addFlat(g, tileMat, zone.minX, zone.maxX, zone.minZ, zone.maxZ, 0, 4.8);
    // Parking lot outside (seen through the doors and skylights at most)
    const lotTex = tex.asphalt.clone();
    lotTex.repeat.set(1, 1);
    lotTex.needsUpdate = true;
    const lotMat = std({ map: lotTex, color: 0x8a8a8a, roughness: 0.95 });
    addFlat(g, lotMat, zone.minX - 300, zone.maxX + 300, zone.minZ - 300, zone.maxZ + 300, -0.03, 8);

    const storeMats = [0, 1, 2, 3].map((v) => {
      const t = makeStorefrontTex(v);
      return nightLit(std({ map: t, emissiveMap: t, emissive: 0xffffff, roughness: 0.55 }), 0.1, 0.14, 0.24);
    });
    const anchorMats = [['HARTWELL & FINCH', '#ffe6a8'], ['BRAMBLE’S', '#ffffff'], ['GRAND DEPT.', '#ffd0a0']].map(([n, c]) => {
      const t = makeAnchorTex(n, c);
      return nightLit(std({ map: t, emissiveMap: t, emissive: 0xffffff, roughness: 0.6 }), 0.08, 0.12, 0.2);
    });
    const entranceMat = nightLit(std({ map: makeEntranceTex(), emissiveMap: makeEntranceTex(), emissive: 0xffffff, roughness: 0.3, metalness: 0.2 }), 0.25, 0.15, 0.05);
    const plainWallMat = std({ map: makePlainWallTex(), roughness: 0.85 });
    const creamMat = std({ color: 0xece4d4, roughness: 0.7 });
    const ceilTex = makeCeilingTex(true);
    const ceilMat = nightLit(std({ map: ceilTex, emissiveMap: ceilTex, emissive: 0xffffff, roughness: 0.9 }), 0.28, 0.32, 0.5);
    const skyTex = makeSkylightTex();
    const skyMat = std({ map: skyTex, emissiveMap: skyTex, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.2, side: THREE.DoubleSide });
    // The glazing shows the sky above it: pale by day, warm at sunset, night
    // blue for a glow round.
    nightLitMats.push({ mat: skyMat, day: 0.62, dusk: 0.35, night: 0.04, tint: [0xffffff, 0xffc49c, 0x1c2a4c] });
    const glassMat = std({ color: 0xbfe6ee, transparent: true, opacity: 0.26, roughness: 0.05, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false });
    const handrailMat = std({ color: 0xc8ccd0, roughness: 0.25, metalness: 0.85 });
    const woodMat = std({ color: 0x8a5a34, roughness: 0.7 });
    const bronzeMat = std({ color: 0x6a5238, roughness: 0.45, metalness: 0.6 });

    const ROOF_LOOKS = new Set(['vault', 'vaultZ', 'dome', 'flatCeiling', 'foodCeiling']);
    const roofs = SOLIDS.filter((s) => s.course === cid && ROOF_LOOKS.has(s.look));
    const roofOver = (s) => {
      let h = 0;
      for (const r of roofs) {
        if (Math.abs(r.x - s.x) < r.hw + s.hw + 1.5 && Math.abs(r.z - s.z) < r.hd + s.hd + 1.5) h = Math.max(h, r.y0);
      }
      return h || 12;
    };

    // --- Walls ---------------------------------------------------------------------
    let wallIdx = 0;
    let anchorIdx = 0;
    for (const s of SOLIDS) {
      if (s.course !== cid) continue;
      if (!['storefront', 'anchorGate', 'plain', 'entrance'].includes(s.look)) continue;
      const H = roofOver(s);
      const longZ = s.hd > s.hw;
      let face;
      let uU = 24;
      let uV = 12;
      if (s.look === 'storefront') face = storeMats[wallIdx++ % storeMats.length];
      else if (s.look === 'anchorGate') face = anchorMats[anchorIdx++ % anchorMats.length];
      else if (s.look === 'entrance') face = entranceMat;
      else {
        face = plainWallMat;
        uU = 4;
        uV = 8;
      }
      const lowTop = s.look === 'plain' ? H : Math.min(12, H);
      const m = longZ ? [face, face, creamMat, creamMat, creamMat, creamMat] : [creamMat, creamMat, creamMat, creamMat, face, face];
      solidBox(g, s, m, uU, uV, 0, lowTop, false);
      if (H > lowTop) solidBox(g, s, creamMat, 4, 4, lowTop, H, false);
    }
    // Headers over the openings where a lower ceiling meets a higher one.
    {
      const { cc, westHall, eastHall, southWing, passage, foodCourt } = MALL;
      addBox(g, creamMat, cc.x0 - 1, cc.x0, westHall.roof, cc.roof, westHall.z0, westHall.z1, false, 4);
      addBox(g, creamMat, cc.x1, cc.x1 + 1, eastHall.roof, cc.roof, eastHall.z0, eastHall.z1, false, 4);
      addBox(g, creamMat, southWing.x0, southWing.x1, southWing.roof, cc.roof, cc.z0 - 1, cc.z0, false, 4);
      addBox(g, creamMat, passage.x0, passage.x1, passage.roof, eastHall.roof, eastHall.z1, eastHall.z1 + 1, false, 4);
      addBox(g, creamMat, passage.x0 - 1, passage.x1 + 1, passage.roof, foodCourt.roof, foodCourt.z0 - 1, foodCourt.z0, false, 4);
    }

    // --- Ceilings and skylights ---------------------------------------------------------
    const skylightUV = (geo, su, sv) => {
      const uv = geo.attributes.uv;
      for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * su, uv.getY(k) * sv);
    };
    for (const r of roofs) {
      const x0 = r.x - r.hw;
      const x1 = r.x + r.hw;
      const z0 = r.z - r.hd;
      const z1 = r.z + r.hd;
      const y = r.y0;
      if (r.look === 'vault') {
        const vz = MALL.eastHall.voidZ;
        addFlat(g, ceilMat, x0, x1, z0, -vz, y, 4.8, true);
        addFlat(g, ceilMat, x0, x1, vz, z1, y, 4.8, true);
        const len = x1 - x0;
        const geo = new THREE.CylinderGeometry(vz, vz, len, 20, 1, true, 0, Math.PI);
        skylightUV(geo, (Math.PI * vz) / 3, len / 3);
        geo.rotateZ(Math.PI / 2);
        const v = add(g, geo, skyMat, r.x, y, r.z, 0, false, false);
        v.scale.y = 0.6;
        for (let x = x0 + 6; x < x1; x += 6) {
          const rib = new THREE.Mesh(new THREE.TorusGeometry(vz, 0.08, 4, 16, Math.PI), handrailMat);
          rib.rotation.y = Math.PI / 2;
          rib.position.set(x, y, r.z);
          rib.scale.y = 0.6;
          g.add(rib);
        }
      } else if (r.look === 'vaultZ') {
        const vx = MALL.southWing.voidX;
        addFlat(g, ceilMat, x0, r.x - vx, z0, z1, y, 4.8, true);
        addFlat(g, ceilMat, r.x + vx, x1, z0, z1, y, 4.8, true);
        const len = z1 - z0;
        const geo = new THREE.CylinderGeometry(vx, vx, len, 20, 1, true, 0, Math.PI);
        skylightUV(geo, (Math.PI * vx) / 3, len / 3);
        geo.rotateZ(Math.PI / 2);
        geo.rotateY(Math.PI / 2);
        const v = add(g, geo, skyMat, r.x, y, r.z, 0, false, false);
        v.scale.y = 0.6;
      } else if (r.look === 'dome') {
        const R = 22;
        const shape = new THREE.Shape();
        shape.moveTo(x0 - r.x, z0 - r.z);
        shape.lineTo(x1 - r.x, z0 - r.z);
        shape.lineTo(x1 - r.x, z1 - r.z);
        shape.lineTo(x0 - r.x, z1 - r.z);
        shape.closePath();
        const hole = new THREE.Path();
        hole.absarc(0, 0, R, 0, Math.PI * 2, true);
        shape.holes.push(hole);
        const geo = new THREE.ShapeGeometry(shape, 48);
        skylightUV(geo, 1 / 4.8, 1 / 4.8);
        geo.rotateX(Math.PI / 2);
        add(g, geo, ceilMat, r.x, y, r.z, 0, false, true);
        const dome = new THREE.SphereGeometry(R, 40, 12, 0, Math.PI * 2, 0, Math.PI / 2);
        skylightUV(dome, (2 * Math.PI * R) / 3, (Math.PI * R) / 6);
        const d = add(g, dome, skyMat, r.x, y, r.z, 0, false, false);
        d.scale.y = 0.42;
        const ring = new THREE.Mesh(new THREE.TorusGeometry(R, 0.35, 6, 64), creamMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.set(r.x, y, r.z);
        g.add(ring);
      } else if (r.look === 'flatCeiling') {
        addFlat(g, ceilMat, x0, x1, z0, z1, y, 4.8, true);
      } else if (r.look === 'foodCeiling') {
        addFlat(g, ceilMat, x0, x1, z0, z1, y, 4.8, true);
        for (let sx = x0 + 14; sx < x1 - 8; sx += 26) {
          for (const sz of [56, 84]) {
            const p = addFlat(g, skyMat, sx - 5, sx + 5, sz - 5, sz + 5, y - 0.02, 3, true);
            p.castShadow = false;
          }
        }
      }
    }

    // --- Upper level: balconies, skybridges, glass railings -------------------------------
    const fasciaMat = std({ color: 0xf2ece0, roughness: 0.6 });
    const soffitMat = ceilMat;
    function glassRail(ax, az, bx, bz, y) {
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 0.3) return;
      const yaw = Math.atan2(bx - ax, bz - az);
      const panel = new THREE.Mesh(unitBox, glassMat);
      panel.scale.set(0.04, 1.0, len);
      panel.position.set((ax + bx) / 2, y + 0.5, (az + bz) / 2);
      panel.rotation.y = yaw;
      panel.userData.noBatch = true;
      g.add(panel);
      const rail = new THREE.Mesh(unitBox, handrailMat);
      rail.scale.set(0.08, 0.06, len);
      rail.position.set((ax + bx) / 2, y + 1.04, (az + bz) / 2);
      rail.rotation.y = yaw;
      g.add(rail);
    }
    // Railing gaps where skybridges and escalators meet a balcony edge.
    const gapsX = [];
    for (const bx of SKYBRIDGES_X) gapsX.push([bx, bx + 6]);
    const escGaps = ESCALATORS.map((e) => [e.x0 - 0.2, e.x1 + 0.2]);
    function railAlongX(x0, x1, z, y, gaps) {
      let cur = x0;
      const sorted = gaps.filter(([a, b]) => b > x0 && a < x1).sort((p, q) => p[0] - q[0]);
      for (const [a, b] of sorted) {
        glassRail(cur, z, Math.max(cur, a), z, y);
        cur = Math.max(cur, b);
      }
      glassRail(cur, z, x1, z, y);
    }
    for (const s of SOLIDS) {
      if (s.course !== cid || (s.look !== 'balcony' && s.look !== 'skybridge')) continue;
      solidBox(g, s, [fasciaMat, fasciaMat, tileMat, soffitMat, fasciaMat, fasciaMat], 4.8);
      const x0 = s.x - s.hw;
      const x1 = s.x + s.hw;
      const z0 = s.z - s.hd;
      const z1 = s.z + s.hd;
      if (s.look === 'balcony') {
        if (s.edge === 'z-') railAlongX(x0, x1, z0 + 0.1, s.y1, x1 - x0 > 60 ? gapsX : []);
        else if (s.edge === 'z+') railAlongX(x0, x1, z1 - 0.1, s.y1, x1 - x0 > 60 ? gapsX : []);
        else if (s.edge === 'x+') glassRail(x1 - 0.1, z0, x1 - 0.1, z1, s.y1);
        else if (s.edge === 'x-') glassRail(x0 + 0.1, z0, x0 + 0.1, z1, s.y1);
      } else if (s.hd > s.hw) {
        glassRail(x0 + 0.1, z0, x0 + 0.1, z1, s.y1);
        glassRail(x1 - 0.1, z0, x1 - 0.1, z1, s.y1);
      } else {
        railAlongX(x0, x1, z0 + 0.1, s.y1, escGaps);
        glassRail(x0, z1 - 0.1, x1, z1 - 0.1, s.y1);
      }
    }

    // --- Escalators -------------------------------------------------------------------------------
    const ESC_STEP = 0.4;
    mallAnim.escalators = [];
    const escSideMat = std({ color: 0xb8bec4, roughness: 0.3, metalness: 0.8 });
    const topY = MALL.balconyY1;
    for (const e of ESCALATORS) {
      const run = e.z1 - e.z0;
      const L = Math.hypot(run, topY);
      const pitch = -Math.atan2(topY, run);
      const w = e.x1 - e.x0;
      const cx = (e.x0 + e.x1) / 2;
      const grp = new THREE.Group();
      grp.position.set(cx, topY / 2, (e.z0 + e.z1) / 2);
      grp.rotation.x = pitch;
      const body = new THREE.Mesh(unitBox, escSideMat);
      body.scale.set(w + 0.3, 0.9, L);
      body.position.y = -0.5;
      body.castShadow = true;
      grp.add(body);
      // The steps move: up toward the balcony (the group's +z end) or down.
      const tread = makeTreadTex();
      tread.repeat.set(1, L / ESC_STEP);
      const steps = new THREE.Mesh(unitBox, std({ map: tread, roughness: 0.5, metalness: 0.6 }));
      steps.scale.set(w - 0.1, 0.06, L);
      steps.position.y = -0.02;
      steps.userData.noBatch = true;
      grp.add(steps);
      mallAnim.escalators.push({ tex: tread, dir: e.up ? 1 : -1 });
      for (const sx of [-w / 2 - 0.05, w / 2 + 0.05]) {
        const gl = new THREE.Mesh(unitBox, glassMat);
        gl.scale.set(0.04, 0.95, L);
        gl.position.set(sx, 0.5, 0);
        gl.userData.noBatch = true;
        grp.add(gl);
        const hr = new THREE.Mesh(unitBox, furn.darkMetal);
        hr.scale.set(0.1, 0.08, L);
        hr.position.set(sx, 1.0, 0);
        grp.add(hr);
      }
      g.add(grp);
      addBox(g, escSideMat, e.x0 - 0.15, e.x1 + 0.15, 0, 0.12, e.z0 - 1.6, e.z0, false);
    }

    // --- Columns ---------------------------------------------------------------------------------
    const colGeo = new THREE.CylinderGeometry(1, 1, 1, 16);
    const redMat = std({ color: 0xb02a22, roughness: 0.5 });
    for (const p of POSTS) {
      if (p.course !== cid) continue;
      if (p.look === 'mallColumn') {
        const c = add(g, colGeo, creamMat, p.x, p.h / 2, p.z);
        c.scale.set(p.r, p.h, p.r);
        addBox(g, fasciaMat, p.x - p.r - 0.12, p.x + p.r + 0.12, p.h - 0.4, p.h, p.z - p.r - 0.12, p.z + p.r + 0.12);
        addBox(g, fasciaMat, p.x - p.r - 0.08, p.x + p.r + 0.08, 0, 0.3, p.z - p.r - 0.08, p.z + p.r + 0.08);
      } else if (p.look === 'redColumn') {
        const c = add(g, colGeo, redMat, p.x, p.h / 2, p.z);
        c.scale.set(p.r, p.h, p.r);
      } else if (p.look === 'trash') {
        makeTrash(g, p.x, p.z, bronzeMat);
      } else if (p.look === 'kiddieRide') {
        const hue = (p.x * 13) % 360;
        const rideMat = std({ color: new THREE.Color().setHSL(hue / 360, 0.7, 0.5), roughness: 0.4, metalness: 0.2 });
        // Sizes match the ride's solids in course.js (RIDE).
        addBox(g, furn.darkMetal, p.x - 0.75, p.x + 0.75, 0, 0.25, p.z - 0.75, p.z + 0.75);
        add(g, new THREE.SphereGeometry(0.55, 14, 10), rideMat, p.x, 0.75, p.z).scale.set(1.2, 0.7, 0.7);
        addBox(g, rideMat, p.x - 0.2, p.x + 0.2, 0.9, 1.5, p.z - 0.2, p.z + 0.2);
        add(g, new THREE.SphereGeometry(0.24, 10, 8), std({ color: 0xffe080, emissive: 0x664400, roughness: 0.4 }), p.x, 1.55, p.z);
      } else if (p.look === 'table') {
        add(g, new THREE.CylinderGeometry(p.r, p.r, 0.05, 18), furn.wood, p.x, p.h - 0.03, p.z);
        add(g, new THREE.CylinderGeometry(0.06, 0.2, p.h - 0.05, 8), furn.darkMetal, p.x, (p.h - 0.05) / 2, p.z);
      } else if (p.look === 'stool') {
        add(g, new THREE.CylinderGeometry(p.r, p.r - 0.02, p.h, 10), redMat, p.x, p.h / 2, p.z);
      }
    }

    // --- Center court: elevator, fountain, lounge -------------------------------------------
    {
      const el = CC_FEATURES.elevator;
      const glassTube = new THREE.Mesh(new THREE.CylinderGeometry(el.r, el.r, MALL.cc.roof, 24, 1, true), glassMat);
      glassTube.position.set(el.x, MALL.cc.roof / 2, el.z);
      glassTube.userData.noBatch = true;
      g.add(glassTube);
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        addBox(g, handrailMat, el.x + Math.cos(a) * el.r - 0.07, el.x + Math.cos(a) * el.r + 0.07, 0, MALL.cc.roof, el.z + Math.sin(a) * el.r - 0.07, el.z + Math.sin(a) * el.r + 0.07);
      }
      for (const yy of [0.2, MALL.balconyY1, MALL.cc.roof - 0.4]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(el.r, 0.12, 6, 32), handrailMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.set(el.x, yy, el.z);
        g.add(ring);
      }
      const cab = new THREE.Group();
      cab.userData.noBatch = true;
      const cabBody = new THREE.Mesh(new THREE.CylinderGeometry(el.r - 0.3, el.r - 0.3, 2.6, 20), nightLit(std({ color: 0xfff4dc, emissive: 0xfff0d0, roughness: 0.4 }), 0.35, 0.45, 0.7));
      cabBody.position.y = 1.3;
      cab.add(cabBody);
      const cabFloor = new THREE.Mesh(new THREE.CylinderGeometry(el.r - 0.2, el.r - 0.2, 0.25, 20), handrailMat);
      cab.add(cabFloor);
      cab.position.set(el.x, 0.2, el.z);
      g.add(cab);
      mallAnim.elevatorCab = cab;
    }
    {
      const f = FOUNTAIN;
      const stone = std({ map: tex.concrete, color: 0xc9b89a, roughness: 0.6 });
      const outer = new THREE.Mesh(new THREE.CylinderGeometry(f.rx + 0.65, f.rx + 0.65, 0.55, 48, 1, true), stone);
      outer.position.set(f.x, 0.275, f.z);
      g.add(outer);
      const inner = new THREE.Mesh(new THREE.CylinderGeometry(f.rx + 0.05, f.rx + 0.05, 0.55, 48, 1, true), std({ color: 0x5a8a96, roughness: 0.4, side: THREE.BackSide }));
      inner.position.set(f.x, 0.275, f.z);
      g.add(inner);
      const top = new THREE.Mesh(new THREE.RingGeometry(f.rx + 0.05, f.rx + 0.65, 48), stone);
      top.rotation.x = -Math.PI / 2;
      top.position.set(f.x, 0.555, f.z);
      g.add(top);
      fountainNormal = tex.waterNormal.clone();
      fountainNormal.repeat.set(2, 2);
      fountainNormal.needsUpdate = true;
      const water = new THREE.Mesh(new THREE.CircleGeometry(f.rx + 0.05, 40), std({ color: 0x3f8a96, roughness: 0.05, metalness: 0.3, normalMap: fountainNormal, normalScale: new THREE.Vector2(0.6, 0.6) }));
      water.rotation.x = -Math.PI / 2;
      water.position.set(f.x, 0.3, f.z);
      water.userData.noBatch = true;
      g.add(water);
      add(g, new THREE.CylinderGeometry(0.5, 0.7, 1.3, 16), stone, f.x, 0.65, f.z);
      add(g, new THREE.CylinderGeometry(1.4, 0.4, 0.4, 24), stone, f.x, 1.45, f.z);
      add(g, new THREE.CylinderGeometry(0.16, 0.22, 0.6, 10), stone, f.x, 1.9, f.z);
      const jetMat = std({ color: 0xeaf8ff, transparent: true, opacity: 0.55, roughness: 0.1, emissive: 0x99c8dd, emissiveIntensity: 0.25, depthWrite: false });
      const jetGeo = new THREE.ConeGeometry(0.1, 1, 8, 1, true);
      jetGeo.translate(0, 0.5, 0);
      const center = new THREE.Mesh(jetGeo, jetMat);
      center.position.set(f.x, 2.15, f.z);
      center.scale.set(1, 1.6, 1);
      center.userData.noBatch = true;
      g.add(center);
      mallAnim.jets.push({ mesh: center, base: 1.6, phase: 0 });
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const jet = new THREE.Mesh(jetGeo, jetMat);
        jet.position.set(f.x + Math.cos(a) * 3.2, 0.3, f.z + Math.sin(a) * 3.2);
        jet.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5);
        jet.userData.noBatch = true;
        g.add(jet);
        mallAnim.jets.push({ mesh: jet, base: 0.9, phase: k * 0.8 });
      }
    }
    {
      const L = CC_FEATURES.lounge;
      const carpet = new THREE.Mesh(new THREE.CircleGeometry(L.r - 0.2, 40), std({ color: 0x7a2e32, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
      carpet.rotation.x = -Math.PI / 2;
      carpet.position.set(L.x, 0.01, L.z);
      carpet.receiveShadow = true;
      g.add(carpet);
      const n = 40;
      for (let i = 0; i < n; i++) {
        const a = ((i + 0.5) / n) * Math.PI * 2;
        if (a >= 3.6 && a <= 4.6) continue;
        const seg = new THREE.Mesh(unitBox, woodMat);
        const segLen = (2 * Math.PI * L.r) / n + 0.05;
        seg.scale.set(0.35, 0.85, segLen);
        seg.position.set(L.x + Math.cos(a) * L.r, 0.425, L.z + Math.sin(a) * L.r);
        seg.rotation.y = -a;
        seg.castShadow = true;
        g.add(seg);
      }
    }

    // --- Kiosks, planters with palms, benches -------------------------------------------------
    const kioskNames = ['CASE CRAZE', 'PRETZEL TWIST', 'LUXE NAILS', 'TOY CORNER', 'SHADES'];
    const kioskBody = std({ color: 0xf4f0ea, roughness: 0.5 });
    let kIdx = 0;
    const palmTrunk = std({ map: tex.bark, color: 0xa08a6a, roughness: 0.9 });
    const frondMat = std({ map: tex.leaf, color: 0x4e8a3a, roughness: 0.7, side: THREE.DoubleSide });
    applyWindShader(frondMat, 0.03);
    const planterMat = std({ map: tex.concrete, color: 0xb9a688, roughness: 0.75 });
    for (const s of SOLIDS) {
      if (s.course !== cid) continue;
      if (s.look === 'kiosk') {
        const x0 = s.x - s.hw;
        const x1 = s.x + s.hw;
        const z0 = s.z - s.hd;
        const z1 = s.z + s.hd;
        addBox(g, woodMat, x0, x1, 0, 1.05, z0, z1);
        addBox(g, kioskBody, x0 + 0.1, x1 - 0.1, 1.0, 1.1, z0 + 0.1, z1 - 0.1);
        const disp = addBox(g, glassMat, x0 + 0.2, x1 - 0.2, 1.1, 2.15, z0 + 0.2, z1 - 0.2, false);
        disp.userData.noBatch = true;
        const label = makeLabelTex(kioskNames[kIdx++ % kioskNames.length], '#1f2a36', '#ffd27a', 512, 64);
        const signMat = nightLit(std({ map: label, emissiveMap: label, emissive: 0xffffff, roughness: 0.5 }), 0.3, 0.4, 0.7);
        solidBox(g, s, [kioskBody, kioskBody, kioskBody, kioskBody, signMat, signMat], s.hw * 2, 0.45, 2.15, 2.6);
        for (const [px, pz] of [[x0 + 0.15, z0 + 0.15], [x1 - 0.15, z0 + 0.15], [x0 + 0.15, z1 - 0.15], [x1 - 0.15, z1 - 0.15]]) {
          addBox(g, handrailMat, px - 0.04, px + 0.04, 1.1, 2.15, pz - 0.04, pz + 0.04, false);
        }
      } else if (s.look === 'planter') {
        solidBox(g, s, planterMat, 2);
        addBox(g, furn.soil, s.x - s.hw + 0.15, s.x + s.hw - 0.15, s.y1 - 0.06, s.y1 - 0.02, s.z - s.hd + 0.15, s.z + s.hd - 0.15, false);
        const palm = makePalm(rng, 1, palmTrunk, frondMat, s.y1);
        palm.position.set(s.x, 0, s.z);
        g.add(palm);
        pushCollider(cid, { x: s.x, z: s.z, r: palm.userData.trunkR, h: palm.userData.trunkH, canopyR: palm.userData.crownR });
      } else if (s.look === 'bench') {
        addBox(g, woodMat, s.x - s.hw, s.x + s.hw, s.y1 - 0.08, s.y1, s.z - s.hd, s.z + s.hd);
        for (const lx of [s.x - s.hw + 0.25, s.x + s.hw - 0.25]) {
          addBox(g, furn.darkMetal, lx - 0.05, lx + 0.05, 0, s.y1 - 0.08, s.z - s.hd + 0.05, s.z + s.hd - 0.05);
        }
      } else if (s.look === 'foodStall') {
        const st = makeStallTex(s.stall || 0);
        const front = nightLit(std({ map: st, emissiveMap: st, emissive: 0xffffff, roughness: 0.5 }), 0.18, 0.25, 0.45);
        // The counter faces the food court (toward -z).
        solidBox(g, s, [creamMat, creamMat, creamMat, creamMat, creamMat, front], s.hw * 2, s.y1 - s.y0);
      }
    }

    // --- Food court carousel ---------------------------------------------------------------------
    {
      const C = CAROUSEL;
      const grp = new THREE.Group();
      grp.userData.noBatch = true;
      grp.position.set(C.x, 0, C.z);
      const stripe = rectTex(256, 64, (ctx, W, H) => {
        for (let i = 0; i < 16; i++) {
          ctx.fillStyle = i % 2 ? '#f6efe0' : '#c8302a';
          ctx.fillRect((i * W) / 16, 0, W / 16 + 1, H);
        }
        ctx.fillStyle = '#e8b82a';
        ctx.fillRect(0, H - 8, W, 8);
      });
      stripe.repeat.set(2, 1);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(C.r, C.r, 0.45, 40), std({ map: stripe, roughness: 0.6 }));
      base.position.y = 0.225;
      base.castShadow = true;
      base.receiveShadow = true;
      grp.add(base);
      // The roof's sizes are CAROUSEL.roofR, roofY0, roofRim and roofTop, which the disc meets.
      const canopy = new THREE.Mesh(new THREE.ConeGeometry(C.roofR, C.roofTop - C.roofRim, 40, 1, true), std({ map: stripe, roughness: 0.6, side: THREE.DoubleSide }));
      canopy.position.y = (C.roofTop + C.roofRim) / 2;
      canopy.castShadow = true;
      grp.add(canopy);
      const valance = new THREE.Mesh(new THREE.CylinderGeometry(C.roofR, C.roofR, C.roofRim + 0.05 - C.roofY0, 40, 1, true), std({ map: stripe, roughness: 0.6, side: THREE.DoubleSide }));
      valance.position.y = (C.roofY0 + C.roofRim + 0.05) / 2;
      grp.add(valance);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, C.h, 16), std({ color: 0xe8c060, roughness: 0.3, metalness: 0.7 }));
      pole.position.y = C.h / 2;
      grp.add(pole);
      const spin = new THREE.Group();
      const horseMats = [0xf4efe6, 0x2a2420, 0xb07040, 0xe0d0b0].map((c) => std({ color: c, roughness: 0.5 }));
      const brass = std({ color: 0xe0b850, roughness: 0.25, metalness: 0.85 });
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        const rr = C.horseRings[k % 2];
        const hx = Math.cos(a) * rr;
        const hz = Math.sin(a) * rr;
        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, C.h - 1.6, 6), brass);
        rod.position.set(hx, 0.45 + (C.h - 1.6) / 2, hz);
        spin.add(rod);
        const horse = new THREE.Group();
        const hm = horseMats[k % horseMats.length];
        const body = new THREE.Mesh(unitBox, hm);
        body.scale.set(0.38, 0.42, 1.1);
        horse.add(body);
        const neck = new THREE.Mesh(unitBox, hm);
        neck.scale.set(0.24, 0.6, 0.26);
        neck.position.set(0, 0.36, 0.48);
        neck.rotation.x = -0.4;
        horse.add(neck);
        const head = new THREE.Mesh(unitBox, hm);
        head.scale.set(0.22, 0.24, 0.48);
        head.position.set(0, 0.62, 0.68);
        horse.add(head);
        for (const lz of [-0.4, 0.4]) {
          const leg = new THREE.Mesh(unitBox, hm);
          leg.scale.set(0.1, 0.5, 0.1);
          leg.position.set(0, -0.42, lz);
          horse.add(leg);
        }
        horse.position.set(hx, 1.5 + (k % 3) * 0.25, hz);
        horse.rotation.y = -a;
        horse.userData.bob = k * 0.9;
        spin.add(horse);
        mallAnim.horses.push(horse);
      }
      grp.add(spin);
      g.add(grp);
      mallAnim.carousel = spin;
    }

    registerPosts(cid);
    finishCourse(cid);
  };

  // =========================================================================
  // STARLIGHT LAKE PARK
  // =========================================================================
  const parkAnim = { wheel: null, cars: [], lagoon: null };
  courseBuilders.park = () => {
    const cid = 'park';
    const g = courseGroups[cid];
    const zone = URBAN_ZONES.find((z) => z.course === cid);
    const prng = mulberry32(0x57a71);

    // --- Ground: cracked asphalt inside, rough field and woods all round ----
    const lotTex = tex.asphalt.clone();
    lotTex.repeat.set(1, 1);
    lotTex.needsUpdate = true;
    addFlat(g, std({ map: lotTex, color: 0xc4b8a4, roughness: 0.97 }), zone.minX, zone.maxX, zone.minZ, zone.maxZ, 0, 6);
    const fieldTex = tex.grass.clone();
    fieldTex.repeat.set(1, 1);
    fieldTex.needsUpdate = true;
    addFlat(g, std({ map: fieldTex, color: 0xa09a64, roughness: 1 }), zone.minX - 520, zone.maxX + 520, zone.minZ - 520, zone.maxZ + 520, -0.03, 8);
    // Weeds through the cracks, and stains where the rain pools.
    const weedMat = std({ map: fieldTex, color: 0x7d8a4a, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    const stainMat = std({ color: 0x4a463e, roughness: 1, transparent: true, opacity: 0.35, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    for (let i = 0; i < 140; i++) {
      const x = zone.minX + prng() * (zone.maxX - zone.minX);
      const z = zone.minZ + prng() * (zone.maxZ - zone.minZ);
      if (COURSE.isInWater(x, z)) continue;
      const long = prng() < 0.5;
      const w = long ? 0.4 + prng() * 0.8 : 2 + prng() * 5;
      const d = long ? 3 + prng() * 9 : 2 + prng() * 5;
      addFlat(g, prng() < 0.65 ? weedMat : stainMat, x - w / 2, x + w / 2, z - d / 2, z + d / 2, 0.006, 3);
    }

    // --- Meadow gone to seed, and trees grown up through the park -------------
    const meadowTex = tex.grass.clone();
    meadowTex.repeat.set(1, 1);
    meadowTex.needsUpdate = true;
    const meadowMat = std({ map: meadowTex, color: 0xa6ac70, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const treeOk = (x, z, pad) => !nearHoleLine(cid, x, z, pad) && !solidAt(x, z, 3) && !postAt(x, z, 2.5) && !COURSE.isInWater(x, z) && COURSE.inPark(x, z);
    for (const l of LAWNS) {
      if (l.course !== cid) continue;
      addFlat(g, meadowMat, l.x0, l.x1, l.z0, l.z1, 0.012, 6);
      for (let x = l.x0 + 5; x < l.x1 - 3; x += 9) {
        for (let z = l.z0 + 5; z < l.z1 - 3; z += 9) {
          const tx = x + (prng() - 0.5) * 6;
          const tz = z + (prng() - 0.5) * 6;
          if (prng() < 0.4 || !treeOk(tx, tz, 7)) continue;
          plantTreeAt(cid, g, tx, tz, 0.8 + prng() * 0.45);
        }
      }
    }
    // Saplings in the asphalt, here and there.
    for (let i = 0; i < 40; i++) {
      const x = zone.minX + 6 + prng() * (zone.maxX - zone.minX - 12);
      const z = zone.minZ + 6 + prng() * (zone.maxZ - zone.minZ - 12);
      if (treeOk(x, z, 9)) plantTreeAt(cid, g, x, z, 0.55 + prng() * 0.3);
    }
    // Scrub: low bushes along the fences and the booths.
    const bushGeo = new THREE.IcosahedronGeometry(1, 0);
    const bushMats = [mats.leafA, mats.leafB, mats.leafC];
    for (let i = 0; i < 260; i++) {
      const x = zone.minX + prng() * (zone.maxX - zone.minX);
      const z = zone.minZ + prng() * (zone.maxZ - zone.minZ);
      if (!treeOk(x, z, 3)) continue;
      const s = 0.4 + prng() * 0.7;
      const b = add(g, bushGeo, bushMats[i % 3], x, s * 0.45, z, prng() * 6, true, true);
      b.scale.set(s * (1 + prng() * 0.6), s * 0.8, s * (1 + prng() * 0.6));
    }
    // The woods beyond the fences.
    for (let i = 0; i < 170; i++) {
      const side = i % 4;
      const t = prng();
      const out = 6 + prng() * 70;
      const x = side === 0 ? zone.minX - out : side === 1 ? zone.maxX + out : zone.minX - 60 + t * (zone.maxX - zone.minX + 120);
      const z = side === 2 ? zone.maxZ + out : side === 3 ? zone.minZ - out - 20 : zone.minZ - 40 + t * (zone.maxZ - zone.minZ + 80);
      if (side === 3 && Math.abs(x - PARK.gate.x) < 40) continue; // the old parking lot in front of the gate
      const tree = prng() < 0.5 ? makeTree(prng, 1 + prng() * 0.5, false, mats) : makeLollyTree(prng, 1 + prng() * 0.5, mats);
      tree.position.set(x, 0, z);
      g.add(tree);
    }
    // Starlight Lake itself, past the woods to the north.
    {
      const geo = new THREE.CircleGeometry(1, 64);
      geo.rotateX(-Math.PI / 2);
      const lake = new THREE.Mesh(geo, std({ color: 0x4a5a6a, roughness: 0.1, metalness: 0.4 }));
      lake.scale.set(420, 1, 150);
      lake.position.set(1690, -0.01, 420);
      lake.userData.noBatch = true;
      g.add(lake);
    }

    // --- The flume lagoon and its island ----------------------------------------------
    {
      const L = LAGOON;
      const n = tex.waterNormal.clone();
      n.repeat.set(10, 8);
      n.needsUpdate = true;
      parkAnim.lagoon = n;
      const water = new THREE.Mesh(new THREE.CircleGeometry(1, 96).rotateX(-Math.PI / 2), std({
        color: 0x3c4a32, roughness: 0.12, metalness: 0.3, normalMap: n, normalScale: new THREE.Vector2(0.3, 0.3),
        polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
      }));
      water.scale.set(L.rx, 1, L.rz);
      water.position.set(L.x, 0.03, L.z);
      water.receiveShadow = true;
      water.userData.noBatch = true;
      g.add(water);
      const mud = std({ color: 0x5a4a36, roughness: 1, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
      const islandMat = std({ map: meadowTex, color: 0xa6ac70, roughness: 1, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
      const bank = new THREE.Mesh(new THREE.RingGeometry(0.985, 1.05, 96).rotateX(-Math.PI / 2), mud);
      bank.scale.set(L.rx, 1, L.rz);
      bank.position.set(L.x, 0.02, L.z);
      bank.userData.noBatch = true;
      g.add(bank);
      for (const isl of L.islands) {
        const top = new THREE.Mesh(new THREE.CircleGeometry(isl.r, 40).rotateX(-Math.PI / 2), islandMat);
        top.position.set(isl.x, 0.045, isl.z);
        top.receiveShadow = true;
        g.add(top);
        const rim = new THREE.Mesh(new THREE.CylinderGeometry(isl.r, isl.r + 0.5, 0.2, 40, 1, true), mud);
        rim.position.set(isl.x, 0.0, isl.z);
        g.add(rim);
      }
      // Reeds and cattails round the water's edge.
      const reedGeo = new THREE.ConeGeometry(0.05, 1, 4);
      const reedMat = std({ color: 0x6a7a3a, roughness: 1 });
      for (let i = 0; i < 220; i++) {
        const a = prng() * Math.PI * 2;
        const k = 0.94 + prng() * 0.12;
        const x = L.x + Math.cos(a) * L.rx * k;
        const z = L.z + Math.sin(a) * L.rz * k;
        if (nearHoleLine(cid, x, z, -2)) continue;
        const h = 0.8 + prng() * 1.2;
        const r = add(g, reedGeo, reedMat, x, h / 2, z, 0, false, false);
        r.scale.y = h;
        r.rotation.z = (prng() - 0.5) * 0.3;
      }
    }

    // --- Materials ---------------------------------------------------------------------
    const plankTex = (base, paint) => rectTex(128, 128, (ctx, W, H) => {
      ctx.fillStyle = base;
      ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 8; i++) {
        ctx.fillStyle = `rgba(20, 12, 6, ${0.1 + ((i * 37) % 5) * 0.03})`;
        ctx.fillRect((i * W) / 8, 0, 2, H);
      }
      if (paint) {
        // Paint peeling back to the grey wood.
        for (let i = 0; i < 26; i++) {
          ctx.fillStyle = paint;
          ctx.globalAlpha = 0.55 + ((i * 13) % 7) * 0.05;
          ctx.fillRect((i * 53) % 128, (i * 31) % 128, 10 + ((i * 7) % 30), 6 + ((i * 11) % 20));
        }
        ctx.globalAlpha = 1;
      }
      noiseRect(ctx, W, H, 26);
    });
    const greyWood = std({ map: plankTex('#8a8070', null), roughness: 0.95 });
    const whiteWood = std({ map: plankTex('#b4aa98', '#e4ddcc'), roughness: 0.9 });
    const redWood = std({ map: plankTex('#7a6656', '#a8463a'), roughness: 0.9 });
    const rust = std({ color: 0x7a4a2e, roughness: 0.85, metalness: 0.4 });
    const ironMat = std({ color: 0x2e2a28, roughness: 0.6, metalness: 0.6 });
    const brickMat = std({ map: tex.concrete, color: 0x8e5240, roughness: 0.95 });
    const stoneMat = std({ map: tex.concrete, color: 0xa49c8c, roughness: 0.95 });
    const roofTin = std({ color: 0x6a5a4a, roughness: 0.8, metalness: 0.35 });
    const deckStringer = std({ map: plankTex('#a49a88', '#d8d0c0'), roughness: 0.9 });
    const coasterPaint = std({ color: 0xd0c8b8, roughness: 0.9 });
    const linkMat = std({ map: makeChainLinkTex(), color: 0xb0aaa0, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.6, metalness: 0.5 });
    const label = (text, bg, fg, w, h) => std({ map: makeLabelTex(text, bg, fg, w, h), roughness: 0.8 });
    // A face drawn once across one side of a box mesh (its local x, y, z):
    // `side` is 'px', 'nx' or 'nz'.
    function faceDecal(mesh, mat, side, w, h, y = 0) {
      const d = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      const p = mesh.geometry.parameters;
      if (side === 'px') { d.position.set(p.width / 2 + 0.02, y, 0); d.rotation.y = Math.PI / 2; }
      else if (side === 'nx') { d.position.set(-p.width / 2 - 0.02, y, 0); d.rotation.y = -Math.PI / 2; }
      else { d.position.set(0, y, -p.depth / 2 - 0.02); d.rotation.y = Math.PI; }
      // Into world space beside the mesh (batching does not look inside meshes).
      const yaw = mesh.rotation.y;
      const c = Math.cos(yaw);
      const sn = Math.sin(yaw);
      const { x: lx, y: ly, z: lz } = d.position;
      d.position.set(mesh.position.x + lx * c + lz * sn, mesh.position.y + ly, mesh.position.z - lx * sn + lz * c);
      d.rotation.y += yaw;
      d.receiveShadow = true;
      g.add(d);
      return d;
    }

    // A run of chain-link from (ax, az) to (bx, bz) on rusty posts.
    function fenceRun(ax, az, bx, bz, h) {
      const len = Math.hypot(bx - ax, bz - az);
      const yaw = -Math.atan2(bz - az, bx - ax);
      const geo = new THREE.PlaneGeometry(len, h);
      const uv = geo.attributes.uv;
      for (let k = 0; k < uv.count; k++) uv.setXY(k, (uv.getX(k) * len) / 0.6, (uv.getY(k) * h) / 0.6);
      const m = new THREE.Mesh(geo, linkMat);
      m.position.set((ax + bx) / 2, h / 2, (az + bz) / 2);
      m.rotation.y = yaw;
      m.castShadow = true;
      m.userData.noBatch = true;
      g.add(m);
      const n = Math.max(1, Math.round(len / 3));
      for (let i = 0; i <= n; i++) {
        const p = add(g, unitBox, rust, ax + ((bx - ax) * i) / n, (h + 0.1) / 2, az + ((bz - az) * i) / n, 0, true, false);
        p.scale.set(0.07, h + 0.1, 0.07);
      }
      const rail = add(g, unitBox, rust, (ax + bx) / 2, h, (az + bz) / 2, yaw, false, false);
      rail.scale.set(len, 0.05, 0.05);
    }
    // The back and side fences stand on the boundary, so they are only drawn.
    const FH = PARK.fenceH;
    fenceRun(zone.minX, PARK.gate.z, zone.minX, zone.maxZ, FH);
    fenceRun(zone.maxX, PARK.gate.z, zone.maxX, zone.maxZ, FH);
    fenceRun(zone.minX, zone.maxZ, zone.maxX - 140, zone.maxZ, FH);
    fenceRun(zone.maxX - 128, zone.maxZ, zone.maxX, zone.maxZ, FH);

    // --- Booths, the gate, the coaster, the flume ------------------------------------
    const BOOTH_NAMES = [
      'RING TOSS', 'DUCK POND', 'BALLOON DARTS', 'MILK BOTTLES', 'SKEE ROLL', 'HI STRIKER', 'WATER RACE', 'GUESS YOUR WEIGHT',
      'COIN PITCH', 'SHOOTING GALLERY', 'HOOP SHOT', 'FROG BOG', 'TEDDY GRAB', 'CORK GUN', 'FISH BOWL', 'BOTTLE RING',
    ];
    const boothFront = (k) => {
      const t = rectTex(256, 256, (ctx, W, Hh) => {
        const hues = ['#b0402e', '#2e6a8a', '#c89a2a', '#4a7a3a'];
        // Faded awning stripes along the top
        for (let i = 0; i < 10; i++) {
          ctx.fillStyle = i % 2 ? '#d8cfb8' : hues[k % 4];
          ctx.fillRect((i * W) / 10, 0, W / 10 + 1, Hh * 0.16);
        }
        ctx.fillStyle = '#1e1a16';
        ctx.fillRect(0, Hh * 0.16, W, Hh * 0.18);
        ctx.fillStyle = '#e8d6a0';
        ctx.font = `bold ${Math.round(Hh * 0.11)}px "Big Shoulders Display", "Arial Black", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(BOOTH_NAMES[k % BOOTH_NAMES.length], W / 2, Hh * 0.255, W * 0.92);
        // The dark stall, a shelf of sun-bleached prizes, the counter
        ctx.fillStyle = '#16130f';
        ctx.fillRect(W * 0.06, Hh * 0.36, W * 0.88, Hh * 0.38);
        for (let i = 0; i < 9; i++) {
          ctx.fillStyle = ['#a07a8a', '#8a9aa8', '#b0a070', '#7a9a7a'][(i + k) % 4];
          ctx.beginPath();
          ctx.arc(W * (0.13 + i * 0.093), Hh * 0.5, W * 0.03, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#5a4a3a';
        ctx.fillRect(W * 0.06, Hh * 0.56, W * 0.88, Hh * 0.03);
        ctx.fillStyle = '#7a6656';
        ctx.fillRect(0, Hh * 0.74, W, Hh * 0.26);
        ctx.fillStyle = hues[(k + 2) % 4];
        ctx.globalAlpha = 0.45;
        ctx.fillRect(0, Hh * 0.8, W, Hh * 0.08);
        ctx.globalAlpha = 1;
        noiseRect(ctx, W, Hh, 34);
      });
      return std({ map: t, roughness: 0.9 });
    };

    for (const s of SOLIDS) {
      if (s.course !== cid) continue;
      switch (s.look) {
        case 'parkFence':
          fenceRun(s.x - s.hw, s.z, s.x + s.hw, s.z, s.y1);
          break;
        case 'gatePillar': {
          solidBox(g, s, brickMat, 2);
          addBox(g, stoneMat, s.x - s.hw - 0.15, s.x + s.hw + 0.15, s.y1 - 0.01, s.y1 + 0.25, s.z - s.hd - 0.15, s.z + s.hd + 0.15);
          add(g, new THREE.SphereGeometry(0.35, 12, 8), furn.lampGlass, s.x, s.y1 + 0.6, s.z, 0, false, false);
          break;
        }
        case 'gateSign': {
          const t = rectTex(1024, 192, (ctx, W, Hh) => {
            ctx.fillStyle = '#2a2234';
            ctx.fillRect(0, 0, W, Hh);
            ctx.strokeStyle = '#c8a050';
            ctx.lineWidth = 10;
            ctx.strokeRect(12, 12, W - 24, Hh - 24);
            ctx.fillStyle = '#e8c870';
            ctx.font = `bold ${Math.round(Hh * 0.5)}px "Big Shoulders Display", "Arial Black", sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            // One letter has fallen off.
            ctx.fillText('STARLIGHT LAKE PA K', W / 2, Hh * 0.56, W * 0.88);
            for (let i = 0; i < 28; i++) {
              ctx.fillStyle = i % 5 === 3 ? '#3a3430' : '#fff0c0';
              ctx.beginPath();
              ctx.arc(30 + (i * (W - 60)) / 27, 30, 7, 0, Math.PI * 2);
              ctx.fill();
            }
            noiseRect(ctx, W, Hh, 30);
          });
          const face = nightLit(std({ map: t, emissiveMap: t, emissive: 0xffffff, roughness: 0.7 }), 0.02, 0.1, 0.3);
          solidBox(g, s, [ironMat, ironMat, ironMat, ironMat, face, face], s.hw * 2, s.y1 - s.y0);
          break;
        }
        case 'ticketBooth': {
          const front = label('TICKETS', '#a8463a', '#f0e0c0', 256, 96);
          const m = solidBox(g, s, [redWood, redWood, roofTin, roofTin, redWood, redWood], 2);
          faceDecal(m, front, 'nz', s.hw * 2 - 0.4, 0.7, s.y1 - s.y0 - 0.9 - (s.y1 - s.y0) / 2 + 0.45);
          addBox(g, roofTin, s.x - s.hw - 0.4, s.x + s.hw + 0.4, s.y1, s.y1 + 0.15, s.z - s.hd - 0.4, s.z + s.hd + 0.4);
          break;
        }
        case 'parkMap': {
          const t = rectTex(512, 384, (ctx, W, Hh) => {
            ctx.fillStyle = '#8aa070';
            ctx.fillRect(0, 0, W, Hh);
            ctx.fillStyle = '#4a7aa0';
            ctx.beginPath();
            ctx.ellipse(W * 0.26, Hh * 0.68, W * 0.12, Hh * 0.14, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.lineWidth = 8;
            ctx.strokeStyle = '#7a4a2a';
            ctx.beginPath();
            ctx.ellipse(W * 0.26, Hh * 0.26, W * 0.15, Hh * 0.15, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.strokeStyle = '#c8302a';
            ctx.beginPath();
            ctx.arc(W * 0.8, Hh * 0.42, W * 0.08, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = '#d8c8a0';
            ctx.fillRect(W * 0.45, Hh * 0.1, W * 0.1, Hh * 0.8);
            ctx.fillStyle = '#c8302a';
            ctx.beginPath();
            ctx.arc(W * 0.5, Hh * 0.86, 10, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#2a2234';
            ctx.font = 'bold 34px "Big Shoulders Display", "Arial Black", sans-serif';
            ctx.fillText('PARK MAP', 18, 42);
            ctx.font = 'bold 18px "Arial Black", sans-serif';
            ctx.fillText('YOU ARE HERE', W * 0.56, Hh * 0.88);
            noiseRect(ctx, W, Hh, 40);
          });
          const face = std({ map: t, roughness: 0.8 });
          solidBox(g, s, [ironMat, ironMat, ironMat, ironMat, ironMat, face], s.hw * 2, s.y1 - s.y0, 1.0, s.y1);
          for (const lx of [s.x - s.hw + 0.2, s.x + s.hw - 0.2]) addBox(g, ironMat, lx - 0.06, lx + 0.06, 0, 1.0, s.z - 0.06, s.z + 0.06);
          break;
        }
        case 'booth': {
          const m = solidBox(g, s, [redWood, redWood, roofTin, roofTin, greyWood, greyWood], 2);
          faceDecal(m, boothFront(s.booth), s.face > 0 ? 'px' : 'nx', s.hd * 2, s.y1 - s.y0);
          if (s.fallen) {
            // Fallen in: the roof has slid off the back.
            const slab = add(g, unitBox, roofTin, s.x - s.face * (s.hw + 1.3), 0.9, s.z, 0, true, true);
            slab.scale.set(3.0, 0.1, s.hd * 2 + 0.6);
            slab.rotation.z = s.face * 0.55;
          } else {
            addBox(g, roofTin, s.x - s.hw - 0.1, s.x + s.hw + 0.1, s.y1, s.y1 + 0.12, s.z - s.hd - 0.1, s.z + s.hd + 0.1);
          }
          break;
        }
        case 'coasterDeck': {
          const p0 = coasterPoint(s.phi);
          const p1 = coasterPoint(s.phi + (Math.PI * 2) / COASTER.n);
          const len = Math.hypot(p1.x - p0.x, p1.z - p0.z);
          const seg = new THREE.Group();
          seg.position.set((p0.x + p1.x) / 2, (p0.h + p1.h) / 2, (p0.z + p1.z) / 2);
          seg.rotation.set(0, s.yaw, Math.atan2(p1.h - p0.h, len), 'YZX');
          const L = Math.hypot(len, p1.h - p0.h) + 0.08;
          const W2 = COASTER.gauge * 2 + 0.6;
          const deck = new THREE.Mesh(unitBox, deckStringer);
          deck.scale.set(L, COASTER.deck - 0.12, W2);
          deck.position.y = -(COASTER.deck + 0.12) / 2;
          deck.castShadow = true;
          deck.receiveShadow = true;
          seg.add(deck);
          for (const zz of [-0.72, 0.72]) {
            const r = new THREE.Mesh(unitBox, ironMat);
            r.scale.set(L, 0.12, 0.12);
            r.position.set(0, -0.06, zz);
            seg.add(r);
          }
          for (const zz of [-W2 / 2 + 0.05, W2 / 2 - 0.05]) {
            const r = new THREE.Mesh(unitBox, coasterPaint);
            r.scale.set(L, 0.1, 0.08);
            r.position.set(0, -0.1, zz);
            seg.add(r);
          }
          g.add(seg);
          break;
        }
        case 'coasterBrace':
          solidBox(g, s, coasterPaint, 1);
          break;
        case 'coasterCar': {
          const body = std({ color: [0xa8463a, 0x2e6a8a, 0xc89a2a][s.car % 3], roughness: 0.6, metalness: 0.3 });
          solidBox(g, s, body, 1, 1, s.y0, s.y1 - 0.3);
          const back = add(g, unitBox, body, s.x, s.y1 - 0.15, s.z, s.yaw, true, true);
          back.scale.set(0.25, 0.3, s.hd * 2);
          break;
        }
        case 'flumeTower': {
          const m = solidBox(g, s, [greyWood, greyWood, roofTin, roofTin, greyWood, greyWood], 2);
          faceDecal(m, label('LOG FLUME', '#2e6a8a', '#f0e0c0', 512, 128), 'px', s.hd * 2 - 0.3, 1.0, s.y1 / 2 - 1.2);
          break;
        }
        case 'flume': {
          const len = s.hw * 2;
          const seg = new THREE.Group();
          seg.position.set(s.x, (s.hA + s.hB) / 2, s.z);
          seg.rotation.set(0, s.yaw, Math.atan2(s.hB - s.hA, len), 'YZX');
          const L = Math.hypot(len, s.hB - s.hA);
          const floor = new THREE.Mesh(unitBox, greyWood);
          floor.scale.set(L, 0.25, FLUME.width);
          floor.position.y = -0.575;
          floor.castShadow = true;
          seg.add(floor);
          for (const zz of [-FLUME.width / 2 + 0.06, FLUME.width / 2 - 0.06]) {
            const side = new THREE.Mesh(unitBox, whiteWood);
            side.scale.set(L, 0.95, 0.12);
            side.position.set(0, -0.225, zz);
            side.castShadow = true;
            seg.add(side);
          }
          if (s.slot === 1 && s.hB > 3 && s.hB < 4.6) {
            // A log boat stuck halfway down.
            const log = new THREE.Mesh(unitBox, std({ color: 0x6a4a2a, roughness: 0.9 }));
            log.scale.set(2.6, 0.5, FLUME.width - 0.4);
            log.position.y = -0.2;
            seg.add(log);
          }
          g.add(seg);
          break;
        }
        case 'wheelDeck':
          solidBox(g, s, greyWood, 2);
          break;
        case 'parkBench':
          makeBenchFor(g, s);
          break;
        default:
          break;
      }
    }

    // --- Posts: coaster legs, turnstiles, lamps, bins, the mascot -------------------
    for (const p of POSTS) {
      if (p.course !== cid) continue;
      if (p.look === 'coasterLeg' || p.look === 'flumeStilt') {
        const m = add(g, unitBox, p.look === 'coasterLeg' ? coasterPaint : greyWood, p.x, p.h / 2, p.z);
        m.scale.set(p.r * 2, p.h, p.r * 2);
      } else if (p.look === 'turnstile') {
        add(g, unitBox, rust, p.x, 0.5, p.z).scale.set(0.3, 1.0, 0.5);
        for (let k = 0; k < 3; k++) {
          const arm = add(g, unitBox, furn.steel, p.x + 0.45, 0.9 - k * 0.04, p.z, (k * Math.PI * 2) / 3, false, false);
          arm.scale.set(0.7, 0.04, 0.04);
        }
      } else if (p.look === 'parkLamp') {
        const pole = add(g, new THREE.CylinderGeometry(0.08, 0.14, 1, 8), ironMat, p.x, p.h / 2, p.z);
        pole.scale.y = p.h;
        // Some globes are long gone.
        if (Math.abs(Math.round(p.x * 3 + p.z)) % 3 !== 0) add(g, new THREE.SphereGeometry(0.3, 12, 8), furn.lampGlass, p.x, p.h + 0.2, p.z, 0, false, false);
      } else if (p.look === 'trash') {
        makeTrash(g, p.x, p.z, rust);
      } else if (p.look === 'mascot') {
        // The park's mascot, a star-headed boy, waving from his pedestal.
        add(g, new THREE.CylinderGeometry(p.r, p.r * 1.1, 1.4, 16), stoneMat, p.x, 0.7, p.z);
        add(g, new THREE.CylinderGeometry(0.32, 0.4, 1.2, 10), stoneMat, p.x, 2.0, p.z);
        const head = add(g, new THREE.OctahedronGeometry(0.42, 0), stoneMat, p.x, 2.95, p.z);
        head.rotation.z = Math.PI / 4;
        const arm = add(g, unitBox, stoneMat, p.x + 0.35, 2.75, p.z, 0, true, false);
        arm.scale.set(0.14, 0.8, 0.14);
        arm.rotation.z = -0.5;
      }
    }
    {
      const F = DRY_FOUNTAIN;
      const wall = new THREE.Mesh(new THREE.CylinderGeometry(F.r + 0.32, F.r + 0.32, 0.6, 48, 1, true), stoneMat);
      wall.position.set(F.x, 0.3, F.z);
      g.add(wall);
      const inner = new THREE.Mesh(new THREE.CylinderGeometry(F.r - 0.32, F.r - 0.32, 0.6, 48, 1, true), std({ color: 0x6a6458, roughness: 1, side: THREE.BackSide }));
      inner.position.set(F.x, 0.3, F.z);
      g.add(inner);
      const top = new THREE.Mesh(new THREE.RingGeometry(F.r - 0.32, F.r + 0.32, 48).rotateX(-Math.PI / 2), stoneMat);
      top.position.set(F.x, 0.6, F.z);
      g.add(top);
      const bowl = new THREE.Mesh(new THREE.CircleGeometry(F.r - 0.32, 40).rotateX(-Math.PI / 2), std({ color: 0x5a5444, roughness: 1 }));
      bowl.position.set(F.x, 0.01, F.z);
      g.add(bowl);
    }

    // --- The Ferris wheel --------------------------------------------------------------
    {
      const W = WHEEL;
      const paint = std({ color: 0xd8cfc0, roughness: 0.7, metalness: 0.3 });
      const legGeoW = new THREE.CylinderGeometry(0.25, 0.3, 1, 10);
      for (const sz of [-1, 1]) {
        for (const sx of [-1, 1]) {
          const m = new THREE.Mesh(legGeoW, paint);
          orientY(m, new THREE.Vector3(W.x + sx * W.legSpread, 0, W.z + sz * W.legZ), new THREE.Vector3(W.x, W.hubY, W.z + sz * W.legZ));
          m.castShadow = true;
          g.add(m);
        }
      }
      const axle = add(g, new THREE.CylinderGeometry(0.5, 0.5, W.legZ * 2 + 0.6, 16), ironMat, W.x, W.hubY, W.z);
      axle.rotation.x = Math.PI / 2;
      const rig = new THREE.Group();
      rig.userData.noBatch = true;
      rig.position.set(W.x, W.hubY, W.z);
      const spin = new THREE.Group();
      const rimGeo = new THREE.TorusGeometry(W.r, 0.14, 6, 120);
      const innerGeo = new THREE.TorusGeometry(W.r * 0.55, 0.1, 6, 80);
      for (const zz of [-W.rimHalf, W.rimHalf]) {
        for (const geo of [rimGeo, innerGeo]) {
          const rim = new THREE.Mesh(geo, paint);
          rim.position.z = zz;
          rim.castShadow = true;
          spin.add(rim);
        }
        for (let k = 0; k < W.spokes; k++) {
          const a = (k / W.spokes) * Math.PI * 2;
          const sp = new THREE.Mesh(unitBox, paint);
          sp.scale.set(W.r, 0.1, 0.1);
          sp.position.set((Math.cos(a) * W.r) / 2, (Math.sin(a) * W.r) / 2, zz);
          sp.rotation.z = a;
          sp.castShadow = true;
          spin.add(sp);
        }
      }
      const carMats = [0x2e6a8a, 0xa8463a, 0xc89a2a, 0x4a7a3a].map((c) => std({ color: c, roughness: 0.6, metalness: 0.3 }));
      parkAnim.cars = [];
      for (let k = 0; k < W.cars; k++) {
        const a = (k / W.cars) * Math.PI * 2;
        const pivot = new THREE.Group();
        pivot.position.set(Math.cos(a) * W.r, Math.sin(a) * W.r, 0);
        const bar = new THREE.Mesh(unitBox, ironMat);
        bar.scale.set(0.08, WHEEL_CAR.drop - WHEEL_CAR.hy, 0.08);
        bar.position.y = -(WHEEL_CAR.drop - WHEEL_CAR.hy) / 2;
        pivot.add(bar);
        const cab = new THREE.Mesh(unitBox, carMats[k % 4]);
        cab.scale.set(WHEEL_CAR.hx * 2, WHEEL_CAR.hy * 2, WHEEL_CAR.hz * 2);
        cab.position.y = -WHEEL_CAR.drop;
        cab.castShadow = true;
        pivot.add(cab);
        const roof = new THREE.Mesh(unitBox, roofTin);
        roof.scale.set(WHEEL_CAR.hx * 2 + 0.2, 0.08, WHEEL_CAR.hz * 2 + 0.2);
        roof.position.y = -WHEEL_CAR.drop + WHEEL_CAR.hy + 0.04;
        pivot.add(roof);
        spin.add(pivot);
        parkAnim.cars.push(pivot);
      }
      rig.add(spin);
      g.add(rig);
      parkAnim.wheel = spin;
    }

    registerPosts(cid);
    finishCourse(cid);
  };


  // =========================================================================
  // Tees, baskets and putting circles for every hole
  // =========================================================================
  function makeDashedRingGeo(radius, thickness, dashCount, duty = 0.56) {
    const rIn = radius - thickness * 0.5;
    const rOut = radius + thickness * 0.5;
    const verts = [];
    const step = (Math.PI * 2) / dashCount;
    for (let i = 0; i < dashCount; i++) {
      const a0 = i * step;
      const a1 = a0 + step * duty;
      const c0 = Math.cos(a0);
      const s0 = Math.sin(a0);
      const c1 = Math.cos(a1);
      const s1 = Math.sin(a1);
      verts.push(
        c0 * rIn, 0, s0 * rIn,
        c0 * rOut, 0, s0 * rOut,
        c1 * rOut, 0, s1 * rOut,
        c0 * rIn, 0, s0 * rIn,
        c1 * rOut, 0, s1 * rOut,
        c1 * rIn, 0, s1 * rIn
      );
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.computeVertexNormals();
    return geo;
  }

  const c1DashGeo = makeDashedRingGeo(10.0, 0.16, 36, 0.56);
  const c2DashGeo = makeDashedRingGeo(20.0, 0.16, 56, 0.52);
  const chalk = (opacity) => new THREE.MeshBasicMaterial({
    color: 0xffd23a,
    transparent: true,
    opacity,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  const c1ChalkMat = chalk(0.55);
  const c2ChalkMat = chalk(0.3);
  c1ChalkMatRef = c1ChalkMat;

  const haloCanvas = document.createElement('canvas');
  haloCanvas.width = haloCanvas.height = 128;
  const hctx = haloCanvas.getContext('2d');
  const hgrad = hctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  hgrad.addColorStop(0.0, 'rgba(255, 226, 128, 0.85)');
  hgrad.addColorStop(0.45, 'rgba(255, 196, 68, 0.36)');
  hgrad.addColorStop(1.0, 'rgba(255, 180, 40, 0.0)');
  hctx.fillStyle = hgrad;
  hctx.fillRect(0, 0, 128, 128);
  const basketHaloTex = new THREE.CanvasTexture(haloCanvas);
  basketHaloTex.colorSpace = THREE.SRGBColorSpace;
  const basketHaloGeo = new THREE.CircleGeometry(0.85, 24);
  const basketHaloMat = new THREE.MeshBasicMaterial({
    map: basketHaloTex,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -5,
    polygonOffsetUnits: -5,
  });

  const windMastGeo = new THREE.CylinderGeometry(0.006, 0.008, 0.32, 6);
  const windMastMat = new THREE.MeshStandardMaterial({ color: 0xb0b8c0, metalness: 0.8, roughness: 0.3 });
  const windRibbonGeo = new THREE.PlaneGeometry(0.32, 0.048);
  windRibbonGeo.translate(0.16, 0, 0);
  const windRibbonMat = new THREE.MeshStandardMaterial({ color: 0xff6b2b, roughness: 0.55, metalness: 0.05, side: THREE.DoubleSide });

  // A rubber tee mat with a white front line (urban tees are portable mats).
  const teeMatMat = new THREE.MeshStandardMaterial({ color: 0x24302a, roughness: 0.95 });
  const teeLineMat = new THREE.MeshStandardMaterial({ color: 0xf4f2ea, roughness: 0.7 });
  const signPostGeo = new THREE.BoxGeometry(0.08, 1.35, 0.08);
  const signPlaqueGeo = new THREE.BoxGeometry(0.58, 0.74, 0.035);
  const signFaceGeo = new THREE.PlaneGeometry(0.54, 0.70);
  const signMetal = new THREE.MeshStandardMaterial({ color: 0x3a4046, roughness: 0.4, metalness: 0.7 });
  const signBase = new THREE.MeshStandardMaterial({ color: 0x2a2e32, roughness: 0.6, metalness: 0.4 });

  for (let idx = 0; idx < ALL_HOLES.length; idx++) {
    const h = ALL_HOLES[idx];
    const cid = h.course;
    const cg = courseGroups[cid];
    if (!cg) continue;
    const yaw = holeYaw(h);

    const [padWidth, padLength] = h.teePad || [1.5, 2.6];
    const padGroup = new THREE.Group();
    padGroup.userData.noBatch = true;
    const pad = new THREE.Mesh(unitBox, teeMatMat);
    pad.scale.set(padWidth, 0.03, padLength);
    pad.position.y = 0.015;
    pad.receiveShadow = true;
    pad.userData.hole = h;
    padGroup.add(pad);
    const line = new THREE.Mesh(unitBox, teeLineMat);
    line.scale.set(padWidth, 0.034, 0.08);
    line.position.set(0, 0.017, padLength * 0.5 - 0.06);
    padGroup.add(line);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const led = new THREE.Mesh(teeLedGeo, teeLedMat);
        led.position.set(sx * (padWidth * 0.5 + 0.03), 0.04, sz * (padLength * 0.44));
        led.visible = currentTimeOfDay === 'glow';
        padGroup.add(led);
        teeLedMarkers.push(led);
      }
    }
    padGroup.position.set(h.tee[0], 0, h.tee[2]);
    padGroup.rotation.y = yaw;
    padGroup.userData.hole = h;
    cg.add(padGroup);
    tees.push(padGroup);

    const c1Dash = new THREE.Mesh(c1DashGeo, c1ChalkMat);
    c1Dash.position.set(h.basket[0], 0.023, h.basket[2]);
    cg.add(c1Dash);
    const c2Dash = new THREE.Mesh(c2DashGeo, c2ChalkMat);
    c2Dash.position.set(h.basket[0], 0.023, h.basket[2]);
    cg.add(c2Dash);

    const basket = createBasket();
    basket.position.set(h.basket[0], 0, h.basket[2]);
    basket.userData.hole = h;
    if (basket.userData.ledMeshes) {
      for (const lm of basket.userData.ledMeshes) {
        lm.visible = currentTimeOfDay === 'glow';
        basketLedMeshes.push(lm);
      }
    }
    cg.add(basket);
    baskets.push(basket);
    basketsByCourse[cid].push(basket);

    const basketHalo = new THREE.Mesh(basketHaloGeo, basketHaloMat);
    basketHalo.rotation.x = -Math.PI / 2;
    basketHalo.position.set(h.basket[0], 0.028, h.basket[2]);
    basketHalo.visible = currentTimeOfDay === 'glow';
    basketHalo.userData.noBatch = true;
    cg.add(basketHalo);
    basketGlowHalos.push(basketHalo);

    // Tee sign on a weighted base, set to the side of the mat.
    const signGroup = new THREE.Group();
    signGroup.userData.noBatch = true;
    const base = new THREE.Mesh(unitBox, signBase);
    base.scale.set(0.5, 0.06, 0.4);
    base.position.set(0, 0.03, -0.05);
    base.castShadow = true;
    signGroup.add(base);
    const postMesh = new THREE.Mesh(signPostGeo, signMetal);
    postMesh.position.set(0, 0.675, -0.05);
    postMesh.castShadow = true;
    signGroup.add(postMesh);
    const plaqueMesh = new THREE.Mesh(signPlaqueGeo, signMetal);
    plaqueMesh.position.set(0, 1.18, 0.018);
    plaqueMesh.castShadow = true;
    signGroup.add(plaqueMesh);
    const signMat = new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0.14 });
    pendingSignFaces[cid].push(() => {
      signMat.map = makeSignTexture(h);
      signMat.needsUpdate = true;
    });
    const signFace = new THREE.Mesh(signFaceGeo, signMat);
    signFace.position.set(0, 1.18, 0.037);
    signGroup.add(signFace);
    const windMast = new THREE.Mesh(windMastGeo, windMastMat);
    windMast.position.set(0, 1.51, -0.05);
    signGroup.add(windMast);
    const windRibbon = new THREE.Mesh(windRibbonGeo, windRibbonMat);
    windRibbon.position.set(0, 1.65, -0.05);
    signGroup.add(windRibbon);
    // Beside the tee, clear of walls, fences and posts, on the aim camera's
    // side (it stands behind the tee on the -side, with the thrower left of
    // centre), so the sign stands in the shot right of the thrower. In the
    // cage and the narrow halls fall back closer in, then behind the tee on
    // the side away from the camera: on its own side, a sign there would
    // stand a metre in front of the lens.
    const sideX = Math.cos(yaw);
    const sideZ = -Math.sin(yaw);
    const fwdX = Math.sin(yaw);
    const fwdZ = Math.cos(yaw);
    const signSpots = [[-2.2, 0], [2.2, 0], [-1.6, -0.4], [1.6, -0.4], [1.5, -2.5], [-1.5, -2.5]];
    const signClear = (x, z) => COURSE.isSafeLie(x, z) && !COURSE.solidAt(x, z, 0.5) && !COURSE.postAt(x, z, 0.5);
    const [signS, signF] = signSpots.find(([s, f]) => signClear(h.tee[0] + sideX * s + fwdX * f, h.tee[2] + sideZ * s + fwdZ * f)) || signSpots[0];
    signGroup.position.set(h.tee[0] + sideX * signS + fwdX * signF, 0, h.tee[2] + sideZ * signS + fwdZ * signF);
    // Facing back down the tee, turned a little toward the aim camera.
    signGroup.rotation.y = yaw + Math.PI + 0.28;
    teeSignAt.set(h, [signGroup.position.x, signGroup.position.z]);
    cg.add(signGroup);
    teeRibbonsByCourse[cid].push({ ribbon: windRibbon, baseYaw: signGroup.rotation.y });
  }

  // =========================================================================
  // Contact shadows under posts, trees and tee signs
  // =========================================================================
  const aoCanvas = document.createElement('canvas');
  aoCanvas.width = aoCanvas.height = 128;
  const aoCtx = aoCanvas.getContext('2d');
  const aoGrad = aoCtx.createRadialGradient(64, 64, 6, 64, 64, 62);
  aoGrad.addColorStop(0.0, 'rgba(10, 12, 10, 0.48)');
  aoGrad.addColorStop(0.55, 'rgba(10, 12, 10, 0.22)');
  aoGrad.addColorStop(1.0, 'rgba(10, 12, 10, 0.0)');
  aoCtx.fillStyle = aoGrad;
  aoCtx.fillRect(0, 0, 128, 128);
  const contactAoTex = new THREE.CanvasTexture(aoCanvas);
  const contactAoMat = new THREE.MeshBasicMaterial({
    map: contactAoTex,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const contactAoGeo = new THREE.PlaneGeometry(2, 2);
  contactAoGeo.rotateX(-Math.PI / 2);
  const aoDummy = new THREE.Object3D();
  const AO_SKIP = new Set(['carousel', 'carouselPole', 'elevator', 'fountainRim', 'fountainCenter', 'loungeWall', 'planter', 'stool']);
  function buildCourseAo(cid) {
    const entries = [];
    for (const c of collidersByCourse[cid] || []) {
      if (!Number.isFinite(c.x) || c.r < 0.12 || AO_SKIP.has(c.look)) continue;
      // A kiddie ride's post is only its pole: shade the whole base.
      entries.push([c.x, c.z, c.look === 'kiddieRide' ? 1.1 : Math.max(0.5, c.r * 1.45)]);
    }
    // Square columns are solids, not posts; they get the same shadow at the foot.
    for (const s of SOLIDS) {
      if (s.course === cid && s.look === 'column') entries.push([s.x, s.z, Math.max(0.5, s.hw * 1.45)]);
    }
    for (const h of HOLES_BY_COURSE[cid] || []) {
      const at = teeSignAt.get(h);
      if (at) entries.push([at[0], at[1], 0.6]);
    }
    if (!entries.length) return;
    const aoMesh = new THREE.InstancedMesh(contactAoGeo, contactAoMat, entries.length);
    for (let i = 0; i < entries.length; i++) {
      const [ax, az, ar] = entries[i];
      aoDummy.position.set(ax, 0.017, az);
      aoDummy.rotation.set(0, 0, 0);
      aoDummy.scale.set(ar, 1, ar);
      aoDummy.updateMatrix();
      aoMesh.setMatrixAt(i, aoDummy.matrix);
    }
    aoMesh.instanceMatrix.needsUpdate = true;
    aoMesh.computeBoundingSphere();
    aoMesh.updateMatrix();
    aoMesh.matrixAutoUpdate = false;
    courseGroups[cid].add(aoMesh);
  }

  function finishCourse(cid) {
    measureLowR(cid);
    buildCourseAo(cid);
    batchStaticCourseGroup(courseGroups[cid]);
    buildColliderGrid(cid);
    shadowDirty = true;
  }

  function batchStaticCourseGroup(group) {
    group.updateMatrixWorld(true);
    const candidates = [];
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;

    function collect(obj) {
      if (obj.userData && obj.userData.noBatch) return;
      if (obj.isInstancedMesh || obj.isPoints || obj.isLine) return;
      if (obj.isMesh && obj.geometry && obj.material && !Array.isArray(obj.material)) {
        const m = obj.matrixWorld.elements;
        const wx = m[12], wz = m[14];
        if (wx < minX) minX = wx;
        if (wx > maxX) maxX = wx;
        if (wz < minZ) minZ = wz;
        if (wz > maxZ) maxZ = wz;
        candidates.push(obj);
        return;
      }
      for (let i = 0; i < obj.children.length; i++) {
        collect(obj.children[i]);
      }
    }
    collect(group);
    if (candidates.length < 2) return;

    const midX = (minX + maxX) * 0.5;
    const midZ = (minZ + maxZ) * 0.5;
    const instBuckets = new Map();

    for (let i = 0; i < candidates.length; i++) {
      const mesh = candidates[i];
      const e = mesh.matrixWorld.elements;
      const q = (e[12] >= midX ? 1 : 0) | (e[14] >= midZ ? 2 : 0);
      const key = `${mesh.geometry.id}|${mesh.material.id}|${mesh.castShadow ? 1 : 0}${mesh.receiveShadow ? 1 : 0}|${q}`;
      let list = instBuckets.get(key);
      if (!list) {
        list = [];
        instBuckets.set(key, list);
      }
      list.push(mesh);
    }

    const invGroup = new THREE.Matrix4().copy(group.matrixWorld).invert();
    const relMat = new THREE.Matrix4();
    const toRemove = [];
    const singletons = [];

    for (const list of instBuckets.values()) {
      if (list.length < 2) {
        singletons.push(list[0]);
        continue;
      }
      const sample = list[0];
      const inst = new THREE.InstancedMesh(sample.geometry, sample.material, list.length);
      inst.castShadow = sample.castShadow;
      inst.receiveShadow = sample.receiveShadow;
      for (let i = 0; i < list.length; i++) {
        relMat.multiplyMatrices(invGroup, list[i].matrixWorld);
        inst.setMatrixAt(i, relMat);
        toRemove.push(list[i]);
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      inst.updateMatrix();
      inst.matrixAutoUpdate = false;
      group.add(inst);
    }

    // Second pass: merge unique-geometry static singletons (e.g. Moab craggy strata, fairways, buildings)
    // sharing the same material, shadow flags, UV layout, and 2x2 spatial quadrant!
    const mergeBuckets = new Map();
    for (let i = 0; i < singletons.length; i++) {
      const mesh = singletons[i];
      const g = mesh.geometry;
      if (!g.attributes.position || !g.attributes.normal) continue;
      const hasUv = g.attributes.uv ? 1 : 0;
      const e = mesh.matrixWorld.elements;
      const q = (e[12] >= midX ? 1 : 0) | (e[14] >= midZ ? 2 : 0);
      const key = `${mesh.material.id}|${mesh.castShadow ? 1 : 0}${mesh.receiveShadow ? 1 : 0}|${hasUv}|${q}`;
      let list = mergeBuckets.get(key);
      if (!list) {
        list = [];
        mergeBuckets.set(key, list);
      }
      list.push(mesh);
    }

    for (const list of mergeBuckets.values()) {
      if (list.length < 2) continue;
      const sample = list[0];
      const parts = [];
      for (let i = 0; i < list.length; i++) {
        const m = new THREE.Matrix4().multiplyMatrices(invGroup, list[i].matrixWorld);
        parts.push({ geo: list[i].geometry, matrix: m });
        toRemove.push(list[i]);
      }
      const mergedGeo = mergeGeos(parts);
      const mergedMesh = new THREE.Mesh(mergedGeo, sample.material);
      mergedMesh.castShadow = sample.castShadow;
      mergedMesh.receiveShadow = sample.receiveShadow;
      mergedMesh.updateMatrix();
      mergedMesh.matrixAutoUpdate = false;
      group.add(mergedMesh);
    }

    for (let i = 0; i < toRemove.length; i++) {
      const m = toRemove[i];
      if (m.parent) m.parent.remove(m);
    }

    // Prune empty non-dynamic wrapper Groups left behind after batching
    function pruneEmpty(node) {
      for (let i = node.children.length - 1; i >= 0; i--) {
        const ch = node.children[i];
        if (!ch.isMesh && !ch.isPoints && !ch.isLine && !(ch.userData && ch.userData.noBatch)) {
          pruneEmpty(ch);
          if (ch.children.length === 0) node.remove(ch);
        }
      }
    }
    pruneEmpty(group);

    // Freeze static subtrees (anything not tagged noBatch) so Three.js skips matrix recomputation every frame
    function freezeStatic(node) {
      if (node.userData && node.userData.noBatch) return;
      node.updateMatrix();
      node.matrixAutoUpdate = false;
      for (let i = 0; i < node.children.length; i++) {
        freezeStatic(node.children[i]);
      }
    }
    group.updateMatrixWorld(true);
    freezeStatic(group);
  }
  // -------------------------------------------------------------------------
  // 15. Per-Course 2D Uniform Spatial Hash for O(1) Collider Queries
  // -------------------------------------------------------------------------
  const COLLIDER_CELL = 12;
  const colliderGrids = {};
  function buildColliderGrid(cid) {
    const grid = new Map();
    const list = collidersByCourse[cid] || [];
    for (let i = 0; i < list.length; i++) {
      const c = list[i];
      const maxR = Math.max(c.r || 0, c.canopyR || 0);
      const x0 = Math.floor((c.x - maxR) / COLLIDER_CELL);
      const x1 = Math.floor((c.x + maxR) / COLLIDER_CELL);
      const z0 = Math.floor((c.z - maxR) / COLLIDER_CELL);
      const z1 = Math.floor((c.z + maxR) / COLLIDER_CELL);
      for (let gx = x0; gx <= x1; gx++) {
        for (let gz = z0; gz <= z1; gz++) {
          const k = (gx + 512) * 2048 + (gz + 512);
          let cell = grid.get(k);
          if (!cell) {
            cell = [];
            grid.set(k, cell);
          }
          cell.push(c);
        }
      }
    }
    colliderGrids[cid] = grid;
  }

  let _queryStamp = 0;
  function queryColliders(x, z, radius, visitor) {
    const grid = colliderGrids[currentThemeId];
    if (!grid) return;
    const x0 = Math.floor((x - radius) / COLLIDER_CELL);
    const x1 = Math.floor((x + radius) / COLLIDER_CELL);
    const z0 = Math.floor((z - radius) / COLLIDER_CELL);
    const z1 = Math.floor((z + radius) / COLLIDER_CELL);
    const stamp = ++_queryStamp;
    for (let gx = x0; gx <= x1; gx++) {
      for (let gz = z0; gz <= z1; gz++) {
        const cell = grid.get((gx + 512) * 2048 + (gz + 512));
        if (!cell) continue;
        for (let i = 0; i < cell.length; i++) {
          const c = cell[i];
          if (c._qs === stamp) continue;
          c._qs = stamp;
          if (visitor(c) === true) return;
        }
      }
    }
  }


  // How far each tree's foliage spreads at camera height (lowR), measured
  // before batching while every tree is still its own object.
  function measureLowR(cid) {
    const byPos = new Map();
    const key = (x, z) => `${Math.round(x * 100)},${Math.round(z * 100)}`;
    for (const c of collidersByCourse[cid] || []) {
      if (c.canopyR > 0 && c.h >= 2.4) byPos.set(key(c.x, c.z), c);
    }
    const box = new THREE.Box3();
    const _lowScale = new THREE.Vector3();
    const _lowV = new THREE.Vector3();
    const LOW_EYE_Y = 1.9;
    const group = courseGroups[cid];
    group.updateMatrixWorld(true);
    for (const obj of group.children) {
      const c = byPos.get(key(obj.position.x, obj.position.z));
      if (!c) continue;
      let lowR = 0;
      obj.traverse((m) => {
        if (!m.isMesh || !m.geometry) return;
        if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
        box.copy(m.geometry.boundingBox).applyMatrix4(m.matrixWorld);
        if (box.min.y > LOW_EYE_Y) return;
        if (box.max.y - box.min.y < 0.15) return;
        m.getWorldScale(_lowScale);
        const gb = m.geometry.boundingBox;
        const thick = Math.min((gb.max.x - gb.min.x) * Math.abs(_lowScale.x), (gb.max.z - gb.min.z) * Math.abs(_lowScale.z));
        const reach = Math.max(box.max.x - box.min.x, box.max.z - box.min.z);
        if (thick < 0.45 && reach > 1.2) return;
        const pos = m.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          _lowV.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld);
          if (_lowV.y > LOW_EYE_Y) continue;
          const r = Math.hypot(_lowV.x - c.x, _lowV.z - c.z);
          if (r > lowR) lowR = r;
        }
      });
      c.lowR = lowR;
    }
  }

  // Build the first course and light it.
  setCourseTheme('riverfront');
  applyAtmosphere();

  function setQuality(level = 'high') {
    const perf = level === 'performance';
    perfMode = perf;
    const targetSize = perf ? 1024 : 2048;
    if (sun.shadow.mapSize.x !== targetSize || sun.shadow.mapSize.y !== targetSize) {
      sun.shadow.mapSize.set(targetSize, targetSize);
      if (sun.shadow.map) {
        sun.shadow.map.dispose();
        sun.shadow.map = null;
      }
      sun.shadow.needsUpdate = true;
      shadowDirty = true;
    }
  }

  const shadowTargetPos = new THREE.Vector3(0, 0, 0);
  const shadowSmoothPos = new THREE.Vector3(0, 0, 0);

  return {
    baskets,
    tees,
    colliders,
    sun,
    queryColliders,
    getActiveColliders() {
      return collidersByCourse[currentThemeId] || colliders;
    },
    consumeShadowDirty() {
      const d = shadowDirty;
      shadowDirty = false;
      return d;
    },
    markShadowDirty() {
      shadowDirty = true;
    },
    setFocus(x, z) {
      shadowTargetPos.set(x, 0, z);
      skyDome.position.set(x, 0, z);
    },
    setCourseTheme,
    setTimeOfDay,
    setQuality,
    /**
     * Where each carousel horse is as drawn this frame: its centre (x, y, z),
     * the way it faces (fx, fz) and how fast it is carried round (ux, uz).
     */
    carouselHorses(out) {
      out.length = 0;
      const spin = mallAnim.carousel;
      if (!spin || currentThemeId !== 'mall') return out;
      const th = spin.rotation.y;
      const c = Math.cos(th);
      const s = Math.sin(th);
      for (const horse of mallAnim.horses) {
        const lx = horse.position.x;
        const lz = horse.position.z;
        const ox = lx * c + lz * s;
        const oz = -lx * s + lz * c;
        const yaw = th + horse.rotation.y;
        out.push({
          x: CAROUSEL.x + ox,
          y: horse.position.y,
          z: CAROUSEL.z + oz,
          fx: Math.sin(yaw),
          fz: Math.cos(yaw),
          ux: CAROUSEL.spin * oz,
          uz: -CAROUSEL.spin * ox,
        });
      }
      return out;
    },
    /** How far the Ferris wheel has turned, or null off the park. */
    wheelAngle() {
      return parkAnim.wheel && currentThemeId === 'park' ? parkAnim.wheel.rotation.z : null;
    },
    update(t, windVec) {
      skyUniforms.uTime.value = t;
      foliageWindUniforms.uTime.value = t;
      if (windVec) foliageWindUniforms.uWind.value.set(windVec.x, windVec.z);

      const active = currentThemeId;
      if (active === 'riverfront' && riverNormal) {
        riverNormal.offset.x = (t * 0.012) % 1;
        riverNormal.offset.y = (t * 0.03) % 1;
      } else if (active === 'mall') {
        if (fountainNormal) {
          fountainNormal.offset.x = (t * 0.05) % 1;
          fountainNormal.offset.y = (t * 0.04) % 1;
        }
        // Escalator steps at 0.5 m/s, one 0.4 m step per tile. On the top face
        // +z (up the escalator) is -v, so a rising offset carries them up.
        for (const es of mallAnim.escalators) es.tex.offset.y = (t * 1.25 * es.dir) % 1;
        if (mallAnim.carousel) {
          mallAnim.carousel.rotation.y = t * CAROUSEL.spin;
          for (const horse of mallAnim.carousel.children) {
            if (horse.userData.bob != null) horse.position.y = 1.55 + Math.sin(t * 2.2 + horse.userData.bob) * 0.25;
          }
        }
        if (mallAnim.elevatorCab) {
          // Up to the second floor, wait, down again.
          const cycle = (t % 24) / 24;
          const up = THREE.MathUtils.smoothstep(cycle, 0.1, 0.35) - THREE.MathUtils.smoothstep(cycle, 0.6, 0.85);
          mallAnim.elevatorCab.position.y = 0.2 + up * (MALL.balconyY1 - 0.2);
        }
        for (const j of mallAnim.jets) {
          j.mesh.scale.y = j.base * (0.9 + Math.sin(t * 3.1 + j.phase) * 0.1);
        }
      } else if (active === 'park') {
        if (parkAnim.lagoon) {
          parkAnim.lagoon.offset.x = (t * 0.008) % 1;
          parkAnim.lagoon.offset.y = (t * 0.012) % 1;
        }
        if (parkAnim.wheel) {
          // The wheel creaks round in the wind; its cars hang level.
          const a = t * WHEEL.spin;
          parkAnim.wheel.rotation.z = a;
          for (const c of parkAnim.cars) c.rotation.z = -a;
        }
      }

      const windAngle = windVec ? Math.atan2(windVec.x, windVec.z) : t * 0.4;
      const windSpeed = windVec ? Math.hypot(windVec.x, windVec.z) : 1.5;
      const downwindYaw = windAngle - Math.PI * 0.5;
      const flutterFreq = 2.6 + windSpeed * 3.8;
      const flutterAmp = 0.06 + Math.min(0.28, windSpeed * 0.09);
      const calmDroop = -0.36 * Math.max(0, 1 - windSpeed * 0.45);
      const stretchX = 0.86 + Math.min(0.32, windSpeed * 0.11);

      const activeBaskets = basketsByCourse[active];
      if (activeBaskets) {
        for (let i = 0; i < activeBaskets.length; i++) {
          const flag = activeBaskets[i].userData.flag;
          if (flag && flag.visible) {
            flag.rotation.y = downwindYaw + Math.sin(t * flutterFreq + i * 1.3) * flutterAmp;
            flag.rotation.z = calmDroop + Math.cos(t * (flutterFreq * 0.7) + i) * 0.04;
            flag.scale.x = stretchX;
          }
        }
      }
      const activeRibbons = teeRibbonsByCourse[active];
      if (activeRibbons) {
        for (let i = 0; i < activeRibbons.length; i++) {
          const tr = activeRibbons[i];
          tr.ribbon.rotation.y = downwindYaw - tr.baseYaw + Math.sin(t * (flutterFreq * 1.15) + i * 1.7) * (flutterAmp * 1.15);
          tr.ribbon.rotation.z = calmDroop * 1.35 + Math.sin(t * (flutterFreq * 0.85) + i) * 0.07;
          tr.ribbon.scale.x = stretchX;
        }
      }

      // Texel-snapped shadow target: no shimmer, and idle frames skip the shadow pass.
      const dxSun = shadowTargetPos.x - shadowSmoothPos.x;
      const dzSun = shadowTargetPos.z - shadowSmoothPos.z;
      if (dxSun * dxSun + dzSun * dzSun > 0.0025) {
        shadowSmoothPos.x += dxSun * 0.14;
        shadowSmoothPos.z += dzSun * 0.14;
      } else {
        shadowSmoothPos.x = shadowTargetPos.x;
        shadowSmoothPos.z = shadowTargetPos.z;
      }
      const texel = 144 / (sun.shadow.mapSize.x || 2048);
      const snapX = Math.round(shadowSmoothPos.x / texel) * texel;
      const snapZ = Math.round(shadowSmoothPos.z / texel) * texel;
      if (sun.target.position.x !== snapX || sun.target.position.z !== snapZ) {
        sun.target.position.set(snapX, 0, snapZ);
        sun.position.set(snapX + sunOffset.x, sunOffset.y, snapZ + sunOffset.z);
        sunRays.position.set(snapX + sunOffset.x, 95, snapZ + sunOffset.z);
        shadowDirty = true;
      }
      // The mall's moving parts cast shadows that change every frame.
      if ((active === 'mall' || active === 'park') && !perfMode) shadowDirty = true;
    },
  };
}
