import { TM_PARTICIPANT } from './data/tmSchedule.mjs';
/**
 * src/config.js
 * =============
 * SATU-SATUNYA FILE YANG PERLU DIUBAH untuk memperbarui konten website.
 *
 * Sections:
 *  SITE         → judul halaman, meta, branding global
 *  HERO         → teks utama di hero section
 *  EVENT        → semua tanggal & waktu kegiatan
 *  VENUE        → lokasi pelaksanaan
 *  COMPETITION  → aturan & komposisi peserta
 *  ACHIEVEMENTS → daftar prestasi panitia (badge)
 *  REGISTRATION → portal daftar & prosedur
 *  PAYMENT      → rekening & biaya
 *  DOWNLOADS    → daftar file yang bisa diunduh
 *  CONTACT      → kontak panitia
 *  SOCIAL       → link & handle media sosial
 *  NAVBAR / CLIPBOARD / TABS / COUNTDOWN → perilaku UI
 */

// ---------------------------------------------------------------------------
// SITE – branding & metadata halaman
// ---------------------------------------------------------------------------
export const SITE = {
    /** Judul tab browser */
    TITLE: "Lomba Baris-Berbaris Mu\u2019allimin 2027",

    /** Konten meta description untuk SEO */
    DESCRIPTION: "Website Resmi Lomba Baris-Berbaris Mu\u2019allimin 2027 Tingkat SD/MI & SMP/MTs Se-DIY.",

    /** Tahun kegiatan – dipakai di berbagai tempat */
    YEAR: '2027',

    /** Tema resmi kegiatan */
    THEME: "SEMANGAT SEBAGAI KSATRIA, BERJUANG DENGAN GEMBIRA",

    /** Sub-label di logo footer */
    TAGLINE: "Semangat Sebagai Ksatria, Berjuang Dengan Gembira",

    /** Paragraf deskripsi singkat di footer */
    FOOTER_DESCRIPTION:
        'Ajang kompetisi baris-berbaris tingkat pelajar terbesar se-DIY. '
        + 'Mengusung tema "Semangat Sebagai Ksatria, Berjuang Dengan Gembira", menjunjung tinggi sportivitas, '
        + 'karakter, dan disiplin untuk mencetak generasi pemimpin masa depan.',

    /** Teks hak cipta footer */
    COPYRIGHT: '\u00A9 2027 LBB Mu\u2019allimin. All rights reserved.',
};

// ---------------------------------------------------------------------------
// HERO – konten hero section
// ---------------------------------------------------------------------------
export const HERO = {
    /** Baris pertama judul hero */
    TITLE_LINE1: 'LOMBA BARIS BERBARIS',

    /** Baris kedua judul hero */
    TITLE_LINE2: "MU\u2019ALLIMIN 2027",

    /** Tema resmi hero */
    THEME: "SEMANGAT SEBAGAI KSATRIA, BERJUANG DENGAN GEMBIRA",

    /** Teks deskripsi singkat di bawah judul (HTML) */
    SUBTITLE:
        'Kompetisi baris-berbaris tingkat <span class="text-white font-semibold">SD/MI</span> dan '
        + '<span class="text-white font-semibold">SMP/MTs sederajat</span> se-Daerah Istimewa Yogyakarta. '
        + 'Diselenggarakan oleh Madrasah Mu\u2019allimin Muhammadiyah Yogyakarta.',
};

// ---------------------------------------------------------------------------
// EVENT – semua tanggal & waktu kegiatan
// ---------------------------------------------------------------------------
export const EVENT = {
    /** Teks badge di hero */
    REGISTRATION_BADGE: 'Pendaftaran Dibuka s.d. Kuota Penuh',

    /** Rentang pendaftaran daring */
    REGISTRATION_RANGE: 'Dibuka s.d. Kuota Penuh',

    /** Rentang verifikasi berkas daring oleh panitia */
    VERIFICATION_RANGE: 'Dibuka s.d. Kuota Penuh',

    /** Tanggal pembukaan pendaftaran daring */
    REGISTRATION_START: '2026-10-26T00:00:00+07:00',

    /** Tanggal batas akhir pendaftaran – null/kosong berarti dibuka hingga kuota penuh */
    REGISTRATION_DEADLINE: null,

    /** Mode pendaftaran dibuka terus hingga kuota penuh */
    REGISTRATION_OPEN_UNTIL_QUOTA_FULL: true,

    /** TM Juri */
    JURY_TM_DATE: '7 November 2026',
    JURY_TM_FULL_DATE: 'Sabtu, 7 November 2026',
    JURY_TM_TIME_RANGE: '12.30 \u2013 16.00 WIB',
    JURY_TM_VENUE: 'Ruang VIP Gedung Perpustakaan ASM Kampus Terpadu Sedayu',

    /** Tanggal Technical Meeting Peserta */
    TECHNICAL_MEETING_DATE: TM_PARTICIPANT.date,

    /** Waktu Technical Meeting (singkat, di timeline) */
    TECHNICAL_MEETING_TIME: TM_PARTICIPANT.timeLabel,

    /** Hari + tanggal lengkap Technical Meeting (untuk FAQ & kartu) */
    TECHNICAL_MEETING_FULL_DATE: TM_PARTICIPANT.fullDate,

    /** Rentang jam Technical Meeting */
    TECHNICAL_MEETING_TIME_RANGE: TM_PARTICIPANT.timeLabel,

    /** Lokasi / venue Technical Meeting */
    TECHNICAL_MEETING_VENUE:
        "Aula Kampus Induk Madrasah Mu\u2019allimin Muhammadiyah Yogyakarta, Jl. Letjen S. Parman No. 68, Patangpuluhan, Wirobrajan, Kota Yogyakarta, Daerah Istimewa Yogyakarta.",
    TECHNICAL_MEETING_VENUE_NAME: "Aula Kampus Induk Madrasah Mu\u2019allimin Muhammadiyah Yogyakarta",
    TECHNICAL_MEETING_ADDRESS: "Jl. Letjen S. Parman No. 68, Patangpuluhan, Wirobrajan, Kota Yogyakarta, DIY",
    TECHNICAL_MEETING_MAPS_URL: "https://maps.app.goo.gl/8tSQHpribqPXTSA79",

    /** Uji Coba Lapangan */
    FIELD_TRIAL_DATE: '16 Januari 2027',
    FIELD_TRIAL_FULL_DATE: 'Sabtu, 16 Januari 2027',
    FIELD_TRIAL_TIME_RANGE: '06.30 \u2013 12.00 WIB',

    /** Hari & tanggal hari-H */
    COMPETITION_DATE: 'Ahad, 24 Januari 2027',

    /** Rentang waktu hari-H */
    COMPETITION_TIME_RANGE: '06.00 WIB \u2013 17.15 WIB',

    /** Jam mulai hari-H (untuk teks "Mulai 06.00 WIB") */
    COMPETITION_TIME_START_LABEL: 'Mulai 06.00 WIB',
};

export const TIMELINE = EVENT;

// ---------------------------------------------------------------------------
// VENUE – lokasi pelaksanaan
// ---------------------------------------------------------------------------
export const VENUE = {
    NAME: "Kampus Terpadu Madrasah Mu\u2019allimin",

    /** Alamat lengkap yang tampil di kartu lokasi */
    ADDRESS: 'Bandut Lor, Argorejo, Sedayu, Kabupaten Bantul, Daerah Istimewa Yogyakarta.',

    /** Alamat singkat untuk footer */
    SHORT_ADDRESS: 'Bandut Lor, Argorejo, Sedayu, Bantul, DIY.',

    /** URL Google Maps */
    MAPS_URL: 'https://maps.app.goo.gl/fVMgg5xZcwRQ4kN78',

    /** URL Embed Google Maps untuk preview iframe */
    MAPS_EMBED_URL: 'https://maps.google.com/maps?q=-7.806784,110.2683762&hl=id&z=15&output=embed',

    /** Label mini-map di bagian kontak/FAQ */
    MAPS_PREVIEW_NAME: "Kampus Terpadu Mu\u2019allimin",
    MAPS_PREVIEW_ADDRESS: 'Bandut Lor, Argorejo, Sedayu, Bantul, DIY',

    /** Ukuran arena/lapangan lomba untuk Juknis */
    FIELD_SIZE: '26m \u00D7 15m (SMP/MTs) & 25m \u00D7 14m (SD/MI)',
};

export const VENUE_INDUK = {
    NAME: "Kampus Induk Madrasah Mu\u2019allimin",
    SUBTITLE: "Lokasi sebelumnya Technical Meeting (TM) — konfirmasi menyusul",
    ADDRESS: "Jl. Letjen S. Parman No. 68, Patangpuluhan, Wirobrajan, Kota Yogyakarta, D.I. Yogyakarta.",
    SHORT_ADDRESS: "Jl. Letjen S. Parman No. 68, Patangpuluhan, Wirobrajan, Yogyakarta.",
    MAPS_URL: "https://maps.app.goo.gl/8tSQHpribqPXTSA79",
    MAPS_EMBED_URL: "https://maps.google.com/maps?q=-7.8075522,110.351427&hl=id&z=17&output=embed",
    GPS: "-7.8076, 110.3514",
    DISTRICT: "Wirobrajan, Kota Yogyakarta",
};

// ---------------------------------------------------------------------------
// COMPETITION – aturan & komposisi peserta
// ---------------------------------------------------------------------------
export const COMPETITION = {
    MAX_PLATOONS_PER_SCHOOL: 2,
    MAX_PLATOONS_PER_SCHOOL_LABEL: 'Max 2 Peleton per sekolah.',

    MAX_PERSONNEL: 25,
    MAX_PERSONNEL_LABEL: 'Komposisi (25 Personil Peleton + 3 Pendamping)',

    COMMANDER_COUNT: 1,
    CORE_TROOPS: 21,
    RESERVE_TROOPS: 3,
    OFFICIAL_COUNT: 1,
    SUPPORTER_STAFF_COUNT: 2,

    OFFICIAL_TEAM_LABEL: 'Maks. 1 Official (Pelatih/Pembina) + 2 Pendukung (Medis/Dokumentasi)',
    TOTAL_PERSONNEL_LABEL: 'Total: 25 Personil Peleton + 3 Pendamping Resmi',

    /** FAQ: teks komposisi lengkap */
    COMPOSITION_DETAIL: 'Maksimal 25 orang peleton: 1 Komandan Peleton, 21 Pasukan Inti (3 saf x 7 banjar), 3 Cadangan (didampingi 1 Official & 2 Pendukung ber-ID Card).',

    /** FAQ: minimal tampil */
    MIN_PERFORM_DETAIL: 'Minimal Tampil di Arena: 22 orang (1 Komandan + 21 Pasukan Inti).',

    /** Jumlah anggota per peleton (dipakai di Juknis) */
    MEMBERS_PER_TEAM: 25,

    /** Kuota total peleton yang bisa ikut */
    MAX_TEAMS_TOTAL: 36,
    MAX_TEAMS_SD: 18,
    MAX_TEAMS_SMP: 18,

    // Registration closed; operating snapshot, not a change to original quota or draw pool.
    REGISTERED_PAID_TOTAL: 27,
    REGISTERED_PAID_SD: 9,
    REGISTERED_PAID_SMP: 18,
    REGISTERED_SCHOOLS: 19,
    BASECAMP_ROOMS: 19,
    SCHOOL_LO_COUNT: 19,
    FIELD_ASSISTANT_JURY_COUNT: 2,

    /** Batas waktu tampil (dalam menit, dipakai di Juknis) */
    PERFORMANCE_TIME_LIMIT_MINUTES: '8 (SD/MI) / 12 (SMP/MTs)',

    /** Deskripsi unsur dewan juri */
    JURY_MEMBERS: '6 Dewan Juri Independen (unsur TNI, POLRI, dan Profesional: 3 Juri Arena 1 (SD) & 3 Juri Arena 2 (SMP))',

    /** Proporsi penilaian peleton & danton */
    SCORING_PROPORTIONS: {
        PBB_TEKNIK: 50,
        PBB_KEKOMPAKAN: 50,
        RATIO_LABEL: 'Sistem Coret 5 Predikat Baku (Paduan Kebenaran Teknik & Kekompakan)',
        SCORE_RANGE: 'Rentang Nilai: 50 s.d. 80 / 85 / 90 Poin (Sesuai Tingkat Kesulitan)',
        DANTON: {
            MATERI: 35,
            SUARA: 25,
            SIKAP: 20,
            LAPANGAN: 20,
        },
    },

    SD: {
        TARGET_PLATOONS: 18,
        TOTAL_PERSONNEL_LABEL: 'Total: 25 Personil',
        ARENA_NAME: 'Arena 1 (Lapangan Basket Kampus Terpadu Sedayu)',
        ARENA_SIZE: '25m \u00D7 14m',
        ARENA_WIDTH_LABEL: '25 METER',
        ARENA_HEIGHT_LABEL: '14m',
        DURATION_LABEL: 'Durasi Max: 8 Menit',
        SUBSTITUTION_LABEL: 'Di antara Gerakan No. 16 & 17 (Saat Materi Bubar)',
        ARENA_SPEC_LABEL: 'Ukuran Pos 25 \u00D7 14 Meter \u2013 Waktu 8 Menit',
        MATERI_URL: 'https://drive.google.com/file/d/10ok02901aIjpoHAvWdanzMK5aW9cx3Js/view?usp=sharing',
    },
    SMP: {
        TARGET_PLATOONS: 18,
        TOTAL_PERSONNEL_LABEL: 'Total: 25 Personil',
        ARENA_NAME: 'Arena 2 (Pelataran Embung Kampus Terpadu Sedayu)',
        ARENA_SIZE: '26m \u00D7 15m',
        ARENA_WIDTH_LABEL: '26 METER',
        ARENA_HEIGHT_LABEL: '15m',
        DURATION_LABEL: 'Durasi Max: 12 Menit',
        SUBSTITUTION_LABEL: 'Di antara Gerakan No. 19 & 20 (Saat Materi Bubar)',
        ARENA_SPEC_LABEL: 'Ukuran Pos 26 \u00D7 15 Meter \u2013 Waktu 12 Menit',
        MATERI_URL: 'https://drive.google.com/file/d/1YLVhlAGhLN2L0iwgkq5bM6WqJsgdrbjV/view?usp=sharing',
    },
};

