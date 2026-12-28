import { NextResponse } from "next/server";
import { serverApi, ApiError } from "@/src/api/server";

// Repères département + France affichés dans les onglets de la fiche commune
export async function GET(_req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  try {
    return NextResponse.json(await serverApi.getReperesDepartement(code), {
      headers: { "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400" },
    });
  } catch (e) {
    const status = e instanceof ApiError ? e.status : 502;
    return NextResponse.json({ detail: "Repères indisponibles" }, { status });
  }
}
