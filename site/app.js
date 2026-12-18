/* Страница генератора: фото, форма, размер, цвет кистью, ёлка, заказ из нескольких шаров и цена. */
{
const $ = (id) => document.getElementById(id);
const DEF = {shape:'ornament',diameter:80,width:120,frame:3,frameC:3,arc:120,cylSpan:180,tMin:0.8,tMax:3,holeD:40,collar:4,lid:true,lidGap:0.2,loopD:6,mode:'window',span:140,vShift:0,vShifts:[0,0,0,0],rot:0,bg:0.5,contrast:1,brightness:0,smooth:1,invert:false,curve:'light',quality:'normal',fmt:'3mf',view:'glow',led:'warm',brush:6,light:'candle'};
const UI = ['view','fmt','quality','led','brush'];           // общие для всех шаров настройки вида
// pitch: шаг сетки шара по поверхности, мм; step/maxPts: панели и цилиндр. drag — пока тянете фото
const Q = {drag:{lon:240,lat:120,pitch:1.5,maxLon:288,step:0.9,maxPts:30000}, tree:{lon:240,lat:120,pitch:1.1,maxLon:360,step:0.7,maxPts:50000},
  draft:{lon:360,lat:180,pitch:0.9,maxLon:480,step:0.45,maxPts:120000}, normal:{lon:600,lat:300,pitch:0.4,maxLon:1200,step:0.3,maxPts:300000}, high:{lon:900,lat:450,pitch:0.3,maxLon:1800,step:0.2,maxPts:700000}};
const NAMES = {sphere:'shar',ornament:'elochnyi_shar',flat:'panel',arcIn:'duga_vnutr',arcOut:'duga_naruzh',cylinder:'cilindr'};
const TITLES = {sphere:'Шар-лампа',ornament:'Ёлочный шар',flat:'Панель',arcIn:'Дуга внутрь',arcOut:'Дуга наружу',cylinder:'Цилиндр'};
const ROUND = ['sphere','ornament','cylinder'];
const SIZES = {ornament:[60,70,80,90,100], sphere:[80,100,120,150], cylinder:[60,80,100,120]}, WIDTHS = [80,100,120,150,200];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mm = (v) => v.toFixed(1).replace('.', ',');
const clone = (o) => JSON.parse(JSON.stringify(o));

// ---------- позиции заказа
let items = [], cur = 0, P, photos, paint;
function blankItem(base) {
  const p = Object.assign({}, DEF, base ? clone(base) : {}); p.vShifts = [0,0,0,0]; p.rot = 0; p.vShift = 0;
  return {id: Math.random().toString(36).slice(2, 9), P: p, photos: [], paint: {slots: ['jade-white'], map: null, loop: 0, lid: 0, ver: 0}, qty: 1, est: null};
}
function bind() { const it = items[cur]; P = it.P; photos = it.photos; paint = it.paint; if (!Array.isArray(P.vShifts)) P.vShifts = [0,0,0,0]; }
try { const old = JSON.parse(localStorage.getItem('litho-v2') || 'null'); items.push(blankItem(old || {})); } catch (e) { items.push(blankItem()); }
bind();
if (!Q[P.quality]) P.quality = 'normal';
if (!NAMES[P.shape]) P.shape = 'ornament';
let PS = Object.assign({}, Price.DEF);
try { Object.assign(PS, JSON.parse(localStorage.getItem('litho-price') || '{}')); } catch (e) {}

let sel = 0, mesh = null, saved = false, dragging = false, dragMode = 'view', brushSlot = 0;
const nums = ['tMin','tMax','holeD','collar','lidGap','frame','frameC'];
const ranges = {arc:v=>v+'°', cylSpan:v=>v+'°', span:v=>v+'°', vShift:v=>(v>0?'+':'')+v+'°', rot:v=>(v>0?'+':'')+v+'°', bg:v=>Math.round(v*100)+'%', contrast:v=>(+v).toFixed(2), brightness:v=>(v>0?'+':'')+(+v).toFixed(2), smooth:v=>v==0?'нет':v};
const round = () => ROUND.includes(P.shape);
const sphereLike = () => P.shape === 'sphere' || P.shape === 'ornament';
const save = () => { try { const o = {}; for (const k in P) if (k !== 'vShifts') o[k] = P[k]; localStorage.setItem('litho-v2', JSON.stringify(o)); } catch (e) {} store(); };

function fill() {
  nums.forEach(k => $(k).value = P[k]);
  $('diameter').value = P.diameter; $('width').value = P.width;
  Object.keys(ranges).forEach(k => { $(k).value = P[k]; $(k + 'O').textContent = ranges[k](P[k]); });
  $('invert').checked = P.invert; $('lid').checked = P.lid;
  $('quality').value = P.quality; $('fmt').value = P.fmt; $('curve').value = P.curve; $('loopD').value = P.loopD;
  document.querySelectorAll('[data-shape]').forEach(b => b.setAttribute('aria-pressed', b.dataset.shape === P.shape));
  document.querySelectorAll('[data-for]').forEach(el => el.hidden = !el.dataset.for.split(' ').includes(P.shape));
  const wrapOk = photos.length <= 1;
  $('mWrap').setAttribute('aria-pressed', P.mode === 'wrap' && wrapOk);
  $('mWin').setAttribute('aria-pressed', !(P.mode === 'wrap' && wrapOk));
  $('wrapNote').hidden = wrapOk || P.mode !== 'wrap';
  $('spanBox').hidden = (P.mode === 'wrap' && wrapOk) || photos.length > 1;
  $('cylSpanBox').hidden = P.shape !== 'cylinder' || photos.length > 1;
  const garl = P.shape === 'ornament' && P.light === 'garland';
  $('lCandle').setAttribute('aria-pressed', !garl); $('lGarland').setAttribute('aria-pressed', garl);
  $('lidBox').hidden = garl;
  $('lightNote').textContent = garl
    ? 'Внутрь заправляется 40–50 см гирлянды-нити «роса» (4–5 огоньков). Провод заходит и выходит через прорезь в крышке, поэтому все шары висят на одной гирлянде с одним выключателем. Гирлянда идёт в комплекте, её цена в заказе.'
    : 'Внутрь ставится свеча-таблетка Ø38 мм через отверстие 40 мм. Крышка печатается рядом и защёлкивается лепестками.';
  $('gapBox').hidden = !(P.lid || garl) || !sphereLike();
  $('fillLid').hidden = !(sphereLike() && P.lid);
  ['vGlow','vPlain','vTree'].forEach(id => $(id).setAttribute('aria-pressed', P.view === {vGlow:'glow',vPlain:'plain',vTree:'tree'}[id]));
  if (!round() && dragMode === 'photo') dragMode = 'view';
  if (P.view === 'tree') dragMode = 'view';
  ['dView','dPhoto','dBrush'].forEach(id => $(id).setAttribute('aria-pressed', dragMode === {dView:'view',dPhoto:'photo',dBrush:'brush'}[id]));
  ['ledWarm','ledCold','ledColor'].forEach(id => $(id).setAttribute('aria-pressed', P.led === {ledWarm:'warm',ledCold:'cold',ledColor:'color'}[id]));
  const tree = P.view === 'tree';
  document.querySelector('.stage').classList.toggle('treeview', tree);
  $('treebar').hidden = !tree; $('brushbar').hidden = tree || dragMode !== 'brush';
  $('scaleNote').hidden = tree;
  $('brushR').value = P.brush; $('brushRO').textContent = P.brush + ' мм';
  $('toBrush').setAttribute('aria-pressed', dragMode === 'brush');
  sizeUI(); hint(); slotsUI();
  paintRoute();
}
function hint() {
  const n = photos.length, el = $('hint');
  let t = 'Тяните или ведите двумя пальцами: вращение. Щипок, колесо: ближе';
  if (P.view === 'tree') t = 'Тяните: обойти ёлку. Колесо или щипок: ближе';
  else if (dragMode === 'photo') t = n > 1 && sphereLike() ? `Фото ${sel + 1} подсвечено. Вбок: все фото по кругу, вверх-вниз: только оно. Щёлкните другое фото на шаре, чтобы взять его`
    : P.shape === 'cylinder' ? 'Тяните вбок: фото поворачивается по кругу' : 'Тяните фото по шару; колесо или щипок меняет размер окна';
  else if (dragMode === 'brush') t = 'Рисуйте по модели. Чтобы повернуть: «Крутить» или стрелки ← →';
  el.textContent = t; el.classList.toggle('must', dragMode !== 'view' && P.view !== 'tree');
}
function sizeUI() {
  const rd = round(), list = rd ? SIZES[P.shape] : WIDTHS, cur = rd ? P.diameter : P.width, box = $(rd ? 'dChips' : 'wChips');
  box.innerHTML = '';
  list.forEach(v => {
    const b = document.createElement('button'); b.textContent = (rd ? 'Ø ' : '') + v; b.setAttribute('aria-pressed', v === cur);
    b.addEventListener('click', () => { setSize(v); }); box.appendChild(b);
  });
  $('sizeOut').textContent = rd ? `Ø ${cur} мм` + (P.shape === 'cylinder' ? ' внутри' : '') : `ширина ${cur} мм`;
}
function setSize(v) {
  if (round()) { P.diameter = v; $('diameter').value = v; } else { P.width = v; $('width').value = v; }
  sizeUI(); save(); schedule();
}
function paintRoute() {
  const w = $('wedge'); let h = '';
  const L = Math.log(14);
  for (let i = 0; i < 6; i++) {
    const b = 1 - i / 5, g = Math.round(b * 255);
    const t = P.curve === 'linear' ? P.tMax - b * (P.tMax - P.tMin)
      : P.tMin + (P.tMax - P.tMin) * (-Math.log(1 / 14 + (13 / 14) * Math.pow(b, 2.2)) / L);
    h += `<span style="background:rgb(${g},${g},${g});color:${b > 0.5 ? '#17191b' : '#f4f5f2'}">${mm(t)}</span>`;
  }
  w.innerHTML = h;
  const done = [photos.length > 0, photos.length > 0, !!mesh, paint.ver > 0 || saved, saved];
  const now = done.indexOf(false);
  document.querySelectorAll('#route li').forEach((li, i) => li.dataset.st = done[i] ? 'done' : i === now ? 'now' : 'next');
  $('pCount').textContent = photos.length ? `${photos.length} из 4` : '';
}

// ---------- фото
function toGray(source) {
  const max = 1600, s = Math.min(1, max / Math.max(source.width, source.height));
  const w = Math.max(1, Math.round(source.width * s)), h = Math.max(1, Math.round(source.height * s));
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.drawImage(source, 0, 0, w, h);
  const px = g.getImageData(0, 0, w, h).data, data = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) data[i] = (0.299 * px[i*4] + 0.587 * px[i*4+1] + 0.114 * px[i*4+2]) / 255;
  return {full: {w, h, data}, url: c.toDataURL('image/jpeg', 0.85)};
}
function addPhoto(source, name, meta) {
  if (photos.length >= 4) { msg('Можно до 4 фото.'); return; }
  const g = toGray(source);
  photos.push({name, meta, full: g.full, url: g.url, crop: {x: 0, y: 0, w: 1, h: 1}});
  sel = photos.length - 1;
  drawPhotos(); fill(); schedule(); store();
}
// кадр фото; одинаковый кадр не пересчитывается (иначе ядро заново размывает фото на каждом кадре перетаскивания)
function cropped(ph) {
  const key = JSON.stringify(ph.crop);
  if (ph._c && ph._c.key === key && ph._c.src === ph.full) return ph._c.img;
  const {w, h, data} = ph.full, c = ph.crop;
  const x0 = Math.round(c.x * w), y0 = Math.round(c.y * h), cw = Math.max(8, Math.round(c.w * w)), ch = Math.max(8, Math.round(c.h * h));
  let img;
  if (x0 === 0 && y0 === 0 && cw >= w && ch >= h) img = ph.full;
  else { const out = new Float32Array(cw * ch); for (let y = 0; y < ch; y++) out.set(data.subarray((y0 + y) * w + x0, (y0 + y) * w + x0 + cw), y * cw); img = {w: cw, h: ch, data: out}; }
  ph._c = {key, img, src: ph.full};
  return img;
}
function drawPhotos(noBuild) {
  const box = $('photos'), add = $('drop');
  box.querySelectorAll('.ph').forEach(b => b.remove());
  photos.forEach((ph, i) => {
    const w = document.createElement('div'); w.className = 'ph';
    const b = document.createElement('button'); b.className = 'pick';
    b.setAttribute('aria-pressed', i === sel); b.setAttribute('aria-label', 'Выбрать фото ' + (i + 1));
    const im = document.createElement('img'); im.src = ph.url; im.alt = '';
    const n = document.createElement('b'); n.textContent = i + 1;
    b.append(im, n);
    b.addEventListener('click', () => { sel = i; drawPhotos(true); recolor(); hint(); if (round() && renderer && P.view !== 'tree') lookAt(i); });
    const x = document.createElement('button'); x.className = 'x';
    x.setAttribute('aria-label', 'Удалить фото ' + (i + 1)); x.title = 'Удалить фото';
    x.innerHTML = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8"/></svg>';
    x.addEventListener('click', () => delPhoto(i));
    w.append(b, x);
    box.insertBefore(w, add);
  });
  add.setAttribute('aria-disabled', photos.length >= 4);
  try { lookLabel(); } catch (_) {}
  const ph = photos[sel];
  $('cropWrap').hidden = !ph; $('photoDel').disabled = !ph; $('cropReset').disabled = !ph;
  $('delLab').textContent = photos.length > 1 ? 'Удалить фото ' + (sel + 1) : 'Удалить фото';
  if (!ph) { $('meta').textContent = ''; return; }
  $('cropImg').src = ph.url;
  $('meta').innerHTML = '<span><b></b></span> <span><b></b></span>';
  const bs = $('meta').querySelectorAll('b'); bs[0].textContent = ph.meta[0]; bs[1].textContent = ph.meta[1];
  placeCrop();
  if (!noBuild) schedule();
}
function placeCrop() {
  const ph = photos[sel]; if (!ph) return;
  const c = ph.crop, box = $('cropBox');
  box.style.left = c.x * 100 + '%'; box.style.top = c.y * 100 + '%'; box.style.width = c.w * 100 + '%'; box.style.height = c.h * 100 + '%';
}
{
  let st = null;
  $('cropIn').addEventListener('pointerdown', e => {
    const ph = photos[sel]; if (!ph) return;
    e.preventDefault();
    st = {x: e.clientX, y: e.clientY, c: {...ph.crop}, rs: e.target.classList.contains('hd'), r: $('cropIn').getBoundingClientRect()};
    try { $('cropIn').setPointerCapture(e.pointerId); } catch (_) {}
  });
  $('cropIn').addEventListener('pointermove', e => {
    if (!st) return; const ph = photos[sel];
    const dx = (e.clientX - st.x) / st.r.width, dy = (e.clientY - st.y) / st.r.height, c = {...st.c};
    if (st.rs) { c.w = Math.max(0.1, Math.min(1 - c.x, st.c.w + dx)); c.h = Math.max(0.1, Math.min(1 - c.y, st.c.h + dy)); }
    else { c.x = Math.max(0, Math.min(1 - c.w, st.c.x + dx)); c.y = Math.max(0, Math.min(1 - c.h, st.c.y + dy)); }
    ph.crop = c; placeCrop(); dragging = true; schedule();
  });
  const end = () => { if (st) { st = null; dragging = false; schedule(); store(); } };
  $('cropIn').addEventListener('pointerup', end); $('cropIn').addEventListener('pointercancel', end);
}
$('cropReset').addEventListener('click', () => { if (!photos[sel]) return; photos[sel].crop = {x: 0, y: 0, w: 1, h: 1}; placeCrop(); schedule(); store(); });
$('photoDel').addEventListener('click', () => delPhoto(sel));
function delPhoto(i) {
  photos.splice(i, 1); P.vShifts.splice(i, 1); P.vShifts.push(0);
  if (sel >= photos.length) sel = Math.max(0, photos.length - 1); else if (i < sel) sel--;
  drawPhotos(true); fill(); store();
  if (!photos.length) { mesh = null; items[cur].est = null; clearScene(); $('stats').textContent = ''; $('goInfo').textContent = ''; $('ecoInfo').textContent = ''; paintRoute(); renderOrder(); }
  else schedule();
}
function sampleImage() {
  const c = document.createElement('canvas'); c.width = 1200; c.height = 800;
  const g = c.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, 800); sky.addColorStop(0, '#f6f6f6'); sky.addColorStop(1, '#8a8a8a');
  g.fillStyle = sky; g.fillRect(0, 0, 1200, 800);
  g.fillStyle = '#ffffff'; for (let i = 0; i < 90; i++) { g.globalAlpha = 0.5 + Math.random() * 0.5; g.fillRect(Math.random() * 1200, Math.random() * 380, 3, 3); }
  g.globalAlpha = 1;
  g.fillStyle = '#c8c8c8'; g.beginPath(); g.arc(950, 200, 98, 0, 7); g.fill();
  g.fillStyle = '#ebebeb'; g.beginPath(); g.arc(912, 186, 96, 0, 7); g.fill();
  g.fillStyle = '#5a5a5a'; g.beginPath(); g.moveTo(0, 620); g.lineTo(250, 360); g.lineTo(380, 470); g.lineTo(520, 280); g.lineTo(700, 470); g.lineTo(860, 360); g.lineTo(1200, 600); g.lineTo(1200, 800); g.lineTo(0, 800); g.fill();
  g.fillStyle = '#2a2a2a'; g.beginPath(); g.moveTo(0, 700); g.lineTo(300, 560); g.lineTo(560, 650); g.lineTo(840, 540); g.lineTo(1200, 690); g.lineTo(1200, 800); g.lineTo(0, 800); g.fill();
  g.fillStyle = '#f2f2f2'; g.beginPath(); g.moveTo(470,332); g.lineTo(520,280); g.lineTo(572,328); g.lineTo(540,318); g.lineTo(520,338); g.lineTo(496,322); g.fill();
  g.fillStyle = '#1a1a1a'; g.font = '700 150px "Golos Text", sans-serif'; g.fillText('ЛИТО', 80, 210);
  addPhoto(c, 'пример', ['пример', '1200 × 800 px']);
}
function loadFiles(list) {
  [...list].slice(0, 4 - photos.length).forEach(f => {
    if (!f.type.startsWith('image/')) { msg('Это не картинка: ' + f.name); return; }
    const img = new Image();
    img.onload = () => { addPhoto(img, f.name.replace(/\.[^.]+$/, '').replace(/[^\wа-яё-]+/gi, '_').slice(0, 24) || 'foto', [`${img.naturalWidth} × ${img.naturalHeight} px`, `${Math.round(f.size / 1024)} КБ`]); URL.revokeObjectURL(img.src); };
    img.onerror = () => msg('Не удалось открыть ' + f.name);
    img.src = URL.createObjectURL(f);
  });
  if (list.length > 4 - photos.length) msg('Можно до 4 фото, лишние не добавлены.');
}

