"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import VehicleRegistrationForm from "@/components/vehicle-registration-form";
import {
  isExtractionDraftSummary,
  isVehicleSummaryList,
  type ExtractionDraftSummary,
  type VehicleSummary,
} from "@/lib/garage-contract";
import { formatCurrency, formatDate } from "@/lib/format";

type DraftStatus = "PENDING_REVIEW" | "CONFIRMED" | "REJECTED";
type ReviewDraft = ExtractionDraftSummary & { status: DraftStatus };
type ReviewState =
  | { kind: "loading" }
  | { kind: "ready"; draft: ReviewDraft; vehicles: VehicleSummary[] }
  | { kind: "error"; message: string }
  | { kind: "confirmed"; recordId: string }
  | { kind: "rejected" };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isReviewDraft(value: unknown): value is ReviewDraft {
  return (
    isRecord(value) &&
    isExtractionDraftSummary(value) &&
    (value.status === "PENDING_REVIEW" ||
      value.status === "CONFIRMED" ||
      value.status === "REJECTED")
  );
}

async function readResponse(response: Response): Promise<unknown> {
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error("O servidor retornou uma resposta inválida.");
  }
  if (!response.ok) {
    throw new Error(
      typeof payload === "object" &&
        payload !== null &&
        typeof (payload as Record<string, unknown>).error === "string"
        ? (payload as { error: string }).error
        : "Não foi possível concluir a operação.",
    );
  }
  return payload;
}

