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

### Logo sekolah pada Beranda Panitia

- Thumbnail Drive memiliki fallback CDN dan label jenjang jika semua URL gagal.
- File privat tetap privat. Untuk fallback pratinjau admin/superadmin, setel Script Property `LBB_LOGO_READ_FOLDER_IDS` ke ID folder unggahan lama dan/atau baru yang telah diverifikasi, dipisahkan koma. Jika tidak disetel, endpoint menolak akses; jangan menjadikan semua unggahan publik.
- Endpoint hanya menerima maksimum enam ID peleton, tidak menerima ID file dari browser, dan mengembalikan thumbnail gambar dari folder terdaftar dengan batas ukuran.


### Hardening keamanan (kandidat staging, belum rilis)
- Aplikasi membuka tiket server revocable saat login Google: superadmin 30 hari, panitia lain 1 hari, peserta terdaftar 7 hari. OAuth Google tidak disimpan di browser; tiket aplikasi tersimpan lokal agar tahan reload. Role berubah/nonaktif atau logout online mencabut tiket. Logout offline tidak menjamin pencabutan server. Peserta pending/belum terdaftar memakai alur OAuth singkat untuk registrasi.
- Fallback status pendaftaran menggunakan anggaran CacheService 120 permintaan/menit global dan 15/menit per kode valid, untuk GET/POST bersama. Apps Script tidak mengungkap IP klien yang tepercaya; ini pembatasan terbaik-usaha, bukan WAF atau mitigasi DDoS sempurna.
- Google 2-Step Verification diwajibkan melalui kebijakan akun panitia (tidak ada OTP/password buatan aplikasi). Verifikasi kebijakan sebelum rilis.
- Otorisasi juri per pos adalah mode opt-in staging: isi `juryPosition` (pos1/pos2/pos3) dan `juryJenjang` (SD/SMP) pada setiap akun juri di staff_access berdasarkan penugasan nyata, lalu set `LBB_ENFORCE_JURY_ASSIGNMENT=true`. Jangan mengaktifkan untuk akun yang belum dipetakan. Operator penginput tetap memakai alur input lembar fisik. Mode strict menguji nilai rubrik sah dan menghitung total sendiri, mempertahankan pos lain dan penalti yang sudah tercatat. Nilai lama berbentuk agregat saja harus ditinjau sebelum konversi.
- Rilis terkoordinasi: frontend yang kompatibel terlebih dahulu, lalu versi Apps Script yang sama dan properti preview logo, uji login kembali untuk staf, cek status peserta, dan baru verifikasi file privat. Jangan ubah izin 381 unggahan lama sampai semua jalur peserta/panitia terbukti berfungsi dan ada rencana rollback. Jangan memindahkan atau menghapus file asli.

### Gateway lampiran privat
- Terapkan backend dan frontend bersamaan di staging. Set `LBB_PRIVATE_ATTACHMENT_FOLDER_IDS` (ID folder yang disetujui, dipisah koma), `LBB_PRIVATE_UPLOAD_FOLDER_ID` (ID folder privat baru; jangan mengandalkan nama), dan `LBB_PRIVATE_ATTACHMENT_REFS=true`. Endpoint teamAttachment membutuhkan POST terautentikasi, teamId dan field yang dikenal; bukan fileId dari client. Hanya owner/admin/superadmin dapat membaca berkas pribadi; dp/checkin/staging/juri hanya foto roster. Dokumen berkas max 5 MB, MIME JPEG/PNG/WebP/PDF; file harus punya parent allowlist, bukan trashed, dan tidak dirujuk tim lain. Role/proyeksi lain tidak mengirim URL dokumen privat. URL object bersifat sementara dan tidak ditulis ke penyimpanan browser.
- Uji owner tim A, owner tim B, admin, juri, checkin, publik, PDF dan foto roster, unggah, ganti/hapus, danton swap, reload dan logout pada fixture staging. Jangan aktifkan flag pada frontend lama. Sesudah kedua sisi benar-benar berjalan di produksi, migrasikan ACL lampiran privat terverifikasi secara bertahap ke folder privat; simpan ID, jangan ubah logo publik atau asset tak diketahui, verifikasi akses anon ditolak dan alur peserta/panitia tetap benar. Audit laporan migrasi sebelum dan sesudah.
- Akses juror per pos tetap OFF sampai penugasan nyata diberikan. Kolom tambahan staff_access: juryPosition dan juryJenjang; satu akun per pos dan jenjang atau kebijakan terkonfirmasi jika akun mewakili beberapa pos. Jangan menebak penugasan.

