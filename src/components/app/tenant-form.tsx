import { useState } from "react";
import type { FormEvent } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";

import { Choice, Field, NumField, toNum } from "@/components/app/kit";
import { UnitFormDialog } from "@/components/app/unit-form";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { saveTenant } from "@/data/actions";
import { newId, todayISO } from "@/data/format";
import { useStore } from "@/data/store";
import type { Tenant, TenantStatus } from "@/data/types";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  tenant?: Tenant | null;
}

export function TenantFormDialog({ open, onOpenChange, tenant }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{tenant ? "Edit tenant" : "Add tenant"}</DialogTitle>
          <DialogDescription>
            Rent and rates here are used to fill in this tenant's new bills.
          </DialogDescription>
        </DialogHeader>
        <TenantForm tenant={tenant ?? null} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function TenantForm({ tenant, onDone }: { tenant: Tenant | null; onDone: () => void }) {
  const { data, mutate } = useStore();
  const s = data.settings;
  const [name, setName] = useState(tenant?.name ?? "");
  const [unitId, setUnitId] = useState(tenant?.unitId ?? "");
  const [contact, setContact] = useState(tenant?.contact ?? "");
  const [moveIn, setMoveIn] = useState(tenant?.moveInDate ?? todayISO());
  const [rent, setRent] = useState(tenant ? String(tenant.monthlyRent) : "");
  const [elec, setElec] = useState(String(tenant?.electricRate ?? s.defaultElectricRate));
  const [water, setWater] = useState(String(tenant?.waterRate ?? s.defaultWaterRate));
  const [deposit, setDeposit] = useState(tenant ? String(tenant.deposit) : "");
  const [notes, setNotes] = useState(tenant?.notes ?? "");
  const [status, setStatus] = useState<TenantStatus>(tenant?.status ?? "active");
  const [tried, setTried] = useState(false);
  const [addingUnit, setAddingUnit] = useState(false);

  const units = data.units.filter((u) => !u.archived || u.id === tenant?.unitId);
  const other =
    status === "active" && unitId
      ? data.tenants.find((t) => t.unitId === unitId && t.status === "active" && t.id !== tenant?.id)
      : undefined;

  const pickUnit = (id: string) => {
    setUnitId(id);
    const unit = data.units.find((u) => u.id === id);
    if (unit && (!tenant || rent.trim() === "")) setRent(String(unit.defaultRent));
  };

  const rentValue = toNum(rent);
  const elecValue = toNum(elec);
  const waterValue = toNum(water);
  const errors = {
    name: name.trim() ? undefined : "Please enter the tenant's name.",
    unit: unitId || status === "moved_out" ? undefined : "Please choose a unit.",
    moveIn: moveIn ? undefined : "Please enter the move-in date.",
    rent: rentValue === null ? "Please enter the monthly rent." : undefined,
    elec: elecValue === null || elecValue <= 0 ? "Please enter the electric rate." : undefined,
    water: waterValue === null || waterValue <= 0 ? "Please enter the water rate." : undefined,
  };
  const show = <K extends keyof typeof errors>(key: K) => (tried ? errors[key] : undefined);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (Object.values(errors).some(Boolean)) return;
    if (rentValue === null || elecValue === null || waterValue === null) return;
    const saved: Tenant = {
      id: tenant?.id ?? newId(),
      name: name.trim(),
      unitId: unitId || null,
      contact: contact.trim(),
      moveInDate: moveIn,
      moveOutDate: status === "moved_out" ? (tenant?.moveOutDate ?? todayISO()) : null,
      monthlyRent: rentValue,
      electricRate: elecValue,
      waterRate: waterValue,
      deposit: toNum(deposit) ?? 0,
      notes: notes.trim(),
      status,
      createdAt: tenant?.createdAt ?? todayISO(),
    };
    mutate((d) => saveTenant(d, saved));
    toast.success(tenant ? "Tenant saved." : `${saved.name} added.`);
    onDone();
  };

  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      <Field label="Name" htmlFor="tenant-name" error={show("name")}>
        <Input id="tenant-name" value={name} autoFocus onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field label="Contact number" htmlFor="tenant-contact">
        <Input id="tenant-contact" value={contact} inputMode="tel" onChange={(e) => setContact(e.target.value)} />
      </Field>

      <Field
        label="Unit"
        htmlFor="tenant-unit"
        error={show("unit")}
        warning={other ? `${other.name} is already living in this unit.` : undefined}
        className="sm:col-span-2"
      >
        <div className="flex gap-2">
          <Choice
            id="tenant-unit"
            value={unitId}
            onChange={pickUnit}
            placeholder={units.length ? "Choose a unit" : "No units yet"}
            options={units.map((u) => ({ value: u.id, label: u.name }))}
          />
          <Button type="button" variant="outline" className="shrink-0" onClick={() => setAddingUnit(true)}>
            <Plus /> Add new unit
          </Button>
        </div>
      </Field>

      <Field label="Move-in date" htmlFor="tenant-movein" error={show("moveIn")}>
        <Input id="tenant-movein" type="date" value={moveIn} onChange={(e) => setMoveIn(e.target.value)} />
      </Field>
      <NumField id="tenant-rent" label="Monthly rent (₱)" value={rent} onChange={setRent} error={show("rent")} hint="Filled in from the unit, but you can change it." />
      <NumField id="tenant-elec" label="Electric rate (₱ per kWh)" value={elec} onChange={setElec} error={show("elec")} />
      <NumField id="tenant-water" label="Water rate (₱ per m³)" value={water} onChange={setWater} error={show("water")} />
      <NumField id="tenant-deposit" label="Deposit or advance paid (₱)" value={deposit} onChange={setDeposit} />
      <Field label="Status" htmlFor="tenant-status">
        <Choice
          id="tenant-status"
          value={status}
          onChange={(v) => setStatus(v === "moved_out" ? "moved_out" : "active")}
          options={[
            { value: "active", label: "Active" },
            { value: "moved_out", label: "Moved out" },
          ]}
        />
      </Field>
      <Field label="Notes (optional)" htmlFor="tenant-notes" className="sm:col-span-2">
        <Textarea id="tenant-notes" value={notes} rows={2} onChange={(e) => setNotes(e.target.value)} />
      </Field>

      <DialogFooter className="sm:col-span-2">
        <Button type="button" variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit">{tenant ? "Save tenant" : "Add tenant"}</Button>
      </DialogFooter>

      <UnitFormDialog open={addingUnit} onOpenChange={setAddingUnit} onSaved={(u) => pickUnit(u.id)} />
    </form>
  );
}
