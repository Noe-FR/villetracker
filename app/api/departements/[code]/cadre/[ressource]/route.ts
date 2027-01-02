import { NextResponse } from "next/server";
import { serverApi, ApiError } from "@/src/api/server";

const RESSOURCES = ["demenagements", "delinquance", "risques"];

// Blocs de la fiche département chargés à l'ouverture de leur onglet
export async function GET(_req: Request, { params }: { params: Promise<{ code: string; ressource: string }> }) {
  const { code, ressource } = await params;
  if (!RESSOURCES.includes(ressource)) return NextResponse.json({ detail: "Introuvable" }, { status: 404 });
  try {
    return NextResponse.json(await serverApi.getCadreDepartement(code, ressource), {
      headers: { "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400" },
    });
  } catch (e) {
    const status = e instanceof ApiError ? e.status : 502;
    return NextResponse.json({ detail: "Données indisponibles" }, { status });
  }
}
