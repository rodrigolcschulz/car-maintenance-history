"use client";

import { useState, type FormEvent } from "react";
import {
  isVehicleSummary,
  type VehicleSummary,
} from "@/lib/garage-contract";

export default function VehicleRegistrationForm({
  onCreated,
}: {
  onCreated: (vehicle: VehicleSummary) => void;
}) {
  const [model, setModel] = useState("");
  const [year, setYear] = useState("");
  const [licensePlate, setLicensePlate] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      const response = await fetch("/api/vehicles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model,
          year: year ? Number(year) : null,
          licensePlate,
        }),
      });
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
            : "Não foi possível cadastrar o veículo.",
        );
      }
      if (!isVehicleSummary(payload)) {
        throw new Error("A resposta do app não corresponde ao formato esperado.");
      }
      onCreated(payload);
      setModel("");
      setYear("");
      setLicensePlate("");
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Não foi possível cadastrar o veículo.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="vehicle-form" onSubmit={handleSubmit}>
      <label className="field-label" htmlFor="vehicle-model">
        Modelo
      </label>
      <input
        autoComplete="off"
        id="vehicle-model"
        maxLength={100}
        onChange={(event) => setModel(event.target.value)}
        placeholder="Ex.: Hyundai HB20 1.6"
        required
        value={model}
      />
      <div className="vehicle-form-row">
        <div>
          <label className="field-label" htmlFor="vehicle-year">
            Ano
          </label>
          <input
            id="vehicle-year"
            max={new Date().getFullYear() + 1}
            min="1886"
            onChange={(event) => setYear(event.target.value)}
            placeholder="2017"
            step="1"
            type="number"
            value={year}
          />
        </div>
        <div>
          <label className="field-label" htmlFor="vehicle-plate">
            Placa <span className="optional-label">opcional</span>
          </label>
          <input
            autoCapitalize="characters"
            autoComplete="off"
            id="vehicle-plate"
            maxLength={10}
            onChange={(event) => setLicensePlate(event.target.value)}
            placeholder="ABC1D23"
            value={licensePlate}
          />
        </div>
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <button className="primary-button" disabled={saving} type="submit">
        {saving ? "Salvando..." : "Cadastrar veículo"}
      </button>
    </form>
  );
}
