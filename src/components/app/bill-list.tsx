import { Link } from "@tanstack/react-router";

import { PaidToggle } from "@/components/app/paid-toggle";
import { PaginationControls } from "@/components/app/pagination";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { fmtPeriod, peso } from "@/data/format";
import type { Bill } from "@/data/types";
import { usePaginatedItems } from "@/hooks/use-pagination";

/** A short bill history, used in the unit and tenant windows. */
export function BillList({ bills, showTenant }: { bills: Bill[]; showTenant?: boolean }) {
  if (bills.length === 0) return <p className="text-base text-muted-foreground">No bills yet.</p>;
  const sorted = [...bills].sort((a, b) => b.periodTo.localeCompare(a.periodTo));
  return (
    <BillHistory bills={sorted} showTenant={showTenant ?? false} />
  );
}

function BillHistory({ bills, showTenant }: { bills: Bill[]; showTenant?: boolean }) {
  const pages = usePaginatedItems(bills);
  return (
    <div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Period</TableHead>
            {showTenant ? <TableHead>Tenant</TableHead> : null}
            <TableHead className="text-right">Total</TableHead>
            <TableHead>Status</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {pages.items.map((b) => (
            <TableRow key={b.id}>
              <TableCell>
                <Link to="/new-bill" search={{ edit: b.id }} className="font-semibold text-primary underline-offset-4 hover:underline">
                  {fmtPeriod(b.periodFrom, b.periodTo)}
                </Link>
              </TableCell>
              {showTenant ? <TableCell>{b.tenantName}</TableCell> : null}
              <TableCell className="text-right font-bold tabular-nums">{peso(b.total)}</TableCell>
              <TableCell>
                <PaidToggle bill={b} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <PaginationControls
        page={pages.page}
        pageCount={pages.pageCount}
        totalItems={pages.totalItems}
        onPageChange={pages.setPage}
      />
    </div>
  );
}
