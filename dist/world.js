export const WORLD = { width: 2800, height: 2500 };
export const SITES = [
  { id: 'home', name: 'THE QUIET BLOCK', kind: 'house', x: 320, y: 350, label: 'YOUR STREET' },
  { id: 'shop', name: 'MERCY MART', kind: 'shop', x: 880, y: 360, label: 'DOWNTOWN' },
  { id: 'diner', name: 'LAST STOP DINER', kind: 'diner', x: 1350, y: 390, label: 'DOWNTOWN' },
  { id: 'police', name: 'HOLLOW CREEK PD', kind: 'police', x: 2090, y: 520, label: 'POLICE STATION' },
  { id: 'hospital', name: 'ST. AGNES HOSPITAL', kind: 'hospital', x: 2270, y: 1030, label: 'ABANDONED HOSPITAL' },
  { id: 'school', name: 'HOLLOW CREEK HIGH', kind: 'school', x: 1480, y: 1050, label: 'THE SCHOOL' },
  { id: 'mall', name: 'NORTHSTAR MALL', kind: 'mall', x: 730, y: 1430, label: 'SHOPPING MALL' },
  { id: 'graveyard', name: 'ST. BARTHOLOMEW', kind: 'graveyard', x: 2150, y: 1560, label: 'THE GRAVEYARD' },
  { id: 'factory', name: 'MERIDIAN WORKS', kind: 'factory', x: 390, y: 2040, label: 'INDUSTRIAL ZONE' },
  { id: 'forest', name: 'BLACKWOOD FOREST', kind: 'forest', x: 2530, y: 2110, label: 'DARK FOREST' },
  { id: 'lab', name: 'PROJECT GRIN', kind: 'lab', x: 1380, y: 2190, label: 'UNDERGROUND LAB' },
];
export const MAILBOX = { x: 392, y: 309 };
export const GENERATORS = [{ x: 1120, y: 940 }, { x: 1660, y: 1790 }, { x: 2420, y: 600 }];

let seed = 731992;
function random() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
export const buildings = [];
export const props = [];
export const vehicles = [];
for (let gx = 0; gx < WORLD.width; gx += 510) for (let gy = 0; gy < WORLD.height; gy += 460) {
  for (let n = 0; n < 3; n++) {
    const x = gx + 92 + random() * 300, y = gy + 90 + random() * 260;
    if (SITES.some(s => Math.hypot(x - s.x, y - s.y) < 190) || Math.hypot(x - 320, y - 350) < 150) continue;
    buildings.push({ x, y, w: 84 + random() * 62, h: 72 + random() * 42, tone: Math.floor(random() * 4), type: random() < .64 ? 'house' : 'store' });
  }
}
for (let i = 0; i < 370; i++) {
  const x = random() * WORLD.width, y = random() * WORLD.height, kind = random();
  props.push({ x, y, kind: kind < .30 ? 'tree' : kind < .49 ? 'grass' : kind < .62 ? 'lamp' : kind < .75 ? 'bin' : kind < .85 ? 'bench' : 'debris', scale: .65 + random() * .7, broken: random() < .35 });
}
for (let i = 0; i < 49; i++) vehicles.push({ x: 150 + random() * (WORLD.width - 300), y: 100 + random() * (WORLD.height - 200), angle: random() < .5 ? 0 : Math.PI / 2, type: i % 9 === 0 ? 'bus' : i % 7 === 0 ? 'police' : i % 5 === 0 ? 'ambulance' : 'car', color: ['#504f49','#53656a','#704b42','#31383a','#858172'][i % 5] });

const palettes = {
  house: { wall: '#625c52', roof: '#484743', light: '#d2a960' }, shop: { wall: '#625a4b', roof: '#4a4138', light: '#d99a48' },
  diner: { wall: '#665044', roof: '#483632', light: '#f0a15a' }, police: { wall: '#526064', roof: '#353f43', light: '#8bb0ae' },
  hospital: { wall: '#77746c', roof: '#555650', light: '#b8c8b6' }, school: { wall: '#746b58', roof: '#554b41', light: '#d6ba75' },
  mall: { wall: '#696760', roof: '#484944', light: '#c0a875' }, graveyard: { wall: '#464345', roof: '#373338', light: '#77717d' },
  factory: { wall: '#5c554b', roof: '#3c3d3a', light: '#e17c40' }, forest: { wall: '#343e35', roof: '#28322b', light: '#94a66b' }, lab: { wall: '#4d5a59', roof: '#303e40', light: '#5ee0ca' },
};

