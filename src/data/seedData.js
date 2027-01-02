/**
 * src/data/seedData.js
 * Master initial data untuk LBB Mu'allimin 2027
 * Data tim, nilai, staging, dan voting murni bersih (kosong) siap menerima data registrasi riil
 */

import logoImg from '../assets/logo-tonti.png';

export const INITIAL_SETTINGS = {
  registrationOpen: true,
  scoringOpen: true,
  announcementPublished: false, // Skor bersifat RAHASIA sampai dibuka resmi oleh Superadmin
  trialSchedulePublished: false, // Jadwal UCL bersifat DRAFT sampai disahkan (ACC) oleh Panitia
  trialScheduleRatifiedAt: null,
  basecampPublished: false, // Alokasi Basecamp bersifat DRAFT sampai disahkan (ACC) oleh Panitia
  basecampRatifiedAt: null,
  juknisPenilaianPublished: false, // Petunjuk Teknis Penilaian & Kejuaraan disembunyikan sampai disahkan oleh Superadmin
  juknisPenilaianRatifiedAt: null,
  activeAcademicYear: '2027',
  quotaSD: 18,
  quotaSMP: 18,
  currentWave: 2, // Gelombang 2 (berlaku untuk seluruh pendaftar hingga kuota penuh)
  beritaAcaraUrl: '', // Link Google Drive Berita Acara Dewan Juri (General)
  beritaAcaraUrlSD: '', // Link Google Drive Berita Acara SD/MI
  beritaAcaraUrlSMP: '', // Link Google Drive Berita Acara SMP/MTs
  eventDates: {
    registrationStart: '2026-10-26T00:00:00+07:00',
    registrationDeadline: '',
    registrationRangeText: 'Dibuka s.d. Kuota Penuh',
    verificationRangeText: 'Dibuka s.d. Kuota Penuh',
    technicalMeetingDate: '11 Januari 2027',
    technicalMeetingTime: 'Registrasi 12.30 WIB · Pembukaan 13.00 WIB',
    technicalMeetingFullDate: 'Senin, 11 Januari 2027',
    technicalMeetingVenue: "Aula Kampus Induk Madrasah Mu'allimin Muhammadiyah Yogyakarta, Jl. Letjen S. Parman No. 68, Patangpuluhan, Wirobrajan, Kota Yogyakarta, Daerah Istimewa Yogyakarta.",
    fieldTrialDate: '16 Januari 2027',
    fieldTrialTime: '06.30 – 12.00 WIB',
    fieldTrialFullDate: 'Sabtu, 16 Januari 2027',
    competitionDate: 'Ahad, 24 Januari 2027',
    competitionTimeRange: '06.00 WIB – 17.15 WIB',
  },
};

