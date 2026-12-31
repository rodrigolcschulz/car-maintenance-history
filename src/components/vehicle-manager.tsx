"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import VehicleRegistrationForm from "@/components/vehicle-registration-form";
import {
  isVehicleSummaryList,
  type VehicleSummary,
} from "@/lib/garage-contract";

type VehicleState =
  | { kind: "loading" }
  | { kind: "ready"; vehicles: VehicleSummary[] }
  | { kind: "error"; message: string };

export default function VehicleManager() {
  const [state, setState] = useState<VehicleState>({ kind: "loading" });

  const fetchVehicles = useCallback(async (): Promise<VehicleSummary[]> => {
    const response = await fetch("/api/vehicles");
    const payload: unknown = await response.json();
    if (!response.ok) {
      throw new Error(
        typeof payload === "object" &&
          payload !== null &&
          typeof (payload as Record<string, unknown>).error === "string"
          ? (payload as { error: string }).error
          : "Não foi possível carregar os veículos.",
      );
    }
    if (!isVehicleSummaryList(payload)) {
      throw new Error("A resposta do app não corresponde ao formato esperado.");
    }
    return payload;
  }, []);

  const loadVehicles = useCallback(async () => {
    try {
      setState({ kind: "ready", vehicles: await fetchVehicles() });
    } catch (error) {
      setState({
        kind: "error",
        message:
          error instanceof Error ? error.message : "Não foi possível carregar os veículos.",
      });
    }
  }, [fetchVehicles]);

  const refreshVehicles = useCallback(() => {
    setState({ kind: "loading" });
    void loadVehicles();
  }, [loadVehicles]);

  useEffect(() => {
    let active = true;
    void fetchVehicles().then(
      (vehicles) => {
        if (active) setState({ kind: "ready", vehicles });
      },
      (error: unknown) => {
        if (active) {
          setState({
            kind: "error",
            message:
              error instanceof Error
                ? error.message
                : "Não foi possível carregar os veículos.",
          });
        }
      },
    );
    return () => {
      active = false;
    };
  }, [fetchVehicles]);

  function addVehicle(vehicle: VehicleSummary) {
    setState((current) =>
      current.kind === "ready"
        ? { kind: "ready", vehicles: [vehicle, ...current.vehicles] }
        : { kind: "ready", vehicles: [vehicle] },
    );
  }

  return (
    <div className="page-content">
      <section className="welcome-row">
        <div>
          <div className="eyebrow">SUA GARAGEM</div>
          <h1>Veículos</h1>
          <p className="welcome-copy">
            Cadastre os carros para associar cada manutenção ao veículo correto.
          </p>
        </div>
        <Link className="secondary-button page-back-link" href="/">
          Voltar à visão geral
        </Link>
      </section>

      <section className="vehicle-page-grid">
        <div className="panel vehicle-form-panel">
          <div className="eyebrow">NOVO VEÍCULO</div>
          <h2>Cadastrar carro</h2>
          <p className="panel-copy">
            Informe o modelo e, se souber, o ano e a placa. A placa é opcional.
          </p>
          <VehicleRegistrationForm onCreated={addVehicle} />
        </div>

        <div className="panel vehicle-list-panel">
          <div className="panel-heading">
            <div>
              <div className="eyebrow">GARAGEM</div>
              <h2>Seus veículos</h2>
            </div>
            <span className="queue-count">
              {state.kind === "ready" ? state.vehicles.length : "—"}
            </span>
          </div>
          {state.kind === "loading" && (
            <p className="loading-message" role="status">
              Carregando veículos...
            </p>
          )}
          {state.kind === "error" && (
            <p className="form-error" role="alert">
              {state.message}
              <button
                className="inline-retry"
                onClick={refreshVehicles}
                type="button"
              >
                Tentar novamente
              </button>
            </p>
          )}
          {state.kind === "ready" && state.vehicles.length === 0 && (
            <p className="quiet-empty">Nenhum veículo cadastrado.</p>
          )}
          {state.kind === "ready" && state.vehicles.length > 0 && (
            <ul className="vehicle-list">
              {state.vehicles.map((vehicle) => (
                <li key={vehicle.id}>
                  <span className="vehicle-mark" aria-hidden="true">
                    {vehicle.model.slice(0, 1).toUpperCase()}
                  </span>
                  <div>
                    <strong>{vehicle.model}</strong>
                    <span>
                      {[vehicle.year, vehicle.licensePlate].filter(Boolean).join(" · ") ||
                        "Ano e placa não informados"}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
