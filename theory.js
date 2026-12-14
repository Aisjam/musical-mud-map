// Pure music-theory helpers. Tracker-style sharp spelling, 12-tone equal temperament.
(function (root) {
  'use strict';
  const NOTES = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
  const MODES = [
    {id:'locrian',name:'Locrian',steps:[0,1,3,5,6,8,10],colour:'#44395d',rank:1},
    {id:'phrygian',name:'Phrygian',steps:[0,1,3,5,7,8,10],colour:'#535781',rank:2},
    {id:'aeolian',name:'Aeolian (Natural Minor)',steps:[0,2,3,5,7,8,10],colour:'#51789a',rank:3},
    {id:'dorian',name:'Dorian',steps:[0,2,3,5,7,9,10],colour:'#559b96',rank:4},
    {id:'mixolydian',name:'Mixolydian',steps:[0,2,4,5,7,9,10],colour:'#81b49b',rank:5},
    {id:'ionian',name:'Ionian (Major)',steps:[0,2,4,5,7,9,11],colour:'#c4ca8e',rank:6},
    {id:'lydian',name:'Lydian',steps:[0,2,4,6,7,9,11],colour:'#f3cb70',rank:7},
    {id:'dorianb2',name:'Phrygian ♮6 (Dorian ♭2)',steps:[0,1,3,5,7,9,10]},
    {id:'melodicminor',name:'Melodic Minor (ascending)',steps:[0,2,3,5,7,9,11]},
    {id:'harmonicminor',name:'Harmonic Minor',steps:[0,2,3,5,7,8,11]},
    {id:'phrygiandominant',name:'Phrygian Dominant',steps:[0,1,4,5,7,8,10]},
    {id:'lydiandominant',name:'Lydian Dominant',steps:[0,2,4,6,7,9,10]},
    {id:'harmonicmajor',name:'Harmonic Major',steps:[0,2,4,5,7,8,11]},
  ];
  const mod = (n,m=12) => ((n%m)+m)%m;
  const FIFTHS=Array.from({length:12},(_,i)=>mod(i*7));
  const mode = id => MODES.find(m=>m.id===id) || MODES[5];
  const note = n => NOTES[mod(n)];
  const pitches = map => mode(map.mode).steps.map(s=>mod(map.tonic+s));
  const degreeMidi = (map,degree) => 60+map.tonic+mode(map.mode).steps[mod(degree,7)]+12*Math.floor(degree/7);
  const interval = (n,d) => {
    const normal=[0,2,4,5,7,9,11][d], delta=n-normal;
    return (delta===-2?'♭♭':delta===-1?'♭':delta===1?'♯':delta===2?'♯♯':'')+(d+1);
  };
  const formula = id => mode(id).steps.map(interval).join('  ');
  function autoColours(modeId) {
    const s=mode(modeId).steps;
    // Prefer the familiar major/minor pentatonic when it belongs to the selected scale.
    const candidates=[[0,2,4,7,9],[0,3,5,7,10]];
    let core=candidates.find(c=>c.every(n=>s.includes(n)));
    if(!core){
      // Otherwise choose a tonic-containing five-note subset, avoiding half steps and tritones.
      // Penalise losing the scale's third/fifth; user can override this heuristic.
      let best=Infinity;
      for(let a=1;a<7;a++)for(let b=a+1;b<7;b++){
        const c=s.filter((_,i)=>i!==a&&i!==b);
        let penalty=(c.includes(s[2])?0:2)+(c.includes(s[4])?0:2);
        for(let i=0;i<c.length;i++)for(let j=i+1;j<c.length;j++){
          const d=c[j]-c[i]; if(d===1||d===11)penalty+=4; if(d===6)penalty+=2;
        }
        if(penalty<best){best=penalty;core=c}
      }
    }
    return s.map((_,i)=>i).filter(i=>!core.includes(s[i]));
  }
  const kind=(map,pc)=>{
    const i=pitches(map).indexOf(mod(pc));
    return i<0?'outside':i===0?'tonic':map.colours.includes(i)?'colour':'core';
  };
  // Suggested melodic tendencies: nearest stable pitch in either direction.
  // Chord membership breaks equal-distance ties; never implies a mandatory resolution.
  function tensionPull(map,pc,chordPcs=[]) {
    pc=mod(pc);
    if(kind(map,pc)!=='colour')return [];
    const stable=pitches(map).filter(p=>kind(map,p)==='core'||kind(map,p)==='tonic');
    const choices=[-1,1].map(direction=>{
      for(let semitones=1;semitones<12;semitones++){
        const target=mod(pc+semitones*direction);
        if(stable.includes(target)){
          const chordTone=chordPcs.includes(target);
          return {direction,target,semitones,chordTone,score:(chordTone?1.25:1)/semitones};
        }
      }
    }).filter(Boolean);
    const max=Math.max(...choices.map(c=>c.score));
    return choices.filter(c=>Math.abs(c.score-max)<1e-9);
  }
  function fifthCircle(map){
    return FIFTHS.map(tonic=>{
      const other={...map,tonic};
      return {tonic,...bridges(map,other)};
    });
  }
  const qualities={
    '0,3,7':'m','0,4,7':'','0,3,6':'dim','0,4,8':'aug','0,2,7':'sus2','0,5,7':'sus4',
    '0,4,7,11':'maj7','0,4,7,10':'7','0,3,7,10':'m7','0,3,7,11':'m(maj7)',
    '0,3,6,10':'m7♭5','0,3,6,9':'dim7','0,4,8,11':'maj7♯5','0,4,8,10':'7♯5',
    '0,4,6,10':'7♭5','0,4,6,11':'maj7♭5','0,2,7,10':'7sus2','0,5,7,10':'7sus4',
    '0,4,7,9':'6','0,3,7,9':'m6','0,4,7,10,2':'9'
  };
  function chordTones(map,rootDegree,variant=map.variants?.[rootDegree]||null) {
    const rootMidi=degreeMidi(map,rootDegree);
    return variant
      ? map.layers.map(offset=>rootMidi+mode(variant).steps[mod(offset,7)]+12*Math.floor(offset/7))
      : map.layers.map(offset=>degreeMidi(map,rootDegree+offset));
  }
  function brightnessProfile(map,rootDegree) {
    // Several modes can create exactly the same chord at the selected offsets.
    // Compare the full voicing so the overlay shows all matching positions,
    // or the nearest parallel diatonic shapes if a custom voicing lies outside them.
    const current=chordTones(map,rootDegree);
    const shapes=MODES.filter(m=>m.rank).map(m=>{
      const tones=chordTones(map,rootDegree,m.id);
      const distance=tones.reduce((sum,n,i)=>sum+Math.abs(n-current[i]),0);
      return {id:m.id,rank:m.rank,name:m.name,distance};
    });
    const minDistance=Math.min(...shapes.map(s=>s.distance));
    return {exact:minDistance===0,distance:minDistance,matches:shapes.filter(s=>s.distance===minDistance)};
  }
  function brightnessStep(map,rootDegree,direction) {
    const current=chordTones(map,rootDegree);
    // Parallel diatonic modes generate alternative voicings with the same root.
    // Keep only candidates that move every affected tone in the requested direction.
    const candidates=[null,...MODES.filter(m=>m.rank).map(m=>m.id)].map(variant=>{
      const tones=chordTones(map,rootDegree,variant);
      const delta=tones.map((n,i)=>(n-current[i])*direction);
      return {variant,tones,delta,distance:delta.reduce((a,b)=>a+b,0)};
    }).filter(c=>c.distance>0&&c.delta.every(d=>d>=0));
    candidates.sort((a,b)=>a.distance-b.distance);
    return candidates[0]||null;
  }
  function chord(map,rootDegree) {
    const tones=chordTones(map,rootDegree);
    const root=mod(tones[0]);
    const iv=[...new Set(tones.map(n=>mod(n-root)))].sort((a,b)=>a-b);
    const key=iv.join(',');
    let quality=qualities[key];
    if(key==='0,2,4,7,10')quality='9';
    if(key==='0,2,4,7,11')quality='maj9';
    if(key==='0,2,3,7,10')quality='m9';
    const label=note(root)+(quality!==undefined?quality:iv.length===1?'':iv.length===2?' ['+iv[1]+']':' ['+iv.slice(1).join(',')+']');
    const pcs=[...new Set(tones.map(n=>mod(n)))].sort((a,b)=>a-b);
    return {root,tones,pcs,key:pcs.join(','),label,intervals:iv};
  }
  function bridges(a,b) {
    const pa=pitches(a),pb=pitches(b);
    let shared=[]; for(let i=0;i<7;i++)for(let j=0;j<7;j++){
      const x=chord(a,i),y=chord(b,j);
      if(x.pcs.length>=2&&x.key===y.key)shared.push({a:x,b:y});
    }
    return {notes:pa.filter(p=>pb.includes(p)),chords:shared};
  }
  function validateMap(m,index=0) {
    if(!m||typeof m!=='object')m={};
    const tonic=Number.isInteger(m.tonic)&&m.tonic>=0&&m.tonic<12?m.tonic:0;
    const md=mode(m.mode).id;
    const colours=Array.isArray(m.colours)&&m.colours.length===2&&new Set(m.colours).size===2&&m.colours.every(i=>Number.isInteger(i)&&i>=1&&i<=6)?m.colours:autoColours(md);
    const layers=Array.isArray(m.layers)?[0,...new Set(m.layers.filter(i=>Number.isInteger(i)&&i>0&&i<=14))].slice(0,7):[0,2,4,6];
    const variants=Array.from({length:7},(_,i)=>MODES.some(x=>x.rank&&x.id===m.variants?.[i])?m.variants[i]:null);
    return {variants,id:typeof m.id==='string'&&m.id?m.id:'map-'+index,name:typeof m.name==='string'?m.name.slice(0,32):'Map '+(index+1),tonic,mode:md,colours,layers};
  }
  const api={NOTES,MODES,FIFTHS,mod,mode,note,pitches,degreeMidi,formula,autoColours,kind,tensionPull,fifthCircle,chordTones,brightnessProfile,brightnessStep,chord,bridges,validateMap};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.MudTheory=api;
})(typeof globalThis!=='undefined'?globalThis:this);
