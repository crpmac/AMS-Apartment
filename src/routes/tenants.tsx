import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { FilePlus2, LogOut, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import waving from "@/assets/cinna-wave.png";
import { BillList } from "@/components/app/bill-list";
import { useConfirm } from "@/components/app/confirm";
import { EmptyState, PageHeader, Panel, Pill } from "@/components/app/kit";
import { PaginationControls } from "@/components/app/pagination";
import { TenantFormDialog } from "@/components/app/tenant-form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { deleteTenant, moveOutTenant, tenantDeleteBlocker } from "@/data/actions";
import { fmtDate, peso, todayISO } from "@/data/format";
import { useStore } from "@/data/store";
import type { Tenant } from "@/data/types";
import { pageHead } from "@/lib/head";
import { usePaginatedItems } from "@/hooks/use-pagination";

export const Route = createFileRoute("/tenants")({
  head: () => pageHead("Tenants", "Your tenants, their units, rent and utility rates."),
  component: TenantsPage,
});

function TenantsPage() {
  const { data, mutate } = useStore();
  const confirm = useConfirm();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Tenant | null>(null);
  const [viewId, setViewId] = useState<string | null>(null);

  const unitName = (id: string | null) => data.units.find((u) => u.id === id)?.name ?? "—";
  const viewing = data.tenants.find((t) => t.id === viewId) ?? null;
  const tenants = [...data.tenants].sort(
    (a, b) => a.status.localeCompare(b.status) || a.name.localeCompare(b.name),
  );
  const tenantPages = usePaginatedItems(tenants);

  const openForm = (tenant: Tenant | null) => {
    setEditing(tenant);
    setFormOpen(true);
  };

  const moveOut = (tenant: Tenant) => {
    mutate((d) => moveOutTenant(d, tenant.id, todayISO()));
    toast.success(`${tenant.name} marked as moved out. ${unitName(tenant.unitId)} is now vacant.`);
  };

  const askMoveOut = async (tenant: Tenant) => {
    const ok = await confirm({
      title: `Mark ${tenant.name} as moved out?`,
      message: `${unitName(tenant.unitId)} will become vacant. Their bills stay in your history.`,
      confirmLabel: "Mark as moved out",
    });
    if (ok) moveOut(tenant);
  };

  const remove = async (tenant: Tenant) => {
    const blocker = tenantDeleteBlocker(data, tenant.id);
    if (blocker) {
      if (tenant.status === "moved_out") {
        await confirm({
          title: `${tenant.name} cannot be deleted`,
          message: `${blocker} They are already marked as moved out, so their unit is free.`,
          confirmLabel: "",
          cancelLabel: "OK",
          infoOnly: true,
        });
        return;
      }
      const ok = await confirm({
        title: `${tenant.name} cannot be deleted`,
        message: `${blocker} You can mark them as moved out instead: their unit becomes vacant and their bills are kept.`,
        confirmLabel: "Mark as moved out",
      });
      if (ok) moveOut(tenant);
      return;
    }
    const ok = await confirm({
      title: `Delete ${tenant.name}?`,
      message: "This tenant has no bills, so they can be removed for good.",
      confirmLabel: "Delete tenant",
      danger: true,
    });
    if (!ok) return;
    mutate((d) => deleteTenant(d, tenant.id));
    toast.success(`${tenant.name} deleted.`);
  };

  return (
    <>
      <PageHeader title="Tenants" description="Click a name to see the tenant's details and bills.">
        <Button size="lg" onClick={() => openForm(null)}>
          <Plus /> Add tenant
        </Button>
      </PageHeader>

      {tenants.length === 0 ? (
        <EmptyState image={waving} title="No tenants yet. Add your first tenant.">
          <Button size="lg" onClick={() => openForm(null)}>
            <Plus /> Add tenant
          </Button>
        </EmptyState>
      ) : (
        <Panel>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Unit</TableHead>
                <TableHead className="text-right">Monthly rent</TableHead>
                <TableHead className="text-right">Electric (₱/kWh)</TableHead>
                <TableHead className="text-right">Water (₱/m³)</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {tenantPages.items.map((t) => (
                <TableRow key={t.id}>
                  <TableCell>
                    <button
                      type="button"
                      className="cursor-pointer whitespace-nowrap text-left text-lg font-bold text-primary underline-offset-4 hover:underline"
                      onClick={() => setViewId(t.id)}
                    >
                      {t.name}
                    </button>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">{unitName(t.unitId)}</TableCell>
                  <TableCell className="text-right tabular-nums">{peso(t.monthlyRent)}</TableCell>
                  <TableCell className="text-right tabular-nums">{peso(t.electricRate)}</TableCell>
                  <TableCell className="text-right tabular-nums">{peso(t.waterRate)}</TableCell>
                  <TableCell>
                    {t.status === "active" ? <Pill tone="good">Active</Pill> : <Pill tone="muted">Moved out</Pill>}
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Button variant="outline" size="sm" aria-label={`Edit ${t.name}`} onClick={() => openForm(t)}>
                        <Pencil /> Edit
                      </Button>
                      {t.status === "active" ? (
                        <Button variant="outline" size="sm" aria-label={`Mark ${t.name} as moved out`} onClick={() => void askMoveOut(t)}>
                          <LogOut /> Move out
                        </Button>
                      ) : null}
                      <Button variant="outline" size="sm" className="text-destructive" aria-label={`Delete ${t.name}`} onClick={() => void remove(t)}>
                        <Trash2 />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <PaginationControls
            page={tenantPages.page}
            pageCount={tenantPages.pageCount}
            totalItems={tenantPages.totalItems}
            onPageChange={tenantPages.setPage}
          />
        </Panel>
      )}

      <TenantFormDialog open={formOpen} onOpenChange={setFormOpen} tenant={editing} />

      <Dialog open={viewing !== null} onOpenChange={(open) => !open && setViewId(null)}>
        <DialogContent className="max-w-3xl">
          {viewing ? (
            <>
              <DialogHeader>
                <DialogTitle>{viewing.name}</DialogTitle>
                <DialogDescription>
                  {unitName(viewing.unitId)} · {viewing.status === "active" ? "Active tenant" : `Moved out ${fmtDate(viewing.moveOutDate)}`}
                </DialogDescription>
              </DialogHeader>
              <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-base sm:grid-cols-3">
                {(
                  [
                    ["Contact number", viewing.contact || "—"],
                    ["Move-in date", fmtDate(viewing.moveInDate)],
                    ["Monthly rent", peso(viewing.monthlyRent)],
                    ["Electric rate", `${peso(viewing.electricRate)} per kWh`],
                    ["Water rate", `${peso(viewing.waterRate)} per m³`],
                    ["Deposit or advance", peso(viewing.deposit)],
                  ] as const
                ).map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-sm text-muted-foreground">{label}</dt>
                    <dd className="font-bold">{value}</dd>
                  </div>
                ))}
              </dl>
              {viewing.notes ? <p className="rounded-lg bg-muted px-3 py-2 text-base">{viewing.notes}</p> : null}
              <section>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <h3 className="text-lg font-bold">Bill history</h3>
                  {viewing.status === "active" ? (
                    <Button asChild variant="secondary" size="sm">
                      <Link to="/new-bill" search={{ tenant: viewing.id }}>
                        <FilePlus2 /> New bill for {viewing.name}
                      </Link>
                    </Button>
                  ) : null}
                </div>
                <BillList bills={data.bills.filter((b) => b.tenantId === viewing.id)} />
              </section>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
