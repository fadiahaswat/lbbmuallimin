# Penerapan LBB Mu’allimin 2027

Frontend dan Google Apps Script harus diperbarui bersama. Gunakan salinan spreadsheet dan deployment uji lebih dahulu. Versi lama memakai kunci bersama dan tidak memahami permintaan baca baru.

## Sebelum membuka akses

1. Cadangkan spreadsheet, versi script dan konfigurasi deployment. Bandingkan Code.gs di server dengan berkas lokal agar perubahan lain milik panitia tetap ada.
2. Buat tab **staff_access**. Baris pertama berisi kolom berikut, satu nama per sel, mulai A1.

   ```text
   id	email	name	role	roleLabel	disabled
   ```

   Gunakan ID unik, email utama Google terverifikasi dan peran huruf kecil. Peran yang diterima adalah superadmin, admin, penginput, juri, verifikator, finalisator, checkin, dp, dan staging. Tandai akun nonaktif dengan TRUE. Isi setidaknya satu superadmin yang sudah dikonfirmasi. Periksa setiap baris sebelum menyalin dari tab users lama. Batasi editor spreadsheet dan tab ini pada pengelola tepercaya.

3. Di Script Properties tambahkan **LBB_GOOGLE_CLIENT_ID** dengan nilai yang sama persis seperti **VITE_GOOGLE_CLIENT_ID** frontend. Pastikan origin situs terdaftar pada klien OAuth. Hapus konfigurasi lama VITE_SCORE_SECRET_KEY dari lingkungan build dan GitHub Secrets. Kode baru tidak membaca kunci lama.
4. Terapkan [Code.gs](google-apps-script/Code.gs) ke project Apps Script yang terhubung ke spreadsheet. Beri izin untuk mengakses Sheets, Drive dan verifikasi Google. Gunakan web app yang dijalankan sebagai pemilik. Pengunjung harus dapat melakukan permintaan publik tanpa masuk. Samakan URL deployment /exec dengan VITE_APPS_SCRIPT_URL. Nonaktifkan deployment lama yang masih menerima kunci bersama.
5. Folder unggahan baru **LBB_Muallimin_Private_2027** harus privat. Berikan akses baca hanya kepada petugas yang memerlukan dokumen. Periksa izin folder lama **LBB_Muallimin_Uploads_2026** dan berkas di dalamnya satu per satu. Perubahan kode tidak mengubah izin lama. Pratinjau Drive yang memerlukan izin khusus bisa tidak tampil pada akun tanpa akses. Jangan membagikan seluruh folder kepada peserta.
6. Bangun frontend dengan Node 24 dan Chrome terpasang. Jalankan `npm test`, `npm run build` dan `npm run test:production`. Gunakan isi dist untuk situs statis. Seluruh tes ini memakai simulasi dan tidak menguji izin Google produksi.

## Gladi bersih di deployment uji

- Gunakan perangkat panitia dan HP peserta. Coba jaringan seluler dan Wi-Fi lokasi secara bersamaan. Periksa pergantian sesi Google, pengiriman berkas, tautan Drive, pesan saat jaringan putus dan pendaftaran kedua saat tersisa satu slot.
- Pendaftaran harus menghasilkan satu baris tim. Pindai QR fisik, cek status dan pastikan akun lain tidak melihat kontak, berkas atau skor internal.
- Lakukan ACC, lengkapi data personel, undian TM, jadwal uji coba, alokasi basecamp, check-in, pemeriksaan DP, timer, serta check-out. Cocokkan setiap perubahan dari perangkat kedua sesudah sinkronisasi.
- Bandingkan nilai dari lembar juri dengan rekap. Coba koreksi, verifikasi ulang, pengesahan dan larangan mengubah skor terkunci. Periksa penalti kotak Danton 10 per kejadian dan pengecualian Danton pengganti. Bawa hasil seri setelah kriteria terakhir ke pleno.
- Periksa rilis privat pada tim yang sudah selesai, pengumuman publik, penarikan publikasi, unduhan dokumen dan cetak berita acara. Pastikan draft tidak masuk klasemen resmi.
- Uji beban sesuai jumlah operator serentak. Pantau kegagalan Apps Script, waktu tunggu lock dan batas layanan. Jika muncul peringatan perubahan belum terkonfirmasi, periksa spreadsheet sebelum mengulangi tindakan.

## Saat gangguan

Hentikan penginputan pada modul bermasalah. Catat jam, peran, ID peleton, dan tindakan terakhir tanpa menyertakan token Google atau dokumen pribadi. Pertahankan lembar fisik dan periksa perubahan terakhir pada spreadsheet. Jangan mengaktifkan kembali deployment dengan kunci publik. Setelah pemulihan, cocokkan rekap dari dua perangkat sebelum publikasi.
