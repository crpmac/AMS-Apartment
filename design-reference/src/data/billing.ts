import { fmtDate, fmtPeriod, num, peso } from "./format";
import type { Bill, ExtraCharge } from "./types";

export interface BillInput {
  elecPrev: number;
  elecCurr: number;
  elecRate: number;
  waterPrev: number;
  waterCurr: number;
  waterRate: number;
  rent: number;
  extras: Pick<ExtraCharge, "amount">[];
  roundUtilities: boolean;
}

export interface BillComputation {
  elecUsed: number;
  elecRaw: number;
  elecCharge: number;
  waterUsed: number;
  waterRaw: number;
  waterCharge: number;
  extrasTotal: number;
  total: number;
}

const cents = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/**
 * Used = current reading − previous reading. Charge = used × rate.
 * Electricity and water are rounded to the nearest peso when asked.
 * Total due = rent + electricity + water + extra charges.
 */
export function computeBill(input: BillInput): BillComputation {
  const elecUsed = cents(input.elecCurr - input.elecPrev);
  const waterUsed = cents(input.waterCurr - input.waterPrev);
  const elecRaw = cents(elecUsed * input.elecRate);
  const waterRaw = cents(waterUsed * input.waterRate);
  const elecCharge = input.roundUtilities ? Math.round(elecRaw) : elecRaw;
  const waterCharge = input.roundUtilities ? Math.round(waterRaw) : waterRaw;
  const extrasTotal = cents(input.extras.reduce((sum, e) => sum + (e.amount || 0), 0));
  const total = cents(input.rent + elecCharge + waterCharge + extrasTotal);
  return { elecUsed, elecRaw, elecCharge, waterUsed, waterRaw, waterCharge, extrasTotal, total };
}

/** A bill form as typed: numbers are null while a box is empty. */
export interface BillDraft {
  tenantId: string;
  periodFrom: string;
  periodTo: string;
  elecPrev: number | null;
  elecCurr: number | null;
  elecRate: number | null;
  waterPrev: number | null;
  waterCurr: number | null;
  waterRate: number | null;
  rent: number | null;
  extras: { id: string; description: string; amount: number | null }[];
  roundUtilities: boolean;
}

export interface Issue {
  field: string;
  message: string;
  /** True when the box is simply still empty. */
  missing?: true;
}

/** The tenant's most recent other bill, by period end. */
export function lastBillFor(bills: Bill[], tenantId: string, excludeId?: string): Bill | null {
  let last: Bill | null = null;
  for (const b of bills) {
    if (b.tenantId !== tenantId || b.id === excludeId) continue;
    if (!last || b.periodTo > last.periodTo) last = b;
  }
  return last;
}

