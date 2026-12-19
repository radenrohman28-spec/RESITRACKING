# ResiTrack ERP v4.4 — alur operasional paket

## Perubahan yang diminta

1. **Scan Hari Ini** menghitung resi unik dari menu **Scan Resi** saja, semua marketplace. CSV yang diproses di menu Scan Resi juga merupakan scan pengiriman eksplisit. Scan Gudang, Batal, Retur, approve pickup, metadata, dan impor arsip pesanan tidak menambah angka ini. Tanggal otomatis berganti pada tengah malam (pemeriksaan 30 detik / saat kembali ke tab). Pilihan tanggal di Beranda membuka riwayat scan; daftar menampilkan status paket terkini.
2. **Pending** adalah paket yang belum diproses gudang. Scan Gudang memindahkannya ke Siap Pickup; Batal mengeluarkannya dari Pending. Pending lama tetap terbawa antar hari—tidak dihapus atau direset ketika tanggal berganti. Resi pengiriman yang diimpor sebagai arsip belum dihitung sebagai scan harian sampai dipindai eksplisit melalui Scan Resi.
3. **Paket Siap Pickup** berarti sudah packing. Dapat dipilih dan di-approve satuan atau massal dari kartu Beranda atau menu Gudang. Approve dilakukan setelah benar-benar diserahkan ke kurir. Batal sebelum pickup mengeluarkan paket dari daftar ini; paket yang sudah dikirim diarahkan ke Retur, bukan pembatalan sebelum pickup. Perubahan lokal masih dalam antrean harus tersinkron sebelum operasi berikutnya pada resi sama.
4. **Dalam Perjalanan** adalah kandidat tracking Binderbyte setelah approve dan sinkronisasi. Browser hanya menghubungi backend dengan sesi akun sah, tidak langsung mengirim API key ke Binderbyte. Backend telah disiapkan sebagai sumber, tetapi **belum dipasang, diaktifkan, atau diuji dengan akun nyata**. Tidak ada panggilan berbayar dalam pengujian ini.
5. **Diterima** mewakili paket sampai pembeli. Perubahan resmi provider DELIVERED pada pengiriman keluar dapat memindahkannya ke Diterima setelah integrasi diaktifkan. RETURN/RETURNED/RETURN_TO_SENDER/RTS atau status eksplisit dikembalikan ke penjual masuk Retur Dalam Perjalanan. Status yang tidak dikenali tidak dipaksakan menjadi diterima/hilang. Courier DELIVERED pada resi retur tidak menjadi bukti fisik diterima gudang.
6. **Retur** menerima laporan resi gagal kirim/retur di jalan meskipun data pengiriman belum pernah diinput. Mode awal adalah laporan retur di jalan. Mode Terima Retur Fisik digunakan hanya saat barang benar-benar datang. Tersedia ketik/scanner/kamera/tempel banyak dan CSV. Resi lama/baru berbeda ditangani menu **Pengembalian**: scan/ketik atau CSV dua kolom menghubungkan resi kirim lama ke resi pengembalian baru. Riwayat lama tidak dihapus; nomor lama diarsipkan dari hitungan operasional aktif, nomor baru menjadi retur aktif. Jika resi baru sudah diterima fisik sebelum pencocokan, waktu/status terimanya dipertahankan.

## CSV

- Scan pengiriman / Gudang / Batal / Retur: judul kolom `nomor_resi` (atau pilih kolom resi yang sesuai pada pratinjau).
- Pengembalian: judul kolom `resi_lama,resi_baru`, satu pasangan per baris.
- Unduh template langsung di menu yang bersangkutan. CSV dibatasi 1.000 baris / 5 MB, memiliki pratinjau dan hasil per baris. Simpan nomor resi sebagai teks; notasi ilmiah ditolak. Baris salah dan duplikat tidak dihitung berhasil. Mengunggah laporan di jalan bukan bukti barang sudah diterima fisik.

## Data, keamanan, dan batasan

- Tidak ada SQL/Auth/RLS/akun/KasirKita yang diubah oleh pemasangan antarmuka ini. Tidak ada data akun dihapus, tidak ada upaya pemulihan database Playground lama, dan masalah login/email lama tidak diklaim selesai.
- Fakta gudang, pickup, pembatalan, retur, pasangan resi, dan tracking disimpan sebagai event owner-scoped yang kompatibel dengan tabel sebelumnya. Antrean tahan reload menunggu pengakuan record/event dari server.
- Pasangan ganda, resi sama, resi yang sudah dipakai pesanan lain, dan rantai penggantian ditolak. Konflik pasangan yang dibuat bersamaan di HP berbeda ditandai untuk peninjauan, tidak ditimpa otomatis. Belum ada constraint transaksi lintas perangkat untuk keunikan pasangan; jangan mengandalkan dua staf menghubungkan pasangan sama secara bersamaan sebelum uji operasional nyata.
- Prefix JY/JX/SPXID/ID tetap perkiraan aturan toko. Untuk tracking berbayar, ekspedisi harus dikonfirmasi di detail resi. Dukungan akun/provider dan kode ekspedisi wajib diverifikasi.
- Backend opsional ada di `supabase/` beserta `ACTIVATE-BINDERBYTE.md`. Pemasangan web **tidak** menjalankan migrasi atau mengunggah secret/deploy fungsi. Default hanya pemilik Auth UUID yang diizinkan dan kode kurir jnt; kurir lain memerlukan konfigurasi tervalidasi. Jeda server 6 jam/resi dan batas awal konservatif 100 percobaan/hari termasuk gagal, bukan pernyataan kuota akun. Sesuaikan secara sadar setelah memeriksa paket API.
- Tracking otomatis yang disiapkan hanya ketika aplikasi terbuka. Tracking 24 jam saat aplikasi ditutup masih membutuhkan deployment jadwal backend; tidak diklaim aktif. Tidak ada WhatsApp/Telegram/marketplace-order/HPP integration di rilis ini.
- Bunyi sukses/duplikat tetap otomatis tanpa tombol tes/mute. Browser, volume, izin kamera, dan kondisi HP dapat mempengaruhi hasil nyata.

## Pengujian

Build produksi dan simulasi cloud/isolasi akun/offline/konflik/idempotensi, kamera, password recovery, scan/audio, alur ERP, filter/CSV, prefix, dan riwayat tanggal lulus. Simulasi v4.4 menguji Scan Resi-only harian, perpindahan Pending–Siap Pickup–Dalam Perjalanan, pembatalan, approve campuran satuan/massal, retur tanpa pengiriman, pasangan resi lama/baru, penerimaan fisik sebelum pasangan, impor pengiriman berikutnya, backup dan rekonstruksi HP kedua, konflik pasangan, CSV baris tidak valid/duplikat, serta pemetaan tracking konservatif. Pengujian HTTP Edge dengan Auth/database/provider palsu memeriksa sesi, owner allowlist, CORS, kuota/cooldown, secret tidak bocor, revalidasi pembatalan/penerimaan di tengah request dan penolakan resi lama yang sudah diganti.

**Belum diuji nyata:** eksekusi SQL Postgres, deployment Edge, API/kuota Binderbyte, login/email live, RLS write dengan akun nyata, kamera/audio fisik, concurrency dan sinkronisasi dua HP fisik. Tidak ada foto/screenshot browser otomatis yang diambil.
