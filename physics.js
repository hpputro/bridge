/* Mesin fisika jembatan: simpul (node) + batang (beam), metode Verlet.
   Tanpa dependensi. Bisa dipakai di browser maupun Node (untuk pengujian). */
(function (root) {
  'use strict';

  // strength = gaya aksial maksimum sebelum patah, k = kekakuan, cost = harga per 20px.
  const MATERIALS = {
    // lc = panjang kritis (px): batang yang DITEKAN dan lebih panjang dari ini menekuk, kekuatannya turun (lc/panjang)^2.
    road:  { name: 'Jalan', cost: 2.0, strength: 12000, k: 9000,  lc: 120, color: '#3f5f8a', road: true },
    wood:  { name: 'Kayu',  cost: 1.0, strength: 9000,  k: 7000,  lc: 90,  color: '#a0703c', road: false },
    steel: { name: 'Baja',  cost: 4.0, strength: 36000, k: 20000, lc: 160, color: '#7d8da1', road: false },
    // Beton: sangat kuat ditekan (comp), lemah ditarik (strength), berat (weight = beban per 20 px, dibagi ke kedua ujung).
    concrete: { name: 'Beton', cost: 3.0, strength: 6000, comp: 42000, k: 30000, lc: 200, weight: 0.06, color: '#a3a8ae', road: false },
    // Kawat hanya menahan tarik: saat ditekan ia mengendur (tidak menahan apa pun) dan tidak menekuk.
    wire:  { name: 'Kawat', cost: 2.0, strength: 24000, k: 15000, color: '#3b3f46', road: false, tensionOnly: true },
  };

  // Jenis kendaraan: weight = beban relatif (titik di tengah), speed = px/detik, len = panjang (px; 1 m = 10 px).
  const VEHICLES = {
    bike:      { name: 'Sepeda',     weight: 0.1, speed: 60, len: 18 },
    motor:     { name: 'Motor',      weight: 0.3, speed: 95, len: 20 },
    car:       { name: 'Mobil',      weight: 0.7, speed: 80, len: 40 },
    van:       { name: 'Van',        weight: 1.2, speed: 75, len: 50 },
    bus:       { name: 'Bis',        weight: 2.4, speed: 65, len: 80 },
    truck:     { name: 'Truk',       weight: 2.0, speed: 60, len: 70 },
    tanker:    { name: 'Tangki',     weight: 3.0, speed: 55, len: 100 },
    excavator: { name: 'Ekskavator', weight: 4.0, speed: 35, len: 80 },
  };
  // Jarak muncul kendaraan berikutnya = 2x panjang kendaraan terpanjang (tangki), sama untuk semua jenis.
  const SPAWN_GAP = 2 * Math.max.apply(null, Object.keys(VEHICLES).map(function (k) { return VEHICLES[k].len; }));
  const VEHICLE_ORDER = ['bike', 'motor', 'car', 'van', 'bus', 'truck', 'tanker', 'excavator'];

  // Tiang/menara buatan pemain: berdiri dari dasar sungai, puncaknya 3 titik tumpu.
  const TOWER = { price: 100, bottom: 600, half: 40 };

  // Kantilever beton tertanam: kekakuan samping k (pada tinggi 100px, turun ~1/L^3) dan gaya samping maksimum f (turun ~1/L).
  const PLANT = { k: 8000, f: 16000, maxDist: 240, maxPerSide: 4, mult: 3,
    // kedalaman tanam = rasio x tinggi tiang; rasio naik dengan tinggi (momen guling ~ tinggi^2), tanah keras: 100px -> 0,5; 200px -> 0,7
    depthOf: function (len) { return len * (0.3 + 0.002 * len); } };

  const T = { G: 900, SUB: 6, ITER: 8, DAMP: 0.992, LOAD: 5200, SCALE: 1 };

  function World(level) {
    this.level = level;
    this.nodes = [];
    this.beams = [];
    this.time = 0;
    this.state = 'build'; // build | test | win | fail
    this.reason = '';
    this.vehicles = [];
    this.towers = [];
    this.leftY = level.leftY !== undefined ? level.leftY : level.cliffY;
    this.rightY = level.rightY !== undefined ? level.rightY : level.cliffY;
    this.snapshot = null;
    this.maxStress = 0;
    this.firstBreak = null;
    this.calcValid = false;

    // Titik tumpu di tebing kiri & kanan, plus tumpuan tambahan dari level.
    this.addNode(level.leftX, this.leftY, true);
    this.addNode(level.rightX, this.rightY, true);
    (level.anchors || []).forEach(function (a) { this.addNode(a.x, a.y, true); }, this);
  }

  const P = World.prototype;

  // ground = simpul tanah (titik tanam beton), tetap dan boleh dihapus bila tidak dipakai.
  P.addNode = function (x, y, fixed, ground) {
    const n = { x: x, y: y, px: x, py: y, fixed: !!fixed, ax: 0 };
    if (ground) n.ground = true;
    this.nodes.push(n);
    return this.nodes.length - 1;
  };

  P.findBeam = function (a, b) {
    for (let i = 0; i < this.beams.length; i++) {
      const m = this.beams[i];
      if ((m.a === a && m.b === b) || (m.a === b && m.b === a)) return i;
    }
    return -1;
  };

  P.beamLen = function (a, b) {
    const A = this.nodes[a], B = this.nodes[b];
    return Math.hypot(B.x - A.x, B.y - A.y);
  };

  P.beamCost = function (a, b, mat) {
    return Math.round(this.beamLen(a, b) / 20 * MATERIALS[mat].cost * 10) / 10;
  };

  P.restCost = function (m) {
    return this.priceOf(this.nodes[m.a].x, this.nodes[m.a].y, this.nodes[m.b].x, this.nodes[m.b].y, m.mat);
  };

  P.addBeam = function (a, b, mat) {
    if (a === b || this.findBeam(a, b) >= 0) return -1;
    const len = this.beamLen(a, b);
    this.calcValid = false;
    const A = this.nodes[a], B = this.nodes[b];
    // beton tertanam: satu ujung di tanah, tegak lurus ke atas -> pangkalnya kaku (tidak berengsel), menahan gaya samping seperti kantilever
    // beton tertanam: ujung bawah (simpul tanah) terkubur, ujung atas bebas. Pangkal kaku (kantilever);
    // kekuatannya penuh bila kedalaman >= PLANT.depthOf(tinggi bebas), kalau kurang dalam ikut berkurang.
    let planted = false, pf = 0, ph = len;
    if (mat === 'concrete' && A.x === B.x) {
      const base = A.y > B.y ? A : B, tip = A.y > B.y ? B : A, s = this.surfaceAt(base.x);
      if (base.ground && base.fixed && !tip.fixed && s !== null && base.y > s) {
        ph = Math.max(20, tip.y < s ? s - tip.y : 20);
        pf = Math.min(1, (base.y - s) / PLANT.depthOf(ph));
        planted = pf >= 0.15;
      }
    }
    this.beams.push({ a: a, b: b, mat: mat, rest: len, broken: false, stress: 0, lambda: 0,
                      alpha: 1 / MATERIALS[mat].k, planted: planted, pf: pf, ph: ph, lat: 0 });
    return this.beams.length - 1;
  };

  P.cost = function () {
    let c = 0;
    for (const m of this.beams) c += this.restCost(m);
    for (const t of this.towers) c += this.towerCost(t.topY);
    return Math.round(c * 10) / 10;
  };

  // Beton yang ditanam ke dalam tanah (kedalaman = setengah tinggi tiang) 3x lebih mahal daripada beton di udara.
  // permukaan tanah di kolom x (null bila x di atas jurang)
  P.surfaceAt = function (x) {
    if (x < this.level.leftX) return this.leftY;
    if (x > this.level.rightX) return this.rightY;
    for (const px of (this.level.softPillars || [])) if (Math.abs(x - px) <= 40) return this.level.pillarY;
    return null;
  };
  // panjang bagian batang tegak yang berada di dalam tanah
  P.buriedLen = function (x1, y1, x2, y2) {
    const s = x1 === x2 ? this.surfaceAt(x1) : null;
    if (s === null) return 0;
    return Math.max(0, Math.max(y1, y2) - Math.max(Math.min(y1, y2), s));
  };
  // harga batang: bagian yang terkubur di tanah PLANT.mult kali lebih mahal
  P.priceOf = function (x1, y1, x2, y2, mat) {
    const len = Math.hypot(x2 - x1, y2 - y1), c = MATERIALS[mat].cost;
    return Math.round((len / 20 * c + this.buriedLen(x1, y1, x2, y2) / 20 * c * (PLANT.mult - 1)) * 10) / 10;
  };
  // Pondasi di air: harga naik tidak linear terhadap tinggi (dasar sungai sampai puncak).
  P.towerCost = function (topY) {
    const h = Math.max(40, this.level.waterY - topY);
    return Math.max(40, Math.round(TOWER.price * Math.pow(h / 200, 1.6) / 5) * 5);
  };

  P.addTower = function (x, topY) {
    const ids = [-TOWER.half, 0, TOWER.half].map(function (o) { return this.addNode(x + o, topY, true); }, this);
    this.towers.push({ x: x, topY: topY, nodes: ids });
    this.calcValid = false;
    return this.towers.length - 1;
  };

  P.towerInUse = function (t) {
    return this.beams.some(function (m) { return t.nodes.indexOf(m.a) >= 0 || t.nodes.indexOf(m.b) >= 0; });
  };

  // Hapus tiang hanya jika tidak ada batang yang menempel.
  P.removeTower = function (ti) {
    const t = this.towers[ti];
    if (!t || this.towerInUse(t)) return false;
    this.calcValid = false;
    t.nodes.slice().sort(function (a, b) { return b - a; }).forEach(function (i) { this._dropNode(i); }, this);
    this.towers.splice(ti, 1);
    return true;
  };

  // Buang simpul (harus tanpa batang) dan geser indeks yang lebih besar.
  P._dropNode = function (i) {
    this.nodes.splice(i, 1);
    this.beams.forEach(function (m) { if (m.a > i) m.a--; if (m.b > i) m.b--; });
    this.towers.forEach(function (t) { t.nodes = t.nodes.map(function (n) { return n > i ? n - 1 : n; }); });
  };

  // Perahu penghalang: area persegi dari y atas sampai dasar.
  P.pointInBoat = function (x, y) {
    const b = this.level.boat;
    return !!b && x >= b.x1 && x <= b.x2 && y >= b.y;
  };
  P.segHitsBoat = function (ax, ay, bx, by) {
    if (!this.level.boat) return false;
    const n = Math.max(2, Math.ceil(Math.hypot(bx - ax, by - ay) / 4));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      if (this.pointInBoat(ax + (bx - ax) * t, ay + (by - ay) * t)) return true;
    }
    return false;
  };

  // Hapus simpul bebas (bukan tumpuan) beserta batang yang menempel.
  P.removeNode = function (i) {
    if (this.nodes[i].fixed && !this.nodes[i].ground) return;
    this.calcValid = false;
    this.beams = this.beams.filter(function (m) { return m.a !== i && m.b !== i; });
    this._dropNode(i);
  };

  P.removeBeam = function (i) {
    const m = this.beams[i];
    this.calcValid = false;
    this.beams.splice(i, 1);
    // buang simpul bebas yang tidak punya batang lagi
    [m.a, m.b].sort(function (x, y) { return y - x; }).forEach(function (n) {
      if (n < this.nodes.length && (!this.nodes[n].fixed || this.nodes[n].ground) &&
          !this.beams.some(function (b) { return b.a === n || b.b === n; })) {
        this.removeNode(n);
      }
    }, this);
  };

  // Simpul bebas yang hanya dipegang batang Jalan (tanpa rangka): beban kendaraan
  // di situ tidak punya jalur turun ke tumpuan.
  P.floatingNodes = function () {
    const out = [];
    this.nodes.forEach(function (n, i) {
      if (n.fixed) return;
      const mine = this.beams.filter(function (m) { return m.a === i || m.b === i; });
      if (mine.length && mine.every(function (m) { return MATERIALS[m.mat].road; })) out.push(i);
    }, this);
    return out;
  };

  // Hitung tegangan statis (tanpa kendaraan) lalu kembalikan posisi simpul.
  P.calc = function () {
    const saved = this.nodes.map(function (n) { return { x: n.x, y: n.y }; });
    this.nodes.forEach(function (n) { n.px = n.x; n.py = n.y; });
    this.beams.forEach(function (m) { m.broken = false; m.stress = 0; m.force = 0; });
    this.vehicles = []; this.time = 0; this.state = 'calc';
    for (let i = 0; i < 180; i++) this.step(1 / 60);
    this.beams.forEach(function (m) {
      m.calc = { ratio: m.stress, force: m.force || 0, cap: m.cap || MATERIALS[m.mat].strength, comp: !!m.comp };
      m.stress = 0;
    });
    this.nodes.forEach(function (n, i) { n.x = n.px = saved[i].x; n.y = n.py = saved[i].y; });
    this.state = 'build'; this.time = 0;
    this.calcValid = true;
  };

  // spec: string = kendaraan Pengguna (kirim): arus terus-menerus dari kiri & kanan;
  //       array = daftar jenis (uji sendiri): masing-masing 1 dari kiri, berurutan.
  P.start = function (spec) {
    this.snapshot = {
      nodes: this.nodes.map(function (n) { return { x: n.x, y: n.y }; }),
      beams: this.beams.map(function (m) { return m.broken; }),
    };
    this.nodes.forEach(function (n) { n.px = n.x; n.py = n.y; });
    this.beams.forEach(function (m) { m.broken = false; m.stress = 0; });
    if (spec === undefined) spec = this.level.user;
    this.vehicles = [];
    if (Array.isArray(spec)) {
      this.streams = [{ queue: spec.slice(), dir: 1, last: null, first: null, once: true }];
    } else {
      this.streams = [{ type: spec, dir: 1, last: null, first: null }, { type: spec, dir: -1, last: null, first: null }];
    }
    this.time = 0;
    this.maxStress = 0;
    this.state = 'test';
    this.reason = '';
    this.firstBreak = null;
  };

  // Munculkan kendaraan baru bila pendahulunya sudah maju 2x panjangnya.
  P.spawn = function () {
    const lv = this.level;
    for (const s of this.streams) {
      if (s.once && !s.queue.length) continue;
      if (s.last && Math.abs(s.last.x - s.last.x0) < SPAWN_GAP) continue;
      const type = s.once ? s.queue.shift() : s.type, vt = VEHICLES[type];
      const x0 = s.dir > 0 ? lv.leftX - 40 : lv.rightX + 40; // jarak awal = jarak garis finis dari tebing seberang (40 px)
      const veh = { type: type, idx: this.vehicles.length, dir: s.dir, x: x0, x0: x0, y: s.dir > 0 ? this.leftY : this.rightY,
                    vy: 0, falling: false, stalled: 0, passed: false, weight: vt.weight, speed: vt.speed, len: vt.len };
      this.vehicles.push(veh);
      s.last = veh;
      if (!s.first) s.first = veh;
    }
  };

  P.reset = function () {
    if (this.snapshot) {
      this.snapshot.nodes.forEach(function (s, i) {
        const n = this.nodes[i];
        n.x = n.px = s.x; n.y = n.py = s.y;
      }, this);
      this.snapshot = null;
    }
    this.beams.forEach(function (m) { m.broken = false; m.stress = 0; });
    this.vehicles = [];
    this.state = 'build';
    this.reason = '';
    this.firstBreak = null;
  };

  // Ruas jalan di bawah posisi x (yang paling atas), atau null.
  P.roadAt = function (x) {
    let best = null;
    for (const m of this.beams) {
      if (m.broken || !MATERIALS[m.mat].road) continue;
      const A = this.nodes[m.a], B = this.nodes[m.b];
      const lo = Math.min(A.x, B.x), hi = Math.max(A.x, B.x);
      if (hi - lo < 1 || x < lo - 0.5 || x > hi + 0.5) continue;
      const L = A.x < B.x ? A : B, R = A.x < B.x ? B : A;
      const t = (x - L.x) / (R.x - L.x);
      const y = L.y + (R.y - L.y) * t;
      if (!best || y < best.y) {
        best = { beam: m, y: y, t: t, L: L, R: R, slope: (R.y - L.y) / (R.x - L.x) };
      }
    }
    return best;
  };

  P.step = function (dt) {
    if (this.state !== 'test' && this.state !== 'calc') return;
    const G = T.G, SUB = T.SUB, ITER = T.ITER, DAMP = T.DAMP, LOAD = T.LOAD;
    const lv = this.level, h = dt / SUB;

    // ---- kendaraan: gerak & beban pada simpul ----
    const load = new Float32Array(this.nodes.length);
    if (this.state === 'test') {
      this.spawn();
      for (const veh of this.vehicles) {
        if (veh.passed) continue;
        const dir = veh.dir;
        const nearX = dir > 0 ? lv.leftX : lv.rightX, farX = dir > 0 ? lv.rightX : lv.leftX;
        const nearY = dir > 0 ? this.leftY : this.rightY, farY = dir > 0 ? this.rightY : this.leftY;
        const onSpan = function (x) { return x > lv.leftX && x < lv.rightX; };
        if (!veh.falling) {
          const prevX = veh.x;
          // Turun +10, naik -10 (tidak peduli kemiringan); datar = kecepatan dasar.
          let adj = 0;
          if (veh.x >= lv.leftX && veh.x <= lv.rightX) {
            const r0 = this.roadAt(veh.x);
            if (r0 && Math.abs(r0.slope) > 0.001) adj = r0.slope * dir > 0 ? 10 : -10;
          }
          veh.x += dir * (veh.speed + adj) * dt;
          const beforeNear = dir > 0 ? veh.x < lv.leftX : veh.x > lv.rightX;
          const beyondFar = dir > 0 ? veh.x >= lv.rightX : veh.x <= lv.leftX;
          if (beforeNear) {
            veh.y = nearY;
          } else if (beyondFar) {
            const wasOn = dir > 0 ? prevX < lv.rightX : prevX > lv.leftX;
            if (wasOn && Math.abs(veh.y - farY) > 30) {
              this.state = 'fail'; this.reason = 'Jalan tidak tersambung ke tepi tebing seberang: kendaraan tidak bisa melompat.'; return;
            }
            veh.y = farY;
            if (Math.abs(veh.x - farX) >= 40) veh.passed = true;
          } else {
            const r = this.roadAt(veh.x);
            if (!r) {
              veh.falling = true; veh.vy = 0;
            } else if (Math.abs(r.slope) > 0.75) {
              veh.x = prevX; // terlalu curam: tertahan
              veh.stalled += dt;
              if (veh.stalled > 1.2) { this.state = 'fail'; this.reason = 'Tanjakan terlalu curam untuk kendaraan.'; return; }
            } else if (Math.abs(r.y - veh.y) > 30) {
              this.state = 'fail'; this.reason = 'Jalan tidak tersambung ke tepi tebing: kendaraan tidak bisa melompat naik atau turun.'; return;
            } else {
              veh.y = r.y;
              const li = this.nodes.indexOf(r.L), ri = this.nodes.indexOf(r.R);
              load[li] += veh.weight * (1 - r.t);
              load[ri] += veh.weight * r.t;
            }
          }
        } else {
          veh.vy += T.G * dt;
          veh.y += veh.vy * dt;
          if (veh.y > lv.waterY) { this.state = 'fail'; this.reason = 'Kendaraan jatuh ke sungai.'; return; }
        }
        void onSpan; void nearX;
      }
      // menang: uji sendiri = semua kendaraan di daftar sudah sampai; kirim = kendaraan pertama dari kiri dan kanan sudah sampai
      const done = this.streams.every(function (s) {
        return s.once ? (!s.queue.length && this.vehicles.every(function (v) { return v.passed; })) : (s.first && s.first.passed);
      }, this);
      if (done) { this.state = 'win'; return; }
    }

    // berat sendiri batang berat (beton)
    for (const m of this.beams) {
      const mt = MATERIALS[m.mat];
      if (m.broken || !mt.weight) continue;
      const w = mt.weight * m.rest / 20 / 2;
      load[m.a] += w; load[m.b] += w;
    }

    // ---- fisika simpul ----
    // gravitasi naik perlahan di awal uji agar tidak terjadi hentakan
    const ramp = Math.min(1, this.time / 1.0), gEff = G * (ramp * ramp * (3 - 2 * ramp));
    const wind = lv.wind && this.state === 'test' ? lv.wind * Math.sin(this.time * 1.7) : 0;
    for (let s = 0; s < SUB; s++) {
      this.time += h;
      for (let i = 0; i < this.nodes.length; i++) {
        const n = this.nodes[i];
        if (n.fixed) continue;
        const vx = (n.x - n.px) * DAMP, vy = (n.y - n.py) * DAMP;
        n.px = n.x; n.py = n.y;
        n.x += vx + wind * h * h;
        n.y += vy + (gEff + load[i] * LOAD) * h * h;
      }
      for (const m of this.beams) { m.lambda = 0; m.lat = 0; }
      for (let it = 0; it < ITER; it++) {
        for (const m of this.beams) {
          if (m.broken) continue;
          if (m.planted) {
            const lowA = this.nodes[m.a].y > this.nodes[m.b].y, base = lowA ? this.nodes[m.a] : this.nodes[m.b], tip = lowA ? this.nodes[m.b] : this.nodes[m.a];
            const aL = (1 / (PLANT.k * Math.pow(100 / m.ph, 3) * m.pf)) / (h * h);
            const dlL = (-(tip.x - base.x) - aL * m.lat) / (1 + aL);
            m.lat += dlL; tip.x += dlL;
          }
          const A = this.nodes[m.a], B = this.nodes[m.b];
          if (A.fixed && B.fixed) continue;
          const dx = B.x - A.x, dy = B.y - A.y;
          const d = Math.hypot(dx, dy) || 1e-6;
          const nx = dx / d, ny = dy / d;
          const wA = A.fixed ? 0 : 1, wB = B.fixed ? 0 : 1;
          const at = m.alpha / (h * h);
          let dl = (-(d - m.rest) - at * m.lambda) / (wA + wB + at);
          if (MATERIALS[m.mat].tensionOnly && m.lambda + dl > 0) dl = -m.lambda; // kawat tidak menahan tekan
          m.lambda += dl;
          A.x -= wA * dl * nx; A.y -= wA * dl * ny;
          B.x += wB * dl * nx; B.y += wB * dl * ny;
        }
      }
    }

    // ---- tegangan & patah ----
    const hh = h * h;
    for (const m of this.beams) {
      if (m.broken) { m.stress = 1; continue; }
      const mat = MATERIALS[m.mat];
      const force = Math.abs(m.lambda) / hh;
      const comp = m.lambda > 0;
      let cap = comp && mat.comp ? mat.comp : mat.strength;
      if (comp && mat.lc && m.rest > mat.lc) cap *= (mat.lc / m.rest) * (mat.lc / m.rest); // tekuk
      let s = force / cap;
      if (m.planted) s = Math.max(s, (Math.abs(m.lat) / hh) / (PLANT.f * 100 / m.ph * m.pf));
      m.stress = m.stress * 0.5 + s * 0.5; // haluskan getaran
      m.cap = cap; m.comp = comp;
      m.force = m.stress * cap;
      if (m.stress > this.maxStress) this.maxStress = m.stress;
      if (m.stress >= 1 && this.state === 'test') { m.broken = true; if (!this.firstBreak) this.firstBreak = m; }
    }
  };

  const api = { World: World, MATERIALS: MATERIALS, VEHICLES: VEHICLES, VEHICLE_ORDER: VEHICLE_ORDER, SPAWN_GAP: SPAWN_GAP, TOWER: TOWER, PLANT: PLANT, tune: T };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BridgePhysics = api;
})(typeof window !== 'undefined' ? window : globalThis);
