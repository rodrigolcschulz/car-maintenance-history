export function formatCurrency(
  amount: string | null,
  currency: string | null,
): string {
  if (amount === null) return "Valor não informado";
  const value = Number(amount);
  if (!Number.isFinite(value)) return amount;
  if (!currency) return value.toLocaleString("pt-BR", { minimumFractionDigits: 2 });
  try {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency,
    }).format(value);
  } catch {
    return `${currency} ${value.toLocaleString("pt-BR", {
      minimumFractionDigits: 2,
    })}`;
  }
}

export function formatDate(value: string | null): string {
  if (!value) return "Data não informada";
  const date = new Date(`${value.slice(0, 10)}T00:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return "Data não informada";
  return date.toLocaleDateString("pt-BR", { timeZone: "UTC" });
}
