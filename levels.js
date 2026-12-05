/* Data kota (peta) dan level (kontrak jembatan). */
(function (root) {
  'use strict';

  // Titik tumpu di dinding jurang, di bawah tepi tebing kiri dan kanan.
  // count (opsional) = jumlah titik tumpu di dinding tiap tebing; tanpa count: sebanyak muat di atas air.
  function walls(leftX, rightX, leftY, rightY, waterY, count) {
    const a = [];
    if (count !== undefined) {
      for (let i = 1; i <= count; i++) a.push({ x: leftX, y: leftY + i * 80 }, { x: rightX, y: rightY + i * 80 });
      return a;
    }
    for (let i = 1; leftY + i * 80 <= waterY - 40; i++) a.push({ x: leftX, y: leftY + i * 80 });
    for (let i = 1; rightY + i * 80 <= waterY - 40; i++) a.push({ x: rightX, y: rightY + i * 80 });
    return a;
  }

  // Tanah/pilar batu di dasar jurang: tiga titik tumpu di puncaknya.
  function pillars(xs, topY) {
    const a = [];
    xs.forEach(function (x) {
      a.push({ x: x - 40, y: topY }, { x: x, y: topY }, { x: x + 40, y: topY });
    });
    return a;
  }

  // Posisi kota di peta (kanvas 1000 x 600).
  const CITIES = [
    { id: 'yogya',       name: 'Metro Yogyakarta',  x: 70,  y: 505 },
    { id: 'piyungan',    name: 'Distrik Piyungan',  x: 215, y: 545 },
    { id: 'pathuk',      name: 'Bukit Pathuk',      x: 390, y: 550 },
    { id: 'depok',       name: 'Distrik Depok',     x: 190, y: 435 },
    { id: 'desa',        name: 'Desa Purwomartani', x: 345, y: 400 },
    { id: 'cangkringan', name: 'Distrik Cangkringan', x: 330, y: 285 },
    { id: 'kalasan',     name: 'Distrik Kalasan',   x: 490, y: 350 },
    { id: 'solo',        name: 'Kota Solo',         x: 620, y: 300 },
    { id: 'madiun',      name: 'Kota Madiun',       x: 740, y: 355 },
    { id: 'surabaya',    name: 'Metro Surabaya',    x: 850, y: 275 },
    { id: 'sidoarjo',    name: 'Kota Sidoarjo',     x: 925, y: 380 },
    { id: 'madura',      name: 'Pulau Madura',      x: 930, y: 155 },
    { id: 'sleman',      name: 'Kota Sleman',       x: 95,  y: 355 },
    { id: 'merapi',      name: 'Gunung Merapi',     x: 190, y: 265 },
    { id: 'boyolali',     name: 'Kota Boyolali',     x: 320, y: 190 },
    { id: 'temanggung',  name: 'Kota Temanggung',   x: 80,  y: 175 },
    { id: 'ungaran',     name: 'Kota Ungaran',      x: 205, y: 105 },
    { id: 'semarang',    name: 'Metro Semarang',    x: 345, y: 95 },
  ];

  // Modal awal perusahaan (juta rupiah).
  const START_CASH = 100;

  // traffic: jenis kendaraan (motor/car/truck), count = jumlah, gap = jarak antar kendaraan (px).
  // leftY/rightY = tinggi tebing kiri/kanan. towers = pemain boleh memancang pondasi (tiang) di sungai, tinggi bebas.
  // boat = perahu penghalang di tengah (tidak boleh ada simpul/batang di area itu).
  const LEVELS = [
    {
      id: 1, from: 'desa', to: 'kalasan', title: 'Selokan',
      story: 'Selokan kecil menuju Kalasan. Satu ruas jalan saja sudah cukup untuk motor.',
      leftX: 450, rightX: 550, leftY: 300, rightY: 300, waterY: 400, wallCount: 0, maxLen: 140,
      traffic: { type: 'motor', count: 1, gap: 60 },
    },
    {
      id: 2, from: 'desa', to: 'cangkringan', title: 'Parit Cangkringan',
      story: 'Parit kecil menuju Cangkringan. Pengguna: motor.',
      leftX: 420, rightX: 580, leftY: 300, rightY: 300, waterY: 460, wallCount: 1, maxLen: 140,
      traffic: { type: 'motor', count: 1, gap: 60 },
    },
    {
      id: 3, from: 'desa', to: 'piyungan', title: 'Sungai Piyungan',
      story: 'Sungai kecil menuju Piyungan, tebing kanan sedikit lebih tinggi. Pengguna: motor.',
      leftX: 380, rightX: 620, leftY: 300, rightY: 280, waterY: 560, maxLen: 140,
      traffic: { type: 'motor', count: 1, gap: 60 },
    },
    {
      id: 4, from: 'piyungan', to: 'pathuk', title: 'Tanjakan Pathuk',
      story: 'Jalan menanjak menuju Bukit Pathuk. Pengguna: motor.',
      leftX: 340, rightX: 660, leftY: 300, rightY: 260, waterY: 560, maxLen: 140,
      traffic: { type: 'motor', count: 1, gap: 60 },
    },
    {
      id: 5, from: 'desa', to: 'depok', title: 'Sungai Kecil I',
      story: 'Sungai kecil antara desa dan Depok. Pengguna: mobil.',
      leftX: 380, rightX: 620, leftY: 300, rightY: 300, waterY: 460, wallCount: 1, maxLen: 140,
      traffic: { type: 'car', count: 1, gap: 80 },
    },
    {
      id: 6, from: 'cangkringan', to: 'merapi', title: 'Lereng Cangkringan',
      story: 'Jurang di lereng Merapi dengan tanjakan. Pengguna: motor.',
      leftX: 280, rightX: 720, leftY: 300, rightY: 240, waterY: 560, maxLen: 140,
      traffic: { type: 'motor', count: 1, gap: 60 },
    },
    {
      id: 7, from: 'depok', to: 'yogya', title: 'Sungai Kecil II',
      story: 'Sungai kecil menuju pusat kota Yogyakarta. Pengguna: mobil.',
      leftX: 340, rightX: 660, leftY: 300, rightY: 300, waterY: 560, maxLen: 140,
      traffic: { type: 'car', count: 1, gap: 80 },
    },
    {
      id: 8, from: 'yogya', to: 'piyungan', title: 'Jurang Kecil',
      story: 'Jurang kecil menuju Piyungan. Tebing kanan lebih tinggi, jalannya menanjak. Pengguna: mobil.',
      leftX: 340, rightX: 660, leftY: 300, rightY: 240, waterY: 560, maxLen: 140,
      traffic: { type: 'car', count: 1, gap: 80 },
    },
    {
      id: 9, from: 'depok', to: 'sleman', title: 'Sungai Kecil III',
      story: 'Sungai kecil menuju Sleman. Pengguna: truk.',
      leftX: 340, rightX: 660, leftY: 300, rightY: 300, waterY: 400, wallCount: 0, maxLen: 140,
      traffic: { type: 'truck', count: 1, gap: 100 },
    },
    {
      id: 10, from: 'sleman', to: 'merapi', title: 'Jurang Tanjakan',
      story: 'Jurang kecil di lereng Merapi dengan tanjakan lebih curam. Pengguna: truk.',
      leftX: 340, rightX: 660, leftY: 330, rightY: 240, waterY: 560, maxLen: 140,
      traffic: { type: 'truck', count: 1, gap: 100 },
    },
    {
      id: 11, from: 'kalasan', to: 'solo', title: 'Sungai Sedang I',
      story: 'Sungai sedang menuju Solo. Pengguna: mobil.',
      leftX: 280, rightX: 720, leftY: 300, rightY: 300, waterY: 560, maxLen: 140,
      traffic: { type: 'car', count: 1, gap: 80 },
    },
    {
      id: 12, from: 'merapi', to: 'temanggung', title: 'Jurang Lebar',
      story: 'Jurang lebar dengan lembah di tengah yang bisa jadi tumpuan. Pengguna: mobil.',
      leftX: 200, rightX: 800, leftY: 280, rightY: 280, waterY: 580, maxLen: 150,
      traffic: { type: 'car', count: 1, gap: 80 },
      pillars: [500],
    },
    {
      id: 13, from: 'merapi', to: 'boyolali', title: 'Jurang Tanpa Tanah',
      story: 'Jurang lebar seperti di Temanggung, tapi tanpa tanah di tengah. Pakai batang panjang, atau pancangkan pondasi di dasar jurang sebagai tumpuan. Pengguna: mobil.',
      leftX: 200, rightX: 800, leftY: 280, rightY: 280, waterY: 580, maxLen: 160,
      traffic: { type: 'car', count: 1, gap: 80 },
      towers: true,
    },
    {
      id: 14, from: 'temanggung', to: 'ungaran', title: 'Turunan Tajam',
      story: 'Jurang kecil dengan turunan yang sangat tajam. Pengguna: truk.',
      leftX: 340, rightX: 660, leftY: 220, rightY: 370, waterY: 560, maxLen: 140,
      traffic: { type: 'truck', count: 1, gap: 100 },
    },
    {
      id: 15, from: 'ungaran', to: 'semarang', title: 'Sungai Padat',
      story: 'Sungai sedang, tapi rombongan motor melintas bersamaan.',
      leftX: 280, rightX: 720, leftY: 300, rightY: 300, waterY: 560, maxLen: 140,
      traffic: { type: 'motor', count: 3, gap: 70 },
    },
    {
      id: 16, from: 'boyolali', to: 'semarang', title: 'Turunan Boyolali',
      story: 'Turunan yang tajam dan lebih lebar. Pondasi di tengah bisa membantu. Pengguna: truk.',
      leftX: 280, rightX: 720, leftY: 220, rightY: 370, waterY: 560, maxLen: 140,
      traffic: { type: 'truck', count: 1, gap: 100 },
      towers: true,
    },
    {
      id: 17, from: 'solo', to: 'madiun', title: 'Sungai Sedang II',
      story: 'Sungai sedang menuju Madiun. Pengguna: truk.',
      leftX: 280, rightX: 720, leftY: 300, rightY: 300, waterY: 560, maxLen: 140,
      traffic: { type: 'truck', count: 1, gap: 100 },
    },
    {
      id: 18, from: 'madiun', to: 'surabaya', title: 'Sungai Lebar',
      story: 'Sungai lebar dengan tanah di tengahnya. Rombongan truk melintas.',
      leftX: 240, rightX: 760, leftY: 280, rightY: 280, waterY: 580, maxLen: 150,
      traffic: { type: 'truck', count: 3, gap: 120 },
      pillars: [500],
    },
    {
      id: 19, from: 'semarang', to: 'surabaya', title: 'Sungai Sangat Lebar',
      story: 'Sungai sangat lebar dengan tiga gundukan tanah di tengahnya. Rombongan truk melintas.',
      leftX: 100, rightX: 900, leftY: 280, rightY: 280, waterY: 580, maxLen: 160,
      traffic: { type: 'truck', count: 3, gap: 120 },
      pillars: [300, 500, 700],
    },
    {
      id: 20, from: 'surabaya', to: 'sidoarjo', title: 'Sungai Tanpa Tumpuan',
      story: 'Sungai sangat lebar tanpa tanah di tengah. Pancangkan pondasi di dasar sungai sebagai tumpuan, tinggi puncaknya bebas. Rombongan truk melintas.',
      leftX: 100, rightX: 900, leftY: 400, rightY: 400, waterY: 580, maxLen: 160,
      traffic: { type: 'truck', count: 3, gap: 120 },
      towers: true,
    },
    {
      id: 21, from: 'surabaya', to: 'madura', title: 'Selat Madura',
      story: 'Selat lebar dengan perahu bertiang tinggi di tengahnya. Jalan harus naik melewati perahu: pancangkan pondasi di kedua sisinya. Rombongan truk melintas.',
      leftX: 80, rightX: 920, leftY: 400, rightY: 400, waterY: 590, maxLen: 160,
      traffic: { type: 'truck', count: 3, gap: 120 },
      towers: true,
      boat: { x1: 440, x2: 560, y: 345 },
    },
  ];

  // Hadiah: 75 untuk level 1, kenaikan tiap level +10, +15, +20, ... (bertambah 5).
  LEVELS.forEach(function (l, i) { l.reward = 75 + 10 * i + 5 * i * (i - 1) / 2; });

  // Lengkapi data turunan: tumpuan dinding dan tanah/pilar.
  LEVELS.forEach(function (l) {
    l.cliffY = l.leftY;
    l.pillarY = 420;
    l.anchors = walls(l.leftX, l.rightX, l.leftY, l.rightY, l.waterY, l.wallCount)
      .concat(pillars(l.pillars || [], l.pillarY));
  });

  const api = { CITIES: CITIES, LEVELS: LEVELS, START_CASH: START_CASH };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BridgeLevels = api;
})(typeof window !== 'undefined' ? window : globalThis);
