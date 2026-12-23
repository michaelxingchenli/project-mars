const Sim=require('./red-meridian/sim.js');const {act,BUILD,TECH}=Sim;
function play(seed,level,lazy,verbose){
 const W=Sim.makeWorld(seed),S=Sim.newGame(W,W.sites[0],level);let step=0;const marks={};
 S.units[0].auto=true;
 const spot=(t)=>{let b=-1,bs=-1e9;for(let i=0;i<W.n;i++)if(S.land[i]&&!Sim.siteError(W,S,t,i)){const y=Sim.yieldAt(W,S,t,i);let v=Object.values(y)[0]||0;const d=Sim.disc(W,S.home,2).includes(i)?1:0;v+=d;if(!['mine','logger','drill','geo'].includes(t)&&Sim.deposit(W,S,i))v-=5;if(t!=='logger'&&W.biome[i]===4)v-=2;if(t!=='farm'&&W.biome[i]===3)v-=1;if(v>bs){bs=v;b=i}}return b};
 const T=(t)=>S.b.filter(b=>b.type===t).length;
 const order=function*(){if(Sim.has(S,'heart')&&!T('heart')){yield'heart'}if(T('heart')&&T('solar')+3*T('geo')<9)yield'solar';const f=Sim.count,p=S.pop,foodOut=S.b.reduce((n,b)=>n+(Sim.yieldAt(W,S,b.type,b.tile).food||0),0);
  
  if(foodOut<p*1.4+3){const t=Sim.has(S,'dome')&&S.res.crystal>=5?'dome':Sim.has(S,'kelp')&&spot('kelp')>=0?'kelp':'farm';yield t}
  if(T('logger')<1)yield'logger';if(T('mine')<1)yield'mine';if(T('watchfire')<1)yield'watchfire';
  if(T('solar')<Math.min(3,p/8))yield'solar';if(T('watchfire')<Math.min(5,1+S.t/24/8))yield'watchfire';if(p>=Sim.housing(S)-1&&p<45)yield'habitat';if(Sim.has(S,'drill')&&T('drill')<2&&S.res.ore>=0&&spot('drill')>=0&&p>8)yield'drill';if(T('logger')<p/7)yield'logger';if(T('lab')<p/8)yield'lab';if(T('mine')<p/11)yield'mine';if(Sim.has(S,'turret')&&T('turret')<Math.min(6,S.t/24/7)&&S.res.crystal>=8)yield'turret';if(T('depot')<S.t/24/9)yield'depot';
  if(T('solar')<p/6&&T('geo')<2)yield'solar';if(T('logger')<2)yield'logger';
  if(!lazy){if(T('watchfire')<1+S.t/24/5&&T('watchfire')<5)yield'watchfire';
  if(Sim.has(S,'geo')&&T('geo')<4&&spot('geo')>=0)yield'geo';
  if(Sim.has(S,'drill')&&T('drill')<1&&spot('drill')>=0)yield'drill';
  if(Sim.has(S,'turret')&&T('turret')<S.t/24/6&&S.res.crystal>=8)yield'turret';if(Sim.has(S,'pylon')&&T('pylon')<1&&S.res.crystal>=15)yield'pylon'}
  if(T('lab')<p/8)yield'lab';if(T('mine')<p/9)yield'mine';if(T('depot')<1)yield'depot';
  if(Sim.has(S,'heart')&&T('heart')<1&&T('solar')+3*T('geo')>8)yield'heart';if(T('solar')<16)yield'solar';};
 const R=['drill','turret','kelp','insul','geo','pylon','heart','scouts','boats','border','dome','tools','suits'];
 while(!S.over&&S.t<24*90){
  if(S.event)act.choose(W,S,'a');Sim.step(W,S,.1);S.fx.length=0;step++;
  if(step%10===0){for(const o of order()){const i=spot(o);if(i>=0){act.build(W,S,o,i);break}}
   const r=R.find(x=>!Sim.has(S,x)&&TECH[x].req.every(q=>Sim.has(S,q)));if(r&&!lazy)act.research(W,S,r);
   if(S.units.filter(u=>u.type==='warden').length<Math.min(4,S.t/24/9)&&S.res.ore>60)act.train(W,S,'warden');if(!S.units.some(u=>u.type==='scout')&&S.pop>9)act.train(W,S,'scout');
   S.units.forEach(u=>{if(u.type==='scout'&&!u.auto&&!u.path.length&&!u.dig)u.auto=true});}
  if(verbose&&step%480===0)console.log('d'+(S.t/24).toFixed(0),'pop',S.pop+'/'+Sim.housing(S),Object.entries(S.res).map(([k,v])=>k+':'+v.toFixed(0)+'('+S.rate[k].toFixed(0)+')').join(' '),'T'+Sim.temp(W,S,S.home).toFixed(0),'rel',S.relics,'tech',S.tech.length,'b',S.b.length,'g',S.goal,'foes',S.foes.length);
 }
 return {seed,level,lazy,over:S.over,day:+(S.t/24).toFixed(1),pop:S.pop,peak:S.stats.peak,lost:S.stats.lost,killed:S.stats.killed,relics:S.relics,tech:S.tech.length,missing:R.filter(x=>!Sim.has(S,x)).join(),charge:S.charge|0,b:S.b.map(b=>b.type).reduce((o,t)=>(o[t]=(o[t]||0)+1,o),{})};
}
const [,,lv,a,b,v]=process.argv;for(let s=+a;s<=+b;s++){const r=play(s*101,lv.replace('lazy','standard'),lv==='lazy',!!v);console.log([lv,r.seed,r.over,'day'+r.day,'pop'+r.pop,'peak'+r.peak,'lost'+r.lost,'relics'+r.relics,'tech'+r.tech,'charge'+r.charge,v?JSON.stringify(r.b):''].join(' '))}
