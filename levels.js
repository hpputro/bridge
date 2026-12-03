/* Data kota (peta) dan level (kontrak jembatan). */
(function (root) {
  'use strict';

  // Tebing tumpuan di dinding jurang: titik tumpu tambahan di bawah tepi tebing.
  function walls(leftX, rightX, cliffY, rows) {
    const a = [];
    for (let i = 1; i <= rows; i++) {
      a.push({ x: leftX, y: cliffY + i * 80 });
      a.push({ x: rightX, y: cliffY + i * 80 });
    }
    return a;
  }

  // Pilar batu di dasar jurang: tiga titik tumpu di puncaknya.
  function pillars(xs, topY) {
    const a = [];
    xs.forEach(function (x) {
      a.push({ x: x - 40, y: topY }, { x: x, y: topY }, { x: x + 40, y: topY });
    });
    return a;
  }

  // Urutan di peta (kiri ke kanan): Gunung Merapi - Kota Sleman - Desa Purwomartani - Kota Yogyakarta - Pelabuhan Cilacap - Nusa Kambangan
  const CITIES = [
    { id: 'gunung',    name: 'Gunung Merapi',    x: 90,  y: 270 },
    { id: 'kecil',     name: 'Kota Sleman',     x: 265, y: 365 },
    { id: 'desa',      name: 'Desa Purwomartani',      x: 450, y: 445 },
    { id: 'besar',     name: 'Kota Yogyakarta',     x: 635, y: 360 },
    { id: 'pelabuhan', name: 'Pelabuhan Cilacap', x: 790, y: 265 },
    { id: 'pulau',     name: 'Nusa Kambangan', x: 915, y: 165 },
  ];

  // Modal awal perusahaan (juta rupiah).
  const START_CASH = 100;

  // id = tingkat kesulitan. reward = hadiah saat selesai.
  const LEVELS = [
    {
      id: 1, from: 'kecil', to: 'desa', title: 'Sungai Desa', reward: 170,
      story: 'Warga desa harus berputar jauh untuk ke kota. Bangun jembatan sederhana di atas sungai kecil.',
      leftX: 340, rightX: 660, cliffY: 300, waterY: 560, maxLen: 140,
      vehicle: { weight: 0.8, speed: 70 },
      anchors: walls(340, 660, 300, 2),
    },
    {
      id: 2, from: 'desa', to: 'besar', title: 'Sungai Kota', reward: 300,
      story: 'Sungai lebih lebar dan truk pengangkut barang mulai melintas. Pakai rangka segitiga!',
      leftX: 280, rightX: 720, cliffY: 300, waterY: 560, maxLen: 140,
      vehicle: { weight: 1.0, speed: 75 },
      anchors: walls(280, 720, 300, 2),
    },
    {
      id: 3, from: 'besar', to: 'pelabuhan', title: 'Lembah Hijau', reward: 450,
      story: 'Lembah dalam dengan satu pilar batu di tengah yang bisa jadi tumpuan.',
      leftX: 240, rightX: 760, cliffY: 280, waterY: 580, maxLen: 150,
      vehicle: { weight: 1.2, speed: 75 },
      pillars: [500],
      anchors: walls(240, 760, 280, 3).concat(pillars([500], 420)),
    },
    {
      id: 4, from: 'gunung', to: 'kecil', title: 'Jurang Berangin', reward: 800,
      story: 'Jurang lebar di kaki gunung dengan angin kencang.',
      leftX: 200, rightX: 800, cliffY: 280, waterY: 580, maxLen: 150,
      vehicle: { weight: 1.4, speed: 80 }, wind: 1800,
      pillars: [500],
      anchors: walls(200, 800, 280, 3).concat(pillars([500], 420)),
    },
    {
      id: 5, from: 'pelabuhan', to: 'pulau', title: 'Selat Samudra', reward: 1100,
      story: 'Selat lebar, truk kontainer berat, dan badai.',
      leftX: 150, rightX: 850, cliffY: 280, waterY: 590, maxLen: 160,
      vehicle: { weight: 2.2, speed: 80 }, wind: 2600,
      pillars: [500],
      anchors: walls(150, 850, 280, 3).concat(pillars([500], 420)),
    },
  ];

  const api = { CITIES: CITIES, LEVELS: LEVELS, START_CASH: START_CASH };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BridgeLevels = api;
})(typeof window !== 'undefined' ? window : globalThis);
