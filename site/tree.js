/* Ёлка: шары заказа висят на ветках, внутри горит светодиод.
   Всё в миллиметрах, ось Y вверх. Ёлка ≈ 1,2 м, поэтому шар 80 мм выглядит в настоящем масштабе.
   Новый шар опускается на нитке, качается и загорается. */
(function (root) {
  'use strict';
  function TreeScene(THREE) {
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0f1012);
    scene.fog = new THREE.Fog(0x0f1012, 2600, 6500);
    const camera = new THREE.PerspectiveCamera(35, 1, 5, 20000);
    const calm = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

    scene.add(new THREE.HemisphereLight(0x8a96aa, 0x1a1a1a, 0.38));
    const fill = new THREE.DirectionalLight(0xc4d2ff, 0.22); fill.position.set(400, 900, 1600); scene.add(fill);
    const glowTree = new THREE.PointLight(0xffbe6a, 0.55, 1500, 2); glowTree.position.set(0, 650, 0); scene.add(glowTree);

    // ---------- ёлка
    const Y0 = 220, HT = 960, RB = 440;
    const rAt = y => Math.max(0, RB * (1 - (y - Y0) / HT));
    let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const floor = new THREE.Mesh(new THREE.CircleGeometry(2600, 72), new THREE.MeshStandardMaterial({ color: 0x1b1c1f, roughness: 1 }));
    floor.rotation.x = -Math.PI / 2; scene.add(floor);
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(170, 140, 190, 32), new THREE.MeshStandardMaterial({ color: 0x5b3e2b, roughness: 0.8 }));
    pot.position.y = 95; scene.add(pot);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(26, 36, 260, 12), new THREE.MeshStandardMaterial({ color: 0x4a3324, roughness: 0.9 }));
    trunk.position.y = 280; scene.add(trunk);
    const greens = [0x1c4a2b, 0x215433, 0x275f3a, 0x1a4428];
    for (let t = 0; t < 8; t++) {
      const y = Y0 + t * 112, h = 250 - t * 12, r = rAt(y) * 1.02 + 20;
      const g = new THREE.ConeGeometry(r, h, 28, 3, true);
      const pa = g.attributes.position;
      for (let i = 0; i < pa.count; i++) {
        const py = pa.getY(i);
        if (py < -h / 2 + 1) { const k = 0.8 + rnd() * 0.32; pa.setX(i, pa.getX(i) * k); pa.setZ(i, pa.getZ(i) * k); pa.setY(i, py - rnd() * 26); }
      }
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: greens[t % 4], roughness: 0.92, flatShading: true, side: THREE.DoubleSide }));
      m.position.y = y + h / 2 - 20; scene.add(m);
    }
    // веточки-иголки
    const SPR = 1300, spr = new THREE.InstancedMesh(new THREE.ConeGeometry(9, 120, 5), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, flatShading: true }), SPR);
    const o = new THREE.Object3D(), col = new THREE.Color();
    for (let i = 0; i < SPR; i++) {
      const y = Y0 + 20 + Math.pow(rnd(), 0.75) * (HT - 90), a = rnd() * Math.PI * 2, r = rAt(y) * (0.78 + rnd() * 0.26);
      o.position.set(r * Math.sin(a), y, r * Math.cos(a));
      o.rotation.set(0, 0, 0); o.lookAt(r * 3 * Math.sin(a), y - r * 1.2, r * 3 * Math.cos(a)); o.rotateX(Math.PI / 2);
      o.scale.setScalar(0.7 + rnd() * 0.6); o.updateMatrix(); spr.setMatrixAt(i, o.matrix);
      spr.setColorAt(i, col.setHSL(0.36 + rnd() * 0.05, 0.45, 0.18 + rnd() * 0.1));
    }
    scene.add(spr);
    // гирлянда
    const NB = 170, bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(5.5, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), NB);
    const ph = [];
    for (let i = 0; i < NB; i++) {
      const f = i / NB, y = Y0 + 40 + f * (HT - 120), a = f * Math.PI * 2 * 6.5, r = rAt(y) * 0.98 + 6;
      o.position.set(r * Math.sin(a), y, r * Math.cos(a)); o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.updateMatrix();
      bulbs.setMatrixAt(i, o.matrix); ph.push([rnd() * 6.3, 0.6 + rnd() * 1.6]);
    }
    scene.add(bulbs);
    // звезда
    const sh = new THREE.Shape();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 24 : 58, a = i / 10 * Math.PI * 2; i ? sh.lineTo(r * Math.sin(a), r * Math.cos(a)) : sh.moveTo(r * Math.sin(a), r * Math.cos(a)); }
    const star = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 12, bevelEnabled: true, bevelSize: 3, bevelThickness: 3, bevelSegments: 1 }),
      new THREE.MeshStandardMaterial({ color: 0xe9c068, emissive: 0x6b4a12, roughness: 0.35, metalness: 0.6 }));
    star.position.set(0, Y0 + HT + 30, -6); scene.add(star);
    // подарки
    [[-330, 260, 150, 0xa8322a], [290, 300, 130, 0x2b4f9e], [-80, 430, 110, 0xc9a24d]].forEach(([x, z, s, c], i) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(s, s * 0.8, s), new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 }));
      b.position.set(x, s * 0.4, z); b.rotation.y = 0.4 * i - 0.3; scene.add(b);
      const rib = new THREE.Mesh(new THREE.BoxGeometry(s * 1.01, s * 0.81, s * 0.16), new THREE.MeshStandardMaterial({ color: 0xece3d0, roughness: 0.5 }));
      rib.position.copy(b.position); rib.rotation.y = b.rotation.y; scene.add(rib);
    });

    // ---------- места для шаров: [доля высоты, угол]; первое — спереди
    const SLOTS = [[0.42, 0], [0.55, -0.62], [0.3, 0.66], [0.62, 0.55], [0.27, -0.75], [0.72, -0.05], [0.47, 1.15], [0.47, -1.2],
      [0.18, 0.15], [0.38, 1.75], [0.38, -1.8], [0.8, 0.6], [0.66, 1.6], [0.66, -1.6], [0.2, 1.3], [0.2, -1.35]];
    const FLOOR = [[-430, 470], [430, 470], [-620, 260], [620, 260], [0, 620], [-250, 700], [250, 700]];
    const LED = { warm: [1, 0.82, 0.58], cold: [0.82, 0.9, 1], color: null };
    let led = 'warm';
    const orn = new Map(); let lights = [];
    const hc = document.createElement('canvas'); hc.width = hc.height = 128;
    { const g = hc.getContext('2d'), rg = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      rg.addColorStop(0, 'rgba(255,255,255,0.9)'); rg.addColorStop(0.35, 'rgba(255,255,255,0.35)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = rg; g.fillRect(0, 0, 128, 128); }
    const haloTex = new THREE.CanvasTexture(hc);
    for (let i = 0; i < 6; i++) { const l = new THREE.PointLight(0xffd29a, 0, 520, 2); scene.add(l); lights.push(l); }

    // провод гирлянды: от розетки на полу через все шары с гирляндой внутри
    const WMAX = 18 * 40, wireGeo = new THREE.BufferGeometry();
    wireGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(WMAX * 3), 3));
    const wire = new THREE.Line(wireGeo, new THREE.LineBasicMaterial({ color: 0xe2c48c }));
    wire.frustumCulled = false; scene.add(wire);
    const PLUG = new THREE.Vector3(260, 4, 240);
    function drawWire() {
      const pts = [];
      for (const ob of orn.values()) if (ob.garland && ob.kind === 'hang') { const v = new THREE.Vector3(); ob.mesh.localToWorld(v.set(0, 0, 1)); pts.push(v); }
      if (!pts.length) { wire.visible = false; return; }
      wire.visible = true; pts.unshift(PLUG);
      const arr = wireGeo.attributes.position.array; let k = 0;
      for (let i = 0; i + 1 < pts.length && k < WMAX - 40; i++) {
        // провод идёт вокруг ёлки снаружи веток (по углу и радиусу), с провисанием
        const a = pts[i], b = pts[i + 1], sag = 18 + a.distanceTo(b) * 0.1;
        const aa = Math.atan2(a.x, a.z); let da = Math.atan2(b.x, b.z) - aa; da = ((da + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;
        const ra = Math.hypot(a.x, a.z), rb = Math.hypot(b.x, b.z);
        for (let s = 0; s <= 39; s++) {
          const t = s / 39, y = a.y + (b.y - a.y) * t - sag * 4 * t * (1 - t), an = aa + da * t;
          const r = Math.max(ra + (rb - ra) * t, y > Y0 ? rAt(y) + 38 : 0);
          arr[k * 3] = r * Math.sin(an); arr[k * 3 + 1] = y; arr[k * 3 + 2] = r * Math.cos(an); k++;
        }
      }
      wireGeo.setDrawRange(0, k); wireGeo.attributes.position.needsUpdate = true;
    }
    function place(kind, iHang, iFloor) {
      if (kind === 'hang') {
        const [f, a] = SLOTS[iHang % SLOTS.length], y = Y0 + f * HT, r = rAt(y) + 48;
        return { hook: new THREE.Vector3(r * Math.sin(a), y, r * Math.cos(a)) };
      }
      const [x, z] = FLOOR[iFloor % FLOOR.length];
      return { floor: new THREE.Vector3(x, 0, z) };
    }

    /* list: [{key, geo (BufferGeometry с цветом свечения), size:[x,y,z], kind:'hang'|'floor', isNew, current, lid}] */
    function set(list) {
      const keep = new Set();
      let ih = 0, ifl = 0;
      list.forEach(it => {
        keep.add(it.key);
        let ob = orn.get(it.key);
        if (ob && ob.geo !== it.geo) { scene.remove(ob.root); ob.mat.dispose(); ob.halo.material.dispose(); orn.delete(it.key); ob = null; }
        const pl = place(it.kind, it.kind === 'hang' ? ih++ : 0, it.kind === 'floor' ? ifl++ : 0);
        if (!ob) {
          const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
          const mesh = new THREE.Mesh(it.geo, mat);
          const holder = new THREE.Group(); holder.rotation.x = -Math.PI / 2; holder.add(mesh);
          const pivot = new THREE.Group(); pivot.add(holder);
          const rootG = new THREE.Group(); rootG.add(pivot);
          let thread = null;
          if (it.kind === 'hang') {
            mesh.position.z = -it.size[2] - 40;               // верх петельки на 40 мм ниже ветки
            const tg = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -44, 0)]);
            thread = new THREE.Line(tg, new THREE.LineBasicMaterial({ color: 0xd9c9a3 })); pivot.add(thread);
          }
          const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
          halo.position.set(0, 0, it.size[2] * 0.45); halo.scale.setScalar(Math.max(it.size[0], it.size[2]) * 2.6); mesh.add(halo);
          scene.add(rootG);
          ob = { root: rootG, pivot, mesh, mat, halo, geo: it.geo, size: it.size, kind: it.kind, t0: it.isNew && !calm ? -1 : 0, lit: it.isNew && !calm ? 0 : 1, phase: Math.random() * 6 };
          orn.set(it.key, ob);
        }
        ob.current = !!it.current; ob.garland = !!it.garland;
        if (pl.hook) ob.root.position.copy(pl.hook); else ob.root.position.copy(pl.floor);
        ob.home = ob.root.position.clone();
        if (it.isNew && !calm) { ob.t0 = -1; ob.lit = 0; }
      });
      for (const [k, ob] of orn) if (!keep.has(k)) { scene.remove(ob.root); ob.mat.dispose(); ob.halo.material.dispose(); orn.delete(k); }
      focusCurrent();
    }

    // ---------- камера: орбита вокруг цели
    const cam = { az: 0.15, el: 0.12, dist: 520, target: new THREE.Vector3(0, 650, 0) }, want = { az: 0.15, el: 0.12, dist: 520, target: new THREE.Vector3(0, 650, 0) };
    let whole = false;
    function focusCurrent() {
      let cur = null; for (const ob of orn.values()) if (ob.current) cur = ob;
      if (whole || !cur) { want.target.set(0, 620, 0); want.dist = 2900; want.el = 0.1; return; }
      const p = cur.home.clone(); if (cur.kind === 'hang') p.y -= cur.size[2] / 2 + 40; else p.y += cur.size[2] / 2;
      want.target.copy(p); want.dist = Math.max(520, cur.size[2] * 8); want.az = Math.atan2(p.x, p.z) || 0; want.el = 0.16;
    }
    function orbit(dx, dy) { want.az -= dx * 0.006; want.el = Math.max(-0.2, Math.min(1.2, want.el + dy * 0.005)); }
    function zoom(f) { want.dist = Math.max(220, Math.min(6000, want.dist * f)); }
    function setWhole(v) { whole = v; focusCurrent(); }

    function tick(now) {
      const k = calm ? 1 : 0.09;
      cam.az += (want.az - cam.az) * k; cam.el += (want.el - cam.el) * k; cam.dist += (want.dist - cam.dist) * k; cam.target.lerp(want.target, k);
      camera.position.set(cam.target.x + cam.dist * Math.cos(cam.el) * Math.sin(cam.az), cam.target.y + cam.dist * Math.sin(cam.el), cam.target.z + cam.dist * Math.cos(cam.el) * Math.cos(cam.az));
      camera.lookAt(cam.target);
      const t = now / 1000;
      // гирлянда мерцает
      for (let i = 0; i < NB; i++) { const v = calm ? 0.9 : 0.55 + 0.45 * Math.max(0, Math.sin(t * ph[i][1] + ph[i][0])); bulbs.setColorAt(i, col.setRGB(1 * v, 0.78 * v, 0.45 * v)); }
      bulbs.instanceColor.needsUpdate = true;
      let ledC = LED[led] || null;
      if (!ledC) { const h = (t * 0.07) % 1; col.setHSL(h, 0.85, 0.62); ledC = [col.r, col.g, col.b]; }
      const lit = [];
      for (const ob of orn.values()) {
        if (ob.t0 === -1) ob.t0 = now;
        const age = (now - ob.t0) / 1000;
        let drop = 0, swing = 0;
        if (ob.kind === 'hang') {
          if (age < 1.1) { const e = 1 - Math.pow(1 - age / 1.1, 3); drop = (1 - e) * 320; }
          const a = age < 1.1 ? 0 : 0.22 * Math.exp(-(age - 1.1) * 1.3);
          swing = a * Math.sin((age - 1.1) * 4.2) + (calm ? 0 : 0.025 * Math.sin(t * 0.9 + ob.phase));
          ob.root.position.set(ob.home.x, ob.home.y + drop, ob.home.z);
          ob.pivot.rotation.set(swing * 0.35, 0, swing);
        } else if (age < 0.9) {
          const e = 1 - Math.pow(1 - age / 0.9, 3); ob.root.scale.setScalar(0.6 + 0.4 * e);
        } else ob.root.scale.setScalar(1);
        if (ob.lit < 1 && age > (ob.kind === 'hang' ? 1.3 : 0.6)) ob.lit = Math.min(1, ob.lit + 0.025);
        const s = 0.14 + 1.15 * ob.lit;
        ob.mat.color.setRGB(ledC[0] * s, ledC[1] * s, ledC[2] * s);
        ob.halo.material.color.setRGB(ledC[0], ledC[1], ledC[2]); ob.halo.material.opacity = 0.5 * ob.lit;
        if (ob.lit > 0) lit.push(ob);
      }
      drawWire();
      // свет из шаров на ветки: сначала текущий, потом остальные
      lit.sort((a, b) => (b.current ? 1 : 0) - (a.current ? 1 : 0));
      lights.forEach((l, i) => {
        const ob = lit[i];
        if (!ob) { l.intensity = 0; return; }
        const c = new THREE.Vector3(); ob.mesh.getWorldPosition(c);
        c.y += ob.kind === 'hang' ? 0 : ob.size[2] / 2;
        if (ob.kind === 'hang') { ob.mesh.localToWorld(c.set(0, 0, ob.size[2] * 0.45)); }
        l.position.copy(c); l.color.setRGB(ledC[0], ledC[1], ledC[2]); l.intensity = 1.6 * ob.lit;
      });
      return true;
    }
    function setLed(m) { led = m; }
    return { scene, camera, set, tick, orbit, zoom, setWhole, setLed, get whole() { return whole; } };
  }
  root.TreeScene = TreeScene;
})(typeof window !== 'undefined' ? window : globalThis);
