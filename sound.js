import { BERTIE_CLIPS } from './bertie-voice.js';

// Music and effects are made in code with the Web Audio API. Bertie's lines
// are small embedded voice clips (bertie-voice.js) so she sounds like a
// person on every phone, not each device's robotic speech synthesizer.
// Music: warm swung lo-fi hip-hop / jazz-hop beat (~84 BPM) with vinyl crackle, Rhodes 9th chords,
// boom-bap drums, deep sub-bass, and an energetic beat lift during Powder Rush.

const NOTES = {
  A1: 55.0, C2: 65.41, D2: 73.42, E2: 82.41, F2: 87.31, G2: 98.0, A2: 110.0, B2: 123.47,
  C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.0, Gs3: 207.65, A3: 220.0, B3: 246.94,
  C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0, B4: 493.88,
  C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880.0,
};

// 8-bar jazzy lo-fi hip-hop chord progression (Dm9 -> G13 -> Cmaj9 -> Am9 -> Fmaj9 -> E7alt -> Am9 -> G13)
const BARS = [
  { bass: 'D2', fifth: 'A2', chord: ['D3', 'F3', 'A3', 'C4', 'E4'], lead: [null, null, 'A4', null, null, null, 'G4', 'E4'] },
  { bass: 'G2', fifth: 'D2', chord: ['G2', 'F3', 'A3', 'B3', 'E4'], lead: ['D4', null, null, 'E4', null, 'G4', null, null] },
  { bass: 'C2', fifth: 'G2', chord: ['C3', 'E3', 'G3', 'B3', 'D4'], lead: [null, null, 'E4', 'G4', null, null, 'A4', null] },
  { bass: 'A1', fifth: 'E2', chord: ['A2', 'G3', 'C4', 'E4'], lead: ['G4', null, 'E4', null, 'D4', null, 'C4', null] },
  { bass: 'F2', fifth: 'C2', chord: ['F3', 'A3', 'C4', 'E4', 'G4'], lead: [null, 'A4', null, 'G4', null, null, 'E4', null] },
  { bass: 'E2', fifth: 'B2', chord: ['E3', 'Gs3', 'D4', 'G4'], lead: [null, null, 'D4', null, 'E4', null, 'G4', 'A4'] },
  { bass: 'A1', fifth: 'E2', chord: ['A2', 'C3', 'G3', 'B3', 'E4'], lead: ['C5', null, 'A4', null, null, 'G4', 'E4', null] },
  { bass: 'G2', fifth: 'D2', chord: ['G2', 'F3', 'A3', 'B3', 'D4'], lead: [null, 'D4', 'E4', null, 'G4', null, null, null] },
];

const BPM = 84;
const STEP = 60 / BPM / 4; // 16th-note grid
const SWING = 0.17; // J-Dilla-style laid-back swing on odd 16ths
const VOLUME = 0.8;

let audio;
let master;
let effects;
let music;
let musicTone;
let noise;
let crackle;
let wind;
let carve;
let nextStepTime = 0;
let stepIndex = 0;
let muted = false;
try { muted = localStorage.getItem('powder-muted') === '1'; } catch { /* storage can be blocked */ }

export const isMuted = () => muted;

// ---------- Bertie's voice (Web Speech API, no audio files) ----------
// Warm the voice list up early: browsers often return it empty until
// voiceschanged fires, and by Start we want a female voice ready to pick.
let cachedVoices = [];
function refreshVoices() {
  try { cachedVoices = window.speechSynthesis?.getVoices() ?? []; } catch { cachedVoices = []; }
}
try {
  refreshVoices();
  window.speechSynthesis?.addEventListener?.('voiceschanged', refreshVoices);
} catch { /* no speech synthesis in this browser */ }

const FEMALE_VOICE_NAMES = [
  'female', 'samantha', 'zira', 'aria', 'jenny', 'michelle', 'ana', 'emma',
  'joanna', 'salli', 'ivy', 'kendra', 'kimberly', 'amy', 'nicole', 'karen',
  'moira', 'tessa', 'fiona', 'veena', 'allison', 'ava', 'susan', 'catherine',
  'serena', 'kate', 'stephanie', 'google us english',
];
function pickVoice() {
  if (!cachedVoices.length) refreshVoices();
  const english = cachedVoices.filter((v) => /^en([-_]|$)/i.test(v.lang ?? ''));
  const pool = english.length ? english : cachedVoices;
  const female = pool.filter((v) => FEMALE_VOICE_NAMES.some((name) => v.name.toLowerCase().includes(name)));
  return female.find((v) => /^en[-_]us/i.test(v.lang ?? ''))
    ?? female[0]
    ?? pool.find((v) => /^en[-_]us/i.test(v.lang ?? '') && v.default)
    ?? pool.find((v) => /^en[-_]us/i.test(v.lang ?? ''))
    ?? pool.find((v) => v.default)
    ?? pool[0]
    ?? null;
}

