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
  if (isPublicLogoRef(team?.schoolLogoUrl)) return team.schoolLogoUrl;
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
      result = { success: false, error: 'Tidak dapat menyimpan perubahan. Periksa koneksi atau hubungi panitia.' };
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
    return { success: false, error: 'Tidak dapat menghubungi server. Silakan coba kembali.' };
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
export async function fetchAllDataFromSheet(includeSecretScores = false, token, startSession = false) {
  const result = await readSheet({ action: 'getAll', includeSecretScores }, token, startSession);
  return isLocalhost() ? { ...result, sandboxClone: true } : result;
}

export const APP_SESSION_KEY = 'lbb_app_session_v2';
const APP_TICKET_PATTERN = /^lbb_session_v2_[0-9a-f-]{72}$/i;
export function sessionToken() {
  try {
    const ticket = globalThis.localStorage?.getItem(APP_SESSION_KEY) || '';
    return APP_TICKET_PATTERN.test(ticket) ? ticket : '';
  } catch { return ''; }
}
export function storeAppSession(ticket) {
  if (!APP_TICKET_PATTERN.test(ticket || '')) return false;
  try {
    globalThis.localStorage?.setItem(APP_SESSION_KEY, ticket);
    return sessionToken() === ticket;
  } catch { return false; }
}
export function forgetAppSession() {
  try { globalThis.localStorage?.removeItem(APP_SESSION_KEY); } catch {}
}

// Kirim kredensial di body POST agar tidak tersimpan di URL.
async function readSheet(query, accessToken = sessionToken(), startSession = false) {
  if (!isGoogleSheetConfigured()) return { success: false, error: 'Server belum dikonfigurasi.' };
  try {
    const response = await fetch(APPS_SCRIPT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'read', query, accessToken, ...(startSession ? { startSession: true } : {}) }),
      signal: AbortSignal.timeout(query.action === 'registrationReceipt' ? 90000 : 30000),
    });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const result = await response.json();
    if (result?.code === 'SESSION_EXPIRED' && accessToken && accessToken === sessionToken()) {
      window.dispatchEvent(new Event('lbb-session-expired'));
    }
    return result;
  } catch (error) {
    return { success: false, error: 'Tidak dapat menghubungi server. Silakan coba kembali.' };
  }
}

// Pencabutan sesi backend dilakukan sebelum token Google dicabut.
export async function endStaffSession(token) {
  if (!token || !isGoogleSheetConfigured() || isLocalhost()) return;
  try {
    await fetch(APPS_SCRIPT_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'endSession', accessToken: token }), signal: AbortSignal.timeout(5000) });
  } catch { /* Google OAuth revoke dan batas waktu server tetap berlaku. */ }
}

export const isPublicLogoRef = ref => typeof ref === 'string' && /^lbb-logo:\/\/[A-Za-z0-9_-]{1,100}\/[A-Za-z0-9_-]{43}$/.test(ref);
const publicLogoRequests = new Map();
const publicLogoCache = new Map();
export async function fetchPublicSchoolLogo(ref) {
  if (!isPublicLogoRef(ref)) return null;
  const [,teamId,revision] = /^lbb-logo:\/\/([A-Za-z0-9_-]{1,100})\/([A-Za-z0-9_-]{43})$/.exec(ref);
  const now=Date.now(), cached=publicLogoCache.get(ref);
  if (cached && cached.expires>now) return cached.blob;
  if (cached) publicLogoCache.delete(ref);
  const requestKey=ref+':'+sessionToken();
  if (!publicLogoRequests.has(requestKey)) {
    const query={action:'publicSchoolLogo',teamId,revision};
    publicLogoRequests.set(requestKey,(async()=>{
      let r=await readSheet(query,''); const publiclyVisible=Boolean(r?.success);
      if (!r?.success && sessionToken() && r?.code!=='RATE_LIMITED') r=await readSheet(query);
      const d=r?.data;
      if (!r?.success || !d?.base64 || d.base64.length>350000 || !/^image\/(png|jpeg|webp)$/.test(d.mime)) return null;
      const raw=atob(d.base64),blob=new Blob([Uint8Array.from(raw,c=>c.charCodeAt(0))],{type:d.mime});
      if (publiclyVisible) {
        if(publicLogoCache.size>=48) publicLogoCache.delete(publicLogoCache.keys().next().value);
        publicLogoCache.set(ref,{blob,expires:Date.now()+300000});
      }
      return blob;
    })().catch(()=>null).finally(()=>publicLogoRequests.delete(requestKey)));
  }
  return publicLogoRequests.get(requestKey);
}
export async function resolveSchoolLogoForExport(ref) {
  if (!isPublicLogoRef(ref) && !isPrivateAttachmentRef(ref)) return ref;
  const blob=await (isPublicLogoRef(ref)?fetchPublicSchoolLogo(ref):fetchPrivateAttachment(ref));
  if(!blob)return '';
  return new Promise(resolve=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>resolve('');reader.readAsDataURL(blob);});
}

