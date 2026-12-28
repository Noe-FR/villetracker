import { NextResponse } from "next/server";
import { serverApi, ApiError } from "@/src/api/server";

// Les géométries des communes sont très détaillées : bien plus qu'utile pour
// afficher un département entier. On les simplifie (Douglas-Peucker, tolérance
// ~30 m) et on arrondit à 4 décimales (~11 m) : invisible à ces zooms, et la
// réponse est plusieurs fois plus légère (carte d'accueil, cartes département).
type Pos = number[];
const PRECISION = 1e4;
const TOLERANCE = 0.0003; // en degrés, ~30 m

/** Distance (au carré) du point p au segment [a, b]. */
function distSeg2(p: Pos, a: Pos, b: Pos): number {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const l2 = dx * dx + dy * dy;
  let t = l2 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  const x = a[0] + t * dx - p[0], y = a[1] + t * dy - p[1];
  return x * x + y * y;
}

/** Douglas-Peucker itératif (pas de récursion profonde sur les longs contours). */
function simplifier(pts: Pos[], tol: number): Pos[] {
  if (pts.length <= 4) return pts;
  const garder = new Uint8Array(pts.length);
  garder[0] = garder[pts.length - 1] = 1;
  const pile: Array<[number, number]> = [[0, pts.length - 1]];
  const tol2 = tol * tol;
  while (pile.length) {
    const [i, j] = pile.pop()!;
    let max = 0, idx = -1;
    for (let k = i + 1; k < j; k++) {
      const d = distSeg2(pts[k], pts[i], pts[j]);
      if (d > max) { max = d; idx = k; }
    }
    if (idx !== -1 && max > tol2) {
      garder[idx] = 1;
      pile.push([i, idx], [idx, j]);
    }
  }
  return pts.filter((_, k) => garder[k]);
}

function anneau(ring: Pos[]): Pos[] {
  const out: Pos[] = [];
  for (const p of simplifier(ring, TOLERANCE)) {
    const q = [Math.round(p[0] * PRECISION) / PRECISION, Math.round(p[1] * PRECISION) / PRECISION];
    const prev = out[out.length - 1];
    if (!prev || prev[0] !== q[0] || prev[1] !== q[1]) out.push(q);
  }
  return out.length >= 4 ? out : ring; // un anneau doit garder au moins 4 points
}

function alleger(geometry: GeoJSON.Geometry | null): GeoJSON.Geometry | null {
  if (!geometry) return geometry;
  if (geometry.type === "Polygon") return { ...geometry, coordinates: geometry.coordinates.map(anneau) };
  if (geometry.type === "MultiPolygon") return { ...geometry, coordinates: geometry.coordinates.map((p) => p.map(anneau)) };
  return geometry;
}

export async function GET(_req: Request, { params }: { params: Promise<{ dept: string }> }) {
  const { dept } = await params;
  try {
    const data = await serverApi.getCommunesByDept(dept);
    const leger = {
      ...data,
      features: data.features.map((f) => ({ ...f, geometry: alleger(f.geometry) })),
    };
    return NextResponse.json(leger, {
      headers: { "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800" },
    });
  } catch (e) {
    const status = e instanceof ApiError ? e.status : 502;
    return NextResponse.json({ error: "Service temporairement indisponible" }, { status });
  }
}