function params(q, p0, cnt) {
  const base = p0 || P, n = p0 ? (cnt || 1) : photos.length;
  const p = {...base, ...Q[q || base.quality]};
  if (base.shape === 'cylinder') p.frame = base.frameC;
  if (n > 1 && p.mode === 'wrap') p.mode = 'window';
  // гирлянда внутри: крышка обязательна, в ней прорезь под провод
  if (base.shape === 'ornament' && base.light === 'garland') { p.lid = true; p.holeD = Math.max(p.holeD || 0, 30); p.wireSlot = 3.5; }
  else p.wireSlot = 0;
  return p;
}
function msg(t) { $('msg').textContent = t; }

// ---------- 3D
const canvas = $('view');
let renderer = null, scene, camera, group, obj = null, lidObj = null, coin = null, grid = null, proxies = [], ring = null;
let rotX = 0.3, rotY = 0, dist = 3.1, size = 100, auto = !calm, aim = null, spinN = 0, T = null;
function photoAngle(k) {
  const n = Math.max(1, photos.length), r = (P.rot || 0) * Math.PI / 180;
  return -(r + k * 2 * Math.PI / n);
}
function nearestPhoto() {
  const n = Math.max(1, photos.length); let best = 0, bd = 9;
  for (let k = 0; k < n; k++) {
    let d = ((rotY - photoAngle(k)) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI;
    if (Math.abs(d) < bd) { bd = Math.abs(d); best = k; }
  }
  return {k: best, d: bd};
}
function lookAt(k) {
  const n = Math.max(1, photos.length); k = ((k % n) + n) % n;
  let t = photoAngle(k), d = ((t - rotY) % (2 * Math.PI) + 3 * Math.PI) % (2 * Math.PI) - Math.PI;
  auto = false; aim = {y: rotY + d, x: 0.12};
  if (calm) { rotY = aim.y; rotX = aim.x; aim = null; draw(); }
  lookLabel();
}
function lookStep(s) {
  const n = photos.length;
  if (n > 1) { const {k, d} = nearestPhoto(); lookAt(d < 0.2 ? k + s : (s > 0 ? k + 1 : k)); return; }
  auto = false; aim = {y: (aim ? aim.y : rotY) - s * Math.PI / 2, x: 0.12};
  if (calm) { rotY = aim.y; rotX = aim.x; aim = null; draw(); }
}
function lookLabel() {
  const el = $('lookLab'); if (!el) return;
  const n = photos.length, y = aim ? aim.y : rotY;
  if (!n) { el.textContent = 'Нет фото'; el.classList.remove('on'); return; }
  const keep = rotY; rotY = y; const {k, d} = nearestPhoto(); rotY = keep;
  const on = d < 0.2;
  el.textContent = on ? (n > 1 ? `Фото ${k + 1} из ${n}` : 'Фото спереди') : (n > 1 ? 'К фото ' + (k + 1) : 'К фото');
  el.classList.toggle('on', on);
}

// куда на модели попал указатель
const ray = () => new THREE.Raycaster();
function hitAt(e, targets) {
  if (!renderer || !obj) return null;
  const r = canvas.getBoundingClientRect(), rc = ray();
  rc.setFromCamera({x: (e.clientX - r.left) / r.width * 2 - 1, y: -((e.clientY - r.top) / r.height) * 2 + 1}, camera);
  const h = rc.intersectObjects(targets || (proxies.length ? proxies : [obj]), false)[0];
  if (!h) return null;
  const local = obj.worldToLocal(h.point.clone());
  return {h, local, loop: h.object.userData.part === 'loop'};
}
// какое фото под указателем (на шаре — по долготе сектора)
function photoUnder(e) {
  const hit = hitAt(e, proxies.filter(p => p.userData.part !== 'loop'));
  if (!hit || !mesh) return -1;
  const n = photos.length; if (n < 2 || !sphereLike()) return 0;
  const phi = Math.atan2(hit.local.y, hit.local.x), A = 2 * Math.PI / n, rot = (P.rot || 0) * Math.PI / 180;
  return ((Math.round((phi + Math.PI / 2 - rot) / A) % n) + n) % n;
}
function movePhoto(dx, dy) {
  const k = P.shape === 'cylinder' ? 0.5 : 0.35;
  P.rot = ((Math.round(P.rot + dx * k) + 540) % 360) - 180;
  if (sphereLike()) {
    if (photos.length > 1) P.vShifts[sel] = Math.max(-60, Math.min(60, Math.round((P.vShifts[sel] || 0) - dy * 0.3)));
    else P.vShift = Math.max(-60, Math.min(60, Math.round(P.vShift - dy * 0.3)));
  }
  ['rot', 'vShift'].forEach(k => { $(k).value = P[k]; $(k + 'O').textContent = ranges[k](P[k]); });
  schedule();
}
let stroke = false, recolorQ = false, lastDir = null;
function brushAt(e) {
  const hit = hitAt(e); if (!hit) return false;
  if (hit.loop) paint.loop = brushSlot;
  else {
    const c = Paint.centerOf(mesh, P.shape), d = [hit.local.x - c[0], hit.local.y - c[1], hit.local.z - c[2]];
    const len = Math.hypot(d[0], d[1], d[2]) || 1;
    if (!paint.map) { if (brushSlot === 0) return true; paint.map = Paint.newMap(); }
    const ang = P.brush / len;
    // быстрый мазок: заполняем промежуток между точками, чтобы линия шла без пропусков
    if (lastDir) {
      const u = d.map(v => v / len), cos = Math.max(-1, Math.min(1, u[0] * lastDir[0] + u[1] * lastDir[1] + u[2] * lastDir[2]));
      const gap = Math.acos(cos), steps = Math.min(40, Math.floor(gap / (ang * 0.5)));
      for (let i = 1; i < steps; i++) { const t = i / steps; Paint.stamp(paint.map, [lastDir[0] * (1 - t) + u[0] * t, lastDir[1] * (1 - t) + u[1] * t, lastDir[2] * (1 - t) + u[2] * t], ang, brushSlot); }
    }
    Paint.stamp(paint.map, d, ang, brushSlot);
    lastDir = d.map(v => v / len);
  }
  if (!recolorQ) { recolorQ = true; requestAnimationFrame(() => { recolorQ = false; recolor(); }); }
  return true;
}
function showRing(e) {
  if (!ring) return;
  const hit = dragMode === 'brush' && P.view !== 'tree' ? hitAt(e) : null;
  ring.visible = !!hit;
  if (hit) {
    const n = hit.h.face ? hit.h.face.normal.clone().transformDirection(hit.h.object.matrixWorld) : new THREE.Vector3(0, 0, 1);
    ring.position.copy(hit.h.point).addScaledVector(n, 0.4);
    ring.lookAt(hit.h.point.clone().add(n));
    ring.scale.setScalar(P.brush);
    const c = Paint.byId[paint.slots[brushSlot]] || Paint.CAT[0];
    ring.material.color.setRGB(...(brushSlot === 0 && paint.slots.length > 1 ? [1, 1, 1] : c.rgb.map(v => Math.min(1, v + 0.15))));
  }
  draw();
}

function init3d() {
  if (!window.THREE) { msg('3D-превью не загрузилось (нет интернета?), но файл скачать можно.'); return; }
  renderer = new THREE.WebGLRenderer({canvas, antialias: true});
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  renderer.setClearColor(0x1e2023);
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(35, 1, 1, 10000);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x303236, 0.7));
  const d = new THREE.DirectionalLight(0xffffff, 0.8); d.position.set(1, 1.2, 1.5); scene.add(d);
  group = new THREE.Group(); scene.add(group);
  coin = makeCoin(); group.add(coin);
  ring = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 40), new THREE.MeshBasicMaterial({color: 0xffffff, side: THREE.DoubleSide, depthTest: false, transparent: true, opacity: 0.9}));
  ring.visible = false; ring.renderOrder = 5; scene.add(ring);
  try { T = TreeScene(THREE); } catch (e) { T = null; }
  const ro = new ResizeObserver(draw); ro.observe(canvas);
  const pts = new Map(); let pinch = 0;
  canvas.addEventListener('pointerdown', e => {
    pts.set(e.pointerId, [e.clientX, e.clientY]); auto = false; aim = null;
    try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
    if (P.view === 'tree' || pts.size > 1) return;
    if (dragMode === 'photo') {
      const k = photoUnder(e);
      if (k >= 0 && k !== sel && k < photos.length) { sel = k; drawPhotos(true); recolor(); hint(); }
      dragging = true;
    } else if (dragMode === 'brush') { lastDir = null; stroke = brushAt(e); }
  });
  canvas.addEventListener('pointermove', e => {
    const prev = pts.get(e.pointerId);
    if (!prev) { if (dragMode === 'brush') showRing(e); return; }
    const dx = e.clientX - prev[0], dy = e.clientY - prev[1];
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2) {
      const [a, b] = [...pts.values()], dd = Math.hypot(a[0] - b[0], a[1] - b[1]);
      if (pinch) scaleBy(pinch / dd);
      pinch = dd; return;
    }
    if (P.view === 'tree') { if (T) T.orbit(dx, dy); return; }
    if (dragMode === 'photo') { movePhoto(dx, dy); return; }
    if (dragMode === 'brush') { if (stroke) brushAt(e); showRing(e); return; }
    rotY += dx * 0.008; rotX = Math.max(-1.2, Math.min(1.4, rotX + dy * 0.008)); draw(); lookLabel();
  });
  const up = (e) => {
    pts.delete(e.pointerId); if (pts.size < 2) pinch = 0;
    if (!pts.size && dragging) { dragging = false; save(); schedule(); }
    if (!pts.size && stroke) { stroke = false; paint.ver++; afterPaint(); }
  };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('pointerleave', () => { if (ring && ring.visible) { ring.visible = false; draw(); } });
  canvas.addEventListener('wheel', e => {
    e.preventDefault();
    const mouse = e.deltaMode !== 0 || (e.deltaX === 0 && e.wheelDeltaY && Math.abs(e.wheelDeltaY) % 120 === 0 && Math.abs(e.deltaY) >= 50);
    if (P.view === 'tree') { if (e.ctrlKey || mouse) T && T.zoom(1 + (e.ctrlKey ? e.deltaY * 0.01 : e.deltaY * 0.001)); else T && T.orbit(-e.deltaX, -e.deltaY); return; }
    if (e.ctrlKey || mouse) {
      scaleBy(1 + (e.ctrlKey ? e.deltaY * 0.01 : e.deltaY * 0.001));
      if (dragMode === 'photo') { clearTimeout(wheelT); dragging = true; wheelT = setTimeout(() => { dragging = false; save(); schedule(); }, 400); }
      return;
    }
    auto = false; aim = null;
    if (dragMode === 'photo') { dragging = true; movePhoto(-e.deltaX, -e.deltaY); clearTimeout(wheelT); wheelT = setTimeout(() => { dragging = false; save(); schedule(); }, 400); return; }
    rotY -= e.deltaX * 0.006; rotX = Math.max(-1.2, Math.min(1.4, rotX - e.deltaY * 0.006)); draw(); lookLabel();
  }, {passive: false});
  canvas.addEventListener('keydown', e => {
    if (P.view === 'tree') { if (e.key.startsWith('Arrow')) { e.preventDefault(); T && T.orbit(e.key === 'ArrowLeft' ? 40 : e.key === 'ArrowRight' ? -40 : 0, e.key === 'ArrowUp' ? 30 : e.key === 'ArrowDown' ? -30 : 0); } return; }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); if (round() && dragMode !== 'brush') lookStep(e.key === 'ArrowRight' ? 1 : -1); else { auto = false; rotY += e.key === 'ArrowRight' ? 0.3 : -0.3; draw(); } }
    else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); auto = false; rotX = Math.max(-1.2, Math.min(1.4, rotX + (e.key === 'ArrowDown' ? 0.2 : -0.2))); draw(); }
    else if (e.key === '+' || e.key === '=' || e.key === '-') { e.preventDefault(); scaleBy(e.key === '-' ? 1.1 : 0.9); }
  });
  let tl = 0;
  const spin = (ts) => {
    if (P.view === 'tree') { draw(ts); }
    else if (aim) {
      rotY += (aim.y - rotY) * 0.14; rotX += (aim.x - rotX) * 0.14;
      if (Math.abs(aim.y - rotY) < 0.002 && Math.abs(aim.x - rotX) < 0.002) { rotY = aim.y; rotX = aim.x; aim = null; lookLabel(); }
      draw();
    } else if (auto && dragMode === 'view') {
      if (round()) { rotY += 0.004; if (++spinN % 20 === 0) lookLabel(); }
      else rotY = 0.55 * Math.sin(ts / 2200);
      draw();
    } else if (P.led === 'color' && P.view === 'glow' && obj && ts - tl > 40) { tl = ts; draw(); }
    requestAnimationFrame(spin);
  };
  requestAnimationFrame(spin);
}
let wheelT = 0;
function scaleBy(f) {
  if (P.view === 'tree') { T && T.zoom(f); return; }
  if (dragMode !== 'photo') { dist = Math.max(0.9, Math.min(6, dist * f)); draw(); return; }
  const k = P.shape === 'cylinder' ? 'cylSpan' : 'span', el = $(k);
  P[k] = Math.max(+el.min, Math.min(+el.max, Math.round(P[k] / f / 5) * 5 || P[k]));
  if (P.shape !== 'cylinder' && P.mode === 'wrap') P.mode = 'window';
  el.value = P[k]; $(k + 'O').textContent = ranges[k](P[k]); fill(); schedule();
}
function ledRGB(now) {
  if (P.led === 'cold') return [0.82, 0.9, 1];
  if (P.led === 'color') { const c = new THREE.Color().setHSL(((now || performance.now()) / 1000 * 0.07) % 1, 0.85, 0.62); return [c.r, c.g, c.b]; }
  return [1, 0.86, 0.64];
}
function draw(ts) {
  if (!renderer) return;
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  if (canvas.width !== Math.round(w * renderer.getPixelRatio())) renderer.setSize(w, h, false);
  if (P.view === 'tree' && T) {
    T.camera.aspect = w / h; T.camera.updateProjectionMatrix();
    T.tick(ts || performance.now()); renderer.render(T.scene, T.camera); return;
  }
  camera.aspect = w / h; camera.updateProjectionMatrix();
  const cx = coin && coin.userData.R ? coin.userData.R * 0.3 : 0;
  camera.position.set(cx, size * 0.15, size * dist); camera.lookAt(cx, 0, 0);
  group.rotation.set(rotX, rotY, 0);
  if (coin && coin.userData.R) {          // монета стоит справа от модели и не крутится вместе с ней
    const c = Math.cos(-rotY), s = Math.sin(-rotY), R = coin.userData.R, z = coin.userData.z;
    coin.position.set(R * c + z * s, coin.userData.y, -R * s + z * c); coin.rotation.y = -rotY - 0.25;
  }
  if (obj && P.view === 'glow') obj.material.color.setRGB(...ledRGB(ts));
  renderer.render(scene, camera);
}
function clearScene() {
  if (!renderer) return;
  [obj, lidObj, grid].forEach(o => { if (!o) return; o.parent && o.parent.remove(o); o.traverse(q => { if (q.geometry) q.geometry.dispose(); if (q.material) q.material.dispose(); }); });
  if (holder) group.remove(holder);
  obj = lidObj = grid = null; proxies = []; holder = null;
  draw();
}
// монета 100 ₸ рядом с моделью для масштаба (Ø 24,5 мм)
function makeCoin() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const g = c.getContext('2d');
  const rg = g.createRadialGradient(118, 110, 20, 128, 128, 128); rg.addColorStop(0, '#e6e8ea'); rg.addColorStop(1, '#9fa4a8');
  g.fillStyle = rg; g.beginPath(); g.arc(128, 128, 127, 0, 7); g.fill();
  const gg = g.createRadialGradient(115, 112, 10, 128, 128, 84); gg.addColorStop(0, '#f1d98e'); gg.addColorStop(1, '#b58f3c');
  g.fillStyle = gg; g.beginPath(); g.arc(128, 128, 84, 0, 7); g.fill();
  g.strokeStyle = '#8c949a'; g.lineWidth = 3; g.beginPath(); g.arc(128, 128, 118, 0, 7); g.stroke();
  g.translate(128, 128); g.rotate(-Math.PI / 2); g.translate(-128, -128);
  g.fillStyle = '#6e531c'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 70px "Golos Text", sans-serif'; g.fillText('100', 128, 120);
  g.font = '600 20px "Golos Text", sans-serif'; g.fillText('ТЕҢГЕ', 128, 168);
  const tex = new THREE.CanvasTexture(c);
  const side = new THREE.MeshStandardMaterial({color: 0xc9cdd1, roughness: 0.4, metalness: 0.2});
  const face = new THREE.MeshStandardMaterial({map: tex, roughness: 0.45, metalness: 0.1});
  const m = new THREE.Mesh(new THREE.CylinderGeometry(12.25, 12.25, 1.9, 64), [side, face, face]);
  m.rotation.order = 'YXZ'; m.rotation.x = Math.PI / 2;      // ребром на сетке, лицом к зрителю
  const holderC = new THREE.Group(); holderC.add(m); m.position.y = 12.25;
  return holderC;
}
function geom(m) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(m.pos.slice(), 3));
  geo.setIndex(new THREE.BufferAttribute(m.idx, 1));
  geo.computeVertexNormals();
  return geo;
}
// цвета вершин: свет сквозь стенку × цвет пластика (или просто цвет пластика)
let curVS = null;
function colorsFor(m, pt, view, shape, hl) {
  const vs = Paint.slotsOf(m, pt, shape), n = vs.length, col = new Float32Array(n * 3);
  const tints = pt.slots.map(id => Paint.tint(id)), rgbs = pt.slots.map(id => (Paint.byId[id] || Paint.CAT[0]).rgb);
  if (view !== 'plain') {
    const k = Math.log(m.info.range || 14) / (m.info.tMax - m.info.tMin);
    for (let i = 0; i < n; i++) {
      const tr = Math.exp(-k * Math.max(0, m.thick[i] - m.info.tMin) / 2.2), t = tints[vs[i]] || tints[0];
      col[i*3] = tr * t[0]; col[i*3+1] = tr * t[1]; col[i*3+2] = tr * t[2];
    }
  } else for (let i = 0; i < n; i++) { const c = rgbs[vs[i]] || rgbs[0]; col[i*3] = c[0] * 0.95; col[i*3+1] = c[1] * 0.95; col[i*3+2] = c[2] * 0.95; }
  if (hl >= 0 && m.photoOf) for (let i = 0; i < n; i++) if (m.photoOf[i] === hl) {   // подсветка фото, которое двигаете
    col[i*3] = col[i*3] * 0.55 + 0.45 * 1; col[i*3+1] = col[i*3+1] * 0.55 + 0.45 * 0.62; col[i*3+2] = col[i*3+2] * 0.55 + 0.45 * 0.2;
  }
  return {col, vs};
}
let holder = null;
function showMesh(m) {
  if (!renderer) return;
  const hl = dragMode === 'photo' && photos.length > 1 && sphereLike() ? sel : -1;
  const {col, vs} = colorsFor(m, paint, P.view, P.shape, hl); curVS = vs;
  const glow = P.view !== 'plain';
  // та же сетка (тянете фото): обновляем вершины на месте, без пересоздания
  if (obj && obj.geometry.attributes.position.count === m.pos.length / 3 && obj.geometry.index.count === m.idx.length && obj.userData.glow === glow && obj.userData.shape === P.shape) {
    const g = obj.geometry;
    g.attributes.position.array.set(m.pos); g.attributes.position.needsUpdate = true;
    g.attributes.color.array.set(col); g.attributes.color.needsUpdate = true;
    g.computeVertexNormals(); g.computeBoundingSphere();
  } else {
    clearScene();
    const geo = geom(m); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mat = glow ? new THREE.MeshBasicMaterial({vertexColors: true, side: THREE.DoubleSide}) : new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.55, metalness: 0});
    obj = new THREE.Mesh(geo, mat); obj.userData = {glow, shape: P.shape};
    holder = new THREE.Group(); holder.rotation.x = -Math.PI / 2; holder.add(obj);
    group.add(holder);
  }
  const [sx, sy, sz] = m.info.size;
  size = Math.max(sx, sy, sz, 40);
  obj.position.z = -sz / 2;
  // невидимые простые тела, по которым быстро ищется точка кисти и фото
  proxies.forEach(p => { obj.remove(p); p.geometry.dispose(); }); proxies = [];
  const inv = new THREE.MeshBasicMaterial({visible: false, side: THREE.DoubleSide});
  if (sphereLike()) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(P.diameter / 2, 48, 32), inv); s.position.set(0, 0, m.info.zc); s.rotation.x = Math.PI / 2; obj.add(s); proxies.push(s);
  } else if (P.shape === 'cylinder') {
    const r = P.diameter / 2 + P.tMax, c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, sz, 64, 1, true), inv); c.rotation.x = Math.PI / 2; c.position.z = sz / 2; obj.add(c); proxies.push(c);
  }
  const lp = (m.info.parts || []).find(p => p.name === 'loop');
  if (lp && proxies.length) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(m.pos, 3));
    g.setIndex(new THREE.BufferAttribute(m.idx.slice(lp.t0 * 3, lp.t1 * 3), 1));
    const l = new THREE.Mesh(g, inv); l.userData.part = 'loop'; obj.add(l); proxies.push(l);
  }
  if (!proxies.length) proxies = [obj];
  if (lidObj) { lidObj.parent.remove(lidObj); lidObj.geometry.dispose(); lidObj.material.dispose(); lidObj = null; }
  let low = -sz / 2;
  if (m.lid) {
    const lc = (Paint.byId[paint.slots[paint.lid]] || Paint.CAT[0]).rgb;
    lidObj = new THREE.Mesh(geom(m.lid), new THREE.MeshStandardMaterial({color: new THREE.Color(lc[0] * 0.88, lc[1] * 0.88, lc[2] * 0.88), roughness: 0.6}));
    const lh = m.lid.info.size[2];
    lidObj.position.z = -sz / 2 - lh - size * 0.08; holder.add(lidObj);
    low = lidObj.position.z;
  }
  // сетка с клеткой 1 см и монета 100 ₸
  if (!grid || grid.userData.n !== Math.ceil(size * 2.4 / 10)) {
    if (grid) { group.remove(grid); grid.geometry.dispose(); grid.material.dispose(); }
    const n = Math.ceil(size * 2.4 / 10); grid = new THREE.GridHelper(n * 10, n, 0x4a4d52, 0x2c2e32); grid.userData.n = n; group.add(grid);
  }
  grid.position.y = low - 0.2;
  coin.userData = {R: Math.max(sx, sy) / 2 + 24, y: low, z: Math.max(sx, sy) * 0.15};
  draw();
}
function recolor() {
  if (!mesh || !obj) return;
  const hl = dragMode === 'photo' && photos.length > 1 && sphereLike() ? sel : -1;
  const {col, vs} = colorsFor(mesh, paint, P.view, P.shape, hl); curVS = vs;
  const a = obj.geometry.attributes.color;
  if (a && a.array.length === col.length) { a.array.set(col); a.needsUpdate = true; }
  if (lidObj) { const lc = (Paint.byId[paint.slots[paint.lid]] || Paint.CAT[0]).rgb; lidObj.material.color.setRGB(lc[0] * 0.88, lc[1] * 0.88, lc[2] * 0.88); }
  draw();
}
function afterPaint() { estimateCur(); renderOrder(); slotsUI(); paintRoute(); store(); treeSync(); }

