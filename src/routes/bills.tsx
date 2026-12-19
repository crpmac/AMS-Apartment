import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronDown, Copy, FileDown, FilePlus2, Pencil, Printer, Trash2 } from "lucide-react";
import { toast } from "sonner";

import napping from "@/assets/cinna-sleep.png";
import { useConfirm } from "@/components/app/confirm";
import { Choice, copyText, EmptyState, PageHeader, Panel, StatCard } from "@/components/app/kit";
import { useOutput } from "@/components/app/output";
import { PaginationControls } from "@/components/app/pagination";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PaidToggle } from "@/components/app/paid-toggle";
import { deleteBill } from "@/data/actions";
import { billText } from "@/data/billing";
import { fmtDate, fmtPeriod, monthKey, peso } from "@/data/format";
import { useStore } from "@/data/store";
import type { Bill } from "@/data/types";
import { pageHead } from "@/lib/head";
import { usePaginatedItems } from "@/hooks/use-pagination";

interface Search {
  tenant?: string;
  unit?: string;
  month?: string;
}

export const Route = createFileRoute("/bills")({
  validateSearch: (search: Record<string, unknown>): Search => {
    const out: Search = {};
    const tenant = search["tenant"];
    const unit = search["unit"];
    const month = search["month"];
    if (typeof tenant === "string" && tenant) out.tenant = tenant;
    if (typeof unit === "string" && unit) out.unit = unit;
    if (typeof month === "string" && month) out.month = month;
    return out;
  },
  head: () => pageHead("Bills", "Every saved bill, with paid and unpaid totals."),
  component: BillsPage,
});

