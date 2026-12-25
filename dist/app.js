import { WORLD, SITES, MAILBOX, GENERATORS, buildings, vehicles, drawTown, drawVehicle } from './world.js';

const canvas = document.querySelector('#game'), ctx = canvas.getContext('2d');
const $ = (s) => document.querySelector(s), clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const SAVE_KEY = 'hollow-creek-save-v1';
const fresh = () => ({ x: 265, y: 292, health: 100, stamina: 100, hunger: 100, thirst: 100, battery: 100, coins: 140, weapon: 'hands', ammo: { pistol: 0, shells: 0, rifle: 0 }, inventory: [], visited: [], survivors: [], generators: [], mission: 0, escape: 0, crouch: false, flashlight: true, interior: null, driving: null, paused: false, dead: false, won: false, day: 1 });
let state;
try { const saved = JSON.parse(localStorage.getItem(SAVE_KEY)); state = saved && saved.version === 1 ? { ...fresh(), ...saved.data } : fresh(); } catch { state = fresh(); }
const save = () => { const { paused, dead, won, interior, driving, crouch, flashlight, ...data } = state; localStorage.setItem(SAVE_KEY, JSON.stringify({ version: 1, data })); };
const weapons = { hands: { name: 'BARE HANDS', damage: 8, reach: 50 }, bat: { name: 'BASEBALL BAT', damage: 34, reach: 66 }, knife: { name: 'HUNTING KNIFE', damage: 28, reach: 48 }, pistol: { name: '9MM SERVICE PISTOL', damage: 44, reach: 280, ammo: 'pistol' }, shotgun: { name: 'PUMP SHOTGUN', damage: 78, reach: 180, ammo: 'shells' }, rifle: { name: 'HUNTING RIFLE', damage: 65, reach: 360, ammo: 'rifle' } };
const missions = [
  { title: 'A FRIENDLY FACE', text: 'Find a weapon by the mailbox.', goal: 'Get the bat at the mailbox', target: MAILBOX, reward: 40 },
  { title: 'DON’T LOOK BACK', text: 'Escape the thing that heard you. Stay alive for 22 seconds.', goal: 'Survive the pursuit', target: null, reward: 80 },
  { title: 'SAFE AS HOUSES', text: 'Search two abandoned buildings for supplies.', goal: 'Search 2 buildings', target: SITES.find(s => s.id === 'shop'), reward: 60 },
  { title: 'ANYONE OUT THERE?', text: 'Find and rescue the two survivors hiding downtown.', goal: 'Rescue 2 survivors', target: { x: 1245, y: 925 }, reward: 100 },
  { title: 'THE LONG WAY ROUND', text: 'Find the hospital access key inside St. Agnes.', goal: 'Search St. Agnes Hospital', target: SITES.find(s => s.id === 'hospital'), reward: 75 },
  { title: 'BRING THE TOWN BACK', text: 'Restore power at all three district generators.', goal: 'Restore 3 generators', target: GENERATORS[0], reward: 125 },
  { title: 'UNDER THE SKIN', text: 'Find the hidden Project Grin laboratory.', goal: 'Reach the underground lab', target: SITES.find(s => s.id === 'lab'), reward: 150 },
  { title: 'THE LAST LAUGH', text: 'Kill the thing that started it all.', goal: 'Defeat the Demon Emoji', target: SITES.find(s => s.id === 'lab'), reward: 300 },
];
let enemies = [], loot = [], particles = [], rain = [], camera = { x: 0, y: 0 }, time = 0, last = performance.now(), mapOpen = false, flash = 0, swing = 0, messageTimer = 0, shake = 0, audio = null, touchSprint = false, touchCrouch = false, pointerAim = null;
let room = null;
const keys = new Set();
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const player = () => state.interior ? room.player : state;
const activeEnemies = () => state.interior ? room.enemies : enemies;
const currentMission = () => missions[Math.min(state.mission, missions.length - 1)];
function toast(text, urgent = false) { const el = $('#toast'); el.textContent = text; el.classList.toggle('urgent', urgent); el.classList.add('show'); messageTimer = 2.6; }
function centerText(title, sub = '') { const el = $('#center-message'); el.innerHTML = `<b>${title}</b><small>${sub}</small>`; el.classList.add('show'); setTimeout(() => el.classList.remove('show'), 1700); }
function chirp(freq = 190, duration = .08, type = 'sine', gain = .025) { try { audio ||= new AudioContext(); const osc = audio.createOscillator(), amp = audio.createGain(); osc.type = type; osc.frequency.value = freq; amp.gain.value = gain; amp.gain.exponentialRampToValueAtTime(.001, audio.currentTime + duration); osc.connect(amp); amp.connect(audio.destination); osc.start(); osc.stop(audio.currentTime + duration); } catch {} }
function spawnEnemy(kind, x, y, indoor = false) {
  const spec = { grin: [68, 65, 24, 34], skull: [54, 54, 19, 25], clown: [90, 42, 28, 31], demon: [240, 30, 40, 50] }[kind];
  return { kind, x, y, hp: spec[0], maxHp: spec[0], speed: spec[1], damage: spec[2], range: spec[3], face: Math.PI, state: 'patrol', alert: 0, attack: 0, search: 0, patrol: Math.random() * 6.3, stun: 0, hit: 0, indoor };
}
function initializeWorld() {
  enemies = [spawnEnemy('grin', 555, 305), spawnEnemy('clown', 1440, 500), spawnEnemy('skull', 2250, 1095), spawnEnemy('grin', 690, 1300), spawnEnemy('clown', 1930, 1500), spawnEnemy('skull', 430, 1990)];
  loot = [
    { id: 'pistol', name: 'SERVICE PISTOL', type: 'weapon', weapon: 'pistol', x: 855, y: 402, used: false },
    { id: 'ammo-a', name: '9MM AMMUNITION', type: 'ammo', ammo: 'pistol', amount: 12, x: 911, y: 394, used: false },
    { id: 'med-a', name: 'FIRST AID KIT', type: 'med', amount: 35, x: 2350, y: 1104, used: false },
    { id: 'shotgun', name: 'PUMP SHOTGUN', type: 'weapon', weapon: 'shotgun', x: 2060, y: 548, used: false },
    { id: 'ammo-b', name: 'SHOTGUN SHELLS', type: 'ammo', ammo: 'shells', amount: 6, x: 2105, y: 548, used: false },
    { id: 'med-b', name: 'CANNED PEACHES', type: 'food', amount: 28, x: 1345, y: 435, used: false },
    { id: 'rifle', name: 'HUNTING RIFLE', type: 'weapon', weapon: 'rifle', x: 392, y: 2025, used: false },
    { id: 'ammo-c', name: 'RIFLE AMMUNITION', type: 'ammo', ammo: 'rifle', amount: 8, x: 420, y: 2025, used: false },
  ];
  room = null;
  if (state.mission >= 7 && !enemies.some(e => e.kind === 'demon')) enemies.push(spawnEnemy('demon', 1450, 2255));
}
initializeWorld();

