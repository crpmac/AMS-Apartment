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
  exportedAt?: string;
  checksum?: string;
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

function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    const entries = Object.keys(record)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${stableStringify(record[key])}`);
    return `{${entries.join(",")}}`;
  }
  return JSON.stringify(value);
}

async function backupChecksum(payload: Omit<BackupFile, "checksum">): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(stableStringify(payload)),
  );
  const hex = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `sha256:${hex}`;
}

export async function serializeBackup(d: AppData, exportedAt: string): Promise<string> {
  const payload = toBackup(d, exportedAt);
  const checksum = await backupChecksum(payload);
  return JSON.stringify({ ...payload, checksum }, null, 2);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function isString(value: unknown): value is string {
  return typeof value === "string";
}

function isNullableString(value: unknown): value is string | null {
  return value === null || isString(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function hasUniqueIds(value: unknown): value is Array<Record<string, unknown>> {
  if (!Array.isArray(value)) return false;
  const ids = new Set<string>();
  return value.every((record) => {
    if (!isRecord(record) || !isString(record["id"]) || !record["id"] || ids.has(record["id"])) {
      return false;
    }
    ids.add(record["id"]);
    return true;
  });
}

function isValidBackupPayload(
  value: Record<string, unknown>,
): value is Record<string, unknown> & BackupFile {
  const settings = value["settings"];
  if (
    value["app"] !== "AMS Apartment" ||
    value["version"] !== 1 ||
    (value["exportedAt"] !== undefined && !isString(value["exportedAt"])) ||
    !hasUniqueIds(value["units"]) ||
    !hasUniqueIds(value["tenants"]) ||
    !hasUniqueIds(value["bills"]) ||
    !hasUniqueIds(value["expenses"]) ||
    !isRecord(settings)
  ) {
    return false;
  }

  if (
    !isString(settings["businessName"]) ||
    !isFiniteNumber(settings["defaultElectricRate"]) ||
    !isFiniteNumber(settings["defaultWaterRate"]) ||
    !isNullableString(settings["lastBackupAt"]) ||
    typeof settings["isSample"] !== "boolean"
  ) {
    return false;
  }

  const validUnit = (raw: unknown) => {
    if (!isRecord(raw)) return false;
    return (
      isString(raw["name"]) &&
      isFiniteNumber(raw["defaultRent"]) &&
      isString(raw["notes"]) &&
      typeof raw["archived"] === "boolean" &&
      isString(raw["createdAt"])
    );
  };
  const validTenant = (raw: unknown) => {
    if (!isRecord(raw)) return false;
    return (
      isString(raw["name"]) &&
      isNullableString(raw["unitId"]) &&
      isString(raw["contact"]) &&
      isString(raw["moveInDate"]) &&
      isNullableString(raw["moveOutDate"]) &&
      isFiniteNumber(raw["monthlyRent"]) &&
      isFiniteNumber(raw["electricRate"]) &&
      isFiniteNumber(raw["waterRate"]) &&
      isFiniteNumber(raw["deposit"]) &&
      isString(raw["notes"]) &&
      (raw["status"] === "active" || raw["status"] === "moved_out") &&
      isString(raw["createdAt"])
    );
  };
  const validBill = (raw: unknown) => {
    if (!isRecord(raw) || !Array.isArray(raw["extras"])) return false;
    return (
      isString(raw["tenantId"]) &&
      isNullableString(raw["unitId"]) &&
      isString(raw["tenantName"]) &&
      isString(raw["unitName"]) &&
      isString(raw["periodFrom"]) &&
      isString(raw["periodTo"]) &&
      isFiniteNumber(raw["elecPrev"]) &&
      isFiniteNumber(raw["elecCurr"]) &&
      isFiniteNumber(raw["elecRate"]) &&
      isFiniteNumber(raw["waterPrev"]) &&
      isFiniteNumber(raw["waterCurr"]) &&
      isFiniteNumber(raw["waterRate"]) &&
      isFiniteNumber(raw["rent"]) &&
      raw["extras"].every(
        (charge: unknown) =>
          isRecord(charge) &&
          isString(charge["id"]) &&
          isString(charge["description"]) &&
          isFiniteNumber(charge["amount"]),
      ) &&
      typeof raw["roundUtilities"] === "boolean" &&
      isFiniteNumber(raw["elecCharge"]) &&
      isFiniteNumber(raw["waterCharge"]) &&
      isFiniteNumber(raw["total"]) &&
      (raw["status"] === "paid" || raw["status"] === "unpaid") &&
      isNullableString(raw["paidDate"]) &&
      isString(raw["issuedDate"]) &&
      isString(raw["createdAt"])
    );
  };
  const validExpense = (raw: unknown) => {
    if (!isRecord(raw)) return false;
    return (
      isString(raw["date"]) &&
      isString(raw["category"]) &&
      isNullableString(raw["unitId"]) &&
      isString(raw["description"]) &&
      isFiniteNumber(raw["amount"])
    );
  };

  const units = value["units"] as unknown[];
  const tenants = value["tenants"] as unknown[];
  const bills = value["bills"] as unknown[];
  const expenses = value["expenses"] as unknown[];
  return (
    units.every(validUnit) &&
    tenants.every(validTenant) &&
    bills.every(validBill) &&
    expenses.every(validExpense) &&
    (value["checksum"] === undefined || isString(value["checksum"]))
  );
}

/** Reads legacy v1 backups and verifies the checksum on newer backup files. */
export async function parseBackup(text: string): Promise<BackupFile | null> {
  try {
    if (!text.trim()) return null;
    const raw: unknown = JSON.parse(text);
    if (!isRecord(raw) || !isValidBackupPayload(raw)) return null;
    if (raw.checksum !== undefined) {
      if (!/^sha256:[a-f0-9]{64}$/.test(raw.checksum)) return null;
      const { checksum, ...payload } = raw;
      if (await backupChecksum(payload) !== checksum) return null;
    }
    return raw;
  } catch {
    return null;
  }
}

/** Replaces all records with the backup. The current password is kept. */
function newerBackupDate(current: string | null, restored: string | null): string | null {
  if (!current) return restored;
  if (!restored) return current;

  const currentTime = Date.parse(current);
  const restoredTime = Date.parse(restored);
  if (!Number.isFinite(currentTime)) return Number.isFinite(restoredTime) ? restored : current;
  if (!Number.isFinite(restoredTime)) return current;
  return restoredTime > currentTime ? restored : current;
}

export function restoreBackup(d: AppData, backup: BackupFile): AppData {
  const restoredBackupAt = backup.exportedAt ?? backup.settings.lastBackupAt;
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
      lastBackupAt: newerBackupDate(d.settings.lastBackupAt, restoredBackupAt),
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
  const billPeriods = new Set<string>();
  for (const bill of d.bills) {
    const key = `${bill.tenantId}\u0000${bill.periodFrom}\u0000${bill.periodTo}`;
    if (billPeriods.has(key)) {
      problems.push(`More than one bill exists for ${bill.tenantName} (${bill.periodFrom} to ${bill.periodTo}).`);
    }
    billPeriods.add(key);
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
