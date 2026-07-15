/** Haversine distance in meters. PostGIS ST_DWithin is the prod drop-in. */
export function distanceM(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

/**
 * Hysteresis: to flip to "inside" you must be within radius * 0.9; to flip to
 * "outside" you must exceed radius * 1.1. Prevents alert flapping at the edge.
 */
export function nextInsideState(
  currentlyInside: boolean,
  distance: number,
  radiusM: number,
): boolean {
  if (currentlyInside) return distance <= radiusM * 1.1;
  return distance <= radiusM * 0.9;
}
