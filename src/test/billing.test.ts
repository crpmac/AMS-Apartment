import { describe, expect, it } from "vitest";

import { checkData, setUnitArchived, unitDeleteBlocker, tenantDeleteBlocker, moveOutTenant, activeTenantOf } from "@/data/actions";
import { billText, computeBill, validateBill } from "@/data/billing";
import type { BillDraft } from "@/data/billing";
import { sampleData } from "@/data/sample";
import type { Bill } from "@/data/types";

const base = {
  elecPrev: 1000,
  elecCurr: 1120,
  elecRate: 12.35,
  waterPrev: 50,
  waterCurr: 58,
  waterRate: 35.2,
  rent: 5000,
  extras: [{ amount: 500 }, { amount: 150 }],
};

describe("bill computation", () => {
  it("charges used x rate, where used = current - previous", () => {
    const c = computeBill({ ...base, roundUtilities: false });
    expect(c.elecUsed).toBe(120);
    expect(c.elecCharge).toBe(1482);
    expect(c.waterUsed).toBe(8);
    expect(c.waterCharge).toBe(281.6);
  });

  it("rounds electricity and water to the nearest peso when asked", () => {
    const c = computeBill({ ...base, roundUtilities: true });
    expect(c.waterRaw).toBe(281.6);
    expect(c.waterCharge).toBe(282);
  });

  it("totals rent + electricity + water + extra charges", () => {
    expect(computeBill({ ...base, roundUtilities: true }).total).toBe(5000 + 1482 + 282 + 650);
    expect(computeBill({ ...base, roundUtilities: false }).total).toBe(7413.6);
  });
});

const previous: Bill = {
  id: "b1", tenantId: "t1", unitId: "u1", tenantName: "T", unitName: "U",
  periodFrom: "2026-10-01", periodTo: "2026-11-01",
  elecPrev: 900, elecCurr: 1000, elecRate: 12, waterPrev: 40, waterCurr: 50, waterRate: 35,
  rent: 5000, extras: [], roundUtilities: true, elecCharge: 1200, waterCharge: 350, total: 6550,
  status: "paid", paidDate: "2026-11-03", issuedDate: "2026-11-01", createdAt: "2026-11-01",
};

describe("bill text", () => {
  it("omits calculation notes from the shareable bill", () => {
    const text = billText(previous, "AMS Apartment");

    expect(text).not.toContain("How it is computed:");
    expect(text).not.toContain("Paano kinompute:");
  });
});

const draft: BillDraft = {
  tenantId: "t1", periodFrom: "2026-11-01", periodTo: "2026-12-01",
  elecPrev: 1000, elecCurr: 1100, elecRate: 12, waterPrev: 50, waterCurr: 60, waterRate: 35,
  rent: 5000, extras: [], roundUtilities: true,
};
const fields = (issues: { field: string }[]) => issues.map((i) => i.field);

describe("bill validation", () => {
  it("accepts a bill that continues from the last one", () => {
    expect(validateBill(draft, [previous])).toEqual({ errors: [], warnings: [] });
  });

  it("blocks missing fields, a lower current reading, a rate of 0 and a To date not after From", () => {
    const { errors } = validateBill(
      { ...draft, rent: null, elecCurr: 990, waterRate: 0, periodTo: "2026-11-01" },
      [previous],
    );
    expect(fields(errors)).toEqual(expect.arrayContaining(["rent", "elecCurr", "waterRate", "periodTo"]));
  });

  it("blocks a duplicate bill for the same tenant and period, but not when editing that bill", () => {
    const same = { ...draft, periodFrom: previous.periodFrom, periodTo: previous.periodTo, elecPrev: 900, elecCurr: 1000, waterPrev: 40, waterCurr: 50 };
    expect(fields(validateBill(same, [previous]).errors)).toContain("periodFrom");
    expect(validateBill(same, [previous], previous.id).errors).toEqual([]);
  });

  it("warns about overlap, a previous reading that differs, usage over double, and an unnamed extra", () => {
    const { errors, warnings } = validateBill(
      {
        ...draft,
        periodFrom: "2026-10-15",
        elecPrev: 1005,
        waterCurr: 71,
        extras: [{ id: "x", description: " ", amount: 200 }],
      },
      [previous],
    );
    expect(errors).toEqual([]);
    expect(fields(warnings)).toEqual(expect.arrayContaining(["periodFrom", "elecPrev", "waterCurr", "extra-x"]));
  });
});

describe("units and tenants", () => {
  const d = sampleData();

  it("does not allow deleting a unit with an active tenant or saved bills", () => {
    expect(unitDeleteBlocker(d, "unit-1")).toMatch(/Maria Santos/);
    expect(unitDeleteBlocker(d, "unit-3")).toMatch(/saved bill/);
    expect(unitDeleteBlocker({ ...d, bills: [] }, "unit-3")).toBeNull();
  });

  it("does not allow deleting a tenant with saved bills, and moving out frees the unit", () => {
    expect(tenantDeleteBlocker(d, "tenant-1")).not.toBeNull();
    const after = moveOutTenant(d, "tenant-1", "2026-12-19");
    expect(activeTenantOf(after, "unit-1")).toBeNull();
    expect(setUnitArchived(after, "unit-1", true).units[0]?.archived).toBe(true);
  });

  it("finds no problems in the sample data and flags a total that does not match", () => {
    expect(checkData(d)).toEqual([]);
    const broken = { ...d, bills: d.bills.map((b, i) => (i === 0 ? { ...b, total: b.total + 10 } : b)) };
    expect(checkData(broken)).toHaveLength(1);
  });

  it("reports duplicate bills for the same tenant and period", () => {
    const first = d.bills[0]!;
    const duplicate = { ...first, id: "duplicate-bill" };

    expect(checkData({ ...d, bills: [...d.bills, duplicate] })).toContain(
      `More than one bill exists for ${first.tenantName} (${first.periodFrom} to ${first.periodTo}).`,
    );
  });
});
