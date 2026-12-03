/* Nusa Bridge Co. — tampilan, input, dan alur permainan. */
(function () {
  'use strict';

  const World = BridgePhysics.World, MATERIALS = BridgePhysics.MATERIALS;
  const CITIES = BridgeLevels.CITIES, LEVELS = BridgeLevels.LEVELS, START_CASH = BridgeLevels.START_CASH;

  const cv = document.getElementById('c'), ctx = cv.getContext('2d');
  const W = cv.width, H = cv.height, GRID = 20, SAVE_KEY = 'nusa-bridge-save-v2';
  const $ = function (id) { return document.getElementById(id); };
  const bar = $('bar'), help = $('help'), overlay = $('overlay'), card = $('card');

  let screen = 'map';          // 'map' | 'level'
  let world = null, level = null;
  let tool = 'road';
  let drag = null;             // {from, x, y}
  let hover = { x: 0, y: 0 };
  let toast = null;            // {text, until}
  let history = [];            // untuk "Urungkan": daftar aksi
  let save = loadSave();       // {cash, done: {levelId: true}}
  let clock = 0;

  // ---------- penyimpanan ----------
  function loadSave() {
    try {
      const s = JSON.parse(localStorage.getItem(SAVE_KEY));
      if (s && typeof s.cash === 'number' && s.done) return s;
    } catch (e) { /* abaikan */ }
    return { cash: START_CASH, done: {} };
  }
  function persist() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* abaikan */ }
  }

  // ---------- utilitas ----------
  function cityById(id) { return CITIES.find(function (c) { return c.id === id; }); }
  function isDone(l) { return !!save.done[l.id]; }
  function allDone() { return LEVELS.every(isDone); }
  function rp(n) { return 'Rp ' + Math.round(n) + ' jt'; }
  function connected(id) {
    // kota terhubung ke jaringan Desa Asri lewat jembatan yang sudah selesai
    const seen = { desa: true };
    let changed = true;
    while (changed) {
      changed = false;
      LEVELS.forEach(function (l) {
        if (!isDone(l)) return;
        if (seen[l.from] && !seen[l.to]) { seen[l.to] = true; changed = true; }
        if (seen[l.to] && !seen[l.from]) { seen[l.from] = true; changed = true; }
      });
    }
    return !!seen[id];
  }
  function snap(v) { return Math.round(v / GRID) * GRID; }
  function showToast(t) { toast = { text: t, until: clock + 2.2 }; }

  function updateStatus() {
    const done = LEVELS.filter(isDone).length;
    $('status').innerHTML = 'Jembatan selesai: ' + done + '/' + LEVELS.length +
                            ' &nbsp;·&nbsp; Kas: <b>' + rp(save.cash) + '</b>';
    $('btnReset').hidden = screen !== 'map';
  }

  // ---------- overlay ----------
  function showCard(html, buttons, light) {
    overlay.style.background = light ? 'transparent' : '';
    overlay.style.alignItems = light ? 'flex-start' : '';
    overlay.style.paddingTop = light ? '56px' : '';
    card.innerHTML = html + '<div class="btns"></div>';
    const holder = card.querySelector('.btns');
    buttons.forEach(function (b) {
      const el = document.createElement('button');
      el.textContent = b.label;
      if (b.cls) el.className = b.cls;
      el.onclick = function () { overlay.hidden = true; b.fn(); };
      holder.appendChild(el);
    });
    overlay.hidden = false;
  }

  // ---------- layar ----------
  function goMap() {
    screen = 'map'; world = null; level = null; drag = null;
    bar.hidden = true; help.hidden = true; overlay.hidden = true;
    updateStatus();
    if (allDone()) {
      showCard('<h2>Seluruh kota terhubung!</h2><p>Dari kaki gunung sampai pulau seberang, semua kini terhubung berkat jembatan perusahaanmu.</p>' +
               '<p>Kas akhir perusahaan: <b>' + rp(save.cash) + '</b></p>',
               [{ label: 'Lihat peta', cls: 'go', fn: function () {} }]);
    }
  }

  function openLevel(l) {
    if (isDone(l)) { showToast('Jembatan ini sudah selesai dibangun.'); return; }
    const poor = save.cash < l.est;
    showCard('<h2>' + l.title + '</h2><p>' + cityById(l.from).name + ' ↔ ' + cityById(l.to).name + '</p><p>' + l.story + '</p>' +
             '<p>Hadiah: <b>' + rp(l.reward) + '</b> &nbsp;·&nbsp; Perkiraan biaya: <b>' + rp(l.est) + '</b><br>Kas kamu: <b>' + rp(save.cash) + '</b></p>' +
             (poor ? '<p style="color:#ff9a8f">Kasmu kurang dari perkiraan biaya. Sebaiknya kerjakan proyek lain dulu untuk mengumpulkan modal.</p>' : ''),
             [{ label: poor ? 'Tetap coba' : 'Mulai proyek', cls: poor ? '' : 'go', fn: function () { enterLevel(l); } },
              { label: 'Kembali', cls: poor ? 'go' : '', fn: function () {} }]);
  }

  function enterLevel(l) {
    screen = 'level'; level = l; world = new World(l);
    drag = null; history = [];
    bar.hidden = false; help.hidden = false; overlay.hidden = true;
    setTool('road');
    refreshBar();
    updateStatus();
  }

  // ---------- toolbar ----------
  function setTool(t) {
    tool = t;
    document.querySelectorAll('[data-tool]').forEach(function (b) {
      b.classList.toggle('on', b.dataset.tool === t);
    });
  }
  document.querySelectorAll('[data-tool]').forEach(function (b) {
    b.onclick = function () { setTool(b.dataset.tool); };
  });

  function refreshBar() {
    if (!world) return;
    const c = world.cost();
    const el = $('budget');
    el.textContent = 'Biaya ' + rp(Math.ceil(c)) + ' · Kas ' + rp(save.cash) + ' · Hadiah ' + rp(level.reward);
    el.classList.toggle('over', c > save.cash);
    const testing = world.state === 'test';
    $('btnTest').textContent = world.state === 'build' ? '▶ Uji' : '↺ Kembali Membangun';
    $('btnCalc').hidden = world.state !== 'build';
    $('btnTest').className = world.state === 'build' ? 'go' : '';
    $('btnUndo').disabled = world.state !== 'build' || !history.length;
    void testing;
  }

  $('btnTest').onclick = function () {
    if (!world) return;
    if (world.state === 'build') {
      if (!world.beams.some(function (m) { return MATERIALS[m.mat].road; })) { showToast('Pasang minimal satu batang Jalan.'); return; }
      const fl = world.floatingNodes();
      if (fl.length) showToast('Cincin oranye = simpul jalan tanpa penopang. Sambungkan ke rangka.');
      world.start();
    } else {
      world.reset(); overlay.hidden = true;
    }
    refreshBar();
  };
  $('btnCalc').onclick = function () {
    if (!world || world.state !== 'build') return;
    if (!world.beams.length) { showToast('Pasang batang dulu.'); return; }
    world.calc();
    showToast('Tegangan tanpa kendaraan. Arahkan kursor ke batang untuk melihat angkanya.');
  };
  $('btnMap').onclick = goMap;
  $('btnUndo').onclick = function () {
    if (!world || world.state !== 'build' || !history.length) return;
    const h = history.pop();
    // hapus batang terakhir, plus simpul baru yang dibuat bersamanya
    const bi = world.beams.length - 1;
    if (bi >= 0) world.removeBeam(bi);
    void h;
    refreshBar();
  };

  // ---------- input ----------
  function pointer(e) {
    const r = cv.getBoundingClientRect();
    return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
  }

  function nodeAt(p, rad) {
    let best = -1, bd = rad;
    world.nodes.forEach(function (n, i) {
      const d = Math.hypot(n.x - p.x, n.y - p.y);
      if (d <= bd) { bd = d; best = i; }
    });
    return best;
  }

  function beamAt(p, rad) {
    let best = -1, bd = rad;
    world.beams.forEach(function (m, i) {
      const A = world.nodes[m.a], B = world.nodes[m.b];
      const dx = B.x - A.x, dy = B.y - A.y, l2 = dx * dx + dy * dy || 1;
      let t = ((p.x - A.x) * dx + (p.y - A.y) * dy) / l2;
      t = Math.max(0, Math.min(1, t));
      const d = Math.hypot(A.x + dx * t - p.x, A.y + dy * t - p.y);
      if (d <= bd) { bd = d; best = i; }
    });
    return best;
  }

  // Posisi simpul baru tidak boleh di dalam tebing atau pilar.
  function blocked(x, y) {
    if (y < 60 || y > level.waterY - 30) return true;
    if (x <= level.leftX || x >= level.rightX) return true;
    for (const px of (level.pillars || [])) {
      if (Math.abs(x - px) <= 60 && y >= 400) return true;
    }
    return false;
  }

  cv.addEventListener('pointermove', function (e) {
    const p = pointer(e);
    hover = p;
    if (drag) { drag.x = p.x; drag.y = p.y; }
  });

  cv.addEventListener('pointerdown', function (e) {
    const p = pointer(e);
    if (screen === 'map') { mapClick(p); return; }
    if (!world || world.state !== 'build' || !overlay.hidden) return;
    cv.setPointerCapture(e.pointerId);
    if (tool === 'erase') {
      const ni = nodeAt(p, 12);
      if (ni >= 0 && !world.nodes[ni].fixed) { world.removeNode(ni); history = []; refreshBar(); return; }
      const bi = beamAt(p, 9);
      if (bi >= 0) { world.removeBeam(bi); history = []; refreshBar(); }
      return;
    }
    const ni = nodeAt(p, 14);
    if (ni >= 0) drag = { from: ni, x: p.x, y: p.y };
    else showToast('Mulai tarik dari titik tumpu atau simpul yang sudah ada.');
  });

  cv.addEventListener('pointerup', function (e) {
    if (!drag || !world || world.state !== 'build') { drag = null; return; }
    const p = pointer(e), from = drag.from;
    drag = null;
    let to = nodeAt(p, 14), tx, ty;
    if (to < 0) {
      tx = snap(p.x); ty = snap(p.y);
      if (blocked(tx, ty)) { showToast('Posisi itu tidak bisa dipakai.'); return; }
      const dup = nodeAt({ x: tx, y: ty }, 6);
      if (dup >= 0) to = dup;
    }
    const A = world.nodes[from];
    const bx = to >= 0 ? world.nodes[to].x : tx, by = to >= 0 ? world.nodes[to].y : ty;
    const len = Math.hypot(bx - A.x, by - A.y);
    if (len < GRID * 0.9) return;
    if (len > level.maxLen) { showToast('Batang terlalu panjang (maks ' + level.maxLen + ').'); return; }
    if (to >= 0 && world.findBeam(from, to) >= 0) { showToast('Batang itu sudah ada.'); return; }
    const price = Math.round(len / 20 * MATERIALS[tool].cost * 10) / 10;
    if (world.cost() + price > save.cash) { showToast('Kas tidak cukup.'); return; }
    if (to < 0) to = world.addNode(tx, ty, false);
    world.addBeam(from, to, tool);
    history.push(1);
    refreshBar();
  });

  cv.addEventListener('pointercancel', function () { drag = null; });

  function mapClick(p) {
    if (!overlay.hidden) return;
    for (const l of LEVELS) {
      const a = cityById(l.from), b = cityById(l.to);
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      const near = Math.hypot(p.x - mx, p.y - my) < 26 || distSeg(p, a, b) < 12;
      if (near) {
        openLevel(l); return;
      }
    }
  }

  function distSeg(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy || 1;
    let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(a.x + dx * t - p.x, a.y + dy * t - p.y);
  }

  // ---------- gambar: peta ----------
  function drawMap() {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#6ab7de'); g.addColorStop(1, '#3a86b4');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

    // daratan
    ctx.fillStyle = '#7fbf6a';
    CITIES.forEach(function (c) {
      ctx.beginPath(); ctx.arc(c.x, c.y, 78, 0, Math.PI * 2); ctx.fill();
    });
    ctx.fillStyle = '#6aa95a';
    CITIES.forEach(function (c) {
      ctx.beginPath(); ctx.arc(c.x + 10, c.y + 8, 52, 0, Math.PI * 2); ctx.fill();
    });

    // jembatan
    LEVELS.forEach(function (l) {
      const a = cityById(l.from), b = cityById(l.to);
      const done = isDone(l), afford = save.cash >= l.est;
      ctx.lineCap = 'round';
      if (done) {
        ctx.strokeStyle = '#5b3d1f'; ctx.lineWidth = 10; line(a, b);
        ctx.strokeStyle = '#d9b27a'; ctx.lineWidth = 6; line(a, b);
      } else {
        ctx.strokeStyle = afford ? '#fff' : 'rgba(255,255,255,.5)';
        ctx.lineWidth = 4; ctx.setLineDash([10, 10]);
        ctx.lineDashOffset = afford ? -clock * 20 : 0;
        line(a, b); ctx.setLineDash([]);
      }
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      const pw = 104, ph = done ? 26 : 44;
      ctx.fillStyle = done ? '#5cc16f' : afford ? '#f2b44b' : '#a9b6c0';
      roundRect(mx - pw / 2, my - ph / 2, pw, ph, 10); ctx.fill();
      ctx.strokeStyle = '#10202c'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#10202c'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      if (done) {
        ctx.font = 'bold 13px system-ui'; ctx.fillText('✓ Selesai', mx, my + 1);
      } else {
        ctx.font = 'bold 13px system-ui'; ctx.fillText('Hadiah ' + l.reward, mx, my - 8);
        ctx.font = '12px system-ui'; ctx.fillText('Biaya ~' + l.est, mx, my + 10);
      }
      ctx.textBaseline = 'alphabetic';
    });

    // kota
    CITIES.forEach(function (c) {
      const on = connected(c.id);
      ctx.fillStyle = on ? '#f2b44b' : '#d8dde2';
      ctx.strokeStyle = '#10202c'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(c.x, c.y, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#10202c'; ctx.font = 'bold 14px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      ctx.fillText(c.name, c.x, c.y + 34);
    });

    ctx.fillStyle = 'rgba(10,20,30,.55)'; ctx.fillRect(12, 12, 400, 56);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.font = 'bold 15px system-ui';
    ctx.fillText('Hubungkan semua kota!', 24, 34);
    ctx.font = '13px system-ui'; ctx.fillStyle = '#cfe0ec';
    ctx.fillText('Pilih proyek sesuai kas. Hadiah masuk ke kas setelah selesai.', 24, 54);
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }

  function line(a, b) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }

  // ---------- gambar: level ----------
  function stressColor(s) {
    const t = Math.max(0, Math.min(1, s));
    return 'hsl(' + Math.round(120 * (1 - t)) + ',75%,45%)';
  }

  function drawLevel() {
    const lv = level;
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#8ec9ec'); sky.addColorStop(1, '#d6ecf7');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);

    // titik grid
    if (world.state === 'build') {
      ctx.fillStyle = 'rgba(255,255,255,.35)';
      for (let x = lv.leftX + GRID; x < lv.rightX; x += GRID)
        for (let y = 80; y < lv.waterY - 20; y += GRID) ctx.fillRect(x - 1, y - 1, 2, 2);
    }

    // angin
    if (lv.wind) {
      ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2;
      for (let i = 0; i < 7; i++) {
        const y = 90 + i * 38, x = ((clock * 120 + i * 190) % (W + 100)) - 50;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 36, y); ctx.stroke();
      }
    }

    // air
    ctx.fillStyle = '#2f79a8'; ctx.fillRect(lv.leftX, lv.waterY - 20, lv.rightX - lv.leftX, H);
    ctx.fillStyle = 'rgba(255,255,255,.25)';
    for (let x = lv.leftX; x < lv.rightX; x += 40) {
      ctx.fillRect(x + Math.sin(clock * 2 + x) * 6, lv.waterY - 20 + 8 + (x % 80 ? 0 : 10), 22, 3);
    }

    // tebing
    ctx.fillStyle = '#8b6a45';
    ctx.fillRect(0, lv.cliffY, lv.leftX, H - lv.cliffY);
    ctx.fillRect(lv.rightX, lv.cliffY, W - lv.rightX, H - lv.cliffY);
    ctx.fillStyle = '#5fae4f';
    ctx.fillRect(0, lv.cliffY - 6, lv.leftX, 12);
    ctx.fillRect(lv.rightX, lv.cliffY - 6, W - lv.rightX, 12);

    // pilar
    (lv.pillars || []).forEach(function (px) {
      ctx.fillStyle = '#7a6a58';
      ctx.fillRect(px - 50, 420, 100, H - 420);
      ctx.fillStyle = '#5fae4f'; ctx.fillRect(px - 50, 414, 100, 10);
    });

    // batang
    world.beams.forEach(function (m) {
      const A = world.nodes[m.a], B = world.nodes[m.b], mat = MATERIALS[m.mat];
      if (m.broken) {
        ctx.strokeStyle = 'rgba(80,40,30,.45)'; ctx.lineWidth = 2; ctx.setLineDash([4, 6]);
        line(A, B); ctx.setLineDash([]); return;
      }
      ctx.lineCap = 'round';
      ctx.lineWidth = m.mat === 'road' ? 8 : m.mat === 'wood' ? 5 : 4;
      const showCalc = world.state === 'build' && world.calcValid && m.calc;
      ctx.strokeStyle = showCalc ? stressColor(m.calc.ratio) : world.state === 'build' ? mat.color : stressColor(m.stress);
      line(A, B);
      if (m.mat === 'road' && world.state === 'build') {
        ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.lineWidth = 1.5; line(A, B);
      }
    });

    // simpul
    world.nodes.forEach(function (n, i) {
      const hov = world.state === 'build' && Math.hypot(hover.x - n.x, hover.y - n.y) < 14;
      ctx.fillStyle = n.fixed ? '#3a3f46' : '#f4f6f8';
      ctx.strokeStyle = hov ? '#f2b44b' : '#2a2f36'; ctx.lineWidth = hov ? 3 : 2;
      if (n.fixed) { ctx.fillRect(n.x - 6, n.y - 6, 12, 12); ctx.strokeRect(n.x - 6, n.y - 6, 12, 12); }
      else { ctx.beginPath(); ctx.arc(n.x, n.y, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke(); }
      void i;
    });

    // pratinjau tarikan
    if (drag && world.state === 'build') {
      const A = world.nodes[drag.from];
      let tx = drag.x, ty = drag.y;
      const ni = nodeAt(drag, 14);
      if (ni >= 0) { tx = world.nodes[ni].x; ty = world.nodes[ni].y; } else { tx = snap(tx); ty = snap(ty); }
      const len = Math.hypot(tx - A.x, ty - A.y);
      const price = Math.round(len / 20 * MATERIALS[tool].cost * 10) / 10;
      const bad = len > lv.maxLen || world.cost() + price > save.cash || (ni < 0 && blocked(tx, ty));
      ctx.strokeStyle = bad ? '#e2574c' : 'rgba(30,40,50,.75)';
      ctx.lineWidth = 3; ctx.setLineDash([8, 6]); line(A, { x: tx, y: ty }); ctx.setLineDash([]);
      ctx.fillStyle = '#10202c'; ctx.font = '13px system-ui'; ctx.textAlign = 'left';
      ctx.fillText('+' + price.toFixed(1), tx + 10, ty - 10);
    }

    // simpul jalan tanpa penopang
    if (world.state === 'build') {
      world.floatingNodes().forEach(function (i) {
        const n = world.nodes[i];
        ctx.strokeStyle = '#ff8a1f'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(n.x, n.y, 11 + Math.sin(clock * 5) * 1.5, 0, Math.PI * 2); ctx.stroke();
      });
    }

    // batang yang patah pertama kali
    if (world.firstBreak && world.state !== 'build') {
      const m = world.firstBreak, A = world.nodes[m.a], B = world.nodes[m.b];
      const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2, r = 12;
      ctx.strokeStyle = '#e2574c'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(mx - r, my - r); ctx.lineTo(mx + r, my + r);
      ctx.moveTo(mx + r, my - r); ctx.lineTo(mx - r, my + r); ctx.stroke();
    }

    // kendaraan
    if (world.vehicle && world.state !== 'build') drawVehicle(world.vehicle);

    // angka tegangan saat kursor di atas batang
    if (world.state === 'build' && world.calcValid && !drag) {
      const bi = beamAt(hover, 9);
      if (bi >= 0 && world.beams[bi].calc) {
        const m = world.beams[bi], A = world.nodes[m.a], B = world.nodes[m.b], c = m.calc;
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.setLineDash([4, 3]); line(A, B); ctx.setLineDash([]);
        const pct = Math.round(c.ratio * 100);
        const lines = [MATERIALS[m.mat].name,
                       'Gaya ' + Math.round(c.force) + ' / ' + MATERIALS[m.mat].strength,
                       'Beban ' + pct + '%' + (pct >= 100 ? ' (patah!)' : '')];
        ctx.font = '13px system-ui';
        const bw = Math.max.apply(null, lines.map(function (t) { return ctx.measureText(t).width; })) + 20, bh = 62;
        const bx = Math.min(W - bw - 6, hover.x + 14), by = Math.max(6, hover.y - bh - 10);
        ctx.fillStyle = 'rgba(10,20,30,.92)'; ctx.fillRect(bx, by, bw, bh);
        ctx.strokeStyle = stressColor(c.ratio); ctx.lineWidth = 2; ctx.strokeRect(bx, by, bw, bh);
        ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
        ctx.fillStyle = '#9fb3c4'; ctx.fillText(lines[0], bx + 10, by + 18);
        ctx.fillStyle = '#fff'; ctx.fillText(lines[1], bx + 10, by + 36);
        ctx.fillStyle = pct >= 100 ? '#ff7b6e' : '#fff'; ctx.fillText(lines[2], bx + 10, by + 54);
      }
    }

    // keterangan warna hasil hitung
    if (world.state === 'build' && world.calcValid) {
      const lg = ctx.createLinearGradient(W - 232, 0, W - 32, 0);
      lg.addColorStop(0, stressColor(0)); lg.addColorStop(0.5, stressColor(0.5)); lg.addColorStop(1, stressColor(1));
      ctx.fillStyle = 'rgba(10,20,30,.55)'; ctx.fillRect(W - 252, 12, 240, 56);
      ctx.fillStyle = lg; ctx.fillRect(W - 232, 38, 200, 8);
      ctx.fillStyle = '#fff'; ctx.font = '12px system-ui'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.fillText('Tegangan tanpa kendaraan', W - 242, 30);
      ctx.textAlign = 'right'; ctx.fillText('0%', W - 236, 56); ctx.fillText('100%', W - 22, 56); ctx.textAlign = 'left';
    }

    // teks bantu
    ctx.fillStyle = 'rgba(10,20,30,.55)'; ctx.fillRect(12, 12, 250, 28);
    ctx.fillStyle = '#fff'; ctx.font = '13px system-ui'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(cityById(lv.from).name + ' → ' + cityById(lv.to).name + (lv.wind ? '  ·  berangin' : ''), 22, 27);
    ctx.textBaseline = 'alphabetic';

    if (toast && clock < toast.until) {
      ctx.fillStyle = 'rgba(10,20,30,.85)';
      const w = ctx.measureText(toast.text).width + 28;
      ctx.fillRect(W / 2 - w / 2, H - 52, w, 32);
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(toast.text, W / 2, H - 36); ctx.textBaseline = 'alphabetic';
    }
  }

  function drawVehicle(v) {
    const r = world.roadAt(Math.min(Math.max(v.x, level.leftX), level.rightX - 1));
    const ang = (!v.falling && v.x > level.leftX && v.x < level.rightX && r) ? Math.atan(r.slope) : 0;
    const big = v.weight >= 1.2;
    ctx.save();
    ctx.translate(v.x, v.y);
    ctx.rotate(ang + (v.falling ? v.vy / 300 : 0));
    const w = big ? 46 : 36, h = big ? 22 : 16;
    ctx.fillStyle = '#d6453d'; ctx.fillRect(-w / 2, -h - 7, w, h);
    ctx.fillStyle = '#f2b44b'; ctx.fillRect(w / 2 - 12, -h - 7, 12, h * 0.7);
    ctx.fillStyle = '#1b1f24';
    [-w / 2 + 8, w / 2 - 8].forEach(function (x) { ctx.beginPath(); ctx.arc(x, -4, 5, 0, Math.PI * 2); ctx.fill(); });
    ctx.restore();
  }

  // ---------- loop ----------
  let last = performance.now(), acc = 0, reported = false;

  function checkResult() {
    if (!world || reported) return;
    if (world.state === 'win' || world.state === 'fail') refreshBar();
    if (world.state === 'win') {
      reported = true;
      const cost = Math.min(save.cash, Math.ceil(world.cost()));
      const before = save.cash;
      save.cash = save.cash - cost + level.reward;
      save.done[level.id] = true; persist(); updateStatus();
      const profit = level.reward - cost;
      showCard('<h2>Jembatan berhasil!</h2>' +
               '<p>Biaya: <b>−' + rp(cost) + '</b><br>Hadiah: <b>+' + rp(level.reward) + '</b><br>' +
               (profit >= 0 ? 'Laba: <b style="color:#7fe08f">+' : 'Rugi: <b style="color:#ff9a8f">') + rp(Math.abs(profit)) + '</b></p>' +
               '<p>Kas: ' + rp(before) + ' → <b>' + rp(save.cash) + '</b></p>',
               [{ label: 'Ke peta', cls: 'go', fn: goMap }]);
    } else if (world.state === 'fail') {
      reported = true;
      const fb = world.firstBreak;
      const hint = fb
        ? 'Batang ' + MATERIALS[fb.mat].name + ' bertanda silang merah patah lebih dulu: gayanya melebihi kekuatannya. Ganti dengan Baja atau tambahkan batang agar bebannya terbagi.'
        : 'Tambahkan rangka segitiga atau gunakan bahan lebih kuat.';
      showCard('<h2>Jembatan gagal</h2><p>' + (world.reason || 'Jembatan runtuh.') + '</p><p>' + hint + '</p>',
               [{ label: 'Kembali membangun', cls: 'go', fn: function () { world.reset(); refreshBar(); } }], true);
    }
  }

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    clock += dt;
    if (screen === 'level' && world) {
      if (world.state === 'test') {
        acc += dt;
        while (acc >= 1 / 60) { world.step(1 / 60); acc -= 1 / 60; }
      } else { acc = 0; }
      if (world.state === 'build') reported = false;
      checkResult();
      drawLevel();
    } else {
      drawMap();
    }
    if (toast && clock >= toast.until) toast = null;
    requestAnimationFrame(frame);
  }

  updateStatus();
  requestAnimationFrame(frame);

  // untuk debugging / pengujian otomatis
  $('btnReset').onclick = function () {
    if (!confirm('Mulai ulang dari awal? Kas dan semua jembatan akan direset.')) return;
    save = { cash: START_CASH, done: {} }; persist(); goMap();
  };

  window.__game = { get world() { return world; }, enterLevel: enterLevel, LEVELS: LEVELS, goMap: goMap, getSave: function () { return save; } };
})();
