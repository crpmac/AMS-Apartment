import type { LastUsage } from "@/components/app/receipt";
import type { Bill } from "@/data/types";

/**
 * Usage of the tenant's bill just before `beforeDate` (or their latest bill when
 * no date is given), ignoring the bill being edited.
 */
export function lastUsageFor(
  bills: Bill[],
  tenantId: string,
  excludeId?: string,
  beforeDate?: string,
): LastUsage | null {
  let last: Bill | null = null;
  for (const b of bills) {
    if (b.tenantId !== tenantId || b.id === excludeId) continue;
    if (beforeDate && b.periodTo > beforeDate) continue;
    if (!last || b.periodTo > last.periodTo) last = b;
  }
  return last
    ? { elec: last.elecCurr - last.elecPrev, water: last.waterCurr - last.waterPrev }
    : null;
}
