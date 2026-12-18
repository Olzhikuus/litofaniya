/* Сборка проекта Bambu Studio (.3mf) прямо в браузере.
   В файле: модель (сжатая, без повторов вершин), настройки печати для Bambu Lab A1 0.4 + PLA Basic
   с параметрами литофании, блокировщик поддержек внутри шара и крышка на той же пластине.
   Работает в браузере (window.Bambu3MF) и в Node 18+ (require). Шаблон настроек: window.BAMBU_A1. */
(function (root) {
  'use strict';
  const APP = 'BambuStudio-02.09.01.70';
  const BED = 256;
  const MARGIN = 8, GAP = 10;              // поля стола и зазор между деталями, мм
  const PLATE_STRIDE = BED * 1.2;          // Bambu: пластины стоят в сетке с зазором 1/5 ширины
  // Настройки филамента, которые в проекте хранятся по одному значению на каждый филамент
  // (из цепочки пресетов fdm_filament_common → fdm_filament_pla → Bambu PLA Basic @base → @BBL A1 и проектов Bambu Studio)
  const PER_FILAMENT = new Set(('activate_air_filtration additional_cooling_fan_speed additional_fan_full_speed_layer chamber_temperatures circle_compensation_speed close_additional_fan_first_x_layers close_fan_the_first_x_layers complete_print_exhaust_fan_speed cool_plate_temp cool_plate_temp_initial_layer cooling_perimeter_transition_distance cooling_slowdown_logic counter_coef_1 counter_coef_2 counter_coef_3 counter_limit_max counter_limit_min default_filament_colour diameter_limit during_print_exhaust_fan_speed enable_overhang_bridge_fan enable_pressure_advance eng_plate_temp eng_plate_temp_initial_layer fan_cooling_layer_time fan_max_speed fan_min_speed filament_adaptive_volumetric_speed filament_adhesiveness_category filament_bridge_speed filament_change_length filament_change_length_nc filament_colour_type filament_cooling_before_tower filament_cost filament_density filament_deretraction_speed filament_dev_ams_drying_ams_limitations filament_dev_ams_drying_heat_distortion_temperature filament_dev_ams_drying_temperature filament_dev_ams_drying_time filament_dev_chamber_drying_bed_temperature filament_dev_chamber_drying_time filament_dev_drying_cooling_temperature filament_dev_drying_softening_temperature filament_diameter filament_enable_overhang_speed filament_end_gcode filament_extruder_compatibility filament_extruder_variant filament_flow_ratio filament_flush_temp filament_flush_temp_fast filament_flush_volumetric_speed filament_ids filament_is_support filament_long_retractions_when_cut filament_map filament_max_volumetric_speed filament_metal_stickiness filament_minimal_purge_on_wipe_tower filament_nozzle_map filament_overhang_1_4_speed filament_overhang_2_4_speed filament_overhang_3_4_speed filament_overhang_4_4_speed filament_overhang_totally_speed filament_pre_cooling_temperature filament_pre_cooling_temperature_nc filament_pre_heating_enabled filament_preheat_temperature_delta filament_prime_volume filament_prime_volume_nc filament_printable filament_ramming_travel_time filament_ramming_travel_time_nc filament_ramming_volumetric_speed filament_ramming_volumetric_speed_nc filament_retract_before_wipe filament_retract_length_nc filament_retract_restart_extra filament_retract_when_changing_layer filament_retraction_distances_when_cut filament_retraction_length filament_retraction_minimum_travel filament_retraction_speed filament_scarf_gap filament_scarf_height filament_scarf_length filament_scarf_seam_type filament_settings_id filament_shrink filament_soluble filament_start_gcode filament_tower_interface_pre_extrusion_dist filament_tower_interface_pre_extrusion_length filament_tower_interface_print_temp filament_tower_interface_purge_volume filament_tower_ironing_area filament_type filament_velocity_adaptation_factor filament_vendor filament_volume_map filament_wipe filament_wipe_distance filament_z_hop filament_z_hop_types fins_extrude_safe_temp first_x_layer_fan_speed full_fan_speed_layer hole_coef_1 hole_coef_2 hole_coef_3 hole_limit_max hole_limit_min hot_plate_temp hot_plate_temp_initial_layer impact_strength_z long_retractions_when_ec no_slow_down_for_cooling_on_outwalls nozzle_temperature nozzle_temperature_initial_layer nozzle_temperature_range_high nozzle_temperature_range_low overhang_fan_speed overhang_fan_threshold overhang_threshold_participating_cooling override_process_overhang_speed pre_start_fan_time pressure_advance reduce_fan_stop_start_freq required_nozzle_HRC retraction_distances_when_ec slow_down_for_layer_cooling slow_down_layer_time slow_down_min_speed supertack_plate_temp supertack_plate_temp_initial_layer temperature_vitrification textured_plate_temp textured_plate_temp_initial_layer volumetric_speed_coefficients ' +
    'first_x_layer_optional_fan_speed first_x_layer_part_fan_speed optional_cooling_fan_speed optional_fan_full_speed_layer close_optional_fan_first_x_layers ironing_fan_speed min_temperature_when_ec').split(' '));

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
  function meshXML(id, mesh, type, paint, ext) {
    const { pos, idx } = mesh, out = [];
    out.push(`  <object id="${id}" type="${type}">\n   <mesh>\n    <vertices>\n`);
    for (let i = 0; i < pos.length; i += 3) out.push(`<vertex x="${num(pos[i])}" y="${num(pos[i + 1])}" z="${num(pos[i + 2])}"/>\n`);
    out.push('    </vertices>\n    <triangles>\n');
    for (let i = 0; i < idx.length; i += 3) {
      const k = paint ? paint[i / 3] : 0;
      out.push(k > 0 && k !== ext ? `<triangle v1="${idx[i]}" v2="${idx[i + 1]}" v3="${idx[i + 2]}" paint_color="${paintCode(k)}"/>\n`
        : `<triangle v1="${idx[i]}" v2="${idx[i + 1]}" v3="${idx[i + 2]}"/>\n`);
    }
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

  // ---------- цвета
  // Код раскраски треугольника целиком (TriangleSelector Bambu/PrusaSlicer): 1 → "4", 2 → "8", 3 → "0C", 4 → "1C" …
  function paintCode(k) {
    if (!(k > 0)) return '';
    if (k < 3) return (k << 2).toString(16).toUpperCase();
    return (k - 3).toString(16).toUpperCase() + 'C';
  }
  const rgb = hex => { const h = String(hex || '#FFFFFF').replace('#', ''); return [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16) / 255 || 0); };
  function hsv([r, g, b]) {
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    let h = 0;
    if (d > 0) h = mx === r ? 60 * (((g - b) / d) % 6) : mx === g ? 60 * ((b - r) / d + 2) : 60 * ((r - g) / d + 4);
    return [h < 0 ? h + 360 : h, mx ? d / mx : 0, mx];
  }
  // Объём промывки при смене цвета, мм³ (как считает Bambu Studio: яркость + оттенок, 48 мм³ минимум сопла).
  // Сверено с проектом Bambu: белый→коричневый 134, коричневый→белый 536, чёрный→белый 608.
  function flushVolume(fromHex, toHex) {
    const a = rgb(fromHex), b = rgb(toHex);
    const lum = c => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
    const la = lum(a), lb = lum(b);
    const lumi = lb >= la ? Math.pow(lb - la, 0.7) * 560 : (la - lb) * 80;
    const [h1, s1, v1] = hsv(a), [h2, s2, v2] = hsv(b), r1 = h1 * Math.PI / 180, r2 = h2 * Math.PI / 180;
    const dx = Math.cos(r1) * s1 * v1 - Math.cos(r2) * s2 * v2, dy = Math.sin(r1) * s1 * v1 - Math.sin(r2) * s2 * v2;
    const hs = 230 * Math.min(1.2, Math.hypot(dx, dy));
    const edge = Math.sqrt(hs * hs + lumi * lumi + hs * lumi);   // третья сторона треугольника с углом 120°
    return Math.min(800, Math.round(Math.max(60, edge + 48)));
  }
  // Настройки проекта под n филаментов: значения слота 1 повторяются, цвета и промывка свои
  function withFilaments(tpl, fils) {
    const n = fils.length, s = Object.assign({}, tpl);
    for (const k of Object.keys(tpl)) {
      const v = tpl[k];
      if (!Array.isArray(v) || !v.length || !PER_FILAMENT.has(k)) continue;
      const out = []; for (let i = 0; i < n; i++) out.push(...v);
      s[k] = out;
    }
    const hex = fils.map(f => String(f.hex || '#FFFFFF').toUpperCase());
    s.filament_colour = hex; s.filament_multi_colour = hex.slice();
    s.filament_self_index = hex.map((_, i) => String(i + 1));
    if (Array.isArray(tpl.different_settings_to_system) && tpl.different_settings_to_system.length === 3) {
      const d = tpl.different_settings_to_system;
      s.different_settings_to_system = [d[0], ...hex.map(() => d[1]), d[2]];
    }
    const m = [];
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) m.push(String(i === j ? 0 : flushVolume(hex[i], hex[j])));
    s.flush_volumes_matrix = m;
    s.flush_volumes_vector = hex.flatMap(() => ['140', '140']);
    return s;
  }

  // ---------- раскладка по пластинам A1
  // Простейшая упаковка «слева снизу» по сетке 2 мм; детали одной группы (шар и его крышка) рядом на одной пластине.
  const CELL = 2, GN = Math.floor((BED - 2 * MARGIN) / CELL);
  function newPlate(reserveTower) {
    const occ = new Uint8Array(GN * GN);
    if (reserveTower) {                    // угол под башню очистки (A1: x 15, y ≈ 215, ширина 35)
      const x0 = Math.floor((10 - MARGIN) / CELL), x1 = Math.ceil((62 - MARGIN) / CELL), y0 = Math.floor((170 - MARGIN) / CELL);
      for (let y = Math.max(0, y0); y < GN; y++) for (let x = Math.max(0, x0); x < Math.min(GN, x1); x++) occ[y * GN + x] = 1;
    }
    return { occ, items: [] };
  }
  function fits(pl, x, y, w, h) {
    if (x < 0 || y < 0 || x + w > GN || y + h > GN) return false;
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (pl.occ[j * GN + i]) return false;
    return true;
  }
  function mark(pl, x, y, w, h) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) pl.occ[j * GN + i] = 1; }
  // ищет место: ближе к точке near (для деталей группы) или самое нижнее-левое
  function findSpot(pl, w, h, near) {
    let best = null, bs = Infinity;
    for (let y = 0; y + h <= GN; y++) for (let x = 0; x + w <= GN; x++) {
      if (!fits(pl, x, y, w, h)) continue;
      const sc = near ? Math.hypot(x + w / 2 - near[0], y + h / 2 - near[1]) : y * GN + x;
      if (sc < bs) { bs = sc; best = [x, y]; if (!near) return best; }
    }
    return best;
  }
  function layout(tops, multi) {
    const size = t => { const s = (t.o.mesh.info && t.o.mesh.info.size) || [40, 40]; return [s[0], s[1]]; };
    const cells = mm => Math.ceil((mm + GAP) / CELL);
    const groups = [], byKey = new Map();
    tops.forEach((t, i) => {
      const key = t.o.group != null ? String(t.o.group) : '\u0000' + i;
      if (!byKey.has(key)) { byKey.set(key, []); groups.push(byKey.get(key)); }
      byKey.get(key).push(t);
    });
    // одна деталь: как раньше — в центре стола; шар и крышка: рядом по центру
    if (tops.length <= 2 && groups.length === 1 && !multi) {
      const wmax = t => Math.max(...size(t)), a = wmax(tops[0]), b = tops[1] ? wmax(tops[1]) : 0;
      if (tops.length === 1) { tops[0].plate = 0; tops[0].xy = [BED / 2, BED / 2]; return 1; }
      const gap = 14, total = a + gap + b;
      if (total <= BED - 20) { const x0 = BED / 2 - total / 2; tops[0].xy = [x0 + a / 2, BED / 2]; tops[1].xy = [x0 + a + gap + b / 2, BED / 2]; }
      else { const c = BED - 12 - b / 2; tops[0].xy = [BED / 2, BED / 2]; tops[1].xy = [c, c]; }
      tops[0].plate = tops[1].plate = 0; return 1;
    }
    const plates = [];
    for (const g of groups) {
      g.sort((p, q) => size(q)[0] * size(q)[1] - size(p)[0] * size(p)[1]);
      let placed = false;
      for (let pi = 0; pi <= plates.length && !placed; pi++) {
        if (pi === plates.length) plates.push(newPlate(multi));
        const pl = plates[pi], trial = new Uint8Array(pl.occ), got = [];
        let near = null, ok = true;
        for (const t of g) {
          const [w, h] = size(t), cw = cells(w), ch = cells(h);
          const spot = findSpot(pl, cw, ch, near);
          if (!spot) { ok = false; break; }
          mark(pl, spot[0], spot[1], cw, ch);
          got.push([t, spot, cw, ch]);
          if (!near) near = [spot[0] + cw / 2, spot[1] + ch / 2];
        }
        if (!ok) { pl.occ.set(trial); if (pi === plates.length - 1 && !pl.items.length) throw new Error('Деталь не помещается на стол A1'); continue; }
        for (const [t, [x, y], cw, ch] of got) {
          t.plate = pi;
          t.xy = [MARGIN + (x + cw / 2) * CELL, MARGIN + (y + ch / 2) * CELL];
          pl.items.push(t);
        }
        placed = true;
      }
    }
    // центрируем содержимое каждой пластины
    plates.forEach((pl, pi) => {
      const its = tops.filter(t => t.plate === pi); if (!its.length) return;
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const t of its) { const [w, h] = size(t); x0 = Math.min(x0, t.xy[0] - w / 2); x1 = Math.max(x1, t.xy[0] + w / 2); y0 = Math.min(y0, t.xy[1] - h / 2); y1 = Math.max(y1, t.xy[1] + h / 2); }
      if (multi) return;                   // с башней очистки не двигаем: угол под неё уже свободен
      const dx = BED / 2 - (x0 + x1) / 2, dy = BED / 2 - (y0 + y1) / 2;
      for (const t of its) { t.xy[0] += dx; t.xy[1] += dy; }
    });
    return plates.length;
  }

  const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const M = '<?xml version="1.0" encoding="UTF-8"?>\n';
  const NS = 'xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:BambuStudio="http://schemas.bambulab.com/package/2021" xmlns:p="http://schemas.microsoft.com/3dmanufacturing/production/2015/06" requiredextensions="p"';

  /* objects: [{ name, mesh, blocker: {r, z0, z1} | null, support: bool,
                  extruder: номер филамента для всей детали (1…), paint: Uint8Array | null — филамент на каждый треугольник (0 = как деталь),
                  group: детали одной группы (шар и его крышка) стоят рядом на одной пластине }]
     opt: { title, filaments: [{hex, name}], overrides }
     Одна деталь: в центре стола; шар + крышка: рядом; больше — раскладываются по нужному числу пластин A1. */
  async function build(objects, opt = {}) {
    const tpl = opt.settings || root.BAMBU_A1;
    if (!tpl) throw new Error('Нет шаблона настроек Bambu');
    const fils = Array.isArray(opt.filaments) && opt.filaments.length ? opt.filaments.slice(0, 16) : null;
    const nF = fils ? fils.length : 1;
    const ext = o => Math.min(nF, Math.max(1, o.extruder | 0 || 1));
    let nextId = 1; const subs = [], tops = [];
    for (const o of objects) {
      const parts = [{ id: nextId++, mesh: o.mesh, type: 'model', sub: 'normal_part', name: o.name, paint: o.paint || null, ext: ext(o) }];
      if (o.blocker) parts.push({ id: nextId++, mesh: cylinder(o.blocker.r, o.blocker.z0, o.blocker.z1), type: 'other', sub: 'support_blocker', name: 'Блокировщик поддержек' });
      subs.push(...parts); tops.push({ o, parts });
    }
    tops.forEach(t => { t.id = nextId++; });
    // какие филаменты стоят на детали (для башни очистки на пластине)
    tops.forEach(t => {
      const used = new Set([ext(t.o)]);
      if (t.o.paint) for (let i = 0; i < t.o.paint.length; i++) { const k = t.o.paint[i]; if (k > 0 && k <= nF) used.add(k); }
      t.used = used;
    });
    const multi = nF > 1 && new Set(tops.flatMap(t => [...t.used])).size > 1;
    const nPlates = layout(tops, multi);
    const cols = Math.ceil(Math.sqrt(nPlates));
    const origin = i => [(i % cols) * PLATE_STRIDE, -Math.floor(i / cols) * PLATE_STRIDE];

    const today = new Date().toISOString().slice(0, 10);
    let model = M + `<model unit="millimeter" xml:lang="en-US" ${NS}>\n <metadata name="Application">${APP}</metadata>\n <metadata name="BambuStudio:3mfVersion">1</metadata>\n <metadata name="CreationDate">${today}</metadata>\n <metadata name="Title">${esc(opt.title || 'Литофания')}</metadata>\n <resources>\n`;
    tops.forEach(t => {
      model += `  <object id="${t.id}" type="model">\n   <components>\n`;
      t.parts.forEach(p => { model += `    <component p:path="/3D/Objects/object_1.model" objectid="${p.id}" transform="1 0 0 0 1 0 0 0 1 0 0 0"/>\n`; });
      model += '   </components>\n  </object>\n';
    });
    model += ' </resources>\n <build>\n';
    tops.forEach(t => { const o = origin(t.plate); model += `  <item objectid="${t.id}" transform="1 0 0 0 1 0 0 0 1 ${num(o[0] + t.xy[0])} ${num(o[1] + t.xy[1])} 0" printable="1"/>\n`; });
    model += ' </build>\n</model>\n';

    const objXml = [M + `<model unit="millimeter" xml:lang="en-US" ${NS}>\n <metadata name="BambuStudio:3mfVersion">1</metadata>\n <resources>\n`];
    subs.forEach(p => objXml.push(meshXML(p.id, p.mesh, p.type, p.paint, p.ext)));
    objXml.push(' </resources>\n <build/>\n</model>\n');

    let cfg = M + '<config>\n';
    tops.forEach(t => {
      cfg += `  <object id="${t.id}">\n    <metadata key="name" value="${esc(t.o.name)}"/>\n    <metadata key="extruder" value="${ext(t.o)}"/>\n`;
      if (t.o.support === false) cfg += '    <metadata key="enable_support" value="0"/>\n';
      t.parts.forEach(p => {
        cfg += `    <part id="${p.id}" subtype="${p.sub}">\n      <metadata key="name" value="${esc(p.name)}"/>\n      <metadata key="matrix" value="1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 1"/>\n`;
        if (p.sub === 'normal_part' && fils) cfg += `      <metadata key="extruder" value="${p.ext}"/>\n`;
        cfg += `      <mesh_stat face_count="${p.mesh.idx.length / 3}" edges_fixed="0" degenerate_facets="0" facets_removed="0" facets_reversed="0" backwards_edges="0"/>\n    </part>\n`;
      });
      cfg += '  </object>\n';
    });
    for (let pi = 0; pi < nPlates; pi++) {
      cfg += `  <plate>\n    <metadata key="plater_id" value="${pi + 1}"/>\n    <metadata key="plater_name" value=""/>\n    <metadata key="locked" value="false"/>\n`;
      if (fils) cfg += `    <metadata key="filament_map_mode" value="Auto For Flush"/>\n    <metadata key="filament_maps" value="${fils.map(() => 1).join(' ')}"/>\n    <metadata key="filament_volume_maps" value="${fils.map(() => 0).join(' ')}"/>\n`;
      tops.forEach((t, i) => { if (t.plate === pi) cfg += `    <model_instance>\n      <metadata key="object_id" value="${t.id}"/>\n      <metadata key="instance_id" value="0"/>\n      <metadata key="identify_id" value="${100 + i}"/>\n    </model_instance>\n`; });
      cfg += '  </plate>\n';
    }
    cfg += '</config>\n';

    const base = fils ? withFilaments(tpl, fils) : tpl;
    const settings = Object.assign({}, base, opt.overrides || {});
    if (nPlates > 1) {                     // место башни очистки задаётся на каждую пластину
      for (const k of ['wipe_tower_x', 'wipe_tower_y']) if (Array.isArray(base[k]) && base[k].length) settings[k] = Array.from({ length: nPlates }, () => base[k][0]);
    }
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

  const api = { build, cylinder, zip, paintCode, flushVolume, withFilaments };
  root.Bambu3MF = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
