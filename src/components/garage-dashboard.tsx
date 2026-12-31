"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  isExtractionDraftSummaryList,
  isMaintenanceRecordSummaryList,
  isVehicleSummaryList,
  type ExtractionDraftSummary,
  type MaintenanceRecordSummary,
  type VehicleSummary,
} from "@/lib/garage-contract";
import { formatCurrency, formatDate } from "@/lib/format";
import MaintenanceIntake from "@/components/maintenance-intake";

type DashboardState =
  | { kind: "loading" }
  | {
      kind: "ready";
      vehicles: VehicleSummary[];
      drafts: ExtractionDraftSummary[];
      records: MaintenanceRecordSummary[];
    }
  | { kind: "error"; message: string };

interface DashboardData {
  vehicles: VehicleSummary[];
  drafts: ExtractionDraftSummary[];
  records: MaintenanceRecordSummary[];
}

async function responsePayload(response: Response): Promise<unknown> {
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error("O servidor retornou uma resposta inválida.");
  }
  if (!response.ok) {
    const message =
      typeof payload === "object" &&
      payload !== null &&
      typeof (payload as Record<string, unknown>).error === "string"
        ? (payload as { error: string }).error
        : "Não foi possível carregar os dados da garagem.";
    throw new Error(message);
  }
  return payload;
}

function errorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "Não foi possível carregar a garagem.";
}

