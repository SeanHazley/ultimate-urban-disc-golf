// Pure Web Audio API procedural soundtrack engine for Disc Golf
// 16-bar (A-A'-B-A) looping course songs, studio-balanced to sit warmly under SFX.

export const COURSE_TRACKS = {
  riverfront: { id: 'riverfront', title: 'Riverfront Shuffle', vibe: 'Blues Rhodes & Slide', bpm: 84 },
  mall: { id: 'mall', title: 'Upper Level', vibe: 'Mall Piano & Harp', bpm: 76 },
  park: { id: 'park', title: 'Last Ride', vibe: 'Music Box & Cello', bpm: 70 },
  menu: { id: 'menu', title: 'Golden Fairway', vibe: 'Warm Acoustic Prelude', bpm: 78 },
};

const DEFAULT_VOLUME = 0.22;
const SCHEDULER_INTERVAL_MS = 75;
const LOOKAHEAD_SEC = 0.24;
const FADE_OUT_SEC = 0.55;
const FADE_IN_SEC = 0.65;
const STEPS_PER_BAR = 16;
const TOTAL_BARS = 16;
const TOTAL_STEPS = STEPS_PER_BAR * TOTAL_BARS;

// --- Numeric safety & pitch helpers ---

function clamp(v, lo, hi) {
  if (!Number.isFinite(v)) return lo;
  return v < lo ? lo : v > hi ? hi : v;
}

function safeGain(v) {
  return clamp(v, 0.0001, 1.0);
}

function safeFreq(f) {
  return clamp(f, 20, 18000);
}

function safeTime(ctx, t) {
  const now = ctx && Number.isFinite(ctx.currentTime) ? Math.max(0, ctx.currentTime) : 0;
  return Number.isFinite(t) && t > now ? t : now;
}

function safeDur(d) {
  return clamp(d, 0.015, 16);
}

function midiToFreq(midi) {
  return safeFreq(440 * Math.pow(2, (midi - 69) / 12));
}

function disconnectAll(nodes) {
  for (let i = 0; i < nodes.length; i += 1) {
    try {
      if (nodes[i] && typeof nodes[i].disconnect === 'function') {
        nodes[i].disconnect();
      }
    } catch {
      // Ignore already-disconnected nodes
    }
  }
}

function createNoiseBuffer(ctx) {
  const sampleRate = Number.isFinite(ctx.sampleRate) && ctx.sampleRate > 0 ? ctx.sampleRate : 44100;
  const length = Math.floor(sampleRate * 1);
  const buffer = ctx.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);
  // Deterministic PRNG for consistent organic noise texture
  let seed = 0x51a7c3d1;
  for (let i = 0; i < length; i += 1) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    data[i] = (seed / 0xffffffff) * 2 - 1;
  }
  return buffer;
}

// --- Synthesis Instrument Library ---

// Pool quantized dry/wet send GainNodes on each bus to eliminate 2 GainNode allocations per note
function getPooledSend(ctx, bus, kind, amt) {
  const q = Math.round(safeGain(amt) * 20);
  const poolKey = kind === 'dry' ? '_dryPool' : '_wetPool';
  let pool = bus[poolKey];
  if (!pool) {
    pool = new Map();
    bus[poolKey] = pool;
  }
  let g = pool.get(q);
  if (!g) {
    g = ctx.createGain();
    g.gain.value = safeGain(q / 20);
    g.connect(kind === 'dry' ? bus.dry : bus.wet);
    pool.set(q, g);
    if (!bus._sends) bus._sends = [];
    bus._sends.push(g);
  }
  return g;
}

function routeVoice(voiceOut, bus, dryAmt, wetAmt) {
  const ctx = voiceOut.context;
  const dryG = getPooledSend(ctx, bus, 'dry', dryAmt);
  const wetG = getPooledSend(ctx, bus, 'wet', wetAmt);
  voiceOut.connect(dryG);
  voiceOut.connect(wetG);
  return [];
}

function playAcousticGuitar(ctx, bus, time, midi, dur, vel, opts = {}) {
  const t0 = safeTime(ctx, time);
  const d = safeDur(dur);
  const v = clamp(vel, 0.01, 1.0);
  const freq = midiToFreq(midi);

  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const osc2Gain = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  const amp = ctx.createGain();

  osc1.type = 'triangle';
  osc2.type = 'sawtooth';

  const slideFrom = Number.isFinite(opts.slideFromMidi) ? midiToFreq(opts.slideFromMidi) : null;
  if (slideFrom) {
    osc1.frequency.setValueAtTime(slideFrom, t0);
    osc1.frequency.exponentialRampToValueAtTime(freq, t0 + 0.085);
    osc2.frequency.setValueAtTime(safeFreq(slideFrom * 1.0015), t0);
    osc2.frequency.exponentialRampToValueAtTime(safeFreq(freq * 1.0015), t0 + 0.085);
  } else {
    osc1.frequency.setValueAtTime(freq, t0);
    osc2.frequency.setValueAtTime(safeFreq(freq * 1.0015), t0);
  }
  osc2Gain.gain.setValueAtTime(0.24, t0);

  filter.type = 'lowpass';
  filter.Q.setValueAtTime(opts.woodyQ || 1.6, t0);
  const brightStart = safeFreq(freq * (opts.brightness || 5.2));
  const warmEnd = safeFreq(freq * 1.45);
  filter.frequency.setValueAtTime(brightStart, t0);
  filter.frequency.exponentialRampToValueAtTime(warmEnd, t0 + Math.min(0.16, d * 0.6));

  const peak = safeGain(v * 0.24);
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.linearRampToValueAtTime(peak, t0 + 0.006);
  amp.gain.exponentialRampToValueAtTime(safeGain(peak * 0.28), t0 + d * 0.45);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + d);

  osc1.connect(filter);
  osc2.connect(osc2Gain);
  osc2Gain.connect(filter);
  filter.connect(amp);

  const sends = routeVoice(amp, bus, opts.dry ?? 0.88, opts.wet ?? 0.30);
  const nodes = [osc1, osc2, osc2Gain, filter, amp, ...sends];

  osc1.onended = () => disconnectAll(nodes);
  osc1.start(t0);
  osc2.start(t0);
  osc1.stop(t0 + d + 0.03);
  osc2.stop(t0 + d + 0.03);
}

function playSlackKeyGuitar(ctx, bus, time, midi, dur, vel, opts = {}) {
  const t0 = safeTime(ctx, time);
  const d = safeDur(dur);
  const v = clamp(vel, 0.01, 1.0);
  const freq = midiToFreq(midi);

  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const osc2Gain = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  const amp = ctx.createGain();

  osc1.type = 'triangle';
  osc2.type = 'sine';
  osc1.frequency.setValueAtTime(freq, t0);
  osc2.frequency.setValueAtTime(safeFreq(freq * 2), t0);
  osc2Gain.gain.setValueAtTime(0.18, t0);

  filter.type = 'lowpass';
  filter.Q.setValueAtTime(1.1, t0);
  filter.frequency.setValueAtTime(safeFreq(freq * 4.2), t0);
  filter.frequency.exponentialRampToValueAtTime(safeFreq(freq * 1.3), t0 + Math.min(0.13, d * 0.5));

  const peak = safeGain(v * 0.21);
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.linearRampToValueAtTime(peak, t0 + 0.008);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + d);

  osc1.connect(filter);
  osc2.connect(osc2Gain);
  osc2Gain.connect(filter);
  filter.connect(amp);

  const sends = routeVoice(amp, bus, opts.dry ?? 0.85, opts.wet ?? 0.34);
  const nodes = [osc1, osc2, osc2Gain, filter, amp, ...sends];

  osc1.onended = () => disconnectAll(nodes);
  osc1.start(t0);
  osc2.start(t0);
  osc1.stop(t0 + d + 0.03);
  osc2.stop(t0 + d + 0.03);
}

function playRhodesChord(ctx, bus, time, midis, dur, vel) {
  const t0 = safeTime(ctx, time);
  const d = safeDur(dur);
  const v = clamp(vel, 0.01, 1.0);
  const perNote = safeGain((v * 0.26) / Math.max(1, Math.sqrt(midis.length)));

  // Share one static chord lowpass filter across all voices in the chord
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(2400, t0);
  filter.Q.setValueAtTime(0.7, t0);
  routeVoice(filter, bus, 0.80, 0.38);

  const lastIdx = midis.length - 1;
  for (let i = 0; i < midis.length; i += 1) {
    const freq = midiToFreq(midis[i]);
    const onset = t0 + i * 0.011;
    const osc = ctx.createOscillator();
    const tine = ctx.createOscillator();
    const tineGain = ctx.createGain();
    const amp = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, onset);

    tine.type = 'triangle';
    tine.frequency.setValueAtTime(safeFreq(freq * 3), onset);
    tineGain.gain.setValueAtTime(0.14, onset);
    tineGain.gain.exponentialRampToValueAtTime(0.0001, onset + Math.min(0.18, d * 0.35));

    amp.gain.setValueAtTime(0.0001, onset);
    amp.gain.linearRampToValueAtTime(perNote, onset + 0.028);
    amp.gain.exponentialRampToValueAtTime(safeGain(perNote * 0.55), onset + d * 0.65);
    amp.gain.exponentialRampToValueAtTime(0.0001, onset + d);

    osc.connect(amp);
    tine.connect(tineGain);
    tineGain.connect(amp);
    amp.connect(filter);

    const nodes = i === lastIdx ? [osc, tine, tineGain, amp, filter] : [osc, tine, tineGain, amp];
    osc.onended = () => disconnectAll(nodes);
    osc.start(onset);
    tine.start(onset);
    osc.stop(onset + d + 0.04);
    tine.stop(onset + d + 0.04);
  }
}

