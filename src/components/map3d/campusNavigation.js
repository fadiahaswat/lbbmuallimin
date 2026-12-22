import { CAMPUS_ZONES } from '../../data/campus3dData.js';

const ZONE_RADIUS = {
  basecamp: 32,
  lapangan_upacara: 22,
  masjid: 22,
  asrama: 38,
  parkir_r4: 26,
  parkir_r2: 20,
};

export function findCampusZone({ x, z }) {
  let nearest = null;
  let distance = Infinity;
  for (const zone of CAMPUS_ZONES) {
    // Pintu masuk bisa berada di luar radius gedung atau di zona lain.
    if (zone.arrival && Math.hypot(x - zone.arrival.x, z - zone.arrival.z) < 2) return zone;
    const d = Math.hypot(x - zone.position.x, z - zone.position.z);
    if (d < (ZONE_RADIUS[zone.id] ?? 16) && d < distance) {
      nearest = zone;
      distance = d;
    }
  }
  return nearest;
}

export function arrivalView({ arrival: { x, z }, position }) {
  const yaw = Math.atan2(position.x - x, position.z - z);
  return {
    player: { x, z, yaw, jumpY: 0, vy: 0 },
    orbit: {
      targetX: x, targetY: 2.6, targetZ: z,
      yaw: yaw + Math.PI, pitch: 0.42, dist: 15, focusOverride: null,
    },
  };
}
