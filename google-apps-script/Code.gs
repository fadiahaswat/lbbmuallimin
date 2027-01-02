/**
 * ============================================================================
 * GOOGLE APPS SCRIPT UNIVERSAL DATABASE & AUTO DRIVE STORAGE (Code.gs)
 * Lomba Baris-Berbaris (LBB) Mu'allimin 2026 / Sistem Aplikasi Universal
 * ============================================================================
 * 
 * SOLUSI ANTI-JEBOL 50.000 KARAKTER & MUDAH DIKELOLA MANUSIA:
 * 1. AUTO EXTRACT DRIVE FILE:
 *    Semua gambar/dokumen (Base64) otomatis diubah jadi file di Google Drive.
 *    Kolom sheet hanya berisi URL singkat (~60 karakter). Tidak ada Base64 di sel!
 * 2. AUTO FLATTEN TABEL UTAMA (Human-Readable):
 *    Di tab 'teams', file lampiran dipecah menjadi kolom-kolom link bersih:
 *    - 'file_logo_sekolah', 'file_ktp_official', 'file_bukti_bayar', dll.
 *    Panitia bisa langsung KLIK LINKNYA tanpa harus baca JSON rumit!
 * 3. AUTO TAB RELASIONAL (NORMALISASI DATA BESAR):
 *    Data susunan 25 personel peleton ('roster') otomatis dibuatkan Tab tersendiri:
 *    - Tab 'team_roster': Berisi baris-baris nama anggota, NISN, kelas, jabatan per tim.
 *    Ini membuat tab 'teams' tetap ringkas, bersih, dan tab 'team_roster' rapi per baris.
 * 4. AUTO SPLIT CHUNK (Safety Net < 40.000 karakter):
 *    Jika ada kolom JSON atau teks kustom yang mendekati batas 40.000 karakter,
 *    script otomatis memecahnya ke kolom sambungan (_part2, _part3, dst).
 * ============================================================================
 */

var CONFIG = {
  DEFAULT_SHEET: 'SystemInfo',
  HEADER_ROW: 1,
  ID_COLUMN_NAME: 'id',
  DRIVE_FOLDER_NAME: 'LBB_Muallimin_Private_2027',
  MAX_CELL_CHARS: 40000, // Batas aman di bawah 50.000 karakter Google Sheets
};

/**
 * Handle GET Request
 */
function rows_(ss, name) {
  var sheet = ss.getSheetByName(name);
  return sheet ? readSheetData(sheet) : [];
}

function pick_(row, names) {
  var result = {};
  names.split(' ').forEach(function(key) {
    if (Object.prototype.hasOwnProperty.call(row, key)) result[key] = row[key];
  });
  return result;
}

function denied_(message) {
  return jsonResponse({ success: false, error: message || 'Akses ditolak.' });
}

// All public POST bodies are untrusted. Validate structure before Google
// token verification or spreadsheet/Drive access. Limits accommodate complete
// participant roster/photo uploads, not unbounded nested data.
var MAX_REQUEST_CHARS_ = 48 * 1024 * 1024;
function safeRecordKey_(key) {
  return typeof key === 'string' && key.length > 0 && key.length <= 160 &&
    !/^(?:__proto__|prototype|constructor)$/.test(key) && !/^[\s\u0000-\u001f]*[=+\-@]/.test(key) &&
    !/[\u0000-\u001f\u007f]/.test(key);
}
function recordObject_(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
function safeRequestTree_(root) {
  var todo = [{value:root,depth:0}], nodes=0;
  while(todo.length) {
    var node=todo.pop(), value=node.value;
    if (++nodes>45000 || node.depth>24) return false;
    if (typeof value==='number' && !isFinite(value)) return false;
    if (typeof value==='string' && value.length>8*1024*1024) return false;
    if (!value || typeof value!=='object') continue;
    var keys=Object.keys(value);
    if(keys.length>1000) return false;
    for(var i=0;i<keys.length;i++) {
      var key=keys[i];
      if(!safeRecordKey_(key)) return false;
      todo.push({value:value[key],depth:node.depth+1});
    }
  }
  return true;
}
function validEnvelope_(payload) {
  if (!recordObject_(payload) || !safeRequestTree_(payload)) return false;
  if (payload.accessToken != null && (typeof payload.accessToken !== 'string' || payload.accessToken.length > 2048)) return false;
  var action=payload.action || 'upsert';
  if (['read','endSession','upsert','bulkSync','bulkUpsert','delete','clearTable','cleanupDeadColumns'].indexOf(action)<0) return false;
  if (payload.table != null && typeof payload.table!=='string') return false;
  if (action==='read') return !payload.query || recordObject_(payload.query);
  if (action==='upsert') return recordObject_(payload.data || payload.item || {});
  if (action==='bulkSync'||action==='bulkUpsert') {
    var items=payload.data || payload.items || [];
    return recordObject_(items) || (Array.isArray(items) && items.length<=500 && items.every(recordObject_));
  }
  if (action==='delete') return typeof (payload.id || payload.data?.id)==='string';
  return true;
}
// Google handles the password/MFA challenge. This bounds repeated Web App
// token-introspection calls; normal app tickets do not consume this budget.
// Apps Script has no trusted caller IP; use a short best-effort global budget
// and a token digest (never save the raw Google token).
function allowGoogleGrant_(token) {
  var cache=CacheService.getScriptCache(), lock=LockService.getScriptLock();
  var bucket=Math.floor(Date.now()/60000);
  try {
    lock.waitLock(1500);
    var globalKey='LBB_GOOGLE_GRANT_GLOBAL_'+bucket, tokenKey='LBB_GOOGLE_GRANT_TOKEN_'+bucket+'_'+digest_(token);
    var total=Number(cache.get(globalKey)||0), perToken=Number(cache.get(tokenKey)||0);
    if(total>=240 || perToken>=40) return false;
    cache.put(globalKey,String(total+1),75);
    cache.put(tokenKey,String(perToken+1),75);
    return true;
  } catch (_) { return false; }
  finally { try { lock.releaseLock(); } catch (_) {} }
}
function safeSpreadsheetCell_(value) {
  // Preserve numeric types and treat user-supplied formula-like text literally.
  return typeof value==='string' && /^[\s\u0000-\u001f]*[=+\-@]/.test(value) ? "'"+value : value;
}

function identify_(token) {
  if (!token) return { role: 'publik' };
  var props = PropertiesService.getScriptProperties();
  var client = props.getProperty('LBB_GOOGLE_CLIENT_ID');
  if (!client) throw Error('LBB_GOOGLE_CLIENT_ID belum dikonfigurasi.');
  if (typeof token !== 'string' || token.length > 2048) return null;
  var response = UrlFetchApp.fetch('https://www.googleapis.com/oauth2/v2/tokeninfo?access_token=' + encodeURIComponent(token),
    { muteHttpExceptions: true, followRedirects: false });
  if (response.getResponseCode() === 400 || response.getResponseCode() === 401) return null;
  if (response.getResponseCode() !== 200) throw Error('Google tidak tersedia.');
  var info = JSON.parse(response.getContentText());
  if (info.audience !== client || (info.issued_to && info.issued_to !== client) ||
      !info.email || String(info.verified_email) !== 'true' || !(Number(info.expires_in) > 0)) return null;
  var email = info.email.toLowerCase();
  return currentActor_(email, Date.now() + Number(info.expires_in) * 1000);
}

var APP_SESSION_PREFIX = 'LBB_APP_SESSION_V2_';
var LOGIN_USED_PREFIX = 'LBB_LOGIN_USED_V2_';
var APP_TICKET_PREFIX = 'lbb_session_v2_';
var DAY_MS = 86400000;
function currentActor_(email, googleExpiresAt) {
  var staff = rows_(SpreadsheetApp.getActiveSpreadsheet(), 'staff_access').find(function(user) {
    return String(user.email).trim().toLowerCase() === email &&
      ['admin','superadmin','penginput','verifikator','finalisator','juri','dp','checkin','staging'].indexOf(user.role) >= 0;
  });
  if (staff && String(staff.disabled).toLowerCase() === 'true') {
    return { email: email, role: 'peserta', disabledStaff: true, googleExpiresAt: googleExpiresAt };
  }
  return { email: email, role: staff ? staff.role : 'peserta', staff: staff, googleExpiresAt: googleExpiresAt };
}
function digest_(value) {
  return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, value, Utilities.Charset.UTF_8)).replace(/=+$/, '');
}
function sessionExpired_() {
  return jsonResponse({ success: false, code: 'SESSION_EXPIRED', error: 'Sesi berakhir. Masuk kembali dengan Google.' });
}
function isAppTicket_(token) {
  return typeof token === 'string' && /^lbb_session_v2_[0-9a-f-]{72}$/i.test(token);
}
function participantEligible_(email) {
  return rows_(SpreadsheetApp.getActiveSpreadsheet(), 'teams').some(function(t) {
    return normalizeGmailAddress(t.email || '') === normalizeGmailAddress(email) &&
      t.status !== 'pending' && t.status !== 'rejected';
  });
}
function issueAppSession_(actor, googleToken) {
  if (!actor.email || actor.disabledStaff || (actor.role === 'peserta' && !participantEligible_(actor.email))) return false;
  var lock = LockService.getScriptLock();
  lock.waitLock(5000);
  try {
    var props = PropertiesService.getScriptProperties(), now = Date.now();
    var usedKey = LOGIN_USED_PREFIX + digest_(googleToken);
    if (props.getProperty(usedKey)) return false;
    var all = props.getProperties();
    Object.keys(all).forEach(function(k) {
      if (k.indexOf(APP_SESSION_PREFIX) !== 0 && k.indexOf(LOGIN_USED_PREFIX) !== 0) return;
      try { if (JSON.parse(all[k]).expiresAt <= now) props.deleteProperty(k); } catch (_) {}
    });
    var ticket = APP_TICKET_PREFIX + Utilities.getUuid() + Utilities.getUuid();
    var expiresAt = now + DAY_MS * (actor.role === 'superadmin' ? 30 : actor.role === 'peserta' ? 7 : 1);
    props.setProperty(usedKey, JSON.stringify({ expiresAt: actor.googleExpiresAt + 300000 }));
    props.setProperty(APP_SESSION_PREFIX + digest_(ticket), JSON.stringify({ email: actor.email, role: actor.role, expiresAt: expiresAt }));
    actor.appSession = ticket;
    actor.sessionExpiresAt = expiresAt;
    return true;
  } finally { lock.releaseLock(); }
}
function identifyAppSession_(ticket, end) {
  var props = PropertiesService.getScriptProperties(), key = APP_SESSION_PREFIX + digest_(ticket);
  var stored = props.getProperty(key);
  if (!stored) return null;
  var record = JSON.parse(stored);
  if (end) { props.deleteProperty(key); return { email: record.email, role: record.role }; }
  if (!(record.expiresAt > Date.now())) { props.deleteProperty(key); return null; }
  if(record.formTeam && (props.getProperty('LBB_REMINDER_LINKS')!=='true'||!reminderOwner_(record.formTeam,record.email))) return null;
  var actor = currentActor_(record.email);
  if (actor.disabledStaff || actor.role !== record.role || (actor.role === 'peserta' && !participantEligible_(actor.email))) {
    props.deleteProperty(key); return null;
  }
  actor.sessionExpiresAt = record.expiresAt;
  return actor;
}
// Apps Script tidak menyediakan alamat IP klien yang tepercaya. Batasi khusus
// lookup publik menurut anggaran global dan kode (bukan IP palsu dari klien).
// CacheService bersifat best-effort; untuk jaminan kuat gunakan gateway/WAF.
function allowRegistrationLookup_(code) {
  var now = Date.now();
  var windowId = Math.floor(now / 60000);
  var cache = CacheService.getScriptCache();
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(1500);
    var globalKey = 'LBB_STATUS_GLOBAL_' + windowId;
    var codeKey = 'LBB_STATUS_CODE_' + windowId + '_' + digest_(code);
    var total = Number(cache.get(globalKey) || 0), perCode = Number(cache.get(codeKey) || 0);
    if (total >= 120 || perCode >= 15) return false;
    cache.put(globalKey, String(total + 1), 75);
    cache.put(codeKey, String(perCode + 1), 75);
    return true;
  } catch (_) { return false; }
  finally { try { lock.releaseLock(); } catch (_) {} }
}
function doGet(e) {
  return readRequest_(e && e.parameter || {}, { role: 'publik' });
}

function scoreSummary_(row, own) {
  var result = pick_(row, 'id teamId status isLocked finalScore nilaiMurniPeleton nilaiAkhirPeleton nilaiMurniDanton nilaiAkhirDanton peletonPenalty dantonPenalty dantonSubstituted penalties durationSeconds');
  ['pbb','danton'].forEach(function(section) {
    result[section] = pick_(row[section] || {}, 'total nilaiMurni nilaiAkhir j1 j2 j3' + (own ? ' rubricScores' : ''));
  });
  if (!own) {
    // Dua total rubrik ini dipakai untuk memecah nilai seri dalam klasemen resmi.
    result.danton.rubricScores = pick_(row.danton?.rubricScores || {}, 'materi vokal');
  }
  if (own && row.juries) {
    result.juries = {};
    ['pos1','pos2','pos3'].forEach(function(pos) {
      if (row.juries[pos]) result.juries[pos] = pick_(row.juries[pos], 'total dantonTotal rubricScores dantonRubricScores');
    });
  }
  return result;
}

