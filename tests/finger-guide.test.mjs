import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadModule } from './load-module.mjs';

const Music = loadModule('music', 'Music');
const Songs = loadModule('songs', 'Songs');

test('every offered anya swara is reachable without changing scale pitches or skips in any raga', () => {
  const m = loadModule('music','Music');
  for (const key of Object.keys(m.RAGAS)) {
    const rows = m.anyaChoices(key);
    assert.ok(rows.length, key);
    const scale = () => JSON.stringify([m.scale(key), m.scale(key,-1), m.directionSlots(key)]);
    const original = scale();
    for (const {slot, choices, base} of rows) for (const v of choices) {
      const form = Math.sign(m.VARIANTS[v] - m.VARIANTS[base]);
      assert.deepEqual([...m.setAnya(key,[v])],[v],key);
      assert.equal(m.resolveSlot(key,slot,'disable',0,form).variant,v);
      assert.equal(m.resolveSlot(key,slot,'disable',0,-form).variant,base);
      assert.equal(scale(), original, key);
    }
    m.setAnya(key);
  }
});

test('reject duplicate pitches and third forms, restore a single raga independently', () => {
  const m = loadModule('music','Music');
  assert.deepEqual([...m.setAnya('mayamalavagowla',['R2','G1','R3','P','bad'])],['R2']);
  assert.ok(!m.anyaChoices('mayamalavagowla').find(r => r.slot === 'Ga').choices.includes('G1'));
  assert.deepEqual([...m.setAnya('dwijavanti',['G1','G2','G3'])],[]);
  assert.deepEqual([...m.setAnya('kapi',[])],[]);
  assert.deepEqual([...m.setAnya('kapi')],['G3','D1']);
  assert.equal(m.RAGAS.mayamalavagowla.swaras.Ri.anya.variant,'R2');
});

test('anya swaras are prepared in every octave but do not enter ordinary scale runs', () => {
  for (const [key, slot, base, extra] of [
    ['kapi','Ga','G2','G3'], ['kapi','Da','D2','D1'],
    ['sindhubhairavi','Ri','R1','R2'], ['sindhubhairavi','Ga','G2','G3'],
    ['sindhubhairavi','Ma','M1','M2'], ['sindhubhairavi','Da','D1','D2'],
    ['sindhubhairavi','Ni','N2','N3'],
  ]) {
    const value = Music.VARIANTS[extra], form = Math.sign(value - Music.VARIANTS[base]);
    for (const dir of [-1, 1]) {
      assert.equal(Music.resolveSlot(key, slot, 'disable', dir).variant, base);
      assert.equal(Music.resolveSlot(key, slot, 'disable', dir, form).variant, extra);
      assert.equal(Music.resolveSlot(key, slot, 'disable', dir, -form).variant, base);
      assert.ok(!Music.scale(key, dir).some(s => s.semi === value));
      const adjacent = Music.stepSwara(key, Music.VARIANTS[base], dir);
      assert.equal(Music.stepSwara(key, value, dir).semi, adjacent.semi);
    }
    for (const oct of [-1,0,1]) {
      assert.ok(Music.playableMidis(key, 61, [-1,0,1]).includes(61 + value + oct * 12));
      assert.equal(Music.labelOf(key, value + oct * 12, true).slice(0,2), extra);
    }
  }
  assert.deepEqual([...Music.directionSlots('kapi').up], [0,1,3,4,6]);
  assert.equal(Music.resolveSlot('kapi','Ni','disable',-1).variant,'N2');
  assert.equal(Music.resolveSlot('kapi','Ni','disable',1).variant,'N3');
});

