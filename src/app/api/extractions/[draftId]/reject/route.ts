import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ draftId: string }> },
) {
  const { draftId } = await params;
  try {
    const result = await getDb().maintenanceDraft.updateMany({
      where: { id: draftId, status: "PENDING_REVIEW" },
      data: { status: "REJECTED" },
    });
    if (result.count === 1) {
      return NextResponse.json({ status: "REJECTED" });
    }

    const existing = await getDb().maintenanceDraft.findUnique({
      where: { id: draftId },
      select: { id: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Rascunho não encontrado." }, { status: 404 });
    }
    return NextResponse.json(
      { error: "Este rascunho já foi confirmado ou descartado." },
      { status: 409 },
    );
  } catch (error) {
    console.error("Falha ao descartar rascunho de manutenção.", error);
    return NextResponse.json(
      { error: "Não foi possível descartar o rascunho. Verifique o banco de dados." },
      { status: 503 },
    );
  }
}