export const isPrivateAttachmentRef = ref => typeof ref === 'string' && ref.startsWith('lbb-attachment://');
const attachmentRequests = new Map();
// Older teams may have a raw Drive URL instead of a portal reference.
// Bind it to this team's registered letter and let the server check the session.
export async function fetchRecommendationLetter(teamId, source) {
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(teamId || '') || typeof source !== 'string') return null;
  const prefix = `lbb-attachment://${teamId}/files.recommendationLetter.url/`;
  if (source.startsWith(prefix)) return fetchPrivateAttachment(source);
  if (!/^https:\/\/drive\.google\.com\/(?:file\/d\/|open\?id=)/.test(source)) return null;
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(source));
  const revision = btoa(String.fromCharCode(...new Uint8Array(hash)))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return fetchPrivateAttachment(prefix + revision);
}

export async function fetchPrivateAttachment(ref) {
  const match = /^lbb-attachment:\/\/([A-Za-z0-9_-]{1,100})\/([A-Za-z0-9_.]+)\/([A-Za-z0-9_-]+)$/.exec(ref || '');
  if (!match || !sessionToken() || isLocalhost()) return null;
  // Deduplicate in-flight requests only, never store bytes in persistent storage.
  const key = sessionToken() + ':' + ref;
  if (!attachmentRequests.has(key)) attachmentRequests.set(key,
    readSheet({ action: 'teamAttachment', teamId: match[1], field: match[2], revision:match[3] })
      .then(result => {
        const data = result?.data;
        if (!result?.success || !data?.base64 || !/^(image\/(jpeg|png|webp)|application\/pdf)$/.test(data.mime)) return null;
        const raw = atob(data.base64);
        return new Blob([Uint8Array.from(raw, c => c.charCodeAt(0))], {type:data.mime});
      }).catch(() => null).finally(() => attachmentRequests.delete(key)));
  return attachmentRequests.get(key);
}

export function fetchSchoolLogoPreviews(teamIds) {
  // No production call from local sandbox; do not persist preview bytes.
  if (isLocalhost() || !sessionToken() || !Array.isArray(teamIds) || !teamIds.length) {
    return Promise.resolve({ success: false, data: {} });
  }
  return readSheet({ action: 'schoolLogoPreviews', teamIds: teamIds.slice(0, 6) });
}

export function fetchRegistrationStatus(regCode) {
  return readSheet({ action: 'registrationStatus', regCode }, '');
}

export function fetchSignedRegistrationReceipt(teamId) {
  if (!sessionToken() || typeof teamId !== 'string' || !/^[A-Za-z0-9_-]{1,100}$/.test(teamId)) {
    return Promise.resolve({success:false,error:'Sesi atau peleton tidak valid.'});
  }
  return readSheet({action:'registrationReceipt',teamId});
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