function playFeltPianoCelesta(ctx, bus, time, midis, dur, vel, celestaMix = 0.22) {
  const t0 = safeTime(ctx, time);
  const d = safeDur(dur);
  const v = clamp(vel, 0.01, 1.0);
  const perNote = safeGain((v * 0.25) / Math.max(1, Math.sqrt(midis.length)));

  for (let i = 0; i < midis.length; i += 1) {
    const freq = midiToFreq(midis[i]);
    const onset = t0 + i * 0.015;
    const osc = ctx.createOscillator();
    const bell = ctx.createOscillator();
    const bellGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const amp = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, onset);

    bell.type = 'sine';
    bell.frequency.setValueAtTime(safeFreq(freq * 2), onset);
    bellGain.gain.setValueAtTime(safeGain(celestaMix), onset);
    bellGain.gain.exponentialRampToValueAtTime(0.0001, onset + Math.min(0.32, d * 0.45));

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2600, onset);
    filter.Q.setValueAtTime(0.6, onset);

    amp.gain.setValueAtTime(0.0001, onset);
    amp.gain.linearRampToValueAtTime(perNote, onset + 0.018);
    amp.gain.exponentialRampToValueAtTime(safeGain(perNote * 0.35), onset + d * 0.6);
    amp.gain.exponentialRampToValueAtTime(0.0001, onset + d);

    osc.connect(filter);
    bell.connect(bellGain);
    bellGain.connect(filter);
    filter.connect(amp);

    const sends = routeVoice(amp, bus, 0.76, 0.48);
    const nodes = [osc, bell, bellGain, filter, amp, ...sends];

    osc.onended = () => disconnectAll(nodes);
    osc.start(onset);
    bell.start(onset);
    osc.stop(onset + d + 0.04);
    bell.stop(onset + d + 0.04);
  }
}

function playNylonHarp(ctx, bus, time, midi, dur, vel) {
  const t0 = safeTime(ctx, time);
  const d = safeDur(dur);
  const v = clamp(vel, 0.01, 1.0);
  const freq = midiToFreq(midi);

  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const osc2Gain = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  const amp = ctx.createGain();

  osc1.type = 'triangle';
  osc2.type = 'sine';
  osc1.frequency.setValueAtTime(freq, t0);
  osc2.frequency.setValueAtTime(safeFreq(freq * 2), t0);
  osc2Gain.gain.setValueAtTime(0.16, t0);
  osc2Gain.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.min(0.22, d * 0.5));

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(safeFreq(freq * 4.5), t0);
  filter.frequency.exponentialRampToValueAtTime(safeFreq(freq * 1.35), t0 + Math.min(0.18, d * 0.5));

  const peak = safeGain(v * 0.21);
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.linearRampToValueAtTime(peak, t0 + 0.005);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + d);

  osc1.connect(filter);
  osc2.connect(osc2Gain);
  osc2Gain.connect(filter);
  filter.connect(amp);

  const sends = routeVoice(amp, bus, 0.78, 0.46);
  const nodes = [osc1, osc2, osc2Gain, filter, amp, ...sends];

  osc1.onended = () => disconnectAll(nodes);
  osc1.start(t0);
  osc2.start(t0);
  osc1.stop(t0 + d + 0.03);
  osc2.stop(t0 + d + 0.03);
}

function playFluteLead(ctx, bus, noiseBuf, time, midi, dur, vel, opts = {}) {
  const t0 = safeTime(ctx, time);
  const d = safeDur(dur);
  const v = clamp(vel, 0.01, 1.0);
  const freq = midiToFreq(midi);

  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const osc2Gain = ctx.createGain();
  const vibLfo = ctx.createOscillator();
  const vibGain = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  const amp = ctx.createGain();

  osc1.type = 'sine';
  osc2.type = 'triangle';
  osc2Gain.gain.setValueAtTime(opts.warmth ?? 0.16, t0);

  const slideFrom = Number.isFinite(opts.slideFromMidi) ? midiToFreq(opts.slideFromMidi) : null;
  if (slideFrom) {
    osc1.frequency.setValueAtTime(slideFrom, t0);
    osc1.frequency.exponentialRampToValueAtTime(freq, t0 + 0.065);
    osc2.frequency.setValueAtTime(slideFrom, t0);
    osc2.frequency.exponentialRampToValueAtTime(freq, t0 + 0.065);
  } else {
    osc1.frequency.setValueAtTime(freq, t0);
    osc2.frequency.setValueAtTime(freq, t0);
  }

  // Gentle delayed vibrato
  vibLfo.type = 'sine';
  vibLfo.frequency.setValueAtTime(opts.vibRate || 5.0, t0);
  vibGain.gain.setValueAtTime(0.0001, t0);
  vibGain.gain.linearRampToValueAtTime(freq * (opts.vibDepth || 0.0055), t0 + Math.min(0.28, d * 0.5));
  vibLfo.connect(vibGain);
  vibGain.connect(osc1.frequency);
  vibGain.connect(osc2.frequency);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(safeFreq(freq * 3.4), t0);
  filter.Q.setValueAtTime(0.7, t0);

  const peak = safeGain(v * 0.22);
  const atk = Math.min(0.055, d * 0.25);
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.linearRampToValueAtTime(peak, t0 + atk);
  amp.gain.setValueAtTime(peak, t0 + Math.max(atk, d * 0.72));
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + d);

  osc1.connect(filter);
  osc2.connect(osc2Gain);
  osc2Gain.connect(filter);
  filter.connect(amp);

  const nodes = [osc1, osc2, osc2Gain, vibLfo, vibGain, filter, amp];

  // Optional breathy air layer
  const breathAmt = opts.breath ?? 0.08;
  let breathSrc = null;
  if (noiseBuf && breathAmt > 0.001) {
    breathSrc = ctx.createBufferSource();
    breathSrc.buffer = noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(safeFreq(freq * 2.0), t0);
    bp.Q.setValueAtTime(3.5, t0);
    const bGain = ctx.createGain();
    bGain.gain.setValueAtTime(0.0001, t0);
    bGain.gain.linearRampToValueAtTime(safeGain(v * breathAmt * 0.14), t0 + atk);
    bGain.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
    breathSrc.connect(bp);
    bp.connect(bGain);
    bGain.connect(amp);
    nodes.push(breathSrc, bp, bGain);
  }

  const sends = routeVoice(amp, bus, opts.dry ?? 0.76, opts.wet ?? 0.48);
  nodes.push(...sends);

  osc1.onended = () => disconnectAll(nodes);
  osc1.start(t0);
  osc2.start(t0);
  vibLfo.start(t0);
  if (breathSrc) breathSrc.start(t0);

  const stopT = t0 + d + 0.04;
  osc1.stop(stopT);
  osc2.stop(stopT);
  vibLfo.stop(stopT);
  if (breathSrc) breathSrc.stop(stopT);
}

function playBass(ctx, bus, time, midi, dur, vel, style = 'upright') {
  const t0 = safeTime(ctx, time);
  const d = safeDur(dur);
  const v = clamp(vel, 0.01, 1.0);
  const freq = midiToFreq(midi);

  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const osc2Gain = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  const amp = ctx.createGain();

  filter.type = 'lowpass';

  if (style === 'cello') {
    osc1.type = 'sawtooth';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, t0);
    osc2.frequency.setValueAtTime(safeFreq(freq * 1.002), t0);
    osc2Gain.gain.setValueAtTime(0.55, t0);
    filter.frequency.setValueAtTime(560, t0);
    filter.Q.setValueAtTime(1.1, t0);

    const peak = safeGain(v * 0.25);
    const atk = Math.min(0.14, d * 0.28);
    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.linearRampToValueAtTime(peak, t0 + atk);
    amp.gain.setValueAtTime(safeGain(peak * 0.85), t0 + Math.max(atk, d * 0.75));
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
  } else if (style === 'island') {
    osc1.type = 'sine';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, t0);
    osc2.frequency.setValueAtTime(freq, t0);
    osc2Gain.gain.setValueAtTime(0.28, t0);
    filter.frequency.setValueAtTime(420, t0);
    filter.Q.setValueAtTime(0.7, t0);

    const peak = safeGain(v * 0.34);
    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.linearRampToValueAtTime(peak, t0 + 0.012);
    amp.gain.exponentialRampToValueAtTime(safeGain(peak * 0.45), t0 + d * 0.55);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
  } else if (style === 'canyon') {
    osc1.type = 'triangle';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(freq, t0);
    osc2.frequency.setValueAtTime(safeFreq(freq * 0.5), t0);
    osc2Gain.gain.setValueAtTime(0.42, t0);
    filter.frequency.setValueAtTime(460, t0);
    filter.Q.setValueAtTime(0.8, t0);

    const peak = safeGain(v * 0.30);
    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.linearRampToValueAtTime(peak, t0 + 0.025);
    amp.gain.exponentialRampToValueAtTime(safeGain(peak * 0.55), t0 + d * 0.65);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
  } else {
    // 'upright' plucked acoustic bass
    osc1.type = 'triangle';
    osc2.type = 'sine';
    osc1.frequency.setValueAtTime(freq, t0);
    osc2.frequency.setValueAtTime(freq, t0);
    osc2Gain.gain.setValueAtTime(0.45, t0);
    filter.frequency.setValueAtTime(safeFreq(freq * 4.2), t0);
    filter.frequency.exponentialRampToValueAtTime(safeFreq(Math.max(220, freq * 1.6)), t0 + 0.09);
    filter.Q.setValueAtTime(1.0, t0);

    const peak = safeGain(v * 0.32);
    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.linearRampToValueAtTime(peak, t0 + 0.008);
    amp.gain.exponentialRampToValueAtTime(safeGain(peak * 0.35), t0 + d * 0.5);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
  }

  osc1.connect(filter);
  osc2.connect(osc2Gain);
  osc2Gain.connect(filter);
  filter.connect(amp);

  const wetAmt = style === 'cello' ? 0.24 : style === 'canyon' ? 0.20 : 0.10;
  const sends = routeVoice(amp, bus, 0.94, wetAmt);
  const nodes = [osc1, osc2, osc2Gain, filter, amp, ...sends];

  osc1.onended = () => disconnectAll(nodes);
  osc1.start(t0);
  osc2.start(t0);
  osc1.stop(t0 + d + 0.04);
  osc2.stop(t0 + d + 0.04);
}