let lastVoice = null;
export const lastVoiceLine = () => lastVoice;

// Every line she actually spoke this run, in order (playtest/QA reads this).
let voiceLog = [];
export const bertieVoiceLog = () => [...voiceLog];

const voiceBuffers = new Map(); // clip id -> decoded AudioBuffer
let voiceLoadPromise = null;
let voiceSource = null;
let voiceCurrent = null; // { id, priority, flavor, endsAt }
let voiceQueued = null; // one pending line max, so she never chatters
let lastFlavorAt = -Infinity; // audio-clock seconds of last trick/stumble line
let lastVoiceEndAt = -Infinity;
let duckTimer = null;
const FLAVOR_COOLDOWN = 12; // seconds between trick/stumble quips
const FLAVOR_GAP = 5; // quiet seconds after any line before a quip may fire

const voiceNow = () => (audio ? audio.currentTime : performance.now() / 1000);

// Decode all of Bertie's clips as soon as sound unlocks, so any line can
// play instantly when its moment comes.
function loadVoiceClips() {
  if (!audio || voiceLoadPromise) return voiceLoadPromise;
  const jobs = Object.entries(BERTIE_CLIPS).map(([id, clip]) => {
    try {
      const binary = atob(clip.mp3);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      return audio.decodeAudioData(bytes.buffer)
        .then((buffer) => { voiceBuffers.set(id, buffer); })
        .catch(() => { /* subtitle still carries that line */ });
    } catch {
      return Promise.resolve();
    }
  });
  voiceLoadPromise = Promise.all(jobs);
  return voiceLoadPromise;
}

// Dip the music under Bertie's line, then bring it back.
function duckMusic(seconds) {
  if (!audio || !music) return;
  const now = audio.currentTime;
  music.gain.cancelScheduledValues(now);
  music.gain.setTargetAtTime(musicLevel() * 0.32, now, 0.06);
  clearTimeout(duckTimer);
  duckTimer = setTimeout(() => {
    if (audio && music && !voiceCurrent) {
      music.gain.setTargetAtTime(musicLevel(), audio.currentTime, 0.25);
    }
  }, Math.max(300, seconds * 1000 - 250));
}

function stopVoiceSource() {
  if (voiceSource) {
    try { voiceSource.stop(); } catch { /* already stopped */ }
    voiceSource = null;
  }
  voiceCurrent = null;
  clearTimeout(duckTimer);
  if (audio && music) music.gain.setTargetAtTime(musicLevel(), audio.currentTime, 0.15);
}

function playClipNow(id, { priority, flavor, onStart }) {
  const clip = BERTIE_CLIPS[id];
  const buffer = voiceBuffers.get(id);
  if (!clip || !buffer || !audio) return false;
  try { window.speechSynthesis?.cancel(); } catch { /* no synth */ }
  const source = audio.createBufferSource();
  source.buffer = buffer;
  const level = makeGain(1.15, master);
  source.connect(level);
  voiceSource = source;
  voiceCurrent = { id, priority, flavor, endsAt: audio.currentTime + buffer.duration };
  if (flavor) lastFlavorAt = audio.currentTime;
  duckMusic(buffer.duration);
  source.onended = () => {
    if (voiceSource !== source) return; // interrupted on purpose
    voiceSource = null;
    voiceCurrent = null;
    lastVoiceEndAt = voiceNow();
    const next = voiceQueued;
    voiceQueued = null;
    if (next && !muted) playClipNow(next.id, next);
    else if (audio && music) music.gain.setTargetAtTime(musicLevel(), audio.currentTime, 0.25);
  };
  source.start();
  lastVoice = {
    id, text: clip.text, spoken: true, voice: 'Bertie (recorded clip)',
    source: 'clip', muted, seconds: buffer.duration,
  };
  voiceLog.push({ id, text: clip.text, at: +audio.currentTime.toFixed(2) });
  onStart?.(clip.text, buffer.duration);
  return true;
}