const resize = () => { const r = canvas.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2); canvas.width = Math.max(1, Math.round(r.width * dpr)); canvas.height = Math.max(1, Math.round(r.height * dpr)); ctx.setTransform(canvas.width / 960, 0, 0, canvas.height / 600, 0, 0); };
new ResizeObserver(resize).observe(canvas);
function siteDoor(s) { return { x: s.x + (['hospital', 'mall', 'factory'].includes(s.kind) ? 92 : 70), y: s.y + (['hospital', 'mall'].includes(s.kind) ? 122 : 100) }; }
function targetPosition() { const m = currentMission(); if (state.mission === 1) return { x: state.x, y: state.y }; if (state.mission === 2) return SITES.find(s => !state.visited.includes(s.id)) ? siteDoor(SITES.find(s => !state.visited.includes(s.id))) : siteDoor(SITES[1]); if (state.mission === 3) return [{ x: 1245, y: 925 }, { x: 1845, y: 1375 }].find((p, i) => !state.survivors.includes(i)) || m.target; if (state.mission === 4) return siteDoor(SITES.find(s => s.id === 'hospital')); if (state.mission === 5) return GENERATORS.find((_, i) => !state.generators.includes(i)) || m.target; if (state.mission >= 6) return siteDoor(SITES.find(s => s.id === 'lab')); if (m.target) return m.target.id ? siteDoor(m.target) : m.target; return { x: state.x, y: state.y }; }
function markMissionComplete() {
  if (state.mission >= missions.length) return;
  const m = currentMission(); state.coins += m.reward; centerText('OBJECTIVE COMPLETE', `◉ ${m.reward} COINS ADDED`); chirp(620, .18, 'triangle');
  if (state.mission === 1) enemies = enemies.filter(e => e.kind !== 'grin' || dist(e, state) > 120);
  state.mission++;
  if (state.mission === 7) { enemies.push(spawnEnemy('demon', 1450, 2255)); toast('THE DEMON HAS AWAKENED.'); }
  if (state.mission >= missions.length) { state.won = true; $('#win-overlay').classList.remove('hidden'); }
  save(); updateHud();
}
function checkMission() {
  if (state.mission === 1 && state.escape >= 22) markMissionComplete();
  if (state.mission === 2 && state.visited.filter(id => id !== 'home').length >= 2) markMissionComplete();
  if (state.mission === 3 && state.survivors.length >= 2) markMissionComplete();
  if (state.mission === 4 && state.keyFound) markMissionComplete();
  if (state.mission === 5 && state.generators.length >= 3) markMissionComplete();
  if (state.mission === 6 && state.visited.includes('lab')) markMissionComplete();
  if (state.mission === 7 && !enemies.some(e => e.kind === 'demon' && e.hp > 0)) markMissionComplete();
}
function roomFor(site) {
  const roomEnemies = [];
  if (site.id === 'hospital' && !state.hospitalCleared) roomEnemies.push(spawnEnemy('skull', 685, 205, true));
  if (site.id === 'lab' && state.mission >= 6 && state.mission <= 7) roomEnemies.push(spawnEnemy('demon', 755, 190, true));
  return { site, player: { x: 480, y: 465, face: -Math.PI / 2, crouch: false, hidden: false, swing: 0, hurt: 0 }, enemies: roomEnemies, lootSpawned: false };
}
function collision(x, y, inside = false) {
  if (inside) {
    if (x < 35 || x > 925 || y < 35 || y > 570) return true;
    return room?.site?.id && [[160,160,180,70],[570,140,170,80],[375,220,210,65],[95,380,180,60],[650,360,190,90]].some(([a,b,w,h]) => x > a - 20 && x < a + w + 20 && y > b - 18 && y < b + h + 18);
  }
  if (x < 20 || y < 20 || x > WORLD.width - 20 || y > WORLD.height - 20) return true;
  for (const b of buildings) if (x > b.x - 10 && x < b.x + b.w + 10 && y > b.y - 10 && y < b.y + b.h + 10) return true;
  for (const s of SITES) { const w = ['hospital','mall','factory'].includes(s.kind) ? 184 : 140, h = ['hospital','mall'].includes(s.kind) ? 108 : 86; if (x > s.x - 12 && x < s.x + w + 12 && y > s.y - 8 && y < s.y + h + 8) return true; }
  return false;
}
function moveActor(actor, dx, dy, inside = false) {
  const nx = actor.x + dx, ny = actor.y + dy;
  if (!collision(nx, actor.y, inside)) actor.x = nx;
  if (!collision(actor.x, ny, inside)) actor.y = ny;
  if (Math.abs(dx) + Math.abs(dy) > .01) actor.face = Math.atan2(dy, dx);
}
function nearestInteraction() {
  if (state.interior) {
    const p = room.player;
    if (p.y > 510) return { kind: 'exit', x: 480, y: 558, d: Math.abs(p.x - 480) + Math.abs(p.y - 540) };
    const hide = [{ x: 235, y: 305, name: 'UNDER THE BED' }, { x: 740, y: 300, name: 'INSIDE THE CUPBOARD' }].find(q => dist(q,p) < 82);
    if (hide) return { kind: 'hide', ...hide, d: dist(hide,p) };
    if (state.interior === 'hospital' && !state.keyFound) return { kind: 'key', x: 805, y: 435, d: dist({x:805,y:435},p) };
    if (state.interior === 'lab' && state.mission === 6) return { kind: 'lab', x: 785, y: 445, d: dist({x:785,y:445},p) };
    const roomLoot = room.loot || [];
    const lootItem = roomLoot.find(item => !item.used && dist(item,p) < 70);
    return lootItem ? { kind:'roomloot', item:lootItem, x:lootItem.x,y:lootItem.y,d:dist(lootItem,p) } : null;
  }
  let options = [];
  if (dist(state, MAILBOX) < 84 && state.mission === 0) options.push({ kind:'mailbox', ...MAILBOX, d:dist(state,MAILBOX) });
  for (const s of SITES) { const d = siteDoor(s), n = dist(state,d); if (n < 88) options.push({ kind:'door', site:s, ...d, d:n }); }
  for (const g of GENERATORS) { const n=dist(state,g); if (n < 72) options.push({ kind:'generator', generator:g, ...g, d:n }); }
  for (const item of loot) if (!item.used) { const n=dist(state,item); if (n < 48) options.push({ kind:'loot', item, x:item.x,y:item.y,d:n }); }
  const survivors = [{x:1245,y:925,id:0},{x:1845,y:1375,id:1}].filter(s=>!state.survivors.includes(s.id));
  for (const survivor of survivors) { const n=dist(state,survivor); if (n < 58) options.push({kind:'survivor',...survivor,d:n}); }
  for (const v of vehicles) if (!v.ridden) { const n=dist(state,v); if (n < 52) options.push({kind:'vehicle',vehicle:v,x:v.x,y:v.y,d:n}); }
  return options.sort((a,b)=>a.d-b.d)[0] || null;
}
function interact() {
  const i = nearestInteraction();
  if (!i) { if (state.driving) { state.driving.ridden = false; state.driving = null; toast('YOU CLIMB OUT OF THE WRECK.'); } else toast('NOTHING WITHIN REACH.'); return; }
  chirp(340, .07, 'triangle');
  if (i.kind === 'mailbox') {
    state.weapon = 'bat'; addItem('Baseball bat'); state.mission = 1; state.escape = 0;
    spawnEnemy('grin', state.x + 205, state.y - 95); centerText('YOU HEARD THAT?', 'A FAST SHAPE MOVES IN THE RAIN.'); toast('BASEBALL BAT ACQUIRED · RUN! ', true); save();
  } else if (i.kind === 'door') {
    if (i.site.id === 'lab' && state.mission < 6) { toast('SEALED. THE LAB NEEDS MORE POWER.'); return; }
    const site = i.site; state.interior = site.id; room = roomFor(site); room.loot = [];
    if (site.id === 'hospital') room.loot.push({id:'med-inside',name:'MEDICAL KIT',type:'med',amount:40,x:210,y:440,used:false});
    if (site.id === 'shop' || site.id === 'diner') room.loot.push({id:`food-${site.id}`,name:'CANNED FOOD',type:'food',amount:32,x:245,y:440,used:false});
    if (site.id === 'police') room.loot.push({id:'ammo-police',name:'9MM AMMUNITION',type:'ammo',ammo:'pistol',amount:12,x:210,y:440,used:false});
    if (site.id === 'lab' && state.mission >= 7) room.loot.push({id:'labammo',name:'SHOTGUN SHELLS',type:'ammo',ammo:'shells',amount:6,x:210,y:440,used:false});
    room.lootSpawned = true;
    if (!state.visited.includes(site.id)) state.visited.push(site.id);
    const names = { hospital:'ST. AGNES HOSPITAL', lab:'PROJECT GRIN // SUBLEVEL 01', police:'HOLLOW CREEK PD', shop:'MERCY MART', diner:'LAST STOP DINER' };
    toast(`ENTERED ${names[site.id] || site.name}.`); $('#location-label').textContent = (names[site.id] || site.name).toUpperCase(); save(); checkMission();
  } else if (i.kind === 'exit') {
    const site = SITES.find(s => s.id === state.interior); const d = siteDoor(site); state.x = d.x; state.y = d.y + 32; state.interior = null; room = null;
    $('#location-label').textContent = `${site.label} · HOLLOW CREEK`; toast('BACK INTO THE RAIN.'); checkMission();
  } else if (i.kind === 'hide') {
    const p=room.player; p.hidden=!p.hidden; p.crouch=p.hidden; toast(p.hidden ? `HIDDEN ${i.name}. STAY QUIET.` : 'YOU STEP OUT OF HIDING.');
  } else if (i.kind === 'generator') {
    const gi=GENERATORS.indexOf(i.generator); if (state.generators.includes(gi)) { toast('THIS GENERATOR IS ALREADY RUNNING.'); return; }
    state.generators.push(gi); toast(`POWER RESTORED · DISTRICT ${gi+1}/3`); chirp(520,.3,'square'); checkMission(); save();
  } else if (i.kind === 'survivor') {
    state.survivors.push(i.id); state.coins += 25; addItem('Survivor rescued'); toast('SURVIVOR SAFE · +25 COINS'); checkMission(); save();
  } else if (i.kind === 'vehicle') {
    state.driving = i.vehicle; i.vehicle.ridden = true; toast(`YOU CLIMB INTO THE ${i.vehicle.type.toUpperCase()}. HOLD SHIFT TO ACCELERATE.`);
  } else if (i.kind === 'key') { state.keyFound=true; addItem('St. Agnes key'); toast('HOSPITAL KEY FOUND. SOMETHING STIRS.'); state.hospitalCleared=true; checkMission(); save(); }
  else if (i.kind === 'lab') { state.labFound=true; toast('PROJECT GRIN FILES DOWNLOADED.'); checkMission(); save(); }
  else if (i.kind === 'loot') collect(i.item);
  else if (i.kind === 'roomloot') collect(i.item);
}
function addItem(name) { if (!state.inventory.includes(name)) state.inventory.push(name); }
function collect(item) {
  item.used = true;
  if (item.type === 'weapon') { state.weapon = item.weapon; addItem(item.name); toast(`${item.name} ACQUIRED.`); }
  if (item.type === 'ammo') { state.ammo[item.ammo] += item.amount; addItem(`${item.amount} ${item.name}`); toast(`${item.name} +${item.amount}`); }
  if (item.type === 'med') { state.health = Math.min(100,state.health+item.amount); addItem(item.name); toast(`MEDICAL SUPPLIES +${item.amount} HEALTH.`); }
  if (item.type === 'food') { state.hunger = Math.min(100,state.hunger+item.amount); state.thirst=Math.min(100,state.thirst+10); addItem(item.name); toast('FOOD FOUND · HUNGER RESTORED.'); }
  chirp(560,.12,'sine'); updateHud(); save();
}
function attack() {
  if (state.dead || state.won || state.paused || swing > .05) return;
  const p=player(), w=weapons[state.weapon] || weapons.hands, ranged=!!w.ammo, ammoType=w.ammo;
  if (ranged && state.ammo[ammoType] <= 0) { toast('CLICK. OUT OF AMMUNITION.',true); chirp(100,.08,'square'); return; }
  if (ranged) state.ammo[ammoType]--;
  swing=.32; chirp(ranged?125:weapons[state.weapon].name==='BASEBALL BAT'?82:260,ranged?.22:.11,ranged?'sawtooth':'triangle',.045);
  const list=activeEnemies().filter(e=>e.hp>0).sort((a,b)=>dist(a,p)-dist(b,p));
  for (const e of list) {
    const d=dist(e,p), angle=Math.atan2(e.y-p.y,e.x-p.x), delta=Math.atan2(Math.sin(angle-p.face),Math.cos(angle-p.face));
    if (d > w.reach || (!ranged && Math.abs(delta) > 1.28)) continue;
    if (ranged && Math.abs(delta) > .9) continue;
    e.hp-=w.damage * (state.weapon==='shotgun'&&d<75?1.55:1); e.hit=.25; e.stun=.18; e.alert=20; e.state='chase'; shake=Math.max(shake, e.kind==='demon'?8:3);
    burst(e.x,e.y,'#bd342b',8); toast(e.hp<=0?`${e.kind.toUpperCase()} DOWN.`:`HIT · ${Math.max(0,Math.ceil(e.hp))} HP`,true);
    if(e.hp<=0){ state.coins+=e.kind==='demon'?250:e.kind==='clown'?30:20; addItem(`${e.kind} trophy`); if(e.kind==='demon') checkMission(); }
    if (ranged || !state.interior) break;
  }
  if(!ranged && list.length===0) burst(p.x+Math.cos(p.face)*35,p.y+Math.sin(p.face)*35,'#d4a66a',4);
  updateHud(); save();
}
function burst(x,y,color,count=6){for(let i=0;i<count;i++)particles.push({x,y,dx:(Math.random()-.5)*80,dy:(Math.random()-.5)*80,life:.5+Math.random()*.4,color});}
function updateEnemy(e,dt) {
  if(e.hp<=0)return;
  e.hit=Math.max(0,e.hit-dt); e.stun=Math.max(0,e.stun-dt); e.attack=Math.max(0,e.attack-dt); e.alert=Math.max(0,e.alert-dt);
  const p=state.interior?room.player:state;
  let sameSpace=state.interior?e.indoor:(state.interior===null&&!e.indoor);
  if(!sameSpace){ if(!state.interior&&e.indoor){e.indoor=false;e.x=state.x+210;e.y=state.y+80;} else return; }
  const d=dist(e,p), detection=state.interior?250:(state.flashlight?435:315);
  const hidden=state.interior&&p.hidden;
  if(!hidden&&d<detection&&!(p.crouch&&d>120)){e.state='chase';e.alert=6;if(e.kind==='clown'&&e.alert<6){chirp(420,.18,'sawtooth',.035);toast('A LAUGH ECHOES DOWN THE STREET.',true);}}
  else if(e.alert>0)e.state='search'; else if(e.state==='chase') {e.state='search';e.search=5;}
  if(e.stun>0)return;
  if(e.state==='chase'&&d>e.range*.78){ const ang=Math.atan2(p.y-e.y,p.x-e.x); e.face=ang; const speed=e.speed*(e.kind==='grin'&&d>180?1.38:1)*(state.interior?1.1:1); let nx=e.x+Math.cos(ang)*speed*dt,ny=e.y+Math.sin(ang)*speed*dt;
    if(!collision(nx,e.y,!!state.interior))e.x=nx; else if(!collision(e.x,ny,!!state.interior))e.y=ny; else { e.y += Math.cos(time*3+e.x)*speed*dt; e.x += Math.sin(time*3+e.y)*speed*dt; }
  } else if(e.state==='chase'&&d<=e.range&&e.attack<=0&&!hidden){
    e.attack=1.08; state.health-=e.damage; state.hunger=Math.max(0,state.hunger-1); state.thirst=Math.max(0,state.thirst-1); p.hurt=.25; shake=10; flash=.24; chirp(55,.22,'sawtooth',.06); burst(p.x,p.y,'#9e2825',9); toast(e.kind==='demon'?'THE DEMON TEARS INTO YOU.':`${e.kind.toUpperCase()} ATTACKS!`,true);
  } else if(e.state!=='chase') {
    if(e.search>0){e.search-=dt;const a=Math.atan2(p.y-e.y,p.x-e.x)+Math.sin(time*3)*.35;e.x+=Math.cos(a)*e.speed*.38*dt;e.y+=Math.sin(a)*e.speed*.38*dt;}
    else {e.patrol+=dt*.22;e.x+=Math.cos(e.patrol)*e.speed*.13*dt;e.y+=Math.sin(e.patrol)*e.speed*.13*dt;}
  }
}
function update(dt) {
  if(state.paused||state.dead||state.won)return;
  time+=dt; swing=Math.max(0,swing-dt); flash=Math.max(0,flash-dt); shake=Math.max(0,shake-dt*22); if(messageTimer>0&&(messageTimer-=dt)<=0)$('#toast').classList.remove('show');
  const p=player(); if(p.hurt)p.hurt=Math.max(0,p.hurt-dt);
  let ax=(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0), ay=(keys.has('s')||keys.has('arrowdown')?1:0)-(keys.has('w')||keys.has('arrowup')?1:0);
  if(stickVector.x||stickVector.y){ax=stickVector.x;ay=stickVector.y;}
  const moving=Math.hypot(ax,ay)>.1; if(moving){const n=Math.hypot(ax,ay);ax/=Math.max(1,n);ay/=Math.max(1,n);}
  const sprint=(keys.has('shift')||touchSprint)&&moving&&state.stamina>2&&!p.crouch;
  const speed=state.interior?138:sprint?236:160;
  if(state.driving&&!state.interior){const car=state.driving;const carSprint=sprint||keys.has('arrowup');moveActor(state,ax*speed*(carSprint?1.55:1.1)*dt,ay*speed*(carSprint?1.55:1.1)*dt);car.x=state.x;car.y=state.y;car.angle=Math.atan2(ay||Math.sin(car.angle),ax||Math.cos(car.angle));}
  else moveActor(p,ax*speed*(p.crouch?.6:1)*dt,ay*speed*(p.crouch?.6:1)*dt,!!state.interior);
  if(sprint)state.stamina=Math.max(0,state.stamina-27*dt);else state.stamina=Math.min(100,state.stamina+17*dt);
  state.hunger=Math.max(0,state.hunger-.19*dt);state.thirst=Math.max(0,state.thirst-.28*dt);state.battery=Math.max(0,state.battery-(state.flashlight?.13:.018)*dt);
  if(state.battery<=0)state.flashlight=false;
  if(state.hunger<1||state.thirst<1)state.health=Math.max(0,state.health-1.5*dt);
  if(state.mission===1)state.escape+=dt;
  for(const e of activeEnemies())updateEnemy(e,dt);
  if(state.health<=0){state.dead=true;$('#gameover-overlay').classList.remove('hidden');save();}
  for(const part of particles){part.x+=part.dx*dt;part.y+=part.dy*dt;part.life-=dt;}
  particles=particles.filter(p=>p.life>0);
  for(const r of rain){r.y+=r.speed*dt;r.x-=30*dt;if(r.y>600){r.y=-10;r.x=Math.random()*960;}}
  updateCamera(dt); updateHud(); checkMission();
  if(Math.floor(time)%8===0&&Math.random()<.015)save();
}
const stickVector={x:0,y:0};
function updateCamera(dt){if(state.interior)return;const tx=clamp(state.x-480,0,WORLD.width-960),ty=clamp(state.y-300,0,WORLD.height-600);camera.x+=(tx-camera.x)*Math.min(1,dt*4.4);camera.y+=(ty-camera.y)*Math.min(1,dt*4.4);}
function render() {
  ctx.setTransform(canvas.width/960,0,0,canvas.height/600,0,0); ctx.clearRect(0,0,960,600);
  ctx.save(); if(shake>0)ctx.translate((Math.random()-.5)*shake,(Math.random()-.5)*shake);
  if(state.interior)drawInterior();else drawExterior();
  drawParticles(); drawNight(); drawRain(); if(mapOpen)drawMap(); if(flash>0){ctx.fillStyle=`rgba(180,25,22,${flash*1.2})`;ctx.fillRect(0,0,960,600);}
  ctx.restore();
  if(!rain.length)for(let i=0;i<100;i++)rain.push({x:Math.random()*960,y:Math.random()*600,speed:200+Math.random()*400});

  requestAnimationFrame(frame);
}