// ---------------------------------------------------------------------------
// ACHIEVEMENTS – prestasi panitia (tampil sebagai badge)
// ---------------------------------------------------------------------------
export const ACHIEVEMENTS = [
    '\uD83C\uDFC6 Juara Umum LBB Manggala Bhakti (2025)',
    '\uD83C\uDFC6 Juara Umum LKBB Bela Negara (2025)',
    '\uD83C\uDFC6 Juara Umum LBB Pembangunan (2026)',
    '\uD83C\uDFC6 Juara Umum LBB Kota Yogyakarta (2026)',
];

// ---------------------------------------------------------------------------
// REGISTRATION – portal & prosedur pendaftaran
// ---------------------------------------------------------------------------
export const REGISTRATION = {
    /** URL portal pendaftaran online */
    PORTAL_URL: 'https://lbb.tontimuallimin.com/',

    /** Nama domain yang tampil di UI */
    PORTAL_NAME: 'lbb.tontimuallimin.com',
};

// ---------------------------------------------------------------------------
// PAYMENT – data rekening & biaya
// ---------------------------------------------------------------------------
export const PAYMENT = {
    /** Nomor rekening – dipakai copy to clipboard & FAQ */
    ACCOUNT_NUMBER: '2600051817',

    ACCOUNT_NAME: 'ADMISI HUMAS DAN KERJA SAMA',
    ACCOUNT_HOLDER: 'ADMISI HUMAS DAN KERJA SAMA',
    BANK_NAME: 'BSI (Bank Syariah Indonesia)',

    /** Teks biaya yang tampil di UI (tanpa "Rp") */
    FEE_DISPLAY: '400.108',

    /** Gelombang aktif yang berlaku untuk seluruh pendaftar */
    ACTIVE_WAVE: 2,

    /** Kode unik transfer */
    UNIQUE_CODE: '108',

    /** Daftar gelombang / tier biaya pendaftaran */
    FEE_TIERS: [
        {
            wave: 2,
            name: 'Gelombang 2 (s.d. Kuota Penuh)',
            amount: '400.000',
            amountWithCode: '400.108',
            label: 'Berlaku untuk seluruh pendaftar hingga kuota penuh',
            endDate: null,
        },
    ],

    /** Teks biaya lengkap untuk FAQ */
    FEE_FULL: 'Rp 400.000,- / peleton (Tarif Gelombang 2 — berlaku untuk seluruh pendaftar hingga kuota penuh). Setiap pembayaran wajib menggunakan kode unik 108 (1 peleton: Rp400.108,-; 2 peleton: Rp800.108,-).',

    /** Keterangan format berita transfer */
    TRANSFER_NOTE_FORMAT: 'NAMA SEKOLAH_JUMLAH PELETON',

    REFUNDABLE: false,
};

// ---------------------------------------------------------------------------
// DOWNLOADS – daftar file yang dapat diunduh
// ---------------------------------------------------------------------------
export const DOWNLOADS = [
    {
        id: 'juknis',
        title: 'Petunjuk Teknis Lapangan (Juknis)',
        description: 'Dokumen panduan teknis resmi pelaksanaan LBB Mu\'allimin 2027 yang memuat ketentuan lomba, alur kronologis arena, materi urutan PBB baku murni sesuai Perpang TNI No. 57 & 58 Tahun 2018.',
        size: 'PDF · 1,5 MB',
        type: 'DOKUMEN RESMI (PDF)',
        url: '/juknis-lbb-muallimin-2027-revisi-operasional-20261229.pdf',
        badge: 'Wajib Unduh',
        featured: true,
        icon: 'BookOpen',
        colorScheme: 'blue',
    },
    {
        id: 'juknis-penilaian',
        title: 'Petunjuk Teknis Penilaian & Kejuaraan',
        description: 'Regulasi baku Dewan Juri (Sistem 5 Predikat Baku KS, K, C, B, BS), kriteria Danton (4 aspek), akumulasi Juara Umum & tie-breaker resmi, transparansi rolling release Gmail, serta tabel penalti resmi.',
        size: 'PDF · 1,5 MB',
        type: 'REGULASI JURI',
        url: '/juknis-lbb-muallimin-2027-revisi-operasional-20261229.pdf',
        badge: 'Penilaian Resmi',
        featured: false,
        icon: 'Award',
        colorScheme: 'amber',
    },
    {
        id: 'materi-sd',
        title: 'Materi Lomba SD / MI 2027',
        description: 'Urutan gerakan resmi materi PBB tingkat SD/MI sederajat sesuai regulasi resmi.',
        size: 'Google Drive / PDF',
        type: 'DOKUMEN RESMI (PDF)',
        url: 'https://drive.google.com/file/d/10ok02901aIjpoHAvWdanzMK5aW9cx3Js/view?usp=sharing',
        badge: 'Materi SD',
        featured: false,
        icon: 'BookOpen',
        colorScheme: 'red',
    },
    {
        id: 'materi-smp',
        title: 'Materi Lomba SMP / MTs 2027',
        description: 'Urutan gerakan resmi materi PBB tingkat SMP/MTs sederajat sesuai regulasi resmi.',
        size: 'Google Drive / PDF',
        type: 'DOKUMEN RESMI (PDF)',
        url: 'https://drive.google.com/file/d/1YLVhlAGhLN2L0iwgkq5bM6WqJsgdrbjV/view?usp=sharing',
        badge: 'Materi SMP',
        featured: false,
        icon: 'BookOpen',
        colorScheme: 'blue',
    },
    {
        id: 'tatib',
        title: 'Tata Tertib Peserta & Official',
        description: 'Peraturan tata tertib, hak & kewajiban peserta, pembina, serta official selama berada di lokasi perlombaan Kampus Terpadu Sedayu.',
        size: 'Google Docs / PDF',
        type: 'DOCS / PDF',
        url: 'https://docs.google.com/document/d/1rkVVB0XgycFRQgx8N4Zs7K6LB6T2J0cjYTtmALxpDzM/edit?usp=sharing',
        badge: 'Regulasi',
        featured: false,
        icon: 'Shield',
        colorScheme: 'red',
    },
    {
        id: 'denah',
        title: 'Denah Area Perlombaan 2027',
        description: 'Peta tata letak arena pos lomba SD & SMP, Daerah Persiapan (DP), basecamp peserta, panggung upacara, pos kesehatan, dan fasilitas kampus.',
        size: 'Gambar HD PNG',
        type: 'PNG / GAMBAR',
        url: '/denah-lbb-muallimin-2027.png',
        badge: 'Denah Lokasi',
        featured: false,
        icon: 'MapPin',
        colorScheme: 'yellow',
    },
];

// ---------------------------------------------------------------------------
// CONTACT – kontak panitia
// ---------------------------------------------------------------------------
export const CONTACT = {
    EMAIL: 'lbb@tontimuallimin.com',
    EMAIL_HREF: 'mailto:lbb@tontimuallimin.com',
    PHONE_DISPLAY: '0819-4749-1505',

    /** WhatsApp Helpdesk Resmi */
    HELPDESK: {
        NAME: "Admin Tonti Mu'allimin",
        PHONE_DISPLAY: '0819-4749-1505',
        WA_URL: 'https://wa.me/6281947491505',
    },

    /** URL tombol WA mengambang (FAB) */
    WA_FAB_URL: 'https://wa.me/6281947491505',

    /** Portal resmi informasi & pendaftaran */
    PORTAL_URL: 'https://lbb.tontimuallimin.com/',
    PORTAL_DISPLAY: 'lbb.tontimuallimin.com',

    /** Daftar contact person panitia */
    PERSONS: [
        {
            NAME: "Admin Tonti Mu'allimin",
            SHORT_NAME: 'Helpdesk Resmi',
            PHONE_DISPLAY: '0819-4749-1505',
            WA_URL: 'https://wa.me/6281947491505',
        },
    ],
};

// ---------------------------------------------------------------------------
// SOCIAL – link & handle media sosial
// ---------------------------------------------------------------------------
export const SOCIAL = {
    INSTAGRAM_URL: 'https://www.instagram.com/lbbmuin/',
    INSTAGRAM_MUALLIMIN_URL: 'https://www.instagram.com/mualliminjogja/',
    YOUTUBE_URL: '#',
    TIKTOK_URL: 'https://www.tiktok.com/@tontimuallimin',

    /** Handle Instagram resmi event */
    INSTAGRAM_HANDLE: '@lbbmuin',

    /** Handle TikTok resmi */
    TIKTOK_HANDLE: '@tontimuallimin',

    /** Teks gabungan handle yang ditampilkan di info section */
    HANDLES_DISPLAY: '@lbbmuin • @mualliminjogja • @tontimuallimin',
};

// ---------------------------------------------------------------------------
// NAVBAR – perilaku navigasi saat scroll
// ---------------------------------------------------------------------------
export const NAVBAR = {
    SCROLL_SOLID_THRESHOLD: 20,
    STICKY_CTA_THRESHOLD: 600,
};

// ---------------------------------------------------------------------------
// CLIPBOARD – tombol salin nomor rekening
// ---------------------------------------------------------------------------
export const CLIPBOARD = {
    RESET_DELAY_MS: 2000,
};

