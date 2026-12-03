export interface ParsedCoordinateResult {
  lat: number;
  lng: number;
  sourceLabel: string;
}

export interface CoordinateParseOutput {
  parsed: ParsedCoordinateResult | null;
  needsRemoteResolve: boolean;
  remoteUrl?: string;
}

function isValidLatLng(lat: number, lng: number): boolean {
  return Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
}

/**
 * Parses GPS coordinates from many user-pasted formats:
 * - Decimal pairs: "14.98910, 103.10000", "14.98910 103.10000", "Lat: 14.9891, Lng: 103.1000"
 * - Decimal with N/S/E/W: "14.98910° N, 103.10000° E"
 * - DMS: "14°59'20.8\"N 103°06'00.0\"E"
 * - geo URI: "geo:14.98910,103.10000"
 * - Google Maps full URLs (!3d...!4d..., ?q=..., ?ll=..., @lat,lng)
 * - Flags Google Maps short links (maps.app.goo.gl, goo.gl/maps, g.co) for backend redirect resolution
 */
export function parseCoordinateInput(rawInput: string): CoordinateParseOutput {
  const raw = (rawInput || '').trim();
  if (!raw) {
    return { parsed: null, needsRemoteResolve: false };
  }

  let decoded = raw;
  try {
    decoded = decodeURIComponent(raw);
  } catch {
    decoded = raw;
  }

  // 1. Exact dropped-pin marker in Google Maps URLs (!3dLAT!4dLNG)
  const m3d4d = decoded.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
  if (m3d4d) {
    const lat = parseFloat(m3d4d[1]);
    const lng = parseFloat(m3d4d[2]);
    if (isValidLatLng(lat, lng)) {
      return {
        parsed: { lat: round6(lat), lng: round6(lng), sourceLabel: 'ลิงก์ปักหมุด Google Maps' },
        needsRemoteResolve: false,
      };
    }
  }

  // 2. Query parameters (?q=lat,lng, query=lat,lng, ll=lat,lng, center=lat,lng, destination=lat,lng)
  const mQuery = decoded.match(/[?&](?:q|query|ll|center|destination|sll)=(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)/);
  if (mQuery) {
    const lat = parseFloat(mQuery[1]);
    const lng = parseFloat(mQuery[2]);
    if (isValidLatLng(lat, lng)) {
      return {
        parsed: { lat: round6(lat), lng: round6(lng), sourceLabel: 'ลิงก์ Google Maps (Query)' },
        needsRemoteResolve: false,
      };
    }
  }

  // 3. @lat,lng in Google Maps URL
  const mAt = decoded.match(/@(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/);
  if (mAt) {
    const lat = parseFloat(mAt[1]);
    const lng = parseFloat(mAt[2]);
    if (isValidLatLng(lat, lng)) {
      return {
        parsed: { lat: round6(lat), lng: round6(lng), sourceLabel: 'ลิงก์ Google Maps (@พิกัด)' },
        needsRemoteResolve: false,
      };
    }
  }

  // 4. geo:lat,lng URI
  const mGeo = decoded.match(/geo:(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/i);
  if (mGeo) {
    const lat = parseFloat(mGeo[1]);
    const lng = parseFloat(mGeo[2]);
    if (isValidLatLng(lat, lng)) {
      return {
        parsed: { lat: round6(lat), lng: round6(lng), sourceLabel: 'Geo URI' },
        needsRemoteResolve: false,
      };
    }
  }

  // 5. DMS: 14°59'20.8"N 103°06'00.0"E
  const mDms = decoded.match(
    /(\d{1,3})\s*[°º]\s*(\d{1,2})\s*['′]\s*(\d{1,2}(?:\.\d+)?)\s*(?:"|″)?\s*([NSns])\s*[, ]*\s*(\d{1,3})\s*[°º]\s*(\d{1,2})\s*['′]\s*(\d{1,2}(?:\.\d+)?)\s*(?:"|″)?\s*([EWew])/
  );
  if (mDms) {
    let lat = parseInt(mDms[1], 10) + parseInt(mDms[2], 10) / 60 + parseFloat(mDms[3]) / 3600;
    if (mDms[4].toUpperCase() === 'S') lat = -lat;
    let lng = parseInt(mDms[5], 10) + parseInt(mDms[6], 10) / 60 + parseFloat(mDms[7]) / 3600;
    if (mDms[8].toUpperCase() === 'W') lng = -lng;
    if (isValidLatLng(lat, lng)) {
      return {
        parsed: { lat: round6(lat), lng: round6(lng), sourceLabel: 'พิกัดองศา (DMS)' },
        needsRemoteResolve: false,
      };
    }
  }

  // 6. Decimal with N/S/E/W: 14.98910° N, 103.10000° E
  const mDegDir = decoded.match(
    /(\d{1,2}(?:\.\d+)?)\s*°?\s*([NSns])\s*[,;/\s]+\s*(\d{1,3}(?:\.\d+)?)\s*°?\s*([EWew])/
  );
  if (mDegDir) {
    let lat = parseFloat(mDegDir[1]);
    if (mDegDir[2].toUpperCase() === 'S') lat = -lat;
    let lng = parseFloat(mDegDir[3]);
    if (mDegDir[4].toUpperCase() === 'W') lng = -lng;
    if (isValidLatLng(lat, lng)) {
      return {
        parsed: { lat: round6(lat), lng: round6(lng), sourceLabel: 'พิกัดทศนิยม (N/E)' },
        needsRemoteResolve: false,
      };
    }
  }

  // 7. Plain decimal pair: "14.98910, 103.10000" or "Lat: 14.98910 Lng: 103.10000"
  const mDec = decoded.match(/(-?\d{1,2}\.\d{3,})\s*[,\s;/|]+\s*(-?\d{1,3}\.\d{3,})/);
  if (mDec) {
    const lat = parseFloat(mDec[1]);
    const lng = parseFloat(mDec[2]);
    if (isValidLatLng(lat, lng)) {
      return {
        parsed: { lat: round6(lat), lng: round6(lng), sourceLabel: 'พิกัดทศนิยม (Lat, Lng)' },
        needsRemoteResolve: false,
      };
    }
  }

  // 8. Check if input contains a Google Maps URL (especially short links like maps.app.goo.gl)
  const mUrl = raw.match(/https?:\/\/[^\s]+/i);
  if (mUrl) {
    return {
      parsed: null,
      needsRemoteResolve: true,
      remoteUrl: mUrl[0],
    };
  }

  return { parsed: null, needsRemoteResolve: false };
}

function round6(n: number): number {
  return Math.round(n * 1000000) / 1000000;
}
