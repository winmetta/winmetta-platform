// The fixed list of bell sounds (docs/meditation-bell.md §8). The app, the CSV and the analytics
// events all use these ids, so an id is never reused or renamed.
import type { MessageKey } from '../../i18n/messages';

/** A generated tone: pitch in Hz, decay in seconds, and an optional beating twin (Hz) for a larger bell. */
export interface Synth {
  base: number;
  decay: number;
  shimmer?: number;
  /** Strength of each partial as [multiple of the pitch, level]; a struck bell when left out. */
  partials?: [number, number][];
  /** Seconds the sound takes to swell to full volume; quick when left out. */
  attack?: number;
  /**
   * A short run of notes instead of one strike: each is a multiple of `base`, started
   * `noteGap` seconds after the one before (default 0.4).
   */
  notes?: number[];
  noteGap?: number;
}

export interface BellSound {
  /** Stable id: stored state, CSV `sound` column, analytics. */
  id: string;
  /** Message key of the display name. */
  name: MessageKey;
  /**
   * File name under public/audio/ (with its content hash), or null until the sound is added.
   * The WinMetta sounds stay null until Win Metta's ownership of the recording is confirmed
   * (§8.1) and scripts/make-bell-sounds.sh has produced them.
   */
  file: string | null;
  /** Length of one strike in seconds, from the prepared file. */
  seconds: number | null;
  licence: string;
  /**
   * The generated tone (pitch in Hz, decay in seconds). Played when `file` is null: always for the
   * built-in chimes (§8.1), and for a recorded sound until its file exists.
   */
  synth: Synth;
}

const generated = (id: string, name: MessageKey, synth: Synth): BellSound => ({
  id,
  name,
  file: null,
  seconds: null,
  licence: 'Generated in the app',
  synth,
});

const mellow: [number, number][] = [
  [1, 1],
  [2, 0.25],
  [3, 0.1],
];

export const sounds: readonly BellSound[] = [
  {
    id: 'soft-chime',
    name: 'bellSoundSoftChime',
    file: null,
    seconds: null,
    licence: 'Generated in the app',
    synth: { base: 294, decay: 2.2 },
  },
  {
    id: 'deep-chime',
    name: 'bellSoundDeepChime',
    file: null,
    seconds: null,
    licence: 'Generated in the app',
    synth: { base: 196, decay: 4.5 },
  },
  {
    id: 'long-chime',
    name: 'bellSoundLongChime',
    file: null,
    seconds: null,
    licence: 'Generated in the app',
    synth: { base: 174, decay: 10, shimmer: 1.2 },
  },
  // Soft, notification-style tones (new ids are only ever added, never reused or renamed).
  generated('soft-ding', 'bellSoundSoftDing', {
    base: 659,
    decay: 1.4,
    partials: mellow,
  }),
  generated('two-note-chime', 'bellSoundTwoNoteChime', {
    base: 523,
    decay: 2.2,
    partials: mellow,
    notes: [1, 1.25],
    noteGap: 0.35,
  }),
  generated('rising-chime', 'bellSoundRisingChime', {
    base: 440,
    decay: 2.4,
    partials: mellow,
    notes: [1, 1.25, 1.5],
    noteGap: 0.3,
  }),
  generated('wind-chime', 'bellSoundWindChime', {
    base: 988,
    decay: 1.8,
    partials: [
      [1, 1],
      [2.76, 0.2],
    ],
    notes: [1, 1.5, 1.25, 2],
    noteGap: 0.18,
  }),
  // More bell-like tones.
  generated('crystal-bell', 'bellSoundCrystalBell', {
    base: 880,
    decay: 3.5,
    shimmer: 2,
    partials: [
      [1, 1],
      [2.76, 0.5],
      [5.4, 0.35],
      [8.93, 0.2],
    ],
  }),
  generated('singing-bowl', 'bellSoundSingingBowl', {
    base: 220,
    decay: 8,
    shimmer: 1.5,
    attack: 0.08,
    partials: [
      [1, 1],
      [2.71, 0.55],
      [5.15, 0.25],
    ],
  }),
  generated('temple-gong', 'bellSoundTempleGong', {
    base: 110,
    decay: 9,
    shimmer: 0.8,
    partials: [
      [1, 1],
      [1.5, 0.4],
      [2, 0.5],
      [2.76, 0.35],
      [4.1, 0.2],
    ],
  }),
];

export const soundIds: readonly string[] = sounds.map((sound) => sound.id);
export const isSoundId = (value: string): boolean => soundIds.includes(value);
export const soundById = (id: string): BellSound | undefined =>
  sounds.find((sound) => sound.id === id);

/** Defaults (§3.3): a short start bell once; a long end bell, three times. */
export const defaultStartSound = 'off';
export const defaultEndSound = 'long-chime';
export const defaultEndRings = 3;

/** Each strike starts this long after the one before it (§8.1). */
export const ringSpacingSeconds = 5;

/** Start times, in seconds from the first strike, of a bell rung `rings` times. */
export const ringOffsets = (rings: number): number[] =>
  Array.from({ length: rings }, (_, i) => i * ringSpacingSeconds);