function frame(now){
  const dt=Math.min(.033,(now-last)/1000||0); last=now;
  update(dt); render();
}

function drawWorldMarkers(){
  const target=targetPosition();
  if(!target||state.interior)return;
  const x=target.x-camera.x,y=target.y-camera.y;
  if(x<camera.x-180||x>camera.x+1140||y<camera.y-180||y>camera.y+780)return;
  ctx.save();ctx.translate(x,y);ctx.strokeStyle='#d0b777';ctx.lineWidth=2;ctx.globalAlpha=.65+.25*Math.sin(time*4);ctx.beginPath();ctx.arc(0,0,14+Math.sin(time*3)*2,0,7);ctx.stroke();ctx.globalAlpha=1;ctx.restore();
}

function drawEnemy(e,cx,cy){
  if(!e||e.hp<=0)return;
  const x=e.x-cx,y=e.y-cy;
  ctx.save();ctx.translate(x,y);ctx.rotate(e.face||0);
  ctx.fillStyle='#07090988';ctx.beginPath();ctx.ellipse(0,9,e.kind==='demon'?28:13,7,0,0,7);ctx.fill();
  if(e.kind==='demon'){
    ctx.fillStyle=e.hit>.05?'#d9c56f':'#5d1718';ctx.beginPath();ctx.arc(0,-2,26,0,7);ctx.fill();ctx.fillStyle='#201416';ctx.beginPath();ctx.moveTo(-20,-20);ctx.lineTo(-28,-39);ctx.lineTo(-8,-24);ctx.moveTo(20,-20);ctx.lineTo(28,-39);ctx.lineTo(8,-24);ctx.fill();ctx.fillStyle='#e0b96d';ctx.beginPath();ctx.arc(-9,-7,4,0,7);ctx.arc(9,-7,4,0,7);ctx.fill();ctx.fillStyle='#12090a';ctx.fillRect(-10,7,20,5);
  }else{
    const skin=e.kind==='clown'?'#a9a27f':e.kind==='skull'?'#bcb99c':'#c1a977';ctx.fillStyle=e.hit>.05?'#ddd1ad':skin;ctx.beginPath();ctx.arc(0,-5,12,0,7);ctx.fill();ctx.fillStyle='#171b1a';ctx.beginPath();ctx.arc(-4,-8,2,0,7);ctx.arc(4,-8,2,0,7);ctx.fill();ctx.fillStyle=e.kind==='clown'?'#8e302c':'#34332d';ctx.fillRect(-7,0,14,4);ctx.fillStyle='#303632';ctx.beginPath();ctx.ellipse(0,12,9,7,0,0,7);ctx.fill();
    if(e.kind==='clown'){ctx.fillStyle='#a64038';ctx.beginPath();ctx.arc(-12,-14,5,0,7);ctx.arc(12,-14,5,0,7);ctx.fill();}
  }
  ctx.restore();
  if(e.alert>0||dist(e,player())<160){ctx.fillStyle='#17100f';ctx.fillRect(x-20,y-34,40,4);ctx.fillStyle=e.kind==='demon'?'#b35b4b':'#9c4840';ctx.fillRect(x-20,y-34,40*Math.max(0,e.hp/e.maxHp),4);}
}