function stats(m) {
  const info = m.info;
  const f = (v) => typeof v === 'number' ? mm(v) + ' мм' : v;
  const s = [['Габариты', info.size.map(v => v.toFixed(0)).join(' × ') + ' мм'], ...info.extra.map(([a, b]) => [a, f(b)]),
    ['Пластик', `≈ ${Math.round(info.grams)} г PLA` + (m.lid ? ` + крышка ${Math.round(m.lid.info.grams)} г` : '')],
    ['Файл', fileLine(m)]];
  $('stats').innerHTML = s.map(() => '<div><span></span><b></b></div>').join('');
  $('stats').querySelectorAll('div').forEach((d, i) => { d.children[0].textContent = s[i][0]; d.children[1].textContent = s[i][1]; });
  const is3 = P.fmt === '3mf';
  $('saveLid').hidden = !m.lid;
  $('fmtLab').textContent = is3 ? '3MF для Bambu' : 'STL';
  $('fmtNote').textContent = is3
    ? 'Один файл на весь заказ: шары, крышки, цвета и блокировщик поддержек, разложено по пластинам A1. Настройки Bambu Lab A1 0,4 + PLA Basic: слой 0,12, 6 стенок, 100%, 60/100 мм/с.'
    : 'STL без настроек и без цветов, только этот шар: настройки придётся выставить в слайсере вручную (см. ниже).';
  goLabel();
}
function goLabel() {
  const n = items.filter(it => it.photos.length).reduce((s, it) => s + it.qty, 0);
  $('goLab').textContent = orderReady ? (n > 1 ? `Оформить заказ: ${n} шт.` : 'Оформить заказ') : (n > 1 ? `Скачать заказ: ${n} шт.` : 'Скачать для Bambu');
}
const triBytes3mf = 9;
function fileMB(m) { const t = m.info.tris + (m.lid ? m.lid.info.tris : 0); return P.fmt === '3mf' ? (t * triBytes3mf + 40000) / 1e6 : m.info.bytes / 1e6; }
function fileLine(m) {
  const t = Math.round(m.info.tris / 1000) + ' тыс. треуг.';
  return P.fmt === '3mf' ? `${t}, 3MF ≈ ${mm(fileMB(m))} МБ` : `${t}, STL ${mm(m.info.bytes / 1e6)} МБ`;
}

