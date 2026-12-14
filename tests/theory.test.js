const test=require('node:test'),assert=require('node:assert/strict'),T=require('../theory.js');
const map=(tonic,mode,layers=[0,2,4,6])=>T.validateMap({tonic,mode,layers});
test('all modes contain seven distinct pitch classes and a tonic-preserving five-note core',()=>{
  for(const m of T.MODES){
    assert.equal(m.steps.length,7);assert.equal(new Set(m.steps).size,7);assert.equal(m.steps[0],0);
    const c=T.autoColours(m.id);assert.equal(c.length,2);assert.equal(new Set(c).size,2);assert(!c.includes(0));
    for(let tonic=0;tonic<12;tonic++)assert.equal(T.pitches(map(tonic,m.id)).length,7);
  }
});
test('C Phrygian natural six from the zine',()=>{
  const a=map(0,'dorianb2');
  assert.deepEqual(T.pitches(a),[0,1,3,5,7,9,10]);
  assert.deepEqual(a.colours,[1,5]);
  assert.deepEqual(Array.from({length:7},(_,i)=>T.chord(a,i).label),['Cm7','C#maj7♯5','D#7','F7','Gm7♭5','Am7♭5','A#m(maj7)']);
});
test('major and minor cores remove appropriate degrees',()=>{
  assert.deepEqual(T.autoColours('ionian'),[3,6]);
  assert.deepEqual(T.autoColours('aeolian'),[1,5]);
});
test('offsets wrap in scale degrees and preserve octaves',()=>{
  const a=map(0,'ionian',[0,2,4,6,8]);
  assert.deepEqual(T.chord(a,0).tones,[60,64,67,71,74]);
  assert.equal(T.chord(a,0).label,'Cmaj9');
  assert.equal(T.degreeMidi(a,7),72);
});
test('shared notes and chords connect maps',()=>{
  const a=map(0,'dorianb2'),b=map(0,'dorian'),bridge=T.bridges(a,b);
  assert.deepEqual(bridge.notes,[0,3,5,7,9,10]);
  assert(bridge.chords.some(x=>x.a.label==='Cm7'&&x.b.label==='Cm7'));
  assert(bridge.chords.every(x=>x.a.key===x.b.key));
});
test('invalid persisted map data is repaired',()=>{
  const a=T.validateMap({tonic:99,mode:'bad',colours:[0,0],layers:[2,2,99]});
  assert.equal(a.tonic,0);assert.equal(a.mode,'ionian');assert.deepEqual(a.layers,[0,2]);assert.deepEqual(a.colours,[3,6]);
});
test('brightness arrows keep a fixed root and change chord quality monotonically',()=>{
  const a=map(0,'dorianb2');
  let current=T.chord(a,0);
  assert.equal(current.label,'Cm7');
  const brighter=T.brightnessStep(a,0,1);
  assert(brighter);a.variants[0]=brighter.variant;
  assert.equal(T.chord(a,0).label,'C7');
  assert.equal(T.chord(a,0).root,current.root);
  a.variants[0]=T.brightnessStep(a,0,1).variant;
  assert.equal(T.chord(a,0).label,'Cmaj7');
  assert.equal(T.brightnessStep(a,0,1),null);
  a.variants[0]=T.brightnessStep(a,0,-1).variant;
  assert.equal(T.chord(a,0).label,'C7');
  a.variants[0]=T.brightnessStep(a,0,-1).variant;
  assert.equal(T.chord(a,0).label,'Cm7');
  a.variants[0]=T.brightnessStep(a,0,-1).variant;
  assert.equal(T.chord(a,0).label,'Cm7♭5');
  assert.equal(T.brightnessStep(a,0,-1),null);
  assert.equal(T.chord(a,1).label,'C#maj7♯5');
});
test('brightness candidates preserve layer count and only move non-root notes in the intended direction',()=>{
  for(const mode of T.MODES)for(let degree=0;degree<7;degree++)for(const layers of [[0,2,4,6],[0,1,3,5,8],[0,2]]){
    const a=map(7,mode.id,layers);
    const orig=T.chordTones(a,degree);
    for(const dir of [-1,1]){
      const step=T.brightnessStep(a,degree,dir);
      if(step){
        assert.equal(step.tones[0],orig[0]);
        assert.equal(step.tones.length,orig.length);
        assert(step.tones.every((n,i)=>(n-orig[i])*dir>=0));
        assert(step.tones.some((n,i)=>n!==orig[i]));
      }
    }
  }
});
test('tension pull points toward adjacent core notes in original mud map',()=>{
  const a=map(0,'dorianb2');
  assert.deepEqual(T.tensionPull(a,1).map(p=>[p.direction,p.target,p.semitones]),[[-1,0,1]]);
  assert.deepEqual(T.tensionPull(a,9).map(p=>[p.direction,p.target,p.semitones]),[[1,10,1]]);
  assert.deepEqual(T.tensionPull(a,0),[]);
  assert.deepEqual(T.tensionPull(a,3),[]);
});
test('equal-distance pulls show both directions and use selected chord as a tie-break',()=>{
  const a=T.validateMap({tonic:0,mode:'ionian',colours:[1,3],layers:[0,2,4,6]});
  assert.deepEqual(T.tensionPull(a,2).map(p=>p.direction),[-1,1]);
  assert.deepEqual(T.tensionPull(a,2,[4]).map(p=>p.target),[4]);
  assert.deepEqual(T.tensionPull(a,2,[0]).map(p=>p.target),[0]);
});
test('fifths ring is complete and reports actual shared notes for every mode',()=>{
  assert.deepEqual(T.FIFTHS,[0,7,2,9,4,11,6,1,8,3,10,5]);
  const C=T.fifthCircle(map(0,'ionian'));
  assert.equal(C[1].tonic,7);
  assert.equal(C[1].notes.length,6);
  assert.equal(C[11].notes.length,6);
  const exotic=T.fifthCircle(map(0,'dorianb2'));
  assert.equal(exotic[1].notes.length,4);
});
test('brightness overlay marks every matching diatonic modal position',()=>{
  const a=map(0,'dorianb2');
  assert.deepEqual(T.brightnessProfile(a,0).matches.map(x=>x.rank),[2,3,4]);
  a.variants[0]=T.brightnessStep(a,0,1).variant;
  assert.deepEqual(T.brightnessProfile(a,0).matches.map(x=>x.rank),[5]);
  a.variants[0]=T.brightnessStep(a,0,1).variant;
  assert.deepEqual(T.brightnessProfile(a,0).matches.map(x=>x.rank),[6,7]);
  assert.equal(T.brightnessProfile(a,0).exact,true);
});
test('unmatched exotic chord shows approximate closest modal positions',()=>{
  const a=map(0,'dorianb2');
  assert.equal(T.chord(a,1).label,'C#maj7♯5');
  const profile=T.brightnessProfile(a,1);
  assert.equal(profile.exact,false);
  assert.equal(profile.distance,1);
  assert.deepEqual(profile.matches.map(x=>x.rank),[6,7]);
});