// Database pengguna resmi terotorisasi via Google Account:
// 1. Superadmin (Ketua Pelaksana / IT Master)
// 2. Admin (Sekretariat & Operasional Lomba)
// 3. Penginput (Operator Input Nilai Kertas Lapangan)
// 4. Verifikator (Pemeriksa Kesesuaian Nilai vs Bukti Foto)
// 5. Finalisator (Ketua Dewan Juri / Pengesah & Kunci Nilai Akhir)
export const INITIAL_USERS = [
  {
    id: 'user-super-andi-uny',
    name: 'Andi Aqillah (Superadmin)',
    email: 'andiaqillah.2018@student.uny.ac.id',
    role: 'superadmin',
    avatar: 'https://ui-avatars.com/api/?name=Andi+Aqillah&background=881337&color=fbbf24&bold=true',
    roleLabel: 'Ketua Panitia (Superadmin)',
  },
  {
    id: 'user-super-tonti',
    name: 'Tonti Muallimin 2026',
    email: 'tontimuallimin2026@gmail.com',
    role: 'superadmin',
    avatar: 'https://ui-avatars.com/api/?name=Tonti+Muallimin&background=0f172a&color=fbbf24&bold=true',
    roleLabel: 'Superadmin Backup / Master Tonti',
  },
  {
    id: 'user-admin-andi',
    name: 'Andi Aqillah',
    email: 'andiaqillah@muallimin.sch.id',
    role: 'superadmin',
    avatar: 'https://ui-avatars.com/api/?name=Andi+Aqillah&background=881337&color=fbbf24&bold=true',
    roleLabel: 'Superadmin & Panitia Inti',
  },
  {
    id: 'user-checkin-1',
    name: 'Petugas Basecamp (Check-In & Check-Out)',
    email: 'checkin@lbbmuallimin.com',
    role: 'checkin',
    avatar: 'https://ui-avatars.com/api/?name=Petugas+Basecamp&background=0284c7&color=ffffff&bold=true',
    roleLabel: 'Petugas Basecamp (Check-In & Check-Out)',
  },
  {
    id: 'user-dp-1',
    name: 'Petugas Daerah Persiapan (DP 1-2)',
    email: 'dp@lbbmuallimin.com',
    role: 'dp',
    avatar: 'https://ui-avatars.com/api/?name=Petugas+DP&background=ea580c&color=ffffff&bold=true',
    roleLabel: 'Petugas Daerah Persiapan (DP 1-2)',
  },
  {
    id: 'user-juri-lapangan',
    name: 'Dewan Juri Lapangan',
    email: 'juri@lbbmuallimin.com',
    role: 'juri',
    avatar: 'https://ui-avatars.com/api/?name=Dewan+Juri&background=4f46e5&color=ffffff&bold=true',
    roleLabel: 'Dewan Juri PBB & Formasi Lapangan',
  },
  {
    id: 'user-penginput-1',
    name: 'Petugas Penginput Nilai',
    email: 'penginput@lbbmuallimin.com',
    role: 'penginput',
    avatar: 'https://ui-avatars.com/api/?name=Penginput+Nilai&background=1e3a8a&color=93c5fd&bold=true',
    roleLabel: 'Operator Input Nilai Kertas',
  },
  {
    id: 'user-verifikator-1',
    name: 'Petugas Verifikator Nilai',
    email: 'verifikator@lbbmuallimin.com',
    role: 'verifikator',
    avatar: 'https://ui-avatars.com/api/?name=Verifikator+Nilai&background=065f46&color=6ee7b7&bold=true',
    roleLabel: 'Verifikator & Checker Nilai',
  },
  {
    id: 'user-finalisator-1',
    name: 'Ketua Dewan Juri (Finalisator)',
    email: 'finalisator@lbbmuallimin.com',
    role: 'finalisator',
    avatar: 'https://ui-avatars.com/api/?name=Finalisator+Juri&background=7c2d12&color=fdba74&bold=true',
    roleLabel: 'Finalisator & Pengesah Rekap Nilai',
  },
];

// Helper untuk membuat susunan 25 personel standar
export function generatePersonnels(schoolName, jenjang, prefixName, dantonName = '') {
  const danton = {
    id: 'p-danton',
    role: 'danton',
    name: dantonName ? dantonName.trim().toUpperCase() : '',
    nisn: '',
    class: '',
    birthPlace: '',
    birthDate: '',
    uniformSize: 'M',
    shoeSize: '39',
    photo: null,
  };

  const pasukan = [];
  for (let i = 1; i <= 21; i++) {
    const saf = Math.ceil(i / 7);
    const banjar = ((i - 1) % 7) + 1;
    pasukan.push({
      id: `p-${i}`,
      role: 'pasukan',
      safNumber: saf,
      banjarNumber: banjar,
      name: '',
      nisn: '',
      class: '',
      birthPlace: '',
      birthDate: '',
      photo: null,
    });
  }

  const cadangan = [
    { id: 'c-1', role: 'cadangan', name: '', nisn: '', class: '', birthPlace: '', birthDate: '', photo: null },
    { id: 'c-2', role: 'cadangan', name: '', nisn: '', class: '', birthPlace: '', birthDate: '', photo: null },
    { id: 'c-3', role: 'cadangan', name: '', nisn: '', class: '', birthPlace: '', birthDate: '', photo: null },
  ];

  // Tim Pendamping Peleton (Total 3 Orang): 1 Official Utama + 2 Tim Pendukung (Medis/Dokumentasi/Logistik)
  const officials = [
    { id: 'o-1', role: 'Official (Pelatih / Pembina)', name: '', phone: '', photo: null, category: 'official' },
    { id: 'o-2', role: 'Pendukung 1 (Medis / Dokum)', name: '', phone: '', photo: null, category: 'pendukung' },
    { id: 'o-3', role: 'Pendukung 2 (Medis / Dokum)', name: '', phone: '', photo: null, category: 'pendukung' },
  ];

  return { danton, pasukan, cadangan, officials };
}

// Data tim/peserta awal (kosong - siap menerima pendaftaran real)
export const INITIAL_TEAMS = [];

// Data nilai awal (kosong)
export const INITIAL_SCORES = {};

// INITIAL_STAGING: Data alur lapangan & antrean pleton (kosong)
export const INITIAL_STAGING = {};

