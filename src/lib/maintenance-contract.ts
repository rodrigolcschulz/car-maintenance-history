export interface ExtractedService {
  description: string;
  evidence: string;
  action?: string | null;
  system?: string | null;
  parts_or_materials?: string[];
  amount?: string | null;
  confidence?: number | null;
}

export interface ExtractionResult {
  maintenance_date?: string | null;
  vehicle?: {
    model?: string | null;
    year?: number | null;
    license_plate?: string | null;
  } | null;
  services: ExtractedService[];
  total_amount?: string | null;
  currency?: string | null;
  needs_review: boolean;
  review_reasons: string[];
}

export interface ExtractionResponse {
  contract_version: "1.0";
  run_id: string;
  trace_id: string;
  status: "completed";
  input_artifact_id: string | null;
  output_artifact_id: string | null;
  result: ExtractionResult;
  draft_id: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isExtractedService(value: unknown): value is ExtractedService {
  if (
    !isRecord(value) ||
    typeof value.description !== "string" ||
    typeof value.evidence !== "string"
  ) {
    return false;
  }
  if (
    (value.action !== undefined &&
      value.action !== null &&
      typeof value.action !== "string") ||
    (value.system !== undefined &&
      value.system !== null &&
      typeof value.system !== "string") ||
    (value.amount !== undefined &&
      value.amount !== null &&
      typeof value.amount !== "string") ||
    (value.confidence !== undefined &&
      value.confidence !== null &&
      (typeof value.confidence !== "number" ||
        !Number.isFinite(value.confidence) ||
        value.confidence < 0 ||
        value.confidence > 1)) ||
    (value.parts_or_materials !== undefined &&
      (!Array.isArray(value.parts_or_materials) ||
        !value.parts_or_materials.every(
          (material) => typeof material === "string",
        )))
  ) {
    return false;
  }
  return true;
}

function isIsoDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function isExtractionResult(value: unknown): value is ExtractionResult {
  if (!isRecord(value)) return false;
  const vehicle = value.vehicle;
  if (
    vehicle !== undefined &&
    vehicle !== null &&
    (!isRecord(vehicle) ||
      (vehicle.model !== undefined &&
        vehicle.model !== null &&
        typeof vehicle.model !== "string") ||
      (vehicle.year !== undefined &&
        vehicle.year !== null &&
        (typeof vehicle.year !== "number" || !Number.isInteger(vehicle.year))) ||
      (vehicle.license_plate !== undefined &&
        vehicle.license_plate !== null &&
        typeof vehicle.license_plate !== "string"))
  ) {
    return false;
  }
  if (
    (value.maintenance_date !== undefined &&
      value.maintenance_date !== null &&
      !isIsoDate(value.maintenance_date)) ||
    (value.total_amount !== undefined &&
      value.total_amount !== null &&
      typeof value.total_amount !== "string") ||
    (value.currency !== undefined &&
      value.currency !== null &&
      (typeof value.currency !== "string" ||
        !/^[A-Z]{3}$/.test(value.currency)))
  ) {
    return false;
  }
  return (
    Array.isArray(value.services) &&
    value.services.every(isExtractedService) &&
    typeof value.needs_review === "boolean" &&
    Array.isArray(value.review_reasons) &&
    value.review_reasons.every((reason) => typeof reason === "string")
  );
}

export function isExtractionResponse(value: unknown): value is Omit<
  ExtractionResponse,
  "draft_id"
> {
  if (!isRecord(value)) return false;
  const response = value;
  if (
    response.contract_version !== "1.0" ||
    typeof response.run_id !== "string" ||
    typeof response.trace_id !== "string" ||
    response.status !== "completed" ||
    !isExtractionResult(response.result)
  ) {
    return false;
  }

  return true;
}

export function isPersistedExtractionResponse(
  value: unknown,
): value is ExtractionResponse {
  return (
    isExtractionResponse(value) &&
    "draft_id" in value &&
    typeof value.draft_id === "string"
  );
}
