/* Цвета филамента и раскраска кистью.
   Каталог: Bambu PLA Basic (оттенки на экране приблизительные).
   Раскраска шара хранится картой по направлениям из центра модели (широта × долгота),
   поэтому переживает перестройку сетки: сдвиг фото, смену размера и качества. */
(function (root) {
  'use strict';
  const CAT = [
    ['jade-white', 'Белый', 'Jade White', '#FFFFFF'],
    ['beige', 'Бежевый', 'Beige', '#F7E6DE'],
    ['light-gray', 'Светло-серый', 'Light Gray', '#D1D3D5'],
    ['yellow', 'Жёлтый', 'Yellow', '#F4EE2A'],
    ['sunflower', 'Подсолнух', 'Sunflower Yellow', '#FEC600'],
    ['gold', 'Золотой', 'Gold', '#E4BD68'],
    ['pumpkin', 'Тыквенный', 'Pumpkin Orange', '#FF8E16'],
    ['orange', 'Оранжевый', 'Orange', '#FF6A13'],
    ['pink', 'Розовый', 'Pink', '#F55A74'],
    ['magenta', 'Маджента', 'Magenta', '#EC008C'],
    ['red', 'Красный', 'Red', '#C12E1F'],
    ['maroon', 'Бордовый', 'Maroon Red', '#9D2235'],
    ['bright-green', 'Салатовый', 'Bright Green', '#BECF00'],
    ['bambu-green', 'Зелёный', 'Bambu Green', '#00AE42'],
    ['mistletoe', 'Омела', 'Mistletoe Green', '#3F8E43'],
    ['turquoise', 'Бирюзовый', 'Turquoise', '#00B1B7'],
    ['cyan', 'Голубой', 'Cyan', '#0086D6'],
    ['cobalt', 'Кобальт', 'Cobalt Blue', '#0055B8'],
    ['blue', 'Синий', 'Blue', '#0A2989'],
    ['purple', 'Фиолетовый', 'Purple', '#5E43B7'],
    ['indigo', 'Индиго', 'Indigo Purple', '#482960'],
    ['brown', 'Коричневый', 'Brown', '#9D432C'],
    ['cocoa', 'Какао', 'Cocoa Brown', '#6F5034'],
    ['bronze', 'Бронза', 'Bronze', '#847D48'],
    ['silver', 'Серебро', 'Silver', '#A6A9AA'],
    ['gray', 'Серый', 'Gray', '#8E9089'],
    ['blue-gray', 'Серо-синий', 'Blue Grey', '#5B6579'],
    ['dark-gray', 'Тёмно-серый', 'Dark Gray', '#545454'],
    ['black', 'Чёрный', 'Black', '#000000'],
  ].map(([id, ru, en, hex]) => ({ id, ru, en, hex, rgb: hexRgb(hex) }));
  const byId = Object.fromEntries(CAT.map(c => [c.id, c]));

  function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }
  const lin = c => c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  function lab(rgb) {                                   // sRGB → CIE Lab (D65)
    const [r, g, b] = rgb.map(lin);
    let x = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047, y = r * 0.2126 + g * 0.7152 + b * 0.0722, z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883;
    const f = t => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
    x = f(x); y = f(y); z = f(z);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
  }
  CAT.forEach(c => { c.lab = lab(c.rgb); });
  // ближайший цвет каталога к любому выбранному (ΔE76)
  function nearest(hex) {
    const L = lab(hexRgb(hex)); let best = CAT[0], bd = 1e9;
    for (const c of CAT) { const d = Math.hypot(L[0] - c.lab[0], L[1] - c.lab[1], L[2] - c.lab[2]); if (d < bd) { bd = d; best = c; } }
    return { c: best, dE: bd };
  }
  // какой свет проходит сквозь цветной пластик (тёмные почти не светят)
  function tint(id) {
    const c = byId[id] || CAT[0];
    return c.rgb.map(v => Math.pow(lin(v), 0.55));
  }

  // ---------- карта раскраски
  const W = 720, H = 360;
  function newMap() { return new Uint8Array(W * H); }
  function cellOf(x, y, z) {
    const len = Math.hypot(x, y, z) || 1;
    const th = Math.acos(Math.max(-1, Math.min(1, z / len))), ph = Math.atan2(y, x);
    const i = Math.min(H - 1, Math.floor(th / Math.PI * H));
    const j = Math.min(W - 1, Math.floor(((ph + 2 * Math.PI) % (2 * Math.PI)) / (2 * Math.PI) * W));
    return i * W + j;
  }
  // круглый мазок: всё в пределах угла ang (рад) от направления d
  function stamp(map, d, ang, slot) {
    const len = Math.hypot(d[0], d[1], d[2]) || 1, ux = d[0] / len, uy = d[1] / len, uz = d[2] / len;
    const th0 = Math.acos(Math.max(-1, Math.min(1, uz))), ph0 = Math.atan2(uy, ux), ca = Math.cos(ang);
    const i0 = Math.max(0, Math.floor((th0 - ang) / Math.PI * H)), i1 = Math.min(H - 1, Math.ceil((th0 + ang) / Math.PI * H));
    for (let i = i0; i <= i1; i++) {
      const th = (i + 0.5) / H * Math.PI, st = Math.sin(th), ct = Math.cos(th);
      const span = st < 1e-3 ? Math.PI : Math.min(Math.PI, ang / st * 1.2 + 2 * Math.PI / W);
      const jc = ((ph0 + 2 * Math.PI) % (2 * Math.PI)) / (2 * Math.PI) * W, js = Math.ceil(span / (2 * Math.PI) * W);
      for (let q = -js; q <= js; q++) {
        const j = ((Math.floor(jc) + q) % W + W) % W, ph = (j + 0.5) / W * 2 * Math.PI;
        if (st * Math.cos(ph) * ux + st * Math.sin(ph) * uy + ct * uz >= ca) map[i * W + j] = slot;
      }
    }
  }
  function used(map) { const s = new Set([0]); if (map) for (let i = 0; i < map.length; i += 7) s.add(map[i]); return s; }

  // центр, от которого считаются направления: центр шара или середина модели
  function centerOf(mesh, shape) {
    if (shape === 'sphere' || shape === 'ornament') return [0, 0, mesh.info.zc];
    return [0, 0, mesh.info.size[2] / 2];
  }
  // номер цвета (слот) каждой вершины и каждого треугольника
  function slotsOf(mesh, paint, shape) {
    const nV = mesh.pos.length / 3, vs = new Uint8Array(nV), parts = mesh.info.parts || [{ name: 'ball', v0: 0, v1: nV, t0: 0, t1: mesh.idx.length / 3 }];
    const c = centerOf(mesh, shape), p = mesh.pos, map = paint && paint.map;
    for (const part of parts) {
      if (part.name === 'loop') { vs.fill(paint ? paint.loop || 0 : 0, part.v0, part.v1); continue; }
      if (part.name !== 'ball' || !map) continue;
      for (let v = part.v0; v < part.v1; v++) vs[v] = map[cellOf(p[v * 3] - c[0], p[v * 3 + 1] - c[1], p[v * 3 + 2] - c[2])];
    }
    if (!mesh.info.parts && map) for (let v = 0; v < nV; v++) vs[v] = map[cellOf(p[v * 3] - c[0], p[v * 3 + 1] - c[1], p[v * 3 + 2] - c[2])];
    return vs;
  }
  function triSlots(mesh, paint, shape) {
    const nT = mesh.idx.length / 3, ts = new Uint8Array(nT);
    if (!paint) return ts;
    const parts = mesh.info.parts || [{ name: 'ball', t0: 0, t1: nT }];
    const c = centerOf(mesh, shape), p = mesh.pos, I = mesh.idx, map = paint.map;
    for (const part of parts) {
      if (part.name === 'loop') { ts.fill(paint.loop || 0, part.t0, part.t1); continue; }
      if (part.name !== 'ball' || !map) continue;
      for (let t = part.t0; t < part.t1; t++) {
        const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, d = I[t * 3 + 2] * 3;
        ts[t] = map[cellOf((p[a] + p[b] + p[d]) / 3 - c[0], (p[a + 1] + p[b + 1] + p[d + 1]) / 3 - c[1], (p[a + 2] + p[b + 2] + p[d + 2]) / 3 - c[2])];
      }
    }
    return ts;
  }

  // RLE для хранения карты
  function pack(map) {
    if (!map) return null; const out = [];
    for (let i = 0; i < map.length;) { let j = i; while (j < map.length && map[j] === map[i] && j - i < 65535) j++; out.push(map[i], j - i); i = j; }
    return out;
  }
  function unpack(arr) {
    if (!arr) return null; const m = newMap(); let k = 0;
    for (let i = 0; i < arr.length; i += 2) { m.fill(arr[i], k, k + arr[i + 1]); k += arr[i + 1]; }
    return m;
  }

  root.Paint = { CAT, byId, nearest, tint, hexRgb, W, H, newMap, cellOf, stamp, used, centerOf, slotsOf, triSlots, pack, unpack };
})(typeof window !== 'undefined' ? window : globalThis);