function playShaker(ctx, bus, noiseBuf, time, vel, brightness = 6200) {
  if (!noiseBuf) return;
  const t0 = safeTime(ctx, time);
  const v = clamp(vel, 0.01, 1.0);
  const d = 0.048;

  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(safeFreq(brightness), t0);
  bp.Q.setValueAtTime(2.2, t0);

  const amp = ctx.createGain();
  const peak = safeGain(v * 0.11);
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.linearRampToValueAtTime(peak, t0 + 0.006);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + d);

  src.connect(bp);
  bp.connect(amp);

  const sends = routeVoice(amp, bus, 0.86, 0.18);
  const nodes = [src, bp, amp, ...sends];

  src.onended = () => disconnectAll(nodes);
  src.start(t0);
  src.stop(t0 + d + 0.02);
}

function playBrushPulse(ctx, bus, noiseBuf, time, vel) {
  if (!noiseBuf) return;
  const t0 = safeTime(ctx, time);
  const v = clamp(vel, 0.01, 1.0);
  const d = 0.095;

  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(2600, t0);
  bp.Q.setValueAtTime(1.4, t0);

  const amp = ctx.createGain();
  const peak = safeGain(v * 0.085);
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.linearRampToValueAtTime(peak, t0 + 0.022);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + d);

  src.connect(bp);
  bp.connect(amp);

  const sends = routeVoice(amp, bus, 0.78, 0.30);
  const nodes = [src, bp, amp, ...sends];

  src.onended = () => disconnectAll(nodes);
  src.start(t0);
  src.stop(t0 + d + 0.02);
}

function playGlockenspiel(ctx, bus, time, midi, dur, vel) {
  const t0 = safeTime(ctx, time);
  const d = safeDur(dur);
  const v = clamp(vel, 0.01, 1.0);
  const freq = midiToFreq(midi);

  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const osc2Gain = ctx.createGain();
  const amp = ctx.createGain();

  osc1.type = 'sine';
  osc1.frequency.setValueAtTime(freq, t0);

  osc2.type = 'sine';
  osc2.frequency.setValueAtTime(safeFreq(freq * 3), t0);
  osc2Gain.gain.setValueAtTime(0.16, t0);
  osc2Gain.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.min(0.24, d * 0.4));

  const peak = safeGain(v * 0.22);
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.linearRampToValueAtTime(peak, t0 + 0.004);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + d);

  osc1.connect(amp);
  osc2.connect(osc2Gain);
  osc2Gain.connect(amp);

  const sends = routeVoice(amp, bus, 0.80, 0.45);
  const nodes = [osc1, osc2, osc2Gain, amp, ...sends];

  osc1.onended = () => disconnectAll(nodes);
  osc1.start(t0);
  osc2.start(t0);
  osc1.stop(t0 + d + 0.03);
  osc2.stop(t0 + d + 0.03);
}

// --- Course-Keyed Musical Celebration Stingers ---

const STINGER_PALETTES = {
  riverfront: {
    par: [69, 74],                          // A4 -> D5
    birdie: [74, 78, 81],                   // D5 - F#5 - A5
    eagle: [74, 78, 81, 85, 88],            // Dmaj9 ascending
    ace: [74, 78, 81, 85, 86, 90],          // Soaring Dmaj9 -> F#6
    aceChime: [86, 98],                     // D6 + D7 shimmer
    roundChord: [62, 66, 69, 73, 76],       // Dmaj9 swell
    parked: [81, 86],                       // A5 -> D6 crystalline chime
    throwIn: [69, 74, 78, 81, 86],          // A4 -> D6 soaring flourish
    streak: [74, 78, 86],                   // D5 - F#5 - D6 bright rising motif
    starWin: [74, 78, 81, 83, 86, 90],      // D5 - F#5 - A5 - B5 - D6 - F#6 fanfare
  },
  mall: {
    par: [79, 84],                          // G5 -> C6
    birdie: [72, 76, 79],                   // C5 - E5 - G5
    eagle: [72, 76, 79, 83, 86],            // Cmaj9 ascending
    ace: [72, 76, 79, 83, 84, 88],          // Soaring Cmaj9 -> E6
    aceChime: [84, 96],                     // C6 + C7 shimmer
    roundChord: [60, 64, 67, 71, 74],       // Cmaj9 swell
    parked: [79, 84],                       // G5 -> C6 crystalline chime
    throwIn: [67, 72, 76, 79, 84],          // G4 -> C6 chamber flourish
    streak: [72, 76, 84],                   // C5 - E5 - C6 bright rising motif
    starWin: [72, 76, 79, 81, 84, 88],      // C5 - E5 - G5 - A5 - C6 - E6 chamber fanfare
  },
  park: {
    par: [76, 81],                          // E5 -> A5
    birdie: [69, 73, 76],                   // A4 - C#5 - E5
    eagle: [69, 73, 76, 80, 83],            // Amaj9 ascending
    ace: [69, 73, 76, 80, 81, 85],          // Soaring Amaj9 -> C#6
    aceChime: [81, 93],                     // A5 + A6 shimmer
    roundChord: [57, 61, 64, 68, 71],       // Amaj9 swell
    parked: [76, 81],                       // E5 -> A5 music box chime
    throwIn: [64, 69, 73, 76, 81],          // E4 -> A5 flourish
    streak: [69, 73, 81],                   // A4 - C#5 - A5
    starWin: [69, 73, 76, 78, 81, 85],      // A4 - C#5 - E5 - F#5 - A5 - C#6 fanfare
  },
};

const VALID_STINGER_KINDS = new Set([
  'ace', 'eagle', 'birdie', 'par', 'round_complete',
  'parked', 'throw_in', 'streak', 'star_win',
]);

function triggerCourseStinger(ctx, bus, noiseBuf, courseId, kind) {
  const id = STINGER_PALETTES[courseId] ? courseId : 'riverfront';
  const pal = STINGER_PALETTES[id];
  const now = safeTime(ctx, ctx.currentTime) + 0.015;

  const playNote = (midi, t, dur, vel) => {
    if (id === 'mall') {
      playNylonHarp(ctx, bus, t, midi, dur, vel);
      playGlockenspiel(ctx, bus, t, midi, dur * 0.9, vel * 0.45);
    } else if (id === 'park') {
      playGlockenspiel(ctx, bus, t, midi, dur, vel * 0.8);
      playNylonHarp(ctx, bus, t, midi - 12, dur, vel * 0.5);
    } else {
      playAcousticGuitar(ctx, bus, t, midi - 12, dur * 1.05, vel * 0.80, { dry: 0.86, wet: 0.34 });
      playGlockenspiel(ctx, bus, t, midi, dur, vel * 0.70);
    }
  };

  if (kind === 'par') {
    playNote(pal.par[0], now, 0.38, 0.62);
    playNote(pal.par[1], now + 0.16, 0.65, 0.72);
    return;
  }

  if (kind === 'birdie') {
    for (let i = 0; i < pal.birdie.length; i += 1) {
      playNote(pal.birdie[i], now + i * 0.10, 0.72, 0.72 + i * 0.05);
    }
    return;
  }

  if (kind === 'eagle') {
    for (let i = 0; i < pal.eagle.length; i += 1) {
      playNote(pal.eagle[i], now + i * 0.095, 0.90, 0.74 + i * 0.04);
    }
    playGlockenspiel(ctx, bus, now + pal.eagle.length * 0.095, pal.eagle[pal.eagle.length - 1], 0.95, 0.60);
    return;
  }

  if (kind === 'ace') {
    for (let i = 0; i < pal.ace.length; i += 1) {
      playNote(pal.ace[i], now + i * 0.085, 1.05, 0.78 + i * 0.03);
    }
    const chimeT = now + pal.ace.length * 0.085;
    playGlockenspiel(ctx, bus, chimeT, pal.aceChime[0], 1.25, 0.78);
    playGlockenspiel(ctx, bus, chimeT + 0.03, pal.aceChime[1], 1.35, 0.58);
    return;
  }

  if (kind === 'round_complete') {
    for (let i = 0; i < pal.roundChord.length; i += 1) {
      playNote(pal.roundChord[i], now + i * 0.075, 1.45, 0.72);
    }
    if (id === 'mall' || id === 'park') {
      playFeltPianoCelesta(ctx, bus, now + 0.12, pal.roundChord, 1.65, 0.72, 0.42);
    } else {
      playRhodesChord(ctx, bus, now + 0.10, pal.roundChord, 1.65, 0.68);
    }
    return;
  }

  if (kind === 'parked') {
    playGlockenspiel(ctx, bus, now, pal.parked[0], 0.45, 0.64);
    playGlockenspiel(ctx, bus, now + 0.11, pal.parked[1], 0.78, 0.76);
    playNote(pal.parked[1] - 12, now + 0.11, 0.62, 0.48);
    return;
  }

  if (kind === 'throw_in') {
    for (let i = 0; i < pal.throwIn.length; i += 1) {
      playNote(pal.throwIn[i], now + i * 0.075, 0.95, 0.74 + i * 0.04);
    }
    const top = pal.throwIn[pal.throwIn.length - 1];
    playGlockenspiel(ctx, bus, now + pal.throwIn.length * 0.075, top, 1.10, 0.72);
    playGlockenspiel(ctx, bus, now + pal.throwIn.length * 0.075 + 0.04, top + 12, 1.05, 0.46);
    return;
  }

  if (kind === 'streak') {
    const offsets = [0, 0.09, 0.20];
    const vels = [0.68, 0.74, 0.84];
    for (let i = 0; i < pal.streak.length; i += 1) {
      playNote(pal.streak[i], now + offsets[i], i === 2 ? 0.80 : 0.36, vels[i]);
    }
    playGlockenspiel(ctx, bus, now + offsets[2], pal.streak[2], 0.85, 0.62);
    return;
  }

  if (kind === 'star_win') {
    // Rich triumphant fanfare cadence over a warm resolving course-keyed chord swell
    const fanfareOffsets = [0, 0.11, 0.22, 0.36, 0.50, 0.66];
    for (let i = 0; i < pal.starWin.length; i += 1) {
      const isFinal = i === pal.starWin.length - 1;
      playNote(pal.starWin[i], now + fanfareOffsets[i], isFinal ? 1.55 : 0.65, isFinal ? 0.86 : 0.74 + i * 0.02);
    }
    const resolveT = now + 0.50;
    if (id === 'mall' || id === 'park') {
      playFeltPianoCelesta(ctx, bus, resolveT, pal.roundChord, 1.85, 0.76, 0.46);
    } else {
      playRhodesChord(ctx, bus, resolveT, pal.roundChord, 1.85, 0.72);
    }
    playGlockenspiel(ctx, bus, now + 0.66, pal.aceChime[0], 1.45, 0.78);
    playGlockenspiel(ctx, bus, now + 0.71, pal.aceChime[1], 1.55, 0.56);
  }
}

