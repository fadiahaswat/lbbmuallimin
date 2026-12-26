/**
 * src/services/sheetService.js
 * =============================
 * Service untuk menghubungkan aplikasi web ke Google Spreadsheet via Google Apps Script (Web App).
 * Fitur:
 * - Upsert data otomatis (Insert baru atau Update data lama)
 * - Bulk sync (Sinkronisasi daftar data sekaligus)
 * - Fetching data dari Google Sheet
 * - Toleran terhadap jaringan (Offline-safe / fallback tanpa crash)
 */

import { BACKEND_CONFIG } from '../config.js';
import { PUBLIC_SCHOOL_LOGO_IDS, PUBLIC_SCHOOL_LOGOS_BY_NAME } from '../data/publicSchoolLogoIds.js';

const APPS_SCRIPT_URL = import.meta.env?.VITE_APPS_SCRIPT_URL || BACKEND_CONFIG?.DEFAULT_APPS_SCRIPT_URL || '';

/**
 * Cek apakah sedang berjalan di localhost / jaringan lokal / mode DEV.
 * Di lingkungan ini, SEMUA operasi tulis (save, bulkSync, delete) ke Google Sheet
 * DIBLOKIR secara ketat agar eksekusi di localhost tidak pernah berdampak ke data asli.
 */
export function isLocalhost() {
  if (import.meta.env?.DEV) return true;
  if (typeof window === 'undefined') return true;
  const h = window.location?.hostname || '';
  return (
    h === 'localhost' ||
    h === '127.0.0.1' ||
    h === '::1' ||
    h.startsWith('192.168.') ||
    h.startsWith('10.') ||
    h.startsWith('172.') ||
    h.endsWith('.local')
  );
}

/**
 * Cek apakah konfigurasi URL Google Apps Script sudah disetel
 */
export function isGoogleSheetConfigured() {
  return typeof APPS_SCRIPT_URL === 'string' && APPS_SCRIPT_URL.trim().startsWith('https://script.google.com/');
}

export function getAppsScriptUrl() {
  return APPS_SCRIPT_URL;
}

/**
 * Ekstrak Google Drive File ID dari berbagai format URL Drive / Googleusercontent
 */
export function extractGoogleDriveFileId(url) {
  if (!url || typeof url !== 'string') return '';
  if (!url.includes('drive.google.com') && !url.includes('googleusercontent.com') && !url.includes('docs.google.com')) {
    return '';
  }
  const fileIdMatch =
    url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) ||
    url.match(/[?&]id=([a-zA-Z0-9_-]+)/) ||
    url.match(/googleusercontent\.com\/d\/([a-zA-Z0-9_-]+)/) ||
    url.match(/\/d\/([a-zA-Z0-9_-]+)/);
  return fileIdMatch?.[1] || '';
}

// Selalu utamakan logo asli pada files.schoolLogo (bukan kolom mirror lama).
// Bila proyeksi peran menghilangkan berkas, kembalikan hanya logo publik sekolah
// yang sudah dicocokkan dengan nama persis, tanpa mengembalikan berkas peserta.
export function getOriginalSchoolLogoUrl(team) {
  const valid = value => typeof value === 'string' && value.trim() && !value.startsWith('#');
  const nested = typeof team?.files?.schoolLogo === 'string' ? team.files.schoolLogo : team?.files?.schoolLogo?.url;
  if (valid(nested)) return nested;
  const key = String(team?.schoolName || '').trim().toUpperCase().replace(/\s+/g, ' ');
  const originalId = PUBLIC_SCHOOL_LOGOS_BY_NAME.get(key);
  if (originalId) return `https://drive.google.com/file/d/${originalId}/view`;
  return [team?.file_logo_sekolah, team?.logoUrl, team?.schoolLogoUrl, team?.schoolLogo?.url,
    typeof team?.schoolLogo === 'string' ? team.schoolLogo : '', team?.logo].find(valid) || '';
}

/**
 * Daftar kandidat URL gambar berurutan untuk Google Drive (primary -> fallback 1 -> fallback 2)
 */
