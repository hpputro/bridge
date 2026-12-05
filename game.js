/* Nusa Bridge Co. — tampilan, input, dan alur permainan. */
(function () {
  'use strict';

  const World = BridgePhysics.World, MATERIALS = BridgePhysics.MATERIALS;
  const CITIES = BridgeLevels.CITIES, LEVELS = BridgeLevels.LEVELS, START_CASH = BridgeLevels.START_CASH;

  const cv = document.getElementById('c'), ctx = cv.getContext('2d');
  const W = cv.width, H = cv.height, GRID = 20, SAVE_KEY = 'nusa-bridge-save-v6';
  const $ = function (id) { return document.getElementById(id); };
  const bar = $('bar'), help = $('help'), overlay = $('overlay'), card = $('card');

  const HELP_BASE = 'Seret dari titik tumpu (kotak) atau simpul mana pun untuk menarik batang. <b>Jalan</b> dilintasi kendaraan, <b>Kayu</b> murah dan lemah, <b>Baja</b> mahal dan kuat. Rangka segitiga jauh lebih kokoh daripada garis lurus. Warna batang saat uji: hijau = aman, merah = hampir patah.';
  let screen = 'map';          // 'map' | 'level'
  let world = null, level = null;
  const worlds = {};           // jembatan yang sedang dibangun per proyek (selama sesi)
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
      if (s && typeof s.cash === 'number' && s.done) {
        if (!s.fleet) s.fleet = newFleet();
        if (!s.designs) s.designs = {};
        return s;
      }
    } catch (e) { /* abaikan */ }
    return { cash: START_CASH, done: {}, fleet: newFleet(), designs: {} };
  }
  // Armada uji: tingkat 0 = belum punya, 1 = satu kendaraan, 2 = banyak kendaraan.
  function newFleet() { return { motor: 1, car: 0, truck: 0 }; }
  const FLEET = {
    motor: { name: 'Motor', prices: [10, 20], multi: { count: 3, gap: 70 } },
    car:   { name: 'Mobil', prices: [30, 60], multi: { count: 3, gap: 90 } },
    truck: { name: 'Truk',  prices: [60, 120], multi: { count: 3, gap: 120 } },
  };
  function persist() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* abaikan */ }
  }

  // ---------- utilitas ----------
  function cityById(id) { return CITIES.find(function (c) { return c.id === id; }); }
  function isDone(l) { return !!save.done[l.id]; }
  function allDone() { return LEVELS.every(isDone); }
  function avail() { return save.cash - (world ? world.spent || 0 : 0); }
  function snapshot() {
    return JSON.stringify({ nodes: world.nodes, beams: world.beams, towers: world.towers, spent: world.spent });
  }
  function pushHistory() { history.push(snapshot()); }
  function canAfford(price) { return world.free || world.spent + price <= save.cash; }
  function addSpent(v) { if (world.free) return; world.spent = Math.round((world.spent + v) * 10) / 10; }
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
                            ' &nbsp;·&nbsp; Kas: <b>' + rp(Math.floor(avail())) + '</b>';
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
    screen = 'map'; world = null; level = null; drag = null; fx = null;
    bar.hidden = true; help.hidden = true; overlay.hidden = true;
    updateStatus();
    if (allDone()) {
      showCard('<h2>Seluruh kota terhubung!</h2><p>Dari Piyungan sampai Pulau Madura, semua kini terhubung berkat jembatan perusahaanmu.</p>' +
               '<p>Kas akhir perusahaan: <b>' + rp(save.cash) + '</b></p>',
               [{ label: 'Lihat peta', cls: 'go', fn: function () {} }]);
    }
  }

  function openLevel(l) {
    if (isDone(l)) {
      showCard('<h2>' + cityById(l.from).name + ' ↔ ' + cityById(l.to).name + '</h2><p>Proyek ini sudah selesai dan hadiahnya sudah diterima. Kamu masih bisa melihat dan mengubah jembatannya untuk coba-coba tanpa biaya, tetapi tidak bisa dikirim lagi.</p>',
               [{ label: 'Lihat proyek', cls: 'go', fn: function () { enterLevel(l); } },
                { label: 'Kembali', fn: function () {} }]);
      return;
    }
    const wip = worlds[l.id] && worlds[l.id].beams.length > 0;
    showCard('<h2>' + cityById(l.from).name + ' ↔ ' + cityById(l.to).name + '</h2><p>' + l.story + '</p>' +
             '<p>Hadiah: <b>' + rp(l.reward) + '</b><br>Kas kamu: <b>' + rp(save.cash) + '</b></p>' +
             (wip ? '<p>Jembatan yang sedang kamu bangun masih tersimpan.</p>' : ''),
             [{ label: wip ? 'Lanjutkan proyek' : 'Mulai proyek', cls: 'go', fn: function () { enterLevel(l); } },
              { label: 'Kembali', fn: function () {} }]);
  }

  function enterLevel(l) {
    screen = 'level'; level = l;
    if (!worlds[l.id]) {
      const w = new World(l); w.spent = 0;
      if (save.designs[l.id]) {
        const d = JSON.parse(save.designs[l.id]);
        w.nodes = d.nodes; w.beams = d.beams; w.towers = d.towers;
      }
      worlds[l.id] = w;
    }
    world = worlds[l.id]; world.free = isDone(l); world.reset();
    drag = null; history = [];
    bar.hidden = false; help.hidden = false; overlay.hidden = true;
    $('btnTower').hidden = !l.towers;
    help.innerHTML = HELP_BASE + (l.towers ? ' <b>Pondasi</b>: klik satu titik (posisi dan tinggi puncak) untuk memancang tiang ke dasar sungai. Tiga titik di puncaknya menjadi tumpuan batang. Pakai Hapus untuk membongkar pondasi yang tidak ditempeli batang.' : '') +
                     (l.boat ? ' Perahu di tengah: tidak boleh ada simpul atau batang di area merah.' : '');
    setTool('road'); setView('bangun');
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
    updateStatus();
    const el = $('budget');
    el.textContent = world.free ? 'Perkiraan Biaya: ' + rp(Math.ceil(world.cost())) : 'Terpakai ' + rp(Math.ceil(world.spent)) + ' · Sisa kas ' + rp(Math.floor(avail()));
    el.classList.toggle('over', avail() < 5);
    const testing = world.state === 'test';
    $('btnTest').textContent = world.state === 'build' ? '▶ Uji' : '↺ Perbaiki';
    $('btnCalc').hidden = $('btnBuild').hidden = world.state !== 'build';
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
      chooseTest();
    } else {
      if (worlds[level.id] !== world) { fx = null; enterLevel(level); return; }
      world.reset(); overlay.hidden = true; fx = null;
    }
    refreshBar();
  };

  // ---------- pengujian & pengiriman ----------
  function chooseTest() {
    const f = save.fleet;
    let html = '<h2>Uji dengan apa?</h2><p>Pengujian hanya percobaan. Pengguna sebenarnya baru dicoba saat jembatan dikirimkan.</p>' +
               '<p>Sisa kas: <b>' + rp(Math.floor(avail())) + '</b></p>';
    const btns = [];
    Object.keys(FLEET).forEach(function (k) {
      const d = FLEET[k], tier = f[k], price = d.prices[tier];
      if (tier >= 1) btns.push({ label: '1 ' + d.name, cls: 'go', fn: function () { runTest(k, 1); } });
      if (tier >= 2) btns.push({ label: 'Banyak ' + d.name, cls: 'go', fn: function () { runTest(k, 2); } });
      if (tier < 2) btns.push({ label: 'Beli ' + (tier ? 'Banyak ' : '') + d.name + ' (' + rp(price) + ')', fn: function () {
        if (avail() < price) { showToast('Kas tidak cukup.'); chooseTest(); return; }
        save.cash -= price; f[k] = tier + 1; persist(); updateStatus(); refreshBar(); chooseTest();
      } });
    });
    btns.push({ label: 'Batal', fn: function () {} });
    showCard(html, btns, true);
  }
  function runTest(k, tier) {
    const d = FLEET[k];
    reported = false; history = [];
    world.start(tier === 1 ? { type: k, count: 1, gap: 100 } : { type: k, count: d.multi.count, gap: d.multi.gap });
    refreshBar();
  }

  function submitBridge() {
    if (isDone(level)) return;
    world.reset(); world.start(level.traffic);
    for (let i = 0; i < 6000 && world.state === 'test'; i++) world.step(1 / 60);
    reported = true; refreshBar();
    const cost = Math.min(save.cash, Math.ceil(world.spent));
    const before = save.cash;
    if (world.state === 'win') {
      save.cash = before - cost + level.reward;
      save.done[level.id] = true; save.designs[level.id] = snapshot(); world.spent = 0; world.free = true; persist(); updateStatus();
      startFx('win');
      showCard('<h2>Selamat: Jembatan Berhasil</h2>' +
               '<p>Biaya: <b>−' + rp(cost) + '</b><br>Hadiah: <b>+' + rp(level.reward) + '</b></p>' +
               '<p>Kas: ' + rp(before) + ' → <b>' + rp(save.cash) + '</b></p>',
               [{ label: 'Ke Peta', cls: 'go', fn: goMap }], true);
    } else {
      save.cash = before - cost; persist(); updateStatus();
      delete worlds[level.id];
      startFx('fail');
      showCard('<h2>Jembatan Gagal</h2><p>Dengan pengguna sebenarnya, ' + (world.reason ? world.reason.charAt(0).toLowerCase() + world.reason.slice(1) : 'jembatan runtuh') + '</p>' +
               '<p>Biaya: <b>−' + rp(cost) + '</b></p><p>Kas: ' + rp(before) + ' → <b>' + rp(save.cash) + '</b></p><p>Proyek mulai dari nol lagi.</p>',
               [{ label: 'Mulai proyek', cls: 'go', fn: function () { fx = null; enterLevel(level); } },
                { label: 'Ke Peta', fn: goMap }], true);
    }
  }

  // ---------- efek ----------
  let fx = null;               // {type, t0, parts}
  function startFx(type) {
    const parts = [];
    if (type === 'win') {
      const cols = ['#f2b44b', '#5cc16f', '#e2574c', '#4aa3df', '#c07be0', '#fff'];
      for (let i = 0; i < 160; i++) parts.push({ x: Math.random() * W, y: -Math.random() * 300, vx: (Math.random() - .5) * 120, vy: 120 + Math.random() * 200,
                                                 r: 3 + Math.random() * 4, rot: Math.random() * 6, vr: (Math.random() - .5) * 10, c: cols[i % cols.length] });
    }
    fx = { type: type, t0: clock, parts: parts };
  }
  function fxShake() {
    if (!fx || fx.type !== 'fail') return 0;
    const t = clock - fx.t0; return t < 0.7 ? (1 - t / 0.7) * 10 : 0;
  }
  function drawFx(dt) {
    if (!fx) return;
    const t = clock - fx.t0;
    if (fx.type === 'fail') {
      if (t < 1.2) { ctx.fillStyle = 'rgba(226,87,76,' + (0.45 * (1 - t / 1.2)).toFixed(3) + ')'; ctx.fillRect(0, 0, W, H); }
    } else {
      fx.parts.forEach(function (p) {
        p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
        if (p.y > H + 20) { if (t < 3) { p.y = -10; } else return; }
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.c;
        ctx.fillRect(-p.r, -p.r / 2, p.r * 2, p.r); ctx.restore();
      });
    }
  }

  let viewMode = 'bangun';     // 'bangun' = warna bahan, 'hitung' = warna tegangan
  function setView(m) {
    viewMode = m;
    $('btnBuild').classList.toggle('on', m === 'bangun');
    $('btnCalc').classList.toggle('on', m === 'hitung');
    if (m === 'bangun' && world) world.calcValid = false;
  }
  $('btnBuild').onclick = function () { setView('bangun'); };
  $('btnCalc').onclick = function () {
    if (!world || world.state !== 'build') return;
    if (!world.beams.length) { showToast('Pasang batang dulu.'); return; }
    setView('hitung');
    world.calc();
    showToast('Tegangan tanpa kendaraan. Arahkan kursor ke batang untuk melihat angkanya.');
  };
  $('btnMap').onclick = goMap;
  $('btnUndo').onclick = function () {
    if (!world || world.state !== 'build' || !history.length) return;
    const h = JSON.parse(history.pop());
    world.nodes = h.nodes; world.beams = h.beams; world.towers = h.towers; world.spent = h.spent;
    world.calcValid = false;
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

  // Posisi simpul baru tidak boleh di dalam tebing, pilar, tiang, atau perahu.
  // Darat di sisi kiri/kanan tebing (tempat beton ditanam): kembalikan {y: permukaan, side} atau null.
  function landSide(x) {
    const D = BridgePhysics.PLANT.maxDist;
    if (x < level.leftX && x >= Math.max(20, level.leftX - D)) return { y: world.leftY, side: 'L' };
    if (x > level.rightX && x <= Math.min(W - 20, level.rightX + D)) return { y: world.rightY, side: 'R' };
    return null;
  }
  function groundCount(side) {
    // jumlah tiang tanam = simpul tanah yang terkubur
    return world.nodes.filter(function (n) {
      const s = world.surfaceAt(n.x);
      return n.ground && s !== null && n.y > s && (side === 'L' ? n.x < level.leftX : n.x > level.rightX);
    }).length;
  }
  // Menanam: beton ditarik lurus ke BAWAH dari titik di permukaan tanah (di darat).
  function isPlanting(A, tx, ty) {
    const s = world.surfaceAt(A.x);
    return tool === 'concrete' && s !== null && A.y === s && tx === A.x && ty > A.y && !!landSide(A.x);
  }
  // titik tanam di tanah (x sudah di-snap, y = permukaan)? kembalikan {x,y} atau null
  function groundPoint(p) {
    const s = landSide(snap(p.x));
    if (!s || Math.abs(p.y - s.y) > 14) return null;
    return { x: snap(p.x), y: s.y, side: s.side };
  }
  // beton hanya tegak/datar: arahkan ke sumbu dominan
  function axisFix(A, x, y) {
    return Math.abs(x - A.x) >= Math.abs(y - A.y) ? { x: x, y: A.y } : { x: A.x, y: y };
  }

  // Beton satu kesatuan: dua beton lurus (searah) yang bertemu di satu simpul digabung jadi satu balok,
  // karena engsel beton hanya di ujung. Simpul tengahnya boleh tetap ada bila tumpu tetap (tebing).
  function mergeConcrete(k) {
    const n = world.nodes[k];
    if (!n) return;
    const mine = [];
    world.beams.forEach(function (m, i) { if (m.a === k || m.b === k) mine.push(i); });
    const cb = mine.filter(function (i) { return world.beams[i].mat === 'concrete'; });
    if (cb.length !== 2) return;
    if (!n.fixed && mine.length !== 2) return;
    const o = cb.map(function (i) { const m = world.beams[i]; return m.a === k ? m.b : m.a; });
    const P = world.nodes[o[0]], Q = world.nodes[o[1]];
    const sameX = P.x === n.x && Q.x === n.x && (P.y - n.y) * (Q.y - n.y) < 0;
    const sameY = P.y === n.y && Q.y === n.y && (P.x - n.x) * (Q.x - n.x) < 0;
    if (!sameX && !sameY) return;
    if (world.findBeam(o[0], o[1]) >= 0) return;
    world.addBeam(o[0], o[1], 'concrete');
    cb.sort(function (a, b) { return b - a; }).forEach(function (i) { world.beams.splice(i, 1); });
    world.calcValid = false;
    if (!n.fixed || (n.ground && !world.beams.some(function (m) { return m.a === k || m.b === k; }))) world.removeNode(k);
  }

  function blocked(x, y) {
    if (y < 60 || y > level.waterY - 30) return true;
    // di luar jurang tidak boleh; tepat di garis tebing hanya boleh di atas permukaan tanah (batang tegak lurus ke atas)
    if (x < level.leftX || x > level.rightX) {
      // di darat: hanya boleh di atas permukaan tanah, dalam jangkauan tanam beton
      const s = landSide(x);
      return !s || y >= s.y;
    }
    if (x === level.leftX && y >= world.leftY) return true;
    if (x === level.rightX && y >= world.rightY) return true;
    for (const px of (level.pillars || [])) {
      if (Math.abs(x - px) <= 60 && y >= level.pillarY - 20) return true;
    }
    for (const t of world.towers) {
      if (Math.abs(x - t.x) <= 60 && y >= t.topY - 20) return true;
    }
    return world.pointInBoat(x, y);
  }

  // Tiang boleh dibangun di sini? Mengembalikan teks alasan jika tidak.
  function towerProblem(x, y) {
    if (y < 200 || y > level.waterY - 60) return 'Tinggi pondasi di luar batas.';
    for (const o of [-40, 0, 40]) if (nodeAt({ x: x + o, y: y }, 14) >= 0) return 'Ada simpul di posisi itu.';
    if (x < level.leftX + 80 || x > level.rightX - 80) return 'Pondasi terlalu dekat tebing.';
    if (level.boat && x > level.boat.x1 - 60 && x < level.boat.x2 + 60) return 'Pondasi terlalu dekat perahu.';
    for (const px of (level.pillars || [])) if (Math.abs(x - px) < 120) return 'Terlalu dekat tanah di tengah.';
    for (const t of world.towers) if (Math.abs(x - t.x) < 120) return 'Terlalu dekat pondasi lain.';
    return '';
  }

  function towerAt(p) {
    for (let i = 0; i < world.towers.length; i++) {
      const t = world.towers[i];
      if (Math.abs(p.x - t.x) <= 50 && p.y >= t.topY - 14) return i;
    }
    return -1;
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
    if (tool === 'tower') {
      const tx = snap(p.x), ty = snap(p.y), why = towerProblem(tx, ty);
      if (why) { showToast(why); return; }
      if (!canAfford(world.towerCost(ty))) { showToast('Kas tidak cukup.'); return; }
      pushHistory(); world.addTower(tx, ty); addSpent(world.towerCost(ty)); refreshBar();
      return;
    }
    if (tool === 'erase') {
      const ni = nodeAt(p, 12);
      if (ni >= 0 && !world.nodes[ni].fixed) { pushHistory(); world.removeNode(ni); refreshBar(); return; }
      const bi = beamAt(p, 9);
      if (bi >= 0) { pushHistory(); world.removeBeam(bi); refreshBar(); return; }
      const ti = towerAt(p);
      if (ti >= 0) {
        if (world.towerInUse(world.towers[ti])) showToast('Lepas dulu batang yang menempel di pondasi.');
        else { pushHistory(); world.removeTower(ti); refreshBar(); }
      }
      return;
    }
    const ni = nodeAt(p, 14);
    if (ni >= 0) drag = { from: ni, x: p.x, y: p.y };
    else if (tool === 'concrete' && groundPoint(p)) {
      const g = groundPoint(p);
      if (groundCount(g.side) >= BridgePhysics.PLANT.maxPerSide) { showToast('Maksimal ' + BridgePhysics.PLANT.maxPerSide + ' tiang tanam per sisi.'); return; }
      drag = { from: -1, gx: g.x, gy: g.y, x: p.x, y: p.y };
    }
    else showToast('Mulai tarik dari titik tumpu atau simpul yang sudah ada.');
  });

  cv.addEventListener('pointerup', function (e) {
    if (!drag || !world || world.state !== 'build') { drag = null; return; }
    const p = pointer(e), from = drag.from, gx = drag.gx, gy = drag.gy;
    drag = null;
    const A = from >= 0 ? world.nodes[from] : { x: gx, y: gy };
    let to = nodeAt(p, 14), tx, ty;
    if (to < 0) {
      tx = snap(p.x); ty = snap(p.y);
      if (tool === 'concrete') { const f = axisFix(A, tx, ty); tx = f.x; ty = f.y; }
      if (from < 0 && ty <= gy) { showToast('Tanam dulu: seret ke BAWAH dari titik kuning (kedalaman pilihan Anda).'); return; }
      if (!isPlanting(A, tx, ty) && blocked(tx, ty)) { showToast('Posisi itu tidak bisa dipakai.'); return; }
      const dup = nodeAt({ x: tx, y: ty }, 6);
      if (dup >= 0) to = dup;
    }
    const bx = to >= 0 ? world.nodes[to].x : tx, by = to >= 0 ? world.nodes[to].y : ty;
    if (tool === 'concrete' && bx !== A.x && by !== A.y) { showToast('Beton hanya bisa tegak atau datar.'); return; }
    if (from < 0 && (to >= 0 || bx !== gx)) { showToast('Tanam lurus ke bawah dari titik kuning.'); return; }
    if (to >= 0 && world.nodes[to].y > (world.surfaceAt(world.nodes[to].x) === null ? 1e9 : world.surfaceAt(world.nodes[to].x)) && !world.nodes[to].ground) { showToast('Posisi itu tidak bisa dipakai.'); return; }
    const len = Math.hypot(bx - A.x, by - A.y);
    if (len < GRID * 0.9) return;
    if (tool !== 'wire' && len > level.maxLen) { showToast('Batang terlalu panjang (maks ' + level.maxLen + ').'); return; }
    if (to >= 0 && from >= 0 && world.findBeam(from, to) >= 0) { showToast('Batang itu sudah ada.'); return; }
    if (world.segHitsBoat(A.x, A.y, bx, by)) { showToast('Terhalang perahu.'); return; }
    const price = world.priceOf(A.x, A.y, bx, by, tool);
    if (!canAfford(price)) { showToast('Kas tidak cukup.'); return; }
    pushHistory();
    let src = from;
    if (src < 0) src = world.addNode(gx, gy, true, true);
    if (to < 0) to = world.addNode(tx, ty, isPlanting(A, tx, ty), isPlanting(A, tx, ty));
    world.addBeam(src, to, tool);
    if (tool === 'concrete') mergeConcrete(to), mergeConcrete(src);
    addSpent(price);
    refreshBar();
  });

  cv.addEventListener('pointercancel', function () { drag = null; });

  function mapClick(p) {
    if (!overlay.hidden) return;
    for (const l of LEVELS) {
      const a = cityById(l.from), b = cityById(l.to);
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      const near = Math.hypot(p.x - mx, p.y - my) < 24 || distSeg(p, a, b) < 9;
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
    CITIES.forEach(function (c) { ctx.beginPath(); ctx.arc(c.x, c.y, 40, 0, Math.PI * 2); ctx.fill(); });
    ctx.fillStyle = '#6aa95a';
    CITIES.forEach(function (c) { ctx.beginPath(); ctx.arc(c.x + 5, c.y + 4, 26, 0, Math.PI * 2); ctx.fill(); });

    // jembatan
    LEVELS.forEach(function (l) {
      const a = cityById(l.from), b = cityById(l.to);
      const done = isDone(l);
      ctx.lineCap = 'round';
      if (done) {
        ctx.strokeStyle = '#5b3d1f'; ctx.lineWidth = 8; line(a, b);
        ctx.strokeStyle = '#d9b27a'; ctx.lineWidth = 4; line(a, b);
      } else {
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.setLineDash([8, 8]);
        ctx.lineDashOffset = -clock * 20;
        line(a, b); ctx.setLineDash([]);
      }
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      const pw = done ? 24 : 46, ph = 20;
      ctx.fillStyle = done ? '#5cc16f' : '#f2b44b';
      roundRect(mx - pw / 2, my - ph / 2, pw, ph, 8); ctx.fill();
      ctx.strokeStyle = '#10202c'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#10202c'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = 'bold 12px system-ui';
      ctx.fillText(done ? '✓' : '+' + l.reward, mx, my + 1);
      ctx.textBaseline = 'alphabetic';
    });

    // kota
    CITIES.forEach(function (c) {
      const on = connected(c.id);
      ctx.fillStyle = on ? '#f2b44b' : '#d8dde2';
      ctx.strokeStyle = '#10202c'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(c.x, c.y, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#10202c'; ctx.font = 'bold 11px system-ui'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      ctx.lineJoin = 'round'; ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(255,255,255,.9)';
      ctx.strokeText(c.name, c.x, c.y + 24);
      ctx.fillText(c.name, c.x, c.y + 24);
    });

    ctx.fillStyle = 'rgba(10,20,30,.55)'; ctx.fillRect(12, 12, 292, 46);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.font = 'bold 14px system-ui';
    ctx.fillText('Hubungkan semua kota!', 22, 31);
    ctx.font = '12px system-ui'; ctx.fillStyle = '#cfe0ec';
    ctx.fillText('Angka kuning = hadiah (juta). Pilih proyek mana saja.', 22, 49);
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
    ctx.fillRect(0, lv.leftY, lv.leftX, H - lv.leftY);
    ctx.fillRect(lv.rightX, lv.rightY, W - lv.rightX, H - lv.rightY);
    ctx.fillStyle = '#5fae4f';
    ctx.fillRect(0, lv.leftY - 6, lv.leftX, 12);
    ctx.fillRect(lv.rightX, lv.rightY - 6, W - lv.rightX, 12);

    // pilar
    (lv.pillars || []).forEach(function (px) {
      ctx.fillStyle = '#7a6a58';
      ctx.fillRect(px - 50, lv.pillarY, 100, H - lv.pillarY);
      ctx.fillStyle = '#5fae4f'; ctx.fillRect(px - 50, lv.pillarY - 6, 100, 10);
    });

    // pondasi (tiang pancang) buatan pemain
    world.towers.forEach(function (t) {
      ctx.fillStyle = '#8f9aa6'; ctx.fillRect(t.x - 16, t.topY, 32, H - t.topY);
      ctx.fillStyle = '#6d7885';
      for (let y = t.topY + 20; y < H; y += 40) ctx.fillRect(t.x - 16, y, 32, 4);
      ctx.fillStyle = '#5e6873'; ctx.fillRect(t.x - 48, t.topY - 6, 96, 12);
    });

    // perahu penghalang
    if (lv.boat) {
      const b = lv.boat, cx = (b.x1 + b.x2) / 2, wl = lv.waterY - 20;
      if (world.state === 'build') {
        ctx.fillStyle = 'rgba(226,87,76,.16)'; ctx.fillRect(b.x1, b.y, b.x2 - b.x1, H - b.y);
        ctx.strokeStyle = 'rgba(226,87,76,.7)'; ctx.lineWidth = 2; ctx.setLineDash([6, 5]);
        ctx.strokeRect(b.x1, b.y, b.x2 - b.x1, H - b.y); ctx.setLineDash([]);
      }
      ctx.fillStyle = '#7b3f2a'; // lambung
      ctx.beginPath(); ctx.moveTo(b.x1 + 10, wl - 26); ctx.lineTo(b.x2 - 10, wl - 26);
      ctx.lineTo(b.x2 - 34, wl + 8); ctx.lineTo(b.x1 + 34, wl + 8); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e8e2d6'; ctx.fillRect(cx - 30, wl - 56, 60, 30); // kabin
      ctx.strokeStyle = '#4a3a2a'; ctx.lineWidth = 4; // tiang layar
      ctx.beginPath(); ctx.moveTo(cx, wl - 56); ctx.lineTo(cx, b.y + 4); ctx.stroke();
      ctx.fillStyle = '#f4f0e6';
      ctx.beginPath(); ctx.moveTo(cx + 3, b.y + 8); ctx.lineTo(cx + 50, wl - 62); ctx.lineTo(cx + 3, wl - 62); ctx.closePath(); ctx.fill();
    }

    // titik tanam beton di permukaan tanah
    if (world.state === 'build' && tool === 'concrete') {
      const D = BridgePhysics.PLANT.maxDist;
      ctx.fillStyle = '#f2b44b';
      for (let x = lv.leftX - GRID; x >= Math.max(20, lv.leftX - D); x -= GRID) ctx.fillRect(x - 3, world.leftY - 3, 6, 6);
      for (let x = lv.rightX + GRID; x <= Math.min(W - 20, lv.rightX + D); x += GRID) ctx.fillRect(x - 3, world.rightY - 3, 6, 6);
    }

    // batang
    world.beams.forEach(function (m) {
      const A = world.nodes[m.a], B = world.nodes[m.b], mat = MATERIALS[m.mat];
      if (m.broken) {
        ctx.strokeStyle = 'rgba(80,40,30,.45)'; ctx.lineWidth = 2; ctx.setLineDash([4, 6]);
        line(A, B); ctx.setLineDash([]); return;
      }
      ctx.lineCap = 'round';
      ctx.lineWidth = m.mat === 'road' ? 8 : m.mat === 'wood' ? 5 : m.mat === 'wire' ? 2.5 : m.mat === 'concrete' ? 7 : 4;
      const showCalc = world.state === 'build' && world.calcValid && m.calc;
      ctx.strokeStyle = showCalc ? stressColor(m.calc.ratio) : world.state === 'build' ? mat.color : stressColor(m.stress);
      if (A.x === B.x && world.surfaceAt(A.x) !== null && Math.max(A.y, B.y) > world.surfaceAt(A.x)) { // bagian di dalam tanah
        const s = world.surfaceAt(A.x);
        ctx.save(); ctx.strokeStyle = 'rgba(70,74,80,.85)'; ctx.lineWidth = 11;
        line({ x: A.x, y: Math.max(s, Math.min(A.y, B.y)) }, { x: A.x, y: Math.max(A.y, B.y) }); ctx.restore();
      }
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

    // pratinjau tiang
    if (tool === 'tower' && world.state === 'build' && !drag) {
      const tx = snap(hover.x), ty = snap(hover.y), why = towerProblem(tx, ty);
      const price = world.towerCost(ty), bad = !!why || !canAfford(price);
      if (tx > lv.leftX && tx < lv.rightX) {
        ctx.fillStyle = bad ? 'rgba(226,87,76,.35)' : 'rgba(110,120,135,.45)';
        ctx.fillRect(tx - 16, ty, 32, H - ty); ctx.fillRect(tx - 48, ty - 6, 96, 12);
        ctx.fillStyle = '#10202c'; ctx.font = '13px system-ui'; ctx.textAlign = 'left';
        ctx.fillText('+' + price.toFixed(1) + (why ? '  ' + why : ''), tx + 22, ty - 12);
      }
    }

    // pratinjau tarikan
    if (drag && world.state === 'build') {
      const A = drag.from >= 0 ? world.nodes[drag.from] : { x: drag.gx, y: drag.gy };
      let tx = drag.x, ty = drag.y;
      const ni = nodeAt(drag, 14);
      if (ni >= 0) { tx = world.nodes[ni].x; ty = world.nodes[ni].y; } else {
        tx = snap(tx); ty = snap(ty);
        if (tool === 'concrete') { const f = axisFix(A, tx, ty); tx = f.x; ty = f.y; }
      }
      const len = Math.hypot(tx - A.x, ty - A.y);
      const badAxis = (tool === 'concrete' && tx !== A.x && ty !== A.y) || (drag.from < 0 && (ni >= 0 || tx !== A.x || ty <= A.y));
      const price = world.priceOf(A.x, A.y, tx, ty, tool);
      const bad = badAxis || (tool !== 'wire' && len > lv.maxLen) || !canAfford(price) || (ni < 0 && !isPlanting(A, tx, ty) && blocked(tx, ty)) || world.segHitsBoat(A.x, A.y, tx, ty);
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
    if (world.state !== 'build') world.vehicles.forEach(drawVehicle);

    // angka tegangan saat kursor di atas batang
    if (world.state === 'build' && world.calcValid && !drag) {
      const bi = beamAt(hover, 9);
      if (bi >= 0 && world.beams[bi].calc) {
        const m = world.beams[bi], A = world.nodes[m.a], B = world.nodes[m.b], c = m.calc;
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.setLineDash([4, 3]); line(A, B); ctx.setLineDash([]);
        const pct = Math.round(c.ratio * 100);
        const lines = [MATERIALS[m.mat].name,
                       'Gaya ' + Math.round(c.force) + ' / ' + Math.round(c.cap) + (c.comp ? ' (tekan)' : ' (tarik)'),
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

  const CAR_COLORS = ['#3a7bd5', '#e07b39', '#4caf6a', '#9b59b6'];

  function wheel(x, y, r) {
    ctx.fillStyle = '#1b1f24'; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#b8c0c8'; ctx.beginPath(); ctx.arc(x, y, r * 0.4, 0, Math.PI * 2); ctx.fill();
  }

  function drawMotor() {
    wheel(-13, -7, 7); wheel(13, -7, 7);
    ctx.strokeStyle = '#2b3440'; ctx.lineWidth = 3; ctx.lineJoin = 'round'; // rangka
    ctx.beginPath(); ctx.moveTo(-13, -7); ctx.lineTo(-3, -16); ctx.lineTo(8, -16); ctx.lineTo(13, -7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(8, -16); ctx.lineTo(10, -26); ctx.lineTo(15, -27); ctx.stroke(); // stang
    ctx.fillStyle = '#d6453d'; ctx.fillRect(-10, -22, 16, 7); // tangki/jok
    ctx.strokeStyle = '#3a6ea5'; ctx.lineWidth = 5; ctx.lineCap = 'round'; // pengendara
    ctx.beginPath(); ctx.moveTo(-6, -23); ctx.lineTo(0, -34); ctx.lineTo(8, -27); ctx.stroke();
    ctx.fillStyle = '#f2c9a0'; ctx.beginPath(); ctx.arc(2, -40, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#f2b44b'; ctx.beginPath(); ctx.arc(2, -41, 5.5, Math.PI, 0); ctx.fill(); // helm
  }

  function drawCar(color) {
    ctx.fillStyle = color; roundRect(-24, -20, 48, 12, 4); ctx.fill();
    ctx.beginPath(); ctx.moveTo(-14, -20); ctx.lineTo(-9, -31); ctx.lineTo(9, -31); ctx.lineTo(16, -20); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#cfe8f7';
    ctx.beginPath(); ctx.moveTo(-10, -21); ctx.lineTo(-6, -29); ctx.lineTo(-1, -29); ctx.lineTo(-1, -21); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(2, -21); ctx.lineTo(2, -29); ctx.lineTo(8, -29); ctx.lineTo(12, -21); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffe9a8'; ctx.fillRect(21, -17, 3, 4);
    wheel(-14, -7, 6); wheel(14, -7, 6);
  }

  function drawTruck() {
    ctx.fillStyle = '#d6453d'; ctx.fillRect(-30, -36, 40, 28); // bak
    ctx.fillStyle = '#b53a33'; ctx.fillRect(-30, -36, 40, 4);
    ctx.fillStyle = '#f2b44b'; ctx.fillRect(10, -28, 20, 20); // kabin
    ctx.fillStyle = '#cfe8f7'; ctx.fillRect(20, -26, 8, 9);
    wheel(-18, -7, 7); wheel(0, -7, 7); wheel(20, -7, 7);
  }

  function drawVehicle(v) {
    let ang = 0;
    if (!v.falling && world.vehicles && v.x > level.leftX && v.x < level.rightX) {
      const r = world.roadAt(v.x);
      if (r) ang = Math.atan(r.slope);
    }
    ctx.save();
    ctx.translate(v.x, v.y);
    ctx.rotate(ang + (v.falling ? v.vy / 300 : 0));
    if (v.type === 'motor') drawMotor();
    else if (v.type === 'car') drawCar(CAR_COLORS[(v.idx || 0) % CAR_COLORS.length]);
    else drawTruck();
    ctx.restore();
  }

  // ---------- loop ----------
  let last = performance.now(), acc = 0, reported = false;

  function checkResult() {
    if (!world || reported) return;
    if (world.state !== 'win' && world.state !== 'fail') return;
    reported = true; refreshBar();
    if (world.state === 'win') {
      const btns = [{ label: 'Perbaiki', fn: function () { world.reset(); refreshBar(); } }];
      if (!isDone(level)) btns.push({ label: 'Kirimkan', cls: 'go', fn: submitBridge });
      showCard('<h2>Jembatan Berhasil Diuji</h2><p>' + (isDone(level) ? 'Proyek ini sudah selesai, jadi tidak bisa dikirim lagi.' : 'Uji coba berhasil. Pengguna sebenarnya baru dicoba saat jembatan dikirimkan.') + '</p>', btns, true);
    } else {
      const fb = world.firstBreak;
      const hint = fb
        ? 'Batang ' + MATERIALS[fb.mat].name + ' bertanda silang merah patah lebih dulu: gayanya melebihi kekuatannya. Ganti dengan bahan lebih kuat, pendekkan batang yang ditekan (batang panjang menekuk), atau tambahkan batang agar bebannya terbagi.'
        : 'Tambahkan rangka segitiga atau gunakan bahan lebih kuat.';
      showCard('<h2>Jembatan gagal diuji</h2><p>' + (world.reason || 'Jembatan runtuh.') + '</p><p>' + hint + '</p>',
               [{ label: 'Perbaiki', cls: 'go', fn: function () { world.reset(); refreshBar(); } }], true);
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
      if (world.state === 'build') {
        reported = false;
        if (viewMode === 'hitung' && !world.calcValid && !drag && world.beams.length) world.calc();
        else if (viewMode === 'hitung' && !world.beams.length) world.calcValid = false;
      }
      checkResult();
      const sh = fxShake();
      ctx.save();
      if (sh) ctx.translate((Math.random() - .5) * sh, (Math.random() - .5) * sh);
      drawLevel();
      ctx.restore();
      drawFx(dt);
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
    save = { cash: START_CASH, done: {}, fleet: newFleet(), designs: {} }; Object.keys(worlds).forEach(function (k) { delete worlds[k]; }); persist(); goMap();
  };

  window.__game = { get world() { return world; }, enterLevel: enterLevel, LEVELS: LEVELS, goMap: goMap, getSave: function () { return save; } };
})();
