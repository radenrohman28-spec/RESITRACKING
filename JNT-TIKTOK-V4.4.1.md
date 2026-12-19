# ResiTrack ERP 4.4.1 — aturan toko J&T → TikTok Shop

Permintaan pemilik: resi J&T atau awalan JY otomatis masuk kolom TikTok Shop. Ini aturan pengelompokan khusus toko pengguna, bukan klaim bahwa semua resi J&T di dunia berasal dari TikTok dan bukan hasil verifikasi API.

## Perilaku
- Auto isi marketplace & ekspedisi aktif: JY/JX memberi petunjuk J&T Express, default marketplace TikTok Shop. J&T yang sudah diketahui dari data tersimpan juga mengisi TikTok jika marketplace belum terklasifikasi. Alias nama J&T/JNT/Express ditangani; J&T Cargo tidak disamakan.
- Marketplace dari data pesanan/riwayat yang sudah terisi, koreksi manual termasuk kosong eksplisit, dan ekspedisi tersimpan yang bertentangan tetap diutamakan. Contoh JY yang sudah dikoreksi ke Shopee tidak dipindahkan diam-diam.
- SPXID/ID tetap petunjuk Shopee sesuai aturan toko yang ada. Nomor lain tidak ditebak tanpa petunjuk.
- Kamera, ketik/scanner keyboard, tempel banyak, dan CSV Scan Resi menggunakan jalur pengelompokan sama.
- Paket pengiriman yang berhasil dicatat menambah jumlah unik TikTok. Scan ulang normal tetap duplicate/no-op, tidak membuat paket atau scan harian tambahan dan tetap memakai bunyi duplicate.
- Pengecualian pembaruan metadata yang disengaja: saat resi J&T lama yang masih belum diketahui (bukan koreksi kosong manual) di-scan ulang, marketplace dapat diperbarui sekali ke TikTok dengan event metadata, bukan event pengiriman baru. Tidak menambah paket, jumlah harian, atau waktu penerimaan fisik. Resi yang sudah dialihkan/konflik tidak diubah lewat jalur ini.
- Tidak ada migrasi massal otomatis saat membuka aplikasi. Perubahan hanya mengikuti tindakan scan pengguna atau koreksi eksplisit. Mode manual masih mengikuti pilihan marketplace pengguna.

## Yang tidak diubah
Tidak ada SQL, Supabase Auth/RLS, aktivasi Binderbyte, secret, pengiriman notifikasi, alur gudang/pickup/batal/retur, penghapusan riwayat, maupun KasirKita yang diubah. Ini bukan bukti fisik retur diterima. Integrasi backend Binderbyte tetap pada status sebelum patch (source disiapkan, belum diaktifkan dari chat).

## Pengujian
Simulasi khusus lulus untuk normalisasi JY/JX, hitungan unik TikTok, duplikat tanpa penambahan, status gudang, carrier J&T tersimpan tanpa prefix, prioritas koreksi/import dan unknown manual, konflik carrier, aturan Shopee, pembaruan metadata resi lama hanya sekali, receipt timestamp/catatan tetap, CSV campuran, server/reload HP kedua, dan backup. Seluruh suite cloud/kamera/recovery/scan-audio/ERP/filter-CSV/prefix/history/workflow/Edge mock juga lulus.

Belum ada uji kamera/audio HP fisik, login/sinkronisasi dua HP nyata, atau panggilan Binderbyte. Installer hanya memperbarui build web dan source patch, mempertahankan aset/source/backend lama, memeriksa hash entry lama dan manifest setiap file sebelum menulis, lalu meminta publikasi Pages. Jangan menyatakan publikasi berhasil sebelum status built dikonfirmasi.