### Logo sekolah baru: publik melalui aplikasi, folder tetap privat
- Aset kanonis 27 logo terdahulu tidak ditimpa dan terus memakai salinan WebP resmi di frontend. Untuk sekolah baru, buat folder **LBB_Muallimin_Public_Logo_Store_2027** terpisah, akses Drive PRIVATE/owner-only, bukan anak folder unggahan lama yang publik. Set **LBB_PUBLIC_LOGO_FOLDER_ID** ke ID folder khusus tersebut hanya setelah pengujian staging. Folder tidak boleh sama dengan ID pada LBB_PRIVATE_ATTACHMENT_FOLDER_IDS atau LBB_PRIVATE_UPLOAD_FOLDER_ID. Folder upload privat harus eksplisit dan tercantum pada allowlist lampiran. Jangan mengubah ACL Drive menjadi public.
- Backend menerima hanya slot logo sekolah baru berupa PNG/JPEG/WebP dengan byte signature yang sah, menyimpan logo di folder khusus, menandai referensi server-owned. Kartu pelajar, bukti bayar, pakta, tanda tangan, surat rekomendasi dan foto roster tetap di folder privat. Pengguna diperingatkan bahwa logo sekolah akan tampil publik setelah pendaftaran diterima.
- Endpoint publicSchoolLogo menerima ID peleton dan revisi terikat slot, tidak menerima Drive ID atau URL. Status registered/verified/drawn dapat dilihat publik, pending/rejected hanya owner/admin/superadmin. File harus berasal dari folder khusus (satu parent, PRIVATE), raster maksimum 256 KB untuk respons, sumber maksimum 5 MB, tidak direferensikan oleh lampiran privat mana pun. Cache maksimum 5 menit dan batas terbaik-usaha 600/menit global, 120/menit per peleton. Bukti canonical lama, dokumen sensitif, dan file tidak dikenal tidak dipublikasikan melalui endpoint ini.
- Rollout: staging dengan fixture sintetis, uji pendaftaran baru, revisi dan penghapusan logo, proyeksi publik tanpa URL Drive/berkas privat, owner/admin pending, 27 logo kanonis, ekspor PDF, tampilan iPhone. Setelah lolos, rilis backend/frontend terkoordinasi dengan folder logo khusus owner-only; jangan menulis properti produksi sebelum gate selesai.

### Pembaruan TM Peserta (29 Desember 2026)
- Tanggal resmi: Senin, 11 Januari 2027, bakda Zuhur (jam pasti/registrasi rinci menyusul). Lokasi terakhir tercatat Aula Kampus Induk Wirobrajan; konfirmasi lokasi belum diterima. Jangan menulis jam pasti fiktif atau menganggap waktu 00.00 sebagai jam mulai acara.
- Pada settings.eventDates (id competition_settings), sinkronkan technicalMeetingDate, technicalMeetingFullDate, technicalMeetingTime dan fieldTrialTime = 06.30 – 12.00 WIB (UCL 16 Jan tetap). Jangan ubah kunci lain. Batas unggah dan perubahan personel mandiri: 10 Januari 2027 pukul 23.59 WIB. Batas konfirmasi UCL: 12 Januari 2027 pukul 23.59 WIB. Hari-H 24 Januari tetap.
- Juknis revisi 29 Desember: `public/juknis-lbb-muallimin-2027-revisi-20261229.pdf`; alias tanpa tanggal memuat versi yang sama, revisi bertanggal 28 Desember disimpan sebagai arsip. Perubahan hanya jadwal TM dan penegasan batas 10 dan 12 Jan; semua materi, skor, aturan peserta dan jadwal UCL/Hari-H dipertahankan.
- Skrip sinkronisasi dokumen lama tidak dijalankan. Jika digunakan lagi, tinjau sumber terhadap Juknis terkini; jangan mengembalikan ketentuan sejarah.

- Deploy Code.gs dari commit revisi ini sebagai versi baru pada deployment Apps Script yang sama (jangan ganti URL, OAuth client, folder, atau properti). Guard server hanya berlaku pada peleton peserta terdaftar; admin tetap dapat memproses pengecualian. Uji sebelum/tepat setelah tengah malam WIB, dan pastikan perubahan transport/berkas fisik panitia tetap berfungsi.
