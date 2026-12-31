import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { isExtractionResult } from "@/lib/maintenance-contract";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ draftId: string }> },
) {
  const { draftId } = await params;
  try {
    const draft = await getDb().maintenanceDraft.findUnique({
      where: { id: draftId },
      select: {
        id: true,
        runId: true,
        traceId: true,
        inputArtifactId: true,
        createdAt: true,
        result: true,
        status: true,
      },
    });

    if (!draft) {
      return NextResponse.json({ error: "Rascunho não encontrado." }, { status: 404 });
    }
    if (!isExtractionResult(draft.result)) {
      console.error("Rascunho com resultado de extração inválido.", draft.id);
      return NextResponse.json(
        { error: "O resultado salvo para este rascunho é inválido." },
        { status: 500 },
      );
    }

    return NextResponse.json({
      ...draft,
      createdAt: draft.createdAt.toISOString(),
    });
  } catch (error) {
    console.error("Falha ao carregar rascunho de manutenção.", error);
    return NextResponse.json(
      { error: "Não foi possível carregar o rascunho. Verifique o banco de dados." },
      { status: 503 },
    );
  }
}