// Return tiny school-logo previews to authenticated admins only. No public link
// is created; clients cannot submit arbitrary Drive IDs. The owner must list the
// verified upload folder IDs in Script Properties (LBB_LOGO_READ_FOLDER_IDS).
function readSchoolLogoPreviews_(params, actor, teams) {
  if (!actor.staff || ['admin','superadmin'].indexOf(actor.role) < 0) return denied_();
  var requested = params.teamIds;
  if (!Array.isArray(requested) || !requested.length || requested.length > 6 ||
      requested.some(function(id) { return typeof id !== 'string' || !/^[a-zA-Z0-9_-]{1,100}$/.test(id); })) return denied_('Daftar peleton tidak valid.');
  var allowedFolders = String(PropertiesService.getScriptProperties().getProperty('LBB_LOGO_READ_FOLDER_IDS') || '')
    .split(',').map(function(id) { return id.trim(); }).filter(Boolean);
  if (!allowedFolders.length) return denied_('Folder logo belum dikonfigurasi.');
  var data = Object.create(null);
  var maxBytes = 256 * 1024;
  var accepted = /^image\/(png|jpeg|webp)$/;
  [...new Set(requested)].forEach(function(id) {
    var team = teams.find(function(t) { return String(t.id) === id && t.status !== 'rejected'; });
    if (!team) return;
    var raw = String(team.files?.schoolLogo?.url || team.file_logo_sekolah || '');
    var match = raw.match(/^https:\/\/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]{10,})(?:[/?#]|$)/);
    if (!match) return;
    try {
      var file = DriveApp.getFileById(match[1]);
      var parents = file.getParents();
      var authorized = false;
      while (parents.hasNext()) {
        if (allowedFolders.indexOf(parents.next().getId()) >= 0) { authorized = true; break; }
      }
      if (!authorized || !accepted.test(file.getMimeType()) || file.isTrashed()) return;
      var preview = file.getThumbnail();
      if (!preview && file.getSize() <= maxBytes) preview = file.getBlob();
      if (!preview || !accepted.test(preview.getContentType())) return;
      var bytes = preview.getBytes();
      if (bytes.length > maxBytes || !bytes.length) return;
      data[id] = 'data:' + preview.getContentType() + ';base64,' + Utilities.base64Encode(bytes);
    } catch (_) { /* Missing permission or deleted logo: keep the app fallback. */ }
  });
  return jsonResponse({ success: true, data: data });
}


// Private file access is by server-owned team and attachment slot, never a caller's Drive ID.
var PRIVATE_TEAM_FILE_KEYS = ['dantonCard','officialKtp','paymentProof','integrityPact','recommendationLetter'];
var PRIVATE_TEAM_FLAT = {dantonCard:'file_kartu_danton',officialKtp:'file_ktp_official',paymentProof:'file_bukti_bayar',integrityPact:'file_pakta_integritas',recommendationLetter:'file_surat_rekomendasi'};
function attachmentSlots_(team) {
  var slots = Object.create(null);
  PRIVATE_TEAM_FILE_KEYS.forEach(function(key) {
    var f = team.files && team.files[key] || {};
    var raw = f.url || team[PRIVATE_TEAM_FLAT[key]] || team['file_' + key];
    if (raw) slots['files.' + key + '.url'] = raw;
    if (key === 'integrityPact' && f.signatureUrl) slots['files.' + key + '.signatureUrl'] = f.signatureUrl;
  });
  var roster = team.roster || {};
  if (roster.danton?.photo) slots['roster.danton.photo'] = typeof roster.danton.photo === 'object' ? roster.danton.photo.url : roster.danton.photo;
  ['pasukan','cadangan','officials'].forEach(function(key) {
    if (Array.isArray(roster[key])) roster[key].forEach(function(person, i) {
      if (person?.photo) slots['roster.' + key + '.' + i + '.photo'] = typeof person.photo === 'object' ? person.photo.url : person.photo;
    });
  });
  return slots;
}
function attachmentDriveId_(value) {
  return typeof value === 'string' && (
    value.match(/^https:\/\/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]{10,})(?:[/?#]|$)/) ||
    value.match(/^https:\/\/drive\.google\.com\/open\?id=([A-Za-z0-9_-]{10,})(?:[&#]|$)/)
  )?.[1] || '';
}
function attachmentRef_(team, slot) { return 'lbb-attachment://' + team.id + '/' + slot + '/' + digest_(String(attachmentSlots_(team)[slot])); }
function setAttachmentSlot_(obj, slot, value) {
  var parts = slot.split('.'), node = obj;
  for (var i = 0; i < parts.length - 1; i++) {
    var k = parts[i];
    if (!node[k] || typeof node[k] !== 'object') node[k] = {};
    node = node[k];
  }
  node[parts[parts.length - 1]] = value;
}
function projectPrivateAttachments_(team) {
  if (PropertiesService.getScriptProperties().getProperty('LBB_PRIVATE_ATTACHMENT_REFS') !== 'true') return team;
  var projected = JSON.parse(JSON.stringify(team));
  var slots = attachmentSlots_(team);
  Object.keys(slots).forEach(function(slot) {
    if (!attachmentDriveId_(slots[slot])) return;
    var value = attachmentRef_(team, slot);
    setAttachmentSlot_(projected, slot, value);
    var match = slot.match(/^files\.([A-Za-z]+)\.url$/);
    if (match) {
      [PRIVATE_TEAM_FLAT[match[1]], 'file_' + match[1]].forEach(function(key) {
        if (key && projected[key]) projected[key] = value;
      });
    }
  });
  return projected;
}
function readTeamAttachment_(params, actor, teams) {
  var id = params.teamId, slot = params.field;
  if (!actor.email || typeof id !== 'string' || !/^[A-Za-z0-9_-]{1,100}$/.test(id) ||
      typeof slot !== 'string' || !/^(files\.(dantonCard|officialKtp|paymentProof|integrityPact|recommendationLetter)\.(url|signatureUrl)|roster\.(danton|(?:pasukan|cadangan|officials)\.\d{1,2})\.photo)$/.test(slot)) return denied_();
  var team = teams.find(function(t) { return String(t.id) === id; });
  if (!team) return denied_();
  var own = actor.role === 'peserta' && normalizeGmailAddress(actor.email) === normalizeGmailAddress(team.email || '');
  var admin = ['admin','superadmin'].indexOf(actor.role) >= 0;
  var rosterStaff = /^roster\./.test(slot) && ['dp','checkin','staging','juri'].indexOf(actor.role) >= 0;
  if (!own && !admin && !rosterStaff) return denied_();
  var raw = attachmentSlots_(team)[slot];
  if (params.revision && params.revision !== digest_(String(raw))) return denied_('Lampiran berubah. Muat ulang.');
  var fileId = attachmentDriveId_(raw);
  if (!fileId) return denied_('Lampiran tidak ditemukan.');
  // Do not serve an attachment if it has been linked to any other team.
  if (teams.some(function(t) { return String(t.id) !== id && Object.values(attachmentSlots_(t)).some(function(v) { return attachmentDriveId_(v) === fileId; }); })) return denied_();
  var folders = String(PropertiesService.getScriptProperties().getProperty('LBB_PRIVATE_ATTACHMENT_FOLDER_IDS') || '').split(',').map(function(x){return x.trim();}).filter(Boolean);
  if (!folders.length) return denied_('Folder lampiran belum dikonfigurasi.');
  try {
    var f = DriveApp.getFileById(fileId), parents = f.getParents(), ok = false;
    while (parents.hasNext()) if (folders.indexOf(parents.next().getId()) >= 0) ok = true;
    var mime = f.getMimeType();
    if (!ok || f.isTrashed() || !/^(image\/(jpeg|png|webp)|application\/pdf)$/.test(mime) ||
        (rosterStaff && !/^image\//.test(mime)) || Number(f.getSize()) > 5 * 1024 * 1024) return denied_();
    var blob = f.getBlob(), bytes = blob.getBytes();
    if (blob.getContentType() !== mime || !bytes.length || bytes.length > 5 * 1024 * 1024) return denied_();
    return jsonResponse({success:true,data:{mime:mime,base64:Utilities.base64Encode(bytes),name:f.getName()}});
  } catch (_) { return denied_('Lampiran tidak tersedia.'); }
}

// School-logo publication: a dedicated approved private Drive folder, with the
// public API exposing only a server-issued reference to the exact schoolLogo slot.
var PUBLIC_LOGO_MAX_BYTES = 256 * 1024;
function publicLogoFolder_() {
  var props = PropertiesService.getScriptProperties();
  var id = String(props.getProperty('LBB_PUBLIC_LOGO_FOLDER_ID') || '').trim();
  var privateIds = String(props.getProperty('LBB_PRIVATE_ATTACHMENT_FOLDER_IDS') || '').split(',').map(function(v){return v.trim();});
  var uploadId = String(props.getProperty('LBB_PRIVATE_UPLOAD_FOLDER_ID') || '').trim();
  if (!/^[A-Za-z0-9_-]{10,}$/.test(id) || !uploadId || privateIds.indexOf(uploadId)<0 || privateIds.indexOf(id) >= 0 || uploadId === id) return '';
  return id;
}
function logoMimeMatches_(mime, bytes) {
  var m = Array.prototype.map.call(bytes.slice(0,12), function(v){return v & 255;});
  if (mime === 'image/png') return [137,80,78,71,13,10,26,10].every(function(v,i){return m[i]===v;});
  if (mime === 'image/jpeg') return m[0]===255 && m[1]===216 && m[2]===255;
  if (mime === 'image/webp') return m[0]===82 && m[1]===73 && m[2]===70 && m[3]===70 && m[8]===87 && m[9]===69 && m[10]===66 && m[11]===80;
  return false;
}
function logoDigest_(teamId, raw) {return digest_(String(teamId) + '|' + String(raw));}
function publishedLogoRef_(team) {
  if (!publicLogoFolder_()) return '';
  var raw = team.files?.schoolLogo?.url;
  if (!attachmentDriveId_(raw)) return '';
  var rev = logoDigest_(team.id, raw);
  if (team.schoolLogoApprovedDigest !== rev) return '';
  return 'lbb-logo://' + team.id + '/' + rev;
}
function publicLogoEligible_(team) { return ['registered','verified','drawn'].indexOf(String(team.status)) >= 0; }
function projectLogo_(team, actor, full) {
  var ref = publishedLogoRef_(team);
  if (!ref || (!full && !publicLogoEligible_(team))) {
    if(full) return team;
    var safe=Object.assign({},team); delete safe.schoolLogoUrl; return safe;
  }
  var projected = JSON.parse(JSON.stringify(team));
  projected.schoolLogoUrl = ref;
  if (full) {
    projected.files.schoolLogo.url = ref;
    if (projected.file_logo_sekolah) projected.file_logo_sekolah = ref;
    if (projected.file_schoolLogo) projected.file_schoolLogo = ref;
    delete projected.schoolLogoApprovedDigest;
  }
  return projected;
}
function prepareSchoolLogo_(record, existing) {
  // Ignore all client-supplied publication flags; only this function sets them.
  delete record.schoolLogoUrl;
  record.schoolLogoApprovedDigest = existing?.schoolLogoApprovedDigest || '';
  if (!record.files || !Object.prototype.hasOwnProperty.call(record.files,'schoolLogo')) return record;
  var slot = record.files.schoolLogo;
  var raw = slot?.url;
  var old = existing?.files?.schoolLogo?.url || existing?.file_logo_sekolah;
  if (raw === old) return record;
  record.schoolLogoApprovedDigest = '';
  if (!isDataUrl(raw)) return record;
  var id = publicLogoFolder_();
  if (!id) {
    if (PropertiesService.getScriptProperties().getProperty('LBB_PUBLIC_LOGO_FOLDER_ID')) throw Error('Folder logo terpisah tidak valid.');
    return record; // Existing workflow until explicitly configured.
  }
  var parts = raw.split(';base64,');
  var mime = parts[0].replace(/^data:/,'');
  if (!/^(image\/(png|jpeg|webp))$/.test(mime) || !parts[1] || parts[1].length > 7 * 1024 * 1024) throw Error('Logo wajib PNG, JPG atau WebP.');
  var bytes = Utilities.base64Decode(parts[1]);
  if (!bytes.length || bytes.length > 5 * 1024 * 1024 || !logoMimeMatches_(mime, bytes)) throw Error('Logo bukan gambar yang valid.');
  // Only this explicitly designated upload slot reaches the dedicated folder.
  var folder = DriveApp.getFolderById(id);
  if (folder.getSharingAccess() !== DriveApp.Access.PRIVATE) throw Error('Folder logo harus privat.');
  var url = uploadBase64ToDrive(raw, String(record.id) + '_school_logo', folder);
  if (!attachmentDriveId_(url)) throw Error('Logo gagal disimpan.');
  record.files.schoolLogo = Object.assign({},slot,{url:url,isGoogleDrive:true});
  record.schoolLogoApprovedDigest = logoDigest_(record.id,url);
  return record;
}
function allowPublicLogoRead_(teamId) {
  var lock = LockService.getScriptLock(), cache = CacheService.getScriptCache();
  try {
    lock.waitLock(1500);
    var minute = Math.floor(Date.now()/60000);
    var keys = ['LBB_LOGO_PUBLIC_GLOBAL_'+minute,'LBB_LOGO_PUBLIC_TEAM_'+minute+'_'+digest_(teamId)];
    var totals = keys.map(function(k){return Number(cache.get(k)||0);});
    if (totals[0]>=600 || totals[1]>=120) return false;
    keys.forEach(function(k,i){cache.put(k,String(totals[i]+1),75);});
    return true;
  } catch (_) {return false;} finally {try{lock.releaseLock();}catch(_){}}
}
function readPublicSchoolLogo_(params, actor, teams) {
  var id = params.teamId, rev = params.revision;
  if (typeof id !== 'string' || !/^[A-Za-z0-9_-]{1,100}$/.test(id) ||
      typeof rev !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(rev)) return denied_();
  if (!allowPublicLogoRead_(id)) return jsonResponse({success:false,code:'RATE_LIMITED',error:'Coba lagi dalam satu menit.'});
  var team = teams.find(function(t){return String(t.id)===id;});
  var folderId = publicLogoFolder_();
  if (!team || !folderId || publishedLogoRef_(team) !== 'lbb-logo://' + id + '/' + rev) return denied_();
  var owner = actor.email && normalizeGmailAddress(actor.email) === normalizeGmailAddress(team.email||'');
  if (!publicLogoEligible_(team) && !owner && ['admin','superadmin'].indexOf(actor.role)<0) return denied_();
  var fileId = attachmentDriveId_(team.files.schoolLogo.url);
  // Never proxy any document also referenced by a private field, even by this team.
  if (teams.some(function(t){return Object.values(attachmentSlots_(t)).some(function(v){return attachmentDriveId_(v)===fileId;});})) return denied_();
  try {
    if (DriveApp.getFolderById(folderId).getSharingAccess() !== DriveApp.Access.PRIVATE) return denied_();
    var file = DriveApp.getFileById(fileId), parents = file.getParents(), ids=[];
    while(parents.hasNext()) ids.push(parents.next().getId());
    var mime = file.getMimeType();
    if (ids.length!==1 || ids[0]!==folderId || file.isTrashed() || !/^image\/(png|jpeg|webp)$/.test(mime)) return denied_();
    var cache = CacheService.getScriptCache(), key='LBB_PUBLIC_LOGO_BYTES_'+rev;
    var cached=cache.get(key);
    if (cached) return jsonResponse({success:true,data:JSON.parse(cached)});
    // Prefer original (preserving PNG transparency); larger originals use only a
    // bounded raster thumbnail. Never send file names, Drive IDs, or other fields.
    if (Number(file.getSize())>5*1024*1024) return denied_();
    var blob=Number(file.getSize())<=PUBLIC_LOGO_MAX_BYTES?file.getBlob():file.getThumbnail();
    if (!blob) return denied_();
    var contentType=blob.getContentType(), bytes=blob.getBytes();
    if (!bytes.length || bytes.length>PUBLIC_LOGO_MAX_BYTES || !logoMimeMatches_(contentType,bytes)) return denied_();
    var data={mime:contentType,base64:Utilities.base64Encode(bytes)};
    var encoded=JSON.stringify(data);
    if (encoded.length<95000) cache.put(key,encoded,300);
    return jsonResponse({success:true,data:data});
  } catch (_) {return denied_('Logo tidak tersedia.');}
}

// Retain only files previously belonging to this exact team; new files must arrive
// as validated uploads. A roster swap can carry a previously issued photo ref.
// Validate only changed draws; unrelated roster edits and historical quota stay intact.
function validDrawBatch_(prior, changes) {
  var bibs = {SD:[111,113,115,117,119,131,133,135,137],SMP:[222,224,226,228,240,242,244,246,248,260,262,264,266,268,280,282,284,286]};
  var next = prior.filter(function(t){ return !changes.some(function(c){return String(c.id) === String(t.id);}); }).concat(changes);
  return changes.every(function(c) {
    if (c.lotNumber == null || c.lotNumber === '') return true;
    var old = prior.find(function(t){return String(t.id) === String(c.id);});
    if (old && old.jenjang === c.jenjang && String(old.lotNumber) === String(c.lotNumber) && String(old.chestNumber) === String(c.chestNumber)) return true;
    var lot = Number(c.lotNumber), list = bibs[c.jenjang];
    if (!Array.isArray(list) || !Number.isInteger(lot) || lot < 1 || lot > list.length || Number(c.chestNumber) !== list[lot-1]) return false;
    return next.filter(function(t){return t.jenjang === c.jenjang && Number(t.lotNumber) === lot;}).length === 1;
  });
}

function validateTeamAttachmentWrite_(item, existing) {
  var old = existing ? attachmentSlots_(existing) : {};
  var slots = attachmentSlots_(item);
  var oldIds = Object.values(old).map(attachmentDriveId_).filter(Boolean);
  Object.keys(slots).forEach(function(slot) {
    var v = slots[slot];
    if (v === '#' || !v || isDataUrl(v)) return;
    if (typeof v !== 'string') throw Error('Lampiran tidak valid.');
    var prefix = 'lbb-attachment://' + item.id + '/';
    if (v.indexOf(prefix) === 0) {
      var source = v.slice(prefix.length).split('/');
      v = old[source[0]];
      if (!v || source[1] !== digest_(String(v))) throw Error('Referensi lampiran tidak valid.');
    }
    if (!attachmentDriveId_(v) || oldIds.indexOf(attachmentDriveId_(v)) < 0) throw Error('Lampiran harus diunggah melalui formulir.');
    setAttachmentSlot_(item, slot, v);
  });
  // Canonical school logo may stay public, but never copy a private attachment there.
  var logo = item.files?.schoolLogo?.url;
  var oldLogo = existing?.files?.schoolLogo?.url || existing?.file_logo_sekolah;
  if (typeof logo==='string' && logo.indexOf('lbb-logo://')===0 && existing && logo===publishedLogoRef_(existing)) {
    item.files.schoolLogo.url=oldLogo; logo=oldLogo;
  }
  if (logo && logo !== '#' && !isDataUrl(logo) && logo !== oldLogo) throw Error('Logo harus diunggah melalui formulir.');
  // Flat fields are generated from canonical files; do not permit callers to inject arbitrary links.
  Object.keys(PRIVATE_TEAM_FLAT).forEach(function(key) {
    delete item[PRIVATE_TEAM_FLAT[key]];
    delete item['file_' + key];
  });
  delete item.file_logo_sekolah;
  return item;
}

// Deadline in WIB: the entire displayed 23.59 minute is still open.
function participantDeadlineGuard_(item, previous, now) {
  if (!previous) return '';
  function clean(value) {
    var v = String(value == null ? '' : value).trim();
    return v === '-' || v === '#' || v.toLowerCase() === 'belum diisi' ? '' : v;
  }
  function fileIdentity(value) { return attachmentDriveId_(value) || clean(value); }
  function protectedFiles(team) {
    var slots = attachmentSlots_(team);
    slots['files.schoolLogo.url'] = team.files?.schoolLogo?.url || team.file_logo_sekolah || team.file_schoolLogo;
    return JSON.stringify(Object.keys(slots).sort().filter(function(k){return fileIdentity(slots[k]);}).map(function(k){return [k,fileIdentity(slots[k])];}));
  }
  function person(p, fallback) {
    p = p || {};
    // Compare real identity; empty UI template positions and normalized role labels are harmless.
    return ['name','nisn','class','birthPlace','birthDate','medicalHistory','phone','safNumber','banjarNumber','category'].map(function(k) {
      return clean(k === 'name' ? (clean(p.name) || fallback) : (k === 'category' ? '' : p[k]));
    });
  }
  function rosterIdentity(team) {
    var r=team.roster || {};
    var out = [person(r.danton, clean(team.dantonName))];
    ['pasukan','cadangan','officials'].forEach(function(k) {
      out.push((Array.isArray(r[k]) ? r[k] : []).map(function(p,i){return [i,person(p,'')];}).filter(function(x){return x[1].some(Boolean);}));
    });
    return JSON.stringify(out);
  }
  if (now >= Date.parse('2027-01-11T00:00:00+07:00')) {
    if (protectedFiles(item) !== protectedFiles(previous) || rosterIdentity(item) !== rosterIdentity(previous) ||
        clean(item.dantonName) !== clean(previous.dantonName) ||
        JSON.stringify(item.dantonChangeHistory || []) !== JSON.stringify(previous.dantonChangeHistory || []))
      return 'Batas unggah berkas dan perubahan personel mandiri 10 Januari 2027, 23.59 WIB telah lewat. Hubungi panitia.';
    // Freeze prior content, not UI-normalized metadata. Restore legacy flat refs removed by validation.
    ['files','roster','dantonName','dantonChangeHistory','file_logo_sekolah','file_schoolLogo'].concat(Object.values(PRIVATE_TEAM_FLAT),PRIVATE_TEAM_FILE_KEYS.map(function(k){return 'file_'+k;})).forEach(function(k){
      if (Object.prototype.hasOwnProperty.call(previous,k)) item[k]=previous[k]; else delete item[k];
    });
  }
  if (now >= Date.parse('2027-01-13T00:00:00+07:00')) {
    var old=previous.vehicleSurveys?.trialAttendance, next=item.vehicleSurveys?.trialAttendance;
    if (clean(old?.status) !== clean(next?.status)) return 'Batas konfirmasi UCL 12 Januari 2027, 23.59 WIB telah lewat. Hubungi panitia.';
    if (item.vehicleSurveys) {
      if (old) item.vehicleSurveys.trialAttendance=old; else delete item.vehicleSurveys.trialAttendance;
    }
  }
  return '';
}

function readRequest_(params, actor) {
  try {
    var action = params.action || 'get';
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    if (action === 'ping') return jsonResponse({ success: true, timestamp: new Date().toISOString() });
    var role = actor.role;
    var admin = role === 'admin' || role === 'superadmin';
    var scoring = admin || ['penginput','juri','verifikator','finalisator'].indexOf(role) >= 0;
    if (action === 'schoolLogoPreviews') {
      if (!admin || !actor.email) return denied_();
      return readSchoolLogoPreviews_(params, actor, rows_(ss, 'teams'));
    }
    var teamFields = 'id schoolName jenjang status teamType category lotNumber chestNumber';
    if (action === 'registrationStatus') {
      var code = String(params.regCode || '').trim().toUpperCase();
      if (!/^LBB27-(SD|SMP)-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code)) return denied_('Format kode tidak valid.');
      if (!actor.email && !allowRegistrationLookup_(code)) return jsonResponse({ success: false, code: 'RATE_LIMITED', error: 'Terlalu banyak pengecekan status. Coba lagi dalam satu menit.' });
      var found = rows_(ss, 'teams').find(function(t) { return t.regCode === code; });
      return jsonResponse({ success: true, data: found ? pick_(found, teamFields + ' regCode') : null });
    }
    var teams = rows_(ss, 'teams');
    if (action === 'registrationReceipt') return readSignedRegistrationReceipt_(params, actor, teams);
    if (action === 'teamAttachment') return readTeamAttachment_(params, actor, teams);
    if (action === 'publicSchoolLogo') return readPublicSchoolLogo_(params, actor, teams);
    if (action === 'checkEmail' || action === 'getTeamScore') {
      if (!actor.email) return denied_();
      params.email = actor.email;
    }

    if (action === 'checkEmail') {
      var emailToCheck = String(params.email || '').trim().toLowerCase();
      var normToCheck = normalizeGmailAddress(emailToCheck);
      var allTeams = teams;
      var matchedTeam = null;
      for (var emIdx = 0; emIdx < allTeams.length; emIdx++) {
        var tItem = allTeams[emIdx];
        if (String(tItem.status || '').toLowerCase() === 'rejected') continue;
        var rowEm = String(tItem.email || '').trim().toLowerCase();
        if (rowEm && (rowEm === emailToCheck || normalizeGmailAddress(rowEm) === normToCheck)) {
          matchedTeam = {
            id: tItem.id,
            schoolName: tItem.schoolName || tItem.platoonName || 'Peleton Lain',
            jenjang: tItem.jenjang
          };
          break;
        }
      }
      return jsonResponse({
        success: true,
        isRegistered: Boolean(matchedTeam),
        team: matchedTeam,
        timestamp: new Date().toISOString()
      });
    }

    // Endpoint privat peserta: mengambil nilai milik tim sendiri (rolling release >= 1 jam pascatampil setelah disahkan)
    if (action === 'getTeamScore') {
      var reqTeamId = String(params.teamId || '').trim();
      var reqEmail = String(params.email || '').trim().toLowerCase();
      var reqNormEmail = normalizeGmailAddress(reqEmail);

      if (!reqTeamId || !reqEmail) {
        return jsonResponse({
          success: false,
          released: false,
          error: 'Parameter teamId dan email wajib disertakan.'
        });
      }

      var allTeamsList = teams;
      var verifiedTeam = null;
      for (var tIdx = 0; tIdx < allTeamsList.length; tIdx++) {
        var rowT = allTeamsList[tIdx];
        if (String(rowT.id || '').trim() === reqTeamId) {
          var rowEmail = String(rowT.email || '').trim().toLowerCase();
          if (rowEmail && (rowEmail === reqEmail || normalizeGmailAddress(rowEmail) === reqNormEmail)) {
            verifiedTeam = rowT;
          }
          break;
        }
      }

      if (!verifiedTeam) {
        return jsonResponse({
          success: false,
          released: false,
          error: 'Akses ditolak: Akun tidak cocok dengan peleton yang diminta.'
        });
      }

      var settingsSh = ss.getSheetByName('settings');
      var settingsRows = settingsSh ? readSheetData(settingsSh) : [];
      var currentSettings = settingsRows.length > 0 ? settingsRows[0] : {};
      var isGlobalPublished = currentSettings.announcementPublished === true || currentSettings.announcementPublished === 'true';

      var stagingSh = ss.getSheetByName('staging');
      var stagingRows = stagingSh ? readSheetData(stagingSh) : [];
      var teamStaging = null;
      for (var stIdx = 0; stIdx < stagingRows.length; stIdx++) {
        var stRow = stagingRows[stIdx];
        if (String(stRow.teamId || stRow.id || '').trim() === reqTeamId) {
          teamStaging = stRow;
          break;
        }
      }

      var scoresSh = ss.getSheetByName('scores');
      var scoreRows = scoresSh ? readSheetData(scoresSh) : [];
      var teamScoreRow = null;
      for (var scIdx = 0; scIdx < scoreRows.length; scIdx++) {
        var scRow = scoreRows[scIdx];
        if (String(scRow.teamId || scRow.id || '').trim() === reqTeamId) {
          teamScoreRow = scRow;
          break;
        }
      }

      var isFinalized = Boolean(
        teamScoreRow &&
        (teamScoreRow.status === 'finalized' || teamScoreRow.isLocked === true || teamScoreRow.isLocked === 'true')
      );
      var finishedAtStr = (teamStaging && teamStaging.finishedAt) || (teamScoreRow && teamScoreRow.finishedAt) || '';
      var finishedMs = finishedAtStr ? new Date(finishedAtStr).getTime() : NaN;
      var hasFinishedAt = !isNaN(finishedMs) && finishedMs > 0;
      var delayMs = 60 * 60 * 1000; // 1 jam pascatampil
      var releaseAtMs = hasFinishedAt ? (finishedMs + delayMs) : null;
      var nowMs = new Date().getTime();
      var forceReleased = Boolean(
        teamScoreRow &&
        (teamScoreRow.forceReleased === true || teamScoreRow.forceReleased === 'true' || teamScoreRow.releasedToParticipantAt)
      );

      var canRelease = false;
      var releaseReason = 'not_performed';

      if (isGlobalPublished && isFinalized) {
        canRelease = true;
        releaseReason = 'announcement_published';
      } else if (isFinalized) {
        if (forceReleased || !hasFinishedAt || nowMs >= releaseAtMs) {
          canRelease = true;
          releaseReason = forceReleased ? 'manual_release' : (hasFinishedAt ? 'rolling_release_ready' : 'finalized_no_staging_timestamp');
        } else {
          canRelease = false;
          releaseReason = 'waiting_release_window';
        }
      } else {
        canRelease = false;
        releaseReason = hasFinishedAt || (teamStaging && teamStaging.stage === 'finished') ? 'awaiting_finalization' : 'not_performed';
      }

      return jsonResponse({
        success: true,
        released: canRelease,
        canShowRank: isGlobalPublished,
        isFinalized: isFinalized,
        reason: releaseReason,
        finishedAt: hasFinishedAt ? finishedAtStr : null,
        releaseAt: releaseAtMs ? new Date(releaseAtMs).toISOString() : null,
        remainingMs: releaseAtMs ? Math.max(0, releaseAtMs - nowMs) : 0,
        data: canRelease ? scoreSummary_(teamScoreRow, true) : null,
        timestamp: new Date().toISOString()
      });
    }

    var settings = rows_(ss, 'settings')[0] || {};
    var published = String(settings.announcementPublished) === 'true';
    function project(name) {
      if (name === 'teams') return teams.map(function(t) {
        if (admin || (actor.email && normalizeGmailAddress(t.email) === normalizeGmailAddress(actor.email))) return projectLogo_(projectPrivateAttachments_(t),actor,true);
        if (actor.staff) return pick_(projectLogo_(projectPrivateAttachments_(t),actor,false), teamFields + ' schoolLogoUrl regCode basecampNumber estimatedTime dantonName officialName trialNumber' +
          (['dp','checkin','staging','juri'].indexOf(role) >= 0 ? ' roster' : ''));
        return pick_(projectLogo_(t,actor,false), teamFields + ' schoolLogoUrl estimatedTime trialNumber');
      });
      if (name === 'users' && role === 'superadmin') return rows_(ss, 'staff_access');
      if (name === 'settings') return [admin ? settings : pick_(settings,
        'registrationOpen scoringOpen announcementPublished trialSchedulePublished trialScheduleRatifiedAt basecampPublished basecampRatifiedAt juknisPenilaianPublished juknisPenilaianRatifiedAt quotaSD quotaSMP currentWave eventDates activeAcademicYear' +
        (String(settings.trialSchedulePublished) === 'true' ? ' trialPlan' : '') +
        (role === 'checkin' ? ' trialAttendance' : '') +
        (published || role === 'finalisator' ? ' beritaAcaraUrl beritaAcaraUrlSD beritaAcaraUrlSMP' : ''))];
      if (name === 'staging') return rows_(ss, name).map(function(row) {
        if (actor.staff) return row;
        var safe = pick_(row, 'id teamId stage status finishedAt startedAt durationSeconds');
        if (actor.email && String(settings.basecampPublished) === 'true' && settings.basecampRatifiedAt) {
          Object.assign(safe, pick_(row, 'roomName basecampRoom room'));
          safe.basecamp = pick_(row.basecamp || {}, 'roomName roomLabel floor');
        }
        return safe;
      });
      if (name === 'scores') {
        if (scoring && (action === 'get' || params.includeSecretScores === true)) return rows_(ss, name);
        if (published) return rows_(ss, name).filter(function(row) {
          return row.status === 'finalized' || String(row.isLocked) === 'true';
        }).map(function(row) {
          var own = actor.email && teams.some(function(t) {
            return t.id === (row.teamId || row.id) && normalizeGmailAddress(t.email) === normalizeGmailAddress(actor.email);
          });
          return scoreSummary_(row, own);
        });
      }
      return null;
    }
    if (action === 'getAll') {
      var data = {};
      ['teams','settings','staging','scores','users'].forEach(function(name) {
        var list = project(name);
        if (list) data[name] = list;
      });
      return jsonResponse({ success: true, data: data, identity: { email: actor.email, role: role,
        user: actor.staff ? Object.assign(pick_(actor.staff, 'id name email role roleLabel avatar juryPosition juryJenjang'), {juryRestricted: role === 'juri' && strictJuryMode_()}) : null, sessionExpiresAt: actor.sessionExpiresAt || null, ...(actor.appSession ? {appSession: actor.appSession} : {}) }, timestamp: new Date().toISOString() });
    }
    if (action !== 'get') return denied_();
    var tableName = params.table || 'teams';
    var records = project(tableName);
    if (!records) return denied_();

    // Search Query (S dari SCRUD)
    var searchQuery = (params.q || params.search || '').trim().toLowerCase();
    if (searchQuery) {
      records = records.filter(function(row) {
        var str = JSON.stringify(row).toLowerCase();
        return str.indexOf(searchQuery) > -1;
      });
    }

    // Filter per kolom spesifik
    if (params.jenjang) {
      records = records.filter(function(row) { return row.jenjang === params.jenjang; });
    }
    if (params.status) {
      records = records.filter(function(row) { return row.status === params.status; });
    }
    if (params.id) {
      records = records.filter(function(row) { return String(row.id) === String(params.id); });
    }

    return jsonResponse({
      success: true,
      table: tableName,
      count: records.length,
      data: records,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    return jsonResponse({
      success: false,
      error: 'Operasi database gagal. Coba lagi atau hubungi panitia.'
    });
  }
}

/**
 * Handle POST Request
 */
function canWrite_(actor, action, table) {
  var role = actor.role;
  if (['teams','users','settings','staging','scores','scores_audit_log'].indexOf(table) < 0) return false;
  if (role === 'superadmin') return true;
  if (action === 'cleanupDeadColumns' || table === 'users') return false;
  if (action === 'delete') return role === 'admin' && ['teams','scores','staging'].indexOf(table) >= 0;
  if (['upsert','bulkSync','bulkUpsert'].indexOf(action) < 0) return false;
  if (table === 'teams') return role === 'admin' || (role === 'peserta' && action === 'upsert');
  if (table === 'settings') return action === 'upsert' && ['admin','checkin','finalisator'].indexOf(role) >= 0;
  if (table === 'staging') return ['admin','dp','checkin','staging','juri'].indexOf(role) >= 0;
  return action === 'upsert' && ['admin','juri','verifikator','penginput','finalisator','dp','checkin','staging'].indexOf(role) >= 0;
}

// Copy of the versioned 2027 rubric in src/config.js, verified by the backend tests.
// Enable only after staff_access contains the actual juryPosition and juryJenjang.
// Legacy aggregate-only scores must be reviewed, never silently overwritten.
var JURY_RUBRIC_V1 = {"movements":{"SD":{"0_0":"SEDERHANA","1_0":"SEDERHANA","2_0":"KOMPLEKS","2_1":"SEDERHANA","3_0":"MENENGAH","4_0":"SEDERHANA","5_0":"MENENGAH","6_0":"SEDERHANA","6_1":"SEDERHANA","7_0":"MENENGAH","8_0":"SEDERHANA","8_1":"SEDERHANA","9_0":"MENENGAH","9_1":"SEDERHANA","10_0":"MENENGAH","10_1":"SEDERHANA","11_0":"MENENGAH","12_0":"SEDERHANA","13_0":"SEDERHANA","14_0":"SEDERHANA","15_0":"MENENGAH","16_0":"KOMPLEKS","16_1":"SEDERHANA","17_0":"MENENGAH","18_0":"KOMPLEKS","19_0":"KOMPLEKS","20_0":"KOMPLEKS","20_1":"SEDERHANA","21_0":"KOMPLEKS","22_0":"KOMPLEKS","22_1":"MENENGAH","23_0":"MENENGAH","23_1":"KOMPLEKS","24_0":"SEDERHANA","24_1":"SEDERHANA","25_0":"SEDERHANA"},"SMP":{"0_0":"SEDERHANA","1_0":"MENENGAH","2_0":"KOMPLEKS","2_1":"SEDERHANA","3_0":"KOMPLEKS","3_1":"KOMPLEKS","4_0":"MENENGAH","4_1":"KOMPLEKS","5_0":"MENENGAH","5_1":"KOMPLEKS","6_0":"KOMPLEKS","7_0":"KOMPLEKS","8_0":"KOMPLEKS","9_0":"MENENGAH","10_0":"KOMPLEKS","10_1":"SEDERHANA","11_0":"KOMPLEKS","12_0":"KOMPLEKS","12_1":"SEDERHANA","13_0":"MENENGAH","13_1":"KOMPLEKS","14_0":"KOMPLEKS","15_0":"KOMPLEKS","15_1":"SEDERHANA","16_0":"KOMPLEKS","17_0":"MENENGAH","18_0":"SEDERHANA","18_1":"MENENGAH","19_0":"MENENGAH","20_0":"KOMPLEKS","20_1":"SEDERHANA","21_0":"MENENGAH","21_1":"SEDERHANA","22_0":"MENENGAH","22_1":"SEDERHANA","23_0":"SEDERHANA","23_1":"MENENGAH","24_0":"SEDERHANA","24_1":"MENENGAH","25_0":"SEDERHANA","25_1":"SEDERHANA","25_2":"SEDERHANA","26_0":"SEDERHANA","26_1":"KOMPLEKS","26_2":"SEDERHANA","27_0":"SEDERHANA"}},"scale":{"SEDERHANA":[50,53,56,59,62,65,68,71,74,77,80],"MENENGAH":[50,53,57,60,64,67,71,74,78,81,85],"KOMPLEKS":[50,54,58,62,66,70,74,78,82,86,90]},"danton":{"materi":0.35,"vokal":0.25,"sikap":0.2,"lapangan":0.2},"dantonValues":[50,54,58,62,66,70,74,78,82,86,90]};
function strictJuryMode_() {
  return PropertiesService.getScriptProperties().getProperty('LBB_ENFORCE_JURY_ASSIGNMENT') === 'true';
}
function validateJuryRubric_(rubric, allowed) {
  if (!rubric || typeof rubric !== 'object' || Array.isArray(rubric)) return null;
  var clean = {};
  var keys = Object.keys(rubric);
  for (var i = 0; i < keys.length; i++) {
    var key = keys[i], value = rubric[key];
    if (!Object.prototype.hasOwnProperty.call(allowed, key)) return null;
    if (value !== null && (typeof value !== 'number' || allowed[key].indexOf(value) === -1)) return null;
    clean[key] = value;
  }
  return clean;
}
function assignedJuryScore_(item, existing, actor, team) {
  if (!team || !actor.staff || ['pos1','pos2','pos3'].indexOf(actor.staff.juryPosition) === -1 ||
      actor.staff.juryJenjang !== team.jenjang || !JURY_RUBRIC_V1.movements[team.jenjang]) return null;
  var pos = actor.staff.juryPosition;
  var submitted = item.juries && item.juries[pos];
  if (!submitted || typeof submitted !== 'object') return null;
  var allowed = {};
  var movementConfig = JURY_RUBRIC_V1.movements[team.jenjang];
  Object.keys(movementConfig).forEach(function(key) { allowed[key] = JURY_RUBRIC_V1.scale[movementConfig[key]]; });
  var dantonAllowed = {};
  Object.keys(JURY_RUBRIC_V1.danton).forEach(function(key) { dantonAllowed[key] = JURY_RUBRIC_V1.dantonValues; });
  var rubric = validateJuryRubric_(submitted.rubricScores, allowed);
  var danton = validateJuryRubric_(submitted.dantonRubricScores, dantonAllowed);
  if (!rubric || !danton) return null;
  if (existing && !existing.juries && (Number(existing.nilaiMurniPeleton || existing.pbb?.total || 0) > 0 ||
      Number(existing.nilaiMurniDanton || existing.danton?.total || 0) > 0)) return null;
  var base = existing || { id: item.id, teamId: item.id, juries: {} };
  var juries = Object.assign({}, base.juries || {});
  var peletonTotal = Object.values(rubric).reduce(function(sum, value) { return sum + (value || 0); }, 0);
  var dantonTotal = Object.keys(JURY_RUBRIC_V1.danton).reduce(function(sum, key) { return sum + (danton[key] || 0) * JURY_RUBRIC_V1.danton[key]; }, 0);
  juries[pos] = { title: 'Dewan Juri ' + pos.charAt(3), peletonTotal: peletonTotal, total: peletonTotal,
    dantonTotal: Number(dantonTotal.toFixed(2)), rubricScores: rubric, dantonRubricScores: danton, scoredBy: actor.email, scoredAt: new Date().toISOString() };
  // Preserve canonical values of other jury positions and all field penalties.
  var p = [], d = [], aggregateDanton = {};
  ['pos1','pos2','pos3'].forEach(function(k) {
    var j = juries[k] || {};
    p.push(Number(j.peletonTotal ?? j.total ?? 0));
    d.push(Number(j.dantonTotal || 0));
    Object.keys(JURY_RUBRIC_V1.danton).forEach(function(key) {
      aggregateDanton[key] = (aggregateDanton[key] || 0) + Number(j.dantonRubricScores?.[key] || 0);
    });
  });
  if (p.concat(d).some(function(v) { return !Number.isFinite(v) || v < 0; })) return null;
  var pm = p.reduce(function(a,b){return a+b;},0), dm = Number(d.reduce(function(a,b){return a+b;},0).toFixed(2));
  var pp = Number(base.peletonPenalty ?? base.penalties?.peletonPenalty ?? 0);
  var dp = Number(base.dantonPenalty ?? base.penalties?.dantonPenalty ?? 0);
  if (!Number.isFinite(pp) || !Number.isFinite(dp) || pp < 0 || dp < 0) return null;
  var pa = Math.max(0, Number((pm - pp).toFixed(2))), da = Math.max(0, Number((dm - dp).toFixed(2)));
  return Object.assign({}, base, {
    id:item.id, teamId:item.id, juries:juries,
    pbb:Object.assign({},base.pbb,{total:pm,nilaiMurni:pm,nilaiAkhir:pa,j1:p[0],j2:p[1],j3:p[2]}),
    danton:Object.assign({},base.danton,{total:dm,nilaiMurni:dm,nilaiAkhir:da,j1:d[0],j2:d[1],j3:d[2],rubricScores:aggregateDanton}),
    nilaiMurniPeleton:pm,nilaiAkhirPeleton:pa,nilaiMurniDanton:dm,nilaiAkhirDanton:da,
    finalScore:Number((pa+da).toFixed(2)),inputBy:actor.email,inputAt:new Date().toISOString()
  });
}

function validateScore_(item, existing, actor, fieldChange) {
  if (actor.role === 'superadmin' && !fieldChange) return item;
  if (existing && (existing.status === 'finalized' || String(existing.isLocked) === 'true')) return null;
  if (actor.role === 'finalisator') {
    if (!existing || existing.status !== 'verified' || item.status !== 'finalized') return null;
    return Object.assign({}, existing, { status: 'finalized', isLocked: true, isVerified: true,
      finalizedAt: new Date().toISOString(), finalizedBy: actor.email });
  }
  if (actor.role === 'verifikator') {
    if (!existing || ['verified','rejected_to_draft'].indexOf(item.status) < 0) return null;
    return Object.assign({}, existing, { status: item.status, isVerified: item.status === 'verified',
      verificationNotes: String(item.verificationNotes || ''), verifiedAt: new Date().toISOString(), verifiedBy: actor.email });
  }
  if (item.isLocked || item.status === 'finalized' || item.forceReleased || item.releasedToParticipantAt) return null;
  if (fieldChange || ['admin','checkin','dp','staging'].indexOf(actor.role) >= 0) {
    // Petugas lapangan hanya dapat mengubah penalti yang berasal dari posnya.
    var base = existing || { id: item.id, teamId: item.id, juries: {}, nilaiMurniPeleton: 0, nilaiMurniDanton: 0 };
    if (['admin','checkin','dp','staging','juri','superadmin'].indexOf(actor.role) < 0) return null;
    var keys = fieldChange || (actor.role === 'checkin' ? 'basecampKotor' : 'personelKurang');
    if (['basecampKotor','personelKurang','overTimeBlocks'].indexOf(keys) < 0) return null;
    if (actor.role === 'checkin' && keys !== 'basecampKotor') return null;
    if (keys === 'basecampKotor' && ['admin','superadmin','checkin'].indexOf(actor.role) < 0) return null;
    if (keys === 'overTimeBlocks' && item.fieldTimerData) {
      base.fieldTimerData = item.fieldTimerData;
      base.durationSeconds = item.fieldTimerData.durationSeconds;
    }
    var changes = pick_(item.penalties || {}, keys);
    if (!Object.keys(changes).length) return null;
    var pen = Object.assign({}, base.penalties, changes);
    var overtime = Number(pen.overTimeBlocks || 0);
    if (!Number.isSafeInteger(overtime) || overtime < 0) return null;
    pen.peletonPenalty = Math.min(150, (pen.upacara ? 150 : 0) + (pen.upacaraTerlambatBlocks || 0) * 50) +
      (pen.dp1 ? 100 : 0) + (pen.personelKurang ? 75 : 0) + overtime * 20 +
      (pen.injakGarisCount || 0) * 50 + (pen.basecampKotor ? 150 : 0) +
      (pen.rokokCount || 0) * 75 + (pen.penyesuaianCount || 0) * 50 + (pen.yelYelCount || 0) * 50;
    pen.dantonPenalty = (pen.kotakDantonCount || 0) * 10;
    pen.totalPenalty = pen.peletonPenalty + pen.dantonPenalty;
    var pbb = Math.max(0, Number(base.nilaiMurniPeleton || 0) - pen.peletonPenalty);
    var danton = Math.max(0, Number(base.nilaiMurniDanton || 0) - pen.dantonPenalty);
    item = Object.assign({}, base, { penalties: pen, peletonPenalty: pen.peletonPenalty,
      dantonPenalty: pen.dantonPenalty, nilaiAkhirPeleton: pbb, nilaiAkhirDanton: danton,
      pbb: Object.assign({}, base.pbb, {nilaiAkhir:pbb}), danton: Object.assign({}, base.danton, {nilaiAkhir:danton}),
      finalScore: Number((pbb + danton).toFixed(2)) });
  }
  return Object.assign({}, item, { status: 'draft', isVerified: false, isLocked: false, verifiedBy: '', verifiedAt: '' });
}

// Internal only. Link grants access to one existing participant, never staff.
function reminderOwner_(id,email) {
  var matches=rows_(SpreadsheetApp.getActiveSpreadsheet(),'teams').filter(function(t){
    return normalizeGmailAddress(t.email||'')===normalizeGmailAddress(email);
  });
  var t=matches[0];
  if(matches.length!==1 || !id || !email || t.id!==id || String(t.email).trim().toLowerCase()!==email ||
     ['registered','verified','drawn'].indexOf(t.status)<0 || t.isTest || t.isTesting ||
     t.regCode==='LBB27-SD-8S1P-UQRD' || /\b(TESTING|TEST|DUMMY|COBA|SIMULASI)\b/i.test([t.schoolName,t.schoolBaseName,t.platoonName].join(' '))) return null;
  if(rows_(SpreadsheetApp.getActiveSpreadsheet(),'staff_access').some(function(u){
    return normalizeGmailAddress(u.email||'')===normalizeGmailAddress(email);
  })) return null;
  var a=currentActor_(email);
  return a.role==='peserta' && !a.disabledStaff && !a.staff ? a : null;
}
function reminderLink_(team) {
  var email=String(team.email||'').trim().toLowerCase();
  if(PropertiesService.getScriptProperties().getProperty('LBB_REMINDER_LINKS')!=='true'||!reminderOwner_(team.id,email)) throw Error('Reminder unavailable');
  var secret='lbb_form_'+Utilities.getUuid()+Utilities.getUuid();
  CacheService.getScriptCache().put('form:'+digest_(secret),JSON.stringify({id:team.id,email:email,until:Date.now()+900000}),900);
  return 'https://lbb.tontimuallimin.com/#lengkapi-berkas/'+secret;
}
function useReminder_(token) {
  if(!/^lbb_form_[0-9a-f-]{72}$/i.test(token)) return null;
  var cache=CacheService.getScriptCache(),key='form:'+digest_(token);
  if(!cache.get(key)) return null;
  var lock=LockService.getScriptLock();
  lock.waitLock(5000);
  try {
    var p=PropertiesService.getScriptProperties(), r=JSON.parse(cache.get(key)||'null');
    if(!r || r.until<=Date.now() || p.getProperty('LBB_REMINDER_LINKS')!=='true'||p.getProperty(LOGIN_USED_PREFIX+key)) return null;
    cache.remove(key);
    var a=reminderOwner_(r.id,r.email);
    if(!a) return null;
    p.setProperty(LOGIN_USED_PREFIX+key,JSON.stringify({expiresAt:r.until}));
    a.appSession=APP_TICKET_PREFIX+Utilities.getUuid()+Utilities.getUuid();
    a.sessionExpiresAt=Date.now()+1800000;
    p.setProperty(APP_SESSION_PREFIX+digest_(a.appSession),JSON.stringify({email:r.email,role:'peserta',expiresAt:a.sessionExpiresAt,formTeam:r.id}));
    return a;
  } finally {lock.releaseLock();}
}
function doPost(e) {
  var payload, actor;
  try {
    var raw = e && e.postData && e.postData.contents;
    if (typeof raw !== 'string' || raw.length > MAX_REQUEST_CHARS_) return denied_('Permintaan tidak valid atau terlalu besar.');
    payload = JSON.parse(raw);
    if (!validEnvelope_(payload)) return denied_('Permintaan tidak valid.');
    var token = payload.accessToken;
    if (token && token.indexOf('lbb_form_')===0) {
      if(payload.action!=='read'||payload.startSession!==true||payload.query?.action!=='getAll') return sessionExpired_();
      var official=useReminder_(token);
      return official ? readRequest_({action:'getAll'},official) : sessionExpired_();
    }
    var ticket = isAppTicket_(token);
    if (!ticket && token && token.indexOf(APP_TICKET_PREFIX) === 0) return sessionExpired_();
    if (!ticket && token && !allowGoogleGrant_(token)) return jsonResponse({success:false,code:'RATE_LIMITED',error:'Terlalu banyak percobaan masuk. Coba lagi dalam satu menit.'});
    actor = ticket ? identifyAppSession_(token, payload.action === 'endSession') : identify_(token);
    if (!actor) return sessionExpired_();
    if (payload.action === 'endSession') return ticket ? jsonResponse({ success: true }) : denied_();
    var start = payload.action === 'read' && payload.query && payload.query.action === 'getAll' && payload.startSession === true;
    if (!ticket && actor.email) {
      if (start && (actor.staff || participantEligible_(actor.email))) {
        if (!issueAppSession_(actor, token)) return sessionExpired_();
      } else if (actor.staff || actor.disabledStaff) return sessionExpired_();
      // Registered participants require an app ticket except for the registration
      // email availability check. A fresh Google grant can still open a new session.
      else if (participantEligible_(actor.email) &&
          !(payload.action === 'read' && payload.query && payload.query.action === 'checkEmail')) return sessionExpired_();
      // Pending/unregistered participants retain the existing short-lived Google
      // registration flow while awaiting approval.
    }
  } catch (_) {
    return denied_('Sesi tidak dapat diverifikasi. Silakan coba masuk kembali.');
  }
  if (payload.action === 'read') return readRequest_(payload.query || {}, actor);
  var action = payload.action || 'upsert';
  var tableName = payload.table || 'teams';
  if (!canWrite_(actor, action, tableName)) return denied_();
  var isAuthorized = actor.role !== 'peserta';

  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(30000);
  } catch (err) {
    return jsonResponse({
      success: false,
      error: 'Server database sedang sibuk. Silakan coba sesaat lagi.'
    });
  }

  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();

    // Dapatkan folder Google Drive untuk foto & berkas
    var driveFolder = null; // Folder hanya dibuka jika ada lampiran base64.

    // Dapatkan sheet atau buat tab baru bila belum ada
    var sheet = getOrCreateSheet(ss, tableName === 'users' ? 'staff_access' : tableName);

    if (action === 'upsert') {
      var item = payload.data || payload.item || {};

      if (tableName === 'users') {
        var staffRows = readSheetData(sheet);
        if (!item.id || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(item.email || '')) ||
          ['admin','superadmin','penginput','verifikator','finalisator','juri','dp','checkin','staging'].indexOf(item.role) < 0) return denied_('Data petugas tidak valid.');
        if (staffRows.some(function(u){return String(u.id) !== String(item.id) && normalizeGmailAddress(u.email) === normalizeGmailAddress(item.email);})) return denied_('Email petugas sudah digunakan.');
        if (staffRows.filter(function(u){return u.role === 'superadmin' && String(u.disabled).toLowerCase() !== 'true' && String(u.id) !== String(item.id);}).length === 0 &&
            (item.role !== 'superadmin' || String(item.disabled).toLowerCase() === 'true')) return denied_('Setidaknya satu superadmin aktif wajib tersedia.');
        item = Object.assign({}, item, {email:String(item.email).trim().toLowerCase()});
      }
      if (tableName === 'settings') {
        var current = readSheetData(sheet)[0] || { id: 'competition_settings' };
        // One scheduled team per request, under the existing write lock.
        if (item.trialVisit) {
          if (['checkin','admin','superadmin'].indexOf(actor.role) < 0 ||
              String(current.trialSchedulePublished) !== 'true' || !current.trialScheduleRatifiedAt ||
              item.trialVisit.version !== current.trialScheduleRatifiedAt) return denied_('Muat ulang jadwal UCL.');
          var visit = item.trialVisit;
          var squad = rows_(ss, 'teams').find(function(t) { return t.id === visit.teamId; });
          if (!squad || !publicLogoEligible_(squad) || squad.isDummy === true ||
              squad.regCode === 'LBB27-SD-8S1P-UQRD' || /\b(TESTING|TEST|DUMMY|COBA)\b/i.test(squad.schoolName) ||
              !['SD','SMP'].includes(squad.jenjang)) return denied_();
          var slots = current.trialPlan?.[squad.jenjang]?.slots;
          var pos = Array.isArray(slots) ? slots.indexOf(squad.id) : -1;
          if (pos < 0 || visit.slot !== pos + 1) return denied_('Jadwal berubah. Muat ulang UCL.');
          var visits = Object.assign({}, current.trialAttendance || {});
          var prior = visits[squad.id] || {};
          var instant = new Date();
          var clock = new Date(instant.getTime() + 7 * 3600000).toISOString().slice(11,16).replace(':','.');
          if (visit.status === 'checked_in' && (!prior.status || prior.status === 'not_arrived')) {
            visits[squad.id] = Object.assign({}, prior, {teamId:squad.id, schoolName:squad.schoolName,
              jenjang:squad.jenjang, slotIndex:pos+1, status:'checked_in', checkInTime:clock,
              checkInTimestamp:instant.toISOString(), checkedInBy:actor.name || actor.role});
          } else if (visit.status === 'checked_out' && prior.status === 'checked_in') {
            visits[squad.id] = Object.assign({}, prior, {status:'checked_out', checkOutTime:clock,
              checkOutTimestamp:instant.toISOString(), checkedOutBy:actor.name || actor.role});
          } else return denied_('Status presensi berubah. Muat ulang UCL.');
          upsertRecord(sheet, Object.assign({}, current, {trialAttendance:visits}));
          return jsonResponse({success:true, trialAttendance:visits});
        }
        if (actor.role === 'checkin') item = pick_(item, 'basecampPublished basecampRatifiedAt');
        if (actor.role === 'finalisator') item = pick_(item, 'announcementPublished beritaAcaraUrl beritaAcaraUrlSD beritaAcaraUrlSMP');
        if (!Object.keys(item).length) return denied_();
        item = Object.assign({}, current, item, { id: current.id });
      }
      if (tableName === 'scores') {
        if (!item.id || (item.teamId && item.id !== item.teamId)) return denied_();
        if (['juri','penginput'].indexOf(actor.role) >= 0 && !payload.fieldChange &&
            String(rows_(ss, 'settings')[0]?.scoringOpen) === 'false') return denied_('Penilaian sedang ditutup.');
        var old = readSheetData(sheet).find(function(row) { return String(row.id || row.teamId) === String(item.id); });
        var checked = validateScore_(item, old, actor, payload.fieldChange);
        if (!checked) return denied_('Status atau hak akses nilai sudah berubah. Muat ulang rekap.');
        if (actor.role === 'juri' && !payload.fieldChange && strictJuryMode_()) {
          var team = rows_(ss, 'teams').find(function(row) { return String(row.id) === String(item.id); });
          checked = assignedJuryScore_(checked, old, actor, team);
          if (!checked) return denied_('Pos juri, jenjang, data lama, atau rubrik tidak valid. Hubungi panitia.');
          checked = validateScore_(checked, old, actor, false);
          if (!checked) return denied_();
        }
        item = checked;
      }

      // KEAMANAN 3: Pencegahan Bypass Status Pendaftaran & Perlindungan Status Terverifikasi
      var existingTeamsForCheck = (tableName === 'teams') ? readSheetData(sheet) : [];
      if (tableName === 'teams' && !isAuthorized) {
        var existing = existingTeamsForCheck.find(function(t) { return String(t.id) === item.id; });
        if (typeof item.id !== 'string' || !item.id || !item.email ||
            normalizeGmailAddress(item.email) !== normalizeGmailAddress(actor.email) ||
            (existing && normalizeGmailAddress(existing.email) !== normalizeGmailAddress(actor.email))) return denied_();
        if (!existing) {
          var settings = rows_(ss, 'settings')[0] || {};
          var opens = Date.parse(settings.eventDates?.registrationStart || '2026-10-26T00:00:00+07:00');
          if (String(settings.registrationOpen) === 'false' || !isFinite(opens) || Date.now() < opens) return denied_('Pendaftaran belum dibuka atau sudah ditutup.');
          if (!/^TEAM-(SD|SMP)-[0-9]+-[A-Z0-9]{4}$/.test(item.id) || !/^LBB27-(SD|SMP)-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(item.regCode) ||
              ['SD','SMP'].indexOf(item.jenjang) < 0 || !String(item.schoolName || '').trim()) return denied_('Data pendaftaran tidak lengkap.');
          if (existingTeamsForCheck.some(function(t) { return t.regCode === item.regCode; })) return denied_('Kode sudah digunakan. Kirim ulang pendaftaran.');
          if (!item.files || ['schoolLogo','dantonCard','paymentProof','integrityPact'].some(function(key) {
            return !item.files[key] || !item.files[key].url;
          })) return denied_('Lampiran pendaftaran belum lengkap.');
          var filled = existingTeamsForCheck.filter(function(t) { return t.jenjang === item.jenjang && t.status !== 'rejected'; }).length;
          if (filled >= Number(settings['quota' + item.jenjang] || 18)) return denied_('Kuota jenjang ini sudah penuh.');
          existing = { id: item.id, email: actor.email, regCode: item.regCode, jenjang: item.jenjang,
            registeredAt: new Date().toISOString(), status: 'pending', paymentStatus: 'unverified', wave: 2, feeAmount: 400108 };
        }
        item = Object.assign({}, existing, pick_(item, 'schoolName schoolBaseName teamUnit teamType homogenGender category platoonName dantonName officialName waNumber address schoolAddress schoolRegion city province files roster vehicleSurveys dantonChangeHistory'));
      }

      // KEAMANAN 4: Validasi 1 Peleton 1 Akun Gmail (Mencegah 1 email digunakan 2 peleton)
      if (tableName === 'teams' && item.email) {
        var cleanEmail = String(item.email).trim().toLowerCase();
        var normCleanEmail = (function(em) {
          var p = em.split('@');
          if (p.length !== 2) return em;
          if (p[1] === 'gmail.com' || p[1] === 'googlemail.com') {
            return p[0].replace(/\./g, '').split('+')[0] + '@gmail.com';
          }
          return em;
        })(cleanEmail);
        var existingTeams = existingTeamsForCheck;
        var targetTeamId = String(item.id || '');
        for (var tIdx = 0; tIdx < existingTeams.length; tIdx++) {
          var tRow = existingTeams[tIdx];
          if (String(tRow.status || '').toLowerCase() === 'rejected') continue;
          var existingTeamId = String(tRow.id || '');
          if (targetTeamId && existingTeamId === targetTeamId) {
            continue; // Diizinkan jika mengupdate peleton miliknya sendiri
          }
          var rowEmail = String(tRow.email || '').trim().toLowerCase();
          var normRowEmail = (function(em) {
            var p = em.split('@');
            if (p.length !== 2) return em;
            if (p[1] === 'gmail.com' || p[1] === 'googlemail.com') {
              return p[0].replace(/\./g, '').split('+')[0] + '@gmail.com';
            }
            return em;
          })(rowEmail);
          if (rowEmail && (rowEmail === cleanEmail || normRowEmail === normCleanEmail)) {
            return jsonResponse({
              success: false,
              error: 'Email sudah digunakan. Satu peleton memerlukan satu akun Gmail yang berbeda.'
            });
          }
        }
      }
      
      // Validate all incoming team references while holding the write lock.
      if (tableName === 'teams') {
        var previousTeam=existingTeamsForCheck.find(function(t){return String(t.id) === String(item.id);});
        if (!validDrawBatch_(existingTeamsForCheck,[item])) return denied_('Nomor undi atau nomor dada tidak valid atau sudah dipakai.');
        item = validateTeamAttachmentWrite_(item,previousTeam);
        if (actor.role === 'peserta' && previousTeam) {
          var closedError=participantDeadlineGuard_(item,previousTeam,Date.now());
          if (closedError) return denied_(closedError);
        }
        var uploadDelta = null;
        if (actor.role === 'peserta' && previousTeam) {
          try { uploadDelta = participantUploads_(previousTeam, item); }
          catch (_) { console.warn('Cannot classify participant uploads'); }
        }
        item = prepareSchoolLogo_(item,previousTeam);
      }
      // 1. OTOMATIS UPLOAD BASE64 KE GOOGLE DRIVE
      item = processAndUploadFilesRecursively(item, driveFolder, item.id || item.regCode || tableName);

      // 2. JIKA TABEL TEAMS: BUATKAN TAB RELASIONAL ROSTER AGAR MUDAH DIKELOLA
      if (tableName === 'teams' && item.roster) {
        syncTeamRosterToSeparateSheet(ss, item);
      }

      // 3. UPSERT KE TAB UTAMA
      var result = upsertRecord(sheet, item);
      if (uploadDelta && uploadDelta.length) {
        // Already under the upsert script lock. Never fail a saved upload on mail errors.
        try { queueParticipantUploads_(previousTeam, uploadDelta); }
        catch (_) { console.warn('Cannot queue participant upload notification'); }
      }
      return jsonResponse({
        success: true,
        action: 'upsert',
        table: tableName,
        recordId: result.id,
        isNew: result.isNew,
        timestamp: new Date().toISOString()
      });
    } 
    else if (action === 'bulkSync' || action === 'bulkUpsert') {
      if (tableName === 'users') return denied_('Perbarui petugas satu per satu.');
      var items = payload.data || payload.items || [];
      if (!Array.isArray(items)) items = [items];

      var count = 0;
      if (tableName === 'teams') {
        var priorTeams = readSheetData(sheet);
        if (!validDrawBatch_(priorTeams,items)) return denied_('Nomor undi atau nomor dada tidak valid atau sudah dipakai.');
        items.forEach(function(item) { var previous=priorTeams.find(function(t){return String(t.id)===String(item.id);}); validateTeamAttachmentWrite_(item,previous); });
        items.forEach(function(item) { var previous=priorTeams.find(function(t){return String(t.id)===String(item.id);}); prepareSchoolLogo_(item,previous); });
      }
      items.forEach(function(item) {
        item = processAndUploadFilesRecursively(item, driveFolder, item.id || item.regCode || tableName);
        if (tableName === 'teams' && item.roster) {
          syncTeamRosterToSeparateSheet(ss, item);
        }
        upsertRecord(sheet, item);
        count++;
      });

      return jsonResponse({
        success: true,
        action: 'bulkSync',
        table: tableName,
        processedCount: count,
        timestamp: new Date().toISOString()
      });
    }
    else if (action === 'delete') {
      // KEAMANAN: Hapus data wajib memiliki otorisasi resmi
      if (!isAuthorized) {
        return jsonResponse({
          success: false,
          error: 'Akses Ditolak: Operasi delete memerlukan token otorisasi resmi panitia.'
        });
      }

      var deleteId = payload.id || (payload.data && payload.data.id);
      if (tableName === 'users' && !readSheetData(sheet).some(function(u){return u.role === 'superadmin' && String(u.disabled).toLowerCase() !== 'true' && String(u.id) !== String(deleteId);})) return denied_('Setidaknya satu superadmin aktif wajib tersedia.');
      if (actor.role !== 'superadmin' && rows_(ss, 'scores').some(function(score) {
        return String(score.teamId || score.id) === String(deleteId) && (score.status === 'finalized' || String(score.isLocked) === 'true');
      })) return denied_('Nilai terkunci. Hubungi superadmin.');
      var deleted = deleteRecord(sheet, deleteId);

      // Hapus juga dari roster sheet jika ada
      if (tableName === 'teams') {
        var rosterSheet = ss.getSheetByName('team_roster');
        if (rosterSheet) {
          deleteRecordsByField(rosterSheet, 'teamId', deleteId);
        }
      }

      return jsonResponse({
        success: true,
        action: 'delete',
        table: tableName,
        id: deleteId,
        deleted: deleted,
        timestamp: new Date().toISOString()
      });
    }
    else if (action === 'clearTable') {
      // KEAMANAN: Aksi clearTable dinonaktifkan permanen demi mencegah sabotase
      return jsonResponse({
        success: false,
        error: 'Akses Ditolak: Aksi clearTable telah dinonaktifkan permanen demi perlindungan ketersediaan dan integritas data lomba.'
      });
    }
    else if (action === 'cleanupDeadColumns') {
      if (!isAuthorized) {
        return jsonResponse({
          success: false,
          error: 'Akses Ditolak: Operasi pembersihan kolom memerlukan token otorisasi resmi superadmin.'
        });
      }
      var cleanReport = executeDatabaseCleanup();
      return jsonResponse({
        success: true,
        action: 'cleanupDeadColumns',
        report: cleanReport,
        timestamp: new Date().toISOString()
      });
    }
    else {
      return jsonResponse({
        success: false,
        error: 'Permintaan tidak valid.'
      });
    }

  } catch (error) {
    return jsonResponse({
      success: false,
      error: 'Operasi database gagal. Coba lagi atau hubungi panitia.'
    });
  } finally {
    lock.releaseLock();
  }
}

/**
 * ============================================================================
 * SISTEM NORMALISASI TAB KHUSUS ANGGOTA PELETON ('team_roster')
 * Panitia bisa melihat & mengedit baris per anggota dengan mudah!
 * ============================================================================
 */
function syncTeamRosterToSeparateSheet(ss, team) {
  var rosterSheet = getOrCreateSheet(ss, 'team_roster');
  var teamId = team.id;
  var schoolName = team.schoolName || '';
  var regCode = team.regCode || '';
  var roster = team.roster;
  if (!roster) return;

  // Hapus baris roster lama untuk tim ini sebelum insert ulang
  deleteRecordsByField(rosterSheet, 'teamId', teamId);

  // Buat daftar personel baris per baris
  var rows = [];

  // 1. Danton
  if (roster.danton) {
    var d = roster.danton;
    rows.push({
      id: teamId + '_danton',
      teamId: teamId,
      regCode: regCode,
      schoolName: schoolName,
      peran: 'DANTON',
      posisi: 'Komandan Peleton',
      nama: d.name || '',
      nisn: d.nisn || '',
      kelas: d.class || ''
    });
  }

  // 2. Pasukan (21 orang)
  if (Array.isArray(roster.pasukan)) {
    roster.pasukan.forEach(function(p, idx) {
      rows.push({
        id: teamId + '_pasukan_' + (idx + 1),
        teamId: teamId,
        regCode: regCode,
        schoolName: schoolName,
        peran: 'PASUKAN',
        posisi: 'Saf ' + (p.safNumber || Math.ceil((idx + 1) / 7)) + ' Banjar ' + (p.banjarNumber || (((idx) % 7) + 1)),
        nama: p.name || '',
        nisn: p.nisn || '',
        kelas: p.class || ''
      });
    });
  }

  // 3. Cadangan
  if (Array.isArray(roster.cadangan)) {
    roster.cadangan.forEach(function(c, idx) {
      rows.push({
        id: teamId + '_cadangan_' + (idx + 1),
        teamId: teamId,
        regCode: regCode,
        schoolName: schoolName,
        peran: 'CADANGAN',
        posisi: 'Cadangan ' + (idx + 1),
        nama: c.name || '',
        nisn: c.nisn || '',
        kelas: c.class || ''
      });
    });
  }

  // 4. Officials
  if (Array.isArray(roster.officials)) {
    roster.officials.forEach(function(o, idx) {
      rows.push({
        id: teamId + '_official_' + (idx + 1),
        teamId: teamId,
        regCode: regCode,
        schoolName: schoolName,
        peran: 'OFFICIAL',
        posisi: o.role || ('Official ' + (idx + 1)),
        nama: o.name || '',
        nisn: o.phone || '',
        kelas: 'No HP: ' + (o.phone || '')
      });
    });
  }

  // Satu operasi tulis untuk seluruh anggota, termasuk pada saat daftar ulang.
  if (!rows.length) return;
  var headers = rosterSheet.getRange(1, 1, 1, rosterSheet.getLastColumn()).getValues()[0];
  var added = Object.keys(rows[0]).filter(function(key) { return headers.indexOf(key) < 0; });
  if (added.length) {
    rosterSheet.getRange(1, headers.length + 1, 1, added.length).setValues([added]);
    headers = headers.concat(added);
    formatHeaderRow(rosterSheet, headers.length);
  }
  var stamp = new Date().toISOString();
  var values = rows.map(function(row) {
    row.createdAt = row.updatedAt = stamp;
    return headers.map(function(key) {
      var value = row[key] == null ? '' : String(row[key]);
      return safeSpreadsheetCell_(value);
    });
  });
  rosterSheet.getRange(rosterSheet.getLastRow() + 1, 1, rows.length, headers.length).setValues(values);
}

/**
 * ============================================================================
 * GOOGLE DRIVE STORAGE (FOTO / DOKUMEN BASE64)
 * ============================================================================
 */
function getOrCreateDriveFolder(folderName) {
  var folders = DriveApp.getFoldersByName(folderName);
  if (folders.hasNext()) {
    return folders.next();
  }
  var folder = DriveApp.createFolder(folderName);
  return folder;
}

function processAndUploadFilesRecursively(data, folder, prefix) {
  if (!data || typeof data !== 'object') return data;

  if (Array.isArray(data)) {
    return data.map(function(val) {
      return processAndUploadFilesRecursively(val, folder, prefix);
    });
  }

  var processed = {};
  var keys = Object.keys(data);

  keys.forEach(function(key) {
    var val = data[key];

    if (val && typeof val === 'object') {
      if (typeof val.url === 'string' && isDataUrl(val.url)) {
        var uploadedUrl = uploadBase64ToDrive(val.url, val.name || (prefix + '_' + key), folder);
        var copyVal = Object.assign({}, val);
        if (copyVal.signatureUrl === val.url) copyVal.signatureUrl = uploadedUrl;
        copyVal.url = uploadedUrl;
        copyVal.isGoogleDrive = true;
        processed[key] = copyVal;
      } else {
        processed[key] = processAndUploadFilesRecursively(val, folder, prefix);
      }
    } 
    else if (typeof val === 'string' && isDataUrl(val)) {
      var uploadedUrlDirect = uploadBase64ToDrive(val, prefix + '_' + key, folder);
      processed[key] = uploadedUrlDirect;
    } 
    else {
      processed[key] = val;
    }
  });

  return processed;
}

function isDataUrl(str) {
  return typeof str === 'string' && str.indexOf('data:') === 0 && str.indexOf(';base64,') > -1;
}

function uploadBase64ToDrive(dataUrl, fileName, folder) {
  try {
    var parts = dataUrl.split(';base64,');
    var contentType = parts[0].replace('data:', '');
    var base64Data = parts[1];
    if (!/^(image\/(jpeg|jpg|png|webp)|application\/pdf)$/.test(contentType) || base64Data.length > 7 * 1024 * 1024) {
      throw Error('Jenis atau ukuran berkas tidak didukung.');
    }
    var decoded = Utilities.base64Decode(base64Data);

    if (!decoded.length || decoded.length > 5 * 1024 * 1024) throw Error('Batas ukuran berkas.');
    // MIME label alone is not evidence: detect the real file signature.
    if (contentType === 'application/pdf') {
      if (![37,80,68,70,45].every(function(v,i){return (decoded[i]&255)===v;})) throw Error('Konten PDF tidak valid.');
    } else if (!logoMimeMatches_(contentType === 'image/jpg' ? 'image/jpeg' : contentType, decoded)) {
      throw Error('Konten gambar tidak valid.');
    }
    var properties = PropertiesService.getScriptProperties();
    var uploadFolderId = properties.getProperty('LBB_PRIVATE_UPLOAD_FOLDER_ID');
    if (!folder && uploadFolderId) folder = DriveApp.getFolderById(uploadFolderId);
    if (!folder && properties.getProperty('LBB_PRIVATE_ATTACHMENT_REFS') === 'true') throw Error('Folder privat belum dikonfigurasi.');
    folder = folder || getOrCreateDriveFolder(CONFIG.DRIVE_FOLDER_NAME);
    if (folder.getSharingAccess() !== DriveApp.Access.PRIVATE) throw Error('Folder upload harus privat.');

    var extension = '.jpg';
    if (contentType.indexOf('png') > -1) extension = '.png';
    else if (contentType.indexOf('pdf') > -1) extension = '.pdf';
    else if (contentType.indexOf('webp') > -1) extension = '.webp';

    var finalFileName = fileName;
    if (!finalFileName.toLowerCase().endsWith(extension)) {
      finalFileName += extension;
    }
    finalFileName = finalFileName.replace(/[^a-zA-Z0-9_.-]/g, '_');

    var blob = Utilities.newBlob(decoded, contentType, finalFileName);
    var file = folder.createFile(blob);

    // Berkas mewarisi akses folder privat panitia. Nama file tidak menentukan izin.
    return file.getUrl();
  } catch (err) {
    throw Error('Gagal menyimpan lampiran di Drive.');
  }
}

/**
 * ============================================================================
 * SPREADSHEET ENGINE & ANTI-JEBOL 50.000 KARAKTER
 * ============================================================================
 */
function getOrCreateSheet(spreadsheet, tableName) {
  var sheet = spreadsheet.getSheetByName(tableName);
  if (!sheet) {
    sheet = spreadsheet.insertSheet(tableName);
    sheet.setTabColor(getRandomTabColor(tableName));
    
    var initialHeaders = ['id', 'createdAt', 'updatedAt'];
    sheet.getRange(1, 1, 1, initialHeaders.length).setValues([initialHeaders]);
    formatHeaderRow(sheet, initialHeaders.length);
  }
  return sheet;
}

function formatHeaderRow(sheet, numColumns) {
  var headerRange = sheet.getRange(CONFIG.HEADER_ROW, 1, 1, Math.max(numColumns, 1));
  headerRange.setBackground('#0f172a'); // Slate 900
  headerRange.setFontColor('#ffffff'); // Putih
  headerRange.setFontWeight('bold');
  headerRange.setFontFamily('Arial');
  headerRange.setHorizontalAlignment('center');
  sheet.setFrozenRows(1);
}

function getRandomTabColor(name) {
  var n = name.toLowerCase();
  if (n.includes('team') && !n.includes('roster')) return '#dc2626'; // Merah
  if (n.includes('roster')) return '#0284c7'; // Biru Muda
  if (n.includes('score')) return '#7c3aed'; // Ungu
  if (n.includes('staging')) return '#2563eb'; // Biru
  if (n.includes('vote')) return '#ea580c'; // Oranye
  if (n.includes('user')) return '#059669'; // Hijau
  if (n.includes('setting')) return '#475569'; // Slate
  return '#3b82f6';
}

/**
 * OTOMATIS: Memecah objek pendaftar menjadi kolom ramah manusia & aman batas sel
 */
function prepareRecordForSpreadsheet(record) {
  var flat = {};
  var keys = Object.keys(record);

  keys.forEach(function(key) {
    var val = record[key];

    // 1. Pecah objek 'files' menjadi kolom link yang langsung bisa diklik di Sheet
    if (key === 'files' && val && typeof val === 'object') {
      flat['file_logo_sekolah'] = val.schoolLogo?.url || '';
      flat['file_kartu_danton'] = val.dantonCard?.url || '';
      flat['file_ktp_official'] = val.officialKtp?.url || '';
      flat['file_bukti_bayar'] = val.paymentProof?.url || '';
      flat['file_pakta_integritas'] = val.integrityPact?.url || '';
      flat['file_surat_rekomendasi'] = val.recommendationLetter?.url || '';
      // Simpan metadata ringkas di 'files' (tanpa Base64)
      flat['files'] = JSON.stringify(val);
      return;
    }

    // 2. Data roster di tab 'teams' hanya diringkas agar sel tidak membengkak
    if (key === 'roster' && val && typeof val === 'object') {
      flat['roster_ringkasan'] = (val.pasukan ? val.pasukan.length : 21) + ' Pasukan + Danton + Cadangan (Lihat Tab team_roster)';
      var rosterJson = JSON.stringify(val);
      // Jika JSON roster < 35.000 karakter, simpan backup di kolom roster
      if (rosterJson.length < CONFIG.MAX_CELL_CHARS) {
        flat['roster'] = rosterJson;
      } else {
        // Jika terlalu besar, pecah ke roster_part1, roster_part2
        splitLongStringIntoFields(flat, 'roster', rosterJson);
      }
      return;
    }

    // 3. String atau Objek lain yang panjangnya > MAX_CELL_CHARS dipecah otomatis
    if (val !== undefined && val !== null) {
      var stringVal = typeof val === 'object' ? JSON.stringify(val) : String(val);
      if (stringVal.length > CONFIG.MAX_CELL_CHARS) {
        splitLongStringIntoFields(flat, key, stringVal);
      } else {
        flat[key] = typeof val === 'object' ? stringVal : val;
      }
    } else {
      flat[key] = '';
    }
  });

  return flat;
}

/**
 * Helper memecah teks panjang menjadi part1, part2, dst (Safety net < 40.000 chars)
 */
function splitLongStringIntoFields(targetObj, baseKey, longString) {
  var chunkSize = CONFIG.MAX_CELL_CHARS;
  var totalChunks = Math.ceil(longString.length / chunkSize);
  for (var i = 0; i < totalChunks; i++) {
    var partKey = (i === 0) ? baseKey : (baseKey + '_part' + (i + 1));
    targetObj[partKey] = longString.substr(i * chunkSize, chunkSize);
  }
}

function upsertRecord(sheet, rawRecord) {
  if (!rawRecord || typeof rawRecord !== 'object') {
    return { id: null, isNew: false };
  }

  // Siapkan data dengan pemecahan aman
  var record = prepareRecordForSpreadsheet(rawRecord);

  var recordId = record[CONFIG.ID_COLUMN_NAME];
  if (!recordId) {
    recordId = 'REC-' + new Date().getTime() + '-' + Math.floor(Math.random() * 1000);
    record[CONFIG.ID_COLUMN_NAME] = recordId;
  }

  var nowIso = new Date().toISOString();
  if (!record.createdAt) record.createdAt = nowIso;
  record.updatedAt = nowIso;

  var lastColumn = Math.max(sheet.getLastColumn(), 1);
  var currentHeaders = [];
  if (sheet.getLastRow() >= 1 && lastColumn >= 1) {
    currentHeaders = sheet.getRange(CONFIG.HEADER_ROW, 1, 1, lastColumn).getValues()[0];
  }

  if (currentHeaders.length === 0 || !currentHeaders[0]) {
    currentHeaders = ['id', 'createdAt', 'updatedAt'];
  }

  // Auto-Add Columns jika ada field baru
  var recordKeys = Object.keys(record);
  var newHeadersToAdd = [];

  recordKeys.forEach(function(key) {
    if (currentHeaders.indexOf(key) === -1) {
      newHeadersToAdd.push(key);
      currentHeaders.push(key);
    }
  });

  if (newHeadersToAdd.length > 0) {
    var startCol = currentHeaders.length - newHeadersToAdd.length + 1;
    sheet.getRange(CONFIG.HEADER_ROW, startCol, 1, newHeadersToAdd.length).setValues([newHeadersToAdd]);
    formatHeaderRow(sheet, currentHeaders.length);
  }

  // Susun baris
  var rowValues = [];
  for (var c = 0; c < currentHeaders.length; c++) {
    var colName = currentHeaders[c];
    var val = record[colName];
    val = safeSpreadsheetCell_(val);
    rowValues.push(val === undefined || val === null ? '' : val);
  }

  var lastRow = sheet.getLastRow();
  var idColIndex = currentHeaders.indexOf(CONFIG.ID_COLUMN_NAME) + 1;
  var existingRowIndex = -1;

  if (lastRow > 1 && idColIndex > 0) {
    var idRangeValues = sheet.getRange(2, idColIndex, lastRow - 1, 1).getValues();
    for (var r = 0; r < idRangeValues.length; r++) {
      if (String(idRangeValues[r][0]) === String(recordId)) {
        existingRowIndex = r + 2;
        break;
      }
    }
  }

  if (existingRowIndex > 0) {
    sheet.getRange(existingRowIndex, 1, 1, rowValues.length).setValues([rowValues]);
    return { id: recordId, isNew: false, row: existingRowIndex };
  } else {
    sheet.appendRow(rowValues);
    return { id: recordId, isNew: true, row: sheet.getLastRow() };
  }
}

function readSheetData(sheet) {
  var lastRow = sheet.getLastRow();
  var lastCol = sheet.getLastColumn();
  if (lastRow <= 1 || lastCol < 1) return [];

  var headers = sheet.getRange(CONFIG.HEADER_ROW, 1, 1, lastCol).getValues()[0];
  var dataRange = sheet.getRange(2, 1, lastRow - 1, lastCol).getValues();

  var records = [];
  for (var r = 0; r < dataRange.length; r++) {
    var row = dataRange[r];
    var rawRow = {};
    var obj = {};
    var hasContent = false;

    for (var c = 0; c < headers.length; c++) {
      var headerKey = headers[c];
      if (!safeRecordKey_(headerKey)) continue;
      var cellValue = row[c];
      if (cellValue !== '' && cellValue !== null && cellValue !== undefined) {
        hasContent = true;
      }
      rawRow[headerKey] = cellValue;
    }

    for (var k = 0; k < headers.length; k++) {
      var key = headers[k];
      if (!safeRecordKey_(key) || /_part\d+$/.test(key)) continue;

      var combinedVal = rawRow[key];
      if (typeof combinedVal === 'string') {
        var partIdx = 2;
        while (rawRow[key + '_part' + partIdx] !== undefined && rawRow[key + '_part' + partIdx] !== '') {
          combinedVal += String(rawRow[key + '_part' + partIdx]);
          partIdx++;
        }
      }

      if (typeof combinedVal === 'string' && (combinedVal.startsWith('{') || combinedVal.startsWith('['))) {
        try {
          obj[key] = JSON.parse(combinedVal);
        } catch (e) {
          obj[key] = combinedVal;
        }
      } else {
        obj[key] = combinedVal;
      }
    }

    if (hasContent && obj[CONFIG.ID_COLUMN_NAME]) {
      records.push(obj);
    }
  }
  return records;
}

function deleteRecord(sheet, recordId) {
  return deleteRecordsByField(sheet, CONFIG.ID_COLUMN_NAME, recordId);
}

function deleteRecordsByField(sheet, fieldName, fieldValue) {
  if (!fieldValue) return false;
  var lastRow = sheet.getLastRow();
  var lastCol = sheet.getLastColumn();
  if (lastRow <= 1) return false;

  var headers = sheet.getRange(CONFIG.HEADER_ROW, 1, 1, lastCol).getValues()[0];
  var colIndex = headers.indexOf(fieldName) + 1;
  if (colIndex <= 0) return false;

  var values = sheet.getRange(2, colIndex, lastRow - 1, 1).getValues();
  var deleted = false;
  // Hapus dari bawah ke atas agar index baris tidak bergeser
  for (var r = values.length - 1; r >= 0; r--) {
    if (String(values[r][0]) === String(fieldValue)) {
      var end = r;
      while (r > 0 && String(values[r - 1][0]) === String(fieldValue)) r--;
      sheet.deleteRows(r + 2, end - r + 1);
      deleted = true;
    }
  }
  return deleted;
}

function jsonResponse(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Normalisasi alamat Gmail untuk deteksi variasi titik (.) dan plus (+)
 */
function normalizeGmailAddress(email) {
  var parts = String(email || '').trim().toLowerCase().split('@');
  if (parts.length !== 2) return String(email || '').trim().toLowerCase();
  if (parts[1] === 'gmail.com' || parts[1] === 'googlemail.com') {
    var username = parts[0].replace(/\./g, '').split('+')[0];
    return username + '@gmail.com';
  }
  return parts[0] + '@' + parts[1];
}

/**
 * ============================================================================
 * UTILITAS PEMBERSIHAN KOLOM MATI (DEAD COLUMNS CLEANUP)
 * Menghapus kolom-kolom usang/mati dari spreadsheet secara aman (dari kanan ke kiri)
 * Dapat dijalankan langsung dari script editor Apps Script atau via API.
 * ============================================================================
 */
function executeDatabaseCleanup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var logResults = {};

  // 1. Tab 'teams': Hapus kolom customPeletonMotto, file_selfie, dan coachName (duplikasi officialName)
  var teamsSheet = ss.getSheetByName('teams');
  if (teamsSheet) {
    logResults['teams'] = cleanupDeadColumnsInSheet(teamsSheet, [
      'customPeletonMotto',
      'file_selfie',
      'coachName'
    ]);
  }

  // 2. Tab 'scores': Hapus kolom variasi
  var scoresSheet = ss.getSheetByName('scores');
  if (scoresSheet) {
    logResults['scores'] = cleanupDeadColumnsInSheet(scoresSheet, [
      'variasi'
    ]);
  }

  // 3. Tab 'team_roster': Hapus kolom ukuranBaju dan ukuranSepatu
  var rosterSheet = ss.getSheetByName('team_roster');
  if (rosterSheet) {
    logResults['team_roster'] = cleanupDeadColumnsInSheet(rosterSheet, [
      'ukuranBaju',
      'ukuranSepatu'
    ]);
  }

  Logger.log('Hasil Pembersihan Kolom Mati: ' + JSON.stringify(logResults));
  return logResults;
}

function cleanupDeadColumnsInSheet(sheet, deadColumnNames) {
  if (!sheet) return [];
  var lastCol = sheet.getLastColumn();
  if (lastCol < 1) return [];
  var headers = sheet.getRange(CONFIG.HEADER_ROW, 1, 1, lastCol).getValues()[0];
  var removed = [];

  // Loop dari kanan ke kiri agar index kolom tidak bergeser saat baris kolom dihapus
  for (var c = headers.length - 1; c >= 0; c--) {
    var headerName = headers[c];
    if (headerName && deadColumnNames.indexOf(headerName) > -1) {
      sheet.deleteColumn(c + 1);
      removed.push(headerName);
    }
  }
  return removed;
}


/**
 * Signed receipt issuance. The private archive and approval manifest are
 * configured ONLY in Script Properties; no asset ID or approval data is
 * shipped to the client or committed to git. ZIP entries are flattened PDFs.
 */
function signedReceiptHex_(bytes) {
  return Array.from(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, bytes)).map(function(b) {
    return ('0' + ((Number(b) + 256) % 256).toString(16)).slice(-2);
  }).join('');
}
function receiptFeeInt_(value) {
  var s=String(value == null ? '' : value).trim();
  if (!/^[0-9]+$/.test(s) && !/^\d{1,3}(\.\d{3})+$/.test(s)) return null;
  var amount=Number(s.replace(/\./g,''));
  return Number.isSafeInteger(amount) && amount>0 ? amount:null;
}
function receiptName_(value) {return String(value || '').trim().replace(/\s+/g,' ');}
function receiptEligibleTeam_(params, actor, teams) {
  if (!actor || actor.role!=='peserta' || actor.disabledStaff || !actor.email ||
      !(Number(actor.sessionExpiresAt)>Date.now()) ||
      typeof params.teamId!=='string' || !/^[A-Za-z0-9_-]{1,100}$/.test(params.teamId)) return null;
  var owned=teams.filter(function(t) {
    return String(t.id)===params.teamId && normalizeGmailAddress(t.email || '')===normalizeGmailAddress(actor.email);
  });
  if (owned.length!==1) return null;
  var team=owned[0], code=String(team.regCode || '').trim().toUpperCase();
  if (team.isDummy===true || String(team.isDummy).toLowerCase()==='true' ||
      code==='LBB27-SD-8S1P-UQRD' ||
      /\b(TESTING|TEST|DUMMY|COBA)\b/i.test([team.schoolName,team.schoolBaseName,team.platoonName].join(' ')) ||
      !/^LBB27-(SD|SMP)-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(code) ||
      ['registered','verified','drawn'].indexOf(String(team.status).toLowerCase())<0 ||
      ['paid','verified'].indexOf(String(team.paymentStatus).toLowerCase())<0 ||
      ['SD','SMP'].indexOf(team.jenjang)<0 || !receiptName_(team.schoolName)) return null;
  return team;
}
function allowReceiptDownload_(teamId) {
  var cache=CacheService.getScriptCache(), lock=LockService.getScriptLock();
  try {
    lock.waitLock(1500);
    var windowKey=Math.floor(Date.now()/60000);
    var globalKey='LBB_RECEIPT_GLOBAL_'+windowKey;
    var teamKey='LBB_RECEIPT_TEAM_'+windowKey+'_'+digest_(teamId);
    var globalCount=Number(cache.get(globalKey)||0), teamCount=Number(cache.get(teamKey)||0);
    if (globalCount>=40 || teamCount>=4) return false;
    cache.put(globalKey,String(globalCount+1),75);
    cache.put(teamKey,String(teamCount+1),75);
    return true;
  } catch (_) { return false; }
  finally {try{lock.releaseLock();}catch(_){}}
}
function readPrivateReceiptBlob_(props,idKey,hashKey,maxBytes,mime) {
  var id=String(props.getProperty(idKey)||''), sha=String(props.getProperty(hashKey)||'').toLowerCase();
  var folder=String(props.getProperty('LBB_SIGNED_RECEIPTS_FOLDER_ID')||'');
  if (!/^[A-Za-z0-9_-]{15,100}$/.test(id)||!/^[a-f0-9]{64}$/.test(sha)||!/^[A-Za-z0-9_-]{15,100}$/.test(folder)) throw Error('Receipt configuration incomplete');
  var f=DriveApp.getFileById(id), parents=f.getParents(), bound=false;
  while(parents.hasNext()) if(parents.next().getId()===folder) bound=true;
  if(!bound||f.isTrashed()||f.getMimeType()!==mime||f.getSharingAccess()!==DriveApp.Access.PRIVATE||
      Number(f.getSize())<1||Number(f.getSize())>maxBytes) throw Error('Receipt file not private or invalid');
  var owner=f.getOwner().getEmail();
  var others=f.getEditors().concat(f.getViewers()).some(function(u){return !owner || u.getEmail()!==owner;});
  if(others)throw Error('Receipt source has unexpected grantees');
  var blob=f.getBlob();
  if(signedReceiptHex_(blob.getBytes())!==sha)throw Error('Receipt source integrity mismatch');
  return blob;
}
function readSignedRegistrationReceipt_(params,actor,teams) {
  var team=receiptEligibleTeam_(params,actor,teams);
  if(!team) return denied_('Kuitansi tidak tersedia untuk akun atau status pembayaran ini.');
  if(!allowReceiptDownload_(String(team.id))) return jsonResponse({success:false,code:'RATE_LIMITED',error:'Terlalu banyak unduhan. Coba lagi dalam satu menit.'});
  var props=PropertiesService.getScriptProperties();
  if(props.getProperty('LBB_SIGNED_RECEIPTS_ENABLED')!=='true')return denied_('Kuitansi resmi belum diterbitkan. Hubungi panitia.');
  try {
    var manifest=JSON.parse(readPrivateReceiptBlob_(props,'LBB_SIGNED_RECEIPTS_MANIFEST_ID','LBB_SIGNED_RECEIPTS_MANIFEST_SHA256',100000,'application/json').getDataAsString('UTF-8'));
    var code=String(team.regCode).trim().toUpperCase(), approved=manifest && manifest.receipts && Object.prototype.hasOwnProperty.call(manifest.receipts,code)?manifest.receipts[code]:null;
    if(!approved||manifest.version!==1||!approved.schoolName||
        approved.teamId!==String(team.id)||receiptName_(team.schoolName)!==approved.schoolName||
        team.jenjang!==approved.jenjang||receiptFeeInt_(team.feeAmount)!==approved.sourceFeeAmount||
        [350000,350108,400000,400108].indexOf(approved.amount)<0) {
      return denied_('Identitas atau nominal telah berubah. Hubungi panitia untuk penerbitan ulang.');
    }
    var archive=readPrivateReceiptBlob_(props,'LBB_SIGNED_RECEIPTS_ZIP_ID','LBB_SIGNED_RECEIPTS_ZIP_SHA256',16000000,'application/zip');
    var items=Utilities.unzip(archive);
    if(!Array.isArray(items)||items.length!==Object.keys(manifest.receipts).length+1||items.length>40)throw Error('Invalid archive');
    var manifests=items.filter(function(b){return b.getName()==='manifest.json';});
    if(manifests.length!==1)throw Error('Invalid archive manifest');
    var inside=JSON.parse(manifests[0].getDataAsString('UTF-8'));
    var issue=inside && inside.receipts && Object.prototype.hasOwnProperty.call(inside.receipts,code)?inside.receipts[code]:null;
    var filename='Kuitansi-'+code+'.pdf';
    if(!issue||inside.version!==1||issue.teamId!==approved.teamId||issue.schoolName!==approved.schoolName||
        issue.jenjang!==approved.jenjang||issue.amount!==approved.amount||issue.fileName!==filename||
        !/^[a-f0-9]{64}$/.test(issue.sha256))throw Error('Archive approval mismatch');
    var matches=items.filter(function(b){return b.getName()===filename;});
    if(matches.length!==1)throw Error('Missing approved PDF');
    var bytes=matches[0].getBytes();
    if(bytes.length<100||bytes.length>1500000||String.fromCharCode.apply(null,bytes.slice(0,5))!=='%PDF-'||
        signedReceiptHex_(bytes)!==issue.sha256)throw Error('Invalid PDF');
    return jsonResponse({success:true,data:{mime:'application/pdf',fileName:filename,base64:Utilities.base64Encode(bytes)},timestamp:new Date().toISOString()});
  } catch (_) {return denied_('Kuitansi belum dapat diunduh. Hubungi panitia.');}
}

// Admin-only notifications. No public route, recipients or private file links in payloads.
// Set LBB_UPLOAD_ADMINS to the two approved addresses in Script Properties.
// Run enableUploadDigest once as the owner. No initial scan of historical uploads.
function participantUploads_(before, incoming) {
  if (!before || !before.id || before.status === 'rejected' ||
      String(before.isDummy).toLowerCase() === 'true' ||
      String(before.regCode).trim().toUpperCase() === 'LBB27-SD-8S1P-UQRD' ||
      /\b(TESTING|TEST|DUMMY|COBA)\b/i.test([before.schoolName,before.schoolBaseName,before.platoonName].join(' '))) return [];
  var old = attachmentSlots_(before), next = attachmentSlots_(incoming);
  old.logo = before.files?.schoolLogo?.url || before.file_logo_sekolah;
  next.logo = incoming.files?.schoolLogo?.url;
  var labels = {dantonCard:'Kartu Danton',officialKtp:'Identitas official',paymentProof:'Bukti bayar',
    integrityPact:'Pakta integritas',recommendationLetter:'Surat rekomendasi',logo:'Logo sekolah',
    danton:'Foto Danton',pasukan:'Foto anggota inti',cadangan:'Foto cadangan',officials:'Foto official'};
  var changes = [];
  Object.keys(next).forEach(function(slot) {
    if (typeof next[slot] !== 'string' || !isDataUrl(next[slot])) return;
    var parts = slot.split('.'), field = parts[1] || slot;
    if (parts[2] === 'signatureUrl' && next[slot] === next['files.integrityPact.url']) return;
    var label = parts[2] === 'signatureUrl' ? 'Tanda tangan pakta' : labels[field];
    if (label) changes.push({slot:slot,label:label,replace:!!old[slot] && old[slot] !== '#'});
  });
  return changes;
}

function uploadRecipients_(props) {
  var addresses = (props.getProperty('LBB_UPLOAD_ADMINS') || '').toLowerCase().split(',').map(function(v){return v.trim();});
  if (addresses.length !== 2 || addresses[0] === addresses[1] ||
      !addresses.every(function(v){return /^[a-z0-9._+-]+@gmail\.com$/.test(v);})) return [];
  var staff = rows_(SpreadsheetApp.getActiveSpreadsheet(), 'staff_access');
  return addresses.filter(function(email) {
    return staff.some(function(row) {
      return String(row.email).toLowerCase().trim() === email && row.role === 'admin' && String(row.disabled).toLowerCase() !== 'true';
    });
  });
}

function enableUploadDigest() {
  var props = PropertiesService.getScriptProperties();
  var recipients = uploadRecipients_(props);
  if (recipients.length !== 2) throw Error('Periksa kedua alamat ADMIN aktif.');
  if (!ScriptApp.getProjectTriggers().some(function(t){return t.getHandlerFunction() === 'sendUploadDigest';})) {
    ScriptApp.newTrigger('sendUploadDigest').timeBased().everyMinutes(10).create();
  }
  props.setProperty('LBB_UPLOAD_ENABLED', digest_(recipients.join(',')));
}

function queueParticipantUploads_(team, changes) {
  var props = PropertiesService.getScriptProperties();
  var enabled = props.getProperty('LBB_UPLOAD_ENABLED');
  if (!enabled || !changes.length) return;
  var key = 'uploadDigest:' + digest_(team.id);
  var batch = JSON.parse(props.getProperty(key) || 'null');
  if (!batch || batch.enabled !== enabled) {
    batch = {enabled:enabled,school:String(team.schoolName || '').replace(/[^A-Za-z0-9 '()-]/g,' ').slice(0,90),slots:{}};
  }
  var revision = Utilities.getUuid();
  changes.forEach(function(change) {
    var prior = batch.slots[change.slot];
    batch.slots[change.slot] = [change.label,prior ? prior[1] : change.replace,revision];
  });
  props.setProperty(key, JSON.stringify(batch));
}

// One consolidated message per interval. Keep the write lock off the mail call.
function sendUploadDigest() {
  var lock = LockService.getUserLock();
  if (!lock.tryLock(1000)) return;
  try {
    var props = PropertiesService.getScriptProperties();
    var enabled = props.getProperty('LBB_UPLOAD_ENABLED');
    if (!enabled) return;
    var keys = props.getKeys().filter(function(k){return k.indexOf('uploadDigest:') === 0;});
    if (!keys.length) return;
    var recipients = uploadRecipients_(props);
    if (recipients.length !== 2 || enabled !== digest_(recipients.join(',')) || MailApp.getRemainingDailyQuota() < 2) return;
    var sent = {}, lines = [];
    keys.forEach(function(key) {
      var raw = props.getProperty(key), batch = JSON.parse(raw || 'null');
      if (!batch || batch.enabled !== enabled) return;
      var counts = {};
      Object.values(batch.slots).forEach(function(pair) {
        var line = pair[0] + (pair[1] ? ' diganti' : ' ditambahkan');
        counts[line] = (counts[line] || 0) + 1;
      });
      lines.push(batch.school + '\n' + Object.keys(counts).map(function(k){return '- ' + k + ': ' + counts[k];}).join('\n'));
      sent[key] = batch;
    });
    if (!lines.length) return;
    MailApp.sendEmail({
      to:recipients.join(','), name:'LBB Mu’allimin 2027',
      subject:'[LBB 2027] Pembaruan berkas: ' + lines.length + ' peleton',
      body:lines.join('\n\n') + '\n\nPeriksa di Beranda panitia:\nhttps://lbb.tontimuallimin.com/'
    });
    var writer = LockService.getScriptLock();
    writer.waitLock(10000);
    try {
      Object.keys(sent).forEach(function(key) {
        var current = JSON.parse(props.getProperty(key) || 'null');
        if (!current || current.enabled !== enabled) return;
        Object.keys(sent[key].slots).forEach(function(slot) {
          if (current.slots[slot]?.[2] === sent[key].slots[slot][2]) delete current.slots[slot];
        });
        if (Object.keys(current.slots).length) props.setProperty(key,JSON.stringify(current));
        else props.deleteProperty(key);
      });
    } finally { writer.releaseLock(); }
  } finally { lock.releaseLock(); }
}