export function validateBill(
  draft: BillDraft,
  bills: Bill[],
  editingId?: string,
): { errors: Issue[]; warnings: Issue[] } {
  const errors: Issue[] = [];
  const warnings: Issue[] = [];
  const need = (field: string, value: number | null, label: string) => {
    if (value === null) errors.push({ field, message: `Please enter the ${label}.`, missing: true });
  };

  if (!draft.tenantId) errors.push({ field: "tenantId", message: "Please choose a tenant.", missing: true });
  if (!draft.periodFrom) errors.push({ field: "periodFrom", message: 'Please enter the "From" date.', missing: true });
  if (!draft.periodTo) errors.push({ field: "periodTo", message: 'Please enter the "To" date.', missing: true });
  need("elecPrev", draft.elecPrev, "previous electricity reading");
  need("elecCurr", draft.elecCurr, "current electricity reading");
  need("elecRate", draft.elecRate, "electricity rate");
  need("waterPrev", draft.waterPrev, "previous water reading");
  need("waterCurr", draft.waterCurr, "current water reading");
  need("waterRate", draft.waterRate, "water rate");
  need("rent", draft.rent, "rent");

  if (draft.periodFrom && draft.periodTo && draft.periodTo <= draft.periodFrom) {
    errors.push({ field: "periodTo", message: 'The "To" date must be after the "From" date.' });
  }
  if (draft.elecPrev !== null && draft.elecCurr !== null && draft.elecCurr < draft.elecPrev) {
    errors.push({
      field: "elecCurr",
      message: "The current electricity reading is lower than the previous reading.",
    });
  }
  if (draft.waterPrev !== null && draft.waterCurr !== null && draft.waterCurr < draft.waterPrev) {
    errors.push({
      field: "waterCurr",
      message: "The current water reading is lower than the previous reading.",
    });
  }
  if (draft.elecRate !== null && draft.elecRate <= 0) {
    errors.push({ field: "elecRate", message: "The electricity rate cannot be 0." });
  }
  if (draft.waterRate !== null && draft.waterRate <= 0) {
    errors.push({ field: "waterRate", message: "The water rate cannot be 0." });
  }

  const others = bills.filter((b) => b.tenantId === draft.tenantId && b.id !== editingId);
  if (draft.tenantId && draft.periodFrom && draft.periodTo) {
    const duplicate = others.some(
      (b) => b.periodFrom === draft.periodFrom && b.periodTo === draft.periodTo,
    );
    if (duplicate) {
      errors.push({
        field: "periodFrom",
        message: "This tenant already has a bill for exactly this period.",
      });
    } else if (draft.periodTo > draft.periodFrom) {
      const overlap = others.find(
        (b) => b.periodFrom < draft.periodTo && draft.periodFrom < b.periodTo,
      );
      if (overlap) {
        warnings.push({
          field: "periodFrom",
          message: `This period overlaps another bill (${fmtPeriod(overlap.periodFrom, overlap.periodTo)}).`,
        });
      }
    }
  }

  const last = draft.tenantId ? lastBillFor(bills, draft.tenantId, editingId) : null;
  if (last) {
    if (draft.elecPrev !== null && draft.elecPrev !== last.elecCurr) {
      warnings.push({
        field: "elecPrev",
        message: `The previous electricity reading (${num(draft.elecPrev)}) is different from the last bill's current reading (${num(last.elecCurr)}).`,
      });
    }
    if (draft.waterPrev !== null && draft.waterPrev !== last.waterCurr) {
      warnings.push({
        field: "waterPrev",
        message: `The previous water reading (${num(draft.waterPrev)}) is different from the last bill's current reading (${num(last.waterCurr)}).`,
      });
    }
    const lastElec = last.elecCurr - last.elecPrev;
    const lastWater = last.waterCurr - last.waterPrev;
    if (draft.elecPrev !== null && draft.elecCurr !== null && lastElec > 0) {
      if (draft.elecCurr - draft.elecPrev > lastElec * 2) {
        warnings.push({
          field: "elecCurr",
          message: "Electricity used is more than double the last bill. Please check the reading.",
        });
      }
    }
    if (draft.waterPrev !== null && draft.waterCurr !== null && lastWater > 0) {
      if (draft.waterCurr - draft.waterPrev > lastWater * 2) {
        warnings.push({
          field: "waterCurr",
          message: "Water used is more than double the last bill. Please check the reading.",
        });
      }
    }
  }

  draft.extras.forEach((e) => {
    if ((e.amount ?? 0) !== 0 && !e.description.trim()) {
      warnings.push({ field: `extra-${e.id}`, message: "An extra charge has no description." });
    }
  });

  return { errors, warnings };
}

export function draftToInput(draft: BillDraft): BillInput {
  return {
    elecPrev: draft.elecPrev ?? 0,
    elecCurr: draft.elecCurr ?? 0,
    elecRate: draft.elecRate ?? 0,
    waterPrev: draft.waterPrev ?? 0,
    waterCurr: draft.waterCurr ?? 0,
    waterRate: draft.waterRate ?? 0,
    rent: draft.rent ?? 0,
    extras: draft.extras.map((e) => ({ amount: e.amount ?? 0 })),
    roundUtilities: draft.roundUtilities,
  };
}

export const HOW_EN =
  "How it is computed: Used = Current reading − Previous reading. Charge = Used × Rate.";
export const HOW_TL =
  "Paano kinompute: Nagamit = Kasalukuyang reading − Nakaraang reading. Singil = Nagamit × Rate.";

/** Plain text version of a bill, for pasting into Messenger or SMS. */
export function billText(bill: Bill, businessName: string): string {
  const c = computeBill(bill);
  const lines = [
    businessName,
    "BILLING STATEMENT",
    `Tenant: ${bill.tenantName}`,
    `Unit: ${bill.unitName}`,
    `Period: ${fmtPeriod(bill.periodFrom, bill.periodTo)}`,
    "",
    `Rent: ${peso(bill.rent)}`,
    `Electricity: ${num(bill.elecCurr)} − ${num(bill.elecPrev)} = ${num(c.elecUsed)} kWh × ${peso(bill.elecRate)} = ${peso(bill.elecCharge)}`,
    `Water: ${num(bill.waterCurr)} − ${num(bill.waterPrev)} = ${num(c.waterUsed)} m³ × ${peso(bill.waterRate)} = ${peso(bill.waterCharge)}`,
    ...bill.extras.map((e) => `${e.description || "Extra charge"}: ${peso(e.amount)}`),
    "",
    `TOTAL DUE: ${peso(bill.total)}`,
    bill.status === "paid" ? `Status: PAID (${fmtDate(bill.paidDate)})` : "Status: UNPAID",
    "",
    HOW_EN,
    HOW_TL,
  ];
  return lines.join("\n");
}