// Speak one of Bertie's recorded lines by id (see bertie-voice.js).
// Story lines (priority 2+) queue behind a line already playing, one deep,
// so they land in order without overlapping. Flavor quips (trick/stumble)
// only fire into silence and at most once per FLAVOR_COOLDOWN, so she talks
// through the run without chattering. force interrupts a flavor quip.
// onStart(text, seconds) fires when the line actually starts, for subtitles.
// Returns { spoken, queued, dropped, seconds, text }.
export function speakClip(id, { priority = 2, flavor = false, force = false, onStart = null } = {}) {
  const clip = BERTIE_CLIPS[id];
  if (!clip) return { spoken: false, queued: false, dropped: true, seconds: 0, text: '' };
  const result = { spoken: false, queued: false, dropped: false, seconds: clip.seconds, text: clip.text };
  if (muted) {
    lastVoice = { id, text: clip.text, spoken: false, voice: null, source: null, muted };
    return result;
  }
  if (!audio) { result.dropped = true; return result; }
  loadVoiceClips();
  if (!voiceBuffers.has(id)) {
    // Still decoding (first seconds on a slow phone): play when ready if
    // nothing more important has taken her voice since.
    voiceLoadPromise?.then(() => {
      if (!muted && voiceBuffers.has(id) && !voiceCurrent) {
        playClipNow(id, { priority, flavor, onStart });
      }
    });
    result.queued = true;
    return result;
  }
  const now = voiceNow();
  if (flavor) {
    const busy = Boolean(voiceCurrent) || Boolean(voiceQueued);
    if (busy || now - lastFlavorAt < FLAVOR_COOLDOWN || now - lastVoiceEndAt < FLAVOR_GAP) {
      result.dropped = true;
      return result;
    }
  }
  if (voiceCurrent) {
    if (force && voiceCurrent.flavor) {
      stopVoiceSource();
    } else if (!flavor && (!voiceQueued || priority > voiceQueued.priority)) {
      voiceQueued = { id, priority, flavor, onStart };
      result.queued = true;
      return result;
    } else {
      result.dropped = true;
      return result;
    }
  }
  result.spoken = playClipNow(id, { priority, flavor, onStart });
  if (!result.spoken) result.dropped = true;
  return result;
}

// Speaks a line by its exact text (the opening declaration). The embedded
// clip is the voice; speech synthesis is only a decode-failure fallback.
export function speakLine(text) {
  const id = Object.keys(BERTIE_CLIPS).find((key) => BERTIE_CLIPS[key].text === text);
  if (id) {
    const result = speakClip(id, { priority: 3, force: true });
    if (result.spoken || result.queued || muted) return result.spoken || result.queued;
  }
  lastVoice = { text, spoken: false, voice: null, source: null, muted };
  if (muted) return false;
  try {
    const synth = window.speechSynthesis;
    if (!synth || typeof SpeechSynthesisUtterance === 'undefined') return false;
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const voice = pickVoice();
    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang;
      lastVoice.voice = voice.name;
    } else {
      utterance.lang = 'en-US';
    }
    utterance.rate = 0.95;
    utterance.pitch = 1.05;
    utterance.volume = 1;
    duckMusic(2.2);
    synth.speak(utterance);
    lastVoice.spoken = true;
    lastVoice.source = 'synth';
    return true;
  } catch {
    return false; // the on-screen subtitle still carries the line
  }
}

export function cancelVoice() {
  voiceQueued = null;
  stopVoiceSource();
  try { window.speechSynthesis?.cancel(); } catch { /* nothing to cancel */ }
}

// New run: she starts fresh, no leftover queue, cooldowns, or log.
export function resetVoice() {
  cancelVoice();
  voiceLog = [];
  lastFlavorAt = -Infinity;
  lastVoiceEndAt = -Infinity;
  lastVoice = null;
}

function makeGain(value, target) {
  const node = audio.createGain();
  node.gain.value = value;
  node.connect(target);
  return node;
}

// A looping hiss through a filter: used for wind and for the board on snow
function makeHiss(type, frequency, q) {
  const source = audio.createBufferSource();
  source.buffer = noise;
  source.loop = true;
  const filter = audio.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = frequency;
  filter.Q.value = q;
  const level = makeGain(0, effects);
  source.connect(filter).connect(level);
  source.start();
  return { filter, level };
}

