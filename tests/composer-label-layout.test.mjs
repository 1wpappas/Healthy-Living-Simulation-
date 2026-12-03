import test from 'node:test';
import assert from 'node:assert/strict';
import {placePhraseLabel} from '../playground/composer-label-layout.mjs';
const anchor={left:200,right:260,top:200,bottom:280};
const options={anchor,width:120,height:40,viewportWidth:500,viewportHeight:400,obstacles:[anchor]};
test('stacks sit six pixels above their speaker',()=>{
  const box=placePhraseLabel(options);
  assert.equal(box.bottom,194);
  assert.equal((box.left+box.right)/2,230);
});
test('slides a stack around another character while staying above its speaker',()=>{
  const blocker={left:270,right:350,top:140,bottom:250};
  const box=placePhraseLabel({...options,obstacles:[anchor,blocker]});
  assert.ok(box);
  assert.ok(box.right<=blocker.left-6);
  assert.equal(box.bottom,194);
});
test('hides labels when no collision-free space or top margin exists',()=>{
  assert.equal(placePhraseLabel({...options,obstacles:[anchor,{left:0,right:500,top:100,bottom:195}]}),null);
  assert.equal(placePhraseLabel({...options,anchor:{...anchor,top:30}}),null);
});
test('keeps wide and narrow compositions inside their edges',()=>{
  for(const viewportWidth of [160,320,1920]) {
    const a={left:viewportWidth-70,right:viewportWidth-10,top:200,bottom:280};
    const box=placePhraseLabel({...options,anchor:a,viewportWidth,obstacles:[a]});
    assert.ok(box);
    assert.ok(box.left>=4&&box.right<=viewportWidth-4);
  }
  assert.equal(placePhraseLabel({...options,viewportWidth:100}),null);
});
test('reserves full three-line height and avoids previously placed labels',()=>{
  const box=placePhraseLabel({...options,height:62});
  assert.equal(box.top,132);
  const next=placePhraseLabel({...options,height:62,obstacles:[anchor,box]});
  assert.equal(next,null);
});
