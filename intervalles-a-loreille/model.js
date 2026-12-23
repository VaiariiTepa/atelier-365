/* Pure music theory + playback timing. No DOM, network, audio or storage at load. */
(function (scope) {
  'use strict';
  const naturals = Object.freeze(['Do', 'Ré', 'Mi', 'Fa', 'Sol', 'La', 'Si']);
  const pitches = Object.freeze([0, 2, 4, 5, 7, 9, 11]);
  const alterations = Object.freeze({ '-2': ['♭♭', 'double bémol'], '-1': ['♭', 'bémol'], 0: ['', ''], 1: ['♯', 'dièse'], 2: ['♯♯', 'double dièse'] });
  const intervals = Object.freeze([
    ['Unisson', 0], ['Seconde mineure', 1], ['Seconde majeure', 1],
    ['Tierce mineure', 2], ['Tierce majeure', 2], ['Quarte juste', 3],
    ['Quarte augmentée (triton)', 3], ['Quinte juste', 4], ['Sixte mineure', 5],
    ['Sixte majeure', 5], ['Septième mineure', 6], ['Septième majeure', 6], ['Octave', 7],
  ].map(([label, steps], semitones) => Object.freeze({ label, steps, semitones })));
  const START = 60;
  const GAP = 7;
  const MAX_PLAYABLE = 127;

  function integer(value) {
    if (typeof value === 'number' && Number.isInteger(value)) return value;
    if (typeof value === 'string' && /^(?:0|[1-9]\d*)$/.test(value) && Number.isSafeInteger(Number(value))) return Number(value);
    throw new RangeError('Une valeur entière est attendue.');
  }
  function frequency(value) {
    const midi = integer(value);
    if (midi < 0 || midi > MAX_PLAYABLE) throw new RangeError('Note hors de la plage MIDI.');
    return 440 * 2 ** ((midi - 69) / 12);
  }
  function spell(diatonic, midi) {
    const letter = diatonic % 7;
    const octave = Math.floor(diatonic / 7) - 1;
    const accidental = midi - (12 * (octave + 1) + pitches[letter]);
    if (!Object.hasOwn(alterations, accidental)) throw new RangeError('Altération hors du modèle.');
    const [glyph, spoken] = alterations[accidental];
    return Object.freeze({ midi, letter, octave, accidental, hz: frequency(midi), name: `${naturals[letter]}${glyph} ${octave}`, verbal: `${naturals[letter]}${spoken ? ' ' + spoken : ''} ${octave}` });
  }

  // Radically different registers are not needed for the first exercises. The reference
  // range still crosses two octave boundaries; every landing is spelled diatonically.
  const roots = Object.freeze([3, 4, 5].flatMap(octave => naturals.map((_, i) => ({ i, octave })))
    .filter(({ i, octave }) => octave < 5 || i === 0)
    .map(({ i, octave }) => spell((octave + 1) * 7 + i, 12 * (octave + 1) + pitches[i])));
  const starting = new Map(roots.map(root => [root.midi, root]));

  function selection(value = START, steps = GAP) {
    const root = starting.get(integer(value));
    const semitones = integer(steps);
    if (!root || semitones < 0 || semitones >= intervals.length) throw new RangeError('Choisis une note de départ et un intervalle proposés.');
    const interval = intervals[semitones];
    const target = spell((root.octave + 1) * 7 + root.letter + interval.steps, root.midi + interval.semitones);
    const ratio = 2 ** (interval.semitones / 12);
    return Object.freeze({ root, target, interval, ratio });
  }

  function playPlan(chosen, mode) {
    const val = selection(chosen.root.midi, chosen.interval.semitones);
    const [a, b] = [val.root.hz, val.target.hz];
    const st = .044;
    if (mode === 'sequence') {
      const second = .691, release = 1.219, firstStop = .566;
      return {
        markerA: [st, firstStop], markerB: [second, release], finished: release + .035,
        notes: [{ hz: a, start: st, end: firstStop, gain: .17 }, { hz: b, start: second, end: release, gain: .17 }],
      };
    }
    if (mode !== 'harmonic') throw new RangeError('Mode inconnu.');
    const end = .923;
    return {
      markerA: [st, end], markerB: [st, end], finished: end + .035,
      notes: a === b ? [{ hz: a, start: st, end, gain: .17 }]
        : [{ hz: a, start: st, end, gain: .112 }, { hz: b, start: st, end, gain: .112 }],
    };
  }
  const api = Object.freeze({ START, GAP, intervals, roots, selection, frequency, playPlan });
  if (typeof module === 'object' && module.exports) module.exports = api;
  else Object.defineProperty(scope, 'AtlasIntervals', { value: api });
}(typeof globalThis === 'object' ? globalThis : this));