// ---------------------------------------------------------------------------
// SCORING – bobot penilaian & rubrik standar LKBB Baratasetra (K / C / B / BS)
// ---------------------------------------------------------------------------
export const SCORING = {
    PLATOON_TECHNIQUE_PCT: 50,
    PLATOON_COHESION_PCT: 50,
    PLATOON_RATIO: 'Sistem Coret 5 Predikat Baku (Paduan Kebenaran Teknik & Kekompakan)',
    SCORE_RANGE_PELETON: '50 s.d. 80 / 85 / 90 Poin (Sesuai Tingkat Kesulitan)',
    DANTON_MASTERY_PCT: 35,
    DANTON_VOICE_PCT: 25,
    DANTON_ATTITUDE_PCT: 20,
    DANTON_FIELD_PCT: 20,
    SCORE_RANGE_LABEL: 'Rubrik Skala KS / K / C / B / BS Berjenjang',
};

/** Kategori Predikat Mutu Sesuai Tampilan Standar Simpaskor / LKBB */
export const RUBRIC_GRADES = [
    {
        key: 'KS',
        label: 'KURANG SEKALI',
        shortLabel: 'KS',
        headerBg: 'bg-rose-900',
        headerText: 'text-white',
        colBg: 'bg-rose-500/10 dark:bg-rose-950/20',
        border: 'border-rose-500/30',
        activeBtn: 'bg-rose-700 text-white shadow-md shadow-rose-700/40 ring-2 ring-rose-400',
        inactiveBtn: 'bg-rose-950/40 text-rose-300 hover:bg-rose-700 hover:text-white border border-rose-500/30',
        color: 'text-rose-400 bg-rose-950/60 border-rose-500/40'
    },
    {
        key: 'K',
        label: 'KURANG',
        shortLabel: 'K',
        headerBg: 'bg-red-600',
        headerText: 'text-white',
        colBg: 'bg-red-500/10 dark:bg-red-950/20',
        border: 'border-red-500/30',
        activeBtn: 'bg-red-600 text-white shadow-md shadow-red-600/40 ring-2 ring-red-400',
        inactiveBtn: 'bg-red-950/40 text-red-300 hover:bg-red-600 hover:text-white border border-red-500/30',
        color: 'text-red-400 bg-red-950/60 border-red-500/40'
    },
    {
        key: 'C',
        label: 'CUKUP',
        shortLabel: 'C',
        headerBg: 'bg-amber-500',
        headerText: 'text-slate-950 font-black',
        colBg: 'bg-amber-500/10 dark:bg-amber-950/20',
        border: 'border-amber-500/30',
        activeBtn: 'bg-amber-500 text-slate-950 font-black shadow-md shadow-amber-500/40 ring-2 ring-amber-300',
        inactiveBtn: 'bg-amber-950/40 text-amber-300 hover:bg-amber-500 hover:text-slate-950 border border-amber-500/30',
        color: 'text-amber-400 bg-amber-950/60 border-amber-500/40'
    },
    {
        key: 'B',
        label: 'BAIK',
        shortLabel: 'B',
        headerBg: 'bg-emerald-600',
        headerText: 'text-white',
        colBg: 'bg-emerald-500/10 dark:bg-emerald-950/20',
        border: 'border-emerald-500/30',
        activeBtn: 'bg-emerald-600 text-white shadow-md shadow-emerald-600/40 ring-2 ring-emerald-400',
        inactiveBtn: 'bg-emerald-950/40 text-emerald-300 hover:bg-emerald-600 hover:text-white border border-emerald-500/30',
        color: 'text-emerald-400 bg-emerald-950/60 border-emerald-500/40'
    },
    {
        key: 'BS',
        label: 'BAIK SEKALI',
        shortLabel: 'BS',
        headerBg: 'bg-blue-600',
        headerText: 'text-white',
        colBg: 'bg-blue-500/10 dark:bg-blue-950/20',
        border: 'border-blue-500/30',
        activeBtn: 'bg-blue-600 text-white shadow-md shadow-blue-600/40 ring-2 ring-blue-400',
        inactiveBtn: 'bg-blue-950/40 text-blue-300 hover:bg-blue-600 hover:text-white border border-blue-500/30',
        color: 'text-blue-400 bg-blue-950/60 border-blue-500/40'
    },
];

/**
 * Rentang Skala Nilai Standar Baratasetra:
 * - Ditempat Dasar (4-10): [4, 5, 6, 7, 8, 9, 10]
 * - Berpindah Tempat (8-19): [8, 10, 12, 14, 16, 18, 19]
 * - Berjalan Biasa (10-27): [10, 13, 16, 19, 22, 25, 27]
 * - Berjalan Dinamis / Kompleks (12-29): [12, 15, 18, 21, 24, 27, 29]
 * - Parade Kerapian Khusus (12-30): [12, 15, 18, 21, 24, 27, 30]
 */
/**
 * Sebaran Nilai Standar Juknis Penilaian LBB Mu'allimin 2027 (Bab A Angka 2 & 3)
 * Sistem Coret 5 Predikat Baku (11 Opsi Nilai per Baris): KS (1 opsi), K (3 opsi), C (3 opsi), B (3 opsi), BS (1 opsi)
 * - Gerakan Sederhana (50 s.d. 80 Poin): KS (50) | K (53 - 56 - 59) | C (62 - 65 - 68) | B (71 - 74 - 77) | BS (80)
 * - Gerakan Menengah (50 s.d. 85 Poin): KS (50) | K (53 - 57 - 60) | C (64 - 67 - 71) | B (74 - 78 - 81) | BS (85)
 * - Gerakan Kompleks & Danton (50 s.d. 90 Poin): KS (50) | K (54 - 58 - 62) | C (66 - 70 - 74) | B (78 - 82 - 86) | BS (90)
 */
export const RUBRIC_SCALE_TEMPLATES = {
    SEDERHANA: [
        { grade: 'KS', val: 50 },
        { grade: 'K', val: 53 }, { grade: 'K', val: 56 }, { grade: 'K', val: 59 },
        { grade: 'C', val: 62 }, { grade: 'C', val: 65 }, { grade: 'C', val: 68 },
        { grade: 'B', val: 71 }, { grade: 'B', val: 74 }, { grade: 'B', val: 77 },
        { grade: 'BS', val: 80 }
    ],
    MENENGAH: [
        { grade: 'KS', val: 50 },
        { grade: 'K', val: 53 }, { grade: 'K', val: 57 }, { grade: 'K', val: 60 },
        { grade: 'C', val: 64 }, { grade: 'C', val: 67 }, { grade: 'C', val: 71 },
        { grade: 'B', val: 74 }, { grade: 'B', val: 78 }, { grade: 'B', val: 81 },
        { grade: 'BS', val: 85 }
    ],
    KOMPLEKS: [
        { grade: 'KS', val: 50 },
        { grade: 'K', val: 54 }, { grade: 'K', val: 58 }, { grade: 'K', val: 62 },
        { grade: 'C', val: 66 }, { grade: 'C', val: 70 }, { grade: 'C', val: 74 },
        { grade: 'B', val: 78 }, { grade: 'B', val: 82 }, { grade: 'B', val: 86 },
        { grade: 'BS', val: 90 }
    ],
    // Aliases for compatibility
    DITEMPAT: [
        { grade: 'KS', val: 50 },
        { grade: 'K', val: 53 }, { grade: 'K', val: 56 }, { grade: 'K', val: 59 },
        { grade: 'C', val: 62 }, { grade: 'C', val: 65 }, { grade: 'C', val: 68 },
        { grade: 'B', val: 71 }, { grade: 'B', val: 74 }, { grade: 'B', val: 77 },
        { grade: 'BS', val: 80 }
    ],
    BERPINDAH: [
        { grade: 'KS', val: 50 },
        { grade: 'K', val: 53 }, { grade: 'K', val: 57 }, { grade: 'K', val: 60 },
        { grade: 'C', val: 64 }, { grade: 'C', val: 67 }, { grade: 'C', val: 71 },
        { grade: 'B', val: 74 }, { grade: 'B', val: 78 }, { grade: 'B', val: 81 },
        { grade: 'BS', val: 85 }
    ],
    BERJALAN: [
        { grade: 'KS', val: 50 },
        { grade: 'K', val: 54 }, { grade: 'K', val: 58 }, { grade: 'K', val: 62 },
        { grade: 'C', val: 66 }, { grade: 'C', val: 70 }, { grade: 'C', val: 74 },
        { grade: 'B', val: 78 }, { grade: 'B', val: 82 }, { grade: 'B', val: 86 },
        { grade: 'BS', val: 90 }
    ],
    BERJALAN_KOMPLEKS: [
        { grade: 'KS', val: 50 },
        { grade: 'K', val: 54 }, { grade: 'K', val: 58 }, { grade: 'K', val: 62 },
        { grade: 'C', val: 66 }, { grade: 'C', val: 70 }, { grade: 'C', val: 74 },
        { grade: 'B', val: 78 }, { grade: 'B', val: 82 }, { grade: 'B', val: 86 },
        { grade: 'BS', val: 90 }
    ],
    KERAPIAN_PARADE: [
        { grade: 'KS', val: 50 },
        { grade: 'K', val: 54 }, { grade: 'K', val: 58 }, { grade: 'K', val: 62 },
        { grade: 'C', val: 66 }, { grade: 'C', val: 70 }, { grade: 'C', val: 74 },
        { grade: 'B', val: 78 }, { grade: 'B', val: 82 }, { grade: 'B', val: 86 },
        { grade: 'BS', val: 90 }
    ],
    BUBAR_BERKUMPUL: [
        { grade: 'KS', val: 50 },
        { grade: 'K', val: 53 }, { grade: 'K', val: 57 }, { grade: 'K', val: 60 },
        { grade: 'C', val: 64 }, { grade: 'C', val: 67 }, { grade: 'C', val: 71 },
        { grade: 'B', val: 74 }, { grade: 'B', val: 78 }, { grade: 'B', val: 81 },
        { grade: 'BS', val: 85 }
    ],
    DANTON_UMUM: [
        { grade: 'KS', val: 50 },
        { grade: 'K', val: 54 }, { grade: 'K', val: 58 }, { grade: 'K', val: 62 },
        { grade: 'C', val: 66 }, { grade: 'C', val: 70 }, { grade: 'C', val: 74 },
        { grade: 'B', val: 78 }, { grade: 'B', val: 82 }, { grade: 'B', val: 86 },
        { grade: 'BS', val: 90 }
    ],
};

/** Kriteria Penilaian Komandan Pasukan (Danton) Resmi (Bab A Angka 3.b Juknis) */
export const DANTON_CRITERIA = [
    { id: 'materi', name: 'Penguasaan Materi Lomba', weight: 0.35, weightPercent: '35%', defaultScore: 78 },
    { id: 'vokal', name: 'Kualitas Suara / Vokal', weight: 0.25, weightPercent: '25%', defaultScore: 78 },
    { id: 'sikap', name: 'Sikap & Pelaporan', weight: 0.20, weightPercent: '20%', defaultScore: 78 },
    { id: 'lapangan', name: 'Penguasaan Lapangan', weight: 0.20, weightPercent: '20%', defaultScore: 78 },
];

export const DANTON_SCALE = [
    { grade: 'KS', val: 50 },
    { grade: 'K', val: 54 }, { grade: 'K', val: 58 }, { grade: 'K', val: 62 },
    { grade: 'C', val: 66 }, { grade: 'C', val: 70 }, { grade: 'C', val: 74 },
    { grade: 'B', val: 78 }, { grade: 'B', val: 82 }, { grade: 'B', val: 86 },
    { grade: 'BS', val: 90 }
];