// перестройка: пока тянете — каждый кадр и грубой сеткой, потом — начисто
let timer = 0, rafQ = false;
function schedule() {
  clearTimeout(timer);
  if (dragging) { if (!rafQ) { rafQ = true; requestAnimationFrame(() => { rafQ = false; update(); }); } return; }
  timer = setTimeout(update, 160);
}
function update() {
  if (!photos.length) return;
  saved = false;
  try {
    mesh = LithoCore.build(photos.map(cropped), params(dragging ? 'drag' : P.quality));
    if (P.view !== 'tree') showMesh(mesh);
    stats(mesh); msg('');
    if (!dragging) { estimateCur(); renderOrder(); treeSync(); }
  } catch (e) { mesh = null; $('goInfo').textContent = ''; msg(e.message); }
  paintRoute();
}
function estimateCur() {
  if (!mesh) return;
  const vs = curVS && curVS.length === mesh.pos.length / 3 ? curVS : Paint.slotsOf(mesh, paint, P.shape);
  items[cur].est = Price.estimate(mesh, vs, {sphere: sphereLike(), lidSlot: P.lid && sphereLike() ? paint.lid : 0});
  items[cur].shape = P.shape;
}

// ---------- цвета
function slotsUI() {
  const box = $('slots'); box.innerHTML = '';
  paint.slots.forEach((id, i) => {
    const c = Paint.byId[id] || Paint.CAT[0];
    const b = document.createElement('button'); b.className = 'slot'; b.setAttribute('aria-pressed', i === brushSlot);
    b.innerHTML = '<i></i><span><b></b><small></small></span>';
    b.querySelector('i').style.background = c.hex;
    b.querySelector('b').textContent = c.ru; b.querySelector('small').textContent = i === 0 ? 'основной' : 'цвет ' + (i + 1);
    b.title = 'Bambu PLA Basic ' + c.en;
    b.addEventListener('click', () => { brushSlot = i; slotsUI(); catalogUI(); });
    box.appendChild(b);
    if (i > 0) {
      const x = document.createElement('button'); x.className = 'slotx'; x.setAttribute('aria-label', 'Убрать цвет ' + c.ru);
      x.innerHTML = '<svg viewBox="0 0 12 12"><path d="M2 2l8 8M10 2l-8 8"/></svg>';
      x.addEventListener('click', () => removeSlot(i)); b.appendChild(x);
    }
  });
  if (paint.slots.length < 4) {
    const a = document.createElement('button'); a.className = 'slot addslot'; a.innerHTML = '<span><b>+ Цвет</b><small>до 4 на шар</small></span>';
    a.addEventListener('click', () => {
      const pref = ['gold', 'red', 'bambu-green', 'cobalt', 'silver', 'magenta'].find(id => !paint.slots.includes(id)) || 'gold';
      paint.slots.push(pref); brushSlot = paint.slots.length - 1; afterSlots();
    });
    box.appendChild(a);
  }
  const used = new Set(paint.slots); $('colCount').textContent = used.size > 1 ? `${used.size} цвета` : '1 цвет';
  // быстрые цвета на сцене
  const bb = $('bslots'); bb.innerHTML = '';
  paint.slots.forEach((id, i) => {
    const c = Paint.byId[id] || Paint.CAT[0], b = document.createElement('button');
    b.style.setProperty('--sw', c.hex); b.setAttribute('aria-pressed', i === brushSlot); b.title = c.ru; b.setAttribute('aria-label', 'Кисть: ' + c.ru);
    b.addEventListener('click', () => { brushSlot = i; slotsUI(); catalogUI(); }); bb.appendChild(b);
  });
  catalogUI();
}
function catalogUI() {
  const box = $('catalog');
  if (!box.children.length) Paint.CAT.forEach(c => {
    const b = document.createElement('button'); b.style.setProperty('--sw', c.hex); b.title = `${c.ru} (Bambu PLA Basic ${c.en})`; b.setAttribute('aria-label', c.ru); b.dataset.id = c.id;
    b.addEventListener('click', () => { paint.slots[brushSlot] = c.id; afterSlots(); });
    box.appendChild(b);
  });
  const id = paint.slots[brushSlot];
  box.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === id));
  const c = Paint.byId[id]; $('catName').textContent = c ? `Выбран для «${brushSlot === 0 ? 'основной' : 'цвет ' + (brushSlot + 1)}»: ${c.ru} · Bambu PLA Basic ${c.en}` : '';
}
function afterSlots() { slotsUI(); recolor(); paint.ver++; afterPaint(); }
function removeSlot(i) {
  paint.slots.splice(i, 1);
  if (paint.map) for (let k = 0; k < paint.map.length; k++) { const v = paint.map[k]; if (v === i) paint.map[k] = 0; else if (v > i) paint.map[k] = v - 1; }
  ['loop', 'lid'].forEach(k => { if (paint[k] === i) paint[k] = 0; else if (paint[k] > i) paint[k]--; });
  if (brushSlot >= paint.slots.length) brushSlot = paint.slots.length - 1;
  afterSlots();
}
$('custom').addEventListener('input', () => {
  const {c, dE} = Paint.nearest($('custom').value);
  paint.slots[brushSlot] = c.id; afterSlots();
  $('nearNote').textContent = dE < 6 ? `Есть в каталоге: ${c.ru}` : `Такого цвета в каталоге нет. Ближайший: ${c.ru} (${c.en})`;
});
$('toBrush').addEventListener('click', () => { if (P.view === 'tree') P.view = 'glow'; dragMode = dragMode === 'brush' ? 'view' : 'brush'; auto = false; if (dragMode === 'brush' && brushSlot === 0 && paint.slots.length > 1) brushSlot = 1; fill(); if (mesh) showMesh(mesh); $('view').scrollIntoView({block: 'nearest'}); });
$('fillBall').addEventListener('click', () => { paint.map = brushSlot === 0 ? null : Paint.newMap().fill(brushSlot); recolor(); paint.ver++; afterPaint(); });
$('fillLoop').addEventListener('click', () => { paint.loop = brushSlot; recolor(); paint.ver++; afterPaint(); });
$('fillLid').addEventListener('click', () => { paint.lid = brushSlot; recolor(); paint.ver++; afterPaint(); });
$('clearPaint').addEventListener('click', () => { paint.map = null; paint.loop = 0; paint.lid = 0; recolor(); paint.ver++; afterPaint(); });
$('brushR').addEventListener('input', () => { P.brush = +$('brushR').value; $('brushRO').textContent = P.brush + ' мм'; save(); });

