import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { writeFile } from 'node:fs/promises';
import { createProjectileFixture } from './projectile-test-fixture.mjs';
import { createSelfArc, advanceSelfArc } from '../docs/js/rendering/selfProjectile.js';

for (const duration of [500, 1000, 3000, 5400, 10000, 15000]) {
  const arc = createSelfArc(100, 400, duration);
  const lift = ms => advanceSelfArc(arc, ms, duration, 100, 400);
  const height = Math.min(180, duration / 30);
  assert.equal(lift(0), 0);
  assert.equal(lift(duration / 4), height * 0.75);
  assert.equal(lift(duration / 2), height);
  assert.equal(lift(duration * 0.75), height * 0.75);
  assert.equal(lift(duration), 0);
}
assert.equal(createSelfArc(100, 60, 10000).height, 28, 'Headroom near the top edge');
function guidedReturn(fps) {
  let arc = createSelfArc(100, 400, 10000);
  advanceSelfArc(arc, 5000, 10000, 100, 400);
  for (let frame = 1; frame <= 4 * fps; frame++) {
    advanceSelfArc(arc, 5000 + frame * 1000 / fps, 10000, 500, 420);
    if (frame === 2 * fps) arc = JSON.parse(JSON.stringify(arc));
  }
  const x = arc.x;
  assert.ok(x > 100 && x < 500);
  assert.equal(advanceSelfArc(arc, 10000, 10000, 500, 420), 0);
  assert.deepEqual([arc.x, arc.y], [500, 420]);
  return x;
}
assert.ok(Math.abs(guidedReturn(30) - guidedReturn(144)) < 1e-8, 'Guidance survives save/load and frame rate changes');