function drawParticles(){for(const p of particles){ctx.globalAlpha=Math.max(0,p.life*1.5);ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x-camera.x,p.y-camera.y,2+Math.random(),0,7);ctx.fill()}ctx.globalAlpha=1}

function drawNight(){ctx.fillStyle=`rgba(8,12,12,${state.flashlight&&!state.interior?0.12:0.34})`;ctx.fillRect(0,0,960,600);if(state.flashlight){const p=player(),px=p.x-(state.interior?0:camera.x),py=p.y-(state.interior?0:camera.y);ctx.save();ctx.globalCompositeOperation='destination-out';const g=ctx.createRadialGradient(px,py,20,px,py,210);g.addColorStop(0,'rgba(0,0,0,.95)');g.addColorStop(.55,'rgba(0,0,0,.55)');g.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(px,py,210,0,7);ctx.fill();ctx.restore();}}

function drawRain(){ctx.strokeStyle='#aebcba55';ctx.lineWidth=1;for(const r of rain){ctx.beginPath();ctx.moveTo(r.x,r.y);ctx.lineTo(r.x-7,r.y+17);ctx.stroke()}}

function drawInteractMarker(){const i=nearestInteraction();if(!i)return;const p=player(),x=i.x-(state.interior?0:camera.x),y=i.y-(state.interior?0:camera.y);ctx.fillStyle='#d5c79f';ctx.font='700 9px DM Mono, monospace';ctx.textAlign='center';ctx.fillText(i.kind==='door'?'ENTER':i.kind==='vehicle'?'DRIVE':i.kind==='loot'||i.kind==='roomloot'?'TAKE':i.kind==='generator'?'RESTORE':i.kind==='survivor'?'RESCUE':i.kind==='hide'?'HIDE':i.kind==='key'?'TAKE KEY':i.kind==='lab'?'DOWNLOAD':'INTERACT',x,y-18)}

