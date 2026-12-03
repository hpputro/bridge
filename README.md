# Nusa Bridge Co.

Game membangun jembatan: kamu memimpin perusahaan konstruksi yang menghubungkan
desa, kota, gunung, sampai pulau seberang, satu jembatan demi satu jembatan.

## Cara main
Buka `index.html` di browser. Tidak perlu install apa pun.

1. Pilih jembatan bernomor yang menyala di peta.
2. Seret dari titik tumpu (kotak) atau simpul mana pun untuk menarik batang.
   - **Jalan**: dilintasi kendaraan.
   - **Kayu**: murah, lemah.
   - **Baja**: mahal, kuat.
3. Tekan **Uji Jembatan**. Warna batang: hijau = aman, merah = hampir patah.
4. Semakin hemat biayanya, semakin banyak bintang (maks. 3).

## Struktur
- `physics.js`: mesin fisika (simpul + batang, XPBD), tanpa dependensi.
- `levels.js`: data kota dan level.
- `game.js`: tampilan, input, alur permainan.
- `index.html`: halaman utama.

Progres tersimpan di `localStorage` browser.