export function drawTown(ctx, cam, time, dark = true) {
  ctx.save(); ctx.translate(-cam.x, -cam.y);
  ctx.fillStyle = '#242a26'; ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  // Rain-dark asphalt roads laid into continuous, legible street blocks.
  ctx.fillStyle = '#303536';
  for (let x = 260; x < WORLD.width; x += 520) ctx.fillRect(x - 50, 0, 100, WORLD.height);
  for (let y = 260; y < WORLD.height; y += 460) ctx.fillRect(0, y - 48, WORLD.width, 96);
  ctx.fillStyle = '#414542';
  for (let x = 260; x < WORLD.width; x += 520) { ctx.fillRect(x - 60, 0, 10, WORLD.height); ctx.fillRect(x + 50, 0, 10, WORLD.height); }
  for (let y = 260; y < WORLD.height; y += 460) { ctx.fillRect(0, y - 58, WORLD.width, 10); ctx.fillRect(0, y + 48, WORLD.width, 10); }
  // Broken lane paint and rain sheen.
  ctx.strokeStyle = '#bcae8066'; ctx.lineWidth = 2; ctx.setLineDash([20, 19]);
  for (let x = 260; x < WORLD.width; x += 520) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, WORLD.height); ctx.stroke(); }
  for (let y = 260; y < WORLD.height; y += 460) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(WORLD.width, y); ctx.stroke(); }
  ctx.setLineDash([]);
  // Sidewalk seams, cracks, puddles and road drains.
  ctx.strokeStyle = '#84837816'; ctx.lineWidth = 1;
  for (let x = 260; x < WORLD.width; x += 520) for (let y = 0; y < WORLD.height; y += 95) { ctx.beginPath(); ctx.moveTo(x - 60, y); ctx.lineTo(x - 50, y); ctx.moveTo(x + 50, y + 40); ctx.lineTo(x + 60, y + 40); ctx.stroke(); }
  for (let i = 0; i < 48; i++) { const x = (i * 487 + 88) % WORLD.width, y = (i * 337 + 101) % WORLD.height; if (i % 3 === 0) continue; ctx.fillStyle = '#92a8a41a'; ctx.beginPath(); ctx.ellipse(x, y, 15 + i % 24, 3 + i % 5, .3, 0, Math.PI * 2); ctx.fill(); }
  for (const b of buildings) if (visible(b, cam, 180)) drawBuilding(ctx, b, time);
  for (const p of props) if (visible(p, cam, 80)) drawProp(ctx, p, time, dark);
  for (const v of vehicles) if (!v.ridden && visible(v, cam, 100)) drawVehicle(ctx, v);
  for (const site of SITES) if (visible(site, cam, 260)) drawSite(ctx, site, time);
  // Our mailbox and objective glow.
  ctx.save(); ctx.translate(MAILBOX.x, MAILBOX.y); ctx.fillStyle = '#0008'; ctx.beginPath(); ctx.ellipse(0, 12, 12, 5, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#4e6262'; ctx.fillRect(-4, -2, 8, 16); ctx.fillStyle = '#79908b'; ctx.fillRect(-8, -14, 17, 13); ctx.fillStyle = '#aa413b'; ctx.fillRect(1, -18, 3, 7); ctx.fillStyle = '#d5c4a0'; ctx.fillRect(-5, -9, 9, 2); ctx.restore();
  // Generators sit at intersections of each district's power grid.
  for (const g of GENERATORS) { ctx.fillStyle = '#0008'; ctx.beginPath(); ctx.ellipse(g.x, g.y + 9, 19, 7, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#404849'; ctx.fillRect(g.x - 14, g.y - 22, 28, 30); ctx.fillStyle = '#626d69'; ctx.fillRect(g.x - 10, g.y - 18, 20, 10); ctx.fillStyle = '#e4a858'; ctx.fillRect(g.x - 9, g.y - 3, 5, 4); }
  ctx.restore();
}
function visible(o, cam, pad) { return o.x > cam.x - pad && o.x < cam.x + 960 + pad && o.y > cam.y - pad && o.y < cam.y + 600 + pad; }
function drawBuilding(ctx, b, time) {
  const wall = ['#5d564b','#625b4e','#514f49','#5c534e'][b.tone];
  ctx.fillStyle = '#10141177'; ctx.fillRect(b.x - 5, b.y + 12, b.w + 14, b.h + 10);
  ctx.fillStyle = '#777267'; ctx.fillRect(b.x - 5, b.y - 5, b.w + 10, b.h + 9);
  ctx.fillStyle = wall; ctx.fillRect(b.x, b.y, b.w, b.h);
  ctx.fillStyle = ['#423d38','#494239','#3b3d3a','#443d3a'][b.tone]; ctx.fillRect(b.x - 5, b.y - 9, b.w + 10, 17);
  ctx.fillStyle = '#807565'; ctx.fillRect(b.x + 8, b.y + 11, b.w - 16, 4);
  const windows = Math.max(2, Math.floor(b.w / 32));
  for (let i = 0; i < windows; i++) { const wx = b.x + 10 + i * ((b.w - 30) / (windows - 1)); ctx.fillStyle = '#222b2b'; ctx.fillRect(wx, b.y + 28, 13, 15); ctx.fillStyle = i % 3 === 0 && Math.sin(time * .8 + b.x) > .82 ? '#ddb678' : '#7d8b8266'; ctx.fillRect(wx + 2, b.y + 30, 9, 11); ctx.fillStyle = '#3a3833'; ctx.fillRect(wx + 6, b.y + 29, 1, 13); }
  ctx.fillStyle = '#302f2b'; ctx.fillRect(b.x + b.w / 2 - 8, b.y + b.h - 26, 16, 26); ctx.fillStyle = '#80745e'; ctx.fillRect(b.x + b.w / 2 + 4, b.y + b.h - 15, 2, 2);
}
function drawSite(ctx, s, time) {
  const p = palettes[s.kind] || palettes.house; const w = s.kind === 'hospital' || s.kind === 'mall' || s.kind === 'factory' ? 184 : 140, h = s.kind === 'hospital' || s.kind === 'mall' ? 108 : 86;
  ctx.fillStyle = '#080a0a77'; ctx.fillRect(s.x - 8, s.y - 7, w + 18, h + 26);
  ctx.fillStyle = '#4c4d47'; ctx.fillRect(s.x - 15, s.y - 10, w + 30, h + 18);
  ctx.fillStyle = p.wall; ctx.fillRect(s.x, s.y, w, h);
  ctx.fillStyle = p.roof; ctx.fillRect(s.x - 5, s.y - 13, w + 10, 23);
  ctx.fillStyle = '#817a69'; ctx.fillRect(s.x + 6, s.y + h - 10, w - 12, 8);
  const windows = s.kind === 'hospital' || s.kind === 'mall' ? 7 : 5;
  for (let i = 0; i < windows; i++) { const wx = s.x + 12 + i * ((w - 38) / (windows - 1)); ctx.fillStyle = '#1c2928'; ctx.fillRect(wx, s.y + 30, 20, 23); ctx.fillStyle = Math.sin(time * .6 + i * 4 + s.x) > .3 ? `${p.light}88` : '#53615c'; ctx.fillRect(wx + 2, s.y + 32, 16, 19); ctx.fillStyle = '#28312e'; ctx.fillRect(wx + 10, s.y + 32, 1, 19); }
  ctx.fillStyle = '#30312d'; ctx.fillRect(s.x + w / 2 - 10, s.y + h - 30, 20, 30); ctx.fillStyle = '#9c8560'; ctx.fillRect(s.x + w / 2 + 5, s.y + h - 17, 2, 2);
  ctx.fillStyle = p.light; ctx.globalAlpha = .86 + Math.sin(time * 5 + s.x) * .12; ctx.fillRect(s.x + w / 2 - 36, s.y + 12, 72, 13); ctx.globalAlpha = 1;
  ctx.fillStyle = '#1d2422'; ctx.font = '700 9px monospace'; ctx.textAlign = 'center'; ctx.fillText(s.name, s.x + w / 2, s.y + 22);
  if (s.kind === 'hospital') { ctx.fillStyle = '#bd4d43'; ctx.fillRect(s.x + 84, s.y - 24, 16, 9); ctx.fillRect(s.x + 89, s.y - 29, 6, 19); }
  if (s.kind === 'lab') { ctx.strokeStyle = '#58d1bd'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(s.x + w / 2, s.y + h / 2, 19 + Math.sin(time * 3) * 2, 0, 7); ctx.stroke(); }
  if (s.kind === 'factory') { for (let i = 0; i < 2; i++) { ctx.fillStyle = '#3d403c'; ctx.fillRect(s.x + 30 + i * 95, s.y - 53, 22, 53); ctx.fillStyle = '#69706a55'; ctx.beginPath(); ctx.arc(s.x + 41 + i * 95, s.y - 63 - Math.sin(time + i) * 4, 17, 0, 7); ctx.fill(); } }
  ctx.fillStyle = '#b6aa8c'; ctx.font = '600 10px monospace'; ctx.fillText(s.label, s.x + w / 2, s.y + h + 25);
}
function drawProp(ctx, p, time, dark) {
  const { x, y, scale: k } = p;
  if (p.kind === 'tree') {
    ctx.fillStyle = '#0007'; ctx.beginPath(); ctx.ellipse(x + 5, y + 9, 20 * k, 8 * k, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#55483a'; ctx.fillRect(x - 3 * k, y - 8 * k, 8 * k, 22 * k);
    ctx.fillStyle = '#253b30'; ctx.beginPath(); ctx.arc(x, y - 11 * k, 20 * k, 0, 7); ctx.fill(); ctx.fillStyle = '#304436'; ctx.beginPath(); ctx.arc(x - 11 * k, y - 18 * k, 13 * k, 0, 7); ctx.arc(x + 10 * k, y - 22 * k, 15 * k, 0, 7); ctx.fill();
    ctx.fillStyle = '#80916b18'; ctx.beginPath(); ctx.arc(x - 6 * k, y - 23 * k, 7 * k, 0, 7); ctx.fill();
  } else if (p.kind === 'grass') { ctx.strokeStyle = '#66765388'; ctx.lineWidth = 1.5; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(x + i * 2, y + 5); ctx.lineTo(x - 3 + i * 4, y - 6 - (i % 2) * 3); ctx.stroke(); } }
  else if (p.kind === 'lamp') {
    ctx.fillStyle = '#0a0d0d77'; ctx.beginPath(); ctx.ellipse(x, y + 4, 7, 3, 0, 0, 7); ctx.fill(); ctx.strokeStyle = '#454946'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, y + 3); ctx.lineTo(x, y - 31 * k); ctx.lineTo(x + 9 * k, y - 39 * k); ctx.stroke();
    ctx.fillStyle = '#a6a184'; ctx.fillRect(x + 4 * k, y - 42 * k, 12 * k, 5 * k);
    if (dark && !p.broken) { const glow = ctx.createRadialGradient(x + 10 * k, y - 38 * k, 2, x + 10 * k, y - 38 * k, 75); glow.addColorStop(0, '#e9cc8344'); glow.addColorStop(1, '#e9cc8300'); ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x + 10 * k, y - 38 * k, 75, 0, 7); ctx.fill(); ctx.fillStyle = '#f3d999'; ctx.fillRect(x + 7 * k, y - 41 * k, 7 * k, 3 * k); }
  } else if (p.kind === 'bin') { ctx.fillStyle = '#313b39'; ctx.fillRect(x - 9, y - 15, 17, 20); ctx.fillStyle = '#4d5a56'; ctx.fillRect(x - 11, y - 17, 21, 4); ctx.fillStyle = '#7a7768'; ctx.fillRect(x - 4, y - 11, 2, 11); }
  else if (p.kind === 'bench') { ctx.fillStyle = '#342f29'; ctx.fillRect(x - 14, y - 4, 29, 5); ctx.fillRect(x - 12, y - 9, 25, 4); ctx.fillStyle = '#514638'; ctx.fillRect(x - 10, y + 1, 3, 8); ctx.fillRect(x + 8, y + 1, 3, 8); }
  else { ctx.fillStyle = '#68675d'; ctx.save(); ctx.translate(x, y); ctx.rotate(p.broken ? .45 : .08); ctx.fillRect(-4, -2, 11, 5); ctx.fillStyle = '#9a8052'; ctx.fillRect(-2, -4, 5, 3); ctx.restore(); }
}
export function drawVehicle(ctx, v) {
  ctx.save(); ctx.translate(v.x, v.y); ctx.rotate(v.angle);
  const isBus = v.type === 'bus'; const w = isBus ? 66 : 40, h = isBus ? 25 : 19;
  ctx.fillStyle = '#080a0a88'; ctx.fillRect(-w / 2 + 4, -h / 2 + 5, w, h);
  ctx.fillStyle = v.color; ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, isBus ? 5 : 6); ctx.fill();
  ctx.fillStyle = '#283534'; ctx.beginPath(); ctx.roundRect(-w / 2 + 8, -h / 2 + 3, w - 17, h - 6, 4); ctx.fill();
  ctx.fillStyle = '#687571'; for (let i = 0; i < (isBus ? 5 : 2); i++) ctx.fillRect(-w / 2 + 10 + i * (isBus ? 10 : 12), -h / 2 + 4, isBus ? 7 : 9, h - 8);
  ctx.fillStyle = '#d5b782'; ctx.fillRect(w / 2 - 4, -h / 2 + 3, 3, 4); ctx.fillRect(w / 2 - 4, h / 2 - 7, 3, 4); ctx.fillStyle = '#87463f'; ctx.fillRect(-w / 2, -h / 2 + 3, 3, 4); ctx.fillRect(-w / 2, h / 2 - 7, 3, 4);
  ctx.fillStyle = '#171a19'; ctx.fillRect(-w / 2 + 7, -h / 2 - 2, 7, 3); ctx.fillRect(w / 2 - 13, -h / 2 - 2, 7, 3); ctx.fillRect(-w / 2 + 7, h / 2 - 1, 7, 3); ctx.fillRect(w / 2 - 13, h / 2 - 1, 7, 3); ctx.restore();
}
