import assert from 'node:assert/strict';
import fs from 'node:fs';
import { getImageCandidateUrls, formatImageUrl, getFallbackImageUrl, getOriginalSchoolLogoUrl } from '../src/services/sheetService.js';
import { PUBLIC_SCHOOL_LOGO_IDS, PUBLIC_SCHOOL_LOGOS_BY_NAME } from '../src/data/publicSchoolLogoIds.js';
assert.equal(PUBLIC_SCHOOL_LOGOS_BY_NAME.size, 27);
assert.equal(PUBLIC_SCHOOL_LOGO_IDS.size, 27);
for (const [name,id] of PUBLIC_SCHOOL_LOGOS_BY_NAME) {
  const src = 'https://drive.google.com/file/d/'+id+'/view';
  assert.equal(getOriginalSchoolLogoUrl({schoolName:name}),src,'Role-safe fallback for logo only');
  assert.equal(getOriginalSchoolLogoUrl({schoolName:name,files:{schoolLogo:{url:src}},file_logo_sekolah:'https://drive.google.com/file/d/stale_flat_id/view'}),src,'Nested original wins');
  const urls=getImageCandidateUrls(src);
  assert.equal(urls[0], '/school-logos-original/'+id+'.webp');
  assert.equal(formatImageUrl(src),urls[0]);
  assert.ok(getFallbackImageUrl(src,urls[0]).includes('drive.google.com/thumbnail'));
  const file=fs.readFileSync(new URL('../public/school-logos-original/'+id+'.webp',import.meta.url));
  assert.equal(file.subarray(0,4).toString(),'RIFF');assert.equal(file.subarray(8,12).toString(),'WEBP');
  assert.ok(file.length < 300000);
}
assert.equal(fs.readdirSync(new URL('../public/school-logos-original/',import.meta.url)).length,27);
const unknown='https://drive.google.com/file/d/unknown_future_logo/view';
assert.equal(getImageCandidateUrls(unknown).length,3);
assert.equal(getOriginalSchoolLogoUrl({schoolName:'Future Team',files:{schoolLogo:{url:unknown}}}),unknown);
assert.equal(getOriginalSchoolLogoUrl({schoolName:'Nonmatching School'}),'');
console.log('27 original logo assets, nested-first priority, exact school-name fallback, future sources OK');
