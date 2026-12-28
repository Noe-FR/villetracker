import { NextResponse } from "next/server";
import { serverApi } from "@/src/api/server";
import { ANNEES_PAR_DEFAUT } from "@/src/constants";

export async function GET() {
  try {
    const data = await serverApi.getAvailableYears();
    return NextResponse.json(data);
  } catch {
    return NextResponse.json(ANNEES_PAR_DEFAUT);
  }
}
