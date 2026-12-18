/* Калькулятор цены: пластик, промывка при смене цвета, свет, износ принтера, светодиод, брак, наценка.
   Время печати оценивается по массе: на A1 с настройками литофании ≈ 5 мин на грамм
   (замерено нарезкой в Bambu Studio: шар 80 мм — 48–50 г за 3 ч 15 мин – 4 ч 13 мин, лампа 100 мм — 74 г за 6 ч 15 мин).
   Смена цвета на A1: ≈ 82–85 с и ≈ 0,42 г (заказ из 3 шаров: 342 смены, 18 ч 18 мин, 281 г); при нескольких цветах на пластине ещё башня очистки ≈ 55 мин и 17 г. */
(function (root) {
  'use strict';
  const DEF = {
    kg: 11000,        // ₸ за катушку 1 кг PLA
    kwh: 25,          // ₸ за кВт·ч
    watt: 110,        // Вт, средняя мощность A1 при печати
    wear: 60,         // ₸ в час: сопло, лента стола, сам принтер
    led: 250,         // ₸ светодиодная свеча-таблетка
    thread: 30,       // ₸ нитка или лента
    garland: 3000,    // ₸ гирлянда-нить «роса» (USB, пульт), уточните у поставщика
    garlandLen: 10,   // м в одной гирлянде
    garlandM: 0.7,    // м гирлянды на шар: ≈ 0,45 м внутри + провисание до соседнего
    fail: 8,          // % на брак
    markup: 30,       // % наценки
    purgeG: 0.42,     // г пластика на одну смену цвета (промывка), замер в Bambu Studio
    changeS: 85,      // с на одну смену цвета на A1
    towerMin: 55,     // мин на башню очистки, если на пластине больше одного цвета
    towerG: 17,       // г на башню очистки
    startMin: 6,      // мин подготовки на каждую пластину (нагрев, калибровка)
    minPerG: 4.8,     // мин печати на грамм
  };
  const LAYER = 0.12, BED = 240;

  // Слои модели: какие цвета (биты слотов) встречаются на каждом слое
  function layersOf(mesh, vslots, lidH, lidSlot) {
    const H = mesh.info.size[2], n = Math.max(1, Math.ceil(H / LAYER)), L = new Uint8Array(n);
    const p = mesh.pos, I = mesh.idx;
    // каждый треугольник отмечает все слои, через которые проходит (не зависит от густоты сетки)
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t], b = I[t + 1], c = I[t + 2], bit = 1 << vslots[a];
      const z0 = Math.min(p[a * 3 + 2], p[b * 3 + 2], p[c * 3 + 2]), z1 = Math.max(p[a * 3 + 2], p[b * 3 + 2], p[c * 3 + 2]);
      const i0 = Math.max(0, Math.floor(z0 / LAYER)), i1 = Math.min(n - 1, Math.floor(z1 / LAYER));
      for (let i = i0; i <= i1; i++) L[i] |= bit;
    }
    const lid = lidH > 0 ? Math.ceil(lidH / LAYER) : 0;
    return { L, lid, lidSlot: lidSlot || 0 };
  }

  // Оценка одной модели (без цен): массы, слои, доли цветов
  function estimate(mesh, vslots, opt) {
    const g = mesh.info.grams, lidG = mesh.lid ? mesh.lid.info.grams : 0;
    const sup = opt.sphere ? g * 0.06 : 0;
    const share = new Map();
    let tot = 0; for (let v = 0; v < vslots.length; v++) { share.set(vslots[v], (share.get(vslots[v]) || 0) + 1); tot++; }
    const frac = {}; share.forEach((c, s) => { frac[s] = c / tot; });
    const lay = layersOf(mesh, vslots, mesh.lid ? mesh.lid.info.size[2] : 0, opt.lidSlot);
    return { g, lidG, sup, frac, layers: lay, d: Math.max(mesh.info.size[0], mesh.info.size[1]), lidD: mesh.lid ? Math.max(mesh.lid.info.size[0], mesh.lid.info.size[1]) : 0 };
  }

  // смены цвета на пластине: на каждом слое (цветов на слое − 1)
  function changesOn(list) {      // list: [{layers:{L, lid, lidSlot}, gmap: slot→глобальный номер}]
    let n = 0; for (const it of list) n = Math.max(n, it.layers.L.length, it.layers.lid);
    let ch = 0, multi = false;
    for (let i = 0; i < n; i++) {
      let bits = 0;
      for (const it of list) {
        const m = it.layers.L[i] || 0;
        for (let s = 0; s < 8; s++) if (m >> s & 1) bits |= 1 << it.gmap[s];
        if (i < it.layers.lid) bits |= 1 << it.gmap[it.layers.lidSlot];
      }
      if (bits & (bits - 1)) multi = true;
      let k = 0; while (bits) { k += bits & 1; bits >>= 1; }
      if (k > 1) ch += k - 1;
    }
    return { ch, multi };
  }

  // раскладка по пластинам A1: по площади, с запасом на зазоры
  function plates(units) {      // units: [{area, ...}]
    const cap = BED * BED * 0.62, out = [];
    for (const u of units) {
      let pl = out.find(p => p.area + u.area <= cap);
      if (!pl) { pl = { area: 0, list: [] }; out.push(pl); }
      pl.area += u.area; pl.list.push(u);
    }
    return out;
  }

  /* Расчёт заказа.
     items: [{est, qty, gmap (слот → глобальный номер филамента), extra: 'ornament'|'lamp'|'none'}]
     Возвращает итог и долю каждой позиции. */
  function quote(items, S) {
    S = Object.assign({}, DEF, S || {});
    const units = [];
    items.forEach((it, idx) => {
      if (!it.est) return;
      const fp = (it.est.d + 10) ** 2 + (it.est.lidD ? (it.est.lidD + 10) ** 2 : 0);
      for (let q = 0; q < (it.qty || 1); q++) units.push({ idx, area: fp, it });
    });
    const pls = plates(units);
    const per = items.map(() => ({ g: 0, purge: 0, min: 0, cost: 0 }));
    let T = { g: 0, purge: 0, min: 0, changes: 0, plates: pls.length, fil: 0, power: 0, wear: 0, parts: 0 };
    for (const pl of pls) {
      const { ch, multi } = changesOn(pl.list.map(u => ({ layers: u.it.est.layers, gmap: u.it.gmap })));
      const plG = pl.list.reduce((s, u) => s + u.it.est.g + u.it.est.lidG + u.it.est.sup, 0);
      const min = plG * S.minPerG + S.startMin + ch * S.changeS / 60 + (multi ? S.towerMin : 0), purge = ch * S.purgeG + (multi ? S.towerG : 0);
      T.changes += ch; T.g += plG; T.purge += purge; T.min += min;
      for (const u of pl.list) {                  // доля пластины по массе
        const k = (u.it.est.g + u.it.est.lidG + u.it.est.sup) / plG;
        per[u.idx].g += u.it.est.g + u.it.est.lidG + u.it.est.sup; per[u.idx].purge += purge * k; per[u.idx].min += min * k;
      }
    }
    // гирлянды на весь заказ: целыми штуками, делим поровну на шары с гирляндой
    const gBalls = items.reduce((s, it) => s + (it.est && it.extra === 'garland' ? (it.qty || 1) : 0), 0);
    T.garlands = gBalls ? Math.ceil(gBalls * S.garlandM / Math.max(0.1, S.garlandLen)) : 0;
    const garlandShare = gBalls ? T.garlands * S.garland / gBalls : 0;
    items.forEach((it, i) => {
      const p = per[i], q = it.qty || 1;
      const fil = (p.g + p.purge) / 1000 * S.kg;
      const power = p.min / 60 * S.watt / 1000 * S.kwh, wear = p.min / 60 * S.wear;
      const parts = q * (it.extra === 'ornament' ? S.led + S.thread : it.extra === 'garland' ? S.thread : it.extra === 'lamp' ? S.led : 0) + (it.extra === 'garland' && it.est ? garlandShare * q : 0);
      const base = (fil + power + wear) * (1 + S.fail / 100) + parts;
      p.fil = fil; p.power = power; p.wear = wear; p.parts = parts; p.base = base;
      p.cost = base * (1 + S.markup / 100); p.one = p.cost / q;
      T.fil += fil; T.power += power; T.wear += wear; T.parts += parts;
    });
    T.base = per.reduce((s, p) => s + (p.base || 0), 0);
    T.cost = per.reduce((s, p) => s + (p.cost || 0), 0);
    T.failK = S.fail; T.markup = S.markup;
    return { total: T, per, S };
  }

  // та же модель в другом размере: масса растёт как площадь, слоёв больше пропорционально высоте
  function scaled(est, k) {
    const L0 = est.layers.L, n = Math.max(1, Math.round(L0.length * k)), L = new Uint8Array(n);
    for (let i = 0; i < n; i++) L[i] = L0[Math.min(L0.length - 1, Math.floor(i / k))];
    return Object.assign({}, est, { g: est.g * k * k, lidG: est.lidG * k * k, sup: est.sup * k * k, d: est.d * k, lidD: est.lidD * k,
      layers: { L, lid: Math.round(est.layers.lid * k), lidSlot: est.layers.lidSlot } });
  }
  // тот же шар, если всё напечатать одним цветом (основным)
  function mono(est) {
    const L = est.layers.L.map(m => m ? 1 : 0);
    return Object.assign({}, est, { layers: { L, lid: est.layers.lid, lidSlot: 0 } });
  }

  const money = v => Math.round(v).toLocaleString('ru-RU').replace(/,/g, ' ') + ' ₸';
  const hm = m => { m = Math.round(m); const h = Math.floor(m / 60); return h ? `${h} ч ${m % 60} мин` : `${m} мин`; };

  root.Price = { DEF, estimate, quote, scaled, mono, money, hm, LAYER };
})(typeof window !== 'undefined' ? window : globalThis);
