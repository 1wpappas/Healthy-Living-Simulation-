// All coordinates are CSS pixels in the composition frame.
export function placePhraseLabel({anchor,width,height,viewportWidth,viewportHeight,obstacles,gap=6}) {
  const edge=4,top=anchor.top-gap-height;
  if(width<=0||height<=0||top<edge||top+height>viewportHeight-edge||anchor.right<=0||anchor.left>=viewportWidth)return null;
  // Keep the label above its speaker, with at least a small horizontal overlap.
  const overlap=Math.min(12,(anchor.right-anchor.left)/2);
  const minLeft=Math.max(edge,anchor.left+overlap-width);
  const maxLeft=Math.min(viewportWidth-edge-width,anchor.right-overlap);
  if(minLeft>maxLeft)return null;
  const preferred=(anchor.left+anchor.right-width)/2;
  const clamp=x=>Math.max(minLeft,Math.min(maxLeft,x));
  const candidates=[preferred,minLeft,maxLeft,...obstacles.flatMap(box=>[box.left-gap-width,box.right+gap])]
    .map(clamp).sort((a,b)=>Math.abs(a-preferred)-Math.abs(b-preferred));
  for(const left of new Set(candidates)) {
    const box={left,top,right:left+width,bottom:top+height};
    const collision=obstacles.some(other=>box.left<other.right+gap&&box.right>other.left-gap&&box.top<other.bottom+gap&&box.bottom>other.top-gap);
    if(!collision)return box;
  }
  // Crowded or clipped compositions omit a phrase instead of covering a character.
  return null;
}
