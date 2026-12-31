import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET() {
  try {
    const records = await getDb().maintenanceRecord.findMany({
      include: {
        vehicle: {
          select: {
            id: true,
            model: true,
            year: true,
            licensePlate: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(
      records.map((record) => ({
        id: record.id,
        maintenanceDate: record.maintenanceDate?.toISOString().slice(0, 10) ?? null,
        services: record.services,
        totalAmount: record.totalAmount?.toFixed(2) ?? null,
        currency: record.currency,
        createdAt: record.createdAt.toISOString(),
        vehicle: record.vehicle,
      })),
    );
  } catch (error) {
    console.error("Falha ao carregar histórico de manutenção.", error);
    return NextResponse.json(
      { error: "Não foi possível carregar o histórico. Verifique o banco de dados." },
      { status: 503 },
    );
  }
}