const output = resolve(process.env.CURVES_OUTPUT || 'outputs/projectile-static-20261124/functional');
const fixture = await createProjectileFixture(output), reports = [];
try {
  for (const count of [10,40,80]) {
    const views=[];
    for (const width of [1536,915]) {
      const {page,context,errors,missing}=await fixture.open({viewport:{width,height:width===915?412:864},isMobile:true,hasTouch:true,deviceScaleFactor:2});
      await page.evaluate(async count=>{
        const V=await import('/js/ui/viewport.js');V.layoutGameShell();
        const {preloadResources,persistentMediaMarkup}=await import('/js/data/loaderList.js');
        await preloadResources(['nature-red.webp','nature-blue.webp','projectile-deadshot.png']
          .map(name=>'./media/assets/projectiles/'+name));
        window.trailRenderer=await import('/js/rendering/projectileTrails.js');
        const host=document.getElementById('projectile-fixture');host.replaceChildren();
        host.style.cssText='position:absolute;inset:0;pointer-events:none';document.getElementById('game-shell').append(host);
        window.actors=Array.from({length:count},(_,i)=>{
          const actor={id:994000+i,type:'sbire'},node=document.createElement('div');node.id=`sbire_${actor.id}`;
          node.style.cssText=`position:absolute;left:${i<count/2?200:1100}px;top:${180+i%(count/2)*7}px;width:20px;height:20px;background:#557`;host.append(node);return actor;
        });
        clock.freezeCombatClock();
        window.makePoses=progress=>{
          renderer.clearProjectileEffects(actors);
          for(let i=0;i<count;i++){
            const magical=!!(i%2),start={x:i<count/2?210:1110,y:190+i%(count/2)*7};
            void renderer.animationProjectile(actors[i],actors[(i+count/2)%count],null,{id:`curve-${i}`,
              attacknature:[magical?'magicalDamage':'physicalDamage'],executionTime:2000,impactPromise:new Promise(()=>{}),
              restoredVisual:{x:660,y:start.y,startTime:clock.clockNow()-progress*2000,dx:i<count/2?1:-1,dy:0,
                waveAmplitude:10,travelDistance:900,...(!magical?{curve:{...start,at:0,height:60}}:{})}});
          }
          trailRenderer.flushProjectileTrails();
        };
        window.readPoses=()=>{
          const size=id=>{const n=document.querySelector(`#curve-${id} > .projectile`),r=n.getBoundingClientRect();return Math.max(r.width,r.height)};
          const tails=[...document.querySelectorAll('.nature-flight')].map(n=>{
            const c=getComputedStyle(n), tail=getComputedStyle(n,'::before');
            const matrix=new DOMMatrix(c.transform);
            return {transform:c.transform,direction:Math.sign(matrix.a),down:Math.sign(matrix.d),opacity:c.opacity,image:persistentMediaMarkup(c.backgroundImage),row:c.backgroundPositionY,
              tailImage:persistentMediaMarkup(tail.backgroundImage),tailRow:tail.backgroundPositionY,tailWidth:tail.width};
          });
          return {canvasCount:document.querySelectorAll('#projectile-trails').length,tails,
            physical:new DOMMatrix(document.getElementById('curve-0').style.transform).toJSON(),
            magical:new DOMMatrix(document.getElementById('curve-1').style.transform).toJSON(),
            physicalSize:size(0),magicalSize:size(1),scale:V.effectViewport().scale,
            positions:actors.map(a=>a.projectiles[0].visual)};
        };
        makePoses(.5);
      },count);
      const initial=await page.evaluate(()=>readPoses());
      assert.equal(initial.canvasCount,0,'No shared canvas is redrawn for projectile tails');
      assert.equal(initial.tails.length,count);
      assert.ok(initial.tails.every(t=>Number(t.opacity)>0));
      assert.equal(new Set(initial.tails.map(t=>t.image)).size,2);
      for (const [i,t] of initial.tails.entries()) {
        assert.ok(t.image.includes(i%2 ? '/nature-blue.webp' : '/nature-red.webp'));
        assert.equal(t.tailImage,t.image);assert.equal(t.tailRow,t.row);assert.equal(t.tailWidth,'98px');
        assert.equal(t.row,'-192px','Saved flight time determines the exact frame');
        assert.equal(t.direction,i<count/2?1:-1);
        assert.equal(t.down,i%2?t.direction:1,'Physical tails bend down on both sides; guided art keeps its rotation');
      }
      assert.ok(Math.abs(initial.physical.m41-660)<.01&&Math.abs(initial.physical.m42-130)<.01,'Physical arc has its peak halfway between locked endpoints');
      assert.ok(Math.abs(initial.magical.m42-197)<.01,'Magical head crosses the logical route at half flight');
      assert.ok(Math.abs(initial.physicalSize-10*initial.scale)<.02);
      assert.ok(Math.abs(initial.magicalSize-32*initial.scale)<.02);
      await page.waitForTimeout(100);
      const paused=await page.evaluate(()=>readPoses());
      assert.deepEqual(paused.tails,initial.tails,'Head, trail and orientation are frozen while paused');
      assert.deepEqual(paused.positions,initial.positions);
      const slopes=await page.evaluate(()=>{
        const samples=[.03,.25,.75].map(p=>{
          makePoses(p);
          return [...document.querySelectorAll('.physical-projectile .nature-flight')].map(node=>{
            const {a,b,c,d}=new DOMMatrix(getComputedStyle(node).transform);
            return {a,b,c,d};
          });
        });
        makePoses(.5);
        return samples;
      });
      for (const poses of slopes) {
        assert.equal(poses.length,count/2);
        for (const {a,b,c,d} of poses) {
          assert.ok(d>0 && Math.abs(d-Math.abs(a))<.00001 && Math.abs(c+Math.sign(a)*b)<.00001,
            'Rising and falling shots mirror the same bend from partial reveal through full extension');
        }
      }
      if(width===1536){
        await page.setViewportSize({width:915,height:412});
        await page.evaluate(async()=>{(await import('/js/ui/viewport.js')).layoutGameShell();trailRenderer.flushProjectileTrails()});
        const resized=await page.evaluate(()=>readPoses());views.push(resized);
        assert.deepEqual(resized.positions,initial.positions,'Resize never changes flight data');
        await page.setViewportSize({width:412,height:915});
        await page.evaluate(async()=>{(await import('/js/ui/viewport.js')).layoutGameShell();trailRenderer.flushProjectileTrails()});
        const rotated=await page.evaluate(()=>readPoses());
        assert.ok(Math.abs(rotated.magicalSize-resized.magicalSize)<.02);
        assert.deepEqual(rotated.positions,initial.positions,'Auto-landscape never changes flight data');
      } else {
        assert.ok(Math.abs(initial.magicalSize-views[0].magicalSize)<.02,'Fresh mobile matches resized desktop');
        assert.ok(Math.abs(initial.physicalSize-views[0].physicalSize)<.02);
      }
      // Only the texture row changes at a fixed heading and full extension.
      const tail=await page.evaluate(()=>{
        makePoses(.25);const firstHead=new DOMMatrix(document.getElementById('curve-1').style.transform).toJSON();
        const firstTail=readPoses().tails[1];
        makePoses(.5);const secondHead=new DOMMatrix(document.getElementById('curve-1').style.transform).toJSON();
        return {firstHead,secondHead,firstTail,secondTail:readPoses().tails[1]};
      });
      assert.ok(Math.abs(tail.firstHead.m41-tail.secondHead.m41)<.01&&Math.abs(tail.firstHead.m42-tail.secondHead.m42)<.01);
      assert.equal(tail.firstTail.transform,tail.secondTail.transform);
      assert.equal(tail.firstTail.image,tail.secondTail.image);
      assert.notEqual(tail.firstTail.row,tail.secondTail.row);
      await page.evaluate(()=>makePoses(.5));
      if(count===40&&width===915)await page.screenshot({path:resolve(output,'mobile-curves.png')});
      if(count===10&&width===1536)await page.screenshot({path:resolve(output,'projectiles.png')});
      const speed=await page.evaluate(async()=>{
        const {colorMeleeTrail}=await import('/js/rendering/attackAppearance.js');
        const {attackDetails}=await import('/js/data/attackList.js');
        const {presentAttackTransport}=await import('/js/rendering/attackTransport.js');
        const {collectEntityResources,persistentMediaMarkup}=await import('/js/data/loaderList.js');
        const shot=attackDetails.find(a=>a.functionName==='deadshot');
        const sources=collectEntityResources({attacks:['deadshot']});
        const attacker=actors[0], target=actors[actors.length/2];
        const launch=(id,attack,mode,reverse=false)=>{
          const a=reverse?target:attacker,b=reverse?attacker:target;
          const aimedHex=document.getElementById('sbire_'+b.id);
          const visual={x:660,y:250,dx:reverse?-1:1,dy:0,travelDistance:900,startTime:clock.clockNow()-250,
            ...(mode==='physical'?{curve:{x:210,y:190,at:0,height:60}}:{})};
          void presentAttackTransport({id,attacker:a,target:b,attack,mode,aimedHex},new Promise(()=>{}),
            {isRange:true,duration:500,options:{},restored:{visual}});
          const parent=document.getElementById(id);
          const head=parent.querySelector('.projectile'),trail=parent.querySelector('.projectile-speed-trail');
          const control=renderer.createSpeedTrail(),tone=colorMeleeTrail(control,attack.attacknature);
          const style=getComputedStyle(head),direction=Math.sign(new DOMMatrix(style.transform).a);
          const color=document.createElement('span');color.style.color=tone.color;
          return {
            sprite:persistentMediaMarkup(style.backgroundImage).includes('projectile-deadshot.png')&&style.width==='54px'&&style.height==='11px',
            glow:style.filter.includes('drop-shadow')&&style.filter.includes(color.style.color)&&getComputedStyle(parent).filter==='none',
            ribbon:trail.style.background===control.style.background&&getComputedStyle(trail).opacity!=='0',
            filaments:trail.children.length===3&&[...trail.children].every((n,i)=>n.style.cssText===control.children[i].style.cssText),
            oriented:direction===(reverse?-1:1)&&Math.sign(new DOMMatrix(trail.style.transform).a)===direction,
            exclusive:!parent.querySelector('.nature-flight,.projectile-magic-trail')
          };
        };
        const illustrated=launch('illustrated',shot,'physical');
        const magical=launch('custom-sprite',{attacknature:['magicalDamage'],projectileSprite:shot.projectileSprite},'magical',true);
        void renderer.animationProjectile(actors[0],actors[actors.length/2],null,{id:'burn',
          attacknature:['magicalDamage'],effectProjectile:'brulure-fx',executionTime:2000});
        const parent=document.querySelector('#curve-0');
        return {burn:persistentMediaMarkup(document.querySelector('#burn .brulure-fx .nature-flight').style.backgroundImage).includes('nature-blue.webp'),
          preload:sources.has(new URL(shot.projectileSprite.src,document.baseURI).href)
            && ![...sources].some(path=>path.endsWith('nature-yellow.webp')),
          illustrated,magical,
          parentFilter:getComputedStyle(parent).filter,
          headFilter:getComputedStyle(parent.querySelector('.projectile')).filter,
          headShadow:getComputedStyle(parent.querySelector('.projectile')).boxShadow};
      });
      const illustrated={sprite:true,glow:true,ribbon:true,filaments:true,oriented:true,exclusive:true};
      assert.deepEqual(speed,{burn:true,preload:true,illustrated,magical:illustrated,parentFilter:'none',headFilter:'none',headShadow:'none'});
      const endpoints=await page.evaluate(async()=>{
        makePoses(0);const a=readPoses();makePoses(1);const b=readPoses();
        const V=await import('/js/ui/viewport.js');
        const r=V.screenEffectRect(document.getElementById(`sbire_${actors[actors.length/2].id}`).getBoundingClientRect());
        return {start:[a.physical.m41,a.physical.m42],end:[b.physical.m41,b.physical.m42],expected:[r.left+r.width/2,r.top+r.height/2]};
      });
      assert.deepEqual(endpoints.start,[210,190]);
      assert.ok(endpoints.end.every((v,i)=>Math.abs(v-endpoints.expected[i])<.01),'Arc ends at the actual target: '+JSON.stringify(endpoints));
      await page.evaluate(()=>{renderer.clearProjectileEffects(actors);clock.clearCombatClock()});
      assert.equal(await page.locator('.projectile-speed-trail,.projectile-magic-trail,.nature-flight,.nature-impact').count(),0,'All tails are removed at cleanup');
      const restarted=await page.evaluate(async()=>{
        let hits=0;const impact=new Promise(done=>clock.setTimeout(()=>done('hit'),350));
        const result=await renderer.animationProjectile(actors[0],actors[actors.length/2],()=>{hits++;return impact},
          {id:'restarted-flight',attacknature:['magicalDamage'],executionTime:350,impactPromise:impact});
        return {hits,result,remaining:document.querySelectorAll('.projectile-parent,.projectile-speed-trail,.projectile-magic-trail').length};
      });
      assert.deepEqual(restarted,{hits:1,result:'hit',remaining:0},'A new battle can launch and settle projectiles after the clock was cleared');
      assert.deepEqual(errors,[]);assert.deepEqual(missing,[]);
      reports.push({count,width,...initial,image:undefined});await context.close();
    }
    console.log(`PASS ${count}: curves, shared textures, sprite filaments and glows, pause, fresh/resized/rotated mobile`);
  }
  await writeFile(resolve(output,'report.json'),JSON.stringify(reports,null,2));
} finally {await fixture.close()}
