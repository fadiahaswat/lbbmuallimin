/**
 * LBB 2027 security checklist. This is a local evidence report, not a
 * certificate of production security. It never prints matching secrets,
 * reads participant records, or sends test requests to the live database.
 */
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
const results=[];
const add=(no,control,status,evidence)=>results.push({no,control,status,evidence});
const source=path=>fs.readFileSync(path,'utf8');
const backend=source('google-apps-script/Code.gs');
const vite=source('vite.config.js');
const svc=source('src/services/sheetService.js');
const patterns='-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----|gh[pousr]_[A-Za-z0-9_]{30,}|sk_live_[A-Za-z0-9]{24,}|AKIA[A-Z0-9]{16}';
const scan=spawnSync('git',['grep','-I','-l','-E','-e',patterns,'--','src','public','google-apps-script','.github'],{encoding:'utf8'});
const tracked=spawnSync('git',['ls-files'],{encoding:'utf8'});
const trackedConfig=(tracked.stdout||'').split('\n').filter(p=>/(^|\/)\.env(?:\.|$)|\.(pem|key|pfx)$/.test(p)&&!p.endsWith('.env.example'));
const currentSecretPaths=(scan.stdout||'').trim().split('\n').filter(Boolean);
add(1,'API keys',scan.status>1?'UNKNOWN':(!currentSecretPaths.length&&vite.includes("envPrefix: ['VITE_APPS_SCRIPT_URL', 'VITE_GOOGLE_CLIENT_ID']")?'CHECKED':'REVIEW'),currentSecretPaths.length?'Review matching paths: '+currentSecretPaths.join(', '):'No common private-key/token signature in scoped tracked sources. Public OAuth client ID and Web App endpoint are not secrets. Full provider history scan/rotation is separate.');
const history=spawnSync('git',['log','--all','--format=%h','-G','(admin|juri|super)2026','--','src','google-apps-script'],{encoding:'utf8'});
const historyCount=(history.stdout||'').trim().split('\n').filter(Boolean).length;
add(2,'Credentials off GitHub',tracked.status!==0||history.status!==0?'UNKNOWN':trackedConfig.length||historyCount?'REVIEW':'CHECKED',`${trackedConfig.length} tracked config/key files; ${historyCount} historical commits matching legacy PIN pattern. Ensure old credentials are retired; no history rewrite or deletion automatically.`);
add(3,'Admin route',backend.includes('canWrite_')&&backend.includes('role === \'superadmin\'')?'CHECKED':'REVIEW','Server-side role enforcement. Verify real-role access after deployment.');
add(4,'Login',backend.includes('issueAppSession_')&&backend.includes('verified_email')?'CHECKED':'REVIEW','Google token audience, email, expiry validation, app tickets and revocation; test actual sign-in after deploy.');
add(5,'Own data only',backend.includes('normalizeGmailAddress(t.email) === normalizeGmailAddress(actor.email)')&&backend.includes('projectPrivateAttachments_')?'CHECKED':'REVIEW','Server filters public, staff and owner views. Legacy Drive access needs separate verification.');
add(6,'Input validation',backend.includes('validEnvelope_')&&backend.includes('safeSpreadsheetCell_')&&backend.includes('Konten gambar tidak valid')?'CHECKED':'REVIEW','Request limits, unsafe object keys, spreadsheet and CSV safety, upload magic bytes. MIME checking is not antivirus scanning.');
add(7,'Login spam',backend.includes('allowGoogleGrant_')&&backend.includes("code:'RATE_LIMITED'")?'CHECKED':'REVIEW','Best-effort global/token-digest limits for Google introspection, not full WAF/DDoS protection.');
add(8,'HTTPS',vite.includes('upgrade-insecure-requests')?'CHECKED':'REVIEW','Production CSP upgrades mixed-content requests; independently verify live TLS and redirects.');
add(9,'Password hashes','N/A','No application passwords; Google owns password verification. Opaque app sessions are stored by digest on server.');
add(10,'Database access','MANUAL','Check Google Sheets and upload folder ACL including historical attachments. Do not mistake frontend storage for database access policy.');
add(11,'Daily backups','MANUAL','Verify a current private native spreadsheet copy and recurring backup; attachments/restore test require separate treatment.');
add(12,'Debug off',vite.includes("['console', 'debugger']")&&vite.includes('production-csp')?'CHECKED':'REVIEW','Production removes console/debugger, blocks inline/unknown scripts; dev server is loopback-only by default.');
add(13,'Generic errors',!svc.includes('error: error.message')&&backend.includes('Operasi database gagal.')?'CHECKED':'REVIEW','Internal exceptions are not passed through to general user error responses.');
const audit=spawnSync('npm',['audit','--json'],{encoding:'utf8',maxBuffer:8*1024*1024});
let auditData={};try{auditData=JSON.parse(audit.stdout||'{}');}catch{}
const counts=auditData.metadata?.vulnerabilities;
add(14,'Packages',!counts?'UNKNOWN':counts.total?'REVIEW':'CHECKED',counts?JSON.stringify(counts):'Registry audit unavailable; no security claim.');
add(15,'Unused code',!backend.includes('function clearSheetContents(')?'CHECKED':'REVIEW','Unused whole-table-clearing helper removed. Keep required maps, design system, historical official files and regression fixtures.');
add(16,'Full regression tests','RUN','Run npm run test:security, npm run test:backend, browser smoke tests and npm run build; this script does not test production.');
const report={checkedAt:new Date().toISOString(),scope:'Local source/lockfile only. CHECKED does not mean production verified.',results};
for (const row of results) console.log(`${row.no.toString().padStart(2)}. [${row.status}] ${row.control}: ${row.evidence}`);
fs.writeFileSync('security-audit-report.json',JSON.stringify(report,null,2)+'\n');
if(!counts || (counts.high+counts.critical)>0 || currentSecretPaths.length || trackedConfig.length) process.exitCode=1;
