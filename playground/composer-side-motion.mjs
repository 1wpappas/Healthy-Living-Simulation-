// All characters share one floor and one depth. Encounters can become a
// conversation or a simple pass-through; open ends let traffic leave the frame.
// Small substeps prevent fast characters from passing through one another.
const TALK_SECONDS=2, RECOIL_SECONDS=.28, TALK_GAP=.28;
export function stepSideMotion(bodies,dt,random=Math.random) {
  const steps=Math.max(1,Math.ceil(dt*120)),step=dt/steps;
  let contacts=0;
  const release=meeting=>{
    for(const body of [meeting.a,meeting.b]) {
      body.encounter=null;body.facing=Math.sign(body.velocity)||1;

    }
  };
  for(let n=0;n<steps;n++) {
    const meetings=new Set(bodies.map(body=>body.encounter).filter(Boolean));
    for(const meeting of meetings) {
      if(!bodies.includes(meeting.a)||!bodies.includes(meeting.b)){release(meeting);continue;}
      meeting.remaining-=step;
      if(meeting.phase==='recoil') {
        const t=Math.min(1,Math.max(0,1-meeting.remaining/RECOIL_SECONDS));
        const eased=1-Math.pow(1-t,3);
        meeting.a.x=meeting.ax-meeting.direction*TALK_GAP*.5*eased;
        meeting.b.x=meeting.bx+meeting.direction*TALK_GAP*.5*eased;
        if(meeting.remaining<=0){meeting.phase='talk';meeting.remaining=TALK_SECONDS;}
      } else if(meeting.remaining<=0) {
        // A completed conversation grants this pair passage until they have
        // crossed. Their shared floor and original directions never change.
        (meeting.a.passing??=new Map()).set(meeting.b,meeting.direction);
        (meeting.b.passing??=new Map()).set(meeting.a,-meeting.direction);
        release(meeting);
      }
    }
    for(const body of bodies) {
      for(const [other,direction] of body.passing??[]) {
        if(!bodies.includes(other)||direction*(other.x-body.x)<-(body.radius+other.radius+.1))body.passing.delete(other);
      }
      body.motionVelocity=body.encounter?0:body.velocity;
      if(!body.encounter)body.facing=Math.sign(body.velocity)||1;
      body.x+=body.motionVelocity*step;
    }
    // Resolve dense groups more than once so a three-way bump separates cleanly.
    for(let pass=0;pass<3;pass++)for(let i=0;i<bodies.length;i++)for(let j=i+1;j<bodies.length;j++) {
      const a=bodies[i],b=bodies[j];
      if((a.encounter&&a.encounter===b.encounter)||a.passing?.has(b)||b.passing?.has(a))continue;
      const direction=b.x>=a.x?1:-1,overlap=a.radius+b.radius-Math.abs(b.x-a.x);
      if(overlap<=0)continue;
      // Arrivals wait outside an existing conversation instead of shoving it.
      if(a.encounter||b.encounter) {
        if(!a.encounter){a.x-=direction*overlap;a.motionVelocity=0;}
        if(!b.encounter){b.x+=direction*overlap;b.motionVelocity=0;}
        continue;
      }
      if((a.velocity-b.velocity)*direction>0&&random()>=.55) {
        (a.passing??=new Map()).set(b,direction);
        (b.passing??=new Map()).set(a,-direction);
        continue;
      }
      a.x-=direction*overlap/2;b.x+=direction*overlap/2;
      if((a.velocity-b.velocity)*direction>0) {
        const meeting={a,b,phase:'recoil',remaining:RECOIL_SECONDS,direction,ax:a.x,bx:b.x};
        a.encounter=b.encounter=meeting;
        a.motionVelocity=b.motionVelocity=0;a.facing=direction;b.facing=-direction;
        contacts++;
      }
    }
  }
  return contacts;
}

// Remove only after the whole silhouette has crossed the visible edge.
export function outsideSideViewport(body,{left,right},margin=.6) {
  return (body.velocity<0 && body.x+body.radius<left-margin)
    || (body.velocity>0 && body.x-body.radius>right+margin);
}