function drawMap(){
  ctx.save();
  ctx.fillStyle='#090d0dec'; ctx.fillRect(0,0,960,600);
  ctx.fillStyle='#252c29'; ctx.fillRect(210,70,540,460);
  ctx.strokeStyle='#69746d'; ctx.lineWidth=1;
  for(let x=210;x<=750;x+=54){ctx.beginPath();ctx.moveTo(x,70);ctx.lineTo(x,530);ctx.stroke();}
  for(let y=70;y<=530;y+=46){ctx.beginPath();ctx.moveTo(210,y);ctx.lineTo(750,y);ctx.stroke();}
  ctx.font='700 9px DM Mono, monospace'; ctx.textAlign='center';
  for(const s of SITES){
    const x=210+(s.x/WORLD.width)*540,y=70+(s.y/WORLD.height)*460;
    ctx.fillStyle=state.visited.includes(s.id)?'#b9b196':'#59635e';
    ctx.beginPath();ctx.arc(x,y,5,0,7);ctx.fill();
    ctx.fillStyle='#bdc2b5';ctx.fillText(s.name,x,y-9);
  }
  ctx.fillStyle='#b85d52';
  ctx.beginPath();ctx.arc(210+(state.x/WORLD.width)*540,70+(state.y/WORLD.height)*460,7,0,7);ctx.fill();
  ctx.fillStyle='#d7d4c2';ctx.fillText('HOLLOW CREEK // STREET MAP',480,48);
  ctx.restore();
}

