import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Archive, ArchiveRestore, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import sitting from "@/assets/cinna-sit.png";
import { BillList } from "@/components/app/bill-list";
import { useConfirm } from "@/components/app/confirm";
import { EmptyState, PageHeader, Pill } from "@/components/app/kit";
import { PaginationControls } from "@/components/app/pagination";
import { UnitFormDialog } from "@/components/app/unit-form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { activeTenantOf, deleteUnit, setUnitArchived, unitDeleteBlocker } from "@/data/actions";
import { fmtDate, peso } from "@/data/format";
import { useStore } from "@/data/store";
import type { Unit } from "@/data/types";
import { pageHead } from "@/lib/head";
import { usePaginatedItems } from "@/hooks/use-pagination";

export const Route = createFileRoute("/units")({
  head: () => pageHead("Units", "The rooms and apartments you rent out, and who lives in each."),
  component: UnitsPage,
});

function UnitsPage() {
  const { data, mutate } = useStore();
  const confirm = useConfirm();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Unit | null>(null);
  const [viewId, setViewId] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);

  const active = data.units.filter((u) => !u.archived);
  const archived = data.units.filter((u) => u.archived);
  const activePages = usePaginatedItems(active);
  const archivedPages = usePaginatedItems(archived, showArchived ? "shown" : "hidden");
  const viewing = data.units.find((u) => u.id === viewId) ?? null;

  const openForm = (unit: Unit | null) => {
    setEditing(unit);
    setFormOpen(true);
  };

  const archive = (unit: Unit) => {
    mutate((d) => setUnitArchived(d, unit.id, true));
    toast.success(`${unit.name} archived. You can restore it any time.`);
  };

  const remove = async (unit: Unit) => {
    const tenant = activeTenantOf(data, unit.id);
    const blocker = unitDeleteBlocker(data, unit.id);
    if (tenant) {
      await confirm({
        title: `${unit.name} cannot be deleted`,
        message: `${blocker} Mark the tenant as moved out first, on the Tenants page.`,
        confirmLabel: "",
        cancelLabel: "OK",
        infoOnly: true,
      });
      return;
    }
    if (blocker) {
      const ok = await confirm({
        title: `${unit.name} cannot be deleted`,
        message: `${blocker} You can archive it instead: it is hidden from your lists and from new tenants, but stays in your bill history.`,
        confirmLabel: "Archive unit",
      });
      if (ok) archive(unit);
      return;
    }
    const ok = await confirm({
      title: `Delete ${unit.name}?`,
      message: "This unit has no tenant and no bills, so it can be removed for good.",
      confirmLabel: "Delete unit",
      danger: true,
    });
    if (!ok) return;
    mutate((d) => deleteUnit(d, unit.id));
    toast.success(`${unit.name} deleted.`);
  };

  const card = (unit: Unit) => {
    const tenant = activeTenantOf(data, unit.id);
    return (
      <li key={unit.id} className="flex flex-col rounded-2xl border bg-card shadow-soft">
        <button
          type="button"
          className="flex-1 cursor-pointer rounded-t-2xl p-5 text-left transition-colors hover:bg-accent/60 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
          aria-label={`View ${unit.name}`}
          onClick={() => setViewId(unit.id)}
        >
          <div className="flex items-start justify-between gap-2">
            <h2 className="text-2xl font-extrabold">{unit.name}</h2>
            {unit.archived ? <Pill tone="muted">Archived</Pill> : tenant ? <Pill tone="info">Occupied</Pill> : <Pill tone="good">Vacant</Pill>}
          </div>
          <p className="mt-1 text-lg font-bold tabular-nums text-primary">{peso(unit.defaultRent)} <span className="text-sm font-semibold text-muted-foreground">per month</span></p>
          <p className="mt-2 text-base">
            <span className="text-muted-foreground">Tenant: </span>
            <b>{tenant?.name ?? "None"}</b>
          </p>
          {unit.notes ? <p className="mt-1 text-sm text-muted-foreground">{unit.notes}</p> : null}
        </button>
        <div className="flex gap-2 border-t p-3">
          <Button variant="outline" size="sm" onClick={() => openForm(unit)} aria-label={`Edit ${unit.name}`}>
            <Pencil /> Edit
          </Button>
          {unit.archived ? (
            <Button
              variant="outline"
              size="sm"
              aria-label={`Restore ${unit.name}`}
              onClick={() => {
                mutate((d) => setUnitArchived(d, unit.id, false));
                toast.success(`${unit.name} restored.`);
              }}
            >
              <ArchiveRestore /> Restore
            </Button>
          ) : null}
          <Button variant="outline" size="sm" className="ml-auto text-destructive" onClick={() => void remove(unit)} aria-label={`Delete ${unit.name}`}>
            <Trash2 /> Delete
          </Button>
        </div>
      </li>
    );
  };

  return (
    <>
      <PageHeader title="Units" description="Click a unit to see its tenant and history.">
        <Button size="lg" onClick={() => openForm(null)}>
          <Plus /> Add unit
        </Button>
      </PageHeader>

      {data.units.length === 0 ? (
        <EmptyState image={sitting} title="No units yet. Add your first unit.">
          <Button size="lg" onClick={() => openForm(null)}>
            <Plus /> Add unit
          </Button>
        </EmptyState>
      ) : (
        <>
          {active.length > 0 ? (
            <>
              <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{activePages.items.map(card)}</ul>
              <PaginationControls
                page={activePages.page}
                pageCount={activePages.pageCount}
                totalItems={activePages.totalItems}
                onPageChange={activePages.setPage}
              />
            </>
          ) : (
            <p className="text-lg text-muted-foreground">All your units are archived.</p>
          )}
          {archived.length > 0 ? (
            <div className="mt-6">
              <Button variant="ghost" onClick={() => setShowArchived((v) => !v)}>
                <Archive /> {showArchived ? "Hide" : "Show"} archived units ({archived.length})
              </Button>
              {showArchived ? (
                <>
                  <ul className="mt-3 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{archivedPages.items.map(card)}</ul>
                  <PaginationControls
                    page={archivedPages.page}
                    pageCount={archivedPages.pageCount}
                    totalItems={archivedPages.totalItems}
                    onPageChange={archivedPages.setPage}
                  />
                </>
              ) : null}
            </div>
          ) : null}
        </>
      )}

      <UnitFormDialog open={formOpen} onOpenChange={setFormOpen} unit={editing} />

      <Dialog open={viewing !== null} onOpenChange={(open) => !open && setViewId(null)}>
        <DialogContent className="max-w-3xl">
          {viewing ? <UnitDetail unit={viewing} /> : null}
        </DialogContent>
      </Dialog>
    </>
  );
}

