import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadModule } from './load-module.mjs';

const Music = loadModule('music', 'Music');
const Songs = loadModule('songs', 'Songs');
const R = Music.RAGAS;
// values made inside the module's context have its own Array/Object prototypes: compare plain copies
const plain = x => JSON.parse(JSON.stringify(x));
const eq = (a, b, m) => assert.deepEqual(plain(a), plain(b), m);

test('note tokens: octave marks, quick notes, ties; words are not notes', () => {
  eq(Songs.noteToken("S'").map(n => [n.letter, n.oct]), [['S', 1]]);
  eq(Songs.noteToken('.D').map(n => [n.letter, n.oct]), [['D', -1]]);
  eq(Songs.noteToken('Ṡ').map(n => [n.letter, n.oct]), [['S', 1]]);
  eq(Songs.noteToken('Ḍ').map(n => [n.letter, n.oct]), [['D', -1]]);
  eq(Songs.noteToken('pm').map(n => [n.letter, n.dur, n.quick]), [['P', 0.5, true], ['M', 0.5, true]]);
  eq(Songs.noteToken('G').map(n => n.oct), [null]);
  assert.equal(Songs.noteToken('Nin'), null);
  assert.equal(Songs.noteToken('R2'), null);
  assert.equal(Songs.noteToken('Sa'), null);
});

test('swara lines vs sahitya and prose', () => {
  assert.ok(Songs.isSwaraLine('G    ,    G    ,      R    ,    ,    ,     S    S    R    R   G    G    R    R |'));
  assert.ok(Songs.isSwaraLine("M P | D S' S' R' || R' S' | D P M P ||"));
  assert.ok(Songs.isSwaraLine('R |'), 'the wrapped end of a line');
  assert.ok(!Songs.isSwaraLine('Nin -   nu   -    ko  -   -   -   ri    -    -    -'));
  assert.ok(!Songs.isSwaraLine('ARO: S R2 G2 P D2 S'));
  assert.ok(!Songs.isSwaraLine('O leader ( nayaka ) of the entire ( nikhila ) universe ( loka )!'));
  assert.ok(!Songs.isSwaraLine('- - - -'));
});

test('a line: holds lengthen the note before, sahitya lines up one per swara', () => {
  const l = Songs.parseLine('S , | R M G R ||', 'Lam - | bo - dha ra ||');
  eq(l.notes.map(n => [n.letter, n.dur, n.syl]), [['S', 2, 'Lam'], ['R', 1, 'bo'], ['M', 1, ''], ['G', 1, 'dha'], ['R', 1, 'ra']]);
  eq(l.items.map(i => i.kind), ['note', 'hold', 'bar', 'note', 'note', 'note', 'note', 'bar']);
  const off = Songs.parseLine('S R G M', 'one two');          // does not line up: no sahitya
  assert.ok(off.notes.every(n => n.syl === ''));
  assert.equal(Songs.parseLine('S ; R', '').notes[0].dur, 3);
  assert.equal(Songs.parseLine('G P G- P', '').notes.length, 4, 'a hyphen joined to a swara is only a slur mark');
});

test('fingering: bottom Sa Ri Ga Ma, top Pa Da Ni Sa\', flick for other octaves', () => {
  eq(Songs.fingering('G', 0), { half: 'lower', finger: 'ring', flick: 0, playable: true });
  eq(Songs.fingering('P', 0), { half: 'upper', finger: 'index', flick: 0, playable: true });
  eq(Songs.fingering('S', 1), { half: 'upper', finger: 'little', flick: 0, playable: true });
  eq(Songs.fingering('R', 1), { half: 'lower', finger: 'middle', flick: 1, playable: true });
  eq(Songs.fingering('D', -1), { half: 'upper', finger: 'middle', flick: -1, playable: true });
  assert.equal(Songs.fingering('G', 2).playable, false);
});

test('octaves of unmarked notation are read from the melody', () => {
  const sc = s => Object.keys({ S: 0, R: 0, G: 0, M: 0, P: 0, D: 0, N: 0 }).map(L => Songs.semiOf(L, R[s])).filter(v => v !== null).sort((a, b) => a - b);
  const oct = (raga, letters) => Songs.inferOctaves(letters.split(' ').map(L => Songs.semiOf(L, R[raga])), sc(raga));
  eq(oct('mohanam', 'S R S D S R G'), [0, 0, 0, -1, 0, 0, 0], 'Sa down to Da is the lower Da');
  eq(oct('malahari', 'M P D S S R R S D P'), [0, 0, 0, 1, 1, 1, 1, 1, 0, 0], 'Da up to Sa is the upper Sa');
  eq(oct('mohanam', 'D P G R S R G'), [0, 0, 0, 0, 0, 0, 0], 'a descending run stays in the middle octave');
  // a long run below Sa does not drift into a range no one sings
  const long = oct('mohanam', 'S R S D S D P G R S R S S R R G G P P D D');
  eq(long.slice(-8), [0, 0, 0, 0, 0, 0, 0, 0]);
});

test('built-in songs compile: every note is in the raga, playable, within lower Pa..upper Pa', () => {
  assert.ok(Songs.BUILT_IN.length >= 2);
  for (const s of Songs.BUILT_IN) {
    assert.ok(R[s.raga], `${s.id}: raga ${s.raga}`);
    const c = Songs.compile(s, R);
    assert.equal(c.missing, 0, s.id);
    assert.ok(c.flat.length > 50, s.id);
    for (const { n } of c.flat) {
      assert.ok(n.finger.playable, `${s.id} ${n.letter}${n.octave}`);
      assert.ok(n.semi >= -5 && n.semi <= 19, `${s.id} ${n.letter}${n.octave} out of range`);
    }
  }
});

