# DESIGN.md — KasKu (Buku Kas Pribadi)

## Identitas & Arah Visual
- **Nama Aplikasi**: KasKu (Buku Kas Pribadi)
- **Konsep**: Editorial / Buku Kas Modern. Terasa seperti jurnal keuangan personal yang tenang, hangat, dan presisi, bukan dasbor korporat atau klon aplikasi SaaS generik.
- **Tiga Dial (antislop)**:
  - **ENERGY**: 2 (Balanced) — tipografi serif editorial pada angka saldo utama dan judul, berpadu dengan permukaan kertas hangat.
  - **RHYTHM**: 2 (Consistent with breaks) — tata letak asimetris 2 kolom di desktop (ringkasan & buku besar transaksi di kiri, panel input cepat & daftar dompet di kanan), dan alur vertikal ergonomis di mobile.
  - **MOTION**: 1 (Calm) — transisi mikro pada hover, focus, dan dialog saja; menghormati `prefers-reduced-motion: reduce`.

## Keputusan Desain (R-31)
- **Warna**: Permukaan kertas hangat (`#F7F4EE`) dan tinta arang (`#1B1917`) di mode terang, serta arang espresso (`#141311`) dan krem hangat (`#F2EFE9`) di mode gelap, dipilih agar nyaman dibaca lama seperti buku kas cetak dengan kontras WCAG AA.
- **Palet Fungsional (R-29)**: Maksimal 2 warna inti + 1 aksen netral: Hijau Hutan (`#1E4D3B` / `#4EA885`) untuk aksi utama dan pemasukan, Terakota (`#B44C32` / `#E07A5F`) untuk pengeluaran dan hapus, serta Abu Batu (`#5B6770` / `#94A3B8`) untuk transfer antar dompet.
- **Tipografi (R-06)**: `Newsreader` (serif editorial) untuk judul dan nominal saldo agar memberi karakter jurnal keuangan; `Plus Jakarta Sans` untuk label, formulir, dan daftar transaksi agar jelas di ukuran kecil; `tabular-nums` pada semua nominal agar angka sejajar vertikal.
- **Tata Letak (R-05)**: Tidak memakai grid kartu seragam atau bento generik. Fokus pada satu permukaan buku besar transaksi dengan baris yang rapi, dipasangkan dengan formulir pencatatan cepat yang selalu mudah dijangkau.
- **Radius & Bayangan (R-11, R-12)**: Radius tajam-moderat (`4px` untuk input, `8px` untuk kontainer utama, `6px` untuk tombol) tanpa bentuk kapsul berlebihan; bayangan sangat halus hanya pada modal/dialog untuk hierarki elevasi.
- **Ikon (R-04)**: Ikon SVG minimal khusus arah arus kas (masuk, keluar, transfer) dan kontrol tema/aksi; tanpa ikon dekoratif generik.
