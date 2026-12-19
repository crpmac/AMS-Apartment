// Records are plain objects linked by id, so they map 1:1 to database tables later.

export interface Unit {
  id: string;
  name: string;
  defaultRent: number;
  notes: string;
  archived: boolean;
  createdAt: string;
}

export type TenantStatus = "active" | "moved_out";

export interface Tenant {
  id: string;
  name: string;
  unitId: string | null;
  contact: string;
  moveInDate: string;
  moveOutDate: string | null;
  monthlyRent: number;
  electricRate: number;
  waterRate: number;
  deposit: number;
  notes: string;
  status: TenantStatus;
  createdAt: string;
}

export interface ExtraCharge {
  id: string;
  description: string;
  amount: number;
}

export type BillStatus = "paid" | "unpaid";

export interface Bill {
  id: string;
  tenantId: string;
  unitId: string | null;
  /** Snapshots taken when the bill was issued; never updated afterwards. */
  tenantName: string;
  unitName: string;
  periodFrom: string;
  periodTo: string;
  elecPrev: number;
  elecCurr: number;
  elecRate: number;
  waterPrev: number;
  waterCurr: number;
  waterRate: number;
  rent: number;
  extras: ExtraCharge[];
  roundUtilities: boolean;
  elecCharge: number;
  waterCharge: number;
  total: number;
  status: BillStatus;
  paidDate: string | null;
  issuedDate: string;
  createdAt: string;
}

export const EXPENSE_CATEGORIES = [
  "Repairs",
  "Maintenance",
  "Main electric bill",
  "Main water bill",
  "Other",
] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export interface Expense {
  id: string;
  date: string;
  category: ExpenseCategory;
  /** null means the whole building. */
  unitId: string | null;
  description: string;
  amount: number;
}

export interface Settings {
  businessName: string;
  defaultElectricRate: number;
  defaultWaterRate: number;
  password: string;
  lastBackupAt: string | null;
  /** Kept for compatibility with existing saved data and backups. */
  isSample: boolean;
}

export interface AppData {
  version: 1;
  units: Unit[];
  tenants: Tenant[];
  bills: Bill[];
  expenses: Expense[];
  settings: Settings;
}

export const DEFAULT_PASSWORD = "1111";

export const DEFAULT_SETTINGS: Settings = {
  businessName: "AMS Apartment",
  defaultElectricRate: 12,
  defaultWaterRate: 35,
  password: DEFAULT_PASSWORD,
  lastBackupAt: null,
  isSample: false,
};

export function emptyData(settings: Settings = DEFAULT_SETTINGS): AppData {
  return { version: 1, units: [], tenants: [], bills: [], expenses: [], settings };
}