function BillsPage() {
  const { data, mutate } = useStore();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const confirm = useConfirm();
  const output = useOutput();

  const setFilter = (key: keyof Search, value: string) =>
    void navigate({
      to: ".",
      search: (prev) => {
        const next = { ...prev };
        if (value && value !== "all") next[key] = value;
        else delete next[key];
        return next;
      },
    });

  const bills = data.bills
    .filter((b) => !search.tenant || b.tenantId === search.tenant)
    .filter((b) => !search.unit || b.unitId === search.unit)
    .filter((b) => !search.month || monthKey(b.periodTo) === search.month || monthKey(b.periodFrom) === search.month)
    .sort((a, b) => b.periodTo.localeCompare(a.periodTo) || a.tenantName.localeCompare(b.tenantName));
  const billPages = usePaginatedItems(
    bills,
    `${search.tenant ?? ""}|${search.unit ?? ""}|${search.month ?? ""}`,
  );

  const unpaid = bills.filter((b) => b.status === "unpaid").reduce((s, b) => s + b.total, 0);
  const collected = bills.filter((b) => b.status === "paid").reduce((s, b) => s + b.total, 0);
  const filtered = Boolean(search.tenant || search.unit || search.month);

  const remove = async (bill: Bill) => {
    const ok = await confirm({
      title: "Delete this bill?",
      message: `The bill for ${bill.tenantName} (${fmtPeriod(bill.periodFrom, bill.periodTo)}, ${peso(bill.total)}) will be removed for good.`,
      confirmLabel: "Delete bill",
      danger: true,
    });
    if (!ok) return;
    mutate((d) => deleteBill(d, bill.id));
    toast.success("Bill deleted.");
  };

  return (
    <>
      <PageHeader title="Bills" description="All the bills you have saved.">
        <Button asChild size="lg">
          <Link to="/new-bill">
            <FilePlus2 /> Create new bill
          </Link>
        </Button>
      </PageHeader>

      {data.bills.length === 0 ? (
        <EmptyState image={napping} title="No bills yet. Create your first bill.">
          <Button asChild size="lg">
            <Link to="/new-bill">Create new bill</Link>
          </Button>
        </EmptyState>
      ) : (
        <div className="grid gap-5">
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Unpaid total" value={peso(unpaid)} tone={unpaid > 0 ? "bad" : "default"} />
            <StatCard label="Collected total" value={peso(collected)} tone="good" />
            <StatCard label="Number of bills" value={String(bills.length)} />
          </div>

          <Panel>
            <div className="mb-4 grid gap-3 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end">
              <div className="grid gap-1.5">
                <Label htmlFor="filter-tenant">Tenant</Label>
                <Choice
                  id="filter-tenant"
                  value={search.tenant ?? "all"}
                  onChange={(v) => setFilter("tenant", v)}
                  options={[{ value: "all", label: "All tenants" }, ...data.tenants.map((t) => ({ value: t.id, label: t.name }))]}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="filter-unit">Unit</Label>
                <Choice
                  id="filter-unit"
                  value={search.unit ?? "all"}
                  onChange={(v) => setFilter("unit", v)}
                  options={[{ value: "all", label: "All units" }, ...data.units.map((u) => ({ value: u.id, label: u.name }))]}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="filter-month">Month</Label>
                <Input id="filter-month" type="month" value={search.month ?? ""} onChange={(e) => setFilter("month", e.target.value)} />
              </div>
              <Button variant="ghost" disabled={!filtered} onClick={() => void navigate({ to: ".", search: {} })}>
                Show all
              </Button>
            </div>

            {bills.length === 0 ? (
              <p className="py-8 text-center text-lg text-muted-foreground">No bills match these filters.</p>
            ) : (
              <Table className="[&_td]:px-2 [&_th]:px-2">
                <TableHeader>
                  <TableRow>
                    <TableHead>Period</TableHead>
                    <TableHead>Tenant</TableHead>
                    <TableHead>Unit</TableHead>
                    <TableHead className="text-right">Electricity</TableHead>
                    <TableHead className="text-right">Water</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {billPages.items.map((b) => (
                    <TableRow key={b.id}>
                      <TableCell className="whitespace-nowrap">
                        <Link
                          to="/new-bill"
                          search={{ edit: b.id }}
                          className="font-semibold text-primary underline-offset-4 hover:underline"
                        >
                          {fmtPeriod(b.periodFrom, b.periodTo)}
                        </Link>
                      </TableCell>
                      <TableCell className="whitespace-nowrap font-bold">{b.tenantName}</TableCell>
                      <TableCell className="whitespace-nowrap">{b.unitName}</TableCell>
                      <TableCell className="text-right tabular-nums">{peso(b.elecCharge)}</TableCell>
                      <TableCell className="text-right tabular-nums">{peso(b.waterCharge)}</TableCell>
                      <TableCell className="text-right font-extrabold tabular-nums">{peso(b.total)}</TableCell>
                      <TableCell>
                        <PaidToggle bill={b} />
                        {b.paidDate ? <p className="mt-1 text-xs text-muted-foreground">{fmtDate(b.paidDate)}</p> : null}
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-end gap-1">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="outline" size="sm" aria-label={`Actions for ${b.tenantName}`}>
                                Actions <ChevronDown />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="min-w-56">
                              <DropdownMenuItem asChild>
                                <Link to="/new-bill" search={{ edit: b.id }}>
                                  <Pencil /> Open / Edit
                                </Link>
                              </DropdownMenuItem>
                              <DropdownMenuItem onSelect={() => void output.pdfBill(b)}>
                                <FileDown /> Save as PDF
                              </DropdownMenuItem>
                              <DropdownMenuItem onSelect={() => void output.printBill(b)}>
                                <Printer /> Print
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onSelect={async () => {
                                  const ok = await copyText(billText(b, data.settings.businessName));
                                  if (ok) toast.success("Bill text copied.");
                                  else toast.error("Could not copy the bill text.");
                                }}
                              >
                                <Copy /> Copy bill text
                              </DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem className="text-destructive focus:text-destructive" onSelect={() => void remove(b)}>
                                <Trash2 /> Delete bill
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
            {bills.length > 0 ? (
              <PaginationControls
                page={billPages.page}
                pageCount={billPages.pageCount}
                totalItems={billPages.totalItems}
                onPageChange={billPages.setPage}
              />
            ) : null}
          </Panel>
        </div>
      )}
    </>
  );
}