export default function ExtractionReview({ draftId }: { draftId: string }) {
  const [state, setState] = useState<ReviewState>({ kind: "loading" });
  const [selected, setSelected] = useState<boolean[]>([]);
  const [descriptions, setDescriptions] = useState<string[]>([]);
  const [amounts, setAmounts] = useState<string[]>([]);
  const [vehicleId, setVehicleId] = useState("");
  const [maintenanceDate, setMaintenanceDate] = useState("");
  const [totalAmount, setTotalAmount] = useState("");
  const [currency, setCurrency] = useState("");
  const [saving, setSaving] = useState(false);
  const [actionError, setActionError] = useState("");

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [draftResponse, vehiclesResponse] = await Promise.all([
          fetch(`/api/extractions/${encodeURIComponent(draftId)}`),
          fetch("/api/vehicles"),
        ]);
        const [draftPayload, vehiclePayload] = await Promise.all([
          readResponse(draftResponse),
          readResponse(vehiclesResponse),
        ]);
        if (!isReviewDraft(draftPayload) || !isVehicleSummaryList(vehiclePayload)) {
          throw new Error("Os dados recebidos não correspondem ao formato esperado.");
        }
        if (!active) return;
        setState({
          kind: "ready",
          draft: draftPayload,
          vehicles: vehiclePayload,
        });
        setSelected(draftPayload.result.services.map(() => false));
        setDescriptions(
          draftPayload.result.services.map((service) => service.description),
        );
        setAmounts(draftPayload.result.services.map(() => ""));
        setMaintenanceDate(draftPayload.result.maintenance_date ?? "");
        setCurrency(draftPayload.result.currency ?? "");
      } catch (error) {
        if (!active) return;
        setState({
          kind: "error",
          message:
            error instanceof Error ? error.message : "Não foi possível carregar o rascunho.",
        });
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [draftId]);

  async function handleConfirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (state.kind !== "ready") return;
    setActionError("");
    setSaving(true);
    try {
      const selectedServices = selected.flatMap((isSelected, index) =>
        isSelected
          ? [
              {
                index,
                description: descriptions[index],
                amount: amounts[index].trim() || null,
              },
            ]
          : [],
      );
      const response = await fetch(
        `/api/extractions/${encodeURIComponent(draftId)}/confirm`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            vehicleId,
            maintenanceDate: maintenanceDate || null,
            selectedServices,
            totalAmount: totalAmount.trim() || null,
            currency: currency.trim().toUpperCase() || null,
          }),
        },
      );
      const payload = await readResponse(response);
      if (
        typeof payload !== "object" ||
        payload === null ||
        typeof (payload as Record<string, unknown>).record_id !== "string"
      ) {
        throw new Error("A confirmação não retornou o identificador do histórico.");
      }
      setState({
        kind: "confirmed",
        recordId: (payload as { record_id: string }).record_id,
      });
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : "Não foi possível confirmar a manutenção.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleReject() {
    setActionError("");
    setSaving(true);
    try {
      await readResponse(
        await fetch(`/api/extractions/${encodeURIComponent(draftId)}/reject`, {
          method: "POST",
        }),
      );
      setState({ kind: "rejected" });
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : "Não foi possível descartar o rascunho.",
      );
    } finally {
      setSaving(false);
    }
  }

  function addVehicle(vehicle: VehicleSummary) {
    setVehicleId(vehicle.id);
    setState((current) =>
      current.kind === "ready"
        ? { ...current, vehicles: [vehicle, ...current.vehicles] }
        : current,
    );
  }

  return (
    <div className="page-content">
      <section className="welcome-row">
        <div>
          <div className="eyebrow">REVISÃO DA EXTRAÇÃO</div>
          <h1>Conferir manutenção</h1>
          <p className="welcome-copy">
            Só os serviços marcados como executados serão salvos no histórico.
          </p>
        </div>
        <Link className="secondary-button page-back-link" href="/">
          Voltar
        </Link>
      </section>

      {state.kind === "loading" && (
        <p className="loading-message" role="status">
          Carregando extração...
        </p>
      )}
      {state.kind === "error" && (
        <p className="form-error" role="alert">
          {state.message}
        </p>
      )}
      {state.kind === "confirmed" && (
        <section className="panel decision-state" aria-live="polite">
          <div className="result-status">
            <span className="result-status-dot" />
            MANUTENÇÃO REGISTRADA
          </div>
          <h2>Histórico salvo</h2>
          <p className="panel-copy">
            O registro inclui somente os serviços que você confirmou.
          </p>
          <Link className="primary-button history-empty-link" href="/history">
            Ver histórico
          </Link>
          <p className="result-id">Registro {state.recordId.slice(0, 8)}</p>
        </section>
      )}
      {state.kind === "rejected" && (
        <section className="panel decision-state" aria-live="polite">
          <h2>Extração descartada</h2>
          <p className="panel-copy">
            Nenhum serviço deste rascunho foi adicionado ao histórico.
          </p>
          <Link className="primary-button history-empty-link" href="/">
            Voltar à garagem
          </Link>
        </section>
      )}
      {state.kind === "ready" && state.draft.status !== "PENDING_REVIEW" && (
        <section className="panel decision-state">
          <h2>Este rascunho já foi decidido</h2>
          <p className="panel-copy">
            O status atual é{" "}
            {state.draft.status === "CONFIRMED" ? "confirmado" : "descartado"}.
          </p>
          <Link className="primary-button history-empty-link" href="/">
            Voltar à garagem
          </Link>
        </section>
      )}
      {state.kind === "ready" && state.draft.status === "PENDING_REVIEW" && (
        <>
          <div className="review-warning-box" role="note">
            <strong>Confirme somente o que foi realmente executado.</strong>
            <span>
              Um orçamento ou uma recomendação não é prova de execução. Os itens
              começam desmarcados e não serão registrados sem sua confirmação.
            </span>
            {state.draft.result.total_amount && (
              <span>
                Total extraído (referência):{" "}
                {formatCurrency(
                  state.draft.result.total_amount,
                  state.draft.result.currency ?? null,
                )}
                . Esse valor não será copiado automaticamente para o histórico.
              </span>
            )}
          </div>

          <div className="review-metadata panel">
            <div>
              <span>Veículo identificado na fonte</span>
              <strong>
                {state.draft.result.vehicle?.model ?? "Não identificado"}
                {state.draft.result.vehicle?.year
                  ? ` · ${state.draft.result.vehicle.year}`
                  : ""}
              </strong>
              {state.draft.result.vehicle?.license_plate && (
                <small>Placa: {state.draft.result.vehicle.license_plate}</small>
              )}
            </div>
            <div>
              <span>Data extraída</span>
              <strong>{formatDate(state.draft.result.maintenance_date ?? null)}</strong>
            </div>
            <div>
              <span>Rastreabilidade</span>
              <small>Run {state.draft.runId}</small>
              {state.draft.inputArtifactId && (
                <small>Artifact {state.draft.inputArtifactId}</small>
              )}
            </div>
          </div>

          {state.draft.result.needs_review && (
            <div className="review-reasons" role="status">
              <strong>A extração sinalizou pontos para revisar</strong>
              <ul>
                {state.draft.result.review_reasons.map((reason, index) => (
                  <li key={`${index}-${reason}`}>{reason}</li>
                ))}
              </ul>
            </div>
          )}

          <section className="panel review-section">
            <div className="panel-heading">
              <div>
                <div className="eyebrow">VÍNCULO</div>
                <h2>Qual carro recebeu a manutenção?</h2>
              </div>
            </div>
            <label className="field-label" htmlFor="review-vehicle">
              Veículo cadastrado
            </label>
            <select
              id="review-vehicle"
              onChange={(event) => setVehicleId(event.target.value)}
              required
              value={vehicleId}
            >
              <option value="">Escolha um veículo</option>
              {state.vehicles.map((vehicle) => (
                <option key={vehicle.id} value={vehicle.id}>
                  {vehicle.model}
                  {vehicle.year ? ` · ${vehicle.year}` : ""}
                  {vehicle.licensePlate ? ` · ${vehicle.licensePlate}` : ""}
                </option>
              ))}
            </select>
            {state.vehicles.length === 0 && (
              <p className="field-hint">
                Cadastre o carro aqui antes de confirmar a manutenção.
              </p>
            )}
            <details className="inline-vehicle-create">
              <summary>Cadastrar um veículo agora</summary>
              <VehicleRegistrationForm onCreated={addVehicle} />
            </details>
          </section>

          <form className="review-form" onSubmit={handleConfirm}>
            <section className="panel review-section">
              <div className="panel-heading">
                <div>
                  <div className="eyebrow">SERVIÇOS</div>
                  <h2>O que foi executado?</h2>
                </div>
                <span className="queue-count">
                  {selected.filter(Boolean).length}/{selected.length}
                </span>
              </div>
              <p className="panel-copy">
                Marque somente os itens realizados. Você pode corrigir a
                descrição e informar o valor final de cada serviço.
              </p>
              <div className="review-service-list">
                {state.draft.result.services.map((service, index) => (
                  <article className="review-service-card" key={`${index}-${service.description}`}>
                    <label className="review-service-check">
                      <input
                        checked={selected[index] ?? false}
                        onChange={(event) =>
                          setSelected((current) =>
                            current.map((value, itemIndex) =>
                              itemIndex === index ? event.target.checked : value,
                            ),
                          )
                        }
                        type="checkbox"
                      />
                      <span>
                        {service.description}
                        <small>{service.evidence}</small>
                      </span>
                    </label>
                    <div className="review-service-fields">
                      <label>
                        Descrição revisada
                        <input
                          maxLength={500}
                          onChange={(event) =>
                            setDescriptions((current) =>
                              current.map((value, itemIndex) =>
                                itemIndex === index ? event.target.value : value,
                              ),
                            )
                          }
                          required={selected[index] ?? false}
                          value={descriptions[index] ?? ""}
                        />
                      </label>
                      <label>
                        Valor final
                        <small className="extracted-amount-reference">
                          Extraído:{" "}
                          {formatCurrency(
                            service.amount ?? null,
                            state.draft.result.currency ?? null,
                          )}{" "}
                          · referência, não importado
                        </small>
                        <input
                          min="0"
                          onChange={(event) =>
                            setAmounts((current) =>
                              current.map((value, itemIndex) =>
                                itemIndex === index ? event.target.value : value,
                              ),
                            )
                          }
                          placeholder="Não informado"
                          step="0.01"
                          type="number"
                          value={amounts[index] ?? ""}
                        />
                      </label>
                    </div>
                  </article>
                ))}
              </div>
              {state.draft.result.services.length === 0 && (
                <p className="quiet-empty">
                  A extração não encontrou serviços para revisar.
                </p>
              )}
            </section>

            <section className="panel review-section">
              <div className="panel-heading">
                <div>
                  <div className="eyebrow">DADOS FINAIS</div>
                  <h2>Data e total realizado</h2>
                </div>
              </div>
              <p className="panel-copy">
                A data e o total são opcionais. O total do orçamento não é
                preenchido automaticamente.
              </p>
              <div className="review-summary-fields">
                <label>
                  Data da manutenção
                  <input
                    onChange={(event) => setMaintenanceDate(event.target.value)}
                    type="date"
                    value={maintenanceDate}
                  />
                </label>
                <label>
                  Total final realizado
                  <input
                    min="0"
                    onChange={(event) => setTotalAmount(event.target.value)}
                    placeholder="Não informado"
                    step="0.01"
                    type="number"
                    value={totalAmount}
                  />
                </label>
                <label>
                  Moeda
                  <input
                    maxLength={3}
                    onChange={(event) => setCurrency(event.target.value.toUpperCase())}
                    placeholder="BRL"
                    value={currency}
                  />
                </label>
              </div>
            </section>

            {actionError && (
              <p className="form-error" role="alert">
                {actionError}
              </p>
            )}
            <div className="review-actions">
              <button
                className="danger-button"
                disabled={saving}
                onClick={() => void handleReject()}
                type="button"
              >
                Descartar extração
              </button>
              <button
                className="primary-button"
                disabled={
                  saving ||
                  !vehicleId ||
                  selected.filter(Boolean).length === 0
                }
                type="submit"
              >
                {saving ? "Salvando..." : "Confirmar serviços executados"}
              </button>
            </div>
          </form>
        </>
      )}
    </div>
  );
}