test('the tutor can identify a held anya swara without counting it in the tonic scale', () => {
  const Phrase = loadModule('phrase','Phrase');
  for (const key of ['kapi','sindhubhairavi']) {
    const allowed = Music.allowedOf(Music.RAGAS[key]);
    assert.equal(allowed.length, key === 'kapi' ? 10 : 12);
    assert.equal(allowed.filter(n => !n.anya).length, key === 'kapi' ? 8 : 7);
    for (const {letter,semi} of allowed.filter(n => n.anya)) {
      const tr = { step:0.01, f0:Array(30).fill(220 * 2 ** (semi / 12)), rms:Array(30).fill(0.4) };
      const note = Phrase.transcribe(tr, 220, allowed)[0].notes[0];
      assert.equal(note.semi, semi);
      assert.equal(note.letter, letter);
      const line = {sw:letter, pitch:{semis:[semi]}};
      const n = Songs.compile({ raga:key, sections:[{ lines:[line] }] }, Music.RAGAS).flat[0].n;
      assert.equal(n.semi, semi);
      assert.ok(Songs.matches(semi,n,true));
      assert.ok(!Songs.matches(Songs.semiOf(letter, Music.RAGAS[key]),n,true));
    }
  }
});

test('cue the deliberate choice in Kapi, preserve centre notes and reset between consecutive diagonals', () => {
  const n = (letter, semi) => ({letter, semi, octave:0});
  const cue = (from,to,key='kapi',before) => Songs.guideMove(from,to,Music.RAGAS[key],'left',true,true,before);
  assert.equal(cue(n('R',2),n('G',4)).action,'Swipe 45° up');
  assert.equal(cue(n('P',7),n('D',8)).action,'Swipe 45° down');
  assert.equal(cue(n('M',5),n('G',3)).action,'Slide');
  assert.equal(cue(null,n('G',3)).action,'Tap');
  assert.equal(cue(null,n('D',8)).action,'Tap low');
  assert.equal(cue(n('R',2),n('G',4),'sindhubhairavi',n('S',0)).action,'Lift and tap high');
});

test('keeps alternate forms later in a scale, including a descending-only Ni', () => {
  for (const [key, slot, first, second] of [
    ['dwijavanti', 'Ga', 'G3', 'G2'], ['devagandhari', 'Ni', 'N3', 'N2'],
    ['hamirkalyani', 'Ma', 'M2', 'M1'], ['saranga', 'Ma', 'M2', 'M1'],
    ['neelambari', 'Ni', 'N3', 'N2'], ['sowrashtram', 'Ni', 'N3', 'N2'],
  ]) {
    assert.equal(Music.resolveSlot(key, slot).variant, first);
    assert.equal(Music.resolveSlot(key, slot, 'disable', -1).variant, second);
  }
  assert.ok(!Music.directionSlots('devagandhari').up.includes(6));
  assert.equal(Music.RAGAS.mohanam.swaras.Ga.down, undefined);
});

const compile = pitch => Songs.compile({ raga:'dwijavanti', sections:[{ lines:[{ sw:'R G R G', pitch }] }] },
  Music.RAGAS).flat.map(f => f.n);
const guide = (a,b) => Songs.guideMove(a,b,Music.RAGAS.dwijavanti,'left',true,true);

test('signature pitch survives compilation, old contours and plain lessons stay usable', () => {
  const [ri, low, , high] = compile({ semis:[2,3,2,4] });
  assert.equal(guide(ri, low).action, 'Swipe 45° down');
  assert.equal(guide(ri, low).label, 'G2');
  assert.equal(guide(ri, high).action, 'Swipe 45° up');
  assert.equal(guide(ri, high).label, 'G3');
  assert.equal(guide(low, high).slide, false);
  assert.equal(guide(ri, ri).action, 'Tap again');
  assert.equal(guide(ri, {letter:'P', octave:0, semi:7}).action, 'Lift and tap');
  assert.equal(guide(ri, {letter:'G', octave:1, semi:16}).slide, false);
  assert.equal(compile({ on:[0,2], c:[200,200,300,300] })[1].semi, 3);
  assert.ok(Songs.matches(3, compile()[1], true));
  assert.ok(Songs.matches(4, compile()[1], true));
});
