# Nusa Bridge Co.

Game membangun jembatan: kamu memimpin perusahaan konstruksi yang menghubungkan
desa, kota, gunung, sampai pulau seberang, satu jembatan demi satu jembatan.

## Cara main
Buka `index.html` di browser. Tidak perlu install apa pun.

1. Perusahaan mulai dengan modal **Rp 100 jt**. Klik proyek jembatan mana saja di peta (urutan bebas). Ada 15 proyek yang menghubungkan 15 kota di Jawa.
2. Seret dari titik tumpu (kotak) atau simpul mana pun untuk menarik batang.
   - **Jalan**: dilintasi kendaraan.
   - **Kayu**: murah, lemah.
   - **Baja**: mahal, kuat.
   - **Tiang** (hanya di proyek tertentu): menara tumpuan di sungai, biaya sesuai tinggi.
3. Tekan **Uji** dan pilih kendaraan uji (modal awal: 1 motor; mobil, truk, dan "banyak" bisa dibeli). Uji hanya percobaan. Jika lolos, tekan **Kirimkan**: jembatan diuji diam-diam dengan pengguna sebenarnya. Berhasil = dapat hadiah; gagal = biaya tetap terpotong, proyek tetap terbuka.
4. Setelah berhasil, biaya jembatan dipotong dari kas dan **hadiah** proyek ditambahkan. Proyek berat butuh kas besar, jadi kumpulkan modal dulu dari proyek yang lebih mudah. Hemat biaya berarti laba lebih besar.

## Struktur
- `physics.js`: mesin fisika (simpul + batang, XPBD), tanpa dependensi.
- `levels.js`: data kota dan level.
- `game.js`: tampilan, input, alur permainan.
- `index.html`: halaman utama.

Progres tersimpan di `localStorage` browser.
