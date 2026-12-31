import {
  isExtractionResult,
  type ExtractedService,
  type ExtractionResult,
} from "@/lib/maintenance-contract";

export interface VehicleSummary {
  id: string;
  model: string;
  year: number | null;
  licensePlate: string | null;
}

export interface ExtractionDraftSummary {
  id: string;
  runId: string;
  traceId: string;
  inputArtifactId: string | null;
  createdAt: string;
  result: ExtractionResult;
}

export interface MaintenanceRecordSummary {
  id: string;
  maintenanceDate: string | null;
  services: ExtractedService[];
  totalAmount: string | null;
  currency: string | null;
  createdAt: string;
  vehicle: VehicleSummary;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isVehicleSummary(value: unknown): value is VehicleSummary {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.model === "string" &&
    (typeof value.year === "number" || value.year === null) &&
    (typeof value.licensePlate === "string" || value.licensePlate === null)
  );
}

export function isExtractionDraftSummary(
  value: unknown,
): value is ExtractionDraftSummary {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.runId === "string" &&
    typeof value.traceId === "string" &&
    (typeof value.inputArtifactId === "string" ||
      value.inputArtifactId === null) &&
    typeof value.createdAt === "string" &&
    isExtractionResult(value.result)
  );
}

export function isMaintenanceRecordSummary(
  value: unknown,
): value is MaintenanceRecordSummary {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    (typeof value.maintenanceDate === "string" ||
      value.maintenanceDate === null) &&
    Array.isArray(value.services) &&
    value.services.every(
      (service) =>
        isRecord(service) &&
        typeof service.description === "string" &&
        typeof service.evidence === "string",
    ) &&
    (typeof value.totalAmount === "string" || value.totalAmount === null) &&
    (typeof value.currency === "string" || value.currency === null) &&
    typeof value.createdAt === "string" &&
    isVehicleSummary(value.vehicle)
  );
}

export function isVehicleSummaryList(
  value: unknown,
): value is VehicleSummary[] {
  return Array.isArray(value) && value.every(isVehicleSummary);
}

export function isExtractionDraftSummaryList(
  value: unknown,
): value is ExtractionDraftSummary[] {
  return Array.isArray(value) && value.every(isExtractionDraftSummary);
}

export function isMaintenanceRecordSummaryList(
  value: unknown,
): value is MaintenanceRecordSummary[] {
  return Array.isArray(value) && value.every(isMaintenanceRecordSummary);
}