export default function GarageDashboard() {
  const [state, setState] = useState<DashboardState>({ kind: "loading" });

  const fetchDashboard = useCallback(async (): Promise<DashboardData> => {
    const [vehicleResponse, draftResponse, recordResponse] = await Promise.all([
      fetch("/api/vehicles"),
      fetch("/api/extractions"),
      fetch("/api/records"),
    ]);
    const [vehicles, drafts, records] = await Promise.all([
      responsePayload(vehicleResponse),
      responsePayload(draftResponse),
      responsePayload(recordResponse),
    ]);
    if (
      !isVehicleSummaryList(vehicles) ||
      !isExtractionDraftSummaryList(drafts) ||
      !isMaintenanceRecordSummaryList(records)
    ) {
      throw new Error("Os dados recebidos não correspondem ao formato esperado.");
    }
    return { vehicles, drafts, records };
  }, []);

  const refresh = useCallback(() => {
    setState({ kind: "loading" });
    void fetchDashboard().then(
      (data) => setState({ kind: "ready", ...data }),
      (error: unknown) => setState({ kind: "error", message: errorMessage(error) }),
    );
  }, [fetchDashboard]);

  useEffect(() => {
    let active = true;
    void fetchDashboard().then(
      (data) => {
        if (active) setState({ kind: "ready", ...data });
      },
      (error: unknown) => {
        if (active) setState({ kind: "error", message: errorMessage(error) });
      },
    );
    return () => {
      active = false;
    };
  }, [fetchDashboard]);

  const vehicles = state.kind === "ready" ? state.vehicles : [];
  const drafts = state.kind === "ready" ? state.drafts : [];
  const records = state.kind === "ready" ? state.records : [];

  return (
    <div className="page-content">
      <section className="welcome-row">
        <div>
          <div className="eyebrow">SUA GARAGEM, EM UM SÓ LUGAR</div>
          <h1>Cuide bem do caminho.</h1>
          <p className="welcome-copy">
            Organize os serviços do seu carro e encontre tudo quando precisar.
          </p>
        </div>
        <span className="season-tag">
          <span className="season-dot" />
          Sua garagem
        </span>
      </section>

      <section className="metrics" aria-label="Resumo da garagem">
        <article className="metric-card">
          <span className="metric-label">VEÍCULOS</span>
          <strong>{state.kind === "ready" ? vehicles.length : "—"}</strong>
          <span className="metric-footnote">adicionados à garagem</span>
        </article>
        <article className="metric-card">
          <span className="metric-label">SERVIÇOS REGISTRADOS</span>
          <strong>
            {state.kind === "ready"
              ? records.reduce((total, record) => total + record.services.length, 0)
              : "—"}
          </strong>
          <span className="metric-footnote">no seu histórico</span>
        </article>
        <article className="metric-card metric-card-accent">
          <span className="metric-label">PARA REVISAR</span>
          <strong>{state.kind === "ready" ? drafts.length : "—"}</strong>
          <span className="metric-footnote">extrações aguardando você</span>
        </article>
      </section>

      {state.kind === "error" && (
        <p className="form-error" role="alert">
          {state.message}
          <button className="inline-retry" onClick={() => void refresh()} type="button">
            Tentar novamente
          </button>
        </p>
      )}
      {state.kind === "loading" && (
        <p className="loading-message" role="status">
          Carregando sua garagem...
        </p>
      )}

      <section className="content-grid">
        <div className="panel history-panel">
          <div className="panel-heading">
            <div>
              <div className="eyebrow">ACOMPANHAMENTO</div>
              <h2>Histórico de manutenção</h2>
            </div>
            <Link className="text-button" href="/history">
              Ver histórico <span aria-hidden="true">→</span>
            </Link>
          </div>
          {state.kind === "ready" && records.length > 0 ? (
            <ul className="dashboard-record-list">
              {records.slice(0, 4).map((record) => (
                <li key={record.id}>
                  <div>
                    <strong>{record.vehicle.model}</strong>
                    <span>{formatDate(record.maintenanceDate)}</span>
                  </div>
                  <span>{record.services.length} serviço(s)</span>
                  <strong>{formatCurrency(record.totalAmount, record.currency)}</strong>
                </li>
              ))}
            </ul>
          ) : state.kind === "ready" ? (
            <div className="empty-state">
              <div className="empty-illustration" aria-hidden="true">
                <span className="empty-circle" />
                <span className="empty-line empty-line-one" />
                <span className="empty-line empty-line-two" />
                <span className="empty-check">✓</span>
              </div>
              <h3>Seu histórico começa aqui</h3>
              <p>
                Registre uma manutenção realizada para guardar serviços, datas
                e comprovantes em um só lugar.
              </p>
            </div>
          ) : null}
        </div>

        <aside className="panel intake-panel">
          <div className="intake-heading">
            <span className="intake-icon" aria-hidden="true">
              +
            </span>
            <div>
              <div className="eyebrow">NOVO REGISTRO</div>
              <h2>Adicionar manutenção</h2>
            </div>
          </div>
          <p className="intake-intro">
            Conte o que aconteceu ou envie um comprovante. A extração fica
            pendente até você revisar o que foi realmente executado.
          </p>
          <MaintenanceIntake onCreated={() => void refresh()} />
          <div className="privacy-note">
            <span aria-hidden="true">◈</span>
            Orçamentos não entram no histórico sem confirmação por serviço.
          </div>
        </aside>
      </section>

      <section className="panel review-queue">
        <div className="panel-heading">
          <div>
            <div className="eyebrow">PRÓXIMA ETAPA</div>
            <h2>Revisões pendentes</h2>
          </div>
          <span className="queue-count">
            {state.kind === "ready" ? drafts.length : "—"}
          </span>
        </div>
        {state.kind === "ready" && drafts.length > 0 ? (
          <ul className="draft-list">
            {drafts.map((draft) => (
              <li key={draft.id}>
                <div>
                  <strong>
                    {draft.result.vehicle?.model ?? "Veículo não identificado"}
                    {draft.result.vehicle?.year
                      ? ` · ${draft.result.vehicle.year}`
                      : ""}
                  </strong>
                  <span>
                    {draft.result.services.length} serviço(s) · recebido em{" "}
                    {new Date(draft.createdAt).toLocaleDateString("pt-BR")}
                  </span>
                </div>
                <Link className="secondary-button draft-review-link" href={`/extractions/${draft.id}`}>
                  Revisar
                </Link>
              </li>
            ))}
          </ul>
        ) : state.kind === "ready" ? (
          <p className="quiet-empty">Nenhuma extração aguardando revisão.</p>
        ) : null}
      </section>

      <footer className="page-footer">
        <span>Feito para cuidar do que te leva mais longe.</span>
        <span>GARAGEM · 2026</span>
      </footer>
    </div>
  );
}
