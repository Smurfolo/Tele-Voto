// Writes the music beds, lobby.mp3, tension.mp3 and panic.mp3, and the crown's fanfare.mp3 from the notes below: `node scripts/make-music.mjs`.
// Needs ffmpeg on the PATH. The same notes always give the same sound.
//
// Each piece is rendered on a ring: a note that rings past the last bar lands on the first one, so the
// end already contains what the beginning needs. MP3 adds silence at both ends of a file, so the file
// carries a little of the ring before and after the loop, and the engine loops a region inside it.
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createRng } from "../packages/sdk/src/rng.ts";

const RATE = 44_100;
/** Extra music before and after the loop region. Must match loopStartSec in credits.ts. */
const MARGIN_SEC = 0.5;
const OUT = new URL("../apps/web/public/audio/", import.meta.url);
const BEATS = 4;

const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

/** A wooden bar struck softly: the note, and a short knock two octaves up. */
const mallet = (freq) => (t) =>
  Math.sin(2 * Math.PI * freq * t) * Math.exp(-t * 5) + 0.22 * Math.sin(8 * Math.PI * freq * t) * Math.exp(-t * 22);
/** A round plucked bass. */
const bass = (freq) => (t) =>
  (Math.sin(2 * Math.PI * freq * t) + 0.3 * Math.sin(4 * Math.PI * freq * t)) * Math.exp(-t * 3.2);
/** A held chord note that breathes in and out over `length` seconds. */
const pad = (freq, length) => (t) => (t < length ? Math.sin(2 * Math.PI * freq * t) * Math.sin((Math.PI * t) / length) ** 2 : 0);
/** Warm brass: it opens bright, settles darker, and a held note gets a slow vibrato. */
const brass = (freq, length) => (t) => {
  const phase = 2 * Math.PI * freq * t + 0.05 * Math.min(1, t * 2) * Math.sin(2 * Math.PI * 5.2 * t);
  const bright = 0.35 + 0.4 * Math.exp(-t * 7);
  let value = 0;
  for (let k = 1; k <= 7; k += 1) value += (Math.sin(k * phase) * bright ** (k - 1)) / Math.sqrt(k);
  return value * Math.min(1, t / 0.025) * (t < length ? 1 : Math.exp(-(t - length) * 9));
};
/** A small bell. */
const bell = (freq) => (t) =>
  Math.sin(2 * Math.PI * freq * t) * Math.exp(-t * 3.5) + 0.35 * Math.sin(2 * Math.PI * freq * 2.76 * t) * Math.exp(-t * 9);
/** A kettledrum: the pitch drops as the skin settles. */
const drum = (freq) => (t) => Math.sin(2 * Math.PI * (freq * t + 1.2 * (1 - Math.exp(-t * 25)))) * Math.exp(-t * 4.5);
/** A brush on paper. */
const brush = (rng) => {
  let last = 0;
  return (t) => {
    const white = rng.next() * 2 - 1;
    const bright = white - last;
    last = white;
    return bright * 0.5 * Math.exp(-t * 60);
  };
};

function createRing(bpm, bars) {
  const beat = 60 / bpm;
  const length = Math.round(bars * BEATS * beat * RATE);
  const channels = [new Float32Array(length), new Float32Array(length)];
  return {
    beat,
    length,
    channels,
    /** Plays `voice` at a beat of the piece; `pan` runs from -1 (left) to 1 (right). */
    add(voice, atBeat, { gain, seconds, pan = 0 }) {
      const start = Math.round(atBeat * beat * RATE);
      const sides = [gain * Math.sqrt((1 - pan) / 2), gain * Math.sqrt((1 + pan) / 2)];
      const samples = Math.round(seconds * RATE);
      for (let i = 0; i < samples; i += 1) {
        const attack = Math.min(1, i / (0.004 * RATE));
        const release = Math.min(1, (samples - i) / (0.02 * RATE));
        const value = voice(i / RATE) * attack * release;
        channels.forEach((channel, side) => {
          channel[(start + i) % length] += value * sides[side];
        });
      }
    },
  };
}