// ---------- ёлка
const treeGeo = new Map();
function treeKey(it) {
  return JSON.stringify([it.P.shape, it.P.diameter, it.P.width, it.P.tMin, it.P.tMax, it.P.holeD, it.P.lid, it.P.loopD, it.P.rot, it.P.vShift, it.P.vShifts, it.P.span, it.P.mode, it.P.bg,
    it.P.contrast, it.P.light, it.P.brightness, it.P.smooth, it.P.invert, it.P.curve, it.P.arc, it.P.cylSpan, it.paint.slots, it.paint.ver, it.photos.map(p => p.url.length + ':' + JSON.stringify(p.crop))]);
}
function treeSync(animate) {
  if (!T || P.view !== 'tree') return;
  const list = [];
  items.forEach((it, i) => {
    if (!it.photos.length) return;
    const key = treeKey(it);
    let tg = treeGeo.get(it.id);
    if (!tg || tg.key !== key) {
      try {
        const m = LithoCore.build(it.photos.map(cropped), params('tree', it.P, it.photos.length));
        const geo = geom(m), {col} = colorsFor(m, it.paint, 'glow', it.P.shape, -1);
        geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
        if (tg) tg.geo.dispose();
        tg = {key, geo, size: m.info.size}; treeGeo.set(it.id, tg);
      } catch (e) { return; }
    }
    for (let q = 0; q < Math.min(it.qty, 3); q++)
      list.push({key: it.id + ':' + q, geo: tg.geo, size: tg.size, kind: it.P.shape === 'ornament' ? 'hang' : 'floor', garland: it.P.shape === 'ornament' && it.P.light === 'garland', current: i === cur && q === 0, isNew: !!(animate && (animate === true ? i === cur : animate === it.id))});
  });
  T.set(list);
}
$('treeWhole').addEventListener('click', () => { if (!T) return; T.setWhole(!T.whole); $('treeWhole').textContent = T.whole ? 'К своему шару' : 'Вся ёлка'; });
$('treeAgain').addEventListener('click', () => treeSync(true));
[['ledWarm', 'warm'], ['ledCold', 'cold'], ['ledColor', 'color']].forEach(([id, v]) => $(id).addEventListener('click', () => { P.led = v; T && T.setLed(v); fill(); save(); draw(); }));

