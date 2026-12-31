import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET() {
  try {
    const vehicles = await getDb().vehicle.findMany({
      orderBy: [{ model: "asc" }, { year: "desc" }],
      select: {
        id: true,
        model: true,
        year: true,
        licensePlate: true,
      },
    });
    return NextResponse.json(vehicles);
  } catch (error) {
    console.error("Falha ao carregar veículos.", error);
    return NextResponse.json(
      { error: "Não foi possível carregar os veículos. Verifique o banco de dados." },
      { status: 503 },
    );
  }
}

export async function POST(request: Request) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Envie um corpo JSON válido." }, { status: 400 });
  }
  if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
    return NextResponse.json({ error: "Corpo da requisição inválido." }, { status: 422 });
  }

  const body = payload as Record<string, unknown>;
  const model = typeof body.model === "string" ? body.model.trim() : "";
  const year = body.year === "" || body.year === null ? null : body.year;
  const rawPlate =
    typeof body.licensePlate === "string" ? body.licensePlate.trim() : "";
  const licensePlate = rawPlate
    ? rawPlate.toUpperCase().replace(/[^A-Z0-9]/g, "")
    : null;

  if (!model || model.length > 100) {
    return NextResponse.json(
      { error: "Informe o modelo do veículo (até 100 caracteres)." },
      { status: 422 },
    );
  }
  if (
    year !== null &&
    (typeof year !== "number" ||
      !Number.isInteger(year) ||
      year < 1886 ||
      year > new Date().getFullYear() + 1)
  ) {
    return NextResponse.json(
      { error: "O ano deve ser um número válido de fabricação." },
      { status: 422 },
    );
  }
  if (licensePlate !== null && !/^[A-Z0-9]{7}$/.test(licensePlate)) {
    return NextResponse.json(
      { error: "A placa deve conter 7 letras ou números." },
      { status: 422 },
    );
  }

  try {
    const vehicle = await getDb().vehicle.create({
      data: { model, year, licensePlate },
      select: {
        id: true,
        model: true,
        year: true,
        licensePlate: true,
      },
    });
    return NextResponse.json(vehicle, { status: 201 });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "Já existe um veículo cadastrado com essa placa." },
        { status: 409 },
      );
    }
    console.error("Falha ao cadastrar veículo.", error);
    return NextResponse.json(
      { error: "Não foi possível cadastrar o veículo. Verifique o banco de dados." },
      { status: 503 },
    );
  }
}