/** Helper untuk menentukan tingkat kesulitan gerakan (Sederhana / Menengah / Kompleks) */
export function getScaleTemplateForMaterial(materiText) {
    const lower = (materiText || '').toLowerCase();
    if (
        lower.includes('periksa kerapian') ||
        lower.includes('langkah tegap') ||
        lower.includes('hormat kanan') ||
        lower.includes('melintang') ||
        lower.includes('haluan') ||
        lower.includes('2x belok') ||
        lower.includes('lari') ||
        lower.includes('ganti langkah')
    ) {
        return 'KOMPLEKS';
    }
    if (
        lower.includes('langkah biasa') ||
        lower.includes('langkah ke') ||
        lower.includes('buka barisan') ||
        lower.includes('tutup barisan') ||
        lower.includes('bubar') ||
        lower.includes('berkumpul') ||
        lower.includes('berhimpun') ||
        lower.includes('langkah perlahan') ||
        lower.includes('maju') ||
        lower.includes('– hadap') ||
        lower.includes('– balik')
    ) {
        return 'MENENGAH';
    }
    return 'SEDERHANA';
}

/**
 * Helper memecah materi gerakan perlombaan menjadi sub-gerakan sah:
 * 1. Aba-aba pembuka & penutup (Penghormatan & Laporan) tetap 1 baris utuh.
 * 2. Berhimpun - Selesai tetap 1 baris utuh.
 * 3. Semua gerakan "Henti" digabungkan dalam 1 baris di gerakan sebelumnya.
 */
export function splitMaterialMovements(materiText) {
    const trimmed = (materiText || '').trim();
    if (!trimmed) return [];

    // Ketentuan khusus: Pembuka, Penutup, dan Berhimpun tetap 1 baris utuh
    if (
        /penghormatan.*laporan|laporan.*penghormatan/i.test(trimmed) ||
        /berhimpun.*selesai/i.test(trimmed)
    ) {
        return [trimmed];
    }

    // Pemisah en-dash, em-dash, atau tanda hubung berspasi
    const rawParts = trimmed.split(/\s*[\u2013\u2014]\s*|\s+-\s+/).map(s => s.trim()).filter(Boolean);

    // Semua gerakan 'Henti' ikut dalam 1 baris di gerakan sebelumnya
    const merged = [];
    for (let i = 0; i < rawParts.length; i++) {
        const part = rawParts[i];
        if (/^henti$/i.test(part) && merged.length > 0) {
            merged[merged.length - 1] = `${merged[merged.length - 1]} \u2013 ${part}`;
        } else {
            merged.push(part);
        }
    }

    return merged.length > 0 ? merged : [trimmed];
}

/**
 * Parser daftar materi lomba lengkap dengan metadata sub-gerakan dan skala rubrik
 */
export function parseMaterialsList(materialsList = []) {
    return (materialsList || []).map((materiText, originalIndex) => {
        const parts = splitMaterialMovements(materiText);
        const number = originalIndex + 1;
        const movements = parts.map((name, subIndex) => {
            const templateKey = getScaleTemplateForMaterial(name);
            const template = RUBRIC_SCALE_TEMPLATES[templateKey] || RUBRIC_SCALE_TEMPLATES.SEDERHANA;
            return {
                originalIndex,
                subIndex,
                key: `${originalIndex}_${subIndex}`,
                name,
                templateKey,
                template,
            };
        });

        return {
            originalIndex,
            number,
            rawText: materiText,
            isMulti: movements.length > 1,
            movements,
        };
    });
}


// ---------------------------------------------------------------------------
// PENALTIES – daftar sanksi & pengurangan nilai resmi (Bab H Juknis Lapangan & Tatib)
// ---------------------------------------------------------------------------
export const PENALTIES = [
    {
        label: 'Tidak ikut Upacara Pembukaan (Urutan 6 s.d. 10)',
        value: '-150 Poin (Nilai Peleton)',
        desc: 'Urutan tampil 6 s.d. 10 (SD-131, 133, 135, 137 & SMP-242, 244, 246, 248, 260) wajib hadir 1 Danton + 15 Anggota (5 trio lengkap) mengenakan seragam lomba.',
    },
    {
        label: 'Keterlambatan Upacara Pembukaan',
        value: '-50 Poin / kelipatan 5 menit (Nilai Peleton)',
        desc: 'Dikenakan per kelipatan 5 menit keterlambatan memasuki barisan upacara pembukaan (maks. toleransi 15 menit).',
    },
    {
        label: 'Keterlambatan Hadir di DP 1 (3x Panggilan Berturut-turut Interval 2 Menit)',
        value: '-100 Poin & Urutan Paling Akhir',
        desc: 'Tidak hadir di DP 1 setelah 3x pemanggilan resmi interval 2 menit. Urutan tampil digeser paling akhir. Jika tetap tidak hadir tanpa konfirmasi sah = Diskualifikasi.',
    },
    {
        label: 'Jumlah Personel Kurang dari Ketentuan Minimal (< 22 Orang Tampil)',
        value: '-75 Poin Tetap (Nilai Peleton)',
        desc: 'Peleton memasuki arena dengan jumlah personel kurang dari 22 orang (1 Komandan Peleton dan 21 Anggota Inti), diberlakukan terhadap Nilai Peleton. Anggota yang dievakuasi medis saat penampilan berlangsung tidak dikenai penalti pengurangan personel.',
    },
    {
        label: 'Kelebihan Durasi Waktu Tampil (SD > 8 Menit, SMP > 12 Menit)',
        value: '-20 Poin (Nilai Peleton)',
        desc: '-20 Poin per rentang 1 s.d. 30 detik kelebihan waktu dan kelipatannya, diberlakukan terhadap Nilai Peleton.',
    },
    {
        label: 'Pelanggaran Garis Batas Arena Luar oleh Anggota Peleton',
        value: '-50 Poin / kejadian (Nilai Peleton)',
        desc: '-50 Poin per kejadian (menginjak atau keluar garis pembatas arena), diberlakukan terhadap Nilai Peleton.',
    },
    {
        label: 'Pelanggaran Garis Kotak Danton 1,5 x 1,5 Meter oleh Komandan',
        value: '-10 Poin / kejadian (Nilai Komandan Peleton)',
        desc: '-10 Poin per kejadian (menginjak atau keluar garis kotak selama memimpin materi), diberlakukan terhadap Nilai Komandan Peleton.',
    },
    {
        label: 'Gerakan Terlewat / Tidak Urut',
        value: 'Nilai Minimal (50) / Nilai 0 (Penguasaan Materi Danton)',
        desc: 'Gerakan terlewat namun dilakukan kemudian = Nilai Minimal (50); tidak dilakukan sama sekali = Nilai 0. Mengurangi akumulasi nilai Penguasaan Materi Danton.',
    },
    {
        label: 'Gerakan Berangkai Terputus (Tanda Garis Penghubung -)',
        value: 'Nilai Minimal (50) & Potong Penguasaan Materi Danton',
        desc: 'Diberi Nilai Minimal (50) untuk materi bersangkutan dan memotong nilai Penguasaan Materi Danton.',
    },
    {
        label: 'Pelanggaran Kebersihan & Ketertiban Basecamp / Kerusakan Sarpras',
        value: '-150 Poin (Nilai Peleton)',
        desc: '-150 Poin diberlakukan terhadap Nilai Peleton jika basecamp ditinggalkan kotor atau sampah tidak diserahkan ke Pos Checkout. Kerusakan fisik sarpras wajib diganti rugi penuh + denda perbaikan Rp 500.000,- (Pasal 14 Tatib & Bab C.8).',
    },
    {
        label: 'Pelanggaran Kawasan Tanpa Rokok & Vape di Lingkungan Madrasah',
        value: '-75 Poin (Nilai Peleton)',
        desc: 'Pelanggaran terang-terangan di ruang basecamp atau yang melibatkan personel kontingen setelah diberikan teguran dikenai penalti sebesar -75 poin terhadap nilai Peleton sesuai Pasal 9 Tata Tertib Peserta.',
    },
    {
        label: 'Yel-Yel / Teriakan yang Mengganggu Jalannya Perlombaan',
        value: 'Peringatan 1-2 & -50 Poin ke-3 dst (Nilai Peleton)',
        desc: 'Pelanggaran ke-1 dan ke-2 diberikan Peringatan Lisan oleh Panitia Lapangan; pelanggaran ketiga dan setiap pelanggaran berikutnya dikenai penalti -50 poin terhadap Nilai Peleton untuk setiap kejadian. Pelanggaran sengaja, berulang, atau berat dapat langsung dikenai penalti tanpa peringatan awal. Penalti akibat kegaduhan suporter dibebankan terhadap Nilai Peleton (Pasal 9 Tatib & Bab C.10).',
    },
    {
        label: 'Penggunaan Gerakan Penyesuaian',
        value: '0 Poin (Bebas Kuota / Bebas Penalti)',
        desc: 'Tidak dibatasi kuota (0 Poin / Bebas Penalti), namun efektivitas dan kepatutannya dinilai secara kualitatif pada aspek Penguasaan Lapangan Komandan Peleton.',
    },
    {
        label: 'Atribut Terlepas / Terjatuh di Arena',
        value: '0 Poin (TIDAK DIKENAKAN PENALTI)',
        desc: 'Atribut peserta (topi/peci, dasi, pin, sabuk, sarung tangan, dll.) terjatuh TIDAK dipotong nilai (0 poin). Peleton dilarang memungut hingga keluar arena.',
    },
];

// ---------------------------------------------------------------------------
// PRIZES – penghargaan & piala bergilir (Pasal 11 Tata Tertib & Juknis)
// ---------------------------------------------------------------------------
export const PRIZES = {
    TOTAL_LABEL:           'Trofi Juara, Uang Pembinaan & Piagam Penghargaan',
    ROLLING_TROPHY_TITLE:  'Piala Bergilir Juara Umum',
    ROLLING_TROPHY_SD:     'Piala Bergilir Juara Umum Tingkat SD/MI Sederajat',
    ROLLING_TROPHY_SMP:    'Piala Bergilir Juara Umum Tingkat SMP/MTs Sederajat',
    TOTAL_CASH_PRIZE:      9600000,
    TOTAL_TROPHIES: 20,
    TROPHIES_PER_LEVEL: 10,
    CASH_AWARD_COUNT: 8,
    POINTS_CHAMPIONSHIP: [
        { rank: 'Juara 1 Peleton', points: 10 },
        { rank: 'Juara 2 Peleton', points: 3 },
        { rank: 'Juara 3 Peleton', points: 1 },
        { rank: 'Juara 1 Komandan Terbaik', points: 5 },
        { rank: 'Juara 2 Komandan Terbaik', points: 2 },
        { rank: 'Juara 3 Komandan Terbaik', points: 1 },
    ],
};

