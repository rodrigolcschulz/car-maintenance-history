"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  isMaintenanceRecordSummaryList,
  type MaintenanceRecordSummary,
} from "@/lib/garage-contract";
import { formatCurrency, formatDate } from "@/lib/format";

type HistoryState =
  | { kind: "loading" }
  | { kind: "ready"; records: MaintenanceRecordSummary[] }
  | { kind: "error"; message: string };

export default function MaintenanceHistory() {
  const [state, setState] = useState<HistoryState>({ kind: "loading" });

  const fetchRecords = useCallback(async (): Promise<MaintenanceRecordSummary[]> => {
    const response = await fetch("/api/records");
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
          : "Não foi possível carregar o histórico.",
      );
    }
    if (!isMaintenanceRecordSummaryList(payload)) {
      throw new Error("A resposta do app não corresponde ao formato esperado.");
    }
    return payload;
  }, []);

  const loadRecords = useCallback(async () => {
    try {
      setState({ kind: "ready", records: await fetchRecords() });
    } catch (error) {
      setState({
        kind: "error",
        message:
          error instanceof Error ? error.message : "Não foi possível carregar o histórico.",
      });
    }
  }, [fetchRecords]);

  const refreshRecords = useCallback(() => {
    setState({ kind: "loading" });
    void loadRecords();
  }, [loadRecords]);

  useEffect(() => {
    let active = true;
    void fetchRecords().then(
      (records) => {
        if (active) setState({ kind: "ready", records });
      },
      (error: unknown) => {
        if (active) {
          setState({
            kind: "error",
            message:
              error instanceof Error
                ? error.message
                : "Não foi possível carregar o histórico.",
          });
        }
      },
    );
    return () => {
      active = false;
    };
  }, [fetchRecords]);

  return (
    <div className="page-content">
      <section className="welcome-row">
        <div>
          <div className="eyebrow">SERVIÇOS CONFIRMADOS</div>
          <h1>Histórico de manutenção</h1>
          <p className="welcome-copy">
            Aqui aparecem apenas os serviços que você confirmou como realizados.
          </p>
        </div>
        <Link className="secondary-button page-back-link" href="/">
          Voltar à visão geral
        </Link>
      </section>

      {state.kind === "loading" && (
        <p className="loading-message" role="status">
          Carregando histórico...
        </p>
      )}
      {state.kind === "error" && (
        <p className="form-error" role="alert">
          {state.message}
          <button
            className="inline-retry"
            onClick={refreshRecords}
            type="button"
          >
            Tentar novamente
          </button>
        </p>
      )}
      {state.kind === "ready" && state.records.length === 0 && (
        <div className="panel history-empty-panel">
          <h2>Nenhuma manutenção confirmada</h2>
          <p className="panel-copy">
            Revise uma extração pendente e marque os serviços que foram realizados.
          </p>
          <Link className="primary-button history-empty-link" href="/">
            Ir para revisões
          </Link>
        </div>
      )}
      {state.kind === "ready" && state.records.length > 0 && (
        <section className="history-records" aria-label="Registros de manutenção">
          {state.records.map((record) => (
            <article className="panel history-record" key={record.id}>
              <header className="record-heading">
                <div>
                  <div className="eyebrow">{formatDate(record.maintenanceDate)}</div>
                  <h2>{record.vehicle.model}</h2>
                  <span className="record-vehicle-detail">
                    {[record.vehicle.year, record.vehicle.licensePlate]
                      .filter(Boolean)
                      .join(" · ") || "Dados do veículo incompletos"}
                  </span>
                </div>
                <div className="record-total">
                  <span>Total informado</span>
                  <strong>{formatCurrency(record.totalAmount, record.currency)}</strong>
                </div>
              </header>
              <ul className="record-service-list">
                {record.services.map((service, index) => (
                  <li key={`${record.id}-${index}`}>
                    <div>
                      <strong>{service.description}</strong>
                      <small>{service.evidence}</small>
                    </div>
                    <span>{formatCurrency(service.amount ?? null, record.currency)}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
