import { stepSideMotion, outsideSideViewport } from './composer-side-motion.mjs';
import { placePhraseLabel } from './composer-label-layout.mjs';

// Host the Playground itself: its canvas, renderer, assembled characters,
// simulation, trail settings and phrase layer all remain the source of truth.
export async function createWorld({getState,onChange,onSelectionChange=()=>{}}) {
  const iframe=document.createElement('iframe');iframe.id='sourceWorld';iframe.title='Playground source';iframe.tabIndex=-1;iframe.setAttribute('aria-hidden','true');
  const ready=new Promise((resolve,reject)=>{
    const timeout=setTimeout(()=>reject(new Error('Playground source timed out')),30000);
    iframe.onload=()=>{clearTimeout(timeout);const api=iframe.contentWindow.__composerSource;api?resolve(api):reject(new Error('Playground source did not initialize'));};
    iframe.onerror=()=>{clearTimeout(timeout);reject(new Error('Playground source could not load'));};
  });
  iframe.src='./index.html?composerSource=1&preset=sketch&world=flat-grid';document.body.append(iframe);
  const source=await ready,{THREE,scene,camera,canvas,labels}=source;
  const frame=document.getElementById('frame');
  document.getElementById('cv').replaceWith(canvas);canvas.id='cv';canvas.tabIndex=0;canvas.setAttribute('aria-label','Composition using the Playground renderer');
  labels.id='composerLabels';frame.append(labels);
  const V3=THREE.Vector3,zero=new V3(),ray=new THREE.Raycaster(),plane=new THREE.Plane(new V3(0,1,0),0),sidePlane=new THREE.Plane(new V3(0,0,1),0);
  const keys=['green','orange','mint','blue','red'];
  let fixed=[],heroActors={},raf=0,previous=0,time=0,dragGuy,selectedGuy=null,viewportKey='',loadedId=null,sidePopulation=0,sideSpawnDelay=0,lastArrivalKey=null,sideDrawOrder=0,drawnSideOrder=null;
  function attach(key) {
    const g=source.createCharacter(key);g.pos.set(0,0,0);
    g.conePose(1/60,0,0,zero,g.phase,zero);
    g.shadow.position.set(0,.006,0);
    const group=new THREE.Group();group.add(g.body,g.head,g.shadow);scene.add(group);
    return {g,group};
  }
  function dispose(actor) {
    source.removeCharacterPhrases(actor.g);
    actor.group.removeFromParent();
    actor.g.eyes.forEach(eye=>eye.geometry.dispose());actor.g.oldMats.forEach(m=>m.dispose());actor.g.shadow.material.dispose();
  }
  function projectedBox(object) {
    const box=new THREE.Box3().setFromObject(object),points=[];
    for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z])points.push(screen(new V3(x,y,z)));
    return {left:Math.min(...points.map(p=>p.x)),right:Math.max(...points.map(p=>p.x)),top:Math.min(...points.map(p=>p.y)),bottom:Math.max(...points.map(p=>p.y))};
  }
  function screen(p) {const v=p.clone().project(camera),[x,y]=source.project(v.x,v.y);return {x:(x+1)*50,y:(1-y)*50};}
  function point(x,y) {const [nx,ny]=source.unproject(x/50-1,1-y/50);ray.setFromCamera(new THREE.Vector2(nx,ny),camera);return ray.ray.intersectPlane(plane,new V3());}
  function layoutHero() {
    const s=getState();
    for(const [key,actor] of Object.entries(heroActors)) {
      const a=s.actors[key];actor.group.position.set(0,0,0);actor.group.scale.setScalar(1);actor.group.updateMatrixWorld(true);
      const headBox=projectedBox(actor.g.head);
      const scale=a.size/Math.max(.01,headBox.right-headBox.left);
      // Scale the complete assembled character once. Never stretch or separate parts.
      actor.group.scale.setScalar(scale);actor.group.updateMatrixWorld(true);
      const headCenter=new THREE.Box3().setFromObject(actor.g.head).getCenter(new V3());
      // Solve a ground-plane translation so the intact head lands on the art-directed point.
      const target=point(a.horizontal,a.vertical),headGround=point(screen(headCenter).x,screen(headCenter).y);
      if(target&&headGround)actor.group.position.copy(target).sub(headGround);
      actor.group.updateMatrixWorld(true);
    }
  }
  function allowed(x,z,r) {
    const s=getState();if(s.mode!=='iso')return true;
    const base=screen(new V3(x,0,z)),top=screen(new V3(x,r*2.5,z));
    const padding=100*r/(camera.right-camera.left)*camera.zoom+1.5,a=s.space;
    // This predicate plugs into the original spawn and route planner. The full
    // head/body envelope clears the screen-aligned area, including its margins.
    return base.x+padding<a.x-a.w/2||base.x-padding>a.x+a.w/2||base.y+padding<a.y-a.h/2||top.y-padding>a.y+a.h/2;
  }
  function resize() {
    const s=getState(),w=Math.max(1,frame.clientWidth),h=Math.max(1,frame.clientHeight);
    const c=s.mode==='hero'?{el:Math.atan(1/Math.SQRT2),az:Math.PI/4,zoom:1,tx:0,tz:0}:s.camera;
    source.resize(w,h,s.motion==='side-scroll'?{...c,el:0,az:0,tz:0}:c);
    const next=JSON.stringify([w/h,c,s.space]);
    if(s.mode==='iso'&&viewportKey&&viewportKey!==next)source.constrain();
    viewportKey=next;render();
  }
  function captureState() {
    const s=getState();if(s.mode!=='stage'||s.id!==loadedId)return;
    if(s.motion==='side-scroll')s.population=sidePopulation;
    s.cast=fixed.map(a=>({key:a.g.ch.key,x:a.g.pos.x,z:a.g.pos.z,...(a.side?{velocity:a.side.velocity}:{})}));
  }
  function snapshot(){captureState();onChange();}
  function clearTrails(){source.clearTrails();if(getState().mode==='iso')source.constrain();}
  function clear(){sidePopulation=0;selectedGuy=null;dragGuy=null;fixed.forEach(dispose);fixed=[];snapshot();onSelectionChange();}
  function deleteSelected() {
    if(getState().mode!=='stage'||!selectedGuy)return false;
    const actor=selectedGuy;selectedGuy=null;dragGuy=null;
    if(actor.side)sidePopulation=Math.max(0,sidePopulation-1);
    fixed=fixed.filter(item=>item!==actor);dispose(actor);
    snapshot();render();return true;
  }
  function selectedBounds(){return selectedGuy?projectedBox(selectedGuy.group):null;}
  function add(key,x,z,velocity) {
    const actor=attach(key),side=getState().motion==='side-scroll';
    actor.g.pos.set(x,0,side?0:z);
    if(side) {
      actor.side={x,velocity:velocity??(fixed.length%2?-.85:.9),radius:actor.g.u*.58};
      // Draw each complete original model as one side-scroller silhouette.
      // This is paint order only: every character stays at y=0, z=0.
      const order=++sideDrawOrder;
      actor.group.traverse(object=>{
        if(object.isGroup)object.renderOrder=order;
        if(!object.isMesh)return;
        for(const material of Array.isArray(object.material)?object.material:[object.material]) {
          material.transparent=true;material.needsUpdate=true;
        }
        object.onBeforeRender=renderer=>{
          if(drawnSideOrder!==order){renderer.state.buffers.depth.setMask(true);renderer.clear(false,true,true);drawnSideOrder=order;}
        };
      });
    }
    fixed.push(actor);return actor;
  }
  function seed(){for(let i=0;i<4&&fixed.length<24;i++)add(keys[fixed.length%5],(i-1.5)*2,(i%2-.5)*3);sidePopulation=fixed.length;snapshot();}
  function sideBounds() {
    const edges=[-1,1].map(x=>{
      const [nx,ny]=source.unproject(x,0);ray.setFromCamera(new THREE.Vector2(nx,ny),camera);
      return ray.ray.intersectPlane(sidePlane,new V3())?.x;
    });
    if(edges.every(Number.isFinite))return {left:Math.min(...edges),right:Math.max(...edges)};
    return {left:-6,right:6};
  }
  function arriveSide() {
    for(let attempt=0;attempt<6;attempt++) {
      const direction=Math.random()<.5?1:-1,bounds=sideBounds();
      const x=direction>0?bounds.left-1.2:bounds.right+1.2;
      if(fixed.some(a=>Math.abs(a.side.x-x)<1.6))continue;
      const pool=keys.filter(key=>key!==lastArrivalKey),key=pool[Math.floor(Math.random()*pool.length)];
      const actor=add(key,x,0,direction*(.65+Math.random()*.45));
      lastArrivalKey=key;pose(actor,1/60);return true;
    }
    return false;
  }
  function pose(actor,dt) {const g=actor.g;g.conePose(dt,time,0,zero,time+g.phase,zero);g.shadow.position.set(g.pos.x,.006,g.pos.z);}
  function advanceSide(dt) {
    if(dragGuy){fixed.forEach(actor=>pose(actor,dt));return;}
    const speed=getState().walkSpeed??1,before=fixed.map(actor=>(actor.side.motionVelocity??actor.side.velocity)*speed);
    stepSideMotion(fixed.map(actor=>actor.side),dt*speed);
    fixed.forEach((actor,i)=>{
      const g=actor.g,velocity=(actor.side.motionVelocity??actor.side.velocity)*speed;
      g.pos.set(actor.side.x,0,0);g.vel.set(velocity,0,0);
      g.move.set(actor.side.facing??(Math.sign(actor.side.velocity)||1),0,.45).normalize();g.walk+=Math.abs(velocity)*dt;
      const acceleration=new V3(THREE.MathUtils.clamp((velocity-before[i])/Math.max(.001,dt),-2,2),0,0);
      // Hold their gaze on each other; keep the original gentle idle/nod pose.
      if(actor.side.encounter)g.look={y:0,yT:0,p:Math.sin(time*3+g.phase)*.035,pT:0,t:10};
      g.conePose(dt,time,Math.abs(velocity),acceleration,time+g.phase,g.vel.clone().multiplyScalar(dt));
      g.shadow.position.set(g.pos.x,.006,g.pos.z);
    });
    const exited=fixed.filter(a=>outsideSideViewport(a.side,sideBounds()));
    for(const actor of exited) {
      if(selectedGuy===actor){selectedGuy=null;onSelectionChange();}
      fixed.splice(fixed.indexOf(actor),1);lastArrivalKey=actor.g.ch.key;dispose(actor);
    }
    sideSpawnDelay-=dt*speed;
    if(fixed.length<sidePopulation&&sideSpawnDelay<=0) {
      sideSpawnDelay=arriveSide()?1.2+Math.random()*1.6:.25;
    }
  }
  function restartSide() {
    if(getState().motion!=='side-scroll')return;
    fixed.forEach(dispose);fixed=[];selectedGuy=null;dragGuy=null;
    ['green','orange','mint','blue','red','orange'].forEach((key,i)=>add(key,-4.5+i*1.8,0,[.9,.75,-.95,.85,-.8,-.9][i]));
    sidePopulation=fixed.length;sideSpawnDelay=0;
    fixed.forEach(actor=>pose(actor,1/60));snapshot();render();
  }
  function characterScreenBox(character,width,height) {
    const bounds={left:Infinity,right:-Infinity,top:Infinity,bottom:-Infinity};
    for(const root of [character.body,character.head])root.traverseVisible(mesh=>{
      if(!mesh.isMesh||!mesh.geometry)return;
      const geometry=mesh.geometry;
      if(!geometry.boundingBox)geometry.computeBoundingBox();
      const box=geometry.boundingBox;
      // Project each mesh's local bounds directly. A world-axis bounding box
      // would add a large false margin around rotated heads.
      for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){
        const p=screen(new V3(x,y,z).applyMatrix4(mesh.matrixWorld));
        bounds.left=Math.min(bounds.left,p.x*width/100);bounds.right=Math.max(bounds.right,p.x*width/100);
        bounds.top=Math.min(bounds.top,p.y*height/100);bounds.bottom=Math.max(bounds.bottom,p.y*height/100);
      }
    });
    return bounds;
  }
  function layoutPhraseLabels() {
    const s=getState(),phrases=source.phrases();
    if(!phrases.length||s.mode==='hero')return;
    const width=frame.clientWidth,height=frame.clientHeight;
    const characters=s.mode==='stage'?fixed.map(actor=>actor.g):source.agents().filter(g=>g.body.visible);
    const boxes=new Map(characters.map(g=>[g,characterScreenBox(g,width,height)]));
    const obstacles=[...boxes.values()];
    if(s.mode==='iso')obstacles.push({left:(s.space.x-s.space.w/2)*width/100,right:(s.space.x+s.space.w/2)*width/100,
      top:(s.space.y-s.space.h/2)*height/100,bottom:(s.space.y+s.space.h/2)*height/100});
    const groups=[];
    for(const phrase of phrases) {
      if(phrase.trace){if(!groups.includes(phrase.trace.lines))groups.push(phrase.trace.lines);}
      else groups.push([phrase]);
    }
    for(const group of groups) {
      const anchor=boxes.get(group[0].agent),rowGap=4;
      const sizes=group.map(phrase=>{
        const el=phrase.els[0];
        if(!phrase.measure)return {width:el.offsetWidth,height:el.offsetHeight};
        const css=getComputedStyle(el);
        return {width:phrase.measure.offsetWidth+parseFloat(css.paddingLeft)+parseFloat(css.paddingRight),
          height:phrase.measure.offsetHeight+parseFloat(css.paddingTop)+parseFloat(css.paddingBottom)};
      });
      // Reserve the completed stack, so typing never pushes it into a character.
      const box=anchor&&placePhraseLabel({anchor,width:Math.max(...sizes.map(size=>size.width)),
        height:sizes.reduce((sum,size)=>sum+size.height,0)+rowGap*(group.length-1),viewportWidth:width,viewportHeight:height,obstacles});
      const active=group.map((phrase,index)=>({phrase,size:sizes[index]})).filter(({phrase})=>!phrase.trace||phrase.typedCount>0);
      // Keep the newest row nearest the speaker. Earlier rows step upward only
      // when another line starts typing; the reserved envelope remains unchanged.
      const activeHeight=active.reduce((sum,{size})=>sum+size.height,0)+rowGap*Math.max(0,active.length-1);
      let y=box?box.bottom-activeHeight:0;
      group.forEach((phrase,index)=>{
        const el=phrase.els[0];
        el.style.visibility=box&&(!phrase.trace||phrase.typedCount>0)?'visible':'hidden';
        if(!box||(phrase.trace&&phrase.typedCount===0))return;
        // Native isometric phrases retain their animation; fixed traces only type.
        const scale=phrase.trace?'':el.style.transform.match(/scale\([^)]+\)/)?.[0]||'';
        el.style.transform=`translate(${box.left}px, ${y}px) ${scale}`;
        y+=sizes[index].height+rowGap;
      });
      if(box)obstacles.push(box);
    }
  }

  function render() {source.setGridVisible(getState().gridFloor,getState().motion!=='side-scroll');if(getState().mode==='hero')layoutHero();drawnSideOrder=null;source.render(frame);layoutPhraseLabels();onSelectionChange();}
  function tick(now) {
    raf=requestAnimationFrame(tick);const dt=Math.min(.05,(now-previous)/1000||1/60);previous=now;
    const s=getState();
    if(!s.paused){time+=dt;if(s.mode==='iso')source.advance(dt);else if(s.motion==='side-scroll')advanceSide(dt);else if(s.mode==='stage')fixed.forEach(a=>pose(a,dt));}
    if(s.mode==='stage')source.advanceStagePhrases(s.paused?0:dt,fixed.map(a=>a.g),s.thinkingPhrases,s.phraseLines);
    render();
  }
  // Character look (Cel / Rich gradient): a material swap on the same Playground characters.
  function setCast(cast){source.setCast(cast);for(const a of [...fixed,...Object.values(heroActors)]){a.g.ch=source.characterFor(a.g.ch.key);a.g.dressCone();}render();}
  function setFloor(floor){source.setFloor(floor);render();}
  function setTheme(theme){source.setTheme(theme);for(const a of [...fixed,...Object.values(heroActors)]){a.g.ch=source.characterFor(a.g.ch.key);a.g.dressCone();}render();}
  function stop(){cancelAnimationFrame(raf);}
  function load() {
    stop();selectedGuy=null;dragGuy=null;fixed.forEach(dispose);fixed=[];Object.values(heroActors).forEach(dispose);heroActors={};
    const s=getState();loadedId=s.id;source.setCast(s.cast||'cone');source.setTheme(s.look||'cel');source.setFloor(s.floor||'glass');source.setMode(s.mode,allowed,s.motion==='side-scroll');viewportKey='';resize();
    if(s.mode==='hero')for(const key of ['blue','green','orange'])heroActors[key]=attach(key);
    else if(s.mode==='iso') {
      source.resetSimulation();source.constrain();
      // Same warm-up as the Playground, with the headline constraint already active.
      for(let n=0;n<240;n++)source.advance(1/60);
    } else {
      if(s.cast)for(const item of s.cast)add(item.key,item.x,item.z,item.velocity);else seed();
      sidePopulation=Math.min(24,Math.max(fixed.length,s.population??fixed.length));sideSpawnDelay=0;
      fixed.forEach(a=>pose(a,1/60));
    }
    resize();previous=performance.now();raf=requestAnimationFrame(tick);
  }
  function actorBounds(key) {const a=heroActors[key];return a?projectedBox(a.group):null;}
  function pointerRay(e){const r=canvas.getBoundingClientRect(),[x,y]=source.unproject((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2);ray.setFromCamera(new THREE.Vector2(x,y),camera);}
  function pickHero(e){pointerRay(e);let best=null,distance=Infinity;for(const [key,a]of Object.entries(heroActors)){const hit=ray.intersectObjects([a.g.body,a.g.head],true)[0];if(hit&&hit.distance<distance){best=key;distance=hit.distance;}}return best;}
  canvas.onpointerdown=e=>{
    if(getState().mode!=='stage'||e.button!==0||!e.isPrimary||document.body.classList.contains('preview'))return;
    canvas.focus({preventScroll:true});dragGuy=null;
    pointerRay(e);const hit=ray.intersectObjects(fixed.flatMap(a=>[a.g.body,a.g.head]),true)[0];
    if(hit)selectedGuy=dragGuy=fixed.find(a=>{let p=hit.object;while(p){if(p===a.group)return true;p=p.parent;}return false;});
    else {selectedGuy=null;const p=ray.ray.intersectPlane(getState().motion==='side-scroll'?sidePlane:plane,new V3());if(p&&fixed.length<24){selectedGuy=add(keys[fixed.length%5],p.x,p.z);sidePopulation++;pose(selectedGuy,1/60);snapshot();}}
    onSelectionChange();
    if(dragGuy)canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove=e=>{if(!dragGuy)return;pointerRay(e);const p=ray.ray.intersectPlane(getState().motion==='side-scroll'?sidePlane:plane,new V3());if(p){if(dragGuy.side){const bounds=sideBounds();p.x=Math.max(bounds.left,Math.min(bounds.right,p.x));p.z=0;p.y=0;dragGuy.side.x=p.x;}dragGuy.g.pos.copy(p);pose(dragGuy,1/60);snapshot();}};
  canvas.onpointerup=e=>{if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);dragGuy=null;};canvas.onlostpointercapture=()=>{dragGuy=null;};
  canvas.onkeydown=e=>{
    if(document.body.classList.contains('preview')||getState().mode!=='stage')return;
    if(e.key==='Delete'||e.key==='Backspace'){if(deleteSelected())e.preventDefault();}
    if(e.key==='Escape'){selectedGuy=null;onSelectionChange();}
  };
  // Read-only facts for the visible diagnostics: this is the live source renderer.
  return {load,stop,setTheme,setCast,setFloor,resize,render,captureState,restartSide,clear,seed,clearTrails,pickHero,actorBounds,deleteSelected,selectedBounds,sourceSettings:source.settings};
}
