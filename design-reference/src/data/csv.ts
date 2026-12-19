import type { Bill, Expense, Unit } from "./types";

const cell = (v: string | number | null) => {
  const s = v === null ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const rows = (table: (string | number | null)[][]) =>
  "\uFEFF" + table.map((r) => r.map(cell).join(",")).join("\r\n");

export function billsCsv(bills: Bill[]): string {
  return rows([
    ["Period from", "Period to", "Tenant", "Unit", "Rent", "Electricity used (kWh)", "Electricity rate", "Electricity charge", "Water used (m3)", "Water rate", "Water charge", "Extra charges", "Total", "Status", "Date paid", "Date issued"],
    ...bills.map((b) => [
      b.periodFrom, b.periodTo, b.tenantName, b.unitName, b.rent,
      b.elecCurr - b.elecPrev, b.elecRate, b.elecCharge,
      b.waterCurr - b.waterPrev, b.waterRate, b.waterCharge,
      b.extras.reduce((s, e) => s + e.amount, 0), b.total,
      b.status === "paid" ? "Paid" : "Unpaid", b.paidDate, b.issuedDate,
    ]),
  ]);
}

export function expensesCsv(expenses: Expense[], units: Unit[]): string {
  const name = (id: string | null) =>
    id ? (units.find((u) => u.id === id)?.name ?? "") : "Whole building";
  return rows([
    ["Date", "Category", "Unit", "Description", "Amount"],
    ...expenses.map((e) => [e.date, e.category, name(e.unitId), e.description, e.amount]),
  ]);
}