// --- 4 Distinct 16-Bar Compositions (A-A'-B-A) ---

// Helper: chord definitions & space settings per course
const COURSE_SPACE = {
  riverfront: { delayL: 0.22, delayR: 0.30, feedback: 0.26, dampFreq: 2400, wetReturn: 0.28, swing: 0.2 },
  mall: { delayL: 0.31, delayR: 0.43, feedback: 0.42, dampFreq: 2600, wetReturn: 0.42, swing: 0.03 },
  park: { delayL: 0.37, delayR: 0.52, feedback: 0.46, dampFreq: 2000, wetReturn: 0.46, swing: 0.1 },
  menu: { delayL: 0.27, delayR: 0.37, feedback: 0.35, dampFreq: 2800, wetReturn: 0.34, swing: 0.08 },
};

const COURSE_AMBIENCE = {
  // City air off the river: a low, slow wash.
  riverfront: { baseFreq: 300, windFreqSpan: 240, q: 1.4, baseGain: 0.014, surfRate: 0.07, surfDepth: 60, crickets: false },
  // Indoors: only the hum of the air handling.
  mall: { baseFreq: 170, windFreqSpan: 40, q: 1.1, baseGain: 0.006, surfRate: 0.04, surfDepth: 8, crickets: false },
  // The old park: wind through the woods, and crickets coming up at dusk.
  park: { baseFreq: 260, windFreqSpan: 280, q: 1.2, baseGain: 0.016, surfRate: 0.05, surfDepth: 50, crickets: true },
  menu: { baseFreq: 380, windFreqSpan: 240, q: 1.5, baseGain: 0.008, surfRate: 0.10, surfDepth: 25, crickets: false },
};

function phraseDynamics(bar, step) {
  // Deterministic musical phrasing: gentle downbeat weight, 4-bar arch, warm B-section lift
  const barInPhrase = bar % 4;
  const arch = barInPhrase === 0 ? 0.96 : barInPhrase === 1 ? 1.02 : barInPhrase === 2 ? 1.05 : 0.97;
  const sectionLift = bar >= 8 && bar < 12 ? 1.07 : bar === 7 && step >= 8 ? 1.04 : 1.0;
  const beatWeight = step === 0 ? 1.04 : step === 8 ? 1.02 : step % 2 === 1 ? 0.94 : 0.99;
  const micro = 1 + Math.sin(bar * 7.3 + step * 2.1) * 0.02;
  return clamp(arch * sectionLift * beatWeight * micro, 0.85, 1.14);
}

function playCricketShimmer(ctx, dest, time, vel) {
  const t0 = safeTime(ctx, time);
  const v = clamp(vel, 0.005, 0.2);
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(4280, t0);
  osc.frequency.linearRampToValueAtTime(4340, t0 + 0.045);

  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.linearRampToValueAtTime(safeGain(v * 0.06), t0 + 0.008);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.055);

  osc.connect(amp);
  amp.connect(dest);
  osc.onended = () => disconnectAll([osc, amp]);
  osc.start(t0);
  osc.stop(t0 + 0.07);
}

const VALID_UI_CLICK_KINDS = new Set(['tick', 'disc', 'mode']);

function triggerUiClick(ctx, dest, noiseBuf, kind, level = 1.0) {
  const t0 = safeTime(ctx, ctx.currentTime);
  const scale = clamp(level, 0.05, 1.0);

  if (kind === 'tick') {
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(640, t0);
    osc.frequency.exponentialRampToValueAtTime(410, t0 + 0.014);
    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.linearRampToValueAtTime(safeGain(0.11 * scale), t0 + 0.003);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.036);
    osc.connect(amp);
    amp.connect(dest);
    osc.onended = () => disconnectAll([osc, amp]);
    osc.start(t0);
    osc.stop(t0 + 0.045);
    return;
  }

  if (kind === 'disc') {
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(920, t0);
    osc.frequency.exponentialRampToValueAtTime(660, t0 + 0.022);
    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.linearRampToValueAtTime(safeGain(0.14 * scale), t0 + 0.003);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.050);
    osc.connect(amp);
    amp.connect(dest);
    const nodes = [osc, amp];

    let src = null;
    if (noiseBuf) {
      src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2400, t0);
      bp.Q.setValueAtTime(2.5, t0);
      const nAmp = ctx.createGain();
      nAmp.gain.setValueAtTime(0.0001, t0);
      nAmp.gain.linearRampToValueAtTime(safeGain(0.09 * scale), t0 + 0.002);
      nAmp.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.024);
      src.connect(bp);
      bp.connect(nAmp);
      nAmp.connect(dest);
      nodes.push(src, bp, nAmp);
    }

    osc.onended = () => disconnectAll(nodes);
    osc.start(t0);
    if (src) src.start(t0);
    osc.stop(t0 + 0.058);
    if (src) src.stop(t0 + 0.032);
    return;
  }

  if (kind === 'mode') {
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, t0); // D5
    osc.frequency.setValueAtTime(880.0, t0 + 0.026); // A5
    amp.gain.setValueAtTime(0.0001, t0);
    amp.gain.linearRampToValueAtTime(safeGain(0.11 * scale), t0 + 0.005);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.064);
    osc.connect(amp);
    amp.connect(dest);
    osc.onended = () => disconnectAll([osc, amp]);
    osc.start(t0);
    osc.stop(t0 + 0.072);
  }
}

const TIME_OF_DAY_TONE = {
  day: { masterLP: 6400, wetReturn: 0.28, wetOffset: 0.0 },
  sunset: { masterLP: 4600, wetReturn: 0.38, wetOffset: 0.10 },
  glow: { masterLP: 3400, wetReturn: 0.48, wetOffset: 0.20 },
};

function indexMelody(entries) {
  const bySlot = new Array(TOTAL_STEPS);
  for (let i = 0; i < entries.length; i += 1) {
    const e = entries[i];
    const slot = e[0] * STEPS_PER_BAR + e[1];
    let bucket = bySlot[slot];
    if (!bucket) {
      bucket = [];
      bySlot[slot] = bucket;
    }
    bucket.push(e);
  }
  return bySlot;
}

// MENU — "Golden Fairway" (G Major, 78 BPM, 16 bars: Warm Acoustic Prelude)
// A: Gmaj7 | Em9 | Cmaj9 | D6/9
// A': Gmaj7 | Em9 | Cmaj9 | D6/9
// B: Am9 | Bm7 | Cmaj9 | D9sus4
// A: Gmaj7 | Em9 | Cmaj9 | D6/9
const MENU_CHORDS = [
  // A (0-3)
  { bass: 43, harp: [55, 59, 62, 66, 71, 66, 62, 59], pad: [55, 59, 62, 66] }, // Gmaj7
  { bass: 40, harp: [52, 55, 59, 62, 66, 62, 59, 55], pad: [52, 55, 59, 66] }, // Em9
  { bass: 48, harp: [55, 60, 62, 64, 67, 64, 62, 60], pad: [55, 60, 64, 71] }, // Cmaj9
  { bass: 38, harp: [50, 57, 59, 62, 64, 62, 59, 57], pad: [50, 57, 59, 64] }, // D6/9
  // A' (4-7)
  { bass: 43, harp: [55, 59, 62, 66, 71, 66, 62, 59], pad: [55, 59, 62, 66] },
  { bass: 40, harp: [52, 55, 59, 62, 66, 62, 59, 55], pad: [52, 55, 59, 66] },
  { bass: 48, harp: [55, 60, 62, 64, 67, 64, 62, 60], pad: [55, 60, 64, 71] },
  { bass: 38, harp: [50, 57, 59, 62, 64, 62, 59, 57], pad: [50, 57, 59, 64] },
  // B (8-11)
  { bass: 45, harp: [57, 60, 64, 67, 71, 67, 64, 60], pad: [57, 60, 64, 71] }, // Am9
  { bass: 47, harp: [59, 62, 66, 69, 74, 69, 66, 62], pad: [59, 62, 66, 69] }, // Bm7
  { bass: 48, harp: [55, 60, 64, 67, 71, 67, 64, 60], pad: [55, 60, 64, 71] }, // Cmaj9
  { bass: 38, harp: [50, 55, 57, 60, 64, 60, 57, 55], pad: [50, 55, 60, 64] }, // D9sus4
  // A (12-15)
  { bass: 43, harp: [55, 59, 62, 66, 71, 66, 62, 59], pad: [55, 59, 62, 66] },
  { bass: 40, harp: [52, 55, 59, 62, 66, 62, 59, 55], pad: [52, 55, 59, 66] },
  { bass: 48, harp: [55, 60, 62, 64, 67, 64, 62, 60], pad: [55, 60, 64, 71] },
  { bass: 38, harp: [50, 57, 59, 62, 64, 62, 59, 57], pad: [50, 57, 59, 64] },
];