// Soft vinyl dust & crackle loop routed through the music bus (silences cleanly on mute)
function startVinylCrackle() {
  const length = audio.sampleRate * 3;
  const buffer = audio.createBuffer(1, length, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    let s = (Math.random() * 2 - 1) * 0.015;
    // Sparse tiny dust ticks
    if (Math.random() < 0.00055) s += (Math.random() * 2 - 1) * (0.25 + Math.random() * 0.45);
    data[i] = s;
  }
  const source = audio.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const hp = audio.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 1400;
  const lp = audio.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 6200;
  const level = makeGain(0.075, music);
  source.connect(hp).connect(lp).connect(level);
  source.start();
  return { source, level };
}

// Music sits gentle on the title screen after the first tap, then steps up
// for the run. Levels are set for phone speakers: the old 0.36 bus through a
// 2100 Hz lowpass buried the Rhodes and erased the hats under wind and SFX.
const MUSIC_TITLE = 0.26;
const MUSIC_RUN = 0.52;
const MUSIC_RUSH = 0.66;
let musicScene = 'title';
let rushing = false;
function musicLevel() {
  if (musicScene !== 'run') return MUSIC_TITLE;
  return rushing ? MUSIC_RUSH : MUSIC_RUN;
}
export function setMusicScene(scene) {
  musicScene = scene;
  if (audio && music) music.gain.setTargetAtTime(musicLevel(), audio.currentTime, 0.3);
}

let pauseIntent = false;

// Browsers only allow sound after a click or key press, so call this from
// Start (and from the first title-screen tap, for gentle title music).
export function unlockSound() {
  if (audio) {
    if (!pauseIntent) audio.resume();
    loadVoiceClips();
    return;
  }
  // iPhone: without a playback audio session, Web Audio is silenced by the
  // ring/silent switch even though speech synthesis still plays — which is
  // exactly "I hear Granny but where's the music?"
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* older browser */ }
  audio = new AudioContext();
  // Safari often creates the context 'suspended' even inside a tap and only
  // starts it on an explicit resume() in that same gesture. The old code
  // resumed only on later unlocks, so the first run could be silent.
  audio.resume();
  audio.addEventListener?.('statechange', () => {
    if (audio.state === 'interrupted' && !pauseIntent) audio.resume();
  });
  const limiter = audio.createDynamicsCompressor();
  limiter.threshold.value = -10;
  limiter.ratio.value = 12;
  limiter.connect(audio.destination);
  master = makeGain(muted ? 0 : VOLUME, limiter);
  effects = makeGain(0.9, master);
  music = makeGain(musicLevel(), master);

  // Warm lo-fi tape filter over the music bus; opens brighter during Powder
  // Rush. 3000 Hz keeps the warmth but lets Rhodes tine and snare body read
  // on a phone speaker (2100 Hz muffled them away).
  musicTone = audio.createBiquadFilter();
  musicTone.type = 'lowpass';
  musicTone.frequency.value = 3000;
  musicTone.Q.value = 0.7;
  musicTone.connect(music);

  noise = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

  wind = makeHiss('bandpass', 400, 0.6);
  carve = makeHiss('bandpass', 2600, 0.8);
  crackle = startVinylCrackle();
  loadVoiceClips();
  nextStepTime = audio.currentTime + 0.08;
  setInterval(scheduleMusic, 40);
}

export function setMuted(value) {
  muted = value;
  if (value) cancelVoice(); // turning sound off stops Bertie mid-line too
  try { localStorage.setItem('powder-muted', value ? '1' : '0'); } catch { /* storage can be blocked */ }
  if (master) master.gain.setTargetAtTime(value ? 0 : VOLUME, audio.currentTime, 0.03);
}

export function pauseSound(paused) {
  pauseIntent = paused;
  if (!audio) return;
  if (paused) audio.suspend();
  else audio.resume();
}

export function soundState() {
  return {
    state: audio?.state ?? 'none',
    muted,
    scene: musicScene,
    musicGain: music ? +music.gain.value.toFixed(3) : null,
    voiceClipReady: voiceBuffers.has('opening'),
    voiceClipsReady: voiceBuffers.size,
    voiceBusy: voiceCurrent?.id ?? null,
    voiceQueued: voiceQueued?.id ?? null,
  };
}