function updateHud(){
  const set=(id,value)=>{const el=document.querySelector('#'+id);if(el)el.textContent=value};
  set('health-value',Math.ceil(state.health));set('stamina-value',Math.ceil(state.stamina));set('hunger-value',Math.ceil(state.hunger));set('thirst-value',Math.ceil(state.thirst));set('battery-value',Math.ceil(state.battery));set('coin-value',state.coins);set('clock',`NIGHT ${String(state.day).padStart(2,'0')} · ${String(Math.floor(time/60)%60).padStart(2,'0')}:${String(Math.floor(time)%60).padStart(2,'0')}`);
  const hf=$('#health-fill'),sf=$('#stamina-fill');if(hf)hf.style.width=`${clamp(state.health,0,100)}%`;if(sf)sf.style.width=`${clamp(state.stamina,0,100)}%`;
  const m=currentMission();set('mission-index',`${String(Math.min(state.mission+1,8)).padStart(2,'0')} / 08`);set('mission-title',m.title);set('mission-copy',m.goal);set('mission-reward',`◈ ${m.reward}`);
  const mp=$('#mission-progress');if(mp)mp.style.width=`${clamp((state.mission/8)*100,8,100)}%`;
  const w=weapons[state.weapon]||weapons.hands;set('weapon-name',w.name);set('weapon-ammo',w.ammo?`${state.ammo[w.ammo]} ROUNDS · ${w.ammo.toUpperCase().replace('SHELLS','12 GA')}`:'MELEE · ∞');
  const target=targetPosition(),p=player(),distance=Math.round(dist(p,target));set('mission-distance',`⌖ ${distance} M`);
  const nearby=activeEnemies().filter(e=>e.hp>0&&dist(e,p)<220).length;set('threat-text',nearby?'SIGNATURE DETECTED':'NO THREAT DETECTED');
  const inv=state.inventory.filter(Boolean);set('inventory-item',inv[0]||'EMPTY');set('zone-name',state.interior?(room?.site?.name||'UNKNOWN'):nearestZone());
}

function nearestZone(){let best=SITES[0],bd=Infinity;for(const s of SITES){const d=Math.hypot(s.x-state.x,s.y-state.y);if(d<bd){bd=d;best=s}}return bd<320?best.label:state.y<800?'NORTH RESIDENTIAL':'HOLLOW CREEK'}

