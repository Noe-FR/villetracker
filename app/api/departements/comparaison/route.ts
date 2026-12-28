import { NextResponse } from "next/server";
import { serverApi } from "@/src/api/server";

// Onglet « Comparaison » des pages département : chargé à l'ouverture de l'onglet.
export async function GET() {
  try {
    return NextResponse.json(await serverApi.getDepartementsComparaison());
  } catch {
    return NextResponse.json({ detail: "Comparaison indisponible" }, { status: 502 });
  }
}