// Called every frame: wind follows speed and height, carving follows the turn
export function updateRide({ speed, turn, airborne, rail }) {
  if (!audio) return;
  const now = audio.currentTime;
  const rush = Math.min(1, Math.max(0, speed) / 30);
  wind.level.gain.setTargetAtTime(rush * (airborne ? 0.24 : 0.12), now, 0.12);
  wind.filter.frequency.setTargetAtTime(300 + rush * 500 + (airborne ? 350 : 0), now, 0.15);
  const scrape = airborne || speed < 1 ? 0 : 0.03 + Math.abs(turn) * 0.13;
  carve.level.gain.setTargetAtTime(rail ? 0.16 : scrape, now, 0.05);
  carve.filter.frequency.setTargetAtTime(rail ? 5600 : 1900 + rush * 1400, now, rail ? 0.02 : 0.1);
}

// ---------- One-off SFX ----------
function tone({ from, to = from, time, type = 'sine', level, delay = 0, target = effects }) {
  const start = audio.currentTime + delay;
  const source = audio.createOscillator();
  source.type = type;
  source.frequency.setValueAtTime(from, start);
  source.frequency.exponentialRampToValueAtTime(Math.max(20, to), start + time);
  const shape = makeGain(0, target);
  shape.gain.setValueAtTime(0, start);
  shape.gain.linearRampToValueAtTime(level, start + 0.008);
  shape.gain.exponentialRampToValueAtTime(0.0008, start + time);
  source.connect(shape);
  source.start(start);
  source.stop(start + time + 0.02);
}

function burst({ from, to, time, level, q = 0.8, type = 'bandpass', target = effects, at = audio.currentTime }) {
  const source = audio.createBufferSource();
  source.buffer = noise;
  const filter = audio.createBiquadFilter();
  filter.type = type;
  filter.Q.value = q;
  filter.frequency.setValueAtTime(from, at);
  filter.frequency.exponentialRampToValueAtTime(Math.max(40, to), at + time);
  const shape = makeGain(0, target);
  shape.gain.setValueAtTime(0, at);
  shape.gain.linearRampToValueAtTime(level, at + 0.006);
  shape.gain.exponentialRampToValueAtTime(0.0008, at + time);
  source.connect(filter).connect(shape);
  source.start(at, Math.random());
  source.stop(at + time + 0.02);
}

// Small pitch changes stop repeated sounds from feeling robotic
const vary = () => 0.94 + Math.random() * 0.12;

