# Nusa Bridge Co.

Game membangun jembatan: kamu memimpin perusahaan konstruksi yang menghubungkan
desa, kota, gunung, sampai pulau seberang, satu jembatan demi satu jembatan.

## Cara main
Buka `index.html` di browser. Tidak perlu install apa pun.

1. Perusahaan mulai dengan modal **Rp 150 jt**. Klik proyek jembatan mana saja di peta (urutan bebas). Ada 21 proyek yang menghubungkan 18 kota di Jawa.
2. Seret dari titik tumpu (kotak) atau simpul mana pun untuk menarik batang.
   - **Jalan**: dilintasi kendaraan.
   - **Kayu**: murah, lemah.
   - **Baja**: mahal, kuat.
   - **Beton**: murah, sangat kuat ditekan tapi lemah ditarik, dan berat (menambah beban jembatan). Cocok untuk batang tekan dan penyangga tanah.
   - **Beton hanya tegak atau datar** (0°/90°), engselnya hanya di kedua ujung, dan beton searah yang bertemu di satu simpul menyatu jadi satu balok. **Tanam beton**: dengan Beton aktif, seret dari titik kuning di permukaan tanah (maks 240 px dari tebing, 4 per sisi) lurus ke BAWAH; kedalaman Anda tentukan sendiri, harga bagian tertanam 3x. Lalu seret dari titik itu ke ATAS untuk tiangnya. Pangkal tiang kaku (kantilever); agar penuh, kedalaman harus ≥ 0,3×tinggi + 0,002×tinggi² (tinggi 100 px → 50 px, 200 px → 140 px). Kurang dalam = tiang lemah/tidak kaku. Kawat bisa ditambatkan ke puncak tiang untuk jembatan kabel.
   - **Kawat** (tanpa batas panjang): hanya menahan tarik (mengendur saat ditekan), kuat dan murah. Cocok untuk penggantung.
   - Batang yang **ditekan** dan panjang akan menekuk: makin panjang makin lemah (kayu paling mudah, baja paling tahan). Pendekkan batang tekan atau perkuat.
   - **Pondasi** (tersedia sejak proyek 1, selama ada ruang di air): tiang pancang di dasar sungai, klik satu titik untuk menentukan posisi dan tinggi puncaknya (harga naik tidak linear: makin tinggi makin mahal, mis. tinggi 200 px = 100, 260 px = 150, 360 px = 255).
   - **Gundukan tanah di tengah** ada dua jenis: berjangkar (titik tumpu tetap) dan tanpa jangkar (hanya bisa ditanami Beton; titik kuning di puncaknya). Proyek 11, 15, 17 memakai gundukan tanpa jangkar.
3. Tekan **Uji**, centang kendaraan uji (modal awal: sepeda; lainnya dibeli: sepeda gratis, motor 10, mobil 30, van 50, bis 80, truk 100, tangki 150, ekskavator 200). Masing-masing keluar 1 dari kiri sesuai urutan centang; selesai saat kendaraan terakhir sampai tebing seberang. Jika lolos, tekan **Kirimkan**: kendaraan Pengguna proyek (1 jenis) keluar terus-menerus dari kiri dan kanan (jarak antar pusat 2× panjang tangki = 20 m, sama untuk semua jenis, saling menembus) sampai kendaraan pertama tiba di tebing tujuan. Berhasil = hadiah; gagal = biaya terpotong dan proyek mulai dari nol lagi.
   Kendaraan (panjang, bobot, kecepatan): sepeda 1,8 m/0,1/60; motor 2/0,3/95; mobil 4/0,7/80; van 5/1,2/75; bis 8/2,4/65; truk 7/2/60; tangki 10/3/55; ekskavator 8/4/35.
4. Setelah berhasil, biaya jembatan dipotong dari kas dan **hadiah** proyek ditambahkan. Proyek berat butuh kas besar, jadi kumpulkan modal dulu dari proyek yang lebih mudah. Hemat biaya berarti laba lebih besar.

## Struktur
- `physics.js`: mesin fisika (simpul + batang, XPBD), tanpa dependensi.
- `levels.js`: data kota dan level.
- `game.js`: tampilan, input, alur permainan.
- `index.html`: halaman utama.

Progres tersimpan di `localStorage` browser.
