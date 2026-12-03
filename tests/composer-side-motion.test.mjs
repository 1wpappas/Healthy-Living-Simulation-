import test from 'node:test';
import assert from 'node:assert/strict';
import {stepSideMotion as stepMotion,outsideSideViewport} from '../playground/composer-side-motion.mjs';
const stepSideMotion=(bodies,dt,random=()=>0)=>stepMotion(bodies,dt,random);
test('approaching characters stop face-to-face, then continue in their original directions',()=>{
  const bodies=[{x:-1,velocity:1,radius:.4},{x:1,velocity:-1,radius:.4}];
  let meetings=0;
  for(let i=0;i<120;i++)meetings+=stepSideMotion(bodies,1/120);
  assert.equal(meetings,1);
  assert.equal(bodies[0].motionVelocity,0);
  assert.equal(bodies[1].motionVelocity,0);
  assert.equal(bodies[0].facing,1);
  assert.equal(bodies[1].facing,-1);
  const stopped=bodies.map(b=>b.x);
  stepSideMotion(bodies,1);
  assert.deepEqual(bodies.map(b=>b.x),stopped);
  for(let i=0;i<240;i++)meetings+=stepSideMotion(bodies,1/120);
  assert.equal(meetings,1);
  assert.equal(bodies[0].velocity,1);
  assert.equal(bodies[1].velocity,-1);
  assert.ok(bodies[0].x>bodies[1].x);
  assert.ok(bodies.every(b=>!b.encounter));
});
test('pause freezes conversation and deleting a participant releases the other',()=>{
  const bodies=[{x:-.39,velocity:1,radius:.4},{x:.39,velocity:-1,radius:.4}];
  stepSideMotion(bodies,.01);
  const remaining=bodies[0].encounter.remaining;
  stepSideMotion(bodies,0);
  assert.equal(bodies[0].encounter.remaining,remaining);
  const x=bodies[0].x;
  stepSideMotion([bodies[0]],.5);
  assert.equal(bodies[0].encounter,null);
  assert.ok(bodies[0].x>x);
});
test('following traffic waits without pushing the conversation',()=>{
  const bodies=[{x:-.39,velocity:1,radius:.4},{x:.39,velocity:-1,radius:.4}];
  stepSideMotion(bodies,.4);
  const stopped=bodies.map(b=>b.x);
  bodies.push({x:-1.3,velocity:1,radius:.4});
  stepSideMotion(bodies,.5);
  assert.deepEqual(bodies.slice(0,2).map(b=>b.x),stopped);
  assert.ok(bodies[2].x<=bodies[0].x-.8+1e-8);
});
test('characters walk offscreen without bouncing at an invisible wall',()=>{
  const body={x:4.5,velocity:2,radius:.4};
  stepSideMotion([body],1);
  assert.equal(body.velocity,2);
  assert.ok(body.x>6);
  assert.equal(outsideSideViewport(body,{left:-5,right:5}),true);
  assert.equal(outsideSideViewport({...body,x:5.2},{left:-5,right:5}),false);
});
test('selected encounters pass through on the same floor without stopping',()=>{
  const bodies=[{x:-1,velocity:1,radius:.4},{x:1,velocity:-1,radius:.4}];
  const bumps=stepSideMotion(bodies,2,()=>1);
  assert.equal(bumps,0);
  assert.ok(bodies[0].x>bodies[1].x);
  assert.equal(bodies[0].velocity,1);
  assert.equal(bodies[1].velocity,-1);
});
test('mixed traffic chats and passes on one floor without deadlocking',()=>{
  const bodies=Array.from({length:6},(_,i)=>({x:-4.5+i*1.8,velocity:[.9,.75,-.95,.85,-.8,-.9][i],radius:.38}));
  let bumps=0;
  for(let i=0;i<3600;i++) {
    bumps+=stepSideMotion(bodies,1/60);
    for(let j=0;j<bodies.length;j++)for(let k=j+1;k<bodies.length;k++)if(!bodies[j].passing?.has(bodies[k])&&!bodies[k].passing?.has(bodies[j]))assert.ok(Math.abs(bodies[j].x-bodies[k].x)>=.76-1e-4);
    assert.ok(bodies.every(b=>Number.isFinite(b.x)));
  }
  assert.ok(bumps>0);
  assert.ok(bodies.some(b=>b.x<-5)&&bodies.some(b=>b.x>5));
});

test('contact recoils horizontally into a wider, stationary conversation gap',()=>{
  const bodies=[{x:-.41,velocity:1,radius:.4},{x:.41,velocity:-1,radius:.4}];
  stepSideMotion(bodies,.02);
  const contactDistance=bodies[1].x-bodies[0].x;
  assert.ok(Math.abs(contactDistance-.8)<.03);
  stepSideMotion(bodies,.12);
  const during=bodies[1].x-bodies[0].x;
  assert.ok(during>contactDistance&&during<1.08);
  stepSideMotion(bodies,.2);
  assert.ok(Math.abs(bodies[1].x-bodies[0].x-1.08)<1e-8);
  const positions=bodies.map(b=>b.x);
  stepSideMotion(bodies,1);
  assert.deepEqual(bodies.map(b=>b.x),positions);
});