export const play = {
  // Sparkling metallic medallion chime climbing a jazzy pentatonic scale on chains
  crystal(chain, gold) {
    if (!audio) return;
    const scale = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
    const note = 784 * 2 ** (scale[Math.min(chain, scale.length - 1)] / 12);
    tone({ from: note, time: 0.17, type: 'sine', level: 0.13 });
    tone({ from: note * 2, time: 0.11, type: 'triangle', level: 0.07 });
    if (gold) {
      // Rich golden star trophy shimmer!
      tone({ from: note * 1.25, time: 0.34, type: 'triangle', level: 0.17, delay: 0.04 });
      tone({ from: note * 1.5, time: 0.42, type: 'sine', level: 0.16, delay: 0.09 });
      tone({ from: note * 2, time: 0.38, type: 'triangle', level: 0.11, delay: 0.14 });
    }
  },
  shield() {
    if (!audio) return;
    // Resonant futuristic energy-shield activation swell
    tone({ from: 330, to: 659.25, time: 0.28, type: 'triangle', level: 0.22 });
    tone({ from: 493.88, to: 987.77, time: 0.34, type: 'sine', level: 0.18, delay: 0.05 });
    burst({ from: 1200, to: 4200, time: 0.26, level: 0.14, q: 2.2 });
  },
  boost() {
    if (!audio) return;
    // Electric lightning-bolt hype surge + turbo zip
    burst({ from: 600, to: 5400, time: 0.34, level: 0.28, q: 1.5 });
    tone({ from: 260, to: 1046.5, time: 0.24, type: 'sawtooth', level: 0.11 });
    tone({ from: 523.25, to: 1318.5, time: 0.28, type: 'triangle', level: 0.18, delay: 0.06 });
  },
  padBoost() {
    if (!audio) return;
    // High-energy snow turbo pad whoosh + rising harmonic chord
    burst({ from: 420, to: 6200, time: 0.48, level: 0.34, q: 1.2 });
    tone({ from: 196, to: 784, time: 0.3, type: 'sawtooth', level: 0.09 });
    tone({ from: 392, to: 1174.66, time: 0.32, type: 'triangle', level: 0.16, delay: 0.04 });
  },
  clock() {
    if (!audio) return;
    // Crisp arcade time-extend double bell (+5s)
    tone({ from: 1046.5, time: 0.2, type: 'triangle', level: 0.2 });
    tone({ from: 1567.98, time: 0.36, type: 'sine', level: 0.2, delay: 0.09 });
  },
  goal() {
    if (!audio) return;
    [523.25, 659.26, 783.99, 1046.5].forEach((note, i) => tone({ from: note, time: 0.4, type: 'triangle', level: 0.2, delay: 0.12 + i * 0.1 }));
  },
  rush() {
    if (!audio) return;
    burst({ from: 300, to: 5200, time: 0.7, level: 0.5 });
    [392, 523.25, 659.26, 1046.5].forEach((note, i) => tone({ from: note, time: 0.6, type: 'sawtooth', level: 0.08, delay: i * 0.05 }));
  },
  jump(big) {
    if (!audio) return;
    // Door ollie snap + upward winter wind whoosh
    tone({ from: 210 * vary(), to: big ? 480 : 340, time: 0.14, type: 'triangle', level: 0.22 });
    burst({ from: 520 * vary(), to: big ? 2900 : 1850, time: big ? 0.42 : 0.24, level: big ? 0.5 : 0.32 });
  },
  land(force) {
    if (!audio) return;
    const f = Math.min(1, Math.max(0.2, force));
    // Tactile snowboard stomp: deep packed-snow thump + crisp board flex slap + crunching powder spray
    tone({ from: 148 * vary(), to: 42, time: 0.24, type: 'sine', level: 0.44 + f * 0.34 });
    tone({ from: 280 * vary(), to: 92, time: 0.09, type: 'triangle', level: 0.22 + f * 0.16 });
    burst({ from: 2200 * vary(), to: 380, time: 0.28 + f * 0.1, level: 0.32 + f * 0.34, q: 0.7, type: 'bandpass' });
    burst({ from: 4800 * vary(), to: 1400, time: 0.14, level: 0.14 + f * 0.16, q: 1.1, type: 'highpass' });
  },
  rail() {
    if (!audio) return;
    // Bright hollow metallic rail clang
    tone({ from: 1240 * vary(), time: 0.35, type: 'triangle', level: 0.18 });
    tone({ from: 1870 * vary(), time: 0.24, level: 0.12 });
  },
  trick(combo) {
    if (!audio) return;
    const root = 523.25 * 2 ** ((Math.min(combo, 5) - 1) * 2 / 12);
    [1, 1.26, 1.5, 2].forEach((step, i) => tone({ from: root * step, time: 0.34, type: 'triangle', level: 0.2, delay: i * 0.06 }));
  },
  closeCall() {
    if (!audio) return;
    burst({ from: 2600 * vary(), to: 600, time: 0.22, level: 0.32, q: 1.6 });
  },
  crash() {
    if (!audio) return;
    // Heavy wipeout impact: deep body-in-snow thud + tumbling snow skid + expressive "uh-oh" vocal slide
    tone({ from: 125, to: 30, time: 0.48, level: 0.8 });
    burst({ from: 2400, to: 160, time: 0.65, level: 0.72, type: 'lowpass' });
    burst({ from: 3200, to: 700, time: 0.42, level: 0.34, q: 1.2, type: 'bandpass' });
    // Expressive descending female-register formant inflection ("whoa-oh!")
    tone({ from: 540, to: 310, time: 0.26, type: 'triangle', level: 0.18, delay: 0.04 });
    tone({ from: 390, to: 220, time: 0.34, type: 'sine', level: 0.16, delay: 0.16 });
  },
  hurt() {
    if (!audio) return;
    // Snappy wipeout/stumble: snow impact thump + powder crunch + quick expressive "oof!" vocal inflection
    tone({ from: 145 * vary(), to: 42, time: 0.3, type: 'sine', level: 0.68 });
    burst({ from: 2300 * vary(), to: 210, time: 0.42, level: 0.58, type: 'lowpass' });
    burst({ from: 3400 * vary(), to: 900, time: 0.26, level: 0.28, q: 1.1, type: 'bandpass' });
    tone({ from: 520 * vary(), to: 320, time: 0.18, type: 'triangle', level: 0.19, delay: 0.03 });
    tone({ from: 370 * vary(), to: 245, time: 0.22, type: 'sine', level: 0.15, delay: 0.11 });
  },
  finish() {
    if (!audio) return;
    // Celebratory peak-to-base finish fanfare
    const fanfare = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    fanfare.forEach((freq, i) => {
      tone({ from: freq, time: i === fanfare.length - 1 ? 0.85 : 0.34, type: 'triangle', level: 0.22, delay: i * 0.09 });
    });
    burst({ from: 1800, to: 4200, time: 0.5, level: 0.22 });
  },
  checkpoint() {
    if (!audio) return;
    // Bright uplifting checkpoint chime (+12s)
    [587.33, 880, 1174.66].forEach((freq, i) => {
      tone({ from: freq, time: 0.32, type: 'triangle', level: 0.2, delay: i * 0.07 });
    });
  },
  tick() {
    if (!audio) return;
    tone({ from: 980, to: 820, time: 0.07, type: 'sine', level: 0.14 });
  },
  doorBurst() {
    if (!audio) return;
    // Wood cracking, hinges giving up, snow exploding off the door
    burst({ from: 3400, to: 500, time: 0.16, level: 0.7, type: 'bandpass', q: 1.1 });
    burst({ from: 1800, to: 220, time: 0.4, level: 0.75, type: 'lowpass' });
    tone({ from: 160, to: 44, time: 0.42, level: 0.85 });
    burst({ from: 2600, to: 900, time: 0.55, level: 0.4, type: 'highpass', delay: 0.05 });
    // Starting horn right behind it: she is coming through
    tone({ from: 587.33, to: 880, time: 0.26, type: 'triangle', level: 0.2, delay: 0.09 });
  },
  gateDrop() {
    if (!audio) return;
    // Porch-step kick-off thump + crisp starting horn
    burst({ from: 1900, to: 420, time: 0.18, level: 0.42, q: 1.8 });
    tone({ from: 145, to: 68, time: 0.16, type: 'triangle', level: 0.35 });
    tone({ from: 587.33, to: 880, time: 0.24, type: 'triangle', level: 0.22, delay: 0.03 });
  },
};