// ---------------------------------------------------------------------------
// MATERIALS – daftar gerakan materi lomba resmi (Perpang TNI No. 58 & 57 Th 2018 & No. 45 Th 2014)
// ---------------------------------------------------------------------------
export const MATERIALS = {
    SD: [
        'Penghormatan Dewan Juri(Aba-aba Pelaksanaan Waktu Dimulai) \u2013 Laporan Pembuka',
        'Istirahat Di Tempat',
        'Periksa Kerapian(Parade) \u2013 Sikap Sempurna',
        'Setengah Lengan Lencang Kanan',
        'Balik Kanan',
        'Lencang Kiri',
        'Hitung(Bersaf) \u2013 Hadap Kiri',
        'Buka Barisan',
        'Hadap Serong Kiri \u2013 Balik Kanan',
        '3 Langkah Ke Depan \u2013 Hadap Kanan',
        '4 Langkah Ke Belakang \u2013 Hadap Serong Kiri',
        'Tutup Barisan',
        'Lencang Depan',
        'Hitung(Berbanjar)',
        'Hadap Kanan',
        'Bubar',
        'Berkumpul(Berbanjar) \u2013 Sikap Sempurna',
        'Langkah Biasa(Dari Posisi Berhenti)',
        'Tiap-tiap Banjar 2X Belok Kiri',
        'Langkah Tegap(Dari Posisi Langkah Biasa)',
        'Hormat Kanan \u2013 Jalan Di Tempat \u2013 Henti',
        'Tiap-tiap Banjar 2X Belok Kanan(Dari Posisi Berhenti)',
        'Melintang Kanan(Berjalan ke Berjalan) \u2013 Maju Jalan \u2013 Henti',
        'Balik Kanan Maju \u2013 Haluan Kanan(Berjalan ke Berhenti) \u2013 Henti',
        'Untuk Perhatian, Istirahat di Tempat** \u2013 Sikap Sempurna',
        'Laporan Penutup \u2013 Penghormatan Dewan Juri(Aba-aba Pelaksanaan Waktu Berakhir)',
    ],
    SMP: [
        'Penghormatan Dewan Juri(Aba-aba Pelaksanaan Waktu Dimulai) \u2013 Laporan Pembuka',
        'Hadap Kanan Maju(Dari Posisi Berhenti)',
        'Melintang Kanan(Berjalan ke Berhenti) \u2013 Henti \u2013 Balik Kanan',
        'Langkah Tegap \u2013 Haluan Kanan(Berjalan ke Berhenti) \u2013 Henti',
        'Hadap Kiri Maju(Dari Posisi Berhenti) \u2013 Tiap-tiap Banjar 2X Belok Kanan',
        'Balik Kanan Maju(Dari Posisi Berjalan) \u2013 Ganti Langkah',
        '2X Belok Kiri',
        'Lari(Dari Langkah Biasa)',
        'Tiap-tiap Banjar 2X Belok Kanan(Berlari ke Berlari)',
        'Langkah Biasa',
        'Tiap-tiap Banjar 2X Belok Kiri \u2013 Hadap Serong Kiri Henti',
        'Lari(Dari Posisi Berhenti)',
        'Balik Kanan Lari Maju \u2013 Hadap Kiri Henti',
        'Hadap Serong Kiri Maju \u2013 2X Belok Kiri',
        'Langkah Tegap',
        'Hormat Kanan \u2013 Jalan di Tempat',
        'Tiap-tiap Banjar 2X Belok Kiri(Dari Jalan di Tempat)',
        'Langkah Perlahan(Dari Langkah Biasa) \u2013 Henti',
        'Hadap Kiri \u2013 Bubar',
        'Berhimpun** \u2013 Selesai',
        'Berkumpul(Bersaf) \u2013 Sikap Sempurna',
        'Setengah Lengan Lencang Kanan \u2013 Balik Kanan',
        'Lencang Kiri \u2013 Hitung',
        'Hadap Serong Kiri \u2013 3 Langkah Ke Depan',
        'Hadap Kanan \u2013 4 Langkah Ke Belakang',
        'Balik Kanan \u2013 Hadap Serong Kanan \u2013 Hadap Kiri',
        'Istirahat Di Tempat(Parade) \u2013 Periksa Kerapian(Parade) \u2013 Sikap Sempurna',
        'Laporan Penutup \u2013 Penghormatan Dewan Juri(Aba-aba Pelaksanaan Waktu Berakhir)',
    ],
};

// ---------------------------------------------------------------------------
// GOOGLE_AUTH – Konfigurasi Layanan Resmi Google Identity Services (GIS)
// ---------------------------------------------------------------------------
export const GOOGLE_AUTH = {
    /**
     * Google Cloud OAuth 2.0 Client ID resmi
     * Buat di: https://console.cloud.google.com/apis/credentials
     * Mendukung pembacaan dari environment variable VITE_GOOGLE_CLIENT_ID
     */
    CLIENT_ID: (typeof import.meta !== 'undefined' && import.meta.env?.VITE_GOOGLE_CLIENT_ID) || '587440262077-ms6nf4jopejuqre6f1pan5as2umlv2nr.apps.googleusercontent.com',
};

// ---------------------------------------------------------------------------
// JURY_POSTS – Konfigurasi Dewan Juri Resmi LBB Mu'allimin 2027 (Bab A.1)
// 6 Dewan Juri:
// - Arena 1 (Tingkat SD/MI): Juri 1 SD, Juri 2 SD, Juri 3 SD
// - Arena 2 (Tingkat SMP/MTs): Juri 1 SMP, Juri 2 SMP, Juri 3 SMP
// Setiap Dewan Juri menilai materi PBB Peleton dan Komandan (Danton) secara simultan.
// ---------------------------------------------------------------------------
export const JURY_ROLES = {
    juri1: {
        id: 'juri1',
        roleKey: 'dewan_juri_1',
        title: 'Juri 1',
        shortTitle: 'Juri 1',
        badge: 'Dewan Juri 1',
        description: 'Menilai materi PBB Peleton (Sistem 5 Predikat Baku) dan Komandan Peleton secara simultan.',
        defaultNameSD: 'Juri 1 SD',
        defaultNameSMP: 'Juri 1 SMP',
    },
    juri2: {
        id: 'juri2',
        roleKey: 'dewan_juri_2',
        title: 'Juri 2',
        shortTitle: 'Juri 2',
        badge: 'Dewan Juri 2',
        description: 'Menilai materi PBB Peleton (Sistem 5 Predikat Baku) dan Komandan Peleton secara simultan.',
        defaultNameSD: 'Juri 2 SD',
        defaultNameSMP: 'Juri 2 SMP',
    },
    juri3: {
        id: 'juri3',
        roleKey: 'dewan_juri_3',
        title: 'Juri 3',
        shortTitle: 'Juri 3',
        badge: 'Dewan Juri 3',
        description: 'Menilai materi PBB Peleton (Sistem 5 Predikat Baku) dan Komandan Peleton secara simultan.',
        defaultNameSD: 'Juri 3 SD',
        defaultNameSMP: 'Juri 3 SMP',
    },
    // Aliases for backwards compatibility
    teknik: {
        id: 'juri1',
        roleKey: 'dewan_juri_1',
        title: 'Juri 1',
        shortTitle: 'Juri 1',
        badge: 'Dewan Juri 1',
        defaultNameSD: 'Juri 1 SD',
        defaultNameSMP: 'Juri 1 SMP',
    },
    kekompakan: {
        id: 'juri2',
        roleKey: 'dewan_juri_2',
        title: 'Juri 2',
        shortTitle: 'Juri 2',
        badge: 'Dewan Juri 2',
        defaultNameSD: 'Juri 2 SD',
        defaultNameSMP: 'Juri 2 SMP',
    },
    komandan: {
        id: 'juri3',
        roleKey: 'dewan_juri_3',
        title: 'Juri 3',
        shortTitle: 'Juri 3',
        badge: 'Dewan Juri 3',
        defaultNameSD: 'Juri 3 SD',
        defaultNameSMP: 'Juri 3 SMP',
    }
};

export const JURY_POSTS = {
    pos1: {
        id: 'pos1',
        title: 'Juri 1',
        shortTitle: 'Juri 1',
        badge: 'Dewan Juri 1',
        defaultName: 'Juri 1',
        type: 'juri1',
    },
    pos2: {
        id: 'pos2',
        title: 'Juri 2',
        shortTitle: 'Juri 2',
        badge: 'Dewan Juri 2',
        defaultName: 'Juri 2',
        type: 'juri2',
    },
    pos3: {
        id: 'pos3',
        title: 'Juri 3',
        shortTitle: 'Juri 3',
        badge: 'Dewan Juri 3',
        defaultName: 'Juri 3',
        type: 'juri3',
    },
};

// ---------------------------------------------------------------------------
// STAGING_CONFIG – Konfigurasi Alur Registrasi Hari-H & Staging Lapangan
// Basecamp: Checkin (Scan QR, Titip KTP/SIM, 1 Dus Air, No Dada, Cocard, Karung Sampah)
//           Checkout (Cek Kebersihan Basecamp, Kumpul Sampah Pilah, Scan QR, Balikkan KTP/SIM)
// DP 1: Cek Foto & Kelengkapan Personel Menggunakan Tab/iPad
// DP 2: Ruang Tunggu Siap Tampil (Holding Area)
// Arena: Kotak Lomba Didampingi Hakim Garis & Timer
// ---------------------------------------------------------------------------
export const STAGING_CONFIG = {
    STAGES: [
        { id: 'waiting', label: 'Belum Check-in', shortLabel: 'Standby', color: 'slate', icon: 'Clock' },
        { id: 'basecamp', label: 'Basecamp Kontingen', shortLabel: 'Basecamp', color: 'teal', icon: 'Home' },
        { id: 'dp1', label: 'DP 1: Pengecekan Personel & Verifikasi Fisik', shortLabel: 'DP 1 (Verifikasi)', color: 'blue', icon: 'ClipboardCheck' },
        { id: 'dp2', label: 'DP 2: Ruang Tunggu Siap Tampil (Holding Area)', shortLabel: 'DP 2 (Siap Tampil)', color: 'amber', icon: 'ShieldCheck' },
        { id: 'arena', label: 'Kotak Lomba (Tampil)', shortLabel: 'Tampil', color: 'emerald', icon: 'Play' },
        { id: 'finished', label: 'Selesai Tampil', shortLabel: 'Selesai', color: 'purple', icon: 'CheckCircle2' },
        { id: 'checkout', label: 'Checkout Basecamp (Selesai Total)', shortLabel: 'Checkout', color: 'slate', icon: 'CheckCircle2' },
    ],
    DURATIONS: {
        SD: 8 * 60, // 8 menit dalam detik (480 detik)
        SMP: 12 * 60, // 12 menit dalam detik (720 detik)
    },
    WARNING_TIMES: {
        YELLOW_REMAINING: 60, // sisa 1 menit (sinyal peluit 1 kali panjang di menit ke-7/ke-11)
        RED_REMAINING: 0, // waktu habis (sinyal peluit 2 kali panjang di menit ke-8/ke-12)
    },
    PENALTY_OVERTIME_PER_30_SEC: 20,
};

