import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import {
  isExtractionResponse,
  isExtractionResult,
} from "@/lib/maintenance-contract";

export const maxDuration = 150;

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;
const MAX_TEXT_LENGTH = 1024 * 1024;
const REQUEST_TIMEOUT_MS = 130_000;

function getExtractorBaseUrl() {
  const value = process.env.EXTRACTOR_API_BASE_URL;
  if (!value) {
    throw new Error("O serviço de extração não está configurado.");
  }
  return value.replace(/\/+$/, "");
}

async function readJson(response: Response): Promise<{ payload: unknown } | null> {
  try {
    return { payload: (await response.json()) as unknown };
  } catch {
    return null;
  }
}

function upstreamError(error: unknown) {
  const timedOut =
    error instanceof Error &&
    (error.name === "TimeoutError" || error.name === "AbortError");
  return NextResponse.json(
    {
      error: timedOut
        ? "O serviço de extração excedeu o tempo limite."
        : "Não foi possível conectar ao serviço de extração.",
    },
    { status: timedOut ? 504 : 503 },
  );
}

export async function GET() {
  try {
    const drafts = await getDb().maintenanceDraft.findMany({
      where: { status: "PENDING_REVIEW" },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        runId: true,
        traceId: true,
        inputArtifactId: true,
        createdAt: true,
        result: true,
      },
    });

    const response = [];
    for (const draft of drafts) {
      if (!isExtractionResult(draft.result)) {
        console.error("Rascunho com resultado de extração inválido.", draft.id);
        return NextResponse.json(
          { error: "Um rascunho salvo contém dados inválidos." },
          { status: 500 },
        );
      }
      response.push({ ...draft, createdAt: draft.createdAt.toISOString() });
    }

    return NextResponse.json(response);
  } catch (error) {
    console.error("Falha ao carregar rascunhos de manutenção.", error);
    return NextResponse.json(
      { error: "Não foi possível carregar as revisões. Verifique o banco de dados." },
      { status: 503 },
    );
  }
}