const MENU_MELODY = [
  // A (serene golden prelude)
  [0, 2, 74, 6, 0.66], [0, 10, 71, 6, 0.62],
  [1, 0, 76, 6, 0.68], [1, 8, 74, 6, 0.64],
  [2, 2, 71, 4, 0.66], [2, 6, 74, 4, 0.68], [2, 10, 79, 6, 0.72],
  [3, 0, 78, 8, 0.66], [3, 10, 74, 4, 0.60],
  // A' (warm upper sparkle)
  [4, 2, 79, 6, 0.72], [4, 10, 78, 6, 0.68],
  [5, 0, 76, 6, 0.70], [5, 8, 74, 6, 0.66],
  [6, 2, 76, 4, 0.70], [6, 6, 79, 4, 0.74], [6, 10, 83, 6, 0.76],
  [7, 0, 81, 10, 0.70],
  // B (pastoral swell)
  [8, 0, 79, 6, 0.74], [8, 8, 76, 6, 0.68],
  [9, 0, 78, 6, 0.74], [9, 8, 81, 6, 0.76],
  [10, 0, 83, 6, 0.78], [10, 8, 79, 6, 0.72],
  [11, 0, 76, 8, 0.70], [11, 10, 74, 4, 0.64],
  // A (peaceful resolve)
  [12, 2, 74, 6, 0.68], [12, 10, 71, 6, 0.64],
  [13, 0, 76, 6, 0.68], [13, 8, 74, 6, 0.64],
  [14, 2, 71, 4, 0.66], [14, 6, 74, 4, 0.68], [14, 10, 76, 6, 0.70],
  [15, 0, 74, 12, 0.68],
];

const MENU_MELODY_MAP = indexMelody(MENU_MELODY);
const MENU_FLUTE_OPTS = {
  breath: 0.06,
  vibRate: 4.6,
  vibDepth: 0.0045,
  warmth: 0.12,
  dry: 0.74,
  wet: 0.50,
};

function scheduleMenuStep(ctx, bus, noiseBuf, bar, step, t, stepDur) {
  const ch = MENU_CHORDS[bar];
  const isB = bar >= 8 && bar < 12;

  // Cascading acoustic-harp arpeggios
  if (step % 2 === 0) {
    const idx = step / 2;
    const midi = ch.harp[idx % ch.harp.length];
    playNylonHarp(ctx, bus, t, midi, stepDur * 5.2, idx === 0 ? 0.60 : 0.46);
  }

  // Warm Rhodes electric-piano chords
  if (step === 0) {
    playRhodesChord(ctx, bus, t, ch.pad, stepDur * 13.0, isB ? 0.62 : 0.50);
  } else if (step === 8 && (bar >= 4 && bar < 12)) {
    playGlockenspiel(ctx, bus, t, ch.pad[3] + 12, stepDur * 6.0, 0.30);
  }

  // Soft warm upright bass
  if (step === 0) {
    playBass(ctx, bus, t, ch.bass, stepDur * 12.0, 0.66, 'upright');
  }

  // Whisper-soft brush pulse
  if (step === 4 || step === 12) {
    playBrushPulse(ctx, bus, noiseBuf, t, 0.36);
  }

  // Serene flute prelude melody (O(1) slot lookup)
  const notes = MENU_MELODY_MAP[bar * STEPS_PER_BAR + step];
  if (notes) {
    for (let i = 0; i < notes.length; i += 1) {
      const m = notes[i];
      playFluteLead(ctx, bus, noiseBuf, t, m[2], stepDur * m[3], m[4], MENU_FLUTE_OPTS);
    }
  }
}

// Course songs. Each is A A' B A over 16 bars, built from a
// four-bar A progression, a four-bar B progression and a melody motif for each.
function buildSong(progA, progB, motifA, motifB, liftA = 0) {
  const chords = [...progA, ...progA, ...progB, ...progA];
  const melody = [];
  const add = (motif, startBar, shift = 0, velScale = 1) => {
    for (const [b, st, midi, dur, vel = 0.7] of motif) melody.push([startBar + b, st, midi + shift, dur, vel * velScale]);
  };
  add(motifA, 0, 0, 0.92);
  add(motifA, 4, liftA, 1.0);
  add(motifB, 8, 0, 1.04);
  add(motifA, 12, 0, 0.94);
  return { chords, melody: indexMelody(melody) };
}

function playMelodyStep(melodyMap, bar, step, fn) {
  const notes = melodyMap[bar * STEPS_PER_BAR + step];
  if (!notes) return;
  for (let i = 0; i < notes.length; i += 1) {
    const m = notes[i];
    fn(m[2], m[3], m[4]);
  }
}

// THE MALL — "Upper Level" (D major, 76 BPM): felt piano, harp arpeggios,
// cello and a breathy flute, like the music under a skylight.
const MALL_SONG = buildSong(
  [
    { bass: 38, harp: [50, 57, 62, 66, 69, 66, 62, 57] }, // D
    { bass: 35, harp: [47, 54, 59, 62, 66, 62, 59, 54] }, // Bm
    { bass: 43, harp: [55, 59, 62, 67, 71, 67, 62, 59] }, // G
    { bass: 45, harp: [57, 61, 64, 69, 73, 69, 64, 61] }, // A
  ],
  [
    { bass: 40, harp: [52, 55, 59, 64, 67, 64, 59, 55] }, // Em
    { bass: 43, harp: [55, 59, 62, 67, 71, 67, 62, 59] }, // G
    { bass: 42, harp: [54, 57, 62, 66, 69, 66, 62, 57] }, // D/F#
    { bass: 45, harp: [57, 62, 64, 69, 74, 69, 64, 62] }, // Asus4
  ],
  [
    [0, 0, 78, 8, 0.72], [0, 8, 76, 4, 0.66], [0, 12, 74, 4, 0.64],
    [1, 0, 74, 6, 0.68], [1, 8, 71, 8, 0.64],
    [2, 0, 74, 4, 0.7], [2, 4, 79, 4, 0.74], [2, 8, 78, 8, 0.72],
    [3, 0, 76, 12, 0.7],
  ],
  [
    [0, 0, 71, 4, 0.7], [0, 4, 74, 4, 0.72], [0, 8, 76, 8, 0.76],
    [1, 0, 79, 6, 0.8], [1, 8, 78, 4, 0.74], [1, 12, 76, 4, 0.7],
    [2, 0, 78, 8, 0.76], [2, 8, 74, 8, 0.7],
    [3, 0, 76, 6, 0.72], [3, 8, 73, 8, 0.68],
  ]
);

function scheduleMallStep(ctx, bus, noiseBuf, bar, step, t, stepDur) {
  const ch = MALL_SONG.chords[bar];
  if (step % 2 === 0) {
    const idx = step / 2;
    playNylonHarp(ctx, bus, t, ch.harp[idx], stepDur * 4, idx === 0 ? 0.6 : 0.42);
  }
  if (step === 0) {
    playFeltPianoCelesta(ctx, bus, t, [ch.harp[0], ch.harp[2], ch.harp[3], ch.harp[4]], stepDur * 12, 0.56, 0.2);
    playBass(ctx, bus, t, ch.bass, stepDur * 12, 0.72, 'cello');
  }
  if (step === 8 && bar % 2 === 1) playBrushPulse(ctx, bus, noiseBuf, t, 0.4);
  playMelodyStep(MALL_SONG.melody, bar, step, (midi, d, vel) => {
    playFluteLead(ctx, bus, noiseBuf, t, midi, stepDur * d, vel, {
      breath: 0.09, vibRate: 4.6, vibDepth: 0.005, warmth: 0.12, dry: 0.66, wet: 0.6,
    });
  });
}

// QUEEN CITY RIVERFRONT — "Riverfront Shuffle" (F blues, 84 BPM, heavy swing):
// Rhodes, walking upright bass, brushes and a slack-key slide lead.
const RIVERFRONT_SONG = buildSong(
  [
    { bass: [41, 45, 48, 50], keys: [57, 60, 63, 65] }, // F7
    { bass: [46, 50, 53, 51], keys: [56, 58, 62, 65] }, // Bb7
    { bass: [41, 45, 48, 47], keys: [57, 60, 63, 65] }, // F7
    { bass: [48, 52, 55, 40], keys: [55, 58, 60, 64] }, // C7
  ],
  [
    { bass: [46, 50, 53, 50], keys: [56, 58, 62, 65] }, // Bb7
    { bass: [46, 44, 43, 42], keys: [56, 58, 62, 65] }, // Bb7
    { bass: [41, 45, 48, 50], keys: [57, 60, 63, 65] }, // F7
    { bass: [48, 46, 45, 43], keys: [55, 58, 60, 64] }, // C7
  ],
  [
    [0, 0, 72, 4], [0, 4, 75, 2], [0, 6, 72, 2], [0, 8, 69, 6],
    [1, 0, 70, 4], [1, 4, 68, 4], [1, 8, 65, 6],
    [2, 0, 72, 2], [2, 2, 75, 2], [2, 4, 77, 4], [2, 8, 75, 2], [2, 10, 72, 6],
    [3, 0, 70, 4], [3, 4, 67, 4], [3, 8, 64, 8],
  ],
  [
    [0, 0, 77, 6], [0, 8, 74, 4], [0, 12, 72, 4],
    [1, 0, 74, 4], [1, 4, 70, 4], [1, 8, 68, 6],
    [2, 0, 69, 4], [2, 4, 72, 4], [2, 8, 75, 6],
    [3, 0, 72, 12],
  ]
);

