/* Сборка проекта Bambu Studio (.3mf) прямо в браузере.
   В файле: модель (сжатая, без повторов вершин), настройки печати для Bambu Lab A1 0.4 + PLA Basic
   с параметрами литофании, блокировщик поддержек внутри шара и крышка на той же пластине.
   Работает в браузере (window.Bambu3MF) и в Node 18+ (require). Шаблон настроек: window.BAMBU_A1. */
(function (root) {
  'use strict';
  const APP = 'BambuStudio-02.09.01.70';
  const BED = 256;

  // ---------- zip
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(b) { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  async function deflate(bytes) {
    if (typeof CompressionStream === 'undefined') return null;
    try {
      const s = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'));
      return new Uint8Array(await new Response(s).arrayBuffer());
    } catch (e) { return null; }
  }
  async function zip(files) {               // files: [{name, data: Uint8Array}]
    const enc = new TextEncoder(), parts = [], central = []; let off = 0;
    for (const f of files) {
      const name = enc.encode(f.name), crc = crc32(f.data);
      const z = await deflate(f.data), method = z ? 8 : 0, body = z || f.data;
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, method, true);
      h.setUint32(14, crc, true); h.setUint32(18, body.length, true); h.setUint32(22, f.data.length, true); h.setUint16(26, name.length, true);
      parts.push(new Uint8Array(h.buffer), name, body);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, method, true);
      c.setUint32(16, crc, true); c.setUint32(20, body.length, true); c.setUint32(24, f.data.length, true); c.setUint16(28, name.length, true);
      c.setUint32(42, off, true);
      central.push(new Uint8Array(c.buffer), name);
      off += 30 + name.length + body.length;
    }
    const cdSize = central.reduce((s, b) => s + b.length, 0);
    const e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true);
    e.setUint32(12, cdSize, true); e.setUint32(16, off, true);
    return new Blob([...parts, ...central, new Uint8Array(e.buffer)], { type: 'model/3mf' });
  }

  // ---------- сетки
  const num = v => { const r = Math.round(v * 1000) / 1000; return r === 0 ? '0' : String(r); };
  function meshXML(id, mesh, type) {
    const { pos, idx } = mesh, out = [];
    out.push(`  <object id="${id}" type="${type}">\n   <mesh>\n    <vertices>\n`);
    for (let i = 0; i < pos.length; i += 3) out.push(`<vertex x="${num(pos[i])}" y="${num(pos[i + 1])}" z="${num(pos[i + 2])}"/>\n`);
    out.push('    </vertices>\n    <triangles>\n');
    for (let i = 0; i < idx.length; i += 3) out.push(`<triangle v1="${idx[i]}" v2="${idx[i + 1]}" v3="${idx[i + 2]}"/>\n`);
    out.push('    </triangles>\n   </mesh>\n  </object>\n');
    return out.join('');
  }
  function cylinder(r, z0, z1, seg = 64) {     // замкнутый цилиндр для блокировщика
    const pos = [0, 0, z0, 0, 0, z1], idx = [];
    for (let i = 0; i < seg; i++) { const a = 2 * Math.PI * i / seg; pos.push(r * Math.cos(a), r * Math.sin(a), z0, r * Math.cos(a), r * Math.sin(a), z1); }
    for (let i = 0; i < seg; i++) {
      const j = (i + 1) % seg, b0 = 2 + 2 * i, t0 = b0 + 1, b1 = 2 + 2 * j, t1 = b1 + 1;
      idx.push(0, b1, b0, 1, t0, t1, b0, b1, t1, b0, t1, t0);
    }
    return { pos, idx };
  }

  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const M = '<?xml version="1.0" encoding="UTF-8"?>\n';
  const NS = 'xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:BambuStudio="http://schemas.bambulab.com/package/2021" xmlns:p="http://schemas.microsoft.com/3dmanufacturing/production/2015/06" requiredextensions="p"';

  /* objects: [{ name, mesh, blocker: {r, z0, z1} | null, support: bool }]
     Первый объект в центре стола, крышка рядом (или в углу, если шар большой). */
  async function build(objects, opt = {}) {
    const tpl = opt.settings || root.BAMBU_A1;
    if (!tpl) throw new Error('Нет шаблона настроек Bambu');
    let nextId = 1; const subs = [], tops = [];
    for (const o of objects) {
      const parts = [{ id: nextId++, mesh: o.mesh, type: 'model', sub: 'normal_part', name: o.name }];
      if (o.blocker) parts.push({ id: nextId++, mesh: cylinder(o.blocker.r, o.blocker.z0, o.blocker.z1), type: 'other', sub: 'support_blocker', name: 'Блокировщик поддержек' });
      subs.push(...parts); tops.push({ o, parts });
    }
    tops.forEach(t => { t.id = nextId++; });

    // раскладка на столе A1 (256×256)
    const w = t => Math.max(t.o.mesh.info ? t.o.mesh.info.size[0] : 0, t.o.mesh.info ? t.o.mesh.info.size[1] : 0);
    const place = [];
    if (tops.length === 1) place.push([BED / 2, BED / 2]);
    else {
      const a = w(tops[0]), b = w(tops[1]), gap = 14, total = a + gap + b;
      if (total <= BED - 20) { const x0 = BED / 2 - total / 2; place.push([x0 + a / 2, BED / 2], [x0 + a + gap + b / 2, BED / 2]); }
      else { const c = BED - 12 - b / 2; place.push([BED / 2, BED / 2], [c, c]); }
    }

    const today = new Date().toISOString().slice(0, 10);
    let model = M + `<model unit="millimeter" xml:lang="en-US" ${NS}>\n <metadata name="Application">${APP}</metadata>\n <metadata name="BambuStudio:3mfVersion">1</metadata>\n <metadata name="CreationDate">${today}</metadata>\n <metadata name="Title">${esc(opt.title || 'Литофания')}</metadata>\n <resources>\n`;
    tops.forEach(t => {
      model += `  <object id="${t.id}" type="model">\n   <components>\n`;
      t.parts.forEach(p => { model += `    <component p:path="/3D/Objects/object_1.model" objectid="${p.id}" transform="1 0 0 0 1 0 0 0 1 0 0 0"/>\n`; });
      model += '   </components>\n  </object>\n';
    });
    model += ' </resources>\n <build>\n';
    tops.forEach((t, i) => { model += `  <item objectid="${t.id}" transform="1 0 0 0 1 0 0 0 1 ${num(place[i][0])} ${num(place[i][1])} 0" printable="1"/>\n`; });
    model += ' </build>\n</model>\n';

    const objXml = [M + `<model unit="millimeter" xml:lang="en-US" ${NS}>\n <metadata name="BambuStudio:3mfVersion">1</metadata>\n <resources>\n`];
    subs.forEach(p => objXml.push(meshXML(p.id, p.mesh, p.type)));
    objXml.push(' </resources>\n <build/>\n</model>\n');

    let cfg = M + '<config>\n';
    tops.forEach(t => {
      cfg += `  <object id="${t.id}">\n    <metadata key="name" value="${esc(t.o.name)}"/>\n    <metadata key="extruder" value="1"/>\n`;
      if (t.o.support === false) cfg += '    <metadata key="enable_support" value="0"/>\n';
      t.parts.forEach(p => {
        cfg += `    <part id="${p.id}" subtype="${p.sub}">\n      <metadata key="name" value="${esc(p.name)}"/>\n      <metadata key="matrix" value="1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 1"/>\n`;
        cfg += `      <mesh_stat face_count="${p.mesh.idx.length / 3}" edges_fixed="0" degenerate_facets="0" facets_removed="0" facets_reversed="0" backwards_edges="0"/>\n    </part>\n`;
      });
      cfg += '  </object>\n';
    });
    cfg += '  <plate>\n    <metadata key="plater_id" value="1"/>\n    <metadata key="plater_name" value=""/>\n    <metadata key="locked" value="false"/>\n';
    tops.forEach((t, i) => { cfg += `    <model_instance>\n      <metadata key="object_id" value="${t.id}"/>\n      <metadata key="instance_id" value="0"/>\n      <metadata key="identify_id" value="${100 + i}"/>\n    </model_instance>\n`; });
    cfg += '  </plate>\n</config>\n';

    const settings = Object.assign({}, tpl, opt.overrides || {});
    const enc = new TextEncoder();
    const files = [
      ['[Content_Types].xml', M + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">\n <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>\n <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>\n <Default Extension="png" ContentType="image/png"/>\n <Default Extension="gcode" ContentType="text/x.gcode"/>\n</Types>\n'],
      ['_rels/.rels', M + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">\n <Relationship Target="/3D/3dmodel.model" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>\n</Relationships>\n'],
      ['3D/3dmodel.model', model],
      ['3D/_rels/3dmodel.model.rels', M + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">\n <Relationship Target="/3D/Objects/object_1.model" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>\n</Relationships>\n'],
      ['3D/Objects/object_1.model', objXml.join('')],
      ['Metadata/model_settings.config', cfg],
      ['Metadata/project_settings.config', JSON.stringify(settings, null, 4)],
      ['Metadata/slice_info.config', M + '<config>\n  <header>\n    <header_item key="X-BBL-Client-Type" value="slicer"/>\n    <header_item key="X-BBL-Client-Version" value="02.09.01.70"/>\n  </header>\n</config>\n'],
    ].map(([name, s]) => ({ name, data: enc.encode(s) }));
    return zip(files);
  }

  const api = { build, cylinder, zip };
  root.Bambu3MF = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
