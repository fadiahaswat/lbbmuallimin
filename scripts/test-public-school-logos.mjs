import assert from 'node:assert/strict';
import fs from 'node:fs';
import { getImageCandidateUrls, formatImageUrl, getFallbackImageUrl } from '../src/services/sheetService.js';
import { PUBLIC_SCHOOL_LOGO_IDS } from '../src/data/publicSchoolLogoIds.js';
// Every approved school logo is a real same-origin WebP file, never an arbitrary
// Drive ID/document. Unknown IDs retain the existing fallback behavior.
assert.equal(PUBLIC_SCHOOL_LOGO_IDS.size, 27);
for (const id of PUBLIC_SCHOOL_LOGO_IDS) {
  const url = 'https://drive.google.com/file/d/'+id+'/view';
  const urls = getImageCandidateUrls(url);
  assert.equal(urls[0], '/school-logos/'+id+'.webp');
  assert.equal(formatImageUrl(url), urls[0]);
  assert.ok(getFallbackImageUrl(url, urls[0]).includes('drive.google.com/thumbnail'));
  const file = fs.readFileSync(new URL('../public/school-logos/'+id+'.webp', import.meta.url));
  assert.equal(file.subarray(0,4).toString(), 'RIFF');
  assert.equal(file.subarray(8,12).toString(), 'WEBP');
  assert.ok(file.length < 65536);
}
assert.equal(fs.readdirSync(new URL('../public/school-logos/',import.meta.url)).length,27);
const unknown = 'https://drive.google.com/file/d/unknown_future_logo/view';
assert.equal(getImageCandidateUrls(unknown).length,3);
assert.ok(!getImageCandidateUrls(unknown).some(url=>url.includes('/school-logos/')));
console.log('27 verified public logo assets + existing fallback for future sources OK');
