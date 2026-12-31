import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { isExtractionResult } from "@/lib/maintenance-contract";

interface SelectedService {
  index: number;
  description: string;
  amount: string | null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isAmount(value: unknown): value is string | null {
  return (
    value === null ||
    (typeof value === "string" && /^\d{1,10}(?:\.\d{1,2})?$/.test(value))
  );
}

function parseDate(value: string | null): Date | null | undefined {
  if (value === null) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value
    ? undefined
    : date;
}

function parseSelectedServices(value: unknown): SelectedService[] | null {
  if (!Array.isArray(value) || value.length === 0) return null;
  const selected: SelectedService[] = [];
  const indexes = new Set<number>();
  for (const entry of value) {
    if (
      !isRecord(entry) ||
      typeof entry.index !== "number" ||
      !Number.isSafeInteger(entry.index) ||
      entry.index < 0 ||
      typeof entry.description !== "string" ||
      !entry.description.trim() ||
      entry.description.trim().length > 500 ||
      !isAmount(entry.amount)
    ) {
      return null;
    }
    const index = entry.index;
    if (indexes.has(index)) return null;
    indexes.add(index);
    selected.push({
      index,
      description: entry.description.trim(),
      amount: entry.amount,
    });
  }
  return selected;
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ draftId: string }> },
) {
  const { draftId } = await params;
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Envie um corpo JSON válido." }, { status: 400 });
  }
  if (!isRecord(payload)) {
    return NextResponse.json({ error: "Corpo da requisição inválido." }, { status: 422 });
  }

  const vehicleId =
    typeof payload.vehicleId === "string" ? payload.vehicleId.trim() : "";
  const selectedServices = parseSelectedServices(payload.selectedServices);
  const maintenanceDateValue =
    payload.maintenanceDate === "" || payload.maintenanceDate === null
      ? null
      : payload.maintenanceDate;
  const totalAmountValue =
    payload.totalAmount === "" || payload.totalAmount === null
      ? null
      : payload.totalAmount;
  const currencyValue =
    payload.currency === "" || payload.currency === null
      ? null
      : payload.currency;

  if (!vehicleId) {
    return NextResponse.json({ error: "Escolha o veículo desta manutenção." }, { status: 422 });
  }
  if (!selectedServices) {
    return NextResponse.json(
      { error: "Selecione ao menos um serviço executado e informe valores válidos." },
      { status: 422 },
    );
  }
  if (
    maintenanceDateValue !== null &&
    typeof maintenanceDateValue !== "string"
  ) {
    return NextResponse.json({ error: "A data informada é inválida." }, { status: 422 });
  }
  const maintenanceDate = parseDate(maintenanceDateValue);
  if (maintenanceDate === undefined) {
    return NextResponse.json(
      { error: "A data deve ser uma data válida no formato AAAA-MM-DD." },
      { status: 422 },
    );
  }
  if (!isAmount(totalAmountValue)) {
    return NextResponse.json(
      { error: "O total deve ser um valor decimal com até duas casas." },
      { status: 422 },
    );
  }
  if (
    currencyValue !== null &&
    (typeof currencyValue !== "string" ||
      !/^[A-Z]{3}$/.test(currencyValue))
  ) {
    return NextResponse.json(
      { error: "A moeda deve ser um código de três letras maiúsculas." },
      { status: 422 },
    );
  }

  try {
    const database = getDb();
    const outcome = await database.$transaction(async (transaction) => {
      const draft = await transaction.maintenanceDraft.findUnique({
        where: { id: draftId },
      });
      if (!draft) return { kind: "not_found" as const };
      if (draft.status !== "PENDING_REVIEW") {
        return { kind: "already_decided" as const };
      }

      const vehicle = await transaction.vehicle.findUnique({
        where: { id: vehicleId },
        select: { id: true },
      });
      if (!vehicle) return { kind: "vehicle_not_found" as const };

      const result = draft.result;
      if (!isExtractionResult(result)) {
        return { kind: "invalid_result" as const };
      }

      const services = selectedServices.map(({ index, description, amount }) => {
        const source = result.services[index];
        if (!source) return null;
        return { ...source, description, amount };
      });
      if (services.some((service) => service === null)) {
        return { kind: "invalid_selection" as const };
      }

      const updated = await transaction.maintenanceDraft.updateMany({
        where: { id: draft.id, status: "PENDING_REVIEW" },
        data: { status: "CONFIRMED", vehicleId },
      });
      if (updated.count !== 1) return { kind: "already_decided" as const };

      const record = await transaction.maintenanceRecord.create({
        data: {
          vehicleId,
          maintenanceDate,
          services: JSON.parse(JSON.stringify(services)) as Prisma.InputJsonValue,
          totalAmount:
            totalAmountValue === null ? null : new Prisma.Decimal(totalAmountValue),
          currency: currencyValue,
          sourceRunId: draft.runId,
          sourceArtifactId: draft.inputArtifactId,
        },
        select: { id: true },
      });
      return { kind: "confirmed" as const, recordId: record.id };
    });

    if (outcome.kind === "not_found") {
      return NextResponse.json({ error: "Rascunho não encontrado." }, { status: 404 });
    }
    if (outcome.kind === "vehicle_not_found") {
      return NextResponse.json({ error: "O veículo selecionado não existe." }, { status: 404 });
    }
    if (outcome.kind === "already_decided") {
      return NextResponse.json(
        { error: "Este rascunho já foi confirmado ou descartado." },
        { status: 409 },
      );
    }
    if (outcome.kind === "invalid_result" || outcome.kind === "invalid_selection") {
      return NextResponse.json(
        { error: "O rascunho ou a seleção de serviços é inválida." },
        { status: 422 },
      );
    }

    return NextResponse.json({ record_id: outcome.recordId }, { status: 201 });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "Este rascunho já foi registrado no histórico." },
        { status: 409 },
      );
    }
    console.error("Falha ao confirmar manutenção.", error);
    return NextResponse.json(
      { error: "Não foi possível confirmar a manutenção. Verifique o banco de dados." },
      { status: 503 },
    );
  }
}
