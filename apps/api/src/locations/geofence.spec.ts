import { distanceM, nextInsideState } from './geofence';

describe('geofence', () => {
  it('computes haversine distance (~111km per degree latitude)', () => {
    const d = distanceM(37.0, -122.0, 38.0, -122.0);
    expect(d).toBeGreaterThan(110_000);
    expect(d).toBeLessThan(112_000);
  });

  it('zero distance for identical points', () => {
    expect(distanceM(37.5, -122.5, 37.5, -122.5)).toBe(0);
  });

  describe('hysteresis', () => {
    const r = 200;
    it('enters only well inside the radius', () => {
      expect(nextInsideState(false, 195, r)).toBe(false); // edge: no flip
      expect(nextInsideState(false, 170, r)).toBe(true); // <90%: enter
    });
    it('leaves only well outside the radius', () => {
      expect(nextInsideState(true, 205, r)).toBe(true); // edge: no flip
      expect(nextInsideState(true, 230, r)).toBe(false); // >110%: leave
    });
  });
});