/** Two quiet repeats, crossing sides, also around the ring. */
function addEcho({ channels, length, beat }) {
  const dry = channels.map((channel) => channel.slice());
  const step = Math.round(beat * 0.75 * RATE);
  for (const [repeat, gain] of [[1, 0.2], [2, 0.08]]) {
    channels.forEach((channel, side) => {
      const from = dry[(side + repeat) % 2];
      for (let i = 0; i < length; i += 1) channel[i] += gain * from[(i - repeat * step + 2 * length) % length];
    });
  }
}

/** A chord per bar: bass note, then the notes above it. */
const LOBBY_CHORDS = [
  [36, 60, 64, 67], [33, 57, 60, 64], [41, 57, 60, 65], [43, 59, 62, 67],
  [36, 60, 64, 67], [40, 59, 64, 67], [41, 57, 60, 65], [43, 59, 62, 67],
];
/** [beat within the four bars, note]. Few notes, with room between them. */
const LOBBY_CALL = [[0, 76], [1.5, 79], [2, 76], [4, 72], [5.5, 76], [8, 77], [9.5, 81], [10, 77], [12, 74], [13.5, 79]];
const LOBBY_ANSWER = [[0, 76], [1.5, 79], [2, 84], [4, 83], [5.5, 79], [8, 81], [9.5, 77], [10, 74], [12, 74], [13, 71]];

function lobby() {
  const ring = createRing(104, 16);
  const rng = createRng(7);
  for (let bar = 0; bar < 16; bar += 1) {
    const [root, ...notes] = LOBBY_CHORDS[bar % 8];
    const at = bar * BEATS;
    ring.add(bass(hz(root)), at, { gain: 0.5, seconds: 1.2 });
    ring.add(bass(hz(root + 7)), at + 2, { gain: 0.32, seconds: 1 });
    for (const offbeat of [1, 3]) notes.forEach((note, i) => ring.add(mallet(hz(note)), at + offbeat, { gain: 0.11, seconds: 0.8, pan: (i - 1) * 0.5 }));
    for (let half = 0; half < 8; half += 1) ring.add(brush(rng), at + half / 2, { gain: half % 2 ? 0.07 : 0.035, seconds: 0.09, pan: 0.3 });
  }
  // The tune rests in bars 9 to 12, so the ear gets a break before it comes round again.
  for (const [firstBar, tune] of [[0, LOBBY_CALL], [4, LOBBY_ANSWER], [12, LOBBY_ANSWER]]) {
    for (const [beat, note] of tune) ring.add(mallet(hz(note)), firstBar * BEATS + beat, { gain: 0.3, seconds: 1.2, pan: -0.15 });
  }
  addEcho(ring);
  return ring;
}

const TENSION_CHORDS = [[45, 57, 60, 64], [41, 57, 60, 65], [38, 57, 62, 65], [40, 56, 59, 64]];

function tension(bpm = 96) {
  const ring = createRing(bpm, 16);
  const rng = createRng(11);
  for (let bar = 0; bar < 16; bar += 1) {
    const [root, ...notes] = TENSION_CHORDS[Math.floor(bar / 2) % 4];
    const at = bar * BEATS;
    for (const beat of [0, 1.5, 2.5]) ring.add(bass(hz(root)), at + beat, { gain: beat === 0 ? 0.42 : 0.24, seconds: 0.8 });
    // Clockwork: the chord one note at a time, side to side.
    for (let step = 0; step < 4; step += 1) ring.add(mallet(hz(notes[step % 3] + 12)), at + step + 0.5, { gain: 0.13, seconds: 0.7, pan: step % 2 ? 0.45 : -0.45 });
    for (let beat = 0; beat < BEATS; beat += 1) ring.add(brush(rng), at + beat, { gain: 0.05, seconds: 0.08 });
    if (bar % 2 === 0) notes.forEach((note, i) => ring.add(pad(hz(note), 8 * ring.beat), at, { gain: 0.06, seconds: 8 * ring.beat, pan: (i - 1) * 0.6 }));
  }
  addEcho(ring);
  return ring;
}