export async function POST(request: Request) {
  let baseUrl: string;
  try {
    baseUrl = getExtractorBaseUrl();
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Serviço não configurado." },
      { status: 503 },
    );
  }

  let database: ReturnType<typeof getDb>;
  try {
    database = getDb();
    await database.$connect();
  } catch {
    return NextResponse.json(
      { error: "O banco de dados não está configurado ou está indisponível." },
      { status: 503 },
    );
  }

  let extractionInput: { text?: string; artifact_id?: string; language?: string };
  let inputKind: "TEXT" | "AUDIO" | "IMAGE" | "DOCUMENT" | "ARTIFACT";
  let submittedText: string | null = null;
  let inputArtifactId: string | null = null;

  if (request.headers.get("content-type")?.includes("multipart/form-data")) {
    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Envie um arquivo no campo 'file'." },
        { status: 422 },
      );
    }
    if (file.size === 0 || file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: "O arquivo deve ter conteúdo e não pode exceder 25 MB." },
        { status: 422 },
      );
    }

    const artifactForm = new FormData();
    artifactForm.set("file", file, file.name);
    let artifactResponse: Response;
    try {
      artifactResponse = await fetch(`${baseUrl}/v1/artifacts`, {
        method: "POST",
        body: artifactForm,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (error) {
      return upstreamError(error);
    }

    const artifactResult = await readJson(artifactResponse);
    if (!artifactResult) {
      return NextResponse.json(
        { error: "O serviço de extração retornou uma resposta inválida ao receber o arquivo." },
        { status: 502 },
      );
    }
    const artifactPayload = artifactResult.payload;
    if (!artifactResponse.ok) {
      return NextResponse.json(
        { error: "O serviço de extração recusou o arquivo.", details: artifactPayload },
        { status: artifactResponse.status },
      );
    }
    if (
      typeof artifactPayload !== "object" ||
      artifactPayload === null ||
      typeof (artifactPayload as Record<string, unknown>).id !== "string"
    ) {
      return NextResponse.json(
        { error: "O serviço de extração não retornou o ID do arquivo." },
        { status: 502 },
      );
    }

    inputArtifactId = (artifactPayload as { id: string }).id;
    const mimeType = file.type.toLowerCase();
    inputKind = mimeType.startsWith("audio/")
      ? "AUDIO"
      : mimeType.startsWith("image/")
        ? "IMAGE"
        : "DOCUMENT";
    extractionInput = {
      artifact_id: inputArtifactId,
      ...(typeof formData.get("language") === "string"
        ? { language: String(formData.get("language")) }
        : {}),
    };
  } else {
    let payload: unknown;
    try {
      payload = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Envie um corpo JSON válido ou um arquivo multipart." },
        { status: 400 },
      );
    }
    if (typeof payload !== "object" || payload === null) {
      return NextResponse.json({ error: "Corpo da requisição inválido." }, { status: 422 });
    }

    const body = payload as Record<string, unknown>;
    const hasText = typeof body.text === "string" && body.text.trim().length > 0;
    const hasArtifactId =
      typeof body.artifact_id === "string" && body.artifact_id.trim().length > 0;
    if (hasText === hasArtifactId) {
      return NextResponse.json(
        { error: "Informe exatamente um entre 'text' e 'artifact_id'." },
        { status: 422 },
      );
    }
    if (hasText && Buffer.byteLength(body.text as string, "utf8") > MAX_TEXT_LENGTH) {
      return NextResponse.json(
        { error: "O texto deve ter no máximo 1 MiB." },
        { status: 422 },
      );
    }
    if (body.language !== undefined && typeof body.language !== "string") {
      return NextResponse.json({ error: "'language' deve ser texto." }, { status: 422 });
    }

    if (hasText) {
      inputKind = "TEXT";
      submittedText = body.text as string;
      extractionInput = { text: submittedText };
    } else {
      inputKind = "ARTIFACT";
      inputArtifactId = body.artifact_id as string;
      extractionInput = { artifact_id: inputArtifactId };
    }
    if (typeof body.language === "string") {
      extractionInput.language = body.language;
    }
  }

  let extractionResponse: Response;
  try {
    extractionResponse = await fetch(`${baseUrl}/v1/maintenance/extractions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(extractionInput),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error) {
    return upstreamError(error);
  }

  const extractionResult = await readJson(extractionResponse);
  if (!extractionResult) {
    return NextResponse.json(
      { error: "O serviço de extração retornou uma resposta inválida." },
      { status: 502 },
    );
  }
  const extractionPayload = extractionResult.payload;
  if (!extractionResponse.ok) {
    return NextResponse.json(
      { error: "A extração não foi concluída.", details: extractionPayload },
      { status: extractionResponse.status },
    );
  }
  if (!isExtractionResponse(extractionPayload)) {
    return NextResponse.json(
      { error: "A resposta do serviço não corresponde ao contrato de extração 1.0." },
      { status: 502 },
    );
  }

  let draft: { id: string };
  try {
    draft = await database.maintenanceDraft.create({
      data: {
        runId: extractionPayload.run_id,
        traceId: extractionPayload.trace_id,
        contractVersion: extractionPayload.contract_version,
        inputKind,
        inputText: submittedText,
        inputArtifactId: extractionPayload.input_artifact_id ?? inputArtifactId,
        result: JSON.parse(
          JSON.stringify(extractionPayload.result),
        ) as Prisma.InputJsonValue,
      },
      select: { id: true },
    });
  } catch {
    return NextResponse.json(
      {
        error:
          "A extração foi concluída, mas não foi possível salvar a revisão no histórico. Verifique o banco antes de reenviar.",
        run_id: extractionPayload.run_id,
        trace_id: extractionPayload.trace_id,
      },
      { status: 503 },
    );
  }

  return NextResponse.json(
    { ...extractionPayload, draft_id: draft.id },
    { status: 201 },
  );
}
