// Every change to the data is a pure function here: (data, input) -> new data.
// Screens never edit records directly, so these can later become database calls.
import { computeBill } from "./billing";
import { DEFAULT_SETTINGS, emptyData } from "./types";
import type { AppData, Bill, Expense, Settings, Tenant, Unit } from "./types";

const touched = (d: AppData): AppData => d;

// ---------- Units ----------
export function saveUnit(d: AppData, unit: Unit): AppData {
  const exists = d.units.some((u) => u.id === unit.id);
  return touched({
    ...d,
    units: exists ? d.units.map((u) => (u.id === unit.id ? unit : u)) : [...d.units, unit],
  });
}

export function activeTenantOf(d: AppData, unitId: string): Tenant | null {
  return d.tenants.find((t) => t.unitId === unitId && t.status === "active") ?? null;
}

/** Why a unit cannot be deleted, in plain words, or null when it can. */
export function unitDeleteBlocker(d: AppData, unitId: string): string | null {
  const tenant = activeTenantOf(d, unitId);
  if (tenant) return `${tenant.name} is living in this unit right now.`;
  const count = d.bills.filter((b) => b.unitId === unitId).length;
  if (count > 0) {
    return `This unit has ${count} saved ${count === 1 ? "bill" : "bills"}. Deleting it would break your bill history.`;
  }
  return null;
}

export function deleteUnit(d: AppData, unitId: string): AppData {
  if (unitDeleteBlocker(d, unitId)) return d;
  return {
    ...d,
    units: d.units.filter((u) => u.id !== unitId),
    tenants: d.tenants.map((t) => (t.unitId === unitId ? { ...t, unitId: null } : t)),
    expenses: d.expenses.map((e) => (e.unitId === unitId ? { ...e, unitId: null } : e)),
  };
}

export function setUnitArchived(d: AppData, unitId: string, archived: boolean): AppData {
  if (archived && activeTenantOf(d, unitId)) return d;
  return { ...d, units: d.units.map((u) => (u.id === unitId ? { ...u, archived } : u)) };
}

// ---------- Tenants ----------
export function saveTenant(d: AppData, tenant: Tenant): AppData {
  const exists = d.tenants.some((t) => t.id === tenant.id);
  return {
    ...d,
    tenants: exists
      ? d.tenants.map((t) => (t.id === tenant.id ? tenant : t))
      : [...d.tenants, tenant],
  };
}

export function tenantDeleteBlocker(d: AppData, tenantId: string): string | null {
  const count = d.bills.filter((b) => b.tenantId === tenantId).length;
  if (count === 0) return null;
  return `This tenant has ${count} saved ${count === 1 ? "bill" : "bills"}. Deleting them would break your bill history.`;
}

export function deleteTenant(d: AppData, tenantId: string): AppData {
  if (tenantDeleteBlocker(d, tenantId)) return d;
  return { ...d, tenants: d.tenants.filter((t) => t.id !== tenantId) };
}

/** Moving a tenant out frees their unit; the unit stays on record for history. */
export function moveOutTenant(d: AppData, tenantId: string, date: string): AppData {
  return {
    ...d,
    tenants: d.tenants.map((t) =>
      t.id === tenantId ? { ...t, status: "moved_out", moveOutDate: date } : t,
    ),
  };
}

// ---------- Bills ----------
export function saveBill(d: AppData, bill: Bill): AppData {
  const exists = d.bills.some((b) => b.id === bill.id);
  return {
    ...d,
    bills: exists ? d.bills.map((b) => (b.id === bill.id ? bill : b)) : [...d.bills, bill],
  };
}

export function deleteBill(d: AppData, billId: string): AppData {
  return { ...d, bills: d.bills.filter((b) => b.id !== billId) };
}

export function setBillPaid(d: AppData, billId: string, paid: boolean, date: string): AppData {
  return {
    ...d,
    bills: d.bills.map((b) =>
      b.id === billId
        ? { ...b, status: paid ? "paid" : "unpaid", paidDate: paid ? date : null }
        : b,
    ),
  };
}

// ---------- Expenses ----------
export function saveExpense(d: AppData, expense: Expense): AppData {
  const exists = d.expenses.some((e) => e.id === expense.id);
  return {
    ...d,
    expenses: exists
      ? d.expenses.map((e) => (e.id === expense.id ? expense : e))
      : [...d.expenses, expense],
  };
}

