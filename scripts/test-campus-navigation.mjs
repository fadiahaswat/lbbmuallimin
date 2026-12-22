import assert from 'node:assert/strict';
import { CAMPUS_ZONES } from '../src/data/campus3dData.js';
import { arrivalView, findCampusZone } from '../src/components/map3d/campusNavigation.js';

for (const zone of CAMPUS_ZONES) {
  const { player, orbit } = arrivalView(zone);
  assert.equal(findCampusZone(player)?.id, zone.id);
  assert.equal(orbit.targetX, player.x);
  assert.equal(orbit.targetZ, player.z);
  const dx = zone.position.x - player.x;
  const dz = zone.position.z - player.z;
  const distance = Math.hypot(dx, dz);
  const alignment = (angle) => (Math.sin(angle) * dx + Math.cos(angle) * dz) / distance;
  assert.ok(alignment(player.yaw) > 0.999, zone.id);
  assert.ok(alignment(orbit.yaw) < -0.999, zone.id);
}
assert.equal(findCampusZone({ x: 105, z: 73 }), null);
console.log(`Navigasi ${CAMPUS_ZONES.length} zona lolos uji.`);
