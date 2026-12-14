(function(){
  'use strict';
  const T=window.MudTheory,$=id=>document.getElementById(id),KEY='musical-mud-map-v1';
  const id=()=>window.crypto?.randomUUID?.()||Date.now()+'-'+Math.random().toString(36).slice(2);
  const createMap=(name,tonic=0,mode='dorianb2')=>T.validateMap({id:id(),name,tonic,mode,colours:T.autoColours(mode),layers:[0,2,4,6]});
  function defaults(){const a=createMap('Map A',0,'dorianb2'),b=createMap('Map B',0,'dorian');return {maps:[a,b],active:a.id,compare:b.id}}
  function load(){
    try{
      const o=JSON.parse(localStorage.getItem(KEY));
      if(o&&Array.isArray(o.maps)&&o.maps.length){
        const maps=o.maps.slice(0,24).map(T.validateMap),ids=new Set();
        maps.forEach(m=>{if(ids.has(m.id))m.id=id();ids.add(m.id)});
        return {maps,active:maps.some(m=>m.id===o.active)?o.active:maps[0].id,compare:o.compare};
      }
    }catch(e){}
    return defaults();
  }
  let state=load(),selected=0,previewTonic=0,context=null,installPrompt=null,brightnessTimer=null;
  const current=()=>state.maps.find(m=>m.id===state.active)||state.maps[0];
  const clearVariants=m=>{m.variants=Array(7).fill(null)};
  function save(){try{localStorage.setItem(KEY,JSON.stringify(state));$('save-status').textContent='Saved on this device'}catch{$('save-status').textContent='Storage unavailable; changes are temporary'}}
  function element(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n}
  const SVG_NS='http://www.w3.org/2000/svg';
  function icon(name,extra=''){
    const svg=document.createElementNS(SVG_NS,'svg');
    svg.setAttribute('class','ti'+(extra?' '+extra:''));
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
    const use=document.createElementNS(SVG_NS,'use');use.setAttribute('href','./icons/tabler.svg?v=1.3.0#ti-'+name);svg.append(use);return svg;
  }
  function button(cls,text,fn,label){
    const n=element('button',cls);n.type='button';
    const glyphs={'↑':'arrow-up','↓':'arrow-down','←':'arrow-left','→':'arrow-right','‹':'chevron-left','›':'chevron-right','×':'x','＋':'plus','▶':'player-play'};
    const glyph=String(text??'')[0],name=glyphs[glyph];
    if(name){
      n.append(icon(name));
      const rest=text.slice(1).trim();
      if(rest){n.classList.add('icon-label');n.append(element('span','button-label',rest))}
    }else if(text!==undefined)n.textContent=text;
    n.addEventListener('click',fn);if(label){n.setAttribute('aria-label',label);n.title=label}return n;
  }
  function fill(select,items,value){select.replaceChildren();items.forEach(([v,t])=>{const n=element('option','',t);n.value=String(v);select.append(n)});select.value=String(value)}
  function mutate(fn){fn(current());save();render()}
  async function play(midis,{arpeggio=false}={}){
    try{
      const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)return;
      context=context||new Audio();if(context.state==='suspended')await context.resume();
      const now=context.currentTime+.015;
      midis.forEach((m,i)=>{
        const time=now+(arpeggio?i*.19:0),osc=context.createOscillator(),gain=context.createGain();
        osc.type='sine';osc.frequency.value=440*Math.pow(2,(m-69)/12);
        const peak=.19/Math.sqrt(arpeggio?1:midis.length);
        gain.gain.setValueAtTime(.0001,time);gain.gain.exponentialRampToValueAtTime(peak,time+.015);gain.gain.exponentialRampToValueAtTime(.0001,time+.48);
        osc.connect(gain).connect(context.destination);osc.start(time);osc.stop(time+.5);
      })
    }catch(e){console.warn('Audio unavailable',e)}
  }
  function flash(n){n.classList.add('sounding');setTimeout(()=>n.classList.remove('sounding'),320)}
  function goMap(m){state.active=m.id;if(state.compare===m.id)state.compare=state.maps.find(a=>a.id!==m.id)?.id;selected=0;save();render()}
  function addMap(copy=false){
    if(state.maps.length>=24)return;
    const m=current(),name='Map '+String.fromCharCode(65+state.maps.length);
    const s=copy?T.validateMap({...m,id:id(),name:m.name.slice(0,25)+' copy',colours:[...m.colours],layers:[...m.layers]}):createMap(name,m.tonic,m.mode==='dorian'?'dorianb2':'dorian');
    state.maps.push(s);state.compare=m.id;goMap(s);
  }
  function renderPicker(){
    const m=current();fill($('map-select'),state.maps.map(x=>[x.id,x.name||'Untitled']),m.id);
    $('add-map').disabled=$('duplicate').disabled=state.maps.length>=24;
    $('delete-map').disabled=state.maps.length===1;
    $('prev-map').disabled=$('next-map').disabled=state.maps.length===1;
  }
  function render(){
    const m=current(),notes=T.pitches(m);
    renderPicker();
    $('map-name').value=m.name;$('tonic-note').textContent=T.note(m.tonic);$('tonic').setAttribute('aria-label','Choose tonic using circle of fifths, current '+T.note(m.tonic));$('scale').value=m.mode;
    const choices=notes.slice(1).map((pc,i)=>[i+1,T.note(pc)]);
    fill($('colour-one'),choices.filter(([v])=>v!==m.colours[1]),m.colours[0]);
    fill($('colour-two'),choices.filter(([v])=>v!==m.colours[0]),m.colours[1]);
    renderMatrix();renderKeyboard();renderBridge();
  }
  function cycleMap(direction){
    const index=state.maps.findIndex(m=>m.id===state.active);
    goMap(state.maps[T.mod(index+direction,state.maps.length)]);
  }
  function renderFifths(){
    const m=current(),wheel=$('fifths-wheel'),match=$('fifths-match'),common=$('fifths-common');
    wheel.replaceChildren();match.replaceChildren();common.replaceChildren();
    const options=T.fifthCircle(m);
    options.forEach((target,i)=>{
      const currentTonic=target.tonic===m.tonic,active=target.tonic===previewTonic;
      const b=button('fifths-key'+(active?' chosen':'')+(currentTonic?' current':''),T.note(target.tonic),()=>{
        previewTonic=target.tonic;renderFifths()
      },T.note(target.tonic)+' · '+target.notes.length+' shared scale notes');
      b.setAttribute('aria-pressed',String(active));
      b.style.setProperty('--x',50+39*Math.sin(i*Math.PI/6)+'%');
      b.style.setProperty('--y',50-39*Math.cos(i*Math.PI/6)+'%');
      b.style.setProperty('--match',Math.round(10+target.notes.length*11)+'%');
      wheel.append(b);
    });
    const center=element('div','fifths-center');center.append(element('small','','Current tonic'),element('strong','',T.note(m.tonic)));wheel.append(center);
    const target=options.find(x=>x.tonic===previewTonic);
    $('fifths-title').textContent=T.note(m.tonic)+' → '+T.note(previewTonic);
    $('fifths-mode').textContent=T.mode(m.mode).name+' (same mode)';
    match.append(element('strong','',target.notes.length+' / 7 shared notes'));
    const chips=element('div','chips');
    target.notes.forEach(pc=>chips.append(button('',T.note(pc),()=>play([60+pc]))));match.append(chips);
    common.append(element('strong','',target.chords.length+' shared chord'+(target.chords.length===1?'':'s')));
    const labels=element('div','fifth-chords');
    target.chords.forEach(c=>labels.append(button('',c.a.label===c.b.label?c.a.label:c.a.label+' / '+c.b.label,()=>play(c.a.tones))));
    if(!target.chords.length)labels.append(element('p','','No identical pitch sets'));
    common.append(labels);
    $('use-tonic').disabled=previewTonic===m.tonic;
    $('connect-tonic').disabled=state.maps.length>=24||previewTonic===m.tonic;
  }
  function connectTonic(){
    const m=current();
    if(state.maps.length>=24||previewTonic===m.tonic)return;
    const next=T.validateMap({...m,id:id(),name:T.note(previewTonic)+' · '+T.mode(m.mode).name,tonic:previewTonic,colours:[...m.colours],layers:[...m.layers],variants:[...m.variants]});
    state.maps.push(next);state.compare=m.id;goMap(next);$('fifths-dialog').close();
  }
  function pullDescription(pulls){
    return pulls.length?' · Suggested resolution '+pulls.map(p=>(p.direction<0?'down ':'up ')+p.semitones+' semitone'+(p.semitones===1?'':'s')+' to '+T.note(p.target)).join(' or '):'';
  }
  function addNoteLabel(b,pc,pulls){
    const name=element('span','note-main');
    const arrow=p=>{
      const a=element('span','tension-arrow'+(p.semitones===1?' strong':''));a.setAttribute('aria-hidden','true');a.append(icon(p.direction<0?'arrow-left':'arrow-right'));return a
    };
    pulls.filter(p=>p.direction<0).forEach(p=>name.append(arrow(p)));
    name.append(element('span','note-pitch',T.note(pc)));
    pulls.filter(p=>p.direction>0).forEach(p=>name.append(arrow(p)));
    b.append(name);
  }
  function selectChord(i,preview=true){selected=i;if(preview)play(T.chord(current(),i).tones);renderMatrix();renderKeyboard()}
  function layerTarget(map,offset,dir){
    if(offset===0)return null;
    const next=offset+dir;
    return next>=1&&next<=14&&!map.layers.includes(next)?next:null;
  }
  function shiftLayer(offset,dir){
    if(offset===0){mutate(m=>{m.tonic=T.mod(m.tonic+dir)});play(T.chord(current(),selected).tones);return}
    const next=layerTarget(current(),offset,dir);if(next===null)return;
    mutate(m=>{m.layers=m.layers.map(x=>x===offset?next:x).sort((a,b)=>a-b);clearVariants(m)});
    play(T.chord(current(),selected).tones);
  }
  function hideBrightness(){
    clearTimeout(brightnessTimer);brightnessTimer=null;$('brightness-overlay').hidden=true;
  }
  function showBrightness(i,dir,changed){
    const m=current(),chord=T.chord(m,i),profile=T.brightnessProfile(m,i),overlay=$('brightness-overlay');
    const anchor=$('chord-matrix').querySelector('[data-brightness-column="'+i+'"][data-brightness-direction="'+dir+'"]');
    overlay.replaceChildren();
    const top=element('div','brightness-heading'),label=element('strong','',chord.label);
    const action=element('span','brightness-action');action.append(icon(dir===1?'arrow-up':'arrow-down'),element('span','',changed?(dir===1?'Brighter':'Darker'):(dir===1?'Bright limit':'Dark limit')));top.append(label,action);
    const spectrum=element('div','brightness-spectrum');
    T.MODES.filter(x=>x.rank).sort((a,b)=>b.rank-a.rank).forEach(mode=>{
      const match=profile.matches.some(x=>x.rank===mode.rank),cell=element('div','brightness-step'+(match?' matched':'')+(match&&!profile.exact?' approximate':''));
      const swatch=element('span','brightness-swatch');swatch.style.setProperty('--mode-colour',mode.colour);
      swatch.append(element('i'));
      cell.append(swatch,element('span','brightness-mode',mode.name.split(' (')[0]));cell.title=mode.name+(match?(profile.exact?' · matching shape':' · nearest shape'):'');spectrum.append(cell);
    });
    const names=profile.matches.map(x=>x.name.split(' (')[0]).join(' · ');
    const match=element('div','brightness-matches',profile.exact?'Matching '+(profile.matches.length===1?'mode':'modes'):'Nearest matches');
    match.append(element('span','brightness-match-sr',': '+names));
    const bright=element('div','brightness-axis'),dark=element('div','brightness-axis');bright.append(icon('arrow-up'),element('span','','Bright'));dark.append(icon('arrow-down'),element('span','','Dark'));overlay.append(top,bright,spectrum,dark,match);overlay.hidden=false;
    const w=overlay.offsetWidth,h=overlay.offsetHeight,rect=anchor?.getBoundingClientRect();
    const grid=$('chord-matrix').getBoundingClientRect();
    // Align the vertical spectrum beside the active column, keeping its arrows visible.
    const x=rect?(rect.right+w+8<=window.innerWidth?rect.right+6:rect.left-w-6):(window.innerWidth-w)/2;
    const y=grid.top+(grid.height-h)/2;
    overlay.style.left=Math.max(8,Math.min(window.innerWidth-w-8,x))+'px';
    overlay.style.top=Math.max(8,Math.min(window.innerHeight-h-8,y))+'px';
    clearTimeout(brightnessTimer);brightnessTimer=setTimeout(hideBrightness,3000);
  }
  function brighten(i,dir){
    const m=current(),next=T.brightnessStep(m,i,dir);selected=i;
    if(next){m.variants[i]=next.variant;save();}
    render();showBrightness(i,dir,!!next);
    if(next)play(T.chord(m,i).tones);
  }
  function toneKind(m,pc){const k=T.kind(m,pc);return k==='outside'?'altered':k}
  function renderMatrix(){
    hideBrightness();const m=current(),matrix=$('chord-matrix');matrix.replaceChildren();
    matrix.style.setProperty('--layers',m.layers.length);
    const offsets=[...m.layers].sort((a,b)=>b-a),chords=Array.from({length:7},(_,i)=>T.chord(m,i));
    const arrowRow=dir=>{
      matrix.append(element('div'));
      for(let i=0;i<7;i++){
        const b=button('arrow vertical'+(i===selected?' selected-arrow':''),dir===1?'↑':'↓',()=>brighten(i,dir),(dir===1?'Brighten ':'Darken ')+chords[i].label);
        b.dataset.brightnessColumn=i;b.dataset.brightnessDirection=dir;
        if(!T.brightnessStep(m,i,dir)){
          b.classList.add('at-limit');
          b.title=(dir===1?'Brightest':'Darkest')+' available shape · show spectrum';
        }
        matrix.append(b);
      }
      matrix.append(element('div'));
    };
    arrowRow(1);
    offsets.forEach(o=>{
      const label=element('div','layer-label'),info=element('div','layer-info');
      info.append(element('span','layer-offset',o===0?'0':'+'+o),element('span','layer-name',({0:'Root',2:'Third',4:'Fifth',6:'Seventh',8:'Ninth',10:'Eleventh',12:'Thirteenth'})[o]||'Layer'));
      if(o!==0){const remove=button('remove-layer','×',()=>mutate(x=>{x.layers=x.layers.filter(n=>n!==o);clearVariants(x)}),'Remove layer +'+o);label.append(remove)}
      const left=button('arrow','‹',()=>shiftLayer(o,-1),o===0?'Transpose map down one semitone':'Shift layer +'+o+' left one scale degree');
      if(o!==0)left.disabled=layerTarget(m,o,-1)===null;
      label.append(info,left);matrix.append(label);
      for(let i=0;i<7;i++){
        const index=m.layers.indexOf(o),midi=chords[i].tones[index],pc=T.mod(midi);
        const pulls=T.tensionPull(m,pc,chords[selected].pcs);
        const b=button('map-note '+toneKind(m,pc)+(i===selected?' selected':''),'',()=>{selected=i;play([midi]);renderMatrix();renderKeyboard()},'Play '+T.note(pc)+(Math.floor(midi/12)-1)+' in '+chords[i].label+pullDescription(pulls));
        addNoteLabel(b,pc,pulls);b.append(element('small','',String(Math.floor(midi/12)-1)));matrix.append(b);
      }
      const right=button('arrow','›',()=>shiftLayer(o,1),o===0?'Transpose map up one semitone':'Shift layer +'+o+' right one scale degree');
      if(o!==0)right.disabled=layerTarget(m,o,1)===null;matrix.append(right);
    });
    arrowRow(-1);
    matrix.append(element('div','layer-info','Chord'));
    chords.forEach((c,i)=>{
      const b=button('chord-btn'+(i===selected?' selected':'')+(m.variants[i]?' modified':''),c.label,()=>selectChord(i),'Select and play '+c.label);
      b.setAttribute('aria-pressed',String(i===selected));matrix.append(b);
    });
    matrix.append(element('div'));
    $('add-layer').disabled=m.layers.length>=7;
    $('reset-chord').disabled=!m.variants[selected];
  }
  function renderKeyboard(){
    const m=current(),chord=T.chord(m,selected),keyboard=$('keyboard'),white=[0,2,4,5,7,9,11],black=[1,3,6,8,10];
    $('selection-title').textContent=chord.label;
    $('selection-notes').textContent=chord.tones.map(T.note).join(' · ');
    keyboard.replaceChildren();
    const makeKey=(pc,isBlack)=>{
      const chordTone=chord.pcs.includes(pc),kind=T.kind(m,pc)==='outside'&&chordTone?'altered':T.kind(m,pc);
      const pulls=T.tensionPull(m,pc,chord.pcs);
      const b=button('piano-key '+kind+(chordTone?' chord-tone':'')+(isBlack?' black':''),'',()=>{
        const midi=chord.tones.find(n=>T.mod(n)===pc)||60+pc;
        play([midi]);flash(b)
      },'Play '+T.note(pc)+(chordTone?', selected chord tone':'')+pullDescription(pulls));
      addNoteLabel(b,pc,pulls);return b;
    };
    white.forEach(pc=>keyboard.append(makeKey(pc,false)));
    black.forEach(pc=>{const b=makeKey(pc,true);const prev=white.filter(n=>n<pc).length;b.style.setProperty('--left',100*prev/7+'%');keyboard.append(b)});
  }
  function renderBridge(){
    const m=current(),others=state.maps.filter(x=>x.id!==m.id),sel=$('compare-map'),container=$('bridge');
    container.replaceChildren();
    if(!others.length){
      fill(sel,[['','No other maps']],'');sel.disabled=true;
      const box=element('div','empty');box.append(element('p','','Create another map to find common notes and chords.'),button('','＋ Map',()=>addMap()));container.append(box);return;
    }
    sel.disabled=false;if(!others.some(a=>a.id===state.compare))state.compare=others[0].id;
    const b=others.find(a=>a.id===state.compare);fill(sel,others.map(x=>[x.id,x.name+' · '+T.note(x.tonic)+' '+T.mode(x.mode).name]),b.id);
    const comp=T.bridges(m,b);
    [m,b].forEach(map=>{
      const label=element('div','bridge-title');label.append(element('strong','',map.name||'Untitled'),element('span','',T.note(map.tonic)+' '+T.mode(map.mode).name));container.append(label);
      const lane=element('div','bridge-lane');
      for(let pc=0;pc<12;pc++){
        const n=button(T.kind(map,pc)+(comp.notes.includes(pc)?' shared':''),T.note(pc),()=>{play([60+pc]);flash(n)},T.note(pc)+(comp.notes.includes(pc)?' · shared':'')+' in '+map.name);lane.append(n);
      }
      container.append(lane);
    });
    const summary=element('div','bridge-summary');summary.append(element('h3','',comp.notes.length+' / 7 shared scale notes'));
    const chips=element('div','chips');comp.notes.forEach(pc=>chips.append(button('',T.note(pc),()=>play([60+pc]))));summary.append(chips);
    summary.append(element('h3','',comp.chords.length+' shared chord'+(comp.chords.length===1?'':'s')));
    if(!comp.chords.length)summary.append(element('p','','No matching chord pitch sets. Try a different mode, or brighten/darken a chord.'));
    else{
      const list=element('div','shared-chords');
      comp.chords.forEach(x=>{const label=x.a.label===x.b.label?x.a.label:x.a.label+' ↔ '+x.b.label;const btn=button('','▶ '+label,()=>play(x.a.tones));btn.append(element('span','',x.a.pcs.map(T.note).join(' · ')));list.append(btn)});summary.append(list);
    }
    container.append(summary);
  }
  fill($('scale'),T.MODES.map(x=>[x.id,x.name]),'dorianb2');
  $('map-select').onchange=e=>goMap(state.maps.find(m=>m.id===e.target.value));
  $('map-name').oninput=e=>{current().name=e.target.value;save();renderPicker();renderBridge()};
  $('tonic').onclick=()=>{previewTonic=current().tonic;renderFifths();$('fifths-dialog').showModal()};
  $('use-tonic').onclick=()=>{mutate(m=>{m.tonic=previewTonic});$('fifths-dialog').close()};
  $('connect-tonic').onclick=connectTonic;
  $('prev-map').onclick=()=>cycleMap(-1);
  $('next-map').onclick=()=>cycleMap(1);
  $('scale').onchange=e=>mutate(m=>{m.mode=e.target.value;m.colours=T.autoColours(m.mode);clearVariants(m)});
  $('colour-one').onchange=e=>mutate(m=>{m.colours[0]=Number(e.target.value)});
  $('colour-two').onchange=e=>mutate(m=>{m.colours[1]=Number(e.target.value)});
  $('auto-core').onclick=()=>mutate(m=>{m.colours=T.autoColours(m.mode)});
  $('random').onclick=()=>mutate(m=>{m.tonic=Math.floor(Math.random()*12);m.mode=T.MODES[Math.floor(Math.random()*T.MODES.length)].id;m.colours=T.autoColours(m.mode);clearVariants(m)});
  $('add-map').onclick=()=>addMap();$('duplicate').onclick=()=>addMap(true);
  $('delete-map').onclick=()=>{if(state.maps.length<2)return;state.maps=state.maps.filter(m=>m.id!==state.active);goMap(state.maps[0])};
  $('play-scale').onclick=()=>play(Array.from({length:8},(_,i)=>T.degreeMidi(current(),i)),{arpeggio:true});
  $('play-chord').onclick=()=>play(T.chord(current(),selected).tones);
  $('reset-chord').onclick=()=>mutate(m=>{m.variants[selected]=null});
  $('add-layer').onclick=()=>mutate(m=>{let n=Math.max(...m.layers)+2;if(n>14||m.layers.includes(n))n=Array.from({length:14},(_,i)=>i+1).find(i=>!m.layers.includes(i));if(m.layers.length<7&&n){m.layers.push(n);m.layers.sort((a,b)=>a-b);clearVariants(m)}});
  $('reset-layers').onclick=()=>mutate(m=>{m.layers=[0,2,4,6];clearVariants(m)});
  $('compare-map').onchange=e=>{state.compare=e.target.value;save();renderBridge()};
  $('settings').onclick=()=>$('settings-dialog').showModal();$('compare').onclick=()=>$('bridge-dialog').showModal();$('help').onclick=()=>$('guide').showModal();
  document.querySelectorAll('.close-dialog').forEach(b=>b.onclick=()=>b.closest('dialog').close());
  window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e});
  window.addEventListener('appinstalled',()=>{installPrompt=null;$('install').hidden=true});
  if(window.matchMedia('(display-mode: standalone)').matches||navigator.standalone)$('install').hidden=true;
  $('install').onclick=async()=>{if(installPrompt){const p=installPrompt;installPrompt=null;try{await p.prompt()}catch{$('install-guide').showModal()}}else $('install-guide').showModal()};
  if('serviceWorker'in navigator){window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(e=>console.warn('Offline setup unavailable',e)))}
  window.addEventListener('resize',hideBrightness);
  window.addEventListener('scroll',hideBrightness,{passive:true});
  render();save();
})();