test('Sri Gananatha opens M P D Sa\' Sa\' Ri\', and Lambodara is in the middle octave', () => {
  const c = Songs.compile(Songs.BUILT_IN.find(s => s.id === 'sri-gananatha'), R);
  const line = (si, li) => c.sections[si].lines[li].notes.map(n => n.semi);
  eq(line(0, 0), [5, 7, 8, 12, 12, 13, 13, 12, 8, 7, 5, 7]);
  eq(line(0, 2), [0, 1, 5, 4, 1, 0, 1, 4, 1, 0]);
  assert.equal(c.sections[0].lines[0].notes[0].syl, 'Sree');
  assert.equal(Songs.direction(c.flat[3].n), 'top · little finger');
  assert.equal(Songs.noteName(c.flat[5].n), 'Ri (upper)');
  assert.equal(Songs.direction(c.flat[5].n), 'bottom · middle finger · flick up');
});

test('Ninnukori (Mohanam): pallavi begins Ga Ga Ri, Sa Sa..., lower Da in line 2', () => {
  const c = Songs.compile(Songs.BUILT_IN.find(s => s.id === 'ninnukori-mohanam'), R);
  eq(c.sections.map(s => s.name).slice(0, 4), ['Pallavi', 'Anupallavi', 'Muktayi swaram', 'Charanam']);
  const p1 = c.sections[0].lines[1].notes;
  assert.equal(p1[7].letter, 'D'); assert.equal(p1[7].octave, -1);
  assert.equal(c.sections[0].lines[0].notes[0].syl, 'Nin');
  // every line of an Adi tala varnam here is half an avartanam: 16 counts
  for (const s of c.sections) for (const l of s.lines) assert.equal(l.notes.reduce((a, n) => a + n.dur, 0), 16, `${s.name}`);
});

test('played notes: any octave counts, unless the octave must match', () => {
  const n = { letter: 'R', semi: 14 };
  assert.ok(Songs.matches(14, n, true));
  assert.ok(Songs.matches(2, n, false));
  assert.ok(!Songs.matches(2, n, true));
  assert.ok(!Songs.matches(4, n, false));
});

test('pasted page text: headings, sahitya under swaras, meanings skipped, raga guessed', () => {
  const page = [
    'My Test Song', 'Ragam: Mohanam (28th Mela Janyam)', 'Talam : Adi', 'Arohanam : S R2 G2 P D2 S',
    'Pallavi:', 'Some words of the pallavi', 'A meaning ( with words in brackets ) that is not sahitya.',
    'G    ,    G    ,      R    ,    ,    ,', 'S    S    R    R   G    G    R    R |',
    'Na -   na   -    na  -   -   -   na    -    -    -   -  -  -  -',
    'S R G P | D S\' D P ||',
    'Anupallavi', 'G P D S\' | R\' S\' D P ||', 'la la la la | la la la la ||',
    '(1)', 'S , , , R , , , |',
  ].join('\n');
  const r = Songs.parseText(page, R);
  assert.equal(r.raga, 'mohanam');
  assert.equal(r.title, 'My Test Song');
  eq(r.sections.map(s => s.name), ['Pallavi', 'Anupallavi', 'Anupallavi 1']);
  const p = r.sections[0].lines;
  assert.equal(p.length, 2, 'the wrapped line is joined; the next line starts after the bar');
  const l0 = Songs.parseLine(p[0].sw, p[0].lyr);
  assert.equal(l0.notes.length, 11);
  assert.equal(l0.notes[0].syl, 'Na');
  assert.equal(r.stats.withLyrics, 2);
  assert.equal(Songs.guessRaga('Ragam: Reethigowlai (22 mela janyam)', R), 'ritigowla');
  assert.equal(Songs.guessRaga('Ragam: Malahari', R), 'malahari');
});

test('a song written back out (Edit a copy) reads back the same', () => {
  for (const s of Songs.BUILT_IN) {
    const c = Songs.compile(s, R);
    const text = c.sections.map(sec => [sec.name, ...sec.lines.flatMap(l => { const t = Songs.lineText(l); return t.lyr ? [t.sw, t.lyr] : [t.sw]; })].join('\n')).join('\n\n');
    const back = Songs.parseText(text, R);
    const c2 = Songs.compile({ raga: s.raga, sections: back.sections }, R);
    eq(c2.flat.map(f => f.n.semi), c.flat.map(f => f.n.semi), s.id);
    eq(c2.flat.map(f => f.n.syl), c.flat.map(f => f.n.syl), s.id);
    eq(c2.sections.map(x => x.name), c.sections.map(x => x.name), s.id);
  }
});

test('guessRaga finds any listed raga by name or another spelling', () => {
  const g = t => Songs.guessRaga(t, R);
  assert.equal(g('Ragam: Mohana Kalyani'), 'mohanakalyani');   // not Mohanam or Kalyani
  assert.equal(g('Ragam: Mohanam'), 'mohanam');
  assert.equal(g('Ragam: Hamsadhwani'), 'hamsadwani');
  assert.equal(g('Ragam: Reethigowlai'), 'ritigowla');
  assert.equal(g('Raga: Thodi  Talam: Adi'), 'thodi');
});

test('a swara with two forms counts either way in a lesson', () => {
  const song = { raga: 'bhairavi', sections: [{ name: 'x', lines: [{ sw: 'P D N S', lyr: '' }] }] };
  const n = Songs.compile(song, R).flat[1].n;
  assert.ok(Songs.matches(9, n, true) && Songs.matches(8, n, true) && !Songs.matches(7, n, true));
});
