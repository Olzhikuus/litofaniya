/* LithoCore — фото → литофания (шар, ёлочный шар, панель, дуги, цилиндр) → STL.
   Работает в браузере (window.LithoCore) и в Node (require).
   Единицы — миллиметры, ось Z вверх, лицо смотрит на −Y, модель стоит на z = 0. */
(function (root) {
  const PI = Math.PI, TAU = 2 * Math.PI;
  const RANGE = 14;                       // во сколько раз тонкое место светлее толстого (для расчёта и превью)

  // Серое изображение {w,h,data: Float32Array 0..1 (1 = белый)} + коррекции
  function prepare(img, p) {
    const { w, h } = img;
    let d = Float32Array.from(img.data);
    const r = Math.round(p.smooth || 0);
    if (r > 0) d = boxBlur(d, w, h, r);
    const c = p.contrast ?? 1, br = p.brightness ?? 0, g = p.gamma ?? 1;
    for (let i = 0; i < d.length; i++) {
      let v = (d[i] - 0.5) * c + 0.5 + br;
      v = v < 0 ? 0 : v > 1 ? 1 : v;
      v = Math.pow(v, g);
      d[i] = p.invert ? 1 - v : v;
    }
    return { w, h, data: d };
  }

  function boxBlur(src, w, h, r) {
    const tmp = new Float32Array(src.length), out = new Float32Array(src.length);
    const pass = (a, b, len, n, step, lineStep) => {
      for (let l = 0; l < n; l++) {
        const base = l * lineStep;
        for (let i = 0; i < len; i++) {
          let s = 0, k = 0;
          for (let o = -r; o <= r; o++) {
            const j = i + o;
            if (j >= 0 && j < len) { s += a[base + j * step]; k++; }
          }
          b[base + i * step] = s / k;
        }
      }
    };
    pass(src, tmp, w, h, 1, w);
    pass(tmp, out, h, w, w, 1);
    return out;
  }

  function sample(img, u, v, wrapU) {
    const { w, h, data } = img;
    let x = u * w - 0.5, y = v * h - 0.5;
    let x0 = Math.floor(x), y0 = Math.floor(y);
    const fx = x - x0, fy = y - y0;
    const cx = (i) => wrapU ? ((i % w) + w) % w : (i < 0 ? 0 : i >= w ? w - 1 : i);
    const cy = (i) => (i < 0 ? 0 : i >= h ? h - 1 : i);
    const xa = cx(x0), xb = cx(x0 + 1), ya = cy(y0), yb = cy(y0 + 1);
    const a = data[ya * w + xa], b = data[ya * w + xb], c = data[yb * w + xa], e = data[yb * w + xb];
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + e * fx) * fy;
  }

  const smooth01 = (x) => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
  // Уменьшить фото до нужного числа точек сетки усреднением (без ряби и «лесенки»)
  function fitTo(img, tw, th) {
    const fx = Math.floor(img.w / Math.max(1, tw)), fy = Math.floor(img.h / Math.max(1, th));
    if (fx < 2 && fy < 2) return img;
    const ax = Math.max(1, fx), ay = Math.max(1, fy), w = Math.floor(img.w / ax), h = Math.floor(img.h / ay);
    const out = new Float32Array(w * h), k = 1 / (ax * ay);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      let s = 0;
      for (let b = 0; b < ay; b++) { const row = (y * ay + b) * img.w + x * ax; for (let a = 0; a < ax; a++) s += img.data[row + a]; }
      out[y * w + x] = s * k;
    }
    return { w, h, data: out };
  }

  // Яркость пикселя → толщина стенки.
  // «light»: пиксель фото (sRGB) переводится в долю света (b^2.2), свет в пластике гаснет экспоненциально.
  // «linear»: как в большинстве генераторов, толщина по прямой.
  function thickFn(p, tMin, tMax) {
    const span = tMax - tMin;
    if (p.curve === 'linear') return (b) => tMax - b * span;
    const Tm = 1 / RANGE, L = Math.log(RANGE);
    return (b) => tMin + span * (-Math.log(Tm + (1 - Tm) * Math.pow(b < 0 ? 0 : b, 2.2)) / L);
  }

  // ---------- вспомогательные тела (каждое — замкнутая оболочка)
  // Профиль (r,z) от оси снизу до оси сверху, вращение вокруг Z
  function lathe(prof, seg) {
    const pos = [], idx = [];
    const n = prof.length;               // prof[0] и prof[n-1] лежат на оси
    pos.push(0, 0, prof[0][1]);
    for (let i = 1; i < n - 1; i++) for (let j = 0; j < seg; j++) {
      const a = TAU * j / seg; pos.push(prof[i][0] * Math.cos(a), prof[i][0] * Math.sin(a), prof[i][1]);
    }
    const top = pos.length / 3; pos.push(0, 0, prof[n - 1][1]);
    const R = (i, j) => 1 + (i - 1) * seg + (j % seg);
    for (let j = 0; j < seg; j++) idx.push(0, R(1, j + 1), R(1, j));
    for (let i = 1; i < n - 2; i++) for (let j = 0; j < seg; j++) {
      const a = R(i, j), b = R(i, j + 1), c = R(i + 1, j + 1), d = R(i + 1, j);
      idx.push(a, b, c, a, c, d);
    }
    for (let j = 0; j < seg; j++) idx.push(top, R(n - 2, j), R(n - 2, j + 1));
    return orient({ pos, idx });
  }
  // Замкнутый профиль (r,z) без оси, вращение на угол a0..a1 (полный круг — без торцов)
  function sweep(poly, seg, a0 = 0, a1 = TAU) {
    const full = Math.abs(a1 - a0 - TAU) < 1e-9, m = poly.length;
    const cols = full ? seg : seg + 1, pos = [], idx = [];
    for (let j = 0; j < cols; j++) {
      const a = a0 + (a1 - a0) * j / seg;
      for (const [r, z] of poly) pos.push(r * Math.cos(a), r * Math.sin(a), z);
    }
    const V = (j, i) => (j % cols) * m + (i % m);
    for (let j = 0; j < seg; j++) for (let i = 0; i < m; i++) {
      const a = V(j, i), b = V(j, i + 1), c = V(j + 1, i + 1), d = V(j + 1, i);
      idx.push(a, b, c, a, c, d);
    }
    if (!full) for (let i = 1; i < m - 1; i++) {          // торцы: веер от вершины 0
      idx.push(V(0, 0), V(0, i + 1), V(0, i));
      idx.push(V(seg, 0), V(seg, i), V(seg, i + 1));
    }
    return orient({ pos, idx });
  }
  function orient(s) {
    if (signedVolume(s.pos, s.idx) < 0) for (let q = 0; q < s.idx.length; q += 3) { const t = s.idx[q + 1]; s.idx[q + 1] = s.idx[q + 2]; s.idx[q + 2] = t; }
    return s;
  }
  function circle(r, n, cx = 0, cz = 0) { const o = []; for (let i = 0; i < n; i++) o.push([cx + r * Math.cos(TAU * i / n), cz + r * Math.sin(TAU * i / n)]); return o; }
  // добавить оболочку s к сетке {pos,idx,thick}, с преобразованием точки
  function append(dst, s, t, map) {
    const base = dst.pos.length / 3;
    for (let v = 0; v < s.pos.length; v += 3) {
      const q = map ? map(s.pos[v], s.pos[v + 1], s.pos[v + 2]) : [s.pos[v], s.pos[v + 1], s.pos[v + 2]];
      dst.pos.push(q[0], q[1], q[2]); dst.thick.push(t);
    }
    // зеркальное преобразование выворачивает оболочку — проверяем объём отдельно
    const sub = { pos: [], idx: s.idx.slice() };
    for (let v = base * 3; v < dst.pos.length; v++) sub.pos.push(dst.pos[v]);
    orient(sub);
    for (const i of sub.idx) dst.idx.push(base + i);
  }

  // ---------- шар
  function buildSphere(imgs, p) {
    const R = p.diameter / 2;
    const tMax = Math.max(p.tMax, p.tMin + 0.05), tMin = p.tMin;
    const ri = R - tMax;
    if (ri <= 3) throw new Error('Диаметр слишком мал для такой толщины стенки');
    // плотность сетки: от шага по поверхности (мм), иначе как задано lon/lat
    let N = Math.max(16, p.lon | 0);
    if (p.pitch > 0) N = Math.min(p.maxLon || 1440, Math.max(240, Math.round(TAU * R / p.pitch / 24) * 24));
    const M = p.pitch > 0 ? N / 2 : Math.max(8, p.lat | 0);
    let f = 1;
    for (const c of [4, 3, 2]) if (N % c === 0 && N / c >= 48) { f = c; break; }
    const NI = N / f, MI = Math.max(16, Math.round(M / 4));
    const lid = !!p.lid && p.holeD > 0;
    const hole = p.holeD > 0 ? Math.min(p.holeD / 2, ri * (lid ? 0.8 : 0.9)) : 0;

    let z0 = -R, thIn = PI, thOut = PI;
    if (hole > 0) { z0 = -Math.sqrt(ri * ri - hole * hole); thIn = Math.acos(z0 / ri); thOut = Math.acos(z0 / R); }
    const collar = hole > 0 ? Math.max(p.collar || 0, lid ? 3 : 0) : 0;
    const loop = !!p.loop;
    // петелька: отверстие loopD мм (4 нитка, 6 шнурок, 10 лента); без значения как раньше, по размеру шара
    const lHole = p.loopD > 0 ? p.loopD : 2 * (Math.max(3.5, Math.min(6, R * 0.12)) - 1.8);
    const lr = lHole >= 9 ? 2.2 : 1.8, lRr = lHole / 2 + lr;
    const pad = loop ? Math.max(8, lRr + lr + 2) : 0;   // у петельки сплошная «шапочка», мм по дуге

    // --- куда ложатся фото
    const n = imgs.length, bg = p.bg ?? 0.5;
    const wrap = p.mode === 'wrap' && n === 1;
    const rot = (p.rot || 0) * PI / 180;
    // сплошные зоны у петельки и у отверстия + плавный переход к фото, мм по дуге
    const ramp = Math.max(8, R * 0.2);
    const capTop = loop ? pad + ramp : 0;
    const capBot = hole > 0 ? R * (PI - thOut) + collar + ramp : 0;
    const latTop = PI / 2 - Math.max(capTop / R, 0.12), latBot = -PI / 2 + Math.max(capBot / R, 0.12);
    const latC = Math.max(latBot + 0.1, Math.min(latTop - 0.1, (p.vShift || 0) * PI / 180));
    const cl = Math.cos(latC), sl = Math.sin(latC);
    const lonPitch = TAU / N, latPitch = PI / M;
    // несколько фото: каждое занимает свой сектор целиком, стыки плавно перетекают
    const A = TAU / n;
    let band = null;
    if (n > 1 || wrap) {
      const Aw = wrap ? TAU : A;
      // полоса с фото помещается между сплошными зонами; если высоты мало, она сдвигается туда, где места больше
      const hMax = Math.max(0.15, (latTop - latBot) / 2);
      band = imgs.map((im, k) => {
        const want = Aw / (2 * (im.w / im.h)), hh = Math.min(want, hMax);
        const vk = hh / want;                                           // какая доля высоты фото помещается
        const vs = ((p.vShifts && p.vShifts[k]) || 0) * PI / 180;          // свой сдвиг фото вверх/вниз
        const lc = Math.max(latBot + hh, Math.min(latTop - hh, latC + vs));   // центр полосы
        const img = fitTo(im, Math.round(Aw / lonPitch), Math.round(2 * hh / latPitch / vk));
        // край полосы упирается в сплошную зону: там фото не уходит в фон, а плавно переходит в утолщение
        return { img, hh, vk, lc, atTop: lc + hh >= latTop - 1e-6, atBot: lc - hh <= latBot + 1e-6 };
      });
    }
    const wins = n > 1 || wrap ? [] : imgs.map((im, k) => {
      const aw = Math.min((p.span || 140) * PI / 180, 2.97);
      let sx = Math.sin(Math.min(aw / 2, 1.48)), sz = sx * im.h / im.w;
      const zT = Math.sin(latTop - latC), zB = Math.sin(latC - latBot), zMax = Math.min(zT, zB);
      if (sz > zMax) { sx *= zMax / sz; sz = zMax; }
      const touchTop = sz >= zT - 1e-6, touchBot = sz >= zB - 1e-6;
      const img = fitTo(im, Math.round(2 * Math.asin(Math.min(1, sx)) / lonPitch), Math.round(2 * Math.asin(Math.min(1, sz)) / latPitch));
      // доля окна под мягкий край 5 мм (по ширине и высоте)
      const fu = Math.min(0.2, 5 / (2 * R * Math.asin(Math.min(1, sx)))), fv = Math.min(0.2, 5 / (2 * R * Math.asin(Math.min(1, sz))));
      return { im: img, c: rot + k * TAU / n, sx, sz, touchTop, touchBot, fu, fv };
    });
    // ширина мягкого края фото ≈ 5 мм по поверхности: без колец-ступенек
    const seam = Math.min(0.09, A * 0.08), edgeV = Math.min(0.2, 5 / R);
    function bandVal(k, dl, lat) {
      const b = band[((k % n) + n) % n];
      const u = Math.min(1, Math.max(0, 0.5 + dl / (wrap ? TAU : A)));
      const vv = Math.max(-0.5, Math.min(0.5, (b.lc - lat) / (2 * b.hh)));  // −0.5..0.5 по высоте полосы
      return sample(b.img, u, 0.5 + vv * b.vk, wrap);
    }
    let who = -1;                                                      // какое фото дало яркость точке
    function bright(theta, phi) {
      const st = Math.sin(theta), ct = Math.cos(theta);
      who = -1;
      if (band) {
        const lat = PI / 2 - theta;
        const l = phi + PI / 2 - rot;
        const kk = wrap ? 0 : Math.round(l / A);
        const dl = wrap ? ((l + PI) % TAU + TAU) % TAU - PI : l - kk * A;
        const bk = band[((kk % n) + n) % n], hh = bk.hh, vv = Math.abs(bk.lc - lat) / hh;  // 0 в центре, 1 на краю
        const capSide = lat > bk.lc ? bk.atTop : bk.atBot;
        if (vv >= 1 && !capSide) return bg;
        who = ((kk % n) + n) % n;
        let val = bandVal(kk, dl, lat);
        if (!wrap) {                                                       // плавный стык с соседом
          const t = (Math.abs(dl) - (A / 2 - seam)) / seam;
          if (t > 0) { const sg = dl > 0 ? 1 : -1, f = 0.5 * smooth01(t); val = val * (1 - f) + bandVal(kk + sg, dl - sg * A, lat) * f; }
        }
        if (capSide) return val;
        const e = (1 - vv) * hh;                                           // до края полосы, рад
        return e < edgeV ? bg + (val - bg) * smooth01(e / edgeV) : val;
      }
      // окно: фото как будто смотрит на вас спереди (прямоугольная проекция)
      let best = 0.04, val = bg;
      for (const w of wins) {
        const l = phi + PI / 2 - w.c;
        const hx = st * Math.sin(l), df = st * Math.cos(l);
        const hz = ct * cl - df * sl, d = df * cl + ct * sl;
        if (d <= best) continue;
        const u = 0.5 + hx / (2 * w.sx); let v = 0.5 - hz / (2 * w.sz);
        // за краем, который упирается в сплошную зону, фото продолжается, чтобы утолщение шло без канавки
        const vt = v < 0 && w.touchTop, vb = v > 1 && w.touchBot;
        if (u < 0 || u > 1 || ((v < 0 || v > 1) && !vt && !vb)) continue;
        if (vt) v = 0; if (vb) v = 1;
        best = d; who = wins.indexOf(w);
        const ev = (v <= 0 && w.touchTop) || (v >= 1 && w.touchBot) ? 1 : Math.min(v, 1 - v);
        const s0 = sample(w.im, u, v, false);
        const eu = Math.min(u, 1 - u) / w.fu, evv = ((w.touchTop && v < 0.5) || (w.touchBot && v >= 0.5) ? 1 : ev) / w.fv;   // мягкий край окна
        const e = Math.min(1, eu, evv, (d - 0.04) / 0.25);                 // и у «горизонта» шара, где окно уходит вбок
        val = e < 1 ? bg + (s0 - bg) * smooth01(e) : s0;
      }
      return val;
    }
    const tf = thickFn(p, tMin, tMax);
    function thickAt(theta, phi) {
      if (collar > 0 && R * (thOut - theta) < collar) return tMax;
      if (pad > 0 && R * theta < pad) return tMax;
      let t = tf(bright(theta, phi));
      // у петельки и у отверстия стенка плавно утолщается: там держится вес шара и крышка
      if (pad > 0) { const s = (R * theta - pad) / ramp; if (s < 1) t = tMax + (t - tMax) * smooth01(s); }
      if (collar > 0) { const s = (R * (thOut - theta) - collar) / ramp; if (s < 1) t = tMax + (t - tMax) * smooth01(s); }
      return t;
    }

    // --- внешняя поверхность
    const ringsO = hole > 0 ? M : M - 1, ringsI = hole > 0 ? MI : MI - 1;
    const nO = 1 + ringsO * N + (hole > 0 ? 0 : 1), nI = 1 + ringsI * NI + (hole > 0 ? 0 : 1);
    const pos = new Float32Array((nO + nI) * 3), thick = new Float32Array(nO + nI), photoOf = new Int8Array(nO + nI).fill(-1);
    const cosP = new Float64Array(N), sinP = new Float64Array(N);
    for (let j = 0; j < N; j++) { cosP[j] = Math.cos(TAU * j / N); sinP[j] = Math.sin(TAU * j / N); }
    const put = (k, r, th, j, cs, sn) => { const s = Math.sin(th); pos[k * 3] = r * s * cs[j]; pos[k * 3 + 1] = r * s * sn[j]; pos[k * 3 + 2] = r * Math.cos(th); };

    let k = 0, sumTop = 0;
    const topO = k++;
    for (let i = 1; i <= ringsO; i++) {
      const th = thOut * i / M, last = hole > 0 && i === ringsO;
      for (let j = 0; j < N; j++) {
        who = -1;
        const t = last ? tMax : thickAt(th, TAU * j / N);
        photoOf[k] = who;
        if (i === 1) sumTop += t;
        thick[k] = t; put(k, ri + t, th, j, cosP, sinP); k++;
      }
    }
    thick[topO] = sumTop / N; pos[topO * 3 + 2] = ri + thick[topO];
    let botO = -1;
    if (hole === 0) { botO = k++; let s = 0; for (let j = 0; j < N; j++) s += thick[botO - N + j]; thick[botO] = s / N; pos[botO * 3 + 2] = -(ri + thick[botO]); }
    if (hole > 0) for (let j = 0; j < N; j++) pos[(k - N + j) * 3 + 2] = z0;

    // --- внутренняя поверхность
    const cosI = new Float64Array(NI), sinI = new Float64Array(NI);
    for (let j = 0; j < NI; j++) { cosI[j] = Math.cos(TAU * j / NI); sinI[j] = Math.sin(TAU * j / NI); }
    const topI = k++; pos[topI * 3 + 2] = ri; thick[topI] = tMax;
    const ring0I = k;
    for (let i = 1; i <= ringsI; i++) { const th = thIn * i / MI; for (let j = 0; j < NI; j++) { put(k, ri, th, j, cosI, sinI); thick[k] = tMax; k++; } }
    if (hole > 0) for (let j = 0; j < NI; j++) pos[(k - NI + j) * 3 + 2] = z0;
    let botI = -1;
    if (hole === 0) { botI = k++; pos[botI * 3 + 2] = -ri; thick[botI] = tMax; }

    // --- треугольники
    const tris = [];
    const ro = (i, j) => 1 + (i - 1) * N + (j % N), rI = (i, j) => ring0I + (i - 1) * NI + (j % NI);
    for (let j = 0; j < N; j++) tris.push(topO, ro(1, j), ro(1, j + 1));
    for (let j = 0; j < NI; j++) tris.push(topI, rI(1, j + 1), rI(1, j));
    for (let i = 1; i < ringsO; i++) for (let j = 0; j < N; j++) { const a = ro(i, j), b = ro(i + 1, j), c = ro(i + 1, j + 1), d = ro(i, j + 1); tris.push(a, b, c, a, c, d); }
    for (let i = 1; i < ringsI; i++) for (let j = 0; j < NI; j++) { const a = rI(i, j), b = rI(i + 1, j), c = rI(i + 1, j + 1), d = rI(i, j + 1); tris.push(a, c, b, a, d, c); }
    if (hole === 0) {
      for (let j = 0; j < N; j++) tris.push(ro(ringsO, j), botO, ro(ringsO, j + 1));
      for (let j = 0; j < NI; j++) tris.push(rI(ringsI, j + 1), botI, rI(ringsI, j));
    } else {
      for (let q = 0; q < NI; q++) {
        const I0 = rI(ringsI, q), I1 = rI(ringsI, q + 1);
        for (let m = q * f; m < (q + 1) * f; m++) tris.push(ro(ringsO, m), I0, ro(ringsO, m + 1));
        tris.push(I0, I1, ro(ringsO, (q + 1) * f));
      }
    }

    const out = { pos: Array.from(pos), idx: tris, thick: Array.from(thick) };
    // части модели: диапазоны треугольников и вершин (для кисти и цветов)
    const parts = [{ name: 'ball', t0: 0, t1: tris.length / 3, v0: 0, v1: pos.length / 3 }];
    const mark = (name, t0, v0) => parts.push({ name, t0, t1: out.idx.length / 3, v0, v1: out.pos.length / 3 });
    // петелька: тор в плоскости XZ, нижняя часть утоплена в сплошную шапочку
    if (loop) {
      const Rr = lRr, r = lr;
      // низ кольца утоплен в стенку, а отверстие целиком выше наружной поверхности (+1 мм)
      const zc = ri + Math.max(0.6 + Rr + r, tMax + 1 + Rr - r);
      const t0 = out.idx.length / 3, v0 = out.pos.length / 3;
      append(out, sweep(circle(r, 16, Rr, 0), 48), tMax, (x, y, z) => [x, z, zc + y]);
      mark('loop', t0, v0);
    }
    // втулка под защёлку крышки: труба внутри шара от плоскости отверстия
    const sleeve = { h: 5, w: 2 };
    if (lid) { const t0 = out.idx.length / 3, v0 = out.pos.length / 3; append(out, sweep([[hole, z0], [hole + sleeve.w, z0], [hole + sleeve.w, z0 + sleeve.h], [hole, z0 + sleeve.h]], Math.max(64, NI)), tMax); mark('sleeve', t0, v0); }

    const mesh = finish(Float32Array.from(out.pos), Uint32Array.from(out.idx), Float32Array.from(out.thick), {
      tMin, tMax, frameT: tMax,
      extra: [['Ø снаружи', 2 * R], ['Ø внутри', 2 * ri], ['Отверстие', hole ? 2 * hole : 'нет']], parts, R, n });
    const po = new Int8Array(mesh.pos.length / 3).fill(-1); po.set(photoOf.subarray(0, Math.min(photoOf.length, po.length))); mesh.photoOf = po;
    if (lid) mesh.lid = buildLid(hole, Math.sqrt(R * R - z0 * z0), sleeve, p);
    return mesh;
  }

  // Крышка: фланец + 4 пружинящих лепестка с зубом, который заскакивает за край втулки
  function buildLid(hole, rBottom, sleeve, p) {
    const gap = Math.max(0, p.lidGap ?? 0.2), ft = 1.6;
    const Rf = Math.min(rBottom - 0.5, hole + 4);
    const out = { pos: [], idx: [], thick: [] };
    const rO = hole - gap, rI = rO - 1.2, bd = 0.5;
    const slot = Math.max(0, p.wireSlot || 0);
    if (slot > 0) {
      // прорезь под провод гирлянды: от края фланца внутрь отверстия, между лепестками (угол 0),
      // провод заводится сбоку, после того как гирлянда уложена в шар
      const rIn = Math.max(4, rI - 2.5), al = Math.asin(Math.min(0.9, slot / 2 / rIn));
      append(out, lathe([[0, 0], [rIn, 0], [rIn, ft], [0, ft]], 96), 3);
      append(out, sweep([[rIn - 0.4, 0], [Rf - 0.5, 0], [Rf, 0.5], [Rf, ft], [rIn - 0.4, ft]], 90, al, TAU - al), 3);
    } else append(out, lathe([[0, 0], [Rf - 0.5, 0], [Rf, 0.5], [Rf, ft], [0, ft]], 96), 3);
    const zb = ft - 0.6, zs = ft + sleeve.h + gap, zt = zs + 1.2;
    // профиль лепестка (r,z), обход против часовой; веер торца от вершины 0 = (rI, zt)
    const prof = [[rI, zt], [rI, zb], [rO, zb], [rO, zs], [rO + bd, zs + 0.1], [rO + bd, zs + 0.4], [rO, zt]];
    for (let q = 0; q < 4; q++) {
      const a0 = q * TAU / 4 + 0.3, a1 = a0 + TAU / 4 - 0.6;
      append(out, sweep(prof, 14, a0, a1), 3);
    }
    return finish(Float32Array.from(out.pos), Uint32Array.from(out.idx), Float32Array.from(out.thick),
      { tMin: 3, tMax: 3, frameT: 3, extra: [['Ø крышки', 2 * Rf], ['Зазор', gap]].concat(p.wireSlot > 0 ? [['Прорезь под провод', p.wireSlot]] : []) });
  }

  // ---------- плоская / дуга внутрь / дуга наружу / цилиндр
  function buildSlab(imgs, p) {
    const shape = p.shape;
    const tMax = Math.max(p.tMax, p.tMin + 0.05), tMin = p.tMin;
    const cyl = shape === 'cylinder', n = imgs.length;
    const W = cyl ? PI * p.diameter : p.width;
    const fw = Math.max(0, p.frame || 0);
    const fT = tMax + (fw > 0 ? (p.frameExtra ?? 1) : 0);
    const gap = n > 1 ? Math.max(fw, 2) : 0;                 // перемычка между фото
    // на цилиндре несколько фото встают вплотную по всему кругу; охват — только для одного фото
    const cs = cyl ? (n > 1 ? 1 : Math.max(0.1, Math.min(1, (p.cylSpan || 360) / 360))) : 1;
    let cells, Hp;
    if (cyl) {                                               // фото равномерно по кругу
      const sector = W / n, cw = sector * cs;          // первое фото по центру спереди (x = W/2)
      cells = imgs.map((im, k) => ({ im, x0: ((W / 2 - cw / 2 + sector * k) % W + W) % W, w: cw, h: cw * im.h / im.w }));
    } else {                                                 // фото в ряд
      const cw = (W - 2 * fw - (n - 1) * gap) / n;
      if (cw <= 5) throw new Error('Рамка шире самой картинки');
      cells = imgs.map((im, k) => ({ im, x0: fw + k * (cw + gap), w: cw, h: cw * im.h / im.w }));
    }
    Hp = Math.max(...cells.map(c => c.h));
    const H = Hp + 2 * fw, bg = p.bg ?? 0.5;
    const shift = cyl ? ((p.rot || 0) / 360) * W : 0;
    const step = Math.max(0.1, p.step || 0.3, Math.sqrt(W * H / (p.maxPts || 250000)));
    const NU = cyl ? Math.max(24, Math.round(W / step)) : Math.max(2, Math.round(W / step) + 1);
    const NV = Math.max(2, Math.round(H / step) + 1);
    for (const c of cells) c.im = fitTo(c.im, Math.round(c.w / step), Math.round(c.h / step));
    const A = cyl ? TAU : Math.max(0.05, Math.min(TAU * 0.95, (p.arc || 120) * PI / 180));
    const rho = W / A;
    if (shape === 'arcIn' && rho <= fT + 1) throw new Error('Слишком сильный изгиб для такой толщины');
    const tf = thickFn(p, tMin, tMax);

    const T = new Float32Array(NU * NV);
    for (let j = 0; j < NV; j++) {
      const z = H - j * H / (NV - 1);
      for (let i = 0; i < NU; i++) {
        const x = cyl ? i * W / NU : i * W / (NU - 1);
        let t;
        if (fw > 0 && (z < fw - 1e-6 || z > H - fw + 1e-6 || (!cyl && (x < fw - 1e-6 || x > W - fw + 1e-6)))) t = fT;
        else {
          const xs = cyl ? ((x - shift) % W + W) % W : x;
          t = cyl && fw === 0 ? tf(bg) : fT;                  // между фото — перемычка как рамка (или фон)
          for (const c of cells) {
            const lx = cyl ? ((xs - c.x0) % W + W) % W : xs - c.x0;
            if (lx < -1e-6 || lx > c.w + 1e-6) continue;
            const top = fw + (Hp - c.h) / 2, v = (H - z - top) / c.h, u = Math.min(1, Math.max(0, lx / c.w));
            t = v < 0 || v > 1 ? (cyl ? tf(bg) : fT) : tf(sample(c.im, u, v, false));
            break;
          }
        }
        T[j * NU + i] = t;
      }
    }

    const nV = NU * NV, pos = new Float32Array(nV * 2 * 3), thick = new Float32Array(nV * 2);
    const set = (k, x, y, z) => { pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z; };
    for (let j = 0; j < NV; j++) {
      const z = H - j * H / (NV - 1);
      for (let i = 0; i < NU; i++) {
        const k = j * NU + i, t = T[k];
        const x = cyl ? i * W / NU : i * W / (NU - 1);
        thick[k] = t; thick[nV + k] = t;
        if (shape === 'flat') { set(k, x - W / 2, 0, z); set(nV + k, x - W / 2, -t, z); continue; }
        const a = (x / W - 0.5) * A, sa = Math.sin(a), ca = Math.cos(a);
        if (shape === 'arcIn') { set(k, rho * sa, -rho + rho * ca, z); set(nV + k, (rho - t) * sa, -rho + (rho - t) * ca, z); }
        else { set(k, rho * sa, rho - rho * ca, z); set(nV + k, (rho + t) * sa, rho - (rho + t) * ca, z); }
      }
    }

    const tris = [];
    const F = (i, j) => nV + j * NU + (i % NU), B = (i, j) => j * NU + (i % NU);
    const iMax = cyl ? NU : NU - 1;
    for (let j = 0; j < NV - 1; j++) for (let i = 0; i < iMax; i++) {
      tris.push(F(i, j), F(i + 1, j), F(i + 1, j + 1), F(i, j), F(i + 1, j + 1), F(i, j + 1));
      tris.push(B(i, j), B(i + 1, j + 1), B(i + 1, j), B(i, j), B(i, j + 1), B(i + 1, j + 1));
    }
    const wall = (xi, xj, yi, yj) => { const X = F(xi, xj), Y = F(yi, yj), Xb = B(xi, xj), Yb = B(yi, yj); tris.push(Y, X, Xb, Y, Xb, Yb); };
    for (let i = 0; i < iMax; i++) { wall(i, 0, i + 1, 0); wall(i + 1, NV - 1, i, NV - 1); }
    if (!cyl) for (let j = 0; j < NV - 1; j++) { wall(0, j + 1, 0, j); wall(NU - 1, j, NU - 1, j + 1); }

    const idx = Uint32Array.from(tris);
    if (signedVolume(pos, idx) < 0) for (let q = 0; q < idx.length; q += 3) { const s = idx[q + 1]; idx[q + 1] = idx[q + 2]; idx[q + 2] = s; }
    const extra = cyl ? [['Ø внутри', p.diameter], ['Ø снаружи', p.diameter + 2 * Math.max(tMax, fT)]]
      : shape === 'flat' ? [] : [['Изгиб', Math.round(A * 180 / PI) + '°']];
    return finish(pos, idx, thick, { tMin, tMax, frameT: fT, extra, step });
  }

  function signedVolume(pos, idx) {
    let v = 0;
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
      v += pos[a] * (pos[b + 1] * pos[c + 2] - pos[b + 2] * pos[c + 1])
         - pos[a + 1] * (pos[b] * pos[c + 2] - pos[b + 2] * pos[c])
         + pos[a + 2] * (pos[b] * pos[c + 1] - pos[b + 1] * pos[c]);
    }
    return v / 6;
  }

  function finish(pos, idx, thick, info) {
    const mn = [Infinity, Infinity, Infinity], mx = [-Infinity, -Infinity, -Infinity];
    for (let v = 0; v < pos.length; v += 3) for (let a = 0; a < 3; a++) { const q = pos[v + a]; if (q < mn[a]) mn[a] = q; if (q > mx[a]) mx[a] = q; }
    const off = [(mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, mn[2]];
    for (let v = 0; v < pos.length; v += 3) for (let a = 0; a < 3; a++) pos[v + a] -= off[a];
    const tris = idx.length / 3, volume = signedVolume(pos, idx) / 1000;
    return { pos, idx, thick, info: Object.assign(info, {
      size: [mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]], tris, bytes: 84 + 50 * tris, zc: -off[2],
      volume, grams: volume * 1.24, range: RANGE }) };
  }

  // imgs — одно изображение или массив (до 4)
  const prepCache = typeof WeakMap !== 'undefined' ? new WeakMap() : null;
  function prepared(im, p) {
    const key = [p.smooth, p.contrast, p.brightness, p.gamma, p.invert].join('|');
    const c = prepCache && prepCache.get(im);
    if (c && c.key === key) return c.img;
    const img = prepare(im, p);
    if (prepCache) prepCache.set(im, { key, img });
    return img;
  }
  function build(src, p) {
    const list = (Array.isArray(src) ? src : [src]).slice(0, 4).map(im => prepared(im, p));
    if (!list.length) throw new Error('Нет фото');
    const sh = p.shape || 'sphere';
    if (sh === 'sphere' || sh === 'ornament') return buildSphere(list, { ...p, loop: sh === 'ornament' ? p.loop !== false : false });
    return buildSlab(list, p);
  }

  function toSTL(mesh, name) {
    const { pos, idx } = mesh, nt = idx.length / 3;
    const buf = new ArrayBuffer(84 + nt * 50), dv = new DataView(buf);
    const head = (name || 'lithophane').slice(0, 79);
    for (let i = 0; i < head.length; i++) dv.setUint8(i, head.charCodeAt(i) & 0x7f);
    dv.setUint32(80, nt, true);
    let o = 84;
    for (let t = 0; t < nt; t++) {
      const a = idx[t * 3] * 3, b = idx[t * 3 + 1] * 3, c = idx[t * 3 + 2] * 3;
      const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2];
      const vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const l = Math.hypot(nx, ny, nz) || 1;
      dv.setFloat32(o, nx / l, true); dv.setFloat32(o + 4, ny / l, true); dv.setFloat32(o + 8, nz / l, true); o += 12;
      for (const q of [a, b, c]) { dv.setFloat32(o, pos[q], true); dv.setFloat32(o + 4, pos[q + 1], true); dv.setFloat32(o + 8, pos[q + 2], true); o += 12; }
      dv.setUint16(o, 0, true); o += 2;
    }
    return buf;
  }

  const api = { build, toSTL, prepare, RANGE };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.LithoCore = api;
})(typeof window !== 'undefined' ? window : globalThis);
