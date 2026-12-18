# 🍦 Ice Cream Wonderland

Game simulasi pembuat es krim 3D di browser untuk anak usia 4–8 tahun. Pemain melayani pelanggan dengan menyentuh dan menyeret objek 3D secara langsung: memilih wadah, mengambil scoop, menaburkan topping, menggambar saus, memakai mesin soft serve, menambah dekorasi, lalu menyajikannya. Tidak ada timer, tidak ada game over, dan semua teks berbahasa Indonesia.

Dibangun dengan **Three.js + Vite + JavaScript vanilla**. Semua model, tekstur, dan suara dibuat lewat kode (tanpa file aset, tanpa backend, tanpa API berbayar).

## Menjalankan di komputer

Butuh Node.js 18 atau lebih baru.

```bash
npm install
npm run dev        # server pengembangan di http://localhost:5173
npm run build      # build produksi ke folder dist/
npm run preview    # mencoba hasil build di http://localhost:4173
npm test           # tes logika (validasi pesanan, progres, state machine)
```

## Cara bermain

- **Ketuk** sebuah bahan untuk memakainya otomatis, atau **seret** ke es krim (mouse maupun layar sentuh).
- Bahan yang dibutuhkan pada tahap itu diberi lingkaran kuning dan berdenyut. Bila anak diam beberapa saat, ikon tangan menunjukkan caranya.
- **Saus**: seret botol ke es krim, lalu gerakkan jari/mouse untuk menggambar garis saus.
- **Soft serve**: tahan tuas mesin sampai bintang yang menyala tercapai, lalu lepaskan. Ketukan singkat mengunci tuas sehingga anak kecil tidak perlu menahan.
- **Batal** menghapus bahan terakhir, **Ulang** mengosongkan pesanan, **Bantu** menunjukkan langkah berikutnya (tetap boleh dipakai, hanya mengurangi bintang).
- Pintasan keyboard: `Esc` jeda, `Z` batal.
- Bintang: 3 bintang bila semua pesanan dibuat mandiri dan benar, 2 bintang bila minimal separuh, 1 bintang bila level selesai. Level berikutnya terbuka otomatis.
- Progres, bintang, dan skor tertinggi tersimpan di LocalStorage (`ice-cream-wonderland:v1`). Bila penyimpanan diblokir browser, game tetap jalan dengan penyimpanan sementara.

## Level

| # | Nama | Pelanggan | Isi |
|---|------|-----------|-----|
| 1 | Es Krim Pertamaku | 3 | Cone + 1 scoop vanilla, dengan tutorial |
| 2 | Rasa Pelangi | 4 | Vanilla, cokelat, stroberi, mangga |
| 3 | Dua Scoop | 4 | 2–3 scoop, urutan diperhatikan |
| 4 | Pesta Topping | 5 | Menambah topping |
| 5 | Waktu Sundae | 5 | Cup dan mangkuk sundae, saus, topping |
| 6 | Pabrik Soft Serve | 5 | Mesin soft serve dengan ukuran berbeda |
| 7 | Es Krim Kreatif | 6 | Semua bahan, termasuk dekorasi |
| 8 | Master Es Krim | 8 | Pesanan acak dan perayaan akhir |

## Struktur proyek

```
index.html            halaman utama dan kanvas
package.json          skrip npm dan dependensi
vite.config.js        konfigurasi Vite
vercel.json           konfigurasi deploy Vercel
public/               favicon
tests/logic.test.mjs  tes logika tanpa browser
src/
  main.js             titik masuk
  style.css           gaya UI dan palet warna
  core/               Game, GameState (state machine), Scene, Input, Materials, Utils
  data/               level, rasa, bahan, tata letak
  objects/            model 3D prosedural (cone, cup, scoop, saus, topping, mesin, pelanggan, toko)
  systems/            Order, Validation, Progress, Assembly, Particle, Audio
  ui/                 menu utama, pilih level, HUD, layar hasil, ilustrasi pesanan
```

Menambah level atau pesanan cukup mengubah `src/data/levels.js`. Pesanan ditulis sebagai data, dan level 8 memakai generator acak yang hanya memakai bahan yang tersedia.

## Unggah ke GitHub

```bash
git init
git add .
git commit -m "Ice Cream Wonderland"
git branch -M main
git remote add origin https://github.com/NAMA_ANDA/ice-cream-wonderland.git
git push -u origin main
```

Buat dulu repositori kosong bernama `ice-cream-wonderland` di GitHub. `node_modules` dan `dist` sudah diabaikan lewat `.gitignore`.

## Deploy ke Vercel

1. Masuk ke [vercel.com](https://vercel.com) dan pilih **Add New → Project**.
2. Impor repositori GitHub tadi.
3. Isian akan terisi otomatis dari `vercel.json`: **Framework Preset** `Vite`, **Install Command** `npm install`, **Build Command** `npm run build`, **Output Directory** `dist`. Tidak perlu environment variable.
4. Klik **Deploy**. Setiap `git push` ke `main` akan men-deploy ulang otomatis.

Alternatif lewat terminal: `npx vercel` lalu `npx vercel --prod`.

## Catatan teknis

- Kamera semi-isometrik tetap; kanvas menyesuaikan ukuran layar (desktop, tablet, ponsel potret maupun lanskap). Rasio piksel dibatasi 2.
- Kualitas grafis turun otomatis (bayangan, resolusi) bila FPS rendah. Animasi berhenti saat tab disembunyikan.
- Musik dan efek suara dibuat dengan Web Audio dan baru mulai setelah interaksi pertama; keduanya bisa dimatikan dari menu atau tombol suara.
- Font Fredoka dimuat dari Google Fonts. Bila tidak tersedia, game memakai font bulat bawaan sistem.
- Membutuhkan browser dengan WebGL. Jika tidak ada, layar akan menampilkan pesan dalam bahasa Indonesia.