// ---------- Lo-Fi Hip-Hop Music Engine ----------
function playRhodes(frequency, start, length, level = 0.09) {
  // Subtle vintage tape pitch wobble
  const drift = 1 + (Math.random() - 0.5) * 0.004;
  const body = audio.createOscillator();
  body.type = 'sine';
  body.frequency.setValueAtTime(frequency * drift, start);

  const tine = audio.createOscillator();
  tine.type = 'triangle';
  tine.frequency.setValueAtTime(frequency * 2 * drift, start);

  const bodyEnv = makeGain(0, musicTone);
  bodyEnv.gain.setValueAtTime(0, start);
  bodyEnv.gain.linearRampToValueAtTime(level, start + 0.02);
  bodyEnv.gain.exponentialRampToValueAtTime(level * 0.55, start + length * 0.45);
  bodyEnv.gain.exponentialRampToValueAtTime(0.0008, start + length);

  const tineEnv = makeGain(0, musicTone);
  tineEnv.gain.setValueAtTime(0, start);
  tineEnv.gain.linearRampToValueAtTime(level * 0.28, start + 0.008);
  tineEnv.gain.exponentialRampToValueAtTime(0.0008, start + Math.min(0.45, length * 0.4));

  body.connect(bodyEnv);
  tine.connect(tineEnv);
  body.start(start);
  tine.start(start);
  body.stop(start + length + 0.04);
  tine.stop(start + length + 0.04);
}

function playSubBass(frequency, start, length, level = 0.34) {
  const osc = audio.createOscillator();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(frequency, start);
  const lp = audio.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 260;
  const env = makeGain(0, music);
  env.gain.setValueAtTime(0, start);
  env.gain.linearRampToValueAtTime(level, start + 0.015);
  env.gain.exponentialRampToValueAtTime(0.001, start + length);
  osc.connect(lp).connect(env);
  osc.start(start);
  osc.stop(start + length + 0.03);
}

function playKick(start, power = 1) {
  const osc = audio.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(132, start);
  osc.frequency.exponentialRampToValueAtTime(46, start + 0.09);
  osc.frequency.exponentialRampToValueAtTime(34, start + 0.22);
  const env = makeGain(0, music);
  env.gain.setValueAtTime(0, start);
  env.gain.linearRampToValueAtTime(0.55 * power, start + 0.005);
  env.gain.exponentialRampToValueAtTime(0.001, start + 0.24);
  osc.connect(env);
  osc.start(start);
  osc.stop(start + 0.26);
}