// ---------------------------------------------------------------------------
// OFFICIAL_RAB – Master Anggaran Resmi (RAB LBB MU'ALLIMIN 2027.xlsx)
// ---------------------------------------------------------------------------
export const OFFICIAL_RAB = {
    TOTAL_INCOME: 63711450,
    TOTAL_EXPENSE: 63711450,
    BALANCE: 0,
    INCOME_ITEMS: [
        { no: 1, source: "Dana Subsidi Madrasah Mu'allimin Muhammadiyah Yogyakarta", volume: 1, unit: 'Paket', price: 15000000, total: 15000000 },
        { no: 2, source: "Target Sponsorship Kemitraan Eksternal", volume: 1, unit: 'Paket', price: 25211450, total: 25211450 },
        { no: 3, source: "Pendaftaran Gelombang 1 (18 Peleton SD & SMP)", volume: 18, unit: 'Peleton', price: 350000, total: 6300000 },
        { no: 4, source: "Pendaftaran Gelombang 2 (18 Peleton SD & SMP)", volume: 18, unit: 'Peleton', price: 400000, total: 7200000 },
        { no: 5, source: "Dana Usaha Panitia (Sewa Stand Bazar 20 Tenant UMKM)", volume: 20, unit: 'Stand', price: 500000, total: 10000000 },
    ],
    DIVISIONS: [
        {
            id: 'div-1',
            name: 'Kesekretariatan (Sekretaris & Bendahara)',
            subtotal: 1237500,
            items: [
                { item: 'Cetak & Penggandaan Proposal Kegiatan Resmi', volume: 15, unit: 'Bundel', price: 20000, total: 300000 },
                { item: 'Kertas HVS F4 & A4 (Administrasi & Penilaian)', volume: 10, unit: 'Rim', price: 45000, total: 450000 },
                { item: 'Amplop Surat Resmi Berstempel', volume: 5, unit: 'Pak', price: 37500, total: 187500 },
                { item: 'ATK Panitia (Pulpen, Map Folio, Stapler, Notes)', volume: 1, unit: 'Paket', price: 250000, total: 250000 },
                { item: 'Biaya Cetak Laporan Pertanggungjawaban (LPJ Final Hardcover)', volume: 5, unit: 'Bundel', price: 10000, total: 50000 },
            ],
        },
        {
            id: 'div-2',
            name: 'Divisi Acara',
            subtotal: 1400000,
            items: [
                { item: 'Fotokopi Rundown Acara (Hari-H, TM Juri, TM Peserta)', volume: 2000, unit: 'Lembar', price: 300, total: 600000 },
                { item: 'Perlengkapan Administrasi Pendaftaran & Undian Lotting Peleton', volume: 1, unit: 'Paket', price: 500000, total: 500000 },
                { item: 'Perlengkapan Tambahan Operasional Acara & Cue Card MC', volume: 1, unit: 'Paket', price: 300000, total: 300000 },
            ],
        },
        {
            id: 'div-3',
            name: 'Divisi Juri & Penilaian (6 Dewan Juri: TNI, Polri, Profesional/Sipil)',
            subtotal: 3020000,
            items: [
                { item: 'Honorarium 6 Dewan Juri (3 SD & 3 SMP)', volume: 6, unit: 'Orang', price: 350000, total: 2100000 },
                { item: 'Uang Transportasi TM Juri (Sabtu, 7 November 2026)', volume: 6, unit: 'Orang', price: 50000, total: 300000 },
                { item: 'Uang Transportasi Hari-H (Ahad, 24 Januari 2027)', volume: 6, unit: 'Orang', price: 50000, total: 300000 },
                { item: 'Cetak Formulir Rubrik Penilaian Resmi Juri (300 Lembar)', volume: 300, unit: 'Lembar', price: 300, total: 90000 },
                { item: 'Cetak Piagam Penghargaan Dewan Juri', volume: 6, unit: 'Lembar', price: 5000, total: 30000 },
                { item: 'Perlengkapan Juri (Papan Dada, Stopwatch, Peluit, ATK)', volume: 1, unit: 'Paket', price: 200000, total: 200000 },
            ],
        },
        {
            id: 'div-4',
            name: 'Divisi Teknis Lapangan (2 Arena: Basket & Embung)',
            subtotal: 4000000,
            items: [
                { item: 'Penyiapan Arena Lomba (Marking Cat Lapangan, Tali, Patok)', volume: 1, unit: 'Paket', price: 1500000, total: 1500000 },
                { item: 'Sewa / Pembuatan Meja Juri & Pos Perlombaan', volume: 3, unit: 'Unit', price: 500000, total: 1500000 },
                { item: 'Kebutuhan Teknis Pembersihan & Penataan Area Lapangan', volume: 1, unit: 'Paket', price: 1000000, total: 1000000 },
            ],
        },
        {
            id: 'div-5',
            name: 'Divisi Penghargaan & Medis',
            subtotal: 16470000,
            items: [
                { item: 'Piala Bergilir Juara Umum (SD/MI & SMP/MTs)', volume: 2, unit: 'Buah', price: 500000, total: 1000000 },
                { item: 'Piala Tetap Juara 1, 2, 3 Utama (SD & SMP)', volume: 6, unit: 'Set', price: 280000, total: 1680000 },
                { item: 'Piala Tetap Juara Harapan 1, 2, 3 (SD & SMP)', volume: 6, unit: 'Set', price: 280000, total: 1680000 },
                { item: 'Piala Danton Terbaik (SD & SMP)', volume: 6, unit: 'Buah', price: 280000, total: 1680000 },
                { item: 'Uang Pembinaan 8 Pemenang (Peleton I–III dan Danton I per jenjang)', volume: 1, unit: 'Paket', price: 9600000, total: 9600000 },
                { item: 'Cetak Papan Simbolis Juara (Ukuran 40 x 60 cm)', volume: 18, unit: 'Lembar', price: 10000, total: 180000 },
                { item: 'Obat-obatan Lapangan & Perlengkapan P3K Lengkap', volume: 1, unit: 'Paket', price: 50000, total: 50000 },
                { item: 'Honor / Transportasi Tim Medis Eksternal & Ambulans Siaga', volume: 3, unit: 'Orang', price: 200000, total: 600000 },
            ],
        },
        {
            id: 'div-6',
            name: 'Divisi Perlengkapan',
            subtotal: 7585000,
            items: [
                { item: 'Sewa Handy Talkie (HT) Frekuensi Jernih', volume: 70, unit: 'Unit', price: 15000, total: 1050000 },
                { item: 'Sewa Tenda Utama Dewan Juri (4m x 5m)', volume: 3, unit: 'Unit', price: 750000, total: 2250000 },
                { item: 'Sewa Tenda Lipat Stand Tenant UMKM (3m x 3m)', volume: 16, unit: 'Unit', price: 100000, total: 1600000 },
                { item: 'Sewa Paket Sound System (Arena 1, Arena 2, Upacara)', volume: 1, unit: 'Paket', price: 1500000, total: 1500000 },
                { item: 'Selotip Police Line Pembatas Jalur', volume: 1, unit: 'Rol', price: 60000, total: 60000 },
                { item: 'Police Line Pembatas Steril', volume: 3, unit: 'Rol', price: 100000, total: 300000 },
                { item: 'Tali Rafia Lapangan', volume: 3, unit: 'Rol', price: 25000, total: 75000 },
                { item: 'Kantong Sampah Besar (Trash Bag Pemilahan)', volume: 5, unit: 'Pak', price: 50000, total: 250000 },
                { item: 'Lakban, Tali Pengikat, Paku, & Logistik Pendukung', volume: 1, unit: 'Paket', price: 150000, total: 150000 },
                { item: 'Perlengkapan Konstruksi Backdrop & Panggung', volume: 1, unit: 'Paket', price: 350000, total: 350000 },
            ],
        },
        {
            id: 'div-7',
            name: 'Divisi Keamanan & Perizinan',
            subtotal: 550000,
            items: [
                { item: 'Perlengkapan Keamanan, Traffic Cone, & Rompi', volume: 1, unit: 'Paket', price: 200000, total: 200000 },
                { item: 'Cetak Karcis Parkir Resmi & Tanda Masuk Bus Kontingen', volume: 10, unit: 'Bendel', price: 25000, total: 250000 },
                { item: 'Staples Tembak, Lakban, dan Isi', volume: 5, unit: 'Buah', price: 20000, total: 100000 },
            ],
        },
        {
            id: 'div-8',
            name: 'Divisi Konsumsi',
            subtotal: 6177000,
            items: [
                { item: 'Air Minum Botol Peserta (1 Dus per Peleton x 36)', volume: 36, unit: 'Dus', price: 30000, total: 1080000 },
                { item: 'Air Mineral Galon Isi Ulang Panitia & Transit', volume: 10, unit: 'Galon', price: 10000, total: 100000 },
                { item: 'Snack Box Coffee Break TM Juri (6 Dewan Juri)', volume: 6, unit: 'Box', price: 8000, total: 48000 },
                { item: 'Snack Box TM Peserta (36 Kontingen @ 2 Perwakilan)', volume: 72, unit: 'Box', price: 8000, total: 576000 },
                { item: 'Sarapan Pagi Dewan Juri Hari-H (VIP)', volume: 6, unit: 'Kotak', price: 30000, total: 180000 },
                { item: 'Makan Siang Dewan Juri Hari-H (VIP)', volume: 6, unit: 'Kotak', price: 25000, total: 150000 },
                { item: 'Makan Siang 100 Panitia Pelaksana', volume: 100, unit: 'Kotak', price: 25000, total: 2500000 },
                { item: 'Makan Siang Tamu Undangan VIP', volume: 15, unit: 'Kotak', price: 25000, total: 375000 },
                { item: 'Snack Sore Dewan Juri Hari-H (VIP)', volume: 6, unit: 'Box', price: 8000, total: 48000 },
                { item: 'Snack Sore 100 Panitia Pelaksana', volume: 100, unit: 'Box', price: 8000, total: 800000 },
                { item: 'Snack Sore Tamu Undangan VIP', volume: 15, unit: 'Box', price: 8000, total: 120000 },
                { item: 'Konsumsi Ekstra Petugas Lapangan (Keamanan, Medis, dll.)', volume: 20, unit: 'Dus', price: 10000, total: 200000 },
            ],
        },
        {
            id: 'div-9',
            name: 'Divisi Desain, Dekorasi, & Dokumentasi (DDD)',
            subtotal: 16160000,
            items: [
                { item: 'Cetak Banner Utama, Backdrop Panggung, Spanduk', volume: 1, unit: 'Paket', price: 1500000, total: 1500000 },
                { item: 'Bahan & Ornamen Dekorasi Venue Minisoccer & Arena', volume: 1, unit: 'Paket', price: 300000, total: 300000 },
                { item: 'Produksi Kaos Panitia Resmi (100 Personil)', volume: 100, unit: 'Pcs', price: 85000, total: 8500000 },
                { item: 'ID Card Panitia Lengkap + Tali Lanyard', volume: 100, unit: 'Pcs', price: 5000, total: 500000 },
                { item: 'ID Card Official & Pendukung Kontingen (36 Peleton x 3)', volume: 108, unit: 'Pcs', price: 5000, total: 540000 },
                { item: 'Lanyard Cetak Resmi Panitia & Juri', volume: 100, unit: 'Pcs', price: 15000, total: 1500000 },
                { item: 'Topi Lapangan Panitia', volume: 100, unit: 'Pcs', price: 35000, total: 3500000 },
            ],
        },
        {
            id: 'div-10',
            name: 'Divisi Dana & Kemitraan (Operasional)',
            subtotal: 900000,
            items: [
                { item: 'Cetak & Jilid Proposal Sponsorship Resmi (20 Bundel)', volume: 20, unit: 'Bundel', price: 20000, total: 400000 },
                { item: 'Transportasi & Operasional Pencarian Sponsor/Tenant', volume: 1, unit: 'Paket', price: 500000, total: 500000 },
            ],
        },
        {
            id: 'div-11',
            name: 'Divisi LO & Humas (Operasional)',
            subtotal: 420000,
            items: [
                { item: 'Amplop administrasi pengadaan trofi (rencana awal, tidak diajukan ke pemerintah)', volume: 2, unit: 'Paket', price: 25000, total: 50000 },
                { item: 'Amplop Undangan Sekolah Peserta', volume: 1, unit: 'Box', price: 20000, total: 20000 },
                { item: 'Map Folio (Merk Biola) Berkas Peserta', volume: 2, unit: 'Pack', price: 35000, total: 70000 },
                { item: 'Cetak & Distribusi Surat Undangan Peserta Resmi', volume: 50, unit: 'Paket', price: 5000, total: 250000 },
                { item: 'Fotokopi Denah Basecamp & Materi untuk 19 LO', volume: 100, unit: 'Lembar', price: 300, total: 30000 },
            ],
        },
        {
            id: 'div-12',
            name: 'Biaya Tak Terduga (10% dari Total Pengeluaran Divisi 1–11)',
            subtotal: 5791950,
            items: [
                { item: 'Dana Taktis & Cadangan Operasional Keadaan Tak Terduga', volume: 1, unit: 'Paket', price: 5791950, total: 5791950 },
            ],
        },
    ],
};