export function getImageCandidateUrls(url) {
  if (!url || typeof url !== 'string') return [];
  if (url.startsWith('data:') || url.startsWith('blob:') || url.startsWith('/') || url.startsWith('http://') || url.includes('unsplash.com') || url.includes('ui-avatars.com')) {
    return [url];
  }

  const fileId = extractGoogleDriveFileId(url);
  if (fileId) {
    return [
      ...(PUBLIC_SCHOOL_LOGO_IDS.has(fileId) ? [`${typeof window !== 'undefined' && window.location?.origin ? window.location.origin : ''}/school-logos-original/${fileId}.webp`] : []),
      `https://drive.google.com/thumbnail?id=${fileId}&sz=w1000`,
      `https://lh3.googleusercontent.com/d/${fileId}=w1000`,
      `https://drive.usercontent.google.com/download?id=${fileId}&export=view`,
    ];
  }

  return [url];
}

/**
 * Mengubah URL Google Drive View (/file/d/.../view) menjadi Direct Image Thumbnail URL
 * agar bisa ditampilkan langsung di tag <img> browser tanpa CORS/HTML preview issue.
 */
export function formatImageUrl(url) {
  const candidates = getImageCandidateUrls(url);
  return candidates[0] || '';
}

/**
 * Cadangan alternatif URL Google Drive berurutan jika primary link mengalami kendala
 */
export function getFallbackImageUrl(url, currentSrc = '') {
  const candidates = getImageCandidateUrls(url);
  if (candidates.length <= 1) return '';
  if (!currentSrc) return candidates[1];
  const idx = candidates.indexOf(currentSrc);
  if (idx >= 0 && idx + 1 < candidates.length) {
    return candidates[idx + 1];
  }
  return '';
}

// Urutkan perubahan pada record yang sama, agar respons lambat tidak menimpa data baru.
const writes = new Map();
export function hasPendingWrites() { return writes.size > 0; }
export function saveRecordToSheet(table, data, accessToken = sessionToken(), fieldChange) {
  return writeSheet({ action: 'upsert', table, data, accessToken, fieldChange });
}
export function bulkSyncToSheet(table, items) {
  if (!items?.length) return Promise.resolve({ success: true, count: 0 });
  return writeSheet({ action: 'bulkSync', table, data: items, accessToken: sessionToken() });
}
export function deleteRecordFromSheet(table, id) {
  return writeSheet({ action: 'delete', table, id, accessToken: sessionToken() });
}

function writeSheet(payload) {
  if (isLocalhost()) return Promise.resolve({ success: true, localOnly: true });
  const key = [payload.table, payload.id || payload.data?.id || payload.data?.teamId || '*'].join('/');
  const run = async () => {
    let result;
    try {
      if (!isGoogleSheetConfigured()) throw new Error('Server belum dikonfigurasi.');
      if (!payload.accessToken) throw new Error('Sesi tidak tersedia. Masuk lagi dengan Google.');
      const response = await fetch(APPS_SCRIPT_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(90000),
      });
      if (!response.ok) throw new Error('HTTP ' + response.status);
      result = await response.json();
      if (typeof result?.success !== 'boolean') throw new Error('Respons server tidak valid.');
    } catch (error) {
      result = { success: false, error: error.message };
    }
    if (!result.success && window.dispatchEvent && payload.accessToken === sessionToken()) {
      window.dispatchEvent(new CustomEvent('lbb-write-failed', { detail: result.error }));
      if (result.code === 'SESSION_EXPIRED') window.dispatchEvent(new Event('lbb-session-expired'));
    }
    return result;
  };
  const previous = writes.get(key);
  const pending = previous ? previous.then(run) : run();
  writes.set(key, pending);
  return pending.finally(() => { if (writes.get(key) === pending) writes.delete(key); });
}

/**
 * Mengambil data dari satu tab sheet dengan opsi filter / pencarian (SCRUD - Search & Read)
 * @param {string} table - Nama tab sheet
 * @param {object} queryOptions - Opsi query, misal { q: 'Muallimin', jenjang: 'SMP', status: 'verified' }
 */
