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

  const CITIES = [
    { id: 'desa',    name: 'Desa Asri',       x: 90,  y: 430 },
    { id: 'kecil',   name: 'Kota Kecil',      x: 260, y: 330 },
    { id: 'besar',   name: 'Kota Besar',      x: 450, y: 400 },
    { id: 'gunung',  name: 'Kaki Gunung',     x: 600, y: 250 },
    { id: 'pelabuhan', name: 'Pelabuhan',     x: 780, y: 330 },
    { id: 'pulau',   name: 'Pulau Seberang',  x: 910, y: 180 },
  ];

  const LEVELS = [
    {
      id: 1, from: 'desa', to: 'kecil', title: 'Sungai Desa',
      story: 'Warga desa harus berputar jauh untuk ke kota. Bangun jembatan sederhana di atas sungai kecil.',
      leftX: 340, rightX: 660, cliffY: 300, waterY: 560, budget: 260, maxLen: 140,
      vehicle: { weight: 0.8, speed: 70 },
      anchors: walls(340, 660, 300, 2),
    },
    {
      id: 2, from: 'kecil', to: 'besar', title: 'Sungai Kota',
      story: 'Sungai lebih lebar dan truk pengangkut barang mulai melintas. Pakai rangka segitiga!',
      leftX: 280, rightX: 720, cliffY: 300, waterY: 560, budget: 340, maxLen: 140,
      vehicle: { weight: 1.0, speed: 75 },
      anchors: walls(280, 720, 300, 2),
    },
    {
      id: 3, from: 'besar', to: 'gunung', title: 'Lembah Hijau',
      story: 'Lembah dalam dengan satu pilar batu di tengah yang bisa jadi tumpuan.',
      leftX: 240, rightX: 760, cliffY: 280, waterY: 580, budget: 480, maxLen: 150,
      vehicle: { weight: 1.2, speed: 75 },
      pillars: [500],
      anchors: walls(240, 760, 280, 3).concat(pillars([500], 420)),
    },
    {
      id: 4, from: 'gunung', to: 'pelabuhan', title: 'Jurang Berangin',
      story: 'Bentang panjang di kaki gunung. Angin kencang menggoyang jembatan, perkuat struktur.',
      leftX: 200, rightX: 800, cliffY: 280, waterY: 580, budget: 620, maxLen: 150,
      vehicle: { weight: 1.4, speed: 80 }, wind: 1800,
      pillars: [500],
      anchors: walls(200, 800, 280, 3).concat(pillars([500], 420)),
    },
    {
      id: 5, from: 'pelabuhan', to: 'pulau', title: 'Selat Samudra',
      story: 'Penghubung terakhir! Selat lebar, truk kontainer berat, dan badai. Sambungkan seluruh negeri.',
      leftX: 150, rightX: 850, cliffY: 280, waterY: 590, budget: 820, maxLen: 160,
      vehicle: { weight: 1.6, speed: 80 }, wind: 2000,
      pillars: [400, 600],
      anchors: walls(150, 850, 280, 3).concat(pillars([400, 600], 420)),
    },
  ];

  const api = { CITIES: CITIES, LEVELS: LEVELS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BridgeLevels = api;
})(typeof window !== 'undefined' ? window : globalThis);