export function deleteExpense(d: AppData, expenseId: string): AppData {
  return { ...d, expenses: d.expenses.filter((e) => e.id !== expenseId) };
}

// ---------- Settings, backup ----------
export function updateSettings(d: AppData, patch: Partial<Settings>): AppData {
  return { ...d, settings: { ...d.settings, ...patch } };
}

/** Removes every unit, tenant, bill and expense. Settings and password stay. */
export function clearAll(d: AppData): AppData {
  return emptyData({ ...d.settings, isSample: false });
}

export interface BackupFile {
  app: "AMS Apartment";
  version: 1;
  exportedAt: string;
  units: Unit[];
  tenants: Tenant[];
  bills: Bill[];
  expenses: Expense[];
  settings: Omit<Settings, "password">;
}

export function toBackup(d: AppData, exportedAt: string): BackupFile {
  const { password: _password, ...settings } = d.settings;
  return {
    app: "AMS Apartment",
    version: 1,
    exportedAt,
    units: d.units,
    tenants: d.tenants,
    bills: d.bills,
    expenses: d.expenses,
    settings,
  };
}

/** Reads a backup file's text. Returns null when it is not an AMS Apartment backup. */
export function parseBackup(text: string): BackupFile | null {
  try {
    const raw = JSON.parse(text) as Partial<BackupFile> | null;
    if (!raw || raw.app !== "AMS Apartment") return null;
    if (
      !Array.isArray(raw.units) ||
      !Array.isArray(raw.tenants) ||
      !Array.isArray(raw.bills) ||
      !Array.isArray(raw.expenses)
    ) {
      return null;
    }
    return raw as BackupFile;
  } catch {
    return null;
  }
}

/** Replaces all records with the backup. The current password is kept. */
export function restoreBackup(d: AppData, backup: BackupFile): AppData {
  return {
    version: 1,
    units: backup.units,
    tenants: backup.tenants,
    bills: backup.bills,
    expenses: backup.expenses,
    settings: {
      ...DEFAULT_SETTINGS,
      ...backup.settings,
      password: d.settings.password,
      isSample: false,
    },
  };
}

// ---------- Check data ----------
export function checkData(d: AppData): string[] {
  const problems: string[] = [];
  const unitIds = new Set(d.units.map((u) => u.id));
  const tenantIds = new Set(d.tenants.map((t) => t.id));
  const near = (a: number, b: number) => Math.abs(a - b) < 0.005;

  for (const b of d.bills) {
    const label = `Bill for ${b.tenantName} (${b.periodFrom} to ${b.periodTo})`;
    const c = computeBill(b);
    if (!near(c.elecCharge, b.elecCharge)) {
      problems.push(`${label}: the electricity charge does not match the readings.`);
    }
    if (!near(c.waterCharge, b.waterCharge)) {
      problems.push(`${label}: the water charge does not match the readings.`);
    }
    if (!near(c.total, b.total)) problems.push(`${label}: the total does not add up.`);
    if (!tenantIds.has(b.tenantId)) problems.push(`${label}: its tenant record is missing.`);
    if (b.unitId && !unitIds.has(b.unitId)) problems.push(`${label}: its unit record is missing.`);
    if (b.status === "paid" && !b.paidDate) problems.push(`${label}: marked paid but has no paid date.`);
  }
  for (const t of d.tenants) {
    if (t.unitId && !unitIds.has(t.unitId)) {
      problems.push(`Tenant ${t.name}: points to a unit that no longer exists.`);
    }
    if (t.status === "active" && !t.unitId) problems.push(`Tenant ${t.name}: active but has no unit.`);
  }
  for (const u of d.units) {
    const active = d.tenants.filter((t) => t.unitId === u.id && t.status === "active");
    if (active.length > 1) {
      problems.push(`${u.name}: has ${active.length} active tenants (${active.map((t) => t.name).join(", ")}).`);
    }
  }
  for (const e of d.expenses) {
    if (e.unitId && !unitIds.has(e.unitId)) {
      problems.push(`Expense "${e.description || e.category}" (${e.date}): points to a unit that no longer exists.`);
    }
  }
  return problems;
}