function UnitDetail({ unit }: { unit: Unit }) {
  const { data } = useStore();
  const tenant = activeTenantOf(data, unit.id);
  const past = data.tenants.filter((t) => t.unitId === unit.id && t.status === "moved_out");
  const pastPages = usePaginatedItems(past);
  const bills = data.bills.filter((b) => b.unitId === unit.id);
  return (
    <>
      <DialogHeader>
        <DialogTitle>{unit.name}</DialogTitle>
        <DialogDescription>
          Default rent {peso(unit.defaultRent)} per month{unit.notes ? ` · ${unit.notes}` : ""}
        </DialogDescription>
      </DialogHeader>
      <div className="grid gap-5">
        <section>
          <h3 className="mb-1 text-lg font-bold">Current tenant</h3>
          {tenant ? (
            <p className="text-base">
              <b>{tenant.name}</b> · since {fmtDate(tenant.moveInDate)} · rent {peso(tenant.monthlyRent)}
              {tenant.contact ? ` · ${tenant.contact}` : ""}
            </p>
          ) : (
            <p className="text-base text-muted-foreground">This unit is vacant.</p>
          )}
        </section>
        <section>
          <h3 className="mb-1 text-lg font-bold">Past tenants</h3>
          {past.length === 0 ? (
            <p className="text-base text-muted-foreground">No past tenants.</p>
          ) : (
            <ul className="list-disc pl-6 text-base">
              {pastPages.items.map((t) => (
                <li key={t.id}>
                  <b>{t.name}</b> · {fmtDate(t.moveInDate)} to {fmtDate(t.moveOutDate)}
                </li>
              ))}
            </ul>
          )}
          <PaginationControls
            page={pastPages.page}
            pageCount={pastPages.pageCount}
            totalItems={pastPages.totalItems}
            onPageChange={pastPages.setPage}
          />
        </section>
        <section>
          <h3 className="mb-1 text-lg font-bold">Bills for this unit</h3>
          <BillList bills={bills} showTenant />
        </section>
      </div>
    </>
  );
}
