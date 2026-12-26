// The songbook. Every tune here was written for this game.
//
// steps    slots in a bar (16 = straight sixteenths, 12 = triplets: jigs, shuffles, swing)
// tunes    "note:steps", | between bars, r = rest, ! accent, * tremolo picking, / slide into the note
// sections ch: chords, one per bar (a,b = two in a bar). p: parts [instrument, what to play, level, options]:
//          m:tune  s:strum  r:finger roll  b:bass line  p:held chords round a pitch  h:chord hits   (see score.js)
//          d: drum lanes, X x o loud to soft. fill, crash, rise, hits: what happens at the edges.
// form     running order, loop = where it goes back to. final = what the last lap adds. trim = loudness match in dB.
const GALLOP = { kick: 'x...x...x...x...', snare: '..oo..xo..oo..xo', shaker: 'x.oox.oox.oox.oo' };
const TRAIN = { kick: 'x.......x.......', brush: 'oxoXoxoXoxoXoxoX', snare: '....x.......x..o' };

export const SONGS = {
  // ------------------------------------------------------------------ twangy spaghetti western
  sundown: {
    name: 'Last Light Showdown', blurb: 'Twang guitar, a lone whistle and two trumpets riding into the sun.', bpm: 148, steps: 16, key: 'E minor', fill: 'toms', trim: -1.5, hall: 2.2,
    tunes: {
      riff: 'E3:2 E3:1 E3:1 G3:2 A3:2 B3:4 A3:2 G3:2 | D3:2 D3:1 D3:1 F#3:2 G3:2 A3:4 G3:2 F#3:2 | C3:2 C3:1 C3:1 E3:2 F#3:2 G3:4 F#3:2 E3:2 | B2:2 B2:1 B2:1 D#3:2 F#3:2 A3:4 F#3:2 D#3:2',
      a1: 'E5:6 D5:2 B4:4 G4:4 | A4:2 B4:10 G4:2 A4:2 | C5:6 B4:2 G4:4 E4:4 | F#4:2 A4:10 A4:2 B4:2 | E5:6 F#5:2 G5:4 E5:4 | D5:4 B4:8 D5:4 | D#5:6 C5:2 B4:4 A4:4 | G4:2 F#4:2 E4:8 B3:2 D4:2',
      a2: 'E5:6 D5:2 B4:4 G4:4 | A4:2 B4:10 G4:2 A4:2 | C5:6 B4:2 G4:4 E4:4 | F#4:2 A4:10 B4:2 D5:2 | G5:6 F#5:2 E5:4 D5:4 | F#5:4 D5:4 A4:8 | B4:2 C5:2 B4:2 A4:2 F#4:4 D#4:4 | E4:12 r:4',
      b: 'A4:2 C5:2 E5:8 D5:2 C5:2 | B4:12 G4:2 B4:2 | D5:2 E5:2 F#5:8 E5:2 D5:2 | B4:4 D5:4 G5:8 | A5:6 G5:2 E5:4 C5:4 | G5:6 F#5:2 E5:4 B4:4 | C5:4 E5:4 G5:6 E5:2 | F#5:4 D#5:4 B4:8',
      lament: 'G5:6 E5:2 C5:8 | D5:4 B4:12 | C5:4 E5:4 A5:6 G5:2 | G5:4 E5:12 | E5:4 G5:4 C6:6 B5:2 | B5:4 G5:4 D5:8 | F#5:4 A5:4 B5:6 A5:2 | B5:14 r:2',
      call: 'B5:12 A5:2 G5:2 | A5:14 r:2 | G5:8 E5:6 F#5:2 | D#5:14 r:2',
    },
    sections: {
      intro: { ch: 'Em D C B7', p: [['bari', 'm:riff', 1], ['ebass', 'b:R-------R-------', 0.7]], d: { taiko: 'x.......x..x....', shaker: '....x.......x...' }, hits: [[3, 'whip', 0.8]], fill: 'snare' },
      a: { ch: 'Em Em C D Em G B7 Em', p: [['twang', 'm:a1', 0.95], ['steel', 's:..d.D.du..d.D.du', 0.55], ['ebass', 'b:R.RRR.RRR.RR5.a.', 0.75]], d: GALLOP },
      a2: { ch: 'Em Em C D G D B7 Em', p: [['whistle', 'm:a2', 0.95, { o: 12 }], ['twang', 'm:a2', 0.6], ['steel', 's:..d.D.du..d.D.du', 0.55], ['brass', 'h:..........x.x-..', 0.5], ['ebass', 'b:R.RRR.RRR.RR5.a.', 0.75]], d: { ...GALLOP, tamb: '....x.......x...' }, hits: [[4, 'whip', 0.7]] },
      b: { ch: 'Am Em D G Am Em C B7', p: [['trumpet', 'm:b', 0.95], ['trumpet', 'm:b', 0.7, { h: -2, pan: -0.25 }], ['steel', 's:D..dD.duD..dD.du', 0.6], ['strings', 'p:64', 0.4], ['ebass', 'b:R.RRR.5.8.RR5.a.', 0.8]], d: { kick: 'x..xx...x..xx...', snare: '....x..o....x.oo', shaker: 'xoxoxoxoxoxoxoxo', tamb: '....x.......x...' }, fill: 'toms' },
      duel: { ch: 'Em D C B7 Em D C B7', v: 0.76, p: [['bari', 'm:riff', 1], ['whistle', 'm:call', 0.7], ['nylon', 'r:0121032101210321', 0.45], ['ebass', 'b:R-------R-----a-', 0.7]], d: { kick: 'x.......x.......', floor: '..xx..x...xx..xx', tamb: '....x.......x...' }, fill: 'build', hits: [[3, 'whip', 0.8]] },
      ride: { ch: 'C G Am Em C G B7 B7', p: [['trumpet', 'm:lament', 0.9], ['trumpet', 'm:lament', 0.65, { h: -2, pan: -0.25 }], ['choir', 'p:62', 0.55, { n: 4 }], ['nylon', 'r:0123212301232123', 0.5], ['ebass', 'b:R-....R.5-....a.', 0.8]], d: { kick: 'x.....x.x.......', snare: '........x.......', ride: 'x...x...x...x...' }, fill: 'build', rise: 16 },
      last: { ch: 'Em Em C D G D B7 Em', v: 1.04, p: [['trumpet', 'm:a2', 0.9], ['trumpet', 'm:a2', 0.65, { h: -2, pan: -0.25 }], ['twang', 'm:a2', 0.7], ['choir', 'p:64', 0.45], ['steel', 's:..d.D.du..d.D.du', 0.55], ['ebass', 'b:R.RRR.RRR.RR5.a.', 0.8]], d: { ...GALLOP, tamb: 'x.x.x.x.x.x.x.x.' } },
    },
    form: ['intro', 'a', 'a2', 'b', 'duel', 'ride', 'last', 'b'], loop: 1, final: { bpm: 162, trim: -1.1, up: 2, form: ['a2', 'b', 'last', 'duel'], plus: [['steel', 's:x.x.x.x.x.x.x.x.', 0.3]], d: { clap: '....x.......x...', tamb: 'xoxoxoxoxoxoxoxo' } },
  },

  // ------------------------------------------------------------------ bluegrass breakdown
  redriver: {
    name: 'Cottonwood Breakdown', blurb: 'Banjo rolls and a barn-dance fiddle, splashing through the ford.', bpm: 132, steps: 16, key: 'G major', fill: 'brushes', trim: -0.5, crash: 'tamb', hall: 1.4,
    tunes: {
      reel: 'D5:2 G5:2 B5:3! A5:1 G5:2 E5:2 D5:4 | A4:2 D5:2 F#5:3! E5:1 D5:2 B4:2 A4:4 | B4:2 E5:2 G5:3! F#5:1 E5:2 D5:2 B4:4 | C5:2 E5:2 G5:4 E5:2 D5:2 C5:4 | D5:2 G5:2 B5:3! A5:1 G5:2 A5:2 B5:4 | A5:2 F#5:2 D5:4 E5:2 F#5:2 A5:4 | G5:2 E5:2 C5:4 F#5:2 E5:2 D5:4 | G5:10 r:2 B4:2 C5:2',
      river: 'E5:8 G5:4 E5:4 | D5:12 B4:4 | C5:4 E5:4 G5:4 A5:4 | B5:12 r:4 | A5:6 G5:2 E5:4 C5:4 | B4:4 E5:4 G5:8 | A5:4 G5:4 F#5:4 E5:4 | D5:14 r:2',
      picks: 'G5:2 D5:1 B4:1 G4:2 B4:2 D5:1 B4:1 G4:1 B4:1 D5:4 | F5:2 C5:1 A4:1 F4:2 A4:2 C5:1 A4:1 F4:1 A4:1 C5:4 | E5:2 C5:1 G4:1 E4:2 G4:2 C5:1 D5:1 E5:1 G5:1 E5:2 C5:2 | D5:2 B4:1 D5:1 G5:2 B5:2 A5:1 G5:1 E5:1 D5:1 B4:4 | G5:2 D5:1 B4:1 G4:2 B4:2 D5:1 B4:1 G4:1 B4:1 D5:4 | F5:2 C5:1 A4:1 F4:2 A4:2 C5:1 D5:1 F5:1 A5:1 G5:2 F5:2 | E5:2 G5:1 E5:1 C5:2 E5:2 G5:1 E5:1 D5:1 C5:1 A4:4 | A4:1 D5:1 F#5:1 A5:1 F#5:2 D5:2 E5:1 F#5:1 G5:1 A5:1 B5:2 C6:2',
      mist: 'B4:4 E5:4 G5:8 | G5:4 E5:4 C5:8 | D5:4 G5:4 B5:8 | A5:14 r:2 | B5:4 G5:4 E5:8 | E5:4 G5:4 C6:8 | B5:4 A5:4 G5:4 E5:4 | F#5:6 G5:2 A5:8',
      low: 'G3:8 D4:8 | C4:8 G3:8 | B3:8 G3:8 | D4:16 | G3:8 B3:8 | C4:8 E4:8 | D4:8 B3:8 | A3:8 D4:8',
    },
    sections: {
      intro: { ch: 'G G C D', p: [['banjo', 'r:02*1023*02*1032*', 0.9, { drone: 67, lo: 60 }], ['upright', 'b:R.......5.......', 0.6]], d: { spoon: '....x..x....x.xx' }, crash: 0, fill: 'brushes' },
      a: { ch: 'G D Em C G D C,D G', p: [['fiddle', 'm:reel', 0.95], ['banjo', 'r:02*1023*02*1032*', 0.62, { lo: 60 }], ['mando', 'h:....x.......x...', 0.55, { d: 1 }], ['steel', 's:....d.u.....D.du', 0.4], ['upright', 'b:R...8...5...R.a.', 0.85]], d: TRAIN },
      a2: { ch: 'G D Em C G D C,D G', p: [['fiddle', 'm:reel', 0.92], ['fiddle', 'm:reel', 0.7, { h: -2, pan: -0.2 }], ['banjo', 'r:0*21*02*1*20*13*', 0.62, { lo: 60 }], ['mando', 'h:....x.......x...', 0.55], ['steel', 's:B...D.duB...D.du', 0.5], ['upright', 'b:R...5...R.3.5.a.', 0.85]], d: { ...TRAIN, spoon: '..x..x.x..x..x.x' } },
      b: { ch: 'C G C G Am Em D D', p: [['harp', 'm:river', 0.95], ['fiddle', 'm:river', 0.45, { h: -5 }], ['mando', 'r:0123321001233210', 0.4, { lo: 67, d: 2 }], ['steel', 's:B...D.duB...D.du', 0.55], ['upright', 'b:R...5...8...5.a.', 0.85]], d: { kick: 'x.......x.......', brush: 'oxoXoxoXoxoXoxoX', clap: '....x.......x...' } },
      pick: { ch: 'G F C G G F C D', p: [['banjo', 'm:picks', 1, { pan: -0.1 }], ['chuck', 'h:....x.......x...', 0.6], ['mando', 'h:....x.......x..x', 0.55], ['upright', 'b:R...5...R...5.a.', 0.9]], d: { kick: 'x.......x.......', brush: '....X.......X..o', spoon: 'x.xxx.xxx.xxx.xx' }, crash: 0 },
      mist: { ch: 'Em C G D Em C G D', v: 0.78, p: [['flute', 'm:mist', 0.85], ['strings', 'p:60', 0.5, { n: 4 }], ['banjo', 'r:0123*2101232*210', 0.6, { lo: 60 }], ['upright', 'b:R-------5-----a-', 0.8]], d: { boomer: 'x...............', brush: '..o...o...o...oo', shaker: 'x.o.x.o.x.o.x.o.' }, fill: 'snare', rise: 16, crash: 0 },
      hoe: { ch: 'G D Em C G D C,D G', v: 1.04, p: [['mando', 'm:reel', 0.8, { trem: 1, pan: 0.35 }], ['fiddle', 'm:reel', 0.9], ['harp', 'm:reel', 0.55, { h: -5 }], ['banjo', 'r:02*1023*02*1032*', 0.62, { lo: 60 }], ['steel', 's:B.d.D.duB.d.D.du', 0.55], ['upright', 'b:R.R.8.R.5.5.R.a.', 0.9]], d: { ...TRAIN, stomp: 'x.......x.......', clap: '....x.......x...' } },
    },
    form: ['intro', 'a', 'a2', 'b', 'pick', 'mist', 'hoe', 'b'], loop: 1, final: { bpm: 144, trim: -0.6, up: 2, form: ['hoe', 'b', 'pick', 'a2'], plus: [['steel', 's:..x...x...x...x.', 0.3]], d: { stomp: 'x...x...x...x...', clap: '....x..o....x..o', tamb: '..x...x...x...x.' } },
  },

  // ------------------------------------------------------------------ runaway train
  deadman: {
    name: 'Nine Hundred Feet Down', blurb: 'A runaway train with low brass, jaw harp and no brakes.', bpm: 166, steps: 16, key: 'D minor', fill: 'snare', trim: -1.6, crash: 'crash', hall: 2.4,
    tunes: {
      chug: 'D3:2 D3:1 D3:1 F3:2 D3:2 A3:2 G3:2 F3:2 E3:2 | D3:2 D3:1 D3:1 F3:2 D3:2 C4:2 A3:2 G3:2 F3:2',
      a: 'D4:6 F4:2 A4:8! | G4:4 F4:4 D4:8 | Bb3:4 D4:4 F4:6 G4:2 | E4:4 C4:4 G4:8 | D4:6 F4:2 A4:8! | D5:4 C5:4 A4:8 | Bb4:4 A4:4 G4:4 F4:4 | E4:8 C#4:6 r:2',
      b: 'G4:2 Bb4:2 D5:4! C5:2 Bb4:2 G4:4 | A4:2 D5:2 F5:4! E5:2 D5:2 A4:4 | G4:2 Bb4:2 D5:4 G5:4 F5:4 | A5:8 F5:4 D5:4 | Bb5:6 A5:2 F5:4 D5:4 | C5:4 F5:4 A5:8 | G5:4 Eb5:4 Bb4:4 G4:4 | A4:4 C#5:4 E5:4 G5:4',
      drop: 'D5:14 r:2 | Eb5:14 r:2 | D5:8 F5:8 | E5:14 r:2 | D5:4 A5:12 | Bb5:4 G5:12 | F5:4 E5:4 D5:4 C5:4 | C#5:14 r:2',
      twist: 'D5:1 D5:1 r:1 D5:1 F5:2 D5:2 Eb5:2 D5:2 A4:4 | D5:1 D5:1 r:1 D5:1 F5:2 G5:2 Ab5:2 G5:2 F5:2 D5:2 | C5:1 C5:1 r:1 C5:1 E5:2 C5:2 D5:2 C5:2 G4:4 | A4:2 C#5:2 E5:2 G5:2 Bb5:2 A5:2 E5:2 C#5:2',
    },
    sections: {
      intro: { ch: 'Dm Dm Dm Dm', p: [['bari', 'm:chug', 0.95], ['jaw', 'r:0.0.0.0.0.0.0.0.', 0.6, { lo: 52, n: 1 }]], d: { chug: 'x.ooX.oox.ooX.oo', anvil: '....o.......o...' }, hits: [[0, 'steam', 1]], fill: 'snare' },
      a: { ch: 'Dm Dm Bb C Dm Dm Bb A7', p: [['horn', 'm:a', 1], ['horn', 'm:a', 0.7, { o: -12, pan: 0.2 }], ['bari', 'm:chug', 0.5, { pan: -0.4 }], ['steel', 's:d.xud.xud.xud.xu', 0.4], ['ebass', 'b:R.RRR.RRR.RRR.a.', 0.8]], d: { kick: 'x...x...x...x...', snare: 'ooXoooXoooXoooXo', chug: 'x.ooX.oox.ooX.oo' } },
      a2: { ch: 'Dm Dm Bb C Dm Dm Bb A7', p: [['twang', 'm:a', 0.9, { o: 12 }], ['horn', 'm:a', 0.85], ['brass', 'h:x.....x.........', 0.6], ['steel', 's:d.xud.xud.xud.xu', 0.42], ['ebass', 'b:R.RRR.RRR.8R5.a.', 0.8]], d: { kick: 'x...x...x...x...', snare: 'ooXoooXoooXoooXr', chug: 'x.ooX.oox.ooX.oo', anvil: '....x.......x...' } },
      b: { ch: 'Gm Dm Gm Dm Bb F Eb A7', p: [['fiddle', 'm:b', 0.9], ['trumpet', 'm:b', 0.6], ['spicc', 'r:0101010101010101', 0.5, { lo: 57, n: 3, d: 1 }], ['brass', 'h:x..x..x.........', 0.55, { lo: 58 }], ['ebass', 'b:R.R.8.R.R.R.8.a.', 0.8]], d: { kick: 'x..xx...x..xx...', snare: '....X..o....X.oo', ride: 'x.x.x.x.x.x.x.x.', chug: 'x.ooX.oox.ooX.oo' }, fill: 'toms' },
      trestle: { ch: 'Dm Eb Dm A7 Dm Gm Bb A7', v: 0.76, p: [['fiddle', 'm:drop', 0.7], ['choir', 'p:55', 0.6, { n: 4 }], ['jaw', 'r:0.0.0.0.0.0.0.0.', 0.65, { lo: 52, n: 1 }], ['timp', 'b:R.......R...R.R.', 0.7, { lo: 38 }]], d: { wood: 'x.o.x.o.x.o.x.o.', anvil: '........x.......', boomer: 'x...............' }, fill: 'build', rise: 16, hits: [[4, 'steam', 0.9]] },
      twist: { ch: 'Dm Dm C A7 Dm Dm C A7', p: [['twang', 'm:twist', 1], ['fiddle', 'm:twist', 0.45, { o: -12 }], ['steel', 's:D.xuD.xuD.xuD.xu', 0.45], ['brass', 'h:............x.x.', 0.6], ['ebass', 'b:R.RRR.RRR.RRR.a.', 0.85]], d: { kick: 'x...x...x...x...', snare: 'ooXoooXoooXoooXo', chug: 'x.ooX.oox.ooX.oo', clap: '....x.......x...' }, fill: 'toms' },
    },
    form: ['intro', 'a', 'a2', 'b', 'twist', 'trestle', 'a2', 'b', 'twist'], loop: 1, final: { bpm: 180, trim: -2.1, up: 1, form: ['a2', 'b', 'twist', 'a'], plus: [['choir', 'p:62', 0.45], ['brass', 'h:x-------x-------', 0.3]], d: { crash: 'x...............', tamb: 'x.x.x.x.x.x.x.x.', floor: 'x.......x.......' } },
  },

  // ------------------------------------------------------------------ outlaw stomp
  snakegulch: {
    name: 'Rattler Stomp', blurb: 'Boots, handclaps and a mean old resonator guitar.', bpm: 106, steps: 16, key: 'A blues', fill: 'boots', trim: -0.4, crash: 'rattler', swing: 0.12, swingOn: 1, hall: 1.3,
    tunes: {
      riff: 'A3:2! C4:1 A3:1 D4:2 C4:2 A3:1 G3:1 E3:2 G3:2 A3:2 | A3:2! C4:1 A3:1 D4:2 D#4:1 D4:1 C4:2 A3:4 r:2 | A3:2! C4:1 A3:1 D4:2 C4:2 A3:1 G3:1 E3:2 G3:2 A3:2 | C4:2 A3:1 G3:1 E3:2 G3:2 A3:4 r:4',
      holler: 'r:2 A4:2 C5:2 D5:2! D#5:1 D5:1 C5:2 A4:4 | r:4 G4:2 A4:2 C5:2 /A4:5 r:1 | r:2 A4:2 C5:2 D5:2! /E5:4 D5:2 C5:2 | A4:2 G4:2 E4:2 G4:2 A4:6 r:2',
      holler2: 'r:2 E5:2 G5:2 /A5:4! G5:2 E5:4 | D5:2 E5:1 D5:1 C5:2 A4:2 C5:2 A4:4 r:2 | r:2 E5:2 G5:2 /A5:4! C6:2 A5:4 | G5:2 E5:2 D5:2 C5:2 A4:6 r:2',
      chorus: 'E5:4! D5:2 C5:2 A4:6 G4:2 | B4:4! D5:4 B4:2 G4:4 r:2 | F#4:2 A4:2 D5:4 E5:2 D5:2 C5:2 A4:2 | A4:10 r:2 G4:2 A4:2 | E5:4! D5:2 C5:2 A4:4 C5:2 D5:2 | /G5:4! E5:4 D5:2 B4:4 r:2 | F5:4 E5:2 C5:2 D5:2 C5:2 A4:4 | G#4:4 B4:4 E5:6 r:2',
      slither: 'E4:1 F4:1 G#4:1 B4:1 D5:2 B4:2 F4:1 E4:1 D4:2 E4:4 | r:4 E4:1 F4:1 G#4:1 A4:1 B4:2 C5:2 B4:2 G#4:2 | A4:1 C5:1 D#5:1 E5:1 C5:2 A4:2 D#5:1 E5:1 C5:2 A4:4 | r:4 A4:1 C5:1 D5:1 D#5:1 E5:2 G5:2 E5:4',
    },
    sections: {
      intro: { ch: 'Am Am', p: [['dobro', 'm:riff', 0.95]], d: { stomp: 'x.......x.......', clap: '....x.......x...' }, hits: [[1, 'rattler', 0.9]], fill: 'boots' },
      riff: { ch: 'Am Am Am Am', p: [['dobro', 'm:riff', 1], ['jaw', 'r:0.0.0.0.0.0.0.0.', 0.6, { lo: 57, n: 1 }], ['upright', 'm:riff', 0.75, { o: -12 }]], d: { stomp: 'x..x..x.x..x....', clap: '....X.......X...', shaker: 'x.xox.xox.xox.xo' } },
      a: { ch: 'Am Am Am Am', p: [['harp', 'm:holler', 1], ['dobro', 'm:riff', 0.65], ['upright', 'b:R..R..7.8..75.7.', 0.85]], d: { stomp: 'x..x..x.x..x....', clap: '....X.......X...', shaker: 'x.xox.xox.xox.xo' } },
      a2: { ch: 'Am Am Am Am', p: [['slide', 'm:holler2', 1], ['dobro', 'm:riff', 0.6], ['gang', 'h:............x...', 0.6, { n: 1 }], ['upright', 'b:R..R..7.8..75.7.', 0.88]], d: { stomp: 'x..x..x.x..x..x.', clap: '....X.......X..o', shaker: 'x.xox.xox.xox.xo', tamb: '..x...x...x...x.' } },
      hook: { ch: 'Am G D Am Am G F E7', p: [['harp', 'm:chorus', 0.95], ['fiddle', 'm:chorus', 0.6, { h: -2 }], ['steel', 's:D..uD.x.D.duD.x.', 0.7], ['gang', 'h:....x...........|............x...', 0.62, { n: 1 }], ['ebass', 'b:R..R..R.5..R7.a.', 0.85]], d: { kick: 'x..x..x.x..x....', snare: '....X.......X..o', clap: '....X.......X...', tamb: 'x.x.x.x.x.x.x.x.' }, crash: 'crash' },
      slither: { ch: 'E7 E7 Am Am', v: 0.82, p: [['dobro', 'm:slither', 0.95], ['fiddle', 'm:slither', 0.4, { o: 12 }], ['jaw', 'r:0...0...0...0...', 0.6, { lo: 52, n: 1 }], ['upright', 'b:R.....R...R...a.', 0.85]], d: { stomp: 'x.......x.......', rattler: '....x...........', wood: 'o.xo..xoo.xo..xo', clap: '............X...' } },
      brk: { ch: 'Am Am Am Am', v: 0.84, p: [['gang', 'h:x.....x.........|x.....x...x.....', 0.75, { n: 1 }], ['twang', 'm:holler', 0.7], ['jaw', 'r:0.0.0.0.0.0.0.0.', 0.5, { lo: 57, n: 1 }]], d: { stomp: 'x.x...x.x.x.....', clap: '....X..X....X.XX', chain: 'x.......x.......' }, fill: 'boots' },
    },
    form: ['intro', 'riff', 'a', 'a2', 'hook', 'slither', 'a', 'brk', 'a2', 'hook'], loop: 1, final: { bpm: 117, trim: -0.3, up: 2, form: ['hook', 'a2', 'slither', 'a2'], plus: [['steel', 's:..x...x...x...x.', 0.4], ['gang', 'h:............x...', 0.5, { n: 1 }]], d: { kick: 'x...x...x...x...', shaker: 'xxxxxxxxxxxxxxxx', tamb: '..x...x...x...x.' } },
  },

  // ------------------------------------------------------------------ lumberjack jig in the fog
  blacktimber: {
    name: 'Widowmaker Jig', blurb: 'A lumber-camp reel where the axes keep time.', bpm: 128, steps: 12, key: 'B dorian', fill: 'wood', trim: -0.3, crash: 'axe', hall: 2.3,
    tunes: {
      jig: 'F#5:2! B5:1 F#5:1 E5:1 D5:1 E5:2 D5:1 B4:3 | C#5:2! E5:1 C#5:1 B4:1 A4:1 C#5:2 B4:1 A4:3 | D5:2! F#5:1 B5:1 A5:1 F#5:1 A5:2 B5:1 F#5:3 | A5:2 F#5:1 C#5:1 D5:1 E5:1 C#5:5 r:1 | D5:2! G5:1 B5:1 A5:1 G5:1 D5:3 G5:3 | F#5:2 A5:1 D6:1 C#6:1 A5:1 F#5:3 A5:3 | G5:1 F#5:1 E5:1 G5:1 F#5:1 E5:1 F#5:2 C#5:1 A#4:3 | B4:9 r:3',
      jig2: 'B5:2! D6:1 B5:1 A5:1 F#5:1 B5:2 A5:1 F#5:3 | E5:1 F#5:1 G#5:1 A5:2 E5:1 C#5:3 E5:3 | B5:2! D6:1 B5:1 A5:1 F#5:1 D5:1 E5:1 F#5:1 B4:3 | C#5:1 D5:1 E5:1 F#5:2 C#5:1 A4:6 | G5:2 B5:1 G5:2 D5:1 B4:3 G4:3 | A4:1 D5:1 F#5:1 A5:3 F#5:3 D5:3 | E5:2 G5:1 E5:1 D5:1 C#5:1 A#4:3 C#5:3 | B4:9 r:3',
      heave: 'B3:6! D4:3 F#4:3 | E4:6 C#4:3 A3:3 | B3:6! F#4:3 G4:3 | F#4:9 r:3 | G4:6! F#4:3 D4:3 | A4:6 F#4:3 D4:3 | E4:3 G4:3 F#4:3 C#4:3 | B3:9 r:3',
      fog: 'B4:6 D5:3 F#5:3 | E5:9 r:3 | G5:6 F#5:3 D5:3 | F#5:9 r:3 | B5:6 A5:3 F#5:3 | G5:6 D5:6 | C#5:3 E5:3 G5:3 F#5:3 | A#4:9 r:3',
    },
    sections: {
      intro: { ch: 'Bm A Bm F#7', p: [['dulcimer', 'r:013213013213', 0.75, { lo: 59 }], ['oohs', 'p:54', 0.5]], d: { axe: 'x.....x.....', wood: '...o.....o.o' }, fill: 'wood' },
      a: { ch: 'Bm A Bm F#m G D Em,F#7 Bm', p: [['fiddle', 'm:jig', 1], ['steel', 's:B.dD.uB.dD.u', 0.5], ['dulcimer', 'r:0..1..2..1..', 0.4, { lo: 59 }], ['upright', 'b:R..5..8..5.a', 0.9]], d: { stomp: 'x.....x.....', axe: '...x.....x..', shaker: 'x.ox.ox.ox.o' } },
      a2: { ch: 'Bm A Bm F#m G D Em,F#7 Bm', p: [['fiddle', 'm:jig', 0.95], ['fiddle', 'm:jig', 0.65, { h: -2, pan: -0.25 }], ['banjo', 'r:0123*1032*21', 0.5, { lo: 59, drone: 66 }], ['steel', 's:B.dD.uB.dD.u', 0.5], ['upright', 'b:R.R5..8.R5.a', 0.9]], d: { stomp: 'x.....x..x..', axe: '...x.....x..', brush: 'o.xX.xo.xX.x', tamb: '...x.....x..' } },
      heave: { ch: 'Bm A Bm F#m G D Em,F#7 Bm', p: [['horn', 'm:heave', 0.95], ['spicc', 'r:0.10.10.10.1', 0.55, { lo: 59, n: 2, d: 1 }], ['gang', 'h:......x.....', 0.6, { n: 1 }], ['ebass', 'b:R.RR.RR.RR.a', 0.75]], d: { stomp: 'x.....x.....', axe: 'X.....X..x..', chain: '...x.....x..', taiko: 'x..o..x..o.o' }, fill: 'taikos', crash: 'crash' },
      b: { ch: 'Bm A Bm A G D Em,F#7 Bm', p: [['fiddle', 'm:jig2', 1], ['flute', 'm:jig2', 0.55, { pan: -0.3 }], ['steel', 's:D.dD.uD.dD.u', 0.55], ['banjo', 'r:0123*1032*21', 0.45, { lo: 59, drone: 66 }], ['upright', 'b:R.R5..8.R5.a', 0.92]], d: { kick: 'x.....x..x..', snare: '...X.....X.o', brush: 'oxxoxxoxxoxx', tamb: 'x.xx.xx.xx.x' }, fill: 'toms', crash: 'crash' },
      fog: { ch: 'Bm A G D Bm G Em F#7', v: 0.76, p: [['flute', 'm:fog', 0.85], ['choir', 'p:57', 0.6, { n: 4 }], ['dulcimer', 'r:013213013213', 0.5, { lo: 62 }], ['strings', 'p:50', 0.4, { n: 2 }], ['upright', 'b:R-----5-----', 0.75]], d: { boomer: 'x.....o.....', axe: '.........x..', shaker: 'x.ox.ox.ox.o' }, fill: 'build', rise: 12, crash: 0 },
    },
    form: ['intro', 'a', 'a2', 'heave', 'b', 'fog', 'a2', 'b'], loop: 1, final: { bpm: 140, trim: -0.8, up: 2, form: ['b', 'a2', 'heave', 'b'], plus: [['horn', 'm:heave', 0.4]], d: { clap: '...x.....x..', kick: 'x..x..x..x..', tamb: 'x.xx.xx.xx.x' } },
  },

  // ------------------------------------------------------------------ haunted train shuffle
  ghost: {
    name: 'The 12:13 to Nowhere', blurb: 'Pump organ, a weeping saw and twelve strokes of the bell.', bpm: 146, steps: 12, key: 'C# harm', fill: 'snare', trim: -0.4, crash: 'crash', hall: 3,
    tunes: {
      a: 'G#5:6! A5:3 G#5:3 | E5:9 C#5:3 | C#5:3 E5:3 F#5:3 E5:3 | D#5:9 r:3 | E5:6! F#5:3 G#5:3 | A5:6 F#5:6 | G#5:3 F#5:3 D#5:3 B#4:3 | C#5:9 r:3',
      a2: 'G#5:6! A5:3 G#5:3 | C#6:9 B5:3 | A5:3 G#5:3 F#5:3 A5:3 | G#5:9 r:3 | E5:6! F#5:3 G#5:3 | A5:6 C#6:6 | B#5:3 A5:3 G#5:3 F#5:3 | C#5:9 r:3',
      march: 'C#4:2 C#4:1 E4:3 G#4:3 E4:3 | D#4:2 D#4:1 F#4:3 A4:3 F#4:3 | E4:2 E4:1 G#4:3 C#5:3 G#4:3 | A4:3 G#4:3 F#4:3 D#4:3 | C#4:2 C#4:1 E4:3 G#4:3 C#5:3 | D5:3 C#5:3 A4:3 F#4:3 | G#4:3 B#4:3 D#5:3 F#5:3 | E5:3 D#5:3 C#5:3 r:3',
      waltz: 'E5:12 | D#5:9 E5:3 | F#5:6 E5:3 D#5:3 | C#5:12 | A5:12 | G#5:9 A5:3 | G#5:6 F#5:3 D#5:3 | B#4:9 r:3',
      bell: 'G#5:3 A5:3 G#5:3 E5:3 | C#5:3 E5:3 G#5:6 | A5:3 F#5:3 D#5:3 F#5:3 | G#5:12',
    },
    sections: {
      intro: { ch: 'C#m C#m C#m G#7', p: [['tubular', 'h:x..x..x..x..', 0.75, { n: 1, lo: 61 }], ['oohs', 'p:54', 0.5], ['spicc', 'r:0..0.00..0.0', 0.45, { lo: 49, n: 1, d: 1 }]], d: { chug: 'x.ox.ox.ox.o' }, crash: 0, fill: 'snare', hits: [[2, 'steam', 0.8]] },
      a: { ch: 'C#m C#m A G#7 C#m F#m G#7 C#m', p: [['ghost', 'm:a', 1], ['organ', 'h:...x-....x-.', 0.7, { lo: 61 }], ['bones', 'm:bell', 0.4], ['upright', 'b:R..5..R..5.a', 0.9]], d: { kick: 'x.....x.....', brush: 'o.xX.xo.xX.x', rim: '...x.....x..' } },
      a2: { ch: 'C#m C#m A G#7 C#m F#m G#7 C#m', p: [['ghost', 'm:a2', 0.95], ['fiddle', 'm:a2', 0.5, { o: -12 }], ['organ', 'h:...x-....x-.', 0.7, { lo: 61 }], ['choir', 'p:61', 0.45], ['upright', 'b:R.R5.58.85.a', 0.9]], d: { kick: 'x.....x..x..', snare: '...X.....X..', brush: 'o.xo.xo.xo.x', chug: 'x.ox.ox.ox.o' } },
      march: { ch: 'C#m D#dim C#m G#7 C#m D G#7 C#m', p: [['bones', 'm:march', 0.85, { o: 12 }], ['bari', 'm:march', 0.8], ['organ', 'h:x-.x-.x-.x-.', 0.55, { lo: 61 }], ['ebass', 'b:R..R..5..8.a', 0.85]], d: { kick: 'x..x..x..x..', snare: '..oX.o..oX.o', chain: '...x........', clap: '...x.....x..' }, fill: 'toms', hits: [[4, 'whip', 0.6]] },
      crypt: { ch: 'A E F#m C#m D A G#7 G#7', v: 0.78, p: [['choir', 'p:62', 0.8, { n: 4 }], ['ghost', 'm:waltz', 0.85], ['box', 'r:0.12.13.12.1', 0.55, { lo: 73 }], ['timp', 'b:R.....R..R..', 0.65, { lo: 38 }], ['strings', 'p:50', 0.45, { n: 2 }]], d: { ride: 'x..x..x..x..', boomer: 'x...........' }, fill: 'build', rise: 12, hits: [[0, 'steam', 0.7]] },
      chase: { ch: 'C#m C#m A G#7 C#m F#m G#7 C#m', v: 1.03, p: [['twang', 'm:a2', 0.95], ['ghost', 'm:a2', 0.55, { o: 12 }], ['organ', 'h:..xx-...xx-.', 0.7, { lo: 64 }], ['spicc', 'r:0.12.10.12.1', 0.5, { lo: 57, n: 3, d: 1 }], ['ebass', 'b:R.RR.R8.85.a', 0.85]], d: { kick: 'x..x..x..x..', snare: '...X.....X.o', ride: 'x.xx.xx.xx.x', chug: 'x.ox.ox.ox.o' }, fill: 'toms' },
    },
    form: ['intro', 'a', 'a2', 'march', 'crypt', 'chase', 'march', 'a2'], loop: 1, final: { bpm: 160, trim: -1.2, up: 2, form: ['chase', 'march', 'a2', 'chase'], plus: [['tubular', 'h:x...........', 0.5, { n: 1, lo: 73 }], ['choir', 'p:66', 0.4]], d: { tamb: '...x.....x..', floor: 'x.....x..x.x', clap: '...x.....x..' } },
  },

  // ------------------------------------------------------------------ icy music box, choir, war drums
  widowspeak: {
    name: 'Avalanche Lullaby', blurb: 'A frozen music box, then strings, choir and drums the size of the mountain.', bpm: 122, steps: 16, key: 'F# minor', fill: 'taikos', trim: -1.7, hall: 3.4,
    tunes: {
      box: 'F#5:2 C#6:2 A5:2 G#5:2 F#5:2 C#5:2 E5:4 | E5:2 C#6:2 A5:2 G#5:2 E5:2 C#5:2 A4:4 | D5:2 A5:2 F#5:2 E5:2 D5:2 A4:2 F#5:4 | E5:2 B5:2 G#5:2 F#5:2 E5:2 G#5:2 B5:4',
      climb: 'F#4:6 G#4:2 A4:8! | E5:6 D5:2 C#5:8 | D5:6 C#5:2 B4:4 A4:4 | G#4:10 r:2 E4:4 | F#4:6 A4:2 C#5:8! | F#5:6 E5:2 C#5:8 | D5:4 E5:4 F#5:4 A5:4 | G#5:14 r:2',
      peak: 'A5:6! G#5:2 F#5:4 E5:4 | F#5:4 C#5:8 A4:4 | B4:4 D5:4 F#5:6 E5:2 | E5:10 r:2 C#5:4 | A5:6! B5:2 C#6:4 A5:4 | G#5:4 E5:8 C#5:4 | D5:4 F#5:4 B5:6 A5:2 | G#5:8 E#5:6 r:2',
      drift: 'C#5:8 F#5:8 | E5:12 C#5:4 | D5:8 A5:8 | G#5:14 r:2',
      gale: 'F#4:1 A4:1 C#5:1 F#5:1 E5:1 C#5:1 A4:1 C#5:1 F#4:1 A4:1 C#5:1 F#5:1 G#5:1 F#5:1 C#5:1 A4:1 | A4:1 C#5:1 E5:1 A5:1 G#5:1 E5:1 C#5:1 E5:1 A4:1 C#5:1 E5:1 A5:1 B5:1 A5:1 E5:1 C#5:1 | D4:1 F#4:1 A4:1 D5:1 E5:1 D5:1 A4:1 F#4:1 D4:1 F#4:1 A4:1 D5:1 F#5:1 D5:1 A4:1 F#4:1 | E4:1 G#4:1 B4:1 E5:1 F#5:1 E5:1 B4:1 G#4:1 C#4:1 E#4:1 G#4:1 C#5:1 D5:1 C#5:1 G#4:1 E#4:1',
    },
    sections: {
      intro: { ch: 'F#m A D E', p: [['box', 'm:box', 0.9], ['oohs', 'p:57', 0.5]], d: { sleigh: 'x...x...x...x...', boomer: '................|................|................|x...x...x.x.x.xx' }, crash: 0, fill: 'none', rise: 16 },
      a: { ch: 'F#m A D E F#m A D E', p: [['box', 'm:box', 0.8], ['horn', 'm:climb', 0.85], ['spicc', 'r:0101020101010201', 0.5, { lo: 54, n: 3, d: 1 }], ['ebass', 'b:R.R.R.R.R.R.R.a.', 0.65]], d: { boomer: 'x.....x.x.......', taiko: '....x..o....x.oo', sleigh: 'x.o.x.o.x.o.x.o.' } },
      a2: { ch: 'F#m A D E F#m A D E', p: [['horn', 'm:climb', 0.95], ['strings', 'm:climb', 0.6, { o: 12 }], ['choir', 'p:61', 0.5], ['spicc', 'r:0121012101210121', 0.5, { lo: 54, n: 3, d: 1 }], ['ebass', 'b:R.R.R.R.R.R.8.a.', 0.72]], d: { kick: 'x.....x.x.....x.', snare: '....x.......x...', taiko: 'x..o..x.x..o..xx', sleigh: 'x.o.x.o.x.o.x.o.' } },
      b: { ch: 'D A Bm A D C#m Bm C#7', p: [['fiddle', 'm:peak', 0.9], ['strings', 'm:peak', 0.6], ['choir', 'p:62', 0.7, { n: 4 }], ['brass', 'h:x-----x-x---....', 0.5, { lo: 57 }], ['ebass', 'b:R.R.R.R.8.R.5.a.', 0.75]], d: { kick: 'x..x..x.x..x....', snare: '....X.......X..o', ride: 'x.x.x.x.x.x.x.x.', taiko: 'x.....x.x.......', sleigh: '..x...x...x...x.' }, fill: 'taikos' },
      hush: { ch: 'F#m A D E F#m A D E', v: 0.76, p: [['box', 'm:box', 0.95], ['flute', 'm:drift', 0.7], ['oohs', 'p:61', 0.65, { n: 4 }], ['strings', 'p:49', 0.45, { n: 2 }]], d: { sleigh: 'x...x...x...x...', boomer: 'x.......o.......', hat: '..x...x...x...xx' }, fill: 'build', rise: 16, crash: 0 },
      gale: { ch: 'F#m A D E,C#7 F#m A D E,C#7', v: 1.02, p: [['fiddle', 'm:gale', 0.85], ['spicc', 'm:gale', 0.5, { o: -12 }], ['horn', 'm:drift', 0.8], ['choir', 'p:61', 0.6], ['brass', 'h:x.....x.....x...', 0.5, { lo: 56 }], ['ebass', 'b:R.R.R.R.R.R.R.a.', 0.75]], d: { kick: 'x...x...x...x...', snare: '....X..o....X.oo', taiko: 'x..x..x.x..x..x.', ride: 'x.x.x.x.x.x.x.x.' } },
    },
    form: ['intro', 'a', 'a2', 'b', 'hush', 'gale', 'b'], loop: 1, final: { bpm: 134, trim: -1.6, up: 2, form: ['a2', 'b', 'gale', 'b'], plus: [['spicc', 'r:0101010101010101', 0.35, { lo: 66, n: 2, d: 1 }]], d: { kick: 'x...x...x...x...', tamb: '..x...x...x...x.', crash: 'x...............|................' } },
  },

  // ------------------------------------------------------------------ swamp blues
  hangman: {
    name: 'Gator Breath', blurb: 'Bottleneck slide, washboard and something moving in the water.', bpm: 112, steps: 12, key: 'F blues', fill: 'brushes', trim: -0.4, crash: 'tamb', hall: 1.7,
    tunes: {
      a: 'r:3 C5:2 Eb5:1 /F5:4! Eb5:2 | C5:2 Bb4:1 Ab4:2 Bb4:1 /C5:5 r:1 | r:3 C5:2 Eb5:1 /F5:3! Ab5:2 F5:1 | Eb5:2 C5:1 Bb4:2 Ab4:1 F4:5 r:1',
      head: 'r:3 D5:2 F5:1 /Ab5:4! F5:2 | D5:2 C5:1 Bb4:2 Ab4:1 /Bb4:5 r:1 | r:3 C5:2 Eb5:1 /F5:4! Eb5:2 | C5:2 Ab4:1 Bb4:2 Ab4:1 F4:5 r:1 | E5:3! G5:3 Bb5:3 G5:3 | D5:3 F5:3 Ab5:3 F5:3 | F5:2 Eb5:1 C5:2 Bb4:1 Ab4:2 Bb4:1 B4:3 | C5:6! E4:2 G4:1 C5:3',
      zy: 'C5:2 F5:1 A5:3! G5:2 F5:1 C5:3 | D5:2 F5:1 Bb5:3! A5:2 F5:1 D5:3 | C5:2 E5:1 G5:3! Bb5:2 A5:1 G5:3 | F5:2 A5:1 C6:3! A5:2 G5:1 F5:3 | C5:2 F5:1 A5:3! C6:2 A5:1 F5:3 | D5:2 F5:1 Bb5:3! D6:2 Bb5:1 F5:3 | E5:3 G5:3 Bb5:2 A5:1 G5:2 E5:1 | F5:9 r:3',
      croak: 'F4:2 Ab4:1 F4:3 Bb4:2 B4:1 C5:3 | r:3 Eb5:2 C5:1 Bb4:2 Ab4:1 F4:3 | F4:2 Ab4:1 F4:3 C5:2 Eb5:1 F5:3 | Eb5:2 C5:1 Bb4:2 Ab4:1 G4:3 E4:3',
    },
    sections: {
      intro: { ch: 'F7 F7 F7 C7', p: [['dobro', 'm:croak', 0.95], ['jaw', 'r:0..0..0..0..', 0.6, { lo: 53, n: 1 }]], d: { stomp: 'x.....x.....', scrape: '..x..x..x..x' }, crash: 0 },
      a: { ch: 'F7 F7 F7 F7 Bb7 Bb7 F7 F7', p: [['slide', 'm:a', 1], ['dobro', 's:B.dB.dB.dB.d', 0.42], ['upright', 'b:R.R3.35.56.7', 0.92]], d: { stomp: 'x.....x..x..', snare: '...x.....x..', scrape: 'x.xx.xx.xx.x' } },
      a4: { ch: 'Bb7 Bb7 F7 F7 C7 Bb7 F7 C7', p: [['slide', 'm:head', 1], ['squeeze', 'h:...x.....x..', 0.6, { lo: 65 }], ['upright', 'b:R.R3.35.56.a', 0.92]], d: { stomp: 'x.....x..x..', snare: '...x.....x..', scrape: 'x.xx.xx.xx.x', tamb: '...x.....x..' }, fill: 'snare' },
      harp: { ch: 'F7 F7 F7 F7 Bb7 Bb7 F7 F7', p: [['harp', 'm:a', 1, { o: 0 }], ['fuzz', 's:D.dD.dD.dD.d', 0.35], ['squeeze', 'h:..xx-...xx-.', 0.55, { lo: 63 }], ['upright', 'b:R.R8.87.75.5', 0.92]], d: { kick: 'x.....x..x..', snare: '...X.....X..', scrape: 'x.xx.xx.xx.x', clap: '...x.....x..' } },
      zydeco: { ch: 'F Bb C7 F F Bb C7 F', key: 'F major', p: [['musette', 'm:zy', 1], ['fiddle', 'm:zy', 0.55, { h: -2 }], ['steel', 's:B.dD.uB.dD.u', 0.5], ['squeeze', 'h:...x.x...x.x', 0.4, { lo: 60 }], ['ebass', 'b:R.R5.58.85.a', 0.85]], d: { kick: 'x..x..x..x..', snare: '..oX.o..oX.o', scrape: 'xoxxoxxoxxox', tamb: '...x.....x..' }, fill: 'snare', crash: 'crash' },
      croak: { ch: 'F7 F7 F7 C7', v: 0.82, p: [['dobro', 'm:croak', 0.95], ['ebass', 'm:croak', 0.7, { o: -24 }], ['oohs', 'p:60', 0.55], ['jaw', 'r:0.00.00.00.0', 0.5, { lo: 53, n: 1 }]], d: { stomp: 'x.....x.....', clap: '...x.....x.x', scrape: '..x..x..x..x', rattler: '......x.....' }, fill: 'boots' },
    },
    form: ['intro', 'a', 'a4', 'harp', 'zydeco', 'croak', 'a', 'a4'], loop: 1, final: { bpm: 124, trim: 0.0, up: 2, form: ['zydeco', 'a4', 'harp', 'zydeco'], plus: [['steel', 's:..x..x..x..x', 0.35]], d: { kick: 'x..x..x..x..', clap: '...X.....X..', tamb: 'x.xx.xx.xx.x' } },
  },

  // ------------------------------------------------------------------ honky-tonk piano on fire
  boomtown: {
    name: 'Burn the Piano Down', blurb: 'Barrelhouse boogie, hot brass, and the roof is already going.', bpm: 184, steps: 12, key: 'C mixo', fill: 'snare', trim: -1.0, hall: 1.2,
    tunes: {
      left: 'C2:2 E2:1 G2:2 A2:1 Bb2:2 A2:1 G2:2 E2:1',
      h1: 'r:3 G5:2 A5:1 C6:3! A5:2 G5:1 | E5:3 r:3 G5:2 A5:1 G5:3 | r:3 G5:2 A5:1 C6:3! D6:2 C6:1 | A5:3 G5:3 E5:3 r:3 | r:3 A5:2 C6:1 Eb6:3! C6:2 A5:1 | F5:3 r:3 A5:2 C6:1 A5:3 | r:3 G5:2 A5:1 C6:3! A5:2 G5:1 | E5:2 D5:1 C5:3 r:6 | B5:3! D6:3 B5:2 A5:1 G5:3 | A5:3! C6:3 A5:2 F5:1 D5:3 | E5:2 G5:1 C6:2 A5:1 G5:2 E5:1 D#5:2 E5:1 | C5:3 r:3 G5:3! r:3',
      h2: 'C6:1 C6:1 C6:1 C6:1 C6:1 C6:1 Bb5:3 G5:3 | C6:1 C6:1 C6:1 C6:1 C6:1 C6:1 Eb6:3 C6:3 | E5:1 G5:1 C6:1 E5:1 G5:1 C6:1 Bb5:2 G5:1 E5:3 | G5:2 F#5:1 F5:2 E5:1 D#5:2 E5:1 C5:3 | C6:1 C6:1 C6:1 C6:1 C6:1 C6:1 A5:3 F5:3 | A5:2 C6:1 Eb6:2 C6:1 A5:2 F5:1 D5:3 | E5:1 G5:1 C6:1 E5:1 G5:1 C6:1 Bb5:2 G5:1 E5:3 | G5:3 E5:3 C5:3 r:3 | D6:2 B5:1 G5:2 F5:1 D5:2 F5:1 G5:3 | C6:2 A5:1 F5:2 Eb5:1 C5:2 Eb5:1 F5:3 | E5:2 F5:1 F#5:2 G5:1 A5:2 Bb5:1 B5:2 C6:1 | G5:6! r:6',
      shout: 'G4:3! r:3 Bb4:2 A4:1 G4:3 | E4:3 r:3 G4:3! r:3 | C5:3! r:3 Bb4:2 A4:1 G4:3 | C5:9 r:3 | A4:3! r:3 C5:2 A4:1 F4:3 | Eb4:3 r:3 A4:3! r:3 | G4:3! r:3 Bb4:2 A4:1 G4:3 | C5:9 r:3 | D5:6! B4:3 G4:3 | C5:6! A4:3 F4:3 | G4:2 A4:1 C5:3 E5:3 G5:3 | G5:6! r:6',
    },
    sections: {
      intro: { ch: 'C7 C7 C7 G7', p: [['piano', 'm:left', 1], ['piano', 'h:............|...........x|............|x-.x-.x-.x-.', 0.7, { lo: 67, pan: 0.3 }]], d: { hat: '...x.....x..', stomp: 'x..x..x..x..' }, fill: 'snare', crash: 0 },
      h1: { ch: 'C7 C7 C7 C7 F7 F7 C7 C7 G7 F7 C7 C7,G7', p: [['piano', 'm:h1', 0.95, { pan: 0.28 }], ['piano', 'b:R.35.67.65.3', 0.75, { lo: 36, pan: -0.05 }], ['chuck', 'h:...x.....x..', 0.5], ['upright', 'b:R..3..5..6.a', 0.85]], d: { kick: 'x..x..x..x..', snare: '...X.....X..', ride: 'x..x.xx..x.x' } },
      h1b: { ch: 'C7 C7 C7 C7 F7 F7 C7 C7 G7 F7 C7 C7,G7', p: [['piano', 'm:h1', 0.9, { pan: 0.28 }], ['twang', 'm:h1', 0.6, { o: -12 }], ['piano', 'b:R.35.67.65.3', 0.75, { lo: 36, pan: -0.05 }], ['brass', 'h:............|.....x......', 0.7, { lo: 65 }], ['upright', 'b:R..3..5..7.a', 0.88]], d: { kick: 'x..x..x..x..', snare: '...X.....X.o', ride: 'x..x.xx..x.x', clap: '...x.....x..' }, fill: 'toms' },
      h2: { ch: 'C7 C7 C7 C7 F7 F7 C7 C7 G7 F7 C7 C7,G7', v: 1.03, p: [['piano', 'm:h2', 1, { pan: 0.2 }], ['piano', 'b:R.R3.35.56.6', 0.75, { lo: 36, pan: -0.05 }], ['steel', 's:..dD.d..dD.d', 0.45], ['ebass', 'b:R.R3.35.56.a', 0.8]], d: { kick: 'x..x..x..x..', snare: '..oX.o..oX.o', open: '...x.....x..', tamb: 'x.xx.xx.xx.x' }, fill: 'snare' },
      shout: { ch: 'C7 C7 C7 C7 F7 F7 C7 C7 G7 F7 C7 C7,G7', p: [['trumpet', 'm:shout', 0.95, { o: 12 }], ['horn', 'm:shout', 0.7], ['brass', 'm:shout', 0.5, { h: -2 }], ['gang', 'h:............|......x.....', 0.55, { n: 1 }], ['piano', 'b:R.35.67.65.3', 0.8, { lo: 36, pan: -0.05 }], ['upright', 'b:R..3..5..6.a', 0.88]], d: { kick: 'x..x..x..x..', snare: '...X.....X..', ride: 'x..x.xx..x.x', clap: '...x.....x..' }, fill: 'toms' },
      brk: { ch: 'C7 C7 C7 C7 F7 F7 C7 C7', v: 0.82, p: [['piano', 'b:R.35.67.65.3', 1, { lo: 36, pan: 0 }], ['fiddle', 'm:shout', 0.75, { o: 12 }], ['gang', 'h:......x.....', 0.45, { n: 1 }]], d: { stomp: 'x..x..x..x..', clap: '...X.....X..', anvil: '............|.........x..' }, fill: 'build', rise: 12 },
    },
    form: ['intro', 'h1', 'h1b', 'h2', 'shout', 'brk', 'h2', 'h1b'], loop: 1, final: { bpm: 200, trim: -1.3, up: 2, form: ['h2', 'shout', 'h1b', 'h2'], plus: [['brass', 'h:.....x......', 0.5, { lo: 67 }]], d: { clap: '...X.....X..', tamb: 'x.xx.xx.xx.x', floor: 'x.....x.....' } },
  },

  // ------------------------------------------------------------------ doom surf on the salt
  boneflats: {
    name: 'Bleached', blurb: 'Doom surf: a drowning guitar, a rib-cage xylophone and a wall of fuzz.', bpm: 174, steps: 16, key: 'Eb phryg', fill: 'toms', trim: -2.8, hall: 2.1, mix: { bones: { g: 1.25, hall: 0.2 } },
    tunes: {
      surf: 'Eb4:2* Fb4:2* G4:4* Eb4:2* G4:2* Bb4:4* | Cb5:6* Bb4:2* G4:8* | Ab4:2* G4:2* Ab4:4* Cb5:4* Ab4:4* | G4:4* Fb4:4* G4:8* | Eb4:2* Fb4:2* G4:4* Bb4:2* Cb5:2* Db5:4* | Eb5:6* Db5:2* Bb4:8* | Cb5:4* Ab4:4* Fb4:4* Ab4:4* | G4:2* Fb4:2* Eb4:10* r:2',
      surf2: 'Eb5:6* Db5:2* Cb5:4* Bb4:4* | Cb5:8* Ab4:8* | Db5:6* Cb5:2* Bb4:4* Ab4:4* | Bb4:14* r:2 | Eb5:6* Fb5:2* G5:4* Fb5:4* | Eb5:4* Cb5:4* Ab4:8* | G4:4* Bb4:4* Db5:4* Fb5:4* | Eb5:14* r:2',
      doom: 'Eb3:6 Fb3:2 Eb3:4 Bb2:4 | Eb3:4 G3:4 Fb3:8 | Eb3:6 Fb3:2 Ab3:4 G3:4 | Fb3:8 Eb3:8',
      rattle: 'Eb5:2 Bb4:2 G4:2 Bb4:2 Eb5:2 Bb4:2 Fb5:2 Eb5:2 | Db5:2 Ab4:2 Fb4:2 Ab4:2 Db5:2 Ab4:2 Fb5:2 Db5:2 | Cb5:2 Ab4:2 Fb4:2 Ab4:2 Cb5:2 Eb5:2 Cb5:2 Ab4:2 | Bb4:2 G4:2 Fb4:2 G4:2 Bb4:2 Db5:2 Fb5:2 G5:2',
      wail: 'Eb5:14 Fb5:2 | /G5:12 Fb5:4 | Eb5:8 Db5:4 Cb5:4 | Bb4:14 r:2',
    },
    sections: {
      intro: { ch: 'Eb5 Eb5 Eb5 Fb5', p: [['fuzz', 'm:doom', 1], ['ebass', 'm:doom', 0.8, { o: -12 }]], d: { floor: 'x...x...x.x.x...', crash: 'x...............' }, fill: 'toms' },
      a: { ch: 'Eb Eb Abm Eb Eb Eb Fb Eb', p: [['surf', 'm:surf', 1], ['chuck', 'h:..x...x...x...x.', 0.45], ['ebass', 'b:R.R.5.R.8.R.5.a.', 0.8]], d: { kick: 'x...x.x.x...x.x.', snare: '....X..X....X...', ride: 'x.x.x.x.x.x.x.x.' } },
      a2: { ch: 'Abm Fb Db Eb Eb Abm Db7 Eb', p: [['surf', 'm:surf2', 1], ['bones', 'm:rattle', 0.7], ['steel', 's:D..dD.duD..dD.du', 0.4], ['ebass', 'b:R.R.5.R.8.R.5.a.', 0.82]], d: { kick: 'x...x.x.x...x.x.', snare: '....X..X....X..X', ride: 'x.x.x.x.x.x.x.x.', tamb: '....x.......x...' } },
      doom: { ch: 'Eb5 Eb5 Eb5 Fb5 Eb5 Eb5 Eb5 Fb5', p: [['fuzz', 'm:doom', 1], ['fuzz', 'm:doom', 0.6, { h: 4 }], ['ebass', 'm:doom', 0.85, { o: -12 }], ['lead', 'm:wail', 0.75], ['tubular', 'h:x...............', 0.5, { n: 1, lo: 63 }]], d: { kick: 'x.....x.........', snare: '........X.......', crash: 'x...............', ride: 'x...x...x...x...' }, fill: 'toms' },
      bones: { ch: 'Eb Db Abm Eb Eb Db Abm Eb', v: 0.82, p: [['bones', 'm:rattle', 1], ['bones', 'm:rattle', 0.6, { o: 12, pan: 0.35 }], ['choir', 'p:58', 0.55], ['upright', 'b:R...5...8...5.a.', 0.85]], d: { floor: 'x..x..x.x..x..x.', wood: 'x.oxx.oxx.oxx.ox', rattler: '........x.......' }, fill: 'build', rise: 16 },
      last: { ch: 'Eb Eb Abm Eb Eb Eb Fb Eb', v: 1.03, p: [['surf', 'm:surf', 0.95], ['trumpet', 'm:surf', 0.55, { h: 2 }], ['fuzz', 'h:x-------x-------', 0.45, { lo: 46, n: 2 }], ['ebass', 'b:R.R.5.R.8.R.5.a.', 0.82]], d: { kick: 'x...x.x.x...x.x.', snare: '....X..X....X..X', open: '..x...x...x...x.', tamb: 'x.x.x.x.x.x.x.x.' } },
    },
    form: ['intro', 'a', 'a2', 'doom', 'bones', 'last', 'a2', 'doom', 'a'], loop: 1, final: { bpm: 188, trim: -2.6, up: 1, form: ['last', 'a2', 'doom', 'last'], plus: [['choir', 'p:63', 0.4]], d: { crash: 'x...............', clap: '....x..x....x...', kick: 'x...x...x...x...' } },
  },

  // ------------------------------------------------------------------ prairie epic
  thunder: {
    name: 'Ten Thousand Head', blurb: 'Big-sky horns, a full string section and drums like a stampede.', bpm: 140, steps: 16, key: 'Bb major', fill: 'taikos', trim: -1.9, hall: 2.8,
    tunes: {
      sky: 'F4:4 Bb4:6! C5:2 D5:4 | D5:4 C5:2 Bb4:2 G4:8 | Bb4:4 Eb5:6! D5:2 C5:4 | C5:4 A4:4 F4:8 | F4:4 Bb4:6! C5:2 D5:4 | Eb5:4 C5:4 Ab4:8 | G4:4 Bb4:4 Eb5:4 G5:4 | F5:14 r:2',
      herd: 'D5:2 Eb5:2 F5:6! D5:2 Bb4:4 | C5:2 D5:2 Eb5:6! C5:2 G4:4 | A4:2 Bb4:2 C5:6! A4:2 F4:4 | Bb4:4 D5:4 F5:8 | G5:6! F5:2 Eb5:4 D5:4 | F5:6 Eb5:2 D5:4 Bb4:4 | C5:4 Eb5:4 G5:4 Bb5:4 | A5:8 F5:6 r:2',
      rain: 'G4:4 Bb4:4 D5:8 | F5:6 Eb5:2 D5:8 | Eb5:4 G5:4 Bb5:6 A5:2 | A5:4 F5:10 r:2 | G5:6 F5:2 D5:4 Bb4:4 | C5:4 D5:4 Eb5:8 | D5:4 G5:4 F#5:4 A5:4 | F5:8 C5:4 F5:4',
      fid: 'F5:1 G5:1 Bb5:2 G5:2 F5:2 D5:2 F5:2 Bb4:4 | G4:1 Bb4:1 D5:2 G5:2 F5:2 D5:2 Bb4:2 G4:4 | Eb5:1 F5:1 G5:2 Bb5:2 G5:2 Eb5:2 G5:2 Bb5:4 | A5:2 F5:2 C5:2 F5:2 A5:2 G5:2 F5:4',
    },
    sections: {
      intro: { ch: 'Bb Bb Eb F', p: [['spicc', 'r:0102010201020102', 0.7, { lo: 58, n: 3, d: 1 }], ['timp', 'b:R...........R.R.', 0.75, { lo: 41 }], ['strings', 'p:53', 0.45]], d: { boomer: 'x.......x..x..x.', taiko: '....o..o....o.oo' }, hits: [[0, 'thunder', 0.8]], fill: 'taikos' },
      a: { ch: 'Bb Gm Eb F Bb Ab Eb F', p: [['horn', 'm:sky', 1], ['spicc', 'r:0102010201020102', 0.55, { lo: 58, n: 3, d: 1 }], ['steel', 's:D..dD.duD..dD.du', 0.45], ['ebass', 'b:R...R.R.R...5.a.', 0.8]], d: { boomer: 'x.......x..x....', snare: '..oo..oo..oo..oo', taiko: '....x.......x..x', shaker: 'x.o.x.o.x.o.x.o.' } },
      a2: { ch: 'Bb Gm Eb F Bb Ab Eb F', v: 1.02, p: [['horn', 'm:sky', 0.9], ['trumpet', 'm:sky', 0.7, { o: 12 }], ['strings', 'm:sky', 0.55, { o: 12 }], ['brass', 'h:x-----x.x-----x.', 0.42, { lo: 58 }], ['steel', 's:D..dD.duD..dD.du', 0.45], ['ebass', 'b:R.R.R.R.R.R.5.a.', 0.82]], d: { kick: 'x..x..x.x..x..x.', snare: '....X..o....X.oo', taiko: 'x.......x.......', tamb: 'x.x.x.x.x.x.x.x.' }, fill: 'toms' },
      fid: { ch: 'Bb Gm Eb F Bb Gm Eb F', p: [['fiddle', 'm:fid', 1], ['banjo', 'r:02*1023*02*1032*', 0.55, { lo: 60, drone: 70 }], ['steel', 's:B.d.D.duB.d.D.du', 0.55], ['upright', 'b:R...5...8...5.a.', 0.9]], d: { kick: 'x...x...x...x...', brush: 'oxoXoxoXoxoXoxoX', clap: '....x.......x...' }, fill: 'snare' },
      b: { ch: 'Bb Cm F Bb Eb Bb Cm F', p: [['strings', 'm:herd', 0.85], ['fiddle', 'm:herd', 0.8], ['horn', 'm:herd', 0.6, { h: -5 }], ['choir', 'p:60', 0.45], ['steel', 's:D..dD.duD..dD.du', 0.45], ['ebass', 'b:R.R.5.R.8.R.5.a.', 0.82]], d: { kick: 'x..x..x.x..x..x.', snare: '....X..o....X.oo', ride: 'x.x.x.x.x.x.x.x.', taiko: 'x.....x.x.......' }, fill: 'taikos' },
      rain: { ch: 'Gm Bb Eb F Gm Cm D7 F', v: 0.78, p: [['harp', 'm:rain', 0.8], ['strings', 'p:58', 0.55, { n: 4 }], ['oohs', 'p:65', 0.4], ['nylon', 'r:0123212301232123', 0.55], ['timp', 'b:R.......R.....R.', 0.6, { lo: 41 }]], d: { boomer: 'x...............', floor: '......o.o.....oo', ride: 'x...x...x...x...' }, hits: [[0, 'thunder', 0.7], [4, 'thunder', 0.5]], fill: 'build', rise: 16, crash: 0 },
    },
    form: ['intro', 'a', 'a2', 'fid', 'b', 'rain', 'a2', 'b'], loop: 1, final: { bpm: 153, trim: -2.5, up: 2, form: ['a2', 'b', 'fid', 'a2'], plus: [['choir', 'p:65', 0.45]], d: { floor: 'x.......x.......', tamb: 'xoxoxoxoxoxoxoxo', clap: '....x.......x...', crash: 'x...............|................' } },
  },

  // ------------------------------------------------------------------ mine-cart chase, then daylight
  goldfever: {
    name: 'Motherlode Runaway', blurb: 'Pickaxes, dynamite and a mine cart that will not stop, then the sun.', bpm: 158, steps: 16, key: 'G# harm', fill: 'toms', trim: -1.4, crash: 'crash', hall: 2.6,
    tunes: {
      cart: 'D#5:2 G#5:2 A#5:2 B5:4! A#5:2 G#5:4 | D#5:2 G#5:2 A#5:2 C#6:4! B5:2 A#5:4 | E5:2 G#5:2 B5:2 D#6:4! C#6:2 B5:4 | A#5:2 G5:2 A#5:2 F#5:2 D#5:6 r:2 | D#5:2 G#5:2 A#5:2 B5:4! A#5:2 G#5:4 | C#5:2 E5:2 G#5:2 C#6:4! B5:2 G#5:4 | G5:2 A#5:2 C#6:2 D#6:4! C#6:2 A#5:4 | G#5:10 r:2 A#4:2 B4:2',
      creep: 'G#4:2 A4:2 G#4:2 G4:2 G#4:4! r:4 | G#4:2 A4:2 A#4:2 B4:2 D#5:4! r:4 | C#5:2 C5:2 B4:2 A#4:2 A4:4! r:4 | G#4:2 G4:2 A#4:2 C#5:2 D#5:6 r:2',
      seam: 'G#5:1 D#5:1 B4:1 D#5:1 G#5:1 D#5:1 B4:1 D#5:1 A#5:1 D#5:1 B4:1 D#5:1 B5:1 D#5:1 B4:1 D#5:1 | G#5:1 E5:1 B4:1 E5:1 G#5:1 E5:1 B4:1 E5:1 A#5:1 E5:1 B4:1 E5:1 B5:1 E5:1 B4:1 E5:1 | G#5:1 E5:1 C#5:1 E5:1 G#5:1 E5:1 C#5:1 E5:1 A#5:1 E5:1 C#5:1 E5:1 B5:1 E5:1 C#5:1 E5:1 | G5:1 D#5:1 A#4:1 D#5:1 G5:1 D#5:1 A#4:1 D#5:1 A#5:1 D#5:1 C#5:1 D#5:1 C#6:1 A#5:1 G5:1 D#5:1',
      sun: 'F#5:4 B5:6! A#5:2 B5:4 | C#6:4 A#5:4 F#5:8 | G#5:4 B5:4 D#6:6! C#6:2 | B5:4 G#5:4 E5:8 | F#5:4 B5:6! C#6:2 D#6:4 | C#6:6 B5:2 A#5:4 F#5:4 | G#5:4 A#5:4 B5:4 E5:4 | F#5:8 G5:6 r:2',
    },
    sections: {
      intro: { ch: 'G#m G#m C#m D#7', p: [['dulcimer', 'm:seam', 0.8], ['ebass', 'b:R-------R-------', 0.6]], d: { pick: '....x.......x...', chain: 'x...............' }, crash: 0, fill: 'snare' },
      a: { ch: 'G#m G#m E D#7 G#m C#m D#7 G#m', p: [['twang', 'm:cart', 0.85], ['dulcimer', 'm:cart', 0.75], ['chuck', 'h:..x...x...x...x.', 0.5], ['spicc', 'r:0.0.0.0.0.0.0.0.', 0.45, { lo: 56, n: 2, d: 1 }], ['ebass', 'b:R.R.8.R.R.R.8.a.', 0.8]], d: { kick: 'x...x...x...x...', pick: '....x.......x...', anvil: '..o...o...o...o.', shaker: 'xoxoxoxoxoxoxoxo' } },
      a2: { ch: 'G#m G#m E D#7 G#m C#m D#7 G#m', p: [['trumpet', 'm:cart', 0.85], ['dulcimer', 'm:cart', 0.6], ['dulcimer', 'm:seam', 0.35, { pan: 0.4 }], ['brass', 'h:x.....x.....x...', 0.5, { lo: 58 }], ['ebass', 'b:R.R.8.R.R.R.8.a.', 0.82]], d: { kick: 'x...x...x...x...', snare: '....X..o....X..o', anvil: '..x...x...x...x.', shaker: 'xoxoxoxoxoxoxoxo' }, fill: 'toms' },
      creep: { ch: 'G#m G#m A D#7 G#m G#m A D#7', v: 0.82, p: [['bari', 'm:creep', 0.95, { o: -12 }], ['spicc', 'm:creep', 0.6], ['bones', 'm:creep', 0.5, { o: 12 }], ['timp', 'b:R...........R.R.', 0.7, { lo: 40 }]], d: { boomer: 'x...........x...', pick: '........x.......|........x...x...', chain: '............x...', wood: 'x.o.x.o.x.o.x.o.' }, fill: 'build', rise: 16, hits: [[3, 'boomer', 1]] },
      sun: { ch: 'B F# G#m E B F# E F#,D#7', key: 'B major', v: 1.03, p: [['trumpet', 'm:sun', 0.95], ['horn', 'm:sun', 0.7, { o: -12 }], ['strings', 'p:63', 0.6, { n: 4 }], ['choir', 'p:66', 0.5], ['dulcimer', 'r:0123210301232103', 0.45, { lo: 68, d: 2 }], ['steel', 's:D..dD.duD..dD.du', 0.5], ['ebass', 'b:R.R.R.5.8.R.5.a.', 0.82]], d: { kick: 'x..x..x.x..x..x.', snare: '....X..o....X.oo', ride: 'x.x.x.x.x.x.x.x.', tamb: '....x.......x...' }, fill: 'toms' },
      seam: { ch: 'G#m E A D#7 G#m E A D#7', p: [['fiddle', 'm:seam', 0.8], ['dulcimer', 'm:seam', 0.55], ['horn', 'm:creep', 0.6], ['brass', 'h:x..x..x.........', 0.5, { lo: 58 }], ['ebass', 'b:R.RRR.RRR.RRR.a.', 0.8]], d: { kick: 'x...x...x...x...', snare: 'ooXoooXoooXoooXo', anvil: '....x.......x...', pick: '..x.......x.....' }, fill: 'snare', hits: [[4, 'whip', 0.6]] },
    },
    form: ['intro', 'a', 'a2', 'creep', 'seam', 'sun', 'a2', 'sun'], loop: 1, final: { bpm: 172, trim: -1.7, up: 2, form: ['sun', 'a2', 'seam', 'sun'], plus: [['brass', 'h:x-------x-------', 0.3]], d: { kick: 'x...x...x...x...', tamb: 'xoxoxoxoxoxoxoxo', clap: '....x.......x...' } },
  },

  // ------------------------------------------------------------------ menu and results
  menu: {
    name: 'Coals and Coffee', blurb: 'Round the fire before the race.', bpm: 92, steps: 16, key: 'E minor', fill: 'none', trim: 1.5, crash: 'tamb', hall: 2.6, hidden: true,
    tunes: {
      m1: 'r:4 E5:6 D5:2 B4:4 | G4:4 B4:10 r:2 | r:4 D5:6 B4:2 A4:4 | B4:14 r:2 | r:4 C5:6 B4:2 G4:4 | D5:4 B4:10 r:2 | A4:4 B4:4 D#5:4 F#5:4 | E5:14 r:2',
      m2: 'G5:8 F#5:4 E5:4 | D5:4 B4:12 | C5:8 B4:4 A4:4 | B4:14 r:2 | C5:6 D5:2 E5:4 G5:4 | D5:4 B4:12 | C5:4 B4:4 A4:4 F#4:4 | E4:14 r:2',
      m3: 'B4:6 C5:2 D5:4 G5:4 | F#5:4 D5:10 r:2 | E5:6 D5:2 C5:4 A4:4 | B4:14 r:2 | G4:6 A4:2 B4:4 E5:4 | D5:4 C5:4 A4:8 | F#4:4 A4:4 C5:4 B4:4 | E4:14 r:2',
    },
    sections: {
      a: { ch: 'Em G D Em C G B7 Em', p: [['whistle', 'm:m1', 0.85], ['nylon', 'r:01232123', 0.7], ['upright', 'b:R-------5-----a-', 0.7]], d: { boomer: 'o.......o.......', shaker: '..o...o...o...oo' }, crash: 0 },
      b: { ch: 'Em G C Em C G B7 Em', p: [['twang', 'm:m2', 0.8, { o: -12 }], ['harp', 'm:m2', 0.4], ['nylon', 'r:01232123', 0.6], ['strings', 'p:59', 0.35], ['upright', 'b:R-------5-----a-', 0.75]], d: { boomer: 'x.......o.......', brush: '....x.......x..o', shaker: '..o...o...o...oo' }, crash: 0 },
      c: { ch: 'G D C Em Em Am B7 Em', p: [['harp', 'm:m3', 0.85], ['nylon', 'r:03213231', 0.65], ['oohs', 'p:60', 0.45], ['upright', 'b:R-----5-8-----a-', 0.75]], d: { boomer: 'x.......o.......', brush: '....x..o....x..o', spoon: '..o...o...o..oo.' }, crash: 0 },
    },
    form: ['a', 'b', 'c', 'a'], loop: 1,
  },
  results: {
    name: 'Buckle and a Beer', blurb: 'Hats in the air at the finish line.', bpm: 126, steps: 16, key: 'G major', fill: 'snare', trim: 0.4, crash: 'tamb', hall: 1.8, hidden: true,
    tunes: {
      win: 'D5:2 D5:1 D5:1 G5:4! B5:4 A5:2 G5:2 | E5:2 G5:2 C6:8! B5:2 A5:2 | B5:4 G5:4 A5:4 F#5:4 | G5:12 r:4',
      stroll: 'B4:4 D5:6 E5:2 D5:4 | C5:4 E5:10 r:2 | A4:4 D5:6 E5:2 F#5:4 | G5:4 D5:10 r:2 | E5:4 G5:6 E5:2 C5:4 | D5:4 B4:10 r:2 | A4:4 B4:4 C5:4 A4:4 | G4:12 r:4',
      turn: 'C5:4 E5:4 G5:6 E5:2 | D5:4 G5:4 B5:8 | A5:4 G5:4 E5:4 C5:4 | D5:12 r:4 | C5:4 E5:4 G5:6 A5:2 | B5:4 G5:4 D5:8 | E5:4 C5:4 A4:4 F#4:4 | G4:12 r:4',
    },
    sections: {
      win: { ch: 'G C D G', p: [['trumpet', 'm:win', 0.95], ['trumpet', 'm:win', 0.7, { h: -2, pan: -0.25 }], ['brass', 'h:x...x...x...x...', 0.4], ['steel', 's:D..dD.duD..dD.du', 0.6], ['upright', 'b:R...5...8...5.a.', 0.9]], d: { kick: 'x..xx...x..xx...', snare: '....x..o....x.oo', tamb: 'x.x.x.x.x.x.x.x.' }, crash: 'crash' },
      a: { ch: 'G C D G C G D G', p: [['whistle', 'm:stroll', 0.75], ['nylon', 'r:0.1.2.1.0.1.2.3.', 0.6], ['steel', 's:....d.......d.u.', 0.5], ['upright', 'b:R.......5.....a.', 0.85]], d: { kick: 'x.......x.......', brush: '....x.......x..o', shaker: 'x.o.x.o.x.o.x.o.' } },
      b: { ch: 'C G Am D C G D G', p: [['harp', 'm:turn', 0.8], ['piano', 'h:....x.......x...', 0.5, { lo: 64 }], ['steel', 's:B...D.duB...D.du', 0.5], ['upright', 'b:R...5...8...5.a.', 0.85]], d: { kick: 'x.......x.......', brush: 'o.oxo.oxo.oxo.ox', clap: '....x.......x...' } },
      a2: { ch: 'G C D G C G D G', p: [['fiddle', 'm:stroll', 0.8], ['whistle', 'm:stroll', 0.4, { o: 12 }], ['banjo', 'r:02*1023*02*1032*', 0.5, { lo: 60 }], ['upright', 'b:R...5...8...5.a.', 0.85]], d: { kick: 'x.......x.......', brush: 'o.oxo.oxo.oxo.ox', spoon: '..x..x.x..x..x.x' } },
    },
    form: ['win', 'a', 'b', 'a2', 'b'], loop: 1,
  },
};
for (const id in SONGS) SONGS[id].id = id;
