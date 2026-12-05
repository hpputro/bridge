# Nusa Bridge Co.

Game membangun jembatan: kamu memimpin perusahaan konstruksi yang menghubungkan
desa, kota, gunung, sampai pulau seberang, satu jembatan demi satu jembatan.

## Cara main
Buka `index.html` di browser. Tidak perlu install apa pun.

1. Perusahaan mulai dengan modal **Rp 100 jt**. Klik proyek jembatan mana saja di peta (urutan bebas). Ada 21 proyek yang menghubungkan 18 kota di Jawa.
2. Seret dari titik tumpu (kotak) atau simpul mana pun untuk menarik batang.
   - **Jalan**: dilintasi kendaraan.
   - **Kayu**: murah, lemah.
   - **Baja**: mahal, kuat.
   - **Beton**: murah, sangat kuat ditekan tapi lemah ditarik, dan berat (menambah beban jembatan). Cocok untuk batang tekan dan penyangga tanah.
   - **Beton hanya tegak atau datar** (0°/90°), engselnya hanya di kedua ujung. **Tiang tanam**: dengan Beton aktif, titik kuning di permukaan tanah (maks 240 px dari tebing, 4 per sisi) bisa dipakai menanam tiang tegak ke atas. Pangkalnya kaku (kantilever): makin tinggi makin lentur dan lemah menahan gaya samping. Bagian yang tertanam (kedalaman naik dengan tinggi: 100 px tinggi → 50 px dalam, 200 px → 140 px) 3x lebih mahal daripada beton di udara. Kawat bisa ditambatkan ke tiang tanam untuk jembatan gantung/kabel.
   - **Kawat**: hanya menahan tarik (mengendur saat ditekan), kuat dan murah. Cocok untuk penggantung.
   - Batang yang **ditekan** dan panjang akan menekuk: makin panjang makin lemah (kayu paling mudah, baja paling tahan). Pendekkan batang tekan atau perkuat.
   - **Pondasi** (mulai proyek Merapi - Boyolali): tiang pancang di dasar sungai, klik satu titik untuk menentukan posisi dan tinggi puncaknya (harga naik tidak linear: makin tinggi makin mahal, mis. tinggi 200 px = 100, 260 px = 150, 360 px = 255).
3. Tekan **Uji** dan pilih kendaraan uji (modal awal: 1 motor; mobil, truk, dan "banyak" bisa dibeli). Uji hanya percobaan. Jika lolos, tekan **Kirimkan**: jembatan diuji diam-diam dengan pengguna sebenarnya. Berhasil = dapat hadiah; gagal = biaya terpotong dan proyek mulai dari nol lagi.
4. Setelah berhasil, biaya jembatan dipotong dari kas dan **hadiah** proyek ditambahkan. Proyek berat butuh kas besar, jadi kumpulkan modal dulu dari proyek yang lebih mudah. Hemat biaya berarti laba lebih besar.

## Struktur
- `physics.js`: mesin fisika (simpul + batang, XPBD), tanpa dependensi.
- `levels.js`: data kota dan level.
- `game.js`: tampilan, input, alur permainan.
- `index.html`: halaman utama.

Progres tersimpan di `localStorage` browser.
