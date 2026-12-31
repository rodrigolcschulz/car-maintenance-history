"use client";

import { useState, type FormEvent } from "react";
import {
  isPersistedExtractionResponse,
  type ExtractionResponse,
} from "@/lib/maintenance-contract";

type SubmissionState =
  | { kind: "idle" }
  | { kind: "submitting" }
  | { kind: "success"; response: ExtractionResponse }
  | { kind: "error"; message: string };

export default function MaintenanceIntake({
  onCreated,
}: {
  onCreated?: () => void;
}) {
  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [state, setState] = useState<SubmissionState>({ kind: "idle" });

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState({ kind: "submitting" });

    try {
      const request = file
        ? (() => {
            const body = new FormData();
            body.set("file", file);
            return fetch("/api/extractions", { method: "POST", body });
          })()
        : fetch("/api/extractions", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ text }),
          });
      const response = await request;
      const payload: unknown = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof payload === "object" &&
            payload !== null &&
            typeof (payload as Record<string, unknown>).error === "string"
            ? ((payload as Record<string, string>).error as string)
            : "Falha na extração.",
        );
      }
      if (!isPersistedExtractionResponse(payload)) {
        throw new Error("A resposta do app não corresponde ao contrato esperado.");
      }

      setState({ kind: "success", response: payload });
      onCreated?.();
      setText("");
      setFile(null);
    } catch (error) {
      setState({
        kind: "error",
        message:
          error instanceof Error
            ? error.message
            : "Não foi possível enviar a manutenção.",
      });
    }
  }

  if (state.kind === "success") {
    const result = state.response.result;
    return (
      <div className="extraction-result" aria-live="polite">
        <div className="result-status">
          <span className="result-status-dot" />
          PENDENTE DE REVISÃO
        </div>
        <p className="result-caption">
          {result.services.length
            ? `${result.services.length} serviço(s) identificado(s)`
            : "Extração recebida"}
        </p>
        {result.services.length > 0 && (
          <ul className="service-list">
            {result.services.map((service, index) => (
              <li key={`${service.description}-${index}`}>
                <span>{service.description}</span>
                <small>{service.evidence}</small>
              </li>
            ))}
          </ul>
        )}
        {result.needs_review && (
          <p className="review-warning">
            A extração sinalizou pontos que precisam da sua conferência.
          </p>
        )}
        <p className="result-id">
          Registro {state.response.draft_id.slice(0, 8)}
        </p>
        <button
          className="secondary-button"
          onClick={() => setState({ kind: "idle" })}
          type="button"
        >
          Adicionar outra
        </button>
      </div>
    );
  }

  return (
    <form className="intake-form" onSubmit={handleSubmit}>
      <label className="field-label" htmlFor="maintenance-description">
        O que aconteceu?
      </label>
      <textarea
        autoComplete="off"
        className="description-input"
        id="maintenance-description"
        maxLength={1_048_576}
        onChange={(event) => {
          setText(event.target.value);
          if (file) setFile(null);
        }}
        placeholder="Ex.: Troquei o óleo e o filtro hoje..."
        value={text}
      />
      <div className="input-divider">
        <span>OU ANEXE UM COMPROVANTE</span>
      </div>
      <label className={`upload-control${file ? " upload-selected" : ""}`}>
        <input
          accept="audio/wav,audio/mpeg,audio/ogg,audio/opus,image/png,image/jpeg,image/webp"
          className="visually-hidden"
          onChange={(event) => {
            setFile(event.target.files?.[0] ?? null);
            if (event.target.files?.[0]) setText("");
          }}
          type="file"
        />
        <span className="upload-symbol" aria-hidden="true">
          ↑
        </span>
        <span>{file ? file.name : "Escolher áudio ou imagem"}</span>
        <span className="upload-action">{file ? "Alterar" : "Procurar"}</span>
      </label>
      <p className="file-hint">Áudio ou foto · até 25 MB</p>
      {state.kind === "error" && (
        <p className="form-error" role="alert">
          {state.message}
        </p>
      )}
      <button
        className="primary-button"
        disabled={
          state.kind === "submitting" ||
          (!text.trim() && !file)
        }
        type="submit"
      >
        {state.kind === "submitting" ? (
          <>
            <span className="button-spinner" aria-hidden="true" />
            Analisando...
          </>
        ) : (
          <>
            Organizar manutenção <span aria-hidden="true">→</span>
          </>
        )}
      </button>
    </form>
  );
}
