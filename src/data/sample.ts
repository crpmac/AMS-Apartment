import { addDays, format, parseISO } from "date-fns";

import { computeBill } from "./billing";
import { firstOfMonthISO } from "./format";
import { DEFAULT_SETTINGS } from "./types";
import type { AppData, Bill, Settings, Tenant, Unit } from "./types";

const plus = (iso: string, days: number) => format(addDays(parseISO(iso), days), "yyyy-MM-dd");

/** Realistic example records so the app is not empty the first time it opens. */
export function sampleData(settings: Settings = DEFAULT_SETTINGS): AppData {
  const m0 = firstOfMonthISO(0);
  const m1 = firstOfMonthISO(-1);
  const m2 = firstOfMonthISO(-2);
  const m3 = firstOfMonthISO(-3);

  const units: Unit[] = [
    { id: "unit-1", name: "Room 1", defaultRent: 5500, notes: "Ground floor, near the gate", archived: false, createdAt: m3 },
    { id: "unit-2", name: "Room 2", defaultRent: 6000, notes: "Ground floor, with own sink", archived: false, createdAt: m3 },
    { id: "unit-3", name: "Unit 2A", defaultRent: 7500, notes: "Second floor, with balcony", archived: false, createdAt: m3 },
  ];

  const tenant = (
    id: string,
    name: string,
    unitId: string,
    contact: string,
    rent: number,
    extra: Partial<Tenant> = {},
  ): Tenant => ({
    id,
    name,
    unitId,
    contact,
    moveInDate: m3,
    moveOutDate: null,
    monthlyRent: rent,
    electricRate: 12,
    waterRate: 35,
    deposit: rent,
    notes: "",
    status: "active",
    createdAt: m3,
    ...extra,
  });

  const tenants: Tenant[] = [
    tenant("tenant-1", "Maria Santos", "unit-1", "0917 555 0101", 5500),
    tenant("tenant-2", "Jun Dela Cruz", "unit-2", "0918 555 0202", 6000, { notes: "Pays through GCash" }),
    tenant("tenant-3", "Ana Reyes", "unit-3", "0920 555 0303", 7500, {
      status: "moved_out",
      moveOutDate: m2,
      notes: "Moved back to the province",
    }),
  ];

  const bill = (
    id: string,
    t: Tenant,
    from: string,
    to: string,
    elec: [number, number],
    water: [number, number],
    paidDate: string | null,
    extras: Bill["extras"] = [],
  ): Bill => {
    const input = {
      elecPrev: elec[0],
      elecCurr: elec[1],
      elecRate: t.electricRate,
      waterPrev: water[0],
      waterCurr: water[1],
      waterRate: t.waterRate,
      rent: t.monthlyRent,
      extras,
      roundUtilities: true,
    };
    const c = computeBill(input);
    return {
      id,
      tenantId: t.id,
      unitId: t.unitId,
      tenantName: t.name,
      unitName: units.find((u) => u.id === t.unitId)?.name ?? "",
      periodFrom: from,
      periodTo: to,
      ...input,
      elecCharge: c.elecCharge,
      waterCharge: c.waterCharge,
      total: c.total,
      status: paidDate ? "paid" : "unpaid",
      paidDate,
      issuedDate: to,
      createdAt: to,
    };
  };

  const [maria, jun, ana] = tenants as [Tenant, Tenant, Tenant];
  const internet = (id: string) => [{ id, description: "Internet", amount: 500 }];

  return {
    version: 1,
    units,
    tenants,
    bills: [
      bill("bill-1", ana, m3, m2, [2210, 2298], [118, 126], plus(m2, 2)),
      bill("bill-2", maria, m2, m1, [1130, 1242.5], [84, 93], plus(m1, 4)),
      bill("bill-3", jun, m2, m1, [3405, 3541], [201, 212], plus(m1, 6), internet("x-1")),
      bill("bill-4", maria, m1, m0, [1242.5, 1367], [93, 103.5], null),
      bill("bill-5", jun, m1, m0, [3541, 3668], [212, 222], m0, internet("x-2")),
    ],
    expenses: [
      { id: "exp-1", date: plus(m1, 9), category: "Repairs", unitId: "unit-1", description: "Fixed leaking faucet", amount: 350 },
      { id: "exp-2", date: plus(m1, 14), category: "Main water bill", unitId: null, description: "Water district bill", amount: 1280 },
      { id: "exp-3", date: m0, category: "Main electric bill", unitId: null, description: "Electric company bill", amount: 4850 },
      { id: "exp-4", date: m0, category: "Maintenance", unitId: null, description: "Hallway light bulbs", amount: 280 },
    ],
    settings: { ...settings, isSample: true },
  };
}