// ---------------------------------------------------------------------------
// OFFICIAL_TIMELINE – Master Jadwal & Timeline Resmi (TIMELINE LBB MU'ALLIMIN 2027.xlsx)
// ---------------------------------------------------------------------------
export const OFFICIAL_TIMELINE = [
    {
        id: "tl-1",
        phase: "A. Tahap Perencanaan, Legalitas & Persiapan Awal (September - Awal Oktober 2026)",
        period: "1 - 14 September 2026",
        title: "PEMBENTUKAN PANITIA & PERUMUSAN KONSEP DASAR (PANDUAN PERDANA)",
        desc: "Pembentukan struktur panitia lengkap (Ketua, Sekretaris, Bendahara, Acara, Lapangan, Juri, Perlengkapan, DDD, LO, Konsumsi, Medis, Keamanan). Penetapan tema: 'SEMANGAT SEBAGAI KSATRIA, BERJUANG DENGAN GEMBIRA'. Penyusunan draf awal Juklak/Juknis PBB mengacu Perpang TNI No. 58 & 57 Tahun 2018 dan No. 45 Tahun 2014.",
        pic: "Tim Formatur, Ketua Pelaksana, Divisi Acara, Sekretaris",
    },
    {
        id: "tl-2",
        phase: "A. Tahap Perencanaan, Legalitas & Persiapan Awal (September - Awal Oktober 2026)",
        period: "15 - 21 September 2026",
        title: "PENYUSUNAN PROPOSAL & MASTER ANGGARAN (RAB)",
        desc: "Penyusunan proposal resmi kegiatan. Perumusan Rencana Anggaran Biaya (RAB) realistis dengan target pemasukan dari: Subsidi Madrasah, Pendaftaran 36 Peleton (18 SD & 18 SMP), Sewa 20 Tenant Bazar UMKM (@Rp 500.000), dan Sponsorship. Pengadaan perlengkapan ATK kesekretariatan.",
        pic: "Ketua Pelaksana, Sekretaris, Bendahara, Divisi Dana & Kemitraan",
    },
    {
        id: "tl-3",
        phase: "A. Tahap Perencanaan, Legalitas & Persiapan Awal (September - Awal Oktober 2026)",
        period: "22 - 30 September 2026",
        title: "LEGALITAS & PERIZINAN KAMPUS TERPADU SEDAYU & KAMPUS INDUK WIROBRAJAN",
        desc: "Audiensi Direktur Madrasah Mu'allimin Yogyakarta guna persetujuan resmi. Pengajuan izin Aula Kampus Induk Mu'allimin Wirobrajan untuk Technical Meeting Peserta. Pengajuan izin fasilitas Kampus Terpadu Sedayu (Lap. Basket, Pelataran Embung, Lap. Minisoccer, Perpustakaan ASM, Basecamp Kelas, & Parkir).",
        pic: "Ketua Pelaksana, Sekretaris, Divisi Keamanan & Perizinan, Divisi Dana",
    },
    {
        id: "tl-4",
        phase: "A. Tahap Perencanaan, Legalitas & Persiapan Awal (September - Awal Oktober 2026)",
        period: "1 - 10 Oktober 2026",
        title: "SURVEI VENUE, MAPPING 2 ARENA & MATERI PROMOSI",
        desc: "Survei lapangan detail: Arena 1 Basket (SD: 25x14m, durasi 8 menit) dan Arena 2 Embung (SMP: 26x15m, durasi 12 menit). Pemetaan alur: Pos Parkir, Pos Registrasi Ulang, Holding Area DP 1 & DP 2, Ruang Medis, dan Toilet. Desain materi publikasi visual (Flyer Pendaftaran Peserta & Tenant, Twibbon, Teaser Medsos).",
        pic: "Divisi Teknis Lapangan, Divisi Acara, Divisi DDD, Divisi LO & Humas",
    },
    {
        id: "tl-5",
        phase: "B. Tahap Pendaftaran Peserta & Penjualan Stand Tenant (26 Oktober - 22 November 2026)",
        period: "26 Oktober - 8 November 2026",
        title: "PENDAFTARAN GELOMBANG PERTAMA (GELOMBANG 1)",
        desc: "Pembukaan pendaftaran online via website resmi untuk SD/MI & SMP/MTs (26 Oktober - 8 November 2026) dengan biaya pendaftaran Rp 350.000 per peleton (+ kode unik 108). Verifikasi berkas kontingen (Surat Rekomendasi Kepala Sekolah, NISN siswa, pasfoto resmi, surat tugas). Penjualan stand bazar UMKM / tenant kuliner & merchandise Gelombang 1 (biaya sewa Rp 500.000 per tenant - tenda 2x2m, meja, kursi, listrik). Distribusi proposal sponsor ke instansi perbankan, BUMN/BUMD, dan mitra usaha.",
        pic: "Divisi Acara (Pendaftaran), Divisi LO & Humas, Divisi Dana & Kemitraan",
    },
    {
        id: "tl-6",
        phase: "B. Tahap Pendaftaran Peserta & Penjualan Stand Tenant (26 Oktober - 22 November 2026)",
        period: "9 - 22 November 2026",
        title: "PENDAFTARAN GELOMBANG KEDUA (GELOMBANG 2) & FINALISASI KUOTA",
        desc: "Pembukaan pendaftaran gelombang kedua (9 - 22 November 2026/Kuota Penuh) dengan biaya pendaftaran Rp 400.000 per peleton (+ kode unik 108) dengan kapasitas awal 36 peleton (18 SD/MI dan 18 SMP/MTs); realisasi akhir 27 peleton lunas (9 SD, 18 SMP) dari 19 sekolah. Verifikasi berkas daring dilaksanakan oleh tim sekretariat dan panitia pendaftaran. Pelunasan biaya sewa 20 tenant UMKM (@Rp 500.000 = total Rp 10.000.000) dan penandatanganan tata tertib tenant.",
        pic: "Divisi Acara (Pendaftaran), Divisi LO & Humas, Divisi Dana & Kemitraan, Bendahara",
    },
    {
        id: "tl-7",
        phase: "C. Rangkaian Agenda Technical Meeting Dewan Juri / TM Juri (November 2026)",
        period: "2 - 5 November 2026",
        title: "PERSIAPAN ADMINISTRASI & LOGISTIK TM JURI",
        desc: "Penerbitan & pengiriman surat permohonan Dewan Juri ke KODIM/Koramil (TNI), Polresta/Polsek (POLRI), dan Praktisi Profesional/Sipil (masing-masing 2 personil: 1 SD & 1 SMP, total 6 juri). Konfirmasi tertulis kesediaan hadir 6 juri pada Sabtu, 7 November 2026 pukul 13.00 WIB. Penggandaan berkas draf juknis & penyiapan uang transport TM (@Rp 50.000).",
        pic: "Sekretaris, Divisi Juri & Penilaian, Bendahara",
    },
    {
        id: "tl-8",
        phase: "C. Rangkaian Agenda Technical Meeting Dewan Juri / TM Juri (November 2026)",
        period: "Jumat, 6 November 2026",
        title: "SETTING RUANG & BRIEFING INTERNAL PANITIA PRA-TM JURI",
        desc: "Penataan meja U-shape di Ruang VIP Gedung Perpustakaan ASM Kampus Terpadu Sedayu. Rapat internal penyelarasan draft regulasi lomba & pemesanan konsumsi coffee break siang dewan juri.",
        pic: "Divisi Juri & Penilaian, Divisi Acara, Divisi Perlengkapan, Divisi Konsumsi",
    },
    {
        id: "tl-9",
        phase: "C. Rangkaian Agenda Technical Meeting Dewan Juri / TM Juri (November 2026)",
        period: "Sabtu, 7 November 2026 (Pukul 12.30 - 16.00 WIB)",
        title: "PELAKSANAAN TECHNICAL MEETING DEWAN JURI (TM JURI)",
        desc: "12.30 - 13.00: Kedatangan 6 Dewan Juri di Ruang VIP Perpustakaan ASM, registrasi, & coffee break siang. 13.00 - 13.30: Pembukaan oleh Ketua Pelaksana & pemaparan profil LBB. 13.30 - 15.15: Sidang Pleno penyelarasan acuan materi (Perpang TNI 58 & 57 Th 2018 dan No 45 Th 2014), rubrik nilai peleton (1:1 Kebenaran:Kekompakan) & danton, penentuan durasi resmi (SD maks 8 mnt, SMP maks 12 mnt), serta sistem denda penalti. 15.15 - 15.45: Peninjauan fisik langsung ke Arena 1 (Basket) & Arena 2 (Embung). 15.45 - 16.00: Penandatanganan Berita Acara TM Juri, penyerahan uang transport TM Juri, dan foto bersama.",
        pic: "Panitia Inti, Divisi Acara, Divisi Juri & Penilaian, Bendahara, Divisi DDD",
    },
    {
        id: "tl-10",
        phase: "C. Rangkaian Agenda Technical Meeting Dewan Juri / TM Juri (November 2026)",
        period: "8 - 14 November 2026",
        title: "PASCA-TM JURI (DOKUMENTASI & SISTEMISASI HASIL)",
        desc: "Perumusan Berita Acara TM Juri ke dalam Buku Juknis Final berkekuatan hukum. Pembuatan master template blangko penilaian cetak. Perancangan formula spreadsheet komputasi rekapitulasi nilai real-time dengan proteksi rumus ganda.",
        pic: "Divisi Juri & Penilaian, Sekretaris, Divisi Acara",
    },
    {
        id: "tl-11",
        phase: "D. Tahap Pengadaan Logistik, Produksi & Pemantapan Sistem (Nov - Des 2026)",
        period: "15 - 30 November 2026",
        title: "PRODUKSI SERAGAM & FOLLOW-UP SPONSOR",
        desc: "Produksi 100 kaos panitia resmi (@Rp 85.000), 100 lanyard (@Rp 15.000), dan 100 topi lapangan (@Rp 35.000). Pencairan dana sponsor dan pembuatan buku panduan saku untuk TM Peserta.",
        pic: "Divisi DDD, Divisi Perlengkapan, Bendahara, Divisi Dana & Kemitraan",
    },
    {
        id: "tl-12",
        phase: "D. Tahap Pengadaan Logistik, Produksi & Pemantapan Sistem (Nov - Des 2026)",
        period: "1 - 20 Desember 2026",
        title: "PENGADAAN TROFI JUARA, DANA PEMBINAAN & DUKUNGAN MEDIS",
        desc: "Pengadaan mandiri panitia: 20 trofi, terdiri atas 2 Piala Bergilir, 12 Piala Tetap Juara 1-3 & Harapan 1-3, dan 6 Piala Danton Terbaik (J1-3 SD & SMP). Alokasi uang pembinaan Rp9.600.000 untuk 8 pemenang (Juara Peleton I–III dan Danton I tiap jenjang; nominal per kategori menyusul). Surat tim medis & ambulans siaga ke PMI / Dinkes Bantul, serta permohonan tenda pleton ke DENBEKANG.",
        pic: "Divisi Penghargaan & Medis, Divisi Perlengkapan, Sekretaris, Bendahara",
    },
    {
        id: "tl-13",
        phase: "D. Tahap Pengadaan Logistik, Produksi & Pemantapan Sistem (Nov - Des 2026)",
        period: "21 - 31 Desember 2026",
        title: "FINALISASI VENDOR SEWA & SIMULASI SOFTWARE PENILAIAN",
        desc: "Kontrak vendor sewa: 70 unit HT, tenda juri, sound system arena. Simulasi rekap digital oleh Divisi Juri & Penilaian dari lembar penilaian fisik 6 juri; 2 Asisten Juri Teknis Lapangan membantu pengawasan. Rilis setelah verifikasi dan pengesahan.",
        pic: "Divisi Perlengkapan, Divisi Juri & Penilaian, Divisi Teknis Lapangan",
    },
    {
        id: "tl-14",
        phase: "E. Rangkaian Agenda Technical Meeting Peserta / TM Peserta (Januari 2027)",
        period: "2 - 8 Januari 2027",
        title: "PERSIAPAN ADMINISTRASI & MATERI TM PESERTA",
        desc: "Cetak 50 buku Juknis Final, penyiapan tabung & gulungan nomor undian lotting (SD-111 s.d. SD-137 (9 nomor resmi) & SMP-222 s.d. SMP-286), lembar presensi, formulir biodata, dan konsumsi coffee break siang 80 orang.",
        pic: "Divisi Acara, Divisi LO & Humas, Divisi Perlengkapan, Divisi Konsumsi",
    },
    {
        id: "tl-15",
        phase: "E. Rangkaian Agenda Technical Meeting Peserta / TM Peserta (Januari 2027)",
        period: "Jumat, 8 Januari 2027",
        title: "PERSIAPAN RUANG TM PESERTA (LOKASI MENYUSUL)",
        desc: "Persiapan penataan kursi (lokasi sebelumnya Aula Kampus Induk Wirobrajan, konfirmasi menyusul), cek sound/LCD display lotting digital, dan briefing 19 LO pendamping sekolah.",
        pic: "Divisi Acara, Divisi Perlengkapan, Divisi LO & Humas",
    },
    {
        id: "tl-16",
        phase: "E. Rangkaian Agenda Technical Meeting Peserta / TM Peserta (Januari 2027)",
        period: "Senin, 11 Januari 2027 (Bakda Zuhur; jam pasti menyusul)",
        title: "PELAKSANAAN TECHNICAL MEETING PESERTA (TM PESERTA)",
        desc: "Verifikasi 27 peleton dari 19 sekolah, verifikasi berkas fisik asli (Surat Tugas berstempel & Pakta Integritas ttd basah Official), pembagian snack box siang. Pembukaan resmi, lagu Indonesia Raya & Mars Mu'allimin, sambutan Ketua Panitia. Pemaparan mendalam Juknis Lapangan, dimensi 2 arena, alur DP 1 & DP 2, gerakan penyesuaian (tidak dibatasi kuota, mempengaruhi penilaian Penguasaan Lapangan), kotak danton, larangan sol paku/pines, sistem live score website, tata tertib basecamp kelas & parkir. Sesi tanya jawab teknis & klarifikasi multitafsir. Lotting undian nomor urut tampil resmi (SD-111 s.d. SD-137 (9 nomor resmi) & SMP-222 s.d. SMP-286). Pembagian slot Uji Coba Lapangan (16 Jan 2027), penandatanganan Berita Acara TM Peserta, dan temu LO pendamping.",
        pic: "Panitia Inti, Divisi Acara, Divisi LO & Humas, Divisi Teknis Lapangan, Divisi Juri",
    },
    {
        id: "tl-17",
        phase: "E. Rangkaian Agenda Technical Meeting Peserta / TM Peserta (Januari 2027)",
        period: "Setelah TM, 11 - 12 Januari 2027",
        title: "PASCA-TM PESERTA (DISTRIBUSI DATA RESMI)",
        desc: "Rilis matriks resmi nomor undian, urutan tampil, dan pembagian ruang kelas basecamp ke WhatsApp Grup Peserta. Penempelan label nomor peleton pada form penjurian.",
        pic: "Divisi LO & Humas, Divisi Acara, Sekretaris",
    },
    {
        id: "tl-18",
        phase: "F. Rangkaian Agenda Uji Coba Lapangan / Familiarisasi Medan (Januari 2027)",
        period: "13 - 15 Januari 2027",
        title: "PERSIAPAN TEKNIS ARENA & SCHEDULING UJI COBA",
        desc: "Pembersihan menyeluruh lantai Arena 1 Basket & Arena 2 Embung dari debu/pasir. Marking garis batas arena resmi 25x14m (SD) dan 26x15m (SMP). Penyusunan rundown detail simulasi alur masuk kampus, transit, DP, dan keluar arena.",
        pic: "Divisi Teknis Lapangan, Divisi Acara, Divisi LO & Humas",
    },
    {
        id: "tl-19",
        phase: "F. Rangkaian Agenda Uji Coba Lapangan / Familiarisasi Medan (Januari 2027)",
        period: "Jumat, 15 Januari 2027",
        title: "SETTING POS TRANSIT & STERILISASI JALUR UJI COBA",
        desc: "Pemasangan penunjuk arah, setting meja registrasi gerbang, dan briefing keamanan parkir bus di Lapangan Hibrida Argomulyo.",
        pic: "Divisi Perlengkapan, Divisi Keamanan, Divisi LO & Humas",
    },
    {
        id: "tl-20",
        phase: "F. Rangkaian Agenda Uji Coba Lapangan / Familiarisasi Medan (Januari 2027)",
        period: "Sabtu, 16 Januari 2027 (Pukul 06.30 - 12.00 WIB)",
        title: "PELAKSANAAN UJI COBA LAPANGAN (SIMULASI GLADI HARI-H TANPA UPACARA)",
        desc: "06.30 - 07.00: Presensi & kedatangan kontingen. 07.00 - 11.30: Pelaksanaan Uji Coba Paralel Arena 1 (SD/MI: SD-111 s.d. SD-137 (9 nomor resmi)) & Arena 2 (SMP/MTs: SMP-222 s.d. SMP-286), 9 slot SD dan 18 slot SMP @15 menit: SD 8+5+2 buffer; SMP 12+3 menit transisi; jadwal kontingen setelah konfirmasi UCL 12 Januari. 11.30 - 12.00: Evaluasi & pengosongan venue.",
        pic: "Divisi Teknis Lapangan, Divisi Acara, Divisi LO & Humas, Divisi Medis, Divisi Keamanan",
    },
    {
        id: "tl-21",
        phase: "F. Rangkaian Agenda Uji Coba Lapangan / Familiarisasi Medan (Januari 2027)",
        period: "18 - 19 Januari 2027",
        title: "EVALUASI PASCA-UJI COBA & PERBAIKAN ARENA",
        desc: "Pengecekan ulang cat garis arena pasca-uji coba. Briefing pemantapan LO berdasarkan dinamika waktu kedatangan peserta.",
        pic: "Divisi Teknis Lapangan, Divisi Acara, Divisi LO & Humas",
    },
    {
        id: "tl-22",
        phase: "G. Tahap Pemantapan Logistik, Gladi & H-1 (20 - 23 Januari 2027)",
        period: "20 - 22 Januari 2027",
        title: "LOADING PERALATAN SEWA & DISTRIBUSI LOGISTIK",
        desc: "Loading tenda pleton, sound system, HT 70 unit, meja-kursi juri, traffic cone, dan pembagian trash bag.",
        pic: "Divisi Perlengkapan, Divisi Keamanan, Divisi Konsumsi",
    },
    {
        id: "tl-23",
        phase: "G. Tahap Pemantapan Logistik, Gladi & H-1 (20 - 23 Januari 2027)",
        period: "Sabtu, 23 Januari 2027 (Pukul 08.00 - 21.00 WIB)",
        title: "GLADI KOTOR, GLADI BERSIH & STERILISASI TOTAL H-1",
        desc: "Gladi kotor & gladi bersih upacara pembukaan dan penutupan di Lapangan Mini Soccer. Simulasi alur keluar-masuk peleton DP 1 - DP 2 - Arena - Keluar. Sterilisasi penuh ruang kelas basecamp peserta & pemasangan identitas nama sekolah per kelas. Penyimpanan piala, piagam, dan uang pembinaan di brankas steril Perpustakaan ASM.",
        pic: "Seluruh Panitia Pelaksana, Divisi Teknis Lapangan, Divisi Perlengkapan, Divisi Acara, Divisi DDD",
    },
    {
        id: "tl-24",
        phase: "H. Tahap Pelaksanaan Perlombaan (Hari-H: Ahad, 24 Januari 2027)",
        period: "Ahad, 24 Januari 2027 (Pukul 06.00 - 17.15 WIB)",
        title: "PELAKSANAAN RESMI HARI-H LBB MU'ALLIMIN 2027",
        desc: "06.00 - 06.45: Check-in registrasi kontingen & penempatan basecamp kelas (registrasi tutup 09.00 WIB). 06.45 - 07.00: Sterilisasi arena, persiapan upacara di Mini Soccer & penyambutan 6 Dewan Juri di Ruang VIP. 07.00 - 07.45: Upacara Pembukaan Resmi LBB Mu'allimin 2027. 07.45 - 08.00: Jeda kesiapan peleton awal & panggilan DP 1 pukul 07.45 WIB. 08.00 - 11.30: Pelaksanaan Lomba Sesi I (9 SD urutan 1–9 dan 14 SMP urutan 1–14). 11.30 - 12.30: ISHOMA Sholat Dhuhur di Masjid Kampus Terpadu. 12.30 - 13.30: Pelaksanaan Lomba Sesi II (4 SMP urutan 15–18; tidak ada penampilan SD). 13.30 - 15.00: Sidang Pleno Dewan Juri, Masa Sanggah Administrasi (tutup 15.00 WIB), & Checkout Basecamp (batas 15.00 WIB). 15.00 - 15.45: Istirahat sore & Salat Ashar. 15.45 - 16.00: Standby barisan Apel Penutupan. 16.00 - 16.30: Apel Penutupan Resmi. 16.30 - 17.15: Pengumuman Kejuaraan & Penganugerahan Hadiah. 17.15 - Selesai: Pembubaran & kepulangan kontingen.",
        pic: "Seluruh Panitia Pelaksana, Dewan Juri, Seluruh Kontingen",
    },
    {
        id: "tl-25",
        phase: "I. Tahap Pasca-Pelaksanaan & Pelaporan / LPJ (Januari - Februari 2027)",
        period: "25 - 31 Januari 2027",
        title: "PENGEMBALIAN ALAT SEWA, EVALUASI AKBAR & AFTER MOVIE",
        desc: "Pengembalian seluruh peralatan sewa vendor (HT, tenda, sound system). Rapat evaluasi akbar panitia pelaksana & rilis resmi video After Movie di media sosial.",
        pic: "Ketua Pelaksana, Panitia Inti, Divisi Perlengkapan, Divisi DDD",
    },
    {
        id: "tl-26",
        phase: "I. Tahap Pasca-Pelaksanaan & Pelaporan / LPJ (Januari - Februari 2027)",
        period: "1 - 20 Februari 2027",
        title: "PENYUSUNAN LAPORAN PERTANGGUNGJAWABAN (LPJ)",
        desc: "Penyusunan draf buku LPJ Kegiatan dan LPJ Keuangan lengkap bukti kuitansi pengeluaran, realisasi pendaftaran 27 peleton dari 19 sekolah, pemasukan 20 tenant UMKM (Rp 10.000.000), dana sponsor, dan operasional.",
        pic: "Sekretaris, Bendahara, Divisi Dana & Kemitraan, Ketua Pelaksana",
    },
    {
        id: "tl-27",
        phase: "I. Tahap Pasca-Pelaksanaan & Pelaporan / LPJ (Januari - Februari 2027)",
        period: "22 - 28 Februari 2027",
        title: "PENYERAHAN LPJ FINAL KE MADRASAH & PEMBUBARAN PANITIA",
        desc: "Penyerahan resmi dokumen LPJ Final (cetak 5 bundel hardcover) kepada Direksi Madrasah Mu'allimin Yogyakarta. Syukuran dan pembubaran panitia pelaksana secara resmi.",
        pic: "Ketua Pelaksana, Sekretaris, Bendahara",
    },
];

// ---------------------------------------------------------------------------
// BACKEND_CONFIG – Konfigurasi URL Google Apps Script & Google Client ID
// ---------------------------------------------------------------------------
export const BACKEND_CONFIG = {
    DEFAULT_APPS_SCRIPT_URL: 'https://script.google.com/macros/s/AKfycbxLkfu6DLYOfjwK3gQBOgtKMy6k6ELn_Ma1COMfx0SivJEYGEbb64KAtt2H76XAN8QK/exec',
    DEFAULT_GOOGLE_CLIENT_ID: '587440262077-ms6nf4jopejuqre6f1pan5as2umlv2nr.apps.googleusercontent.com',
};
