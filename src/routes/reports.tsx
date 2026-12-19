import { createFileRoute } from "@tanstack/react-router";
import { Download, Printer } from "lucide-react";
import { toast } from "sonner";

import { downloadFile, PageHeader, Panel, PanelTitle, StatCard } from "@/components/app/kit";
import { useOutput } from "@/components/app/output";
import { PaginationControls } from "@/components/app/pagination";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { billsCsv, expensesCsv } from "@/data/csv";
import { currentMonthKey, fmtDate, fmtMonth, fmtPeriod, monthKey, peso, todayISO } from "@/data/format";
import { useStore } from "@/data/store";
import type { Bill } from "@/data/types";
import { pageHead } from "@/lib/head";
import { usePaginatedItems } from "@/hooks/use-pagination";

interface Search {
  month?: string;
}

export const Route = createFileRoute("/reports")({
  validateSearch: (search: Record<string, unknown>): Search => {
    const month = search["month"];
    return typeof month === "string" && month ? { month } : {};
  },
  head: () => pageHead("Reports", "Monthly income and expenses, per unit, plus an unpaid list to print."),
  component: ReportsPage,
});

const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);

function UnpaidSheet({ bills, businessName }: { bills: Bill[]; businessName: string }) {
  return (
    <div className="p-8 text-foreground">
      <h1 className="text-2xl font-extrabold text-primary">{businessName}</h1>
      <p className="text-lg font-bold">Unpaid bills as of {fmtDate(todayISO())}</p>
      <table className="mt-4 w-full border-collapse text-base">
        <thead>
          <tr className="border-b-2 border-primary text-left">
            <th className="py-2">Tenant</th>
            <th className="py-2">Unit</th>
            <th className="py-2">Period</th>
            <th className="py-2 text-right">Amount</th>
          </tr>
        </thead>
        <tbody>
          {bills.map((b) => (
            <tr key={b.id} className="border-b">
              <td className="py-2 font-bold">{b.tenantName}</td>
              <td className="py-2">{b.unitName}</td>
              <td className="py-2">{fmtPeriod(b.periodFrom, b.periodTo)}</td>
              <td className="py-2 text-right tabular-nums">{peso(b.total)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={3} className="py-2 text-lg font-extrabold">Total unpaid</td>
            <td className="py-2 text-right text-lg font-extrabold tabular-nums">{peso(sum(bills.map((b) => b.total)))}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

function ReportsPage() {
  const { data } = useStore();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const output = useOutput();
  const month = search.month ?? currentMonthKey();

  const issued = data.bills.filter((b) => monthKey(b.issuedDate) === month);
  const paidInMonth = data.bills.filter((b) => b.status === "paid" && monthKey(b.paidDate) === month);
  const monthExpenses = data.expenses.filter((e) => monthKey(e.date) === month);
  const collected = sum(paidInMonth.map((b) => b.total));
  const unpaidIssued = sum(issued.filter((b) => b.status === "unpaid").map((b) => b.total));
  const expenses = sum(monthExpenses.map((e) => e.amount));

  const rows = [
    ...data.units.map((u) => ({ id: u.id as string | null, name: u.archived ? `${u.name} (archived)` : u.name })),
    { id: null, name: "Whole building" },
  ]
    .map((row) => {
      const billed = sum(issued.filter((b) => b.unitId === row.id).map((b) => b.total));
      const income = sum(paidInMonth.filter((b) => b.unitId === row.id).map((b) => b.total));
      const spent = sum(monthExpenses.filter((e) => e.unitId === row.id).map((e) => e.amount));
      return { ...row, billed, income, spent, net: income - spent };
    })
    .filter((row) => row.id !== null || row.billed + row.income + row.spent > 0);

  const allUnpaid = data.bills
    .filter((b) => b.status === "unpaid")
    .sort((a, b) => a.periodTo.localeCompare(b.periodTo));
  const rowPages = usePaginatedItems(rows, month);
  const unpaidPages = usePaginatedItems(allUnpaid);

  return (
    <>
      <PageHeader title="Reports" description={`Summary for ${fmtMonth(month)}.`}>
        <div className="grid gap-1.5">
          <Label htmlFor="report-month">Month</Label>
          <Input
            id="report-month"
            type="month"
            className="w-52"
            value={month}
            onChange={(e) => void navigate({ to: ".", search: e.target.value ? { month: e.target.value } : {} })}
          />
        </div>
      </PageHeader>

      <div className="grid gap-5">
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          <StatCard label="Bills issued" value={String(issued.length)} note={peso(sum(issued.map((b) => b.total)))} />
          <StatCard label="Collected" value={peso(collected)} tone="good" />
          <StatCard label="Unpaid" value={peso(unpaidIssued)} tone={unpaidIssued > 0 ? "bad" : "default"} note="From bills issued this month" />
          <StatCard label="Expenses" value={peso(expenses)} />
          <StatCard label="Net income" value={peso(collected - expenses)} tone={collected - expenses < 0 ? "bad" : "good"} note="Collected − expenses" />
        </div>

        <Panel>
          <PanelTitle>Income and expenses per unit — {fmtMonth(month)}</PanelTitle>
          {rows.length === 0 ? (
            <p className="text-base text-muted-foreground">No units yet. Add your first unit.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Unit</TableHead>
                  <TableHead className="text-right">Billed</TableHead>
                  <TableHead className="text-right">Collected</TableHead>
                  <TableHead className="text-right">Expenses</TableHead>
                  <TableHead className="text-right">Net</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rowPages.items.map((r) => (
                  <TableRow key={r.id ?? "building"}>
                    <TableCell className="font-bold">{r.name}</TableCell>
                    <TableCell className="text-right tabular-nums">{peso(r.billed)}</TableCell>
                    <TableCell className="text-right tabular-nums">{peso(r.income)}</TableCell>
                    <TableCell className="text-right tabular-nums">{peso(r.spent)}</TableCell>
                    <TableCell className={`text-right font-extrabold tabular-nums ${r.net < 0 ? "text-destructive" : ""}`}>{peso(r.net)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
              <TableFooter>
                <TableRow>
                  <TableCell className="font-extrabold">Total</TableCell>
                  <TableCell className="text-right font-bold tabular-nums">{peso(sum(rows.map((r) => r.billed)))}</TableCell>
                  <TableCell className="text-right font-bold tabular-nums">{peso(collected)}</TableCell>
                  <TableCell className="text-right font-bold tabular-nums">{peso(expenses)}</TableCell>
                  <TableCell className="text-right font-extrabold tabular-nums">{peso(collected - expenses)}</TableCell>
                </TableRow>
              </TableFooter>
            </Table>
          )}
          {rows.length > 0 ? (
            <PaginationControls
              page={rowPages.page}
              pageCount={rowPages.pageCount}
              totalItems={rowPages.totalItems}
              onPageChange={rowPages.setPage}
            />
          ) : null}
        </Panel>

        <Panel>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xl font-bold">All unpaid bills</h2>
            <Button
              variant="outline"
              disabled={allUnpaid.length === 0}
              onClick={() => void output.print(<UnpaidSheet bills={allUnpaid} businessName={data.settings.businessName} />)}
            >
              <Printer /> Print unpaid list
            </Button>
          </div>
          {allUnpaid.length === 0 ? (
            <p className="text-base text-muted-foreground">No unpaid bills. Everything is paid.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tenant</TableHead>
                  <TableHead>Unit</TableHead>
                  <TableHead>Period</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {unpaidPages.items.map((b) => (
                  <TableRow key={b.id}>
                    <TableCell className="font-bold">{b.tenantName}</TableCell>
                    <TableCell>{b.unitName}</TableCell>
                    <TableCell>{fmtPeriod(b.periodFrom, b.periodTo)}</TableCell>
                    <TableCell className="text-right font-extrabold tabular-nums">{peso(b.total)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          {allUnpaid.length > 0 ? (
            <PaginationControls
              page={unpaidPages.page}
              pageCount={unpaidPages.pageCount}
              totalItems={unpaidPages.totalItems}
              onPageChange={unpaidPages.setPage}
            />
          ) : null}
        </Panel>

        <Panel>
          <PanelTitle>Export to CSV</PanelTitle>
          <p className="mb-3 text-base text-muted-foreground">
            A CSV file opens in Excel. It includes all your records, not only this month.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              disabled={data.bills.length === 0}
              onClick={() => {
                downloadFile(billsCsv(data.bills), `ams-bills-${todayISO()}.csv`, "text/csv;charset=utf-8");
                toast.success("Bills exported to your Downloads folder.");
              }}
            >
              <Download /> Export bills to CSV
            </Button>
            <Button
              variant="outline"
              disabled={data.expenses.length === 0}
              onClick={() => {
                downloadFile(expensesCsv(data.expenses, data.units), `ams-expenses-${todayISO()}.csv`, "text/csv;charset=utf-8");
                toast.success("Expenses exported to your Downloads folder.");
              }}
            >
              <Download /> Export expenses to CSV
            </Button>
          </div>
        </Panel>
      </div>
    </>
  );
}
