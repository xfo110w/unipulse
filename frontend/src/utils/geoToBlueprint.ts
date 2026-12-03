import { CAMPUS_MAP_PINS } from '../data/campusMapPins';
import { GOOGLE_MAP_PINS } from '../data/googleMapPins';

interface RefPair {
  lat: number;
  lng: number;
  x: number;
  y: number;
  affX: number;
  affY: number;
}

// Least-squares global affine model fitted from the 93 unique paired pins:
// x = ax*lat + bx*lng + cx, y = ay*lat + by*lng + cy
function solve3x3(A: number[][], B: number[]): [number, number, number] {
  const M = A.map((row, idx) => [...row, B[idx]]);
  for (let i = 0; i < 3; i++) {
    let pivot = i;
    for (let r = i + 1; r < 3; r++) {
      if (Math.abs(M[r][i]) > Math.abs(M[pivot][i])) pivot = r;
    }
    [M[i], M[pivot]] = [M[pivot], M[i]];
    const diag = M[i][i] || 1e-12;
    for (let r = i + 1; r < 3; r++) {
      const f = M[r][i] / diag;
      for (let k = i; k < 4; k++) M[r][k] -= f * M[i][k];
    }
  }
  const out: [number, number, number] = [0, 0, 0];
  for (let i = 2; i >= 0; i--) {
    let sum = M[i][3];
    for (let k = i + 1; k < 3; k++) sum -= M[i][k] * out[k];
    out[i] = sum / (M[i][i] || 1e-12);
  }
  return out;
}

const { pairs, wx, wy } = (() => {
  const cCounts = new Map<number, number>();
  const gCounts = new Map<number, number>();
  CAMPUS_MAP_PINS.forEach((p) => cCounts.set(p.buildingId, (cCounts.get(p.buildingId) || 0) + 1));
  GOOGLE_MAP_PINS.forEach((p) => gCounts.set(p.buildingId, (gCounts.get(p.buildingId) || 0) + 1));

  const cMap = new Map<number, { x: number; y: number }>();
  const gMap = new Map<number, { lat: number; lng: number }>();
  CAMPUS_MAP_PINS.forEach((p) => {
    if (cCounts.get(p.buildingId) === 1 && gCounts.get(p.buildingId) === 1) {
      cMap.set(p.buildingId, { x: p.x, y: p.y });
    }
  });
  GOOGLE_MAP_PINS.forEach((p) => {
    if (cMap.has(p.buildingId)) {
      gMap.set(p.buildingId, { lat: p.lat, lng: p.lng });
    }
  });

  const rawPairs: Array<{ lat: number; lng: number; x: number; y: number }> = [];
  cMap.forEach((cVal, bid) => {
    const gVal = gMap.get(bid);
    if (gVal) {
      rawPairs.push({ lat: gVal.lat, lng: gVal.lng, x: cVal.x, y: cVal.y });
    }
  });

  if (rawPairs.length < 3) {
    return {
      pairs: [] as RefPair[],
      wx: [0, 0, 50] as [number, number, number],
      wy: [0, 0, 50] as [number, number, number],
    };
  }

  // Fit affine model on centered coordinates for numerical stability
  const meanLat = rawPairs.reduce((s, p) => s + p.lat, 0) / rawPairs.length;
  const meanLng = rawPairs.reduce((s, p) => s + p.lng, 0) / rawPairs.length;

  const S = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, rawPairs.length],
  ];
  const bx = [0, 0, 0];
  const by = [0, 0, 0];

  rawPairs.forEach((p) => {
    const dLat = p.lat - meanLat;
    const dLng = p.lng - meanLng;
    S[0][0] += dLat * dLat;
    S[0][1] += dLat * dLng;
    S[0][2] += dLat;
    S[1][0] += dLat * dLng;
    S[1][1] += dLng * dLng;
    S[1][2] += dLng;
    S[2][0] += dLat;
    S[2][1] += dLng;

    bx[0] += p.x * dLat;
    bx[1] += p.x * dLng;
    bx[2] += p.x;
    by[0] += p.y * dLat;
    by[1] += p.y * dLng;
    by[2] += p.y;
  });

  const cx = solve3x3(S, bx);
  const cy = solve3x3(S, by);
  const absWx: [number, number, number] = [cx[0], cx[1], cx[2] - cx[0] * meanLat - cx[1] * meanLng];
  const absWy: [number, number, number] = [cy[0], cy[1], cy[2] - cy[0] * meanLat - cy[1] * meanLng];

  const enriched: RefPair[] = rawPairs.map((p) => ({
    ...p,
    affX: absWx[0] * p.lat + absWx[1] * p.lng + absWx[2],
    affY: absWy[0] * p.lat + absWy[1] * p.lng + absWy[2],
  }));

  return { pairs: enriched, wx: absWx, wy: absWy };
})();

/**
 * Estimates blueprint (x%, y%) from real GPS (lat, lng) using global affine fit
 * refined with Inverse-Distance Weighted (IDW) local residual from the 4 nearest reference buildings.
 */
export function geoToBlueprintPercent(lat: number, lng: number): {
  x: number;
  y: number;
  inBounds: boolean;
} {
  const baseX = wx[0] * lat + wx[1] * lng + wx[2];
  const baseY = wy[0] * lat + wy[1] * lng + wy[2];

  let resX = 0;
  let resY = 0;

  if (pairs.length > 0) {
    const nearest = pairs
      .map((p) => {
        const dLat = (lat - p.lat) * 111000;
        const dLng = (lng - p.lng) * 107000;
        const dist = Math.hypot(dLat, dLng);
        return { p, dist };
      })
      .sort((a, b) => a.dist - b.dist)
      .slice(0, 4);

    if (nearest[0].dist < 1.5) {
      resX = nearest[0].p.x - nearest[0].p.affX;
      resY = nearest[0].p.y - nearest[0].p.affY;
    } else if (nearest[0].dist < 250) {
      // Blend IDW residual smoothly within campus; fade out if far outside campus
      let wSum = 0;
      let rx = 0;
      let ry = 0;
      nearest.forEach(({ p, dist }) => {
        const w = 1 / Math.pow(Math.max(dist, 1), 2);
        wSum += w;
        rx += w * (p.x - p.affX);
        ry += w * (p.y - p.affY);
      });
      const fade = Math.max(0, 1 - nearest[0].dist / 250);
      resX = (rx / wSum) * fade;
      resY = (ry / wSum) * fade;
    }
  }

  const rawX = baseX + resX;
  const rawY = baseY + resY;
  const inBounds = rawX >= 1 && rawX <= 99 && rawY >= 1 && rawY <= 99;

  return {
    x: Math.round(Math.max(0, Math.min(100, rawX)) * 10) / 10,
    y: Math.round(Math.max(0, Math.min(100, rawY)) * 10) / 10,
    inBounds,
  };
}