function scheduleRiverfrontStep(ctx, bus, noiseBuf, bar, step, t, stepDur) {
  const ch = RIVERFRONT_SONG.chords[bar];
  if (step % 4 === 0) playBass(ctx, bus, t, ch.bass[step / 4], stepDur * 3.6, step === 0 ? 0.78 : 0.64, 'upright');
  if (step === 2 || step === 10) playRhodesChord(ctx, bus, t, ch.keys, stepDur * 3, step === 2 ? 0.5 : 0.42);
  if (step === 4 || step === 12) playBrushPulse(ctx, bus, noiseBuf, t, 0.56);
  if (step % 4 === 2) playShaker(ctx, bus, noiseBuf, t, 0.26, 4800);
  playMelodyStep(RIVERFRONT_SONG.melody, bar, step, (midi, d, vel) => {
    playSlackKeyGuitar(ctx, bus, t, midi - 12, stepDur * d, vel * 0.82);
  });
}

// STARLIGHT LAKE PARK — "Last Ride" (A minor, 70 BPM): a music box over
// harp, felt piano and a slow cello, like a ride still turning with no one on it.
const PARK_SONG = buildSong(
  [
    { bass: 45, harp: [57, 60, 64, 69, 72, 69, 64, 60] }, // Am
    { bass: 41, harp: [53, 57, 60, 65, 69, 65, 60, 57] }, // F
    { bass: 48, harp: [55, 60, 64, 67, 72, 67, 64, 60] }, // C
    { bass: 40, harp: [52, 56, 59, 62, 64, 62, 59, 56] }, // E7
  ],
  [
    { bass: 38, harp: [50, 53, 57, 62, 65, 62, 57, 53] }, // Dm
    { bass: 45, harp: [57, 60, 64, 69, 72, 69, 64, 60] }, // Am
    { bass: 41, harp: [53, 57, 60, 65, 69, 65, 60, 57] }, // F
    { bass: 40, harp: [52, 56, 59, 64, 68, 64, 59, 56] }, // E
  ],
  [
    [0, 0, 76, 6, 0.7], [0, 8, 74, 4, 0.62], [0, 12, 72, 4, 0.6],
    [1, 0, 72, 8, 0.66], [1, 8, 69, 8, 0.6],
    [2, 0, 67, 4, 0.62], [2, 4, 72, 4, 0.66], [2, 8, 76, 8, 0.7],
    [3, 0, 71, 8, 0.64], [3, 8, 68, 8, 0.6],
  ],
  [
    [0, 0, 74, 4, 0.66], [0, 4, 77, 4, 0.7], [0, 8, 81, 8, 0.74],
    [1, 0, 76, 8, 0.7], [1, 8, 72, 8, 0.64],
    [2, 0, 77, 6, 0.7], [2, 8, 76, 4, 0.66], [2, 12, 72, 4, 0.62],
    [3, 0, 71, 12, 0.64],
  ]
);

function scheduleParkStep(ctx, bus, noiseBuf, bar, step, t, stepDur) {
  const ch = PARK_SONG.chords[bar];
  if (step % 2 === 0) {
    const idx = step / 2;
    playNylonHarp(ctx, bus, t, ch.harp[idx], stepDur * 4, idx === 0 ? 0.42 : 0.28);
  }
  if (step === 0) {
    playFeltPianoCelesta(ctx, bus, t, [ch.harp[0], ch.harp[1], ch.harp[2], ch.harp[3]], stepDur * 14, 0.42, 0.5);
    playBass(ctx, bus, t, ch.bass, stepDur * 14, 0.62, 'cello');
  }
  playMelodyStep(PARK_SONG.melody, bar, step, (midi, d, vel) => {
    playGlockenspiel(ctx, bus, t, midi, stepDur * d, vel * 0.72);
  });
}

const COURSE_SCHEDULERS = {
  riverfront: scheduleRiverfrontStep,
  mall: scheduleMallStep,
  park: scheduleParkStep,
  menu: scheduleMenuStep,
};

// --- Music Engine Factory ---