// ---------- заказ и цена
function globalFilaments() {
  const ids = [];
  items.forEach(it => { if (!it.photos.length) return; it.paint.slots.forEach(id => { if (!ids.includes(id)) ids.push(id); }); });
  if (!ids.length) ids.push('jade-white');
  return ids;
}
function quoteFor(list) {
  const ids = globalFilaments();
  return Price.quote(list.map(it => ({est: it.est, qty: it.qty, gmap: it.paint.slots.map(id => Math.max(0, ids.indexOf(id))), extra: it.P.shape === 'ornament' ? (it.P.light === 'garland' ? 'garland' : 'ornament') : it.P.shape === 'sphere' ? 'lamp' : 'none'})), PS);
}
function renderOrder() {
  const money = Price.money, ids = globalFilaments();
  const q = quoteFor(items);
  const ul = $('cart'); ul.innerHTML = '';
  items.forEach((it, i) => {
    const li = document.createElement('li'); li.className = i === cur ? 'on' : '';
    const sz = ROUND.includes(it.P.shape) ? 'Ø' + it.P.diameter : it.P.width + ' мм';
    const cols = new Set(it.paint.slots).size;
    li.innerHTML = `<button class="ci" aria-label="Открыть"><span class="th"></span><span class="tx"><b></b><small></small></span></button>
      <span class="qty"><button aria-label="Меньше">−</button><output></output><button aria-label="Больше">+</button></span>
      <span class="pr"></span><button class="rm" aria-label="Убрать из заказа"><svg viewBox="0 0 12 12"><path d="M2 2l8 8M10 2l-8 8"/></svg></button>`;
    const th = li.querySelector('.th');
    if (it.photos[0]) th.style.backgroundImage = `url(${it.photos[0].url})`;
    th.style.setProperty('--sw', (Paint.byId[it.paint.slots[0]] || Paint.CAT[0]).hex);
    li.querySelector('b').textContent = `${i + 1}. ${TITLES[it.P.shape]} ${sz}`;
    li.querySelector('small').textContent = it.photos.length ? `${it.photos.length} фото · ${cols} ${cols > 1 ? 'цвета' : 'цвет'}` : 'нет фото';
    li.querySelector('output').textContent = it.qty;
    const p = q.per[i];
    li.querySelector('.pr').textContent = it.est && p && p.cost ? money(p.one) + (it.qty > 1 ? '/шт' : '') : '—';
    li.querySelector('.ci').addEventListener('click', () => switchTo(i));
    const [mn, pl] = li.querySelectorAll('.qty button');
    mn.addEventListener('click', () => { it.qty = Math.max(1, it.qty - 1); renderOrder(); store(); treeSync(); });
    pl.addEventListener('click', () => { it.qty = Math.min(20, it.qty + 1); renderOrder(); store(); treeSync(); });
    li.querySelector('.rm').addEventListener('click', () => removeItem(i));
    li.querySelector('.rm').hidden = items.length < 2;
    ul.appendChild(li);
  });
  const T0 = q.total, pcs = items.filter(it => it.est).reduce((s, it) => s + it.qty, 0);
  $('orderCount').textContent = pcs ? `${pcs} шт.` : '';
  const rows = [
    ['Пластик', `${Math.round(T0.g + T0.purge)} г` + (T0.purge >= 1 ? ` (из них ${Math.round(T0.purge)} г на промывку)` : '')],
    ['Печать', `≈ ${Price.hm(T0.min)}` + (T0.plates > 1 ? `, ${T0.plates} пластины` : '')],
    ['Смен цвета', T0.changes ? `${T0.changes}` : 'нет'],
    ['Пластик, ₸', money(T0.fil)], ['Электричество', money(T0.power)], ['Износ принтера', money(T0.wear)],
    [T0.garlands ? `Нитки, гирлянда «роса» ${PS.garlandLen} м × ${T0.garlands}` : 'Светодиоды, нитки', money(T0.parts)], [`Брак ${PS.fail}% и наценка ${PS.markup}%`, money(T0.cost - T0.base + (T0.base - T0.fil - T0.power - T0.wear - T0.parts))],
  ];
  $('sum').innerHTML = '<dl>' + rows.map(() => '<div><dt></dt><dd></dd></div>').join('') + '</dl><p class="total"><span>Итого</span><b></b></p>';
  $('sum').querySelectorAll('dl div').forEach((d, i) => { d.children[0].textContent = rows[i][0]; d.children[1].textContent = rows[i][1]; });
  $('sum').querySelector('.total b').textContent = pcs ? money(T0.cost) + (pcs > 1 ? ` · ≈ ${money(T0.cost / pcs)} за шт.` : '') : '—';
  $('goInfo').textContent = pcs ? money(T0.cost) + ' · ' + Math.round(T0.g + T0.purge) + ' г' : '';
  tips(q, ids); variants(); goLabel();
}
function tips(q, ids) {
  const out = [], it = items[cur], money = Price.money;
  if (ids.length > 4) out.push(['warn', `В заказе ${ids.length} цветов, а AMS lite у A1 держит 4: остальные катушки придётся менять вручную во время печати.`]);
  if (it.est) {
    const one = quoteFor([it]).total;
    const mono = Price.quote([{est: Price.mono(it.est), qty: it.qty, gmap: [0], extra: 'x'}], PS).total;
    if (one.changes > 0) out.push(['save', `Одним цветом этот шар дешевле на ${money(one.cost - quoteFor([Object.assign({}, it, {est: Price.mono(it.est)})]).total.cost)} и печатается на ${Price.hm(one.min - mono.min)} быстрее: ${one.changes} смен цвета тратят ${Math.round(one.purge)} г на промывку.`]);
    if (P.shape === 'ornament' && P.light === 'garland' && q.total.garlands) out.push(['save', `Гирлянда в комплекте: ${q.total.garlands} шт. по ${PS.garlandLen} м на весь заказ, примерно ${String(PS.garlandM).replace('.', ',')} м на шар (внутри и между шарами).`]);
    if (paint.loop && P.shape === 'ornament') out.push(['save', 'Петелька другим цветом даёт смену цвета на каждом слое петельки. Дешевле: петелька цветом шара, а цветная лента или нитка.']);
    const cap = Math.max(1, Math.floor(232 / ((it.est.d + 10))) ** 2);
    if (cap > 1 && items.length === 1 && it.qty === 1) {
      const many = quoteFor([Object.assign({}, it, {qty: cap})]).per[0];
      if (many && many.one < one.cost - 20) out.push(['save', `${cap} таких шара за одну печать: по ${money(many.one)} вместо ${money(one.cost)}. Смены цвета и подготовка общие.`]);
    }
  }
  $('tips').innerHTML = '';
  out.forEach(([k, t]) => { const li = document.createElement('li'); li.className = k; li.textContent = t; $('tips').appendChild(li); });
}
function variants() {
  const it = items[cur], tb = $('variants');
  if (!it.est || !round()) { tb.innerHTML = '<tr><td>Появится, когда будет модель шара или цилиндра.</td></tr>'; return; }
  const list = SIZES[P.shape], D = P.diameter, money = Price.money;
  let h = '<thead><tr><th>Ø, мм</th><th>Пластик</th><th>Печать</th><th>1 шт.</th><th>За раз</th></tr></thead><tbody>';
  for (const d of list) {
    const e = Price.scaled(it.est, d / D), x = Object.assign({}, it, {est: e, qty: 1});
    const one = quoteFor([x]).total, cap = Math.max(1, Math.floor(232 / (e.d + 10)) ** 2), many = quoteFor([Object.assign({}, x, {qty: cap})]).per[0];
    h += `<tr class="${d === D ? 'on' : ''}"><td>${d}</td><td>${Math.round(one.g + one.purge)} г</td><td>${Price.hm(one.min)}</td><td>${money(one.cost)}</td><td>${cap} шт. по ${money(many.one)}</td></tr>`;
  }
  tb.innerHTML = h + '</tbody>';
}
function pricesUI() {
  const F = [['kg', 'Катушка PLA 1 кг', '₸'], ['kwh', 'Электричество', '₸/кВт·ч'], ['watt', 'Мощность принтера', 'Вт'], ['wear', 'Износ принтера', '₸/ч'],
    ['led', 'Светодиод-свеча', '₸'], ['thread', 'Нитка или лента', '₸'],
    ['garland', 'Гирлянда «роса» в комплект', '₸'], ['garlandLen', 'Длина гирлянды', 'м'], ['garlandM', 'Гирлянды на один шар', 'м'], ['fail', 'Запас на брак', '%'], ['markup', 'Наценка', '%'],
    ['purgeG', 'Промывка на смену цвета', 'г'], ['changeS', 'Время смены цвета', 'с']];
  const box = $('prices'); box.innerHTML = '';
  F.forEach(([k, name, u]) => {
    const l = document.createElement('label'); l.innerHTML = '<span></span><input type="number" min="0" step="any"><em></em>';
    l.children[0].textContent = name; l.children[2].textContent = u; const inp = l.children[1]; inp.value = PS[k];
    inp.addEventListener('input', () => { const v = parseFloat(inp.value); if (!isFinite(v)) return; PS[k] = v; try { localStorage.setItem('litho-price', JSON.stringify(PS)); } catch (e) {} renderOrder(); });
    box.appendChild(l);
  });
  const r = document.createElement('button'); r.className = 'linkbtn'; r.textContent = 'Вернуть цены по умолчанию';
  r.addEventListener('click', () => { PS = Object.assign({}, Price.DEF); try { localStorage.removeItem('litho-price'); } catch (e) {} pricesUI(); renderOrder(); });
  box.appendChild(r);
}
function switchTo(i) {
  if (i === cur) return;
  const ui = {}; UI.forEach(k => ui[k] = P[k]);
  cur = i; bind(); Object.assign(P, ui); sel = 0; brushSlot = Math.min(brushSlot, paint.slots.length - 1);
  mesh = null; clearScene(); drawPhotos(true); fill(); renderOrder(); store();
  if (photos.length) update(); else { $('stats').textContent = ''; msg('Добавьте фото для этого шара.'); }
  treeSync(true);
}
function addItem(copy) {
  const src = items[cur], it = blankItem(src.P);
  if (copy) { it.photos = src.photos.map(p => ({...p, crop: {...p.crop}})); it.P = clone(src.P); it.paint = {slots: [...src.paint.slots], map: src.paint.map ? src.paint.map.slice() : null, loop: src.paint.loop, lid: src.paint.lid, ver: src.paint.ver}; }
  else it.paint.slots = [src.paint.slots[0]];
  items.push(it); switchTo(items.length - 1);
  if (!copy) { $('sPhoto').scrollIntoView({behavior: calm ? 'auto' : 'smooth', block: 'start'}); msg('Новый шар: добавьте фото.'); }
}
function removeItem(i) {
  if (items.length < 2) return;
  items.splice(i, 1); treeGeo.delete(items[i] && items[i].id);
  const was = cur; cur = -1; switchTo(Math.min(was > i ? was - 1 : was, items.length - 1));
}
$('addItem').addEventListener('click', () => addItem(false));
$('dupItem').addEventListener('click', () => addItem(true));