requestAnimationFrame(frame);
function drawExterior(){
  drawTown(ctx,camera,time,true);
  for(const item of loot)if(!item.used&&item.x>camera.x-30&&item.x<camera.x+990&&item.y>camera.y-30&&item.y<camera.y+630){ctx.fillStyle='#f2c46e';ctx.globalAlpha=.7+Math.sin(time*4+item.x)*.3;ctx.beginPath();ctx.arc(item.x,item.y,10,0,7);ctx.fill();ctx.globalAlpha=1;ctx.fillStyle='#fff0c3';ctx.font='11px sans-serif';ctx.textAlign='center';ctx.fillText(item.type==='weapon'?'✦':item.type==='med'?'✚':'•',item.x,item.y+4);}
  drawWorldMarkers();
  for(const e of enemies)if(e.hp>0)drawEnemy(e,camera.x,camera.y);
  if(state.driving){drawVehicle(ctx,{...state.driving,x:state.x,y:state.y});}
  else drawSurvivor(state,camera.x,camera.y);
  drawInteractMarker();
}
function drawInterior(){
  const p=room.player, site=room.site, night='#171d1c';
  ctx.fillStyle='#101413';ctx.fillRect(0,0,960,600);
  ctx.fillStyle=site.kind==='lab'?'#263231':'#42413b';ctx.fillRect(52,45,856,510);
  ctx.fillStyle=site.kind==='lab'?'#303c3a':'#504d45';ctx.fillRect(67,61,826,478);
  ctx.strokeStyle='#8f887433';ctx.lineWidth=1;
  for(let x=72;x<890;x+=42){ctx.beginPath();ctx.moveTo(x,62);ctx.lineTo(x,538);ctx.stroke();}
  for(let y=68;y<540;y+=42){ctx.beginPath();ctx.moveTo(68,y);ctx.lineTo(892,y);ctx.stroke();}
  // walls, window wells and cracked paint
  ctx.fillStyle='#313431';ctx.fillRect(45,36,870,22);ctx.fillRect(45,36,18,528);ctx.fillRect(897,36,18,528);ctx.fillRect(45,548,385,20);ctx.fillRect(530,548,385,20);
  ctx.fillStyle='#152322';ctx.fillRect(345,37,130,16);ctx.fillStyle='#536663';ctx.fillRect(351,40,116,10);ctx.strokeStyle='#192525';ctx.beginPath();ctx.moveTo(410,40);ctx.lineTo(410,50);ctx.stroke();
  // scuffed furniture and interactable hiding places
  furniture(160,160,180,70,'bed'); furniture(570,140,170,80,'cupboard'); furniture(375,220,210,65,'counter'); furniture(95,380,180,60,'desk'); furniture(650,360,190,90,'medical');
  ctx.fillStyle='#252926';ctx.fillRect(203,250,65,54);ctx.fillStyle='#5d594e';ctx.fillRect(208,256,56,43);ctx.fillStyle='#978865';ctx.font='700 8px monospace';ctx.textAlign='center';ctx.fillText('HIDE',235,282);
  ctx.fillStyle='#272a26';ctx.fillRect(712,275,58,50);ctx.fillStyle='#4a4740';ctx.fillRect(718,281,46,40);ctx.fillStyle='#b09d77';ctx.fillRect(728,292,25,3);
  if(site.kind==='hospital'){ctx.fillStyle='#bd5146';ctx.fillRect(120,95,8,26);ctx.fillRect(111,104,26,8);ctx.fillStyle='#c8b899';ctx.font='700 12px monospace';ctx.textAlign='left';ctx.fillText('ST. AGNES / WARD 03',150,112);}
  if(site.kind==='lab'){ctx.fillStyle='#64d9c2';ctx.fillRect(120,91,7,7);ctx.fillStyle='#a9dbd0';ctx.font='700 12px monospace';ctx.fillText('PROJECT GRIN // RESTRICTED',145,101);for(let i=0;i<4;i++){ctx.fillStyle=i%2?'#527d75':'#387267';ctx.fillRect(580+i*46,190,28,57);ctx.fillStyle='#88ddbb66';ctx.fillRect(585+i*46,196,18,45);}}
  for(const item of room.loot||[])if(!item.used){ctx.fillStyle='#e6bd68';ctx.beginPath();ctx.arc(item.x,item.y,9+Math.sin(time*5)*2,0,7);ctx.fill();ctx.fillStyle='#fff1ce';ctx.font='13px sans-serif';ctx.textAlign='center';ctx.fillText('✦',item.x,item.y+4);}
  for(const e of room.enemies)if(e.hp>0)drawEnemy(e,0,0);
  drawSurvivor(p,0,0);
  const i=nearestInteraction();if(i&&i.kind==='exit'){ctx.fillStyle='#c7b58c';ctx.font='700 9px monospace';ctx.textAlign='center';ctx.fillText('EXIT',480,534);}
  ctx.fillStyle='#d0c5a6';ctx.font='700 10px monospace';ctx.textAlign='left';ctx.fillText(site.name.toUpperCase(),73,586);
  ctx.fillStyle=night;
}
function furniture(x,y,w,h,type){
  ctx.fillStyle='#171a18aa';ctx.fillRect(x+5,y+8,w,h);const color=type==='bed'?'#665b4f':type==='cupboard'?'#49433b':type==='medical'?'#56564d':'#4b4740';
  ctx.fillStyle=color;ctx.fillRect(x,y,w,h);ctx.strokeStyle='#95856b55';ctx.lineWidth=2;ctx.strokeRect(x+2,y+2,w-4,h-4);
  if(type==='bed'){ctx.fillStyle='#a49b84';ctx.fillRect(x+9,y+8,w-18,22);ctx.fillStyle='#655e51';ctx.fillRect(x+9,y+34,w-18,h-42);ctx.fillStyle='#b2a78d';ctx.fillRect(x+12,y+11,54,15);}
  if(type==='cupboard'){for(let i=0;i<3;i++){ctx.fillStyle='#2f302b';ctx.fillRect(x+12+i*48,y+15,39,h-27);ctx.fillStyle='#8c8066';ctx.fillRect(x+43+i*48,y+34,3,8);}}
  if(type==='counter'){ctx.fillStyle='#766c57';ctx.fillRect(x+8,y+9,w-16,15);for(let i=0;i<4;i++){ctx.fillStyle='#333632';ctx.fillRect(x+24+i*47,y+29,28,23);}}
  if(type==='desk'){ctx.fillStyle='#343631';ctx.fillRect(x+18,y+14,w-36,25);ctx.fillStyle='#a2774e';ctx.fillRect(x+73,y+19,31,13);ctx.fillStyle='#4d574f';ctx.fillRect(x+125,y+22,25,11);}
  if(type==='medical'){ctx.fillStyle='#9eaa9b';ctx.fillRect(x+15,y+13,w-30,20);ctx.fillStyle='#b84d40';ctx.fillRect(x+w/2-3,y+17,6,13);ctx.fillRect(x+w/2-7,y+21,14,5);ctx.fillStyle='#777a6e';ctx.fillRect(x+18,y+48,w-36,25);}
}
function drawSurvivor(p,cx,cy){
  const x=p.x-cx,y=p.y-cy, bob=Math.sin(time*9)*1.7, facing=p.face||0;
  ctx.fillStyle='#07090988';ctx.beginPath();ctx.ellipse(x+3,y+8,13,6,0,0,7);ctx.fill();
  ctx.save();ctx.translate(x,y+bob);ctx.rotate(facing);
  if(p.crouch){ctx.fillStyle='#b5ad96';ctx.beginPath();ctx.ellipse(0,0,13,8,0,0,7);ctx.fill();ctx.fillStyle='#303632';ctx.fillRect(1,-5,11,10);ctx.fillStyle='#d2b993';ctx.beginPath();ctx.arc(9,-1,5,0,7);ctx.fill();}
  else {ctx.fillStyle='#343b3a';ctx.fillRect(-8,-8,9,15);ctx.fillRect(1,-8,9,15);ctx.fillStyle='#151a19';ctx.fillRect(-9,5,9,5);ctx.fillRect(1,5,10,5);ctx.fillStyle='#9e8464';ctx.beginPath();ctx.ellipse(0,0,11,8,0,0,7);ctx.fill();ctx.fillStyle='#414b47';ctx.fillRect(-8,-5,16,11);ctx.fillStyle='#d2b993';ctx.beginPath();ctx.arc(0,-9,6,0,7);ctx.fill();ctx.fillStyle='#242a28';ctx.beginPath();ctx.arc(-1,-11,6,Math.PI,Math.PI*2);ctx.fill();ctx.fillStyle='#d6c9ad';ctx.fillRect(5,-2,4,3);}
  ctx.restore();
  if(swing>0){ctx.strokeStyle=`rgba(238,215,161,${swing*2})`;ctx.lineWidth=4;ctx.beginPath();ctx.arc(x,y,42,facing-.9,facing+.8);ctx.stroke();}
}