export function createMusicEngine() {
  let audioCtx = null;
  let masterNodes = null;
  let noiseBuffer = null;
  let activeSongBus = null;

  let currentCourseId = null;
  let isPlaying = false;
  let suspended = false;
  let wasPlayingBeforeSuspend = false;
  let muted = false;
  let volume = DEFAULT_VOLUME;
  let ambienceVolume = 0.8;
  // Held below 1 while music playing in the world (the mall carousel's
  // organ) is near, so the two tunes don't play over each other.
  let zoneLevel = 1;
  let windMph = 0;
  let windNodes = null;
  let timeOfDay = 'day';

  let schedulerTimer = null;
  let currentStep = 0;
  let nextStepTime = 0;
  const cleanupTimers = new Map();

  function trackCleanupTimer(fn, delayMs) {
    const id = setTimeout(() => {
      cleanupTimers.delete(id);
      fn();
    }, delayMs);
    if (id && typeof id.unref === 'function') id.unref();
    cleanupTimers.set(id, fn);
    return id;
  }

  function clearCleanupTimers(runPending = false) {
    for (const [id, fn] of cleanupTimers) {
      clearTimeout(id);
      if (runPending) {
        try { fn(); } catch { /* ignore */ }
      }
    }
    cleanupTimers.clear();
  }

  function buildMasterBus(ctx) {
    const now = safeTime(ctx, ctx.currentTime);
    const duckGain = ctx.createGain();
    duckGain.gain.setValueAtTime(1.0, now);
    const zoneGain = ctx.createGain();
    zoneGain.gain.setValueAtTime(safeGain(zoneLevel), now);

    const musicGain = ctx.createGain();
    musicGain.gain.setValueAtTime(muted ? 0.0001 : safeGain(volume), now);

    const warmthFilter = ctx.createBiquadFilter();
    warmthFilter.type = 'lowpass';
    warmthFilter.frequency.setValueAtTime(6600, now);
    warmthFilter.Q.setValueAtTime(0.55, now);

    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-18, now);
    compressor.knee.setValueAtTime(18, now);
    compressor.ratio.setValueAtTime(3, now);
    compressor.attack.setValueAtTime(0.015, now);
    compressor.release.setValueAtTime(0.22, now);

    // Stereo canyon/hall algorithmic cross-feedback delay/reverb send bus
    const reverbInput = ctx.createGain();
    reverbInput.gain.setValueAtTime(1.0, now);

    const delayL = ctx.createDelay(1.0);
    const delayR = ctx.createDelay(1.0);
    delayL.delayTime.setValueAtTime(0.24, now);
    delayR.delayTime.setValueAtTime(0.33, now);

    const dampL = ctx.createBiquadFilter();
    const dampR = ctx.createBiquadFilter();
    dampL.type = 'lowpass';
    dampR.type = 'lowpass';
    dampL.frequency.setValueAtTime(2800, now);
    dampR.frequency.setValueAtTime(2600, now);

    const fbL = ctx.createGain();
    const fbR = ctx.createGain();
    fbL.gain.setValueAtTime(0.32, now);
    fbR.gain.setValueAtTime(0.32, now);

    const reverbReturn = ctx.createGain();
    reverbReturn.gain.setValueAtTime(0.28, now);

    // Dedicated stinger bus bypasses duckGain so celebration flourishes shine over dipped music
    const stingerDry = ctx.createGain();
    stingerDry.gain.setValueAtTime(1.0, now);
    const stingerWet = ctx.createGain();
    stingerWet.gain.setValueAtTime(0.75, now);

    // Cross-feed stereo delay network
    reverbInput.connect(delayL);
    reverbInput.connect(delayR);
    delayL.connect(dampL);
    delayR.connect(dampR);
    dampL.connect(fbL);
    dampR.connect(fbR);
    fbL.connect(delayR);
    fbR.connect(delayL);

    let merger = null;
    if (typeof ctx.createChannelMerger === 'function') {
      merger = ctx.createChannelMerger(2);
      dampL.connect(merger, 0, 0);
      dampR.connect(merger, 0, 1);
      merger.connect(reverbReturn);
    } else {
      dampL.connect(reverbReturn);
      dampR.connect(reverbReturn);
    }

    reverbReturn.connect(duckGain);
    duckGain.connect(zoneGain);
    zoneGain.connect(musicGain);
    stingerDry.connect(musicGain);
    stingerWet.connect(reverbInput);
    musicGain.connect(warmthFilter);
    warmthFilter.connect(compressor);
    compressor.connect(ctx.destination);

    return {
      duckGain,
      zoneGain,
      musicGain,
      warmthFilter,
      compressor,
      reverbInput,
      delayL,
      delayR,
      dampL,
      dampR,
      fbL,
      fbR,
      merger,
      reverbReturn,
      stingerBus: { dry: stingerDry, wet: stingerWet },
      all: [
        duckGain, zoneGain, musicGain, warmthFilter, compressor, reverbInput,
        delayL, delayR, dampL, dampR, fbL, fbR, merger, reverbReturn,
        stingerDry, stingerWet,
      ].filter(Boolean),
    };
  }

  function applyTimeOfDay(timeConst = 0.22) {
    if (!audioCtx || !masterNodes) return;
    const tod = TIME_OF_DAY_TONE[timeOfDay] || TIME_OF_DAY_TONE.day;
    const space = currentCourseId ? COURSE_SPACE[currentCourseId] : null;
    const wetTarget = space
      ? clamp(space.wetReturn + tod.wetOffset, 0.10, 0.65)
      : tod.wetReturn;
    const now = safeTime(audioCtx, audioCtx.currentTime);
    const tc = clamp(timeConst, 0.02, 1.5);
    masterNodes.warmthFilter.frequency.setTargetAtTime(safeFreq(tod.masterLP), now, tc);
    masterNodes.reverbReturn.gain.setTargetAtTime(safeGain(wetTarget), now, tc);
  }

  function applyCourseSpace(courseId) {
    if (!audioCtx || !masterNodes) return;
    const space = COURSE_SPACE[courseId] || COURSE_SPACE.riverfront;
    const tod = TIME_OF_DAY_TONE[timeOfDay] || TIME_OF_DAY_TONE.day;
    const wetTarget = clamp(space.wetReturn + tod.wetOffset, 0.10, 0.65);
    const now = safeTime(audioCtx, audioCtx.currentTime);
    masterNodes.delayL.delayTime.setTargetAtTime(space.delayL, now, 0.12);
    masterNodes.delayR.delayTime.setTargetAtTime(space.delayR, now, 0.12);
    masterNodes.fbL.gain.setTargetAtTime(space.feedback, now, 0.12);
    masterNodes.fbR.gain.setTargetAtTime(space.feedback, now, 0.12);
    masterNodes.dampL.frequency.setTargetAtTime(space.dampFreq, now, 0.12);
    masterNodes.dampR.frequency.setTargetAtTime(space.dampFreq * 0.92, now, 0.12);
    masterNodes.reverbReturn.gain.setTargetAtTime(safeGain(wetTarget), now, 0.12);
    masterNodes.warmthFilter.frequency.setTargetAtTime(safeFreq(tod.masterLP), now, 0.18);
  }

  function createSongBus(ctx, fadeInSec) {
    const now = safeTime(ctx, ctx.currentTime);
    const dry = ctx.createGain();
    const wet = ctx.createGain();
    const phrase = ctx.createGain();
    phrase.gain.setValueAtTime(1.0, now);

    if (fadeInSec > 0) {
      dry.gain.setValueAtTime(0.0001, now);
      dry.gain.linearRampToValueAtTime(1.0, now + fadeInSec);
      wet.gain.setValueAtTime(0.0001, now);
      wet.gain.linearRampToValueAtTime(1.0, now + fadeInSec);
    } else {
      dry.gain.setValueAtTime(1.0, now);
      wet.gain.setValueAtTime(1.0, now);
    }

    dry.connect(phrase);
    phrase.connect(masterNodes.duckGain);
    wet.connect(masterNodes.reverbInput);

    return { dry, wet, phrase };
  }

  function fadeOutAndDisposeSongBus(bus, fadeSec) {
    if (!bus || !audioCtx) return;
    const now = safeTime(audioCtx, audioCtx.currentTime);
    const dur = Math.max(0.05, fadeSec);
    try {
      bus.dry.gain.cancelScheduledValues(now);
      bus.dry.gain.setValueAtTime(safeGain(bus.dry.gain.value || 1.0), now);
      bus.dry.gain.linearRampToValueAtTime(0.0001, now + dur);

      bus.wet.gain.cancelScheduledValues(now);
      bus.wet.gain.setValueAtTime(safeGain(bus.wet.gain.value || 1.0), now);
      bus.wet.gain.linearRampToValueAtTime(0.0001, now + dur);
    } catch {
      // Safe fallback
    }
    trackCleanupTimer(
      () => disconnectAll([bus.dry, bus.wet, bus.phrase, ...(bus._sends || [])].filter(Boolean)),
      Math.ceil((dur + 0.15) * 1000)
    );
  }

  function updateWindBed(rampSec = 0.6) {
    if (!audioCtx || !windNodes) return;
    const now = safeTime(audioCtx, audioCtx.currentTime);
    const dur = Math.max(0.05, rampSec);
    const amb = COURSE_AMBIENCE[currentCourseId] || COURSE_AMBIENCE.riverfront;
    const canPlay = isPlaying && !muted && ambienceVolume > 0.001;
    const windActive = canPlay && windMph > 4;
    const t = windActive ? clamp((windMph - 4) / 14, 0, 1) : 0;

    // Ramp all the way to 0 when silent so browser silence culling engages cleanly
    const targetGain = windActive
      ? safeGain((0.015 + t * 0.065) * ambienceVolume)
      : 0;
    const targetFreq = safeFreq(amb.baseFreq + t * amb.windFreqSpan);

    const g = windNodes.gain.gain;
    g.cancelScheduledValues(now);
    g.setValueAtTime(Math.max(0, Number.isFinite(g.value) ? g.value : 0), now);
    g.linearRampToValueAtTime(targetGain, now + dur);

    const f = windNodes.filter.frequency;
    f.cancelScheduledValues(now);
    f.setValueAtTime(safeFreq(f.value || amb.baseFreq), now);
    f.linearRampToValueAtTime(targetFreq, now + dur);
    windNodes.filter.Q.setTargetAtTime(amb.q, now, 0.25);

    // Course-specific nature ambience bed (coastal surf, autumn rustle, canyon air, meadow breeze)
    const natureGain = canPlay ? safeGain(amb.baseGain * ambienceVolume) : 0;
    const ng = windNodes.natureGain.gain;
    ng.cancelScheduledValues(now);
    ng.setValueAtTime(Math.max(0, Number.isFinite(ng.value) ? ng.value : 0), now);
    ng.linearRampToValueAtTime(natureGain, now + dur);

    if (windNodes.surfLfo && windNodes.surfDepth) {
      windNodes.surfLfo.frequency.setTargetAtTime(amb.surfRate, now, 0.3);
      windNodes.surfDepth.gain.setTargetAtTime(amb.surfDepth, now, 0.3);
    }
  }

  function buildWindBed(ctx, buf) {
    if (!ctx || !buf || !masterNodes) return null;
    const now = safeTime(ctx, ctx.currentTime);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(360, now);
    filter.Q.setValueAtTime(1.8, now);

    // Gentle LFO for organic surf / breeze breathing
    const surfLfo = ctx.createOscillator();
    surfLfo.type = 'sine';
    surfLfo.frequency.setValueAtTime(0.12, now);
    const surfDepth = ctx.createGain();
    surfDepth.gain.setValueAtTime(45, now);
    surfLfo.connect(surfDepth);
    surfDepth.connect(filter.frequency);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);

    const natureGain = ctx.createGain();
    natureGain.gain.setValueAtTime(0.0001, now);

    src.connect(filter);
    filter.connect(gain);
    filter.connect(natureGain);
    gain.connect(masterNodes.musicGain);
    natureGain.connect(masterNodes.warmthFilter);

    src.start(now);
    surfLfo.start(now);

    return {
      src, filter, surfLfo, surfDepth, gain, natureGain,
      all: [src, filter, surfLfo, surfDepth, gain, natureGain],
    };
  }

  function disposeWindBed() {
    if (!windNodes) return;
    const stopT = safeTime(audioCtx, audioCtx?.currentTime || 0) + 0.01;
    try {
      if (windNodes.src && typeof windNodes.src.stop === 'function') windNodes.src.stop(stopT);
      if (windNodes.surfLfo && typeof windNodes.surfLfo.stop === 'function') windNodes.surfLfo.stop(stopT);
    } catch {
      // Ignore already stopped
    }
    disconnectAll(windNodes.all);
    windNodes = null;
  }

  function updateMasterGain(rampSec = 0.08) {
    if (!audioCtx || !masterNodes) return;
    const now = safeTime(audioCtx, audioCtx.currentTime);
    const target = suspended || muted || volume <= 0.0001 ? 0 : safeGain(volume);
    masterNodes.musicGain.gain.cancelScheduledValues(now);
    masterNodes.musicGain.gain.setValueAtTime(Math.max(0, Number.isFinite(masterNodes.musicGain.gain.value) ? masterNodes.musicGain.gain.value : target), now);
    masterNodes.musicGain.gain.linearRampToValueAtTime(target, now + Math.max(0.01, rampSec));
    updateWindBed(Math.min(0.25, rampSec + 0.1));
  }

  function stopScheduler() {
    if (schedulerTimer !== null) {
      clearInterval(schedulerTimer);
      schedulerTimer = null;
    }
  }

  function runSchedulerTick() {
    if (!isPlaying || muted || suspended || !audioCtx || !activeSongBus || !currentCourseId) return;
    const track = COURSE_TRACKS[currentCourseId];
    const scheduleFn = COURSE_SCHEDULERS[currentCourseId];
    if (!track || !scheduleFn) return;

    const now = safeTime(audioCtx, audioCtx.currentTime);
    // Guard against large tab-sleep jumps
    if (nextStepTime < now - 0.25) {
      nextStepTime = now + 0.02;
    }

    const stepDur = 60 / track.bpm / 4;
    const swingAmt = (COURSE_SPACE[currentCourseId]?.swing || 0) * stepDur;
    const horizon = now + LOOKAHEAD_SEC;

    while (nextStepTime < horizon) {
      const bar = Math.floor(currentStep / STEPS_PER_BAR);
      const stepInBar = currentStep % STEPS_PER_BAR;
      const swingOffset = stepInBar % 2 === 1 ? swingAmt : 0;
      const scheduledTime = safeTime(audioCtx, nextStepTime + swingOffset);

      if (activeSongBus.phrase) {
        activeSongBus.phrase.gain.setTargetAtTime(phraseDynamics(bar, stepInBar), scheduledTime, 0.06);
      }

      scheduleFn(audioCtx, activeSongBus, noiseBuffer, bar, stepInBar, scheduledTime, stepDur);

      // Soft twilight cricket shimmer where the course has it (stronger in sunset/glow)
      const amb = COURSE_AMBIENCE[currentCourseId];
      if (
        amb && amb.crickets && !muted && ambienceVolume > 0.05 &&
        (stepInBar === 6 || stepInBar === 14) && (bar % 2 === 1)
      ) {
        const cricketBoost = timeOfDay === 'glow' ? 1.0 : timeOfDay === 'sunset' ? 0.72 : 0.28;
        playCricketShimmer(audioCtx, masterNodes.warmthFilter, scheduledTime, ambienceVolume * cricketBoost * 0.16);
      }

      nextStepTime += stepDur;
      currentStep = (currentStep + 1) % TOTAL_STEPS;
    }
  }

  function startScheduler() {
    stopScheduler();
    if (muted || suspended || !isPlaying) return;
    runSchedulerTick();
    schedulerTimer = setInterval(runSchedulerTick, SCHEDULER_INTERVAL_MS);
  }

  function attach(ctx) {
    if (!ctx) return;
    if (audioCtx === ctx && masterNodes) return;

    if (masterNodes) {
      disposeWindBed();
      const sb = masterNodes.stingerBus;
      disconnectAll([...masterNodes.all, ...(sb && sb._sends ? sb._sends : [])]);
      masterNodes = null;
    }
    if (activeSongBus) {
      disconnectAll([activeSongBus.dry, activeSongBus.wet, activeSongBus.phrase, ...(activeSongBus._sends || [])].filter(Boolean));
      activeSongBus = null;
    }

    audioCtx = ctx;
    masterNodes = buildMasterBus(ctx);
    noiseBuffer = createNoiseBuffer(ctx);
    windNodes = buildWindBed(ctx, noiseBuffer);
    updateMasterGain(0.02);
    applyTimeOfDay(0.05);

    // If a course was requested prior to attach(), start it smoothly now
    if (currentCourseId && isPlaying) {
      applyCourseSpace(currentCourseId);
      activeSongBus = createSongBus(audioCtx, FADE_IN_SEC);
      currentStep = 0;
      nextStepTime = safeTime(audioCtx, audioCtx.currentTime) + 0.04;
      startScheduler();
    }
  }

  function playCourse(courseId) {
    if (!COURSE_TRACKS[courseId]) return getCurrentTrack();

    // Seamless hole transitions: do not restart if already playing this course
    if (currentCourseId === courseId && isPlaying) {
      if (audioCtx && audioCtx.state === 'suspended' && typeof audioCtx.resume === 'function') {
        try { audioCtx.resume(); } catch { /* ignore */ }
      }
      return getCurrentTrack();
    }

    const switching = isPlaying && activeSongBus !== null;
    suspended = false;
    wasPlayingBeforeSuspend = false;
    currentCourseId = courseId;
    isPlaying = true;

    if (!audioCtx || !masterNodes) {
      return getCurrentTrack();
    }

    if (audioCtx.state === 'suspended' && typeof audioCtx.resume === 'function') {
      try { audioCtx.resume(); } catch { /* ignore */ }
    }

    if (switching) {
      fadeOutAndDisposeSongBus(activeSongBus, FADE_OUT_SEC);
    }

    applyCourseSpace(courseId);
    activeSongBus = createSongBus(audioCtx, FADE_IN_SEC);
    currentStep = 0;
    nextStepTime = safeTime(audioCtx, audioCtx.currentTime) + 0.05;
    startScheduler();
    updateWindBed(0.6);

    return getCurrentTrack();
  }

  function stop() {
    isPlaying = false;
    suspended = false;
    wasPlayingBeforeSuspend = false;
    stopScheduler();
    clearCleanupTimers(true);
    updateWindBed(0.3);
    if (activeSongBus && audioCtx) {
      const bus = activeSongBus;
      activeSongBus = null;
      fadeOutAndDisposeSongBus(bus, 0.35);
    }
  }

  function suspend() {
    if (!suspended) {
      wasPlayingBeforeSuspend = isPlaying;
      suspended = true;
    }
    isPlaying = false;
    stopScheduler();
    if (audioCtx && masterNodes) {
      const now = safeTime(audioCtx, audioCtx.currentTime);
      const g = masterNodes.musicGain.gain;
      g.cancelScheduledValues(now);
      g.setValueAtTime(Math.max(0, Number.isFinite(g.value) ? g.value : 0), now);
      g.linearRampToValueAtTime(0, now + 0.06);
      updateWindBed(0.06);
    }
  }

  function resume() {
    if (!suspended) return;
    const shouldResume = wasPlayingBeforeSuspend && Boolean(currentCourseId);
    suspended = false;
    wasPlayingBeforeSuspend = false;

    if (!audioCtx || !masterNodes) {
      isPlaying = shouldResume;
      return;
    }

    if (shouldResume) {
      isPlaying = true;
      if (!activeSongBus) {
        applyCourseSpace(currentCourseId);
        activeSongBus = createSongBus(audioCtx, 0.18);
      }
      nextStepTime = safeTime(audioCtx, audioCtx.currentTime) + 0.06;
      startScheduler();
    }
    updateMasterGain(0.18);
  }

  function setMuted(nextMuted) {
    const next = Boolean(nextMuted);
    if (next === muted) {
      updateMasterGain(0.08);
      return;
    }
    muted = next;
    if (muted) {
      stopScheduler();
    } else if (isPlaying && !suspended && audioCtx && masterNodes && currentCourseId) {
      if (!activeSongBus) {
        applyCourseSpace(currentCourseId);
        activeSongBus = createSongBus(audioCtx, 0.18);
      }
      nextStepTime = safeTime(audioCtx, audioCtx.currentTime) + 0.04;
      startScheduler();
    }
    updateMasterGain(0.08);
  }

  function isMuted() {
    return muted;
  }

  function setVolume(v) {
    if (!Number.isFinite(v)) return;
    volume = clamp(v, 0, 1);
    updateMasterGain(0.08);
  }

  function getCurrentTrack() {
    return currentCourseId && COURSE_TRACKS[currentCourseId]
      ? { ...COURSE_TRACKS[currentCourseId] }
      : null;
  }

  function duck(level = 0.45, durationSec = 1.2) {
    if (!audioCtx || !masterNodes) return;
    const now = safeTime(audioCtx, audioCtx.currentTime);
    const targetLevel = clamp(Number.isFinite(level) ? level : 0.45, 0.05, 1.0);
    const dur = clamp(Number.isFinite(durationSec) ? durationSec : 1.2, 0.15, 6.0);
    const attackEnd = now + Math.min(0.08, dur * 0.25);
    const holdEnd = now + Math.max(attackEnd - now + 0.02, dur * 0.65);

    const g = masterNodes.duckGain.gain;
    g.cancelScheduledValues(now);
    g.setValueAtTime(safeGain(g.value || 1.0), now);
    g.linearRampToValueAtTime(safeGain(targetLevel), attackEnd);
    g.setValueAtTime(safeGain(targetLevel), holdEnd);
    g.linearRampToValueAtTime(1.0, now + dur);
  }

  function playStinger(kind) {
    if (muted || !VALID_STINGER_KINDS.has(kind)) return;
    if (!audioCtx || !masterNodes) return;
    if (audioCtx.state && audioCtx.state !== 'running') return;
    triggerCourseStinger(audioCtx, masterNodes.stingerBus, noiseBuffer, currentCourseId || 'riverfront', kind);
  }

  function setWindIntensity(mph) {
    windMph = Number.isFinite(mph) ? clamp(mph, 0, 35) : 0;
    updateWindBed(0.6);
  }

  function setTimeOfDay(mode) {
    timeOfDay = TIME_OF_DAY_TONE[mode] ? mode : 'day';
    applyTimeOfDay(0.22);
  }

  /** Holds the course music at `level` (0.05–1) while music in the world is near. */
  function setZoneLevel(level) {
    const next = clamp(Number.isFinite(level) ? level : 1, 0.05, 1);
    if (Math.abs(next - zoneLevel) < 0.01) return;
    zoneLevel = next;
    if (!audioCtx || !masterNodes || !masterNodes.zoneGain) return;
    masterNodes.zoneGain.gain.setTargetAtTime(safeGain(zoneLevel), safeTime(audioCtx, audioCtx.currentTime), 0.4);
  }

  function setAmbienceVolume(v) {
    if (!Number.isFinite(v)) return;
    ambienceVolume = clamp(v, 0, 1);
    updateWindBed(0.25);
  }

  function playUiClick(kind = 'tick') {
    if (!VALID_UI_CLICK_KINDS.has(kind)) return;
    if (!audioCtx || !masterNodes) return;
    if (audioCtx.state && audioCtx.state !== 'running') return;
    if (ambienceVolume <= 0.001) return;
    triggerUiClick(audioCtx, masterNodes.warmthFilter, noiseBuffer, kind, ambienceVolume);
  }

  return {
    attach,
    playCourse,
    stop,
    suspend,
    resume,
    setMuted,
    isMuted,
    setVolume,
    getCurrentTrack,
    playStinger,
    duck,
    setWindIntensity,
    setTimeOfDay,
    setAmbienceVolume,
    setZoneLevel,
    playUiClick,
  };
}