/** The same clockwork running away, with a drum pushing it along. */
function panic() {
  const ring = tension(132);
  for (let beat = 0; beat < 16 * BEATS; beat += 1) ring.add(drum(beat % 4 === 0 ? 58 : 82), beat, { gain: beat % 4 === 0 ? 0.42 : 0.16, seconds: 0.5 });
  return ring;
}

/** Ends before the finale brings the lobby bed back, 3 s after the crown lands (FINALE_TIMING). */
const FANFARE_SEC = 2.9;

/** Three quick steps up to the crown, a held chord, and bells falling over it. */
function fanfare() {
  const ring = createRing(60, FANFARE_SEC / BEATS);
  const landing = 0.42;
  [67, 67, 72].forEach((note, i) => {
    ring.add(brass(hz(note), 0.09), i * 0.14, { gain: 0.3, seconds: 0.3, pan: -0.2 });
    ring.add(brass(hz(note - 5), 0.09), i * 0.14, { gain: 0.16, seconds: 0.3, pan: 0.25 });
  });
  for (const [note, gain, pan] of [[48, 0.2, 0], [60, 0.18, -0.4], [64, 0.17, 0.4], [67, 0.17, -0.2], [76, 0.24, 0.1]]) {
    ring.add(brass(hz(note), 1.15), landing, { gain, seconds: 1.75, pan });
  }
  ring.add(drum(65), landing, { gain: 0.75, seconds: 1.2 });
  [96, 91, 88, 84, 91, 88, 84, 79].forEach((note, i) => {
    ring.add(bell(hz(note)), landing + 0.2 + i * 0.11, { gain: 0.13, seconds: 1.2, pan: i % 2 ? 0.5 : -0.5 });
  });
  return ring;
}

/** The ring as 16-bit stereo, from `marginSec` before its start to `marginSec` after its end. */
function toPcm({ channels, length }, peakTarget, marginSec) {
  const peak = channels.reduce((top, channel) => channel.reduce((most, value) => Math.max(most, Math.abs(value)), top), 0);
  const margin = Math.round(marginSec * RATE);
  const frames = length + 2 * margin;
  const pcm = Buffer.alloc(frames * 4);
  for (let i = 0; i < frames; i += 1) {
    channels.forEach((channel, side) => {
      const value = channel[(i - margin + length) % length];
      pcm.writeInt16LE(Math.round((value / peak) * peakTarget * 32_767), i * 4 + side * 2);
    });
  }
  return pcm;
}

// The peaks bring the beds to about the same loudness, under the sound effects.
for (const { name, ring, peak, margin } of [
  { name: "lobby", ring: lobby(), peak: 0.5, margin: MARGIN_SEC },
  { name: "tension", ring: tension(), peak: 0.4, margin: MARGIN_SEC },
  { name: "panic", ring: panic(), peak: 0.4, margin: MARGIN_SEC },
  { name: "fanfare", ring: fanfare(), peak: 0.6, margin: 0 },
]) {
  const file = fileURLToPath(new URL(`${name}.mp3`, OUT));
  const args = ["-y", "-loglevel", "error", "-f", "s16le", "-ar", String(RATE), "-ac", "2", "-i", "pipe:0", "-b:a", "128k", "-map_metadata", "-1", file];
  const { status, stderr } = spawnSync("ffmpeg", args, { input: toPcm(ring, peak, margin) });
  if (status !== 0) throw new Error(`ffmpeg could not write ${name}.mp3: ${String(stderr)}`);
  console.log(`${name}.mp3: music from ${margin} s to ${margin + ring.length / RATE} s`);
}
