import { NextResponse } from "next/server";
import { baseDeDatos } from "@/db/servidor";
import { estaBien, revisarSalud, type Salud } from "@/monitoreo/salud";

// Para el vigilante externo (docs/guias/monitoreo.md): 200 si todo va bien y 503 si algo falla.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Es pública: por más que la llamen, la base se consulta como mucho una vez cada 10 segundos.
const VIGENCIA_MS = 10_000;
let ultima: { salud: Promise<Salud>; hasta: number } | undefined;

export async function GET() {
  if (!ultima || Date.now() >= ultima.hasta) {
    ultima = { salud: revisarSalud(baseDeDatos(), new Date()), hasta: Date.now() + VIGENCIA_MS };
  }
  const salud = await ultima.salud;
  return NextResponse.json(salud, {
    status: estaBien(salud) ? 200 : 503,
    headers: { "Cache-Control": "no-store" },
  });
}
