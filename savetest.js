const Sim=require('./red-meridian/sim.js'),A=require('assert');
const W=Sim.makeWorld(505),S=Sim.newGame(W,W.sites[0],'standard');S.units[0].auto=true;
for(const t of['farm','farm','logger','watchfire']){const i=[...Array(W.n).keys()].find(i=>S.land[i]&&!Sim.siteError(W,S,t,i));Sim.act.build(W,S,t,i)}
const run=(s,h)=>{for(let k=0;k<h*10;k++){if(s.event)Sim.act.choose(W,s,'b');Sim.step(W,s,.1);s.fx.length=0}};
run(S,24*8+11);
const json=JSON.stringify(Sim.pack(S)),B=Sim.unpack(JSON.parse(json));Sim.hydrate(W,B);console.log('save bytes',json.length,'day',S.t/24,'foes',S.foes.length);
run(S,72);run(B,72);const c=o=>{const p=Sim.pack(o);delete p.log;delete p.idle;return p};
for(const k of['t','pop','res','b','units','foes','nests','seen','dep','storms','rng','goal'])A.deepStrictEqual(c(B)[k],c(S)[k],k);console.log('identical after 3 more days');
const bad=(n,f)=>{const o=JSON.parse(json);f(o);const u=Sim.unpack(o);console.log(n,u?'accepted, cleaned: '+JSON.stringify([u.pop,u.log,u.res.food]).slice(0,60):'rejected')};
bad('html in log',o=>o.log=[{text:'<img onerror=x>',t:o.t}]);bad('string pop',o=>o.pop='<b>9');bad('string food',o=>o.res.food='<b>');bad('bad type',o=>o.b[0].type='__proto__');bad('bad tile',o=>o.home=99999);bad('no core',o=>o.b=[]);
for(const x of[null,5,'x',[],{}, {v:1}])A.strictEqual(Sim.unpack(x),null);console.log('junk rejected');
