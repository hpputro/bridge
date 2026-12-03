/* Data kota (peta) dan level (kontrak jembatan). */
(function (root) {
  'use strict';

  // Titik tumpu di dinding jurang, di bawah tepi tebing kiri dan kanan.
  function walls(leftX, rightX, leftY, rightY, waterY) {
    const a = [];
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
    { id: 'gunungkidul', name: 'Gunung Kidul',      x: 215, y: 560 },
    { id: 'depok',       name: 'Distrik Depok',     x: 190, y: 435 },
    { id: 'desa',        name: 'Desa Purwomartani', x: 345, y: 400 },
    { id: 'kalasan',     name: 'Distrik Kalasan',   x: 490, y: 350 },
    { id: 'solo',        name: 'Kota Solo',         x: 620, y: 300 },
    { id: 'madiun',      name: 'Kota Madiun',       x: 740, y: 355 },
    { id: 'surabaya',    name: 'Metro Surabaya',    x: 850, y: 275 },
    { id: 'sidoarjo',    name: 'Kota Sidoarjo',     x: 925, y: 380 },
    { id: 'madura',      name: 'Pulau Madura',      x: 930, y: 155 },
    { id: 'sleman',      name: 'Kota Sleman',       x: 95,  y: 355 },
    { id: 'merapi',      name: 'Gunung Merapi',     x: 170, y: 260 },
    { id: 'temanggung',  name: 'Kota Temanggung',   x: 300, y: 185 },
    { id: 'ungaran',     name: 'Kota Ungaran',      x: 440, y: 130 },
    { id: 'semarang',    name: 'Metro Semarang',    x: 595, y: 95 },
  ];

  // Modal awal perusahaan (juta rupiah).
  const START_CASH = 100;

  // traffic: jenis kendaraan (motor/car/truck), count = jumlah, gap = jarak antar kendaraan (px).
  // leftY/rightY = tinggi tebing kiri/kanan. towers = pemain boleh membangun tiang/menara.
  // boat = perahu penghalang di tengah (tidak boleh ada simpul/batang di area itu).
  const LEVELS = [
    {
      id: 1, from: 'desa', to: 'kalasan', title: 'Selokan', reward: 100,
      story: 'Selokan kecil menuju Kalasan. Satu ruas jalan saja sudah cukup untuk motor.',
      leftX: 400, rightX: 500, leftY: 300, rightY: 300, waterY: 560, maxLen: 140,
      traffic: { type: 'motor', count: 1, gap: 60 },
    },
    {
      id: 2, from: 'desa', to: 'depok', title: 'Sungai Kecil I', reward: 115,
      story: 'Sungai kecil antara desa dan Depok. Yang lewat: motor.',
      leftX: 340, rightX: 660, leftY: 300, rightY: 300, waterY: 560, maxLen: 140,
      traffic: { type: 'motor', count: 1, gap: 60 },
    },
    {
      id: 3, from: 'depok', to: 'yogya', title: 'Sungai Kecil II', reward: 130,
      story: 'Sungai kecil menuju pusat kota Yogyakarta. Yang lewat: mobil.',
      leftX: 340, rightX: 660, leftY: 300, rightY: 300, waterY: 560, maxLen: 140,
      traffic: { type: 'car', count: 1, gap: 80 },
    },
    {
      id: 4, from: 'depok', to: 'sleman', title: 'Sungai Kecil III', reward: 145,
      story: 'Sungai kecil menuju Sleman. Yang lewat: truk.',
      leftX: 340, rightX: 660, leftY: 300, rightY: 300, waterY: 560, maxLen: 140,
      traffic: { type: 'truck', count: 1, gap: 100 },
    },
    {
      id: 5, from: 'yogya', to: 'gunungkidul', title: 'Jurang Kecil', reward: 160,
      story: 'Jurang kecil menuju Gunung Kidul. Tebing kanan lebih tinggi, jalannya menanjak. Yang lewat: mobil.',
      leftX: 340, rightX: 660, leftY: 300, rightY: 240, waterY: 560, maxLen: 140,
      traffic: { type: 'car', count: 1, gap: 80 },
    },
    {
      id: 6, from: 'sleman', to: 'merapi', title: 'Jurang Tanjakan', reward: 175,
      story: 'Jurang kecil di lereng Merapi dengan tanjakan lebih curam. Yang lewat: truk.',
      leftX: 340, rightX: 660, leftY: 330, rightY: 240, waterY: 560, maxLen: 140,
      traffic: { type: 'truck', count: 1, gap: 100 },
    },
    {
      id: 7, from: 'kalasan', to: 'solo', title: 'Sungai Sedang I', reward: 190,
      story: 'Sungai sedang menuju Solo. Yang lewat: mobil.',
      leftX: 280, rightX: 720, leftY: 300, rightY: 300, waterY: 560, maxLen: 140,
      traffic: { type: 'car', count: 1, gap: 80 },
    },
    {
      id: 8, from: 'merapi', to: 'temanggung', title: 'Jurang Lebar', reward: 205,
      story: 'Jurang lebar dengan lembah di tengah yang bisa jadi tumpuan. Yang lewat: mobil.',
      leftX: 200, rightX: 800, leftY: 280, rightY: 280, waterY: 580, maxLen: 150,
      traffic: { type: 'car', count: 1, gap: 80 },
      pillars: [500],
    },
    {
      id: 9, from: 'temanggung', to: 'ungaran', title: 'Turunan Tajam', reward: 220,
      story: 'Jurang kecil dengan turunan yang sangat tajam. Yang lewat: motor.',
      leftX: 340, rightX: 660, leftY: 220, rightY: 370, waterY: 560, maxLen: 140,
      traffic: { type: 'motor', count: 1, gap: 60 },
    },
    {
      id: 10, from: 'ungaran', to: 'semarang', title: 'Sungai Padat', reward: 235,
      story: 'Sungai kecil, tapi iring-iringan mobil melintas bersamaan.',
      leftX: 340, rightX: 660, leftY: 300, rightY: 300, waterY: 560, maxLen: 140,
      traffic: { type: 'car', count: 3, gap: 90 },
    },
    {
      id: 11, from: 'solo', to: 'madiun', title: 'Sungai Sedang II', reward: 250,
      story: 'Sungai sedang menuju Madiun dengan banyak mobil sekaligus.',
      leftX: 280, rightX: 720, leftY: 300, rightY: 300, waterY: 560, maxLen: 140,
      traffic: { type: 'car', count: 3, gap: 90 },
    },
    {
      id: 12, from: 'madiun', to: 'surabaya', title: 'Sungai Lebar', reward: 265,
      story: 'Sungai lebar dengan tanah di tengahnya. Banyak mobil melintas.',
      leftX: 240, rightX: 760, leftY: 280, rightY: 280, waterY: 580, maxLen: 150,
      traffic: { type: 'car', count: 3, gap: 90 },
      pillars: [500],
    },
    {
      id: 13, from: 'semarang', to: 'surabaya', title: 'Sungai Sangat Lebar', reward: 280,
      story: 'Sungai sangat lebar dengan tiga gundukan tanah di tengahnya. Rombongan truk melintas.',
      leftX: 100, rightX: 900, leftY: 280, rightY: 280, waterY: 580, maxLen: 160,
      traffic: { type: 'truck', count: 3, gap: 120 },
      pillars: [300, 500, 700],
    },
    {
      id: 14, from: 'surabaya', to: 'sidoarjo', title: 'Sungai Tanpa Tumpuan', reward: 295,
      story: 'Sungai sangat lebar tanpa tanah di tengah. Bangun menara sebagai tumpuan: jalan bisa naik ke puncak menara. Yang lewat: truk.',
      leftX: 100, rightX: 900, leftY: 400, rightY: 400, waterY: 580, maxLen: 160,
      traffic: { type: 'truck', count: 1, gap: 100 },
      towers: true, towerY: 300,
    },
    {
      id: 15, from: 'surabaya', to: 'madura', title: 'Selat Madura', reward: 310,
      story: 'Selat lebar dengan perahu bertiang tinggi di tengahnya. Jalan harus naik melewati perahu: bangun menara di kedua sisinya. Banyak mobil melintas.',
      leftX: 80, rightX: 920, leftY: 400, rightY: 400, waterY: 590, maxLen: 160,
      traffic: { type: 'car', count: 3, gap: 90 },
      towers: true, towerY: 300,
      boat: { x1: 440, x2: 560, y: 345 },
    },
  ];

  // Lengkapi data turunan: tumpuan dinding dan tanah/pilar.
  LEVELS.forEach(function (l) {
    l.cliffY = l.leftY;
    l.pillarY = 420;
    l.anchors = walls(l.leftX, l.rightX, l.leftY, l.rightY, l.waterY)
      .concat(pillars(l.pillars || [], l.pillarY));
  });

  const api = { CITIES: CITIES, LEVELS: LEVELS, START_CASH: START_CASH };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BridgeLevels = api;
})(typeof window !== 'undefined' ? window : globalThis);