export async function fetchTableFromSheet(table, queryOptions = {}, isAuthorized = false) {
  if (!isGoogleSheetConfigured()) {
    return { success: false, reason: 'unconfigured' };
  }

  try {
    if (isAuthorized) return readSheet({ ...queryOptions, action: 'get', table });
    const params = new URLSearchParams({
      table,
      t: Date.now(),

      ...queryOptions,
    });
    const url = `${APPS_SCRIPT_URL}?${params.toString()}`;
    const response = await fetch(url, { method: 'GET', mode: 'cors' });
    if (!response.ok) {
      return { success: false, error: `HTTP ${response.status}` };
    }
    const contentType = response.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      const text = await response.text();
      try {
        return JSON.parse(text);
      } catch {
        return { success: false, error: 'Non-JSON response from Apps Script' };
      }
    }
    const result = await response.json();
    return result;
  } catch (error) {
    console.warn(`[SheetService] Gagal membaca tabel ${table}:`, error);
    return { success: false, error: error.message };
  }
}

/**
 * Mencari data spesifik di tabel sheet berdasarkan kata kunci (Search)
 * @param {string} table - Nama tab sheet
 * @param {string} keyword - Kata kunci pencarian
 */
export async function searchRecordsFromSheet(table, keyword) {
  return fetchTableFromSheet(table, { q: keyword });
}

/**
 * Meminta data sesuai hak akses pemilik token.
 * Di localhost, data asli tetap ditarik sebagai kloningan sandbox (read-only),
 * sedangkan seluruh aksi ubah/hapus/simpan tetap diblokir agar tidak berdampak ke data asli.
 * @param {boolean} includeSecretScores - Apakah menyertakan lembar skor rahasia (hanya untuk staff/juri)
 */
export async function fetchAllDataFromSheet(includeSecretScores = false, token) {
  const result = await readSheet({ action: 'getAll', includeSecretScores }, token);
  return isLocalhost() ? { ...result, sandboxClone: true } : result;
}

function sessionToken() {
  try { return globalThis.sessionStorage?.getItem('lbb_last_google_token') || ''; } catch { return ''; }
}

// Kirim kredensial di body POST agar tidak tersimpan di URL.
async function readSheet(query, accessToken = sessionToken()) {
  if (!isGoogleSheetConfigured()) return { success: false, error: 'Server belum dikonfigurasi.' };
  try {
    const response = await fetch(APPS_SCRIPT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'read', query, accessToken }),
      signal: AbortSignal.timeout(30000),
    });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const result = await response.json();
    if (result?.code === 'SESSION_EXPIRED' && accessToken && accessToken === sessionToken()) {
      window.dispatchEvent(new Event('lbb-session-expired'));
    }
    return result;
  } catch (error) {
    return { success: false, error: error.message };
  }
}

export function fetchRegistrationStatus(regCode) {
  return readSheet({ action: 'registrationStatus', regCode }, '');
}

export function fetchParticipantTeamScore(teamId) {
  return readSheet({ action: 'getTeamScore', teamId });
}

/**
 * Cek status koneksi Google Apps Script
 */
export async function pingSheetDatabase() {
  if (!isGoogleSheetConfigured()) {
    return { connected: false, message: 'URL Google Apps Script belum dikonfigurasi di .env' };
  }

  try {
    const url = `${APPS_SCRIPT_URL}?action=ping&t=${Date.now()}`;
    const response = await fetch(url, { method: 'GET', mode: 'cors' });
    const result = await response.json();
    return {
      connected: result.success === true,
      spreadsheetName: result.spreadsheetName,
      message: result.message || 'Terhubung ke Google Spreadsheet'
    };
  } catch (error) {
    return { connected: false, message: error.message };
  }
}

/**
 * Mengecek ketersediaan email peleton ke Google Apps Script secara langsung.
 * 1 Peleton hanya boleh 1 Gmail.
 * @param {string} email - Alamat email yang ingin dicek
 */
export async function checkEmailAvailability(email, token) {
  if (isLocalhost()) return { success: true, isRegistered: false };
  return readSheet({ action: 'checkEmail', email }, token);
}