function playSnare(start, power = 1) {
  // Laid-back dusty boom-bap snare: woody body + warm filtered snap
  const t = start + 0.007;
  const body = audio.createOscillator();
  body.type = 'triangle';
  body.frequency.setValueAtTime(195, t);
  body.frequency.exponentialRampToValueAtTime(125, t + 0.08);
  const bodyEnv = makeGain(0, musicTone);
  bodyEnv.gain.setValueAtTime(0, t);
  bodyEnv.gain.linearRampToValueAtTime(0.24 * power, t + 0.004);
  bodyEnv.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
  body.connect(bodyEnv);
  body.start(t);
  body.stop(t + 0.13);

  burst({ from: 2200, to: 950, time: 0.14, level: 0.22 * power, q: 0.9, type: 'bandpass', target: music, at: t });
}

function playHat(start, open = false, level = 0.085) {
  burst({
    from: open ? 6800 : 7600,
    to: open ? 4800 : 5400,
    time: open ? 0.16 : 0.042,
    level,
    q: 1.4,
    type: 'highpass',
    target: music,
    at: start,
  });
}

export function setRush(on) {
  rushing = on;
  if (!audio) return;
  const now = audio.currentTime;
  music.gain.setTargetAtTime(musicLevel(), now, 0.2);
  if (musicTone) musicTone.frequency.setTargetAtTime(on ? 5200 : 3000, now, 0.25);
}

// Queue steps slightly ahead of time on a swung 16th-note grid so the pocket stays tight
function scheduleMusic() {
  if (audio.state !== 'running') return;
  if (nextStepTime < audio.currentTime) nextStepTime = audio.currentTime + 0.04;
  while (nextStepTime < audio.currentTime + 0.4) {
    const barIdx = Math.floor(stepIndex / 16) % BARS.length;
    const step = stepIndex % 16;
    const bar = BARS[barIdx];
    const swungTime = nextStepTime + (step % 2 === 1 ? STEP * SWING : 0);

    // Rolled Rhodes 9th chord on beat 1, plus a gentle warm re-comp on the "and" of 3 on alternating bars
    if (step === 0) {
      bar.chord.forEach((n, i) => playRhodes(NOTES[n], swungTime + i * 0.022, STEP * 14.5, 0.105));
    } else if (step === 10 && barIdx % 2 === 1) {
      bar.chord.slice(1).forEach((n, i) => playRhodes(NOTES[n], swungTime + i * 0.018, STEP * 5.2, 0.07));
    }

    // Warm sub-bass pocket locked with the kick
    if (step === 0) playSubBass(NOTES[bar.bass], swungTime, STEP * 6.5, 0.34);
    else if (step === 7) playSubBass(NOTES[bar.bass], swungTime, STEP * 3.0, 0.25);
    else if (step === 10) playSubBass(NOTES[bar.fifth], swungTime, STEP * 4.5, 0.28);

    // Boom-bap drums (always grooving; double-time hats + extra kick punch during Powder Rush)
    if (step === 0 || step === 10) playKick(swungTime, 1);
    else if (step === 7) playKick(swungTime, 0.72);
    else if (step === 14 && (barIdx % 2 === 1 || rushing)) playKick(swungTime, 0.65);

    if (step === 4 || step === 12) playSnare(swungTime, rushing ? 1.12 : 0.95);
    else if (step === 15 && barIdx % 4 === 3) playSnare(swungTime, 0.38); // subtle ghost snare turnaround

    if (step % 2 === 0) {
      const open = step === 14 && (barIdx % 2 === 0 || rushing);
      const accent = step % 4 === 0 ? 0.06 : 0.04;
      playHat(swungTime, open, rushing ? accent * 1.35 : accent);
    } else if (rushing) {
      playHat(swungTime, false, 0.034);
    }

    // Sparse chill lo-fi bell/rhodes melody accents on 8th-note grid
    if (step % 2 === 0) {
      const leadNote = bar.lead[step / 2];
      if (leadNote) {
        const freq = NOTES[leadNote] * (rushing ? 2 : 1);
        playRhodes(freq, swungTime + 0.005, STEP * 3.4, rushing ? 0.1 : 0.085);
      }
    }

    stepIndex += 1;
    nextStepTime += STEP;
  }
}

// Used by the playtest to check that sound is really being produced
export function measureSound() {
  if (!audio) return null;
  const meter = audio.createAnalyser();
  meter.fftSize = 2048;
  master.connect(meter);
  const data = new Float32Array(meter.fftSize);
  return {
    read() {
      meter.getFloatTimeDomainData(data);
      return data.reduce((peak, value) => Math.max(peak, Math.abs(value)), 0);
    },
    state: () => audio.state,
  };
}
