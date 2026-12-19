import { useState } from "react";
import type { FormEvent } from "react";
import { toast } from "sonner";

import { Field, NumField, toNum } from "@/components/app/kit";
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
import { saveUnit } from "@/data/actions";
import { newId, todayISO } from "@/data/format";
import { useStore } from "@/data/store";
import type { Unit } from "@/data/types";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  unit?: Unit | null;
  onSaved?: (unit: Unit) => void;
}

export function UnitFormDialog({ open, onOpenChange, unit, onSaved }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{unit ? "Edit unit" : "Add unit"}</DialogTitle>
          <DialogDescription>
            {unit
              ? "Changing the default rent does not change past bills."
              : "A unit is a room or apartment you rent out."}
          </DialogDescription>
        </DialogHeader>
        <UnitForm unit={unit ?? null} onDone={() => onOpenChange(false)} {...(onSaved ? { onSaved } : {})} />
      </DialogContent>
    </Dialog>
  );
}

function UnitForm({
  unit,
  onDone,
  onSaved,
}: {
  unit: Unit | null;
  onDone: () => void;
  onSaved?: (unit: Unit) => void;
}) {
  const { data, mutate } = useStore();
  const [name, setName] = useState(unit?.name ?? "");
  const [rent, setRent] = useState(unit ? String(unit.defaultRent) : "");
  const [notes, setNotes] = useState(unit?.notes ?? "");
  const [tried, setTried] = useState(false);

  const trimmed = name.trim();
  const taken = data.units.some(
    (u) => u.id !== unit?.id && u.name.trim().toLowerCase() === trimmed.toLowerCase(),
  );
  const nameError = !trimmed
    ? "Please enter a unit name or number."
    : taken
      ? "Another unit already has this name."
      : undefined;
  const rentValue = toNum(rent);
  const rentError = rentValue === null ? "Please enter the monthly rent." : undefined;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setTried(true);
    if (nameError || rentValue === null) return;
    const saved: Unit = {
      id: unit?.id ?? newId(),
      name: trimmed,
      defaultRent: rentValue,
      notes: notes.trim(),
      archived: unit?.archived ?? false,
      createdAt: unit?.createdAt ?? todayISO(),
    };
    mutate((d) => saveUnit(d, saved));
    toast.success(unit ? "Unit saved." : `${saved.name} added.`);
    onSaved?.(saved);
    onDone();
  };

  return (
    <form onSubmit={submit} className="grid gap-4">
      <Field label="Unit name or number" htmlFor="unit-name" error={tried ? nameError : undefined} hint='For example "Room 1" or "Unit 2A"'>
        <Input id="unit-name" value={name} autoFocus onChange={(e) => setName(e.target.value)} />
      </Field>
      <NumField id="unit-rent" label="Default monthly rent (₱)" value={rent} onChange={setRent} error={tried ? rentError : undefined} />
      <Field label="Notes (optional)" htmlFor="unit-notes">
        <Textarea id="unit-notes" value={notes} rows={2} onChange={(e) => setNotes(e.target.value)} />
      </Field>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit">{unit ? "Save unit" : "Add unit"}</Button>
      </DialogFooter>
    </form>
  );
}
