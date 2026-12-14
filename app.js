(function(){
  'use strict';
  const T=window.MudTheory,$=id=>document.getElementById(id);
  const KEY='musical-mud-map-v1';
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
  let state=load(),selected=-1,context=null,installPrompt=null;
  const current=()=>state.maps.find(m=>m.id===state.active)||state.maps[0];
  function save(){try{localStorage.setItem(KEY,JSON.stringify(state));$('save-status').textContent='Saved on this device'}catch{$('save-status').textContent='Storage unavailable; changes are temporary'}}
  function element(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n}
  function button(cls,text,fn){const n=element('button',cls,text);n.type='button';n.addEventListener('click',fn);return n}
  function option(select,val,text){const n=element('option','',text);n.value=String(val);select.append(n);return n}
  function fill(select,items,value){select.replaceChildren();items.forEach(([v,t])=>option(select,v,t));select.value=String(value)}
  function mutate(fn){fn(current());selected=-1;save();render()}
  async function play(midis,{arpeggio=false}={}){
    try{
      const Audio=window.AudioContext||window.webkitAudioContext;
      if(!Audio)return;
      context=context||new Audio();
      if(context.state==='suspended')await context.resume();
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
  function flash(node){node.classList.add('sounding');window.setTimeout(()=>node.classList.remove('sounding'),320)}
  function goMap(m){state.active=m.id;if(state.compare===m.id)state.compare=state.maps.find(a=>a.id!==m.id)?.id;selected=-1;save();render()}
  function addMap(copy=false){
    if(state.maps.length>=24)return;
    const m=current(),s=copy?T.validateMap({...m,id:id(),name:m.name.slice(0,25)+' copy',colours:[...m.colours],layers:[...m.layers]}):createMap('Map '+String.fromCharCode(65+state.maps.length),m.tonic,m.mode==='dorian'?'dorianb2':'dorian');
    state.maps.push(s);state.compare=m.id;goMap(s);
  }
  function renderTabs(){
    const a=current(),tabs=$('map-tabs');tabs.replaceChildren();
    state.maps.forEach(m=>{
      const b=button('tab'+(a.id===m.id?' active':''),m.name||'Untitled',()=>goMap(m));b.setAttribute('aria-pressed',String(a.id===m.id));b.append(element('small','',T.note(m.tonic)+' · '+T.mode(m.mode).name));tabs.append(b);
    });
    $('delete-map').disabled=state.maps.length===1;
    $('add-map').disabled=$('duplicate').disabled=state.maps.length>=24;
  }
  function render(){
    const m=current(),notes=T.pitches(m);
    renderTabs();
    $('map-name').value=m.name;
    $('tonic').value=m.tonic;$('scale').value=m.mode;
    $('scale-formula').textContent=T.note(m.tonic)+' · '+T.mode(m.mode).name+'  /  '+T.formula(m.mode);
    const lane=$('pitch-lane');lane.replaceChildren();
    for(let i=0;i<12;i++){
      const pc=T.mod(m.tonic+i),di=notes.indexOf(pc),k=T.kind(m,pc);
      const b=button('pitch '+k,T.note(pc),()=>{play([60+m.tonic+i]);flash(b)});
      b.setAttribute('aria-label',T.note(pc)+', '+k+', play note');
      b.append(element('small','',di<0?'—':di===0?'1 · home':String(di+1)));
      lane.append(b);
    }
    const choices=notes.slice(1).map((pc,i)=>[i+1,T.note(pc)]);
    fill($('colour-one'),choices.filter(([v])=>v!==m.colours[1]),m.colours[0]);
    fill($('colour-two'),choices.filter(([v])=>v!==m.colours[0]),m.colours[1]);
    renderMatrix();renderBridge();renderModes();
  }
  function renderMatrix(){
    const m=current(),matrix=element('div','matrix');
    const wrap=$('chord-matrix');wrap.replaceChildren(matrix);
    const offsets=[...m.layers].sort((a,b)=>b-a);
    offsets.forEach(offset=>{
      let label=element('div','layer-label');
      if(offset===0){label.classList.add('root-label');label.textContent='0 · Root'}
      else{
        const sel=element('select');sel.setAttribute('aria-label','Offset for layer +'+offset);
        fill(sel,Array.from({length:14},(_,i)=>i+1).filter(n=>n===offset||!m.layers.includes(n)).map(n=>[n,'+'+n]),offset);
        sel.onchange=()=>mutate(a=>{a.layers=a.layers.map(o=>o===offset?Number(sel.value):o).sort((a,b)=>a-b)});
        const del=button('ghost remove-layer','×',()=>mutate(a=>{a.layers=a.layers.filter(o=>o!==offset)}));del.setAttribute('aria-label','Remove layer +'+offset);
        label.append(sel,del);
      }
      matrix.append(label);
      for(let root=0;root<7;root++){
        const midi=T.degreeMidi(m,root+offset),pc=T.mod(midi);
        const b=button('map-note '+T.kind(m,pc)+(selected===root?' selected':''),T.note(pc),()=>{play([midi]);flash(b)});
        b.append(element('small','',String(Math.floor(midi/12)-1)));
        b.setAttribute('aria-label','Play '+T.note(pc)+(Math.floor(midi/12)-1)+', layer '+offset);
        matrix.append(b);
      }
    });
    matrix.append(element('div','layer-label root-label','Play chord'));
    for(let root=0;root<7;root++){
      const c=T.chord(m,root),b=button('chord-btn'+(selected===root?' selected':''),'▶ '+c.label,()=>{selected=root;play(c.tones);renderMatrix()});
      b.title=c.tones.map(n=>T.note(n)+(Math.floor(n/12)-1)).join(' · ');b.setAttribute('aria-label','Play '+c.label+' '+b.title);
      matrix.append(b);
    }
    $('add-layer').disabled=m.layers.length>=7;
  }
  function renderBridge(){
    const m=current(),others=state.maps.filter(x=>x.id!==m.id),sel=$('compare-map'),container=$('bridge');
    container.replaceChildren();
    if(!others.length){
      fill(sel,[['','No other maps']],'');sel.disabled=true;
      const box=element('div','empty');box.append(element('p','','Create a second map to look for a musical connection.'),button('outline','＋ Map',()=>addMap()));container.append(box);return;
    }
    sel.disabled=false;if(!others.some(a=>a.id===state.compare))state.compare=others[0].id;
    const b=others.find(a=>a.id===state.compare);
    fill(sel,others.map(x=>[x.id,x.name+' · '+T.note(x.tonic)+' '+T.mode(x.mode).name]),b.id);
    const comp=T.bridges(m,b);
    [m,b].forEach(map=>{
      const label=element('div','bridge-title');label.append(element('strong','',map.name||'Untitled'),element('span','',T.note(map.tonic)+' '+T.mode(map.mode).name));container.append(label);
      const lane=element('div','bridge-lane');
      for(let pc=0;pc<12;pc++){
        const k=T.kind(map,pc);const n=button('pitch '+k+(comp.notes.includes(pc)?' shared':'')+(k==='outside'?' absent':''),T.note(pc),()=>{play([60+pc]);flash(n)});
        n.title=T.note(pc)+(comp.notes.includes(pc)?' · shared':'');n.setAttribute('aria-label',n.title+' in '+map.name);lane.append(n);
      }
      container.append(lane);
    });
    const summary=element('div','bridge-summary');
    const title=element('h3','',comp.notes.length+' / 7 shared notes');summary.append(title);
    const chips=element('div','chips');
    comp.notes.forEach(pc=>chips.append(button('',T.note(pc),()=>play([60+pc]))));summary.append(chips);
    summary.append(element('h3','',comp.chords.length+' shared chord'+(comp.chords.length===1?'':'s')));
    if(!comp.chords.length)summary.append(element('p','','No identical chord pitch sets with these layers. Try a simpler chord stack or another mode.'));
    else{
      const list=element('div','shared-chords');
      comp.chords.forEach(x=>{const label=x.a.label===x.b.label?x.a.label:x.a.label+' ↔ '+x.b.label;const btn=button('','▶ '+label,()=>play(x.a.tones));btn.append(element('span','',x.a.pcs.map(T.note).join(' · ')));list.append(btn)});
      summary.append(list);
    }
    container.append(summary);
  }
  function renderModes(){
    const m=current(),list=$('mode-list');list.replaceChildren();
    T.MODES.filter(x=>x.rank).forEach(x=>{
      const b=button('mode-row'+(m.mode===x.id?' active':''),'',()=>mutate(a=>{a.mode=x.id;a.colours=T.autoColours(x.id)}));
      b.style.setProperty('--swatch',x.colour);b.append(element('span','mode-swatch'),element('span','',x.name),element('span','',''+x.rank+'/7'));b.setAttribute('aria-pressed',String(m.mode===x.id));list.append(b);
    });
  }
  fill($('tonic'),T.NOTES.map((n,i)=>[i,n]),0);fill($('scale'),T.MODES.map(x=>[x.id,x.name]),'dorianb2');
  $('map-name').oninput=e=>{current().name=e.target.value;save();renderTabs();renderBridge()};
  $('tonic').onchange=e=>mutate(m=>{m.tonic=Number(e.target.value)});
  $('scale').onchange=e=>mutate(m=>{m.mode=e.target.value;m.colours=T.autoColours(m.mode)});
  $('colour-one').onchange=e=>mutate(m=>{m.colours[0]=Number(e.target.value)});
  $('colour-two').onchange=e=>mutate(m=>{m.colours[1]=Number(e.target.value)});
  $('auto-core').onclick=()=>mutate(m=>{m.colours=T.autoColours(m.mode)});
  $('random').onclick=()=>mutate(m=>{m.tonic=Math.floor(Math.random()*12);m.mode=T.MODES[Math.floor(Math.random()*T.MODES.length)].id;m.colours=T.autoColours(m.mode)});
  $('add-map').onclick=()=>addMap();
  $('duplicate').onclick=()=>addMap(true);
  $('delete-map').onclick=()=>{if(state.maps.length<2)return;state.maps=state.maps.filter(m=>m.id!==state.active);goMap(state.maps[0])};
  $('play-scale').onclick=()=>play(Array.from({length:8},(_,i)=>T.degreeMidi(current(),i)),{arpeggio:true});
  $('add-layer').onclick=()=>mutate(m=>{let n=Math.max(...m.layers)+2;if(n>14||m.layers.includes(n))n=Array.from({length:14},(_,i)=>i+1).find(i=>!m.layers.includes(i));if(m.layers.length<7&&n)m.layers.push(n)});
  $('reset-layers').onclick=()=>mutate(m=>{m.layers=[0,2,4,6]});
  $('compare-map').onchange=e=>{state.compare=e.target.value;save();renderBridge()};
  $('help').onclick=()=>$('guide').showModal();
  document.querySelectorAll('.close-dialog').forEach(b=>b.onclick=()=>b.closest('dialog').close());
  window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e});
  window.addEventListener('appinstalled',()=>{installPrompt=null;$('install').hidden=true});
  if(window.matchMedia('(display-mode: standalone)').matches||navigator.standalone)$('install').hidden=true;
  $('install').onclick=async()=>{if(installPrompt){const p=installPrompt;installPrompt=null;try{await p.prompt()}catch{$('install-guide').showModal()}}else $('install-guide').showModal()};
  if('serviceWorker'in navigator){window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(e=>console.warn('Offline setup unavailable',e)))}
  render();save();
})();