// ---------- сохранение заказа в браузере (IndexedDB): фото, раскраска, количество
let storeT = 0;
function store() { clearTimeout(storeT); storeT = setTimeout(storeNow, 700); }
function idb() {
  return new Promise((res, rej) => {
    if (!window.indexedDB) return rej(new Error('no idb'));
    const r = indexedDB.open('litofania', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('state');
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
async function storeNow() {
  try {
    const db = await idb();
    const data = {cur, items: items.map(it => ({id: it.id, qty: it.qty, P: it.P, paint: {slots: it.paint.slots, loop: it.paint.loop, lid: it.paint.lid, ver: it.paint.ver, map: Paint.pack(it.paint.map)},
      photos: it.photos.map(p => ({name: p.name, meta: p.meta, url: p.url, crop: p.crop}))}))};
    db.transaction('state', 'readwrite').objectStore('state').put(data, 'order');
  } catch (e) {}
}
async function restore() {
  try {
    const db = await idb();
    const data = await new Promise((res) => { const r = db.transaction('state').objectStore('state').get('order'); r.onsuccess = () => res(r.result); r.onerror = () => res(null); });
    if (!data || !data.items || !data.items.some(it => it.photos && it.photos.length)) return false;
    const load = (url) => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = url; });
    const out = [];
    for (const d of data.items) {
      const it = blankItem(d.P); it.id = d.id || it.id; it.qty = d.qty || 1; Object.assign(it.P, d.P); if (!Array.isArray(it.P.vShifts)) it.P.vShifts = [0,0,0,0];
      it.paint = {slots: d.paint.slots && d.paint.slots.length ? d.paint.slots : ['jade-white'], loop: d.paint.loop || 0, lid: d.paint.lid || 0, ver: d.paint.ver || 0, map: Paint.unpack(d.paint.map)};
      for (const p of d.photos || []) { const im = await load(p.url); if (!im) continue; const g = toGray(im); it.photos.push({name: p.name, meta: p.meta, url: p.url, full: g.full, crop: p.crop || {x: 0, y: 0, w: 1, h: 1}}); }
      out.push(it);
    }
    const ui = {}; UI.forEach(k => ui[k] = P[k]);
    items = out; cur = Math.min(data.cur || 0, items.length - 1); bind(); Object.assign(P, ui);
    return true;
  } catch (e) { return false; }
}
// оценки для остальных шаров заказа (нужны цене и ёлке)
function estimateAll() {
  items.forEach((it, i) => {
    if (i === cur || it.est || !it.photos.length) return;
    try {
      const m = LithoCore.build(it.photos.map(cropped), params('draft', it.P, it.photos.length));
      it.est = Price.estimate(m, Paint.slotsOf(m, it.paint, it.P.shape), {sphere: it.P.shape === 'sphere' || it.P.shape === 'ornament', lidSlot: it.P.lid ? it.paint.lid : 0});
    } catch (e) {}
  });
}

// ---------- события
nums.forEach(k => $(k).addEventListener('input', () => {
  const v = parseFloat($(k).value); if (!isFinite(v)) return;
  P[k] = v; save(); paintRoute(); schedule();
}));
$('diameter').addEventListener('input', () => { P.diameter = +$('diameter').value; sizeUI(); dragging = true; schedule(); });
$('width').addEventListener('input', () => { P.width = +$('width').value; sizeUI(); dragging = true; schedule(); });
['diameter', 'width'].forEach(k => $(k).addEventListener('change', () => { dragging = false; save(); schedule(); }));
Object.keys(ranges).forEach(k => $(k).addEventListener('input', () => {
  P[k] = parseFloat($(k).value); $(k + 'O').textContent = ranges[k](P[k]); save(); schedule();
}));
document.querySelectorAll('[data-shape]').forEach(b => b.addEventListener('click', () => {
  const was = P.shape; P.shape = b.dataset.shape;
  if (P.shape === 'cylinder' && P.diameter > 150) P.diameter = 80;
  if (P.shape === 'ornament' && was !== 'ornament') { P.lid = true; if (P.diameter > 100) P.diameter = 80; }
  if (P.shape === 'sphere' && was !== 'sphere' && P.diameter < 80) P.diameter = 100;
  fill(); save(); schedule();
}));
$('invert').addEventListener('change', () => { P.invert = $('invert').checked; save(); schedule(); });
$('lid').addEventListener('change', () => { P.lid = $('lid').checked; if (P.lid && !P.holeD) P.holeD = 40; fill(); save(); schedule(); });
$('lCandle').addEventListener('click', () => { P.light = 'candle'; fill(); save(); schedule(); });
$('lGarland').addEventListener('click', () => { P.light = 'garland'; fill(); save(); schedule(); });
$('loopD').addEventListener('change', () => { P.loopD = +$('loopD').value; save(); schedule(); });
$('fmt').addEventListener('change', () => { P.fmt = $('fmt').value; save(); if (mesh) stats(mesh); });
$('quality').addEventListener('change', () => { P.quality = $('quality').value; save(); schedule(); });
$('curve').addEventListener('change', () => { P.curve = $('curve').value; save(); paintRoute(); schedule(); });
$('mWrap').addEventListener('click', () => { P.mode = 'wrap'; fill(); save(); schedule(); });
$('mWin').addEventListener('click', () => { P.mode = 'window'; fill(); save(); schedule(); });
function setView(v) {
  const was = P.view; P.view = v; if (v === 'tree') { dragMode = 'view'; if (ring) ring.visible = false; }
  fill(); save();
  if (v === 'tree') { treeSync(true); if (T) T.setLed(P.led); }
  else if (mesh) { if (was === 'tree') clearScene(); showMesh(mesh); }
  draw();
}
$('vGlow').addEventListener('click', () => setView('glow'));
$('vPlain').addEventListener('click', () => setView('plain'));
$('vTree').addEventListener('click', () => setView('tree'));
function setDrag(m) {
  if (P.view === 'tree') { P.view = 'glow'; }
  dragMode = m; auto = false;
  if (m === 'photo') { rotX = 0.15; if (P.mode === 'wrap' && sphereLike()) P.mode = 'window'; if (photos.length > 1 && round()) lookAt(sel); }
  if (m === 'brush' && brushSlot === 0 && paint.slots.length > 1) brushSlot = 1;
  if (ring && m !== 'brush') ring.visible = false;
  fill(); if (mesh) showMesh(mesh); else schedule();
}
$('dView').addEventListener('click', () => setDrag('view'));
$('dPhoto').addEventListener('click', () => setDrag('photo'));
$('dBrush').addEventListener('click', () => setDrag('brush'));
$('lookPrev').addEventListener('click', () => lookStep(-1));
$('lookNext').addEventListener('click', () => lookStep(1));
$('lookLab').addEventListener('click', () => { const {k} = nearestPhoto(); lookAt(k); });
$('eco').addEventListener('click', () => {
  const before = mesh ? Math.round(mesh.info.grams) : null;
  P.tMax = Math.min(P.tMax, 2.4); P.bg = 1;
  if (sphereLike() && P.mode === 'wrap') { P.mode = 'window'; P.span = Math.min(P.span, 140); }
  if (P.shape === 'cylinder') P.cylSpan = Math.min(P.cylSpan, 240);
  fill(); save(); update();
  if (before && mesh) $('ecoInfo').innerHTML = `Было ≈ ${before} г, стало ≈ <b>${Math.round(mesh.info.grams)} г</b>`;
});
document.querySelectorAll('[data-act=sample]').forEach(b => b.addEventListener('click', () => { if (photos.length >= 4) photos.pop(); sampleImage(); }));
document.querySelectorAll('[data-act=reset]').forEach(b => b.addEventListener('click', () => { const ui = {}; UI.forEach(k => ui[k] = P[k]); Object.assign(P, clone(DEF), ui); save(); fill(); schedule(); }));
document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => {
  $(b.dataset.go).scrollIntoView({behavior: calm ? 'auto' : 'smooth', block: 'start'});
}));
$('fs').addEventListener('click', async () => {
  try { document.fullscreenElement ? await document.exitFullscreen() : await document.querySelector('.stage').requestFullscreen(); }
  catch (e) { msg('Полноэкранный режим здесь недоступен.'); }
});
$('file').addEventListener('change', e => { loadFiles(e.target.files); e.target.value = ''; });
const drop = $('sPhoto'), addT = $('drop');
['dragenter', 'dragover'].forEach(t => drop.addEventListener(t, e => { e.preventDefault(); addT.classList.add('over'); }));
['dragleave', 'drop'].forEach(t => drop.addEventListener(t, () => addT.classList.remove('over')));
drop.addEventListener('drop', e => { e.preventDefault(); loadFiles(e.dataTransfer.files); });