// Keyboard, pause/map overlays, inventory, and touch controls
function togglePause(force) {
  if (state.dead || state.won) return;
  state.paused = typeof force === 'boolean' ? force : !state.paused;
  $('#pause-overlay').classList.toggle('hidden', !state.paused);
  if (state.paused) save();
}

function toggleMap(force) { mapOpen = typeof force === 'boolean' ? force : !mapOpen; }

function toggleCrouch() {
  const p = player();
  if (state.interior) p.crouch = !p.crouch;
  else { state.crouch = !state.crouch; p.crouch = state.crouch; }
  toast(p.crouch ? 'CROUCHING.' : 'STANDING.');
}

function toggleFlashlight() {
  if (state.battery <= 0) { toast('FLASHLIGHT BATTERY DEPLETED.', true); return; }
  state.flashlight = !state.flashlight;
  chirp(state.flashlight ? 220 : 90, .08, 'square', .02);
  toast(state.flashlight ? 'FLASHLIGHT ON.' : 'FLASHLIGHT OFF.');
  save();
}

function openInventory(force) {
  const modal = $('#inventory-modal');
  const shouldOpen = typeof force === 'boolean' ? force : modal.classList.contains('hidden');
  if (!shouldOpen) { modal.classList.add('hidden'); return; }
  $('#inventory-grid').innerHTML = state.inventory.length
    ? state.inventory.map(name => `<div class="inventory-slot"><b>${name}</b><small>${name === 'St. Agnes key' ? 'KEY ITEM' : 'POCKET ITEM'}</small></div>`).join('')
    : '<div class="inventory-slot"><b>POCKETS EMPTY</b><small>SEARCH THE TOWN</small></div>';
  $('#modal-coins').textContent = state.coins;
  modal.classList.remove('hidden');
}

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (['arrowup','arrowdown','arrowleft','arrowright',' ','shift'].includes(key)) event.preventDefault();
  keys.add(key);
  if (event.repeat) return;
  if (key === 'escape') togglePause();
  else if (key === 'm') toggleMap();
  else if (key === 'i') openInventory();
  else if (key === 'e') interact();
  else if (key === ' ' || key === 'j') attack();
  else if (key === 'f') toggleFlashlight();
  else if (key === 'c' || key === 'control') toggleCrouch();
});
window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
window.addEventListener('blur', () => { keys.clear(); stickVector.x = 0; stickVector.y = 0; touchSprint = false; });

$('#map-toggle')?.addEventListener('click', () => toggleMap());
$('#pause-button')?.addEventListener('click', () => togglePause());
$('#resume-button')?.addEventListener('click', () => togglePause(false));
$('#inventory-button')?.addEventListener('click', () => openInventory(true));
$('#inventory-close')?.addEventListener('click', () => openInventory(false));
$('#retry-button')?.addEventListener('click', () => { localStorage.removeItem(SAVE_KEY); location.reload(); });
$('#newgame-button')?.addEventListener('click', () => { localStorage.removeItem(SAVE_KEY); location.reload(); });

const movePad = $('#move-pad'), moveStick = $('#move-stick');
let stickPointer = null;
function updateStick(event) {
  if (!movePad) return;
  const rect = movePad.getBoundingClientRect();
  let dx = event.clientX - (rect.left + rect.width / 2), dy = event.clientY - (rect.top + rect.height / 2);
  const max = rect.width * .34, len = Math.hypot(dx, dy);
  if (len > max) { dx = dx / len * max; dy = dy / len * max; }
  stickVector.x = dx / max; stickVector.y = dy / max;
  if (moveStick) moveStick.style.transform = `translate(${dx}px,${dy}px)`;
}
movePad?.addEventListener('pointerdown', (event) => { stickPointer = event.pointerId; movePad.setPointerCapture?.(event.pointerId); updateStick(event); });
movePad?.addEventListener('pointermove', (event) => { if (event.pointerId === stickPointer) updateStick(event); });
movePad?.addEventListener('pointerup', (event) => { if (event.pointerId === stickPointer) { stickPointer = null; stickVector.x = 0; stickVector.y = 0; if (moveStick) moveStick.style.transform = 'translate(0,0)'; } });
movePad?.addEventListener('pointercancel', () => { stickPointer = null; stickVector.x = 0; stickVector.y = 0; });

for (const button of document.querySelectorAll('[data-action]')) {
  button.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    const action = button.dataset.action;
    if (action === 'attack') attack();
    else if (action === 'interact') interact();
    else if (action === 'crouch') toggleCrouch();
    else if (action === 'sprint') touchSprint = true;
    else if (action === 'jump') { if (state.interior) toggleCrouch(); else touchSprint = true; }
  });
  button.addEventListener('pointerup', () => { if (button.dataset.action === 'sprint' || button.dataset.action === 'jump') touchSprint = false; });
  button.addEventListener('pointercancel', () => { touchSprint = false; });
}

updateHud();
