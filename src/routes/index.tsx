import { createFileRoute, Link } from "@tanstack/react-router";
import { Banknote, Building2, CircleCheck, FilePlus2, HandCoins, PiggyBank, TriangleAlert, Wallet } from "lucide-react";
import { toast } from "sonner";

import waving from "@/assets/cinna-wave.png";
import { useConfirm } from "@/components/app/confirm";
import { Panel, PanelTitle, StatCard } from "@/components/app/kit";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { activeTenantOf, clearAll, setBillPaid } from "@/data/actions";
import { currentMonthKey, daysSince, fmtMonth, fmtPeriod, monthKey, peso, todayISO } from "@/data/format";
import { useStore } from "@/data/store";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/")({
  head: () => pageHead("Dashboard", "Unpaid bills, money collected, expenses and occupancy at a glance."),
  component: Dashboard,
});

function Dashboard() {
  const { data, mutate } = useStore();
  const confirm = useConfirm();
  const month = currentMonthKey();

  const unpaidBills = data.bills
    .filter((b) => b.status === "unpaid")
    .sort((a, b) => a.periodTo.localeCompare(b.periodTo));
  const unpaid = unpaidBills.reduce((s, b) => s + b.total, 0);
  const collected = data.bills
    .filter((b) => b.status === "paid" && monthKey(b.paidDate) === month)
    .reduce((s, b) => s + b.total, 0);
  const expenses = data.expenses.filter((e) => monthKey(e.date) === month).reduce((s, e) => s + e.amount, 0);
  const net = collected - expenses;
  const units = data.units.filter((u) => !u.archived);
  const occupied = units.filter((u) => activeTenantOf(data, u.id)).length;

  const last = data.settings.lastBackupAt;
  const needsBackup = !last || daysSince(last) >= 14;
  const hasRecords = data.units.length + data.tenants.length + data.bills.length + data.expenses.length > 0;

  const clearSample = async () => {
    const ok = await confirm({
      title: "Clear the sample data?",
      message: "All the example units, tenants, bills and expenses will be removed so you can start with your own.",
      confirmLabel: "Clear sample data",
      danger: true,
    });
    if (!ok) return;
    mutate(clearAll);
    toast.success("Sample data cleared. You can start adding your own.");
  };

  return (
    <div className="grid gap-5">
      <section className="flex flex-wrap items-center gap-4 rounded-3xl border bg-sky p-5 shadow-soft">
        <img src={waving} alt="" className="h-24 w-auto shrink-0" />
        <div className="min-w-0 flex-1">
          <h1 className="text-3xl font-extrabold text-foreground">Dashboard</h1>
          <p className="text-lg text-muted-foreground">Here is how your apartment is doing in {fmtMonth(month)}.</p>
        </div>
        <Button asChild size="lg">
          <Link to="/new-bill">
            <FilePlus2 /> Create new bill
          </Link>
        </Button>
      </section>

      {data.settings.isSample ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-primary-soft px-4 py-3 text-secondary-foreground">
          <p className="text-base font-semibold">
            You are looking at sample data, so you can see how the app works.
          </p>
          <Button variant="outline" onClick={() => void clearSample()}>
            Clear sample data
          </Button>
        </div>
      ) : null}

      {needsBackup && hasRecords ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warning-border bg-warning px-4 py-3 text-warning-foreground">
          <p className="flex items-center gap-2 text-base font-semibold">
            <TriangleAlert className="size-5 shrink-0" />
            {last
              ? `Your last backup was ${daysSince(last)} days ago. Please save a new backup file.`
              : "You have not saved a backup file yet. A backup keeps your records safe."}
          </p>
          <Button asChild variant="outline">
            <Link to="/settings">Go to backup</Link>
          </Button>
        </div>
      ) : null}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <StatCard label="Total unpaid" value={peso(unpaid)} tone={unpaid > 0 ? "bad" : "default"} note={`${unpaidBills.length} unpaid ${unpaidBills.length === 1 ? "bill" : "bills"}`} icon={<HandCoins />} />
        <StatCard label="Collected this month" value={peso(collected)} tone="good" icon={<Banknote />} />
        <StatCard label="Expenses this month" value={peso(expenses)} icon={<Wallet />} />
        <StatCard label="Net income this month" value={peso(net)} tone={net < 0 ? "bad" : "good"} note="Collected − expenses" icon={<PiggyBank />} />
        <StatCard label="Occupancy" value={`${occupied} of ${units.length}`} note={units.length === 1 ? "unit occupied" : "units occupied"} icon={<Building2 />} />
      </div>

      <Panel>
        <PanelTitle>Unpaid bills</PanelTitle>
        {unpaidBills.length === 0 ? (
          <p className="flex items-center gap-2 py-4 text-lg font-semibold text-success-foreground">
            <CircleCheck className="size-5" />
            {data.bills.length === 0 ? "No bills yet. Create your first bill." : "Everything is paid. Nothing to collect."}
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tenant</TableHead>
                <TableHead>Unit</TableHead>
                <TableHead>Period</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {unpaidBills.map((b) => (
                <TableRow key={b.id}>
                  <TableCell className="font-bold">
                    <Link to="/new-bill" search={{ edit: b.id }} className="text-primary underline-offset-4 hover:underline">
                      {b.tenantName}
                    </Link>
                  </TableCell>
                  <TableCell>{b.unitName}</TableCell>
                  <TableCell>{fmtPeriod(b.periodFrom, b.periodTo)}</TableCell>
                  <TableCell className="text-right font-extrabold tabular-nums">{peso(b.total)}</TableCell>
                  <TableCell className="text-right">
                    <Button
                      aria-label={`Mark paid: ${b.tenantName}`}
                      onClick={() => {
                        mutate((d) => setBillPaid(d, b.id, true, todayISO()));
                        toast.success(`${b.tenantName}'s bill marked as paid.`);
                      }}
                    >
                      <CircleCheck /> Mark paid
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Panel>
    </div>
  );
}