// ---------- скачивание: весь заказ одним 3MF или этот шар STL
const dlP = (window.claude && window.claude.use) ? window.claude.use('downloads').catch(() => null) : Promise.resolve(null);
async function deliver(name, blob) {
  const dl = window.claude ? await dlP : null;
  if (dl) {
    try { await dl.save({filename: name, data: blob}); msg('Готово: ' + name); saved = true; }
    catch (e) { msg(e && e.code === 'declined' ? 'Сохранение отменено.' : 'Не удалось сохранить: ' + ((e && e.message) || e)); }
  } else {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    msg('Скачивается: ' + name); saved = true;
  }
}
// весь заказ одним 3MF: шары, крышки, цвета, пластины
async function buildOrderFile() {
      const ids = globalFilaments(), objs = [];
      if (ids.length > 16) throw new Error('В одном файле Bambu до 16 цветов.');
      for (let i = 0; i < items.length; i++) {
        const it = items[i]; if (!it.photos.length) continue;
        $('busy').textContent = `Строю шар ${i + 1} из ${items.length}…`; await new Promise(r => setTimeout(r, 20));
        const m = i === cur && mesh && !dragging ? mesh : LithoCore.build(it.photos.map(cropped), params(it.P.quality, it.P, it.photos.length));
        const g = (slot) => ids.indexOf(it.paint.slots[slot] || it.paint.slots[0]) + 1;
        const base = g(0), ts = Paint.triSlots(m, it.paint, it.P.shape), tp = new Uint8Array(ts.length);
        let any = false; for (let t = 0; t < ts.length; t++) { const f = ts[t] ? g(ts[t]) : 0; if (f && f !== base) { tp[t] = f; any = true; } }
        const sph = it.P.shape === 'sphere' || it.P.shape === 'ornament';
        const name = `${i + 1}_${NAMES[it.P.shape]}_${ROUND.includes(it.P.shape) ? 'D' + it.P.diameter : 'W' + it.P.width}`;
        for (let q = 0; q < it.qty; q++) {
          const nm = it.qty > 1 ? `${name}_${q + 1}` : name, grp = it.id + ':' + q;
          objs.push({name: nm, mesh: m, support: sph, extruder: base, paint: any ? tp : null, group: grp,
            blocker: sph ? {r: it.P.diameter / 2 + 5, z0: m.info.zc + 2, z1: m.info.size[2] + 3} : null});
          if (m.lid) objs.push({name: nm + '_kryshka', mesh: m.lid, support: false, extruder: g(it.P.lid ? it.paint.lid : 0), group: grp});
        }
      }
      const filaments = ids.map(id => ({hex: Paint.byId[id].hex, name: 'Bambu PLA Basic ' + Paint.byId[id].en}));
      const pcs = items.filter(it => it.photos.length).reduce((s, it) => s + it.qty, 0);
      const title = pcs > 1 ? `litofania_zakaz_${pcs}sht` : `litofania_${NAMES[P.shape]}_${ROUND.includes(P.shape) ? 'D' + P.diameter : 'W' + P.width}`;
      return {blob: await Bambu3MF.build(objs, {title, filaments}), name: title + '.3mf'};
}
async function download(which) {
  if (!photos.length && !items.some(it => it.photos.length)) return;
  clearTimeout(timer); dragging = false;
  const btn = which === 'lid' ? $('saveLid') : $('save');
  btn.disabled = true; $('busy').style.display = 'grid'; msg('');
  await new Promise(r => setTimeout(r, 30));
  try {
    if (P.fmt === '3mf' && which !== 'lid' && window.Bambu3MF) {
      const f = await buildOrderFile();
      await deliver(f.name, f.blob);
    } else {
      if (!mesh) update();
      if (!mesh) throw new Error($('msg').textContent || 'Модель не построена');
      const part = which === 'lid' ? mesh.lid : mesh;
      if (!part) throw new Error('Крышка выключена');
      const dim = round() ? 'D' + P.diameter : 'W' + P.width, nm = photos.length > 1 ? photos.length + 'foto' : photos[0].name;
      const name = which === 'lid' ? `litofania_${NAMES[P.shape]}_${dim}_kryshka.stl` : `litofania_${NAMES[P.shape]}_${nm}_${dim}.stl`;
      await deliver(name, new Blob([LithoCore.toSTL(part, 'lithophane ' + P.shape + (which === 'lid' ? ' lid' : ''))], {type: 'model/stl'}));
    }
  } catch (e) { msg(e.message); }
  $('busy').textContent = 'Строю модель…';
  btn.disabled = false; $('busy').style.display = 'none'; paintRoute();
}
$('save').addEventListener('click', () => download('ball'));

// ---------- заказ: контакты, фото и файл уходят мастеру в Telegram
const ORDER_API = localStorage.getItem('litho-order-api') || 'https://litofaniya-orders.pages.dev';   // для проверки на своём компьютере
let orderReady = false, sending = false;
fetch(ORDER_API + '/health').then(r => r.json()).then(d => { orderReady = !!d.ready; orderUI(); }).catch(() => orderUI());
function orderUI() {
  $('orderOff').hidden = orderReady;
  $('oSend').disabled = !orderReady;
  goLabel();
}
try { const c = JSON.parse(localStorage.getItem('litho-contact') || '{}'); ['oName', 'oPhone', 'oVia', 'oCity'].forEach(k => { if (c[k]) $(k).value = c[k]; }); } catch (e) {}
$('orderGo').addEventListener('click', () => {
  if (!orderReady) { download('ball'); return; }
  const f = $('orderForm');
  f.scrollIntoView({behavior: calm ? 'auto' : 'smooth', block: 'start'});
  const empty = ['oName', 'oPhone'].find(k => !$(k).value.trim());
  setTimeout(() => $(empty || 'oSend').focus({preventScroll: true}), calm ? 0 : 450);
});
$('orderForm').addEventListener('submit', (e) => { e.preventDefault(); sendOrder(); });
function oMsg(t, cls) { const el = $('oMsg'); el.textContent = t; el.className = cls || ''; }
function post(path, body, type, onProgress) {
  return new Promise((res, rej) => {
    const x = new XMLHttpRequest(); x.open('POST', ORDER_API + path);
    if (type) x.setRequestHeader('content-type', type);
    if (onProgress) x.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    x.onload = () => { let d = {}; try { d = JSON.parse(x.responseText); } catch (_) {} if (x.status < 300 && d.ok) res(d); else rej(new Error(d.error || 'Сервер ответил ' + x.status)); };
    x.onerror = () => rej(new Error('Нет связи с сервером. Проверьте интернет.'));
    x.send(body);
  });
}
async function sendOrder() {
  if (sending) return;
  const list = items.filter(it => it.photos.length);
  if (!list.length) { oMsg('Добавьте фото, чтобы было что печатать.', 'err'); return; }
  const name = $('oName').value.trim(), phone = $('oPhone').value.trim();
  $('oName').setAttribute('aria-invalid', !name); $('oPhone').setAttribute('aria-invalid', phone.replace(/\D/g, '').length < 6);
  if (!name || phone.replace(/\D/g, '').length < 6) { oMsg('Укажите имя и телефон.', 'err'); ($(!name ? 'oName' : 'oPhone')).focus(); return; }
  if (!$('oAgree').checked) { oMsg('Отметьте согласие: без него мы не можем получить фото.', 'err'); $('oAgree').focus(); return; }
  try { localStorage.setItem('litho-contact', JSON.stringify({oName: name, oPhone: phone, oVia: $('oVia').value, oCity: $('oCity').value})); } catch (e) {}
  sending = true; $('oSend').disabled = true; $('orderGo').disabled = true; oMsg('');
  const busy = $('busy'), say = (t) => { busy.textContent = t; oMsg(t); };
  busy.style.display = 'grid'; clearTimeout(timer); dragging = false;
  await new Promise(r => setTimeout(r, 30));
  try {
    const f = await buildOrderFile();
    const q = quoteFor(items), T0 = q.total, ids = globalFilaments(), money = Price.money;
    const meta = {
      name, phone, via: $('oVia').value, city: $('oCity').value.trim(), note: $('oNote').value.trim(), site: $('oSite').value,
      items: items.map((it, i) => it.photos.length ? {
        title: `${TITLES[it.P.shape]} ${ROUND.includes(it.P.shape) ? 'Ø' + it.P.diameter + ' мм' : it.P.width + ' мм'}`,
        qty: it.qty, price: q.per[i] && q.per[i].one ? money(q.per[i].one) : '',
        photos: it.photos.length + ' фото',
        colors: [...new Set(it.paint.slots)].map(id => (Paint.byId[id] || Paint.CAT[0]).ru.toLowerCase()).join(', '),
        light: it.P.shape === 'ornament' ? (it.P.light === 'garland' ? 'гирлянда внутри' : 'свеча-таблетка') : '',
      } : null).filter(Boolean),
      total: {cost: money(T0.cost), grams: Math.round(T0.g + T0.purge) + ' г пластика', time: 'печать ≈ ' + Price.hm(T0.min),
        plates: T0.plates > 1 ? T0.plates + ' пластины' : '', garlands: T0.garlands ? `гирлянда ${PS.garlandLen} м × ${T0.garlands}` : ''},
      filaments: ids.map((id, k) => `${k + 1} ${(Paint.byId[id] || Paint.CAT[0]).ru.toLowerCase()}`).join(', '),
    };
    say('Отправляю заказ…');
    const r = await post('/order', JSON.stringify(meta), 'application/json');
    if (!r.ticket) throw new Error('Не удалось отправить.');
    const t = encodeURIComponent(r.ticket);
    let n = 0, total = list.reduce((s, it) => s + it.photos.length, 0);
    for (let i = 0; i < items.length; i++) for (let k = 0; k < items[i].photos.length; k++) {
      say(`Отправляю фото ${++n} из ${total}…`);
      const b = await (await fetch(items[i].photos[k].url)).blob();
      await post(`/order/photo?t=${t}&c=${encodeURIComponent(`шар ${i + 1}, фото ${k + 1}`)}`, b, 'image/jpeg');
    }
    await post(`/order/file?t=${t}&name=${encodeURIComponent(f.name)}`, f.blob, 'application/octet-stream',
      (p) => say(`Отправляю файл: ${Math.round(p * 100)}%`));
    oMsg(`Заказ № ${r.number} отправлен. Мастер свяжется с вами (${$('oVia').value}) и подтвердит цену.`, 'ok');
    msg(`Заказ № ${r.number} отправлен.`); saved = true;
  } catch (e) { oMsg(e.message || String(e), 'err'); }
  busy.style.display = 'none'; busy.textContent = 'Строю модель…';
  sending = false; $('oSend').disabled = !orderReady; $('orderGo').disabled = false; paintRoute();
}
$('saveLid').addEventListener('click', () => download('lid'));

// ---------- старт
pricesUI();
fill();
init3d();
(async () => {
  const ok = await restore();
  drawPhotos(true); fill();
  if (ok) { estimateAll(); if (photos.length) update(); renderOrder(); }
  else { sampleImage(); }
  renderOrder();
})();
}
